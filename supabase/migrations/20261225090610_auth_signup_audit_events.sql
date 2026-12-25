create or replace function private.footballino_audit_signup_start() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into private.footballino_auth_events(user_id,event_type) values(new.id,'signup_started'); return new; end $$;
create or replace function private.footballino_audit_phone_verified() returns trigger language plpgsql security definer set search_path='' as $$
begin if old.phone_confirmed_at is null and new.phone_confirmed_at is not null then insert into private.footballino_auth_events(user_id,event_type) values(new.id,'signup_verified'); end if; return new; end $$;
drop trigger if exists footballino_audit_signup_started on auth.users;
create trigger footballino_audit_signup_started after insert on auth.users for each row execute function private.footballino_audit_signup_start();
drop trigger if exists footballino_audit_signup_verified on auth.users;
create trigger footballino_audit_signup_verified after update of phone_confirmed_at on auth.users for each row execute function private.footballino_audit_phone_verified();
revoke all on function private.footballino_audit_signup_start() from public,anon,authenticated;
revoke all on function private.footballino_audit_phone_verified() from public,anon,authenticated;
