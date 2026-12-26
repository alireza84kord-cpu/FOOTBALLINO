import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:4173';
const profileClubId='44444444-4444-4444-8444-444444444444';
const supabaseHost='https://xunqpvhrpsfovfhhrotr.supabase.co';
const now=Math.floor(Date.now()/1000);
const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',phone:'+989121234567',app_metadata:{provider:'phone',providers:['phone'],role:'admin'},user_metadata:{full_name:'آزمایش کاربر'},created_at:new Date().toISOString()};
const jwt='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMTExMTExMS0xMTExLTQxMTEtODExMS0xMTExMTExMTExMTEiLCJyb2xlIjoiYXV0aGVudGljYXRlZCIsImV4cCI6MTk5OTk5OTk5OSwiaWF0IjoxNzAwMDAwMDAwLCJhcHBfbWV0YWRhdGEiOnsicHJvdmlkZXIiOiJwaG9uZSIsInByb3ZpZGVycyI6WyJwaG9uZSJdLCJyb2xlIjoiYWRtaW4ifX0.mG096x9YDcLWuNvaDriTJA1v1-D_mXAEqgu0uTuV1nI';
const session={access_token:jwt,token_type:'bearer',expires_in:7200,expires_at:now+7200,refresh_token:Buffer.from('footballino-refresh-token').toString('base64url'),user};
const club={id:'22222222-2222-4222-8222-222222222222',owner_id:user.id,name:'فوتبالینو تست',supporters:12000,stadium_level:1};
const wallet={user_id:user.id,coins:100000,diamonds:100};
const divisionRows=[
 {id:'d1',name:'لیگ برتر',tier:1,club_limit:10,promotion_slots:0,relegation_slots:4,is_active:true},
 {id:'d2a',name:'لیگ دسته یک - گروه الف',tier:2,club_limit:10,promotion_slots:2,relegation_slots:4,is_active:true},
 {id:'d2b',name:'لیگ دسته یک - گروه ب',tier:2,club_limit:10,promotion_slots:2,relegation_slots:4,is_active:true},
 {id:'d3a',name:'لیگ دسته دو - گروه الف',tier:3,club_limit:10,promotion_slots:2,relegation_slots:0,is_active:true},
 {id:'d3b',name:'لیگ دسته دو - گروه ب',tier:3,club_limit:10,promotion_slots:2,relegation_slots:0,is_active:true},
 {id:'d3c',name:'لیگ دسته دو - گروه ج',tier:3,club_limit:10,promotion_slots:2,relegation_slots:0,is_active:true},
 {id:'d3d',name:'لیگ دسته دو - گروه د',tier:3,club_limit:10,promotion_slots:2,relegation_slots:0,is_active:true}
];
const seasonRows=divisionRows.map((d,i)=>({id:'s'+(i+1),division_id:d.id,season_no:1,status:'running'}));
const entryRows=Array.from({length:9},(_,i)=>({id:'e'+i,season_id:'s4',division_id:'d3a',club_id:'club-'+i,owner_id:'owner-'+i,entry_status:'active',points:18-i,played:9,wins:5,draws:3,losses:1,goals_for:15-i,goals_against:6,final_rank:i+1,promoted:false,relegated:false}));
const fixtureRows=[
 {id:'fx1',season_id:'s4',division_id:'d3a',round_no:1,home_club_id:'club-0',away_club_id:'club-1',kickoff_at:'2026-12-27T15:00:00Z',status:'played',home_goals:2,away_goals:1,played_at:'2026-12-20T15:00:00Z'},
 {id:'fx2',season_id:'s4',division_id:'d3a',round_no:2,home_club_id:'club-2',away_club_id:'club-3',kickoff_at:'2026-12-28T15:00:00Z',status:'scheduled'}
];
const prices=Array.from({length:9},(_,i)=>({level:i+1,coins:[0,25000,60000,120000,220000,350000,520000,750000,1000000][i],diamonds:[0,10,20,35,60,90,130,180,250][i]}));
const config={id:'global',player_base_price:2500,rating_exponent:2.15,prime_age:27,age_penalty_percent:1.8,potential_premium_percent:30,minimum_price:250};
const roles=['GK','DEF','DEF','DEF','DEF','MID','MID','MID','ATT','ATT','ATT','GK','DEF','DEF','DEF','MID','MID','MID','ATT','ATT','ATT','ATT'];
const players=Array.from({length:22},(_,i)=>({id:'33333333-3333-4333-8333-'+String(i+1).padStart(12,'0'),club_id:club.id,full_name:'بازیکن آزمایشی '+(i+1),shirt_number:i+1,role:roles[i],overall:60+i%15,age:19+i%10,potential:70+i%20,speed:55+i%10,passing:58+i%10,shooting:54+i%12,dribbling:56+i%10,defending:52+i%12,goalkeeping:i<1?70:10,stamina:100}));
const state={club:{...club},wallet:{...wallet},prices:prices.map(x=>({...x})),config:{...config},stadiumRpcCalled:false,stadiumRpcArgs:null,competitionJoinCalled:false};
players[1].stamina=65;players[1].injury_until=new Date(Date.now()+86400000).toISOString();
async function mockSupabase(page){
 await page.route(supabaseHost+'/**',async route=>{
  const u=new URL(route.request().url()),path=u.pathname,method=route.request().method();
  const json=(body,status=200)=>route.fulfill({status,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type, prefer, range, accept-profile, content-profile, x-supabase-api-version','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS','Access-Control-Expose-Headers':'content-range, x-supabase-api-version'},contentType:'application/json',body:JSON.stringify(body)});
  if(method==='OPTIONS')return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type, prefer, range, accept-profile, content-profile, x-supabase-api-version','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS'}});
  if(path==='/auth/v1/user')return json(user);
  if(path==='/functions/v1/username-login'){const body=route.request().postDataJSON();if(body.password==='WrongPass123!')return json({error:'نام کاربری یا رمز عبور اشتباه است.'},401);return json({session});}
  if(path==='/functions/v1/username-signup'){const body=route.request().postDataJSON();state.signupPayload=body;if(body.club_name==='English Club')return json({error:'INVALID_CLUB_NAME'},400);if(body.username==='qa_existing')return json({error:'USERNAME_TAKEN'},409);if(body.phone==='+989121234568')return json({error:'PHONE_TAKEN'},409);if(body.password==='short1')return json({error:'INVALID_PASSWORD'},400);return json({session,user_id:user.id},201);}
  if(path==='/rest/v1/profiles')return json({user_id:user.id,username:'support',account_status:'active'});
  if(path==='/rest/v1/app_settings')return json({support_contact_url:'https://support.example.test/contact',support_contact_label:'ارتباط با پشتیبانی'});
  if(path==='/rest/v1/wallets')return json(state.wallet);
  if(path==='/rest/v1/clubs')return json(u.searchParams.get('status')==='eq.active'?[state.club,...Array.from({length:9},(_,i)=>({id:'club-'+i,name:'باشگاه آزمایشی '+(i+1),status:'active'}))]:state.club);
  if(path==='/rest/v1/league_divisions')return json(divisionRows);
  if(path==='/rest/v1/league_seasons')return json(seasonRows);
  if(path==='/rest/v1/league_entries')return json(entryRows);
  if(path==='/rest/v1/league_fixtures')return json(fixtureRows);
  if(path==='/rest/v1/cup_competitions'||path==='/rest/v1/cup_fixtures'||path==='/rest/v1/alliances'||path==='/rest/v1/alliance_members')return json([]);
  if(path==='/rest/v1/stadium_prices')return json(state.prices);
  if(path==='/rest/v1/economy_config')return json(state.config);
  if(path==='/rest/v1/players')return json(players);
  if(path==='/rest/v1/market_listings')return json([]);
  if(path==='/rest/v1/wallet_transactions')return json([]);
  if(path==='/rest/v1/rpc/footballino_purchase_stadium'){
   const a=route.request().postDataJSON();state.stadiumRpcCalled=true;state.stadiumRpcArgs=a;const p=state.prices[a.p_target_level-1];
   if(a.p_target_level!==state.club.stadium_level+1)return json({message:'INVALID_STADIUM_LEVEL'},400);
   const cost=p[a.p_currency];if(state.wallet[a.p_currency]<cost)return json({message:'INSUFFICIENT_FUNDS'},400);
   state.wallet[a.p_currency]-=cost;state.club.stadium_level=a.p_target_level;
   return json({ok:true,level:state.club.stadium_level,currency:a.p_currency,price:cost,coins:state.wallet.coins,diamonds:state.wallet.diamonds});
  }
  if(path==='/rest/v1/rpc/footballino_admin_update_economy'){
   const a=route.request().postDataJSON();state.prices=a.p_stadium_prices.map((x,i)=>({level:i+1,...x}));state.config={...state.config,player_base_price:a.p_player_base_price,rating_exponent:a.p_rating_exponent,prime_age:a.p_prime_age,age_penalty_percent:a.p_age_penalty_percent,potential_premium_percent:a.p_potential_premium_percent,minimum_price:a.p_minimum_price};return json(true);
  }
  if(path==='/rest/v1/rpc/footballino_join_league'){state.competitionJoinCalled=true;return json({ok:true,division_id:'d3a',tier:3});}
  if(path==='/rest/v1/rpc/footballino_public_club_profile'){
   const a=route.request().postDataJSON();
   if(a.p_club_id!==profileClubId)return json(null);
   return json({club:{id:profileClubId,name:'باشگاه آزمایشی قهرمان',badge_url:null,cover_url:null,bio:'پروفایل آزمایشی',supporters:12500,stadium_level:3},owner:{username:'qa_club_owner',full_name:'مدیر آزمایشی'},honors:{league_titles:2,cup_titles:1,promotions:1,relegations:0}});
  }
  if(path.startsWith('/rest/v1/rpc/'))return json({ok:true});
  return json({},200);
 });
}
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
const errors=[];
try{
 const authPage=await browser.newPage({viewport:{width:390,height:844}});
 authPage.on('pageerror',e=>errors.push('auth: '+e.message));
 authPage.on('console',m=>{if(m.type()==='error')errors.push('auth console: '+m.text())});
 authPage.on('response',r=>{if(r.status()>=400)errors.push('auth HTTP '+r.status()+' '+r.url())});
 await mockSupabase(authPage);
 await authPage.goto(base+'/auth.html',{waitUntil:'commit'});
 await authPage.waitForFunction(()=>window.FOOTBALLINO_AUTH_READY===true,{timeout:10000});
 await authPage.setViewportSize({width:320,height:760});
 assert.equal(await authPage.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,'Auth page must not overflow on narrow mobile');
 await authPage.setViewportSize({width:390,height:844});
 assert.equal(await authPage.title(),'ورود و ثبت‌نام | فوتبالینو');
 assert.equal(await authPage.locator('#loginUsername').count(),1,'Username field missing');
 assert.equal(await authPage.locator('#loginPassword').count(),1,'Password field missing');
 await authPage.locator('#loginSubmit').click();
 assert.match(await authPage.locator('#authStatus').textContent(),/نام کاربری/,'Empty login form should show validation');
 await authPage.locator('#loginPassword').fill('HiddenPass123!');
 await authPage.locator('[data-toggle="loginPassword"]').click();
 assert.equal(await authPage.locator('#loginPassword').getAttribute('type'),'text','Password visibility toggle failed');
 await authPage.locator('[data-toggle="loginPassword"]').click();
 assert.equal(await authPage.locator('#loginPassword').getAttribute('type'),'password','Password hide toggle failed');
 await authPage.locator('#forgotPassword').click();
 await authPage.locator('#supportLink').waitFor({state:'visible',timeout:5000});
 assert.equal(await authPage.locator('#supportLink').isVisible(),true,'Support link must come from admin settings');
 assert.equal(await authPage.locator('#supportLink').getAttribute('href'),'https://support.example.test/contact');
 await authPage.locator('#backToLogin').click();
 await authPage.locator('#loginUsername').fill('qa_footballino');
 await authPage.locator('#loginPassword').fill('WrongPass123!');
 await authPage.locator('#loginSubmit').click();
 await authPage.waitForTimeout(150);
 assert.equal(await authPage.locator('#authStatus').textContent(),'نام کاربری یا رمز عبور اشتباه است.','Invalid login must use generic error');
 errors.length=0;
 await authPage.locator('#loginPassword').fill('CorrectPass123!');
 await authPage.locator('#loginSubmit').click();
 try{await authPage.waitForURL('**/index.html',{timeout:7000,waitUntil:'commit'})}catch{throw new Error('Username login did not redirect. Status: '+await authPage.locator('#authStatus').textContent()+'; diagnostics: '+errors.join(' | '))}
 assert.match(authPage.url(),/index\.html$/,'Username/password login must enter the game');
 await authPage.goto(base+'/index.html',{waitUntil:'commit'});
 await authPage.waitForTimeout(300);
 assert.match(authPage.url(),/index\.html$/,'Persisted session must survive a browser reload');
 await authPage.close();

 const registerPage=await browser.newPage({viewport:{width:390,height:844}});
 registerPage.on('pageerror',e=>errors.push('register: '+e.message));
 await mockSupabase(registerPage);
 await registerPage.goto(base+'/auth.html',{waitUntil:'commit'});
 await registerPage.waitForFunction(()=>window.FOOTBALLINO_AUTH_READY===true,{timeout:10000});
 await registerPage.locator('#registerTab').click();
 const signupFields=['#clubName','#registerUsername','#registerPassword','#phone'];
 assert.equal(await registerPage.locator('#registerForm input').count(),4,'Registration must contain exactly four fields');
 for(const id of signupFields)assert.equal(await registerPage.locator(id).count(),1,'Missing signup field '+id);
 assert.equal(await registerPage.locator('#otpForm').count(),0,'SMS OTP flow must not exist');
 await registerPage.locator('#clubName').fill('English Club');
 await registerPage.locator('#registerUsername').fill('qa_new_user');
 await registerPage.locator('#registerPassword').fill('StrongPass123');
 await registerPage.locator('#phone').fill('09121234567');
 await registerPage.locator('#registerSubmit').click();
 assert.match(await registerPage.locator('#authStatus').textContent(),/فارسی/,'English-only club name must be rejected');
 await registerPage.locator('#clubName').fill('باشگاه تست');
 await registerPage.locator('#registerUsername').fill('نام‌کاربری');
 await registerPage.locator('#registerSubmit').click();
 assert.match(await registerPage.locator('#authStatus').textContent(),/نام کاربری باید/,'Non-English username must be rejected');
 await registerPage.locator('#registerUsername').fill('qa_new_user');
 await registerPage.locator('#registerPassword').fill('short1');
 await registerPage.locator('#registerSubmit').click();
 assert.match(await registerPage.locator('#authStatus').textContent(),/حداقل ۸/,'Short password must be rejected');
 await registerPage.locator('#registerPassword').fill('StrongPass123');
 await registerPage.locator('#phone').fill('12345');
 await registerPage.locator('#registerSubmit').click();
 assert.match(await registerPage.locator('#authStatus').textContent(),/شماره موبایل معتبر نیست/,'Invalid phone must be rejected');
 await registerPage.locator('#phone').fill('09121234567');
 await registerPage.locator('#registerSubmit').click();
 await registerPage.waitForURL('**/index.html',{timeout:15000,waitUntil:'commit'});
 assert.ok(registerPage.url().endsWith('index.html'),'Four-field no-SMS signup must create a session and enter the game');
 assert.deepEqual(Object.keys(state.signupPayload).sort(),['club_name','password','phone','username'],'Signup must send exactly four fields');
 assert.equal(state.signupPayload.phone,'+989121234567','Iranian mobile must normalize to E.164');
 assert.equal(state.signupPayload.username,'qa_new_user');
 await registerPage.close();
 const unauth=await browser.newPage();
 await unauth.goto(base+'/index.html',{waitUntil:'commit'});
 await unauth.waitForURL('**/auth.html');
 assert.match(unauth.url(),/auth\.html$/,'Unauthenticated users must be redirected to username/password login');
 await unauth.close();

 const page=await browser.newPage({viewport:{width:1365,height:900}});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url())});
 await page.addInitScript(s=>localStorage.setItem('footballino-auth-v1',JSON.stringify(s)),session);
 await mockSupabase(page);
 await page.goto(base+'/index.html?qa=1',{waitUntil:'commit',timeout:30000});
 await page.waitForTimeout(12000);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('footballino:scheduled-match-start',{detail:{fixtureId:'ci-scheduled-fixture'}})));
 await page.waitForTimeout(500);
 assert.equal(await page.title(),'فوتبالینو | مدیریت باشگاه');
 assert.equal(await page.locator('#pitch').count(),1);
 assert.equal(await page.locator('#startBtn').count(),0,'System-scheduled matches must not expose a manual start button');
 assert.equal(await page.locator('#squadList .player-row').count(),11);
 assert.equal(await page.locator('#pitch3d').count(),1,'3D canvas should initialize; errors='+errors.join(' | '));
 assert.equal(await page.locator('#footballino-competition-hub').count(),1,'Competition hub should mount');
 assert.ok(await page.locator('#footballino-comp-body .comp-card').count()>=5,'League pyramid, table and fixture cards should render');
 assert.equal(await page.locator('#join-league').count(),1,'New club should be able to join an open bottom-tier group');
 assert.ok(await page.locator('#footballino-comp-body .comp-fixture').count()>=2,'Played and upcoming league fixtures should render');
 await page.locator('#join-league').click();
 await page.waitForFunction(()=>document.querySelector('#footballino-comp-message')?.textContent.includes('ثبت‌نام'));
 assert.equal(state.competitionJoinCalled,true,'League registration must call the secure server RPC');
 assert.equal(await page.evaluate(()=>window.FOOTBALLINO_3D_READY===true),true,'3D scene boot marker missing');
 const matchIntegrity=await page.evaluate(()=>{const s=window.__FOOTBALLINO_STATE__,ids=s.players.map(p=>p.id);return{count:ids.length,unique:new Set(ids).size,teams:[s.players.filter(p=>p.team===0).length,s.players.filter(p=>p.team===1).length],playersInBounds:s.players.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=20&&p.x<=980&&p.y>=20&&p.y<=505),ballInBounds:Number.isFinite(s.ball.x)&&Number.isFinite(s.ball.y)&&s.ball.x>=0&&s.ball.x<=1000&&s.ball.y>=0&&s.ball.y<=525}});
 assert.deepEqual(matchIntegrity,{count:22,unique:22,teams:[11,11],playersInBounds:true,ballInBounds:true},'Match must retain 22 unique players and keep every entity in bounds');
 assert.deepEqual(await page.evaluate(()=>window.FOOTBALLINO_MATCH_TEST_API?.probeRedCardExclusion()),{ok:true,activeOpponentCount:10,activeTeammateCount:9},'Sent-off players must be excluded from defensive and teammate AI candidate sets');
 assert.equal(await page.evaluate(()=>window.FOOTBALLINO_MATCH_TEST_API.assertMatchIntegrity()),true,'Runtime match integrity guard failed');
 assert.deepEqual(await page.evaluate(()=>window.FOOTBALLINO_MATCH_TEST_API.probeBoundsGuard()),{ok:true,player:{x:20,y:505},ball:{x:1000,y:0}},'Players and ball must be clamped to the pitch boundaries');

 await page.waitForFunction(()=>window.FOOTBALLINO_ANIMATION_PACK_STATUS?.ready===true,{timeout:30000});
 assert.deepEqual(await page.evaluate(()=>window.FOOTBALLINO_ANIMATION_PACK_STATUS),{loaded:8,retargeted:8,total:8,ready:true},'All eight free clips must load and retarget to player rigs');
  assert.equal(await page.evaluate(()=>window.FOOTBALLINO_STAFF_READY),2,'Coach and doctor GLB staff models must load into the 3D scene');
 await page.waitForFunction(()=>window.FOOTBALLINO_STADIUM_READY===true,{timeout:15000});
 assert.match(await page.evaluate(()=>window.FOOTBALLINO_STADIUM_ASSET),/footballino-stadium-small\.glb$/,'Level 1 must load its own stadium GLB');
 assert.equal(await page.locator('#squadList .player-value').count(),11,'Player values should render');
 assert.equal(await page.locator('#marketListings').count(),1);
 assert.equal(await page.locator('a[href="match-center.html"]').count(),1,'Dedicated match page link missing');
 assert.equal(await page.locator('a[href="formation.html"]').count(),1,'Dedicated formation page link missing');
 assert.equal(await page.locator('#cloudRoster .cloud-roster-row').count(),22,'All 22 server players should render');
 assert.equal(await page.locator('#walletHistory').count(),1,'Wallet transaction history should render');
 assert.equal(await page.locator('#trainingBtn').count(),1);
 assert.equal(await page.locator('#recoveryBtn').count(),1);
 await page.locator('#marketPlayer').selectOption({index:1});
 assert.match(await page.locator('#marketPricePreview').textContent(),/سکه/,'Automatic player price preview missing');
 
 await page.locator('#marketListBtn').click();
 await page.waitForFunction(()=>document.querySelector('#marketStatus').textContent.includes('در بازار قرار گرفت'));
 await page.locator('#trainingPlayer').selectOption({index:1});
 await page.locator('#trainingSkill').selectOption('speed');
 await page.locator('#trainingBtn').click();
 await page.waitForFunction(()=>document.querySelector('#trainingStatus').textContent.includes('تمرین ثبت شد'));
 await page.locator('#medicalPlayer').selectOption({index:1});
 await page.locator('#medicalBtn').click();
 await page.waitForFunction(()=>document.querySelector('#medicalStatus').textContent.includes('درمان انجام شد'));
 await page.locator('#recoveryBtn').click();
 await page.waitForFunction(()=>document.querySelector('#medicalStatus').textContent.includes('ریکاوری انجام شد'));
 await page.locator('#stadiumTier').selectOption('2');
 assert.equal(await page.locator('#stadiumTier').inputValue(),'2','Stadium target level selection failed');
 await page.locator('#buyStadiumBtn').click();
 await page.waitForTimeout(300);
 assert.equal(state.stadiumRpcCalled,true,'Server-side stadium purchase RPC was not called; message='+await page.locator('#stadiumPurchaseMessage').textContent());
 assert.equal(state.stadiumRpcArgs.p_target_level,2,'Stadium RPC received the wrong target level');
 assert.equal(state.club.stadium_level,2,'Server-side stadium purchase was not called');
 assert.equal(state.wallet.coins,75000,'Server wallet was not debited');
 assert.equal(await page.evaluate(()=>window.FOOTBALLINO_HOME_STADIUM.level),2,'3D stadium tier did not update live');
 await page.waitForFunction(()=>window.FOOTBALLINO_STADIUM_READY===true&&/footballino-stadium\.glb$/.test(window.FOOTBALLINO_STADIUM_ASSET),{timeout:15000});
 assert.equal(await page.evaluate(()=>window.FOOTBALLINO_CROWD.capacity),9000,'Crowd capacity did not update');
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('.avatar').click();
 await page.waitForURL('**/auth.html',{timeout:10000,waitUntil:'commit'});
 assert.match(page.url(),/auth\.html$/,'Logout must return to the authentication page');
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.endsWith('-auth-token')).length),0,'Logout must clear the persisted session');
 await page.close();

 const admin=await browser.newPage({viewport:{width:1365,height:900}});
 admin.on('pageerror',e=>errors.push('admin: '+e.message));
 await admin.addInitScript(s=>localStorage.setItem('footballino-auth-v1',JSON.stringify(s)),session);
 await mockSupabase(admin);
 await admin.goto(base+'/admin.html',{waitUntil:'commit'});
 await admin.waitForTimeout(300);
 assert.equal(await admin.locator('#stadiumPriceRows tr').count(),9,'Admin must show nine stadium tiers');
 assert.equal(await admin.locator('#stadiumPriceRows input[data-currency="coins"]').count(),9);
 assert.equal(await admin.locator('#stadiumPriceRows input[data-currency="diamonds"]').count(),9);
 await admin.locator('#stadiumPriceRows input[data-tier="1"][data-currency="coins"]').fill('30000');
 await admin.locator('#playerBasePrice').fill('5000');
 await admin.locator('#saveEconomy').click();
 await admin.waitForTimeout(300);
 await admin.locator('#supportContactUrl').fill('https://support.example.test/help');
 await admin.locator('#supportContactLabel').fill('پشتیبانی فوتبالینو');
 await admin.locator('#saveSupport').click();
 await admin.waitForTimeout(150);
 assert.match(await admin.locator('#supportSaveStatus').textContent(),/ذخیره/,'Admin support contact should save to server');
 assert.equal(state.prices[1].coins,30000,'Admin stadium price update did not reach server');
 assert.equal(state.config.player_base_price,5000,'Admin player base price update did not reach server');
 assert.deepEqual(errors,[],'Browser runtime errors detected');

 const profilePage=await browser.newPage({viewport:{width:390,height:844}});
 profilePage.on('pageerror',e=>errors.push('club profile: '+e.message));
 await mockSupabase(profilePage);
 await profilePage.goto(base+'/club-profile.html?club='+profileClubId,{waitUntil:'domcontentloaded'});
 await profilePage.waitForFunction(()=>document.querySelector('#clubProfile')?.hidden===false,{timeout:10000});
 assert.equal(await profilePage.locator('#clubName').textContent(),'باشگاه آزمایشی قهرمان');
 assert.equal(await profilePage.locator('#leagueTitles').textContent(),'۲');
 assert.equal(await profilePage.locator('#cupTitles').textContent(),'۱');
 assert.equal(await profilePage.locator('#promotions').textContent(),'۱');
 assert.equal(await profilePage.locator('#totalTrophies').textContent(),'۳');
 assert.equal(await profilePage.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,'Club profile must fit a mobile viewport');
 await profilePage.goto(base+'/club-profile.html?club=55555555-5555-4555-8555-555555555555',{waitUntil:'domcontentloaded'});
 await profilePage.waitForFunction(()=>document.querySelector('#clubProfileStatus')?.textContent.includes('در دسترس عمومی نیست'),{timeout:10000});
 await profilePage.close();
 assert.deepEqual(errors,[],'Browser runtime errors detected');

 console.log('Footballino username/password login, phone signup, auth gate, 3D scene, server wallet, market UI and admin cloud pricing tests passed.');
}finally{await browser.close()}
