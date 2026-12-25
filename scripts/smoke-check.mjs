import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';

const html = readFileSync('index.html', 'utf8');
const authHtml = readFileSync('auth.html','utf8');
const authJs = readFileSync('auth.js','utf8');
const authGuard = readFileSync('auth-guard.js','utf8');
const cloudGame = readFileSync('cloud-game.js','utf8');
const match = readFileSync('match.js', 'utf8');
const match3d = readFileSync('match3d.js', 'utf8');
const economy = readFileSync('economy.js', 'utf8');
const adminHtml = readFileSync('admin.html', 'utf8');
const adminJs = readFileSync('admin.js', 'utf8');
const playerGlb = readFileSync('assets/3d/players/footballino-player-match.glb');
const playerLowGlb = readFileSync('assets/3d/players/footballino-player-low.glb');
const playerAwayGlb = readFileSync('assets/3d/players/footballino-player.glb');
const stadiumGlb = readFileSync('assets/3d/stadium/footballino-stadium.glb');
const fanGlb = readFileSync('assets/3d/crowd/footballino-cheering-fan-static.glb');
const pitchGlb = readFileSync('assets/3d/pitch/footballino-pitch-fifa.glb');
const starterGroundGlb = readFileSync('assets/3d/stadium/footballino-club-ground-starter.glb');
const tierStadiumGlbs = ['footballino-stadium-small.glb','footballino-stadium-lowpoly.glb','footballino-stadium-soccer.glb','footballino-stadium-dome.glb','footballino-stadium-arena.glb'].map(name=>readFileSync('assets/3d/stadium/tiers/'+name));
function glbJson(buffer) { assert.equal(buffer.toString('ascii',0,4),'glTF','Invalid GLB magic'); const length=buffer.readUInt32LE(12); assert.equal(buffer.readUInt32LE(16),0x4e4f534a,'GLB JSON chunk missing'); return JSON.parse(buffer.toString('utf8',20,20+length).replace(/\\0+$/g,'')); }
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
assert.deepEqual([...new Set(duplicates)], [], 'Duplicate HTML IDs found');

const knownIds = new Set(ids);
const referencedIds = [
  ...match.matchAll(/\$\('([^']+)'\)|getElementById\('([^']+)'\)/g),
].map((m) => m[1] || m[2]);
const missingIds = [...new Set(referencedIds.filter((id) => !knownIds.has(id)))];
assert.deepEqual(missingIds, [], 'JavaScript references missing HTML IDs');

const matchScript = html.indexOf('src="match.js"');
const threeScript = html.indexOf('src="match3d.js"');
assert(matchScript >= 0 && threeScript >= 0 && matchScript < threeScript,
  '2D match engine must load before the 3D module');

