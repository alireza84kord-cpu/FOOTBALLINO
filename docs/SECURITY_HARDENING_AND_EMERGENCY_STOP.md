# Footballino security hardening and emergency shutdown

## Current verified baseline
- Supabase project: FOOTBALLINO (project ref xunqpvhrpsfovfhhrotr).
- Browser client contains a publishable key only. Never place service-role/secret keys in web assets, APK assets, GitHub Actions logs, or downloadable artifacts.
- The admin Edge Function checks the authenticated user, the server-controlled app_metadata role, and the support username. Keep all three checks server-side; UI hiding is not authorization.
- The match engine has verify_jwt=false at the gateway, but its handler explicitly validates the bearer token with auth.getUser(); its cron path validates a separate server secret. Keep this explicit validation and rotate the cron secret if exposed.
- Existing SQL security tests cover selected wallet/profile restrictions; they are not a complete penetration test.

## Critical remediation from live Supabase security scan
The current Supabase security scan reports:
1. Leaked-password protection is disabled.
2. 44 SECURITY DEFINER functions in the exposed public schema are executable by authenticated users. Review every function body and revoke EXECUTE from PUBLIC/anon/authenticated unless it is intentionally callable. For callable functions, require auth.uid() ownership or a server-controlled app_metadata admin role inside the function. Do not blindly revoke all 44: some public RPCs are required by gameplay.
3. Five RLS-enabled tables have no policies: footballino_community_roles, game_admin_audit, global_public_warnings, league_ai_replacements, public_group_moderators. Confirm they are intentionally service-role-only; revoke table privileges from anon/authenticated explicitly where appropriate.
4. Run Supabase security advisors after each migration and verify with negative tests using anon and ordinary authenticated sessions.

## Required security controls before inviting 20 testers
- Enable leaked-password protection and strong password policy in Supabase Auth settings.
- Enable MFA for the support/admin account; use a unique long password and never share its credentials.
- Review every RLS policy and every SECURITY DEFINER function for IDOR/BOLA, privilege escalation, unsafe search_path, dynamic SQL, and missing ownership checks.
- Keep service-role and cron secrets only in Supabase secrets. Rotate any secret ever pasted into chat, screenshots, shell history, or a public repository.
- Apply per-IP and per-account rate limits to login, signup, password recovery, chat posting, media upload, and expensive game RPCs. Add CAPTCHA/anti-bot protection to public signup if abuse appears.
- Validate file MIME type, file size, ownership, and storage path on the server; prevent executable uploads; use private buckets and signed URLs for private content.
- Add audit logs for admin changes, wallet changes, moderation, league overrides, and session revocation.
- Make economy and match outcomes server-authoritative; clients must never write wallet balances, match scores, league placement, or admin roles directly.
- Restrict CORS to the production/test origins actually used; do not treat CORS as authentication.
- Pin dependencies and review automated dependency/security alerts.
- Back up the database and test restoration before the first public test.
- Run automated tests plus manual authorization tests with two ordinary accounts, one support account, and an unauthenticated client.

## Emergency stop for a distributed test APK
An APK already installed on a device cannot be remotely erased or reliably disabled while offline. The server can, however, reject its requests:
1. Pause the FOOTBALLINO Supabase project from the Supabase Dashboard (Project Settings/General or project actions). This is the hard stop: login, gameplay, chat, and all server-backed features become unavailable. Restore/resume the project to reopen access.
2. For a less drastic stop, deploy a server-enforced maintenance/allowlist gate across every Edge Function and sensitive database RPC. A client-side banner or JavaScript flag alone is bypassable and is not a security control.
3. Disable further APK distribution by keeping the Android release workflow manual-only; revoke or replace the published GitHub prerelease asset if needed.
4. To block a compromised account rather than all testers, ban the account and revoke its sessions/tokens; do not rely only on hiding the account in the UI.

## APK distribution status
The Android workflow currently builds a debug APK and publishes it as a prerelease on pushes to main. Debug signing is not a production signing process. This branch changes new APK publishing to manual workflow dispatch only. Existing published APKs are not remotely removed by this change.

## Release gate
Do not call the game secure or invite 20 testers until the function review, Auth settings, RLS/function negative tests, backup/restore test, and Android runtime tests are complete. No system can be guaranteed "unhackable"; this plan reduces attack surface and adds containment.
