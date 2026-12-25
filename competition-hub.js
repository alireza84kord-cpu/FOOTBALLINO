import { supabase } from './supabase-client.js';

const rootId = 'footballino-competition-hub';
const fa = n => Number(n || 0).toLocaleString('fa-IR');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusFa = s => ({scheduled:'برنامه‌ریزی‌شده',running:'درحال‌برگزاری',completed:'پایان‌یافته',played:'برگزارشده',bye:'استراحت',active:'فعال',pending:'در انتظار تأیید',withdrawn:'انصراف'}[s] || s || '—');
let state = { tab: 'league', divisions: [], seasons: [], entries: [], fixtures: [], cups: [], cupFixtures: [], alliances: [], members: [], clubs: [], myClub: null };
let busy = false;

function injectStyles() {
  if (document.getElementById('footballino-competition-css')) return;
  const style = document.createElement('style');
  style.id = 'footballino-competition-css';
  style.textContent = `
  #${rootId}{margin:22px 0;scroll-margin-top:24px}
  #${rootId} .comp-head{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:16px}
  #${rootId} .comp-head h2{margin:0;font-size:22px} #${rootId} .comp-head p{margin:6px 0 0;color:var(--muted,#94a3b8);font-size:13px}
  #${rootId} .comp-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}
  #${rootId} .comp-tabs button,#${rootId} button{cursor:pointer;border:1px solid rgba(148,163,184,.22);border-radius:11px;padding:10px 14px;background:#172338;color:#e8eef9;font:inherit}
  #${rootId} .comp-tabs button.active{background:#d7a84b;color:#172033;border-color:#d7a84b;font-weight:800}
  #${rootId} .comp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}
  #${rootId} .comp-card{background:linear-gradient(145deg,#17263b,#101a2b);border:1px solid rgba(148,163,184,.18);border-radius:16px;padding:16px;min-width:0}
  #${rootId} .comp-card h3{margin:0 0 8px;font-size:17px} #${rootId} .comp-card p{color:#aab8ca;font-size:13px;line-height:1.8}
  #${rootId} .comp-tag{display:inline-block;border-radius:20px;padding:4px 9px;background:rgba(215,168,75,.14);color:#e6c27b;font-size:11px}
  #${rootId} .comp-table-wrap{overflow:auto;border-radius:12px;border:1px solid rgba(148,163,184,.16);margin-top:12px}
  #${rootId} table{width:100%;border-collapse:collapse;min-width:520px;font-size:12px} #${rootId} th,#${rootId} td{padding:10px 9px;text-align:center;border-bottom:1px solid rgba(148,163,184,.12);white-space:nowrap}
  #${rootId} th{color:#e6c27b;background:#101a2b} #${rootId} tr.mine{background:rgba(215,168,75,.10);font-weight:800}
  #${rootId} .comp-primary{background:#d7a84b!important;color:#172033!important;border-color:#d7a84b!important;font-weight:800}
  #${rootId} .comp-form{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px} #${rootId} input,#${rootId} textarea{background:#0d1727;color:#fff;border:1px solid #33445d;border-radius:10px;padding:10px;font:inherit;min-width:0}
  #${rootId} input{flex:1} #${rootId} textarea{width:100%;min-height:70px} #${rootId} .comp-muted{color:#94a3b8;font-size:12px}
  #${rootId} .comp-row{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:11px 0;border-bottom:1px solid rgba(148,163,184,.12)}
  #${rootId} .comp-msg{padding:10px 12px;border-radius:10px;background:rgba(215,168,75,.10);color:#e6c27b;font-size:13px;margin:10px 0}
  #${rootId} .comp-fixture{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;padding:10px;border-bottom:1px solid rgba(148,163,184,.12);font-size:12px}
  #${rootId} .comp-fixture span:last-child{text-align:left} #${rootId} .comp-fixture span:first-child{text-align:right}
  @media(max-width:600px){#${rootId} .comp-head h2{font-size:19px}#${rootId} .comp-card{padding:13px}}
  `;
  document.head.append(style);
}

