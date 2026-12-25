-- Regression checks for four-field, no-SMS registration. Run on a disposable Supabase branch.
-- The write tests run inside a transaction and are rolled back.
-- Cross-layer normalization regression: Arabic/Persian forms, whitespace, digits and punctuation collapse identically.
do $normalization$
begin
 if public.footballino_normalize_club_name('عقاب‌های زاگرس') <> public.footballino_normalize_club_name('عقاب های زاگرس') then
   raise exception 'PERSIAN_SPACING_NORMALIZATION_FAILED';
 end if;
 if public.footballino_normalize_club_name('عقابھای-۱۲ زاگرس') <> public.footballino_normalize_club_name('عقابهای زاگرس') then
   raise exception 'ARABIC_HEH_OR_SYMBOL_NORMALIZATION_FAILED';
 end if;
 if public.footballino_normalize_club_name('كوهستان') <> public.footballino_normalize_club_name('کوهستان') then
   raise exception 'ARABIC_KAF_NORMALIZATION_FAILED';
 end if;
end
$normalization$;

begin;
insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,is_sso_user,is_anonymous)
values('99999999-9999-4999-8999-999999999991','authenticated','authenticated','qa_regression_1@accounts.footballino.invalid','$2a$10$abcdefghijklmnopqrstuu12345678901234567890123456789012',now(),'{"provider":"email","providers":["email"]}','{"username":"qa_regression_1","phone_number":"+19995550121","club_name":"عقاب‌های زاگرس"}',now(),now(),false,false);
do $test$
declare v_club uuid;
begin
 if (select count(*) from public.profiles where user_id='99999999-9999-4999-8999-999999999991')<>1 then raise exception 'PROFILE_CREATE_FAILED'; end if;
 if (select phone_verified from public.profiles where user_id='99999999-9999-4999-8999-999999999991') is distinct from false then raise exception 'PHONE_MUST_REMAIN_UNVERIFIED'; end if;
 if (select count(*) from public.wallets where user_id='99999999-9999-4999-8999-999999999991')<>1 then raise exception 'WALLET_CREATE_FAILED'; end if;
 if (select count(*) from public.clubs where owner_id='99999999-9999-4999-8999-999999999991')<>1 then raise exception 'CLUB_CREATE_FAILED'; end if;
 if (select count(*) from public.players p join public.clubs c on c.id=p.club_id where c.owner_id='99999999-9999-4999-8999-999999999991')<>22 then raise exception 'STARTER_ROSTER_NOT_22'; end if;
 select id into v_club from public.clubs where owner_id='99999999-9999-4999-8999-999999999991';
 update public.clubs set name='عقاب‌های زاگرس نو' where id=v_club;
 if (select id from public.clubs where owner_id='99999999-9999-4999-8999-999999999991') is distinct from v_club then raise exception 'CLUB_ID_CHANGED_ON_RENAME'; end if;
 begin
  insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,is_sso_user,is_anonymous)
  values('99999999-9999-4999-8999-999999999992','authenticated','authenticated','qa_regression_2@accounts.footballino.invalid','$2a$10$abcdefghijklmnopqrstuu12345678901234567890123456789012',now(),'{"provider":"email","providers":["email"]}','{"username":"qa_regression_2","phone_number":"+19995550122","club_name":"عقاب های زاگرس"}',now(),now(),false,false);
  raise exception 'SIMILAR_CLUB_NAME_WAS_ACCEPTED';
 exception when others then
  if sqlerrm not like '%CLUB_NAME_TAKEN_OR_SIMILAR%' then raise; end if;
 end;
 if (select count(*) from auth.users where id in ('99999999-9999-4999-8999-999999999991','99999999-9999-4999-8999-999999999992'))<>1 then raise exception 'FAILED_DUPLICATE_TRANSACTION_ROLLBACK'; end if;
end
$test$;
rollback;
