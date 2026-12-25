/* Footballino League Engine — independent implementation.
 * Ten-club single round-robin, 9 rounds, 5 fixtures per round.
 * All writes for a season are committed as one localStorage document.
 */
(() => {
  'use strict';
  const KEY='footballino.league.v1';
  const DAYS=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه'];
  const DAY_OFFSETS=[0,1,2,3,4,5];
  const PROMOTION_PLACES=2, RELEGATION_PLACES=2;
  const fa=n=>new Intl.NumberFormat('fa-IR').format(n);
  const uid=()=>Math.random().toString(36).slice(2,10);
  const safeParse=s=>{try{return JSON.parse(s)}catch{return null}};
  function seed(){
    const clubs=[{id:'my-club',name:'باشگاه من',user:true,rating:68}];
    for(let i=2;i<=10;i++)clubs.push({id:'club-'+i,name:'باشگاه '+fa(i),user:false,rating:54+(i*7%22)});
    return {version:1,division:{name:'لیگ برتر فوتبالینو',season:1,clubs},fixtures:[],history:[],honors:[],lastTransition:null};
  }
  function load(){const x=safeParse(localStorage.getItem(KEY));return x&&x.version===1&&Array.isArray(x.division?.clubs)?x:seed()}
  function commit(state){localStorage.setItem(KEY,JSON.stringify(state));return state}
  function makeRounds(clubs){
    if(clubs.length!==10)throw new Error('LEAGUE_REQUIRES_10_CLUBS');
    const ring=clubs.map(c=>c.id), rounds=[];
    for(let r=0;r<9;r++){
      const games=[];
      for(let i=0;i<5;i++){
        const a=ring[i],b=ring[9-i];
        games.push({id:'s'+r+'-'+i,round:r+1,home:r%2?b:a,away:r%2?a:b,status:'scheduled',homeGoals:null,awayGoals:null,yellowHome:0,yellowAway:0,redHome:0,redAway:0});
      }
      rounds.push(games);
      const fixed=ring[0],rest=ring.slice(1);rest.unshift(rest.pop());ring.splice(0,ring.length,fixed,...rest);
    }
    return rounds.flat();
  }
  function schedule(fixtures,base=new Date()){
    const out=fixtures.map(x=>({...x})), roundDays=[0,1,2,3,4,5,0,2,4];
    // Round order is strict: all five games in a round share a day and finish before the next round starts.
    for(let r=1;r<=9;r++){
      const day=roundDays[r-1], times=[14,15,16,18,20].sort(()=>Math.random()-.5);
      const group=out.filter(x=>x.round===r);
      group.forEach((g,i)=>{g.day=DAYS[day];g.dayIndex=day;g.kickoff=String(times[i]).padStart(2,'0')+':00';g.dateOffset=day+(r>6?1:0);});
    }
    return out;
  }
  function newSeason(state){
    if(state.fixtures.some(x=>x.status!=='played'))throw new Error('SEASON_NOT_FINISHED');
    const fixtures=schedule(makeRounds(state.division.clubs));
    state.fixtures=fixtures;return commit(state);
  }
  function stats(state){
    const map=new Map(state.division.clubs.map(c=>[c.id,{id:c.id,name:c.name,user:!!c.user,played:0,w:0,d:0,l:0,gf:0,ga:0,gd:0,pts:0,yc:0,form:[]} ]));
    state.fixtures.filter(x=>x.status==='played').forEach(g=>{
      const h=map.get(g.home),a=map.get(g.away);if(!h||!a)return;
      h.played++;a.played++;h.gf+=g.homeGoals;h.ga+=g.awayGoals;a.gf+=g.awayGoals;a.ga+=g.homeGoals;
      h.yc+=g.yellowHome;a.yc+=g.yellowAway;
      if(g.homeGoals>g.awayGoals){h.w++;h.pts+=3;a.l++;h.form.push('W');a.form.push('L')}
      else if(g.homeGoals<g.awayGoals){a.w++;a.pts+=3;h.l++;h.form.push('L');a.form.push('W')}
      else{h.d++;a.d++;h.pts++;a.pts++;h.form.push('D');a.form.push('D')}
    });
    map.forEach(x=>x.gd=x.gf-x.ga);
    const rows=[...map.values()];
    // Head-to-head is applied only when points and goal difference are tied.
    rows.sort((a,b)=>b.pts-a.pts||b.gd-a.gd||headToHead(state,a.id,b.id)||a.yc-b.yc||b.gf-a.gf||a.name.localeCompare(b.name,'fa'));
    return rows;
  }
  function headToHead(state,a,b){
    const games=state.fixtures.filter(g=>g.status==='played'&&((g.home===a&&g.away===b)||(g.home===b&&g.away===a)));
    if(!games.length)return 0;
    let score=0;for(const g of games){const ag=g.home===a?g.homeGoals:g.awayGoals,bg=g.home===b?g.homeGoals:g.awayGoals;score+=ag>bg?1:ag<bg?-1:0}
    return score;
  }
  function playRound(state,round){
    const games=state.fixtures.filter(x=>x.round===round);
    if(games.length!==5)throw new Error('ROUND_MUST_HAVE_FIVE_FIXTURES');
    if(state.fixtures.some(x=>x.round<round&&x.status!=='played'))throw new Error('PREVIOUS_ROUND_INCOMPLETE');
    if(games.some(x=>x.status==='played'))throw new Error('ROUND_ALREADY_STARTED');
    const next=structuredClone(state);
    next.fixtures=next.fixtures.map(g=>{
      if(g.round!==round)return g;
      const home=next.division.clubs.find(c=>c.id===g.home),away=next.division.clubs.find(c=>c.id===g.away);
      const strength=home.rating-away.rating, hg=Math.max(0,Math.min(5,Math.round(1.35+strength/22+(Math.random()-.5)*2.5))), ag=Math.max(0,Math.min(5,Math.round(1.15-strength/24+(Math.random()-.5)*2.4)));
      return {...g,status:'played',homeGoals:hg,awayGoals:ag,yellowHome:Math.floor(Math.random()*3),yellowAway:Math.floor(Math.random()*3)};
    });
    return commit(next);
  }
  function addClub(name){
    const state=load();if(state.division.clubs.some(c=>c.user))return state;
    if(state.division.clubs.length>=10)throw new Error('DIVISION_FULL');
    state.division.clubs.push({id:'my-club',name:String(name||'باشگاه من').slice(0,48),user:true,rating:60});
    return commit(state);
  }
  function finishSeason(state){
    if(state.fixtures.length!==45||state.fixtures.some(g=>g.status!=='played'))throw new Error('SEASON_NOT_FINISHED');
    const table=stats(state),champion=table[0],season=state.division.season;
    const record={season,champion:champion.name,championId:champion.id,table:table.map(x=>({...x})),finishedAt:new Date().toISOString()};
    state.history.unshift(record);state.honors.unshift({season,type:'champion',club:champion.name});
    state.lastTransition={season,promoted:table.slice(0,PROMOTION_PLACES).map(x=>x.id),relegated:table.slice(-RELEGATION_PLACES).map(x=>x.id),at:new Date().toISOString()};
    state.division.season++;state.fixtures=[];
    return commit(state);
  }
  function render(){
    const root=document.getElementById('leagueApp');if(!root)return;
    const state=load(),table=stats(state),played=state.fixtures.filter(x=>x.status==='played').length;
    const rounds=Array.from({length:9},(_,i)=>({round:i+1,games:state.fixtures.filter(x=>x.round===i+1)}));
    const club=id=>state.division.clubs.find(c=>c.id===id)?.name||'باشگاه نامشخص';
    root.innerHTML=`
      <section class="league-hero"><div><span class="league-eyebrow">FOOTBALLINO COMPETITION HUB</span><h1>${state.division.name}</h1><p>فصل ${fa(state.division.season)} · رقابت ۱۰ باشگاه · ۴۵ مسابقه</p><div class="league-hero-stats"><span><b>۱۰</b><small>باشگاه</small></span><span><b>۹</b><small>هفته رقابت</small></span><span><b>۴۵</b><small>مسابقه</small></span><span><b>${fa(played)}/۴۵</b><small>انجام‌شده</small></span></div></div><div class="league-cup-art"><div class="cup-glow"></div><div class="cup">🏆</div><span>SEASON ${state.division.season}</span></div></section>
      <section class="league-toolbar"><div><b>مرکز مدیریت لیگ</b><small>ترتیب بازی‌ها و جدول به‌صورت خودکار به‌روزرسانی می‌شود.</small></div><div class="league-actions"><button id="generateSeason" class="league-btn primary" ${state.fixtures.length?'disabled':''}>ساخت برنامه فصل</button><button id="simulateRound" class="league-btn" ${!state.fixtures.length||played===45?'disabled':''}>اجرای دور بعدی</button><button id="finishSeason" class="league-btn gold" ${played!==45?'disabled':''}>ثبت قهرمان فصل</button></div></section>
      <section class="league-layout"><article class="league-card table-card"><div class="league-card-title"><div><span>LEAGUE TABLE</span><h2>جدول رده‌بندی</h2></div><b>فصل ${fa(state.division.season)}</b></div><div class="league-table-wrap"><table class="league-table"><thead><tr><th>#</th><th>باشگاه</th><th>ب</th><th>م</th><th>ت</th><th>ش</th><th>+/−</th><th>امتیاز</th></tr></thead><tbody>${table.map((x,i)=>`<tr class="${x.user?'my-club-row':''}"><td><i class="rank rank-${i+1}">${fa(i+1)}</i></td><td class="club-name">${x.user?'★ ':''}${x.name}</td><td>${fa(x.played)}</td><td>${fa(x.w)}</td><td>${fa(x.d)}</td><td>${fa(x.l)}</td><td>${x.gd>0?'+':''}${fa(x.gd)}</td><td><b>${fa(x.pts)}</b></td></tr>`).join('')}</tbody></table></div><p class="league-legend">معیار رتبه‌بندی: امتیاز ← تفاضل گل ← بازی رودررو ← کارت زرد</p></article>
      <article class="league-card"><div class="league-card-title"><div><span>SEASON FIXTURES</span><h2>برنامه مسابقات</h2></div><b>شنبه تا پنجشنبه</b></div><div class="round-list">${rounds.map(r=>`<details class="round-item" ${r.round===Math.min(9,Math.floor(played/5)+1)?'open':''}><summary><span>هفته ${fa(r.round)}</span><small>${fa(r.games.filter(g=>g.status==='played').length)} از ۵ مسابقه</small><i>${r.games.every(g=>g.status==='played')?'✓':'›'}</i></summary><div class="round-games">${r.games.map(g=>`<div class="fixture-row"><div><small>${g.day||'برنامه‌ریزی نشده'} · ${g.kickoff||'--:--'}</small><b>${club(g.home)}</b></div><strong>${g.status==='played'?fa(g.homeGoals)+' : '+fa(g.awayGoals):'— : —'}</strong><div><b>${club(g.away)}</b></div></div>`).join('')||'<p class="league-empty">ابتدا برنامه فصل را بساز.</p>'}</div></details>`).join('')}</div></article></section>
      <section class="league-bottom-grid"><article class="league-card"><div class="league-card-title"><div><span>SEASON ARCHIVE</span><h2>تاریخچه قهرمانان</h2></div></div>${state.history.length?state.history.map(h=>`<div class="history-row"><b>🏆 ${h.champion}</b><span>فصل ${fa(h.season)}</span></div>`).join(''):'<p class="league-empty">هنوز فصلی به پایان نرسیده است.</p>'}</article><article class="league-card"><div class="league-card-title"><div><span>RULEBOOK</span><h2>قوانین لیگ</h2></div></div><ul class="league-rules"><li>هر باشگاه با ۹ رقیب بازی می‌کند؛ ۹ مسابقه برای هر تیم.</li><li>۵ مسابقه هر هفته باید تمام شود تا هفته بعد آغاز شود.</li><li>روزهای مسابقه شنبه تا پنجشنبه؛ ساعت شروع تصادفی بین ۱۴ تا ۲۰.</li><li>باشگاه انصرافی بازی‌هایش را کامل می‌کند؛ بدون تعویض و با خستگی انباشته.</li><li>باشگاه پس از فصل از هرم خارج می‌شود و با بازگشت از پایین‌ترین دسته وارد می‌شود.</li></ul></article></section>`;
    document.getElementById('generateSeason')?.addEventListener('click',()=>{try{const s=load();s.fixtures=schedule(makeRounds(s.division.clubs));commit(s);render()}catch(e){alert(e.message)}});
    document.getElementById('simulateRound')?.addEventListener('click',()=>{try{const s=load(),next=Math.min(...s.fixtures.filter(g=>g.status!=='played').map(g=>g.round));playRound(s,next);render()}catch(e){alert(e.message)}});
    document.getElementById('finishSeason')?.addEventListener('click',()=>{try{finishSeason(load());render()}catch(e){alert(e.message)}});
  }
  window.FootballinoLeague={load,commit,makeRounds,schedule,stats,playRound,finishSeason,addClub,render,constants:{DAYS,PROMOTION_PLACES,RELEGATION_PLACES}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render);else render();
})();