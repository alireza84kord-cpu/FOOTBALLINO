import { supabase } from './supabase-client.js';

const rootId = 'footballino-competition-hub';
const fa = n => Number(n || 0).toLocaleString('fa-IR');
const dateFa = value => new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Tehran'}).format(new Date(value));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusFa = s => ({scheduled:'برنامه‌ریزی‌شده',running:'درحال‌برگزاری',completed:'پایان‌یافته',played:'برگزارشده',bye:'استراحت',active:'فعال',pending:'در انتظار تأیید',withdrawn:'انصراف'}[s] || s || '—');
let state = { tab: 'league', selectedSeasonId: null, officialReplayed: new Set(), divisions: [], seasons: [], entries: [], fixtures: [], cups: [], cupFixtures: [], alliances: [], members: [], clubs: [], reports: [], leaderboards: [], myClub: null };
let busy = false;
let engineBusy = false;
let lastEngineCheck = 0;
const dispatchedFixtures=new Set();
function startDueFixture(){
  const club=currentClub(); if(!club)return;
  const now=Date.now();
  const due=state.fixtures.find(f=>{
    if(dispatchedFixtures.has(f.id)||!['scheduled','running'].includes(f.status))return false;
    if(f.home_club_id!==club.id&&f.away_club_id!==club.id)return false;
    const kickoff=Date.parse(f.kickoff_at||'');
    return Number.isFinite(kickoff)&&kickoff<=now;
  });
  if(!due)return;
  dispatchedFixtures.add(due.id);
  window.FOOTBALLINO_CURRENT_FIXTURE_ID=due.id;
  window.dispatchEvent(new CustomEvent('footballino:scheduled-match-start',{detail:{fixtureId:due.id,seasonId:due.season_id,homeClubId:due.home_club_id,awayClubId:due.away_club_id,kickoffAt:due.kickoff_at}}));
}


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
  section.addEventListener('change',event=>{
    if(event.target?.matches?.('[data-league-season]')){
      state.selectedSeasonId=event.target.value||null;
      loadLeaderboards().then(render).catch(e=>message('جدول گلزنان بارگذاری نشد: '+friendlyError(e),true));
    }
  });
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
function clubName(id) { const club=state.clubs.find(c => c.id===id); return club ? club.name+(club.is_ai_team?' · هوش مصنوعی':'') : 'باشگاه'; }
function rows(data) { return Array.isArray(data) ? data : []; }

