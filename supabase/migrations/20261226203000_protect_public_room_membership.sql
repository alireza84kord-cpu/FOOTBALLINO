drop policy if exists chat_members_leave_or_owner on public.chat_room_members;
create policy chat_members_leave_or_owner on public.chat_room_members
for delete to authenticated
using (
  public.footballino_is_admin()
  or (
    user_id=(select auth.uid())
    and not exists(
      select 1 from public.chat_rooms r
      where r.id=chat_room_members.room_id
        and r.scope_key in ('footballino_official_channel','gp_footballino')
    )
  )
  or exists(
    select 1 from public.chat_rooms r
    where r.id=chat_room_members.room_id
      and r.created_by=(select auth.uid())
      and r.scope_key not in ('footballino_official_channel','gp_footballino')
  )
);

create or replace function footballino_private.can_send_to_room(p_room_id uuid,p_sender_id uuid)
returns boolean language sql stable security definer set search_path='public','pg_temp'
as $$
  select auth.uid()=p_sender_id
    and exists(select 1 from public.profiles p where p.user_id=p_sender_id and p.account_status='active')
    and exists(select 1 from public.chat_room_members m where m.room_id=p_room_id and m.user_id=auth.uid())
    and not exists(
      select 1 from public.chat_room_members m
      join public.user_blocks b on b.blocker_user_id=m.user_id and b.blocked_user_id=p_sender_id
      where m.room_id=p_room_id
    )
    and not exists(
      select 1 from public.chat_rooms r
      join public.global_public_mutes mute on mute.user_id=p_sender_id and mute.muted_until>now()
      where r.id=p_room_id and r.scope_key='gp_footballino'
    )
$$;