function mount() {
  if (document.getElementById(rootId)) return document.getElementById(rootId);
  const section = document.createElement('section');
  section.id = rootId;
  section.className = 'panel';
  section.innerHTML = `
    <div class="comp-head"><div><p class="eyebrow">رقابت‌های رسمی فوتبالینو</p><h2>لیگ‌ها، جام حذفی و اتحادها</h2><p>جدول‌ها، برنامه مسابقات، صعود و سقوط و مدیریت اتحاد باشگاه‌ها</p></div><span class="comp-tag">ONLINE COMPETITIONS</span></div>
    <div class="comp-tabs" role="tablist">
      <button type="button" data-tab="league" class="active">لیگ و جدول</button>
      <button type="button" data-tab="cup">جام حذفی</button>
      <button type="button" data-tab="alliance">اتحادها</button>
    </div>
    <div id="footballino-comp-message" aria-live="polite"></div>
    <div id="footballino-comp-body"><p class="comp-muted">درحال دریافت اطلاعات مسابقات…</p></div>`;
  const content = document.querySelector('.content');
  const footer = content?.querySelector('footer');
  if (content) content.insertBefore(section, footer || null);
  section.querySelectorAll('[data-tab]').forEach(btn => btn.addEventListener('click', () => {
    state.tab = btn.dataset.tab;
    section.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b === btn));
    render();
  }));
  return section;
}

function message(text, error = false) {
  const el = document.getElementById('footballino-comp-message');
  if (el) el.innerHTML = text ? `<div class="comp-msg" style="${error ? 'color:#ff9b9b;background:rgba(220,70,70,.12)' : ''}">${esc(text)}</div>` : '';
}
function clubName(id) { return state.clubs.find(c => c.id === id)?.name || 'باشگاه'; }
function rows(data) { return Array.isArray(data) ? data : []; }

