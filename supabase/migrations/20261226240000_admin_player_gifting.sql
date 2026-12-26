-- Secure, auditable player gifting from Support command center.
create or replace function public.footballino_admin_gift_player(
 p_player_id uuid,
 p_target_club_id uuid,
 p_shirt_number smallint
) returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare
 v_admin uuid:=auth.uid();
 v_source public.players%rowtype;
 v_new_id uuid;
begin
 if v_admin is null or not public.footballino_is_admin() then
  raise exception 'ADMIN_REQUIRED';
 end if;
 if p_target_club_id is null or p_shirt_number not between 1 and 99 then
  raise exception 'INVALID_GIFT_TARGET';
 end if;
 select * into v_source from public.players where id=p_player_id for update;
 if not found then raise exception 'PLAYER_NOT_FOUND'; end if;
 if not exists(select 1 from public.clubs where id=p_target_club_id and status='active') then
  raise exception 'TARGET_CLUB_NOT_FOUND_OR_INACTIVE';
 end if;
 if exists(select 1 from public.players where club_id=p_target_club_id and shirt_number=p_shirt_number) then
  raise exception 'TARGET_SHIRT_NUMBER_TAKEN';
 end if;
 insert into public.players(
  club_id,full_name,shirt_number,role,overall,age,potential,speed,passing,shooting,
  dribbling,defending,goalkeeping,stamina
 ) values(
  p_target_club_id,v_source.full_name,p_shirt_number,v_source.role,v_source.overall,
  v_source.age,v_source.potential,v_source.speed,v_source.passing,v_source.shooting,
  v_source.dribbling,v_source.defending,v_source.goalkeeping,v_source.stamina
 ) returning id into v_new_id;
 insert into public.game_admin_audit(admin_user_id,action,target_entity_id,details)
 values(v_admin,'player_gift',v_new_id,jsonb_build_object(
  'source_player_id',p_player_id,'source_club_id',v_source.club_id,
  'target_club_id',p_target_club_id,'shirt_number',p_shirt_number,
  'player_name',v_source.full_name
 ));
 return v_new_id;
end
$$;
revoke all on function public.footballino_admin_gift_player(uuid,uuid,smallint) from public,anon;
grant execute on function public.footballino_admin_gift_player(uuid,uuid,smallint) to authenticated;
