import test from 'node:test';
import assert from 'node:assert/strict';
import '../match-physics.js';
const physics=globalThis.FOOTBALLINO_PHYSICS;
test('ball integration is frame-rate independent within tolerance',()=>{
 const a={x:100,y:100,vx:320,vy:45,spin:0},b={...a};
 for(let i=0;i<30;i++)physics.integrateBall(a,1/30,{width:1000,height:525});
 for(let i=0;i<60;i++)physics.integrateBall(b,1/60,{width:1000,height:525});
 assert.ok(Math.abs(a.x-b.x)<1.2);assert.ok(Math.abs(a.y-b.y)<1.2);
});
test('spin curves the ball and decays',()=>{
 const b={x:100,y:100,vx:250,vy:0,spin:1};
 physics.integrateBall(b,.05,{width:1000,height:525});
 assert.notEqual(b.vy,0);assert.ok(b.spin<1);
});
test('player separation prevents overlapping teammates and opponents',()=>{
 const p=[{x:100,y:100},{x:105,y:100},{x:400,y:400}];
 const n=physics.separatePlayers(p,{width:1000,height:525});
 assert.ok(n>0);assert.ok(Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)>=22.9);
});
test('player collision transfers normal momentum instead of allowing ghosting',()=>{
 const a={x:100,y:100,vx:60,vy:0},b={x:120,y:100,vx:-60,vy:0};
 physics.separatePlayers([a,b],{width:1000,height:525,restitution:.12});
 assert.ok(a.vx<b.vx,'the approaching players must exchange normal momentum');
 assert.ok(a.vx<60&&b.vx>-60,'collision must reduce the closing speed');
 assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=22.9,'collision must resolve body overlap');
});
test('loose ball can only be claimed inside radius and below speed threshold',()=>{
 const ball={x:10,y:10,vx:0,vy:0},p=[{id:1,x:15,y:10},{id:2,x:80,y:10}];
 assert.equal(physics.claimLooseBall(ball,p)?.id,1);
 ball.vx=500;assert.equal(physics.claimLooseBall(ball,p),null);
});
test('animation intent prioritizes match events over locomotion',()=>{
 const player={id:4,team:0,role:'ATT',vx:120,vy:0};
 assert.equal(physics.animationIntent({event:{player:4,type:'shot'},ball:{owner:4}},player),'shoot');
 assert.equal(physics.animationIntent({event:null,ball:{owner:4}},player),'dribble');
 assert.equal(physics.animationIntent({event:null,ball:{owner:-1}},player),'sprint');
});

test('22-player match roster remains inside the pitch after contact resolution',()=>{
 const players=Array.from({length:22},(_,i)=>({id:i,team:i<11?0:1,x:70+(i%11)*82,y:70+Math.floor(i/11)*300,red:false}));
 const contacts=physics.separatePlayers(players,{width:1000,height:525});
 assert.ok(contacts>=0);
 for(const p of players){assert.ok(p.x>=20&&p.x<=980);assert.ok(p.y>=20&&p.y<=505);}
});
test('goalkeeper reacts to a save event with a dive intent',()=>{
 const keeper={id:0,team:0,role:'GK',velocity:{x:0,y:0}};
 assert.equal(physics.animationIntent({event:{player:0,type:'save'},ball:{x:50,y:260,owner:-1}},keeper),'dive');
});

