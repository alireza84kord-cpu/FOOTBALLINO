create or replace function public.footballino_alliance_create(p_name text,p_description text default '')
returns uuid language plpgsql security definer set search_path='public' as $$
declare v_uid uuid:=auth.uid();v_club uuid;v_id uuid;v_cost bigint;v_wallet public.wallets%rowtype;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED';end if;
 select id into v_club from public.clubs where owner_id=v_uid and status='active' for update;
 if v_club is null then raise exception 'ACTIVE_CLUB_REQUIRED';end if;
 if exists(select 1 from public.alliance_members where club_id=v_club) then raise exception 'CLUB_ALREADY_IN_ALLIANCE';end if;
 if char_length(trim(coalesce(p_name,''))) not between 3 and 32 then raise exception 'INVALID_ALLIANCE_NAME';end if;
 select amount into v_cost from public.game_feature_prices where feature_key='alliance_create' and enabled;
 if v_cost is null then raise exception 'FEATURE_DISABLED';end if;
 select * into v_wallet from public.wallets where user_id=v_uid for update;
 if not found or v_wallet.coins<v_cost then raise exception 'INSUFFICIENT_FUNDS';end if;
 if v_cost>0 then update public.wallets set coins=coins-v_cost,updated_at=now() where user_id=v_uid;end if;
 insert into public.alliances(name,description,leader_club_id) values(trim(p_name),left(coalesce(p_description,''),240),v_club) returning id into v_id;
 insert into public.alliance_members(alliance_id,club_id,role,status,joined_at) values(v_id,v_club,'leader','active',now());
 if v_cost>0 then insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',-v_cost,'alliance_create',v_id);end if;
 return v_id;
end $$;
create or replace function private.footballino_credit_home_match_revenue()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_home public.clubs%rowtype;v_price bigint;v_attendance integer;v_revenue bigint;
begin
 if new.status<>'played' or old.status='played' then return new;end if;
 select * into v_home from public.clubs where id=new.home_club_id and status='active' for update;
 if not found then return new;end if;
 select amount into v_price from public.game_feature_prices where feature_key='ticket_price' and enabled;
 if not found then return new;end if;
 select attendance,revenue into v_attendance,v_revenue from private.footballino_calculate_ticket_revenue(v_home.supporters,v_home.stadium_level,coalesce(v_price,25));
 if v_revenue<=0 then return new;end if;
 update public.wallets set coins=coins+v_revenue,updated_at=now() where user_id=v_home.owner_id;
 if not found then return new;end if;
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_home.owner_id,'coins',v_revenue,'match_ticket_revenue',new.id);
 return new;
end $$;
create or replace function private.footballino_admin_upsert_feature_price(p_feature_key text,p_title text,p_currency text,p_amount bigint,p_enabled boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 if p_feature_key !~ '^[a-z][a-z0-9_]{1,63}$' or nullif(trim(p_title),'') is null or p_currency not in ('coins','diamonds') or p_amount<0 then raise exception 'INVALID_FEATURE_PRICE';end if;
 if p_currency<>'coins' then raise exception 'FEATURE_CURRENCY_UNSUPPORTED';end if;
 insert into public.game_feature_prices(feature_key,title,currency,amount,enabled,updated_at) values(p_feature_key,trim(p_title),p_currency,p_amount,p_enabled,now())
 on conflict(feature_key) do update set title=excluded.title,currency=excluded.currency,amount=excluded.amount,enabled=excluded.enabled,updated_at=now();return true;
end $$;