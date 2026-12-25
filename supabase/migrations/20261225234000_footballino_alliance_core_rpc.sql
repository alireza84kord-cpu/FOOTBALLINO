create or replace function public.footballino_alliance_create(p_name text,p_description text default '')
returns uuid language plpgsql security invoker set search_path=public as $$
declare v_club uuid; v_id uuid;
begin
 select id into v_club from public.clubs where owner_id=auth.uid() and status='active' for update;
 if v_club is null then raise exception 'ACTIVE_CLUB_REQUIRED'; end if;
 if exists(select 1 from public.alliance_members where club_id=v_club) then raise exception 'CLUB_ALREADY_IN_ALLIANCE'; end if;
 if char_length(trim(coalesce(p_name,''))) not between 3 and 32 then raise exception 'INVALID_ALLIANCE_NAME'; end if;
 insert into public.alliances(name,description,leader_club_id) values(trim(p_name),left(coalesce(p_description,''),240),v_club) returning id into v_id;
 insert into public.alliance_members(alliance_id,club_id,role,status,joined_at) values(v_id,v_club,'leader','active',now());
 return v_id;
end $$;

create or replace function public.footballino_alliance_join(p_alliance_id uuid)
returns void language plpgsql security invoker set search_path=public as $$
declare v_club uuid;
begin
 select id into v_club from public.clubs where owner_id=auth.uid() and status='active' for update;
 if v_club is null then raise exception 'ACTIVE_CLUB_REQUIRED'; end if;
 if exists(select 1 from public.alliance_members where club_id=v_club) then raise exception 'CLUB_ALREADY_IN_ALLIANCE'; end if;
 if not exists(select 1 from public.alliances where id=p_alliance_id) then raise exception 'ALLIANCE_NOT_FOUND'; end if;
 insert into public.alliance_members(alliance_id,club_id,role,status) values(p_alliance_id,v_club,'member','pending');
end $$;

create or replace function public.footballino_alliance_respond(p_member_id uuid,p_accept boolean)
returns void language plpgsql security invoker set search_path=public as $$
declare m public.alliance_members%rowtype; v_my_club uuid;
begin
 select id into v_my_club from public.clubs where owner_id=auth.uid() and status='active';
 select * into m from public.alliance_members where id=p_member_id and status='pending' for update;
 if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
 if not exists(select 1 from public.alliance_members where alliance_id=m.alliance_id and club_id=v_my_club and status='active' and role in ('leader','deputy')) then raise exception 'ALLIANCE_MANAGER_REQUIRED'; end if;
 if p_accept then update public.alliance_members set status='active',joined_at=now() where id=p_member_id;
 else delete from public.alliance_members where id=p_member_id; end if;
end $$;

create or replace function public.footballino_alliance_set_deputy(p_club_id uuid)
returns void language plpgsql security invoker set search_path=public as $$
declare v_alliance uuid; v_my_club uuid;
begin
 select id into v_my_club from public.clubs where owner_id=auth.uid() and status='active';
 select alliance_id into v_alliance from public.alliance_members where club_id=v_my_club and role='leader' and status='active';
 if v_alliance is null then raise exception 'ALLIANCE_LEADER_REQUIRED'; end if;
 update public.alliance_members set role='member' where alliance_id=v_alliance and role='deputy';
 update public.alliance_members set role='deputy' where alliance_id=v_alliance and club_id=p_club_id and status='active' and role='member';
 if not found then raise exception 'ACTIVE_MEMBER_NOT_FOUND'; end if;
end $$;

create or replace function public.footballino_alliance_transfer(p_alliance_id uuid,p_amount bigint,p_withdraw boolean default false)
returns void language plpgsql security invoker set search_path=public as $$
declare v_club uuid; v_wallet public.wallets%rowtype;
begin
 if p_withdraw then raise exception 'DIRECT_WITHDRAWAL_DISABLED'; end if;
 if p_amount is null or p_amount<1 or p_amount>1000000000 then raise exception 'INVALID_AMOUNT'; end if;
 select id into v_club from public.clubs where owner_id=auth.uid() and status='active';
 if v_club is null or not exists(select 1 from public.alliance_members where alliance_id=p_alliance_id and club_id=v_club and status='active') then raise exception 'ACTIVE_ALLIANCE_MEMBER_REQUIRED'; end if;
 select * into v_wallet from public.wallets where user_id=auth.uid() for update;
 if not found or v_wallet.diamonds<p_amount then raise exception 'INSUFFICIENT_DIAMONDS'; end if;
 update public.wallets set diamonds=diamonds-p_amount,updated_at=now() where user_id=auth.uid();
 update public.alliances set treasury_diamonds=treasury_diamonds+p_amount where id=p_alliance_id;
 insert into public.alliance_ledger(alliance_id,club_id,actor_user_id,amount,entry_type) values(p_alliance_id,v_club,auth.uid(),p_amount,'deposit');
end $$;

grant execute on function public.footballino_alliance_create(text,text) to authenticated;
grant execute on function public.footballino_alliance_join(uuid) to authenticated;
grant execute on function public.footballino_alliance_respond(uuid,boolean) to authenticated;
grant execute on function public.footballino_alliance_set_deputy(uuid) to authenticated;
grant execute on function public.footballino_alliance_transfer(uuid,bigint,boolean) to authenticated;