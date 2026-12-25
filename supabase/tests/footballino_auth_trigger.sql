-- Safe transaction test: the synthetic user and all generated rows are rolled back.
begin;
insert into auth.users(id,aud,role,phone,phone_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,is_sso_user,is_anonymous)
values('99999999-9999-4999-8999-999999999999','authenticated','authenticated','+19995550123',now(),'{}'::jsonb,'{"username":"qa_footballino","full_name":"Footballino QA","club_name":"QA Club"}'::jsonb,now(),now(),false,false);
do $$
begin
 if (select count(*) from public.profiles where user_id='99999999-9999-4999-8999-999999999999')<>1 then raise exception 'profile trigger failed'; end if;
 if (select count(*) from public.wallets where user_id='99999999-9999-4999-8999-999999999999')<>1 then raise exception 'wallet trigger failed'; end if;
 if (select count(*) from public.clubs where owner_id='99999999-9999-4999-8999-999999999999')<>1 then raise exception 'club trigger failed'; end if;
 if (select count(*) from public.players p join public.clubs c on c.id=p.club_id where c.owner_id='99999999-9999-4999-8999-999999999999')<>22 then raise exception 'starter roster trigger failed'; end if;
end $$;
rollback;