test('tactical positioning reacts to possession, role and selected tactic',()=>{
 const players=[
  {id:1,team:0,role:'ATT',homeX:620,homeY:190,x:620,y:190},
  {id:2,team:0,role:'DEF',homeX:230,homeY:190,x:230,y:190},
  {id:3,team:1,role:'MID',homeX:590,homeY:300,x:590,y:300},
  {id:4,team:1,role:'DEF',homeX:700,homeY:270,x:700,y:270},
  {id:5,team:1,role:'ATT',homeX:760,homeY:400,x:760,y:400}
 ];
 const ball={x:720,y:260,owner:1};
 const attack=physics.tacticalTarget(players[0],{players,ball,tactics:['attack','balanced']});
 const balanced=physics.tacticalTarget(players[2],{players,ball,tactics:['attack','balanced']});
 const press=physics.tacticalTarget(players[2],{players,ball,tactics:['attack','press']});
 assert.ok(attack.x>players[0].homeX,'attacker should offer forward support');
 assert.ok(Math.hypot(press.x-ball.x,press.y-ball.y)<Math.hypot(balanced.x-ball.x,balanced.y-ball.y),'press tactic should send the second closest defender toward the ball');
});
test('goalkeeper target tracks ball laterally but remains in the goal area',()=>{
 const keeper={id:0,team:0,role:'GK',homeX:58,homeY:262,x:58,y:262};
 const target=physics.tacticalTarget(keeper,{players:[keeper],ball:{x:820,y:410,owner:-1}},{width:1000,height:525});
 assert.ok(target.x<110);assert.ok(target.y>=525*.36&&target.y<=525*.64);
});
test('steering accelerates smoothly without teleporting and reaches a target',()=>{
 const p={x:100,y:100,vx:0,vy:0};
 const first=physics.steerPlayer(p,{x:300,y:100},1/60,{maxSpeed:110,acceleration:300});
 assert.ok(p.x>100&&p.x<110,'first frame must accelerate gradually');
 assert.ok(first>0&&first<110);
 for(let i=0;i<180;i++)physics.steerPlayer(p,{x:300,y:100},1/60,{maxSpeed:110,acceleration:300});
 assert.ok(Math.abs(p.x-300)<4,'player should settle near target');
 assert.ok(Math.abs(p.y-100)<1);
});
test('steering slows near target and responds to a changed tactical target',()=>{
 const p={x:100,y:100,vx:90,vy:0};
 physics.steerPlayer(p,{x:110,y:100},1/30,{maxSpeed:110,acceleration:300});
 assert.ok(p.x<115,'nearby target should not be overshot');
 const oldX=p.x;
 physics.steerPlayer(p,{x:oldX,y:180},1/30,{maxSpeed:110,acceleration:300});
 assert.ok(p.y>100,'player should turn toward the new target');
});
test('turning preserves momentum and changes velocity only within acceleration limits',()=>{
 const p={x:100,y:100,vx:90,vy:0};
 physics.steerPlayer(p,{x:100,y:180},1/30,{maxSpeed:110,acceleration:300});
 assert.ok(p.x>100,'player should retain forward momentum during the turn');
 assert.ok(p.y>100,'player should begin accelerating toward the new target');
 assert.ok(p.vx>0&&p.vy>0,'velocity should rotate gradually rather than snap');
 assert.ok(Math.hypot(p.vx-90,p.vy)<=10.01,'velocity change must respect acceleration * dt');
});
test('22-player tactical simulation stays finite and bounded for 10 simulated seconds',()=>{
 const players=Array.from({length:22},(_,i)=>({
  id:i,team:i<11?0:1,role:i%11===0?'GK':i%11<5?'DEF':i%11<9?'MID':'ATT',
  homeX:i<11?80+(i%11)*55:920-(i%11)*55,homeY:55+(i%5)*95,
  x:i<11?80+(i%11)*55:920-(i%11)*55,y:55+(i%5)*95,vx:0,vy:0,red:false,stamina:1
 }));
 const ball={x:500,y:262,vx:140,vy:-35,spin:.2,owner:-1};
 for(let frame=0;frame<600;frame++){
  const dt=1/60;
  physics.integrateBall(ball,dt,{width:1000,height:525});
  for(const p of players){
   const target=physics.tacticalTarget(p,{players,ball,tactics:['balanced','press']},{width:1000,height:525});
   physics.steerPlayer(p,target,dt,{maxSpeed:p.role==='DEF'?85:105,acceleration:300,stamina:1});
  }
  physics.separatePlayers(players,{width:1000,height:525});
  assert.ok(Number.isFinite(ball.x)&&Number.isFinite(ball.y)&&Number.isFinite(ball.vx)&&Number.isFinite(ball.vy));
  for(const p of players){
   assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.vx)&&Number.isFinite(p.vy));
   assert.ok(p.x>=20&&p.x<=980&&p.y>=20&&p.y<=505,'player escaped pitch bounds');
  }
 }
});
