
create table if not exists public.wallet_transactions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 currency text not null check(currency in ('coins','diamonds')),
 amount bigint not null check(amount<>0),
 reason text not null,
 reference_id uuid,
 created_at timestamptz not null default now()
);
create index if not exists wallet_transactions_user_created_idx on public.wallet_transactions(user_id,created_at desc);
alter table public.wallet_transactions enable row level security;
revoke all on public.wallet_transactions from anon,authenticated;
grant select on public.wallet_transactions to authenticated;
create policy wallet_transactions_read_self on public.wallet_transactions for select to authenticated using((select auth.uid())=user_id);

create or replace function private.footballino_purchase_stadium(p_target_level smallint,p_currency text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_price bigint; v_wallet public.wallets%rowtype;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_currency not in ('coins','diamonds') then raise exception 'INVALID_CURRENCY'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update;
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 if p_target_level<>v_club.stadium_level+1 or p_target_level not between 1 and 9 then raise exception 'INVALID_STADIUM_LEVEL'; end if;
 select case when p_currency='coins' then coins else diamonds end into v_price from public.stadium_prices where level=p_target_level;
 if v_price is null then raise exception 'PRICE_NOT_CONFIGURED'; end if;
 select * into v_wallet from public.wallets where user_id=v_uid for update;
 if p_currency='coins' then
   if v_wallet.coins<v_price then raise exception 'INSUFFICIENT_FUNDS'; end if;
   update public.wallets set coins=coins-v_price,updated_at=now() where user_id=v_uid returning * into v_wallet;
 else
   if v_wallet.diamonds<v_price then raise exception 'INSUFFICIENT_FUNDS'; end if;
   update public.wallets set diamonds=diamonds-v_price,updated_at=now() where user_id=v_uid returning * into v_wallet;
 end if;
 update public.clubs set stadium_level=p_target_level where id=v_club.id;
 if v_price>0 then insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,p_currency,-v_price,'stadium_upgrade',v_club.id); end if;
 return jsonb_build_object('ok',true,'level',p_target_level,'currency',p_currency,'price',v_price,'coins',v_wallet.coins,'diamonds',v_wallet.diamonds);
end $$;

create or replace function private.footballino_buy_player(p_listing_id uuid)
returns jsonb language plpgsql security definer set search_path=''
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
 if v_seller_uid is null then raise exception 'SELLER_NOT_FOUND'; end if;
 perform 1 from public.wallets where user_id in (v_uid,v_seller_uid) order by user_id for update;
 select * into v_wallet from public.wallets where user_id=v_uid;
 if v_listing.currency='coins' then
   if v_wallet.coins<v_listing.asking_price then raise exception 'INSUFFICIENT_FUNDS'; end if;
   update public.wallets set coins=coins-v_listing.asking_price,updated_at=now() where user_id=v_uid;
   update public.wallets set coins=coins+v_listing.asking_price,updated_at=now() where user_id=v_seller_uid;
 else
   if v_wallet.diamonds<v_listing.asking_price then raise exception 'INSUFFICIENT_FUNDS'; end if;
   update public.wallets set diamonds=diamonds-v_listing.asking_price,updated_at=now() where user_id=v_uid;
   update public.wallets set diamonds=diamonds+v_listing.asking_price,updated_at=now() where user_id=v_seller_uid;
 end if;
 update public.players set club_id=v_buyer.id where id=v_listing.player_id;
 update public.market_listings set status='sold',sold_at=now() where id=p_listing_id;
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values
 (v_uid,v_listing.currency,-v_listing.asking_price,'market_purchase',p_listing_id),
 (v_seller_uid,v_listing.currency,v_listing.asking_price,'market_sale',p_listing_id);
 return jsonb_build_object('ok',true,'player_id',v_listing.player_id,'price',v_listing.asking_price,'currency',v_listing.currency);
end $$;

