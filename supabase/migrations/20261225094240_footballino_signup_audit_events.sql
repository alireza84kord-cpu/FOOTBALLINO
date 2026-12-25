-- Audit event types used by the no-SMS username signup endpoint.
alter table private.footballino_auth_events drop constraint if exists footballino_auth_events_event_type_check;
alter table private.footballino_auth_events add constraint footballino_auth_events_event_type_check
 check(event_type in ('login_success','login_failed','login_blocked','signup_started','signup_verified','signup_completed','signup_failed','logout'));
create or replace function public.footballino_log_login_event(p_user_id uuid,p_event_type text,p_ip_hash text)
returns void language plpgsql security definer set search_path='' as $function$
begin
 if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_event_type not in ('login_success','login_failed','login_blocked','signup_started','signup_verified','signup_completed','signup_failed','logout') then raise exception 'INVALID_AUTH_EVENT'; end if;
 insert into private.footballino_auth_events(user_id,event_type,ip_hash) values(p_user_id,p_event_type,p_ip_hash);
end
$function$;
