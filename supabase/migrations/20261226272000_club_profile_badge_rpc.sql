-- Owner-accessible club profile and secure gallery badge update.
create or replace function public.footballino_public_club_profile(p_club_id uuid)
returns jsonb
language sql
stable
security definer
set search_path=''
as $$
  select jsonb_build_object(
    'club', jsonb_build_object(
      'id', c.id, 'name', c.name, 'badge_url', c.badge_url,
      'cover_url', c.cover_url, 'bio', c.bio, 'founded_at', c.founded_at,
      'supporters', c.supporters, 'stadium_level', c.stadium_level,
      'profile_theme', c.profile_theme
    ),
    'owner', jsonb_build_object(
      'username', p.username, 'full_name', p.full_name, 'avatar_url', p.avatar_url
    ),
    'honors', jsonb_build_object(
      'league_titles', (
        select count(*) from (
          select h.season_id from public.league_honors h
          where h.club_id = c.id and h.honor_type = 'champion'
          union
          select s.id from public.league_seasons s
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
  where c.id = p_club_id and c.status = 'active'
    and p.account_status = 'active'
    and (p.profile_visibility = 'public' or c.owner_id = auth.uid() or exists (select 1 from public.clubs mine join public.social_follows f on f.follower_club_id = mine.id where mine.owner_id = auth.uid() and mine.status = 'active' and f.followed_club_id = c.id))
  limit 1;
$$;

revoke all on function public.footballino_public_club_profile(uuid) from public, anon;
grant execute on function public.footballino_public_club_profile(uuid) to authenticated;

create or replace function public.footballino_update_own_club_badge(p_badge_path text)
returns text
language plpgsql
security definer
set search_path=''
as $$
declare
  v_rows integer;
  v_url text;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if p_badge_path is null
     or p_badge_path !~ ('^' || auth.uid()::text || '/club-badges/[A-Za-z0-9._-]+\.(png|jpg|webp)$') then
    raise exception 'INVALID_BADGE_PATH';
  end if;
  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'footballino-social' and o.name = p_badge_path
  ) then
    raise exception 'BADGE_FILE_NOT_FOUND';
  end if;
  v_url := 'https://xunqpvhrpsfovfhhrotr.supabase.co/storage/v1/object/public/footballino-social/' || p_badge_path;
  update public.clubs
  set badge_url = v_url
  where owner_id = auth.uid() and status = 'active';
  get diagnostics v_rows = row_count;
  if v_rows = 0 then raise exception 'ACTIVE_CLUB_NOT_FOUND'; end if;
  return v_url;
end;
$$;
revoke all on function public.footballino_update_own_club_badge(text) from public, anon;
grant execute on function public.footballino_update_own_club_badge(text) to authenticated;
