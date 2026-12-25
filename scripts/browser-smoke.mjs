import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:4173';
const supabaseHost='https://xunqpvhrpsfovfhhrotr.supabase.co';
const now=Math.floor(Date.now()/1000);
const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',phone:'+989121234567',app_metadata:{provider:'phone',providers:['phone'],role:'admin'},user_metadata:{full_name:'آزمایش کاربر'},created_at:new Date().toISOString()};
const jwt='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.'+Buffer.from(JSON.stringify({sub:user.id,role:'authenticated',exp:now+7200,iat:now,app_metadata:user.app_metadata})).toString('base64url')+'.signature';
const session={access_token:jwt,token_type:'bearer',expires_in:7200,expires_at:now+7200,refresh_token:'mock-refresh-token',user};
const club={id:'22222222-2222-4222-8222-222222222222',owner_id:user.id,name:'فوتبالینو تست',supporters:12000,stadium_level:1};
const wallet={user_id:user.id,coins:100000,diamonds:100};
const prices=Array.from({length:9},(_,i)=>({level:i+1,coins:[0,25000,60000,120000,220000,350000,520000,750000,1000000][i],diamonds:[0,10,20,35,60,90,130,180,250][i]}));
const config={id:'global',player_base_price:2500,rating_exponent:2.15,prime_age:27,age_penalty_percent:1.8,potential_premium_percent:30,minimum_price:250};
const roles=['GK','DEF','DEF','DEF','DEF','MID','MID','MID','ATT','ATT','ATT','GK','DEF','DEF','DEF','MID','MID','MID','ATT','ATT','ATT','ATT'];
const players=Array.from({length:22},(_,i)=>({id:'33333333-3333-4333-8333-'+String(i+1).padStart(12,'0'),club_id:club.id,full_name:'بازیکن آزمایشی '+(i+1),shirt_number:i+1,role:roles[i],overall:60+i%15,age:19+i%10,potential:70+i%20,speed:55+i%10,passing:58+i%10,shooting:54+i%12,dribbling:56+i%10,defending:52+i%12,goalkeeping:i<1?70:10,stamina:100}));
const state={club:{...club},wallet:{...wallet},prices:prices.map(x=>({...x})),config:{...config}};
async function mockSupabase(page){
 await page.route(supabaseHost+'/**',async route=>{
  const u=new URL(route.request().url()),path=u.pathname,method=route.request().method();
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(path==='/auth/v1/user')return json(user);
  if(path==='/auth/v1/otp')return json({});
  if(path==='/auth/v1/verify')return json({...session,user});
  if(path==='/rest/v1/wallets')return json(state.wallet);
  if(path==='/rest/v1/clubs')return json(state.club);
  if(path==='/rest/v1/stadium_prices')return json(state.prices);
  if(path==='/rest/v1/economy_config')return json(state.config);
  if(path==='/rest/v1/players')return json(players);
  if(path==='/rest/v1/market_listings')return json([]);
  if(path==='/rest/v1/wallet_transactions')return json([]);
  if(path==='/rest/v1/rpc/footballino_purchase_stadium'){
   const a=route.request().postDataJSON();const p=state.prices[a.p_target_level-1];
   if(a.p_target_level!==state.club.stadium_level+1)return json({message:'INVALID_STADIUM_LEVEL'},400);
   const cost=p[a.p_currency];if(state.wallet[a.p_currency]<cost)return json({message:'INSUFFICIENT_FUNDS'},400);
   state.wallet[a.p_currency]-=cost;state.club.stadium_level=a.p_target_level;
   return json({ok:true,level:state.club.stadium_level,currency:a.p_currency,price:cost,coins:state.wallet.coins,diamonds:state.wallet.diamonds});
  }
  if(path==='/rest/v1/rpc/footballino_admin_update_economy'){
   const a=route.request().postDataJSON();state.prices=a.p_stadium_prices.map((x,i)=>({level:i+1,...x}));state.config={...state.config,player_base_price:a.p_player_base_price,rating_exponent:a.p_rating_exponent,prime_age:a.p_prime_age,age_penalty_percent:a.p_age_penalty_percent,potential_premium_percent:a.p_potential_premium_percent,minimum_price:a.p_minimum_price};return json(true);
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
 await mockSupabase(authPage);
 await authPage.goto(base+'/auth.html',{waitUntil:'domcontentloaded'});
 assert.equal(await authPage.title(),'ورود و ثبت‌نام | فوتبالینو');
 assert.equal(await authPage.locator('#phone').count(),1,'Phone number field missing');
 await authPage.locator('#registerTab').click();
 assert.equal(await authPage.locator('#fullName').isVisible(),true,'Signup must require a full name');
 assert.equal(await authPage.locator('#clubName').isVisible(),true,'Signup must collect a club name');
 await authPage.locator('#fullName').fill('کاربر تست');
 await authPage.locator('#clubName').fill('باشگاه تست');
 await authPage.locator('#phone').fill('+989121234567');
 await authPage.locator('#sendCode').click();
 await authPage.waitForTimeout(300);
 assert.equal(await authPage.locator('#otpForm').isVisible(),true,'Signup must advance to SMS OTP verification');
 assert.equal(await authPage.locator('#otp').count(),1,'SMS OTP input missing');
 await authPage.locator('#otp').fill('123456');
 await authPage.locator('#verifyCode').click();
 await authPage.waitForURL('**/index.html',{timeout:15000});
 assert.match(authPage.url(),/index\.html$/,'Verified phone OTP must enter the game');
 await authPage.close();

 const unauth=await browser.newPage();
 await unauth.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
 await unauth.waitForURL('**/auth.html');
 assert.match(unauth.url(),/auth\.html$/,'Unauthenticated users must be redirected to phone login');
 await unauth.close();

 const page=await browser.newPage({viewport:{width:1365,height:900}});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url())});
 await page.addInitScript(s=>localStorage.setItem('footballino-auth-v1',JSON.stringify(s)),session);
 await mockSupabase(page);
 await page.goto(base+'/index.html',{waitUntil:'domcontentloaded',timeout:30000});
 await page.waitForTimeout(12000);
 assert.equal(await page.title(),'فوتبالینو | مدیریت باشگاه');
 assert.equal(await page.locator('#pitch').count(),1);
 assert.equal(await page.locator('#startBtn').count(),1);
 assert.equal(await page.locator('#squadList .player-row').count(),11);
 assert.equal(await page.locator('#pitch3d').count(),1,'3D canvas should initialize; errors='+errors.join(' | '));
 assert.equal(await page.evaluate(()=>window.FOOTBALLINO_3D_READY===true),true,'3D scene boot marker missing');
 await page.waitForFunction(()=>window.FOOTBALLINO_STADIUM_READY===true,{timeout:15000});
 assert.match(await page.evaluate(()=>window.FOOTBALLINO_STADIUM_ASSET),/footballino-stadium-small\.glb$/,'Level 1 must load its own stadium GLB');
 assert.equal(await page.locator('#squadList .player-value').count(),11,'Player values should render');
 assert.equal(await page.locator('#marketListings').count(),1);
 assert.equal(await page.locator('#cloudRoster .cloud-roster-row').count(),22,'All 22 server players should render');
 assert.equal(await page.locator('#walletHistory').count(),1,'Wallet transaction history should render');
 assert.equal(await page.locator('#trainingBtn').count(),1);
 assert.equal(await page.locator('#recoveryBtn').count(),1);
 await page.locator('#stadiumTier').selectOption('2');
 await page.locator('#buyStadiumBtn').click();
 await page.waitForTimeout(300);
 assert.equal(state.club.stadium_level,2,'Server-side stadium purchase was not called');
 assert.equal(state.wallet.coins,75000,'Server wallet was not debited');
 assert.equal(await page.evaluate(()=>window.FOOTBALLINO_HOME_STADIUM.level),2,'3D stadium tier did not update live');
 await page.waitForFunction(()=>window.FOOTBALLINO_STADIUM_READY===true&&/footballino-stadium\.glb$/.test(window.FOOTBALLINO_STADIUM_ASSET),{timeout:15000});
 assert.equal(await page.evaluate(()=>window.FOOTBALLINO_CROWD.capacity),9000,'Crowd capacity did not update');
 await page.close();

 const admin=await browser.newPage({viewport:{width:1365,height:900}});
 admin.on('pageerror',e=>errors.push('admin: '+e.message));
 await admin.addInitScript(s=>localStorage.setItem('footballino-auth-v1',JSON.stringify(s)),session);
 await mockSupabase(admin);
 await admin.goto(base+'/admin.html',{waitUntil:'domcontentloaded'});
 await admin.waitForTimeout(300);
 assert.equal(await admin.locator('#stadiumPriceRows tr').count(),9,'Admin must show nine stadium tiers');
 assert.equal(await admin.locator('#stadiumPriceRows input[data-currency="coins"]').count(),9);
 assert.equal(await admin.locator('#stadiumPriceRows input[data-currency="diamonds"]').count(),9);
 await admin.locator('#stadiumPriceRows input[data-tier="1"][data-currency="coins"]').fill('30000');
 await admin.locator('#playerBasePrice').fill('5000');
 await admin.locator('#saveEconomy').click();
 await admin.waitForTimeout(300);
 assert.equal(state.prices[1].coins,30000,'Admin stadium price update did not reach server');
 assert.equal(state.config.player_base_price,5000,'Admin player base price update did not reach server');
 assert.deepEqual(errors,[],'Browser runtime errors detected');
 console.log('Footballino phone signup, auth gate, 3D scene, server wallet, market UI and admin cloud pricing tests passed.');
}finally{await browser.close()}
