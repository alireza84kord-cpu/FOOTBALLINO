create or replace function public.footballino_is_public_group_moderator(p_group_key text)
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.footballino_is_admin(),false) or exists(
  select 1 from public.public_group_moderators m where m.group_key=p_group_key and m.user_id=auth.uid()
 )
$$;
revoke all on function public.footballino_is_public_group_moderator(text) from public,anon;
grant execute on function public.footballino_is_public_group_moderator(text) to authenticated;
