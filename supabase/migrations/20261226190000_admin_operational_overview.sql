-- Admin-only operational overview and recent audit trail.
create index if not exists game_admin_audit_created_at_idx
  on public.game_admin_audit (created_at desc);

create or replace function public.footballino_admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_result jsonb;
begin
  if auth.uid() is null or not public.footballino_is_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  select jsonb_build_object(
    'metrics', jsonb_build_object(
      'accounts_total', (select count(*) from public.profiles),
      'accounts_active', (select count(*) from public.profiles where account_status = 'active'),
      'accounts_blocked', (select count(*) from public.profiles where account_status = 'blocked'),
      'clubs_active', (select count(*) from public.clubs where status = 'active'),
      'clubs_ai', (select count(*) from public.clubs where status = 'active' and is_ai_team),
      'leagues_running', (select count(*) from public.league_seasons where status = 'running'),
      'cups_running', (select count(*) from public.cup_competitions where status = 'running'),
      'match_reports_pending', (select count(*) from public.match_review_reports where status = 'pending'),
      'user_reports_pending', (select count(*) from public.user_reports where status = 'pending'),
      'support_cases_open', (select count(*) from public.support_cases where status in ('open','in_progress')),
      'alliance_requests_pending', (select count(*) from public.alliance_members where status = 'pending')
    ),
    'recent_audit', coalesce((
      select jsonb_agg(jsonb_build_object(
        'action', a.action,
        'target_user_id', a.target_user_id,
        'target_entity_id', a.target_entity_id,
        'details', a.details,
        'created_at', a.created_at
      ) order by a.created_at desc)
      from (
        select action,target_user_id,target_entity_id,details,created_at
        from public.game_admin_audit
        order by created_at desc
        limit 25
      ) a
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end
$function$;

revoke all on function public.footballino_admin_overview() from public;
revoke all on function public.footballino_admin_overview() from anon;
grant execute on function public.footballino_admin_overview() to authenticated;

comment on function public.footballino_admin_overview() is
'Returns operational aggregate counts and the latest 25 admin audit events to the verified Support admin only.';
