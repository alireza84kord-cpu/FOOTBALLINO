-- Four-field, no-SMS registration. This is the source for production migration 20261225093908.
create extension if not exists pg_trgm with schema extensions;

alter table public.profiles
  add column if not exists username text,
  add column if not exists phone_verified boolean not null default false;
alter table public.clubs add column if not exists normalized_name text;

create or replace function public.footballino_normalize_club_name(p_name text)
returns text language sql immutable parallel safe set search_path='' as $$
 select regexp_replace(
   regexp_replace(
     replace(replace(replace(replace(replace(replace(replace(replace(lower(btrim(coalesce(p_name,''))),
       'ي','ی'),'ك','ک'),'أ','ا'),'إ','ا'),'آ','ا'),'ة','ه'),'ۀ','ه'),'ؤ','و'),
     '[[:space:]‌‍]+','','g'),
   '[[:punct:][:digit:]۰-۹٠-٩]+','','g')
$$;

update public.clubs
set normalized_name=public.footballino_normalize_club_name(name)
where normalized_name is null or normalized_name='';

alter table public.profiles alter column username set not null;
alter table public.clubs alter column normalized_name set not null;
create unique index if not exists profiles_username_lower_uidx on public.profiles(lower(username));
create unique index if not exists profiles_phone_uidx on public.profiles(phone) where phone is not null and phone<>'';
create unique index if not exists clubs_normalized_name_uidx on public.clubs(normalized_name);
create unique index if not exists clubs_owner_uidx on public.clubs(owner_id);
alter table public.profiles drop constraint if exists profiles_username_format_check;
alter table public.profiles add constraint profiles_username_format_check check(username ~ '^[a-z0-9_]{3,24}$');

create or replace function private.footballino_on_signup()
returns trigger language plpgsql security definer set search_path='' as $function$
declare
 v_club_name text;
 v_normalized text;
 v_username text;
 v_phone text;
begin
 v_username:=lower(btrim(coalesce(new.raw_user_meta_data->>'username','')));
 if v_username !~ '^[a-z0-9_]{3,24}$' then raise exception 'INVALID_USERNAME'; end if;

 v_phone:=coalesce(nullif(btrim(new.raw_user_meta_data->>'phone_number'),''),new.phone,'');
 if v_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'INVALID_PHONE'; end if;

 v_club_name:=btrim(coalesce(new.raw_user_meta_data->>'club_name',''));
 if char_length(v_club_name)<3 or char_length(v_club_name)>32
    or v_club_name ~ '[A-Za-z]'
    or v_club_name !~ '[ء-يپچژگک]'
    or v_club_name ~ '[^[:alpha:][:space:]۰-۹٠-٩‌‍]' then
   raise exception 'INVALID_CLUB_NAME';
 end if;
 if lower(v_club_name) ~ '(کیر|کس|جنده|حرامزاده|مادر.?جنده|بی.?شعور|تخم.?سگ)' then
   raise exception 'INAPPROPRIATE_CLUB_NAME';
 end if;
 v_normalized:=public.footballino_normalize_club_name(v_club_name);
 if char_length(v_normalized)<3 then raise exception 'INVALID_CLUB_NAME'; end if;

 -- Serializes the global fuzzy-name check, preventing concurrent near-duplicate clubs.
 perform pg_advisory_xact_lock(7349218401);
 if exists(select 1 from public.clubs c where c.normalized_name=v_normalized
   or extensions.similarity(c.normalized_name,v_normalized)>=0.72) then
   raise exception 'CLUB_NAME_TAKEN_OR_SIMILAR';
 end if;

 insert into public.profiles(user_id,phone,phone_verified,full_name,username,account_status)
 values(new.id,v_phone,coalesce(new.phone_confirmed_at is not null,false),
        coalesce(new.raw_user_meta_data->>'full_name',''),v_username,'active')
 on conflict(user_id) do update set
   phone=excluded.phone,phone_verified=excluded.phone_verified,
   full_name=excluded.full_name,username=excluded.username,updated_at=now();

 insert into public.wallets(user_id) values(new.id) on conflict(user_id) do nothing;
 insert into public.clubs(owner_id,name,normalized_name,status)
 values(new.id,v_club_name,v_normalized,'active');

 insert into public.players(club_id,full_name,shirt_number,role,overall,age,potential,speed,passing,shooting,dribbling,defending,goalkeeping)
 select c.id,p.full_name,p.shirt_number,p.role,p.overall,p.age,p.potential,p.speed,p.passing,p.shooting,p.dribbling,p.defending,p.goalkeeping
 from public.clubs c
 cross join (values
 ('دروازه‌بان اصلی',1,'GK',72,26,76,45,60,20,35,42,74),
 ('مدافع راست',2,'DEF',65,24,72,70,58,42,55,66,12),
 ('مدافع میانی ۱',3,'DEF',68,27,70,55,62,38,48,72,10),
 ('مدافع میانی ۲',4,'DEF',66,25,73,58,60,35,50,70,10),
 ('مدافع چپ',5,'DEF',64,23,75,72,57,40,56,64,10),
 ('هافبک دفاعی',6,'MID',69,26,74,62,70,48,60,68,10),
 ('هافبک میانی',7,'MID',70,24,80,68,74,62,70,58,10),
 ('هافبک میانی ۲',8,'MID',67,28,68,60,72,55,65,62,10),
 ('وینگر راست',9,'ATT',71,22,84,82,65,70,78,35,10),
 ('مهاجم نوک',10,'ATT',74,25,79,72,58,80,72,32,10),
 ('وینگر چپ',11,'ATT',70,23,83,84,64,68,80,34,10),
 ('دروازه‌بان ذخیره',12,'GK',60,21,72,40,52,18,30,38,62),
 ('مدافع ذخیره ۱',13,'DEF',59,22,70,64,52,32,45,60,10),
 ('مدافع ذخیره ۲',14,'DEF',58,24,65,56,54,30,44,61,10),
 ('مدافع ذخیره ۳',15,'DEF',57,20,72,66,50,30,43,58,10),
 ('هافبک ذخیره ۱',16,'MID',60,21,75,62,65,48,60,50,10),
 ('هافبک ذخیره ۲',17,'MID',58,23,68,58,62,44,57,52,10),
 ('هافبک ذخیره ۳',18,'MID',56,20,73,64,60,40,54,49,10),
 ('مهاجم ذخیره ۱',19,'ATT',61,22,76,70,50,65,64,28,10),
 ('مهاجم ذخیره ۲',20,'ATT',58,19,80,76,48,60,68,26,10),
 ('مهاجم ذخیره ۳',21,'ATT',55,21,70,68,46,58,61,25,10),
 ('مهاجم ذخیره ۴',22,'ATT',54,20,74,72,45,56,60,24,10)
 ) as p(full_name,shirt_number,role,overall,age,potential,speed,passing,shooting,dribbling,defending,goalkeeping)
 where c.owner_id=new.id
 on conflict do nothing;
 return new;
end
$function$;

drop trigger if exists footballino_auth_user_created on auth.users;
create trigger footballino_auth_user_created after insert on auth.users
for each row execute function private.footballino_on_signup();
revoke all on function private.footballino_on_signup() from public,anon,authenticated;
