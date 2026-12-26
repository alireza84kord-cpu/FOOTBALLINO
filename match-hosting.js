import { supabase } from './supabase-client.js';

const $ = id => document.getElementById(id);
let user = null, club = null, realtime = null, countdownTimer = null;
const fa = value => Number(value || 0).toLocaleString('fa-IR');
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[ch]));

function dateLabel(value) {
  if (!value) return 'زمان‌بندی نشده';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'زمان نامشخص';
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran'
  }).format(date);
}

function countdown(value) {
  const ms = new Date(value).getTime() - Date.now();
  if (!Number.isFinite(ms)) return 'زمان نامشخص';
  if (ms <= 0) return 'در انتظار ثبت نتیجه سرور';
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor(total % 86400 / 3600);
  const minutes = Math.floor(total % 3600 / 60);
  const seconds = total % 60;
  return [days ? fa(days) + ' روز' : '', fa(hours) + ' ساعت',
    fa(minutes) + ' دقیقه', fa(seconds) + ' ثانیه'].filter(Boolean).join(' و ');
}

function renderFixtures(rows, root, recent = false) {
  if (!rows.length) {
    root.innerHTML = '<p class="mh-state">' +
      (recent ? 'هنوز نتیجه‌ای برای باشگاه ثبت نشده است.' :
        'در حال حاضر مسابقه پیش‌رویی برای باشگاه ثبت نشده است.') + '</p>';
    return;
  }
  root.innerHTML = rows.map(fixture => {
    const isHome = fixture.home_club_id === club.id;
    const opponent = isHome ? fixture.away_club : fixture.home_club;
    const score = fixture.status === 'completed'
      ? '<b class="mh-score">' + fa(isHome ? fixture.home_goals : fixture.away_goals) +
        ' - ' + fa(isHome ? fixture.away_goals : fixture.home_goals) + '</b>'
      : '<b class="mh-score">VS</b>';
    const status = fixture.status === 'completed' ? 'پایان‌یافته' :
      fixture.status === 'in_progress' ? 'در حال برگزاری' : 'برنامه‌ریزی‌شده';
    const countdownHtml = recent ? '' :
      ' · شروع تا <span data-countdown="' + esc(fixture.id) + '">' +
      countdown(fixture.kickoff_at) + '</span>';
    const watchLink = recent ? '' :
      '<a href="match-center.html?fixture=' + encodeURIComponent(fixture.id) +
      '">تماشای مسابقه ↗</a>';
    return '<article class="mh-fixture"><div><strong>' +
      (isHome ? '🏠 ' : '✈️ ') + esc(club.name) +
      ' <span style="color:#d9bd68">مقابل</span> ' +
      esc(opponent?.name || 'حریف') + '</strong><small>هفته ' +
      fa(fixture.round_no) + ' · ' + status + ' · ' +
      dateLabel(fixture.kickoff_at) + countdownHtml +
      '</small></div><div>' + score + watchLink + '</div></article>';
  }).join('');
}

async function loadFixtures() {
  const { data: { user: currentUser }, error: authError } = await supabase.auth.getUser();
  if (authError || !currentUser) throw authError || new Error('ابتدا وارد حساب شو.');
  user = currentUser;

  const { data: ownClub, error: clubError } = await supabase
    .from('clubs').select('id,name').eq('owner_id', user.id).maybeSingle();
  if (clubError) throw clubError;
  if (!ownClub) {
    $('mhClub').textContent = 'بدون باشگاه';
    $('mhUpcomingList').innerHTML = '<p class="mh-state">برای مشاهده مسابقات ابتدا باشگاهت را بساز.</p>';
    $('mhRecentList').innerHTML = '';
    $('mhUpcoming').textContent = '۰';
    $('mhPlayed').textContent = '۰';
    return;
  }
  club = ownClub;
  $('mhClub').textContent = club.name;

  const { data: fixtures, error } = await supabase.from('league_fixtures')
    .select('id,round_no,home_club_id,away_club_id,kickoff_at,status,home_goals,away_goals')
    .or('home_club_id.eq.' + club.id + ',away_club_id.eq.' + club.id)
    .order('kickoff_at', { ascending: true }).limit(100);
  if (error) throw error;

  const clubIds = [...new Set((fixtures || [])
    .flatMap(row => [row.home_club_id, row.away_club_id]).filter(Boolean))];
  const { data: clubRows, error: namesError } = clubIds.length
    ? await supabase.from('clubs').select('id,name').in('id', clubIds)
    : { data: [], error: null };
  if (namesError) throw namesError;

  const names = new Map((clubRows || []).map(row => [row.id, row]));
  const rows = (fixtures || []).map(row => ({
    ...row, home_club: names.get(row.home_club_id), away_club: names.get(row.away_club_id)
  }));
  window.__mhFixtures = rows;

  const upcoming = rows.filter(row => row.status !== 'completed')
    .sort((a, b) => new Date(a.kickoff_at) - new Date(b.kickoff_at));
  const recent = rows.filter(row => row.status === 'completed')
    .sort((a, b) => new Date(b.kickoff_at) - new Date(a.kickoff_at)).slice(0, 10);

  $('mhUpcoming').textContent = fa(upcoming.length);
  $('mhPlayed').textContent = fa(recent.length);
  renderFixtures(upcoming, $('mhUpcomingList'));
  renderFixtures(recent, $('mhRecentList'), true);
}

function startCountdown() {
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = setInterval(() => {
    document.querySelectorAll('[data-countdown]').forEach(node => {
      const fixture = window.__mhFixtures?.find(row => row.id === node.dataset.countdown);
      if (fixture) node.textContent = countdown(fixture.kickoff_at);
    });
  }, 1000);
}

$('mhRefresh').addEventListener('click', async () => {
  const button = $('mhRefresh');
  button.disabled = true;
  try {
    await loadFixtures();
    $('mhStatus').textContent = 'برنامه مسابقات به‌روزرسانی شد.';
  } catch (error) {
    $('mhStatus').textContent = error.message || 'به‌روزرسانی ناموفق بود.';
  } finally {
    button.disabled = false;
  }
});

loadFixtures().then(() => {
  startCountdown();
  if (user) {
    realtime = supabase.channel('footballino-matchday-' + user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'league_fixtures' },
        () => loadFixtures().catch(error => { $('mhStatus').textContent = error.message; }))
      .subscribe();
  }
}).catch(error => {
  $('mhStatus').textContent = error.message || 'بارگذاری مسابقات ناموفق بود.';
  $('mhUpcomingList').innerHTML =
    '<p class="mh-state">خطا در دریافت مسابقات؛ اتصال و دسترسی حساب را بررسی کن.</p>';
});

window.addEventListener('pagehide', () => {
  if (countdownTimer) clearInterval(countdownTimer);
  if (realtime) supabase.removeChannel(realtime);
});
