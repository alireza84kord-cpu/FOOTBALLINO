import { supabase } from './supabase-client.js';
const {data:{session}}=await supabase.auth.getSession();
if(!session){location.replace('auth.html')}
else if(session.user.app_metadata?.role!=='admin'){alert('دسترسی مدیریت برای این حساب فعال نیست.');location.replace('index.html')}
else{document.body.classList.remove('auth-checking')}
