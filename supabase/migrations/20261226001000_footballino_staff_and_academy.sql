create table public.club_staff (
 id uuid primary key default gen_random_uuid(), club_id uuid not null references public.clubs(id) on delete cascade,
 staff_role text not null check(staff_role in ('coach','doctor')), tier smallint not null check(tier between 1 and 5),
 name text not null, hired_at timestamptz not null default now(),
 contract_expires_at timestamptz not null default now()+interval '180 days',
 status text not null default 'active' check(status in ('active','released','expired')), unique(club_id,staff_role)
);
create index club_staff_owner_lookup on public.club_staff(club_id,status);
alter table public.club_staff enable row level security;
revoke all on public.club_staff from anon,authenticated;
grant select on public.club_staff to authenticated;
create policy club_staff_owner_read on public.club_staff for select to authenticated using (exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=(select auth.uid())));
create table public.academy_trials (
 id uuid primary key default gen_random_uuid(), club_id uuid not null references public.clubs(id) on delete cascade,
 prospect_name text not null, age smallint not null check(age between 16 and 18), role text not null check(role in ('GK','DEF','MID','ATT')),
 overall smallint not null check(overall between 35 and 65), potential smallint not null check(potential between 65 and 95),
 speed smallint not null check(speed between 1 and 100), passing smallint not null check(passing between 1 and 100),
 shooting smallint not null check(shooting between 1 and 100), dribbling smallint not null check(dribbling between 1 and 100),
 defending smallint not null check(defending between 1 and 100), goalkeeping smallint not null check(goalkeeping between 1 and 100),
 status text not null default 'available' check(status in ('available','signed','declined','expired')),
 created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '7 days'
);
create index academy_trials_club_idx on public.academy_trials(club_id,status,created_at desc);
alter table public.academy_trials enable row level security;
revoke all on public.academy_trials from anon,authenticated;
grant select on public.academy_trials to authenticated;
create policy academy_trials_owner_read on public.academy_trials for select to authenticated using (exists(select 1 from public.clubs c where c.id=club_id and c.owner_id=(select auth.uid())));
create or replace function public.footballino_hire_staff(p_role text,p_tier smallint)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_wallet public.wallets%rowtype; v_cost bigint; v_name text; v_id uuid;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_role not in ('coach','doctor') or p_tier not between 1 and 5 then raise exception 'INVALID_STAFF_SELECTION'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update;
 if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 v_cost:=p_tier::bigint*5000; select * into v_wallet from public.wallets where user_id=v_uid for update;
 if v_wallet.coins<v_cost then raise exception 'INSUFFICIENT_FUNDS'; end if;
 update public.wallets set coins=coins-v_cost,updated_at=now() where user_id=v_uid;
 v_name:=case when p_role='coach' then 'مربی سطح ' else 'پزشک سطح ' end||p_tier::text;
 insert into public.club_staff(club_id,staff_role,tier,name,contract_expires_at,status) values(v_club.id,p_role,p_tier,v_name,now()+interval '180 days','active')
 on conflict(club_id,staff_role) do update set tier=excluded.tier,name=excluded.name,hired_at=now(),contract_expires_at=excluded.contract_expires_at,status='active' returning id into v_id;
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',-v_cost,case when p_role='coach' then 'coach_hire' else 'doctor_hire' end,v_id);
 return jsonb_build_object('ok',true,'id',v_id,'role',p_role,'tier',p_tier,'cost',v_cost,'coins',v_wallet.coins-v_cost);
end $$;
create or replace function public.footballino_scout_academy(p_role text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_wallet public.wallets%rowtype; v_id uuid; v_role text; v_age smallint; v_overall smallint; v_potential smallint; v_name text;
 v_speed smallint; v_passing smallint; v_shooting smallint; v_dribbling smallint; v_defending smallint; v_goalkeeping smallint;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_role is not null and p_role not in ('GK','DEF','MID','ATT') then raise exception 'INVALID_ACADEMY_ROLE'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update; if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 if exists(select 1 from public.academy_trials where club_id=v_club.id and status='available' and expires_at>now()) then raise exception 'ACADEMY_TRIAL_EXISTS'; end if;
 select * into v_wallet from public.wallets where user_id=v_uid for update; if v_wallet.coins<5000 then raise exception 'INSUFFICIENT_FUNDS'; end if;
 update public.wallets set coins=coins-5000,updated_at=now() where user_id=v_uid;
 v_role:=coalesce(p_role,(array['GK','DEF','MID','ATT'])[1+floor(random()*4)::int]);
 v_age:=16+floor(random()*3)::int; v_overall:=35+floor(random()*21)::int; v_potential:=greatest(v_overall+10,65+floor(random()*31)::int);
 v_name:=(array['آرمان','پارسا','بردیا','سامان','کیان','رادین','امیرعلی','ماهان'])[1+floor(random()*8)::int]||' '||(array['محمدی','حسینی','کریمی','رضایی','اکبری','نوری','جعفری','مرادی'])[1+floor(random()*8)::int];
 v_speed:=35+floor(random()*36)::int; v_passing:=35+floor(random()*36)::int; v_shooting:=35+floor(random()*36)::int; v_dribbling:=35+floor(random()*36)::int; v_defending:=35+floor(random()*36)::int;
 v_goalkeeping:=case when v_role='GK' then 45+floor(random()*36)::int else 5+floor(random()*25)::int end;
 insert into public.academy_trials(club_id,prospect_name,age,role,overall,potential,speed,passing,shooting,dribbling,defending,goalkeeping)
 values(v_club.id,v_name,v_age,v_role,v_overall,v_potential,v_speed,v_passing,v_shooting,v_dribbling,v_defending,v_goalkeeping) returning id into v_id;
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',-5000,'academy_scouting',v_id);
 return jsonb_build_object('ok',true,'id',v_id,'name',v_name,'role',v_role,'age',v_age,'overall',v_overall,'potential',v_potential,'cost',5000);
end $$;
create or replace function public.footballino_sign_academy_prospect(p_prospect_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_trial public.academy_trials%rowtype; v_player uuid; v_number smallint;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update; if not found then raise exception 'CLUB_NOT_FOUND'; end if;
 select * into v_trial from public.academy_trials where id=p_prospect_id and club_id=v_club.id for update;
 if not found or v_trial.status<>'available' or v_trial.expires_at<=now() then raise exception 'ACADEMY_PROSPECT_UNAVAILABLE'; end if;
 select coalesce(max(shirt_number),0)+1 into v_number from public.players where club_id=v_club.id; if v_number>99 then raise exception 'SQUAD_NUMBER_LIMIT'; end if;
 insert into public.players(club_id,full_name,shirt_number,role,overall,age,potential,speed,passing,shooting,dribbling,defending,goalkeeping)
 values(v_club.id,v_trial.prospect_name,v_number,v_trial.role,v_trial.overall,v_trial.age,v_trial.potential,v_trial.speed,v_trial.passing,v_trial.shooting,v_trial.dribbling,v_trial.defending,v_trial.goalkeeping) returning id into v_player;
 update public.academy_trials set status='signed' where id=p_prospect_id; return v_player;
end $$;
revoke all on function public.footballino_hire_staff(text,smallint) from public,anon;
revoke all on function public.footballino_scout_academy(text) from public,anon;
revoke all on function public.footballino_sign_academy_prospect(uuid) from public,anon;
grant execute on function public.footballino_hire_staff(text,smallint) to authenticated;
grant execute on function public.footballino_scout_academy(text) to authenticated;
grant execute on function public.footballino_sign_academy_prospect(uuid) to authenticated;