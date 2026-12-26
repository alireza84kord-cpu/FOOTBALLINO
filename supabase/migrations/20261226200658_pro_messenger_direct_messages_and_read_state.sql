-- Production-grade direct messages and per-user read state.
create table if not exists public.chat_room_reads (
  room_id uuid not null references public.chat_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (room_id,user_id)
);
alter table public.chat_room_reads enable row level security;
drop policy if exists chat_room_reads_select_self on public.chat_room_reads;
create policy chat_room_reads_select_self on public.chat_room_reads
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists chat_room_reads_insert_self_member on public.chat_room_reads;
create policy chat_room_reads_insert_self_member on public.chat_room_reads
for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists(select 1 from public.chat_room_members m where m.room_id=chat_room_reads.room_id and m.user_id=(select auth.uid()))
);
drop policy if exists chat_room_reads_update_self_member on public.chat_room_reads;
create policy chat_room_reads_update_self_member on public.chat_room_reads
for update to authenticated using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists(select 1 from public.chat_room_members m where m.room_id=chat_room_reads.room_id and m.user_id=(select auth.uid()))
);
grant select,insert,update on public.chat_room_reads to authenticated;
create index if not exists chat_room_reads_user_idx on public.chat_room_reads(user_id,room_id);

create or replace function public.footballino_open_direct_message(p_username text)
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
  v_me uuid := auth.uid();
  v_peer uuid;
  v_peer_name text;
  v_peer_username text;
  v_peer_avatar text;
  v_room uuid;
begin
  if v_me is null then raise exception 'AUTH_REQUIRED'; end if;
  if length(btrim(coalesce(p_username,''))) not between 3 and 24
     or btrim(p_username) !~ '^[A-Za-z0-9_]+$' then raise exception 'INVALID_USERNAME'; end if;
  select p.user_id,coalesce(p.full_name,p.username),p.username,p.avatar_url
    into v_peer,v_peer_name,v_peer_username,v_peer_avatar
  from public.profiles p where lower(p.username)=lower(btrim(p_username))
    and p.account_status='active' and p.user_id<>v_me limit 1;
  if v_peer is null then raise exception 'USER_NOT_FOUND'; end if;
  if exists(select 1 from public.user_blocks b
    where (b.blocker_user_id=v_me and b.blocked_user_id=v_peer)
       or (b.blocker_user_id=v_peer and b.blocked_user_id=v_me)) then
    raise exception 'DIRECT_MESSAGE_BLOCKED';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(
    least(v_me::text,v_peer::text)||':'||greatest(v_me::text,v_peer::text),0));
  select mine.room_id into v_room
  from public.chat_room_members mine
  join public.chat_room_members peer on peer.room_id=mine.room_id
  join public.chat_rooms r on r.id=mine.room_id and r.room_type='dm'
  where mine.user_id=v_me and peer.user_id=v_peer
    and (select count(*) from public.chat_room_members x where x.room_id=mine.room_id)=2
  order by r.created_at limit 1;
  if v_room is null then
    insert into public.chat_rooms(room_type,title,created_by)
    values('dm',v_peer_name,v_me) returning id into v_room;
    insert into public.chat_room_members(room_id,user_id,member_role)
    values (v_room,v_me,'owner'),(v_room,v_peer,'member')
    on conflict(room_id,user_id) do nothing;
  end if;
  return jsonb_build_object('room_id',v_room,'peer_user_id',v_peer,
    'peer_username',v_peer_username,'peer_name',v_peer_name,'peer_avatar_url',v_peer_avatar);
end
$function$;
revoke all on function public.footballino_open_direct_message(text) from public,anon;
grant execute on function public.footballino_open_direct_message(text) to authenticated;
