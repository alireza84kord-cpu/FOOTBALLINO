
create extension if not exists pgcrypto;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone text not null unique,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  coins bigint not null default 100000 check (coins >= 0),
  diamonds bigint not null default 100 check (diamonds >= 0),
  updated_at timestamptz not null default now()
);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null,
  supporters integer not null default 12000 check (supporters >= 0),
  stadium_level smallint not null default 1 check (stadium_level between 1 and 9),
  created_at timestamptz not null default now()
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  club_id uuid references public.clubs(id) on delete set null,
  full_name text not null,
  shirt_number smallint not null check (shirt_number between 1 and 99),
  role text not null check (role in ('GK','DEF','MID','ATT')),
  overall smallint not null default 50 check (overall between 1 and 100),
  age smallint not null default 22 check (age between 15 and 45),
  potential smallint not null default 60 check (potential between 1 and 100),
  speed smallint not null default 50 check (speed between 1 and 100),
  passing smallint not null default 50 check (passing between 1 and 100),
  shooting smallint not null default 50 check (shooting between 1 and 100),
  dribbling smallint not null default 50 check (dribbling between 1 and 100),
  defending smallint not null default 50 check (defending between 1 and 100),
  goalkeeping smallint not null default 10 check (goalkeeping between 1 and 100),
  stamina smallint not null default 100 check (stamina between 0 and 100),
  injury_until timestamptz,
  created_at timestamptz not null default now()
);

create table public.market_listings (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  seller_club_id uuid not null references public.clubs(id) on delete cascade,
  asking_price bigint not null check (asking_price > 0),
  currency text not null default 'coins' check (currency in ('coins','diamonds')),
  status text not null default 'active' check (status in ('active','sold','cancelled')),
  created_at timestamptz not null default now(),
  sold_at timestamptz
);

create unique index market_one_active_listing_per_player on public.market_listings(player_id) where status='active';

create table public.stadium_prices (
  level smallint primary key check (level between 1 and 9),
  coins bigint not null default 0 check (coins >= 0),
  diamonds bigint not null default 0 check (diamonds >= 0),
  updated_at timestamptz not null default now()
);
insert into public.stadium_prices(level,coins,diamonds) values
(1,0,0),(2,25000,10),(3,60000,20),(4,120000,35),(5,220000,60),
(6,350000,90),(7,520000,130),(8,750000,180),(9,1000000,250)
on conflict(level) do nothing;

create table public.economy_config (
  id text primary key check (id='global'),
  player_base_price bigint not null default 2500 check (player_base_price > 0),
  rating_exponent numeric(4,2) not null default 2.15 check (rating_exponent between .5 and 4),
  prime_age smallint not null default 27 check (prime_age between 16 and 40),
  age_penalty_percent numeric(4,2) not null default 1.8 check (age_penalty_percent between 0 and 10),
  potential_premium_percent numeric(5,2) not null default 30 check (potential_premium_percent between 0 and 200),
  minimum_price bigint not null default 250 check (minimum_price >= 0),
  updated_at timestamptz not null default now()
);
insert into public.economy_config(id) values('global') on conflict do nothing;

create table public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  skill text not null check (skill in ('speed','passing','shooting','dribbling','defending','goalkeeping')),
  coin_cost bigint not null check (coin_cost >= 0),
  created_at timestamptz not null default now()
);

create table public.medical_records (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  club_id uuid not null references public.clubs(id) on delete cascade,
  action text not null check (action in ('injury_report','treatment','recovery')),
  details text not null default '',
  cost_coins bigint not null default 0 check (cost_coins >= 0),
  created_at timestamptz not null default now()
);

create index players_club_id_idx on public.players(club_id);
create index market_status_created_idx on public.market_listings(status,created_at desc);
create index training_club_created_idx on public.training_sessions(club_id,created_at desc);
create index medical_club_created_idx on public.medical_records(club_id,created_at desc);

