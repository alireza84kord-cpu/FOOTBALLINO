# فعال‌سازی مدیر اصلی FOOTBALLINO

هیچ‌وقت حساب اول یا هر حساب عمومی را خودکار مدیر نکن؛ نقش مدیر فقط از `app_metadata` سمت سرور خوانده می‌شود و کاربر نمی‌تواند آن را از مرورگر تغییر دهد.

1. ابتدا از `auth.html` با نام کاربری، رمز عبور و شماره موبایل ثبت‌نام کن و کد پیامکی را تأیید کن.
2. در Supabase Dashboard پروژهٔ `xunqpvhrpsfovfhhrotr` به SQL Editor برو.
3. شمارهٔ تأییدشدهٔ خودت را با کد کشور پیدا کن:

```sql
select id, phone
from auth.users
where phone = '+989XXXXXXXXX';
```

4. شناسهٔ حساب خودت را در دستور زیر قرار بده و اجرا کن:

```sql
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) ||
  jsonb_build_object('role', 'admin')
where id = 'USER-UUID-FROM-STEP-3';
```

5. از فوتبالینو خارج شو و دوباره با پیامک وارد شو تا JWT جدید نقش مدیر را دریافت کند. سپس `admin.html` و لینک پنل مدیریت باز می‌شوند.

برای لغو نقش مدیر:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'role'
where id = 'USER-UUID-FROM-STEP-3';
```

هرگز `service_role` key یا کلید محرمانهٔ SMS را داخل فایل‌های frontend یا GitHub قرار نده.
