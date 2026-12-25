-- Username/password authentication, phone verification, login throttling and managed support contact.
alter table public.profiles add column if not exists username text, add column if not exists account_status text not null default 'active', add column if not exists last_login timestamptz;
update public.profiles p set username=coalesce(nullif(lower(u.raw_user_meta_data->>'username'),''),'user_'||substr(replace(p.user_id::text,'-',''),1,12)) from auth.users u where u.id=p.user_id and p.username is null;
update public.profiles set username='user_'||substr(replace(user_id::text,'-',''),1,12) where username is null or btrim(username)='';
alter table public.profiles alter column username set not null;
create unique index if not exists profiles_username_lower_uidx on public.profiles(lower(username));
alter table public.profiles drop constraint if exists profiles_username_format_check;
alter table public.profiles add constraint profiles_username_format_check check(username ~ '^[a-z0-9_]{3,24}$');
alter table public.profiles drop constraint if exists profiles_account_status_check;
alter table public.profiles add constraint profiles_account_status_check check(account_status in ('active','blocked','disabled'));

create table if not exists public.app_settings(id boolean primary key default true check(id),support_contact_url text,support_contact_label text not null default 'ارتباط با پشتیبانی',updated_at timestamptz not null default now());
insert into public.app_settings(id) values(true) on conflict(id) do nothing;
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon,authenticated;
grant select on public.app_settings to anon,authenticated;
drop policy if exists app_settings_public_support_read on public.app_settings;
create policy app_settings_public_support_read on public.app_settings for select to anon,authenticated using(true);

create table if not exists private.footballino_login_attempts(key_hash text primary key check(key_hash ~ '^[0-9a-f]{64}$'),attempts integer not null default 0,window_started_at timestamptz not null default now(),blocked_until timestamptz);
create table if not exists private.footballino_auth_events(id bigint generated always as identity primary key,user_id uuid,event_type text not null check(event_type in ('login_success','login_failed','login_blocked','signup_started','signup_verified','logout')),ip_hash text check(ip_hash is null or ip_hash ~ '^[0-9a-f]{64}$'),created_at timestamptz not null default now());
create index if not exists footballino_auth_events_created_idx on private.footballino_auth_events(created_at desc);
create index if not exists footballino_auth_events_user_idx on private.footballino_auth_events(user_id,created_at desc);
revoke all on private.footballino_login_attempts,private.footballino_auth_events from public,anon,authenticated;

create or replace function public.footballino_login_rate_limit(p_key_hash text,p_limit integer default 8,p_window_seconds integer default 900) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_row private.footballino_login_attempts%rowtype;
begin
 if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_key_hash !~ '^[0-9a-f]{64}$' or p_limit<1 or p_limit>100 or p_window_seconds<60 or p_window_seconds>86400 then raise exception 'INVALID_RATE_LIMIT_ARGUMENT'; end if;
 insert into private.footballino_login_attempts(key_hash) values(p_key_hash) on conflict(key_hash) do nothing;
 select * into v_row from private.footballino_login_attempts where key_hash=p_key_hash for update;
 if v_row.window_started_at<now()-make_interval(secs=>p_window_seconds) then update private.footballino_login_attempts set attempts=0,window_started_at=now(),blocked_until=null where key_hash=p_key_hash returning * into v_row; end if;
 if v_row.blocked_until is not null and v_row.blocked_until>now() then return jsonb_build_object('allowed',false,'retry_after',greatest(1,ceil(extract(epoch from(v_row.blocked_until-now())))::integer)); end if;
 if v_row.attempts>=p_limit then update private.footballino_login_attempts set blocked_until=now()+make_interval(secs=>p_window_seconds) where key_hash=p_key_hash returning * into v_row; return jsonb_build_object('allowed',false,'retry_after',p_window_seconds); end if;
 update private.footballino_login_attempts set attempts=attempts+1 where key_hash=p_key_hash returning * into v_row;
 return jsonb_build_object('allowed',true,'remaining',greatest(0,p_limit-v_row.attempts));
end $$;
create or replace function public.footballino_clear_login_attempts(p_key_hashes text[]) returns void language plpgsql security definer set search_path='' as $$
begin if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if; delete from private.footballino_login_attempts where key_hash=any(p_key_hashes); end $$;
create or replace function public.footballino_log_login_event(p_user_id uuid,p_event_type text,p_ip_hash text) returns void language plpgsql security definer set search_path='' as $$
begin
 if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_event_type not in ('login_success','login_failed','login_blocked','signup_started','signup_verified','logout') then raise exception 'INVALID_AUTH_EVENT'; end if;
 insert into private.footballino_auth_events(user_id,event_type,ip_hash) values(p_user_id,p_event_type,p_ip_hash);
end $$;
revoke all on function public.footballino_login_rate_limit(text,integer,integer) from public,anon,authenticated;
revoke all on function public.footballino_clear_login_attempts(text[]) from public,anon,authenticated;
revoke all on function public.footballino_log_login_event(uuid,text,text) from public,anon,authenticated;
grant execute on function public.footballino_login_rate_limit(text,integer,integer) to service_role;
grant execute on function public.footballino_clear_login_attempts(text[]) to service_role;
grant execute on function public.footballino_log_login_event(uuid,text,text) to service_role;

