-- Support and senior-moderator delegation for Footballino's official community.
create or replace function public.footballino_apply_community_role(
  p_target_user_id uuid,p_role text,p_enabled boolean,p_actor_user_id uuid
)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_room uuid;
begin
  if p_actor_user_id is null or p_actor_user_id is distinct from auth.uid() then raise exception 'AUTH_REQUIRED'; end if;
  if p_role not in ('senior_moderator','group_moderator','channel_admin','journalist') then raise exception 'INVALID_COMMUNITY_ROLE'; end if;
  if p_role='senior_moderator' then
    if not public.footballino_is_admin() then raise exception 'SUPPORT_ADMIN_REQUIRED'; end if;
  elsif not public.footballino_is_admin() and not exists(
    select 1 from public.footballino_community_roles r where r.user_id=auth.uid() and r.role='senior_moderator'
  ) then raise exception 'SENIOR_MODERATOR_REQUIRED';
  end if;
  if not exists(select 1 from auth.users u join public.profiles p on p.user_id=u.id
                where u.id=p_target_user_id and p.account_status='active') then raise exception 'ACTIVE_USER_REQUIRED'; end if;
  if p_enabled then
    insert into public.footballino_community_roles(user_id,role,assigned_by)
    values(p_target_user_id,p_role,auth.uid())
    on conflict(user_id,role) do update set assigned_by=excluded.assigned_by,created_at=now();
    if p_role='group_moderator' then
      insert into public.public_group_moderators(group_key,user_id,assigned_by)
      values('global_public',p_target_user_id,auth.uid())
      on conflict(group_key,user_id) do update set assigned_by=excluded.assigned_by;
    elsif p_role='journalist' then
      insert into public.newspaper_journalists(user_id,appointed_by,status,display_name)
      select p_target_user_id,auth.uid(),'active',coalesce(nullif(p.full_name,''),p.username)
      from public.profiles p where p.user_id=p_target_user_id
      on conflict(user_id) do update set appointed_by=excluded.appointed_by,status='active',display_name=excluded.display_name;
      update public.profiles set journalist_status='active',journalist_verified_at=now() where user_id=p_target_user_id;
    elsif p_role='channel_admin' then
      select id into v_room from public.chat_rooms where scope_key='footballino_official_channel';
      if v_room is null then raise exception 'PUBLIC_CHANNEL_NOT_PROVISIONED'; end if;
      insert into public.chat_room_members(room_id,user_id,member_role)
      values(v_room,p_target_user_id,'admin')
      on conflict(room_id,user_id) do update set member_role='admin';
    end if;
  else
    delete from public.footballino_community_roles where user_id=p_target_user_id and role=p_role;
    if p_role='group_moderator' then
      delete from public.public_group_moderators where group_key='global_public' and user_id=p_target_user_id;
    elsif p_role='journalist' then
      update public.newspaper_journalists set status='revoked' where user_id=p_target_user_id;
      update public.profiles set journalist_status='none',journalist_verified_at=null where user_id=p_target_user_id;
    elsif p_role='channel_admin' then
      update public.chat_room_members m set member_role='member'
      from public.chat_rooms r where r.id=m.room_id and r.scope_key='footballino_official_channel'
        and m.user_id=p_target_user_id and m.member_role='admin';
    end if;
  end if;
  insert into public.game_admin_audit(admin_user_id,action,target_user_id,details)
  values(auth.uid(),'community_role_change',p_target_user_id,jsonb_build_object('role',p_role,'enabled',p_enabled));
  return jsonb_build_object('ok',true,'role',p_role,'enabled',p_enabled);
end
$$;

create or replace function public.footballino_support_set_community_role(p_target_user_id uuid,p_role text,p_enabled boolean)
returns jsonb language sql security definer set search_path=''
as $$
  select public.footballino_apply_community_role($1,$2,$3,auth.uid())
$$;

create or replace function public.footballino_senior_manage_community_role(p_target_user_id uuid,p_role text,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
begin
  if p_role not in ('group_moderator','channel_admin','journalist') then raise exception 'ROLE_NOT_DELEGABLE'; end if;
  if not exists(select 1 from public.footballino_community_roles r where r.user_id=auth.uid() and r.role='senior_moderator') then
    raise exception 'SENIOR_MODERATOR_REQUIRED';
  end if;
  return public.footballino_apply_community_role(p_target_user_id,p_role,p_enabled,auth.uid());
end
$$;

create or replace function public.footballino_admin_list_community_users()
returns table(user_id uuid,username text,full_name text,club_name text)
language sql stable security definer set search_path=''
as $$
  select p.user_id,p.username,p.full_name,c.name
  from public.profiles p
  left join public.clubs c on c.owner_id=p.user_id and c.status='active'
  where auth.uid() is not null and public.footballino_is_admin()
    and p.account_status='active'
  order by p.username limit 500
$$;

revoke all on function public.footballino_apply_community_role(uuid,text,boolean,uuid) from public,anon,authenticated;
revoke all on function public.footballino_support_set_community_role(uuid,text,boolean) from public,anon;
revoke all on function public.footballino_senior_manage_community_role(uuid,text,boolean) from public,anon;
revoke all on function public.footballino_admin_list_community_users() from public,anon;
grant execute on function public.footballino_support_set_community_role(uuid,text,boolean) to authenticated;
grant execute on function public.footballino_senior_manage_community_role(uuid,text,boolean) to authenticated;
grant execute on function public.footballino_admin_list_community_users() to authenticated;
