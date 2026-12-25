-- Stadium match-day revenue and weekly venue upkeep.
alter table public.economy_config add column if not exists ticket_price_coins bigint not null default 25 check(ticket_price_coins between 1 and 10000), add column if not exists stadium_weekly_maintenance_per_level bigint not null default 250 check(stadium_weekly_maintenance_per_level between 0 and 10000000);
alter table public.club_finance_state add column if not exists last_maintenance_at timestamptz not null default now(), add column if not exists maintenance_debt bigint not null default 0 check(maintenance_debt>=0);
create or replace function private.footballino_stadium_capacity(p_level smallint) returns integer language sql immutable set search_path='' as $$ select case p_level when 1 then 5000 when 2 then 9000 when 3 then 15000 when 4 then 22000 when 5 then 30000 when 6 then 38000 when 7 then 46000 when 8 then 56000 when 9 then 70000 else 0 end $$;
create or replace function private.footballino_calculate_ticket_revenue(p_supporters integer,p_level smallint,p_ticket_price bigint) returns table(attendance integer,revenue bigint) language sql immutable set search_path='' as $$ select least(greatest(coalesce(p_supporters,0),0),private.footballino_stadium_capacity(p_level)),least(greatest(coalesce(p_supporters,0),0),private.footballino_stadium_capacity(p_level))::bigint*greatest(coalesce(p_ticket_price,0),0) $$;
create or replace function private.footballino_credit_home_match_revenue() returns trigger language plpgsql security definer set search_path='' as $$
declare v_home public.clubs%rowtype; v_price bigint; v_attendance integer; v_revenue bigint;
begin
 if new.status not in ('played','forfeit') or old.status in ('played','forfeit') then return new; end if;
 select * into v_home from public.clubs where id=new.home_club_id and status='active' for update;
 if not found then return new; end if;
 select ticket_price_coins into v_price from public.economy_config where id='global';
 select attendance,revenue into v_attendance,v_revenue from private.footballino_calculate_ticket_revenue(v_home.supporters,v_home.stadium_level,coalesce(v_price,25));
 if v_revenue<=0 then return new; end if;
 update public.wallets set coins=coins+v_revenue,updated_at=now() where user_id=v_home.owner_id;
 if not found then return new; end if;
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_home.owner_id,'coins',v_revenue,'match_ticket_revenue',new.id);
 return new;
end $$;
drop trigger if exists footballino_home_match_ticket_revenue on public.league_fixtures;
create trigger footballino_home_match_ticket_revenue after update of status on public.league_fixtures for each row execute function private.footballino_credit_home_match_revenue();
create or replace function private.footballino_process_club_payroll(p_club_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_club public.clubs%rowtype; v_state public.club_finance_state%rowtype; v_weeks integer; v_due bigint:=0; v_paid bigint:=0; v_maint_due bigint:=0; v_maint_paid bigint:=0; v_coins bigint; v_player bigint:=0; v_staff bigint:=0; v_rate bigint:=250;
begin
 select * into v_club from public.clubs where id=p_club_id and status='active' for update; if not found then return jsonb_build_object('ok',false,'reason','CLUB_INACTIVE'); end if;
 insert into public.club_finance_state(club_id,last_payroll_at,last_maintenance_at) values(p_club_id,now(),now()) on conflict(club_id) do nothing;
 select * into v_state from public.club_finance_state where club_id=p_club_id for update;
 select coalesce(sum(weekly_wage),0) into v_player from public.player_contracts where club_id=p_club_id and status='active' and expires_at>now();
 select coalesce(sum(weekly_wage),0) into v_staff from public.club_staff where club_id=p_club_id and status='active' and contract_expires_at>now();
 select coalesce(stadium_weekly_maintenance_per_level,250) into v_rate from public.economy_config where id='global';
 v_weeks:=greatest(0,floor(extract(epoch from(now()-v_state.last_payroll_at))/604800)::int);
 if v_weeks>0 then update public.club_finance_state set last_payroll_at=last_payroll_at+make_interval(days=>v_weeks*7),payroll_debt=payroll_debt+(v_player+v_staff)*v_weeks,updated_at=now() where club_id=p_club_id returning * into v_state; end if;
 v_weeks:=greatest(0,floor(extract(epoch from(now()-v_state.last_maintenance_at))/604800)::int);
 if v_weeks>0 then update public.club_finance_state set last_maintenance_at=last_maintenance_at+make_interval(days=>v_weeks*7),maintenance_debt=maintenance_debt+v_rate*v_club.stadium_level*v_weeks,updated_at=now() where club_id=p_club_id returning * into v_state; end if;
 v_due:=v_state.payroll_debt;
 if v_due>0 then update public.wallets set coins=coins-v_due,updated_at=now() where user_id=v_club.owner_id and coins>=v_due returning coins into v_coins; if found then insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_club.owner_id,'coins',-v_due,'weekly_payroll',p_club_id); update public.club_finance_state set payroll_debt=0,updated_at=now() where club_id=p_club_id returning * into v_state; v_paid:=v_due; end if; end if;
 v_maint_due:=v_state.maintenance_debt;
 if v_maint_due>0 then update public.wallets set coins=coins-v_maint_due,updated_at=now() where user_id=v_club.owner_id and coins>=v_maint_due returning coins into v_coins; if found then insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_club.owner_id,'coins',-v_maint_due,'stadium_maintenance',p_club_id); update public.club_finance_state set maintenance_debt=0,updated_at=now() where club_id=p_club_id returning * into v_state; v_maint_paid:=v_maint_due; end if; end if;
 return jsonb_build_object('ok',true,'payroll_paid',v_paid,'payroll_debt',v_state.payroll_debt,'maintenance_paid',v_maint_paid,'maintenance_debt',v_state.maintenance_debt,'weekly_player_wages',v_player,'weekly_staff_wages',v_staff,'weekly_stadium_maintenance',v_rate*v_club.stadium_level);
end $$;
revoke all on function private.footballino_stadium_capacity(smallint) from public,anon,authenticated;
revoke all on function private.footballino_calculate_ticket_revenue(integer,smallint,bigint) from public,anon,authenticated;
revoke all on function private.footballino_credit_home_match_revenue() from public,anon,authenticated;