async function processMatchEngine() {
  if(engineBusy||Date.now()-lastEngineCheck<30000)return;
  lastEngineCheck=Date.now();
  const {data:authData}=await supabase.auth.getUser();
  if(!authData?.user)return;
  engineBusy=true;
  try {
    const {error:engineError}=await supabase.functions.invoke('footballino-match-engine',{body:{}});
    if(engineError)throw engineError;
    const currentFixtureId=window.FOOTBALLINO_CURRENT_FIXTURE_ID;
    const ids=currentFixtureId?[currentFixtureId]:[];
    if(!ids.length)return;
    const [fixtures,reports]=await Promise.all([
      supabase.from('league_fixtures').select('*').in('id',ids),
      supabase.from('league_match_reports').select('fixture_id,report_text,events,home_stats,away_stats').in('fixture_id',ids)
    ]);
    if(fixtures.error)throw fixtures.error;
    if(reports.error)throw reports.error;
    const freshFixtures=rows(fixtures.data).filter(f=>f.status==='played'),freshReports=rows(reports.data);
    state.fixtures=state.fixtures.map(old=>freshFixtures.find(x=>x.id===old.id)||old);
    state.reports=[...freshReports,...state.reports.filter(old=>!ids.includes(old.fixture_id))];
    for(const fixture of freshFixtures){
      if(state.officialReplayed.has(fixture.id))continue;
      const report=freshReports.find(x=>x.fixture_id===fixture.id);
      if(!report?.events?.length)continue;
      state.officialReplayed.add(fixture.id);
      window.dispatchEvent(new CustomEvent('footballino:official-match-result',{detail:{
        fixtureId:fixture.id,homeGoals:fixture.home_goals,awayGoals:fixture.away_goals,report:report.report_text||'',events:report.events||[],homeStats:report.home_stats||{},awayStats:report.away_stats||{}
      }}));
    }
    render();
  } catch(error) { console.warn('Footballino match engine:',error); }
  finally { engineBusy=false; }
}
async function load() {
  const { data: authData } = await supabase.auth.getUser();
  const [divs, seasons, entries, fixtures, cups, cupFixtures, alliances, members, clubs, mine, reports] = await Promise.all([
    supabase.from('league_divisions').select('*').eq('is_active', true).order('tier'),
    supabase.from('league_seasons').select('*').order('season_no', {ascending:false}),
    supabase.from('league_entries').select('*').order('points', {ascending:false}),
    supabase.from('league_fixtures').select('*').order('kickoff_at'),
    supabase.from('cup_competitions').select('*').order('created_at', {ascending:false}),
    supabase.from('cup_fixtures').select('*').order('round_no').order('match_no'),
    supabase.from('alliances').select('*').order('created_at', {ascending:false}),
    supabase.from('alliance_members').select('*'),
    supabase.from('clubs').select('id,name,status,is_ai_team').eq('status','active'),
    authData?.user ? supabase.from('clubs').select('*').eq('owner_id',authData.user.id).maybeSingle() : Promise.resolve({data:null,error:null}),
    supabase.from('league_match_reports').select('fixture_id,report_text,events,home_stats,away_stats').order('generated_at',{ascending:false}).limit(100)
  ]);
  for (const result of [divs,seasons,entries,fixtures,cups,cupFixtures,alliances,members,clubs,mine,reports]) if (result.error) throw result.error;
  state.divisions=rows(divs.data); state.seasons=rows(seasons.data); state.entries=rows(entries.data);
  state.fixtures=rows(fixtures.data); state.cups=rows(cups.data); state.cupFixtures=rows(cupFixtures.data);
  state.alliances=rows(alliances.data); state.members=rows(members.data); state.clubs=rows(clubs.data); state.reports=rows(reports.data); state.myClub=mine.data||null;
  await loadLeaderboards();
  render();
  await processMatchEngine();
}
function currentClub() { return state.myClub || window.FOOTBALLINO_CLOUD_STATE?.club || null; }
async function loadLeaderboards(){
  const club=currentClub();
  const ownEntry=club?state.entries.find(e=>e.club_id===club.id&&state.seasons.some(s=>s.id===e.season_id&&s.status!=='completed')):null;
  const ownSeason=ownEntry?state.seasons.find(s=>s.id===ownEntry.season_id):null;
  const open=[...state.seasons].filter(s=>s.status==='scheduled'||s.status==='running').sort((a,b)=>{
    const da=state.divisions.find(d=>d.id===a.division_id),db=state.divisions.find(d=>d.id===b.division_id);
    return (db?.tier||0)-(da?.tier||0)||b.season_no-a.season_no;
  });
  const seasonId=state.selectedSeasonId||ownSeason?.id||open[0]?.id||state.seasons[0]?.id||null;
  if(!state.selectedSeasonId)state.selectedSeasonId=seasonId;
  if(!seasonId){state.leaderboards=[];return;}
  const {data,error}=await supabase.from('league_player_season_totals')
    .select('season_id,division_id,club_id,player_id,player_name,club_name,goals,assists,appearances')
    .eq('season_id',seasonId).or('goals.gt.0,assists.gt.0')
    .order('goals',{ascending:false}).limit(1000);
  if(error)throw error;
  state.leaderboards=rows(data);
}
function renderLeague() {
  const club=currentClub();
  const ownEntry=club ? state.entries.find(e=>e.club_id===club.id && state.seasons.some(s=>s.id===e.season_id && s.status!=='completed')) : null;
  const ownSeason=ownEntry ? state.seasons.find(s=>s.id===ownEntry.season_id) : null;
  const openSeasons=state.seasons.filter(s=>s.status==='scheduled'||s.status==='running');
  const latest=state.seasons.find(s=>s.id===state.selectedSeasonId) || ownSeason || openSeasons.sort((a,b)=>{
    const da=state.divisions.find(d=>d.id===a.division_id), db=state.divisions.find(d=>d.id===b.division_id);
    return (db?.tier||0)-(da?.tier||0) || b.season_no-a.season_no;
  })[0] || state.seasons[0];
  const division=latest && state.divisions.find(d=>d.id===latest.division_id);
  const seasonOptions=[...state.seasons].sort((a,b)=>{
    const da=state.divisions.find(d=>d.id===a.division_id),db=state.divisions.find(d=>d.id===b.division_id);
    return (da?.tier||0)-(db?.tier||0)||String(da?.name||'').localeCompare(String(db?.name||''),'fa')||b.season_no-a.season_no;
  }).map(s=>{const d=state.divisions.find(x=>x.id===s.division_id);return '<option value="'+s.id+'" '+(s.id===latest?.id?'selected':'')+'>'+(d?.name||'لیگ')+' · فصل '+fa(s.season_no)+' · '+statusFa(s.status)+'</option>';}).join('');

  const table=latest ? state.entries.filter(e=>e.season_id===latest.id).sort((a,b)=>
    (b.points-a.points)||((b.goals_for-b.goals_against)-(a.goals_for-a.goals_against))||
    (b.goals_for-a.goals_for)||((a.yellow_cards||0)-(b.yellow_cards||0))
  ) : [];
  const own=table.find(e=>e.club_id===club?.id);
  const seasonPlayers=latest?state.leaderboards.filter(p=>p.season_id===latest.id):[];
  const scorerRows=[...seasonPlayers].sort((a,b)=>b.goals-a.goals||b.assists-a.assists||a.player_name.localeCompare(b.player_name,'fa')).slice(0,10);
  const assistRows=[...seasonPlayers].sort((a,b)=>b.assists-a.assists||b.goals-a.goals||a.player_name.localeCompare(b.player_name,'fa')).slice(0,10);
  const leadersTable=(items,field,label)=>items.length?'<div class="comp-table-wrap"><table><thead><tr><th>رتبه</th><th>بازیکن</th><th>باشگاه</th><th>بازی</th><th>'+label+'</th></tr></thead><tbody>'+items.map((p,i)=>'<tr><td>'+fa(i+1)+'</td><td>'+esc(p.player_name)+'</td><td>'+esc(p.club_name)+'</td><td>'+fa(p.appearances)+'</td><td><b>'+fa(p[field])+'</b></td></tr>').join('')+'</tbody></table></div>':'<p>با ثبت مسابقات رسمی، جدول '+label+' اینجا تکمیل می‌شود.</p>';

  const fixtures=latest ? state.fixtures.filter(f=>f.season_id===latest.id) : [];
  const upcoming=fixtures.filter(f=>f.status==='scheduled').slice(0,10);
  const played=fixtures.filter(f=>f.status==='played'||f.status==='forfeit').sort((a,b)=>new Date(b.played_at||b.kickoff_at||0)-new Date(a.played_at||a.kickoff_at||0)).slice(0,10);
  const standings=table.map((e,i)=>`<tr class="${e.club_id===club?.id?'mine':''}"><td>${fa(e.final_rank||i+1)}</td><td>${esc(clubName(e.club_id))}${e.promoted?' <span class="comp-tag">صعود ↑</span>':e.relegated?' <span class="comp-tag">سقوط ↓</span>':''}</td><td>${fa(e.played)}</td><td>${fa(e.wins)}</td><td>${fa(e.draws)}</td><td>${fa(e.losses)}</td><td>${fa(e.goals_for-e.goals_against)}</td><td><b>${fa(e.points)}</b></td></tr>`).join('');
  const tiers=[...new Set(state.divisions.map(d=>d.tier))].sort((a,b)=>a-b);
  const pyramid=tiers.map(tier=>{
    const groups=state.divisions.filter(d=>d.tier===tier).sort((a,b)=>a.name.localeCompare(b.name,'fa'));
    return `<article class="comp-card"><span class="comp-tag">سطح ${fa(tier)} · ${fa(groups.length)} گروه</span><h3>${tier===1?'لیگ برتر':tier===2?'لیگ دسته یک':'لیگ دسته '+fa(tier-1)}</h3>${groups.map(d=>{
      const s=state.seasons.filter(x=>x.division_id===d.id&&x.status!=='completed').sort((a,b)=>b.season_no-a.season_no)[0];
      const count=s?state.entries.filter(e=>e.season_id===s.id&&e.entry_status==='active').length:0;
      return `<div class="comp-row"><span>${esc(d.name)}</span><b>${fa(count)}/${fa(d.club_limit)}</b></div>`;
    }).join('')}<p class="comp-muted">صعود: ${fa(groups[0]?.promotion_slots||0)} تیم · سقوط: ${fa(groups[0]?.relegation_slots||0)} تیم از هر گروه</p></article>`;
  }).join('');
  const fixtureRow=f=>{const kickoff=Date.parse(f.kickoff_at||'');const countdown=f.status==='scheduled'&&Number.isFinite(kickoff)?'<small class="fixture-countdown" data-kickoff="'+kickoff+'">در حال محاسبه زمان شروع…</small>':'';return `<div class="comp-fixture"><span>${esc(clubName(f.home_club_id))}</span><b>${f.status==='played'||f.status==='forfeit'?fa(f.home_goals)+' : '+fa(f.away_goals):'هفته '+fa(f.round_no)+' · '+(f.kickoff_at?dateFa(f.kickoff_at):statusFa(f.status))}${countdown}</b><span>${esc(clubName(f.away_club_id))}</span></div>`;};
  const reportRow=f=>{const report=state.reports.find(r=>r.fixture_id===f.id);return fixtureRow(f)+(report?`<details class="comp-match-report"><summary>گزارش فنی مسابقه</summary><pre>${esc(report.report_text)}</pre></details>`:'');};
  return `
    <div class="comp-card" style="margin-bottom:14px"><label for="footballino-league-season-select">انتخاب لیگ و فصل</label><select id="footballino-league-season-select" data-league-season style="width:100%;margin-top:8px;padding:10px;border-radius:10px;background:#0d1727;color:#fff;border:1px solid #33445d"><option value="">انتخاب لیگ</option>${seasonOptions}</select></div>
    <div class="comp-grid">
      <article class="comp-card"><span class="comp-tag">فصل لیگ</span><h3>${esc(latest ? 'فصل '+latest.season_no : 'لیگ در انتظار آغاز')}</h3><p>${esc(division?.name||'لیگ فوتبالینو')} · ${statusFa(latest?.status||'scheduled')}</p><p>ظرفیت گروه: ${fa(division?.club_limit||10)} باشگاه</p>${own?'<p>جایگاه باشگاه شما: <b>'+fa(own.final_rank||table.findIndex(x=>x.id===own.id)+1)+'</b> · '+fa(own.points)+' امتیاز</p>':''}${club&&!own?'<p>ثبت‌نام باشگاه به‌صورت خودکار انجام می‌شود؛ نیازی به ارسال درخواست نیست.</p>':''}${!club?'<p>برای ورود به لیگ ابتدا وارد حساب باشگاهت شو.</p>':''}</article>
      <article class="comp-card"><span class="comp-tag">قوانین رسمی</span><h3>امتیاز و جابه‌جایی</h3><p>برد ۳ امتیاز · مساوی ۱ امتیاز · باخت صفر</p><p>از هر گروه معمولاً ۲ تیم صعود و ۴ تیم سقوط می‌کنند؛ لیگ برتر صعود ندارد و پایین‌ترین سطح سقوط ندارد.</p><p>ترتیب جدول: امتیاز، تفاضل گل، رودررو و کارت‌های انضباطی.</p></article>
    </div>
    <article class="comp-card" style="margin-top:14px"><h3>هرم لیگ فوتبالینو</h3><p>هر گروه ۱۰ باشگاه دارد؛ گروه‌ها در سطوح پایین‌تر به‌صورت ۱، ۲، ۴، ۸ و… تکثیر می‌شوند.</p><div class="comp-grid">${pyramid}</div></article>
    <article class="comp-card" style="margin-top:14px"><h3>جدول رده‌بندی · ${esc(division?.name||'')}</h3>${table.length?`<div class="comp-table-wrap"><table><thead><tr><th>رتبه</th><th>باشگاه</th><th>بازی</th><th>برد</th><th>مساوی</th><th>باخت</th><th>تفاضل</th><th>امتیاز</th></tr></thead><tbody>${standings}</tbody></table></div>`:'<p>هنوز باشگاهی در این گروه ثبت‌نام نکرده است. باشگاه‌های جدید از پایین هرم وارد رقابت می‌شوند.</p>'}</article>
    <div class="comp-grid" style="margin-top:14px">
      <article class="comp-card"><h3>⚽ جدول گلزنان · ${esc(division?.name||'')}</h3>${leadersTable(scorerRows,'goals','گل')}</article>
      <article class="comp-card"><h3>🎯 جدول پاس گل · ${esc(division?.name||'')}</h3>${leadersTable(assistRows,'assists','پاس گل')}</article>
    </div>
    <article class="comp-card" style="margin-top:14px"><h3>نتایج ثبت‌شده</h3>${played.length?played.map(reportRow).join(''):'<p>هنوز نتیجه‌ای برای این فصل ثبت نشده است.</p>'}</article>
    <article class="comp-card" style="margin-top:14px"><h3>بازی‌های پیش‌رو</h3>${upcoming.length?upcoming.map(fixtureRow).join(''):'<p>برنامه بازی‌های این گروه هنوز توسط مدیریت تولید نشده است.</p>'}</article>`;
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
  tickKickoffCountdowns();
}
function tickKickoffCountdowns(){
  const now=Date.now();
  document.querySelectorAll('[data-kickoff]').forEach(node=>{
    const target=Number(node.dataset.kickoff),left=target-now;
    if(!Number.isFinite(target))return;
    if(left<=0){node.textContent='⏱ زمان مسابقه فرا رسیده';node.classList.add('is-due');return;}
    const total=Math.floor(left/1000),days=Math.floor(total/86400),hours=Math.floor(total%86400/3600),minutes=Math.floor(total%3600/60),seconds=total%60;
    const parts=[];if(days)parts.push(fa(days)+' روز');parts.push(fa(hours).padStart(2,'۰')+':'+fa(minutes).padStart(2,'۰')+':'+fa(seconds).padStart(2,'۰'));
    node.textContent='شروع مسابقه تا '+parts.join(' و ');
  });
}
async function act(button, fn, success) {
  if(busy)return; busy=true; button.disabled=true; message('');
  try { await fn(); message(success); await load(); }
  catch(e) { console.error('Competition action failed',e); message(friendlyError(e),true); }
  finally { busy=false; button.disabled=false; }
}
function friendlyError(e) {
  const s=e?.message||String(e);
  const map={ACTIVE_CLUB_REQUIRED:'ابتدا باید باشگاه فعال داشته باشی.',ALREADY_IN_LEAGUE:'باشگاهت قبلاً در لیگ ثبت‌نام شده است.',CLUB_ALREADY_IN_LEAGUE:'باشگاهت قبلاً در یک فصل فعال لیگ حضور دارد.',LEAGUE_FULL:'ظرفیت لیگ تکمیل شده است.',NO_LEAGUE_CAPACITY:'ظرفیت گروه‌های فعلی تکمیل شده است.',SEASON_NOT_OPEN:'ثبت‌نام این فصل بسته است.',CLUB_ALREADY_IN_ALLIANCE:'باشگاهت هم‌اکنون عضو یک اتحاد است.',INVALID_ALLIANCE_NAME:'نام اتحاد باید بین ۳ تا ۳۲ نویسه باشد.',INSUFFICIENT_DIAMONDS:'الماس کافی در کیف پول نیست.',ADMIN_REQUIRED:'این عملیات فقط در دسترس مدیر بازی است.'};
  const key=Object.keys(map).find(k=>s.includes(k)); return key?map[key]:s;
}
function bindActions() {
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
  window.setInterval(()=>{try{tickKickoffCountdowns();startDueFixture();processMatchEngine()}catch(e){console.error('Scheduled kickoff check failed',e)}},250);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
