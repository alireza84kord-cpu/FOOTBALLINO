import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id),fmt=n=>Number(n||0).toLocaleString('fa-IR');
const {data:{session}}=await supabase.auth.getSession();
if(!session||session.user.app_metadata?.role!=='admin')location.replace('index.html');
else{
 const [{data:prices,error:pErr},{data:config,error:cErr},{data:wallet,error:wErr}]=await Promise.all([
  supabase.from('stadium_prices').select('level,coins,diamonds').order('level'),
  supabase.from('economy_config').select('*').eq('id','global').single(),
  supabase.from('wallets').select('coins,diamonds').eq('user_id',session.user.id).single()
 ]);
 if(pErr||cErr||wErr){$('saveStatus').textContent=(pErr||cErr||wErr).message;throw(pErr||cErr||wErr)}
 prices.forEach((p,i)=>{document.querySelector('[data-tier="'+i+'"][data-currency="coins"]').value=p.coins;document.querySelector('[data-tier="'+i+'"][data-currency="diamonds"]').value=p.diamonds});
 $('playerBasePrice').value=config.player_base_price;$('ratingExponent').value=config.rating_exponent;$('primeAge').value=config.prime_age;$('agePenaltyPercent').value=config.age_penalty_percent;$('potentialPremiumPercent').value=config.potential_premium_percent;$('minimumPrice').value=config.minimum_price;
 $('walletCoinsAdmin').value=fmt(wallet.coins);$('walletDiamondsAdmin').value=fmt(wallet.diamonds);$('walletCoinsAdmin').disabled=true;$('walletDiamondsAdmin').disabled=true;
 document.addEventListener('click',async e=>{if(e.target.closest('#saveEconomy')){e.preventDefault();e.stopImmediatePropagation();const btn=$('saveEconomy');btn.disabled=true;try{const stadium_prices=Array.from({length:9},(_,i)=>({coins:Number(document.querySelector('[data-tier="'+i+'"][data-currency="coins"]').value),diamonds:Number(document.querySelector('[data-tier="'+i+'"][data-currency="diamonds"]').value)}));const args={p_stadium_prices:stadium_prices,p_player_base_price:Number($('playerBasePrice').value),p_rating_exponent:Number($('ratingExponent').value),p_prime_age:Number($('primeAge').value),p_age_penalty_percent:Number($('agePenaltyPercent').value),p_potential_premium_percent:Number($('potentialPremiumPercent').value),p_minimum_price:Number($('minimumPrice').value)};const {error}=await supabase.rpc('footballino_admin_update_economy',args);if(error)throw error;$('saveStatus').textContent='قیمت‌ها با موفقیت روی سرور ذخیره شدند.'}catch(err){$('saveStatus').textContent=err.message||'ذخیره انجام نشد.'}finally{btn.disabled=false}}},true);
}
