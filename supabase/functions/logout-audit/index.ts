import { createClient } from "npm:@supabase/supabase-js@2.120.1";
const URL=Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLIC_KEY=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
async function sha(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response(JSON.stringify({error:"METHOD_NOT_ALLOWED"}),{status:405,headers:cors});
 const token=req.headers.get("Authorization")?.replace(/^Bearer\s+/i,"");
 if(!token)return new Response(JSON.stringify({error:"UNAUTHORIZED"}),{status:401,headers:cors});
 const client=createClient(URL,PUBLIC_KEY,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await client.auth.getUser(token);
 if(error||!user)return new Response(JSON.stringify({error:"UNAUTHORIZED"}),{status:401,headers:cors});
 const ip=(req.headers.get("x-real-ip")||req.headers.get("cf-connecting-ip")||"unknown").slice(0,100);
 const ipHash=await sha("footballino-ip:"+SERVICE_KEY+":"+ip);
 const admin=createClient(URL,SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error:logError}=await admin.rpc("footballino_log_login_event",{p_user_id:user.id,p_event_type:"logout",p_ip_hash:ipHash});
 if(logError)return new Response(JSON.stringify({error:"AUDIT_UNAVAILABLE"}),{status:503,headers:cors});
 return new Response(JSON.stringify({ok:true}),{status:200,headers:cors});
});
