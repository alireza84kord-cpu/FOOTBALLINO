
create schema if not exists private;
revoke all on schema private from public,anon;
grant usage on schema private to authenticated;

revoke update on public.profiles from authenticated;
grant update(full_name) on public.profiles to authenticated;

create index if not exists market_listings_seller_club_idx on public.market_listings(seller_club_id);
create index if not exists medical_records_player_idx on public.medical_records(player_id);
create index if not exists training_sessions_player_idx on public.training_sessions(player_id);

alter function public.footballino_on_signup() set schema private;
alter function public.footballino_purchase_stadium(smallint,text) set schema private;
alter function public.footballino_create_listing(uuid,bigint,text) set schema private;
alter function public.footballino_cancel_listing(uuid) set schema private;
alter function public.footballino_buy_player(uuid) set schema private;
alter function public.footballino_train_player(uuid,text) set schema private;
alter function public.footballino_treat_player(uuid) set schema private;
alter function public.footballino_admin_update_economy(jsonb,bigint,numeric,smallint,numeric,numeric,bigint) set schema private;

revoke all on function private.footballino_on_signup() from public,anon,authenticated;
revoke all on function private.footballino_purchase_stadium(smallint,text) from public,anon;
revoke all on function private.footballino_create_listing(uuid,bigint,text) from public,anon;
revoke all on function private.footballino_cancel_listing(uuid) from public,anon;
revoke all on function private.footballino_buy_player(uuid) from public,anon;
revoke all on function private.footballino_train_player(uuid,text) from public,anon;
revoke all on function private.footballino_treat_player(uuid) from public,anon;
revoke all on function private.footballino_admin_update_economy(jsonb,bigint,numeric,smallint,numeric,numeric,bigint) from public,anon;
grant execute on function private.footballino_purchase_stadium(smallint,text) to authenticated;
grant execute on function private.footballino_create_listing(uuid,bigint,text) to authenticated;
grant execute on function private.footballino_cancel_listing(uuid) to authenticated;
grant execute on function private.footballino_buy_player(uuid) to authenticated;
grant execute on function private.footballino_train_player(uuid,text) to authenticated;
grant execute on function private.footballino_treat_player(uuid) to authenticated;
grant execute on function private.footballino_admin_update_economy(jsonb,bigint,numeric,smallint,numeric,numeric,bigint) to authenticated;

create or replace function public.footballino_purchase_stadium(p_target_level smallint,p_currency text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.footballino_purchase_stadium(p_target_level,p_currency) $$;
create or replace function public.footballino_create_listing(p_player_id uuid,p_price bigint,p_currency text default 'coins')
returns uuid language sql security invoker set search_path=''
as $$ select private.footballino_create_listing(p_player_id,p_price,p_currency) $$;
create or replace function public.footballino_cancel_listing(p_listing_id uuid)
returns boolean language sql security invoker set search_path=''
as $$ select private.footballino_cancel_listing(p_listing_id) $$;
create or replace function public.footballino_buy_player(p_listing_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.footballino_buy_player(p_listing_id) $$;
create or replace function public.footballino_train_player(p_player_id uuid,p_skill text)
returns jsonb language sql security invoker set search_path=''
as $$ select private.footballino_train_player(p_player_id,p_skill) $$;
create or replace function public.footballino_treat_player(p_player_id uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select private.footballino_treat_player(p_player_id) $$;
create or replace function public.footballino_admin_update_economy(
 p_stadium_prices jsonb,p_player_base_price bigint,p_rating_exponent numeric,p_prime_age smallint,
 p_age_penalty_percent numeric,potential_premium_percent numeric,p_minimum_price bigint
)
returns boolean language sql security invoker set search_path=''
as $$ select private.footballino_admin_update_economy($1,$2,$3,$4,$5,$6,$7) $$;

revoke all on function public.footballino_purchase_stadium(smallint,text) from public,anon;
revoke all on function public.footballino_create_listing(uuid,bigint,text) from public,anon;
revoke all on function public.footballino_cancel_listing(uuid) from public,anon;
revoke all on function public.footballino_buy_player(uuid) from public,anon;
revoke all on function public.footballino_train_player(uuid,text) from public,anon;
revoke all on function public.footballino_treat_player(uuid) from public,anon;
revoke all on function public.footballino_admin_update_economy(jsonb,bigint,numeric,smallint,numeric,numeric,bigint) from public,anon;
grant execute on function public.footballino_purchase_stadium(smallint,text) to authenticated;
grant execute on function public.footballino_create_listing(uuid,bigint,text) to authenticated;
grant execute on function public.footballino_cancel_listing(uuid) to authenticated;
grant execute on function public.footballino_buy_player(uuid) to authenticated;
grant execute on function public.footballino_train_player(uuid,text) to authenticated;
grant execute on function public.footballino_treat_player(uuid) to authenticated;
grant execute on function public.footballino_admin_update_economy(jsonb,bigint,numeric,smallint,numeric,numeric,bigint) to authenticated;
