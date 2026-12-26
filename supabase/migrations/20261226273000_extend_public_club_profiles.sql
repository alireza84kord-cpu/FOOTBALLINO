create or replace function public.footballino_public_club_profile(p_club_id uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
with target as (
 select c.*,p.user_id,p.username,p.full_name,p.avatar_url,p.profile_visibility,p.account_status
 from public.clubs c join public.profiles p on p.user_id=c.owner_id
 where c.id=p_club_id and c.status='active' and p.account_status='active'
   and (p.profile_visibility='public' or c.owner_id=auth.uid()
     or exists(select 1 from public.clubs mine join public.social_follows f on f.follower_club_id=mine.id
               where mine.owner_id=auth.uid() and mine.status='active' and f.followed_club_id=c.id))
),
current_entry as (
 select e.*,s.season_no,s.status season_status,d.name division_name,d.tier
 from public.league_entries e join public.league_seasons s on s.id=e.season_id
 join public.league_divisions d on d.id=e.division_id
 where e.club_id=p_club_id and e.entry_status='active' and s.status in ('active','scheduled','upcoming')
 order by s.season_no desc limit 1
)
select jsonb_build_object(
 'club',jsonb_build_object('id',t.id,'name',t.name,'badge_url',t.badge_url,'cover_url',t.cover_url,'bio',t.bio,'founded_at',t.founded_at,'supporters',t.supporters,'stadium_level',t.stadium_level,'profile_theme',t.profile_theme),
 'owner',jsonb_build_object('username',t.username,'full_name',t.full_name,'avatar_url',t.avatar_url,
  'badges',coalesce((select jsonb_agg(case r.role when 'senior_moderator' then 'ناظر' when 'group_moderator' then 'ناظر' when 'journalist' then 'خبرنگار' else null end)
      from public.footballino_community_roles r where r.user_id=t.user_id and r.role in ('senior_moderator','group_moderator','journalist')),'[]'::jsonb)),
 'honors',jsonb_build_object(
  'league_titles',(select count(*) from (select h.season_id from public.league_honors h where h.club_id=t.id and h.honor_type='champion'
    union select s.id from public.league_seasons s where s.champion_club_id=t.id and s.status='completed') x),
  'cup_titles',(select count(*) from public.cup_competitions cc where cc.champion_club_id=t.id and cc.status='completed'),
  'promotions',(select count(*) from public.league_honors h where h.club_id=t.id and h.honor_type='promoted'),
  'relegations',(select count(*) from public.league_honors h where h.club_id=t.id and h.honor_type='relegated')),
 'players',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'number',p.shirt_number,'role',p.role,'overall',p.overall,'age',p.age) order by p.shirt_number) from public.players p where p.club_id=t.id),'[]'::jsonb),
 'league',case when ce.club_id is null then null else jsonb_build_object(
   'season_no',ce.season_no,'division_name',ce.division_name,'tier',ce.tier,'status',ce.season_status,'rank',ce.final_rank,
   'points',ce.points,'played',ce.played,'wins',ce.wins,'draws',ce.draws,'losses',ce.losses,'goals_for',ce.goals_for,'goals_against',ce.goals_against,
   'table',(select coalesce(jsonb_agg(jsonb_build_object('rank',ranked.pos,'club_id',ranked.club_id,'club_name',ranked.club_name,'points',ranked.points,'played',ranked.played,'wins',ranked.wins,'draws',ranked.draws,'losses',ranked.losses,'gf',ranked.goals_for,'ga',ranked.goals_against) order by ranked.pos),'[]'::jsonb) from (
      select row_number() over(order by e.points desc,(e.goals_for-e.goals_against) desc,e.goals_for desc,c.name) pos,c.id club_id,c.name club_name,e.points,e.played,e.wins,e.draws,e.losses,e.goals_for,e.goals_against
      from public.league_entries e join public.clubs c on c.id=e.club_id where e.season_id=ce.season_id and e.entry_status='active') ranked),
   'recent_results',(select coalesce(jsonb_agg(jsonb_build_object('fixture_id',f.id,'round',f.round_no,'home_club',hc.name,'away_club',ac.name,'home_goals',f.home_goals,'away_goals',f.away_goals,'played_at',f.played_at,'is_home',f.home_club_id=t.id) order by f.played_at desc nulls last,f.round_no desc),'[]'::jsonb)
     from (select * from public.league_fixtures f where f.status='completed' and (f.home_club_id=t.id or f.away_club_id=t.id) and f.season_id=ce.season_id order by f.played_at desc nulls last,f.round_no desc limit 5) f
     join public.clubs hc on hc.id=f.home_club_id join public.clubs ac on ac.id=f.away_club_id)
  ) end
)
from target t left join current_entry ce on true limit 1;
$$;
revoke all on function public.footballino_public_club_profile(uuid) from public,anon;
grant execute on function public.footballino_public_club_profile(uuid) to authenticated;
