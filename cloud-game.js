import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id),fmt=n=>Number(n||0).toLocaleString('fa-IR');
let club=null,players=[],wallet=null,market=[],featurePrices={};
function msg(id,text,error=false){const el=$(id);if(el){el.textContent=text;el.classList.toggle('error',error)}}
async function refresh(){
 const [{data:{user},error:userError},{data:w,error:walletError},{data:c,error:clubError},{data:sp,error:priceError},{data:ec,error:configError},{data:fp,error:featurePriceError}]=await Promise.all([
  supabase.auth.getUser(),supabase.from('wallets').select('*').single(),supabase.from('clubs').select('*').single(),
  supabase.from('stadium_prices').select('level,coins,diamonds').order('level'),
  supabase.from('economy_config').select('*').eq('id','global').single(),
  supabase.from('game_feature_prices').select('feature_key,amount,currency,enabled')
 ]);
 if(userError)throw userError;if(walletError)throw walletError;if(clubError)throw clubError;if(priceError)throw priceError;if(configError)throw configError;if(featurePriceError)throw featurePriceError;
 wallet=w;club=c;featurePrices=Object.fromEntries((Array.isArray(fp)?fp:[]).map(x=>[x.feature_key,x]));
 const [{data:p,error:playersError},{data:ml,error:marketError},{data:tx,error:txError}]=await Promise.all([
  supabase.from('players').select('*').eq('club_id',club.id).order('shirt_number'),
  supabase.from('market_listings').select('id,player_id,seller_club_id,asking_price,currency,status,created_at,players(full_name,role,overall,age,potential,shirt_number)').eq('status','active').order('created_at',{ascending:false}).limit(60),
  supabase.from('wallet_transactions').select('*').order('created_at',{ascending:false}).limit(20)
 ]);
 if(playersError)throw playersError;if(marketError)throw marketError;if(txError)throw txError;players=p||[];market=ml||[];renderWalletHistory(tx||[]);
 const economy=window.FOOTBALLINO_ECONOMY;
 if(economy){economy.saveSettings({stadiumPrices:sp.map(x=>({coins:x.coins,diamonds:x.diamonds})),playerPricing:{basePrice:ec.player_base_price,ratingExponent:ec.rating_exponent,primeAge:ec.prime_age,agePenaltyPercent:ec.age_penalty_percent,potentialPremiumPercent:ec.potential_premium_percent,minimumPrice:ec.minimum_price}});economy.setWallet({coins:w.coins,diamonds:w.diamonds})}
 localStorage.setItem('footballino-home-stadium-v1',String(club.stadium_level));
 localStorage.setItem('footballino-home-fans-v1',String(club.supporters));
 window.dispatchEvent(new CustomEvent('footballino:home-stadium-change',{detail:{level:club.stadium_level}}));
 window.dispatchEvent(new CustomEvent('footballino:home-fans-change',{detail:{fans:club.supporters}}));
 const clubTitle=document.querySelector('.club-card b');if(clubTitle)clubTitle.textContent=club.name;
 const publicProfileLink=$('openClubProfile');if(publicProfileLink)publicProfileLink.href='club-profile.html?club='+encodeURIComponent(club.id);
 const clubSub=document.querySelector('.club-card small');if(clubSub)clubSub.textContent='باشگاه سطح '+club.stadium_level;
 const coins=$('walletCoins'),diamonds=$('walletDiamonds');if(coins)coins.textContent=fmt(w.coins);if(diamonds)diamonds.textContent=fmt(w.diamonds);const headCoins=$('headerCoins'),headDiamonds=$('headerDiamonds');if(headCoins)headCoins.textContent=fmt(w.coins);if(headDiamonds)headDiamonds.textContent=fmt(w.diamonds);
 const fans=$('homeFans');if(fans)fans.value=club.supporters;
 renderPlayerControls();$('marketPlayer')?.dispatchEvent(new Event('change'));renderMarket();renderCloudRoster();renderFeaturePrices();renderPlayerCampaigns().catch(e=>msg('cloudStatus','بارگذاری مأموریت‌ها ناموفق بود: '+friendly(e),true));window.FOOTBALLINO_REFRESH_HOME_STADIUM_UI?.();window.FOOTBALLINO_REFRESH_STADIUM_PRICE_PREVIEW?.();
 if(window.FOOTBALLINO_APPLY_CLOUD_SQUAD)window.FOOTBALLINO_APPLY_CLOUD_SQUAD(players);
 window.FOOTBALLINO_CLOUD_STATE={user,club,players,wallet,market};
 return {user,club,players,wallet,market};
}
async function renderPlayerCampaigns(){
 const root=$('playerCampaignList');if(!root)return;
 const {data,error}=await supabase.rpc('footballino_list_campaigns');if(error)throw error;
 root.innerHTML='';const items=Array.isArray(data)?data:[];
 if(!items.length){root.textContent='در حال حاضر مأموریت یا چالش فعالی وجود ندارد.';return}
 const types={play_league_matches:'انجام مسابقات لیگ',win_league_matches:'برد در مسابقات لیگ',train_players:'تمرین بازیکنان',scout_academy:'استعدادیابی آکادمی',upgrade_stadium:'ارتقای ورزشگاه',reach_fans:'افزایش هواداران'};
 items.forEach(item=>{
  const card=document.createElement('article');card.className='player-campaign-card';
  const head=document.createElement('div');head.className='campaign-card-head';
  const title=document.createElement('b');title.textContent=(item.kind==='mission'?'مأموریت · ':'چالش · ')+item.title;
  const desc=document.createElement('p');desc.textContent=item.description||types[item.objective?.type]||'هدف باشگاه';
  head.append(title,desc);
  const progress=document.createElement('div');progress.className='campaign-progress';
  const label=document.createElement('span');label.textContent=(types[item.objective?.type]||'پیشرفت')+' · '+fmt(item.progress)+' / '+fmt(item.target);
  const bar=document.createElement('div');bar.className='campaign-progress-track';const fill=document.createElement('i');fill.style.width=Math.min(100,Math.max(0,Number(item.progress)/Math.max(1,Number(item.target))*100))+'%';bar.append(fill);progress.append(label,bar);
  const reward=document.createElement('small');reward.textContent='پاداش: '+fmt(item.reward?.coins)+' سکه · '+fmt(item.reward?.diamonds)+' الماس';
  const claim=document.createElement('button');claim.className='primary';claim.type='button';
  const ready=Number(item.progress)>=Number(item.target);
  claim.textContent=item.claimed?'پاداش دریافت شده':ready?'دریافت پاداش':'در انتظار تکمیل';
  claim.disabled=item.claimed||!ready;
  claim.addEventListener('click',async()=>{claim.disabled=true;try{const {error}=await supabase.rpc('footballino_claim_campaign_reward',{p_campaign_id:item.id});if(error)throw error;await refresh();msg('cloudStatus','پاداش مأموریت دریافت شد.')}catch(e){msg('cloudStatus',friendly(e),true);claim.disabled=false}});
  card.append(head,progress,reward,claim);root.append(card);
 });
}
function renderFeaturePrices(){
 const apply=(id,key,label)=>{const button=$(id),item=featurePrices[key];if(!button)return;if(!item)return;if(!item.enabled){button.textContent=label+' · غیرفعال';button.disabled=true;return}button.disabled=false;button.textContent=label+' · '+fmt(item.amount)+' '+(item.currency==='diamonds'?'الماس':'سکه')};
 apply('trainingBtn','training','شروع تمرین');apply('medicalBtn','medical_treatment','درمان مصدوم');apply('recoveryBtn','player_recovery','ریکاوری استقامت');
}
function renderPlayerControls(){
 const options=players.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.full_name)+' · '+p.shirt_number+'</option>').join('');
 ['marketPlayer','trainingPlayer','medicalPlayer'].forEach(id=>{const el=$(id);if(el)el.innerHTML=options});
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderCloudRoster(){const root=$('cloudRoster');if(!root)return;root.innerHTML='';players.forEach(p=>{const row=document.createElement('div');row.className='cloud-roster-row';const title=document.createElement('b');title.textContent=p.shirt_number+'. '+p.full_name;const stats=document.createElement('span');stats.textContent=(p.role==='GK'?'دروازه‌بان':p.role==='DEF'?'مدافع':p.role==='MID'?'هافبک':'مهاجم')+' · قدرت '+p.overall+' · سن '+p.age+' · پتانسیل '+p.potential+' · استقامت '+p.stamina+'٪';const price=document.createElement('strong');price.textContent=(window.FOOTBALLINO_ECONOMY?.quotePlayer({overall:p.overall,age:p.age,potential:p.potential})||0).toLocaleString('fa-IR')+' سکه';row.append(title,stats,price);if(p.injury_until&&new Date(p.injury_until)>new Date()){const injury=document.createElement('em');injury.textContent='مصدوم تا '+new Date(p.injury_until).toLocaleString('fa-IR');row.append(injury)}root.append(row)})}
function renderWalletHistory(rows){const root=$('walletHistory');if(!root)return;root.innerHTML='';if(!rows.length){root.textContent='هنوز تراکنشی ثبت نشده است.';return}rows.forEach(t=>{const row=document.createElement('div');row.className='wallet-history-row';const reason=document.createElement('span');const names={stadium_upgrade:'ارتقای ورزشگاه',market_purchase:'خرید بازیکن',market_sale:'فروش بازیکن',player_training:'تمرین بازیکن',medical_treatment:'درمان بازیکن',player_recovery:'ریکاوری',academy_scouting:'استعدادیابی آکادمی',alliance_create:'ساخت اتحاد'};reason.textContent=names[t.reason]||t.reason;const amount=document.createElement('b');amount.textContent=(t.amount>0?'+':'')+Number(t.amount).toLocaleString('fa-IR')+' '+(t.currency==='coins'?'سکه':'الماس');amount.className=t.amount>0?'credit':'debit';const date=document.createElement('small');date.textContent=new Date(t.created_at).toLocaleString('fa-IR');row.append(reason,amount,date);root.append(row)})}
function renderMarket(){
 const root=$('marketListings');if(!root)return;root.innerHTML='';
 const query=String($('marketSearch')?.value||'').trim().toLocaleLowerCase('fa-IR');
 const role=$('marketRole')?.value||'',minOverall=Number($('marketMinOverall')?.value)||0,maxPrice=Number($('marketMaxPrice')?.value)||Infinity,minAge=Number($('marketMinAge')?.value)||0,maxAge=Number($('marketMaxAge')?.value)||Infinity,minPotential=Number($('marketMinPotential')?.value)||0,sort=$('marketSort')?.value||'newest';
 let rows=(market||[]).filter(l=>{const p=l.players||{},name=String(p.full_name||'').toLocaleLowerCase('fa-IR');return (!query||name.includes(query))&&(!role||p.role===role)&&Number(p.overall||0)>=minOverall&&Number(l.asking_price||0)<=maxPrice&&Number(p.age||0)>=minAge&&Number(p.age||0)<=maxAge&&Number(p.potential||0)>=minPotential;});
 rows.sort((a,b)=>sort==='price_asc'?a.asking_price-b.asking_price:sort==='price_desc'?b.asking_price-a.asking_price:sort==='overall_desc'?Number((b.players||{}).overall||0)-Number((a.players||{}).overall||0):new Date(b.created_at)-new Date(a.created_at));
 const count=$('marketFilterCount');if(count)count.textContent=rows.length+' بازیکن از '+(market||[]).length+' آگهی';
 if(!market.length){root.textContent='هنوز بازیکنی در بازار ثبت نشده است.';return}
 if(!rows.length){root.textContent='بازیکنی با این فیلترها پیدا نشد.';return}
 rows.forEach(l=>{const card=document.createElement('article');card.className='market-row';const p=l.players||{};const title=document.createElement('b');title.textContent=p.full_name||'بازیکن';const detail=document.createElement('span');detail.textContent=(p.role||'')+' · قدرت '+(p.overall||'—')+' · سن '+(p.age||'—');const price=document.createElement('strong');price.textContent=fmt(l.asking_price)+' '+(l.currency==='coins'?'سکه':'الماس');const buy=document.createElement('button');buy.className='primary';const own=l.seller_club_id===club.id;buy.textContent=own?'لغو آگهی':'خرید بازیکن';buy.addEventListener('click',async()=>{buy.disabled=true;try{const {error}=await supabase.rpc(own?'footballino_cancel_listing':'footballino_buy_player',own?{p_listing_id:l.id}:{p_listing_id:l.id});if(error)throw error;msg('marketStatus',own?'آگهی لغو شد.':'بازیکن با موفقیت به باشگاه اضافه شد.');await refresh()}catch(e){msg('marketStatus',friendly(e),true)}finally{buy.disabled=false}});card.append(title,detail,price,buy);root.append(card)});
}
function friendly(e){const s=e?.message||String(e);const map={INSUFFICIENT_FUNDS:'موجودی کافی نیست.',LISTING_NOT_FOUND:'این آگهی دیگر فعال نیست.',CANNOT_BUY_OWN_PLAYER:'نمی‌توانی بازیکن خودت را بخری.',PLAYER_NOT_OWNED:'این بازیکن متعلق به باشگاه تو نیست.',MINIMUM_SQUAD_SIZE_17:'برای فروش باید حداقل ۱۷ بازیکن در باشگاه باقی بماند.',SELLER_MINIMUM_SQUAD_SIZE_17:'فروشنده باید حداقل ۱۷ بازیکن در باشگاهش نگه دارد.',PLAYER_TRANSFER_COOLDOWN_24H:'بازیکن تازه‌منتقل‌شده تا ۲۴ ساعت قابل فروش نیست.',PLAYER_ALREADY_LISTED:'این بازیکن از قبل در بازار آگهی شده است.',MAXIMUM_SQUAD_SIZE_60:'ظرفیت باشگاه ۶۰ بازیکن است؛ ابتدا یک بازیکن را آزاد یا منتقل کن.',TRAINING_COOLDOWN:'این بازیکن در ۲۰ ساعت اخیر تمرین کرده است.',PLAYER_NEEDS_RECOVERY:'استقامت بازیکن پایین است؛ ابتدا ریکاوری کن.',PLAYER_FULL_STAMINA:'استقامت بازیکن کامل است.',PLAYER_NOT_INJURED:'این بازیکن مصدوم نیست.',INVALID_GOALKEEPER_TRAINING:'برای دروازه‌بان فقط تمرین دروازه‌بانی مجاز است.',INVALID_OUTFIELD_TRAINING:'بازیکن غیر دروازه‌بان نمی‌تواند تمرین دروازه‌بانی انجام دهد.',INVALID_STADIUM_LEVEL:'ارتقا باید فقط به سطح بعدی باشد.',PRICE_NOT_CONFIGURED:'قیمت این سطح در پنل مدیریت تعیین نشده است.',INVALID_SUPPORTER_COUNT:'تعداد هوادار باید بین صفر تا ۲۵۰ هزار باشد.',ADMIN_REQUIRED:'دسترسی مدیر لازم است.',FEATURE_DISABLED:'این قابلیت موقتاً غیرفعال است.'};return Object.keys(map).find(k=>s.includes(k))?map[Object.keys(map).find(k=>s.includes(k))]:s}
$('buyStadiumBtn')?.addEventListener('click',async e=>{
 e.preventDefault();e.stopImmediatePropagation();const buy=$('buyStadiumBtn');if(buy.disabled)return;buy.disabled=true;
 const target=Number($('stadiumTier')?.value),currency=$('stadiumCurrency')?.value||'coins';
 try{const {data,error}=await supabase.rpc('footballino_purchase_stadium',{p_target_level:target,p_currency:currency});if(error)throw error;await refresh();$('stadiumTier').value=String(data.level);msg('stadiumPurchaseMessage','ورزشگاه به سطح '+data.level+' ارتقا یافت. هزینه: '+fmt(data.price)+' '+(currency==='coins'?'سکه':'الماس'))}
 catch(err){msg('stadiumPurchaseMessage',friendly(err),true)}finally{buy.disabled=false}
},true);
['marketSearch','marketRole','marketMinOverall','marketMaxPrice','marketMinAge','marketMaxAge','marketMinPotential','marketSort'].forEach(id=>{const el=$(id);if(el)el.addEventListener(id==='marketSearch'||id==='marketMinOverall'||id==='marketMaxPrice'?'input':'change',renderMarket)});
$('marketPlayer')?.addEventListener('change',()=>{const p=players.find(x=>x.id===$('marketPlayer').value);const out=$('marketPricePreview');if(out){const price=p&&window.FOOTBALLINO_ECONOMY?.quotePlayer?window.FOOTBALLINO_ECONOMY.quotePlayer(p):null;out.textContent=price?fmt(price)+' سکه':'قیمت پس از انتخاب بازیکن محاسبه می‌شود.'}});
$('marketListBtn')?.addEventListener('click',async()=>{const btn=$('marketListBtn');btn.disabled=true;try{const {data,error}=await supabase.rpc('footballino_create_listing',{p_player_id:$('marketPlayer').value,p_price:1,p_currency:$('marketCurrency').value});if(error)throw error;await refresh();msg('marketStatus','بازیکن در بازار قرار گرفت.')}catch(e){msg('marketStatus',friendly(e),true)}finally{btn.disabled=false}});
$('trainingBtn')?.addEventListener('click',async()=>{const btn=$('trainingBtn');btn.disabled=true;try{const {data,error}=await supabase.rpc('footballino_train_player',{p_player_id:$('trainingPlayer').value,p_skill:$('trainingSkill').value});if(error)throw error;await refresh();msg('trainingStatus','تمرین ثبت شد؛ یک واحد به مهارت اضافه و ۵۰۰ سکه کسر شد.')}catch(e){msg('trainingStatus',friendly(e),true)}finally{btn.disabled=false}});
$('medicalBtn')?.addEventListener('click',async()=>{const btn=$('medicalBtn');btn.disabled=true;try{const {data,error}=await supabase.rpc('footballino_treat_player',{p_player_id:$('medicalPlayer').value});if(error)throw error;await refresh();msg('medicalStatus','درمان انجام شد.')}catch(e){msg('medicalStatus',friendly(e),true)}finally{btn.disabled=false}});
$('recoveryBtn')?.addEventListener('click',async()=>{const btn=$('recoveryBtn');btn.disabled=true;try{const {error}=await supabase.rpc('footballino_recover_player',{p_player_id:$('medicalPlayer').value});if(error)throw error;await refresh();msg('medicalStatus','ریکاوری انجام شد؛ استقامت بازیکن کامل شد.')}catch(e){msg('medicalStatus',friendly(e),true)}finally{btn.disabled=false}});
$('homeFans')?.addEventListener('change',async e=>{try{const {error}=await supabase.rpc('footballino_update_supporters',{p_supporters:Number(e.target.value)});if(error)throw error;msg('cloudStatus','تعداد هواداران در سرور ذخیره شد.')}catch(err){msg('cloudStatus',friendly(err),true)}});
document.getElementById('squadList')?.addEventListener('change',async e=>{const select=e.target.closest('select[aria-label]');if(!select)return;const row=select.closest('.player-row'),number=Number(row?.querySelector('.player-number')?.textContent),player=players.find(p=>p.shirt_number===number);if(!player)return;try{const {error}=await supabase.rpc('footballino_update_player_role',{p_player_id:player.id,p_role:select.value});if(error)throw error;msg('cloudStatus','پست بازیکن در سرور ذخیره شد.')}catch(err){msg('cloudStatus',friendly(err),true)}});
try{await refresh();window.FOOTBALLINO_CLOUD={supabase,refresh,get state(){return window.FOOTBALLINO_CLOUD_STATE}}}catch(e){console.error('Cloud data could not be loaded',e);const overlay=$('cloudStatus');if(overlay)overlay.textContent='ارتباط با سرور برقرار نشد: '+friendly(e)}
