create or replace function public.footballino_public_club_profile(p_club_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'club',jsonb_build_object('id',c.id,'name',c.name,'badge_url',c.badge_url,'cover_url',c.cover_url,'bio',c.bio,'founded_at',c.founded_at,'supporters',c.supporters,'stadium_level',c.stadium_level,'profile_theme',c.profile_theme),
  'owner',jsonb_build_object('user_id',p.user_id,'username',p.username,'full_name',p.full_name,'avatar_url',p.avatar_url),
  'honors',jsonb_build_object(
   'league_titles',(select count(*) from (select h.season_id from public.league_honors h where h.club_id=c.id and h.honor_type='champion' union select s.id from public.league_seasons s where s.champion_club_id=c.id and s.status='completed') x),
   'cup_titles',(select count(*) from public.cup_competitions cc where cc.champion_club_id=c.id and cc.status='completed'),
   'promotions',(select count(*) from public.league_honors h where h.club_id=c.id and h.honor_type='promoted'),
   'relegations',(select count(*) from public.league_honors h where h.club_id=c.id and h.honor_type='relegated')
  ),
  'players',(select coalesce(jsonb_agg(jsonb_build_object('id',pl.id,'name',pl.full_name,'number',pl.shirt_number,'role',pl.role,'overall',pl.overall) order by pl.shirt_number),'[]'::jsonb) from public.players pl where pl.club_id=c.id),
  'league',(select jsonb_build_object('division',d.name,'tier',d.tier,'season_no',s.season_no,'status',s.status,'table',(select coalesce(jsonb_agg(jsonb_build_object('club_id',e.club_id,'club_name',tc.name,'badge_url',tc.badge_url,'played',e.played,'wins',e.wins,'draws',e.draws,'losses',e.losses,'goals_for',e.goals_for,'goals_against',e.goals_against,'goal_difference',e.goals_for-e.goals_against,'points',e.points) order by e.points desc,(e.goals_for-e.goals_against) desc,e.goals_for desc,tc.name),'[]'::jsonb) from public.league_entries e join public.clubs tc on tc.id=e.club_id where e.season_id=s.id and e.entry_status='active')) from public.league_entries le join public.league_seasons s on s.id=le.season_id and s.status='running' join public.league_divisions d on d.id=le.division_id where le.club_id=c.id and le.entry_status='active' order by s.season_no desc limit 1),
  'recent_results',(select coalesce((select jsonb_agg(jsonb_build_object('id',rf.id,'home_club_id',rf.home_club_id,'away_club_id',rf.away_club_id,'home_name',rhc.name,'away_name',rac.name,'home_badge',rhc.badge_url,'away_badge',rac.badge_url,'home_goals',rf.home_goals,'away_goals',rf.away_goals,'played_at',rf.played_at,'round_no',rf.round_no) order by rf.played_at desc nulls last) from (select * from public.league_fixtures where status='completed' and (home_club_id=c.id or away_club_id=c.id) order by played_at desc nulls last limit 5) rf join public.clubs rhc on rhc.id=rf.home_club_id join public.clubs rac on rac.id=rf.away_club_id),'[]'::jsonb) from public.league_fixtures f where false)
 )
 from public.clubs c join public.profiles p on p.user_id=c.owner_id
 where c.id=p_club_id and c.status='active' and p.account_status='active'
 and (p.profile_visibility='public' or c.owner_id=auth.uid() or exists(select 1 from public.clubs mine join public.social_follows f on f.follower_club_id=mine.id where mine.owner_id=auth.uid() and mine.status='active' and f.followed_club_id=c.id))
 limit 1
$$;
create or replace function public.footballino_public_community_badges(p_user_id uuid)
returns text[] language sql stable security definer set search_path='' as $$
 select coalesce(array_agg(r.role order by case r.role when 'senior_moderator' then 1 when 'group_moderator' then 2 when 'journalist' then 3 when 'channel_admin' then 4 else 9 end),array[]::text[])
 from public.footballino_community_roles r
 join public.profiles p on p.user_id=r.user_id and p.account_status='active'
 where r.user_id=p_user_id and auth.uid() is not null
$$;
revoke all on function public.footballino_public_club_profile(uuid) from public,anon;
grant execute on function public.footballino_public_club_profile(uuid) to authenticated;
revoke all on function public.footballino_public_community_badges(uuid) from public,anon;
grant execute on function public.footballino_public_community_badges(uuid) to authenticated;
