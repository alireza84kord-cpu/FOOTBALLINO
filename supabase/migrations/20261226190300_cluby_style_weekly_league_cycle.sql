
do $$
declare v_def text;
begin
 v_def:=pg_get_functiondef('private.footballino_finalize_league_pyramid(integer)'::regprocedure);
 v_def:=replace(v_def,
  'if not coalesce(public.footballino_is_admin(),false) then raise exception ''ADMIN_REQUIRED''; end if;',
  'if not coalesce(public.footballino_is_admin(),false) and current_setting(''app.footballino_auto_finalize'',true) is distinct from ''on'' then raise exception ''ADMIN_REQUIRED''; end if;');
 v_def:=replace(v_def,'select count(*) into v_count from public.league_entries where season_id=v_s.id;',
  'select count(*) into v_count from public.league_entries where season_id=v_s.id and entry_status=''active'';');
 v_def:=replace(v_def,'where e.season_id=v_s.id
      group by e.id,e.club_id,e.entry_status',
  'where e.season_id=v_s.id and e.entry_status=''active''
      group by e.id,e.club_id,e.entry_status');
 v_def:=replace(v_def,'where season_id=v_s.id;','where season_id=v_s.id and entry_status=''active'';');
 v_def:=replace(v_def,'select club_id into v_champion from public.league_entries where season_id=v_s.id order by final_rank limit 1;',
  'select club_id into v_champion from public.league_entries where season_id=v_s.id and entry_status=''active'' order by final_rank limit 1;');
 v_def:=replace(v_def,'from public.league_entries e where e.season_id=v_s.id;',
  'from public.league_entries e where e.season_id=v_s.id and e.entry_status=''active'';');
 v_def:=replace(v_def,'where s.division_id=d.id and s.season_no=p_season_no+1)',
  'where s.division_id=d.id and s.season_no=p_season_no+1 and e.entry_status=''active'')');
 v_def:=replace(v_def,'where e.club_id=v_s.club_id and s.season_no=p_season_no+1',
  'where e.club_id=v_s.club_id and s.season_no=p_season_no+1 and e.entry_status=''active''');
 if position('current_setting(''app.footballino_auto_finalize''' in v_def)=0
  or position('e.entry_status=''active''' in v_def)=0 then raise exception 'WEEKLY_FINALIZER_PATCH_FAILED'; end if;
 execute v_def;
end $$;

do $$
declare v_def text;
begin
 v_def:=pg_get_functiondef('private.footballino_maintain_leagues()'::regprocedure);
 v_def:=replace(v_def,
  'v_sat:=timezone(''Asia/Tehran'',now())::date+((6-extract(dow from timezone(''Asia/Tehran'',now()))::integer+7)%7);
   if v_sat=timezone(''Asia/Tehran'',now())::date then v_sat:=v_sat+7; end if;',
  'v_sat:=timezone(''Asia/Tehran'',now())::date+((5-extract(dow from timezone(''Asia/Tehran'',now()))::integer+7)%7);
   if v_sat=timezone(''Asia/Tehran'',now())::date and timezone(''Asia/Tehran'',now())::time>=time ''18:00'' then v_sat:=v_sat+7; end if;');
 v_def:=replace(v_def,
  '((v_sat+(v_round-1))::timestamp+interval ''18 hours'') at time zone ''Asia/Tehran''',
  'case v_round
       when 1 then (v_sat::timestamp+interval ''18 hours'') at time zone ''Asia/Tehran''
       when 2 then ((v_sat+1)::timestamp+interval ''10 hours'') at time zone ''Asia/Tehran''
       when 3 then ((v_sat+1)::timestamp+interval ''22 hours'') at time zone ''Asia/Tehran''
       when 4 then ((v_sat+2)::timestamp+interval ''18 hours'') at time zone ''Asia/Tehran''
       when 5 then ((v_sat+3)::timestamp+interval ''18 hours'') at time zone ''Asia/Tehran''
       when 6 then ((v_sat+4)::timestamp+interval ''18 hours'') at time zone ''Asia/Tehran''
       when 7 then ((v_sat+5)::timestamp+interval ''18 hours'') at time zone ''Asia/Tehran''
       when 8 then ((v_sat+6)::timestamp+interval ''10 hours'') at time zone ''Asia/Tehran''
       else ((v_sat+6)::timestamp+interval ''22 hours'') at time zone ''Asia/Tehran''
      end');
 v_def:=replace(v_def,
  'update public.league_seasons set status=''running'',starts_at=coalesce(starts_at,now()) where id=v_season.id;',
  'update public.league_seasons set status=''scheduled'',starts_at=(select min(kickoff_at) from public.league_fixtures where season_id=v_season.id) where id=v_season.id;');
 if position('when 8 then' in v_def)=0 or position('status=''scheduled'',starts_at=' in v_def)=0 then raise exception 'WEEKLY_SCHEDULE_PATCH_FAILED'; end if;
 execute v_def;
end $$;

create or replace function private.footballino_run_weekly_league_cycle()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_no integer;v_finalized integer:=0;v_maintenance jsonb;
begin
 perform pg_catalog.pg_advisory_xact_lock(7260212611);
 update public.league_seasons s set status='running'
 where s.status='scheduled' and exists(select 1 from public.league_fixtures f where f.season_id=s.id and f.kickoff_at<=now());
 for v_no in
  select distinct s.season_no from public.league_seasons s
  where s.status in ('running','scheduled')
   and exists(select 1 from public.league_fixtures f where f.season_id=s.id)
   and not exists(select 1 from public.league_fixtures f join public.league_seasons x on x.id=f.season_id
     where x.season_no=s.season_no and f.status not in ('played','forfeit'))
   and not exists(select 1 from public.league_fixtures f join public.league_seasons x on x.id=f.season_id
     where x.season_no=s.season_no and f.kickoff_at>now())
 loop
  perform pg_catalog.set_config('app.footballino_auto_finalize','on',true);
  perform private.footballino_finalize_league_pyramid(v_no);
  v_finalized:=v_finalized+1;
 end loop;
 v_maintenance:=private.footballino_maintain_leagues();
 return jsonb_build_object('ok',true,'seasons_finalized',v_finalized,'maintenance',v_maintenance);
end $$;
revoke all on function private.footballino_run_weekly_league_cycle() from public,anon,authenticated;

-- Re-time any still-unplayed fixtures to the first upcoming Friday-through-Thursday week.
do $
declare v_start date;
begin
 v_start:=timezone('Asia/Tehran',now())::date+((5-extract(dow from timezone('Asia/Tehran',now()))::integer+7)%7);
 if v_start=timezone('Asia/Tehran',now())::date and timezone('Asia/Tehran',now())::time>=time '18:00' then v_start:=v_start+7; end if;
 update public.league_fixtures f set kickoff_at=case f.round_no
  when 1 then (v_start::timestamp+interval '18 hours') at time zone 'Asia/Tehran'
  when 2 then ((v_start+1)::timestamp+interval '10 hours') at time zone 'Asia/Tehran'
  when 3 then ((v_start+1)::timestamp+interval '22 hours') at time zone 'Asia/Tehran'
  when 4 then ((v_start+2)::timestamp+interval '18 hours') at time zone 'Asia/Tehran'
  when 5 then ((v_start+3)::timestamp+interval '18 hours') at time zone 'Asia/Tehran'
  when 6 then ((v_start+4)::timestamp+interval '18 hours') at time zone 'Asia/Tehran'
  when 7 then ((v_start+5)::timestamp+interval '18 hours') at time zone 'Asia/Tehran'
  when 8 then ((v_start+6)::timestamp+interval '10 hours') at time zone 'Asia/Tehran'
  else ((v_start+6)::timestamp+interval '22 hours') at time zone 'Asia/Tehran'
 end where f.status='scheduled';
 update public.league_seasons s set status='scheduled',
  starts_at=(select min(f.kickoff_at) from public.league_fixtures f where f.season_id=s.id)
 where s.status='running' and not exists(select 1 from public.league_fixtures f where f.season_id=s.id and f.status in ('played','forfeit'));
end $;

do $ begin
 if exists(select 1 from cron.job where jobname='footballino-league-maintenance') then
  perform cron.unschedule((select jobid from cron.job where jobname='footballino-league-maintenance' limit 1));
 end if;
 perform cron.schedule('footballino-league-maintenance','*/10 * * * *','select private.footballino_run_weekly_league_cycle();');
end $$;
