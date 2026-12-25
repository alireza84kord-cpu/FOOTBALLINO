import { supabase } from './supabase-client.js';
const {data:{user},error}=await supabase.auth.getUser();
if(!user){if(error&&/fetch|network|load failed|timeout/i.test(error.message||'')){document.body.classList.remove('auth-checking');alert('اتصال به سرور برقرار نیست.');}else{await supabase.auth.signOut({scope:'local'});location.replace('auth.html')}}
else if(user.app_metadata?.role!=='admin'){alert('دسترسی مدیریت برای این حساب فعال نیست.');location.replace('index.html')}
else{document.body.classList.remove('auth-checking')}
