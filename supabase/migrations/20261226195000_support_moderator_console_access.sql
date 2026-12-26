create or replace function public.footballino_senior_manage_community_role(p_target_user_id uuid,p_role text,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
begin
  if p_role not in ('group_moderator','channel_admin','journalist') then raise exception 'ROLE_NOT_DELEGABLE'; end if;
  if not public.footballino_is_admin() and not exists(
    select 1 from public.footballino_community_roles r where r.user_id=auth.uid() and r.role='senior_moderator'
  ) then raise exception 'SENIOR_MODERATOR_REQUIRED'; end if;
  return public.footballino_apply_community_role(p_target_user_id,p_role,p_enabled,auth.uid());
end
$$;
revoke all on function public.footballino_senior_manage_community_role(uuid,text,boolean) from public,anon;
grant execute on function public.footballino_senior_manage_community_role(uuid,text,boolean) to authenticated;
