import { createClient } from "npm:@supabase/supabase-js@2.120.1";
const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLIC_KEY = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
const admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
type Player = { id:string; full_name:string; shirt_number:number; role:string; overall:number; speed:number; passing:number; shooting:number; dribbling:number; defending:number; goalkeeping:number; stamina:number };
type Club = { id:string; name:string; is_ai_team:boolean; stadium_level:number; supporters:number };
type MatchEvent = { minute:number; type:string; team:"home"|"away"; player:string; player_id?:string; player_number?:number; assist_player_id?:string; assist?:string; assist_number?:number; positions?:Array<{team:"home"|"away";player_number:number;x:number;y:number}>; ball?:{x:number;y:number}; detail:string };
function seeded(seed:number) { let x = seed >>> 0 || 0x9e3779b9; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
function poisson(lambda:number, rnd:()=>number) { const limit=Math.exp(-lambda);let k=0,p=1;do{k++;p*=rnd()}while(p>limit&&k<8);return k-1; }
function avg(xs:number[], fallback=50) { return xs.length ? xs.reduce((a,b)=>a+b,0)/xs.length : fallback; }
function choose<T>(xs:T[],rnd:()=>number):T { return xs[Math.floor(rnd()*xs.length)] ?? xs[0]; }
function weightedChoose<T>(xs:T[],weight:(item:T)=>number,rnd:()=>number):T {
 if(!xs.length)throw new Error("EMPTY_SELECTION");
 const weights=xs.map(x=>Math.max(0.1,weight(x)));
 const total=weights.reduce((a,b)=>a+b,0);
 let cursor=rnd()*total;
 for(let i=0;i<xs.length;i++){cursor-=weights[i];if(cursor<=0)return xs[i];}
 return xs[xs.length-1];
}

async function runFixture(f:any) {
 const [{data:clubs,error:clubErr},{data:players,error:playerErr},{data:tactics}] = await Promise.all([
  admin.from("clubs").select("id,name,is_ai_team,stadium_level,supporters").in("id",[f.home_club_id,f.away_club_id]),
  admin.from("players").select("id,club_id,full_name,shirt_number,role,overall,speed,passing,shooting,dribbling,defending,goalkeeping,stamina").in("club_id",[f.home_club_id,f.away_club_id]),
  admin.from("club_tactics").select("club_id,tactic,positions,roles").in("club_id",[f.home_club_id,f.away_club_id])
 ]);
 if(clubErr||playerErr) throw clubErr||playerErr;
 const home=clubs?.find((c:Club)=>c.id===f.home_club_id) as Club|undefined;
 const away=clubs?.find((c:Club)=>c.id===f.away_club_id) as Club|undefined;
 if(!home||!away) throw new Error("FIXTURE_CLUB_MISSING");
 const hp=(players||[]).filter((p:Player&{club_id:string})=>p.club_id===home.id) as Player[];
 const ap=(players||[]).filter((p:Player&{club_id:string})=>p.club_id===away.id) as Player[];
 if(hp.length<11||ap.length<11) throw new Error("MATCH_ROSTER_INCOMPLETE");
 const homeTactics=tactics?.find((x:any)=>x.club_id===home.id);
 const awayTactics=tactics?.find((x:any)=>x.club_id===away.id);
 const applySavedRoles=(squad:Player[],config:any)=>{
  const roles=Array.isArray(config?.roles)?config.roles:[];
  for(const p of squad){
   const role=roles[p.shirt_number-1];
   if(p.shirt_number>=1&&p.shirt_number<=11&&["GK","DEF","MID","ATT"].includes(role))p.role=role;
  }
 };
 applySavedRoles(hp,homeTactics);applySavedRoles(ap,awayTactics);
 const ht=homeTactics?.tactic||"balanced";
 const at=awayTactics?.tactic||"balanced";
 const seed=parseInt(f.id.replace(/-/g,"").slice(0,8),16)>>>0;
 const rnd=seeded(seed);
 const active=(xs:Player[])=>xs.filter(p=>p.stamina>0);
 const selectEleven=(xs:Player[])=>{
  const eligible=active(xs);
  const numbered=eligible.filter(p=>p.shirt_number>=1&&p.shirt_number<=11);
  if(numbered.length>=11)return numbered.slice(0,11);
  return eligible.sort((x,y)=>y.overall-x.overall).slice(0,11).map((p,i)=>({...p,shirt_number:i+1}));
 };
 const h=selectEleven(hp),a=selectEleven(ap);
 if(h.length<11||a.length<11)throw new Error("STARTING_ELEVEN_INCOMPLETE");
 const fatigue=(p:Player)=>clamp(.62+.38*(p.stamina/100),.62,1);
 const attack=(xs:Player[])=>avg(xs.filter(p=>p.role==="ATT"||p.role==="MID").map(p=>(p.shooting*.30+p.passing*.17+p.dribbling*.22+p.speed*.13+p.overall*.18)*fatigue(p)));
 const defense=(xs:Player[])=>avg(xs.filter(p=>p.role==="DEF"||p.role==="MID").map(p=>(p.defending*.38+p.speed*.17+p.passing*.10+p.overall*.17+p.stamina*.18)*fatigue(p)));
 const keeper=(xs:Player[])=>avg(xs.filter(p=>p.role==="GK").map(p=>(p.goalkeeping*.58+p.speed*.08+p.defending*.08+p.overall*.10+p.stamina*.16)*fatigue(p)),48);
 const structure=(xs:Player[],config:any,side:"home"|"away")=>{
  const outfield=xs.filter(p=>p.role!=="GK");
  const counts={DEF:outfield.filter(p=>p.role==="DEF").length,MID:outfield.filter(p=>p.role==="MID").length,ATT:outfield.filter(p=>p.role==="ATT").length};
  const midfield=avg(outfield.filter(p=>p.role==="MID").map(p=>(p.passing*.55+p.dribbling*.30+p.overall*.15)*fatigue(p)),50);
  const width=Array.isArray(config?.positions)?config.positions.slice(1,11).filter((p:any)=>Array.isArray(p)&&Number.isFinite(Number(p[1]))).map((p:any)=>Number(p[1])):[];
  const spread=width.length>1?Math.max(...width)-Math.min(...width):260;
  const widthFactor=clamp(0.94+(spread/500)*.12,.94,1.06);
  const balance=clamp(1-Math.abs(counts.DEF-4)*.035-Math.abs(counts.MID-3)*.025-Math.abs(counts.ATT-3)*.035,.78,1);
  const advanced=Array.isArray(config?.positions)?avg(config.positions.slice(1,11).filter((p:any)=>Array.isArray(p)&&Number.isFinite(Number(p[0]))).map((p:any)=>side==="home"?Number(p[0]):1000-Number(p[0])),500):500;
  return {counts,midfield,widthFactor,balance,advanced};
 };
 const hs=structure(h,homeTactics,"home"),as=structure(a,awayTactics,"away");
 const tacticBoost=(t:string)=>t==="attack"?.12:t==="press"?.07:t==="defend"?-.13:t==="counter"?.045:0;
 const tacticDefense=(t:string)=>t==="defend"?.16:t==="press"?.035:t==="counter"?-.045:t==="attack"?-.10:0;
 const counterMatchup=(t:string,opponent:string)=>t==="counter"&&(opponent==="attack"||opponent==="press")?.10:0;
 const pressFatigue=(t:string)=>t==="press"?.045:0;
 const homeAdv=clamp((home.supporters/70000)*.10+(home.stadium_level/9)*.045,0,.15);
 const matchup=(own:any,opp:any)=>clamp((own.midfield-opp.midfield)/2400,-.045,.045)+(own.advanced-opp.advanced)/10000;
 const homeXg=clamp(1.02+(attack(h)-defense(a))/38+(50-keeper(a))/115+homeAdv+tacticBoost(ht)+counterMatchup(ht,at)-tacticBoost(at)*.32+tacticDefense(at)*.20-pressFatigue(ht)+matchup(hs,as)+((hs.balance*hs.widthFactor)-1)*.35,.10,3.1);
 const awayXg=clamp(.99+(attack(a)-defense(h))/38+(50-keeper(h))/115-homeAdv+tacticBoost(at)+counterMatchup(at,ht)-tacticBoost(ht)*.32+tacticDefense(ht)*.20-pressFatigue(at)+matchup(as,hs)+((as.balance*as.widthFactor)-1)*.35,.10,2.95);
 // Generate attempts first. Goals are outcomes of on-target attempts, never a separate score roll.
 const events:MatchEvent[]=[];
 const buildAttack=(team:"home"|"away",squad:Player[],opponents:Player[],xg:number)=>{
  const attackers=squad.filter(p=>p.role==="ATT"||p.role==="MID");
  const midfielders=squad.filter(p=>p.role==="MID");
  const defenders=squad.filter(p=>p.role==="DEF");
  const keepers=opponents.filter(p=>p.role==="GK");
  const totalShots=Math.max(1,Math.floor(xg*4+rnd()*7));
  const onTarget=Math.min(totalShots,Math.max(1,Math.floor(totalShots*(.28+rnd()*.30))));
  const goals=Math.min(onTarget,poisson(xg,rnd));
  const goalAttemptIndexes=new Set<number>();
  while(goalAttemptIndexes.size<goals)goalAttemptIndexes.add(Math.floor(rnd()*onTarget));
  const shotMinutes:number[]=[];
  for(let i=0;i<totalShots;i++){
   const p=weightedChoose(attackers.length?attackers:squad,x=>x.shooting*.58+x.dribbling*.17+x.speed*.10+x.overall*.15,rnd);
   const minute=Math.floor(3+rnd()*85);shotMinutes.push(minute);
   const isOnTarget=i<onTarget,isGoal=goalAttemptIndexes.has(i);
   if(isGoal){
    const assists=squad.filter(x=>x.id!==p.id&&(x.role==="MID"||x.role==="ATT"));
    const assist=assists.length&&rnd()>.22?weightedChoose(assists,x=>x.passing*.55+x.dribbling*.20+x.speed*.10+x.overall*.15,rnd):null;
    events.push({minute,type:"goal",team,player:p.full_name,player_id:p.id,player_number:p.shirt_number,assist_player_id:assist?.id,assist:assist?.full_name,assist_number:assist?.shirt_number,detail:assist?"گل با پاس "+assist.full_name:"گل پس از شوت در چارچوب"});
   }else{
    events.push({minute,type:"shot",team,player:p.full_name,player_id:p.id,player_number:p.shirt_number,detail:isOnTarget?"شوت در چارچوب":"شوت خارج از چارچوب"});
    if(isOnTarget){
     const gk=weightedChoose(keepers.length?keepers:opponents,x=>x.goalkeeping*.70+x.speed*.10+x.defending*.05+x.stamina*.15,rnd);
     events.push({minute,type:"save",team:team==="home"?"away":"home",player:gk.full_name,player_id:gk.id,player_number:gk.shirt_number,detail:"مهار شوت در چارچوب"});
    }
   }
  }
  const passCount=4+Math.floor(rnd()*4);
  for(let i=0;i<passCount;i++){const p=weightedChoose(midfielders.length?midfielders:squad,x=>x.passing*.70+x.dribbling*.15+x.speed*.15,rnd);events.push({minute:Math.floor(1+rnd()*88),type:"pass",team,player:p.full_name,player_id:p.id,player_number:p.shirt_number,detail:"پاس موفق در جریان حمله"});}
  const tackleCount=1+Math.floor(rnd()*3);
  for(let i=0;i<tackleCount;i++){const p=weightedChoose(defenders.length?defenders:squad,x=>x.defending*.60+x.speed*.20+x.stamina*.20,rnd);events.push({minute:Math.floor(5+rnd()*80),type:"tackle",team,player:p.full_name,player_id:p.id,player_number:p.shirt_number,detail:"تکل و قطع حمله حریف"});}
 };
 buildAttack("home",h,a,homeXg);buildAttack("away",a,h,awayXg);
 const hg=events.filter(e=>e.type==="goal"&&e.team==="home").length;
 const ag=events.filter(e=>e.type==="goal"&&e.team==="away").length;
 const hShots=events.filter(e=>(e.type==="goal"||e.type==="shot")&&e.team==="home").length;
 const aShots=events.filter(e=>(e.type==="goal"||e.type==="shot")&&e.team==="away").length;
 const hTarget=events.filter(e=>(e.type==="goal"&&e.team==="home")||(e.type==="shot"&&e.team==="home"&&e.detail==="شوت در چارچوب")).length;
 const aTarget=events.filter(e=>(e.type==="goal"&&e.team==="away")||(e.type==="shot"&&e.team==="away"&&e.detail==="شوت در چارچوب")).length;
 for(const [team,squad] of [["home",h],["away",a]] as const){
  if(rnd()<.48){const candidates=squad.filter(x=>x.role==="DEF"||x.role==="MID");const p=choose(candidates.length?candidates:squad,rnd);events.push({minute:Math.floor(8+rnd()*78),type:"yellow",team,player:p.full_name,player_id:p.id,player_number:p.shirt_number,detail:"کارت زرد به دلیل خطای تاکتیکی"});}
  if(rnd()<.035){const candidates=squad.filter(x=>x.role==="DEF");const p=choose(candidates.length?candidates:squad,rnd);events.push({minute:Math.floor(15+rnd()*70),type:"red",team,player:p.full_name,player_id:p.id,player_number:p.shirt_number,detail:"اخراج پس از خطای شدید"});}
 }
 events.sort((x,y)=>x.minute-y.minute);
 // Server-authored 22-player tactical snapshots accompany each official event for 3D replay.
 for(const ev of events){
  const homeAttacking=ev.team==="home";
  const ballX=ev.type==="goal"?(homeAttacking?970:30):ev.type==="shot"?(homeAttacking?850:150):ev.type==="save"?(homeAttacking?130:870):(homeAttacking?590:410);
  const ballY=clamp(262+(rnd()-.5)*190,40,485);
  ev.ball={x:ballX,y:ballY};
  ev.positions=[];
  for(const [side,squad] of [["home",h],["away",a]] as const){
   for(const p of squad){
    const isHome=side==="home";
    const config=isHome?homeTactics:awayTactics;
    const saved=Array.isArray(config?.positions)?config.positions[p.shirt_number-1]:null;
    const savedX=Array.isArray(saved)&&Number.isFinite(Number(saved[0]))?clamp(Number(saved[0]),25,975):null;
    const savedY=Array.isArray(saved)&&Number.isFinite(Number(saved[1]))?clamp(Number(saved[1]),20,505):null;
    const roleBase=isHome?(p.role==="GK"?48:p.role==="DEF"?210:p.role==="MID"?430:700):(p.role==="GK"?952:p.role==="DEF"?790:p.role==="MID"?570:300);
    const base=savedX===null?roleBase:(isHome?savedX:1000-savedX);
    const toward=ev.type==="goal"||ev.type==="shot"?(isHome?1:-1):0;
    const actor=p.id===ev.player_id;
    const x=clamp(base+(ballX-base)*(p.role==="GK"?.035:p.role==="DEF"?.12:.19)+toward*(actor?24:0),25,975);
    const lane=((p.shirt_number-1)%11);
    const baseY=savedY===null?42+lane*42:savedY;
    const y=clamp(baseY+(ballY-baseY)*(actor?.24:.12)+(rnd()-.5)*10,20,505);
    ev.positions.push({team:side,player_number:p.shirt_number,x:Math.round(x),y:Math.round(y)});
   }
  }
 }
 const hSaves=events.filter(e=>e.type==="save"&&e.team==="home").length;
 const aSaves=events.filter(e=>e.type==="save"&&e.team==="away").length;
 const eventCounts=(team:"home"|"away")=>({goals:events.filter(e=>e.type==="goal"&&e.team===team).length,shots:events.filter(e=>(e.type==="goal"||e.type==="shot")&&e.team===team).length,onTarget:events.filter(e=>(e.type==="goal"&&e.team===team)||(e.type==="shot"&&e.team===team&&e.detail==="شوت در چارچوب")).length,saves:events.filter(e=>e.type==="save"&&e.team===team).length});
 const hc=eventCounts("home"),ac=eventCounts("away");
 if(hc.goals!==hg||ac.goals!==ag||hc.shots!==hShots||ac.shots!==aShots||hc.onTarget!==hTarget||ac.onTarget!==aTarget||hc.saves!==hSaves||ac.saves!==aSaves||hc.onTarget!==hc.goals+hSaves||ac.onTarget!==ac.goals+aSaves)throw new Error("MATCH_EVENT_STAT_INTEGRITY_FAILED");
 const control=(xs:Player[])=>avg(xs.map(p=>p.passing*.65+p.dribbling*.20+p.speed*.15));
 const hPoss=clamp(Math.round(50+(control(h)-control(a))*.45+(ht==="press"?3:0)),30,70);
 const hYellow=events.filter(e=>e.team==="home"&&e.type==="yellow").length,hRed=events.filter(e=>e.team==="home"&&e.type==="red").length;
 const aYellow=events.filter(e=>e.team==="away"&&e.type==="yellow").length,aRed=events.filter(e=>e.team==="away"&&e.type==="red").length;
 const eventLabels:Record<string,string>={goal:"گل",yellow:"کارت زرد",red:"کارت قرمز",shot:"شوت",save:"مهار دروازه‌بان",pass:"پاس",tackle:"تکل"};
 const eventText=events.map(e=>String(e.minute)+"′ "+(e.team==="home"?home.name:away.name)+": "+(eventLabels[e.type]||"رویداد")+"؛ "+e.player+" — "+e.detail).join("\n");
 const report=[home.name+" "+hg+" - "+ag+" "+away.name,
  "مالکیت توپ: "+hPoss+"٪ - "+(100-hPoss)+"٪",
  "شوت: "+hShots+" - "+aShots+" | شوت در چارچوب: "+hTarget+" - "+aTarget,
  "مهار دروازه‌بان: "+hSaves+" - "+aSaves+" | کارت زرد: "+hYellow+" - "+aYellow+" | کارت قرمز: "+hRed+" - "+aRed,
  eventText||"موقعیت‌های دو تیم به گل تبدیل نشد و مسابقه بدون گل پایان یافت.",
  "تحلیل موتور: xG میزبان " + homeXg.toFixed(2) + " و میهمان " + awayXg.toFixed(2) + "؛ خستگی بازیکنان، شدت پرس، آرایش تاکتیکی، کیفیت خطوط، دروازه‌بان و امتیاز میزبانی در شبیه‌سازی لحاظ شد."
 ].join("\n");
 const {error:recordError}=await admin.rpc("footballino_record_league_result",{
  p_fixture_id:f.id,p_home_goals:hg,p_away_goals:ag,p_home_yellow:hYellow,p_away_yellow:aYellow,p_home_red:hRed,p_away_red:aRed
 });
 if(recordError) throw recordError;
 const {error:reportError}=await admin.from("league_match_reports").upsert({
  fixture_id:f.id,engine_version:"footballino-server-5.5",seed,
  home_stats:{xg:Number(homeXg.toFixed(2)),attack:Number(attack(h).toFixed(2)),defense:Number(defense(h).toFixed(2)),keeper:Number(keeper(h).toFixed(2)),speed:Number(avg(h.map(p=>p.speed)).toFixed(2)),dribbling:Number(avg(h.map(p=>p.dribbling)).toFixed(2)),passing:Number(avg(h.map(p=>p.passing)).toFixed(2)),shooting:Number(avg(h.map(p=>p.shooting)).toFixed(2)),stamina:Number(avg(h.map(p=>p.stamina)).toFixed(2)),shots:hc.shots,on_target:hc.onTarget,saves:hSaves,possession:hPoss,yellow:hYellow,red:hRed},
  away_stats:{xg:Number(awayXg.toFixed(2)),attack:Number(attack(a).toFixed(2)),defense:Number(defense(a).toFixed(2)),keeper:Number(keeper(a).toFixed(2)),speed:Number(avg(a.map(p=>p.speed)).toFixed(2)),dribbling:Number(avg(a.map(p=>p.dribbling)).toFixed(2)),passing:Number(avg(a.map(p=>p.passing)).toFixed(2)),shooting:Number(avg(a.map(p=>p.shooting)).toFixed(2)),stamina:Number(avg(a.map(p=>p.stamina)).toFixed(2)),shots:ac.shots,on_target:ac.onTarget,saves:aSaves,possession:100-hPoss,yellow:aYellow,red:aRed},
  events,report_text:report,generated_at:new Date().toISOString()
 },{onConflict:"fixture_id"});
 if(reportError) throw reportError;
 const {error:statsError}=await admin.rpc("footballino_record_match_player_stats",{p_fixture_id:f.id,p_events:events,p_player_ids:[...h,...a].map(p=>p.id)});
 if(statsError) throw statsError;
 return {fixture_id:f.id,home:home.name,away:away.name,score:[hg,ag],events:events.length};
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
 try{
  const cronSecret=req.headers.get("x-footballino-cron-secret")||"";
  if(cronSecret){
    const {data:valid,error:secretError}=await admin.rpc("footballino_validate_match_cron_secret",{p_secret:cronSecret});
    if(secretError||valid!==true)return json({error:"CRON_AUTH_REQUIRED"},401);
  }else{
    const authHeader=req.headers.get("Authorization")||"";
    const caller=createClient(URL,PUBLIC_KEY,{global:{headers:{Authorization:authHeader}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:{user},error:authError}=await caller.auth.getUser();
    if(authError||!user)return json({error:"AUTH_REQUIRED"},401);
  }
  const {data:due,error}=await admin.from("league_fixtures").select("*").eq("status","scheduled").lte("kickoff_at",new Date(Date.now()-5*60*1000).toISOString()).order("round_no").order("kickoff_at").limit(30);
  if(error)throw error;
  const processed=[];const skipped=[];
  for(const fixture of due||[]){try{processed.push(await runFixture(fixture));}catch(e){const detail=e as {message?:string;code?:string};skipped.push({fixture_id:fixture.id,reason:detail?.message||detail?.code||"MATCH_ENGINE_ERROR"});}}
  return json({ok:true,processed,skipped,engine_version:"footballino-server-5.5"});
 }catch(_e){return json({error:"MATCH_ENGINE_TEMPORARY_ERROR"},503);}
});