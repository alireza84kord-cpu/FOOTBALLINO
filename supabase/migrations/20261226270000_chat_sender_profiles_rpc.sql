create or replace function public.footballino_chat_sender_profiles(p_user_ids uuid[])
returns table(user_id uuid,username text,full_name text,avatar_url text)
language sql
stable
security definer
set search_path = ''
as $function$
  select p.user_id,p.username,p.full_name,p.avatar_url
  from public.profiles p
  where auth.uid() is not null
    and p.user_id = any(coalesce(p_user_ids,'{}'::uuid[]))
    and exists (
      select 1
      from public.chat_room_members mine
      join public.chat_room_members theirs on theirs.room_id=mine.room_id
      where mine.user_id=auth.uid()
        and theirs.user_id=p.user_id
    )
  order by p.username
  limit 100;
$function$;

revoke all on function public.footballino_chat_sender_profiles(uuid[]) from public;
revoke all on function public.footballino_chat_sender_profiles(uuid[]) from anon;
grant execute on function public.footballino_chat_sender_profiles(uuid[]) to authenticated;
