import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
const status=(message,error=false)=>{const n=$('communityAdminStatus');if(n){n.textContent=message||'';n.classList.toggle('error',error)}};
async function init(){
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user||user.app_metadata?.role!=='admin')return;
 const {data:profile,error:profileError}=await supabase.from('profiles').select('username').eq('user_id',user.id).maybeSingle();
 if(profileError||String(profile?.username||'').toLowerCase()!=='support')return;
 const {data:users,error:usersError}=await supabase.rpc('footballino_admin_list_community_users');
 if(usersError)throw usersError;
 const select=$('communityTargetUser');
 select.replaceChildren(new Option('انتخاب حساب کاربر',''));
 (users||[]).forEach(item=>select.add(new Option([item.username,item.club_name].filter(Boolean).join(' · '),item.user_id)));
 $('provisionPublicRooms')?.addEventListener('click',async()=>{
   const button=$('provisionPublicRooms');button.disabled=true;
   try{const {data,error}=await supabase.rpc('footballino_support_provision_public_rooms');if(error)throw error;status('کانال Footballino و گروه Gp_Footballino آماده و عضویت کاربران همگام شد. '+JSON.stringify(data));}
   catch(e){status(e.message,true)}finally{button.disabled=false}
 });
 async function change(enabled){
   const userId=select.value,role=$('communityRole').value;
   if(!userId){status('ابتدا یک حساب را انتخاب کن.',true);return}
   const buttons=[$('assignCommunityRole'),$('removeCommunityRole')];buttons.forEach(b=>b.disabled=true);
   try{const {error}=await supabase.rpc('footballino_support_set_community_role',{p_target_user_id:userId,p_role:role,p_enabled:enabled});if(error)throw error;status(enabled?'سمت با موفقیت واگذار شد.':'سمت با موفقیت برداشته شد.');}
   catch(e){status(e.message,true)}finally{buttons.forEach(b=>b.disabled=false)}
 }
 $('assignCommunityRole')?.addEventListener('click',()=>change(true));
 $('removeCommunityRole')?.addEventListener('click',()=>change(false));
}
init().catch(e=>status(e.message||'بارگذاری مدیریت جامعه ناموفق بود.',true));
