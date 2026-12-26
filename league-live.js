import { supabase } from './supabase-client.js';

const fa = n => new Intl.NumberFormat('fa-IR').format(Number(n ?? 0));
const dateFa = value => new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'long',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tehran'}).format(new Date(value));
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const completed = g => ['played','forfeit'].includes(g.status);

function buildStandings(entries, fixtures) {
  const rows = (entries || []).map(e => ({
    ...e, name: e.clubs?.name || 'باشگاه',
    played:0,wins:0,draws:0,losses:0,goals_for:0,goals_against:0,
    points:0,yellow_cards:0,head_to_head:0
  }));
  const byId = new Map(rows.map(r => [r.club_id,r]));
  for (const g of fixtures || []) {
    if (!completed(g) || g.home_goals == null || g.away_goals == null) continue;
    const h=byId.get(g.home_club_id), a=byId.get(g.away_club_id);
    if (!h || !a) continue;
    h.played++; a.played++;
    h.goals_for+=g.home_goals; h.goals_against+=g.away_goals;
    a.goals_for+=g.away_goals; a.goals_against+=g.home_goals;
    h.yellow_cards+=g.home_yellow||0; a.yellow_cards+=g.away_yellow||0;
    if (g.home_goals>g.away_goals) { h.wins++;h.points+=3;a.losses++; }
    else if (g.home_goals<g.away_goals) { a.wins++;a.points+=3;h.losses++; }
    else { h.draws++;a.draws++;h.points++;a.points++; }
  }
  const tied = new Map();
  for (const r of rows) {
    const key = r.points+'|'+(r.goals_for-r.goals_against);
    if (!tied.has(key)) tied.set(key,[]);
    tied.get(key).push(r.club_id);
  }
  for (const g of fixtures || []) {
    if (!completed(g) || g.home_goals == null || g.away_goals == null) continue;
    const h=byId.get(g.home_club_id),a=byId.get(g.away_club_id);
    if (!h||!a) continue;
    const kh=h.points+'|'+(h.goals_for-h.goals_against);
    const ka=a.points+'|'+(a.goals_for-a.goals_against);
    if (kh===ka && tied.get(kh)?.length>1) {
      if (g.home_goals>g.away_goals) h.head_to_head+=3;
      else if (g.home_goals<g.away_goals) a.head_to_head+=3;
      else { h.head_to_head++;a.head_to_head++; }
    }
  }
  return rows.sort((a,b)=>
    b.points-a.points ||
    (b.goals_for-b.goals_against)-(a.goals_for-a.goals_against) ||
    b.head_to_head-a.head_to_head ||
    a.yellow_cards-b.yellow_cards ||
    a.name.localeCompare(b.name,'fa')
  );
}

