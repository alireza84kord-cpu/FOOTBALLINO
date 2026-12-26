import { supabase } from './supabase-client.js';

document.body.classList.add('auth-checking');
const hide = (selector) => document.querySelectorAll(selector).forEach(el => {
  el.hidden = true;
  el.style.setProperty('display', 'none', 'important');
});
const reveal = (selector) => document.querySelectorAll(selector).forEach(el => {
  el.hidden = false;
  el.style.removeProperty('display');
});

hide('[data-admin-link]');
hide('[data-moderator-link]');

try {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (!user) {
    if (error && /fetch|network|load failed|timeout/i.test(error.message || '')) {
      document.body.classList.remove('auth-checking');
      const note = document.createElement('p');
      note.className = 'auth-session-warning';
      note.textContent = 'ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی کن.';
      document.body.prepend(note);
    } else {
      await supabase.auth.signOut({ scope: 'local' });
      location.replace('auth.html');
    }
  } else {
    const { data: profile, error: profileError } = await supabase
      .from('profiles').select('username').eq('user_id', user.id).maybeSingle();

    // Admin UI is visible only to the server-authorized Support account.
    const isSupportAdmin = !profileError &&
      user.app_metadata?.role === 'admin' &&
      String(profile?.username || '').trim().toLowerCase() === 'support';

    if (isSupportAdmin) reveal('[data-admin-link]');

    try {
      const { data: roles, error: rolesError } = await supabase.rpc('footballino_my_community_roles');
      const canModerate = !rolesError && ((roles || []).includes('senior_moderator') || isSupportAdmin);
      if (canModerate) reveal('[data-moderator-link]');
    } catch {
      hide('[data-moderator-link]');
    }

    document.body.classList.remove('auth-checking');
    const avatar = document.querySelector('.avatar');
    if (avatar) {
      avatar.textContent = (user.user_metadata?.full_name || user.phone || 'F').slice(0, 1).toUpperCase();
      avatar.title = 'خروج از حساب';
      avatar.setAttribute('role', 'button');
      avatar.setAttribute('tabindex', '0');
      const logout = async () => {
        if (!confirm('از حساب فوتبالینو خارج می‌شوی. ادامه؟')) return;
        avatar.disabled = true;
        try { await supabase.functions.invoke('logout-audit'); } catch {}
        const { error: outError } = await supabase.auth.signOut({ scope: 'local' });
        if (outError) {
          avatar.disabled = false;
          alert('خروج کامل نشد. دوباره تلاش کن.');
          return;
        }
        location.replace('auth.html');
      };
      avatar.addEventListener('click', logout);
      avatar.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); logout(); }
      });
    }
  }
} catch (error) {
  console.error('Authentication UI guard failed:', error);
  hide('[data-admin-link]');
  hide('[data-moderator-link]');
  document.body.classList.remove('auth-checking');
}
