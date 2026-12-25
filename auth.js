import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
let mode='login',pendingPhone='',busy=false;
function status(message,error=false){$('authStatus').textContent=message;$('authStatus').classList.toggle('error',error)}
function setMode(next){mode=next;$('loginTab').classList.toggle('active',mode==='login');$('registerTab').classList.toggle('active',mode==='register');$('loginTab').setAttribute('aria-selected',String(mode==='login'));$('registerTab').setAttribute('aria-selected',String(mode==='register'));$('registerFields').hidden=mode!=='register';$('authTitle').textContent=mode==='login'?'ورود به فوتبالینو':'ساخت حساب جدید';$('authSubtitle').textContent=mode==='login'?'با شماره موبایل وارد حساب باشگاهت شو.':'شماره موبایلت را تأیید کن تا باشگاهت ساخته شود.';status('')}
function normalizePhone(value){let p=value.trim().replace(/[\s()\-]/g,'');if(/^00/.test(p))p='+'+p.slice(2);if(!/^\+[1-9]\d{7,14}$/.test(p))throw new Error('شماره را با کد کشور و به شکل بین‌المللی وارد کن؛ مثل ‎+989121234567.');return p}
$('loginTab').addEventListener('click',()=>setMode('login'));$('registerTab').addEventListener('click',()=>setMode('register'));
$('phoneForm').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;let phone;try{phone=normalizePhone($('phone').value)}catch(err){status(err.message,true);return}
 if(mode==='register'&&!$('fullName').value.trim()){status('نام و نام خانوادگی را وارد کن.',true);return}
 busy=true;$('sendCode').disabled=true;status('در حال ارسال کد تأیید…');
 try{const options={shouldCreateUser:mode==='register'};if(mode==='register')options.data={full_name:$('fullName').value.trim(),club_name:$('clubName').value.trim()};const {error}=await supabase.auth.signInWithOtp({phone,options});if(error)throw error;pendingPhone=phone;$('phoneForm').hidden=true;$('otpForm').hidden=false;$('otpTarget').textContent='کد برای شماره '+phone+' ارسال شد.';status('اگر شماره شرایط لازم را داشته باشد، کد تأیید ارسال می‌شود.')}
 catch(err){status(err.message==='User not found'?'این شماره حسابی ندارد؛ ابتدا ثبت‌نام کن.':(err.message||'ارسال کد انجام نشد. دوباره تلاش کن.'),true)}
 finally{busy=false;$('sendCode').disabled=false}
});
$('otpForm').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;const token=$('otp').value.replace(/\D/g,'');if(!/^\d{6}$/.test(token)){status('کد تأیید باید ۶ رقم باشد.',true);return}busy=true;$('verifyCode').disabled=true;status('در حال بررسی کد…');try{const {data,error}=await supabase.auth.verifyOtp({phone:pendingPhone,token,type:'sms'});if(error)throw error;if(!data.session)throw new Error('ورود کامل نشد؛ دوباره کد را وارد کن.');status('ورود موفق بود؛ در حال ورود به باشگاه…');location.replace('index.html')}catch(err){status(err.message||'کد تأیید معتبر نیست یا منقضی شده است.',true)}finally{busy=false;$('verifyCode').disabled=false}});
$('changePhone').addEventListener('click',()=>{$('otpForm').hidden=true;$('phoneForm').hidden=false;$('otp').value='';status('')});
const {data:{session}}=await supabase.auth.getSession();if(session)location.replace('index.html');
