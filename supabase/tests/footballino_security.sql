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
 if not has_table_privilege('anon','public.app_settings','select') then raise exception 'support contact cannot be read before login'; end if;
 if has_table_privilege('anon','public.app_settings','update') or has_table_privilege('authenticated','public.app_settings','update') then raise exception 'users can directly edit support settings'; end if;
 if has_function_privilege('anon','public.footballino_admin_update_support_contact(text,text)','execute') then raise exception 'anon can update support contact'; end if;
 if has_function_privilege('anon','public.footballino_login_rate_limit(text,integer,integer)','execute') or has_function_privilege('authenticated','public.footballino_login_rate_limit(text,integer,integer)','execute') then raise exception 'public users can bypass login rate limiter'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated","app_metadata":{"role":"player"}}',true);
do $test$ begin begin perform public.footballino_admin_update_support_contact('https://support.example.test','Support'); raise exception 'non-admin updated support contact'; exception when others then if sqlerrm not like '%ADMIN_REQUIRED%' then raise; end if; end; end $test$;
rollback;
