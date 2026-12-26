import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
const status=(s,error=false)=>{const n=$('socialStatus');if(n){n.textContent=s||'';n.classList.toggle('error',error)}};
let ownClub=null,ownUser=null,clubMap=new Map(),liked=new Set(),followed=new Set();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function init(){
 const {data:{user},error}=await supabase.auth.getUser();if(error||!user)throw error||new Error('برای استفاده از بخش اجتماعی وارد حساب شو.');
 ownUser=user;
 const {data:club,error:clubError}=await supabase.from('clubs').select('id,name,badge_url,owner_id').eq('owner_id',user.id).maybeSingle();
 if(clubError)throw clubError;if(!club)throw new Error('باشگاه فعال برای این حساب پیدا نشد.');
 ownClub=club;
 const ownCrest=document.querySelector('.club-logo');
 if(ownCrest){if(club.badge_url){const img=document.createElement('img');img.src=club.badge_url;img.alt='لوگوی باشگاه';img.loading='lazy';img.onerror=()=>{ownCrest.textContent=(club.name||'ف').slice(0,1)};ownCrest.replaceChildren(img)}else ownCrest.textContent=(club.name||'ف').slice(0,1)}
 const homeCrest=document.querySelector('.team-badge.home');
 if(homeCrest){if(club.badge_url){const img=document.createElement('img');img.src=club.badge_url;img.alt='لوگوی باشگاه';img.loading='lazy';homeCrest.replaceChildren(img)}else homeCrest.textContent=(club.name||'ف').slice(0,1)}
 await loadFeed();
 $('socialPostForm')?.addEventListener('submit',publish);
 $('socialRefresh')?.addEventListener('click',()=>loadFeed().catch(e=>status(e.message,true)));
 $('socialPostMedia')?.addEventListener('change',previewMedia);
}
async function loadFeed(){
 const root=$('socialFeed');if(!root)return;root.textContent='در حال دریافت پست‌ها…';
 const {data:posts,error}=await supabase.from('social_posts').select('id,club_id,body,media_path,media_type,media_mime,created_at').order('created_at',{ascending:false}).limit(40);if(error)throw error;
 const clubIds=[...new Set((posts||[]).map(p=>p.club_id))];
 const [{data:clubs,error:clubsError},{data:comments,error:commentsError},{data:likes,error:likesError},{data:follows,error:followsError}]=await Promise.all([
  clubIds.length?supabase.from('clubs').select('id,name,badge_url,owner_id').in('id',clubIds):Promise.resolve({data:[],error:null}),
  (posts||[]).length?supabase.from('social_comments').select('id,post_id,club_id,body,created_at').in('post_id',posts.map(p=>p.id)).order('created_at'):Promise.resolve({data:[],error:null}),
  (posts||[]).length?supabase.from('social_post_likes').select('post_id,club_id').in('post_id',posts.map(p=>p.id)):Promise.resolve({data:[],error:null}),
  clubIds.length?supabase.from('social_follows').select('follower_club_id,followed_club_id').eq('follower_club_id',ownClub.id).in('followed_club_id',clubIds):Promise.resolve({data:[],error:null})
 ]);
 if(clubsError)throw clubsError;if(commentsError)throw commentsError;if(likesError)throw likesError;if(followsError)throw followsError;
 const commentClubIds=[...new Set((comments||[]).map(c=>c.club_id).filter(id=>id&&!clubIds.includes(id)))];
 if(commentClubIds.length){const {data:commentClubs,error:commentClubsError}=await supabase.from('clubs').select('id,name,badge_url,owner_id').in('id',commentClubIds);if(commentClubsError)throw commentClubsError;(clubs||[]).push(...(commentClubs||[]));}
 clubMap=new Map((clubs||[]).map(c=>[c.id,c]));const {data:blocks,error:blockError}=await supabase.from('user_blocks').select('blocked_user_id').eq('blocker_user_id',ownUser.id);if(blockError)throw blockError;const blockedUsers=new Set((blocks||[]).map(b=>b.blocked_user_id));const visiblePosts=(posts||[]).filter(p=>!blockedUsers.has(clubMap.get(p.club_id)?.owner_id));liked=new Set((likes||[]).filter(x=>x.club_id===ownClub.id).map(x=>x.post_id));followed=new Set((follows||[]).map(x=>x.followed_club_id));
 const commentMap=new Map();(comments||[]).forEach(c=>{if(!commentMap.has(c.post_id))commentMap.set(c.post_id,[]);commentMap.get(c.post_id).push(c)});
 root.replaceChildren();
 if(!visiblePosts.length){root.innerHTML='<p class="muted">هنوز پستی منتشر نشده است. اولین پست جامعه را تو منتشر کن.</p>';return}
 visiblePosts.forEach(p=>{
  const club=clubMap.get(p.club_id)||{name:'باشگاه فوتبالینو'};
  const cs=commentMap.get(p.id)||[],ls=(likes||[]).filter(x=>x.post_id===p.id);
  const card=document.createElement('article');card.className='social-post';
  const head=document.createElement('div');head.className='social-post-head';
  const crest=document.createElement('div');crest.className='social-crest';crest.textContent=(club.name||'ف').slice(0,1);if(club.badge_url){const img=document.createElement('img');img.src=club.badge_url;img.alt='لوگوی '+club.name;img.loading='lazy';img.onerror=()=>{crest.textContent=(club.name||'ف').slice(0,1)};crest.replaceChildren(img)}
  const meta=document.createElement('div');meta.className='social-post-meta';
  const name=document.createElement('b');name.textContent=club.name;
  const time=document.createElement('small');time.textContent=new Date(p.created_at).toLocaleString('fa-IR');
  meta.append(name,time);head.append(crest,meta);head.classList.add('social-post-profile-link');head.title='نمایش پروفایل باشگاه';head.addEventListener('click',()=>{if(club.id)location.href='profile.html?club='+encodeURIComponent(club.id)});
  const body=document.createElement('p');body.className='social-post-body';body.textContent=p.body;
  const actions=document.createElement('div');actions.className='social-post-actions';
  const like=document.createElement('button');like.type='button';like.className=liked.has(p.id)?'active':'';like.textContent=(liked.has(p.id)?'♥':'♡')+' پسندیدن · '+ls.length;
  like.addEventListener('click',async()=>{like.disabled=true;try{if(liked.has(p.id)){const {error}=await supabase.from('social_post_likes').delete().eq('post_id',p.id).eq('club_id',ownClub.id);if(error)throw error}else{const {error}=await supabase.from('social_post_likes').insert({post_id:p.id,club_id:ownClub.id});if(error)throw error}await loadFeed()}catch(e){status(e.message,true);like.disabled=false}});
  actions.append(like);
  if(p.club_id!==ownClub.id){const follow=document.createElement('button');follow.type='button';follow.className='social-follow';follow.textContent=followed.has(p.club_id)?'دنبال می‌کنی':'دنبال کردن باشگاه';follow.addEventListener('click',async()=>{follow.disabled=true;try{if(followed.has(p.club_id)){const {error}=await supabase.from('social_follows').delete().eq('follower_club_id',ownClub.id).eq('followed_club_id',p.club_id);if(error)throw error}else{const {error}=await supabase.from('social_follows').insert({follower_club_id:ownClub.id,followed_club_id:p.club_id});if(error)throw error}await loadFeed()}catch(e){status(e.message,true);follow.disabled=false}});actions.append(follow)}
  const commentBox=document.createElement('div');commentBox.className='social-comments';
  cs.forEach(c=>{const row=document.createElement('div');row.className='social-comment';const author=clubMap.get(c.club_id)?.name||'باشگاه';const b=document.createElement('b');b.textContent=author;const t=document.createElement('span');t.textContent=c.body;row.append(b,t);commentBox.append(row)});
  const form=document.createElement('form');form.className='social-comment-form';const input=document.createElement('input');input.maxLength=300;input.placeholder='دیدگاه بنویس…';input.required=true;const send=document.createElement('button');send.type='submit';send.textContent='ارسال';form.append(input,send);form.addEventListener('submit',async e=>{e.preventDefault();send.disabled=true;try{const {error}=await supabase.from('social_comments').insert({post_id:p.id,club_id:ownClub.id,body:input.value.trim()});if(error)throw error;await loadFeed()}catch(err){status(err.message,true);send.disabled=false}});
  if(p.media_path&&p.media_type){const media=document.createElement(p.media_type==='video'?'video':'img');media.className='social-post-media';if(p.media_type==='video'){media.controls=true;media.playsInline=true}else{media.alt='رسانه پست';media.loading='lazy'}media.src=supabase.storage.from('footballino-social').getPublicUrl(p.media_path).data.publicUrl;card.append(head,body,media)}else card.append(head,body);
  if(p.club_id!==ownClub.id&&club.owner_id){const report=document.createElement('button');report.type='button';report.textContent='گزارش پست';report.addEventListener('click',async()=>{const reason=prompt('دلیل گزارش این پست:');if(reason===null)return;try{const {error}=await supabase.from('user_reports').insert({reporter_user_id:ownUser.id,reported_user_id:club.owner_id,report_type:'post',target_id:p.id,reason:reason.trim()});if(error)throw error;status('گزارش پست ثبت شد.')}catch(e){status(e.message,true)}});const block=document.createElement('button');block.type='button';block.textContent='مسدودسازی باشگاه';block.addEventListener('click',async()=>{if(!confirm('مدیر این باشگاه مسدود شود؟'))return;try{const {error}=await supabase.from('user_blocks').insert({blocker_user_id:ownUser.id,blocked_user_id:club.owner_id});if(error)throw error;status('کاربر مسدود شد.');await loadFeed()}catch(e){status(e.message,true)}});actions.append(report,block)}
  card.append(actions,commentBox,form);root.append(card);
 });
 status(visiblePosts.length+' پست بارگذاری شد.');
}
function previewMedia(){const file=$('socialPostMedia')?.files?.[0],root=$('socialMediaPreview');if(!root)return;root.replaceChildren();if(!file)return;if(file.size>50*1024*1024){status('حجم فایل باید حداکثر ۵۰ مگابایت باشد.',true);$('socialPostMedia').value='';return}if(!/^(image\/(jpeg|png|webp)|video\/(mp4|webm))$/.test(file.type)){status('فرمت مجاز: JPG، PNG، WEBP، MP4 یا WEBM.',true);$('socialPostMedia').value='';return}const url=URL.createObjectURL(file),el=document.createElement(file.type.startsWith('video/')?'video':'img');el.src=url;if(el.tagName==='VIDEO'){el.controls=true;el.muted=true}el.className='social-media-preview-item';root.append(el)}
async function publish(e){e.preventDefault();const input=$('socialPostBody'),button=e.submitter||document.querySelector('#socialPostForm button[type=submit]');const body=input.value.trim(),file=$('socialPostMedia')?.files?.[0];if(!body)return;button.disabled=true;try{let media_path=null,media_type=null,media_mime=null;if(file){const ext=file.name.split('.').pop().toLowerCase(),safeExt=/^(jpg|jpeg|png|webp|mp4|webm)$/.test(ext)?ext:'bin';media_path=ownUser.id+'/'+crypto.randomUUID()+'.'+safeExt;media_type=file.type.startsWith('video/')?'video':'image';media_mime=file.type;const {error:uploadError}=await supabase.storage.from('footballino-social').upload(media_path,file,{contentType:file.type,upsert:false});if(uploadError)throw uploadError}const {error}=await supabase.from('social_posts').insert({club_id:ownClub.id,body,media_path,media_type,media_mime});if(error)throw error;input.value='';if($('socialPostMedia'))$('socialPostMedia').value='';$('socialMediaPreview')?.replaceChildren();status('پست منتشر شد.');await loadFeed()}catch(err){status(err.message,true)}finally{button.disabled=false}}
init().catch(e=>status(e.message||'بارگذاری بخش اجتماعی ناموفق بود.',true));
