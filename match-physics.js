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
        a.x-=nx*overlap;a.y-=ny*overlap;b.x+=nx*overlap;b.y+=ny*overlap;contacts++;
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
  root.FOOTBALLINO_PHYSICS=Object.freeze({integrateBall,separatePlayers,claimLooseBall,animationIntent,clamp});
})(typeof window!=='undefined'?window:globalThis);
