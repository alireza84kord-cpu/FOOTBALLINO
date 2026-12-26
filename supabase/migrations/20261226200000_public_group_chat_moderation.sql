create or replace function footballino_private.can_send_to_room(p_room_id uuid,p_sender_id uuid)
returns boolean language sql stable security definer set search_path='public','pg_temp'
as $$
  select auth.uid()=p_sender_id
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

create or replace function public.footballino_moderator_delete_chat_message(p_message_id uuid,p_reason text default '')
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_room uuid;v_sender uuid;
begin
  if auth.uid() is null or not public.footballino_has_moderator_permission('global_public','can_delete_messages') then
    raise exception 'MODERATOR_PERMISSION_REQUIRED';
  end if;
  select room_id,sender_user_id into v_room,v_sender from public.chat_messages where id=p_message_id and deleted_at is null;
  if v_room is null then raise exception 'MESSAGE_NOT_FOUND'; end if;
  if not exists(select 1 from public.chat_rooms where id=v_room and scope_key='gp_footballino') then
    raise exception 'NOT_PUBLIC_GROUP_MESSAGE';
  end if;
  if v_sender=auth.uid() then raise exception 'CANNOT_MODERATE_OWN_MESSAGE'; end if;
  update public.chat_messages set deleted_at=now(),deleted_by=auth.uid()
  where id=p_message_id and deleted_at is null;
  insert into public.game_admin_audit(admin_user_id,action,target_user_id,target_entity_id,details)
  values(auth.uid(),'public_group_chat_message_deleted',v_sender,p_message_id,jsonb_build_object('reason',left(coalesce(p_reason,''),240)));
  return jsonb_build_object('ok',true);
end
$$;
revoke all on function public.footballino_moderator_delete_chat_message(uuid,text) from public,anon;
grant execute on function public.footballino_moderator_delete_chat_message(uuid,text) to authenticated;
