create or replace function private.footballino_create_market_offer(
 p_listing_id uuid,p_offered_price bigint,p_currency text,p_weekly_wage bigint default 0,p_contract_days smallint default 180
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_buyer public.clubs%rowtype; v_listing public.market_listings%rowtype; v_id uuid;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_offered_price<=0 or p_currency not in ('coins','diamonds') or p_weekly_wage<0 or p_contract_days not between 30 and 730 then raise exception 'INVALID_OFFER_TERMS'; end if;
 select * into v_buyer from public.clubs where owner_id=v_uid for update;
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 select * into v_listing from public.market_listings where id=p_listing_id and status='active' for update;
 if not found then raise exception 'LISTING_NOT_FOUND'; end if;
 if v_listing.seller_club_id=v_buyer.id then raise exception 'CANNOT_OFFER_OWN_PLAYER'; end if;
 if v_listing.currency<>p_currency then raise exception 'CURRENCY_MISMATCH'; end if;
 update public.market_offers set status='expired',responded_at=now()
 where listing_id=v_listing.id and buyer_club_id=v_buyer.id and status='pending' and expires_at<=now();
 insert into public.market_offers(listing_id,player_id,buyer_club_id,seller_club_id,offered_price,currency,weekly_wage,contract_days)
 values(v_listing.id,v_listing.player_id,v_buyer.id,v_listing.seller_club_id,p_offered_price,p_currency,p_weekly_wage,p_contract_days)
 returning id into v_id;
 return v_id;
end $$;