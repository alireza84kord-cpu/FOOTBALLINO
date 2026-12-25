import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.1';
export const SUPABASE_URL='https://xunqpvhrpsfovfhhrotr.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY='sb_publishable_jW2wJvNhh6xu-4scTgMLNw_Fz-nooxG';
export const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
 auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'footballino-auth-v1'}
});
window.FOOTBALLINO_SUPABASE=supabase;
