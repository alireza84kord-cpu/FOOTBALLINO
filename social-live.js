import {supabase} from './supabase-client.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fa=n=>Number(n||0).toLocaleString('fa-IR');
let user,club,feedMode='all',followed=new Set(),posts=[];
function status(t,error=false){const e=$('socialStatus');e.textContent=t;e.classList.toggle('social-error',error)}
async function init(){
 const {data:{user:u},error:ue}=await supabase.auth.getUser();if(ue)throw ue;if(!u)throw Error('برای استفاده از اجتماعی وارد حساب شوید.');user=u;
 const {data:c,error:ce}=await supabase.from('clubs').select('id,name').eq('owner_id',user.id).eq('status','active').maybeSingle();if(ce)throw ce;club=c;
 if(club){const {data:f,error:fe}=await supabase.from('social_follows').select('followed_club_id').eq('follower_club_id',club.id);if(fe)throw fe;followed=new Set((f||[]).map(x=>x.followed_club_id))}
 await load();
}
async function load(){
 const root=$('socialFeed');root.innerHTML='<p class="social-loading">در حال دریافت نوشته‌ها…</p>';
 let q=supabase.from('social_posts').select('id,club_id,body,created_at,club:clubs!social_posts_club_id_fkey(name),comments:social_comments(id,club_id,body,created_at,club:clubs!social_comments_club_id_fkey(name))').order('created_at',{ascending:false}).limit(80);
 const {data,error}=await q;if(error)throw error;posts=data||[];render();
}
function render(){
 const list=feedMode==='following'?posts.filter(p=>followed.has(p.club_id)||p.club_id===club?.id):posts;
 $('socialFeed').innerHTML=list.length?list.map(p=>'<article class="social-post"><div class="post-head"><div><div class="post-club">'+esc(p.club?.name||'باشگاه')+'</div><div class="post-date">'+new Date(p.created_at).toLocaleString('fa-IR')+'</div></div>'+(club&&club.id!==p.club_id?'<button class="social-action '+(followed.has(p.club_id)?'following':'')+'" data-follow="'+p.club_id+'">'+(followed.has(p.club_id)?'دنبال می‌کنید':'دنبال کردن')+'</button>':'')+'</div><div class="post-body">'+esc(p.body)+'</div><div class="post-actions"><span class="social-muted">'+fa(p.comments?.length||0)+' دیدگاه</span></div><div class="comment-list">'+(p.comments||[]).map(c=>'<div class="comment"><b>'+esc(c.club?.name||'باشگاه')+'</b>'+esc(c.body)+'</div>').join('')+'</div>'+(club?'<form class="comment-form" data-comment="'+p.id+'"><input name="body" maxlength="300" required placeholder="دیدگاه بنویس…"><button>ارسال</button></form>':'')+'</article>').join(''):'<div class="social-empty">هنوز نوشته‌ای در این بخش وجود ندارد.</div>';
 document.querySelectorAll('[data-follow]').forEach(b=>b.onclick=()=>toggleFollow(b.dataset.follow));
 document.querySelectorAll('[data-comment]').forEach(f=>f.onsubmit=submitComment);
}
async function publish(){
 if(!club){status('برای انتشار نوشته باید باشگاه فعال داشته باشید.',true);return}
 const body=$('postBody').value.trim();if(!body)return;
 $('publishPost').disabled=true;
 const {error}=await supabase.from('social_posts').insert({club_id:club.id,body});
 $('publishPost').disabled=false;if(error){status(error.message,true);return}
 $('postBody').value='';$('postCount').textContent='۰ / ۶۰۰';status('نوشته منتشر شد.');await load();
}
async function toggleFollow(id){
 if(!club)return;
 const exists=followed.has(id);
 const result=exists?await supabase.from('social_follows').delete().eq('follower_club_id',club.id).eq('followed_club_id',id):await supabase.from('social_follows').insert({follower_club_id:club.id,followed_club_id:id});
 if(result.error){status(result.error.message,true);return}
 exists?followed.delete(id):followed.add(id);render();
}
async function submitComment(e){
 e.preventDefault();if(!club)return;const form=e.currentTarget,body=new FormData(form).get('body')?.toString().trim();if(!body)return;
 const {error}=await supabase.from('social_comments').insert({post_id:form.dataset.comment,club_id:club.id,body});
 if(error){status(error.message,true);return}await load();
}
$('publishPost').addEventListener('click',publish);
$('postBody').addEventListener('input',e=>$('postCount').textContent=fa(e.target.value.length)+' / ۶۰۰');
document.querySelectorAll('[data-feed]').forEach(b=>b.addEventListener('click',()=>{feedMode=b.dataset.feed;document.querySelectorAll('[data-feed]').forEach(x=>x.classList.toggle('active',x===b));render()}));
$('refreshFeed').addEventListener('click',()=>load().catch(e=>status(e.message,true)));
init().catch(e=>{$('socialFeed').innerHTML='<p class="social-error">'+esc(e.message)+'</p>';});
