-- Cup propagation is an internal helper. It is not a public RPC.
revoke all on function public.footballino_cup_propagate_byes(uuid,integer,integer) from public;
revoke all on function public.footballino_cup_propagate_byes(uuid,integer,integer) from anon;
grant execute on function public.footballino_cup_propagate_byes(uuid,integer,integer) to authenticated,service_role;
