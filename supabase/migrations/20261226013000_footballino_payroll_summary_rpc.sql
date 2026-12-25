create or replace function private.footballino_process_club_payroll(p_club_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_club public.clubs%rowtype; v_state public.club_finance_state%rowtype;
 v_weeks integer; v_due bigint:=0; v_paid bigint:=0; v_coins bigint;
 v_player_wages bigint:=0; v_staff_wages bigint:=0;
begin
 select * into v_club from public.clubs where id=p_club_id and status='active' for update;
 if not found then return jsonb_build_object('ok',false,'reason','CLUB_INACTIVE'); end if;
 insert into public.club_finance_state(club_id,last_payroll_at) values(p_club_id,now()) on conflict(club_id) do nothing;
 select * into v_state from public.club_finance_state where club_id=p_club_id for update;
 select coalesce(sum(pc.weekly_wage),0) into v_player_wages from public.player_contracts pc where pc.club_id=p_club_id and pc.status='active' and pc.expires_at>now();
 select coalesce(sum(cs.weekly_wage),0) into v_staff_wages from public.club_staff cs where cs.club_id=p_club_id and cs.status='active' and cs.contract_expires_at>now();
 v_weeks:=greatest(0,floor(extract(epoch from (now()-v_state.last_payroll_at))/604800)::int);
 if v_weeks>0 then
  v_due:=(v_player_wages+v_staff_wages)*v_weeks;
  update public.club_finance_state set last_payroll_at=last_payroll_at+make_interval(days=>v_weeks*7),payroll_debt=payroll_debt+v_due,updated_at=now() where club_id=p_club_id returning * into v_state;
 end if;
 v_due:=v_state.payroll_debt;
 if v_due>0 then
  update public.wallets set coins=coins-v_due,updated_at=now() where user_id=v_club.owner_id and coins>=v_due returning coins into v_coins;
  if found then
   insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_club.owner_id,'coins',-v_due,'weekly_payroll',p_club_id);
   update public.club_finance_state set payroll_debt=0,updated_at=now() where club_id=p_club_id;
   v_paid:=v_due; v_due:=0;
  end if;
 end if;
 return jsonb_build_object('ok',true,'weeks_processed',v_weeks,'paid',v_paid,'outstanding_debt',v_due,'last_payroll_at',v_state.last_payroll_at,'weekly_player_wages',v_player_wages,'weekly_staff_wages',v_staff_wages);
end $$;