create or replace function public.footballino_on_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club_name text;
begin
  insert into public.profiles(user_id,phone,full_name)
  values(new.id, coalesce(new.phone,''), coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict(user_id) do update set phone=excluded.phone, full_name=excluded.full_name, updated_at=now();

  insert into public.wallets(user_id) values(new.id) on conflict(user_id) do nothing;
  v_club_name := coalesce(nullif(new.raw_user_meta_data->>'club_name',''), 'باشگاه ' || right(new.id::text,6));
  insert into public.clubs(owner_id,name) values(new.id,v_club_name) on conflict(owner_id) do nothing;

  insert into public.players(club_id,full_name,shirt_number,role,overall,age,potential,speed,passing,shooting,dribbling,defending,goalkeeping)
  select c.id, p.full_name, p.shirt_number, p.role, p.overall, p.age, p.potential,
         p.speed,p.passing,p.shooting,p.dribbling,p.defending,p.goalkeeping
  from public.clubs c
  cross join (values
    ('دروازه‌بان اصلی',1,'GK',72,26,76,45,60,20,35,42,74),
    ('مدافع راست',2,'DEF',65,24,72,70,58,42,55,66,12),
    ('مدافع میانی ۱',3,'DEF',68,27,70,55,62,38,48,72,10),
    ('مدافع میانی ۲',4,'DEF',66,25,73,58,60,35,50,70,10),
    ('مدافع چپ',5,'DEF',64,23,75,72,57,40,56,64,10),
    ('هافبک دفاعی',6,'MID',69,26,74,62,70,48,60,68,10),
    ('هافبک میانی',7,'MID',70,24,80,68,74,62,70,58,10),
    ('هافبک میانی ۲',8,'MID',67,28,68,60,72,55,65,62,10),
    ('وینگر راست',9,'ATT',71,22,84,82,65,70,78,35,10),
    ('مهاجم نوک',10,'ATT',74,25,79,72,58,80,72,32,10),
    ('وینگر چپ',11,'ATT',70,23,83,84,64,68,80,34,10),
    ('دروازه‌بان ذخیره',12,'GK',60,21,72,40,52,18,30,38,62),
    ('مدافع ذخیره ۱',13,'DEF',59,22,70,64,52,32,45,60,10),
    ('مدافع ذخیره ۲',14,'DEF',58,24,65,56,54,30,44,61,10),
    ('مدافع ذخیره ۳',15,'DEF',57,20,72,66,50,30,43,58,10),
    ('هافبک ذخیره ۱',16,'MID',60,21,75,62,65,48,60,50,10),
    ('هافبک ذخیره ۲',17,'MID',58,23,68,58,62,44,57,52,10),
    ('هافبک ذخیره ۳',18,'MID',56,20,73,64,60,40,54,49,10),
    ('مهاجم ذخیره ۱',19,'ATT',61,22,76,70,50,65,64,28,10),
    ('مهاجم ذخیره ۲',20,'ATT',58,19,80,76,48,60,68,26,10),
    ('مهاجم ذخیره ۳',21,'ATT',55,21,70,68,46,58,61,25,10),
    ('مهاجم ذخیره ۴',22,'ATT',54,20,74,72,45,56,60,24,10)
  ) as p(full_name,shirt_number,role,overall,age,potential,speed,passing,shooting,dribbling,defending,goalkeeping)
  where c.owner_id=new.id
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists footballino_auth_user_created on auth.users;
create trigger footballino_auth_user_created
after insert on auth.users
for each row execute function public.footballino_on_signup();

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.clubs enable row level security;
alter table public.players enable row level security;
alter table public.market_listings enable row level security;
alter table public.stadium_prices enable row level security;
alter table public.economy_config enable row level security;
alter table public.training_sessions enable row level security;
alter table public.medical_records enable row level security;

revoke all on public.profiles,public.wallets,public.clubs,public.players,public.market_listings,public.stadium_prices,public.economy_config,public.training_sessions,public.medical_records from anon,authenticated;
grant select,update on public.profiles to authenticated;
grant select on public.wallets,public.clubs,public.players,public.market_listings,public.stadium_prices,public.economy_config,public.training_sessions,public.medical_records to authenticated;

create policy profiles_read_self on public.profiles for select to authenticated using ((select auth.uid())=user_id);
create policy profiles_update_self on public.profiles for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy wallets_read_self on public.wallets for select to authenticated using ((select auth.uid())=user_id);
create policy clubs_read_owner on public.clubs for select to authenticated using ((select auth.uid())=owner_id);
create policy players_read_own_or_listed on public.players for select to authenticated using (
  exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=(select auth.uid()))
  or exists(select 1 from public.market_listings ml where ml.player_id=players.id and ml.status='active')
);
create policy listings_read_active_or_own on public.market_listings for select to authenticated using (
  status='active' or exists(select 1 from public.clubs c where c.id=seller_club_id and c.owner_id=(select auth.uid()))
);
create policy stadium_prices_read_auth on public.stadium_prices for select to authenticated using (true);
create policy economy_config_read_auth on public.economy_config for select to authenticated using (true);
create policy training_read_own on public.training_sessions for select to authenticated using (exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=(select auth.uid())));
create policy medical_read_own on public.medical_records for select to authenticated using (exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=(select auth.uid())));

create or replace function public.footballino_is_admin()
returns boolean language sql stable
set search_path=''
as $$ select coalesce(auth.jwt()->'app_metadata'->>'role'='admin',false) $$;

