import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString('fa-IR');
const status=(id,msg)=>{const el=$(id);if(el)el.textContent=msg||''};
const fail=(id,e)=>status(id,e?.message||String(e));
const ensureAdmin=async()=>{const {data:{user},error}=await supabase.auth.getUser();if(error||!user||user.app_metadata?.role!=='admin'){location.replace('index.html');return false}return true};
const escDate=v=>v?new Date(v).toISOString().slice(0,16):'';
const isoDate=v=>v?new Date(v).toISOString():null;
if(await ensureAdmin()){
 let campaigns=[],divisions=[],seasons=[],fixtures=[],cups=[],cupFixtures=[],clubNames={};
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const fillSelect=(node,items,label,value,empty='— انتخاب کنید —')=>{node.replaceChildren();node.add(new Option(empty,''));items.forEach(x=>node.add(new Option(label(x),value(x))))};
 async function loadPrices(){
  const {data,error}=await supabase.from('game_feature_prices').select('*').order('title');if(error)throw error;
  const body=$('featurePriceRows');body.replaceChildren();
  (Array.isArray(data)?data:[]).forEach(p=>{const tr=el('tr');tr.dataset.key=p.feature_key;tr.append(el('td','',p.title));
   const currency=el('select');currency.dataset.field='currency';currency.add(new Option('سکه','coins'));currency.add(new Option('الماس','diamonds'));currency.value=p.currency;
   const amount=el('input');amount.type='number';amount.min='0';amount.step='1';amount.value=p.amount;amount.dataset.field='amount';
   const active=el('input');active.type='checkbox';active.checked=p.enabled;active.dataset.field='enabled';
   const save=el('button','primary','ذخیره');save.type='button';save.addEventListener('click',async()=>{save.disabled=true;try{const {error}=await supabase.rpc('footballino_admin_upsert_feature_price',{p_feature_key:p.feature_key,p_title:p.title,p_currency:currency.value,p_amount:Number(amount.value),p_enabled:active.checked});if(error)throw error;status('featurePriceStatus','قیمت «'+p.title+'» ذخیره شد.')}catch(e){fail('featurePriceStatus',e)}finally{save.disabled=false}});
   const c1=el('td');c1.append(currency);const c2=el('td');c2.append(amount);const c3=el('td','check-cell');c3.append(active);const c4=el('td');c4.append(save);tr.append(c1,c2,c3,c4);body.append(tr);
  });
 }
 function resetCampaign(){ $('campaignId').value='';$('campaignKind').value='mission';$('campaignTitle').value='';$('campaignDescription').value='';$('campaignObjective').value='{"type":"win_matches","target":3}';$('campaignReward').value='{"coins":1000,"diamonds":0}';$('campaignStarts').value='';$('campaignEnds').value='';$('campaignActive').checked=true;status('campaignStatus','فرم آماده ثبت مورد جدید است.')}
 function renderCampaigns(){
  const box=$('campaignList');box.replaceChildren();
  campaigns.forEach(c=>{const row=el('div','console-list-row');const info=el('div');info.append(el('b','', (c.kind==='mission'?'مأموریت · ':'چالش · ')+c.title),el('small','',c.description||'بدون توضیحات'));const meta=el('small','','پاداش: '+fmt(c.reward?.coins)+' سکه · '+fmt(c.reward?.diamonds)+' الماس · '+(c.is_active?'فعال':'غیرفعال'));
   const actions=el('div','console-row-actions');const edit=el('button','','ویرایش');edit.addEventListener('click',()=>{$('campaignId').value=c.id;$('campaignKind').value=c.kind;$('campaignTitle').value=c.title;$('campaignDescription').value=c.description||'';$('campaignObjective').value=JSON.stringify(c.objective||{},null,2);$('campaignReward').value=JSON.stringify(c.reward||{},null,2);$('campaignStarts').value=escDate(c.starts_at);$('campaignEnds').value=escDate(c.ends_at);$('campaignActive').checked=c.is_active;status('campaignStatus','در حال ویرایش مورد انتخاب‌شده.')});
   const del=el('button','danger','حذف');del.addEventListener('click',async()=>{if(!confirm('این مورد حذف شود؟'))return;del.disabled=true;try{const {error}=await supabase.rpc('footballino_admin_delete_campaign',{p_id:c.id});if(error)throw error;await loadCampaigns();status('campaignStatus','مورد حذف شد.')}catch(e){fail('campaignStatus',e)}finally{del.disabled=false}});
   actions.append(edit,del);row.append(info,meta,actions);box.append(row);
  });if(!campaigns.length)box.append(el('p','muted','هنوز مأموریت یا چالشی ثبت نشده است.'));
 }
 async function loadCampaigns(){const {data,error}=await supabase.from('game_campaigns').select('*').order('created_at',{ascending:false});if(error)throw error;campaigns=Array.isArray(data)?data:[];renderCampaigns()}
 $('saveCampaign').addEventListener('click',async()=>{const b=$('saveCampaign');b.disabled=true;try{const objective=JSON.parse($('campaignObjective').value||'{}'),reward=JSON.parse($('campaignReward').value||'{}');const {error}=await supabase.rpc('footballino_admin_upsert_campaign',{p_id:$('campaignId').value||null,p_kind:$('campaignKind').value,p_title:$('campaignTitle').value.trim(),p_description:$('campaignDescription').value,p_objective:objective,p_reward:reward,p_starts_at:isoDate($('campaignStarts').value),p_ends_at:isoDate($('campaignEnds').value),p_is_active:$('campaignActive').checked});if(error)throw error;await loadCampaigns();resetCampaign();status('campaignStatus','مأموریت / چالش روی سرور ذخیره شد.')}catch(e){fail('campaignStatus',e)}finally{b.disabled=false}});
 $('resetCampaign').addEventListener('click',resetCampaign);
 async function loadLeague(){
  const [d,s,c]=await Promise.all([supabase.from('league_divisions').select('*').order('tier').order('name'),supabase.from('league_seasons').select('*').order('season_no',{ascending:false}),supabase.from('clubs').select('id,name')]);
  if(d.error)throw d.error;if(s.error)throw s.error;if(c.error)throw c.error;
  divisions=Array.isArray(d.data)?d.data:[];seasons=Array.isArray(s.data)?s.data:[];clubNames=Object.fromEntries((Array.isArray(c.data)?c.data:[]).map(x=>[x.id,x.name]));
  fillSelect($('seasonDivision'),divisions,x=>'سطح '+x.tier+' · '+x.name,x=>x.id);
  fillSelect($('fixtureSeason'),seasons,x=>(divisions.find(d=>d.id===x.division_id)?.name||'لیگ')+' · فصل '+x.season_no+' · '+x.status,x=>x.id);
  const list=$('seasonList');list.replaceChildren();
  seasons.forEach(s=>{const d=divisions.find(x=>x.id===s.division_id);const row=el('div','console-list-row');row.append(el('b','',(d?.name||'لیگ')+' · فصل '+s.season_no),el('small','','وضعیت: '+s.status+' · شناسه: '+s.id.slice(0,8)));list.append(row)});
  if(!seasons.length)list.append(el('p','muted','فصلی ثبت نشده است.'));
  await loadLeagueFixtures();
 }
 async function loadLeagueFixtures(){
  const seasonId=$('fixtureSeason').value;const box=$('leagueFixtureList');box.replaceChildren();fixtures=[];
  if(!seasonId){box.append(el('p','muted','ابتدا یک فصل انتخاب کنید.'));fillSelect($('leagueFixture'),[],x=>x,x=>x);return}
  const {data,error}=await supabase.from('league_fixtures').select('*').eq('season_id',seasonId).order('round_no').order('match_order');if(error)throw error;fixtures=Array.isArray(data)?data:[];
  fillSelect($('leagueFixture'),fixtures,f=>'هفته '+f.round_no+' · '+(clubNames[f.home_club_id]||'میزبان')+' '+(f.home_goals??'—')+' : '+(f.away_goals??'—')+' '+(clubNames[f.away_club_id]||'میهمان')+' · '+f.status,f=>f.id);
  fixtures.forEach(f=>box.append(el('div','console-list-row','هفته '+f.round_no+' · '+(clubNames[f.home_club_id]||'میزبان')+' '+(f.home_goals??'—')+' : '+(f.away_goals??'—')+' '+(clubNames[f.away_club_id]||'میهمان')+' · '+f.status)));
 }
 $('fixtureSeason').addEventListener('change',()=>loadLeagueFixtures().catch(e=>fail('leagueOpsStatus',e)));
 $('refreshLeague').addEventListener('click',()=>loadLeague().then(()=>status('seasonStatus','اطلاعات لیگ به‌روز شد.')).catch(e=>fail('seasonStatus',e)));
 $('saveDivision').addEventListener('click',async()=>{const b=$('saveDivision');b.disabled=true;try{const {error}=await supabase.rpc('footballino_admin_upsert_league_division',{p_name:$('divisionName').value.trim(),p_tier:Number($('divisionTier').value),p_promotion_slots:Number($('divisionPromotion').value),p_relegation_slots:Number($('divisionRelegation').value),p_is_active:$('divisionActive').checked});if(error)throw error;await loadLeague();status('divisionStatus','گروه لیگ ذخیره شد.')}catch(e){fail('divisionStatus',e)}finally{b.disabled=false}});
 $('createSeason').addEventListener('click',async()=>{const b=$('createSeason');b.disabled=true;try{const {error}=await supabase.rpc('footballino_admin_create_league_season',{p_division_id:$('seasonDivision').value,p_season_no:Number($('seasonNumber').value)});if(error)throw error;await loadLeague();status('seasonStatus','فصل جدید ایجاد شد.')}catch(e){fail('seasonStatus',e)}finally{b.disabled=false}});
 $('generateFixtures').addEventListener('click',async()=>{const season=seasons.find(x=>x.id===$('fixtureSeason').value);if(!season)return status('leagueOpsStatus','فصل انتخاب نشده است.');if(!confirm('برنامه ۹ هفته‌ای برای این فصل ساخته شود؟'))return;try{const {data,error}=await supabase.rpc('footballino_generate_league_fixtures',{p_season_id:season.id});if(error)throw error;await loadLeague();status('leagueOpsStatus',fmt(data)+' مسابقه ساخته شد.')}catch(e){fail('leagueOpsStatus',e)}});
 $('saveLeagueResult').addEventListener('click',async()=>{const f=fixtures.find(x=>x.id===$('leagueFixture').value);if(!f)return status('leagueOpsStatus','مسابقه انتخاب نشده است.');if(!confirm('نتیجه این مسابقه ثبت شود؟'))return;try{const {error}=await supabase.rpc('footballino_record_league_result',{p_fixture_id:f.id,p_home_goals:Number($('leagueHomeGoals').value),p_away_goals:Number($('leagueAwayGoals').value),p_home_yellow:Number($('leagueHomeYellow').value),p_away_yellow:Number($('leagueAwayYellow').value),p_home_red:Number($('leagueHomeRed').value),p_away_red:Number($('leagueAwayRed').value)});if(error)throw error;await loadLeagueFixtures();status('leagueOpsStatus','نتیجه مسابقه ثبت شد.')}catch(e){fail('leagueOpsStatus',e)}});
 $('finalizeSeason').addEventListener('click',async()=>{const season=seasons.find(x=>x.id===$('fixtureSeason').value);if(!season)return status('leagueOpsStatus','فصل انتخاب نشده است.');if(!confirm('پایان فصل شماره '+season.season_no+' و اعمال صعود و سقوط گروه‌های تکمیل‌شده اجرا شود؟'))return;try{const {data,error}=await supabase.rpc('footballino_finalize_league_pyramid',{p_season_no:season.season_no});if(error)throw error;await loadLeague();status('leagueOpsStatus','پایان فصل اجرا شد: '+JSON.stringify(data))}catch(e){fail('leagueOpsStatus',e)}});
 async function loadCups(){
  const [c,cl]=await Promise.all([supabase.from('cup_competitions').select('*').order('created_at',{ascending:false}),supabase.from('clubs').select('id,name')]);if(c.error)throw c.error;if(cl.error)throw cl.error;cups=Array.isArray(c.data)?c.data:[];Object.assign(clubNames,Object.fromEntries((Array.isArray(cl.data)?cl.data:[]).map(x=>[x.id,x.name])));
  fillSelect($('cupSelect'),cups,x=>x.name+' · '+x.season_label+' · '+x.status,x=>x.id);await loadCupFixtures();
 }
 async function loadCupFixtures(){
  const cupId=$('cupSelect').value;const box=$('cupFixtureList');box.replaceChildren();cupFixtures=[];
  if(!cupId){fillSelect($('cupFixture'),[],x=>x,x=>x);box.append(el('p','muted','جامی انتخاب نشده است.'));return}
  const {data,error}=await supabase.from('cup_fixtures').select('*').eq('cup_id',cupId).order('round_no').order('match_no');if(error)throw error;cupFixtures=Array.isArray(data)?data:[];
  fillSelect($('cupFixture'),cupFixtures,f=>'مرحله '+f.round_no+' · '+(clubNames[f.club_a_id]||'—')+' '+(f.goals_a??'—')+' : '+(f.goals_b??'—')+' '+(clubNames[f.club_b_id]||'—')+' · '+f.status,f=>f.id);
  cupFixtures.forEach(f=>box.append(el('div','console-list-row','مرحله '+f.round_no+' · '+(clubNames[f.club_a_id]||'—')+' '+(f.goals_a??'—')+' : '+(f.goals_b??'—')+' '+(clubNames[f.club_b_id]||'—')+' · '+f.status)));
 }
 $('cupSelect').addEventListener('change',()=>loadCupFixtures().catch(e=>fail('cupStatus',e)));
 $('createCup').addEventListener('click',async()=>{const b=$('createCup');b.disabled=true;try{const {data,error}=await supabase.rpc('footballino_admin_create_cup',{p_name:$('cupName').value.trim(),p_season_label:$('cupSeasonLabel').value.trim()});if(error)throw error;await loadCups();$('cupSelect').value=data;await loadCupFixtures();status('cupStatus','جام ساخته شد و قرعه‌کشی اولیه انجام شد.')}catch(e){fail('cupStatus',e)}finally{b.disabled=false}});
 $('saveCupResult').addEventListener('click',async()=>{const f=cupFixtures.find(x=>x.id===$('cupFixture').value);if(!f)return status('cupStatus','مسابقه انتخاب نشده است.');if(!confirm('نتیجه این بازی جام ثبت شود؟'))return;try{const ga=Number($('cupGoalsA').value),gb=Number($('cupGoalsB').value),pa=$('cupPenaltiesA').value===''?null:Number($('cupPenaltiesA').value),pb=$('cupPenaltiesB').value===''?null:Number($('cupPenaltiesB').value);const {error}=await supabase.rpc('footballino_cup_record_result',{p_fixture_id:f.id,p_goals_a:ga,p_goals_b:gb,p_penalties_a:pa,p_penalties_b:pb});if(error)throw error;await loadCups();status('cupStatus','نتیجه جام ثبت و برنده به مرحله بعد منتقل شد.')}catch(e){fail('cupStatus',e)}});
 try{await Promise.all([loadPrices(),loadCampaigns(),loadLeague(),loadCups()]);resetCampaign()}catch(e){console.error(e);alert('بارگذاری پنل مدیریت کامل نشد: '+(e.message||e))}
}
