import { supabase } from './supabase-client.js';
document.body.classList.add('auth-checking');
const {data:{user},error}=await supabase.auth.getUser();
if(!user){
  if(error&&/fetch|network|load failed|timeout/i.test(error.message||'')){
    document.body.classList.remove('auth-checking');
    const note=document.createElement('p');note.className='auth-session-warning';note.textContent='ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کن.';document.body.prepend(note);
  }else{
    await supabase.auth.signOut({scope:'local'});
    location.replace('auth.html');
  }
}else{
  document.body.classList.remove('auth-checking');
  const {data:profile}=await supabase.from('profiles').select('username').eq('user_id',user.id).maybeSingle();
  const isSupportAdmin=user.app_metadata?.role==='admin'&&String(profile?.username||'').toLowerCase()==='support';
  document.querySelectorAll('[data-admin-link]').forEach(link=>{link.hidden=!isSupportAdmin;});
  try{const {data:roles}=await supabase.rpc('footballino_my_community_roles');const canModerate=(roles||[]).includes('senior_moderator')||isSupportAdmin;document.querySelectorAll('[data-moderator-link]').forEach(link=>{link.hidden=!canModerate;});}catch{document.querySelectorAll('[data-moderator-link]').forEach(link=>{link.hidden=true;});}
  const avatar=document.querySelector('.avatar');
  if(avatar){
    avatar.textContent=(user.user_metadata?.full_name||user.phone||'F').slice(0,1).toUpperCase();
    avatar.title='خروج از حساب';avatar.setAttribute('role','button');avatar.setAttribute('tabindex','0');
    const logout=async()=>{if(confirm('از حساب فوتبالینو خارج می‌شوی. ادامه؟')){avatar.disabled=true;try{await supabase.functions.invoke('logout-audit')}catch{}const {error:outError}=await supabase.auth.signOut({scope:'local'});if(outError){avatar.disabled=false;alert('خروج کامل نشد. دوباره تلاش کن.');return}location.replace('auth.html')}};
    avatar.addEventListener('click',logout);
    avatar.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();logout()}});
  }
}
