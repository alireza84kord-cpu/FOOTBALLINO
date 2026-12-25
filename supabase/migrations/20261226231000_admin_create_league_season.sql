create or replace function private.footballino_admin_create_league_season(p_division_id uuid,p_season_no integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED'; end if;
 if p_season_no<1 then raise exception 'INVALID_SEASON_NO'; end if;
 if not exists(select 1 from public.league_divisions where id=p_division_id and is_active) then raise exception 'DIVISION_NOT_FOUND'; end if;
 insert into public.league_seasons(division_id,season_no,status) values(p_division_id,p_season_no,'scheduled')
 on conflict(division_id,season_no) do nothing returning id into v_id;
 if v_id is null then raise exception 'SEASON_ALREADY_EXISTS'; end if;
 return v_id;
end $$;
create or replace function public.footballino_admin_create_league_season(p_division_id uuid,p_season_no integer)
returns uuid language sql set search_path='' as $$ select private.footballino_admin_create_league_season($1,$2) $$;
grant execute on function public.footballino_admin_create_league_season(uuid,integer) to authenticated;
grant execute on function private.footballino_admin_create_league_season(uuid,integer) to authenticated;