create or replace function public.footballino_purchase_stadium(p_target_level smallint,p_currency text)
returns jsonb language plpgsql security definer
set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_price bigint; v_wallet public.wallets%rowtype;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_currency not in ('coins','diamonds') then raise exception 'INVALID_CURRENCY'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update;
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 if p_target_level<>v_club.stadium_level+1 or p_target_level not between 1 and 9 then raise exception 'INVALID_STADIUM_LEVEL'; end if;
 select case when p_currency='coins' then coins else diamonds end into v_price from public.stadium_prices where level=p_target_level;
 select * into v_wallet from public.wallets where user_id=v_uid for update;
 if p_currency='coins' then
   if v_wallet.coins<v_price then raise exception 'INSUFFICIENT_FUNDS'; end if;
   update public.wallets set coins=coins-v_price,updated_at=now() where user_id=v_uid returning * into v_wallet;
 else
   if v_wallet.diamonds<v_price then raise exception 'INSUFFICIENT_FUNDS'; end if;
   update public.wallets set diamonds=diamonds-v_price,updated_at=now() where user_id=v_uid returning * into v_wallet;
 end if;
 update public.clubs set stadium_level=p_target_level where id=v_club.id;
 return jsonb_build_object('ok',true,'level',p_target_level,'currency',p_currency,'price',v_price,'coins',v_wallet.coins,'diamonds',v_wallet.diamonds);
end $$;

create or replace function public.footballino_create_listing(p_player_id uuid,p_price bigint,p_currency text default 'coins')
returns uuid language plpgsql security definer
set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_listing uuid;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_price<=0 or p_currency not in ('coins','diamonds') then raise exception 'INVALID_PRICE'; end if;
 select * into v_club from public.clubs where owner_id=v_uid;
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 if not exists(select 1 from public.players where id=p_player_id and club_id=v_club.id) then raise exception 'PLAYER_NOT_OWNED'; end if;
 insert into public.market_listings(player_id,seller_club_id,asking_price,currency)
 values(p_player_id,v_club.id,p_price,p_currency) returning id into v_listing;
 return v_listing;
end $$;

create or replace function public.footballino_cancel_listing(p_listing_id uuid)
returns boolean language plpgsql security definer
set search_path=''
as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 update public.market_listings ml set status='cancelled'
 where ml.id=p_listing_id and ml.status='active'
 and exists(select 1 from public.clubs c where c.id=ml.seller_club_id and c.owner_id=v_uid);
 return found;
end $$;

create or replace function public.footballino_buy_player(p_listing_id uuid)
returns jsonb language plpgsql security definer
set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_buyer public.clubs%rowtype; v_listing public.market_listings%rowtype; v_wallet public.wallets%rowtype; v_seller_uid uuid;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_buyer from public.clubs where owner_id=v_uid for update;
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 select * into v_listing from public.market_listings where id=p_listing_id and status='active' for update;
 if not found then raise exception 'LISTING_NOT_FOUND'; end if;
 if v_listing.seller_club_id=v_buyer.id then raise exception 'CANNOT_BUY_OWN_PLAYER'; end if;
 select owner_id into v_seller_uid from public.clubs where id=v_listing.seller_club_id;
 select * into v_wallet from public.wallets where user_id=v_uid for update;
 if v_listing.currency='coins' then
   if v_wallet.coins<v_listing.asking_price then raise exception 'INSUFFICIENT_FUNDS'; end if;
   update public.wallets set coins=coins-v_listing.asking_price where user_id=v_uid;
   update public.wallets w set coins=coins+v_listing.asking_price from public.clubs c where c.id=v_listing.seller_club_id and w.user_id=c.owner_id;
 else
   if v_wallet.diamonds<v_listing.asking_price then raise exception 'INSUFFICIENT_FUNDS'; end if;
   update public.wallets set diamonds=diamonds-v_listing.asking_price where user_id=v_uid;
   update public.wallets w set diamonds=diamonds+v_listing.asking_price from public.clubs c where c.id=v_listing.seller_club_id and w.user_id=c.owner_id;
 end if;
 update public.players set club_id=v_buyer.id where id=v_listing.player_id;
 update public.market_listings set status='sold',sold_at=now() where id=p_listing_id;
 return jsonb_build_object('ok',true,'player_id',v_listing.player_id,'price',v_listing.asking_price,'currency',v_listing.currency);
end $$;

