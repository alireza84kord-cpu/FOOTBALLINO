/* Footballino deterministic 2D match physics shared with the 3D presentation layer.
 * Coordinates are pitch pixels; velocity is pixels/second. No DOM or renderer dependency.
 */
(function(root){
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function integrateBall(ball,dt,field={}){
    const width=field.width||1000,height=field.height||525;
    const drag=field.drag??.58,curve=field.curve??.025;
    let remaining=clamp(Number(dt)||0,0,.08),steps=Math.max(1,Math.ceil(remaining/(1/120))),h=remaining/steps;
    for(let i=0;i<steps;i++){
      const speed=Math.hypot(ball.vx||0,ball.vy||0);
      if(speed>.01&&ball.spin){
        const ax=-(ball.vy/speed)*ball.spin*curve*speed;
        const ay=(ball.vx/speed)*ball.spin*curve*speed;
        ball.vx+=ax*h;ball.vy+=ay*h;
        ball.spin*=Math.exp(-2.4*h);
      }
      ball.x+=(ball.vx||0)*h;ball.y+=(ball.vy||0)*h;
      const damping=Math.exp(-drag*h);
      ball.vx=(ball.vx||0)*damping;ball.vy=(ball.vy||0)*damping;
      if(Math.hypot(ball.vx,ball.vy)<4){ball.vx=0;ball.vy=0;ball.spin=0;}
    }
    // Keep a tiny tolerance outside the touchlines so the referee logic can award restarts.
    ball.x=clamp(ball.x,-24,width+24);ball.y=clamp(ball.y,-24,height+24);
    return ball;
  }
  function separatePlayers(players,field={}){
    const width=field.width||1000,height=field.height||525,radius=field.radius||11.5;
    let contacts=0;
    for(let pass=0;pass<2;pass++)for(let i=0;i<players.length;i++){
      const a=players[i];if(!a||a.red)continue;
      for(let j=i+1;j<players.length;j++){
        const b=players[j];if(!b||b.red)continue;
        let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
        if(d>=radius*2||d<.001)continue;
        const overlap=(radius*2-d)*.5, nx=dx/d,ny=dy/d;
        a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;
        // Equal-mass normal impulse prevents players from continuing to push through
        // each other. Only approaching bodies receive an impulse.
        const avx=Number(a.vx)||0,avy=Number(a.vy)||0,bvx=Number(b.vx)||0,bvy=Number(b.vy)||0;
        const relativeNormal=(bvx-avx)*nx+(bvy-avy)*ny;
        if(relativeNormal<0){
          const restitution=clamp(field.restitution??.12,0,.35);
          const impulse=-(1+restitution)*relativeNormal*.5;
          a.vx=avx-impulse*nx;a.vy=avy-impulse*ny;
          b.vx=bvx+impulse*nx;b.vy=bvy+impulse*ny;
        }
        contacts++;
      }
    }
    for(const p of players){if(!p||p.red)continue;p.x=clamp(p.x,20,width-20);p.y=clamp(p.y,20,height-20);}
    return contacts;
  }
  function claimLooseBall(ball,players,options={}){
    const radius=options.radius||15;
    let winner=null,best=radius;
    for(const p of players){if(!p||p.red)continue;const d=distance(p,ball);if(d<best){best=d;winner=p;}}
    if(!winner)return null;
    const speed=Math.hypot(ball.vx||0,ball.vy||0);
    if(speed>(options.maxSpeed||300))return null;
    return winner;
  }
  function tacticalTarget(player,state,field={}){
    const width=field.width||1000,height=field.height||525,dir=player.team===0?1:-1;
    const ball=state.ball||{x:width/2,y:height/2,owner:-1};
    const teammates=(state.players||[]).filter(p=>p.team===player.team&&!p.red&&p.id!==player.id);
    const opponents=(state.players||[]).filter(p=>p.team!==player.team&&!p.red);
    const possession=ball.owner>=0?(state.players||[]).find(p=>p.id===ball.owner)?.team:-1;
    const attacking=possession===player.team,defending=possession>=0&&!attacking;
    const progress=clamp((ball.x-width/2)*dir/(width*.5),-1,1);
    const tactic=state.tactics?.[player.team]||'balanced';
    const tacticalShift=tactic==='attack'?58:tactic==='defend'?-58:tactic==='press'?28:0;
    const homeX=Number.isFinite(player.homeX)?player.homeX:(player.team===0?width*.28:width*.72);
    const homeY=Number.isFinite(player.homeY)?player.homeY:height/2;
    if(player.role==='GK'){
      const gx=player.team===0?width*.058:width*.942;
      return {x:gx+clamp((ball.x-gx)*.10,-24,24),y:clamp(ball.y, height*.36,height*.64)};
    }
    const nearest=opponents.reduce((best,p)=>!best||distance(player,p)<distance(player,best)?p:best,null);
    const nearestMate=teammates.reduce((best,p)=>!best||distance(player,p)<distance(player,best)?p:best,null);
    let x=homeX+dir*clamp(progress*105,-58,105)+tacticalShift;
    let y=homeY+(ball.y-height/2)*.22;
    if(attacking){
      const lane=player.role==='ATT'?dir*58:player.role==='MID'?dir*12:-dir*22;
      x+=lane+dir*clamp((ball.x-homeX)*.12,-28,48);
      const widthOffset=(player.id%11-5)*10;
      y+=widthOffset*.34;
      if(player.role==='ATT'&&ball.x*dir>width*.55)x+=dir*28;
    }else if(defending){
      const compact=player.role==='DEF'?-.04:player.role==='MID'?.035:.09;
      x+=(ball.x-homeX)*compact;
      y+=(ball.y-homeY)*.12;
      const chasers=teammates.concat([player]).sort((a,b)=>distance(a,ball)-distance(b,ball));
      const pressingRank=chasers.findIndex(p=>p.id===player.id);
      if(tactic==='press'&&pressingRank<2||pressingRank===0){
        x=ball.x-dir*18;y=ball.y+(player.id%2?12:-12);
      }else if(nearestMate&&distance(player,nearestMate)<23){
        y+=player.y<=nearestMate.y?-17:17;
      }
    }else{
      x+=dir*clamp(progress*22,-18,28);
    }
    if(!attacking&&nearest&&distance(player,nearest)<34&&player.role==='DEF'){
      y+=(player.y<nearest.y?-1:1)*12;
    }
    return {x:clamp(x,28,width-28),y:clamp(y,28,height-28)};
  }
  function steerPlayer(player,target,dt,options={}){
    const h=clamp(Number(dt)||0,0,.08);
    if(h===0)return Math.hypot(Number(player.vx)||0,Number(player.vy)||0);
    const maxSpeed=(options.maxSpeed||105)*clamp(options.stamina??1,.35,1.05);
    const acceleration=Math.max(1,options.acceleration||300);
    const dx=target.x-player.x,dy=target.y-player.y,d=Math.hypot(dx,dy);
    const brakingSpeed=Math.sqrt(Math.max(0,2*acceleration*d));
    const desiredSpeed=Math.min(maxSpeed,brakingSpeed);
    const desiredX=d>.001?dx/d*desiredSpeed:0,desiredY=d>.001?dy/d*desiredSpeed:0;
    let vx=Number(player.vx)||0,vy=Number(player.vy)||0;
    // Acceleration is vector-limited: direction changes take time instead of
    // instantly rotating the player's world velocity toward the new target.
    const deltaX=desiredX-vx,deltaY=desiredY-vy,delta=Math.hypot(deltaX,deltaY);
    const maxDelta=acceleration*h;
    if(delta>maxDelta&&delta>0){vx+=deltaX/delta*maxDelta;vy+=deltaY/delta*maxDelta;}
    else{vx=desiredX;vy=desiredY;}
    const nextX=player.x+vx*h,nextY=player.y+vy*h;
    const remainingX=target.x-nextX,remainingY=target.y-nextY;
    if(d>.001&&dx*remainingX+dy*remainingY<=0){
      player.x=target.x;player.y=target.y;vx=0;vy=0;
    }else{
      player.x=nextX;player.y=nextY;
    }
    player.vx=vx;player.vy=vy;
    return Math.hypot(vx,vy);
  }
  function animationIntent(state,player){
    const event=state?.event;
    if(event&&event.player===player.id){
      const map={shot:'shoot',pass:'pass',longpass:'pass',tackle:'tackle',save:'dive',goal:'celebrat',dribble:'dribble',foul:'tackle',getup:'getup'};
      if(map[event.type])return map[event.type];
    }
    if(player.role==='GK'&&state?.ball?.owner<0&&Math.abs((state.ball?.x||0)-(player.team===0?30:970))<125)return 'ready';
    if(state?.ball?.owner===player.id)return 'dribble';
    const velocity=player.velocity||{x:player.vx||0,y:player.vy||0};
    const speed=Math.hypot(velocity.x||0,velocity.y||0);
    return speed>85?'sprint':speed>7?'run':'idle';
  }
  root.FOOTBALLINO_PHYSICS=Object.freeze({integrateBall,separatePlayers,claimLooseBall,tacticalTarget,steerPlayer,animationIntent,clamp});
})(typeof window!=='undefined'?window:globalThis);