async function load() {
  const { data: authData } = await supabase.auth.getUser();
  const [divs, seasons, entries, fixtures, cups, cupFixtures, alliances, members, clubs, mine] = await Promise.all([
    supabase.from('league_divisions').select('*').eq('is_active', true).order('tier'),
    supabase.from('league_seasons').select('*').order('season_no', {ascending:false}),
    supabase.from('league_entries').select('*').order('points', {ascending:false}),
    supabase.from('league_fixtures').select('*').order('kickoff_at'),
    supabase.from('cup_competitions').select('*').order('created_at', {ascending:false}),
    supabase.from('cup_fixtures').select('*').order('round_no').order('match_no'),
    supabase.from('alliances').select('*').order('created_at', {ascending:false}),
    supabase.from('alliance_members').select('*'),
    supabase.from('clubs').select('id,name,status').eq('status','active'),
    authData?.user ? supabase.from('clubs').select('*').eq('owner_id',authData.user.id).maybeSingle() : Promise.resolve({data:null,error:null})
  ]);
  for (const result of [divs,seasons,entries,fixtures,cups,cupFixtures,alliances,members,clubs,mine]) if (result.error) throw result.error;
  state.divisions=rows(divs.data); state.seasons=rows(seasons.data); state.entries=rows(entries.data);
  state.fixtures=rows(fixtures.data); state.cups=rows(cups.data); state.cupFixtures=rows(cupFixtures.data);
  state.alliances=rows(alliances.data); state.members=rows(members.data); state.clubs=rows(clubs.data); state.myClub=mine.data||null;
  render();
}
function currentClub() { return state.myClub || window.FOOTBALLINO_CLOUD_STATE?.club || null; }
function renderLeague() {
  const club=currentClub();
  const latest=state.seasons.find(s=>s.status==='running') || state.seasons.find(s=>s.status==='scheduled') || state.seasons[0];
  const division=latest && state.divisions.find(d=>d.id===latest.division_id);
  const rows=latest ? state.entries.filter(e=>e.season_id===latest.id).sort((a,b)=>(b.points-a.points)||((b.goals_for-b.goals_against)-(a.goals_for-a.goals_against))||b.goals_for-a.goals_for) : [];
  const own=rows.find(e=>e.club_id===club?.id);
  const fixtures=latest ? state.fixtures.filter(f=>f.season_id===latest.id) : [];
  const upcoming=fixtures.filter(f=>f.status==='scheduled').slice(0,8);
  const standings=rows.map((e,i)=>`<tr class="${e.club_id===club?.id?'mine':''}"><td>${fa(i+1)}</td><td>${esc(clubName(e.club_id))}${e.promoted?' ↑':e.relegated?' ↓':''}</td><td>${fa(e.played)}</td><td>${fa(e.wins)}</td><td>${fa(e.draws)}</td><td>${fa(e.losses)}</td><td>${fa(e.goals_for-e.goals_against)}</td><td><b>${fa(e.points)}</b></td></tr>`).join('');
  return `
    <div class="comp-grid">
      <article class="comp-card"><span class="comp-tag">فصل جاری</span><h3>${esc(latest ? 'فصل '+latest.season_no : 'لیگ در انتظار آغاز')}</h3><p>${esc(division?.name||'لیگ فوتبالینو')} · ${statusFa(latest?.status||'scheduled')}</p><p>ظرفیت هر گروه: ${fa(division?.club_limit||10)} باشگاه</p>${own?'<p>جایگاه باشگاه شما: <b>'+fa(own.final_rank||rows.findIndex(x=>x.id===own.id)+1)+'</b> · '+fa(own.points)+' امتیاز</p>':''}${club&&!own&&latest?.status==='scheduled'?'<button class="comp-primary" id="join-league">ثبت‌نام در لیگ</button>':''}${!club?'<p>برای ورود به لیگ ابتدا وارد حساب باشگاهت شو.</p>':''}</article>
      <article class="comp-card"><span class="comp-tag">قوانین جدول</span><h3>امتیاز و صعود / سقوط</h3><p>برد ۳ امتیاز · مساوی ۱ امتیاز · باخت بدون امتیاز</p><p>رتبه‌بندی بر اساس امتیاز، تفاضل گل، رودررو و سپس انضباطی انجام می‌شود.</p><p>تیم‌های بالای جدول به سطح بالاتر و تیم‌های انتهایی به سطح پایین‌تر منتقل می‌شوند.</p></article>
    </div>
    <article class="comp-card" style="margin-top:14px"><h3>جدول رده‌بندی</h3>${rows.length?`<div class="comp-table-wrap"><table><thead><tr><th>رتبه</th><th>باشگاه</th><th>بازی</th><th>برد</th><th>مساوی</th><th>باخت</th><th>تفاضل</th><th>امتیاز</th></tr></thead><tbody>${standings}</tbody></table></div>`:'<p>هنوز تیمی در این فصل ثبت‌نام نکرده است. با ورود باشگاه‌ها، جدول اینجا نمایش داده می‌شود.</p>'}</article>
    <article class="comp-card" style="margin-top:14px"><h3>برنامه مسابقات</h3>${upcoming.length?upcoming.map(f=>`<div class="comp-fixture"><span>${esc(clubName(f.home_club_id))}</span><b>هفته ${fa(f.round_no)} · ${new Date(f.kickoff_at).toLocaleString('fa-IR',{dateStyle:'short',timeStyle:'short'})}</b><span>${esc(clubName(f.away_club_id))}</span></div>`).join(''):'<p>هنوز مسابقه برنامه‌ریزی نشده است.</p>'}</article>`;
}
function renderCup() {
  if(!state.cups.length) return '<article class="comp-card"><span class="comp-tag">جام حذفی</span><h3>جام حذفی فوتبالینو</h3><p>مسابقات تک‌حذفی با قرعه‌کشی، صعود برنده و ضربات پنالتی در صورت تساوی طراحی شده است.</p><p>هنوز جامی توسط مدیریت ایجاد نشده است.</p></article>';
  return state.cups.map(c=>{
    const fs=state.cupFixtures.filter(f=>f.cup_id===c.id);
    const rounds=[...new Set(fs.map(f=>f.round_no))];
    return `<article class="comp-card" style="margin-bottom:14px"><div class="comp-head"><div><span class="comp-tag">${statusFa(c.status)}</span><h3>${esc(c.name)}</h3><p>${esc(c.season_label)}</p></div><div>تعداد مراحل: ${fa(rounds.length)}</div></div>
    ${rounds.map(r=>`<h4>مرحله ${fa(r)}</h4>${fs.filter(f=>f.round_no===r).map(f=>`<div class="comp-fixture"><span>${f.club_a_id?esc(clubName(f.club_a_id)):'در انتظار قرعه'}</span><b>${f.status==='played'?fa(f.goals_a)+' : '+fa(f.goals_b)+(f.penalties_a!==null?' (پنالتی '+fa(f.penalties_a)+'-'+fa(f.penalties_b)+')':''):statusFa(f.status)}</b><span>${f.club_b_id?esc(clubName(f.club_b_id)):'استراحت'}</span></div>`).join('')}`).join('')}
    ${c.champion_club_id?'<p>قهرمان: <b>'+esc(clubName(c.champion_club_id))+'</b></p>':''}</article>`;
  }).join('');
}
function renderAlliance() {
  const club=currentClub();
  const my=state.members.find(m=>m.club_id===club?.id);
  const cards=state.alliances.map(a=>{
    const members=state.members.filter(m=>m.alliance_id===a.id);
    const myMember=members.find(m=>m.club_id===club?.id);
    const canJoin=club&&!my&&a.id;
    const actions=myMember?.status==='pending'&&members.some(m=>m.club_id===club.id)?'<span class="comp-tag">در انتظار تأیید رهبر</span>':canJoin?'<button data-join-alliance="'+a.id+'">درخواست عضویت</button>':'';
    const pending=members.filter(m=>m.status==='pending');
    const leader=members.some(m=>m.club_id===club?.id&&m.role==='leader');
    return `<article class="comp-card"><span class="comp-tag">${leader?'رهبر اتحاد':myMember?.status==='active'?'عضو اتحاد':statusFa(myMember?.status||'active')}</span><h3>${esc(a.name)}</h3><p>${esc(a.description||'بدون توضیحات')}</p><div class="comp-row"><span>اعضا</span><b>${fa(members.filter(m=>m.status==='active').length)}</b></div><div class="comp-row"><span>خزانه اتحاد</span><b>${fa(a.treasury_diamonds)} الماس</b></div>${actions}${leader&&pending.length?'<p>درخواست‌های در انتظار: '+fa(pending.length)+'</p>'+pending.map(m=>'<div class="comp-row"><span>'+esc(clubName(m.club_id))+'</span><span><button data-respond="'+m.id+'" data-accept="true">تأیید</button> <button data-respond="'+m.id+'" data-accept="false">رد</button></span></div>').join(''):''}${myMember?.status==='active'?'<div class="comp-form"><input type="number" min="1" max="1000000000" placeholder="مقدار الماس" id="alliance-deposit-'+a.id+'"><button data-deposit="'+a.id+'">واریز به خزانه</button></div>':''}</article>`;
  }).join('');
  return `<div class="comp-grid"><article class="comp-card"><span class="comp-tag">باشگاه‌های متحد</span><h3>ساخت اتحاد جدید</h3><p>رهبر اتحاد می‌تواند درخواست عضویت‌ها را بررسی کند. باشگاه فقط عضو یک اتحاد می‌شود.</p>${club?'<div class="comp-form"><input id="alliance-name" maxlength="32" placeholder="نام اتحاد (۳ تا ۳۲ نویسه)"></div><textarea id="alliance-description" maxlength="240" placeholder="توضیح کوتاه اتحاد"></textarea><button class="comp-primary" id="create-alliance">ساخت اتحاد</button>':'<p>برای ساخت اتحاد ابتدا وارد باشگاه خودت شو.</p>'}</article><article class="comp-card"><span class="comp-tag">رتبه‌بندی</span><h3>اتحادهای برتر</h3><p>رتبه اتحادها بر اساس مجموع امتیاز اعضا و خزانه مشترک محاسبه می‌شود.</p>${state.alliances.slice(0,5).map((a,i)=>'<div class="comp-row"><span>'+fa(i+1)+'. '+esc(a.name)+'</span><b>'+fa(a.treasury_diamonds)+' 💎</b></div>').join('')||'<p>هنوز اتحادی ساخته نشده است.</p>'}</article></div><div class="comp-grid" style="margin-top:14px">${cards||'<article class="comp-card"><p>اتحاد فعالی ثبت نشده است.</p></article>'}</div>`;
}
function render() {
  const body=document.getElementById('footballino-comp-body'); if(!body)return;
  body.innerHTML=state.tab==='league'?renderLeague():state.tab==='cup'?renderCup():renderAlliance();
  bindActions();
}
async function act(button, fn, success) {
  if(busy)return; busy=true; button.disabled=true; message('');
  try { await fn(); message(success); await load(); }
  catch(e) { console.error('Competition action failed',e); message(friendlyError(e),true); }
  finally { busy=false; button.disabled=false; }
}
function friendlyError(e) {
  const s=e?.message||String(e);
  const map={ACTIVE_CLUB_REQUIRED:'ابتدا باید باشگاه فعال داشته باشی.',ALREADY_IN_LEAGUE:'باشگاهت قبلاً در لیگ ثبت‌نام شده است.',LEAGUE_FULL:'ظرفیت لیگ تکمیل شده است.',SEASON_NOT_OPEN:'ثبت‌نام این فصل بسته است.',CLUB_ALREADY_IN_ALLIANCE:'باشگاهت هم‌اکنون عضو یک اتحاد است.',INVALID_ALLIANCE_NAME:'نام اتحاد باید بین ۳ تا ۳۲ نویسه باشد.',INSUFFICIENT_DIAMONDS:'الماس کافی در کیف پول نیست.',ADMIN_REQUIRED:'این عملیات فقط در دسترس مدیر بازی است.'};
  const key=Object.keys(map).find(k=>s.includes(k)); return key?map[key]:s;
}
function bindActions() {
  const join=document.getElementById('join-league');
  if(join)join.onclick=()=>act(join,async()=>{const {error}=await supabase.rpc('footballino_join_league');if(error)throw error;},'درخواست ثبت‌نام باشگاه در لیگ انجام شد.');
  const create=document.getElementById('create-alliance');
  if(create)create.onclick=()=>act(create,async()=>{const name=document.getElementById('alliance-name').value.trim(),description=document.getElementById('alliance-description').value.trim();const {error}=await supabase.rpc('footballino_alliance_create',{p_name:name,p_description:description});if(error)throw error;},'اتحاد با موفقیت ساخته شد.');
  document.querySelectorAll('[data-join-alliance]').forEach(b=>b.onclick=()=>act(b,async()=>{const {error}=await supabase.rpc('footballino_alliance_join',{p_alliance_id:b.dataset.joinAlliance});if(error)throw error;},'درخواست عضویت ارسال شد.'));
  document.querySelectorAll('[data-respond]').forEach(b=>b.onclick=()=>act(b,async()=>{const {error}=await supabase.rpc('footballino_alliance_respond',{p_member_id:b.dataset.respond,p_accept:b.dataset.accept==='true'});if(error)throw error;},'وضعیت درخواست به‌روزرسانی شد.'));
  document.querySelectorAll('[data-deposit]').forEach(b=>b.onclick=()=>act(b,async()=>{const amount=Number(document.getElementById('alliance-deposit-'+b.dataset.deposit).value);const {error}=await supabase.rpc('footballino_alliance_transfer',{p_alliance_id:b.dataset.deposit,p_amount:amount,p_withdraw:false});if(error)throw error;},'واریز الماس به خزانه اتحاد انجام شد.'));
}
function wireNavigation() {
  document.querySelectorAll('.sidebar a[href="#league"]').forEach(a=>a.addEventListener('click',()=>setTimeout(()=>document.getElementById(rootId)?.scrollIntoView({behavior:'smooth',block:'start'}),0)));
}
async function init() {
  injectStyles(); mount(); wireNavigation();
  try { await load(); }
  catch(e) { console.error('Could not load competitions',e); message('اطلاعات مسابقات بارگذاری نشد: '+friendlyError(e),true); }
  window.addEventListener('footballino:cloud-ready',load);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
