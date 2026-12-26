import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
const status=(message,error=false)=>{const n=$('profileStatus');if(n){n.textContent=message||'';n.classList.toggle('error',error)}};
const badgeStatus=(message,error=false)=>{const n=$('badgeStatus');if(n){n.textContent=message||'';n.classList.toggle('error',error)}};
const fa=n=>Number(n||0).toLocaleString('fa-IR');
function showBadge(url,name){const root=$('profileCrest');if(url){const img=document.createElement('img');img.src=url;img.alt='لوگوی '+name;img.onerror=()=>{root.textContent=(name||'ف').slice(0,1)};root.replaceChildren(img)}else root.textContent=(name||'ف').slice(0,1)}
async function load(){
 const {data:{user},error}=await supabase.auth.getUser();if(error||!user)throw error||new Error('برای دیدن پروفایل وارد حساب شو.');
 const params=new URLSearchParams(location.search),mine=params.get('mine')==='1';let profile=null;
 if(mine){const {data:club,error:e}=await supabase.from('clubs').select('id,name,badge_url,cover_url,bio,founded_at,supporters,stadium_level').eq('owner_id',user.id).eq('status','active').maybeSingle();if(e)throw e;if(!club)throw new Error('باشگاه فعال پیدا نشد.');const {data:owner,error:oe}=await supabase.from('profiles').select('username,full_name,avatar_url').eq('user_id',user.id).single();if(oe)throw oe;const {data:publicData,error:pe}=await supabase.rpc('footballino_public_club_profile',{p_club_id:club.id});if(pe)throw pe;profile=publicData||{club,owner,honors:{}};profile.club=club;profile.owner=owner;}
 else{const clubId=params.get('club');if(!clubId)throw new Error('نشانی پروفایل معتبر نیست.');const {data,error:e}=await supabase.rpc('footballino_public_club_profile',{p_club_id:clubId});if(e)throw e;if(!data?.club)throw new Error('این پروفایل عمومی نیست یا باشگاه پیدا نشد.');profile=data;}
 const c=profile.club,o=profile.owner||{},h=profile.honors||{};
 $('clubProfile').hidden=false;$('profileClubName').textContent=c.name;$('profileOwner').textContent=(o.full_name||o.username||'مدیر باشگاه')+(o.username?' · @'+o.username:'');
 showBadge(c.badge_url,c.name);$('profileBio').textContent=c.bio||'هنوز توضیحی ثبت نشده است.';$('profileSupporters').textContent=fa(c.supporters);$('profileStadium').textContent=fa(c.stadium_level||1);$('profileFounded').textContent=c.founded_at?new Date(c.founded_at).toLocaleDateString('fa-IR'):'—';
 $('leagueTitles').textContent=fa(h.league_titles);$('cupTitles').textContent=fa(h.cup_titles);$('promotions').textContent=fa(h.promotions);$('relegations').textContent=fa(h.relegations);
 const honors=$('honorList');honors.replaceChildren();[['🏆','قهرمانی لیگ',h.league_titles],['🥇','قهرمانی جام حذفی',h.cup_titles],['⬆','صعود به دسته بالاتر',h.promotions],['⬇','سقوط به دسته پایین‌تر',h.relegations]].forEach(([icon,label,count])=>{if(Number(count)>0){const row=document.createElement('article');row.innerHTML='<span>'+icon+'</span><b>'+label+'</b><small>'+fa(count)+' بار</small>';honors.append(row)}});if(!honors.children.length)honors.textContent='هنوز افتخار رسمی ثبت نشده است.';
 if(!mine&&o.username){const link=$('privateMessageLink');link.href='messages.html?to='+encodeURIComponent(o.username);link.hidden=false;}
 if(mine){$('badgePickerLabel').hidden=false;$('badgePicker').addEventListener('change',e=>uploadBadge(e.target.files?.[0],user,c.id));}
 status('');
}
async function uploadBadge(file,user,clubId){
 if(!file)return;if(!/^image\/(png|jpeg|webp)$/.test(file.type)){badgeStatus('فقط تصویر PNG، JPG یا WEBP مجاز است.',true);return}if(file.size>5*1024*1024){badgeStatus('حجم لوگو باید حداکثر ۵ مگابایت باشد.',true);return}
 const ext=file.type==='image/jpeg'?'jpg':file.type.split('/')[1],path=user.id+'/club-badges/'+crypto.randomUUID()+'.'+ext;
 const picker=$('badgePicker');$('badgePickerLabel').style.opacity='.6';badgeStatus('در حال بارگذاری لوگو…');
 try{const {error:up}=await supabase.storage.from('footballino-social').upload(path,file,{contentType:file.type,upsert:false});if(up)throw up;const {error}=await supabase.rpc('footballino_update_own_club_badge',{p_badge_path:path});if(error)throw error;const {data:{publicUrl}}=supabase.storage.from('footballino-social').getPublicUrl(path);showBadge(publicUrl,$('profileClubName').textContent);badgeStatus('لوگوی باشگاه با موفقیت به‌روزرسانی شد.');}
 catch(e){badgeStatus(e.message||'بارگذاری لوگو ناموفق بود.',true)}finally{$('badgePickerLabel').style.opacity='1';picker.value='';}
}
load().catch(e=>status(e.message||'پروفایل بارگذاری نشد.',true));
