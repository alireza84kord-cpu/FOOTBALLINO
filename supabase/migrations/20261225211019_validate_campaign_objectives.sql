create or replace function private.footballino_admin_upsert_campaign(p_id uuid,p_kind text,p_title text,p_description text,p_objective jsonb,p_reward jsonb,p_starts_at timestamptz,p_ends_at timestamptz,p_is_active boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_target_text text;v_target integer;v_type text;
begin
 if auth.uid() is null or not public.footballino_is_admin() then raise exception 'ADMIN_REQUIRED';end if;
 v_type:=coalesce(p_objective->>'type','');v_target_text:=coalesce(p_objective->>'target',p_objective->>'level','1');
 if p_kind not in ('mission','challenge') or nullif(trim(p_title),'') is null or char_length(trim(p_title))>90 or coalesce(char_length(p_description),0)>1200
 or jsonb_typeof(coalesce(p_objective,'{}'::jsonb))<>'object' or jsonb_typeof(coalesce(p_reward,'{}'::jsonb))<>'object'
 or v_type not in ('play_league_matches','win_league_matches','train_players','scout_academy','upgrade_stadium','reach_fans')
 or v_target_text !~ '^[0-9]{1,7}$' or (p_starts_at is not null and p_ends_at is not null and p_ends_at<=p_starts_at) then raise exception 'INVALID_CAMPAIGN';end if;
 v_target:=v_target_text::integer;
 if v_target<1 or (v_type='upgrade_stadium' and v_target>9) or (v_type='reach_fans' and v_target>250000) then raise exception 'INVALID_CAMPAIGN_TARGET';end if;
 if coalesce((p_reward->>'coins')::bigint,0)<0 or coalesce((p_reward->>'diamonds')::bigint,0)<0 then raise exception 'INVALID_REWARD';end if;
 if p_id is null then insert into public.game_campaigns(kind,title,description,objective,reward,starts_at,ends_at,is_active)
 values(p_kind,trim(p_title),coalesce(p_description,''),coalesce(p_objective,'{}'::jsonb),coalesce(p_reward,'{"coins":0,"diamonds":0}'::jsonb),p_starts_at,p_ends_at,p_is_active) returning id into v_id;
 else update public.game_campaigns set kind=p_kind,title=trim(p_title),description=coalesce(p_description,''),objective=coalesce(p_objective,'{}'::jsonb),reward=coalesce(p_reward,'{"coins":0,"diamonds":0}'::jsonb),starts_at=p_starts_at,ends_at=p_ends_at,is_active=p_is_active,updated_at=now() where id=p_id returning id into v_id;if v_id is null then raise exception 'CAMPAIGN_NOT_FOUND';end if;end if;
 return v_id;
end $$;