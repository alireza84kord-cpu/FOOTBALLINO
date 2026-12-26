-- These campaign RPCs require auth.uid() internally. Remove anonymous execute
-- grants explicitly so the exposed API matches the intended signed-in-only contract.
revoke all on function public.footballino_claim_campaign_reward(uuid) from public;
revoke all on function public.footballino_claim_campaign_reward(uuid) from anon;
grant execute on function public.footballino_claim_campaign_reward(uuid) to authenticated;

revoke all on function public.footballino_list_campaigns() from public;
revoke all on function public.footballino_list_campaigns() from anon;
grant execute on function public.footballino_list_campaigns() to authenticated;
