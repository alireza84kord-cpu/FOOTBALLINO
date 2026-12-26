-- Automatic AI league roster provisioning, inactivity replacement, and reactivation.
alter table public.clubs alter column owner_id drop not null;
alter table public.league_entries alter column owner_id drop not null;
create table if not exists public.league_ai_replacements(
 id uuid primary key default gen_random_uuid(),
 season_id uuid not null references public.league_seasons(id) on delete cascade,
 human_club_id uuid not null references public.clubs(id) on delete cascade,
 ai_club_id uuid not null references public.clubs(id) on delete cascade,
 created_at timestamptz not null default now(),
 returned_at timestamptz,
 unique(season_id,human_club_id)
);
alter table public.league_ai_replacements enable row level security;
revoke all on public.league_ai_replacements from anon,authenticated;

CREATE OR REPLACE FUNCTION footballino_private.sync_league_chat_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_title text;
begin
 if tg_op='UPDATE' and old.owner_id is distinct from new.owner_id and old.owner_id is not null then
  delete from public.chat_room_members m using public.chat_rooms r
  where r.id=m.room_id and r.room_type='league' and r.scope_key=new.season_id::text and m.user_id=old.owner_id;
 end if;
 if new.entry_status<>'active' then
  if new.owner_id is not null then
   delete from public.chat_room_members m using public.chat_rooms r
   where r.id=m.room_id and r.room_type='league' and r.scope_key=new.season_id::text and m.user_id=new.owner_id;
  end if;
  return new;
 end if;
 -- AI clubs have no human account and must not create invalid chat-room owners.
 if new.owner_id is null then return new; end if;
 select coalesce(d.name,'گپ لیگ') into v_title from public.league_seasons s
 left join public.league_divisions d on d.id=s.division_id where s.id=new.season_id;
 insert into public.chat_rooms(room_type,title,scope_key,created_by)
 values('league',v_title,new.season_id::text,new.owner_id)
 on conflict (room_type,scope_key) where scope_key is not null do nothing;
 insert into public.chat_room_members(room_id,user_id,member_role)
 select r.id,new.owner_id,'member' from public.chat_rooms r
 where r.room_type='league' and r.scope_key=new.season_id::text
 on conflict do nothing;
 return new;
end $function$


