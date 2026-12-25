import { supabase } from './supabase-client.js';
document.body.classList.add('auth-checking');
const {data:{session}}=await supabase.auth.getSession();
if(!session){location.replace('auth.html')}
else{
 document.body.classList.remove('auth-checking');
 const adminLink=document.querySelector('.admin-top-link');
 if(adminLink&&session.user.app_metadata?.role!=='admin')adminLink.hidden=true;
 const avatar=document.querySelector('.avatar');if(avatar){avatar.textContent=(session.user.user_metadata?.full_name||session.user.phone||'F').slice(0,1).toUpperCase();avatar.title=session.user.phone||'';avatar.addEventListener('click',async()=>{if(confirm('از حساب فوتبالینو خارج می‌شوی. ادامه؟')){await supabase.auth.signOut();location.replace('auth.html')}})}
}
