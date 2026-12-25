import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id),fmt=n=>Number(n||0).toLocaleString('fa-IR');
let club=null,players=[],wallet=null,market=[],offers=[],contracts=[],staff=[],prospects=[],finance=null,payrollResult=null;
function msg(id,text,error=false){const el=$(id);if(el){el.textContent=text;el.classList.toggle('error',error)}}
async function refresh(){
 const {data:payroll,error:payrollError}=await supabase.rpc('footballino_settle_payroll');if(payrollError)throw payrollError;payrollResult=payroll;
 const [{data:{user},error:userError},{data:w,error:walletError},{data:c,error:clubError},{data:sp,error:priceError},{data:ec,error:configError}]=await Promise.all([
  supabase.auth.getUser(),supabase.from('wallets').select('*').single(),supabase.from('clubs').select('*').single(),
  supabase.from('stadium_prices').select('level,coins,diamonds').order('level'),
  supabase.from('economy_config').select('*').eq('id','global').single()
 ]);
 if(userError)throw userError;if(walletError)throw walletError;if(clubError)throw clubError;if(priceError)throw priceError;if(configError)throw configError;
 wallet=w;club=c;
 const [{data:p,error:playersError},{data:ml,error:marketError},{data:tx,error:txError},{data:argumentsOffers,error:offersError},{data:contractRows,error:contractsError},{data:staffRows,error:staffError},{data:prospectRows,error:prospectError}]=await Promise.all([
  supabase.from('players').select('*').eq('club_id',club.id).order('shirt_number'),
  supabase.from('market_listings').select('id,player_id,seller_club_id,asking_price,currency,status,created_at,players(full_name,role,overall,age,potential,shirt_number)').eq('status','active').order('created_at',{ascending:false}).limit(60),
  supabase.from('wallet_transactions').select('*').order('created_at',{ascending:false}).limit(20),
  supabase.from('market_offers').select('*,players(full_name,overall,role)').or('buyer_club_id.eq.'+club.id+',seller_club_id.eq.'+club.id).order('created_at',{ascending:false}).limit(40),
  supabase.from('player_contracts').select('*,players(full_name,overall,role)').eq('club_id',club.id).order('expires_at'),
  supabase.from('club_staff').select('*').eq('club_id',club.id).order('staff_role'),
  supabase.from('academy_trials').select('*').eq('club_id',club.id).order('created_at',{ascending:false}).limit(10)
 ]);
 if(playersError)throw playersError;if(marketError)throw marketError;if(txError)throw txError;if(offersError)throw offersError;if(contractsError)throw contractsError;if(staffError)throw staffError;if(prospectError)throw prospectError;finance=payrollResult;players=p||[];market=ml||[];offers=argumentsOffers||[];contracts=contractRows||[];staff=staffRows||[];prospects=prospectRows||[];renderWalletHistory(tx||[]);
 const economy=window.FOOTBALLINO_ECONOMY;
 if(economy){economy.saveSettings({stadiumPrices:sp.map(x=>({coins:x.coins,diamonds:x.diamonds})),playerPricing:{basePrice:ec.player_base_price,ratingExponent:ec.rating_exponent,primeAge:ec.prime_age,agePenaltyPercent:ec.age_penalty_percent,potentialPremiumPercent:ec.potential_premium_percent,minimumPrice:ec.minimum_price}});economy.setWallet({coins:w.coins,diamonds:w.diamonds})}
 localStorage.setItem('footballino-home-stadium-v1',String(club.stadium_level));
 localStorage.setItem('footballino-home-fans-v1',String(club.supporters));
 window.dispatchEvent(new CustomEvent('footballino:home-stadium-change',{detail:{level:club.stadium_level}}));
 window.dispatchEvent(new CustomEvent('footballino:home-fans-change',{detail:{fans:club.supporters}}));
 const clubTitle=document.querySelector('.club-card b');if(clubTitle)clubTitle.textContent=club.name;
 const clubSub=document.querySelector('.club-card small');if(clubSub)clubSub.textContent='باشگاه سطح '+club.stadium_level;
 const coins=$('walletCoins'),diamonds=$('walletDiamonds');if(coins)coins.textContent=fmt(w.coins);if(diamonds)diamonds.textContent=fmt(w.diamonds);
 const fans=$('homeFans');if(fans)fans.value=club.supporters;
 renderPlayerControls();renderMarket();renderOffers();renderContracts();renderCloudRoster();renderStaff();renderAcademy();renderPayroll();window.FOOTBALLINO_REFRESH_HOME_STADIUM_UI?.();window.FOOTBALLINO_REFRESH_STADIUM_PRICE_PREVIEW?.();
 if(window.FOOTBALLINO_APPLY_CLOUD_SQUAD)window.FOOTBALLINO_APPLY_CLOUD_SQUAD(players);
 window.FOOTBALLINO_CLOUD_STATE={user,club,players,wallet,market};
 return {user,club,players,wallet,market};
}
function renderPlayerControls(){
 const options=players.map(p=>'<option value="'+p.id+'">'+escapeHtml(p.full_name)+' · '+p.shirt_number+'</option>').join('');
 ['marketPlayer','trainingPlayer','medicalPlayer','contractPlayer'].forEach(id=>{const el=$(id);if(el)el.innerHTML=options});
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function renderCloudRoster(){const root=$('cloudRoster');if(!root)return;root.innerHTML='';players.forEach(p=>{const row=document.createElement('div');row.className='cloud-roster-row';const title=document.createElement('b');title.textContent=p.shirt_number+'. '+p.full_name;const stats=document.createElement('span');stats.textContent=(p.role==='GK'?'دروازه‌بان':p.role==='DEF'?'مدافع':p.role==='MID'?'هافبک':'مهاجم')+' · قدرت '+p.overall+' · سن '+p.age+' · پتانسیل '+p.potential+' · استقامت '+p.stamina+'٪';const price=document.createElement('strong');price.textContent=(window.FOOTBALLINO_ECONOMY?.quotePlayer({overall:p.overall,age:p.age,potential:p.potential})||0).toLocaleString('fa-IR')+' سکه';row.append(title,stats,price);if(p.injury_until&&new Date(p.injury_until)>new Date()){const injury=document.createElement('em');injury.textContent='مصدوم تا '+new Date(p.injury_until).toLocaleString('fa-IR');row.append(injury)}root.append(row)})}
function renderWalletHistory(rows){const root=$('walletHistory');if(!root)return;root.innerHTML='';if(!rows.length){root.textContent='هنوز تراکنشی ثبت نشده است.';return}rows.forEach(t=>{const row=document.createElement('div');row.className='wallet-history-row';const reason=document.createElement('span');const names={stadium_upgrade:'ارتقای ورزشگاه',market_purchase:'خرید بازیکن',market_sale:'فروش بازیکن',market_offer_purchase:'خرید با پیشنهاد',market_offer_sale:'فروش با پیشنهاد',player_training:'تمرین بازیکن',medical_treatment:'درمان بازیکن',player_recovery:'ریکاوری'};reason.textContent=names[t.reason]||t.reason;const amount=document.createElement('b');amount.textContent=(t.amount>0?'+':'')+Number(t.amount).toLocaleString('fa-IR')+' '+(t.currency==='coins'?'سکه':'الماس');amount.className=t.amount>0?'credit':'debit';const date=document.createElement('small');date.textContent=new Date(t.created_at).toLocaleString('fa-IR');row.append(reason,amount,date);root.append(row)})}
function renderMarket(){
 const root=$('marketListings');if(!root)return;root.innerHTML='';
 if(!market.length){root.textContent='هنوز بازیکنی در بازار ثبت نشده است.';return}
 market.forEach(l=>{const card=document.createElement('article');card.className='market-row';const p=l.players||{};const title=document.createElement('b');title.textContent=p.full_name||'بازیکن';const detail=document.createElement('span');detail.textContent=(p.role||'')+' · قدرت '+(p.overall||'—')+' · سن '+(p.age||'—');const price=document.createElement('strong');price.textContent=fmt(l.asking_price)+' '+(l.currency==='coins'?'سکه':'الماس');const buy=document.createElement('button');buy.className='primary';const own=l.seller_club_id===club.id;buy.textContent=own?'لغو آگهی':'خرید بازیکن';buy.addEventListener('click',async()=>{buy.disabled=true;try{const {error}=await supabase.rpc(own?'footballino_cancel_listing':'footballino_buy_player',own?{p_listing_id:l.id}:{p_listing_id:l.id});if(error)throw error;msg('marketStatus',own?'آگهی لغو شد.':'بازیکن با موفقیت به باشگاه اضافه شد.');await refresh()}catch(e){msg('marketStatus',friendly(e),true)}finally{buy.disabled=false}});card.append(title,detail,price,buy);
  if(!own){const offer=document.createElement('button');offer.className='auth-secondary';offer.textContent='ارسال پیشنهاد';offer.addEventListener('click',async()=>{
   const priceValue=prompt('مبلغ پیشنهادی ('+(l.currency==='coins'?'سکه':'الماس')+'):',String(l.asking_price));if(priceValue===null)return;
   const wageValue=prompt('حقوق هفتگی پیشنهادی به سکه:','0');if(wageValue===null)return;
   const daysValue=prompt('مدت قرارداد به روز (۳۰ تا ۷۳۰):','180');if(daysValue===null)return;
   const amount=Number(priceValue),wage=Number(wageValue),days=Number(daysValue);
   if(!Number.isSafeInteger(amount)||amount<1||!Number.isSafeInteger(wage)||wage<0||!Number.isInteger(days)||days<30||days>730){msg('marketStatus','مبلغ یا شرایط قرارداد معتبر نیست.',true);return}
   offer.disabled=true;try{const {error}=await supabase.rpc('footballino_create_market_offer',{p_listing_id:l.id,p_offered_price:amount,p_currency:l.currency,p_weekly_wage:wage,p_contract_days:days});if(error)throw error;msg('marketStatus','پیشنهاد برای فروشنده ارسال شد.');await refresh()}catch(e){msg('marketStatus',friendly(e),true)}finally{offer.disabled=false}
  });card.append(offer)}root.append(card)});
}
function renderOffers(){
 const root=$('marketOffers');if(!root)return;root.innerHTML='';
 if(!offers.length){root.textContent='هنوز پیشنهادی ثبت نشده است.';return}
 const labels={pending:'در انتظار پاسخ',accepted:'پذیرفته شد',rejected:'رد شد',withdrawn:'پس گرفته شد',expired:'منقضی شد'};
 offers.forEach(o=>{
  const incoming=o.seller_club_id===club.id,expired=o.status==='pending'&&new Date(o.expires_at)<=new Date(),shownStatus=expired?'expired':o.status,player=o.players||{},card=document.createElement('article');card.className='market-row';
  const title=document.createElement('b');title.textContent=(incoming?'پیشنهاد دریافتی برای ':'پیشنهاد ارسالی برای ')+(player.full_name||'بازیکن');
  const detail=document.createElement('span');detail.textContent='مبلغ '+fmt(o.offered_price)+' '+(o.currency==='coins'?'سکه':'الماس')+' · حقوق هفتگی '+fmt(o.weekly_wage)+' سکه · قرارداد '+fmt(o.contract_days)+' روز';
  const status=document.createElement('strong');status.textContent=labels[shownStatus]||shownStatus;card.append(title,detail,status);
  if(shownStatus==='pending'&&incoming){
   const accept=document.createElement('button');accept.className='primary';accept.textContent='پذیرش و انتقال';accept.addEventListener('click',()=>respondOffer(o.id,true,accept));
   const reject=document.createElement('button');reject.className='auth-secondary';reject.textContent='رد پیشنهاد';reject.addEventListener('click',()=>respondOffer(o.id,false,reject));card.append(accept,reject);
  }else if(shownStatus==='pending'&&!incoming){
   const withdraw=document.createElement('button');withdraw.className='auth-secondary';withdraw.textContent='پس گرفتن پیشنهاد';
   withdraw.addEventListener('click',async()=>{withdraw.disabled=true;try{const {error}=await supabase.rpc('footballino_withdraw_market_offer',{p_offer_id:o.id});if(error)throw error;await refresh()}catch(e){msg('marketStatus',friendly(e),true)}finally{withdraw.disabled=false}});card.append(withdraw);
  }
  root.append(card);
 });
}
async function respondOffer(id,accept,button){
 button.disabled=true;try{const {error}=await supabase.rpc('footballino_respond_market_offer',{p_offer_id:id,p_accept:accept});if(error)throw error;msg('marketStatus',accept?'پیشنهاد پذیرفته شد و انتقال انجام شد.':'پیشنهاد رد شد.');await refresh()}catch(e){msg('marketStatus',friendly(e),true)}finally{button.disabled=false}
}
function renderContracts(){
 const root=$('playerContracts');if(!root)return;root.innerHTML='';
 if(!contracts.length){root.textContent='هنوز قراردادی ثبت نشده است.';return}
 contracts.forEach(contract=>{
  const card=document.createElement('article');card.className='market-row';const player=contract.players||{};
  const title=document.createElement('b');title.textContent=player.full_name||'بازیکن';
  const expired=new Date(contract.expires_at)<=new Date()||contract.status!=='active';
  const detail=document.createElement('span');detail.textContent='حقوق هفتگی: '+fmt(contract.weekly_wage)+' سکه · پایان قرارداد: '+new Date(contract.expires_at).toLocaleDateString('fa-IR');
  const status=document.createElement('strong');status.textContent=expired?'قرارداد منقضی شده':'قرارداد فعال';card.append(title,detail,status);root.append(card);
 });
}
function renderStaff(){const root=$('clubStaff');if(!root)return;root.innerHTML='';if(!staff.length){root.textContent='هنوز مربی یا پزشکی استخدام نشده است.';return}staff.forEach(x=>{const row=document.createElement('article');row.className='market-row';const title=document.createElement('b');title.textContent=(x.staff_role==='coach'?'مربی':'پزشک')+' · '+x.name;const detail=document.createElement('span');detail.textContent='سطح تخصص '+x.tier+' · حقوق هفتگی '+fmt(x.weekly_wage)+' سکه · پایان قرارداد '+new Date(x.contract_expires_at).toLocaleDateString('fa-IR');const status=document.createElement('strong');status.textContent=new Date(x.contract_expires_at)>new Date()&&x.status==='active'?'فعال':'منقضی';row.append(title,detail,status);root.append(row)})}
function renderPayroll(){const weeklyPlayers=contracts.filter(c=>c.status==='active'&&new Date(c.expires_at)>new Date()).reduce((n,c)=>n+Number(c.weekly_wage||0),0);const weeklyStaff=staff.filter(x=>x.status==='active'&&new Date(x.contract_expires_at)>new Date()).reduce((n,x)=>n+Number(x.weekly_wage||0),0);const total=weeklyPlayers+weeklyStaff;const w=$('weeklyPayroll'),d=$('payrollDebt');if(w)w.textContent=fmt(total)+' سکه در هفته (بازیکنان '+fmt(weeklyPlayers)+' + کادر '+fmt(weeklyStaff)+')';if(d)d.textContent='بدهی حقوق: '+fmt(finance?.payroll_debt??finance?.outstanding_debt??0)+' سکه';const m=$('stadiumMaintenance'),md=$('stadiumMaintenanceDebt'),r=$('matchRevenue');if(m)m.textContent='هزینه نگهداری هفتگی ورزشگاه: '+fmt(finance?.weekly_stadium_maintenance||0)+' سکه';if(md)md.textContent='بدهی نگهداری: '+fmt(finance?.maintenance_debt||0)+' سکه';if(r)r.textContent='درآمد بلیت مسابقه: ۲۵ سکه برای هر تماشاگر حاضر (ظرفیت بر اساس سطح ورزشگاه)';const status=$('payrollSummary');if(status)status.dataset.lastPayroll=finance?.last_payroll_at||''}
function renderAcademy(){const root=$('academyProspects');if(!root)return;root.innerHTML='';if(!prospects.length){root.textContent='هنوز استعدادیابی انجام نشده است.';return}prospects.forEach(p=>{const row=document.createElement('article');row.className='market-row';const title=document.createElement('b');title.textContent=p.prospect_name;const roles={GK:'دروازه‌بان',DEF:'مدافع',MID:'هافبک',ATT:'مهاجم'};const detail=document.createElement('span');detail.textContent=roles[p.role]+' · سن '+p.age+' · قدرت '+p.overall+' · پتانسیل '+p.potential;const status=document.createElement('strong');status.textContent=p.status==='signed'?'جذب‌شده':new Date(p.expires_at)<new Date()?'مهلت تمام‌شده':'آماده جذب';row.append(title,detail,status);if(p.status==='available'&&new Date(p.expires_at)>new Date()){const sign=document.createElement('button');sign.className='primary';sign.textContent='جذب در تیم';sign.addEventListener('click',async()=>{sign.disabled=true;try{const {error}=await supabase.rpc('footballino_sign_academy_prospect',{p_prospect_id:p.id});if(error)throw error;msg('academyStatus','استعداد به ترکیب باشگاه اضافه شد.');await refresh()}catch(e){msg('academyStatus',friendly(e),true)}finally{sign.disabled=false}});row.append(sign)}root.append(row)})}
function friendly(e){const s=e?.message||String(e);const map={CANNOT_OFFER_OWN_PLAYER:'نمی‌توانی برای بازیکن باشگاه خودت پیشنهاد بدهی.',CURRENCY_MISMATCH:'واحد پیشنهاد باید با واحد آگهی یکسان باشد.',OFFER_NOT_FOUND:'پیشنهاد پیدا نشد.',OFFER_NOT_PENDING:'این پیشنهاد دیگر در انتظار پاسخ نیست.',OFFER_EXPIRED:'مهلت این پیشنهاد تمام شده است.',NOT_SELLER:'فقط باشگاه فروشنده می‌تواند پاسخ بدهد.',LISTING_NOT_AVAILABLE:'آگهی دیگر فعال نیست.',PLAYER_OWNERSHIP_CHANGED:'مالکیت بازیکن تغییر کرده است.',INVALID_OFFER_TERMS:'شرایط پیشنهاد معتبر نیست.',INVALID_CONTRACT_TERMS:'شرایط قرارداد معتبر نیست.',INSUFFICIENT_FUNDS:'موجودی کافی نیست.',LISTING_NOT_FOUND:'این آگهی دیگر فعال نیست.',CANNOT_BUY_OWN_PLAYER:'نمی‌توانی بازیکن خودت را بخری.',PLAYER_NOT_OWNED:'این بازیکن متعلق به باشگاه تو نیست.',TRAINING_COOLDOWN:'این بازیکن در ۲۰ ساعت اخیر تمرین کرده است.',PLAYER_NEEDS_RECOVERY:'استقامت بازیکن پایین است؛ ابتدا ریکاوری کن.',PLAYER_FULL_STAMINA:'استقامت بازیکن کامل است.',PLAYER_NOT_INJURED:'این بازیکن مصدوم نیست.',INVALID_GOALKEEPER_TRAINING:'برای دروازه‌بان فقط تمرین دروازه‌بانی مجاز است.',INVALID_OUTFIELD_TRAINING:'بازیکن غیر دروازه‌بان نمی‌تواند تمرین دروازه‌بانی انجام دهد.',INVALID_STADIUM_LEVEL:'ارتقا باید فقط به سطح بعدی باشد.',PRICE_NOT_CONFIGURED:'قیمت این سطح در پنل مدیریت تعیین نشده است.',INVALID_SUPPORTER_COUNT:'تعداد هوادار باید بین صفر تا ۲۵۰ هزار باشد.',ADMIN_REQUIRED:'دسترسی مدیر لازم است.',INVALID_STAFF_SELECTION:'سمت یا سطح کادر فنی معتبر نیست.',ACADEMY_TRIAL_EXISTS:'ابتدا استعداد فعلی را جذب یا مهلت آن را تمام کن.',INVALID_ACADEMY_ROLE:'پست انتخابی معتبر نیست.',ACADEMY_PROSPECT_UNAVAILABLE:'این استعداد دیگر قابل جذب نیست.',SQUAD_NUMBER_LIMIT:'شماره پیراهن آزاد برای بازیکن جدید وجود ندارد.'};return Object.keys(map).find(k=>s.includes(k))?map[Object.keys(map).find(k=>s.includes(k))]:s}
$('buyStadiumBtn')?.addEventListener('click',async e=>{
 e.preventDefault();e.stopImmediatePropagation();const buy=$('buyStadiumBtn');if(buy.disabled)return;buy.disabled=true;
 const target=Number($('stadiumTier')?.value),currency=$('stadiumCurrency')?.value||'coins';
 try{const {data,error}=await supabase.rpc('footballino_purchase_stadium',{p_target_level:target,p_currency:currency});if(error)throw error;await refresh();$('stadiumTier').value=String(data.level);msg('stadiumPurchaseMessage','ورزشگاه به سطح '+data.level+' ارتقا یافت. هزینه: '+fmt(data.price)+' '+(currency==='coins'?'سکه':'الماس'))}
 catch(err){msg('stadiumPurchaseMessage',friendly(err),true)}finally{buy.disabled=false}
},true);
$('contractSaveBtn')?.addEventListener('click',async()=>{
 const btn=$('contractSaveBtn'),playerId=$('contractPlayer')?.value,wage=Number($('contractWage')?.value),days=Number($('contractDays')?.value);
 if(!playerId||!Number.isSafeInteger(wage)||wage<0||!Number.isInteger(days)||days<30||days>730){msg('contractStatus','بازیکن، حقوق یا مدت قرارداد معتبر نیست.',true);return}
 btn.disabled=true;try{const {error}=await supabase.rpc('footballino_update_player_contract',{p_player_id:playerId,p_weekly_wage:wage,p_contract_days:days});if(error)throw error;msg('contractStatus','قرارداد بازیکن ثبت یا تمدید شد.');await refresh()}catch(e){msg('contractStatus',friendly(e),true)}finally{btn.disabled=false}
});
$('marketListBtn')?.addEventListener('click',async()=>{const btn=$('marketListBtn');btn.disabled=true;try{const {data,error}=await supabase.rpc('footballino_create_listing',{p_player_id:$('marketPlayer').value,p_price:Number($('marketPrice').value),p_currency:$('marketCurrency').value});if(error)throw error;await refresh();msg('marketStatus','بازیکن در بازار قرار گرفت.')}catch(e){msg('marketStatus',friendly(e),true)}finally{btn.disabled=false}});
$('trainingBtn')?.addEventListener('click',async()=>{const btn=$('trainingBtn');btn.disabled=true;try{const {data,error}=await supabase.rpc('footballino_train_player',{p_player_id:$('trainingPlayer').value,p_skill:$('trainingSkill').value});if(error)throw error;await refresh();msg('trainingStatus','تمرین ثبت شد؛ '+(data?.gain||1)+' واحد به مهارت اضافه شد. هزینه: ۵۰۰ سکه.')}catch(e){msg('trainingStatus',friendly(e),true)}finally{btn.disabled=false}});
$('medicalBtn')?.addEventListener('click',async()=>{const btn=$('medicalBtn');btn.disabled=true;try{const {data,error}=await supabase.rpc('footballino_treat_player',{p_player_id:$('medicalPlayer').value});if(error)throw error;await refresh();msg('medicalStatus','درمان انجام شد. هزینه: '+fmt(data?.cost||1200)+' سکه'+(data?.discount_percent?'؛ تخفیف پزشک '+data.discount_percent+'٪':''))}catch(e){msg('medicalStatus',friendly(e),true)}finally{btn.disabled=false}});
$('recoveryBtn')?.addEventListener('click',async()=>{const btn=$('recoveryBtn');btn.disabled=true;try{const {error}=await supabase.rpc('footballino_recover_player',{p_player_id:$('medicalPlayer').value});if(error)throw error;await refresh();msg('medicalStatus','ریکاوری انجام شد؛ استقامت بازیکن کامل شد.')}catch(e){msg('medicalStatus',friendly(e),true)}finally{btn.disabled=false}});
$('homeFans')?.addEventListener('change',async e=>{try{const {error}=await supabase.rpc('footballino_update_supporters',{p_supporters:Number(e.target.value)});if(error)throw error;msg('cloudStatus','تعداد هواداران در سرور ذخیره شد.')}catch(err){msg('cloudStatus',friendly(err),true)}});
document.getElementById('squadList')?.addEventListener('change',async e=>{const select=e.target.closest('select[aria-label]');if(!select)return;const row=select.closest('.player-row'),number=Number(row?.querySelector('.player-number')?.textContent),player=players.find(p=>p.shirt_number===number);if(!player)return;try{const {error}=await supabase.rpc('footballino_update_player_role',{p_player_id:player.id,p_role:select.value});if(error)throw error;msg('cloudStatus','پست بازیکن در سرور ذخیره شد.')}catch(err){msg('cloudStatus',friendly(err),true)}});
$('staffHireBtn')?.addEventListener('click',async()=>{const btn=$('staffHireBtn');btn.disabled=true;try{const {error}=await supabase.rpc('footballino_hire_staff',{p_role:$('staffRole').value,p_tier:Number($('staffTier').value)});if(error)throw error;msg('staffStatus','استخدام یا تمدید کادر فنی ثبت شد.');await refresh()}catch(e){msg('staffStatus',friendly(e),true)}finally{btn.disabled=false}});
$('academyScoutBtn')?.addEventListener('click',async()=>{const btn=$('academyScoutBtn');btn.disabled=true;try{const {error}=await supabase.rpc('footballino_scout_academy',{p_role:$('academyRole').value||null});if(error)throw error;msg('academyStatus','استعداد جدید کشف شد؛ مشخصات او را بررسی کن.');await refresh()}catch(e){msg('academyStatus',friendly(e),true)}finally{btn.disabled=false}});
try{await refresh();window.FOOTBALLINO_CLOUD={supabase,refresh,get state(){return window.FOOTBALLINO_CLOUD_STATE}}}catch(e){console.error('Cloud data could not be loaded',e);const overlay=$('cloudStatus');if(overlay)overlay.textContent='ارتباط با سرور برقرار نشد: '+friendly(e)}
