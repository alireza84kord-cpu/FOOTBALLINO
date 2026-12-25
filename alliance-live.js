import {supabase} from './supabase-client.js';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),num=n=>Number(n||0).toLocaleString('fa-IR');
let user,club,mine;
async function load(){
 const root=$('allianceApp');root.innerHTML='<p>در حال بارگذاری…</p>';
 const {data:{user:u}}=await supabase.auth.getUser();user=u;
 const {data:myClub,error:clubErr}=await supabase.from('clubs').select('id,name').eq('owner_id',user.id).maybeSingle();
 if(clubErr) throw clubErr;club=myClub;
 const {data:memberships,error:me}=await supabase.from('alliance_members').select('*,alliance:alliances(*)').eq('club_id',club?.id||'00000000-0000-0000-0000-000000000000');
 if(me)throw me;mine=memberships?.[0]||null;
 const {data:alliances,error:ae}=await supabase.from('alliances').select('*,leader:clubs!alliances_leader_club_id_fkey(name),members:alliance_members(count)').order('created_at',{ascending:false});
 if(ae)throw ae;
 const {data:rankings,error:re}=await supabase.from('alliance_rankings').select('*').order('total_points',{ascending:false}).order('member_count',{ascending:false});if(re)throw re;
 const {data:allMembers,error:am}=await supabase.from('alliance_members').select('*,club:clubs(name),alliance:alliances(name)').order('joined_at',{ascending:true});
 if(am)throw am;
 const current=mine?.alliance, currentMembers=allMembers.filter(m=>m.alliance_id===current?.id);
 const manager=mine?.status==='active'&&['leader','deputy'].includes(mine.role),leader=mine?.role==='leader'&&mine.status==='active';
 const pending=currentMembers.filter(m=>m.status==='pending');
 root.innerHTML='<section class="alliance-hero"><div><span class="alliance-pill">اتحاد باشگاه‌ها</span><h1>اتحادها</h1><p>عضویت، مدیریت معاونان و خزانه مشترک الماس</p></div><b style="font-size:54px">🏰</b></section>'+
 (current?'<section class="alliance-card"><div class="alliance-row"><div><h2>'+esc(current.name)+'</h2><p class="alliance-muted">'+esc(current.description||'')+'</p></div><span class="alliance-pill">'+(mine.status==='pending'?'در انتظار تأیید':mine.role==='leader'?'مدیر اتحاد':mine.role==='deputy'?'معاون':'عضو')+'</span></div><div class="alliance-grid"><div><small class="alliance-muted">خزانه اتحاد</small><div class="alliance-balance">'+num(current.treasury_diamonds)+' 💎</div></div><div><small class="alliance-muted">اعضای فعال</small><div class="alliance-balance">'+num(currentMembers.filter(m=>m.status==='active').length)+'</div></div></div>'+
 (mine.status==='active'?'<div class="alliance-form"><label>واریز الماس به خزانه</label><input class="alliance-input" id="depositAmount" type="number" min="1" placeholder="مقدار الماس"><button class="alliance-btn" id="deposit">واریز</button>'+(leader?'<label>برداشت از خزانه (فقط مدیر)</label><input class="alliance-input" id="withdrawAmount" type="number" min="1" placeholder="مقدار الماس"><button class="alliance-btn secondary" id="withdraw">برداشت</button>':'')+'</div>':'<p class="alliance-muted">درخواست عضویت شما در انتظار تأیید مدیر یا معاون است.</p>')+
 '<h2 style="margin-top:24px">اعضای اتحاد</h2>'+currentMembers.map(m=>'<div class="alliance-row"><span>'+esc(m.club?.name||'باشگاه')+'</span><span class="alliance-pill">'+(m.status==='pending'?'درخواست عضویت':m.role==='leader'?'مدیر':m.role==='deputy'?'معاون':'عضو')+'</span><span class="alliance-actions">'+(manager&&m.status==='pending'?'<button class="alliance-btn" data-accept="'+m.id+'">پذیرش</button><button class="alliance-btn danger" data-reject="'+m.id+'">رد</button>':'')+(leader&&m.status==='active'&&m.role==='member'?'<button class="alliance-btn secondary" data-deputy="'+m.club_id+'">انتصاب معاون</button>':'')+'</span></div>').join('')+'</section>':
 '<section class="alliance-card"><h2>باشگاه شما هنوز عضو اتحادی نیست</h2>'+(club?'<form class="alliance-form" id="createForm"><label>نام اتحاد</label><input class="alliance-input" name="name" minlength="3" maxlength="32" required><label>معرفی کوتاه</label><input class="alliance-input" name="description" maxlength="240"><button class="alliance-btn">ساخت اتحاد</button></form>':'<p class="alliance-muted">برای عضویت یا ساخت اتحاد ابتدا باید باشگاه فعال داشته باشید.</p>')+'</section>')+
 '<section class="alliance-card"><h2>رتبه‌بندی اتحادها</h2><div class="alliance-list">'+(rankings||[]).map((a,i)=>'<div class="alliance-row"><b>'+num(i+1)+'. '+esc(a.name)+'</b><span>'+num(a.total_points)+' امتیاز</span><span class="alliance-pill">'+num(a.member_count)+' عضو</span></div>').join('')+'</div></section>'+'<section class="alliance-card"><h2>اتحادهای موجود</h2><div class="alliance-list">'+(alliances||[]).map(a=>'<div class="alliance-row"><div><b>'+esc(a.name)+'</b><div class="alliance-muted">'+esc(a.leader?.name||'')+' · '+num(a.members?.[0]?.count||0)+' عضو</div></div><div class="alliance-actions"><span class="alliance-pill">'+num(a.treasury_diamonds)+' 💎</span>'+(club&&!mine?'<button class="alliance-btn" data-join="'+a.id+'">درخواست عضویت</button>':'')+'</div></div>').join('')||'<div class="alliance-empty">هنوز اتحادی ساخته نشده است.</div>'+'</div></section>';
 $('createForm')?.addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);await act('footballino_alliance_create',{p_name:fd.get('name'),p_description:fd.get('description')||''});});
 $('deposit')?.addEventListener('click',()=>transfer(false));$('withdraw')?.addEventListener('click',()=>transfer(true));
 document.querySelectorAll('[data-join]').forEach(b=>b.onclick=()=>act('footballino_alliance_join',{p_alliance_id:b.dataset.join}));
 document.querySelectorAll('[data-accept]').forEach(b=>b.onclick=()=>respond(b.dataset.accept,true));
 document.querySelectorAll('[data-reject]').forEach(b=>b.onclick=()=>respond(b.dataset.reject,false));
 document.querySelectorAll('[data-deputy]').forEach(b=>b.onclick=()=>act('footballino_alliance_set_deputy',{p_club_id:b.dataset.deputy}));
}
async function transfer(withdraw){const el=$(withdraw?'withdrawAmount':'depositAmount'),amount=Number(el?.value);if(!Number.isInteger(amount)||amount<1){alert('مقدار معتبر وارد کنید');return}await act('footballino_alliance_transfer',{p_alliance_id:mine.alliance_id,p_amount:amount,p_withdraw:withdraw});}
async function respond(id,accept){const {error}=await supabase.rpc('footballino_alliance_respond',{p_member_id:id,p_accept:accept});if(error){alert(error.message);return}await load();}
async function act(fn,args){const {error}=await supabase.rpc(fn,args);if(error){alert(error.message);return}await load();}
load().catch(e=>{$('allianceApp').innerHTML='<p class="alliance-error">خطا در بارگذاری اتحاد: '+esc(e.message)+'</p>';});