async function loadLeague(selectedSeasonId=null) {
  const root=$('leagueApp');
  if (!root) return;
  root.innerHTML='<div class="league-loading">در حال دریافت اطلاعات لیگ از سرور…</div>';
  const [{data:divisions,error:de},{data:seasons,error:se},{data:clubRows,error:ce}] = await Promise.all([
    supabase.from('league_divisions').select('*').eq('is_active',true).order('tier'),
    supabase.from('league_seasons').select('*,league_divisions(name,tier)').order('season_no',{ascending:false}),
    supabase.from('clubs').select('id,name,owner_id').limit(500)
  ]);
  if (de||se||ce) {
    root.innerHTML='<div class="league-empty">دریافت اطلاعات لیگ ناموفق بود. اتصال و دسترسی حساب را بررسی کن.</div>';
    console.error(de||se||ce); return;
  }
  const clubMap=new Map((clubRows||[]).map(c=>[c.id,c]));
  const {data:{user}}=await supabase.auth.getUser();
  const {data:isAdmin}=await supabase.rpc('footballino_is_admin');
  const ownClub=(clubRows||[]).find(c=>c.owner_id===user?.id);
  const currentSeason=(seasons||[]).find(s=>s.id===selectedSeasonId)||(seasons||[]).find(s=>s.status!=='completed');
  const myEntry=currentSeason
    ? await supabase.from('league_entries').select('*').eq('season_id',currentSeason.id).eq('owner_id',user?.id).maybeSingle()
    : {data:null};
  const entries=currentSeason
    ? await supabase.from('league_entries').select('*,clubs(name)').eq('season_id',currentSeason.id)
    : {data:[]};
  const fixtures=currentSeason
    ? await supabase.from('league_fixtures').select('*,home:clubs!league_fixtures_home_club_id_fkey(name),away:clubs!league_fixtures_away_club_id_fkey(name)').eq('season_id',currentSeason.id).order('round_no').order('match_order')
    : {data:[]};
  const {data:history}=await supabase.from('league_season_history').select('*,champion:clubs!league_season_history_champion_club_id_fkey(name)').order('completed_at',{ascending:false}).limit(12);
  if (entries.error||fixtures.error) {
    root.innerHTML='<div class="league-empty">خطا در خواندن جدول یا برنامه مسابقات.</div>';
    console.error(entries.error||fixtures.error); return;
  }
  const games=fixtures.data||[];
  const table=buildStandings(entries.data||[],games);
  const played=games.filter(completed).length;
  const rows=table.map((e,i)=>'<tr class="'+(e.owner_id===user?.id?'my-club-row':'')+'"><td>'+fa(i+1)+'</td><td class="club-name">'+esc(e.name)+(e.entry_status==='withdrawn'?' · انصراف':'')+'</td><td>'+fa(e.played)+'</td><td>'+fa(e.wins)+'</td><td>'+fa(e.draws)+'</td><td>'+fa(e.losses)+'</td><td>'+fa(e.goals_for-e.goals_against)+'</td><td><b>'+fa(e.points)+'</b></td></tr>').join('');
  const activeDiv=(divisions||[]).map(d=>'<div class="history-row"><b>'+esc(d.name)+'</b><span>سطح '+fa(d.tier)+' · ظرفیت '+fa(d.club_limit)+'</span></div>').join('');
  const roundCards=Array.from({length:9},(_,i)=>{
    const round=i+1,rg=games.filter(g=>g.round_no===round);
    const previousRoundsDone=games.filter(g=>g.round_no<round).every(completed);
    const gameRows=rg.map(g=>{
      const recordButton=isAdmin&&!completed(g)&&previousRoundsDone?'<button class="league-btn record-result" data-record-fixture="'+esc(g.id)+'">ثبت نتیجه</button>':'';
      return '<div class="fixture-row"><div><small>'+esc(g.kickoff_at?dateFa(g.kickoff_at):'زمان‌بندی نشده')+'</small><b>'+esc(g.home?.name||'میزبان')+'</b></div><strong>'+(completed(g)?fa(g.home_goals)+' : '+fa(g.away_goals):'— : —')+'</strong><div><b>'+esc(g.away?.name||'میهمان')+'</b>'+recordButton+'</div></div>';
    }).join('');
    return '<details class="round-item" '+(round===1?'open':'')+'><summary><span>دور '+fa(round)+'</span><small>'+fa(rg.filter(completed).length)+' از ۵ مسابقه</small><i>›</i></summary><div class="round-games">'+gameRows+'</div></details>';
  }).join('');
  root.innerHTML='<section class="league-hero"><div><span class="league-eyebrow">FOOTBALLINO COMPETITION HUB</span><h1>هرم لیگ فوتبالینو</h1><p>رقابت آنلاین · نتایج و جدول زنده ذخیره‌شده روی سرور</p><div class="league-hero-stats"><span><b>'+fa(divisions?.length||0)+'</b><small>دسته فعال</small></span><span><b>'+fa(table.length)+'</b><small>باشگاه این فصل</small></span><span><b>'+fa(games.length)+'</b><small>مسابقه برنامه‌ریزی‌شده</small></span><span><b>'+fa(played)+'</b><small>مسابقه انجام‌شده</small></span></div></div><div class="league-cup-art"><div class="cup-glow"></div><div class="cup">🏆</div><span>ONLINE PYRAMID</span></div></section><section class="league-toolbar"><div><b>باشگاه من</b><small>'+esc(ownClub?.name||'حساب فعلی باشگاه فعالی ندارد')+'</small></div>'+(seasons?.filter(s=>s.status!=='completed').length>1?'<select id="seasonSelect" class="league-btn">'+seasons.filter(s=>s.status!=='completed').map(s=>'<option value="'+esc(s.id)+'" '+(s.id===currentSeason?.id?'selected':'')+'>'+esc(s.league_divisions?.name||'گروه لیگ')+' · فصل '+fa(s.season_no)+'</option>').join('')+'</select>':'')+'<div class="league-actions">'+(!myEntry.data&&ownClub?'<button id="joinLeague" class="league-btn primary">ورود به هرم لیگ</button>':'')+(isAdmin?'<button id="addDivision" class="league-btn">افزودن گروه لیگ</button>':'')+(isAdmin&&currentSeason?.status==='scheduled'&&table.length===10?'<button id="startLeague" class="league-btn primary">قرعه‌کشی و شروع فصل</button>':'')+(isAdmin&&currentSeason?.status==='running'&&games.length===45&&played===45?'<button id="finishLeague" class="league-btn primary">ثبت پایان فصل</button>':'')+'<button id="refreshLeague" class="league-btn">به‌روزرسانی</button></div></section><section class="league-layout"><article class="league-card"><div class="league-card-title"><div><span>LIVE STANDINGS</span><h2>جدول رده‌بندی</h2></div><b>'+(currentSeason?'فصل '+fa(currentSeason.season_no):'بدون فصل فعال')+'</b></div><div class="league-table-wrap"><table class="league-table"><thead><tr><th>#</th><th>باشگاه</th><th>ب</th><th>م</th><th>ت</th><th>ش</th><th>+/−</th><th>امتیاز</th></tr></thead><tbody>'+(rows||'<tr><td colspan="8">هنوز باشگاهی وارد فصل نشده است.</td></tr>')+'</tbody></table></div><p class="league-legend">معیار رتبه‌بندی: امتیاز ← تفاضل گل ← رودررو ← کارت زرد</p></article><article class="league-card"><div class="league-card-title"><div><span>FIXTURES</span><h2>برنامه مسابقات</h2></div><b>شنبه تا پنجشنبه · ۱۴ تا ۲۰</b></div><div class="round-list">'+(roundCards||'<p class="league-empty">هنوز برنامه مسابقه‌ای ثبت نشده است.</p>')+'</div></article></section><section class="league-bottom-grid"><article class="league-card"><div class="league-card-title"><div><span>DIVISIONS</span><h2>دسته‌های فعال</h2></div></div>'+(activeDiv||'<p class="league-empty">ساختار دسته‌ها هنوز توسط مدیر لیگ پیکربندی نشده است.</p>')+'</article><article class="league-card"><div class="league-card-title"><div><span>HONORS & HISTORY</span><h2>تاریخچه فصل‌ها</h2></div></div>'+((history||[]).map(h=>'<div class="history-row"><b>🏆 '+esc(h.champion?.name||'قهرمان ثبت‌شده')+'</b><span>فصل '+fa(h.season_no)+'</span></div>').join('')||'<p class="league-empty">هنوز فصلی به پایان نرسیده است.</p>')+'</article></section>';
  $('refreshLeague')?.addEventListener('click',()=>loadLeague(currentSeason?.id));
  document.querySelectorAll('[data-record-fixture]').forEach(btn=>btn.addEventListener('click',async()=>{
    const fixtureId=btn.dataset.recordFixture;
    const ask=(label,limit)=>{const raw=prompt(label,'0');if(raw===null)return null;const n=Number(raw);return Number.isInteger(n)&&n>=0&&n<=limit?n:NaN;};
    const hg=ask('گل میزبان:',15);if(hg===null)return;
    const ag=ask('گل میهمان:',15);if(ag===null)return;
    const hy=ask('کارت زرد میزبان:',11);if(hy===null)return;
    const ay=ask('کارت زرد میهمان:',11);if(ay===null)return;
    const hr=ask('کارت قرمز میزبان:',11);if(hr===null)return;
    const ar=ask('کارت قرمز میهمان:',11);if(ar===null)return;
    if([hg,ag,hy,ay,hr,ar].some(Number.isNaN)){alert('مقادیر باید عدد صحیح و در محدوده مجاز باشند.');return;}
    btn.disabled=true;btn.textContent='در حال ثبت…';
    const {error}=await supabase.rpc('footballino_record_league_result',{p_fixture_id:fixtureId,p_home_goals:hg,p_away_goals:ag,p_home_yellow:hy,p_away_yellow:ay,p_home_red:hr,p_away_red:ar});
    if(error){alert('ثبت نتیجه انجام نشد: '+error.message);btn.disabled=false;btn.textContent='ثبت نتیجه';return;}
    alert('نتیجه مسابقه ثبت شد.');await loadLeague(currentSeason?.id);
  }));
  $('seasonSelect')?.addEventListener('change',e=>loadLeague(e.target.value));
  $('addDivision')?.addEventListener('click',async()=>{
    const tier=Number(prompt('شماره طبقه را وارد کن (۱ بالاترین طبقه است):','2'));
    if(!Number.isInteger(tier)||tier<1||tier>20)return;
    const name=prompt('نام گروه را وارد کن:','لیگ دسته '+fa(tier)+' - گروه الف');
    if(!name?.trim())return;
    const promotion=Number(prompt('تعداد سهمیه صعود (۰ تا ۹):',tier===1?'0':'2'));
    const relegation=Number(prompt('تعداد سهمیه سقوط (۰ تا ۹):',tier===20?'0':'2'));
    if(!Number.isInteger(promotion)||promotion<0||promotion>9||!Number.isInteger(relegation)||relegation<0||relegation>9)return;
    const {error}=await supabase.rpc('footballino_admin_upsert_league_division',{p_name:name.trim(),p_tier:tier,p_promotion_slots:promotion,p_relegation_slots:relegation,p_is_active:true});
    if(error){alert('ساخت گروه انجام نشد: '+error.message);return;}
    alert('گروه لیگ ساخته یا به‌روزرسانی شد.');await loadLeague();
  });
  $('startLeague')?.addEventListener('click',async()=>{
    const b=$('startLeague');b.disabled=true;b.textContent='در حال قرعه‌کشی…';
    const {data,error}=await supabase.rpc('footballino_generate_league_fixtures',{p_season_id:currentSeason.id});
    if(error){alert('شروع فصل انجام نشد: '+error.message);b.disabled=false;b.textContent='قرعه‌کشی و شروع فصل';return;}
    alert('برنامه '+fa(data)+' مسابقه ساخته شد.');await loadLeague(currentSeason?.id);
  });
  $('finishLeague')?.addEventListener('click',async()=>{
    if(!confirm('پایان فصل و انتقال تیم‌ها به فصل بعد ثبت شود؟')) return;
    const b=$('finishLeague');b.disabled=true;b.textContent='در حال ثبت…';
    const {data,error}=await supabase.rpc('footballino_finalize_league_pyramid',{p_season_no:currentSeason.season_no});
    if(error){alert('پایان فصل انجام نشد: '+error.message);b.disabled=false;b.textContent='ثبت پایان فصل';return;}
    alert('فصل با موفقیت بسته شد.');await loadLeague();
  });
  $('joinLeague')?.addEventListener('click',async()=>{
    const b=$('joinLeague');b.disabled=true;b.textContent='در حال ثبت…';
    const {error}=await supabase.rpc('footballino_join_league');
    if(error){alert('ورود به لیگ انجام نشد: '+error.message);b.disabled=false;b.textContent='ورود به هرم لیگ';return;}
    alert('ورود به لیگ ثبت شد.');await loadLeague(currentSeason?.id);
  });
}
loadLeague().catch(e=>{console.error(e);if($('leagueApp')) $('leagueApp').textContent='خطا در بارگذاری لیگ.';});
