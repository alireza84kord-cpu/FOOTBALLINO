import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLIC_KEY = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
const admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const client = createClient(URL, PUBLIC_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
async function sha(value: string) { const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)); return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join(""); }
async function audit(userId: string | null, event: string, ipHash: string) { await admin.rpc("footballino_log_login_event", { p_user_id: userId, p_event_type: event, p_ip_hash: ipHash }); }
async function consume(key: string, limit: number) {
  const { data, error } = await admin.rpc("footballino_login_rate_limit", { p_key_hash: key, p_limit: limit, p_window_seconds: 900 });
  if (error) throw error;
  return data as { allowed: boolean; retry_after?: number };
}
function normalizePhone(value: string) {
  let phone = value.trim().replace(/[\s()\-]/g, "").replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  if (phone.startsWith("0098")) phone = "+98" + phone.slice(4);
  else if (phone.startsWith("98")) phone = "+" + phone;
  else if (/^09\d{9}$/.test(phone)) phone = "+98" + phone.slice(1);
  return phone;
}
function normalizeClub(value: string) {
  return value.trim().toLowerCase()
    .replace(/[يك]/g, c => c === "ي" ? "ی" : "ک")
    .replace(/[أإآ]/g, "ا").replace(/[ةۀ]/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ی")
    .replace(/[\s\u200c\u200d\p{P}\p{S}\p{N}]+/gu, "");
}
function editDistance(a: string, b: string) {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = prev[0]; prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return prev[b.length];
}
function tooSimilar(a: string, b: string) {
  if (!a || !b) return false;
  const max = Math.max(a.length, b.length);
  return a === b || (max >= 3 && 1 - editDistance(a, b) / max >= 0.72);
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  try {
    const body = await req.json();
    const username = String(body?.username ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "");
    const rawPhone = String(body?.phone ?? "");
    const phone = normalizePhone(rawPhone);
    const clubName = String(body?.club_name ?? "").trim().replace(/\s+/gu, " ");
    const ip = (req.headers.get("x-real-ip") || req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown").trim().slice(0, 100);
    const pepper = SERVICE_KEY;
    const ipKey = await sha("footballino-signup-ip:" + pepper + ":" + ip);
    const ipHash = await sha("footballino-signup-audit:" + pepper + ":" + ip);
    const ipLimit = await consume(ipKey, 20);
    if (!ipLimit.allowed) return json({ error: "RATE_LIMITED", retry_after: ipLimit.retry_after }, 429);

    if (/^(admin|administrator|support|root|system|footballino|moderator|help|api|null|undefined)$/.test(username))
      return json({ error: "RESERVED_USERNAME" }, 400);
    if (!/^[a-z0-9_]{3,24}$/.test(username))
      return json({ error: "INVALID_USERNAME" }, 400);
    if (!/^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{8,64}$/.test(password))
      return json({ error: "INVALID_PASSWORD" }, 400);
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) return json({ error: "INVALID_PHONE" }, 400);
    if ([...clubName].length < 3 || [...clubName].length > 32 || /[A-Za-z]/.test(clubName) ||
        !/[\p{Script=Arabic}]/u.test(clubName) || !/^[\p{Script=Arabic}\s\u200c\u200d۰-۹٠-٩]+$/u.test(clubName))
      return json({ error: "INVALID_CLUB_NAME" }, 400);
    if (/(کیر|کس|جنده|حرامزاده|مادر.?جنده|بی.?شعور|تخم.?سگ)/u.test(clubName))
      return json({ error: "INAPPROPRIATE_CLUB_NAME" }, 400);

    const usernameKey = await sha("footballino-signup-user:" + pepper + ":" + username);
    const phoneKey = await sha("footballino-signup-phone:" + pepper + ":" + phone);
    const [usernameLimit, phoneLimit] = await Promise.all([consume(usernameKey, 5), consume(phoneKey, 3)]);
    if (!usernameLimit.allowed || !phoneLimit.allowed) return json({ error: "RATE_LIMITED" }, 429);

    const [{ data: existingUser, error: usernameError }, { data: existingPhone, error: phoneError }] = await Promise.all([
      admin.from("profiles").select("user_id").eq("username", username).maybeSingle(),
      admin.from("profiles").select("user_id").eq("phone", phone).maybeSingle()
    ]);
    if (usernameError || phoneError) return json({ error: "SERVER_TEMPORARY_ERROR" }, 503);
    if (existingUser) return json({ error: "USERNAME_TAKEN" }, 409);
    if (existingPhone) return json({ error: "PHONE_TAKEN" }, 409);

    const normalized = normalizeClub(clubName);
    const { data: clubs, error: clubsError } = await admin.from("clubs").select("normalized_name").limit(10000);
    if (clubsError) return json({ error: "SERVER_TEMPORARY_ERROR" }, 503);
    if ((clubs || []).some(row => tooSimilar(normalized, String(row.normalized_name || ""))))
      return json({ error: "CLUB_NAME_TAKEN_OR_SIMILAR" }, 409);

    // Supabase Auth hashes passwords server-side. The synthetic internal email keeps the phone private
    // and unverified; no OTP/SMS is sent. Legacy phone-auth accounts remain supported by username-login.
    const email = username + "@accounts.footballino.invalid";
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { username, club_name: clubName, phone_number: phone }
    });
    if (createError || !created.user) {
      await audit(null, "signup_failed", ipHash);
      const message = createError?.message || "";
      if (/profiles_username|username.*duplicate|unique.*username/i.test(message)) return json({ error: "USERNAME_TAKEN" }, 409);
      if (/profiles_phone|phone.*duplicate|unique.*phone/i.test(message)) return json({ error: "PHONE_TAKEN" }, 409);
      if (/CLUB_NAME_TAKEN_OR_SIMILAR|clubs_normalized_name/i.test(message)) return json({ error: "CLUB_NAME_TAKEN_OR_SIMILAR" }, 409);
      if (/INAPPROPRIATE_CLUB_NAME/i.test(message)) return json({ error: "INAPPROPRIATE_CLUB_NAME" }, 400);
      if (/INVALID_CLUB_NAME/i.test(message)) return json({ error: "INVALID_CLUB_NAME" }, 400);
      return json({ error: "SIGNUP_FAILED" }, 400);
    }
    await audit(created.user.id, "signup_completed", ipHash);
    const { data: signedIn, error: signInError } = await client.auth.signInWithPassword({ email, password });
    if (signInError || !signedIn.session) return json({ error: "ACCOUNT_CREATED_LOGIN_AGAIN" }, 201);
    await admin.rpc("footballino_clear_login_attempts", { p_key_hashes: [ipKey, usernameKey, phoneKey] });
    return json({ session: signedIn.session, user_id: created.user.id }, 201);
  } catch (_error) {
    return json({ error: "SERVER_TEMPORARY_ERROR" }, 503);
  }
});
