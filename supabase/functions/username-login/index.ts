import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PUBLIC_KEY = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
const admin = createClient(URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json", "Cache-Control": "no-store" };
const generic = "نام کاربری یا رمز عبور اشتباه است.";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
async function sha(value: string) { const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)); return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join(""); }
async function audit(userId: string | null, event: string, ipHash: string) { await admin.rpc("footballino_log_login_event", { p_user_id: userId, p_event_type: event, p_ip_hash: ipHash }); }
async function consume(key: string, limit: number) { const { data, error } = await admin.rpc("footballino_login_rate_limit", { p_key_hash: key, p_limit: limit, p_window_seconds: 900 }); if (error) throw error; return data as { allowed: boolean; retry_after?: number }; }
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  try {
    const body = await req.json();
    const username = String(body?.username ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "");
    const ip = (req.headers.get("x-real-ip") || req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown").trim().slice(0, 100);
    const ipHash = await sha("footballino-ip:" + SERVICE_KEY + ":" + ip);
    const ipKey = await sha("footballino-ip-limit:" + SERVICE_KEY + ":" + ip);
    const ipLimit = await consume(ipKey, 40);
    if (!ipLimit.allowed) { await audit(null, "login_blocked", ipHash); return json({ error: "RATE_LIMITED", retry_after: ipLimit.retry_after }, 429); }
    if (!/^[a-z0-9_]{3,24}$/.test(username) || password.length < 1 || password.length > 128) { await audit(null, "login_failed", ipHash); return json({ error: generic }, 401); }
    const usernameKey = await sha("footballino-user:" + SERVICE_KEY + ":" + username);
    const userLimit = await consume(usernameKey, 8);
    if (!userLimit.allowed) { await audit(null, "login_blocked", ipHash); return json({ error: "RATE_LIMITED", retry_after: userLimit.retry_after }, 429); }
    const { data: profile, error: profileError } = await admin.from("profiles").select("user_id,phone,account_status").eq("username", username).maybeSingle();
    if (profileError || !profile || profile.account_status !== "active" || !profile.phone) { await audit(null, "login_failed", ipHash); return json({ error: generic }, 401); }
    const { data: authUser, error: authUserError } = await admin.auth.admin.getUserById(profile.user_id);
    if (authUserError || !authUser.user) { await audit(null, "login_failed", ipHash); return json({ error: generic }, 401); }
    const email = authUser.user.email || "";
    const isNoSmsAccount = email.endsWith("@accounts.footballino.invalid");
    const client = createClient(URL, PUBLIC_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const credentials = isNoSmsAccount
      ? await client.auth.signInWithPassword({ email, password })
      : authUser.user.phone_confirmed_at && authUser.user.phone === profile.phone
        ? await client.auth.signInWithPassword({ phone: profile.phone, password })
        : { data: { session: null }, error: new Error("AUTH_FAILED") };
    if (credentials.error || !credentials.data.session) { await audit(null, "login_failed", ipHash); return json({ error: generic }, 401); }
    await admin.from("profiles").update({ last_login: new Date().toISOString() }).eq("user_id", profile.user_id);
    await audit(profile.user_id, "login_success", ipHash);
    await admin.rpc("footballino_clear_login_attempts", { p_key_hashes: [usernameKey, ipKey] });
    return json({ session: credentials.data.session });
  } catch (_error) { return json({ error: "SERVER_TEMPORARY_ERROR" }, 503); }
});
