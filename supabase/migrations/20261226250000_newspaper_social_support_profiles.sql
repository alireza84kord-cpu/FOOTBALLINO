-- Community, newspaper, support inbox, profile and admin economy foundation.
alter table public.profiles
 add column if not exists bio text not null default '',
 add column if not exists cover_url text,
 add column if not exists website_url text,
 add column if not exists location_label text,
 add column if not exists xp bigint not null default 0,
 add column if not exists account_level integer not null default 1,
 add column if not exists profile_visibility text not null default 'public',
 add column if not exists show_online_status boolean not null default true,
 add column if not exists journalist_status text not null default 'none',
 add column if not exists journalist_verified_at timestamptz;
alter table public.clubs
 add column if not exists bio text not null default '',
 add column if not exists cover_url text,
 add column if not exists founded_at timestamptz,
 add column if not exists profile_theme jsonb not null default '{}'::jsonb;
create table if not exists public.newspaper_journalists(user_id uuid primary key references auth.users(id) on delete cascade,appointed_by uuid not null references auth.users(id),status text not null default 'active' check(status in ('active','suspended','revoked')),display_name text not null default '',appointed_at timestamptz not null default now(),notes text not null default '');
create table if not exists public.newspaper_articles(id uuid primary key default gen_random_uuid(),author_user_id uuid not null references auth.users(id),title text not null,summary text not null default '',body text not null,cover_url text,category text not null default 'news',status text not null default 'draft' check(status in ('draft','review','published','rejected','archived')),published_at timestamptz,reviewed_by uuid references auth.users(id),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index if not exists newspaper_articles_public_idx on public.newspaper_articles(status,published_at desc);
create table if not exists public.newspaper_article_likes(article_id uuid not null references public.newspaper_articles(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,created_at timestamptz not null default now(),primary key(article_id,user_id));
create table if not exists public.game_challenges(id uuid primary key default gen_random_uuid(),title text not null,description text not null default '',objective jsonb not null default '{}'::jsonb,reward jsonb not null default '{"coins":0,"diamonds":0}'::jsonb,starts_at timestamptz,ends_at timestamptz,status text not null default 'draft' check(status in ('draft','scheduled','active','completed','cancelled')),created_by uuid not null references auth.users(id),created_at timestamptz not null default now());
create table if not exists public.game_challenge_progress(challenge_id uuid not null references public.game_challenges(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,progress jsonb not null default '{}'::jsonb,claimed_at timestamptz,updated_at timestamptz not null default now(),primary key(challenge_id,user_id));
create table if not exists public.support_cases(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,room_id uuid not null references public.chat_rooms(id) on delete cascade,subject text not null default 'درخواست پشتیبانی',status text not null default 'open' check(status in ('open','waiting_user','waiting_support','resolved','closed')),priority text not null default 'normal' check(priority in ('low','normal','high','urgent')),category text not null default 'general',assigned_to uuid references auth.users(id),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),resolved_at timestamptz);
create index if not exists support_cases_queue_idx on public.support_cases(status,priority,created_at);
create table if not exists public.account_inbox_messages(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,sender_user_id uuid references auth.users(id),sender_label text not null default 'پشتیبانی',message_type text not null check(message_type in ('notice','reward','penalty','support','system')),title text not null,body text not null,reward jsonb not null default '{}'::jsonb,read_at timestamptz,created_at timestamptz not null default now());
create index if not exists account_inbox_user_idx on public.account_inbox_messages(user_id,created_at desc);
create table if not exists public.game_social_pricing(feature_key text primary key check(feature_key in ('group_create','channel_create','journalist_article','challenge_entry')),coin_price bigint not null default 0 check(coin_price>=0),diamond_price bigint not null default 0 check(diamond_price>=0),enabled boolean not null default true,updated_by uuid references auth.users(id),updated_at timestamptz not null default now());
insert into public.game_social_pricing(feature_key,coin_price,diamond_price) values('group_create',0,0),('channel_create',0,0),('journalist_article',0,0),('challenge_entry',0,0) on conflict(feature_key) do nothing;
create table if not exists public.league_admin_actions(id uuid primary key default gen_random_uuid(),admin_user_id uuid not null references auth.users(id),club_id uuid not null references public.clubs(id),action text not null check(action in ('remove_from_league','suspend_entry','restore_entry')),reason text not null,details jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
alter table public.newspaper_journalists enable row level security;
alter table public.newspaper_articles enable row level security;
alter table public.newspaper_article_likes enable row level security;
alter table public.game_challenges enable row level security;
alter table public.game_challenge_progress enable row level security;
alter table public.support_cases enable row level security;
alter table public.account_inbox_messages enable row level security;
alter table public.game_social_pricing enable row level security;
alter table public.league_admin_actions enable row level security;
drop policy if exists newspaper_journalists_admin_read on public.newspaper_journalists;
create policy newspaper_journalists_admin_read on public.newspaper_journalists for select to authenticated using(public.footballino_is_admin() or user_id=auth.uid());
drop policy if exists newspaper_articles_public_read on public.newspaper_articles;
create policy newspaper_articles_public_read on public.newspaper_articles for select to authenticated using(status='published' or author_user_id=auth.uid() or public.footballino_is_admin());
drop policy if exists newspaper_article_likes_read on public.newspaper_article_likes;
create policy newspaper_article_likes_read on public.newspaper_article_likes for select to authenticated using(true);
drop policy if exists newspaper_article_likes_insert on public.newspaper_article_likes;
create policy newspaper_article_likes_insert on public.newspaper_article_likes for insert to authenticated with check(user_id=auth.uid());
drop policy if exists newspaper_article_likes_delete on public.newspaper_article_likes;
create policy newspaper_article_likes_delete on public.newspaper_article_likes for delete to authenticated using(user_id=auth.uid());
drop policy if exists game_challenges_read on public.game_challenges;
create policy game_challenges_read on public.game_challenges for select to authenticated using(status in ('scheduled','active','completed') or public.footballino_is_admin());
drop policy if exists game_challenge_progress_self on public.game_challenge_progress;
create policy game_challenge_progress_self on public.game_challenge_progress for select to authenticated using(user_id=auth.uid() or public.footballino_is_admin());
drop policy if exists support_cases_self_or_admin on public.support_cases;
create policy support_cases_self_or_admin on public.support_cases for select to authenticated using(user_id=auth.uid() or public.footballino_is_admin());
drop policy if exists account_inbox_self_or_admin on public.account_inbox_messages;
create policy account_inbox_self_or_admin on public.account_inbox_messages for select to authenticated using(user_id=auth.uid() or public.footballino_is_admin());
drop policy if exists account_inbox_mark_read on public.account_inbox_messages;
create policy account_inbox_mark_read on public.account_inbox_messages for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists game_social_pricing_read on public.game_social_pricing;
create policy game_social_pricing_read on public.game_social_pricing for select to authenticated using(true);
drop policy if exists league_admin_actions_admin_read on public.league_admin_actions;
create policy league_admin_actions_admin_read on public.league_admin_actions for select to authenticated using(public.footballino_is_admin());
revoke all on public.newspaper_journalists,public.newspaper_articles,public.newspaper_article_likes,public.game_challenges,public.game_challenge_progress,public.support_cases,public.account_inbox_messages,public.game_social_pricing,public.league_admin_actions from anon;
grant select on public.newspaper_journalists,public.newspaper_articles,public.newspaper_article_likes,public.game_challenges,public.game_challenge_progress,public.support_cases,public.account_inbox_messages,public.game_social_pricing,public.league_admin_actions to authenticated;
grant insert,delete on public.newspaper_article_likes to authenticated;
grant update(read_at) on public.account_inbox_messages to authenticated;