
create table if not exists public.market_offers (
 id uuid primary key default gen_random_uuid(),
 listing_id uuid not null references public.market_listings(id) on delete cascade,
 player_id uuid not null references public.players(id) on delete cascade,
 buyer_club_id uuid not null references public.clubs(id) on delete cascade,
 seller_club_id uuid not null references public.clubs(id) on delete cascade,
 offered_price bigint not null check(offered_price>0),
 currency text not null check(currency in ('coins','diamonds')),
 weekly_wage bigint not null default 0 check(weekly_wage>=0),
 contract_days smallint not null default 180 check(contract_days between 30 and 730),
 status text not null default 'pending' check(status in ('pending','accepted','rejected','withdrawn','expired')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '72 hours',
 responded_at timestamptz
);
create unique index if not exists market_one_pending_offer_per_buyer_listing on public.market_offers(listing_id,buyer_club_id) where status='pending';
create index if not exists market_offers_buyer_status_idx on public.market_offers(buyer_club_id,status,created_at desc);
create index if not exists market_offers_seller_status_idx on public.market_offers(seller_club_id,status,created_at desc);
create table if not exists public.player_contracts (
 id uuid primary key default gen_random_uuid(),
 player_id uuid not null unique references public.players(id) on delete cascade,
 club_id uuid not null references public.clubs(id) on delete cascade,
 weekly_wage bigint not null default 0 check(weekly_wage>=0),
 signed_at timestamptz not null default now(),
 expires_at timestamptz not null,
 status text not null default 'active' check(status in ('active','expired','released')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists player_contracts_club_expiry_idx on public.player_contracts(club_id,expires_at);
alter table public.market_offers enable row level security;
alter table public.player_contracts enable row level security;
revoke all on public.market_offers,public.player_contracts from anon,authenticated;
grant select on public.market_offers,public.player_contracts to authenticated;
create policy market_offers_participant_read on public.market_offers for select to authenticated using (
 exists(select 1 from public.clubs c where c.id=buyer_club_id and c.owner_id=(select auth.uid()))
 or exists(select 1 from public.clubs c where c.id=seller_club_id and c.owner_id=(select auth.uid()))
);
create policy player_contracts_owner_read on public.player_contracts for select to authenticated using (
 exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=(select auth.uid()))
);
create or replace function private.footballino_seed_player_contract()
returns trigger language plpgsql security definer set search_path=''
as $$ begin
 if new.club_id is not null then
  insert into public.player_contracts(player_id,club_id,weekly_wage,signed_at,expires_at,status)
  values(new.id,new.club_id,0,now(),now()+interval '180 days','active')
  on conflict(player_id) do update set club_id=excluded.club_id,weekly_wage=0,signed_at=now(),
   expires_at=now()+interval '180 days',status='active',updated_at=now();
 end if; return new; end $$;
revoke all on function private.footballino_seed_player_contract() from public,anon,authenticated;
create trigger footballino_player_contract_seed after insert or update of club_id on public.players
for each row when(new.club_id is not null) execute function private.footballino_seed_player_contract();
insert into public.player_contracts(player_id,club_id,weekly_wage,signed_at,expires_at,status)
select id,club_id,0,now(),now()+interval '180 days','active' from public.players where club_id is not null
on conflict(player_id) do nothing;
create or replace function private.footballino_create_market_offer(p_listing_id uuid,p_offered_price bigint,p_currency text,p_weekly_wage bigint default 0,p_contract_days smallint default 180)
returns uuid language plpgsql security definer set search_path=''
as $$ declare v_uid uuid:=auth.uid(); v_buyer public.clubs%rowtype; v_listing public.market_listings%rowtype; v_id uuid;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_offered_price<=0 or p_currency not in ('coins','diamonds') or p_weekly_wage<0 or p_contract_days not between 30 and 730 then raise exception 'INVALID_OFFER_TERMS'; end if;
 select * into v_buyer from public.clubs where owner_id=v_uid for update;
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 select * into v_listing from public.market_listings where id=p_listing_id and status='active' for update;
 if not found then raise exception 'LISTING_NOT_FOUND'; end if;
 if v_listing.seller_club_id=v_buyer.id then raise exception 'CANNOT_OFFER_OWN_PLAYER'; end if;
 if v_listing.currency<>p_currency then raise exception 'CURRENCY_MISMATCH'; end if;
 insert into public.market_offers(listing_id,player_id,buyer_club_id,seller_club_id,offered_price,currency,weekly_wage,contract_days)
 values(v_listing.id,v_listing.player_id,v_buyer.id,v_listing.seller_club_id,p_offered_price,p_currency,p_weekly_wage,p_contract_days) returning id into v_id;
 return v_id;
end $$;
create or replace function private.footballino_respond_market_offer(p_offer_id uuid,p_accept boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$ declare v_uid uuid:=auth.uid(); v_offer public.market_offers%rowtype; v_listing public.market_listings%rowtype;
 v_buyer public.clubs%rowtype; v_seller public.clubs%rowtype; v_wallet public.wallets%rowtype;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_offer from public.market_offers where id=p_offer_id for update;
 if not found then raise exception 'OFFER_NOT_FOUND'; end if;
 if v_offer.status<>'pending' then raise exception 'OFFER_NOT_PENDING'; end if;
 if v_offer.expires_at<=now() then update public.market_offers set status='expired',responded_at=now() where id=p_offer_id; raise exception 'OFFER_EXPIRED'; end if;
 select * into v_seller from public.clubs where id=v_offer.seller_club_id for update;
 if not found or v_seller.owner_id<>v_uid then raise exception 'NOT_SELLER'; end if;
 if not p_accept then update public.market_offers set status='rejected',responded_at=now() where id=p_offer_id; return jsonb_build_object('ok',true,'status','rejected'); end if;
 select * into v_listing from public.market_listings where id=v_offer.listing_id for update;
 if not found or v_listing.status<>'active' or v_listing.player_id<>v_offer.player_id then raise exception 'LISTING_NOT_AVAILABLE'; end if;
 select * into v_buyer from public.clubs where id=v_offer.buyer_club_id for update;
 if not found then raise exception 'BUYER_CLUB_NOT_FOUND'; end if;
 perform 1 from public.wallets where user_id in(v_buyer.owner_id,v_seller.owner_id) order by user_id for update;
 select * into v_wallet from public.wallets where user_id=v_buyer.owner_id;
 if v_offer.currency='coins' then
  if v_wallet.coins<v_offer.offered_price then raise exception 'INSUFFICIENT_FUNDS'; end if;
  update public.wallets set coins=coins-v_offer.offered_price,updated_at=now() where user_id=v_buyer.owner_id;
  update public.wallets set coins=coins+v_offer.offered_price,updated_at=now() where user_id=v_seller.owner_id;
 else
  if v_wallet.diamonds<v_offer.offered_price then raise exception 'INSUFFICIENT_FUNDS'; end if;
  update public.wallets set diamonds=diamonds-v_offer.offered_price,updated_at=now() where user_id=v_buyer.owner_id;
  update public.wallets set diamonds=diamonds+v_offer.offered_price,updated_at=now() where user_id=v_seller.owner_id;
 end if;
 update public.players set club_id=v_buyer.id where id=v_offer.player_id and club_id=v_seller.id;
 if not found then raise exception 'PLAYER_OWNERSHIP_CHANGED'; end if;
 update public.market_listings set status='sold',sold_at=now() where id=v_listing.id;
 update public.market_offers set status='accepted',responded_at=now() where id=p_offer_id;
 update public.market_offers set status='rejected',responded_at=now() where listing_id=v_listing.id and id<>p_offer_id and status='pending';
 update public.player_contracts set club_id=v_buyer.id,weekly_wage=v_offer.weekly_wage,signed_at=now(),
  expires_at=now()+make_interval(days=>v_offer.contract_days),status='active',updated_at=now() where player_id=v_offer.player_id;
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values
 (v_buyer.owner_id,v_offer.currency,-v_offer.offered_price,'market_offer_purchase',p_offer_id),
 (v_seller.owner_id,v_offer.currency,v_offer.offered_price,'market_offer_sale',p_offer_id);
 return jsonb_build_object('ok',true,'status','accepted','player_id',v_offer.player_id,'price',v_offer.offered_price,'currency',v_offer.currency);
end $$;
create or replace function private.footballino_withdraw_market_offer(p_offer_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$ declare v_uid uuid:=auth.uid(); begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 update public.market_offers o set status='withdrawn',responded_at=now() where o.id=p_offer_id and o.status='pending'
 and exists(select 1 from public.clubs c where c.id=o.buyer_club_id and c.owner_id=v_uid);
 return found; end $$;
create or replace function private.footballino_update_player_contract(p_player_id uuid,p_weekly_wage bigint,p_contract_days smallint)
returns jsonb language plpgsql security definer set search_path=''
as $$ declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_weekly_wage<0 or p_contract_days not between 30 and 730 then raise exception 'INVALID_CONTRACT_TERMS'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update;
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 if not exists(select 1 from public.players where id=p_player_id and club_id=v_club.id) then raise exception 'PLAYER_NOT_OWNED'; end if;
 insert into public.player_contracts(player_id,club_id,weekly_wage,signed_at,expires_at,status)
 values(p_player_id,v_club.id,p_weekly_wage,now(),now()+make_interval(days=>p_contract_days),'active')
 on conflict(player_id) do update set club_id=excluded.club_id,weekly_wage=excluded.weekly_wage,signed_at=now(),
 expires_at=excluded.expires_at,status='active',updated_at=now();
 return jsonb_build_object('ok',true,'weekly_wage',p_weekly_wage,'contract_days',p_contract_days);
end $$;
revoke all on function private.footballino_create_market_offer(uuid,bigint,text,bigint,smallint) from public,anon;
revoke all on function private.footballino_respond_market_offer(uuid,boolean) from public,anon;
revoke all on function private.footballino_withdraw_market_offer(uuid) from public,anon;
revoke all on function private.footballino_update_player_contract(uuid,bigint,smallint) from public,anon;
grant execute on function private.footballino_create_market_offer(uuid,bigint,text,bigint,smallint) to authenticated;
grant execute on function private.footballino_respond_market_offer(uuid,boolean) to authenticated;
grant execute on function private.footballino_withdraw_market_offer(uuid) to authenticated;
grant execute on function private.footballino_update_player_contract(uuid,bigint,smallint) to authenticated;
create or replace function public.footballino_create_market_offer(p_listing_id uuid,p_offered_price bigint,p_currency text,p_weekly_wage bigint default 0,p_contract_days smallint default 180)
returns uuid language sql security invoker set search_path='' as $$ select private.footballino_create_market_offer($1,$2,$3,$4,$5) $$;
create or replace function public.footballino_respond_market_offer(p_offer_id uuid,p_accept boolean)
returns jsonb language sql security invoker set search_path='' as $$ select private.footballino_respond_market_offer($1,$2) $$;
create or replace function public.footballino_withdraw_market_offer(p_offer_id uuid)
returns boolean language sql security invoker set search_path='' as $$ select private.footballino_withdraw_market_offer($1) $$;
create or replace function public.footballino_update_player_contract(p_player_id uuid,p_weekly_wage bigint,p_contract_days smallint)
returns jsonb language sql security invoker set search_path='' as $$ select private.footballino_update_player_contract($1,$2,$3) $$;
revoke all on function public.footballino_create_market_offer(uuid,bigint,text,bigint,smallint) from public,anon;
revoke all on function public.footballino_respond_market_offer(uuid,boolean) from public,anon;
revoke all on function public.footballino_withdraw_market_offer(uuid) from public,anon;
revoke all on function public.footballino_update_player_contract(uuid,bigint,smallint) from public,anon;
grant execute on function public.footballino_create_market_offer(uuid,bigint,text,bigint,smallint) to authenticated;
grant execute on function public.footballino_respond_market_offer(uuid,boolean) to authenticated;
grant execute on function public.footballino_withdraw_market_offer(uuid) to authenticated;
grant execute on function public.footballino_update_player_contract(uuid,bigint,smallint) to authenticated;
