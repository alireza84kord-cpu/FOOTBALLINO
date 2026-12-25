# Footballino — Cluby feature-parity roadmap

هدف: بازسازی عملکردها و تجربه‌های عمومی بازی Cluby در Footballino با کد، طراحی، نام‌گذاری، گرافیک و دارایی‌های مستقل. این سند به معنی کپی‌کردن سورس، تصاویر، متن‌های اختصاصی یا برند کلابی نیست.

## مرجع قابلیت‌ها
بررسی عمومی Cluby و معرفی‌های عمومی آن، این حوزه‌ها را نشان می‌دهد: مدیریت باشگاه و ترکیب، لیگ و جام، مسابقه زنده، نقل‌وانتقالات، تمرین، ورزشگاه، مربی و پزشک، دوستانه، شبکه اجتماعی/کانال و روم گفتگو، روزنامه/گزارش، اتحادها، اعلان‌ها و پاداش‌ها. جزئیات هر قابلیت باید با راهنمای عمومی یا مشاهده محصول تأیید شود؛ موارد نامعلوم در طراحی فوتبالینو تصمیم‌گیری می‌شوند، نه اینکه حدس زده شوند.

## وضعیت موجود در Footballino (بررسی شاخه feature/mocap-match-engine-stadium)
- پایه حساب کاربری، پروفایل، باشگاه، کیف پول و ۲۲ بازیکن: پیاده‌سازی شده.
- مسابقه سه‌بعدی، تاکتیک و ترکیب: پیاده‌سازی اولیه؛ کیفیت نهایی و تست دستگاه واقعی هنوز باز است.
- لیگ هفتگی، جدول، صعود/سقوط و تاریخچه: موتور و پنل پایه پیاده‌سازی شده؛ تست با چندین باشگاه واقعی نیاز دارد.
- بازار نقل‌وانتقالات، پیشنهاد، قرارداد: پیاده‌سازی شده؛ تسویه معامله با دو حساب واقعی هنوز تست انتهابه‌انتها نشده.
- ورزشگاه ۹ سطحی و هواداران: پایه پیاده‌سازی شده؛ درآمد بلیت و اقتصاد روز مسابقه کامل نیست.
- تمرین و درمان: نسخه پایه موجود؛ تقویم پزشکی، مصدومیت‌های مسابقه، تمرین چندروزه و رشد بلندمدت کامل نیست.
- پنل مدیریت اقتصاد و تنظیمات: پایه موجود.

## قابلیت‌های نیازمند توسعه یا ممیزی عمیق
1. جام حذفی و جام‌های قابل‌ساخت: ثبت‌نام، قرعه‌کشی، جدول حذفی، رفت‌وبرگشت/تک‌بازی قابل تنظیم، وقت اضافه/پنالتی، جایزه و تاریخچه.
2. بازی دوستانه: درخواست/پذیرش/رد، زمان‌بندی، محدودیت‌ها، موتور مسابقه، گزارش و سابقه.
3. آکادمی و استعدادیابی: تولید استعداد، سن، پتانسیل، ارتقا، جذب و قرارداد.
4. توسعه کامل بازیکن: ویژگی‌های تخصصی، سن و افت، انرژی/خستگی، روحیه، محرومیت، مصدومیت و سابقه.
5. مربی و کادر فنی: استخدام، مهارت، قرارداد، اثر واقعی بر تمرین/تاکتیک/پزشکی.
6. اقتصاد باشگاه: درآمد بلیت، هزینه جاری و حقوق هفتگی، پاداش‌ها، خزانه و تاریخچه مالی.
7. اتحادها: ایجاد/عضویت/دعوت، نقش مدیر و معاون، خزانه، دارایی و اردوگاه مشترک، رتبه‌بندی.
8. شبکه اجتماعی: پروفایل عمومی باشگاه، دنبال‌کردن/تعامل، پست و نظر، کانال، روم گفتگو، گزارش/مسدودسازی و مدیریت محتوا.
9. اعلان‌ها: رویدادهای مسابقه، بازار، دوستانه، پیام، قرارداد، درمان و رویدادهای اتحاد.
10. روزنامه و گزارش مسابقه: گزارش خودکار، اخبار لیگ/جام، آرشیو و صفحه باشگاه.
11. رویدادها و پاداش‌ها: مأموریت‌ها، پاس/فصل جایزه، صندوق و جشنواره با اقتصاد قابل‌کنترل و ضدتقلب.
12. تجربه کاربری: راهنمای درون‌بازی، آموزش شروع، جست‌وجو، رتبه‌بندی‌ها، تنظیمات و پشتیبانی.

## ترتیب اجرا
A. تکمیل هسته رقابتی: جام حذفی + دوستانه + تاریخچه و گزارش مسابقه.
B. تکمیل مدیریت تیم: آکادمی، رشد بازیکن، کادر فنی، درمان و قراردادها.
C. تکمیل اقتصاد: حقوق، درآمد بلیت، جوایز و کنترل ضدتقلب.
D. امکانات اجتماعی: اتحاد، پروفایل عمومی، کانال/روم، اعلان و روزنامه.
E. رویدادها، مأموریت‌ها، راهنمای درون‌بازی و ممیزی نهایی.

## اصول فنی و کیفیت
- منطق حساس (نتیجه مسابقه، کیف پول، نقل‌وانتقال، جایزه و ارتقا) فقط سمت سرور و در تراکنش اتمیک اجرا شود.
- تمام داده‌های کاربرمحور با RLS و کنترل مالکیت محافظت شوند.
- برای هر بخش تست واحد، تست سیاست دسترسی، تست مرورگر و سناریوی چندکاربره اضافه شود.
- هیچ‌گاه موفقیت تست یا انتشار را بدون اجرای واقعی اعلام نکنیم.
- قابلیت‌های مبهم ابتدا در مشخصات ثبت و با مالک محصول تعیین تکلیف شوند.

- Staff and youth academy: implemented on the active development branch. Clubs can hire/renew one coach and one doctor (five tiers, 180-day contract) and scout one available youth prospect at a time (age 16–18, position, overall and potential), then sign the prospect into the squad. Database writes are server-side RPCs with wallet locking, ownership checks, RLS read policies and transaction history.
- Explicit boundary: staff skill effects on training/treatment and automatic weekly salary deductions are not yet enabled; these require gameplay/economy integration and are not represented as working features in this phase.

- Staff effects and payroll are now wired: active coach tier increases training gains (tiers 1–2: +1, 3–4: +2, 5: +3 total skill points per session); active doctor tiers 1–5 discount treatment cost by 10% per tier (capped at 50%). Staff weekly wages are tier × 1,500 coins.
- Weekly payroll covers active player contracts plus active staff. Supabase pg_cron runs the global payroll processor weekly; the signed-in dashboard RPC is scoped to the caller's own club. Unpaid payroll is retained as debt and retried on later processing.

- Privileged club-management RPCs were moved behind `private`-schema SECURITY DEFINER implementations with thin SECURITY INVOKER public wrappers. The payroll client endpoint only resolves and processes the caller's own club; the all-club weekly processor remains private.

- Stadium match-day economy added: when a league fixture first becomes played/forfeit, the home club receives ticket revenue once, based on the lesser of supporters and stadium capacity. Default ticket price is 25 coins. Weekly venue upkeep is 250 coins per stadium level and is collected by the existing weekly payroll processor; unpaid upkeep is carried as maintenance debt.
