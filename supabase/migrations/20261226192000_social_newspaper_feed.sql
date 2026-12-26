create or replace function public.footballino_list_social_newspapers(p_profile_username text default null)
returns table(
  article_id uuid,title text,summary text,body text,category text,published_at timestamptz,
  author_username text,author_name text,club_name text,division_name text,division_tier smallint
)
language sql stable security definer set search_path=''
as $$
  select a.id,a.title,a.summary,a.body,a.category,a.published_at,
         p.username,p.full_name,c.name,d.name,d.tier
  from public.newspaper_articles a
  join public.profiles p on p.user_id=a.author_user_id
  left join public.clubs c on c.owner_id=a.author_user_id and c.status='active'
  left join lateral (
    select ld.name,ld.tier
    from public.league_entries le
    join public.league_seasons ls on ls.id=le.season_id and ls.status='running'
    join public.league_divisions ld on ld.id=le.division_id
    where le.club_id=c.id and le.entry_status='active'
    order by ld.tier asc limit 1
  ) d on true
  where auth.uid() is not null and a.status='published'
    and (p_profile_username is null or p.username=lower(btrim(p_profile_username)))
    and (
      a.author_user_id=auth.uid()
      or coalesce(d.tier,99)<=2
      or exists(
        select 1 from public.clubs viewer
        join public.social_follows f on f.follower_club_id=viewer.id
        where viewer.owner_id=auth.uid() and viewer.status='active' and f.followed_club_id=c.id
      )
      or (p_profile_username is not null and p.profile_visibility='public')
    )
  order by a.published_at desc nulls last
  limit 40
$$;
revoke all on function public.footballino_list_social_newspapers(text) from public,anon;
grant execute on function public.footballino_list_social_newspapers(text) to authenticated;
