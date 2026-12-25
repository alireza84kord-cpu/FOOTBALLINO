-- Run with psql against the FOOTBALLINO Supabase project after migrations.
begin;
do $$
begin
 if not (select relrowsecurity from pg_class where oid='public.wallets'::regclass) then raise exception 'wallets RLS is disabled'; end if;
 if not (select relrowsecurity from pg_class where oid='public.players'::regclass) then raise exception 'players RLS is disabled'; end if;
 if has_column_privilege('authenticated','public.profiles','phone','update') then raise exception 'users can edit their registered phone'; end if;
 if has_column_privilege('authenticated','public.profiles','username','update') then raise exception 'users can edit their username'; end if;
 if has_column_privilege('authenticated','public.profiles','account_status','update') then raise exception 'users can edit their account status'; end if;
 if has_column_privilege('authenticated','public.profiles','last_login','update') then raise exception 'users can edit last login timestamp'; end if;
 if has_table_privilege('anon','public.wallets','select') then raise exception 'anon can read wallets'; end if;
 if has_table_privilege('authenticated','public.wallets','update') then raise exception 'authenticated can directly change wallet balance'; end if;
 if has_table_privilege('authenticated','public.stadium_prices','update') then raise exception 'authenticated can directly edit stadium prices'; end if;
 if has_function_privilege('anon','public.footballino_purchase_stadium(smallint,text)','execute') then raise exception 'anon can purchase stadium'; end if;
 if not has_function_privilege('authenticated','public.footballino_purchase_stadium(smallint,text)','execute') then raise exception 'authenticated cannot purchase stadium via RPC'; end if;
 if has_function_privilege('authenticated','private.footballino_purchase_stadium(smallint,text)','execute') is false then raise exception 'private RPC is not granted to authenticated wrapper caller'; end if;
end $$;
rollback;
