(() => {
'use strict';
const canvas=document.getElementById('pitch'),ctx=canvas.getContext('2d');
const $=id=>document.getElementById(id);
const W=1000,H=525,GOAL_TOP=212,GOAL_BOTTOM=313;
let running=false,elapsed=0,speed=1,tactic='balanced',last=0,raf=0,decision=0,homeScore=0,awayScore=0;
let stats={shots:[0,0],target:[0,0],passes:[0,0],completedPasses:[0,0],possession:[0,0],fouls:[0,0],interceptions:[0,0],goals:[0,0],saves:[0,0]};
const homeFormation=[[95,262],[230,85],[230,205],[230,320],[230,440],[410,110],[410,225],[410,300],[410,415],[620,195],[620,330]];
const awayFormation=[[905,262],[770,85],[770,205],[770,320],[770,440],[590,110],[590,225],[590,300],[590,415],[380,195],[380,330]];
let players=[];
let visualEvent={id:0,type:'',player:-1,target:-1,team:0};
function emitVisual(type,p,target=null){visualEvent={id:visualEvent.id+1,type,player:p?.id??-1,target:target?.id??-1,team:p?.team??0};}
let aiReports=[[],[]],teamTactics=['balanced','balanced'],lastAnalysis=0,matchSummaryShown=false;
const formationKey='footballino-home-positions-v2';
let savedHome=[],savedRoles=[];
try{savedHome=JSON.parse(localStorage.getItem(formationKey)||'[]')}catch(e){savedHome=[]}
try{savedRoles=JSON.parse(localStorage.getItem('footballino-home-roles-v1')||'[]')}catch(e){savedRoles=[]}
const eventsEl=$('events');
function resetPlayers(){players=[];[homeFormation,awayFormation].forEach((formation,team)=>formation.forEach((p,i)=>{const saved=team===0?savedHome[i]:null;const pos=saved&&saved.length===2?saved:p;players.push({id:team*11+i,team,x:pos[0],y:pos[1],homeX:pos[0],homeY:pos[1],number:i===0?1:i===10?9:i+1,role:team===0&&savedRoles[i]?savedRoles[i]:(i===0?'GK':i<5?'DEF':i<9?'MID':'ATT'),stamina:100,hasBall:false,speed:rand(0.88,1.15),passing:rand(0.65,0.98),shooting:rand(0.55,0.96),dribbling:rand(0.55,0.95),defending:rand(0.55,0.98),keeper:i===0?rand(0.7,0.99):0})}))}
function saveFormation(){savedHome=players.filter(p=>p.team===0).map(p=>[Math.round(p.homeX),Math.round(p.homeY)]);try{localStorage.setItem(formationKey,JSON.stringify(savedHome))}catch(e){}}
function renderSquad(){const root=$('squadList');if(!root)return;root.innerHTML='';players.filter(p=>p.team===0).forEach(p=>{const row=document.createElement('div');row.className='player-row';const num=document.createElement('span');num.className='player-number';num.textContent=p.number;const meta=document.createElement('div');meta.className='player-meta';const name=document.createElement('b');name.textContent=p.role==='GK'?'دروازه‌بان': 'بازیکن شماره '+p.number;const detail=document.createElement('small');detail.textContent='قدرت پایه '+Math.round((p.speed+p.passing+p.shooting+p.dribbling+p.defending)/5*100);meta.append(name,detail);const select=document.createElement('select');select.setAttribute('aria-label','پست تخصصی بازیکن '+p.number);[['GK','دروازه‌بان'],['DEF','مدافع'],['MID','هافبک'],['ATT','مهاجم']].forEach(([v,label])=>{const o=document.createElement('option');o.value=v;o.textContent=label;o.selected=p.role===v;select.append(o)});select.addEventListener('change',()=>{p.role=select.value;savedRoles[p.number-1]=p.role;try{localStorage.setItem('footballino-home-roles-v1',JSON.stringify(savedRoles))}catch(e){}detail.textContent='قدرت پایه '+Math.round((p.speed+p.passing+p.shooting+p.dribbling+p.defending)/5*100);refreshSquadPower();publishAnalysis();draw()});const power=document.createElement('span');power.className='power-tag';power.dataset.power=p.id;power.textContent=roleFit(p)?'۱۰۰٪':'۵۰٪';if(!roleFit(p))power.classList.add('low');row.append(num,meta,select,power);root.append(row)})}
function refreshSquadPower(){players.filter(p=>p.team===0).forEach(p=>{const el=document.querySelector('[data-power="'+p.id+'"]');if(el){el.textContent=roleFit(p)?'۱۰۰٪':'۵۰٪';el.classList.toggle('low',!roleFit(p))}})}
function roleFit(p){if(p.role==='GK')return p.team===0?p.x<145:p.x>855;const progress=p.team===0?p.x/W:(W-p.x)/W;const ranges={DEF:[0.05,0.43],MID:[0.25,0.76],ATT:[0.57,0.96]};const [lo,hi]=ranges[p.role];return progress>=lo&&progress<=hi;}
function effective(p,attribute){return p[attribute]*(roleFit(p)?1:.5)}
function teamAnalysis(team){const squad=players.filter(p=>p.team===team&&p.role!=='GK');const counts={DEF:0,MID:0,ATT:0};squad.forEach(p=>{const progress=team===0?p.homeX/W:(W-p.homeX)/W;if(progress<.38)counts.DEF++;else if(progress<.68)counts.MID++;else counts.ATT++});const out=squad.filter(p=>!roleFit(p)).length;const total=squad.length;let issues=[];if(counts.DEF<2)issues.push('تعداد مدافعان در عقب زمین کم است؛ فضای پشت خط دفاع آسیب‌پذیر می‌شود.');if(counts.DEF>6)issues.push('تراکم بیش از حد در دفاع؛ تیم نفرات کافی برای حمایت از حمله ندارد.');if(counts.MID<2)issues.push('میانه میدان خالی است و ارتباط دفاع و حمله ضعیف می‌شود.');if(counts.ATT<1)issues.push('تهدید هجومی کم است و تیم سخت موقعیت گل می‌سازد.');if(counts.ATT>4)issues.push('بازیکنان زیادی جلو هستند؛ ضدحمله و فضای پشت آن‌ها خطرناک است.');if(out)issues.push(`${out} بازیکن خارج از محدوده پست تخصصی خود قرار دارد و قدرت مؤثرشان نصف است.`);if(!issues.length)issues.push('توزیع بازیکنان بین خطوط نسبتاً متعادل است.');return{counts,out,issues,score:counts.DEF>=2&&counts.DEF<=5&&counts.MID>=2&&counts.ATT>=1&&counts.ATT<=4?1:0};}
function analyzeBoth(){const analyses=[teamAnalysis(0),teamAnalysis(1)];[0,1].forEach(team=>{const own=analyses[team],opponent=analyses[1-team];aiReports[team]=own.issues;teamTactics[team]=opponent.counts.ATT>4?'defend':opponent.counts.DEF>6?'attack':opponent.counts.MID<2?'press':own.counts.DEF<2?'defend':'balanced';});}
function publishAnalysis(){analyzeBoth();const home=teamAnalysis(0);log('تحلیل هوش مصنوعی',`فوتبالینو: دفاع ${home.counts.DEF}، هافبک ${home.counts.MID}، حمله ${home.counts.ATT}. ${home.issues[0]}`);const away=teamAnalysis(1);log('تحلیل حریف',`یونایتد: دفاع ${away.counts.DEF}، هافبک ${away.counts.MID}، حمله ${away.counts.ATT}. ${away.issues[0]}`);}
const ball={x:W/2,y:H/2,vx:0,vy:0,owner:-1,target:-1};
let eventTimer=0,half=1,matchEnded=false;
const rand=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const teamOf=p=>p.team===0?0:1;
function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.floor(r.width*d));canvas.height=Math.max(1,Math.floor(r.height*d));ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);draw()}
function log(title,detail){const p=document.createElement('p');p.className='event';const b=document.createElement('b');b.textContent=title;p.append(b,document.createTextNode(detail));$('events').prepend(p);while($('events').children.length>18)$('events').lastElementChild.remove()}
function clock(){let m=Math.min(90,Math.floor(elapsed)),s=Math.floor((elapsed%1)*60);$('clock').textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')}
function formationTarget(p){let dir=p.team===0?1:-1,progress=(ball.x-W/2)*dir/500;const activeTactic=p.team===0?tactic:teamTactics[1];let shift=activeTactic==='attack'?65:activeTactic==='defend'?-65:activeTactic==='press'?35:0;let bx=p.homeX+dir*clamp(progress*75,-45,75)+shift;let by=p.homeY+(ball.y-H/2)*.13;if(p.role==='GK'){bx=p.team===0?58:942;by=clamp(ball.y,190,335)}return{x:clamp(bx,35,965),y:clamp(by,35,490)}}
function nearestOpponent(p){let list=players.filter(x=>x.team!==p.team);return list.reduce((best,x)=>Math.hypot(x.x-p.x,x.y-p.y)<Math.hypot(best.x-p.x,best.y-p.y)?x:best,list[0])}
function giveBall(p){players.forEach(x=>x.hasBall=false);p.hasBall=true;ball.owner=p.id;ball.target=-1;ball.x=p.x;ball.y=p.y;ball.vx=ball.vy=0}
function nearestTeammate(p,forwardOnly=false){let dir=p.team===0?1:-1;return players.filter(x=>x.team===p.team&&x.id!==p.id&&x.role!=='GK'&&(!forwardOnly||(x.x-p.x)*dir>5)).sort((a,b)=>{let sa=Math.hypot(a.x-p.x,a.y-p.y)-((a.x-p.x)*dir)*.18;let sb=Math.hypot(b.x-p.x,b.y-p.y)-((b.x-p.x)*dir)*.18;return sa-sb})}
function passTo(p,receiver){if(!receiver)return;emitVisual('pass',p,receiver);let dx=receiver.x-p.x,dy=receiver.y-p.y,d=Math.hypot(dx,dy);stats.passes[p.team]++;ball.owner=-1;ball.target=receiver.id;players.forEach(x=>x.hasBall=false);ball.x=p.x;ball.y=p.y;ball.vx=dx/d*340;ball.vy=dy/d*340;log('پاس',`بازیکن شماره ${p.number} پاس می‌دهد.`)}
function shoot(p){emitVisual('shot',p);let team=p.team,goalX=team===0?1000:0,dx=goalX-p.x,dy=H/2-p.y,d=Math.hypot(dx,dy);stats.shots[team]++;if(Math.abs((p.y+(H/2-p.y)*Math.min(1,(team===0?W-p.x:p.x)/Math.max(1,Math.abs(goalX-p.x))))-H/2)<58)stats.target[team]++;ball.owner=-1;ball.target=-1;players.forEach(x=>x.hasBall=false);ball.x=p.x;ball.y=p.y;let accuracy=clamp((1-d/1050)*p.shooting,.2,.9);ball.vx=dx/d*rand(440,560);ball.vy=(dy/d*rand(440,560))+rand(-1,1)*(1-accuracy)*165;log('شوت',`شماره ${p.number} شوت می‌زند!`)}
function crossBall(p,receiver){if(!receiver)return;emitVisual('longpass',p,receiver);let dx=receiver.x-p.x,dy=receiver.y-p.y,d=Math.hypot(dx,dy);ball.owner=-1;ball.target=receiver.id;players.forEach(x=>x.hasBall=false);ball.x=p.x;ball.y=p.y;ball.vx=dx/d*rand(270,360);ball.vy=dy/d*rand(270,360);log('سانتر',`شماره ${p.number} توپ را به محوطه ارسال می‌کند.`)}
function keeperSave(){let keeper=players.find(x=>x.team===(ball.x<W/2?0:1)&&x.role==='GK');if(!keeper)return false;let goalX=keeper.team===0?30:970;if(Math.abs(ball.x-goalX)<48&&ball.y>175&&ball.y<350&&Math.random()<keeper.keeper*.78){emitVisual('save',keeper);stats.saves[keeper.team]++;giveBall(keeper);log('مهار دروازه‌بان',`دروازه‌بان شماره ۱ با واکنشی عالی توپ را مهار کرد.`);return true}return false}
function decide(){if(ball.owner<0)return;let p=players[ball.owner],opp=nearestOpponent(p),distance=Math.hypot(opp.x-p.x,opp.y-p.y),goalDist=p.team===0?W-p.x:p.x;let options=nearestTeammate(p,true);let forward=options[0];if(goalDist<260&&Math.abs(p.y-H/2)<190&&Math.random()<effective(p,'shooting')*.72){shoot(p);return}if(goalDist<380&&Math.abs(p.y-H/2)>145&&Math.random()<.42&&forward){crossBall(p,forward);return}if(distance<65&&forward&&Math.random()<effective(p,'passing')*.78){passTo(p,forward);return}if(Math.random()<.17&&forward){passTo(p,forward);return}let dir=p.team===0?1:-1;p.x=clamp(p.x+dir*rand(20,65)*effective(p,'dribbling'),35,965);p.y=clamp(p.y+rand(-35,35)*effective(p,'dribbling'),35,490);ball.x=p.x;ball.y=p.y}
function resolveBall(){if(ball.owner>=0){let p=players[ball.owner];ball.x=p.x+ (p.team===0?13:-13);ball.y=p.y+4;let opp=players.filter(x=>x.team!==p.team).sort((a,b)=>Math.hypot(a.x-ball.x,a.y-ball.y)-Math.hypot(b.x-ball.x,b.y-ball.y))[0];if(opp&&Math.hypot(opp.x-ball.x,opp.y-ball.y)<16&&Math.random()<(.08+.18*effective(opp,'defending'))){emitVisual('tackle',opp,p);stats.interceptions[opp.team]++;giveBall(opp);log('توپ‌گیری',`شماره ${opp.number} توپ را تصاحب کرد.`)}}else{ball.x+=ball.vx/60*speed;ball.y+=ball.vy/60*speed;ball.vx*=.991;ball.vy*=.991;if(ball.target>=0){let t=players[ball.target];if(t&&Math.hypot(t.x-ball.x,t.y-ball.y)<22){stats.completedPasses[t.team]++;giveBall(t);return}}if(ball.y<20||ball.y>H-20){ball.y=clamp(ball.y,20,H-20);ball.vy*=-.75}if(ball.x<10||ball.x>W-10){let attackingHome=ball.x>W/2;let scored=ball.y>GOAL_TOP&&ball.y<GOAL_BOTTOM;if(scored&&keeperSave()){return}if(scored){if(attackingHome){homeScore++;stats.goals[0]++;$('homeScore').textContent=homeScore}else{awayScore++;stats.goals[1]++;$('awayScore').textContent=awayScore}emitVisual('goal',players.filter(p=>p.team===(attackingHome?0:1)&&p.role!=='GK')[0]);log('⚽ گل!',attackingHome?'فوتبالینو گل زد!':'یونایتد گل زد!');$('pitchMessage').textContent='گل! بازیکنان به مرکز زمین برمی‌گردند';resetKickoff(attackingHome?1:0)}else{ball.x=clamp(ball.x,10,W-10);ball.vx*=-.7;log('اوت','توپ از خط طولی خارج شد.')}}if(Math.hypot(ball.vx,ball.vy)<18&&ball.owner<0){let p=players.reduce((a,b)=>Math.hypot(a.x-ball.x,a.y-ball.y)<Math.hypot(b.x-ball.x,b.y-ball.y)?a:b);giveBall(p)}}}
function resetKickoff(team){resetPlayers();ball.x=W/2;ball.y=H/2;giveBall(players[team*11+6]);}
function update(dt){let gameDt=dt*speed;elapsed+=gameDt;clock();if(elapsed-lastAnalysis>12){lastAnalysis=elapsed;analyzeBoth();}if(elapsed>=90){elapsed=90;running=false;matchEnded=true;showMatchSummary();$('startBtn').disabled=false;$('pauseBtn').disabled=true;$('startBtn').textContent='↻ مسابقه جدید';$('pitchMessage').textContent='سوت پایان مسابقه';log('پایان','داور سوت پایان مسابقه را به صدا درآورد.');return}decision+=gameDt;eventTimer+=gameDt;players.forEach(p=>{if(p.id===ball.owner)return;let t=formationTarget(p);let d=Math.hypot(t.x-p.x,t.y-p.y);let max=(p.role==='DEF'?85:105)*p.speed*(roleFit(p)?1:.5)*clamp(p.stamina/100,.55,1)*dt*speed;p.x+=(t.x-p.x)/Math.max(1,d)*Math.min(d,max);p.y+=(t.y-p.y)/Math.max(1,d)*Math.min(d,max);p.stamina=Math.max(45,p.stamina-dt*.025)});if(ball.owner<0){let chaser=players.reduce((a,b)=>Math.hypot(a.x-ball.x,a.y-ball.y)<Math.hypot(b.x-ball.x,b.y-ball.y)?a:b);chaser.x+=(ball.x-chaser.x)*Math.min(1,dt*2.7);chaser.y+=(ball.y-chaser.y)*Math.min(1,dt*2.7);if(Math.hypot(chaser.x-ball.x,chaser.y-ball.y)<18&&Math.hypot(ball.vx,ball.vy)<240)giveBall(chaser)}resolveBall();if(decision>.8){decision=0;decide()}if(ball.owner>=0)stats.possession[players[ball.owner].team]+=gameDt;if(eventTimer>14){eventTimer=0;}}
function draw(){
  window.__FOOTBALLINO_STATE__={event:visualEvent,players:players.map(p=>({id:p.id,team:p.team,x:p.x,y:p.y,number:p.number,role:p.role})),ball:{x:ball.x,y:ball.y,owner:ball.owner},running};
  ctx.clearRect(0,0,W,H);
  // Rich broadcast-style pitch surface
  const turf=ctx.createLinearGradient(0,0,0,H);turf.addColorStop(0,'#278b56');turf.addColorStop(.5,'#197346');turf.addColorStop(1,'#12623e');
  ctx.fillStyle=turf;ctx.fillRect(0,0,W,H);
  for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#ffffff0a':'#001d1010';ctx.fillRect(i*100,0,100,H)}
  // Fine mowing texture
  ctx.save();ctx.globalAlpha=.12;ctx.strokeStyle='#d9ffe5';ctx.lineWidth=1;
  for(let y=8;y<H;y+=13){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}ctx.restore();
  // Pitch border and markings
  ctx.save();ctx.strokeStyle='#f3fff2';ctx.lineWidth=3;ctx.shadowColor='#001b0d';ctx.shadowBlur=3;
  ctx.strokeRect(18,18,W-36,H-36);ctx.beginPath();ctx.moveTo(W/2,18);ctx.lineTo(W/2,H-18);ctx.stroke();
  ctx.beginPath();ctx.arc(W/2,H/2,78,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#f6fff4';ctx.beginPath();ctx.arc(W/2,H/2,4,0,Math.PI*2);ctx.fill();
  // Penalty areas, six-yard boxes and penalty spots
  [[18,true],[W-18,false]].forEach(([x,left])=>{ctx.strokeRect(left?18:W-145,H/2-105,127,210);ctx.strokeRect(left?18:W-70,H/2-52,52,104);ctx.fillStyle='#f5fff3';ctx.beginPath();ctx.arc(left?112:888,H/2,3,0,Math.PI*2);ctx.fill()});
  // Goal frames and net mesh
  [[0,H/2-51],[W-0,H/2-51]].forEach(([x,y],i)=>{const gx=i===0?0:W-0;ctx.fillStyle='#dce8e2';ctx.fillRect(gx-((i===0)?0:0),y, i===0?18:0,102);ctx.strokeStyle='#eaf4ed';ctx.lineWidth=2;ctx.strokeRect(i===0?2:W-18,y,16,102);ctx.strokeStyle='#ffffff70';ctx.lineWidth=1;for(let yy=y+10;yy<y+102;yy+=12){ctx.beginPath();ctx.moveTo(i===0?2:W-18,yy);ctx.lineTo(i===0?18:W-2,yy);ctx.stroke()}})
  ctx.restore();
  // Soft light falloff at pitch edges
  const vignette=ctx.createRadialGradient(W/2,H/2,120,W/2,H/2,620);vignette.addColorStop(.55,'#00170a00');vignette.addColorStop(1,'#00170a38');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
  // Players: shadow, legs, shorts, shirt, sleeves, head and shirt number
  players.forEach(p=>{
    const home=p.team===0,main=home?'#f4f8ff':'#f34d61',dark=home?'#24518b':'#791f36',trim=home?'#9cc7ff':'#ffb0b9';
    ctx.save();ctx.translate(p.x,p.y);
    ctx.fillStyle='#00170b66';ctx.beginPath();ctx.ellipse(2,10,15,7,0,0,Math.PI*2);ctx.fill();
    // legs
    ctx.strokeStyle=home?'#c9d8ed':'#e6a3a9';ctx.lineWidth=4;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(-4,5);ctx.lineTo(-6,13);ctx.moveTo(4,5);ctx.lineTo(7,13);ctx.stroke();
    // shirt body
    ctx.fillStyle=dark;ctx.beginPath();ctx.moveTo(-9,-7);ctx.lineTo(-13,-3);ctx.lineTo(-10,5);ctx.lineTo(10,5);ctx.lineTo(13,-3);ctx.lineTo(9,-7);ctx.lineTo(5,-10);ctx.lineTo(-5,-10);ctx.closePath();ctx.fill();
    ctx.fillStyle=main;ctx.beginPath();ctx.moveTo(-7,-8);ctx.lineTo(7,-8);ctx.lineTo(9,3);ctx.lineTo(-9,3);ctx.closePath();ctx.fill();
    ctx.strokeStyle=trim;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-8,-5);ctx.lineTo(-11,1);ctx.moveTo(8,-5);ctx.lineTo(11,1);ctx.stroke();
    // collar and head
    ctx.fillStyle=trim;ctx.beginPath();ctx.arc(0,-11,3.2,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#e7b995';ctx.beginPath();ctx.arc(0,-17,5.5,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#26313b';ctx.beginPath();ctx.arc(0,-19,5.2,Math.PI,Math.PI*2);ctx.fill();
    // number plate
    ctx.fillStyle='#ffffff';ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(p.number),0,-2);
    if(p.id===ball.owner){ctx.strokeStyle='#ffe58a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-4,18,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ffe58a';ctx.beginPath();ctx.moveTo(0,-28);ctx.lineTo(-5,-35);ctx.lineTo(5,-35);ctx.closePath();ctx.fill()}
    if(p.team===0&&dragging===p){ctx.strokeStyle='#75f0bd';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.beginPath();ctx.arc(0,-4,22,0,Math.PI*2);ctx.stroke();ctx.setLineDash([])}
    ctx.restore();
  });
  // Ball with highlight and panel seams
  ctx.save();ctx.translate(ball.x,ball.y);ctx.fillStyle='#00150b88';ctx.beginPath();ctx.ellipse(2,8,9,4,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff5d8';ctx.strokeStyle='#27332d';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#27332d';ctx.beginPath();ctx.arc(0,0,2.4,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(-4,-3,1.3,0,Math.PI*2);ctx.arc(4,3,1.3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#ffffffaa';ctx.beginPath();ctx.arc(-2,-3,1.8,0,Math.PI*2);ctx.fill();ctx.restore();
}
function showMatchSummary(){if(matchSummaryShown)return;matchSummaryShown=true;const h=teamAnalysis(0),a=teamAnalysis(1);let reasons=[];if(homeScore>awayScore)reasons.push('فوتبالینو به دلیل استفاده بهتر از موقعیت‌ها و عملکرد مؤثرتر در حمله برنده شد.');else if(awayScore>homeScore)reasons.push('حریف از ضعف‌های ساختاری فوتبالینو بهتر استفاده کرد و گل‌های بیشتری ساخت.');else reasons.push('دو تیم از نظر گل‌زنی برابر بودند و برتری قاطعی ایجاد نشد.');if(h.out)reasons.push(`${h.out} بازیکن فوتبالینو خارج از پست تخصصی بازی کرد و با نصف قدرت مؤثر شد.`);if(h.counts.DEF<2)reasons.push('کمبود مدافع، فضای خطرناک پشت خط دفاع ایجاد کرد.');if(h.counts.ATT<1)reasons.push('کمبود مهاجم باعث کاهش تهدید در یک‌سوم هجومی شد.');if(a.out)reasons.push(`در تیم حریف ${a.out} بازیکن خارج از پست تخصصی بود.`);const pct=stats.possession.reduce((s,n)=>s+n,0)||1;const homePoss=Math.round(stats.possession[0]/pct*100);const awayPoss=100-homePoss;reasons.push(`آمار واقعی ثبت‌شده: مالکیت ${homePoss}٪ به ${awayPoss}٪، شوت ${stats.shots[0]} به ${stats.shots[1]}، شوت در چارچوب ${stats.target[0]} به ${stats.target[1]}، پاس موفق ${stats.completedPasses[0]} از ${stats.passes[0]} در برابر ${stats.completedPasses[1]} از ${stats.passes[1]}، توپ‌گیری ${stats.interceptions[0]} به ${stats.interceptions[1]} و مهار دروازه‌بان ${stats.saves[0]} به ${stats.saves[1]}.`);log('گزارش فنی نهایی',reasons.join(' '));$('pitchMessage').textContent='پایان مسابقه · گزارش فنی در بخش اتفاقات';}
function loop(t){if(!running)return;let dt=Math.min((t-last)/1000,.05);last=t;update(dt);draw();if(running)raf=requestAnimationFrame(loop)}
function start(){if(running)return;if(matchEnded){elapsed=0;homeScore=awayScore=0;matchEnded=false;matchSummaryShown=false;lastAnalysis=0;stats={shots:[0,0],target:[0,0],passes:[0,0],completedPasses:[0,0],possession:[0,0],fouls:[0,0],interceptions:[0,0],goals:[0,0],saves:[0,0]};$('homeScore').textContent=$('awayScore').textContent='0';$('clock').textContent='00:00';eventsEl.innerHTML='';resetPlayers();resetKickoff(0);$('startBtn').textContent='▶ شروع مسابقه'}running=true;last=performance.now();$('startBtn').disabled=true;$('pauseBtn').disabled=false;$('pitchMessage').textContent='مسابقه در جریان است';if(elapsed===0&&!eventsEl.querySelector('.event')){resetKickoff(0);publishAnalysis();log('شروع','سوت آغاز مسابقه به صدا درآمد.')}raf=requestAnimationFrame(loop)}
$('startBtn').addEventListener('click',start);$('pauseBtn').addEventListener('click',()=>{running=false;cancelAnimationFrame(raf);$('startBtn').disabled=false;$('pauseBtn').disabled=true;$('pitchMessage').textContent='مسابقه متوقف شد'});
document.querySelectorAll('[data-speed]').forEach(b=>b.addEventListener('click',()=>{speed=Number(b.dataset.speed);document.querySelectorAll('[data-speed]').forEach(x=>x.classList.toggle('selected',x===b))}));
const tacticText={balanced:'تعادل بین خطوط تیم حفظ می‌شود.',attack:'خط دفاع و هافبک‌ها جلوتر می‌آیند.',defend:'تیم عقب‌تر می‌نشیند و فضاها را می‌بندد.',press:'بازیکنان برای تصاحب سریع توپ جلو می‌کشند.'};
document.querySelectorAll('[data-tactic]').forEach(b=>b.addEventListener('click',()=>{tactic=b.dataset.tactic;document.querySelectorAll('[data-tactic]').forEach(x=>x.classList.toggle('selected',x===b));$('tacticHint').textContent=tacticText[tactic];log('تاکتیک',tacticText[tactic])}));
resetPlayers();giveBall(players[6]);renderSquad();
let dragging=null;
function canvasPoint(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H}}
canvas.addEventListener('pointerdown',e=>{const q=canvasPoint(e);const p=players.filter(x=>x.team===0).sort((a,b)=>Math.hypot(a.x-q.x,a.y-q.y)-Math.hypot(b.x-q.x,b.y-q.y))[0];if(p&&Math.hypot(p.x-q.x,p.y-q.y)<28){dragging=p;canvas.setPointerCapture(e.pointerId);e.preventDefault()}});
canvas.addEventListener('pointermove',e=>{if(!dragging)return;const q=canvasPoint(e);dragging.x=dragging.homeX=clamp(q.x,25,975);dragging.y=dragging.homeY=clamp(q.y,25,500);saveFormation();draw()});
canvas.addEventListener('pointerup',()=>{if(dragging){saveFormation();dragging=null;refreshSquadPower();publishAnalysis()}});canvas.addEventListener('pointercancel',()=>dragging=null);canvas.style.touchAction='none';
window.addEventListener('resize',resize);resize();draw();
})();