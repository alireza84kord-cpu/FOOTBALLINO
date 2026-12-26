import { supabase } from './supabase-client.js';
const button=document.getElementById('reportMatchIssue');
if(button)button.addEventListener('click',async()=>{
 const reason=prompt('موضوع گزارش را کوتاه بنویس؛ مثلاً خطای نتیجه یا مشکل فنی:');if(reason===null)return;
 const description=prompt('شرح دقیق مشکل را بنویس:');if(description===null)return;
 button.disabled=true;
 try{const {error}=await supabase.rpc('footballino_submit_match_report',{p_fixture_id:window.FOOTBALLINO_CURRENT_FIXTURE_ID||null,p_reason:reason.trim(),p_description:description.trim()});if(error)throw error;alert('گزارش مسابقه ثبت شد و برای ناظر بازی ارسال شد.');}
 catch(e){alert(e.message||'ثبت گزارش انجام نشد.')}
 finally{button.disabled=false}
});
