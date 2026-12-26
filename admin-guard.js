import { supabase } from './supabase-client.js';
document.body.classList.add('auth-checking');
const reject=()=>{location.replace('index.html')};
try{
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user){reject();}
 else{
  const {data:profile,error:profileError}=await supabase.from('profiles').select('username').eq('user_id',user.id).maybeSingle();
  const allowed=!profileError&&user.app_metadata?.role==='admin'&&String(profile?.username||'').toLowerCase()==='support';
  if(!allowed){reject();}
  else document.body.classList.remove('auth-checking');
 }
}catch(error){
 console.error('Admin authorization failed closed:',error);
 reject();
}
