create table if not exists public.social_posts (
 id uuid primary key default gen_random_uuid(),
 club_id uuid not null references public.clubs(id) on delete cascade,
 body text not null check (char_length(btrim(body)) between 1 and 600),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.social_comments (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.social_posts(id) on delete cascade,
 club_id uuid not null references public.clubs(id) on delete cascade,
 body text not null check (char_length(btrim(body)) between 1 and 300),
 created_at timestamptz not null default now()
);
create table if not exists public.social_follows (
 follower_club_id uuid not null references public.clubs(id) on delete cascade,
 followed_club_id uuid not null references public.clubs(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key (follower_club_id, followed_club_id),
 check (follower_club_id <> followed_club_id)
);
create index if not exists social_posts_created_idx on public.social_posts(created_at desc);
create index if not exists social_comments_post_idx on public.social_comments(post_id,created_at);
create index if not exists social_follows_followed_idx on public.social_follows(followed_club_id);
alter table public.social_posts enable row level security;
alter table public.social_comments enable row level security;
alter table public.social_follows enable row level security;
drop policy if exists social_posts_read_authenticated on public.social_posts;
create policy social_posts_read_authenticated on public.social_posts for select to authenticated using (true);
drop policy if exists social_posts_insert_owner on public.social_posts;
create policy social_posts_insert_owner on public.social_posts for insert to authenticated with check (exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=auth.uid() and c.status='active'));
drop policy if exists social_posts_update_owner on public.social_posts;
create policy social_posts_update_owner on public.social_posts for update to authenticated using (exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=auth.uid())) with check (exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=auth.uid()));
drop policy if exists social_posts_delete_owner on public.social_posts;
create policy social_posts_delete_owner on public.social_posts for delete to authenticated using (exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=auth.uid()));
drop policy if exists social_comments_read_authenticated on public.social_comments;
create policy social_comments_read_authenticated on public.social_comments for select to authenticated using (true);
drop policy if exists social_comments_insert_owner on public.social_comments;
create policy social_comments_insert_owner on public.social_comments for insert to authenticated with check (exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=auth.uid() and c.status='active') and exists(select 1 from public.social_posts p where p.id=post_id));
drop policy if exists social_comments_delete_owner on public.social_comments;
create policy social_comments_delete_owner on public.social_comments for delete to authenticated using (exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=auth.uid()));
drop policy if exists social_follows_read_authenticated on public.social_follows;
create policy social_follows_read_authenticated on public.social_follows for select to authenticated using (true);
drop policy if exists social_follows_insert_owner on public.social_follows;
create policy social_follows_insert_owner on public.social_follows for insert to authenticated with check (exists(select 1 from public.clubs c where c.id=follower_club_id and c.owner_id=auth.uid() and c.status='active'));
drop policy if exists social_follows_delete_owner on public.social_follows;
create policy social_follows_delete_owner on public.social_follows for delete to authenticated using (exists(select 1 from public.clubs c where c.id=follower_club_id and c.owner_id=auth.uid()));