-- Public club profile endpoint. It deliberately exposes only public club/profile fields
-- and derived trophy counts; private profile fields and owner identifiers never leave Postgres.
create or replace function public.footballino_public_club_profile(p_club_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'club', jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'badge_url', c.badge_url,
      'cover_url', c.cover_url,
      'bio', c.bio,
      'founded_at', c.founded_at,
      'supporters', c.supporters,
      'stadium_level', c.stadium_level,
      'profile_theme', c.profile_theme
    ),
    'owner', jsonb_build_object(
      'username', p.username,
      'full_name', p.full_name,
      'avatar_url', p.avatar_url
    ),
    'honors', jsonb_build_object(
      'league_titles', (
        select count(*) from (
          select h.season_id
          from public.league_honors h
          where h.club_id = c.id and h.honor_type = 'champion'
          union
          select s.id
          from public.league_seasons s
          where s.champion_club_id = c.id and s.status = 'completed'
        ) titles
      ),
      'cup_titles', (
        select count(*) from public.cup_competitions cc
        where cc.champion_club_id = c.id and cc.status = 'completed'
      ),
      'promotions', (
        select count(*) from public.league_honors h
        where h.club_id = c.id and h.honor_type = 'promoted'
      ),
      'relegations', (
        select count(*) from public.league_honors h
        where h.club_id = c.id and h.honor_type = 'relegated'
      )
    )
  )
  from public.clubs c
  join public.profiles p on p.user_id = c.owner_id
  where c.id = p_club_id
    and c.status = 'active'
    and p.account_status = 'active'
    and p.profile_visibility = 'public'
  limit 1;
$function$;

revoke all on function public.footballino_public_club_profile(uuid) from public;
revoke all on function public.footballino_public_club_profile(uuid) from anon, authenticated;
grant execute on function public.footballino_public_club_profile(uuid) to anon, authenticated;

comment on function public.footballino_public_club_profile(uuid) is
'Returns public-safe club profile data and authoritative league/cup trophy totals. Does not expose phone, email, owner UUID, or private profiles.';
