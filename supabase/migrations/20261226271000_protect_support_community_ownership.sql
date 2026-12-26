create or replace function public.footballino_senior_manage_community_role(
  p_target_user_id uuid,
  p_role text,
  p_enabled boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if p_role not in ('group_moderator','channel_admin','journalist') then
    raise exception 'ROLE_NOT_DELEGABLE';
  end if;
  if not public.footballino_is_admin() and not exists(
    select 1 from public.footballino_community_roles r
    where r.user_id=auth.uid() and r.role='senior_moderator'
  ) then
    raise exception 'SENIOR_MODERATOR_REQUIRED';
  end if;
  if not public.footballino_is_admin() and exists(
    select 1 from public.profiles p
    where p.user_id=p_target_user_id and lower(p.username)='support'
  ) then
    raise exception 'SUPPORT_ACCOUNT_PROTECTED';
  end if;
  return public.footballino_apply_community_role(p_target_user_id,p_role,p_enabled,auth.uid());
end
$function$;

create or replace function public.footballino_support_provision_public_rooms()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_channel uuid;
  v_group uuid;
  v_added integer:=0;
begin
  if auth.uid() is null or not public.footballino_is_admin() then
    raise exception 'SUPPORT_ADMIN_REQUIRED';
  end if;

  insert into public.chat_rooms(room_type,title,scope_key,created_by)
  values('channel','Footballino','footballino_official_channel',auth.uid())
  on conflict (scope_key) where scope_key='footballino_official_channel'
  do update set title=excluded.title
  returning id into v_channel;

  insert into public.chat_rooms(room_type,title,scope_key,created_by)
  values('group','Gp_Footballino','gp_footballino',auth.uid())
  on conflict (scope_key) where scope_key='gp_footballino'
  do update set title=excluded.title
  returning id into v_group;

  insert into public.chat_room_members(room_id,user_id,member_role)
  select r.id,u.id,case when u.id=auth.uid() then 'admin' else 'member' end
  from public.chat_rooms r cross join auth.users u
  where r.id in (v_channel,v_group)
  on conflict(room_id,user_id) do update
    set member_role=case
      when excluded.member_role='admin' then 'admin'
      else public.chat_room_members.member_role
    end;

  get diagnostics v_added = row_count;
  return jsonb_build_object('channel_id',v_channel,'group_id',v_group,'members_synced',v_added);
end
$function$;
