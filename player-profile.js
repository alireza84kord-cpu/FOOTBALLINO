import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
const fa=n=>Number(n||0).toLocaleString('fa-IR');
const roles={GK:'دروازه‌بان',DEF:'مدافع',MID:'هافبک',ATT:'مهاجم',RB:'مدافع راست',CB:'مدافع میانی',LB:'مدافع چپ',RM:'هافبک راست',CM:'هافبک میانی',DM:'هافبک دفاعی',LM:'هافبک چپ',RW:'وینگر راست',ST:'مهاجم نوک',LW:'وینگر چپ'};
async function load(){
 const {data:{user},error}=await supabase.auth.getUser();if(error||!user)throw error||new Error('برای مشاهدهٔ پروفایل بازیکن وارد حساب شو.');
 const params=new URLSearchParams(location.search),clubId=params.get('club'),playerId=params.get('player');
 if(!clubId||!playerId)throw new Error('نشانی پروفایل بازیکن معتبر نیست.');
 const {data,error:rpcError}=await supabase.rpc('footballino_public_club_profile',{p_club_id:clubId});if(rpcError)throw rpcError;
 if(!data?.club)throw new Error('باشگاه پیدا نشد یا پروفایل آن در دسترس نیست.');
 const player=(data.players||[]).find(p=>String(p.id)===playerId);if(!player)throw new Error('این بازیکن در فهرست فعلی باشگاه پیدا نشد.');
 const role=roles[player.role]||player.role||'نامشخص',overall=Math.max(0,Math.min(100,Number(player.overall)||0));
 $('playerNumber').textContent=fa(player.number||'—');$('playerName').textContent=player.name||'بازیکن بدون نام';$('playerClub').textContent=data.club.name;
 $('playerRole').textContent=role;$('playerOverall').textContent=fa(overall);$('infoNumber').textContent=fa(player.number||'—');$('infoRole').textContent=role;$('infoOverall').textContent=fa(overall);$('infoAge').textContent=fa(player.age);$('infoPotential').textContent=fa(player.potential);$('potentialValue').textContent=fa(player.potential)+' از ۱۰۰';
 $('powerFill').style.width=overall+'%';$('powerLabel').textContent=fa(overall)+' از ۱۰۰';
 $('playerDescription').textContent='ویژگی‌ها و مشخصات زیر مستقیماً از اطلاعات ذخیره‌شدهٔ بازیکن در پایگاه داده فوتبالینو خوانده شده‌اند.';
 const attributes=[['Speed','speed'],['Passing','passing'],['Shooting','shooting'],['Dribbling','dribbling'],['Defending','defending'],['Goalkeeping','goalkeeping'],['Stamina','stamina']];
 for(const [key,field] of attributes){const value=Math.max(0,Math.min(100,Number(player[field])||0));$('attr'+key+'Value').textContent=fa(value);$('attr'+key).style.width=value+'%';}
 $('backToClub').href='profile.html?club='+encodeURIComponent(clubId);$('clubProfileLink').href='profile.html?club='+encodeURIComponent(clubId);
 $('playerProfile').hidden=false;$('playerProfile').querySelector('.rating-ring').style.background='radial-gradient(circle,#0b3323 58%,transparent 60%),conic-gradient(#ffda55 0 '+overall+'%,#ffffff22 '+overall+'% 100%)';$('playerStatus').textContent='';
}
load().catch(e=>{$('playerStatus').textContent=e.message||'بارگذاری پروفایل بازیکن ناموفق بود.';$('playerStatus').classList.add('error')});