create or replace function private.footballino_admin_update_support_contact(p_contact_url text,p_contact_label text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then raise exception 'ADMIN_REQUIRED'; end if;
 if p_contact_url is not null and (length(p_contact_url)>300 or p_contact_url !~* '^(https://|tel:|mailto:|tg://)') then raise exception 'INVALID_SUPPORT_CONTACT'; end if;
 if length(coalesce(p_contact_label,''))>60 then raise exception 'INVALID_SUPPORT_LABEL'; end if;
 insert into public.app_settings(id,support_contact_url,support_contact_label,updated_at) values(true,nullif(btrim(p_contact_url),''),coalesce(nullif(btrim(p_contact_label),''),'ارتباط با پشتیبانی'),now()) on conflict(id) do update set support_contact_url=excluded.support_contact_url,support_contact_label=excluded.support_contact_label,updated_at=now();
 return true;
end $$;
create or replace function public.footballino_admin_update_support_contact(p_contact_url text,p_contact_label text) returns boolean language sql security invoker set search_path='' as $$ select private.footballino_admin_update_support_contact($1,$2) $$;
revoke all on function private.footballino_admin_update_support_contact(text,text) from public,anon;
grant execute on function private.footballino_admin_update_support_contact(text,text) to authenticated;
revoke all on function public.footballino_admin_update_support_contact(text,text) from public,anon;
grant execute on function public.footballino_admin_update_support_contact(text,text) to authenticated;

create or replace function private.footballino_on_signup() returns trigger language plpgsql security definer set search_path='' as $$
declare v_club_name text; v_username text;
begin
 v_username:=lower(btrim(coalesce(new.raw_user_meta_data->>'username','')));
 if v_username !~ '^[a-z0-9_]{3,24}$' then raise exception 'INVALID_USERNAME'; end if;
 insert into public.profiles(user_id,phone,full_name,username,account_status) values(new.id,coalesce(new.phone,''),coalesce(new.raw_user_meta_data->>'full_name',''),v_username,'active')
 on conflict(user_id) do update set phone=excluded.phone,full_name=excluded.full_name,username=excluded.username,updated_at=now();
 insert into public.wallets(user_id) values(new.id) on conflict(user_id) do nothing;
 v_club_name:=coalesce(nullif(new.raw_user_meta_data->>'club_name',''),'باشگاه '||right(new.id::text,6));
 insert into public.clubs(owner_id,name) values(new.id,v_club_name) on conflict(owner_id) do nothing;
 insert into public.players(club_id,full_name,shirt_number,role,overall,age,potential,speed,passing,shooting,dribbling,defending,goalkeeping)
 select c.id,p.full_name,p.shirt_number,p.role,p.overall,p.age,p.potential,p.speed,p.passing,p.shooting,p.dribbling,p.defending,p.goalkeeping from public.clubs c
 cross join (values
 ('دروازه‌بان اصلی',1,'GK',72,26,76,45,60,20,35,42,74),('مدافع راست',2,'DEF',65,24,72,70,58,42,55,66,12),('مدافع میانی ۱',3,'DEF',68,27,70,55,62,38,48,72,10),('مدافع میانی ۲',4,'DEF',66,25,73,58,60,35,50,70,10),('مدافع چپ',5,'DEF',64,23,75,72,57,40,56,64,10),('هافبک دفاعی',6,'MID',69,26,74,62,70,48,60,68,10),('هافبک میانی',7,'MID',70,24,80,68,74,62,70,58,10),('هافبک میانی ۲',8,'MID',67,28,68,60,72,55,65,62,10),('وینگر راست',9,'ATT',71,22,84,82,65,70,78,35,10),('مهاجم نوک',10,'ATT',74,25,79,72,58,80,72,32,10),('وینگر چپ',11,'ATT',70,23,83,84,64,68,80,34,10),('دروازه‌بان ذخیره',12,'GK',60,21,72,40,52,18,30,38,62),('مدافع ذخیره ۱',13,'DEF',59,22,70,64,52,32,45,60,10),('مدافع ذخیره ۲',14,'DEF',58,24,65,56,54,30,44,61,10),('مدافع ذخیره ۳',15,'DEF',57,20,72,66,50,30,43,58,10),('هافبک ذخیره ۱',16,'MID',60,21,75,62,65,48,60,50,10),('هافبک ذخیره ۲',17,'MID',58,23,68,58,62,44,57,52,10),('هافبک ذخیره ۳',18,'MID',56,20,73,64,60,40,54,49,10),('مهاجم ذخیره ۱',19,'ATT',61,22,76,70,50,65,64,28,10),('مهاجم ذخیره ۲',20,'ATT',58,19,80,76,48,60,68,26,10),('مهاجم ذخیره ۳',21,'ATT',55,21,70,68,46,58,61,25,10),('مهاجم ذخیره ۴',22,'ATT',54,20,74,72,45,56,60,24,10)
 ) as p(full_name,shirt_number,role,overall,age,potential,speed,passing,shooting,dribbling,defending,goalkeeping)
 where c.owner_id=new.id on conflict do nothing;
 return new;
end $$;
