# FOOTBALLINO

پروژهٔ مستقل مدیریت باشگاه فوتبال با رابط فارسی، موتور مسابقهٔ زنده و صحنهٔ سه‌بعدی مبتنی بر Three.js.

## اجرا
برای اجرای محلی، مخزن را دانلود کنید و یک وب‌سرور ایستا در ریشهٔ پروژه اجرا کنید؛ سپس `index.html` را باز کنید. اجرای مستقیم با `file://` برای بارگذاری ماژول‌ها و GLBها توصیه نمی‌شود.

## بخش‌های موجود
- مسابقه با ۲۲ بازیکن، ساعت مسابقه، مکث و تغییر سرعت
- کنترل تاکتیک، جابه‌جایی بازیکنان و تعیین پست تخصصی
- نمایش سه‌بعدی زمین، توپ، بازیکنان، دروازه‌ها و ورزشگاه
- تماشاگران رویه‌ای متحرک، واکنش رویدادهای مسابقه و مدل تشویق‌کنندهٔ افزوده‌شده
- تعداد هواداران، ظرفیت ورزشگاه و امتیاز میزبانی
- پیشرفت ورزشگاه از سطح ۱ تا ۹
- پنل مدیریت قیمت ورزشگاه‌ها با قیمت جداگانهٔ سکه و الماس
- فرمول پایهٔ قیمت بازیکن با ضرایب قابل تنظیم از پنل مدیریت
- تست‌های ایستا، تست منطق اقتصاد، تست مرورگر Chromium و بررسی نوع Edge Functionهای احراز هویت

## ورود و حساب کاربری
- ورود با نام کاربری و رمز عبور؛ بررسی رمز در Supabase Auth از طریق Edge Function سمت سرور و بدون افشای شمارهٔ موبایل
- ثبت‌نام دقیقاً با چهار فیلد به ترتیب نام باشگاه فارسی، نام کاربری انگلیسی، رمز انگلیسی/عدد انگلیسی و شماره موبایل؛ بدون پیامک یا OTP
- ساخت تراکنشی حساب فعال، پروفایل با شمارهٔ تأییدنشده، باشگاه با شناسهٔ دائمی، کیف پول و ۲۲ بازیکن اولیه
- نشست پایدار و قابل تمدید Supabase Auth، بررسی نشست از سرور، خروج و ابطال نشست محلی
- محدودیت تلاش ورود بر اساس IP و نام کاربری، پیام یکسان برای نام کاربری/رمز اشتباه، و ثبت رویدادهای امنیتی
- بازیابی رمز فقط توسط پشتیبانی؛ نشانی تماس از تنظیمات پنل مدیریت خوانده می‌شود
- فعال‌سازی امن مدیر اصلی پس از ثبت‌نام در `supabase/ADMIN_SETUP.md` توضیح داده شده است.

## پنل مدیریت اقتصاد
پس از فعال‌سازی نقش مدیر، فایل `admin.html` را باز کنید. قیمت سکه و الماس هر ۹ سطح ورزشگاه، پارامترهای قیمت‌گذاری بازیکنان و اطلاعات تماس پشتیبانی از این صفحه در پایگاه‌دادهٔ مشترک ذخیره می‌شوند. موجودی کیف پول در این صفحه فقط خواندنی است. جزئیات در `docs/ECONOMY.md` آمده است.

## لیگ آنلاین و هرم رقابت‌ها

صفحهٔ لیگ از مسیر `league.html` در دسترس است و اطلاعات جدول، برنامه، دسته‌ها و تاریخچه را از Supabase می‌خواند.

- هر گروه ۱۰ باشگاه دارد؛ قرعه‌کشی رفت‌وبرگشت ۹ دور و ۴۵ مسابقه تولید می‌کند؛ در هر دور ۵ مسابقه برگزار می‌شود.
- برنامه در روزهای شنبه تا پنجشنبه و ساعت محلی تهران بین ۱۴:۰۰ تا ۱۹:۵۹ تنظیم می‌شود؛ بعضی روزها دو دور و بعضی روزها یک دور دارند.
- ثبت نتیجهٔ دور بعد تا تکمیل همهٔ بازی‌های دور قبل مسدود است.
- جدول زنده با ترتیب امتیاز، تفاضل گل، رودررو و سپس کارت زرد محاسبه می‌شود.
- شروع فصل، ثبت نتایج مسابقه‌ها (با قفل ترتیب دورها) و بستن فصل فقط از طریق RPCهای امن مدیر انجام می‌شود؛ جدول نهایی و افتخارات فصل در پایگاه‌داده آرشیو می‌شوند.
- خروج باشگاه از لیگ، حضور آن در فصل جاری را حذف نمی‌کند؛ باشگاه پس از تکمیل فصل وارد فصل بعد نمی‌شود.
- مقصد صعود و سقوط بین گروه‌های پیکربندی‌شدهٔ طبقات مختلف توزیع می‌شود.

در دیتابیس فعلی، لیگ برتر و فصل اول ساخته شده‌اند. تولید برنامه به حضور ۱۰ باشگاه در گروه و اجرای فرمان مدیر نیاز دارد. مدیر می‌تواند از خود صفحهٔ لیگ گروه‌ها و طبقات پایین‌تر را تعریف کند؛ هر گروه ظرفیت ۱۰ تیم دارد و سهمیه‌های صعود و سقوط جداگانه تنظیم می‌شوند. تعداد و نام گروه‌ها به‌صورت پیش‌فرض حدس زده نشده است.

