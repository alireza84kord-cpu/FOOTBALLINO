-- Allow public display of club identities only while they participate in a league; expose admin-managed division configuration through a guarded RPC.
drop policy if exists clubs_read_league_participants on public.clubs;
create policy clubs_read_league_participants on public.clubs for select to authenticated using (
 exists(select 1 from public.league_entries e where e.club_id=clubs.id)
);

create or replace function private.footballino_admin_upsert_league_division(
 p_name text,p_tier smallint,p_promotion_slots smallint default 2,
 p_relegation_slots smallint default 2,p_is_active boolean default true
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
 if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
 if nullif(trim(p_name),'') is null or p_tier not between 1 and 20 or p_promotion_slots not between 0 and 9 or p_relegation_slots not between 0 and 9 then raise exception 'INVALID_DIVISION_CONFIG'; end if;
 insert into public.league_divisions(name,tier,club_limit,promotion_slots,relegation_slots,is_active)
 values(trim(p_name),p_tier,10,p_promotion_slots,p_relegation_slots,p_is_active)
 on conflict(tier) do update set name=excluded.name,promotion_slots=excluded.promotion_slots,relegation_slots=excluded.relegation_slots,is_active=excluded.is_active
 returning id into v_id;
 return v_id;
end $$;
create or replace function public.footballino_admin_upsert_league_division(
 p_name text,p_tier smallint,p_promotion_slots smallint default 2,
 p_relegation_slots smallint default 2,p_is_active boolean default true
)
returns uuid language sql security invoker set search_path=''
as $$ select private.footballino_admin_upsert_league_division($1,$2,$3,$4,$5) $$;
revoke all on function private.footballino_admin_upsert_league_division(text,smallint,smallint,smallint,boolean) from public,anon,authenticated;
grant execute on function private.footballino_admin_upsert_league_division(text,smallint,smallint,smallint,boolean) to authenticated;
revoke all on function public.footballino_admin_upsert_league_division(text,smallint,smallint,smallint,boolean) from public,anon;
grant execute on function public.footballino_admin_upsert_league_division(text,smallint,smallint,smallint,boolean) to authenticated;
