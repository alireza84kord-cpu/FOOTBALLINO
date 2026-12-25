
create or replace function private.footballino_train_player(p_player_id uuid,p_skill text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_club public.clubs%rowtype; v_player public.players%rowtype; v_cost bigint:=500;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_skill not in ('speed','passing','shooting','dribbling','defending','goalkeeping') then raise exception 'INVALID_SKILL'; end if;
 select * into v_club from public.clubs where owner_id=v_uid for update;
 select * into v_player from public.players where id=p_player_id and club_id=v_club.id for update;
 if not found then raise exception 'PLAYER_NOT_OWNED'; end if;
 if v_player.role='GK' and p_skill<>'goalkeeping' then raise exception 'INVALID_GOALKEEPER_TRAINING'; end if;
 if v_player.role<>'GK' and p_skill='goalkeeping' then raise exception 'INVALID_OUTFIELD_TRAINING'; end if;
 if v_player.stamina<20 then raise exception 'PLAYER_NEEDS_RECOVERY'; end if;
 if exists(select 1 from public.training_sessions where player_id=p_player_id and created_at>now()-interval '20 hours') then raise exception 'TRAINING_COOLDOWN'; end if;
 update public.wallets set coins=coins-v_cost,updated_at=now() where user_id=v_uid and coins>=v_cost;
 if not found then raise exception 'INSUFFICIENT_FUNDS'; end if;
 execute format('update public.players set %I=least(100,%I+1), stamina=greatest(0,stamina-12) where id=$1',p_skill,p_skill) using p_player_id;
 update public.players set overall=case when role='GK' then goalkeeping else round((speed+passing+shooting+dribbling+defending)/5.0)::smallint end where id=p_player_id;
 insert into public.training_sessions(player_id,club_id,skill,coin_cost) values(p_player_id,v_club.id,p_skill,v_cost);
 insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',-v_cost,'player_training',p_player_id);
 return jsonb_build_object('ok',true,'skill',p_skill,'cost',v_cost);
end $$;
