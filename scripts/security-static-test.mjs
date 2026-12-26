import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
const [admin, guard, client, engine, apk] = await Promise.all([
  read('supabase/functions/footballino-admin/index.ts'),
  read('auth-guard.js'),
  read('supabase-client.js'),
  read('supabase/functions/footballino-match-engine/index.ts'),
  read('.github/workflows/android-apk.yml')
]);

assert.match(admin, /callerClient\.auth\.getUser\(token\)/, 'admin endpoint must validate the bearer token server-side');
assert.match(admin, /caller\.app_metadata\?\.role\s*!==\s*"admin"/, 'admin endpoint must require server-controlled app_metadata role');
assert.match(admin, /SUPPORT_ACCOUNT_REQUIRED/, 'admin endpoint must require the support account');
assert.match(guard, /user\.app_metadata\?\.role\s*===\s*'admin'/, 'admin UI must check server-controlled role');
assert.match(guard, /username.*support/i, 'admin UI must be restricted to support username');
assert.match(client, /SUPABASE_PUBLISHABLE_KEY/, 'browser must use a publishable key');
assert.doesNotMatch(client, /SERVICE_ROLE|SECRET_KEY/i, 'service role/secret key must never be shipped to browser');
assert.match(engine, /caller\.auth\.getUser\(\)/, 'match engine must validate user bearer token because gateway JWT verification is disabled');
assert.match(engine, /footballino_validate_match_cron_secret/, 'cron execution must validate its server secret');
assert.doesNotMatch(apk, /push:\s*\n\s*branches:/, 'test APK publishing must not run automatically on every push');
assert.match(apk, /workflow_dispatch:/, 'test APK publishing must be manually triggered');
console.log('Footballino security static checks passed.');