create or replace function public.footballino_train_player(p_player_id uuid,p_skill text)
returns jsonb language plpgsql security definer
set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_player public.players%rowtype; v_cost bigint:=500;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_skill not in ('speed','passing','shooting','dribbling','defending','goalkeeping') then raise exception 'INVALID_SKILL'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update;
 select * into v_player from public.players where id=p_player_id and club_id=v_club.id for update;
 if not found then raise exception 'PLAYER_NOT_OWNED'; end if;
 if v_player.stamina<20 then raise exception 'PLAYER_NEEDS_RECOVERY'; end if;
 if exists(select 1 from public.training_sessions where player_id=p_player_id and created_at>now()-interval '20 hours') then raise exception 'TRAINING_COOLDOWN'; end if;
 update public.wallets set coins=coins-v_cost where user_id=v_uid and coins>=v_cost;
 if not found then raise exception 'INSUFFICIENT_FUNDS'; end if;
 execute format('update public.players set %I=least(100,%I+1), stamina=greatest(0,stamina-12) where id=$1',p_skill,p_skill) using p_player_id;
 insert into public.training_sessions(player_id,club_id,skill,coin_cost) values(p_player_id,v_club.id,p_skill,v_cost);
 return jsonb_build_object('ok',true,'skill',p_skill,'cost',v_cost);
end $$;

create or replace function public.footballino_treat_player(p_player_id uuid)
returns jsonb language plpgsql security definer
set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_player public.players%rowtype; v_cost bigint:=1200;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update;
 select * into v_player from public.players where id=p_player_id and club_id=v_club.id for update;
 if not found then raise exception 'PLAYER_NOT_OWNED'; end if;
 if v_player.injury_until is null or v_player.injury_until<=now() then raise exception 'PLAYER_NOT_INJURED'; end if;
 update public.wallets set coins=coins-v_cost where user_id=v_uid and coins>=v_cost;
 if not found then raise exception 'INSUFFICIENT_FUNDS'; end if;
 update public.players set injury_until=now()+interval '1 hour' where id=p_player_id;
 insert into public.medical_records(player_id,club_id,action,details,cost_coins) values(p_player_id,v_club.id,'treatment','درمان سریع و بازگشت به تمرین',v_cost);
 return jsonb_build_object('ok',true,'cost',v_cost);
end $$;

create or replace function public.footballino_admin_update_economy(
 p_stadium_prices jsonb,p_player_base_price bigint,p_rating_exponent numeric,p_prime_age smallint,
 p_age_penalty_percent numeric,potential_premium_percent numeric,p_minimum_price bigint
)
returns boolean language plpgsql security definer
set search_path=''
as $$
declare v record;
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 if jsonb_typeof(p_stadium_prices)<>'array' or jsonb_array_length(p_stadium_prices)<>9 then raise exception 'INVALID_STADIUM_PRICES'; end if;
 if p_player_base_price<=0 or p_rating_exponent not between .5 and 4 or p_prime_age not between 16 and 40
    or p_age_penalty_percent not between 0 and 10 or p_potential_premium_percent not between 0 and 200 or p_minimum_price<0 then raise exception 'INVALID_PLAYER_PRICING'; end if;
 for v in select value from jsonb_array_elements(p_stadium_prices) loop
   if coalesce((v.value->>'coins')::bigint,-1)<0 or coalesce((v.value->>'diamonds')::bigint,-1)<0 then raise exception 'INVALID_PRICE'; end if;
 end loop;
 update public.stadium_prices sp set coins=(p_stadium_prices->(sp.level-1)->>'coins')::bigint,
   diamonds=(p_stadium_prices->(sp.level-1)->>'diamonds')::bigint,updated_at=now();
 update public.economy_config set player_base_price=p_player_base_price,rating_exponent=p_rating_exponent,
   prime_age=p_prime_age,age_penalty_percent=p_age_penalty_percent,
   potential_premium_percent=p_potential_premium_percent,minimum_price=p_minimum_price,updated_at=now()
 where id='global';
 return true;
end $$;

revoke all on function public.footballino_purchase_stadium(smallint,text) from public,anon;
revoke all on function public.footballino_create_listing(uuid,bigint,text) from public,anon;
revoke all on function public.footballino_cancel_listing(uuid) from public,anon;
revoke all on function public.footballino_buy_player(uuid) from public,anon;
revoke all on function public.footballino_train_player(uuid,text) from public,anon;
revoke all on function public.footballino_treat_player(uuid) from public,anon;
revoke all on function public.footballino_admin_update_economy(jsonb,bigint,numeric,smallint,numeric,numeric,bigint) from public,anon;
grant execute on function public.footballino_purchase_stadium(smallint,text) to authenticated;
grant execute on function public.footballino_create_listing(uuid,bigint,text) to authenticated;
grant execute on function public.footballino_cancel_listing(uuid) to authenticated;
grant execute on function public.footballino_buy_player(uuid) to authenticated;
grant execute on function public.footballino_train_player(uuid,text) to authenticated;
grant execute on function public.footballino_treat_player(uuid) to authenticated;
grant execute on function public.footballino_admin_update_economy(jsonb,bigint,numeric,smallint,numeric,numeric,bigint) to authenticated;

revoke all on function public.footballino_on_signup() from public,anon,authenticated;