create or replace function private.footballino_train_player(p_player_id uuid,p_skill text)
returns jsonb language plpgsql security definer set search_path=''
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
 update public.wallets set coins=coins-v_cost,updated_at=now() where user_id=v_uid and coins>=v_cost;
 if not found then raise exception 'INSUFFICIENT_FUNDS'; end if;
 execute format('update public.players set %I=least(100,%I+1), stamina=greatest(0,stamina-12), overall=case when role=''GK'' then least(100,goalkeeping+1) else round((speed+passing+shooting+dribbling+defending+case when $2=''shooting'' then 1 else 0 end)/5.0)::smallint end where id=$1',p_skill,p_skill) using p_player_id,p_skill;
 insert into public.training_sessions(player_id,club_id,skill,coin_cost) values(p_player_id,v_club.id,p_skill,v_cost);
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',-v_cost,'player_training',p_player_id);
 return jsonb_build_object('ok',true,'skill',p_skill,'cost',v_cost);
end $$;

create or replace function private.footballino_treat_player(p_player_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_player public.players%rowtype; v_cost bigint:=1200;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update;
 select * into v_player from public.players where id=p_player_id and club_id=v_club.id for update;
 if not found then raise exception 'PLAYER_NOT_OWNED'; end if;
 if v_player.injury_until is null or v_player.injury_until<=now() then raise exception 'PLAYER_NOT_INJURED'; end if;
 update public.wallets set coins=coins-v_cost,updated_at=now() where user_id=v_uid and coins>=v_cost;
 if not found then raise exception 'INSUFFICIENT_FUNDS'; end if;
 update public.players set injury_until=null where id=p_player_id;
 insert into public.medical_records(player_id,club_id,action,details,cost_coins) values(p_player_id,v_club.id,'treatment','درمان کامل و بازگشت به ترکیب',v_cost);
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',-v_cost,'medical_treatment',p_player_id);
 return jsonb_build_object('ok',true,'cost',v_cost);
end $$;

create or replace function private.footballino_recover_player(p_player_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_player public.players%rowtype; v_cost bigint:=250;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update;
 select * into v_player from public.players where id=p_player_id and club_id=v_club.id for update;
 if not found then raise exception 'PLAYER_NOT_OWNED'; end if;
 if v_player.stamina>=100 then raise exception 'PLAYER_FULL_STAMINA'; end if;
 update public.wallets set coins=coins-v_cost,updated_at=now() where user_id=v_uid and coins>=v_cost;
 if not found then raise exception 'INSUFFICIENT_FUNDS'; end if;
 update public.players set stamina=100 where id=p_player_id;
 insert into public.medical_records(player_id,club_id,action,details,cost_coins) values(p_player_id,v_club.id,'recovery','ریکاوری کامل استقامت',v_cost);
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',-v_cost,'player_recovery',p_player_id);
 return jsonb_build_object('ok',true,'cost',v_cost);
end $$;

create or replace function private.footballino_update_supporters(p_supporters integer)
returns integer language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_value integer;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_supporters not between 0 and 250000 then raise exception 'INVALID_SUPPORTER_COUNT'; end if;
 update public.clubs set supporters=p_supporters where owner_id=v_uid returning supporters into v_value;
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 return v_value;
end $$;

grant execute on function private.footballino_recover_player(uuid) to authenticated;
grant execute on function private.footballino_update_supporters(integer) to authenticated;

create or replace function public.footballino_recover_player(p_player_id uuid)
returns jsonb language sql security invoker set search_path='' as $$ select private.footballino_recover_player(p_player_id) $$;
create or replace function public.footballino_update_supporters(p_supporters integer)
returns integer language sql security invoker set search_path='' as $$ select private.footballino_update_supporters(p_supporters) $$;
revoke all on function public.footballino_recover_player(uuid) from public,anon;
revoke all on function public.footballino_update_supporters(integer) from public,anon;
grant execute on function public.footballino_recover_player(uuid) to authenticated;
grant execute on function public.footballino_update_supporters(integer) to authenticated;
