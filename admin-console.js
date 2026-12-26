import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString('fa-IR');
const status=(id,msg)=>{const el=$(id);if(el)el.textContent=msg||''};
const fail=(id,e)=>status(id,e?.message||String(e));
const ensureAdmin=async()=>{const {data:{user},error}=await supabase.auth.getUser();if(error||!user||user.app_metadata?.role!=='admin'){location.replace('index.html');return false}const {data:profile,error:profileError}=await supabase.from('profiles').select('username').eq('user_id',user.id).maybeSingle();if(profileError||String(profile?.username||'').toLowerCase()!=='support'){location.replace('index.html');return false}return true};
const escDate=v=>v?new Date(v).toISOString().slice(0,16):'';
const isoDate=v=>v?new Date(v).toISOString():null;
if(await ensureAdmin()){
 let campaigns=[],divisions=[],seasons=[],fixtures=[],cups=[],cupFixtures=[],clubNames={},adminUsers=[],moderators=[],moderatorPermissions=[],selectedAdminUser=null,adminPlayers=[];
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const fillSelect=(node,items,label,value,empty='— انتخاب کنید —')=>{node.replaceChildren();node.add(new Option(empty,''));items.forEach(x=>node.add(new Option(label(x),value(x))))};
 async function loadPrices(){
  const {data,error}=await supabase.from('game_feature_prices').select('*').order('title');if(error)throw error;
  const body=$('featurePriceRows');body.replaceChildren();
  (Array.isArray(data)?data:[]).forEach(p=>{const tr=el('tr');tr.dataset.key=p.feature_key;tr.append(el('td','',p.title));
   const currency=el('select');currency.dataset.field='currency';currency.add(new Option('سکه','coins'));currency.value='coins';currency.disabled=true;
   const amount=el('input');amount.type='number';amount.min='0';amount.step='1';amount.value=p.amount;amount.dataset.field='amount';
   const active=el('input');active.type='checkbox';active.checked=p.enabled;active.dataset.field='enabled';
   const save=el('button','primary','ذخیره');save.type='button';save.addEventListener('click',async()=>{save.disabled=true;try{const {error}=await supabase.rpc('footballino_admin_upsert_feature_price',{p_feature_key:p.feature_key,p_title:p.title,p_currency:currency.value,p_amount:Number(amount.value),p_enabled:active.checked});if(error)throw error;status('featurePriceStatus','قیمت «'+p.title+'» ذخیره شد.')}catch(e){fail('featurePriceStatus',e)}finally{save.disabled=false}});
   const c1=el('td');c1.append(currency);const c2=el('td');c2.append(amount);const c3=el('td','check-cell');c3.append(active);const c4=el('td');c4.append(save);tr.append(c1,c2,c3,c4);body.append(tr);
  });
 }
 function resetCampaign(){ $('campaignId').value='';$('campaignKind').value='mission';$('campaignTitle').value='';$('campaignDescription').value='';$('campaignObjective').value='{"type":"win_league_matches","target":3}';$('campaignReward').value='{"coins":1000,"diamonds":0}';$('campaignStarts').value='';$('campaignEnds').value='';$('campaignActive').checked=true;status('campaignStatus','فرم آماده ثبت مورد جدید است.')}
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
  fillSelect($('aiTeamSeason'),seasons,x=>(divisions.find(d=>d.id===x.division_id)?.name||'لیگ')+' · فصل '+x.season_no+' · '+x.status,x=>x.id,'بدون ثبت در لیگ');
  const list=$('seasonList');list.replaceChildren();
  seasons.forEach(s=>{const d=divisions.find(x=>x.id===s.division_id);const row=el('div','console-list-row');row.append(el('b','',(d?.name||'لیگ')+' · فصل '+s.season_no),el('small','','وضعیت: '+s.status+' · شناسه: '+s.id.slice(0,8)));list.append(row)});
  if(!seasons.length)list.append(el('p','muted','فصلی ثبت نشده است.'));
  await loadLeagueFixtures();
  await loadLeagueRewards();
 }
 async function loadLeagueFixtures(){
  const seasonId=$('fixtureSeason').value;const box=$('leagueFixtureList');box.replaceChildren();fixtures=[];
  if(!seasonId){box.append(el('p','muted','ابتدا یک فصل انتخاب کنید.'));fillSelect($('leagueFixture'),[],x=>x,x=>x);return}
  const {data,error}=await supabase.from('league_fixtures').select('*').eq('season_id',seasonId).order('round_no').order('match_order');if(error)throw error;fixtures=Array.isArray(data)?data:[];
  fillSelect($('leagueFixture'),fixtures,f=>'هفته '+f.round_no+' · '+(clubNames[f.home_club_id]||'میزبان')+' '+(f.home_goals??'—')+' : '+(f.away_goals??'—')+' '+(clubNames[f.away_club_id]||'میهمان')+' · '+f.status,f=>f.id);
  fixtures.forEach(f=>box.append(el('div','console-list-row','هفته '+f.round_no+' · '+(clubNames[f.home_club_id]||'میزبان')+' '+(f.home_goals??'—')+' : '+(f.away_goals??'—')+' '+(clubNames[f.away_club_id]||'میهمان')+' · '+f.status)));
 }

 async function loadLeagueRewards(){
  const {data,error}=await supabase.from('league_division_rewards').select('*');if(error)throw error;
  const selected=$('rewardDivision').value;
  fillSelect($('rewardDivision'),divisions,x=>'دسته '+fmt(x.tier)+' · '+x.name,x=>x.id,'انتخاب لیگ');
  $('rewardDivision').value=selected||divisions[0]?.id||'';
  const divisionId=$('rewardDivision').value,row=(data||[]).find(x=>x.division_id===divisionId)||{};
  const fields={champion_coins:'rewardChampionCoins',champion_diamonds:'rewardChampionDiamonds',runner_up_coins:'rewardRunnerCoins',runner_up_diamonds:'rewardRunnerDiamonds',top_scorer_coins:'rewardScorerCoins',top_scorer_diamonds:'rewardScorerDiamonds',top_assist_coins:'rewardAssistCoins',top_assist_diamonds:'rewardAssistDiamonds'};
  for(const [key,id] of Object.entries(fields))$(id).value=Number(row[key]||0);
 }
 $('rewardDivision').addEventListener('change',()=>loadLeagueRewards().catch(e=>fail('leagueRewardsStatus',e)));
 $('saveLeagueRewards').addEventListener('click',async()=>{
  const b=$('saveLeagueRewards');b.disabled=true;
  try{
   const {error}=await supabase.rpc('footballino_support_upsert_league_rewards',{
    p_division_id:$('rewardDivision').value,
    p_champion_coins:Number($('rewardChampionCoins').value)||0,p_champion_diamonds:Number($('rewardChampionDiamonds').value)||0,
    p_runner_up_coins:Number($('rewardRunnerCoins').value)||0,p_runner_up_diamonds:Number($('rewardRunnerDiamonds').value)||0,
    p_top_scorer_coins:Number($('rewardScorerCoins').value)||0,p_top_scorer_diamonds:Number($('rewardScorerDiamonds').value)||0,
    p_top_assist_coins:Number($('rewardAssistCoins').value)||0,p_top_assist_diamonds:Number($('rewardAssistDiamonds').value)||0
   });
   if(error)throw error;await loadLeagueRewards();status('leagueRewardsStatus','جوایز این لیگ ذخیره شد؛ پس از پایان قطعی فصل به‌صورت خودکار پرداخت می‌شوند.');
  }catch(e){fail('leagueRewardsStatus',e)}finally{b.disabled=false}
 });
 $('fixtureSeason').addEventListener('change',()=>loadLeagueFixtures().catch(e=>fail('leagueOpsStatus',e)));
 $('refreshLeague').addEventListener('click',()=>loadLeague().then(()=>status('seasonStatus','اطلاعات لیگ به‌روز شد.')).catch(e=>fail('seasonStatus',e)));
 $('saveDivision').addEventListener('click',async()=>{const b=$('saveDivision');b.disabled=true;try{const {error}=await supabase.rpc('footballino_admin_upsert_league_division',{p_name:$('divisionName').value.trim(),p_tier:Number($('divisionTier').value),p_promotion_slots:Number($('divisionPromotion').value),p_relegation_slots:Number($('divisionRelegation').value),p_is_active:$('divisionActive').checked});if(error)throw error;await loadLeague();status('divisionStatus','گروه لیگ ذخیره شد.')}catch(e){fail('divisionStatus',e)}finally{b.disabled=false}});
 $('createSeason').addEventListener('click',async()=>{const b=$('createSeason');b.disabled=true;try{const {error}=await supabase.rpc('footballino_admin_create_league_season',{p_division_id:$('seasonDivision').value,p_season_no:Number($('seasonNumber').value)});if(error)throw error;await loadLeague();status('seasonStatus','فصل جدید ایجاد شد.')}catch(e){fail('seasonStatus',e)}finally{b.disabled=false}});
 $('generateFixtures').addEventListener('click',async()=>{const season=seasons.find(x=>x.id===$('fixtureSeason').value);if(!season)return status('leagueOpsStatus','فصل انتخاب نشده است.');if(!confirm('برنامه ۹ هفته‌ای برای این فصل ساخته شود؟'))return;try{const {data,error}=await supabase.rpc('footballino_generate_league_fixtures',{p_season_id:season.id});if(error)throw error;await loadLeague();status('leagueOpsStatus',fmt(data)+' مسابقه ساخته شد.')}catch(e){fail('leagueOpsStatus',e)}});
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


 async function adminAction(action,extra={}){const {data,error}=await supabase.functions.invoke('footballino-admin',{body:{action,...extra}});if(error)throw error;if(data?.error)throw new Error(data.error);return data}
 function userTitle(u){return (u.profile?.full_name||u.club?.name||u.profile?.username||u.email||u.id)+' · '+(u.profile?.username?'@'+u.profile.username:'بدون نام کاربری')}
 function renderAdminUsers(){
  const box=$('adminUserList');box.replaceChildren();const q=$('adminUserSearch').value.trim().toLowerCase();
  const filtered=adminUsers.filter(u=>[u.email,u.profile?.username,u.profile?.full_name,u.profile?.phone,u.club?.name,u.id].some(x=>String(x||'').toLowerCase().includes(q)));
  filtered.slice(0,250).forEach(u=>{const row=el('div','admin-user-row');const info=el('div');info.append(el('b','',userTitle(u)),el('small','',((u.club?.is_ai_team?'تیم هوش مصنوعی · ':'')+(u.profile?.account_status||'بدون پروفایل')+' · '+fmt(u.wallet?.coins)+' سکه · '+fmt(u.wallet?.diamonds)+' الماس')));const btn=el('button',selectedAdminUser?.id===u.id?'primary':'','مدیریت');btn.addEventListener('click',()=>selectAdminUser(u));row.append(info,btn);box.append(row)});
  if(!filtered.length)box.append(el('p','muted','کاربری با این عبارت پیدا نشد.'));
  if(filtered.length>250)box.append(el('p','muted','برای سرعت، ۲۵۰ نتیجه اول نمایش داده شده است؛ جست‌وجو را دقیق‌تر کنید.'));
 }
 async function loadAdminUsers(keepSelected=true){
  status('adminUserStatus','در حال دریافت اطلاعات حساب‌ها…');
  const data=await adminAction('list_users');adminUsers=Array.isArray(data.users)?data.users:[];moderators=Array.isArray(data.moderators)?data.moderators:[];const {data:permissionRows,error:permissionError}=await supabase.from("game_moderator_permissions").select("*");if(permissionError)throw permissionError;moderatorPermissions=Array.isArray(permissionRows)?permissionRows:[];
  fillSelect($('moderatorUser'),adminUsers.filter(u=>u.profile?.account_status!=='blocked'),userTitle,u=>u.id);
  const giftTargets=adminUsers.filter(u=>u.club?.id&&!u.club?.is_ai_team);
  fillSelect($('giftTargetClub'),giftTargets,u=>(u.club.name+' · @'+(u.profile?.username||'بدون نام کاربری')),u=>u.club.id,'باشگاه مقصد را انتخاب کنید');
  renderAdminUsers();renderModerators();syncModeratorForm();renderAiTeams();
  if(keepSelected&&selectedAdminUser){const found=adminUsers.find(x=>x.id===selectedAdminUser.id);if(found)await selectAdminUser(found)}
  status('adminUserStatus',adminUsers.length+' حساب بارگذاری شد.');
 }
 async function selectAdminUser(u){
  selectedAdminUser=u;$('selectedAdminUserId').value=u.id;
  $('editProfileName').value=u.profile?.full_name||'';$('editProfileUsername').value=u.profile?.username||'';$('editProfilePhone').value=u.profile?.phone||'';$('editProfileAvatar').value=u.profile?.avatar_url||'';
  $('editWalletCoins').value=u.wallet?.coins??0;$('editWalletDiamonds').value=u.wallet?.diamonds??0;
  $('editClubName').value=u.club?.name||'';$('editClubStatus').value=u.club?.status||'active';$('editClubSupporters').value=u.club?.supporters??0;$('editClubStadium').value=u.club?.stadium_level??1;$('editClubBadge').value=u.club?.badge_url||'';
  $('toggleUserBan').textContent=u.profile?.account_status==='blocked'?'رفع مسدودی حساب':'مسدودسازی حساب';
  $('toggleUserBan').disabled=u.id===adminUsers.find(x=>x.app_role==='admin'&&x.id===u.id)?.id||u.app_role==='admin';
  status('adminUserStatus','انتخاب شد: '+userTitle(u));
  await loadAdminPlayers();
  renderAdminUsers();
 }
 const playerFields=[['full_name','نام بازیکن','text'],['shirt_number','شماره پیراهن','number'],['role','پست','select'],['overall','قدرت کلی','number'],['age','سن','number'],['potential','پتانسیل','number'],['speed','سرعت','number'],['passing','پاس','number'],['shooting','شوت','number'],['dribbling','دریبل','number'],['defending','دفاع','number'],['goalkeeping','دروازه‌بانی','number'],['stamina','استقامت','number']];
 function renderPlayerEditor(p){
  const box=$('adminPlayerEditor');box.replaceChildren();if(!p)return;
  playerFields.forEach(([key,label,type])=>{const wrap=el('label','',label);let input;
   if(type==='select'){input=document.createElement('select');[['GK','دروازه‌بان'],['DEF','دفاع'],['MID','هافبک'],['ATT','مهاجم']].forEach(([v,t])=>input.add(new Option(t,v)))}else{input=document.createElement('input');input.type=type;if(type==='number'){input.min=key==='stamina'?'0':key==='age'?'15':'1';input.max=key==='stamina'?'100':key==='age'?'45':key==='shirt_number'?'99':'100'}}
   input.dataset.playerField=key;input.value=p[key]??'';wrap.append(input);box.append(wrap);
  });
 }
 async function loadAdminPlayers(){
  adminPlayers=[];const club=selectedAdminUser?.club;const select=$('adminPlayerSelect');select.replaceChildren();
  if(!club){select.add(new Option('این حساب باشگاه ندارد',''));renderPlayerEditor(null);return}
  const {data,error}=await supabase.from('players').select('*').eq('club_id',club.id).order('shirt_number');if(error)throw error;
  adminPlayers=Array.isArray(data)?data:[];adminPlayers.forEach(p=>select.add(new Option('#'+p.shirt_number+' · '+p.full_name+' · قدرت '+p.overall,p.id)));
  const giftSelect=$('giftSourcePlayer');giftSelect.replaceChildren();adminPlayers.forEach(p=>giftSelect.add(new Option('#'+p.shirt_number+' · '+p.full_name+' · قدرت '+p.overall,p.id)));
  renderPlayerEditor(adminPlayers[0]||null);
 }
 function renderAiTeams(){
  const box=$('aiTeamList');box.replaceChildren();
  adminUsers.filter(u=>u.club?.is_ai_team).forEach(u=>{const row=el('div','console-list-row');row.append(el('b','',u.club.name),el('small','',u.club.status==='active'?'فعال · بی‌مربی · بدون فعالیت اجتماعی یا نقل‌وانتقال':'بایگانی/تعلیق‌شده'));const b=el('button','danger',u.club.status==='active'?'حذف از لیگ و بایگانی':'بایگانی‌شده');b.disabled=u.club.status!=='active';b.addEventListener('click',async()=>{if(!confirm('این تیم هوش مصنوعی از لیگ خارج و بایگانی شود؟'))return;b.disabled=true;try{await adminAction('archive_ai_team',{user_id:u.id});await loadAdminUsers(false);status('aiTeamStatus','تیم بایگانی شد.')}catch(e){fail('aiTeamStatus',e);b.disabled=false}});row.append(b);box.append(row)});
  if(!box.children.length)box.append(el('p','muted','هنوز تیم هوش مصنوعی ساخته نشده است.'));
 }
 function renderModerators(){
  const box=$('moderatorList');box.replaceChildren();const group=$('moderatorGroup').value;
  const rows=moderatorPermissions.filter(m=>m.scope===group);
  rows.forEach(m=>{const u=adminUsers.find(x=>x.id===m.user_id);const perms=[m.can_mute?'سکوت':'',m.can_delete_messages?'حذف پیام':'',m.can_warn?'اخطار':'',m.can_review_matches?'بررسی مسابقه':''].filter(Boolean).join('، ')||'بدون مجوز عملیاتی';box.append(el('div','console-list-row',(u?userTitle(u):m.user_id)+' · '+perms))});
  if(!box.children.length)box.append(el('p','muted','برای این حوزه هنوز ناظری تعیین نشده است.'));
 }
 async function loadMatchReports(){
  const box=$('matchReportList');if(!box)return;box.replaceChildren();
  const {data,error}=await supabase.from('match_review_reports').select('id,fixture_id,reporter_user_id,reporter_club_id,reason,description,status,created_at').order('created_at',{ascending:false}).limit(100);
  if(error)throw error;
  if(!data?.length){box.append(el('p','muted','گزارش مسابقه‌ای ثبت نشده است.'));return}
  data.forEach(report=>{
   const card=el('div','console-list-row');const body=el('div','console-report-body');
   body.append(el('b','',report.reason+' · '+({pending:'در انتظار بررسی',in_review:'در حال بررسی',resolved:'حل‌شده',rejected:'ردشده'}[report.status]||report.status)));
   body.append(el('p','muted',report.description));body.append(el('small','',new Date(report.created_at).toLocaleString('fa-IR')+' · باشگاه '+String(report.reporter_club_id).slice(0,8)));
   card.append(body);
   if(report.status==='pending'||report.status==='in_review'){
    const actions=el('div','console-actions');
    [['in_review','شروع بررسی'],['resolved','حل شد'],['rejected','رد گزارش']].forEach(([status,label])=>{const b=el('button',status==='resolved'?'primary':status==='rejected'?'danger':'',label);b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{const note=prompt('یادداشت ناظر (اختیاری):')||'';const {error}=await supabase.rpc('footballino_moderator_update_match_report',{p_report_id:report.id,p_status:status,p_admin_note:note});if(error)throw error;await loadMatchReports()}catch(e){fail('matchReportList',e);b.disabled=false}});actions.append(b)});
    card.append(actions);
   }
   box.append(card);
  });
 }
 function syncModeratorForm(){const row=moderatorPermissions.find(m=>m.scope===$('moderatorGroup').value&&m.user_id===$('moderatorUser').value);$('modCanMute').checked=!!row?.can_mute;$('modCanDelete').checked=!!row?.can_delete_messages;$('modCanWarn').checked=!!row?.can_warn;$('modCanReview').checked=!!row?.can_review_matches;}
 $('reloadAdminUsers').addEventListener('click',()=>loadAdminUsers().catch(e=>fail('adminUserStatus',e)));
 $('adminUserSearch').addEventListener('input',renderAdminUsers);
 $('saveAdminProfile').addEventListener('click',async()=>{if(!selectedAdminUser)return;try{const {error}=await supabase.rpc('footballino_admin_update_profile',{p_user_id:selectedAdminUser.id,p_full_name:$('editProfileName').value,p_username:$('editProfileUsername').value.trim().toLowerCase(),p_avatar_url:$('editProfileAvatar').value.trim()||null});if(error)throw error;await loadAdminUsers();status('adminUserStatus','پروفایل ذخیره شد.')}catch(e){fail('adminUserStatus',e)}});
 $('saveAdminPhone').addEventListener('click',async()=>{if(!selectedAdminUser)return;try{await adminAction('set_phone',{user_id:selectedAdminUser.id,phone:$('editProfilePhone').value.trim()});await loadAdminUsers();status('adminUserStatus','شماره ثبت‌شده به‌روزرسانی شد.')}catch(e){fail('adminUserStatus',e)}});
 function setCommunityRole(enabled){if(!selectedAdminUser)return status('communityRoleStatus','ابتدا یک حساب را انتخاب کنید.');const role=$('communityRoleSelect').value;supabase.rpc('footballino_support_set_community_role',{p_target_user_id:selectedAdminUser.id,p_role:role,p_enabled:enabled}).then(async({error})=>{if(error)throw error;await loadAdminUsers();status('communityRoleStatus',enabled?'نقش رسمی اعطا شد.':'نقش لغو شد.')}).catch(e=>fail('communityRoleStatus',e))}
 $('assignCommunityRole').addEventListener('click',()=>setCommunityRole(true));$('removeCommunityRole').addEventListener('click',()=>setCommunityRole(false));
 $('saveAdminWallet').addEventListener('click',async()=>{if(!selectedAdminUser)return;try{const {error}=await supabase.rpc('footballino_admin_update_wallet',{p_user_id:selectedAdminUser.id,p_coins:Number($('editWalletCoins').value),p_diamonds:Number($('editWalletDiamonds').value),p_reason:$('walletAdminReason').value});if(error)throw error;await loadAdminUsers();status('adminUserStatus','موجودی سکه و الماس ثبت شد.')}catch(e){fail('adminUserStatus',e)}});
 $('saveAdminClub').addEventListener('click',async()=>{if(!selectedAdminUser?.club)return;try{const {error}=await supabase.rpc('footballino_admin_update_club',{p_club_id:selectedAdminUser.club.id,p_name:$('editClubName').value,p_status:$('editClubStatus').value,p_supporters:Number($('editClubSupporters').value),p_stadium_level:Number($('editClubStadium').value),p_badge_url:$('editClubBadge').value.trim()||null});if(error)throw error;await loadAdminUsers();status('adminUserStatus','اطلاعات باشگاه ذخیره شد.')}catch(e){fail('adminUserStatus',e)}});
 $('toggleUserBan').addEventListener('click',async()=>{if(!selectedAdminUser)return;const banned=selectedAdminUser.profile?.account_status!=='blocked';if(!confirm(banned?'این حساب مسدود شود و تمام نشست‌هایش باطل شود؟':'مسدودی این حساب برداشته شود؟'))return;try{await adminAction('set_user_ban',{user_id:selectedAdminUser.id,banned});const {error:sessionError}=await supabase.rpc('footballino_admin_revoke_sessions',{p_user_id:selectedAdminUser.id});if(sessionError)throw sessionError;await loadAdminUsers();status('adminUserStatus',banned?'حساب مسدود شد.':'حساب فعال شد.')}catch(e){fail('adminUserStatus',e)}});
 $('revokeUserSessions').addEventListener('click',async()=>{if(!selectedAdminUser)return;if(!confirm('تمام نشست‌های این حساب بسته شوند؟'))return;try{const {data:r,error}=await supabase.rpc('footballino_admin_revoke_sessions',{p_user_id:selectedAdminUser.id});if(error)throw error;status('adminUserStatus','نشست‌های فعال باطل شدند: '+(r.sessions_deleted??0))}catch(e){fail('adminUserStatus',e)}});
 $('resetUserPassword').addEventListener('click',async()=>{if(!selectedAdminUser)return;const password=$('adminNewPassword').value;if(password.length<10)return status('adminUserStatus','رمز جدید باید حداقل ۱۰ نویسه داشته باشد.');if(!confirm('رمز این حساب تغییر کند؟ کاربر از تمام نشست‌ها خارج می‌شود.'))return;try{await adminAction('set_password',{user_id:selectedAdminUser.id,password});const {error:sessionError}=await supabase.rpc('footballino_admin_revoke_sessions',{p_user_id:selectedAdminUser.id});if(sessionError)throw sessionError;$('adminNewPassword').value='';status('adminUserStatus','رمز عبور تغییر کرد و نشست‌های قبلی بسته شدند.')}catch(e){fail('adminUserStatus',e)}});
 $('adminPlayerSelect').addEventListener('change',()=>renderPlayerEditor(adminPlayers.find(p=>p.id===$('adminPlayerSelect').value)));
 $('saveAdminPlayer').addEventListener('click',async()=>{const p=adminPlayers.find(x=>x.id===$('adminPlayerSelect').value);if(!p)return;const val=key=>document.querySelector('[data-player-field="'+key+'"]').value;try{const args={p_player_id:p.id,p_full_name:val('full_name'),p_shirt_number:Number(val('shirt_number')),p_role:val('role'),p_overall:Number(val('overall')),p_age:Number(val('age')),p_potential:Number(val('potential')),p_speed:Number(val('speed')),p_passing:Number(val('passing')),p_shooting:Number(val('shooting')),p_dribbling:Number(val('dribbling')),p_defending:Number(val('defending')),p_goalkeeping:Number(val('goalkeeping')),p_stamina:Number(val('stamina'))};const {error}=await supabase.rpc('footballino_admin_update_player',args);if(error)throw error;await loadAdminPlayers();status('adminUserStatus','مشخصات بازیکن ذخیره شد.')}catch(e){fail('adminUserStatus',e)}});
 $('deleteAdminPlayer').addEventListener('click',async()=>{const p=adminPlayers.find(x=>x.id===$('adminPlayerSelect').value);if(!p||!confirm('بازیکن '+p.full_name+' حذف شود؟'))return;try{const {error}=await supabase.rpc('footballino_admin_delete_player',{p_player_id:p.id});if(error)throw error;await loadAdminPlayers();status('adminUserStatus','بازیکن حذف شد.')}catch(e){fail('adminUserStatus',e)}});
 $('giftPlayerButton')?.addEventListener('click',async()=>{const b=$('giftPlayerButton'),sourceId=$('giftSourcePlayer').value,targetId=$('giftTargetClub').value,shirt=Number($('giftShirtNumber').value);if(!sourceId||!targetId)return status('giftPlayerStatus','بازیکن مبدأ و باشگاه مقصد را انتخاب کن.');if(!Number.isInteger(shirt)||shirt<1||shirt>99)return status('giftPlayerStatus','شماره پیراهن باید بین ۱ تا ۹۹ باشد.');const source=adminPlayers.find(p=>p.id===sourceId);if(!source)return status('giftPlayerStatus','بازیکن انتخاب‌شده معتبر نیست.');if(!confirm('بازیکن «'+source.full_name+'» با تمام مهارت‌ها به باشگاه مقصد اهدا شود؟'))return;b.disabled=true;try{const {data,error}=await supabase.rpc('footballino_admin_gift_player',{p_player_id:sourceId,p_target_club_id:targetId,p_shirt_number:shirt});if(error)throw error;status('giftPlayerStatus','بازیکن با موفقیت اهدا شد. شناسه بازیکن جدید: '+String(data||'').slice(0,8));}catch(e){fail('giftPlayerStatus',e)}finally{b.disabled=false}});
 $('createAdminPlayer').addEventListener('click',async()=>{if(!selectedAdminUser?.club)return;try{const {error}=await supabase.rpc('footballino_admin_create_player',{p_club_id:selectedAdminUser.club.id,p_full_name:$('newPlayerName').value,p_shirt_number:Number($('newPlayerNumber').value),p_role:$('newPlayerRole').value,p_overall:Number($('newPlayerOverall').value),p_age:Number($('newPlayerAge').value),p_potential:Number($('newPlayerPotential').value)});if(error)throw error;await loadAdminPlayers();status('adminUserStatus','بازیکن جدید اضافه شد.')}catch(e){fail('adminUserStatus',e)}});
 $('createAiTeam').addEventListener('click',async()=>{const b=$('createAiTeam');b.disabled=true;try{const result=await adminAction('create_ai_team',{name:$('aiTeamName').value.trim(),season_id:$('aiTeamSeason').value||null});await loadAdminUsers(false);await loadLeague();status('aiTeamStatus','تیم '+result.name+' ساخته شد؛ '+result.players_seeded+' بازیکن خودکار ایجاد شد.')}catch(e){fail('aiTeamStatus',e)}finally{b.disabled=false}});
 $('moderatorGroup').addEventListener('change',()=>{renderModerators();syncModeratorForm()});$('reloadMatchReports')?.addEventListener('click',()=>loadMatchReports().catch(e=>fail('matchReportList',e)));$('moderatorUser').addEventListener('change',syncModeratorForm);
 async function setModerator(enabled){const userId=$('moderatorUser').value;if(!userId)return status('moderatorStatus','ابتدا کاربر را انتخاب کنید.');try{const {error}=await supabase.rpc('footballino_admin_set_moderator_permissions',{p_user_id:userId,p_scope:$('moderatorGroup').value,p_can_mute:$('modCanMute').checked,p_can_delete_messages:$('modCanDelete').checked,p_can_warn:$('modCanWarn').checked,p_can_review_matches:$('modCanReview').checked,p_enabled:enabled});if(error)throw error;await loadAdminUsers(false);status('moderatorStatus',enabled?'ناظر با سطح دسترسی انتخاب‌شده ذخیره شد.':'دسترسی این حوزه لغو شد.')}catch(e){fail('moderatorStatus',e)}}
 $('assignModerator').addEventListener('click',()=>setModerator(true));$('removeModerator').addEventListener('click',()=>setModerator(false));
 try{await Promise.all([loadPrices(),loadCampaigns(),loadLeague(),loadCups(),loadAdminUsers(false),loadMatchReports()]);resetCampaign()}catch(e){console.error(e);alert('بارگذاری پنل مدیریت کامل نشد: '+(e.message||e))}
}
