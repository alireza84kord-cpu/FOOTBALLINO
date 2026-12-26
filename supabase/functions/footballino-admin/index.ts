import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLIC_KEY = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
const db = createClient(URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store" };
const reply = (body: unknown, status=200) => new Response(JSON.stringify(body), { status, headers: cors });
const randomDigits = (n:number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => String(x%10)).join("");
async function audit(adminId:string, action:string, target:string|null, details:Record<string,unknown>={}) {
  await db.from("game_admin_audit").insert({admin_user_id:adminId,action,target_user_id:target,details});
}
Deno.serve(async (req:Request) => {
 if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
 if(req.method!=="POST") return reply({error:"METHOD_NOT_ALLOWED"},405);
 try {
  const authHeader=req.headers.get("authorization")||"";
  if(!authHeader.startsWith("Bearer ")) return reply({error:"AUTH_REQUIRED"},401);
  const token=authHeader.slice(7);
  const callerClient=createClient(URL,PUBLIC_KEY,{global:{headers:{Authorization:authHeader}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user:caller},error:authError}=await callerClient.auth.getUser(token);
  if(authError||!caller||caller.app_metadata?.role!=="admin") return reply({error:"ADMIN_REQUIRED"},403);
  const {data:supportProfile,error:supportProfileError}=await db.from("profiles").select("username").eq("user_id",caller.id).maybeSingle();
  if(supportProfileError||String(supportProfile?.username||"").toLowerCase()!=="support") return reply({error:"SUPPORT_ACCOUNT_REQUIRED"},403);
  const body=await req.json(); const action=String(body?.action||"");
  if(action==="list_users") {
   const {data,error}=await db.auth.admin.listUsers({page:1,perPage:1000}); if(error) throw error;
   const users=data.users||[]; const ids=users.map(u=>u.id);
   if(!ids.length) return reply({users:[],moderators:[]});
   const [p,w,c,m]=await Promise.all([
    db.from("profiles").select("user_id,username,full_name,phone,account_status,avatar_url,last_login,created_at").in("user_id",ids),
    db.from("wallets").select("user_id,coins,diamonds").in("user_id",ids),
    db.from("clubs").select("id,owner_id,name,status,supporters,stadium_level,badge_url,is_ai_team").in("owner_id",ids),
    db.from("public_group_moderators").select("group_key,user_id")
   ]);
   if(p.error||w.error||c.error||m.error) throw (p.error||w.error||c.error||m.error);
   const by=(rows:any[],key:string)=>new Map(rows.map(x=>[x[key],x]));
   const pm=by(p.data||[],"user_id"),wm=by(w.data||[],"user_id"),cm=by(c.data||[],"owner_id");
   return reply({users:users.map(u=>({id:u.id,email:u.email,created_at:u.created_at,last_sign_in_at:u.last_sign_in_at,banned_until:u.banned_until,app_role:u.app_metadata?.role||"user",profile:pm.get(u.id)||null,wallet:wm.get(u.id)||null,club:cm.get(u.id)||null})),moderators:m.data||[]});
  }
  if(action==="set_phone") {
   const id=String(body.user_id||""); const phone=String(body.phone||"").trim();
   if(!/^\\+[1-9]\\d{7,14}$/.test(phone)) return reply({error:"INVALID_PHONE"},400);
   const {data:targetData,error:targetError}=await db.auth.admin.getUserById(id); const targetUser=targetData?.user;
   if(targetError||!targetUser) throw new Error("USER_NOT_FOUND");
   if(targetUser.app_metadata?.role==="admin" && id!==caller.id) throw new Error("CANNOT_CHANGE_ADMIN_PHONE");
   const {data:existing,error:lookupError}=await db.from("profiles").select("user_id").eq("phone",phone).neq("user_id",id).maybeSingle();
   if(lookupError) throw lookupError;
   if(existing) return reply({error:"PHONE_TAKEN"},409);
   const {data:oldProfile,error:oldError}=await db.from("profiles").select("phone").eq("user_id",id).single();
   if(oldError||!oldProfile) throw new Error("PROFILE_NOT_FOUND");
   const {error:updateError}=await db.from("profiles").update({phone,phone_verified:false,updated_at:new Date().toISOString()}).eq("user_id",id);
   if(updateError) {
    if(String(updateError.code||"")==="23505") return reply({error:"PHONE_TAKEN"},409);
    throw updateError;
   }
   const {error:metaError}=await db.auth.admin.updateUserById(id,{user_metadata:{...(targetUser.user_metadata||{}),phone_number:phone}});
   if(metaError) {
    await db.from("profiles").update({phone:oldProfile.phone,updated_at:new Date().toISOString()}).eq("user_id",id);
    throw metaError;
   }
   await audit(caller.id,"phone_number_changed",id,{phone_changed:true});
   return reply({ok:true});
  }
  if(action==="set_user_ban") {
   const id=String(body.user_id||""); const banned=!!body.banned;
   const {data,error}=await db.auth.admin.getUserById(id); if(error||!data.user) throw new Error("USER_NOT_FOUND");
   if(id===caller.id || data.user.app_metadata?.role==="admin") throw new Error("CANNOT_MODERATE_ADMIN");
   if(data.user.app_metadata?.is_ai_team && !banned) throw new Error("AI_TEAM_LOGIN_DISABLED");
   const {error:updateError}=await db.auth.admin.updateUserById(id,{ban_duration:banned?"876000h":"none"}); if(updateError) throw updateError;
   await db.from("profiles").update({account_status:banned?"blocked":"active",updated_at:new Date().toISOString()}).eq("user_id",id);
   await audit(caller.id,banned?"user_banned":"user_unbanned",id,{});
   return reply({ok:true});
  }
  if(action==="set_phone") {
   const id=String(body.user_id||"");const phone=String(body.phone||"").replace(/[\\s()-]/g,"");
   if(!/^\\+[1-9][0-9]{7,14}$/.test(phone)) return reply({error:"INVALID_PHONE_E164"},400);
   const {data,error}=await db.auth.admin.getUserById(id);if(error||!data.user)throw new Error("USER_NOT_FOUND");
   if(data.user.app_metadata?.role==="admin"&&id!==caller.id)throw new Error("CANNOT_CHANGE_ADMIN_PHONE");
   const {data:existing,error:lookupError}=await db.from("profiles").select("user_id").eq("phone",phone).neq("user_id",id).maybeSingle();
   if(lookupError)throw lookupError;if(existing) return reply({error:"PHONE_ALREADY_REGISTERED"},409);
   const oldPhone=data.user.phone||null;
   const {error:updateAuthError}=await db.auth.admin.updateUserById(id,{phone,phone_confirm:true,user_metadata:{...(data.user.user_metadata||{}),phone_number:phone}});
   if(updateAuthError)throw updateAuthError;
   const {error:updateProfileError}=await db.from("profiles").update({phone,updated_at:new Date().toISOString()}).eq("user_id",id);
   if(updateProfileError){await db.auth.admin.updateUserById(id,{phone:oldPhone,phone_confirm:!!oldPhone,user_metadata:data.user.user_metadata||{}});throw updateProfileError;}
   await audit(caller.id,"phone_updated",id,{old_phone:oldPhone,new_phone:phone});
   return reply({ok:true,phone});
  }
  if(action==="set_password") {
   const id=String(body.user_id||""); const password=String(body.password||"");
   if(password.length<10||password.length>128) return reply({error:"PASSWORD_LENGTH"},400);
   const {data,error}=await db.auth.admin.getUserById(id); if(error||!data.user) throw new Error("USER_NOT_FOUND");
   if(data.user.app_metadata?.role==="admin" && id!==caller.id) throw new Error("CANNOT_CHANGE_ADMIN_PASSWORD");
   if(data.user.app_metadata?.is_ai_team) throw new Error("AI_TEAM_LOGIN_DISABLED");
   const {error:updateError}=await db.auth.admin.updateUserById(id,{password}); if(updateError) throw updateError;
   await audit(caller.id,"password_reset",id,{sessions_revoked:true});
   return reply({ok:true,sessions_revoked:true});
  }
  if(action==="revoke_sessions") {
   const id=String(body.user_id||"");
   const {data,error}=await db.auth.admin.getUserById(id); if(error||!data.user) throw new Error("USER_NOT_FOUND");
   return reply({ok:true,ready_for_session_revoke:true});
  }
  if(action==="create_ai_team") {
   let createdUserId:string|null=null;
   try {
    const name=String(body.name||"").trim(); const seasonId=String(body.season_id||"").trim();
    if(name.length<3||name.length>32||!/[ء-يپچژگک]/.test(name)||/[A-Za-z]/.test(name)) return reply({error:"INVALID_AI_CLUB_NAME"},400);
    const normalized=name.normalize("NFKC").replace(/[يى]/g,"ی").replace(/ك/g,"ک").replace(/[\s\u200c\u200d\u200e\u200f\u0640_0-9۰-۹٠-٩.,،؛:!?؟(){}\[\]-]/gu,"").toLowerCase();
    const {data:existing}=await db.from("clubs").select("id").eq("normalized_name",normalized).maybeSingle();
    if(existing) return reply({error:"CLUB_NAME_TAKEN"},409);
    let season:any=null;
    if(seasonId) {
     const {data:s,error:se}=await db.from("league_seasons").select("id,division_id,status").eq("id",seasonId).single();
     if(se||!s||s.status==="completed") throw new Error("INVALID_LEAGUE_SEASON");
     season=s;
     const {data:d,error:de}=await db.from("league_divisions").select("club_limit").eq("id",season.division_id).single();
     if(de||!d) throw new Error("LEAGUE_DIVISION_NOT_FOUND");
     const {count,error:ce}=await db.from("league_entries").select("id",{count:"exact",head:true}).eq("season_id",seasonId).eq("entry_status","active");
     if(ce) throw ce; if((count||0)>=d.club_limit) throw new Error("LEAGUE_GROUP_FULL");
     const {count:fixtureCount,error:fe}=await db.from("league_fixtures").select("id",{count:"exact",head:true}).eq("season_id",seasonId);
     if(fe) throw fe; if((fixtureCount||0)>0) throw new Error("LEAGUE_FIXTURES_ALREADY_GENERATED");
    }
    const username="ai_"+crypto.randomUUID().replaceAll("-","").slice(0,16);
    const email="ai-"+crypto.randomUUID()+"@accounts.footballino.invalid";
    const password=crypto.randomUUID()+crypto.randomUUID()+"A9!";
    const phone="+989"+randomDigits(9);
    const {data:created,error:createError}=await db.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{username,phone_number:phone,club_name:name,full_name:name}});
    if(createError||!created.user) throw (createError||new Error("AI_ACCOUNT_CREATE_FAILED"));
    const user=created.user;createdUserId=user.id;
    const {error:metaError}=await db.auth.admin.updateUserById(user.id,{app_metadata:{...(user.app_metadata||{}),role:"ai_team",is_ai_team:true}});
    if(metaError) throw metaError;
    const {data:club,error:clubError}=await db.from("clubs").select("id,name").eq("owner_id",user.id).single();
    if(clubError||!club) throw (clubError||new Error("AI_CLUB_CREATE_FAILED"));
    const {error:extraPlayersError}=await db.from("players").insert([
     {club_id:club.id,full_name:"دروازه‌بان ذخیره ۲",shirt_number:23,role:"GK",overall:54,age:21,potential:68,speed:40,passing:50,shooting:18,dribbling:28,defending:35,goalkeeping:58,stamina:100},
     {club_id:club.id,full_name:"مدافع ذخیره ۴",shirt_number:24,role:"DEF",overall:55,age:22,potential:70,speed:62,passing:50,shooting:28,dribbling:42,defending:58,goalkeeping:10,stamina:100},
     {club_id:club.id,full_name:"هافبک ذخیره ۴",shirt_number:25,role:"MID",overall:54,age:20,potential:74,speed:60,passing:61,shooting:40,dribbling:53,defending:48,goalkeeping:10,stamina:100},
     {club_id:club.id,full_name:"مهاجم ذخیره ۵",shirt_number:26,role:"ATT",overall:53,age:19,potential:75,speed:70,passing:46,shooting:55,dribbling:59,defending:24,goalkeeping:10,stamina:100}
    ]); if(extraPlayersError) throw extraPlayersError;
    const {error:flagError}=await db.from("clubs").update({is_ai_team:true}).eq("id",club.id); if(flagError) throw flagError;
    const {error:profileBlockError}=await db.from("profiles").update({account_status:"blocked"}).eq("user_id",user.id); if(profileBlockError) throw profileBlockError;
    if(season) {
     const {error:entryError}=await db.from("league_entries").insert({season_id:season.id,division_id:season.division_id,club_id:club.id,owner_id:user.id,entry_status:"active"});
     if(entryError) throw entryError;
    }
    await audit(caller.id,"ai_team_created",user.id,{club_id:club.id,name,season_id:seasonId||null,passive:true});
    return reply({ok:true,user_id:user.id,club_id:club.id,name,players_seeded:26});
   } catch(error) {
    if(createdUserId) {
     await db.from("league_entries").delete().eq("owner_id",createdUserId);
     await db.auth.admin.deleteUser(createdUserId);
    }
    throw error;
   }
  }
  if(action==="archive_ai_team") {
   const id=String(body.user_id||"");
   const {data:club,error}=await db.from("clubs").select("id,is_ai_team").eq("owner_id",id).single();
   if(error||!club||!club.is_ai_team) throw new Error("AI_TEAM_NOT_FOUND");
   await db.from("league_entries").update({entry_status:"removed"}).eq("club_id",club.id).eq("entry_status","active");
   const {error:updateError}=await db.from("clubs").update({status:"suspended"}).eq("id",club.id); if(updateError) throw updateError;
   await db.auth.admin.updateUserById(id,{ban_duration:"876000h"});
   await audit(caller.id,"ai_team_archived",id,{club_id:club.id});
   return reply({ok:true,archived:true});
  }
  return reply({error:"UNKNOWN_ACTION"},400);
 } catch(error) {
  return reply({error:error instanceof Error?error.message:"ADMIN_ACTION_FAILED"},400);
 }
});
