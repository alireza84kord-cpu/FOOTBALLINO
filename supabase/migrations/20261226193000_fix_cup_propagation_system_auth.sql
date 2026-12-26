-- Cup result recording runs as the trusted match-engine SECURITY DEFINER owner.
-- Keep direct propagation restricted to Support admins, but allow trusted backend roles.
create or replace function public.footballino_cup_propagate_byes(
  p_cup_id uuid,
  p_round integer,
  p_match integer
)
returns void
language plpgsql
set search_path = ''
as $function$
declare
  v_round integer := p_round;
  v_match integer := p_match;
  f public.cup_fixtures%rowtype;
  v_winner uuid;
  v_next_id uuid;
  v_missing_feeder public.cup_fixtures%rowtype;
begin
  if current_user not in ('postgres','service_role')
     and not coalesce(public.footballino_is_admin(),false) then
    raise exception 'ADMIN_REQUIRED';
  end if;

  loop
    select * into f
    from public.cup_fixtures
    where cup_id=p_cup_id and round_no=v_round and match_no=v_match
    for update;
    if not found then return; end if;

    if f.status='bye' then
      v_winner:=f.winner_club_id;
    elsif f.status='scheduled' and ((f.club_a_id is null) <> (f.club_b_id is null)) then
      if v_round>1 then
        select * into v_missing_feeder
        from public.cup_fixtures
        where cup_id=p_cup_id
          and round_no=v_round-1
          and match_no=case when f.club_a_id is null then v_match*2-1 else v_match*2 end;
        if not found or v_missing_feeder.status<>'bye' then return; end if;
      end if;
      v_winner:=coalesce(f.club_a_id,f.club_b_id);
      update public.cup_fixtures
      set status='bye',winner_club_id=v_winner
      where id=f.id;
    else
      return;
    end if;

    if v_winner is null then return; end if;

    select id into v_next_id
    from public.cup_fixtures
    where cup_id=p_cup_id
      and round_no=v_round+1
      and match_no=((v_match+1)/2)
    for update;

    if v_next_id is null then
      update public.cup_competitions
      set champion_club_id=v_winner,status='completed',completed_at=now()
      where id=p_cup_id;
      return;
    end if;

    if v_match%2=1 then
      update public.cup_fixtures set club_a_id=v_winner
      where id=v_next_id and club_a_id is null;
    else
      update public.cup_fixtures set club_b_id=v_winner
      where id=v_next_id and club_b_id is null;
    end if;

    v_round:=v_round+1;
    v_match:=(v_match+1)/2;
  end loop;
end
$function$;
