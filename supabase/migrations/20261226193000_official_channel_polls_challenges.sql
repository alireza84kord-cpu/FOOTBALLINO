-- Structured polls and match challenges in the official Footballino channel.
alter table public.chat_messages add column if not exists payload jsonb;

alter table public.chat_messages drop constraint if exists chat_message_payload;
alter table public.chat_messages drop constraint if exists chat_messages_message_type_check;
alter table public.chat_messages
  add constraint chat_messages_message_type_check
  check (message_type = any(array['text','audio','image','video','system','poll','challenge']));

alter table public.chat_messages
  add constraint chat_message_payload check (
    (message_type='text' and char_length(btrim(body)) between 1 and 2000 and media_path is null and payload is null)
    or (message_type='audio' and media_path is not null and media_duration_seconds between 1 and 600 and payload is null)
    or (message_type in ('image','video') and media_path is not null and payload is null)
    or (message_type='system' and payload is null)
    or (message_type='poll' and char_length(btrim(body)) between 1 and 300 and media_path is null
        and jsonb_typeof(payload)='object' and jsonb_typeof(payload->'options')='array'
        and jsonb_array_length(payload->'options') between 2 and 6
        and jsonb_typeof(payload->'allow_multiple')='boolean')
    or (message_type='challenge' and char_length(btrim(body)) between 1 and 120
        and media_path is null and jsonb_typeof(payload)='object'
        and jsonb_typeof(payload->'details')='string'
        and char_length(payload->>'details') between 1 and 1200)
  );

drop policy if exists chat_messages_member_send on public.chat_messages;
create policy chat_messages_member_send on public.chat_messages
for insert to authenticated
with check (
  sender_user_id=(select auth.uid())
  and footballino_private.can_post_chat(room_id)
  and footballino_private.can_send_to_room(room_id,sender_user_id)
  and (
    message_type not in ('poll','challenge')
    or exists(
      select 1 from public.chat_rooms r
      join public.chat_room_members m on m.room_id=r.id
      where r.id=chat_messages.room_id
        and r.scope_key='footballino_official_channel'
        and m.user_id=(select auth.uid())
        and m.member_role in ('owner','admin')
    )
  )
);

create table if not exists public.chat_poll_votes(
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  option_index smallint not null check(option_index between 0 and 5),
  created_at timestamptz not null default now(),
  primary key(message_id,user_id,option_index)
);
alter table public.chat_poll_votes enable row level security;
revoke all on public.chat_poll_votes from anon,authenticated;
grant select on public.chat_poll_votes to authenticated;
drop policy if exists chat_poll_votes_member_read on public.chat_poll_votes;
create policy chat_poll_votes_member_read on public.chat_poll_votes
for select to authenticated using (
  exists(select 1 from public.chat_messages m
         where m.id=chat_poll_votes.message_id
           and footballino_private.is_chat_member(m.room_id)
           and m.message_type='poll')
);

create or replace function public.footballino_vote_channel_poll(p_message_id uuid,p_option_indexes smallint[])
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_poll public.chat_messages%rowtype;v_count integer;v_multiple boolean;v_options integer;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_poll from public.chat_messages m
  where m.id=p_message_id and m.message_type='poll'
    and footballino_private.is_chat_member(m.room_id)
    and exists(select 1 from public.chat_rooms r where r.id=m.room_id and r.scope_key='footballino_official_channel')
  for update;
  if not found then raise exception 'POLL_NOT_FOUND'; end if;
  v_options:=jsonb_array_length(v_poll.payload->'options');
  v_multiple:=coalesce((v_poll.payload->>'allow_multiple')::boolean,false);
  if p_option_indexes is null or cardinality(p_option_indexes)<1 or cardinality(p_option_indexes)>v_options
     or (not v_multiple and cardinality(p_option_indexes)<>1)
     or (select count(distinct choices.option_index) from unnest(p_option_indexes) as choices(option_index))<>cardinality(p_option_indexes)
     or exists(select 1 from unnest(p_option_indexes) as choices(option_index) where choices.option_index<0 or choices.option_index>=v_options) then
    raise exception 'INVALID_POLL_VOTE';
  end if;
  delete from public.chat_poll_votes where message_id=p_message_id and user_id=auth.uid();
  insert into public.chat_poll_votes(message_id,user_id,option_index)
  select p_message_id,auth.uid(),choices.option_index from unnest(p_option_indexes) as choices(option_index);
  select count(distinct user_id) into v_count from public.chat_poll_votes where message_id=p_message_id;
  return jsonb_build_object('ok',true,'voters',v_count);
end
$$;

create or replace function public.footballino_get_poll_results(p_message_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_poll public.chat_messages%rowtype;v_result jsonb;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_poll from public.chat_messages m
  where m.id=p_message_id and m.message_type='poll'
    and footballino_private.is_chat_member(m.room_id)
    and exists(select 1 from public.chat_rooms r where r.id=m.room_id and r.scope_key='footballino_official_channel');
  if not found then raise exception 'POLL_NOT_FOUND'; end if;
  select jsonb_build_object(
    'options',coalesce((
      select jsonb_agg(jsonb_build_object(
        'index',i-1,'label',v_poll.payload->'options'->>(i-1),
        'votes',(select count(*) from public.chat_poll_votes v where v.message_id=p_message_id and v.option_index=i-1)
      ) order by i)
      from generate_series(1,jsonb_array_length(v_poll.payload->'options')) i
    ),'[]'::jsonb),
    'voters',(select count(distinct user_id) from public.chat_poll_votes where message_id=p_message_id),
    'my_votes',coalesce((select jsonb_agg(option_index order by option_index) from public.chat_poll_votes where message_id=p_message_id and user_id=auth.uid()),'[]'::jsonb),
    'allow_multiple',coalesce((v_poll.payload->>'allow_multiple')::boolean,false)
  ) into v_result;
  return v_result;
end
$$;
revoke all on function public.footballino_vote_channel_poll(uuid,smallint[]) from public,anon;
revoke all on function public.footballino_get_poll_results(uuid) from public,anon;
grant execute on function public.footballino_vote_channel_poll(uuid,smallint[]) to authenticated;
grant execute on function public.footballino_get_poll_results(uuid) to authenticated;

do $ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime')
     and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chat_poll_votes') then
    alter publication supabase_realtime add table public.chat_poll_votes;
  end if;
end $;
