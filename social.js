import { supabase } from './supabase-client.js';
const $=id=>document.getElementById(id);
const status=(s,error=false)=>{const n=$('socialStatus');if(n){n.textContent=s||'';n.classList.toggle('error',error)}};
let ownClub=null,clubMap=new Map(),liked=new Set(),followed=new Set();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function init(){
 const {data:{user},error}=await supabase.auth.getUser();if(error||!user)throw error||new Error('برای استفاده از بخش اجتماعی وارد حساب شو.');
 const {data:club,error:clubError}=await supabase.from('clubs').select('id,name,badge_url').eq('owner_id',user.id).maybeSingle();
 if(clubError)throw clubError;if(!club)throw new Error('باشگاه فعال برای این حساب پیدا نشد.');
 ownClub=club;
 await loadFeed();
 $('socialPostForm')?.addEventListener('submit',publish);
 $('socialRefresh')?.addEventListener('click',()=>loadFeed().catch(e=>status(e.message,true)));
}
async function loadFeed(){
 const root=$('socialFeed');if(!root)return;root.textContent='در حال دریافت پست‌ها…';
 const {data:posts,error}=await supabase.from('social_posts').select('id,club_id,body,created_at').order('created_at',{ascending:false}).limit(40);if(error)throw error;
 const clubIds=[...new Set((posts||[]).map(p=>p.club_id))];
 const [{data:clubs,error:clubsError},{data:comments,error:commentsError},{data:likes,error:likesError},{data:follows,error:followsError}]=await Promise.all([
  clubIds.length?supabase.from('clubs').select('id,name,badge_url').in('id',clubIds):Promise.resolve({data:[],error:null}),
  (posts||[]).length?supabase.from('social_comments').select('id,post_id,club_id,body,created_at').in('post_id',posts.map(p=>p.id)).order('created_at'):Promise.resolve({data:[],error:null}),
  (posts||[]).length?supabase.from('social_post_likes').select('post_id,club_id').in('post_id',posts.map(p=>p.id)):Promise.resolve({data:[],error:null}),
  clubIds.length?supabase.from('social_follows').select('follower_club_id,followed_club_id').eq('follower_club_id',ownClub.id).in('followed_club_id',clubIds):Promise.resolve({data:[],error:null})
 ]);
 if(clubsError)throw clubsError;if(commentsError)throw commentsError;if(likesError)throw likesError;if(followsError)throw followsError;
 clubMap=new Map((clubs||[]).map(c=>[c.id,c]));liked=new Set((likes||[]).filter(x=>x.club_id===ownClub.id).map(x=>x.post_id));followed=new Set((follows||[]).map(x=>x.followed_club_id));
 const commentMap=new Map();(comments||[]).forEach(c=>{if(!commentMap.has(c.post_id))commentMap.set(c.post_id,[]);commentMap.get(c.post_id).push(c)});
 root.replaceChildren();
 if(!posts?.length){root.innerHTML='<p class="muted">هنوز پستی منتشر نشده است. اولین پست جامعه را تو منتشر کن.</p>';return}
 posts.forEach(p=>{
  const club=clubMap.get(p.club_id)||{name:'باشگاه فوتبالینو'};
  const cs=commentMap.get(p.id)||[],ls=(likes||[]).filter(x=>x.post_id===p.id);
  const card=document.createElement('article');card.className='social-post';
  const head=document.createElement('div');head.className='social-post-head';
  const crest=document.createElement('div');crest.className='social-crest';crest.textContent=(club.name||'ف').slice(0,1);
  const meta=document.createElement('div');meta.className='social-post-meta';
  const name=document.createElement('b');name.textContent=club.name;
  const time=document.createElement('small');time.textContent=new Date(p.created_at).toLocaleString('fa-IR');
  meta.append(name,time);head.append(crest,meta);
  const body=document.createElement('p');body.className='social-post-body';body.textContent=p.body;
  const actions=document.createElement('div');actions.className='social-post-actions';
  const like=document.createElement('button');like.type='button';like.className=liked.has(p.id)?'active':'';like.textContent=(liked.has(p.id)?'♥':'♡')+' پسندیدن · '+ls.length;
  like.addEventListener('click',async()=>{like.disabled=true;try{if(liked.has(p.id)){const {error}=await supabase.from('social_post_likes').delete().eq('post_id',p.id).eq('club_id',ownClub.id);if(error)throw error}else{const {error}=await supabase.from('social_post_likes').insert({post_id:p.id,club_id:ownClub.id});if(error)throw error}await loadFeed()}catch(e){status(e.message,true);like.disabled=false}});
  actions.append(like);
  if(p.club_id!==ownClub.id){const follow=document.createElement('button');follow.type='button';follow.className='social-follow';follow.textContent=followed.has(p.club_id)?'دنبال می‌کنی':'دنبال کردن باشگاه';follow.addEventListener('click',async()=>{follow.disabled=true;try{if(followed.has(p.club_id)){const {error}=await supabase.from('social_follows').delete().eq('follower_club_id',ownClub.id).eq('followed_club_id',p.club_id);if(error)throw error}else{const {error}=await supabase.from('social_follows').insert({follower_club_id:ownClub.id,followed_club_id:p.club_id});if(error)throw error}await loadFeed()}catch(e){status(e.message,true);follow.disabled=false}});actions.append(follow)}
  const commentBox=document.createElement('div');commentBox.className='social-comments';
  cs.forEach(c=>{const row=document.createElement('div');row.className='social-comment';const author=clubMap.get(c.club_id)?.name||'باشگاه';const b=document.createElement('b');b.textContent=author;const t=document.createElement('span');t.textContent=c.body;row.append(b,t);commentBox.append(row)});
  const form=document.createElement('form');form.className='social-comment-form';const input=document.createElement('input');input.maxLength=300;input.placeholder='دیدگاه بنویس…';input.required=true;const send=document.createElement('button');send.type='submit';send.textContent='ارسال';form.append(input,send);form.addEventListener('submit',async e=>{e.preventDefault();send.disabled=true;try{const {error}=await supabase.from('social_comments').insert({post_id:p.id,club_id:ownClub.id,body:input.value.trim()});if(error)throw error;await loadFeed()}catch(err){status(err.message,true);send.disabled=false}});
  card.append(head,body,actions,commentBox,form);root.append(card);
 });
 status(posts.length+' پست بارگذاری شد.');
}
async function publish(e){e.preventDefault();const input=$('socialPostBody'),button=e.submitter||document.querySelector('#socialPostForm button[type=submit]');const body=input.value.trim();if(!body)return;button.disabled=true;try{const {error}=await supabase.from('social_posts').insert({club_id:ownClub.id,body});if(error)throw error;input.value='';status('پست منتشر شد.');await loadFeed()}catch(err){status(err.message,true)}finally{button.disabled=false}}
init().catch(e=>status(e.message||'بارگذاری بخش اجتماعی ناموفق بود.',true));
