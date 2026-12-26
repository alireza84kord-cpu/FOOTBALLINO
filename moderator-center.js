import {supabase} from './supabase-client.js';
const $=id=>document.getElementById(id);
const say=(message,error=false)=>{const n=$('moderatorStatus');n.textContent=message||'';n.classList.toggle('error',error)};
let users=[];
async function init(){
 document.body.classList.add('auth-checking');
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user){location.replace('auth.html');return}
 const {data:roles,error:roleError}=await supabase.rpc('footballino_my_community_roles');
 if(roleError)throw roleError;
 if(!(roles||[]).includes('senior_moderator')&&!(roles||[]).includes('support_admin')){location.replace('index.html');return}
 document.body.classList.remove('auth-checking');
 await refresh();
 $('moderatorAssign').onclick=()=>change(true);
 $('moderatorRemove').onclick=()=>change(false);
}
async function refresh(){
 const {data,error}=await supabase.rpc('footballino_list_moderation_users');
 if(error)throw error;
 users=data||[];
 const select=$('moderatorTarget');select.replaceChildren(new Option('انتخاب حساب',''));
 users.forEach(u=>select.add(new Option([u.username,u.club_name].filter(Boolean).join(' · '),u.user_id)));
 const roster=$('moderatorRoster');roster.replaceChildren();
 const roles={senior_moderator:'سرناظر',group_moderator:'ناظر گروه',journalist:'روزنامه‌نگار',channel_admin:'مدیر کانال'};
 const assigned=users.filter(u=>u.roles?.length);
 if(!assigned.length){roster.textContent='هنوز سمتی واگذار نشده است.';return}
 assigned.forEach(u=>{const row=document.createElement('div');row.className='moderator-roster-row';const name=document.createElement('b');name.textContent='@'+u.username;const badges=document.createElement('div');badges.className='moderator-role-badges';u.roles.forEach(role=>{const badge=document.createElement('span');badge.textContent=roles[role]||role;badges.append(badge)});row.append(name,badges);roster.append(row)});
}
async function change(enabled){
 const target=$('moderatorTarget').value,role=$('moderatorRole').value;
 if(!target){say('ابتدا یک حساب را انتخاب کن.',true);return}
 const buttons=[$('moderatorAssign'),$('moderatorRemove')];buttons.forEach(b=>b.disabled=true);
 try{const {error}=await supabase.rpc('footballino_senior_manage_community_role',{p_target_user_id:target,p_role:role,p_enabled:enabled});if(error)throw error;say(enabled?'سمت واگذار شد.':'سمت لغو شد.');await refresh()}
 catch(e){say(e.message||'تغییر سمت انجام نشد.',true)}
 finally{buttons.forEach(b=>b.disabled=false)}
}
init().catch(e=>{say(e.message||'بارگذاری مرکز نظارت ناموفق بود.',true);document.body.classList.remove('auth-checking')});
