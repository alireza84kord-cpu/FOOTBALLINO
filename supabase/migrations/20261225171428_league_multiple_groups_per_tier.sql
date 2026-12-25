alter table public.league_divisions drop constraint if exists league_divisions_tier_key;
create unique index if not exists league_divisions_tier_name_key on public.league_divisions(tier,name);

create or replace function private.footballino_admin_upsert_league_division(
  p_name text,
  p_tier smallint,
  p_promotion_slots smallint default 2,
  p_relegation_slots smallint default 2,
  p_is_active boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare v_id uuid;
begin
  if not coalesce(public.footballino_is_admin(),false) then raise exception 'ADMIN_REQUIRED'; end if;
  if nullif(trim(p_name),'') is null or p_tier not between 1 and 20
     or p_promotion_slots not between 0 and 9 or p_relegation_slots not between 0 and 9 then
    raise exception 'INVALID_DIVISION_CONFIG';
  end if;
  insert into public.league_divisions(name,tier,club_limit,promotion_slots,relegation_slots,is_active)
  values(trim(p_name),p_tier,10,p_promotion_slots,p_relegation_slots,p_is_active)
  on conflict (tier,name) do update set
    promotion_slots=excluded.promotion_slots,
    relegation_slots=excluded.relegation_slots,
    is_active=excluded.is_active
  returning id into v_id;
  return v_id;
end
$function$;