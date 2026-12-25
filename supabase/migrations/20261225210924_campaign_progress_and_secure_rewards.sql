create table if not exists public.game_campaign_claims(id uuid primary key default gen_random_uuid(),campaign_id uuid not null references public.game_campaigns(id) on delete cascade,owner_id uuid not null references auth.users(id) on delete cascade,claimed_at timestamptz not null default now(),unique(campaign_id,owner_id));
alter table public.game_campaign_claims enable row level security;
revoke all on public.game_campaign_claims from anon,authenticated;
grant select on public.game_campaign_claims to authenticated;
drop policy if exists game_campaign_claims_owner_read on public.game_campaign_claims;
create policy game_campaign_claims_owner_read on public.game_campaign_claims for select to authenticated using(owner_id=auth.uid());
create or replace function public.footballino_list_campaigns()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();v_club public.clubs%rowtype;v_result jsonb;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED';end if;
 select * into v_club from public.clubs where owner_id=v_uid and status='active' limit 1;
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'kind',c.kind,'title',c.title,'description',c.description,'objective',c.objective,'reward',c.reward,
 'starts_at',c.starts_at,'ends_at',c.ends_at,'progress',coalesce(pr.progress,0),'target',greatest(1,coalesce((c.objective->>'target')::integer,(c.objective->>'level')::integer,1)),'claimed',cl.id is not null) order by c.kind,c.created_at desc),'[]'::jsonb) into v_result
 from public.game_campaigns c left join public.game_campaign_claims cl on cl.campaign_id=c.id and cl.owner_id=v_uid
 cross join lateral (select case coalesce(c.objective->>'type','')
 when 'play_league_matches' then (select count(*)::integer from public.league_fixtures f where f.status='played' and (f.home_club_id=v_club.id or f.away_club_id=v_club.id))
 when 'win_league_matches' then (select count(*)::integer from public.league_fixtures f where f.status='played' and ((f.home_club_id=v_club.id and f.home_goals>f.away_goals) or (f.away_club_id=v_club.id and f.away_goals>f.home_goals)))
 when 'train_players' then (select count(*)::integer from public.training_sessions t where t.club_id=v_club.id)
 when 'scout_academy' then (select count(*)::integer from public.academy_trials a where a.club_id=v_club.id)
 when 'upgrade_stadium' then coalesce(v_club.stadium_level,0) when 'reach_fans' then coalesce(v_club.supporters,0) else 0 end as progress) pr
 where c.is_active and (c.starts_at is null or c.starts_at<=now()) and (c.ends_at is null or c.ends_at>now()) and v_club.id is not null;
 return v_result;
end $$;
create or replace function public.footballino_claim_campaign_reward(p_campaign_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();v_club public.clubs%rowtype;v_campaign public.game_campaigns%rowtype;v_progress integer:=0;v_target integer:=1;v_coins bigint:=0;v_diamonds bigint:=0;v_wallet public.wallets%rowtype;
begin
 if v_uid is null then raise exception 'AUTH_REQUIRED';end if;
 select * into v_club from public.clubs where owner_id=v_uid and status='active' limit 1 for update;
 if not found then raise exception 'ACTIVE_CLUB_REQUIRED';end if;
 select * into v_campaign from public.game_campaigns where id=p_campaign_id for update;
 if not found or not v_campaign.is_active or (v_campaign.starts_at is not null and v_campaign.starts_at>now()) or (v_campaign.ends_at is not null and v_campaign.ends_at<=now()) then raise exception 'CAMPAIGN_NOT_AVAILABLE';end if;
 v_target:=greatest(1,coalesce((v_campaign.objective->>'target')::integer,(v_campaign.objective->>'level')::integer,1));
 case coalesce(v_campaign.objective->>'type','')
 when 'play_league_matches' then select count(*)::integer into v_progress from public.league_fixtures f where f.status='played' and (f.home_club_id=v_club.id or f.away_club_id=v_club.id);
 when 'win_league_matches' then select count(*)::integer into v_progress from public.league_fixtures f where f.status='played' and ((f.home_club_id=v_club.id and f.home_goals>f.away_goals) or (f.away_club_id=v_club.id and f.away_goals>f.home_goals));
 when 'train_players' then select count(*)::integer into v_progress from public.training_sessions t where t.club_id=v_club.id;
 when 'scout_academy' then select count(*)::integer into v_progress from public.academy_trials a where a.club_id=v_club.id;
 when 'upgrade_stadium' then v_progress:=coalesce(v_club.stadium_level,0);
 when 'reach_fans' then v_progress:=coalesce(v_club.supporters,0);
 else raise exception 'UNSUPPORTED_CAMPAIGN_OBJECTIVE';end case;
 if v_progress<v_target then raise exception 'CAMPAIGN_NOT_COMPLETED';end if;
 if exists(select 1 from public.game_campaign_claims where campaign_id=p_campaign_id and owner_id=v_uid) then raise exception 'CAMPAIGN_ALREADY_CLAIMED';end if;
 v_coins:=coalesce((v_campaign.reward->>'coins')::bigint,0);v_diamonds:=coalesce((v_campaign.reward->>'diamonds')::bigint,0);
 if v_coins<0 or v_diamonds<0 then raise exception 'INVALID_REWARD';end if;
 select * into v_wallet from public.wallets where user_id=v_uid for update;if not found then raise exception 'WALLET_NOT_FOUND';end if;
 insert into public.game_campaign_claims(campaign_id,owner_id) values(p_campaign_id,v_uid);
 update public.wallets set coins=coins+v_coins,diamonds=diamonds+v_diamonds,updated_at=now() where user_id=v_uid returning * into v_wallet;
 if v_coins>0 then insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'coins',v_coins,'campaign_reward',p_campaign_id);end if;
 if v_diamonds>0 then insert into public.wallet_transactions(user_id,currency,amount,reason,reference_id) values(v_uid,'diamonds',v_diamonds,'campaign_reward',p_campaign_id);end if;
 return jsonb_build_object('ok',true,'coins',v_wallet.coins,'diamonds',v_wallet.diamonds,'reward_coins',v_coins,'reward_diamonds',v_diamonds);
end $$;
revoke all on function public.footballino_list_campaigns() from public,anon;
revoke all on function public.footballino_claim_campaign_reward(uuid) from public,anon;
grant execute on function public.footballino_list_campaigns() to authenticated;
grant execute on function public.footballino_claim_campaign_reward(uuid) to authenticated;