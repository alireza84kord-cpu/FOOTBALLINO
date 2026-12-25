create table if not exists public.friendly_matches (
  id uuid primary key default gen_random_uuid(),
  home_club_id uuid not null references public.clubs(id) on delete cascade,
  away_club_id uuid not null references public.clubs(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled','completed')),
  kickoff_at timestamptz not null,
  message text not null default '' check (char_length(message) <= 240),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  completed_at timestamptz,
  check (home_club_id <> away_club_id)
);
create index if not exists friendly_matches_home_idx on public.friendly_matches(home_club_id, created_at desc);
create index if not exists friendly_matches_away_idx on public.friendly_matches(away_club_id, created_at desc);
alter table public.friendly_matches enable row level security;
drop policy if exists "friendly matches visible to participants" on public.friendly_matches;
create policy "friendly matches visible to participants" on public.friendly_matches
for select to authenticated using (
 exists(select 1 from public.clubs c where c.id=home_club_id and c.owner_id=(select auth.uid()))
 or exists(select 1 from public.clubs c where c.id=away_club_id and c.owner_id=(select auth.uid()))
);
drop policy if exists "friendly requests by own club" on public.friendly_matches;
create policy "friendly requests by own club" on public.friendly_matches
for insert to authenticated with check (
 requested_by=(select auth.uid())
 and exists(select 1 from public.clubs c where c.id=home_club_id and c.owner_id=(select auth.uid()) and c.status='active')
 and exists(select 1 from public.clubs c where c.id=away_club_id and c.status='active')
);
drop policy if exists "friendly responses by participants" on public.friendly_matches;
create policy "friendly responses by participants" on public.friendly_matches
for update to authenticated using (
 exists(select 1 from public.clubs c where c.id=home_club_id and c.owner_id=(select auth.uid()))
 or exists(select 1 from public.clubs c where c.id=away_club_id and c.owner_id=(select auth.uid()))
) with check (
 exists(select 1 from public.clubs c where c.id=home_club_id and c.owner_id=(select auth.uid()))
 or exists(select 1 from public.clubs c where c.id=away_club_id and c.owner_id=(select auth.uid()))
);
grant select, insert, update on public.friendly_matches to authenticated;

create or replace function public.footballino_request_friendly(p_opponent_club_id uuid, p_kickoff_at timestamptz, p_message text default '')
returns uuid language plpgsql security invoker set search_path=public as $$
declare v_my_club uuid; v_id uuid;
begin
 select id into v_my_club from public.clubs where owner_id=auth.uid() and status='active';
 if v_my_club is null then raise exception 'باشگاه فعال برای این حساب پیدا نشد'; end if;
 if p_opponent_club_id is null or p_opponent_club_id=v_my_club then raise exception 'انتخاب حریف معتبر نیست'; end if;
 if not exists(select 1 from public.clubs where id=p_opponent_club_id and status='active') then raise exception 'باشگاه حریف فعال نیست'; end if;
 if p_kickoff_at < now()+interval '30 minutes' or p_kickoff_at > now()+interval '30 days' then raise exception 'زمان مسابقه باید بین ۳۰ دقیقه تا ۳۰ روز آینده باشد'; end if;
 if exists(select 1 from public.friendly_matches f where f.status in ('pending','accepted') and ((f.home_club_id=v_my_club and f.away_club_id=p_opponent_club_id) or (f.home_club_id=p_opponent_club_id and f.away_club_id=v_my_club))) then raise exception 'بین این دو باشگاه درخواست یا مسابقه دوستانه باز وجود دارد'; end if;
 insert into public.friendly_matches(home_club_id,away_club_id,requested_by,kickoff_at,message)
 values(v_my_club,p_opponent_club_id,auth.uid(),p_kickoff_at,left(coalesce(p_message,''),240)) returning id into v_id;
 return v_id;
end $$;

create or replace function public.footballino_respond_friendly(p_match_id uuid,p_accept boolean)
returns void language plpgsql security invoker set search_path=public as $$
declare v_match public.friendly_matches%rowtype;
begin
 select * into v_match from public.friendly_matches where id=p_match_id for update;
 if not found then raise exception 'درخواست مسابقه پیدا نشد'; end if;
 if v_match.status <> 'pending' then raise exception 'این درخواست قبلاً تعیین تکلیف شده است'; end if;
 if not exists(select 1 from public.clubs where id=v_match.away_club_id and owner_id=auth.uid()) then raise exception 'فقط باشگاه دعوت‌شده می‌تواند پاسخ دهد'; end if;
 update public.friendly_matches set status=case when p_accept then 'accepted' else 'declined' end, responded_at=now() where id=p_match_id;
end $$;

create or replace function public.footballino_cancel_friendly(p_match_id uuid)
returns void language plpgsql security invoker set search_path=public as $$
begin
 update public.friendly_matches set status='cancelled',responded_at=now()
 where id=p_match_id and status='pending' and requested_by=auth.uid()
 and exists(select 1 from public.clubs where id=home_club_id and owner_id=auth.uid());
 if not found then raise exception 'فقط درخواست‌دهنده می‌تواند درخواست در انتظار را لغو کند'; end if;
end $$;
grant execute on function public.footballino_request_friendly(uuid,timestamptz,text) to authenticated;
grant execute on function public.footballino_respond_friendly(uuid,boolean) to authenticated;
grant execute on function public.footballino_cancel_friendly(uuid) to authenticated;