## دارایی‌های سه‌بعدی
دارایی‌های دانلودشده و مجوزها در `assets/3d/DOWNLOADED_ASSETS.md` و `assets/3d/THIRD_PARTY_ASSETS.md` ثبت شده‌اند. بستهٔ زمین و امکانات باشگاه ۷۲ مدل CC0 دارد؛ مدل‌های بازیکن و ورزشگاه نیز در پوشهٔ دارایی‌ها قرار دارند.

## محدودیت‌های فعلی — شفاف و مهم
- backend مشترک Supabase، حساب‌های کاربری، نقش مدیر سمت سرور، کیف پول و بازار بازیکنان پیاده‌سازی شده‌اند؛ پرداخت پول واقعی و اتصال درگاه بانکی هنوز پیاده‌سازی نشده است.
- قیمت ورزشگاه‌ها و فرمول قیمت بازیکنان از پنل مدیر در پایگاه‌داده ذخیره می‌شوند؛ موجودی کیف پول از مرورگر قابل ویرایش نیست.
- Supabase Auth رمزهای جدید را با bcrypt و salt تصادفی هش می‌کند؛ رمز خام ذخیره نمی‌شود. سرویس Auth مدیریت‌شده امکان انتخاب Argon2id برای رمزهای جدید را در این پروژه ارائه نمی‌دهد.
- این نسخه یک SPA ایستا است و توکن نشست را در فضای ذخیره‌سازی مدیریت‌شدهٔ Supabase JS مرورگر نگه می‌دارد، نه کوکی HttpOnly؛ برای الزام کوکی HttpOnly باید یک BFF/SSR و عبور همهٔ درخواست‌های حساس از سرور مستقر شود.
- شماره موبایل هنگام ثبت‌نام پیامک نمی‌شود و `phone_verified=false` باقی می‌ماند؛ شماره در پروفایل یکتا و از سمت کاربر غیرقابل‌ویرایش است. نشانی پشتیبانی را مدیر از پنل ثبت می‌کند.
- ۹ سطح ورزشگاه اکنون ۹ ظاهر مستقل دارند: ۷ مدل GLB و ۲ ورزشگاه اختصاصی رویه‌ای؛ سطح ۸ از مدل معماری سنگین‌تر استفاده می‌کند و باید روی گوشی‌های ضعیف از نظر حافظه و FPS بررسی شود.
- بازیکنان زنده از GLBهای ریگ‌شده استفاده می‌کنند. مدل‌های استاتیک CC0 بازیکن، مربی، پزشک و داور نیز در کتابخانه هستند. لودر FBX و نگاشت ۲۱ حرکت اختصاصی فوتبال به رویدادهای مسابقه در شاخهٔ توسعه اضافه شده‌اند؛ فایل‌های FBX هنوز باید در مسیر مستندشده قرار گیرند و retarget روی هر دو ریگ میزبان/میهمان و دستگاه واقعی اعتبارسنجی شود. جزئیات در `assets/3d/mocap/README.md` است.
- تماشاگران عمدتاً رویه‌ای هستند و مدل ایستای تشویق‌کننده به‌عنوان جزئیات نزدیک افزوده شده است.
- تست Chromium در CI وجود دارد؛ تست روی گوشی واقعی Android، عملکرد حرارتی و FPS دستگاه‌های ضعیف هنوز باید انجام شود.
- تمرین و درمان پایه از طریق RPC امن سرور انجام می‌شوند؛ سامانه کامل مصدومیت‌های مسابقه، تقویم پزشکی، برنامه تمرینی چندروزه و پیشرفت بلندمدت هنوز نیاز به توسعه دارد.

## تست‌ها
در GitHub Actions اجرا می‌شوند:
- بررسی نحو JavaScript و اتصال DOM
- اعتبارسنجی سربرگ GLBها و دارایی‌های بسته‌شده
- تست واحد منطق اقتصاد و خرید ورزشگاه
- تست مرورگر Chromium برای ورود و ماندگاری نشست، ثبت‌نام چهار‌فیلدی بدون پیامک، بازیابی پشتیبانی، خروج و پاک‌شدن نشست، صحنهٔ سه‌بعدی، فهرست ۲۲ بازیکن، کیف پول، بازار، تمرین، درمان، ریکاوری و قیمت‌گذاری پنل


## Transfer market and player contracts

- Public active player listings with instant purchase or negotiated offers.
- Buyers can send offers in the listing currency and propose weekly wage and a 30–730 day contract.
- Sellers can accept or reject incoming offers; buyers can withdraw pending offers.
- Offer acceptance is a single database transaction: it locks the offer/listing, validates ownership and funds, transfers the player, settles both wallets, records the ledger entries, closes competing offers and activates the agreed player contract.
- Offers expire after 72 hours; expired offers are displayed as expired and stale offers are closed before a replacement bid from the same club.
- Player contracts store weekly wage, signing date and expiry; clubs can renew/update contract terms.
- New players and player transfers receive a default 180-day contract. Weekly wage is currently recorded as a contract term; automatic weekly payroll is not yet enabled.
- New tables have RLS enabled; offer records are readable only by buyer/seller clubs and contracts only by the owning club. Mutations use authenticated server-side RPC functions.


## Knockout cup

- A dedicated cup page is available at `cup.html` and linked from the main club dashboard and league hub.
- Admins can create a cup; all active clubs are entered automatically.
- The bracket expands to the next power of two; unpaired clubs receive a first-round bye and are advanced into the next bracket slot.
- Admins record results; tied matches require a non-tied penalty shootout score.
- Winners advance to the next round; the final winner is stored as the cup champion.
- Cup, entry and fixture tables have RLS enabled and are read-only to authenticated clients. Mutations are guarded by admin-only SECURITY DEFINER RPCs.
- A live cup was not seeded in the test database because it currently has no active clubs. End-to-end result progression needs a multi-club test dataset.
