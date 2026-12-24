(() => {
  const canvas = document.getElementById('pitch');
  const ctx = canvas.getContext('2d');
  const homeScoreEl = document.getElementById('homeScore');
  const awayScoreEl = document.getElementById('awayScore');
  const clockEl = document.getElementById('clock');
  const messageEl = document.getElementById('pitchMessage');
  const eventsEl = document.getElementById('events');
  const startBtn = document.getElementById('startBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const W = 1000, H = 525;
  let running = false, elapsed = 0, speed = 1, tactic = 'balanced', last = 0, raf = 0;
  let homeScore = 0, awayScore = 0, lastEvent = -1;
  const ball = {x:W/2,y:H/2,vx:2.1,vy:1.1};
  const players = [];
  const homeSpots = [[120,262],[235,90],[235,205],[235,320],[235,435],[410,110],[410,225],[410,300],[410,415],[620,195],[620,330]];
  const awaySpots = [[880,262],[765,90],[765,205],[765,320],[765,435],[590,110],[590,225],[590,300],[590,415],[380,195],[380,330]];
  homeSpots.forEach((p,i)=>players.push({x:p[0],y:p[1],bx:p[0],by:p[1],home:true,n:i+1,phase:i}));
  awaySpots.forEach((p,i)=>players.push({x:p[0],y:p[1],bx:p[0],by:p[1],home:false,n:i+1,phase:i+13}));
  function resize(){const r=canvas.getBoundingClientRect();const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.floor(r.width*dpr));canvas.height=Math.max(1,Math.floor(r.height*dpr));ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);draw();}
  function field(){ctx.fillStyle='#267b4d';ctx.fillRect(0,0,W,H);for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#ffffff08':'#00000008';ctx.fillRect(i*100,0,100,H)}ctx.strokeStyle='#e7f4e8';ctx.lineWidth=3;ctx.strokeRect(18,18,W-36,H-36);ctx.beginPath();ctx.moveTo(W/2,18);ctx.lineTo(W/2,H-18);ctx.stroke();ctx.beginPath();ctx.arc(W/2,H/2,78,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#e7f4e8';ctx.beginPath();ctx.arc(W/2,H/2,4,0,Math.PI*2);ctx.fill();[18,W-18].forEach((x,i)=>{const left=i===0;ctx.strokeRect(left?18:W-145,H/2-105,127,210);ctx.strokeRect(left?18:W-70,H/2-52,52,104);ctx.beginPath();ctx.arc(left?145:W-145,H/2,3,0,Math.PI*2);ctx.fill()});}
  function draw(){ctx.clearRect(0,0,W,H);field();players.forEach(p=>{ctx.beginPath();ctx.fillStyle=p.home?'#eaf4ff':'#e75b65';ctx.arc(p.x,p.y,14,0,Math.PI*2);ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=p.home?'#2a5b93':'#752f3a';ctx.stroke();ctx.fillStyle=p.home?'#163d65':'#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.n,p.x,p.y)});ctx.beginPath();ctx.fillStyle='#f8f6df';ctx.shadowColor='#17251b';ctx.shadowBlur=8;ctx.arc(ball.x,ball.y,8,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#25302a';ctx.lineWidth=1;ctx.stroke();}
  function log(title,detail){const p=document.createElement('p');p.className='event';const b=document.createElement('b');b.textContent=title;p.append(b,document.createTextNode(detail));eventsEl.prepend(p);if(eventsEl.children.length>15)eventsEl.lastElementChild.remove();}
  function clock(){const m=Math.floor(elapsed/60),s=Math.floor(elapsed%60);clockEl.textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');}
  function goal(home){if(home)homeScore++;else awayScore++;homeScoreEl.textContent=homeScore;awayScoreEl.textContent=awayScore;log('⚽ گل!',home?'فوتبالینو به گل رسید.':'یونایتد گل زد.');messageEl.textContent='گل! بازی ادامه دارد';ball.x=W/2;ball.y=H/2;ball.vx=(Math.random()>.5?1:-1)*2.2;ball.vy=(Math.random()-.5)*2;}
  function update(dt){elapsed+=dt*speed;clock();const attackBoost=tactic==='attack'?1.45: tactic==='defend'?.72:tactic==='press'?1.18:1;players.forEach(p=>{const targetX=p.bx+(p.home?1:-1)*(ball.x-W/2)*.12*attackBoost;const targetY=p.by+(ball.y-H/2)*.12;const dx=targetX-p.x,dy=targetY-p.y;const d=Math.hypot(dx,dy)||1;p.x+=dx/d*Math.min(d,dt*38);p.y+=dy/d*Math.min(d,dt*38);});ball.x+=ball.vx*dt*speed*25;ball.y+=ball.vy*dt*speed*25;ball.vx*=Math.pow(.994,dt*60);ball.vy*=Math.pow(.994,dt*60);if(ball.y<27||ball.y>H-27)ball.vy*=-1;if(ball.x<24||ball.x>W-24){const home=ball.x>W/2;goal(home);return;}for(const p of players){const d=Math.hypot(ball.x-p.x,ball.y-p.y);if(d<20){const dir=p.home?1:-1;ball.vx=dir*(2.5+Math.random()*1.7);ball.vy=(ball.y-p.y)*.13+(Math.random()-.5)*2.4;break;}}if(elapsed-lastEvent>27&&elapsed>10){lastEvent=elapsed;const events=['یک پاس رو به جلو','توپ‌گیری در میانه میدان','ارسال از جناحین','شوت از پشت محوطه'];log('گزارش',events[Math.floor(Math.random()*events.length)]+' انجام شد.');}}
  function loop(t){if(!running)return;const dt=Math.min((t-last)/1000,.05);last=t;update(dt);draw();raf=requestAnimationFrame(loop);}
  startBtn.addEventListener('click',()=>{if(running)return;running=true;last=performance.now();startBtn.disabled=true;pauseBtn.disabled=false;messageEl.textContent='مسابقه در جریان است';if(!eventsEl.querySelector('.event'))log('شروع','سوت آغاز مسابقه به صدا درآمد.');raf=requestAnimationFrame(loop);});
  pauseBtn.addEventListener('click',()=>{running=false;cancelAnimationFrame(raf);startBtn.disabled=false;pauseBtn.disabled=true;messageEl.textContent='مسابقه متوقف شد';});
  document.querySelectorAll('[data-speed]').forEach(b=>b.addEventListener('click',()=>{speed=Number(b.dataset.speed);document.querySelectorAll('[data-speed]').forEach(x=>x.classList.toggle('selected',x===b));}));
  const tacticText={balanced:'تیم با حفظ تعادل بین حمله و دفاع بازی می‌کند.',attack:'بازیکنان جلوتر می‌روند و ریسک حمله بیشتر می‌شود.',defend:'تیم عقب‌تر می‌نشیند و تمرکز دفاعی افزایش می‌یابد.',press:'بازیکنان برای بازپس‌گیری سریع توپ فشار می‌آورند.'};
  document.querySelectorAll('[data-tactic]').forEach(b=>b.addEventListener('click',()=>{tactic=b.dataset.tactic;document.querySelectorAll('[data-tactic]').forEach(x=>x.classList.toggle('selected',x===b));document.getElementById('tacticHint').textContent=tacticText[tactic];log('تاکتیک',tacticText[tactic]);}));
  window.addEventListener('resize',resize);resize();
})();