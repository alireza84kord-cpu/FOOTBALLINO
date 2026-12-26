import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/FBXLoader.js';

import { clone as cloneSkeleton } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/SkeletonUtils.js';

const wrap=document.querySelector('.pitch-wrap');
if(wrap){
  let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});}catch(error){wrap.classList.remove('pitch-3d');console.error('Footballino 3D unavailable; falling back to the 2D match canvas.',error);}if(renderer){
  const qualityPreset=window.FOOTBALLINO_QUALITY||((navigator.deviceMemory||4)<=4?'balanced':'high');const isMobile=/Android|iPhone|iPad/i.test(navigator.userAgent);const pixelCap=qualityPreset==='ultra'?2:qualityPreset==='high'?(isMobile?1.5:1.75):(isMobile?1.15:1.35);renderer.setPixelRatio(Math.min(devicePixelRatio,pixelCap));
  renderer.setSize(wrap.clientWidth,wrap.clientHeight);
  const shadowSize=isMobile?1024:qualityPreset==='ultra'?4096:qualityPreset==='high'?3072:1536;renderer.shadowMap.enabled=!isMobile&&qualityPreset!=='balanced';renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=true;renderer.shadowMap.needsUpdate=true;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=qualityPreset==='ultra'?1.12:qualityPreset==='high'?1.18:1.22;renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.useLegacyLights=false;renderer.physicallyCorrectLights=true;renderer.setClearColor('#101c2b',1);
  renderer.domElement.id='pitch3d';renderer.domElement.style.pointerEvents='none';wrap.appendChild(renderer.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color('#10251d');scene.fog=new THREE.Fog('#10251d',42,85);
  const camera=new THREE.PerspectiveCamera(qualityPreset==='ultra'?33:36,wrap.clientWidth/wrap.clientHeight,.1,150);
  camera.position.set(0,29,30);camera.lookAt(0,0,0);
  scene.add(new THREE.HemisphereLight('#c9e5ff','#183c2b',1.45));
  const sun=new THREE.DirectionalLight('#fff0d4',3.6);sun.position.set(-12,25,14);sun.castShadow=true;sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.camera.left=-28;sun.shadow.camera.right=28;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;sun.shadow.bias=-.00018;sun.shadow.normalBias=.025;scene.add(sun);
  const ambientFill=new THREE.AmbientLight('#a9c5d8',.28);scene.add(ambientFill);
  const fillLight=new THREE.DirectionalLight('#b7d8ff',1.05);fillLight.position.set(18,13,-16);scene.add(fillLight);
  const rimLight=new THREE.DirectionalLight('#fff0d6',.7);rimLight.position.set(0,12,24);scene.add(rimLight);
  const mat=(color,rough=.8,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
  function turfTexture(){const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1024;const ctx=canvas.getContext('2d');ctx.fillStyle='#267a40';ctx.fillRect(0,0,2048,1024);for(let i=0;i<125000;i++){const x=Math.random()*2048,y=Math.random()*1024,a=.025+Math.random()*.13;ctx.fillStyle=Math.random()>.5?'rgba(175,220,145,'+a+')':'rgba(4,38,19,'+a+')';ctx.fillRect(x,y,1+Math.random()*2,1+Math.random()*6)}for(let i=0;i<10;i++){ctx.fillStyle=i%2?'rgba(255,255,255,.025)':'rgba(0,0,0,.025)';ctx.fillRect(i*204.8,0,204.8,1024)}const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(2,1);tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;}const grassMap=turfTexture();
  const turfA=new THREE.MeshStandardMaterial({color:'#ffffff',map:grassMap,bumpMap:grassMap,bumpScale:.19,roughness:1,metalness:0}),turfB=new THREE.MeshStandardMaterial({color:'#e4f0e2',map:grassMap,bumpMap:grassMap,bumpScale:.19,roughness:1,metalness:0}),white=mat('#e9f4e9'),dark=mat('#12221b'),ballMat=new THREE.MeshStandardMaterial({color:'#f4f0e5',roughness:.3,metalness:.015});
  const field=new THREE.Group();scene.add(field);
  const ground=new THREE.Mesh(new THREE.BoxGeometry(42,.35,23),mat('#182c24'));ground.position.y=-.28;ground.receiveShadow=true;field.add(ground);
  for(let i=0;i<10;i++){const stripe=new THREE.Mesh(new THREE.BoxGeometry(4.18,.025,21.8),i%2?turfA:turfB);stripe.position.set(-18.9+i*4.2,-.08,0);stripe.receiveShadow=true;field.add(stripe)}
  // Instanced 3D grass blades: subtle turf geometry, budgeted for mobile GPUs.
  const bladeGeo=new THREE.ConeGeometry(.018,.105,3);bladeGeo.translate(0,.052,0);
  const bladeMat=new THREE.MeshStandardMaterial({color:'#78b96a',roughness:1,vertexColors:true});
  const grassCount=qualityPreset==='ultra'&&!isMobile?14500:qualityPreset==='high'&&!isMobile?7200:isMobile?1800:4200;const grassBlades=new THREE.InstancedMesh(bladeGeo,bladeMat,grassCount);
  const grassDummy=new THREE.Object3D(),grassColor=new THREE.Color();
  for(let i=0;i<grassCount;i++){const x=-19.7+Math.random()*39.4,z=-10.2+Math.random()*20.4;grassDummy.position.set(x,.015,z);grassDummy.rotation.y=Math.random()*Math.PI*2;const h=.55+Math.random()*.8;grassDummy.scale.set(.65+Math.random()*.7,h,.65+Math.random()*.7);grassDummy.updateMatrix();grassBlades.setMatrixAt(i,grassDummy.matrix);grassColor.setHSL(.29+Math.random()*.045,.34,.34+Math.random()*.13);grassBlades.setColorAt(i,grassColor);}
  grassBlades.instanceMatrix.needsUpdate=true;grassBlades.instanceColor.needsUpdate=true;field.add(grassBlades);
  function line(x1,z1,x2,z2){const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz);const o=new THREE.Mesh(new THREE.BoxGeometry(len,.035,.075),white);o.position.set((x1+x2)/2,.01,(z1+z2)/2);o.rotation.y=-Math.atan2(dz,dx);field.add(o)}
  function rect(x,z,w,d){line(x,z,x+w,z);line(x,z+d,x+w,z+d);line(x,z,x,z+d);line(x+w,z,x+w,z+d)}
  rect(-20,-10.5,40,21);line(0,-10.5,0,10.5);
  const circle=new THREE.Mesh(new THREE.TorusGeometry(3.1,.055,8,72),white);circle.rotation.x=Math.PI/2;circle.position.y=.04;field.add(circle);
  const spot=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.04,16),white);spot.position.y=.04;field.add(spot);
  rect(-20,-5.5,5.5,11);rect(14.5,-5.5,5.5,11);rect(-20,-2.2,2.2,4.4);rect(17.8,-2.2,2.2,4.4);
  function goal(x){const g=new THREE.Group();const post=mat('#f7f8f2',.28);for(const z of [-2.2,2.2]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,1.8,16),post);p.position.set(x,.9,z);p.castShadow=true;g.add(p)}const cross=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,4.4),post);cross.position.set(x,1.8,0);cross.castShadow=true;g.add(cross);const net=new THREE.Mesh(new THREE.BoxGeometry(.8,1.75,4.4),new THREE.MeshBasicMaterial({color:'#e6f4eb',wireframe:true,transparent:true,opacity:.28}));net.position.set(x+(x<0?-.4:.4),.9,0);g.add(net);scene.add(g)}
  goal(-20);goal(20);
  const goalNets=[];for(const x of [-20,20]){const net=new THREE.Mesh(new THREE.BoxGeometry(.8,1.72,4.35),new THREE.MeshStandardMaterial({color:'#e8f0ed',wireframe:true,transparent:true,opacity:.22}));net.position.set(x+(x<0?-.4:.4),.9,0);scene.add(net);goalNets.push(net)}
  // Asset credit: Football Stadium by vinish.dev, CC BY 4.0 — https://vinish.dev/free-3d-models/stadiums-and-arenas
  // Procedural fallback stands are hidden when the licensed full stadium loads.
  const legacyStadiumPieces=[];
  // Stadium apron, stands and floodlight ambience
  const apron=new THREE.Mesh(new THREE.BoxGeometry(48,.3,29),mat('#263b35'));apron.position.y=-.55;apron.receiveShadow=true;legacyStadiumPieces.push(apron);scene.add(apron);
  for(const z of [-1,1]){const stand=new THREE.Group();for(let tier=0;tier<5;tier++){const step=new THREE.Mesh(new THREE.BoxGeometry(49,1.05,1.15),mat(tier%2?'#263b4a':'#344b5b',.88));step.position.set(0,1.05+tier*.82,z*(15.1+tier*.72));step.castShadow=true;step.receiveShadow=true;stand.add(step);const seatGeo=new THREE.BoxGeometry(.48,.34,.42),seatMat=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.72});const seats=new THREE.InstancedMesh(seatGeo,seatMat,90);const d=new THREE.Object3D();for(let n=0;n<90;n++){d.position.set(-23+n*.52,1.72+tier*.82,z*(15.55+tier*.72));d.rotation.y=z<0?Math.PI:0;d.updateMatrix();seats.setMatrixAt(n,d.matrix);seats.setColorAt(n,new THREE.Color(['#d84d63','#e8d8ae','#5e91b6','#d7e2e8','#d7a64e','#536d85','#6fb48a'][(n*5+tier*2)%7]));}seats.instanceMatrix.needsUpdate=true;stand.add(seats)}legacyStadiumPieces.push(stand);scene.add(stand)}
  // Crowd is built once below with detailed heads, bodies and animated arms; avoid duplicate spectator meshes.
  // Cinematic stadium roof trusses and upper fascia.
  const roofMat=mat('#182936',.62,.28),roofGlow=new THREE.MeshStandardMaterial({color:'#b8d7e8',emissive:'#6fa8c8',emissiveIntensity:.42,metalness:.45,roughness:.36});
  for(const z of [-1,1]){const fascia=new THREE.Mesh(new THREE.BoxGeometry(49,.55,1.25),roofMat);fascia.position.set(0,7.3,z*19.1);legacyStadiumPieces.push(fascia);scene.add(fascia);const trim=new THREE.Mesh(new THREE.BoxGeometry(48,.08,.08),roofGlow);trim.position.set(0,7.02,z*18.45);legacyStadiumPieces.push(trim);scene.add(trim);for(let x=-22;x<=22;x+=4){const beam=new THREE.Mesh(new THREE.BoxGeometry(.12,3.8,.12),roofMat);beam.position.set(x,5.25,z*18.5);legacyStadiumPieces.push(beam);scene.add(beam)}}
  // Soft atmospheric stadium backdrop.
  const skyCanvas=document.createElement('canvas');skyCanvas.width=512;skyCanvas.height=256;const skyCtx=skyCanvas.getContext('2d');const skyGrad=skyCtx.createLinearGradient(0,0,0,256);skyGrad.addColorStop(0,'#071323');skyGrad.addColorStop(.58,'#263f55');skyGrad.addColorStop(1,'#647b80');skyCtx.fillStyle=skyGrad;skyCtx.fillRect(0,0,512,256);const skyTex=new THREE.CanvasTexture(skyCanvas);const sky=new THREE.Mesh(new THREE.SphereGeometry(95,32,20),new THREE.MeshBasicMaterial({map:skyTex,side:THREE.BackSide,fog:false}));scene.add(sky);
  // Stadium LED advertising ribbons with emissive panels.
  const ledMat=new THREE.MeshStandardMaterial({color:'#123d43',emissive:'#087e82',emissiveIntensity:1.15,roughness:.45,metalness:.18});
  for(const z of [-12.15,12.15]){const board=new THREE.Mesh(new THREE.BoxGeometry(43,.42,.18),ledMat);board.position.set(0,.35,z);scene.add(board);for(let n=0;n<18;n++){const panel=new THREE.Mesh(new THREE.BoxGeometry(2.1,.2,.025),new THREE.MeshBasicMaterial({color:n%3===0?'#f4d36c':'#d9f4ed'}));panel.position.set(-20.2+n*2.35,.35,z+(z<0?-.11:.11));scene.add(panel)}}
  // Stadium floodlight pylons and glowing lamp banks.
  const pylonMat=mat('#53636a',.55),lampMat=new THREE.MeshStandardMaterial({color:'#fff4d2',emissive:'#ffe4a3',emissiveIntensity:2.4});
  for(const x of [-22,22])for(const z of [-13.5,13.5]){
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,10,8),pylonMat);pole.position.set(x,4.7,z);pole.castShadow=true;legacyStadiumPieces.push(pole);scene.add(pole);
    const bank=new THREE.Mesh(new THREE.BoxGeometry(1.7,.45,.5),lampMat);bank.position.set(x,9.7,z);legacyStadiumPieces.push(bank);scene.add(bank);
    const glow=new THREE.PointLight('#ffe8b5',16,22,2);glow.position.set(x,9.3,z);legacyStadiumPieces.push(glow);scene.add(glow);
  }
  // Detailed spectator heads and raised arms, instanced to keep draw calls low on mobile.
  const spectatorHeadGeo=new THREE.SphereGeometry(.075,8,7),spectatorHeadMat=new THREE.MeshStandardMaterial({color:'#c99676',roughness:.88});
  const crowdPalette=['#d84d63','#e8d8ae','#5e91b6','#d7e2e8','#d7a64e','#536d85','#6fb48a','#6f4f91','#e07843'];
  const spectatorHeads=new THREE.InstancedMesh(spectatorHeadGeo,spectatorHeadMat,1280);
  const spectatorBodies=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.105,.22,2,6),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1}),1280);
  const armGeo=new THREE.CapsuleGeometry(.027,.16,2,5),armMat=new THREE.MeshStandardMaterial({color:'#d2a27e',roughness:.9});
  const spectatorArms=new THREE.InstancedMesh(armGeo,armMat,2560);
  const specD=new THREE.Object3D(),crowdDummy=new THREE.Object3D(),spectatorArmBase=[],spectatorBodyBase=[],spectatorHeadBase=[];let headIndex=0,armIndex=0;
  for(const side of [-1,1])for(let row=0;row<4;row++)for(let n=0;n<160;n++){
    const x=-23+(n%40)*1.17+(Math.floor(n/40)%2)*.25,z=side*(15.9+row*.72),y=2.15+row*.48;
    specD.position.set(x,y+.22,z);specD.scale.setScalar(1);specD.rotation.set(0,0,0);specD.updateMatrix();spectatorHeads.setMatrixAt(headIndex,specD.matrix);spectatorHeads.setColorAt(headIndex,new THREE.Color(['#e0b08b','#bd896c','#8f604c','#f0c7a2','#a87559'][(n*3+row)%5]));specD.position.set(x,y-.04,z);specD.scale.set(.9,1.35,.8);specD.updateMatrix();spectatorBodies.setMatrixAt(headIndex,specD.matrix);spectatorBodies.setColorAt(headIndex,new THREE.Color(crowdPalette[(n*7+row*3)%crowdPalette.length]));spectatorBodyBase.push({x,y:y-.04,z,phase:n*.29+row*.8,sy:1.35});spectatorHeadBase.push({x,y:y+.22,z,phase:n*.29+row*.8});headIndex++;
    for(const armSide of [-1,1]){const baseRot=armSide*(.35+((n+row)%5)*.12);specD.position.set(x+armSide*.105,y+.18,z);specD.rotation.set(0,0,baseRot);specD.scale.set(1,1,1);specD.updateMatrix();spectatorArms.setMatrixAt(armIndex++,specD.matrix);spectatorArmBase.push({x:x+armSide*.105,y:y+.18,z,rot:baseRot,phase:n*.31+row*.7+armSide});}
  }
  const savedFans=(()=>{try{return Math.max(0,Math.min(250000,Number(localStorage.getItem('footballino-home-fans-v1')||12000)))}catch{return 12000}})();const crowdLevel=(()=>{try{return Math.max(1,Math.min(9,Number(localStorage.getItem('footballino-home-stadium-v1')||1)))}catch{return 1}})();const crowdCapacity=[5000,9000,15000,22000,30000,38000,46000,56000,70000][crowdLevel-1];const attendance=Math.min(savedFans,crowdCapacity);const crowdFill=Math.min(1,attendance/Math.max(1,crowdCapacity));spectatorHeads.count=Math.round(headIndex*crowdFill);spectatorBodies.count=Math.round(headIndex*crowdFill);spectatorArms.count=Math.round(armIndex*crowdFill);window.FOOTBALLINO_CROWD={supporters:savedFans,attendance,capacity:crowdCapacity,fill:crowdFill};spectatorHeads.instanceMatrix.needsUpdate=true;spectatorBodies.instanceMatrix.needsUpdate=true;spectatorArms.instanceMatrix.needsUpdate=true;scene.add(spectatorHeads,spectatorBodies,spectatorArms);
  // Footballino nine-tier stadium progression. Each club's saved home ground is used whenever it hosts.
  const stadiumTierData=[
    {name:'زمین محلی',capacity:5000,bonus:2,scale:.82,asset:'assets/3d/stadium/tiers/footballino-stadium-small.glb',assetScale:22.5},
    {name:'ورزشگاه شهری',capacity:9000,bonus:4,scale:.88,asset:'assets/3d/stadium/footballino-stadium.glb',assetScale:23},
    {name:'ورزشگاه منطقه‌ای',capacity:15000,bonus:6,scale:.94,asset:'assets/3d/stadium/tiers/footballino-stadium-lowpoly.glb',assetScale:23},
    {name:'ورزشگاه استاندارد',capacity:22000,bonus:8,scale:1,asset:'assets/3d/stadium/tiers/footballino-stadium-soccer.glb',assetScale:23.5},
    {name:'ورزشگاه حرفه‌ای',capacity:30000,bonus:10,scale:1.04,asset:'assets/3d/stadium/footballino-club-ground-starter.glb',assetScale:.42},
    {name:'ورزشگاه بزرگ',capacity:38000,bonus:12,scale:1.08,asset:'assets/3d/stadium/tiers/footballino-stadium-dome.glb',assetScale:23},
    {name:'ورزشگاه ممتاز',capacity:46000,bonus:14,scale:1.12,procedural:true,style:'oval',assetScale:1},
    {name:'ورزشگاه بین‌المللی',capacity:56000,bonus:16,scale:1.16,asset:'assets/3d/stadium/footballino-stadium-detail.glb',assetScale:.23},
    {name:'ورزشگاه افسانه‌ای',capacity:70000,bonus:18,scale:1.2,procedural:true,assetScale:1}
  ];
  let homeStadiumLevel=1;try{homeStadiumLevel=Math.max(1,Math.min(9,Number(localStorage.getItem('footballino-home-stadium-v1')||1)))}catch{}
  let homeStadium=stadiumTierData[homeStadiumLevel-1],stadiumBowl=null;window.FOOTBALLINO_HOME_STADIUM={level:homeStadiumLevel,...homeStadium};
  // Scale architectural dressing and home-crowd density by the selected ground tier.
  legacyStadiumPieces.forEach((piece,i)=>{if(piece&&piece.isGroup)piece.scale.set(1,1+homeStadiumLevel*.035,1+homeStadiumLevel*.018)});
  const crowdTierTint=new THREE.Color().setHSL(.34+homeStadiumLevel*.004,.42,.42);
  spectatorBodies.material.color.lerp(crowdTierTint,.12);
  window.dispatchEvent(new CustomEvent('footballino:home-stadium-ready',{detail:window.FOOTBALLINO_HOME_STADIUM}));
  window.addEventListener('footballino:home-fans-change',event=>{const fans=Math.max(0,Number(event.detail?.fans)||0),attendance=Math.min(fans,homeStadium.capacity),fill=Math.min(1,attendance/Math.max(1,homeStadium.capacity));spectatorHeads.count=Math.round(headIndex*fill);spectatorBodies.count=Math.round(headIndex*fill);spectatorArms.count=Math.round(armIndex*fill);spectatorHeads.instanceMatrix.needsUpdate=true;spectatorBodies.instanceMatrix.needsUpdate=true;spectatorArms.instanceMatrix.needsUpdate=true;window.FOOTBALLINO_CROWD={supporters:fans,attendance,capacity:homeStadium.capacity,fill};});
   window.addEventListener('footballino:home-stadium-change',event=>{const level=Math.max(1,Math.min(9,Math.floor(Number(event.detail?.level)||1)));homeStadiumLevel=level;homeStadium=stadiumTierData[level-1];window.FOOTBALLINO_HOME_STADIUM={level,...homeStadium};legacyStadiumPieces.forEach(piece=>{if(piece?.isGroup)piece.scale.set(1,1+level*.035,1+level*.018)});loadStadiumTier(level);const fans=Math.max(0,Math.min(250000,Number(localStorage.getItem('footballino-home-fans-v1')||12000))),attendance=Math.min(fans,homeStadium.capacity),fill=Math.min(1,attendance/Math.max(1,homeStadium.capacity));spectatorHeads.count=Math.round(headIndex*fill);spectatorBodies.count=Math.round(headIndex*fill);spectatorArms.count=Math.round(armIndex*fill);spectatorHeads.instanceMatrix.needsUpdate=true;spectatorBodies.instanceMatrix.needsUpdate=true;spectatorArms.instanceMatrix.needsUpdate=true;spectatorBodies.material.color.lerp(new THREE.Color().setHSL(.34+level*.004,.42,.42),.12);window.FOOTBALLINO_CROWD={supporters:fans,attendance,capacity:homeStadium.capacity,fill};window.dispatchEvent(new CustomEvent('footballino:home-stadium-ready',{detail:window.FOOTBALLINO_HOME_STADIUM}));});
  // High-detail static cheering fan asset adds close-up supporters; the instanced procedural crowd remains animated.
  window.FOOTBALLINO_FAN_MODEL_READY=false;window.FOOTBALLINO_FAN_MODEL_ERROR=null;
  let cheeringFanInstances=null;const cheeringFanBases=[];const cheeringFanDummy=new THREE.Object3D();
  const fanLoader=new GLTFLoader();
  fanLoader.load('assets/3d/crowd/footballino-cheering-fan-static.glb',gltf=>{
    if(disposed){gltf.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>{for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()})}});return;}
    let sourceMesh=null;gltf.scene.traverse(o=>{if(!sourceMesh&&o.isMesh)sourceMesh=o;});
    if(!sourceMesh){window.FOOTBALLINO_FAN_MODEL_ERROR='No mesh found in cheering fan GLB';return;}
    const fanMaterial=Array.isArray(sourceMesh.material)?sourceMesh.material[0]:sourceMesh.material;
    const fanCount=isMobile?8:16;const fans=new THREE.InstancedMesh(sourceMesh.geometry,fanMaterial,fanCount);fans.name='FootballinoCC0CheeringFans';fans.castShadow=!isMobile;fans.receiveShadow=false;fans.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const fanDummy=new THREE.Object3D();let fanIndex=0;
    for(const side of [-1,1])for(let n=0;n<fanCount/2;n++){
      const x=-19.2+n*(38.4/(fanCount/2-1)),z=side*15.65,rotationY=side>0?Math.PI:0,scale=isMobile?.56:.64,index=fanIndex++;fanDummy.position.set(x,2.05,z);fanDummy.rotation.set(0,rotationY,0);fanDummy.scale.setScalar(scale);fanDummy.updateMatrix();fans.setMatrixAt(index,fanDummy.matrix);cheeringFanBases.push({index,x,y:2.05,z,rotationY,scale,phase:index*1.73});
    }
    fans.count=fanIndex;fans.instanceMatrix.needsUpdate=true;fans.computeBoundingSphere();scene.add(fans);cheeringFanInstances=fans;window.FOOTBALLINO_FAN_MODEL_READY=true;
  },undefined,error=>{window.FOOTBALLINO_FAN_MODEL_ERROR=String(error?.message||error);console.warn('Footballino cheering fan asset unavailable; procedural crowd retained.',error);});
  // Bundled Mint Football Stadium asset (CC0 1.0); the match pitch remains in Footballino's coordinate system.
  const stadiumLoader=new GLTFLoader();stadiumLoader.setCrossOrigin('anonymous');
  let stadiumLoadToken=0;
  function disposeVenue(root){if(!root)return;const geometries=new Set(),materials=new Set(),textures=new Set();root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>{materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)})}});geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose())}
  function createFootballinoClassicOvalVenue(){
    const root=new THREE.Group();root.name='FootballinoClassicOvalVenue';
    const concrete=new THREE.MeshStandardMaterial({color:'#707d86',roughness:.88}),roofMat=new THREE.MeshStandardMaterial({color:'#263d4c',metalness:.36,roughness:.46});
    const seatGeo=new THREE.BoxGeometry(.38,.3,.34),seatMat=new THREE.MeshStandardMaterial({color:'#fff',roughness:.68}),seats=new THREE.InstancedMesh(seatGeo,seatMat,1120),dummy=new THREE.Object3D(),palette=['#d64c60','#e2c36e','#4e91bd','#dce4e9'];
    let n=0;
    for(let row=0;row<7;row++)for(let i=0;i<160;i++){
      const a=(i/160)*Math.PI*2,rx=22+row*.86,rz=14+row*.72;
      dummy.position.set(Math.cos(a)*rx,1+row*.62,Math.sin(a)*rz);dummy.rotation.y=-a;dummy.updateMatrix();seats.setMatrixAt(n,dummy.matrix);seats.setColorAt(n,new THREE.Color(palette[(Math.floor(i/10)+row*2)%palette.length]));n++;
    }
    seats.count=n;seats.instanceMatrix.needsUpdate=true;root.add(seats);
    for(let row=0;row<7;row++){const ring=new THREE.Mesh(new THREE.TorusGeometry(22+row*.86,.35,6,128),concrete);ring.rotation.x=Math.PI/2;ring.scale.z=(14+row*.72)/(22+row*.86);ring.position.y=.72+row*.62;root.add(ring)}
    const roofRing=new THREE.Mesh(new THREE.TorusGeometry(29,1.1,8,128),roofMat);roofRing.rotation.x=Math.PI/2;roofRing.scale.z=.62;roofRing.position.y=6.9;root.add(roofRing);
    const innerRing=new THREE.Mesh(new THREE.TorusGeometry(23,.48,8,128),roofMat);innerRing.rotation.x=Math.PI/2;innerRing.scale.z=.64;innerRing.position.y=6.3;root.add(innerRing);
    for(let i=0;i<8;i++){const a=i*Math.PI/4,mast=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,8,8),roofMat);mast.position.set(Math.cos(a)*29,3.9,Math.sin(a)*18);root.add(mast)}
    const board=new THREE.Mesh(new THREE.BoxGeometry(5,2,.28),new THREE.MeshStandardMaterial({color:'#0d2533',emissive:'#123c50',emissiveIntensity:.35}));board.position.set(0,8,-18);root.add(board);
    return root;
  }
  function createFootballinoEliteVenue(){
    const root=new THREE.Group();root.name='FootballinoEliteProceduralVenue';
    const concrete=new THREE.MeshStandardMaterial({color:'#65717a',roughness:.86}),dark=new THREE.MeshStandardMaterial({color:'#1b2934',roughness:.7}),roof=new THREE.MeshStandardMaterial({color:'#172c3a',metalness:.48,roughness:.4}),seatColors=['#d94e63','#d5b76a','#4f8eb4','#e6edf0','#62a985'];
    const seatGeo=new THREE.BoxGeometry(.42,.32,.38);
    for(const side of [-1,1]){
      for(let tier=0;tier<7;tier++){
        const step=new THREE.Mesh(new THREE.BoxGeometry(52,.72,1.18),concrete);step.position.set(0,.75+tier*.72,side*(15.5+tier*.78));root.add(step);
        const seats=new THREE.InstancedMesh(seatGeo,new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.72}),100);const d=new THREE.Object3D();
        for(let n=0;n<100;n++){d.position.set(-24.5+n*.495,1.15+tier*.72,side*(15.1+tier*.78));d.rotation.y=side<0?Math.PI:0;d.updateMatrix();seats.setMatrixAt(n,d.matrix);seats.setColorAt(n,new THREE.Color(seatColors[(n*7+tier*3)%seatColors.length]));}
        seats.instanceMatrix.needsUpdate=true;root.add(seats);
      }
    }
    for(const side of [-1,1])for(let tier=0;tier<6;tier++){const step=new THREE.Mesh(new THREE.BoxGeometry(1.18,.72,31),concrete);step.position.set(side*(25.5+tier*.78),.75+tier*.72,0);root.add(step)}
    for(const z of [-1,1]){const fascia=new THREE.Mesh(new THREE.BoxGeometry(54,.9,1.5),roof);fascia.position.set(0,7.1,z*21.5);root.add(fascia)}
    for(const x of [-1,1]){const fascia=new THREE.Mesh(new THREE.BoxGeometry(1.5,.9,42),roof);fascia.position.set(x*27,7.1,0);root.add(fascia)}
    const screen=new THREE.Mesh(new THREE.BoxGeometry(8,3,.35),dark);screen.position.set(0,10,-20);root.add(screen);
    for(const x of [-1,1])for(const z of [-1,1]){const mast=new THREE.Mesh(new THREE.CylinderGeometry(.12,.22,15,8),dark);mast.position.set(x*29,7.5,z*22);root.add(mast);const lamps=new THREE.Mesh(new THREE.BoxGeometry(2.8,.35,.5),new THREE.MeshStandardMaterial({color:'#fff4c8',emissive:'#ffe7a0',emissiveIntensity:1.8}));lamps.position.set(x*29,15.1,z*22);root.add(lamps)}
    return root;
  }
  let disposed=false;
  function loadStadiumTier(level){
    const tier=stadiumTierData[Math.max(0,Math.min(8,level-1))],url=window.FOOTBALLINO_STADIUM_URL||tier.asset,token=++stadiumLoadToken;
    window.FOOTBALLINO_STADIUM_READY=false;window.FOOTBALLINO_STADIUM_ERROR=null;window.FOOTBALLINO_STADIUM_LOADING=true;
    if(stadiumBowl){scene.remove(stadiumBowl);disposeVenue(stadiumBowl);stadiumBowl=null;}
    if(tier.procedural){const bowl=tier.style==='oval'?createFootballinoClassicOvalVenue():createFootballinoEliteVenue();if(disposed||token!==stadiumLoadToken){disposeVenue(bowl);return;}stadiumBowl=bowl;legacyStadiumPieces.forEach(o=>{if(o)o.visible=false});scene.add(bowl);window.FOOTBALLINO_STADIUM_READY=true;window.FOOTBALLINO_STADIUM_LOADING=false;window.FOOTBALLINO_STADIUM_ASSET='procedural:footballino-elite';window.dispatchEvent(new CustomEvent('footballino:stadium-ready'));return;}
    stadiumLoader.load(url,gltf=>{
      if(disposed||token!==stadiumLoadToken){disposeVenue(gltf.scene);return;}
      if(stadiumBowl){scene.remove(stadiumBowl);disposeVenue(stadiumBowl);}
      const bowl=gltf.scene;stadiumBowl=bowl;bowl.name='FootballinoStadiumTier'+level;bowl.scale.setScalar(tier.assetScale);bowl.position.set(0,-.08,0);
      legacyStadiumPieces.forEach(o=>{if(o)o.visible=false;});
      bowl.traverse(o=>{if(o.isMesh){const nm=(o.name+' '+(o.parent?.name||'')).toLowerCase();if(/pitch|field|grass|goal|corner.?flag/.test(nm))o.visible=false;o.castShadow=true;o.receiveShadow=true;if(o.material){const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{if(m.map)m.map.anisotropy=renderer.capabilities.getMaxAnisotropy();m.roughness=Math.max(.48,m.roughness??.8);});}}});
      scene.add(bowl);window.FOOTBALLINO_STADIUM_READY=true;window.FOOTBALLINO_STADIUM_LOADING=false;window.FOOTBALLINO_STADIUM_ERROR=null;window.FOOTBALLINO_STADIUM_ASSET=url;window.dispatchEvent(new CustomEvent('footballino:stadium-ready'));
    },undefined,e=>{if(disposed||token!==stadiumLoadToken)return;window.FOOTBALLINO_STADIUM_ERROR=String(e?.message||e);try{const fallback=tier.style==='oval'?createFootballinoClassicOvalVenue():createFootballinoEliteVenue();if(stadiumBowl){scene.remove(stadiumBowl);disposeVenue(stadiumBowl);}stadiumBowl=fallback;legacyStadiumPieces.forEach(o=>{if(o)o.visible=false});scene.add(fallback);window.FOOTBALLINO_STADIUM_READY=true;window.FOOTBALLINO_STADIUM_LOADING=false;window.FOOTBALLINO_STADIUM_ASSET='procedural:fallback-tier-'+level;window.dispatchEvent(new CustomEvent('footballino:stadium-ready'));console.warn('Footballino stadium asset unavailable; procedural stadium fallback activated.',e);}catch(fallbackError){window.FOOTBALLINO_STADIUM_READY=false;window.FOOTBALLINO_STADIUM_LOADING=false;window.FOOTBALLINO_STADIUM_ERROR=String(fallbackError?.message||fallbackError);window.dispatchEvent(new CustomEvent('footballino:stadium-error',{detail:window.FOOTBALLINO_STADIUM_ERROR}));console.error('Footballino stadium fallback failed.',fallbackError);}});
  }
  loadStadiumTier(homeStadiumLevel);
  // The level-8 high-detail venue is loaded as the active stadium, not as a second overlay.
  const crowdMotion=[];scene.traverse(o=>{if(o.isInstancedMesh&&o.count===160)crowdMotion.push(o)});
  const crowdBase=crowdMotion.map(mesh=>{const a=[];const dummy=new THREE.Object3D();for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,dummy.matrix);dummy.matrix.decompose(dummy.position,dummy.quaternion,dummy.scale);a.push({x:dummy.position.x,y:dummy.position.y,z:dummy.position.z,sx:dummy.scale.x,sy:dummy.scale.y,sz:dummy.scale.z})}return a});let crowdFrame=0;let lastCrowdUpdate=0,crowdCheerUntil=0,crowdCheerIntensity=0;
  // Professional character pipeline: accepts licensed photoreal GLB assets and motion-capture clips.
  // Provide window.FOOTBALLINO_ASSETS = { playerHome:'/assets/player-home.glb', playerAway:'/assets/player-away.glb' }.
  
  const gltfLoader=new GLTFLoader(),characterTemplates={0:null,1:null},characterMixers=new Map(),externalAnimationSources=new Map(),externalRetargetedAnimationNames=new Set(),mocapRetargetedAnimationNames=new Set();
  // Static sideline staff models add visual context; live athletes continue using the rigged team GLBs below.
  const staffLoader=new GLTFLoader();staffLoader.setCrossOrigin('anonymous');
  const staffFigures=[];
  function loadStaffFigure(url,x,z,rotationY=0,scale=1){staffLoader.load(url,gltf=>{if(disposed){gltf.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>{for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()})}});return;}const figure=gltf.scene;figure.position.set(x,0,z);figure.rotation.y=rotationY;figure.scale.setScalar(scale);figure.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{m.roughness=Math.max(.55,m.roughness??.8);if(m.map)m.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())})}}});scene.add(figure);staffFigures.push(figure);window.FOOTBALLINO_STAFF_READY=staffFigures.length;},undefined,error=>console.warn('Footballino staff model unavailable:',url,error));}
  loadStaffFigure('assets/3d/staff/footballino-coach.glb',-16,13.1,Math.PI,.98);
  loadStaffFigure('assets/3d/staff/footballino-doctor.glb',16,13.1,Math.PI,.98);
  // Asset provenance: rigged fictional players from ArjunD717/Web-Based-Football-Game (CC0); Mint Football Stadium (CC0); optional Live Stadium Venue Kit (CC0). See assets/3d/THIRD_PARTY_ASSETS.md.
  const configuredCharacterAssets=window.FOOTBALLINO_ASSETS||{};const characterAssetUrls={playerHome:configuredCharacterAssets.playerHome||'assets/3d/players/footballino-player-match.glb',playerAway:configuredCharacterAssets.playerAway||'assets/3d/players/footballino-player.glb'};if(characterAssetUrls.playerAway&&characterAssetUrls.playerAway===characterAssetUrls.playerHome){console.warn('Footballino: home and away player assets must be distinct; away team will use its own procedural model until a separate licensed GLB is configured.');characterAssetUrls.playerAway=null;}
  function loadCharacterTemplate(team,url){if(!url)return;gltfLoader.setCrossOrigin('anonymous');gltfLoader.load(url,gltf=>{if(disposed){gltf.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>{for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()})}});return;}const root=gltf.scene;root.scale.setScalar(1);root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{m.roughness=Math.min(1,Math.max(.32,m.roughness??.72));m.metalness=Math.min(.18,m.metalness??0);if(m.map)m.map.anisotropy=renderer.capabilities.getMaxAnisotropy();});}if(o.material){o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();}}});characterTemplates[team]={scene:root,animations:gltf.animations||[]};players3d.forEach((p,i)=>{if((i<11?0:1)===team)upgradePlayerVisual(p,team)});},undefined,e=>console.warn('Footballino player GLB failed:',e));}
  function upgradePlayerVisual(group,team){const template=characterTemplates[team];if(!template||group.userData.glbApplied)return;const model=cloneSkeleton(template.scene);model.rotation.y=Math.PI;model.traverse(o=>{if(!o.isMesh||!o.material)return;const mats=Array.isArray(o.material)?o.material:[o.material];o.material=mats.map(source=>{const m=source.clone();const n=(o.name+' '+(o.parent?.name||'')).toLowerCase();if(/jersey|shirt|top|uniform|kit|short|sock/.test(n)){m.color?.multiply(new THREE.Color(team===0?'#e7f2ff':'#f3d9df'));}return m;});if(!Array.isArray(o.material))o.material=o.material[0];});model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());const targetHeight=2.12;const physiqueSeed=(group.userData.jerseyNumber||1)+(team?13:0);const physiqueWidth=.91+(physiqueSeed%5)*.045,physiqueDepth=.94+(physiqueSeed%4)*.035,physiqueHeight=.97+(physiqueSeed%6)*.018;if(size.y>0.001){const unit=targetHeight/size.y;model.scale.set(unit*physiqueWidth,unit*physiqueHeight,unit*physiqueDepth);}model.position.set(-center.x*model.scale.x,-bounds.min.y*model.scale.y,-center.z*model.scale.z);group.add(model);group.userData.glbModel=model;let visibleMeshCount=0;model.traverse(o=>{if(o.isMesh&&o.visible)visibleMeshCount++;});if(visibleMeshCount>0){group.userData.proceduralVisuals.forEach(o=>o.visible=false);group.userData.glbApplied=true;}else{model.traverse(o=>{if(o.isMesh)o.visible=false;});console.warn('Footballino player GLB has no visible mesh; procedural fallback retained for team',team);}if(template.animations.length){const mixer=new THREE.AnimationMixer(model);const clips=template.animations;const actions={};clips.forEach(clip=>actions[clip.name.toLowerCase()]=mixer.clipAction(clip));characterMixers.set(group,{mixer,actions,clips,active:null,activeKind:null,lastActionAt:0});externalAnimationSources.forEach((sourceClip,name)=>{const externalClip=retargetExternalClip(sourceClip,model,name);if(externalClip){actions[name]=mixer.clipAction(externalClip);externalRetargetedAnimationNames.add(name);}});mocapSources.forEach((sourceClip,name)=>{const externalClip=retargetExternalClip(sourceClip,model,name);if(externalClip){actions[name]=mixer.clipAction(externalClip);mocapRetargetedAnimationNames.add(name);}});updateAnimationPackStatus();}}
  const externalMotionFiles=[
    {name:'Idle_relaxed',path:'assets/3d/animations/kinemiq-cc0/Idle_relaxed.glb'},
    {name:'Run_jog_forwards',path:'assets/3d/animations/kinemiq-cc0/Run_jog_forwards.glb'},
    {name:'Run_sprint',path:'assets/3d/animations/kinemiq-cc0/Run_sprint.glb'},
    {name:'Walk_forwards',path:'assets/3d/animations/kinemiq-cc0/Walk_forwards.glb'},
    {name:'Move_get_up_from_the_ground',path:'assets/3d/animations/kinemiq-cc0/Move_get_up_from_the_ground.glb'},
    {name:'Jump_take_off',path:'assets/3d/animations/kinemiq-cc0/Jump_take_off.glb'},
    {name:'Jump_in_the_air',path:'assets/3d/animations/kinemiq-cc0/Jump_in_the_air.glb'},
    {name:'Jump_landing',path:'assets/3d/animations/kinemiq-cc0/Jump_landing.glb'}
  ];
  function retargetExternalClip(sourceClip,model,name){
    const boneNames=new Map();model.traverse(node=>{if(node.isBone)boneNames.set(node.name.toLowerCase(),node.name);});
    const normalizeBone=name=>String(name||'').split('/').pop().split(':').pop().split('.').pop().replace(/^mixamorig/i,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
    const ue5BoneAliases={root:'hips',pelvis:'hips',spine01:'spine',spine02:'spine1',spine03:'spine2',neck01:'neck',claviclel:'leftshoulder',clavicler:'rightshoulder',upperarml:'leftarm',upperarmr:'rightarm',lowerarml:'leftforearm',lowerarmr:'rightforearm',handl:'lefthand',handr:'righthand',thighl:'leftupleg',thighr:'rightupleg',calfl:'leftleg',calfr:'rightleg',footl:'leftfoot',footr:'rightfoot',balll:'lefttoe',ballr:'righttoe'};
    const targetBones=new Map();model.traverse(node=>{if(node.isBone){const key=normalizeBone(node.name);if(key&&!targetBones.has(key))targetBones.set(key,node.name)}});
    const tracks=[];
    for(const track of sourceClip.tracks){
      const match=track.name.match(/^(.+?)\.(quaternion|position|scale)$/);if(!match||match[2]!=='quaternion')continue;
      const sourceBone=match[1].split('/').pop(),sourceKey=normalizeBone(sourceBone),targetKey=ue5BoneAliases[sourceKey]||sourceKey,targetBone=boneNames.get(sourceBone.toLowerCase())||targetBones.get(sourceKey)||targetBones.get(targetKey);if(!targetBone)continue;
      const mapped=track.clone();mapped.name=targetBone+'.quaternion';tracks.push(mapped);
    }
    if(!tracks.length)return null;
    return new THREE.AnimationClip(name,sourceClip.duration,tracks,sourceClip.blendMode);
  }
  // UE5 Manny soccer mocap: load the football-critical clips first, then the remaining actions on demand.
  // Source archive is 21 binary FBX clips; the browser runtime uses FBXLoader and retargets quaternion tracks to the live GLB rig.
  const mocapBase=window.FOOTBALLINO_MOCAP_BASE_URL||'assets/3d/mocap/source/UE5/';
  const mocapFiles=[
    ['mocap_dribble_01','01_Dribble_01_ue5.fbx'],['mocap_dribble_02','02_Dribble_02_ue5.fbx'],['mocap_dribble_03','03_Dribble_03_ue5.fbx'],
    ['mocap_juggling_01','04_Juggling_01_ue5.fbx'],['mocap_juggling_02','05_Juggling_02_ue5.fbx'],['mocap_juggling_03','06_Juggling_03_ue5.fbx'],
    ['mocap_throw_in','07_Throw_In_ue5.fbx'],['mocap_side_foot_kick','08_Side_Foot_Kick_ue5.fbx'],['mocap_power_kick','09_Power_Kick_ue5.fbx'],
    ['mocap_penalty_kick_01','10_Penalty_Kick_01_ue5.fbx'],['mocap_penalty_kick_02','11_Penalty_Kick_02_ue5.fbx'],
    ['mocap_goal_celebration_01','12_Goal_Celebration_01_ue5.fbx'],['mocap_goal_celebration_02','13_Goal_Celebration_02_ue5.fbx'],['mocap_goal_celebration_03','14_Goal_Celebration_03_ue5.fbx'],
    ['mocap_goalkeeper_save_01','15_Goalkeeper_Save_01_ue5.fbx'],['mocap_goalkeeper_save_02','16_Goalkeeper_Save_02_ue5.fbx'],['mocap_goalkeeper_save_03','17_Goalkeeper_Save_03_ue5.fbx'],
    ['mocap_defending_01','18_Defending_01_ue5.fbx'],['mocap_defending_02','19_Defending_02_ue5.fbx'],
    ['mocap_yellow_card','20_Yellow_Card_ue5.fbx'],['mocap_red_card','21_Yellow_And_Red_Card_ue5.fbx']
  ].map(([name,file])=>({name,path:mocapBase+file}));
  const mocapLoader=new FBXLoader(),mocapSources=new Map(),mocapLoading=new Set(),mocapFailed=new Set();
  const essentialMocap=new Set(['mocap_dribble_01','mocap_dribble_02','mocap_dribble_03','mocap_side_foot_kick','mocap_power_kick','mocap_penalty_kick_01','mocap_goal_celebration_01','mocap_goalkeeper_save_01','mocap_goalkeeper_save_02','mocap_goalkeeper_save_03','mocap_defending_01','mocap_defending_02']);
  function applyMocapClip(name,sourceClip){
    const cloned=sourceClip.clone();mocapSources.set(name,cloned);
    characterMixers.forEach((rig,group)=>{const clip=retargetExternalClip(cloned,group.userData.glbModel,name);if(clip){rig.actions[name]=rig.mixer.clipAction(clip);mocapRetargetedAnimationNames.add(name)}});
    updateAnimationPackStatus();
  }
  async function loadMocapClip(file){
    if(mocapSources.has(file.name)||mocapLoading.has(file.name)||mocapFailed.has(file.name))return;
    mocapLoading.add(file.name);
    try{
      const fbx=await mocapLoader.loadAsync(file.path);
      if(disposed){fbx.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>m.dispose())}});return;}
      const clip=fbx.animations?.[0];
      if(!clip)throw new Error('FBX_NO_ANIMATION_CLIP');
      applyMocapClip(file.name,clip);
      fbx.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>m.dispose())}});
      window.FOOTBALLINO_MOCAP_STATUS={loaded:mocapSources.size,failed:[...mocapFailed],total:mocapFiles.length,ready:mocapSources.size===mocapFiles.length};
    }catch(error){mocapFailed.add(file.name);console.warn('Footballino mocap clip unavailable:',file.path,error);window.FOOTBALLINO_MOCAP_STATUS={loaded:mocapSources.size,failed:[...mocapFailed],total:mocapFiles.length,ready:false};}
    finally{mocapLoading.delete(file.name)}
  }
  async function loadEssentialMocap(){
    const marker=await fetch(mocapBase+'READY.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
    const assetsReady=window.FOOTBALLINO_MOCAP_ASSETS_READY===true||Number(marker?.clip_count)===mocapFiles.length;
    window.FOOTBALLINO_MOCAP_ASSETS_READY=assetsReady;
    window.FOOTBALLINO_MOCAP_STATUS={loaded:mocapSources.size,failed:[...mocapFailed],total:mocapFiles.length,ready:false,pendingAssets:!assetsReady};
    if(!assetsReady)return;
    for(const file of mocapFiles){if(disposed)break;if(essentialMocap.has(file.name))await loadMocapClip(file);}
  }
  window.FOOTBALLINO_LOAD_ALL_MOCAP=async()=>{await loadEssentialMocap();for(const file of mocapFiles){if(disposed)break;await loadMocapClip(file);}updateAnimationPackStatus();return window.FOOTBALLINO_MOCAP_STATUS;};
  function updateAnimationPackStatus(){const loaded=externalAnimationSources.size,retargeted=externalRetargetedAnimationNames.size;window.FOOTBALLINO_ANIMATION_PACK_STATUS={loaded,retargeted,total:externalMotionFiles.length,ready:loaded===externalMotionFiles.length&&retargeted>=externalMotionFiles.length};window.FOOTBALLINO_MOCAP_STATUS={loaded:mocapSources.size,retargeted:mocapRetargetedAnimationNames.size,failed:[...mocapFailed],total:mocapFiles.length,ready:mocapSources.size===mocapFiles.length&&mocapRetargetedAnimationNames.size===mocapFiles.length};}
  function loadExternalMotionPack(){
    updateAnimationPackStatus();
    externalMotionFiles.forEach(file=>gltfLoader.load(file.path,gltf=>{
      if(disposed)return;const sourceClip=gltf.animations?.[0];if(!sourceClip){console.warn('Footballino animation has no clip:',file.path);return;}
      const name=file.name.toLowerCase();externalAnimationSources.set(name,sourceClip);
      characterMixers.forEach((rig,group)=>{const clip=retargetExternalClip(sourceClip,group.userData.glbModel,file.name);if(clip){rig.actions[name]=rig.mixer.clipAction(clip);externalRetargetedAnimationNames.add(name);}});
      updateAnimationPackStatus();
    },undefined,error=>console.warn('Footballino free animation unavailable:',file.path,error)));
  }
  if(characterAssetUrls.playerHome)loadCharacterTemplate(0,characterAssetUrls.playerHome);
  if(characterAssetUrls.playerAway)loadCharacterTemplate(1,characterAssetUrls.playerAway);
  loadExternalMotionPack();
  loadEssentialMocap();
  const mocapAliases={
    dribble:['mocap_dribble_01','mocap_dribble_02','mocap_dribble_03'],
    pass:['mocap_side_foot_kick'],shoot:['mocap_power_kick','mocap_side_foot_kick'],kick:['mocap_power_kick','mocap_side_foot_kick'],
    tackle:['mocap_defending_01','mocap_defending_02'],dive:['mocap_goalkeeper_save_01','mocap_goalkeeper_save_02','mocap_goalkeeper_save_03'],
    celebrat:['mocap_goal_celebration_01','mocap_goal_celebration_02','mocap_goal_celebration_03'],
    throwin:['mocap_throw_in'],penalty:['mocap_penalty_kick_01','mocap_penalty_kick_02'],
    card:['mocap_yellow_card','mocap_red_card']
  };
  function playCharacterMotion(group,kind){const rig=characterMixers.get(group);if(!rig)return false;const aliases={idle:['idle_relaxed','idle','stand','breath'],run:['run_jog_forwards','run','jog','walk','locomotion'],walk:['walk_forwards','walk','locomotion'],sprint:['run_sprint','sprint','run','jog'],getup:['move_get_up_from_the_ground','get up','stand'],jump:['jump_take_off','jump_in_the_air','jump'],dribble:['dribble_01','dribble_02','dribble_03','dribble','ball control','control'],pass:['side_foot_kick','power_kick','pass','short pass','kick'],shoot:['power_kick','side_foot_kick','shoot','shot','strike','kick'],kick:['power_kick','side_foot_kick','kick','shoot','shot','pass'],tackle:['defending_01','defending_02','tackle','slide'],dive:['goalkeeper_save_01','goalkeeper_save_02','goalkeeper_save_03','dive','save','goalkeeper'],celebrat:['goal_celebration_01','goal_celebration_02','goal_celebration_03','celebrat','cheer','victory','goal'],throwin:['throw_in'],penalty:['penalty_01','penalty_02'],card:['yellow_card','red_card']};const mocapAliases={dribble:['mocap_dribble_01','mocap_dribble_02','mocap_dribble_03'],shoot:['mocap_power_kick','mocap_side_foot_kick','mocap_penalty_kick_01'],shot:['mocap_power_kick','mocap_side_foot_kick','mocap_penalty_kick_01'],pass:['mocap_side_foot_kick'],kick:['mocap_power_kick','mocap_side_foot_kick'],dive:['mocap_goalkeeper_save_01','mocap_goalkeeper_save_02','mocap_goalkeeper_save_03'],save:['mocap_goalkeeper_save_01','mocap_goalkeeper_save_02','mocap_goalkeeper_save_03'],tackle:['mocap_defending_01','mocap_defending_02'],defend:['mocap_defending_01','mocap_defending_02'],celebrat:['mocap_goal_celebration_01','mocap_goal_celebration_02','mocap_goal_celebration_03'],yellowcard:['mocap_yellow_card'],redcard:['mocap_red_card']};
    const wanted=[...(mocapAliases[kind]||[]),...(aliases[kind]||[kind])],keys=Object.keys(rig.actions),match=wanted.map(w=>keys.find(k=>k.toLowerCase()===w||k.toLowerCase().includes(w))).find(Boolean);
    if(!match){const lazy=mocapFiles.find(f=>(mocapAliases[kind]||[]).includes(f.name));if(lazy)loadMocapClip(lazy);}if(!match)return false;const action=rig.actions[match],looping=['idle','run','walk','dribble'].includes(kind);if(rig.active!==action||rig.activeKind!==kind){if(rig.active)rig.active.fadeOut(.12);action.reset();action.setLoop(looping?THREE.LoopRepeat:THREE.LoopOnce,looping?Infinity:1);action.clampWhenFinished=!looping;action.fadeIn(.12).play();rig.active=action;rig.activeKind=kind;}rig.lastActionAt=performance.now();return true;}
  function triggerFootballAction(group,kind,phase){
    const played=playCharacterMotion(group,kind);if(played)return;
    const model=group.userData.glbModel;if(!model)return;
    const q=Math.max(0,Math.min(1,phase)),pulse=Math.sin(q*Math.PI);
    if(!model.userData.proceduralBoneBases){const bases=[];model.traverse(node=>{if(node.isBone)bases.push({bone:node,quaternion:node.quaternion.clone(),key:node.name.toLowerCase().replace(/[^a-z0-9]/g,'')})});model.userData.proceduralBoneBases=bases;}
    const bases=model.userData.proceduralBoneBases;
    for(const entry of bases){
      const key=entry.key,bone=entry.bone;bone.quaternion.copy(entry.quaternion);
      let x=0,y=0,z=0;
      if(kind==='shoot'||kind==='kick'||kind==='pass'){
        if(key.includes('leftupleg')||key.includes('rightupleg'))x=(key.includes('left')?-1:1)*pulse*(kind==='shoot'||kind==='kick'?1.05:.68);
        if(key.includes('leftarm')||key.includes('rightarm'))z=(key.includes('left')?1:-1)*pulse*.18;
        if(key.includes('spine'))x=-pulse*.12;
      }else if(kind==='dribble'){
        if(key.includes('leftupleg'))x=Math.sin(q*Math.PI*4)*.24;
        if(key.includes('rightupleg'))x=-Math.sin(q*Math.PI*4)*.24;
        if(key.includes('spine'))x=-pulse*.06;
      }else if(kind==='tackle'){
        if(key.includes('hips'))x=pulse*.52;
        if(key.includes('spine'))x=pulse*.38;
        if(key.includes('leftupleg')||key.includes('rightupleg'))x=pulse*.62;
        if(key.includes('leftarm')||key.includes('rightarm'))z=(key.includes('left')?1:-1)*pulse*.42;
      }else if(kind==='dive'||kind==='save'){
        if(key.includes('spine'))z=(group.userData.team===0?1:-1)*pulse*.62;
        if(key.includes('leftarm')||key.includes('rightarm'))z=(key.includes('left')?1:-1)*pulse*1.05;
        if(key.includes('leftupleg')||key.includes('rightupleg'))x=pulse*.38;
      }else if(kind==='celebrat'){
        if(key.includes('leftarm')||key.includes('rightarm'))z=(key.includes('left')?1:-1)*pulse*1.55;
        if(key.includes('leftforearm')||key.includes('rightforearm'))z=(key.includes('left')?1:-1)*pulse*.72;
        if(key.includes('spine'))z=Math.sin(q*Math.PI*2)*.13;
      }else if(kind==='yellowcard'||kind==='redcard'){
        if(key.includes('leftarm')||key.includes('rightarm'))z=(key.includes('left')?1:-1)*pulse*.78;
      }
      if(x||y||z)bone.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z)));
    }
    const bob=Math.sin(q*Math.PI*2)*.025;
    if(kind==='kick'||kind==='pass'||kind==='shoot'){model.rotation.x=-.16*pulse;model.rotation.z=.08*pulse;}
    else if(kind==='tackle'){model.rotation.x=.22*pulse;model.position.y=-.1*pulse;}
    else if(kind==='dive'||kind==='save'){model.rotation.z=(group.userData.team===0?1:-1)*.34*pulse;model.position.y=-.12*pulse;}
    else if(kind==='celebrat'){model.rotation.z=.12*Math.sin(q*Math.PI*2);model.position.y=bob;}
    if(q>=.92){for(const entry of bases)entry.bone.quaternion.copy(entry.quaternion);model.rotation.set(0,Math.PI,0);model.position.set(0,0,0);}
  }
  const players3d=[];
  let officialEventQueue=[],officialEventIndex=0,officialNextEventAt=0,officialTargetPositions=[],officialBallTarget=null;
  const cameraTarget=new THREE.Vector3(0,0,0);
  // Procedural PBR textures for detailed player skin and woven football kits.
  function makeFabricTexture(base,accent){const cv=document.createElement('canvas');cv.width=cv.height=512;const cx=cv.getContext('2d');cx.fillStyle=base;cx.fillRect(0,0,512,512);for(let y=0;y<512;y+=3){cx.fillStyle='rgba(255,255,255,.035)';cx.fillRect(0,y,512,1);cx.fillStyle='rgba(0,0,0,.035)';cx.fillRect(0,y+1,512,1)}for(let x=0;x<512;x+=12){cx.fillStyle='rgba(255,255,255,.025)';cx.fillRect(x,0,1,512)}cx.strokeStyle=accent;cx.globalAlpha=.22;cx.lineWidth=3;for(let y=22;y<512;y+=64){cx.beginPath();cx.moveTo(0,y);cx.lineTo(512,y);cx.stroke()}cx.globalAlpha=1;const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
  function makeSkinTexture(){const cv=document.createElement('canvas');cv.width=cv.height=512;const cx=cv.getContext('2d');const g=cx.createLinearGradient(0,0,512,512);g.addColorStop(0,'#d9a987');g.addColorStop(.48,'#bd8668');g.addColorStop(1,'#e0b394');cx.fillStyle=g;cx.fillRect(0,0,512,512);for(let i=0;i<18000;i++){const x=Math.random()*512,y=Math.random()*512,r=.3+Math.random()*1.1;cx.fillStyle=Math.random()>.5?'rgba(255,226,198,.075)':'rgba(82,42,30,.045)';cx.beginPath();cx.arc(x,y,r,0,Math.PI*2);cx.fill()}const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;}
  const skinMap=makeSkinTexture(),kitMaps=[makeFabricTexture('#edf4ff','#6c9bd1'),makeFabricTexture('#c8324c','#f5d6dc')];
  function makePlayer(team,num){const group=new THREE.Group();const bodyScale=.94+(num%5)*.03;group.scale.set(bodyScale*.98,bodyScale,bodyScale);const skinPalette=['#f0c9a7','#d9a27e','#b97858','#8e5b43','#e4b58e','#c58a68','#704936'];const skinTone=skinPalette[(num*3+(team?2:0))%skinPalette.length];const shirt=new THREE.MeshStandardMaterial({color:'#ffffff',map:kitMaps[team],roughness:.88,metalness:0}),shorts=new THREE.MeshStandardMaterial({color:team?'#571d32':'#1c4777',roughness:.9,metalness:0}),skin=new THREE.MeshStandardMaterial({color:skinTone,map:skinMap,roughness:.82,metalness:0}),sock=mat(team?'#c8324c':'#edf4ff',.9);const limbGeo=new THREE.CapsuleGeometry(.12,.48,4,8);const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.55,8,16),shirt);torso.scale.set(1.02+(num%4)*.055,1.02+(num%3)*.035,.82+(num%2)*.04);torso.position.y=1.35;torso.castShadow=true;torso.receiveShadow=true;group.add(torso);const shoulderPads=[];for(const side of [-1,1]){const shoulder=new THREE.Mesh(new THREE.SphereGeometry(.19,16,12),shirt);shoulder.position.set(side*.34,1.55,0);shoulder.scale.set(1,.82,.9);shoulder.castShadow=true;group.add(shoulder);shoulderPads.push(shoulder)}const hip=new THREE.Mesh(new THREE.CapsuleGeometry(.29,.2,5,12),shorts);hip.position.y=.88;hip.scale.set(1,.75,.9);group.add(hip);
    // Fine shirt piping and team-specific vertical kit stripes.
    const stripeMat=mat(team?'#f4d7dc':'#8db6e8',.5);
    for(let k=-1;k<=1;k++){const stripe=new THREE.Mesh(new THREE.BoxGeometry(.055,.64,.018),stripeMat);stripe.position.set(k*.16,1.35,-.337);group.add(stripe)}
    const collar=new THREE.Mesh(new THREE.TorusGeometry(.115,.035,6,16),stripeMat);collar.position.set(0,1.65,0);collar.rotation.x=Math.PI/2;group.add(collar);
    const neck=new THREE.Mesh(new THREE.CylinderGeometry(.09,.1,.16,10),skin);neck.position.y=1.77;group.add(neck);const short=new THREE.Mesh(new THREE.CylinderGeometry(.28,.31,.35,12),shorts);short.position.y=.87;short.castShadow=true;group.add(short);const head=new THREE.Mesh(new THREE.SphereGeometry(.235,24,18),skin);head.position.y=1.98;head.scale.setScalar(.94+(num%4)*.04);head.castShadow=true;group.add(head);
    const hairPalette=['#171719','#30251e','#5b3827','#8a6546','#241b18','#493a31'];const hairMat=new THREE.MeshStandardMaterial({color:hairPalette[(num*5+(team?1:0))%hairPalette.length],roughness:.96,metalness:0});const hair=new THREE.Mesh(new THREE.SphereGeometry(.24,32,20,0,Math.PI*2,0,Math.PI*.58),hairMat);hair.position.y=2.06;hair.scale.set(1+(num%3)*.045,1,1-(num%2)*.035);hair.castShadow=true;group.add(hair);for(let h=0;h<9;h++){const strand=new THREE.Mesh(new THREE.CapsuleGeometry(.012,.13,2,5),hairMat);const a=(h/9)*Math.PI*2;strand.position.set(Math.cos(a)*.12,2.18,Math.sin(a)*.12);strand.rotation.z=Math.cos(a)*.45;strand.rotation.x=Math.sin(a)*.35;group.add(strand)}
    const faceDark=mat('#29272a'),eyeWhite=mat('#f8f6ec'),eyeDark=mat('#25252a');
    for(const side of [-1,1]){const ear=new THREE.Mesh(new THREE.SphereGeometry(.052,10,8),skin);ear.position.set(side*.225,1.96,0);group.add(ear);const eye=new THREE.Mesh(new THREE.SphereGeometry(.027,10,8),eyeWhite);eye.position.set(side*.085,2.015,-.211);group.add(eye);const pupil=new THREE.Mesh(new THREE.SphereGeometry(.014,8,6),eyeDark);pupil.position.set(side*.085,2.015,-.234);group.add(pupil);const brow=new THREE.Mesh(new THREE.BoxGeometry(.07,.018,.018),faceDark);brow.position.set(side*.085,2.065,-.208);brow.rotation.z=side*.08;group.add(brow)}
    const nose=new THREE.Mesh(new THREE.ConeGeometry(.035,.09,8),skin);nose.rotation.x=-Math.PI/2;nose.position.set(0,1.97,-.238);group.add(nose);const cheekMat=new THREE.MeshStandardMaterial({color:'#bd806d',roughness:.85,transparent:true,opacity:.32});for(const side of [-1,1]){const cheek=new THREE.Mesh(new THREE.SphereGeometry(.052,12,8),cheekMat);cheek.scale.set(1,.55,.3);cheek.position.set(side*.12,1.94,-.195);group.add(cheek)}const jaw=new THREE.Mesh(new THREE.SphereGeometry(.16,16,10),skin);jaw.scale.set(1,.48,.72);jaw.position.set(0,1.88,-.015);group.add(jaw);
    const mouth=new THREE.Mesh(new THREE.BoxGeometry(.065,.012,.012),mat('#75483e',.9));mouth.position.set(0,1.91,-.226);group.add(mouth);const irisMat=new THREE.MeshStandardMaterial({color:['#59412e','#263d4c','#3d3026','#6b5038'][num%4],roughness:.35});const glintMat=new THREE.MeshBasicMaterial({color:'#ffffff'});for(const side of [-1,1]){const iris=new THREE.Mesh(new THREE.SphereGeometry(.012,10,8),irisMat);iris.position.set(side*.085,2.015,-.246);group.add(iris);const glint=new THREE.Mesh(new THREE.SphereGeometry(.004,6,6),glintMat);glint.position.set(side*.085-.004,2.021,-.251);group.add(glint);const nostril=new THREE.Mesh(new THREE.SphereGeometry(.009,7,5),faceDark);nostril.scale.set(1,.55,.5);nostril.position.set(side*.018,1.944,-.265);group.add(nostril);const earFold=new THREE.Mesh(new THREE.TorusGeometry(.025,.006,5,10),mat('#a96f5d',.9));earFold.position.set(side*.248,1.96,-.012);earFold.rotation.y=Math.PI/2;group.add(earFold)}const beardMat=new THREE.MeshStandardMaterial({color:hairPalette[(num*5+(team?1:0))%hairPalette.length],roughness:1});if(num%4===1||num%4===3){const beard=new THREE.Mesh(new THREE.SphereGeometry(.125,14,9,0,Math.PI*2,.15,Math.PI*.48),beardMat);beard.scale.set(1,.68,.72);beard.position.set(0,1.865,-.13);group.add(beard)}const hairline=new THREE.Mesh(new THREE.TorusGeometry(.205,.018,5,24,Math.PI),hairMat);hairline.position.set(0,2.035,-.08);hairline.rotation.x=Math.PI;group.add(hairline);
    const limbs={arms:[],legs:[],boots:[]};for(const s of [-1,1]){const armPivot=new THREE.Group();armPivot.position.set(s*.43,1.58,0);group.add(armPivot);const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.48,5,10),shirt);arm.position.y=-.23;arm.castShadow=true;armPivot.add(arm);limbs.arms.push(armPivot);const upperLeg=new THREE.Group();upperLeg.position.set(s*.16,.78,0);group.add(upperLeg);const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.38,5,10),shorts);thigh.position.y=-.22;thigh.castShadow=true;upperLeg.add(thigh);const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.085,.35,5,10),sock);shin.position.y=-.54;shin.castShadow=true;upperLeg.add(shin);const boot=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.18,4,8),mat(num%3===0?'#17191d':num%3===1?'#e7e9ed':'#d6a52d',.48,.04));boot.scale.set(1,.62,1.55);boot.rotation.x=Math.PI/2;boot.position.set(0,-.78,-.16);boot.castShadow=true;upperLeg.add(boot);const sole=new THREE.Mesh(new THREE.BoxGeometry(.17,.035,.32),mat('#17191d',.82));sole.position.set(0,-.88,-.16);upperLeg.add(sole);for(let stud=0;stud<4;stud++){const cleat=new THREE.Mesh(new THREE.CylinderGeometry(.018,.014,.035,6),mat('#d6d9dc',.5));cleat.position.set((stud%2?1:-1)*.052,-.9,-.26+Math.floor(stud/2)*.13);upperLeg.add(cleat)}limbs.legs.push(upperLeg);limbs.boots.push(boot)}group.userData.limbs=limbs;group.userData.torso=torso;const sleeveTrim=mat(team?'#f4d7dc':'#8db6e8',.52);for(const side of [-1,1]){const cuff=new THREE.Mesh(new THREE.TorusGeometry(.102,.018,6,14),sleeveTrim);cuff.position.set(side*.43,1.29,0);cuff.rotation.x=Math.PI/2;group.add(cuff);const sockBand=new THREE.Mesh(new THREE.TorusGeometry(.087,.014,5,12),white);sockBand.position.set(side*.16,.34,0);sockBand.rotation.x=Math.PI/2;group.add(sockBand)}
    const numberCanvas=document.createElement('canvas');numberCanvas.width=128;numberCanvas.height=128;const c=numberCanvas.getContext('2d');c.fillStyle=team?'#fff':'#17345a';c.font='bold 72px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(String(num),64,65);const tex=new THREE.CanvasTexture(numberCanvas);const badge=new THREE.Mesh(new THREE.PlaneGeometry(.32,.32),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide}));badge.position.set(0,1.35,-.345);group.add(badge);
    const shadow=new THREE.Mesh(new THREE.CircleGeometry(.43,20),new THREE.MeshBasicMaterial({color:'#07140d',transparent:true,opacity:.35}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.015;group.add(shadow);
    group.userData.jerseyNumber=num;group.userData.team=team;group.userData.proceduralVisuals=group.children.slice();
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.035,6,32),new THREE.MeshBasicMaterial({color:'#ffe27a'}));ring.rotation.x=Math.PI/2;ring.position.y=.04;ring.visible=false;group.add(ring);group.userData.ring=ring;scene.add(group);players3d.push(group);return group}
  for(let i=0;i<22;i++)makePlayer(i<11?0:1,i%11+1);
  // Replay only server-authored events; client-side match randomness never changes the official score.
  window.addEventListener('footballino:official-match-result',event=>{
    const result=event.detail||{};
    officialEventQueue=Array.isArray(result.events)?result.events.slice().sort((a,b)=>(a.minute||0)-(b.minute||0)):[];
    officialEventIndex=0;officialNextEventAt=performance.now()+900;officialTargetPositions=[];officialBallTarget=null;
    // Replay keyframes are reconstructed from server-authored events and 22-player snapshots.
    replayClip=officialEventQueue.filter(ev=>Array.isArray(ev.positions)&&ev.positions.length).map(ev=>({
      players:ev.positions.map(snap=>({id:players3d.findIndex(p=>p.userData.team===(snap.team==="home"?0:1)&&p.userData.jerseyNumber===Number(snap.player_number)),x:Number(snap.x),y:Number(snap.y)})).filter(p=>p.id>=0),
      ball:ev.ball?{x:Number(ev.ball.x),y:Number(ev.ball.y)}:{x:500,y:262}
    }));
    replayIndex=0;replayPlaying=false;goalReplayReady=replayClip.length>0;pendingGoalReplay=false;
    if(replayButton)replayButton.disabled=!goalReplayReady;
    if(replayLabel)replayLabel.textContent=goalReplayReady?"بازپخش رسمی مسابقه":"بازپخش در دسترس نیست";
    window.FOOTBALLINO_3D_OFFICIAL_REPLAY={fixtureId:result.fixtureId,events:officialEventQueue.length,replayFrames:replayClip.length,source:"server-events-and-player-positions",startedAt:Date.now()};
  });
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.23,32,24),ballMat);ball.position.y=.25;ball.castShadow=true;scene.add(ball);const panelMat=new THREE.MeshStandardMaterial({color:'#20242a',roughness:.48});for(let i=0;i<12;i++){const phi=Math.acos(1-2*(i+.5)/12),theta=i*Math.PI*(3-Math.sqrt(5));const patch=new THREE.Mesh(new THREE.CircleGeometry(.052,5),panelMat);patch.position.set(.232*Math.sin(phi)*Math.cos(theta),.232*Math.cos(phi),.232*Math.sin(phi)*Math.sin(theta));patch.lookAt(patch.position.clone().multiplyScalar(2));ball.add(patch)}
  const ballShadow=new THREE.Mesh(new THREE.CircleGeometry(.29,24),new THREE.MeshBasicMaterial({color:'#000',transparent:true,opacity:.35}));ballShadow.rotation.x=-Math.PI/2;ballShadow.position.y=.02;scene.add(ballShadow);
  // Goal celebrations: lightweight stadium confetti bursts, instanced for mobile performance.
  const confettiCount=isMobile?72:144,confettiGeo=new THREE.BoxGeometry(.075,.12,.018),confettiMat=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.42,metalness:.18});
  const goalConfetti=new THREE.InstancedMesh(confettiGeo,confettiMat,confettiCount);goalConfetti.count=0;goalConfetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(goalConfetti);
  const confettiParticles=Array.from({length:confettiCount},()=>({life:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,spin:0,phase:0}));
  const confettiColors=['#f6d24b','#e9f4ed','#45c8ad','#e65d70','#72a9e8'].map(x=>new THREE.Color(x));
  confettiParticles.forEach((p,i)=>goalConfetti.setColorAt(i,confettiColors[i%confettiColors.length]));
  const confettiDummy=new THREE.Object3D();
  function launchGoalConfetti(team){
    const goalX=team===0?18.8:-18.8;
    confettiParticles.forEach((p,i)=>{p.life=2.2+Math.random()*1.5;p.x=goalX+(Math.random()-.5)*1.8;p.y=1.2+Math.random()*3.2;p.z=(Math.random()-.5)*5;p.vx=(goalX>0?-1:1)*(1.2+Math.random()*3.5)+(Math.random()-.5)*2;p.vy=3.5+Math.random()*7;p.vz=(Math.random()-.5)*6;p.spin=(Math.random()-.5)*12;p.phase=Math.random()*Math.PI*2;});
    goalConfetti.count=confettiCount;goalConfetti.visible=true;
  }

  const clock=new THREE.Clock();let rafId=0,resizeObserver=null;let lastState=null,lastEventId=0,eventUntil=0,eventType='',eventPlayer=-1,eventTarget=-1,eventTeam=0,crowdSurgeUntil=0;const ballVelocity=new THREE.Vector3();let ballLastTarget=new THREE.Vector3(),ballSpin=0;const cameraDesired=new THREE.Vector3();let cameraZoom=1,replayFrames=[],replayClip=[],preGoalFrames=[],replayIndex=0,replayPlaying=false,replayLast=0,goalReplayReady=false,pendingGoalReplay=false,goalReplayCaptureAt=0;const replayButton=document.getElementById('replayGoal3d'),replayLabel=document.getElementById('replayLabel'),cameraModeButton=document.getElementById('cameraMode3d');let cameraMode='broadcast';const zoomIn=document.getElementById('zoomIn3d'),zoomOut=document.getElementById('zoomOut3d');
  function animate(){if(disposed||document.hidden)return;rafId=requestAnimationFrame(animate);const frameDt=Math.min(clock.getDelta(),.04),t=clock.elapsedTime;goalNets.forEach(n=>{const active=t<(n.userData.pulseUntil||0);n.scale.z=1+(active?Math.sin((n.userData.pulseUntil-t)*12)*.035:0)});if(cheeringFanInstances){for(const fan of cheeringFanBases){const excitement=crowdCheerIntensity*Math.max(0,(crowdCheerUntil-t)/4.2),bob=Math.sin(t*2.15+fan.phase)*(.035+excitement*.055),cheer=Math.max(0,Math.sin(t*(3.1+excitement*2)+fan.phase))*(.12+excitement*.42);cheeringFanDummy.position.set(fan.x,fan.y+bob,fan.z);cheeringFanDummy.rotation.set(0,fan.rotationY,Math.sin(t*2.4+fan.phase)*.035+cheer*.12);cheeringFanDummy.scale.setScalar(fan.scale);cheeringFanDummy.updateMatrix();cheeringFanInstances.setMatrixAt(fan.index,cheeringFanDummy.matrix);}cheeringFanInstances.instanceMatrix.needsUpdate=true;}for(let i=0;i<confettiParticles.length;i++){const p=confettiParticles[i];if(p.life<=0)continue;p.life-=frameDt;p.x+=p.vx*frameDt;p.y=Math.max(.08,p.y+p.vy*frameDt);p.z+=p.vz*frameDt;p.vy-=9.8*frameDt;p.vx*=.995;p.vz*=.995;confettiDummy.position.set(p.x,p.y,p.z);confettiDummy.rotation.set(t*p.spin*.35,p.phase+t*p.spin*.18,t*p.spin);const scale=Math.max(.08,Math.min(1,p.life));confettiDummy.scale.set(scale,scale,scale);confettiDummy.updateMatrix();goalConfetti.setMatrixAt(i,confettiDummy.matrix)}if(goalConfetti.visible){goalConfetti.instanceMatrix.needsUpdate=true;if(confettiParticles.every(p=>p.life<=0)){goalConfetti.visible=false;goalConfetti.count=0}}crowdCheerIntensity=Math.max(0,crowdCheerIntensity-frameDt*.24);if((crowdFrame++%2)===0){for(let i=0;i<spectatorBodyBase.length;i++){const excitement=crowdCheerIntensity*Math.max(0,(crowdCheerUntil-t)/4.2),b=spectatorBodyBase[i],bob=Math.sin(t*(2.1+excitement*1.6)+b.phase)*(.025+excitement*.065);crowdDummy.position.set(b.x,b.y+bob,b.z);crowdDummy.rotation.set(0,0,Math.sin(t*1.7+b.phase)*.018);crowdDummy.scale.set(.9,b.sy, .8);crowdDummy.updateMatrix();spectatorBodies.setMatrixAt(i,crowdDummy.matrix);const h=spectatorHeadBase[i];crowdDummy.position.set(h.x,h.y+bob,h.z);crowdDummy.rotation.set(0,0,Math.sin(t*1.7+h.phase)*.012);crowdDummy.scale.setScalar(1);crowdDummy.updateMatrix();spectatorHeads.setMatrixAt(i,crowdDummy.matrix)}spectatorBodies.instanceMatrix.needsUpdate=true;spectatorHeads.instanceMatrix.needsUpdate=true;for(let i=0;i<spectatorArmBase.length;i++){const b=spectatorArmBase[i],wave=Math.max(0,Math.sin(t*(t<crowdSurgeUntil?5.2:2.7)+b.phase))*(t<crowdSurgeUntil?1.18:.75);specD.position.set(b.x,b.y,b.z);specD.rotation.set(0,0,b.rot+(i%3===0?wave:wave*.22));specD.scale.set(1,1,1);specD.updateMatrix();spectatorArms.setMatrixAt(i,specD.matrix)}spectatorArms.instanceMatrix.needsUpdate=true;}const state=window.__FOOTBALLINO_STATE__;
    if(officialEventIndex<officialEventQueue.length&&performance.now()>=officialNextEventAt){
      const ev=officialEventQueue[officialEventIndex++],team=ev.team==='home'?0:1;
      if(ev.ball)officialBallTarget=new THREE.Vector3((Number(ev.ball.x)/1000-.5)*40,.24,(Number(ev.ball.y)/525-.5)*21);
      officialTargetPositions=(Array.isArray(ev.positions)?ev.positions:[]).map(snap=>{
        const player=players3d.find(p=>p.userData.team===(snap.team==='home'?0:1)&&p.userData.jerseyNumber===Number(snap.player_number));
        return player?{player,x:(Number(snap.x)/1000-.5)*40,z:(Number(snap.y)/525-.5)*21}:null;
      }).filter(Boolean);
      const actor=players3d.find(p=>p.userData.team===team&&p.userData.jerseyNumber===Number(ev.player_number));
      if(actor){
        if(ev.type==='goal')triggerFootballAction(actor,'celebrat',.58);
        else if(ev.type==='yellow')triggerFootballAction(actor,'yellowcard',.58);
        else if(ev.type==='red')triggerFootballAction(actor,'redcard',.58);
        else if(ev.type==='pass')triggerFootballAction(actor,'pass',.55);
        else if(ev.type==='shot')triggerFootballAction(actor,'shoot',.62);
        else if(ev.type==='save')triggerFootballAction(actor,'dive',.62);
        else if(ev.type==='tackle')triggerFootballAction(actor,'tackle',.58);
      }
      if(ev.type==='shot'||ev.type==='save'||ev.type==='goal'){
        const x=ev.type==='save'?(team===0?-18.5:18.5):(team===0?18.5:-18.5),z=((Number(ev.minute)||0)%7-3)*.52;
        ball.position.set(x,ev.type==='shot'?1.05:.28,z);ballLastTarget.copy(ball.position);
      }
      if(ev.type==='goal'){
        crowdCheerUntil=t+4.2;crowdCheerIntensity=1;launchGoalConfetti(team);
        goalNets.forEach(n=>{n.userData.pulseUntil=t+1.1});
        if(ev.assist_number){const assister=players3d.find(p=>p.userData.team===team&&p.userData.jerseyNumber===Number(ev.assist_number));if(assister)triggerFootballAction(assister,'pass',.52);}
      }
      officialNextEventAt=performance.now()+1250;
      window.FOOTBALLINO_3D_OFFICIAL_REPLAY={...window.FOOTBALLINO_3D_OFFICIAL_REPLAY,played:officialEventIndex};
    }
    for(const [group,rig] of characterMixers){rig.mixer.update(frameDt);}if(state){lastState=state;if(state.event&&state.event.id!==lastEventId){lastEventId=state.event.id;eventType=state.event.type;eventPlayer=state.event.player;eventTarget=state.event.target;eventTeam=state.event.team;eventUntil=t+(eventType==='goal'?2.8:1.05);if(eventType==='goal'){crowdCheerUntil=t+4.2;crowdCheerIntensity=1;launchGoalConfetti(eventTeam);goalNets.forEach(n=>{n.userData.pulseUntil=t+1.1});preGoalFrames=replayFrames.slice(-45);pendingGoalReplay=true;goalReplayCaptureAt=t+1.25;goalReplayReady=false;if(replayButton)replayButton.disabled=true;}}for(const p of state.players){const o=players3d[p.id];if(!o)continue;const x=(p.x/1000-.5)*40,z=(p.y/525-.5)*21;const dx=x-o.position.x,dz=z-o.position.z;const distance=Math.hypot(dx,dz);const moving=Math.min(1,distance*3.2);o.userData.isMoving=distance>.012;o.position.x+=dx*.22;o.position.z+=dz*.22;const eventMotionActive=(p.id===eventPlayer||eventType==='goal'&&p.team===eventTeam)&&t<eventUntil;if(!eventMotionActive)playCharacterMotion(o,state.ball?.owner===p.id?'dribble':o.userData.isMoving?'run':'idle');o.rotation.y=Math.atan2(dx,dz)+(p.team?Math.PI:0);o.userData.ring.visible=state.ball.owner===p.id;const phase=t*11+p.id*.8;let swing=state.running?Math.sin(phase)*moving*.62:0;const limbs=o.userData.limbs;let kick=0;if((p.id===eventPlayer||(eventType==='goal'&&p.team===eventTeam))&&t<eventUntil){const eventDuration=eventType==='goal'?2.8:1.05,q=1-(eventUntil-t)/eventDuration;if(eventType==='shot'||eventType==='pass'||eventType==='longpass'){kick=Math.sin(Math.min(1,q*1.35)*Math.PI)*1.25;triggerFootballAction(o,eventType==='shot'?'shoot':'pass',Math.min(1,q*1.35));}if(eventType==='tackle'){o.rotation.z=Math.sin(q*Math.PI)*.42;triggerFootballAction(o,'tackle',q);}if(eventType==='save'){o.rotation.z=(p.team===0?1:-1)*Math.sin(q*Math.PI)*.85;o.rotation.x=-Math.sin(q*Math.PI)*.48;triggerFootballAction(o,'dive',q);}if(eventType==='goal')triggerFootballAction(o,'celebrat',q);if(eventType==='throwin')triggerFootballAction(o,'throwin',q);if(eventType==='penalty')triggerFootballAction(o,'penalty',q);if(eventType==='yellow'||eventType==='red'||eventType==='yellowcard'||eventType==='redcard')triggerFootballAction(o,'card',q);if(eventType==='yellowcard')triggerFootballAction(o,'yellowcard',q);if(eventType==='redcard')triggerFootballAction(o,'redcard',q);if(eventType==='goal'){o.rotation.z=Math.sin(q*Math.PI*2)*.22;o.rotation.x=-.16;}if(eventType==='tackle')o.userData.torso.rotation.x=-.35*Math.sin(q*Math.PI);}limbs.legs[0].rotation.x=swing+kick;limbs.legs[1].rotation.x=-swing-kick*.35;limbs.legs[0].rotation.z=Math.sin(phase+.35)*moving*.045;limbs.legs[1].rotation.z=-Math.sin(phase+.35)*moving*.045;limbs.arms[0].rotation.x=-swing*.72-(eventType==='goal'&&t<eventUntil?1.9:0);limbs.arms[1].rotation.x=swing*.72+(eventType==='goal'&&t<eventUntil?1.9:0);limbs.arms[0].rotation.z=-.08-moving*.06;limbs.arms[1].rotation.z=.08+moving*.06;o.userData.torso.rotation.z=Math.sin(phase)*moving*.035;o.userData.torso.rotation.x=kick*.16;const bob=state.running?Math.abs(Math.sin(phase*2))*.065*moving:0;o.position.y=bob;o.userData.torso.scale.y=1.02+Math.sin(phase*2)*moving*.012;}}
    if(officialTargetPositions.length){for(const target of officialTargetPositions){target.player.position.x+=(target.x-target.player.position.x)*Math.min(.24,frameDt*2.8);target.player.position.z+=(target.z-target.player.position.z)*Math.min(.24,frameDt*2.8);target.player.userData.isMoving=true;}}
    if(lastState){if(!replayPlaying){replayFrames.push({players:lastState.players.map(p=>({...p})),ball:{...lastState.ball}});if(replayFrames.length>300)replayFrames.shift();if(pendingGoalReplay&&t>=goalReplayCaptureAt){replayClip=[...preGoalFrames,...replayFrames.slice(-45)];goalReplayReady=replayClip.length>20;pendingGoalReplay=false;if(replayButton)replayButton.disabled=!goalReplayReady;}}else if(performance.now()-replayLast>130){replayLast=performance.now();replayIndex++;if(replayIndex>=replayClip.length){replayPlaying=false;if(replayLabel){replayLabel.classList.remove('active');replayLabel.textContent='بازپخش آهسته';}}else{const frame=replayClip[replayIndex];for(const p of frame.players){const o=players3d[p.id];if(o){const px=(p.x/1000-.5)*40,pz=(p.y/525-.5)*21;o.position.x=px;o.position.z=pz;}}lastState={...lastState,players:frame.players,ball:frame.ball};}}const x=(lastState.ball.x/1000-.5)*40,z=(lastState.ball.y/525-.5)*21;const previous=ball.position.clone();const eventProgress=Math.max(0,Math.min(1,1-(eventUntil-t)/(eventType==='goal'?2.8:1.05)));const arc=eventType==='shot'?1.35:eventType==='longpass'?2.1:eventType==='pass'?0.38:0;const targetY=.24+(t<eventUntil?Math.sin(eventProgress*Math.PI)*arc:0)+((eventType==='shot'&&t<eventUntil)?Math.abs(Math.sin(eventProgress*12))*.18:0);const targetBall=new THREE.Vector3(x,targetY,z);ballVelocity.copy(targetBall).sub(ballLastTarget).multiplyScalar(1/Math.max(frameDt,.001));ballLastTarget.copy(targetBall);ball.position.lerp(targetBall,Math.min(.9,frameDt*12));const travel=ball.position.clone().sub(previous);ballSpin+=travel.length()*5.8;ball.rotation.x+=travel.z*3.1;ball.rotation.z-=travel.x*3.1;ball.rotation.y+=travel.length()*1.8;ballShadow.position.x=x;ballShadow.position.z=z;ballShadow.scale.setScalar(1+ball.position.y*.08);const ballSpeed=Math.min(1,ballVelocity.length()/18);const attackingThird=Math.abs(x)>13;const eventZoom=eventType==='goal'&&t<eventUntil?-.08:eventType==='save'&&t<eventUntil?-.035:0;const broadcastZoom=(replayPlaying?1.16:attackingThird?.91:1.035)-ballSpeed*.035+eventZoom;
    const modeZoom=cameraMode==='wide' ? 1.24 : cameraMode==='goal' ? .84 : broadcastZoom;
    const targetX=cameraMode==='wide'?0:cameraMode==='goal'?(x>=0?14:-14):x*.42;
    const targetZ=cameraMode==='wide'?0:cameraMode==='goal'?z*.18:z*.38;
    cameraTarget.set(targetX,0,targetZ);
    const height=cameraMode==='goal'?24:cameraMode==='wide'?38:(window.innerWidth<650?35:30);
    const depth=cameraMode==='goal'?26:cameraMode==='wide'?45:(window.innerWidth<650?39:32);
    cameraDesired.set(cameraTarget.x+(cameraMode==='wide'?0:x>0?-1.8:1.8),height*cameraZoom*modeZoom,(depth+cameraTarget.z)*cameraZoom);
    camera.position.lerp(cameraDesired,replayPlaying?.075:.045);camera.lookAt(cameraTarget.x,0,cameraTarget.z);}
    if(officialBallTarget){ball.position.lerp(officialBallTarget,Math.min(.24,frameDt*2.8));ballShadow.position.x=ball.position.x;ballShadow.position.z=ball.position.z;}
    renderer.render(scene,camera)}
  function resize(){const w=wrap.clientWidth,h=wrap.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=window.innerWidth<650?43:36;camera.updateProjectionMatrix()}
  if(typeof ResizeObserver!=='undefined'){resizeObserver=new ResizeObserver(resize);resizeObserver.observe(wrap)}else{window.addEventListener('resize',resize)}resize();
  function resumeRender(){if(!disposed&&!document.hidden&&!rafId)rafId=requestAnimationFrame(animate)}
  function pauseRender(){if(rafId){cancelAnimationFrame(rafId);rafId=0}}
  function dispose3D(){if(disposed)return;disposed=true;pauseRender();document.removeEventListener('visibilitychange',onVisibilityChange);window.removeEventListener('pagehide',dispose3D);window.removeEventListener('resize',resize);resizeObserver?.disconnect();if(zoomIn)zoomIn.removeEventListener('click',onZoomIn);if(zoomOut)zoomOut.removeEventListener('click',onZoomOut);if(replayButton)replayButton.removeEventListener('click',onReplay);if(cameraModeButton)cameraModeButton.removeEventListener('click',onCameraMode);scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{for(const value of Object.values(m)){if(value&&value.isTexture)value.dispose()}m.dispose()})}});for(const {mixer} of characterMixers.values())mixer.stopAllAction();characterMixers.clear();renderer.renderLists?.dispose?.();renderer.dispose();renderer.forceContextLoss?.();renderer.domElement.remove();}
  function onVisibilityChange(){if(document.hidden)pauseRender();else resumeRender()}
  function onZoomIn(){cameraZoom=Math.max(.72,cameraZoom-.12)}function onZoomOut(){cameraZoom=Math.min(1.55,cameraZoom+.12)}
  function onCameraMode(){cameraMode=cameraMode==='broadcast'?'wide':cameraMode==='wide'?'goal':'broadcast';if(cameraModeButton)cameraModeButton.textContent=cameraMode==='broadcast'?'🎥 دوربین: پخش زنده':cameraMode==='wide'?'🎥 دوربین: نمای تاکتیکی':'🎥 دوربین: نمای دروازه';}
  function onReplay(){if(replayClip.length>2){replayIndex=0;replayPlaying=true;if(replayLabel){replayLabel.classList.add('active');replayLabel.textContent='بازپخش آهسته · ۰٫۵×'}}}
  if(zoomIn)zoomIn.addEventListener('click',onZoomIn);if(zoomOut)zoomOut.addEventListener('click',onZoomOut);if(replayButton)replayButton.addEventListener('click',onReplay);if(cameraModeButton)cameraModeButton.addEventListener('click',onCameraMode);document.addEventListener('visibilitychange',onVisibilityChange);window.addEventListener('pagehide',dispose3D);window.FOOTBALLINO_3D_READY=true;window.FOOTBALLINO_3D_DIAGNOSTICS=()=>({ready:!disposed,renderer:'three.js-webgl',stadium:window.FOOTBALLINO_STADIUM_READY?'ready':window.FOOTBALLINO_STADIUM_LOADING?'loading':'fallback',stadiumLevel:homeStadiumLevel,crowd:window.FOOTBALLINO_CROWD,players:players3d.length,riggedPlayers:[...characterMixers.keys()].length,mocap:window.FOOTBALLINO_MOCAP_STATUS||null,staff:staffFigures.length,confettiActive:goalConfetti.visible&&goalConfetti.count>0,crowdCheerIntensity});resumeRender();
  }
}