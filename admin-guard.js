import { supabase } from './supabase-client.js';
document.body.classList.add('auth-checking');
const {data:{user},error}=await supabase.auth.getUser();
if(!user){if(error&&/fetch|network|load failed|timeout/i.test(error.message||'')){document.body.classList.remove('auth-checking');alert('اتصال به سرور برقرار نیست.')}else{await supabase.auth.signOut({scope:'local'});location.replace('auth.html')}}
else{
 const {data:profile,error:profileError}=await supabase.from('profiles').select('username').eq('user_id',user.id).maybeSingle();
 if(profileError||user.app_metadata?.role!=='admin'||String(profile?.username||'').toLowerCase()!=='support'){alert('پنل مدیریت فقط برای حساب رسمی support فعال است.');location.replace('index.html')}
 else document.body.classList.remove('auth-checking');
}
