-- Full admin command center: account controls, independent game currencies, club/player editing,
-- passive AI clubs, public group moderator assignments, and auditable administration.
alter table public.economy_config add column if not exists initial_coins bigint not null default 100000 check(initial_coins>=0);
alter table public.economy_config add column if not exists initial_diamonds bigint not null default 100 check(initial_diamonds>=0);
alter table public.profiles add column if not exists avatar_url text;
alter table public.clubs add column if not exists badge_url text;
alter table public.clubs add column if not exists is_ai_team boolean not null default false;

create table if not exists public.game_admin_audit(
 id uuid primary key default gen_random_uuid(),admin_user_id uuid not null references auth.users(id),
 action text not null,target_user_id uuid,target_entity_id uuid,details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.game_admin_audit enable row level security;
revoke all on public.game_admin_audit from anon,authenticated;

create table if not exists public.public_group_moderators(
 group_key text not null,user_id uuid not null references auth.users(id) on delete cascade,
 assigned_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 primary key(group_key,user_id)
);
alter table public.public_group_moderators enable row level security;
revoke all on public.public_group_moderators from anon,authenticated;

create or replace function public.footballino_admin_update_wallet(p_user_id uuid,p_coins bigint,p_diamonds bigint,p_reason text default 'admin_adjustment')
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_old public.wallets%rowtype;v_admin uuid:=auth.uid();
begin
 if v_admin is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 if p_coins<0 or p_diamonds<0 or p_coins>9000000000000 or p_diamonds>9000000000000 then raise exception 'INVALID_WALLET_BALANCE';end if;
 select * into v_old from public.wallets where user_id=p_user_id for update;if not found then raise exception 'WALLET_NOT_FOUND';end if;
 update public.wallets set coins=p_coins,diamonds=p_diamonds,updated_at=now() where user_id=p_user_id;
 if p_coins<>v_old.coins then insert into public.wallet_transactions(user_id,currency,amount,reason) values(p_user_id,'coins',p_coins-v_old.coins,left(coalesce(p_reason,'admin_adjustment'),120));end if;
 if p_diamonds<>v_old.diamonds then insert into public.wallet_transactions(user_id,currency,amount,reason) values(p_user_id,'diamonds',p_diamonds-v_old.diamonds,left(coalesce(p_reason,'admin_adjustment'),120));end if;
 insert into public.game_admin_audit(admin_user_id,action,target_user_id,details) values(v_admin,'wallet_update',p_user_id,jsonb_build_object('old_coins',v_old.coins,'new_coins',p_coins,'old_diamonds',v_old.diamonds,'new_diamonds',p_diamonds,'reason',p_reason));
 return jsonb_build_object('ok',true,'coins',p_coins,'diamonds',p_diamonds);
end $$;

create or replace function public.footballino_admin_update_initial_balance(p_coins bigint,p_diamonds bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 if p_coins<0 or p_diamonds<0 or p_coins>9000000000000 or p_diamonds>9000000000000 then raise exception 'INVALID_INITIAL_BALANCE';end if;
 update public.economy_config set initial_coins=p_coins,initial_diamonds=p_diamonds,updated_at=now() where id='global';
 insert into public.game_admin_audit(admin_user_id,action,details) values(auth.uid(),'initial_balance_update',jsonb_build_object('coins',p_coins,'diamonds',p_diamonds));
 return jsonb_build_object('ok',true,'initial_coins',p_coins,'initial_diamonds',p_diamonds);
end $$;

create or replace function public.footballino_admin_update_profile(p_user_id uuid,p_full_name text,p_username text,p_avatar_url text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_admin uuid:=auth.uid();
begin
 if v_admin is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 if coalesce(length(trim(p_full_name)),0)>80 or p_username !~ '^[a-z0-9_]{3,24}$' or (p_avatar_url is not null and (length(p_avatar_url)>1000 or p_avatar_url !~ '^https://')) then raise exception 'INVALID_PROFILE';end if;
 if exists(select 1 from public.profiles where username=p_username and user_id<>p_user_id) then raise exception 'USERNAME_TAKEN';end if;
 update public.profiles set full_name=trim(p_full_name),username=p_username,avatar_url=nullif(trim(p_avatar_url),''),updated_at=now() where user_id=p_user_id;
 if not found then raise exception 'PROFILE_NOT_FOUND';end if;
 insert into public.game_admin_audit(admin_user_id,action,target_user_id,details) values(v_admin,'profile_update',p_user_id,jsonb_build_object('full_name',p_full_name,'username',p_username,'avatar_url',p_avatar_url));
 return jsonb_build_object('ok',true);
end $$;

create or replace function public.footballino_admin_update_club(p_club_id uuid,p_name text,p_status text,p_supporters integer,p_stadium_level smallint,p_badge_url text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_admin uuid:=auth.uid();v_norm text;
begin
 if v_admin is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 if length(trim(p_name))<3 or length(trim(p_name))>48 or p_status not in ('active','review','suspended') or p_supporters<0 or p_supporters>100000000 or p_stadium_level not between 1 and 9 or (p_badge_url is not null and (length(p_badge_url)>1000 or p_badge_url !~ '^https://')) then raise exception 'INVALID_CLUB';end if;
 v_norm:=public.footballino_normalize_club_name(trim(p_name));
 if exists(select 1 from public.clubs where normalized_name=v_norm and id<>p_club_id) then raise exception 'CLUB_NAME_TAKEN';end if;
 update public.clubs set name=trim(p_name),normalized_name=v_norm,status=p_status,supporters=p_supporters,stadium_level=p_stadium_level,badge_url=nullif(trim(p_badge_url),'') where id=p_club_id;
 if not found then raise exception 'CLUB_NOT_FOUND';end if;
 insert into public.game_admin_audit(admin_user_id,action,target_entity_id,details) values(v_admin,'club_update',p_club_id,jsonb_build_object('name',p_name,'status',p_status,'supporters',p_supporters,'stadium_level',p_stadium_level,'badge_url',p_badge_url));
 return jsonb_build_object('ok',true);
end $$;

create or replace function public.footballino_admin_update_player(
 p_player_id uuid,p_full_name text,p_shirt_number smallint,p_role text,p_overall smallint,p_age smallint,p_potential smallint,
 p_speed smallint,p_passing smallint,p_shooting smallint,p_dribbling smallint,p_defending smallint,p_goalkeeping smallint,p_stamina smallint
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_admin uuid:=auth.uid();
begin
 if v_admin is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 if length(trim(p_full_name))<2 or length(trim(p_full_name))>80 or p_shirt_number not between 1 and 99 or p_role not in ('GK','DEF','MID','ATT')
 or p_overall not between 1 and 100 or p_age not between 15 and 45 or p_potential not between 1 and 100 or p_speed not between 1 and 100
 or p_passing not between 1 and 100 or p_shooting not between 1 and 100 or p_dribbling not between 1 and 100 or p_defending not between 1 and 100
 or p_goalkeeping not between 1 and 100 or p_stamina not between 0 and 100 then raise exception 'INVALID_PLAYER';end if;
 update public.players set full_name=trim(p_full_name),shirt_number=p_shirt_number,role=p_role,overall=p_overall,age=p_age,potential=p_potential,
 speed=p_speed,passing=p_passing,shooting=p_shooting,dribbling=p_dribbling,defending=p_defending,goalkeeping=p_goalkeeping,stamina=p_stamina where id=p_player_id;
 if not found then raise exception 'PLAYER_NOT_FOUND';end if;
 insert into public.game_admin_audit(admin_user_id,action,target_entity_id,details) values(v_admin,'player_update',p_player_id,jsonb_build_object('overall',p_overall,'potential',p_potential,'role',p_role));
 return jsonb_build_object('ok',true);
end $$;

create or replace function public.footballino_admin_create_player(p_club_id uuid,p_full_name text,p_shirt_number smallint,p_role text,p_overall smallint,p_age smallint,p_potential smallint)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 if length(trim(p_full_name))<2 or length(trim(p_full_name))>80 or p_role not in ('GK','DEF','MID','ATT') or p_shirt_number not between 1 and 99 or p_overall not between 1 and 100 or p_age not between 15 and 45 or p_potential not between 1 and 100 then raise exception 'INVALID_PLAYER';end if;
 insert into public.players(club_id,full_name,shirt_number,role,overall,age,potential,speed,passing,shooting,dribbling,defending,goalkeeping,stamina)
 values(p_club_id,trim(p_full_name),p_shirt_number,p_role,p_overall,p_age,p_potential,p_overall,p_overall,p_overall,p_overall,p_overall,case when p_role='GK' then p_overall else 10 end,100) returning id into v_id;
 insert into public.game_admin_audit(admin_user_id,action,target_entity_id,details) values(auth.uid(),'player_create',v_id,jsonb_build_object('club_id',p_club_id,'name',p_full_name));
 return v_id;
end $$;

create or replace function public.footballino_admin_delete_player(p_player_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 delete from public.players where id=p_player_id;if not found then raise exception 'PLAYER_NOT_FOUND';end if;
 insert into public.game_admin_audit(admin_user_id,action,target_entity_id) values(auth.uid(),'player_delete',p_player_id);
 return jsonb_build_object('ok',true);
end $$;

create or replace function public.footballino_admin_set_group_moderator(p_group_key text,p_user_id uuid,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 if p_group_key not in ('global_public','announcements') then raise exception 'INVALID_GROUP';end if;
 if p_enabled then insert into public.public_group_moderators(group_key,user_id,assigned_by) values(p_group_key,p_user_id,auth.uid()) on conflict(group_key,user_id) do update set assigned_by=excluded.assigned_by;
 else delete from public.public_group_moderators where group_key=p_group_key and user_id=p_user_id;end if;
 insert into public.game_admin_audit(admin_user_id,action,target_user_id,details) values(auth.uid(),'group_moderator_change',p_user_id,jsonb_build_object('group_key',p_group_key,'enabled',p_enabled));
 return jsonb_build_object('ok',true);
end $$;

create or replace function public.footballino_admin_revoke_sessions(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_count integer;
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 delete from auth.sessions where user_id=p_user_id;get diagnostics v_count=row_count;
 insert into public.game_admin_audit(admin_user_id,action,target_user_id,details) values(auth.uid(),'sessions_revoked',p_user_id,jsonb_build_object('sessions_deleted',v_count));
 return jsonb_build_object('ok',true,'sessions_deleted',v_count);
end $$;

do $$
declare v_def text;
begin
 select pg_get_functiondef('private.footballino_on_signup()'::regprocedure) into v_def;
 v_def:=replace(v_def,'insert into public.wallets(user_id) values(new.id) on conflict(user_id) do nothing;',
 'insert into public.wallets(user_id,coins,diamonds) select new.id,initial_coins,initial_diamonds from public.economy_config where id=''global'' on conflict(user_id) do nothing;');
 execute v_def;
end $$;

revoke all on function public.footballino_admin_update_wallet(uuid,bigint,bigint,text) from public,anon; grant execute on function public.footballino_admin_update_wallet(uuid,bigint,bigint,text) to authenticated;
revoke all on function public.footballino_admin_update_initial_balance(bigint,bigint) from public,anon; grant execute on function public.footballino_admin_update_initial_balance(bigint,bigint) to authenticated;
revoke all on function public.footballino_admin_update_profile(uuid,text,text,text) from public,anon; grant execute on function public.footballino_admin_update_profile(uuid,text,text,text) to authenticated;
revoke all on function public.footballino_admin_update_club(uuid,text,text,integer,smallint,text) from public,anon; grant execute on function public.footballino_admin_update_club(uuid,text,text,integer,smallint,text) to authenticated;
revoke all on function public.footballino_admin_update_player(uuid,text,smallint,text,smallint,smallint,smallint,smallint,smallint,smallint,smallint,smallint,smallint,smallint) from public,anon; grant execute on function public.footballino_admin_update_player(uuid,text,smallint,text,smallint,smallint,smallint,smallint,smallint,smallint,smallint,smallint,smallint,smallint) to authenticated;
revoke all on function public.footballino_admin_create_player(uuid,text,smallint,text,smallint,smallint,smallint) from public,anon; grant execute on function public.footballino_admin_create_player(uuid,text,smallint,text,smallint,smallint,smallint) to authenticated;
revoke all on function public.footballino_admin_delete_player(uuid) from public,anon; grant execute on function public.footballino_admin_delete_player(uuid) to authenticated;
revoke all on function public.footballino_admin_set_group_moderator(text,uuid,boolean) from public,anon; grant execute on function public.footballino_admin_set_group_moderator(text,uuid,boolean) to authenticated;
revoke all on function public.footballino_admin_revoke_sessions(uuid) from public,anon; grant execute on function public.footballino_admin_revoke_sessions(uuid) to authenticated;
