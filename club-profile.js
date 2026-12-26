import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString('fa-IR');
const safeImage=(value)=>{if(!value)return null;try{const u=new URL(value);return u.protocol==='https:'?u.href:null}catch{return null}};
function fail(message){const s=$('clubProfileStatus');s.hidden=false;s.className='club-profile-card club-profile-error';s.textContent=message}
async function load(){
 const id=new URLSearchParams(location.search).get('club');
 if(!id||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)){fail('شناسه باشگاه معتبر نیست.');return}
 const {data,error}=await supabase.rpc('footballino_public_club_profile',{p_club_id:id});
 if(error){fail('بارگذاری پروفایل ممکن نشد. لطفاً بعداً دوباره تلاش کن.');console.error(error);return}
 if(!data?.club){fail('این پروفایل در دسترس عمومی نیست یا باشگاه فعال نیست.');return}
 const c=data.club,o=data.owner||{},h=data.honors||{};
 $('clubName').textContent=c.name||'باشگاه فوتبالینو';
 $('clubOwner').textContent=o.username?'مدیر باشگاه: @'+o.username:'';
 $('clubBio').textContent=c.bio||'';
 $('clubAbout').textContent=c.bio||'برای این باشگاه توضیحی ثبت نشده است.';
 $('leagueTitles').textContent=fmt(h.league_titles);
 $('cupTitles').textContent=fmt(h.cup_titles);
 $('promotions').textContent=fmt(h.promotions);
 $('totalTrophies').textContent=fmt(Number(h.league_titles||0)+Number(h.cup_titles||0));
 $('clubSupporters').textContent='هواداران: '+fmt(c.supporters);
 $('clubStadium').textContent='سطح ورزشگاه: '+fmt(c.stadium_level);
 $('clubFounded').textContent=c.founded_at?'تأسیس: '+new Date(c.founded_at).toLocaleDateString('fa-IR'):'تاریخ تأسیس ثبت نشده';
 $('clubHonorsText').textContent='قهرمانی لیگ: '+fmt(h.league_titles)+' · قهرمانی جام حذفی: '+fmt(h.cup_titles)+' · صعود: '+fmt(h.promotions)+' · سقوط: '+fmt(h.relegations);
 const badge=safeImage(c.badge_url);if(badge){$('clubBadge').src=badge;$('clubBadge').hidden=false;$('clubBadgeFallback').hidden=true}
 const cover=safeImage(c.cover_url);if(cover)$('clubCover').src=cover;else $('clubCover').hidden=true;
 $('clubProfileStatus').hidden=true;$('clubProfile').hidden=false;
}
load().catch(e=>{console.error(e);fail('خطای غیرمنتظره در بارگذاری پروفایل.')});
