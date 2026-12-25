create table if not exists public.game_feature_prices (
 feature_key text primary key,title text not null,currency text not null default 'coins' check(currency in ('coins','diamonds')),
 amount bigint not null default 0 check(amount>=0),enabled boolean not null default true,updated_at timestamptz not null default now()
);
insert into public.game_feature_prices(feature_key,title,currency,amount) values
 ('training','تمرین بازیکن','coins',500),('medical_treatment','درمان مصدوم','coins',1200),
 ('player_recovery','ریکاوری استقامت','coins',250),('academy_scouting','استعدادیابی آکادمی','coins',5000),
 ('coach_hire_base','استخدام مربی · هزینه پایه هر سطح','coins',5000),
 ('doctor_hire_base','استخدام پزشک · هزینه پایه هر سطح','coins',5000),
 ('staff_weekly_wage_base','حقوق هفتگی پایه هر سطح','coins',1500),('ticket_price','قیمت پایه بلیت','coins',100),
 ('alliance_create','ساخت اتحاد','coins',0),('cup_entry','هزینه ورود جام حذفی','coins',0)
on conflict(feature_key) do nothing;
create table if not exists public.game_campaigns (
 id uuid primary key default gen_random_uuid(),kind text not null check(kind in ('mission','challenge')),
 title text not null check(char_length(trim(title)) between 3 and 90),description text not null default '',
 objective jsonb not null default '{}'::jsonb,reward jsonb not null default '{"coins":0,"diamonds":0}'::jsonb,
 starts_at timestamptz,ends_at timestamptz,is_active boolean not null default true,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 constraint game_campaign_dates check(starts_at is null or ends_at is null or ends_at>starts_at)
);
create index if not exists game_campaigns_kind_active_idx on public.game_campaigns(kind,is_active,starts_at,ends_at);
alter table public.game_feature_prices enable row level security;
alter table public.game_campaigns enable row level security;
revoke all on public.game_feature_prices,public.game_campaigns from anon,authenticated;
grant select on public.game_feature_prices,public.game_campaigns to anon,authenticated;
drop policy if exists game_feature_prices_read_enabled on public.game_feature_prices;
create policy game_feature_prices_read_enabled on public.game_feature_prices for select to anon,authenticated using(enabled or public.footballino_is_admin());
drop policy if exists game_campaigns_read_active on public.game_campaigns;
create policy game_campaigns_read_active on public.game_campaigns for select to anon,authenticated using((is_active and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now())) or public.footballino_is_admin());
create or replace function private.footballino_admin_upsert_feature_price(p_feature_key text,p_title text,p_currency text,p_amount bigint,p_enabled boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 if p_feature_key !~ '^[a-z][a-z0-9_]{1,63}$' or nullif(trim(p_title),'') is null or p_currency not in ('coins','diamonds') or p_amount<0 then raise exception 'INVALID_FEATURE_PRICE'; end if;
 insert into public.game_feature_prices(feature_key,title,currency,amount,enabled,updated_at) values(p_feature_key,trim(p_title),p_currency,p_amount,p_enabled,now())
 on conflict(feature_key) do update set title=excluded.title,currency=excluded.currency,amount=excluded.amount,enabled=excluded.enabled,updated_at=now();
 return true;
end $$;
create or replace function public.footballino_admin_upsert_feature_price(p_feature_key text,p_title text,p_currency text,p_amount bigint,p_enabled boolean)
returns boolean language sql set search_path='' as $$ select private.footballino_admin_upsert_feature_price($1,$2,$3,$4,$5) $$;
create or replace function private.footballino_admin_upsert_campaign(p_id uuid,p_kind text,p_title text,p_description text,p_objective jsonb,p_reward jsonb,p_starts_at timestamptz,p_ends_at timestamptz,p_is_active boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 if p_kind not in ('mission','challenge') or nullif(trim(p_title),'') is null or char_length(trim(p_title))>90 or coalesce(char_length(p_description),0)>1200
 or jsonb_typeof(coalesce(p_objective,'{}'::jsonb))<>'object' or jsonb_typeof(coalesce(p_reward,'{}'::jsonb))<>'object'
 or (p_starts_at is not null and p_ends_at is not null and p_ends_at<=p_starts_at) then raise exception 'INVALID_CAMPAIGN'; end if;
 if coalesce((p_reward->>'coins')::bigint,0)<0 or coalesce((p_reward->>'diamonds')::bigint,0)<0 then raise exception 'INVALID_REWARD'; end if;
 if p_id is null then
  insert into public.game_campaigns(kind,title,description,objective,reward,starts_at,ends_at,is_active)
  values(p_kind,trim(p_title),coalesce(p_description,''),coalesce(p_objective,'{}'::jsonb),coalesce(p_reward,'{"coins":0,"diamonds":0}'::jsonb),p_starts_at,p_ends_at,p_is_active) returning id into v_id;
 else
  update public.game_campaigns set kind=p_kind,title=trim(p_title),description=coalesce(p_description,''),objective=coalesce(p_objective,'{}'::jsonb),
   reward=coalesce(p_reward,'{"coins":0,"diamonds":0}'::jsonb),starts_at=p_starts_at,ends_at=p_ends_at,is_active=p_is_active,updated_at=now()
  where id=p_id returning id into v_id;
  if v_id is null then raise exception 'CAMPAIGN_NOT_FOUND'; end if;
 end if;
 return v_id;
end $$;
create or replace function public.footballino_admin_upsert_campaign(p_id uuid,p_kind text,p_title text,p_description text,p_objective jsonb,p_reward jsonb,p_starts_at timestamptz,p_ends_at timestamptz,p_is_active boolean)
returns uuid language sql set search_path='' as $$ select private.footballino_admin_upsert_campaign($1,$2,$3,$4,$5,$6,$7,$8,$9) $$;
create or replace function private.footballino_admin_delete_campaign(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 delete from public.game_campaigns where id=p_id;return found;
end $$;
create or replace function public.footballino_admin_delete_campaign(p_id uuid)
returns boolean language sql set search_path='' as $$ select private.footballino_admin_delete_campaign($1) $$;
grant execute on function public.footballino_admin_upsert_feature_price(text,text,text,bigint,boolean) to authenticated;
grant execute on function public.footballino_admin_upsert_campaign(uuid,text,text,text,jsonb,jsonb,timestamptz,timestamptz,boolean) to authenticated;
grant execute on function public.footballino_admin_delete_campaign(uuid) to authenticated;
grant execute on function private.footballino_admin_upsert_feature_price(text,text,text,bigint,boolean) to authenticated;
grant execute on function private.footballino_admin_upsert_campaign(uuid,text,text,text,jsonb,jsonb,timestamptz,timestamptz,boolean) to authenticated;
grant execute on function private.footballino_admin_delete_campaign(uuid) to authenticated;
do $$
declare v_def text;
begin
 v_def:=pg_get_functiondef('private.footballino_train_player(uuid,text)'::regprocedure);
 v_def:=replace(v_def,'v_cost bigint:=500;','v_cost bigint;');
 v_def:=replace(v_def,'begin
 if v_uid is null then raise exception ''AUTH_REQUIRED''; end if;','begin
 select amount into v_cost from public.game_feature_prices where feature_key=''training'' and enabled;
 if v_cost is null then raise exception ''FEATURE_DISABLED''; end if;
 if v_uid is null then raise exception ''AUTH_REQUIRED''; end if;');execute v_def;
 v_def:=pg_get_functiondef('private.footballino_recover_player(uuid)'::regprocedure);
 v_def:=replace(v_def,'v_cost bigint:=250;','v_cost bigint;');
 v_def:=replace(v_def,'begin
 if v_uid is null then raise exception ''AUTH_REQUIRED''; end if;','begin
 select amount into v_cost from public.game_feature_prices where feature_key=''player_recovery'' and enabled;
 if v_cost is null then raise exception ''FEATURE_DISABLED''; end if;
 if v_uid is null then raise exception ''AUTH_REQUIRED''; end if;');execute v_def;
 v_def:=pg_get_functiondef('private.footballino_treat_player(uuid)'::regprocedure);
 v_def:=replace(v_def,'v_cost bigint:=1200; v_doctor_tier integer:=0;','v_cost bigint; v_base_cost bigint; v_doctor_tier integer:=0;');
 v_def:=replace(v_def,'begin
 if v_uid is null then raise exception ''AUTH_REQUIRED''; end if;','begin
 select amount into v_base_cost from public.game_feature_prices where feature_key=''medical_treatment'' and enabled;
 if v_base_cost is null then raise exception ''FEATURE_DISABLED''; end if;
 if v_uid is null then raise exception ''AUTH_REQUIRED''; end if;');
 v_def:=replace(v_def,'v_cost:=greatest(600,round(1200*(1-0.1*v_doctor_tier))::bigint);','v_cost:=greatest(round(v_base_cost*(1-0.1*v_doctor_tier))::bigint,round(v_base_cost*0.5)::bigint);');execute v_def;
 v_def:=pg_get_functiondef('private.footballino_scout_academy_internal(text)'::regprocedure);
 v_def:=replace(v_def,'v_id uuid; v_role text;','v_id uuid; v_cost bigint; v_role text;');
 v_def:=replace(v_def,'begin
 if v_uid is null then raise exception ''AUTH_REQUIRED''; end if;','begin
 select amount into v_cost from public.game_feature_prices where feature_key=''academy_scouting'' and enabled;
 if v_cost is null then raise exception ''FEATURE_DISABLED''; end if;
 if v_uid is null then raise exception ''AUTH_REQUIRED''; end if;');
 v_def:=replace(v_def,'v_wallet.coins<5000','v_wallet.coins<v_cost');v_def:=replace(v_def,'coins=coins-5000','coins=coins-v_cost');
 v_def:=replace(v_def,'''coins'',-5000,''academy_scouting''','''coins'',-v_cost,''academy_scouting''');v_def:=replace(v_def,'''cost'',5000','''cost'',v_cost');execute v_def;
 v_def:=pg_get_functiondef('private.footballino_hire_staff_internal(text,smallint)'::regprocedure);
 v_def:=replace(v_def,'v_cost bigint; v_weekly_wage bigint;','v_cost bigint; v_weekly_wage bigint; v_base_cost bigint; v_base_wage bigint;');
 v_def:=replace(v_def,'v_cost:=p_tier::bigint*5000; v_weekly_wage:=p_tier::bigint*1500;','select amount into v_base_cost from public.game_feature_prices where feature_key=case when p_role=''coach'' then ''coach_hire_base'' else ''doctor_hire_base'' end and enabled;
 select amount into v_base_wage from public.game_feature_prices where feature_key=''staff_weekly_wage_base'' and enabled;
 if v_base_cost is null or v_base_wage is null then raise exception ''FEATURE_DISABLED''; end if;
 v_cost:=p_tier::bigint*v_base_cost; v_weekly_wage:=p_tier::bigint*v_base_wage;');execute v_def;
end $$;
