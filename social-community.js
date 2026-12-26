import { supabase } from './supabase-client.js';

const $ = id => document.getElementById(id);
const setStatus = (id, message, error = false) => {
  const node = $(id);
  if (!node) return;
  node.textContent = message || '';
  node.classList.toggle('error', error);
};
const node = (tag, className, value) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (value !== undefined) el.textContent = value;
  return el;
};

let user = null;
let club = null;
let searchTimer = null;

async function start() {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth?.user) throw authError || new Error('برای استفاده از جامعه فوتبالینو وارد حساب شو.');
  user = auth.user;
  const { data, error } = await supabase.from('clubs')
    .select('id,name').eq('owner_id', user.id).eq('status', 'active').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('باشگاه فعال برای این حساب پیدا نشد.');
  club = data;

  $('socialCommunitySearch')?.addEventListener('input', () => {
    clearTimeout(searchTimer);
    const query = $('socialCommunitySearch').value.trim();
    searchTimer = setTimeout(() => searchClubs(query).catch(e => setStatus('socialStatus', e.message, true)), 260);
  });
  $('newspaperForm')?.addEventListener('submit', publishNewspaper);
  $('newspaperRefresh')?.addEventListener('click', () => loadNewspapers().catch(e => setStatus('newspaperStatus', e.message, true)));
  await loadNewspapers();
  const profile = new URLSearchParams(location.search).get('press');
  if (profile) {
    $('socialCommunitySearch').value = profile;
    await searchClubs(profile);
    await loadNewspapers(profile);
  }
}

async function searchClubs(query) {
  const root = $('socialSearchResults');
  if (!root) return;
  if (query.length < 2) {
    root.replaceChildren(node('p', 'muted', 'برای شروع حداقل دو حرف بنویس.'));
    return;
  }
  root.replaceChildren(node('p', 'muted', 'در حال جست‌وجو…'));
  const { data, error } = await supabase.rpc('footballino_search_social_clubs', { p_query: query });
  if (error) throw error;
  root.replaceChildren();
  if (!data?.length) {
    root.append(node('p', 'muted', 'باشگاهی با این مشخصات پیدا نشد.'));
    return;
  }
  data.forEach(item => {
    const card = node('article', 'social-search-result');
    const crest = node('div', 'social-search-crest', (item.club_name || 'ف').slice(0, 1));
    if (item.badge_url) {
      const img = node('img', 'social-search-badge');
      img.src = item.badge_url;
      img.alt = '';
      img.loading = 'lazy';
      img.onerror = () => img.remove();
      crest.replaceChildren(img);
    }
    const details = node('div', 'social-search-details');
    details.append(node('b', '', item.club_name || 'باشگاه بدون نام'));
    details.append(node('span', '', '@' + (item.username || '')));
    details.append(node('small', '', [item.division_name, item.display_name].filter(Boolean).join(' · ') || 'باشگاه فعال فوتبالینو'));
    const actions = node('div', 'social-search-actions');
    const follow = node('button', item.is_following ? 'social-follow-btn following' : 'social-follow-btn', item.is_following ? 'دنبال می‌کنی' : 'دنبال کردن');
    follow.type = 'button';
    follow.addEventListener('click', async () => {
      follow.disabled = true;
      try {
        if (item.is_following) {
          const { error: removeError } = await supabase.from('social_follows')
            .delete().eq('follower_club_id', club.id).eq('followed_club_id', item.club_id);
          if (removeError) throw removeError;
          item.is_following = false;
        } else {
          const { error: addError } = await supabase.from('social_follows')
            .insert({ follower_club_id: club.id, followed_club_id: item.club_id });
          if (addError) throw addError;
          item.is_following = true;
        }
        follow.textContent = item.is_following ? 'دنبال می‌کنی' : 'دنبال کردن';
        follow.classList.toggle('following', item.is_following);
      } catch (e) {
        setStatus('socialStatus', e.message, true);
      } finally {
        follow.disabled = false;
      }
    });
    const press = node('button', 'social-press-link', 'مطبوعات');
    press.type = 'button';
    press.addEventListener('click', () => {
      $('newspaperHeadline')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      loadNewspapers(item.username).catch(e => setStatus('newspaperStatus', e.message, true));
    });
    const profile=node('a','social-press-link','پروفایل');profile.href='profile.html?club='+encodeURIComponent(item.club_id);profile.title='نمایش پروفایل باشگاه';actions.append(profile,follow,press);
    card.append(crest, details, actions);
    root.append(card);
  });
}

