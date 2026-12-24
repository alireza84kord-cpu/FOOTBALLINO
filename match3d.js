import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const wrap=document.querySelector('.pitch-wrap');
if(wrap){
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
  renderer.setSize(wrap.clientWidth,wrap.clientHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  renderer.domElement.id='pitch3d';wrap.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color('#10251d');scene.fog=new THREE.Fog('#10251d',42,85);
  const camera=new THREE.PerspectiveCamera(36,wrap.clientWidth/wrap.clientHeight,.1,120);
  camera.position.set(0,29,30);camera.lookAt(0,0,0);
  scene.add(new THREE.HemisphereLight('#d8efff','#183c2b',2.1));
  const sun=new THREE.DirectionalLight('#fff0d4',3.2);sun.position.set(-12,25,14);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-28;sun.shadow.camera.right=28;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;scene.add(sun);
  const mat=(color,rough=.8)=>new THREE.MeshStandardMaterial({color,roughness:rough});
  const turfA=mat('#277b43'),turfB=mat('#2c874a'),white=mat('#e9f4e9'),dark=mat('#12221b'),ballMat=mat('#fff5d8',.35);
  const field=new THREE.Group();scene.add(field);
  const ground=new THREE.Mesh(new THREE.BoxGeometry(42,.35,23),mat('#182c24'));ground.position.y=-.28;ground.receiveShadow=true;field.add(ground);
  for(let i=0;i<10;i++){const stripe=new THREE.Mesh(new THREE.BoxGeometry(4.18,.025,21.8),i%2?turfA:turfB);stripe.position.set(-18.9+i*4.2,-.08,0);stripe.receiveShadow=true;field.add(stripe)}
  function line(x1,z1,x2,z2){const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz);const o=new THREE.Mesh(new THREE.BoxGeometry(len,.035,.075),white);o.position.set((x1+x2)/2,.01,(z1+z2)/2);o.rotation.y=-Math.atan2(dz,dx);field.add(o)}
  function rect(x,z,w,d){line(x,z,x+w,z);line(x,z+d,x+w,z+d);line(x,z,x,z+d);line(x+w,z,x+w,z+d)}
  rect(-20,-10.5,40,21);line(0,-10.5,0,10.5);
  const circle=new THREE.Mesh(new THREE.TorusGeometry(3.1,.055,8,72),white);circle.rotation.x=Math.PI/2;circle.position.y=.04;field.add(circle);
  const spot=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.04,16),white);spot.position.y=.04;field.add(spot);
  rect(-20,-5.5,5.5,11);rect(14.5,-5.5,5.5,11);rect(-20,-2.2,2.2,4.4);rect(17.8,-2.2,2.2,4.4);
  function goal(x){const g=new THREE.Group();const post=mat('#f7f8f2',.28);for(const z of [-2.2,2.2]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,1.8,16),post);p.position.set(x,.9,z);p.castShadow=true;g.add(p)}const cross=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,4.4),post);cross.position.set(x,1.8,0);cross.castShadow=true;g.add(cross);const net=new THREE.Mesh(new THREE.BoxGeometry(.8,1.75,4.4),new THREE.MeshBasicMaterial({color:'#e6f4eb',wireframe:true,transparent:true,opacity:.28}));net.position.set(x+(x<0?-.4:.4),.9,0);g.add(net);scene.add(g)}
  goal(-20);goal(20);
  // Stadium apron, stands and floodlight ambience
  const apron=new THREE.Mesh(new THREE.BoxGeometry(48,.3,29),mat('#263b35'));apron.position.y=-.55;apron.receiveShadow=true;scene.add(apron);
  for(const z of [-15,15]){const stand=new THREE.Mesh(new THREE.BoxGeometry(48,2.5,3),mat('#344b55'));stand.position.set(0,.7,z);stand.castShadow=true;scene.add(stand);for(let n=0;n<32;n++){const seat=new THREE.Mesh(new THREE.BoxGeometry(.7,.5,.5),mat(n%3?'#7b3444':'#d9b36b'));seat.position.set(-22+n*1.4,2.1,z);scene.add(seat)}}
  // Instanced animated-looking crowd: thousands of tiny colored spectators, GPU batched.
  const crowdPalette=['#d84d63','#e8d8ae','#5e91b6','#d7e2e8','#d7a64e','#536d85','#6fb48a'];
  for(const side of [-1,1]){
    for(let row=0;row<4;row++){
      const crowdMat= new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1});
      const crowd=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.105,.22,2,5),crowdMat,160);
      const dummy=new THREE.Object3D();
      for(let n=0;n<160;n++){
        const x=-23+(n%40)*1.17+(Math.floor(n/40)%2)*.25;
        const z=side*(15.9+row*.72);
        dummy.position.set(x,2.15+row*.48,z);dummy.rotation.z=(n%5-2)*.06;dummy.scale.set(1,1+(n%4)*.12,1);dummy.updateMatrix();crowd.setMatrixAt(n,dummy.matrix);
        crowd.setColorAt(n,new THREE.Color(crowdPalette[(n*7+row*3)%crowdPalette.length]));
      }
      crowd.instanceMatrix.needsUpdate=true;crowd.castShadow=true;scene.add(crowd);
    }
  }
  // Stadium floodlight pylons and glowing lamp banks.
  const pylonMat=mat('#53636a',.55),lampMat=new THREE.MeshStandardMaterial({color:'#fff4d2',emissive:'#ffe4a3',emissiveIntensity:2.4});
  for(const x of [-22,22])for(const z of [-13.5,13.5]){
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,10,8),pylonMat);pole.position.set(x,4.7,z);pole.castShadow=true;scene.add(pole);
    const bank=new THREE.Mesh(new THREE.BoxGeometry(1.7,.45,.5),lampMat);bank.position.set(x,9.7,z);scene.add(bank);
    const glow=new THREE.PointLight('#ffe8b5',16,22,2);glow.position.set(x,9.3,z);scene.add(glow);
  }
  const players3d=[];
  const cameraTarget=new THREE.Vector3(0,0,0);
  function makePlayer(team,num){const group=new THREE.Group();const shirt=mat(team?'#c8324c':'#edf4ff',.55),shorts=mat(team?'#571d32':'#1c4777'),skin=mat('#c9916d'),sock=mat(team?'#c8324c':'#edf4ff');const limbGeo=new THREE.CapsuleGeometry(.12,.48,4,8);const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.55,5,12),shirt);torso.position.y=1.35;torso.castShadow=true;group.add(torso);
    // Fine shirt piping and team-specific vertical kit stripes.
    const stripeMat=mat(team?'#f4d7dc':'#8db6e8',.5);
    for(let k=-1;k<=1;k++){const stripe=new THREE.Mesh(new THREE.BoxGeometry(.055,.64,.018),stripeMat);stripe.position.set(k*.16,1.35,-.337);group.add(stripe)}
    const collar=new THREE.Mesh(new THREE.TorusGeometry(.115,.035,6,16),stripeMat);collar.position.set(0,1.65,0);collar.rotation.x=Math.PI/2;group.add(collar);
    const neck=new THREE.Mesh(new THREE.CylinderGeometry(.09,.1,.16,10),skin);neck.position.y=1.77;group.add(neck);const short=new THREE.Mesh(new THREE.CylinderGeometry(.28,.31,.35,12),shorts);short.position.y=.87;short.castShadow=true;group.add(short);const head=new THREE.Mesh(new THREE.SphereGeometry(.235,24,18),skin);head.position.y=1.98;head.castShadow=true;group.add(head);
    const hair=new THREE.Mesh(new THREE.SphereGeometry(.24,20,12,0,Math.PI*2,0,Math.PI*.52),mat(team?'#211d20':'#30251e'));hair.position.y=2.06;group.add(hair);
    const faceDark=mat('#29272a'),eyeWhite=mat('#f8f6ec'),eyeDark=mat('#25252a');
    for(const side of [-1,1]){const ear=new THREE.Mesh(new THREE.SphereGeometry(.052,10,8),skin);ear.position.set(side*.225,1.96,0);group.add(ear);const eye=new THREE.Mesh(new THREE.SphereGeometry(.027,10,8),eyeWhite);eye.position.set(side*.085,2.015,-.211);group.add(eye);const pupil=new THREE.Mesh(new THREE.SphereGeometry(.014,8,6),eyeDark);pupil.position.set(side*.085,2.015,-.234);group.add(pupil);const brow=new THREE.Mesh(new THREE.BoxGeometry(.07,.018,.018),faceDark);brow.position.set(side*.085,2.065,-.208);brow.rotation.z=side*.08;group.add(brow)}
    const nose=new THREE.Mesh(new THREE.ConeGeometry(.035,.09,8),skin);nose.rotation.x=-Math.PI/2;nose.position.set(0,1.97,-.238);group.add(nose);
    const mouth=new THREE.Mesh(new THREE.BoxGeometry(.065,.012,.012),faceDark);mouth.position.set(0,1.91,-.226);group.add(mouth);
    const limbs={arms:[],legs:[],boots:[]};for(const s of [-1,1]){const armPivot=new THREE.Group();armPivot.position.set(s*.43,1.58,0);group.add(armPivot);const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.48,5,10),shirt);arm.position.y=-.23;arm.castShadow=true;armPivot.add(arm);limbs.arms.push(armPivot);const upperLeg=new THREE.Group();upperLeg.position.set(s*.16,.78,0);group.add(upperLeg);const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.38,5,10),shorts);thigh.position.y=-.22;thigh.castShadow=true;upperLeg.add(thigh);const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.085,.35,5,10),sock);shin.position.y=-.54;shin.castShadow=true;upperLeg.add(shin);const boot=new THREE.Mesh(new THREE.BoxGeometry(.19,.12,.34),dark);boot.position.set(0,-.78,-.12);boot.castShadow=true;upperLeg.add(boot);limbs.legs.push(upperLeg);limbs.boots.push(boot)}group.userData.limbs=limbs;group.userData.torso=torso;
    const numberCanvas=document.createElement('canvas');numberCanvas.width=128;numberCanvas.height=128;const c=numberCanvas.getContext('2d');c.fillStyle=team?'#fff':'#17345a';c.font='bold 72px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(String(num),64,65);const tex=new THREE.CanvasTexture(numberCanvas);const badge=new THREE.Mesh(new THREE.PlaneGeometry(.32,.32),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide}));badge.position.set(0,1.35,-.345);group.add(badge);
    const shadow=new THREE.Mesh(new THREE.CircleGeometry(.43,20),new THREE.MeshBasicMaterial({color:'#07140d',transparent:true,opacity:.35}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;group.add(shadow);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.035,6,32),new THREE.MeshBasicMaterial({color:'#ffe27a'}));ring.rotation.x=Math.PI/2;ring.position.y=.04;ring.visible=false;group.add(ring);group.userData.ring=ring;scene.add(group);players3d.push(group);return group}
  for(let i=0;i<22;i++)makePlayer(i<11?0:1,i%11+1);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.23,24,16),ballMat);ball.position.y=.25;ball.castShadow=true;scene.add(ball);
  const ballShadow=new THREE.Mesh(new THREE.CircleGeometry(.29,24),new THREE.MeshBasicMaterial({color:'#000',transparent:true,opacity:.35}));ballShadow.rotation.x=-Math.PI/2;ballShadow.position.y=.02;scene.add(ballShadow);
  const clock=new THREE.Clock();let lastState=null,lastEventId=0,eventUntil=0,eventType='',eventPlayer=-1,eventTarget=-1,eventTeam=0;const ballVelocity=new THREE.Vector3();const cameraDesired=new THREE.Vector3();let cameraZoom=1,replayFrames=[],replayClip=[],preGoalFrames=[],replayIndex=0,replayPlaying=false,replayLast=0,goalReplayReady=false,pendingGoalReplay=false,goalReplayCaptureAt=0;const replayButton=document.getElementById('replayGoal3d'),replayLabel=document.getElementById('replayLabel');const zoomIn=document.getElementById('zoomIn3d'),zoomOut=document.getElementById('zoomOut3d');if(zoomIn)zoomIn.addEventListener('click',()=>cameraZoom=Math.max(.72,cameraZoom-.12));if(zoomOut)zoomOut.addEventListener('click',()=>cameraZoom=Math.min(1.55,cameraZoom+.12));if(replayButton)replayButton.addEventListener('click',()=>{if(replayClip.length>2){replayIndex=0;replayPlaying=true;if(replayLabel)replayLabel.classList.add('active')}});
  function animate(){requestAnimationFrame(animate);const t=clock.getElapsedTime();const state=window.__FOOTBALLINO_STATE__;if(state){lastState=state;if(state.event&&state.event.id!==lastEventId){lastEventId=state.event.id;eventType=state.event.type;eventPlayer=state.event.player;eventTarget=state.event.target;eventTeam=state.event.team;eventUntil=t+(eventType==='goal'?2.8:1.05);if(eventType==='goal'){preGoalFrames=replayFrames.slice(-45);pendingGoalReplay=true;goalReplayCaptureAt=t+1.25;goalReplayReady=false;if(replayButton)replayButton.disabled=true;}}for(const p of state.players){const o=players3d[p.id];if(!o)continue;const x=(p.x/1000-.5)*40,z=(p.y/525-.5)*21;o.position.x+=(x-o.position.x)*.22;o.position.z+=(z-o.position.z)*.22;const dx=x-o.position.x,dz=z-o.position.z;const moving=Math.min(1,Math.hypot(dx,dz)*3.2);o.rotation.y=Math.atan2(dx,dz)+(p.team?Math.PI:0);o.userData.ring.visible=state.ball.owner===p.id;const phase=t*11+p.id*.8;let swing=state.running?Math.sin(phase)*moving*.62:0;const limbs=o.userData.limbs;let kick=0;if((p.id===eventPlayer||(eventType==='goal'&&p.team===eventTeam))&&t<eventUntil){const q=1-(eventUntil-t)/1.05;if(eventType==='shot'||eventType==='pass'||eventType==='longpass')kick=Math.sin(Math.min(1,q*1.35)*Math.PI)*1.25;if(eventType==='tackle')o.rotation.z=Math.sin(q*Math.PI)*.42;if(eventType==='save')o.rotation.z=(p.team===0?1:-1)*Math.sin(q*Math.PI)*.85;if(eventType==='goal'){o.rotation.z=Math.sin(q*Math.PI*2)*.22;o.rotation.x=-.16;}if(eventType==='tackle')o.userData.torso.rotation.x=-.35*Math.sin(q*Math.PI);}limbs.legs[0].rotation.x=swing+kick;limbs.legs[1].rotation.x=-swing-kick*.35;limbs.arms[0].rotation.x=-swing*.65-(eventType==='goal'&&t<eventUntil?1.9:0);limbs.arms[1].rotation.x=swing*.65+(eventType==='goal'&&t<eventUntil?1.9:0);o.userData.torso.rotation.z=Math.sin(phase)*moving*.035;o.userData.torso.rotation.x=kick*.16;const bob=state.running?Math.abs(Math.sin(phase*2))*.055*moving:0;o.position.y=bob;}}
    if(lastState){if(!replayPlaying){replayFrames.push({players:lastState.players.map(p=>({...p})),ball:{...lastState.ball}});if(replayFrames.length>300)replayFrames.shift();if(pendingGoalReplay&&t>=goalReplayCaptureAt){replayClip=[...preGoalFrames,...replayFrames.slice(-45)];goalReplayReady=replayClip.length>20;pendingGoalReplay=false;if(replayButton)replayButton.disabled=!goalReplayReady;}}else if(performance.now()-replayLast>65){replayLast=performance.now();replayIndex++;if(replayIndex>=replayClip.length){replayPlaying=false;if(replayLabel)replayLabel.classList.remove('active');}else{const frame=replayClip[replayIndex];for(const p of frame.players){const o=players3d[p.id];if(o){const px=(p.x/1000-.5)*40,pz=(p.y/525-.5)*21;o.position.x=px;o.position.z=pz;}}lastState={...lastState,players:frame.players,ball:frame.ball};}}const x=(lastState.ball.x/1000-.5)*40,z=(lastState.ball.y/525-.5)*21;const previous=ball.position.clone();const eventProgress=Math.max(0,Math.min(1,1-(eventUntil-t)/(eventType==='goal'?2.8:1.05)));const arc=eventType==='shot'?1.35:eventType==='longpass'?2.1:eventType==='pass'?0.38:0;const targetY=.24+(t<eventUntil?Math.sin(eventProgress*Math.PI)*arc:0)+((eventType==='shot'&&t<eventUntil)?Math.abs(Math.sin(eventProgress*12))*.18:0);ball.position.lerp(new THREE.Vector3(x,targetY,z),.34);const travel=ball.position.clone().sub(previous);ball.rotation.x+=travel.z*2.8+.08;ball.rotation.z-=travel.x*2.8+.06;ballShadow.position.x=x;ballShadow.position.z=z;ballShadow.scale.setScalar(1+ball.position.y*.08);cameraTarget.set(x*.34,0,z*.3);cameraDesired.set(cameraTarget.x,(window.innerWidth<650?34:29)*cameraZoom,((window.innerWidth<650?37:30)+cameraTarget.z)*cameraZoom);camera.position.lerp(cameraDesired,.035);camera.lookAt(cameraTarget.x,0,cameraTarget.z);}
    renderer.render(scene,camera)}
  function resize(){const w=wrap.clientWidth,h=wrap.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=window.innerWidth<650?43:36;camera.updateProjectionMatrix()}
  if(typeof ResizeObserver!=='undefined'){new ResizeObserver(resize).observe(wrap)}else{window.addEventListener('resize',resize)}resize();animate();
}