import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch({headless:true});
const errors=[];
const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated'};
const rooms=[
 {id:'channel-1',room_type:'channel',title:'کانال رسمی فوتبالینو',scope_key:'footballino_official_channel',created_at:'2026-12-26T10:00:00Z',updated_at:'2026-12-26T10:00:00Z'},
 {id:'group-1',room_type:'group',title:'گروه رسمی فوتبالینو',scope_key:'gp_footballino',created_at:'2026-12-26T10:00:00Z',updated_at:'2026-12-26T10:00:00Z'},
 {id:'dm-1',room_type:'dm',title:'کاربر آزمایشی',scope_key:null,created_at:'2026-12-26T10:00:00Z',updated_at:'2026-12-26T10:00:00Z'}
];
let sent=0,read=0,openedDm=0;
const messages=[{id:'m1',room_id:'channel-1',sender_user_id:'22222222-2222-4222-8222-222222222222',body:'خبر رسمی آزمایشی',message_type:'text',created_at:new Date().toISOString()}];
const page=await browser.newPage({viewport:{width:390,height:844}});
page.on('pageerror',e=>errors.push(e.message));
await page.route('https://xunqpvhrpsfovfhhrotr.supabase.co/**',async route=>{
 const url=new URL(route.request().url()),path=url.pathname,method=route.request().method();
 const json=(data,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS','Access-Control-Expose-Headers':'content-range'},body:JSON.stringify(data)});
 if(method==='OPTIONS')return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS'}});
 if(path==='/auth/v1/user')return json(user);
 if(path==='/rest/v1/chat_room_members')return json(rooms.map(r=>({room_id:r.id,member_role:r.room_type==='channel'?'admin':'member'})));
 if(path==='/rest/v1/chat_rooms')return json(rooms);
 if(path==='/rest/v1/chat_room_reads') {if(method==='POST'){read++;return json([{room_id:'channel-1',user_id:user.id,last_read_at:new Date().toISOString()}],201)}return json([])}
 if(path==='/rest/v1/chat_messages'){
  if(method==='POST'){sent++;const body=route.request().postDataJSON();messages.push({id:'m'+(messages.length+1),room_id:body.room_id,sender_user_id:user.id,body:body.body,message_type:'text',created_at:new Date().toISOString()});return json([],201)}
  return json(messages.filter(m=>url.searchParams.get('room_id')?m.room_id===url.searchParams.get('room_id').replace('eq.',''):true));
 }
 if(path==='/rest/v1/rpc/footballino_chat_sender_profiles')return json([{user_id:'22222222-2222-4222-8222-222222222222',username:'newsdesk',full_name:'تحریریه فوتبالینو',avatar_url:null}]);
 if(path==='/rest/v1/rpc/footballino_has_moderator_permission')return json(false);
 if(path==='/rest/v1/rpc/footballino_open_direct_message'){openedDm++;return json({room_id:'dm-1',peer_user_id:'22222222-2222-4222-8222-222222222222',peer_username:'qa_user',peer_name:'کاربر آزمایشی'})}
 return json([]);
});
try{
 await page.goto('http://127.0.0.1:4173/messages.html?room=footballino_official_channel',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#activeChat')&&!document.querySelector('#activeChat').hidden,{timeout:10000});
 assert.equal(await page.locator('#activeTitle').innerText(),'کانال رسمی فوتبالینو');
 assert.equal(await page.locator('#createPollBtn').isVisible(),true,'Channel admin should have poll controls');
 assert.ok(await page.locator('.msg-bubble').count()>=1,'Channel messages should render');
 assert.ok(read>=1,'Opening a room should save read state');
 await page.locator('#messageInput').fill('پیام تست کانال');
 await page.locator('#messageForm button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('#chatStatus').textContent.includes('ارسال شد'));
 assert.equal(sent,1,'Message should be persisted through Supabase');
 assert.equal(await page.locator('.msg-bubble').count(),2,'Sent message should appear in conversation');
 await page.locator('#backToRooms').click();
 assert.equal(await page.locator('body').evaluate(el=>el.classList.contains('chat-open')),false,'Mobile back should return to room list');
 await page.setViewportSize({width:320,height:760});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Messenger must not overflow on narrow mobile');
 await page.locator('#roomSearch').fill('گروه رسمی');
 assert.equal(await page.locator('#roomList .msg-room').count(),1,'Room search should filter conversations');
 await page.goto('http://127.0.0.1:4173/messages.html?to=qa_user',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#activeChat')&&!document.querySelector('#activeChat').hidden,{timeout:10000});
 assert.equal(openedDm,1,'Private chat must use the secure server-side open/create RPC');
 assert.equal(await page.locator('#activeTitle').innerText(),'کاربر آزمایشی','Private chat should display the peer profile');
 assert.deepEqual(errors,[],'Messenger browser errors: '+errors.join(' | '));
 console.log('Messenger smoke passed: official channel, direct messages, live message persistence, read-state, mobile navigation, search and 320px layout.');
}finally{await browser.close()}