assert(match3d.includes('requestAnimationFrame(animate)'), '3D render loop missing');
assert(match3d.includes('new THREE.WebGLRenderer'), 'WebGL renderer missing');
assert.equal(playerGlb.toString('ascii', 0, 4), 'glTF', 'Bundled match player must be a valid GLB container');
assert.equal(playerLowGlb.toString('ascii', 0, 4), 'glTF', 'Bundled low LOD player must be a valid GLB container');
assert.equal(playerAwayGlb.toString('ascii',0,4),'glTF','Bundled away player must be a valid GLB container');
assert.equal(stadiumGlb.toString('ascii',0,4),'glTF','Bundled stadium must be a valid GLB container');
assert.equal(fanGlb.toString('ascii',0,4),'glTF','CC0 cheering fan must be a valid GLB container');
assert.equal(pitchGlb.toString('ascii',0,4),'glTF','CC0 FIFA pitch must be a valid GLB container');
assert.equal(starterGroundGlb.toString('ascii',0,4),'glTF','CC0 club-ground scene must be a valid GLB container');
assert(glbJson(playerGlb).animations?.length>=10,'Home player GLB should contain baked animation clips');
assert(glbJson(playerAwayGlb).animations?.length>=10,'Away player GLB should contain baked animation clips');
[stadiumGlb,fanGlb,pitchGlb,starterGroundGlb,...tierStadiumGlbs].forEach(glbJson);
assert.equal(tierStadiumGlbs.length,5,'Five separate CC0 stadium GLBs should be bundled');
assert(match3d.includes('procedural:true'),'Ninth procedural stadium tier missing');
assert(html.includes('id="stadiumTier"'), 'Nine-tier stadium selector missing');
assert(html.includes('id="buyStadiumBtn"'), 'Stadium purchase button missing');
assert(html.includes('id="stadiumCurrency"'), 'Stadium coin/diamond selector missing');
assert(html.includes('src="economy.js"'), 'Economy module must load before match logic');
assert(adminHtml.includes('id="stadiumPriceRows"') && adminHtml.includes('id="playerBasePrice"'), 'Admin pricing controls missing');
assert(adminJs.includes('economy.saveSettings'), 'Admin panel must persist pricing changes');
assert(authHtml.includes('id=\"phone\"') && authHtml.includes('id=\"registerTab\"') && authHtml.includes('id=\"otp\"'), 'Phone login/signup and OTP screen missing');
assert(authJs.includes('signInWithOtp') && authJs.includes('verifyOtp') && authJs.includes('shouldCreateUser'), 'Phone OTP login/signup flow missing');
assert(authGuard.includes('location.replace(\'auth.html\')'), 'Game must require a verified session');
assert(cloudGame.includes('footballino_purchase_stadium') && cloudGame.includes('footballino_buy_player') && cloudGame.includes('footballino_train_player'), 'Cloud economy/market/training integration missing');
assert(economy.includes('function purchaseStadium') && economy.includes('function quotePlayer'), 'Economy purchase and player valuation functions missing');
assert(economy.includes('stadiumPrices') && economy.includes('diamonds'), 'Both coin and diamond stadium prices must be supported');
assert(match.includes('economy.quotePlayer'), 'Squad player valuations are not connected to base pricing');
assert(match.includes('.purchaseStadium('), 'Stadium upgrade UI is not connected to wallet purchase logic');
assert(html.includes('۹ · ورزشگاه افسانه‌ای'), 'Stadium level 9 missing');
assert(match.includes('function homeAdvantage(p)'), 'Home advantage function missing');
assert(match.includes('function homeSupportBonus()'), 'Supporter-based home advantage missing');
assert(match.includes('Math.min(.03,'), 'Home support bonus must be capped at 3 percent');
assert(match.includes('function homeAttendance()'), 'Attendance must be capped by stadium capacity');
assert(html.includes('id="homeFans"'), 'Supporter count control missing');
assert(match3d.includes('window.FOOTBALLINO_CROWD'), 'Crowd attendance telemetry missing');
assert(match3d.includes('capacity:crowdCapacity,fill:crowdFill'), 'Crowd capacity must be initialized without reading the later homeStadium binding');
assert(!match3d.includes('capacity:homeStadium.capacity,fill:crowdFill'), 'Crowd telemetry must not reference homeStadium before initialization');
assert(match3d.includes("assets/3d/crowd/footballino-cheering-fan-static.glb"), 'Downloaded CC0 cheering fan asset is not wired into the 3D crowd');
assert(match3d.includes('window.FOOTBALLINO_FAN_MODEL_READY=true'), 'Detailed cheering fan instancing is not initialized');
assert(match.includes('stadiumSelect.addEventListener'), 'Stadium selector persistence missing');
assert(match3d.includes('stadiumTierData'), '3D stadium tier data missing');
assert(match3d.includes('assetScale'), 'Each stadium tier must define its own model scale');
assert(match3d.includes('function loadStadiumTier(level)'), 'Distinct stadium GLBs must load by tier');
assert(match3d.includes('function createFootballinoEliteVenue()'), 'Ninth custom stadium model missing');
assert(match3d.includes('footballino:home-stadium-ready'), '3D stadium tier event missing');
assert(match3d.includes("window.addEventListener('footballino:home-stadium-change'"), '3D stadium must react to live stadium purchases');

assert(match3d.includes("'assets/3d/players/footballino-player-match.glb'"), 'Bundled player LOD must be the default home player asset');
assert(match3d.includes('crowdFrame++%2'), 'Crowd update throttling missing');
assert(match3d.includes('function pauseRender()') && match3d.includes('if(document.hidden)pauseRender()'), 'Hidden-tab RAF cancellation missing');
assert(match3d.includes('loadCharacterTemplate'), 'GLB character loader missing');
assert(match3d.includes("const crowdPalette=['#d84d63'"), 'Crowd palette must be initialized before use');
assert(match3d.includes("configuredCharacterAssets.playerAway||'assets/3d/players/footballino-player.glb'"), 'Distinct bundled away GLB must be configured by default');
assert(match3d.includes('characterAssetUrls.playerAway===characterAssetUrls.playerHome'), 'Duplicate team asset guard missing');
assert(match3d.includes('for(let i=0;i<22;i++)makePlayer'), 'All 22 player entities must be instantiated');
assert(match3d.includes('function dispose3D()'), '3D cleanup function missing');
assert(match3d.includes('renderer.dispose()'), 'WebGL renderer disposal missing');
assert(match3d.includes('resizeObserver?.disconnect()'), 'ResizeObserver cleanup missing');
assert(match3d.includes('document.removeEventListener(\'visibilitychange\',onVisibilityChange)'), 'Visibility listener cleanup missing');
assert(match3d.includes('if(disposed){gltf.scene.traverse'), 'Late player asset callback disposal missing');
assert(match3d.includes('if(disposed){gltf.scene.traverse'), 'Late stadium asset disposal missing');
assert(match3d.includes('window.FOOTBALLINO_3D_READY=true'), '3D boot marker missing for browser tests');
assert(match3d.includes('if(disposed){gltf.scene.traverse'), 'Late GLB resources must be disposed');
assert(match3d.includes('try{renderer=new THREE.WebGLRenderer'), 'WebGL initialization fallback missing');
assert(match3d.includes('legacyStadiumPieces.forEach(o=>{if(o)o.visible=false;})'), 'Stadium group visibility fallback missing');
assert(match3d.includes('spectatorBodyBase') && match3d.includes('spectatorArms.instanceMatrix.needsUpdate=true'), 'Animated detailed crowd missing');
assert(!match3d.includes('Instanced animated-looking crowd:'), 'Duplicate crowd generation should remain removed');

console.log('Footballino static smoke checks passed.');
console.log('HTML IDs: ' + ids.length + '; JS ID references: ' + referencedIds.length);