async function publishNewspaper(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const title = $('newspaperHeadline').value.trim();
  const summary = $('newspaperSummary').value.trim();
  const body = $('newspaperBody').value.trim();
  const category = $('newspaperCategory').value;
  if (body.length < 40) {
    setStatus('newspaperStatus', 'متن مطبوعات باید حداقل ۴۰ نویسه باشد.', true);
    return;
  }
  button.disabled = true;
  try {
    const { error } = await supabase.rpc('footballino_submit_newspaper', {
      p_title: title, p_body: body, p_summary: summary, p_category: category, p_cover_url: null
    });
    if (error) throw error;
    form.reset();
    setStatus('newspaperStatus', 'مطلب منتشر شد. انتشار بعدی پس از گذشت ۲۴ ساعت امکان‌پذیر است.');
    await loadNewspapers();
  } catch (e) {
    const cooldown = /NEWSPAPER_COOLDOWN_24H/.test(e.message || '');
    setStatus('newspaperStatus', cooldown ? 'در ۲۴ ساعت گذشته یک مطلب منتشر کرده‌ای؛ برای مطلب بعدی باید تا پایان محدودیت صبر کنی.' : e.message, true);
  } finally {
    button.disabled = false;
  }
}

async function loadNewspapers(profileUsername = null) {
  const root = $('newspaperFeed');
  if (!root) return;
  root.replaceChildren(node('p', 'muted', 'در حال دریافت مطبوعات…'));
  const { data, error } = await supabase.rpc('footballino_list_social_newspapers', {
    p_profile_username: profileUsername
  });
  if (error) throw error;
  root.replaceChildren();
  if (!data?.length) {
    root.append(node('p', 'muted', profileUsername ? 'برای این پروفایل مطلب قابل نمایشی وجود ندارد.' : 'هنوز مطبوعاتی منتشر نشده است.'));
    return;
  }
  if (profileUsername) {
    const back = node('button', 'newspaper-back', 'نمایش همه مطبوعات');
    back.type = 'button';
    back.addEventListener('click', () => loadNewspapers());
    root.append(back);
  }
  data.forEach(article => {
    const card = node('article', 'newspaper-article');
    const meta = node('div', 'newspaper-meta');
    const author = node('button', 'newspaper-author', article.club_name || article.author_name || article.author_username);
    author.type = 'button';
    author.title = 'نمایش مطبوعات این پروفایل';
    author.addEventListener('click', () => loadNewspapers(article.author_username));
    meta.append(author);
    if (article.division_name) meta.append(node('span', 'newspaper-division', article.division_name));
    meta.append(node('time', '', article.published_at ? new Date(article.published_at).toLocaleString('fa-IR') : ''));
    const heading = node('h4', '', article.title);
    const summary = article.summary ? node('p', 'newspaper-summary', article.summary) : null;
    const body = node('p', 'newspaper-body', article.body);
    const categoryNames = { news: 'خبر', match: 'گزارش مسابقه', transfer: 'نقل‌وانتقالات', interview: 'مصاحبه', opinion: 'یادداشت' };
    card.append(meta, node('span', 'newspaper-category', categoryNames[article.category] || 'مطبوعات'), heading);
    if (summary) card.append(summary);
    card.append(body);
    root.append(card);
  });
}

start().catch(error => {
  setStatus('socialStatus', error.message || 'بارگذاری امکانات اجتماعی ناموفق بود.', true);
  setStatus('newspaperStatus', error.message || 'بارگذاری مطبوعات ناموفق بود.', true);
});
