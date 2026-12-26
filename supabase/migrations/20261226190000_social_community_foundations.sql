-- Footballino social community foundations: Support-owned rooms, safe discovery and newspaper limits.
create unique index if not exists chat_rooms_public_scope_key_uidx
  on public.chat_rooms(scope_key) where scope_key in ('footballino_official_channel','gp_footballino');

drop policy if exists chat_rooms_create on public.chat_rooms;
drop policy if exists chat_rooms_create_dm_only on public.chat_rooms;
create policy chat_rooms_create_dm_only on public.chat_rooms
  for insert to authenticated
  with check (created_by = (select auth.uid()) and room_type = 'dm');

create table if not exists public.footballino_community_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('senior_moderator','group_moderator','channel_admin','journalist')),
  assigned_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  primary key(user_id,role)
);
alter table public.footballino_community_roles enable row level security;
revoke all on public.footballino_community_roles from anon, authenticated;

create or replace function public.footballino_support_provision_public_rooms()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_channel uuid; v_group uuid; v_added integer:=0;
begin
  if auth.uid() is null or not public.footballino_is_admin() then raise exception 'SUPPORT_ADMIN_REQUIRED'; end if;
  insert into public.chat_rooms(room_type,title,scope_key,created_by)
  values('channel','Footballino','footballino_official_channel',auth.uid())
  on conflict (scope_key) where scope_key='footballino_official_channel' do update set title=excluded.title
  returning id into v_channel;
  insert into public.chat_rooms(room_type,title,scope_key,created_by)
  values('group','Gp_Footballino','gp_footballino',auth.uid())
  on conflict (scope_key) where scope_key='gp_footballino' do update set title=excluded.title
  returning id into v_group;
  insert into public.chat_room_members(room_id,user_id,member_role)
  select r.id,u.id,case when u.id=auth.uid() then 'admin' else 'member' end
  from public.chat_rooms r cross join auth.users u
  where r.id in (v_channel,v_group)
  on conflict(room_id,user_id) do nothing;
  get diagnostics v_added = row_count;
  return jsonb_build_object('channel_id',v_channel,'group_id',v_group,'members_added',v_added);
end
$$;

create or replace function public.footballino_add_user_to_public_rooms()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  insert into public.chat_room_members(room_id,user_id,member_role)
  select r.id,new.id,'member'
  from public.chat_rooms r
  where r.scope_key in ('footballino_official_channel','gp_footballino')
  on conflict(room_id,user_id) do nothing;
  return new;
end
$$;
drop trigger if exists footballino_join_public_rooms_after_signup on auth.users;
create trigger footballino_join_public_rooms_after_signup
after insert on auth.users
for each row execute function public.footballino_add_user_to_public_rooms();

create or replace function public.footballino_search_social_clubs(p_query text)
returns table(
  club_id uuid, club_name text, badge_url text, username text,
  display_name text, avatar_url text, bio text, division_name text,
  division_tier smallint, is_following boolean
)
language sql stable security definer set search_path=''
as $$
  select c.id,c.name,c.badge_url,p.username,p.full_name,p.avatar_url,p.bio,
         d.name,d.tier,
         exists(select 1 from public.clubs mine join public.social_follows f on f.follower_club_id=mine.id
                where mine.owner_id=auth.uid() and mine.status='active' and f.followed_club_id=c.id)
  from public.clubs c
  join public.profiles p on p.user_id=c.owner_id
  left join lateral (
    select ld.name,ld.tier
    from public.league_entries le
    join public.league_seasons ls on ls.id=le.season_id and ls.status='running'
    join public.league_divisions ld on ld.id=le.division_id
    where le.club_id=c.id and le.entry_status='active'
    order by ld.tier asc limit 1
  ) d on true
  where auth.uid() is not null
    and length(btrim(coalesce(p_query,''))) between 2 and 40
    and c.status='active' and not c.is_ai_team and p.account_status='active'
    and (p.profile_visibility='public' or c.owner_id=auth.uid()
      or exists(select 1 from public.clubs mine join public.social_follows f on f.follower_club_id=mine.id
                where mine.owner_id=auth.uid() and mine.status='active' and f.followed_club_id=c.id))
    and (position(lower(btrim(p_query)) in lower(c.name))>0
      or position(lower(btrim(p_query)) in lower(p.username))>0
      or position(lower(btrim(p_query)) in lower(p.full_name))>0)
  order by case when lower(p.username)=lower(btrim(p_query)) then 0 else 1 end,c.name
  limit 25
$$;

create or replace function public.footballino_submit_newspaper(
  p_title text,p_body text,p_summary text default '',p_category text default 'news',p_cover_url text default null
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid; v_club uuid;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if length(btrim(coalesce(p_title,''))) not between 4 and 100
     or length(btrim(coalesce(p_body,''))) not between 40 and 5000
     or length(coalesce(p_summary,''))>280
     or p_category not in ('news','match','transfer','interview','opinion')
     or (p_cover_url is not null and (length(p_cover_url)>1000 or p_cover_url !~ '^https://')) then
    raise exception 'INVALID_NEWSPAPER';
  end if;
  select id into v_club from public.clubs where owner_id=auth.uid() and status='active' and not is_ai_team;
  if v_club is null then raise exception 'ACTIVE_CLUB_REQUIRED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  if exists(select 1 from public.newspaper_articles a where a.author_user_id=auth.uid()
            and a.created_at>now()-interval '24 hours' and a.status<>'rejected') then
    raise exception 'NEWSPAPER_COOLDOWN_24H';
  end if;
  insert into public.newspaper_articles(author_user_id,title,summary,body,cover_url,category,status,published_at)
  values(auth.uid(),btrim(p_title),btrim(coalesce(p_summary,'')),btrim(p_body),nullif(btrim(coalesce(p_cover_url,'')),''),
         p_category,'published',now()) returning id into v_id;
  return v_id;
end
$$;

drop policy if exists newspaper_articles_public_read on public.newspaper_articles;
create policy newspaper_articles_public_read on public.newspaper_articles
for select to authenticated using (
  status='published' and (
    author_user_id=(select auth.uid())
    or coalesce((
      select min(ld.tier)
      from public.clubs author_club
      join public.league_entries le on le.club_id=author_club.id and le.entry_status='active'
      join public.league_seasons ls on ls.id=le.season_id and ls.status='running'
      join public.league_divisions ld on ld.id=le.division_id
      where author_club.owner_id=newspaper_articles.author_user_id
    ),99)<=2
    or exists(
      select 1 from public.clubs author_club
      join public.social_follows f on f.followed_club_id=author_club.id
      join public.clubs viewer_club on viewer_club.id=f.follower_club_id
      where author_club.owner_id=newspaper_articles.author_user_id and viewer_club.owner_id=(select auth.uid())
    )
  )
);
revoke insert,update,delete on public.newspaper_articles from anon,authenticated;
grant select on public.newspaper_articles to authenticated;
grant execute on function public.footballino_search_social_clubs(text) to authenticated;
grant execute on function public.footballino_submit_newspaper(text,text,text,text,text) to authenticated;
grant execute on function public.footballino_support_provision_public_rooms() to authenticated;
revoke all on function public.footballino_search_social_clubs(text) from public,anon;
revoke all on function public.footballino_submit_newspaper(text,text,text,text,text) from public,anon;
revoke all on function public.footballino_support_provision_public_rooms() from public,anon;
grant execute on function public.footballino_search_social_clubs(text) to authenticated;
grant execute on function public.footballino_submit_newspaper(text,text,text,text,text) to authenticated;
grant execute on function public.footballino_support_provision_public_rooms() to authenticated;