CREATE OR REPLACE FUNCTION private.footballino_create_ai_league_club(p_season_id uuid, p_slot integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_s public.league_seasons%rowtype;v_d public.league_divisions%rowtype;v_id uuid:=gen_random_uuid();v_i integer;v_role text;v_power integer;
begin
 select * into v_s from public.league_seasons where id=p_season_id;
 if not found then raise exception 'SEASON_NOT_FOUND'; end if;
 select * into v_d from public.league_divisions where id=v_s.division_id;
 insert into public.clubs(id,owner_id,name,normalized_name,status,is_ai_team,bio,stadium_level,supporters)
 values(v_id,null,'باشگاه هوش مصنوعی '||v_d.tier||'-'||p_slot||'-'||substr(replace(v_id::text,'-',''),1,4),
 'footballino-ai-'||replace(v_id::text,'-',''),'active',true,'تیم خودکار لیگ فوتبالینو',1,2500);
 for v_i in 1..22 loop
  v_role:=case when v_i=1 then 'GK' when v_i<=6 then 'DEF' when v_i<=16 then 'MID' else 'ATT' end;
  v_power:=greatest(38,least(82,48+mod(p_slot*7+v_d.tier*5+v_i*3,29)));
  insert into public.players(club_id,full_name,shirt_number,role,overall,age,potential,speed,passing,shooting,dribbling,defending,goalkeeping,stamina)
  values(v_id,
   (array['امیر','علی','محمد','رضا','مهدی','حسین','پارسا','آرمان','سینا','عرفان','یاسین','سامان','کیان','اشکان','بهنام','پویا','بردیا','ماهان','میلاد','سهیل','نوید','آریا'])[v_i]||' '||
   (array['احمدی','محمدی','رضایی','کریمی','حسینی','جعفری','موسوی','قاسمی','مرادی','اکبری','صادقی','رحیمی','کاظمی','نوری','حیدری','زارعی','رستمی','عباسی','نجفی','یوسفی','شریفی','اسدی'])[((v_i+p_slot-2)%22)+1],
   v_i,v_role,v_power,21+mod(v_i+p_slot,13),least(95,v_power+8+mod(v_i,9)),
   greatest(1,least(100,v_power+mod(v_i*3,12)-5)),greatest(1,least(100,v_power+mod(v_i*5,10)-4)),
   greatest(1,least(100,v_power+mod(v_i*7,11)-5)),greatest(1,least(100,v_power+mod(v_i*2,13)-6)),
   greatest(1,least(100,v_power+mod(v_i*4,12)-5)),case when v_role='GK' then greatest(45,v_power+15) else greatest(1,v_power/3) end,100);
 end loop;
 insert into public.league_entries(season_id,division_id,club_id,owner_id,entry_status)
 values(v_s.id,v_s.division_id,v_id,null,'active');
 return v_id;
end $function$


CREATE OR REPLACE FUNCTION private.footballino_maintain_leagues()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_entry record;v_season record;v_club record;v_target record;v_return record;v_bot uuid;v_ids uuid[];
 v_round integer;v_i integer;v_tmp uuid;v_sat date;v_home uuid;v_away uuid;
 v_created integer:=0;v_withdrawn integer:=0;v_fixtures integer:=0;v_count integer;v_slot integer;
begin
 perform pg_catalog.pg_advisory_xact_lock(7260212610);
 for v_entry in
  select e.id,e.season_id,e.club_id from public.league_entries e
  join public.clubs c on c.id=e.club_id join public.profiles p on p.user_id=c.owner_id
  left join auth.users u on u.id=c.owner_id
  where e.entry_status='active' and not c.is_ai_team and p.username<>'support'
   and coalesce(p.last_login,u.last_sign_in_at,p.created_at)<now()-interval '7 days'
 loop
  update public.league_entries set entry_status='withdrawn' where id=v_entry.id;
  v_withdrawn:=v_withdrawn+1;
  select count(*) into v_count from public.league_entries where season_id=v_entry.season_id and entry_status='active';
  v_bot:=private.footballino_create_ai_league_club(v_entry.season_id,10-v_count);
  insert into public.league_ai_replacements(season_id,human_club_id,ai_club_id)
  values(v_entry.season_id,v_entry.club_id,v_bot) on conflict(season_id,human_club_id) do update set ai_club_id=excluded.ai_club_id,created_at=now(),returned_at=null;
  update public.league_fixtures set home_club_id=v_bot where season_id=v_entry.season_id and home_club_id=v_entry.club_id and status='scheduled';
  update public.league_fixtures set away_club_id=v_bot where season_id=v_entry.season_id and away_club_id=v_entry.club_id and status='scheduled';
 end loop;
 for v_return in
  select m.* from public.league_ai_replacements m
  join public.clubs c on c.id=m.human_club_id
  join public.profiles p on p.user_id=c.owner_id
  left join auth.users u on u.id=c.owner_id
  where m.returned_at is null and p.username<>'support'
   and coalesce(p.last_login,u.last_sign_in_at,p.created_at)>=now()-interval '7 days'
  order by m.created_at
 loop
  update public.league_entries set entry_status='active'
   where season_id=v_return.season_id and club_id=v_return.human_club_id;
  update public.league_fixtures set home_club_id=v_return.human_club_id
   where season_id=v_return.season_id and home_club_id=v_return.ai_club_id and status='scheduled';
  update public.league_fixtures set away_club_id=v_return.human_club_id
   where season_id=v_return.season_id and away_club_id=v_return.ai_club_id and status='scheduled';
  update public.league_entries set entry_status=case
    when exists(select 1 from public.league_fixtures f where f.season_id=v_return.season_id
      and f.status in ('played','forfeit') and (f.home_club_id=v_return.ai_club_id or f.away_club_id=v_return.ai_club_id))
    then 'withdrawn' else 'removed' end
   where season_id=v_return.season_id and club_id=v_return.ai_club_id;
  update public.league_ai_replacements set returned_at=now() where id=v_return.id;
 end loop;

 for v_club in
  select c.id,c.owner_id from public.clubs c join public.profiles p on p.user_id=c.owner_id
  left join auth.users u on u.id=c.owner_id
  where c.status='active' and not c.is_ai_team and p.username<>'support'
   and coalesce(p.last_login,u.last_sign_in_at,p.created_at)>=now()-interval '7 days'
   and not exists(select 1 from public.league_entries e join public.league_seasons s on s.id=e.season_id
    where e.club_id=c.id and e.entry_status='active' and s.status<>'completed')
  order by c.created_at,c.id
 loop
  select s.id as season_id,d.id as division_id into v_target
  from public.league_seasons s join public.league_divisions d on d.id=s.division_id
  where s.status='scheduled' and d.is_active
   and (select count(*) from public.league_entries e where e.season_id=s.id and e.entry_status='active')<d.club_limit
  order by d.tier desc,d.name,s.season_no limit 1 for update of s;
  if v_target.season_id is not null then
   insert into public.league_entries(season_id,division_id,club_id,owner_id)
   values(v_target.season_id,v_target.division_id,v_club.id,v_club.owner_id)
   on conflict(season_id,club_id) do update set entry_status='active',owner_id=excluded.owner_id;
  end if;
 end loop;
 for v_season in
  select s.id,s.division_id,d.club_limit from public.league_seasons s
  join public.league_divisions d on d.id=s.division_id
  where s.status in ('scheduled','running') and d.is_active
  order by d.tier,s.season_no,d.name for update of s
 loop
  select count(*) into v_count from public.league_entries where season_id=v_season.id and entry_status='active';
  while v_count<v_season.club_limit loop
   v_slot:=v_count+1;v_bot:=private.footballino_create_ai_league_club(v_season.id,v_slot);
   v_created:=v_created+1;v_count:=v_count+1;
  end loop;
  if v_count=v_season.club_limit and not exists(select 1 from public.league_fixtures where season_id=v_season.id) then
   select array_agg(club_id order by random()) into v_ids from public.league_entries where season_id=v_season.id and entry_status='active';
   v_sat:=timezone('Asia/Tehran',now())::date+((6-extract(dow from timezone('Asia/Tehran',now()))::integer+7)%7);
   if v_sat=timezone('Asia/Tehran',now())::date then v_sat:=v_sat+7; end if;
   for v_round in 1..9 loop
    for v_i in 1..5 loop
     if mod(v_round+v_i,2)=0 then v_home:=v_ids[v_i];v_away:=v_ids[11-v_i];
     else v_home:=v_ids[11-v_i];v_away:=v_ids[v_i];end if;
     insert into public.league_fixtures(season_id,division_id,round_no,match_order,home_club_id,away_club_id,kickoff_at)
     values(v_season.id,v_season.division_id,v_round,v_i,v_home,v_away,
      ((v_sat+(v_round-1))::timestamp+interval '18 hours') at time zone 'Asia/Tehran');
     v_fixtures:=v_fixtures+1;
    end loop;
    v_tmp:=v_ids[10];for v_i in reverse 10..3 loop v_ids[v_i]:=v_ids[v_i-1];end loop;v_ids[2]:=v_tmp;
   end loop;
   update public.league_seasons set status='running',starts_at=coalesce(starts_at,now()) where id=v_season.id;
  end if;
 end loop;
 return jsonb_build_object('ok',true,'ai_clubs_created',v_created,'human_entries_withdrawn',v_withdrawn,'fixtures_created',v_fixtures);
end $function$

revoke all on function private.footballino_create_ai_league_club(uuid,integer) from public,anon,authenticated;
revoke all on function private.footballino_maintain_leagues() from public,anon,authenticated;
do $$ begin
 if exists(select 1 from cron.job where jobname='footballino-league-maintenance') then
  perform cron.unschedule((select jobid from cron.job where jobname='footballino-league-maintenance' limit 1));
 end if;
 perform cron.schedule('footballino-league-maintenance','*/10 * * * *','select private.footballino_maintain_leagues();');
end $$;
select private.footballino_maintain_leagues();
