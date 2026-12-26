import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
let user=null,club=null,permissions={can_mute:false,can_delete_messages:false,can_warn:false};
const say=(t,err=false)=>{const n=$('publicChatStatus');if(n){n.textContent=t||'';n.classList.toggle('error',err)}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function load(){
 const root=$('publicChatMessages');if(!root)return;
 const {data:messages,error}=await supabase.from('global_public_messages').select('id,sender_user_id,club_id,body,created_at').is('deleted_at',null).order('created_at',{ascending:true}).limit(100);
 if(error)throw error;
 const ids=[...new Set((messages||[]).map(m=>m.club_id))];
 const {data:clubs,error:clubsError}=ids.length?await supabase.from('clubs').select('id,name').in('id',ids):{data:[],error:null};
 if(clubsError)throw clubsError;const names=new Map((clubs||[]).map(c=>[c.id,c.name]));
 root.replaceChildren();
 if(!messages?.length){root.innerHTML='<p class="muted">گپ هنوز پیامی ندارد؛ اولین پیام را ارسال کن.</p>';return}
 messages.forEach(m=>{
  const item=document.createElement('article');item.className='public-chat-message'+(m.sender_user_id===user.id?' mine':'');
  const meta=document.createElement('small');meta.textContent=(names.get(m.club_id)||'باشگاه')+' · '+new Date(m.created_at).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'});
  const body=document.createElement('p');body.textContent=m.body;item.append(meta,body);
  if(m.sender_user_id===user.id||permissions.can_delete_messages||permissions.can_mute||permissions.can_warn){
   const tools=document.createElement('div');tools.className='public-chat-tools';
   if(m.sender_user_id===user.id||permissions.can_delete_messages){const del=document.createElement('button');del.textContent='حذف پیام';del.addEventListener('click',async()=>{if(!confirm('این پیام حذف شود؟'))return;try{const {error}=await supabase.from('global_public_messages').delete().eq('id',m.id);if(error)throw error;await load()}catch(e){say(e.message,true)}});tools.append(del)}
   if(m.sender_user_id!==user.id&&permissions.can_mute){const mute=document.createElement('button');mute.textContent='سکوت ۳۰ دقیقه‌ای';mute.addEventListener('click',async()=>{const reason=prompt('دلیل سکوت‌کردن کاربر:');if(reason===null)return;try{const {error}=await supabase.rpc('footballino_moderator_mute_public_user',{p_target_user_id:m.sender_user_id,p_minutes:30,p_reason:reason});if(error)throw error;say('کاربر به مدت ۳۰ دقیقه بی‌صدا شد.')}catch(e){say(e.message,true)}});tools.append(mute)}
   if(m.sender_user_id!==user.id&&permissions.can_warn){const warn=document.createElement('button');warn.textContent='ارسال اخطار';warn.addEventListener('click',async()=>{const reason=prompt('دلیل اخطار:');if(reason===null)return;try{const {error}=await supabase.rpc('footballino_moderator_warn_public_user',{p_target_user_id:m.sender_user_id,p_reason:reason});if(error)throw error;say('اخطار ثبت شد.')}catch(e){say(e.message,true)}});tools.append(warn)}
   item.append(tools);
  }
  root.append(item);
 });
 root.scrollTop=root.scrollHeight;
}
async function init(){
 const {data:{user:u},error}=await supabase.auth.getUser();if(error||!u)throw error||new Error('ابتدا وارد حساب شو.');user=u;
 const {data:c,error:ce}=await supabase.from('clubs').select('id,name').eq('owner_id',user.id).maybeSingle();if(ce)throw ce;if(!c)throw new Error('باشگاه فعال پیدا نشد.');club=c;
 const {data:p,error:pe}=await supabase.from('game_moderator_permissions').select('can_mute,can_delete_messages,can_warn').eq('user_id',user.id).eq('scope','global_public').maybeSingle();if(pe)throw pe;if(p)permissions=p;
 const {data:mute,error:me}=await supabase.from('global_public_mutes').select('muted_until').eq('user_id',user.id).maybeSingle();if(me)throw me;
 if(mute&&new Date(mute.muted_until)>new Date()){say('تا '+new Date(mute.muted_until).toLocaleTimeString('fa-IR')+' امکان ارسال پیام نداری.');$('publicChatForm').hidden=true}
 $('publicChatForm')?.addEventListener('submit',async e=>{e.preventDefault();const input=$('publicChatInput'),button=e.submitter,body=input.value.trim();if(!body)return;button.disabled=true;try{const {error}=await supabase.from('global_public_messages').insert({sender_user_id:user.id,club_id:club.id,body});if(error)throw error;input.value='';say('پیام ارسال شد.');await load()}catch(err){say(err.message,true)}finally{button.disabled=false}});
 await load();
 const channel=supabase.channel('footballino-global-public').on('postgres_changes',{event:'*',schema:'public',table:'global_public_messages'},()=>load().catch(e=>say(e.message,true))).subscribe();
 window.addEventListener('beforeunload',()=>supabase.removeChannel(channel),{once:true});
}
init().catch(e=>say(e.message||'اتصال به گپ عمومی ناموفق بود.',true));
