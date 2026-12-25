create extension if not exists pg_cron;
alter table public.club_staff add column if not exists weekly_wage bigint not null default 0 check(weekly_wage>=0);
create table if not exists public.club_finance_state(club_id uuid primary key references public.clubs(id) on delete cascade,last_payroll_at timestamptz not null default now(),payroll_debt bigint not null default 0 check(payroll_debt>=0),updated_at timestamptz not null default now());
alter table public.club_finance_state enable row level security;
revoke all on public.club_finance_state from anon,authenticated;
grant select on public.club_finance_state to authenticated;
drop policy if exists club_finance_owner_read on public.club_finance_state;
create policy club_finance_owner_read on public.club_finance_state for select to authenticated using(exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=(select auth.uid())));
insert into public.club_finance_state(club_id,last_payroll_at) select id,now() from public.clubs on conflict(club_id) do nothing;
create or replace function private.footballino_process_club_payroll(p_club_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_club public.clubs%rowtype; v_state public.club_finance_state%rowtype; v_weeks integer; v_due bigint:=0; v_paid bigint:=0; v_coins bigint;
begin
 select * into v_club from public.clubs where id=p_club_id and status='active' for update;
 if not found then return jsonb_build_object('ok',false,'reason','CLUB_INACTIVE'); end if;
 insert into public.club_finance_state(club_id,last_payroll_at) values(p_club_id,now()) on conflict(club_id) do nothing;
 select * into v_state from public.club_finance_state where club_id=p_club_id for update;
 v_weeks:=greatest(0,floor(extract(epoch from (now()-v_state.last_payroll_at))/604800)::int);
 if v_weeks>0 then
  select (coalesce((select sum(pc.weekly_wage) from public.player_contracts pc where pc.club_id=p_club_id and pc.status='active' and pc.expires_at>now()),0)+coalesce((select sum(cs.weekly_wage) from public.club_staff cs where cs.club_id=p_club_id and cs.status='active' and cs.contract_expires_at>now()),0))*v_weeks into v_due;
  update public.club_finance_state set last_payroll_at=last_payroll_at+make_interval(days=>v_weeks*7),payroll_debt=payroll_debt+v_due,updated_at=now() where club_id=p_club_id returning * into v_state;
 end if;
 v_due:=v_state.payroll_debt;
 if v_due>0 then
  update public.wallets set coins=coins-v_due,updated_at=now() where user_id=v_club.owner_id and coins>=v_due returning coins into v_coins;
  if found then
   insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_club.owner_id,'coins',-v_due,'weekly_payroll',p_club_id);
   update public.club_finance_state set payroll_debt=0,updated_at=now() where club_id=p_club_id;
   v_paid:=v_due; v_due:=0;
  end if;
 end if;
 return jsonb_build_object('ok',true,'weeks_processed',v_weeks,'paid',v_paid,'outstanding_debt',v_due,'last_payroll_at',v_state.last_payroll_at);
end $$;
create or replace function private.footballino_process_weekly_payroll() returns jsonb language plpgsql security definer set search_path='' as $$
declare v record; v_result jsonb; v_paid bigint:=0; v_debt bigint:=0;
begin
 for v in select id from public.clubs where status='active' order by id loop
  v_result:=private.footballino_process_club_payroll(v.id);
  v_paid:=v_paid+coalesce((v_result->>'paid')::bigint,0);
  v_debt:=v_debt+coalesce((v_result->>'outstanding_debt')::bigint,0);
 end loop;
 return jsonb_build_object('ok',true,'paid',v_paid,'outstanding_debt',v_debt);
