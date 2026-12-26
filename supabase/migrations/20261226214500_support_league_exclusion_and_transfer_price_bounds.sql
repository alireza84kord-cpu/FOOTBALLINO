-- Keep the reserved Support system account outside every league pyramid.
create or replace function private.footballino_block_support_league_entry()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_owner uuid; v_username text;
begin
 select c.owner_id into v_owner from public.clubs c where c.id=new.club_id;
 select lower(p.username) into v_username from public.profiles p where p.user_id=coalesce(new.owner_id,v_owner);
 if v_username='support' or exists(select 1 from public.profiles p where p.user_id=v_owner and lower(p.username)='support') then
  raise exception 'SUPPORT_ACCOUNT_EXCLUDED_FROM_LEAGUES';
 end if;
 return new;
end $$;
drop trigger if exists footballino_block_support_league_entry on public.league_entries;
create trigger footballino_block_support_league_entry before insert or update of club_id,owner_id on public.league_entries
for each row execute function private.footballino_block_support_league_entry();
delete from public.league_entries le using public.clubs c,public.profiles p where le.club_id=c.id and p.user_id=c.owner_id and lower(p.username)='support';
update public.economy_config set minimum_price=400,updated_at=now() where id='global';
create or replace function private.footballino_create_listing(p_player_id uuid,p_price bigint,p_currency text default 'coins')
returns uuid language plpgsql security definer set search_path=''
as $function$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_player public.players%rowtype; v_cfg public.economy_config%rowtype; v_count integer; v_price bigint; v_age_factor numeric; v_potential_factor numeric; v_listing uuid;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_currency not in ('coins','diamonds') then raise exception 'INVALID_CURRENCY'; end if;
 select * into v_club from public.clubs where owner_id=v_uid and status='active' for update;
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 select count(*) into v_count from public.players where club_id=v_club.id;
 if v_count<=17 then raise exception 'MINIMUM_SQUAD_SIZE_17'; end if;
 select * into v_player from public.players where id=p_player_id and club_id=v_club.id for update;
 if not found then raise exception 'PLAYER_NOT_OWNED'; end if;
 if v_player.last_transferred_at is not null and v_player.last_transferred_at>now()-interval '24 hours' then raise exception 'PLAYER_TRANSFER_COOLDOWN_24H'; end if;
 if exists(select 1 from public.market_listings where player_id=p_player_id and status='active') then raise exception 'PLAYER_ALREADY_LISTED'; end if;
 select * into v_cfg from public.economy_config where id='global';
 if not found then raise exception 'ECONOMY_CONFIG_NOT_FOUND'; end if;
 v_age_factor:=greatest(.35,1-greatest(0,v_player.age-v_cfg.prime_age)*v_cfg.age_penalty_percent/100);
 v_potential_factor:=1+((v_player.potential-v_player.overall)::numeric/100)*(v_cfg.potential_premium_percent/100);
 v_price:=least(10000,greatest(400,v_cfg.minimum_price,round(v_cfg.player_base_price*power(v_player.overall::numeric/50,v_cfg.rating_exponent)*v_age_factor*v_potential_factor)::bigint));
 insert into public.market_listings(player_id,seller_club_id,asking_price,currency) values(p_player_id,v_club.id,v_price,p_currency) returning id into v_listing;
 return v_listing;
end $function$;
