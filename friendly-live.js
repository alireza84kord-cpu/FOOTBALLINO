import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
const fa=n=>new Intl.NumberFormat('fa-IR').format(Number(n||0));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusLabel={pending:'در انتظار پاسخ',accepted:'تأیید شده',declined:'رد شده',cancelled:'لغو شده',completed:'انجام شده'};
let user=null,myClub=null,clubs=[];
function dateText(v){return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',weekday:'long',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(v));}
function itemCard(m,incoming){
 const opponent=incoming?m.home:m.away;
 const canRespond=incoming&&m.status==='pending';
 const canCancel=!incoming&&m.status==='pending'&&m.requested_by===user?.id;
 return '<article class="request-item"><div class="request-head"><b>'+esc(opponent?.name||'باشگاه')+'</b><span class="status '+esc(m.status)+'">'+(statusLabel[m.status]||m.status)+'</span></div><div class="request-meta">زمان پیشنهادی: '+esc(dateText(m.kickoff_at))+(m.message?'<br>پیام: '+esc(m.message):'')+'</div><div class="request-actions">'+(canRespond?'<button class="friendly-btn primary" data-accept="'+m.id+'">قبول دعوت</button><button class="friendly-btn" data-decline="'+m.id+'">رد دعوت</button>':'')+(canCancel?'<button class="friendly-btn" data-cancel="'+m.id+'">لغو درخواست</button>':'')+'</div></article>';
}
async function load(){
 const {data:{user:u}}=await supabase.auth.getUser();user=u;
 const {data:owned,error:oe}=await supabase.from('clubs').select('id,name,status').eq('owner_id',user.id).maybeSingle();
 if(oe||!owned){$('requestForm').innerHTML='<p class="empty">برای استفاده از مسابقات دوستانه ابتدا یک باشگاه بساز.</p>';return;}
 myClub=owned;
 const [{data:all,error:ae},{data:matches,error:me}]=await Promise.all([
  supabase.from('clubs').select('id,name').eq('status','active').neq('id',myClub.id).order('name').limit(500),
  supabase.from('friendly_matches').select('*,home:clubs!friendly_matches_home_club_id_fkey(name),away:clubs!friendly_matches_away_club_id_fkey(name)').or('home_club_id.eq.'+myClub.id+',away_club_id.eq.'+myClub.id).order('created_at',{ascending:false}).limit(100)
 ]);
 if(ae||me){console.error(ae||me);$('incoming').innerHTML='<p class="empty">دریافت اطلاعات ناموفق بود. دسترسی دیتابیس را بررسی کن.</p>';return;}
 clubs=all||[];
 $('opponent').innerHTML='<option value="">حریف را انتخاب کن</option>'+clubs.map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('');
 const incoming=(matches||[]).filter(m=>m.away_club_id===myClub.id);
 const outgoing=(matches||[]).filter(m=>m.home_club_id===myClub.id);
 $('incoming').innerHTML=incoming.length?incoming.map(m=>itemCard(m,true)).join(''):'<p class="empty">دعوت دریافتی نداری.</p>';
 $('outgoing').innerHTML=outgoing.length?outgoing.map(m=>itemCard(m,false)).join(''):'<p class="empty">هنوز دعوتی ارسال نکرده‌ای.</p>';
 $('inCount').textContent=fa(incoming.length);$('outCount').textContent=fa(outgoing.length);$('acceptedCount').textContent=fa((matches||[]).filter(m=>m.status==='accepted').length);
 bindActions();
}
function bindActions(){
 document.querySelectorAll('[data-accept]').forEach(b=>b.onclick=()=>respond(b.dataset.accept,true,b));
 document.querySelectorAll('[data-decline]').forEach(b=>b.onclick=()=>respond(b.dataset.decline,false,b));
 document.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=async()=>{b.disabled=true;const {error}=await supabase.rpc('footballino_cancel_friendly',{p_match_id:b.dataset.cancel});if(error){alert(error.message);b.disabled=false;return;}await load();});
}
async function respond(id,accept,b){b.disabled=true;const {error}=await supabase.rpc('footballino_respond_friendly',{p_match_id:id,p_accept:accept});if(error){alert(error.message);b.disabled=false;return;}await load();}
$('requestForm').addEventListener('submit',async e=>{
 e.preventDefault();const opponent=$('opponent').value,raw=$('kickoff').value;
 if(!opponent||!raw){alert('حریف و زمان مسابقه را انتخاب کن.');return;}
 const kickoff=new Date(raw);if(Number.isNaN(kickoff.getTime()))return;
 const b=e.submitter;b.disabled=true;b.textContent='در حال ارسال…';
 const {error}=await supabase.rpc('footballino_request_friendly',{p_opponent_club_id:opponent,p_kickoff_at:kickoff.toISOString(),p_message:$('message').value.trim()});
 if(error){alert('ارسال دعوت انجام نشد: '+error.message);b.disabled=false;b.textContent='ارسال دعوت‌نامه';return;}
 $('message').value='';alert('دعوت‌نامه با موفقیت ارسال شد.');await load();b.disabled=false;b.textContent='ارسال دعوت‌نامه';
});
$('refresh').onclick=load;
const min=new Date(Date.now()+31*60000),max=new Date(Date.now()+30*86400000);
const local=v=>{const d=new Date(v.getTime()-v.getTimezoneOffset()*60000);return d.toISOString().slice(0,16);};
$('kickoff').min=local(min);$('kickoff').max=local(max);$('kickoff').value=local(new Date(Date.now()+24*3600000));
load();