end $$;
create or replace function public.footballino_settle_payroll() returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_club_id uuid;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select id into v_club_id from public.clubs where owner_id=v_uid and status='active';
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 return private.footballino_process_club_payroll(v_club_id);
end $$;
revoke all on function private.footballino_process_club_payroll(uuid) from public,anon,authenticated;
revoke all on function private.footballino_process_weekly_payroll() from public,anon,authenticated;
revoke all on function public.footballino_settle_payroll() from public,anon;
grant execute on function public.footballino_settle_payroll() to authenticated;
create or replace function private.footballino_train_player(p_player_id uuid,p_skill text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_player public.players%rowtype; v_cost bigint:=500; v_coach_tier integer:=0; v_gain integer:=1; v_new_skill integer;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_skill not in ('speed','passing','shooting','dribbling','defending','goalkeeping') then raise exception 'INVALID_SKILL'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update; if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 select * into v_player from public.players where id=p_player_id and club_id=v_club.id for update; if not found then raise exception 'PLAYER_NOT_OWNED'; end if;
 if v_player.role='GK' and p_skill<>'goalkeeping' then raise exception 'INVALID_GOALKEEPER_TRAINING'; end if;
 if v_player.role<>'GK' and p_skill='goalkeeping' then raise exception 'INVALID_OUTFIELD_TRAINING'; end if;
 if v_player.stamina<20 then raise exception 'PLAYER_NEEDS_RECOVERY'; end if;
 if exists(select 1 from public.training_sessions where player_id=p_player_id and created_at>now()-interval '20 hours') then raise exception 'TRAINING_COOLDOWN'; end if;
 select coalesce(max(tier),0) into v_coach_tier from public.club_staff where club_id=v_club.id and staff_role='coach' and status='active' and contract_expires_at>now();
 v_gain:=1+greatest(0,floor((v_coach_tier-1)/2.0)::int);
 update public.wallets set coins=coins-v_cost,updated_at=now() where user_id=v_uid and coins>=v_cost; if not found then raise exception 'INSUFFICIENT_FUNDS'; end if;
 execute format('update public.players set %I=least(100,%I+$1), stamina=greatest(0,stamina-12) where id=$2',p_skill,p_skill) using v_gain,p_player_id;
 update public.players set overall=case when role='GK' then goalkeeping else round((speed+passing+shooting+dribbling+defending)/5.0)::smallint end where id=p_player_id;
 insert into public.training_sessions(player_id,club_id,skill,coin_cost) values(p_player_id,v_club.id,p_skill,v_cost);
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',-v_cost,'player_training',p_player_id);
 execute format('select %I from public.players where id=$1',p_skill) into v_new_skill using p_player_id;
 return jsonb_build_object('ok',true,'skill',p_skill,'cost',v_cost,'gain',v_gain,'coach_tier',v_coach_tier,'new_value',v_new_skill);
end $$;
create or replace function private.footballino_treat_player(p_player_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_player public.players%rowtype; v_cost bigint:=1200; v_doctor_tier integer:=0;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update; if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 select * into v_player from public.players where id=p_player_id and club_id=v_club.id for update; if not found then raise exception 'PLAYER_NOT_OWNED'; end if;
 if v_player.injury_until is null or v_player.injury_until<=now() then raise exception 'PLAYER_NOT_INJURED'; end if;
 select coalesce(max(tier),0) into v_doctor_tier from public.club_staff where club_id=v_club.id and staff_role='doctor' and status='active' and contract_expires_at>now();
 v_cost:=greatest(600,round(1200*(1-0.1*v_doctor_tier))::bigint);
 update public.wallets set coins=coins-v_cost,updated_at=now() where user_id=v_uid and coins>=v_cost; if not found then raise exception 'INSUFFICIENT_FUNDS'; end if;
 update public.players set injury_until=null where id=p_player_id;
 insert into public.medical_records(player_id,club_id,action,details,cost_coins) values(p_player_id,v_club.id,'treatment',case when v_doctor_tier>0 then 'درمان با تخفیف پزشک سطح '||v_doctor_tier else 'درمان کامل و بازگشت به ترکیب' end,v_cost);
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',-v_cost,'medical_treatment',p_player_id);
 return jsonb_build_object('ok',true,'cost',v_cost,'doctor_tier',v_doctor_tier,'discount_percent',v_doctor_tier*10);
end $$;
revoke all on function private.footballino_train_player(uuid,text) from public,anon,authenticated;
revoke all on function private.footballino_treat_player(uuid) from public,anon,authenticated;
grant execute on function private.footballino_train_player(uuid,text) to authenticated;
grant execute on function private.footballino_treat_player(uuid) to authenticated;
create or replace function public.footballino_hire_staff(p_role text,p_tier smallint) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_wallet public.wallets%rowtype; v_cost bigint; v_weekly_wage bigint; v_name text; v_id uuid;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_role not in ('coach','doctor') or p_tier not between 1 and 5 then raise exception 'INVALID_STAFF_SELECTION'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update; if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 v_cost:=p_tier::bigint*5000; v_weekly_wage:=p_tier::bigint*1500;
 select * into v_wallet from public.wallets where user_id=v_uid for update; if v_wallet.coins<v_cost then raise exception 'INSUFFICIENT_FUNDS'; end if;
 update public.wallets set coins=coins-v_cost,updated_at=now() where user_id=v_uid;
 v_name:=case when p_role='coach' then 'مربی سطح ' else 'پزشک سطح ' end||p_tier::text;
 insert into public.club_staff(club_id,staff_role,tier,name,weekly_wage,contract_expires_at,status) values(v_club.id,p_role,p_tier,v_name,v_weekly_wage,now()+interval '180 days','active')
 on conflict(club_id,staff_role) do update set tier=excluded.tier,name=excluded.name,weekly_wage=excluded.weekly_wage,hired_at=now(),contract_expires_at=excluded.contract_expires_at,status='active' returning id into v_id;
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',-v_cost,case when p_role='coach' then 'coach_hire' else 'doctor_hire' end,v_id);
 return jsonb_build_object('ok',true,'id',v_id,'role',p_role,'tier',p_tier,'cost',v_cost,'weekly_wage',v_weekly_wage,'coins',v_wallet.coins-v_cost);
end $$;
revoke all on function public.footballino_hire_staff(text,smallint) from public,anon;
grant execute on function public.footballino_hire_staff(text,smallint) to authenticated;
do $$ begin
 if exists(select 1 from cron.job where jobname='footballino-weekly-payroll') then perform cron.unschedule((select jobid from cron.job where jobname='footballino-weekly-payroll' limit 1)); end if;
 perform cron.schedule('footballino-weekly-payroll','0 0 * * 0','select private.footballino_process_weekly_payroll();');
end $$;