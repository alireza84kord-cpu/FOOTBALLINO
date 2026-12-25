import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [html,js,sql,effectsSql,financeSql]=await Promise.all([
 readFile(new URL('../index.html',import.meta.url),'utf8'),
 readFile(new URL('../cloud-game.js',import.meta.url),'utf8'),
 readFile(new URL('../supabase/migrations/20261226001000_footballino_staff_and_academy.sql',import.meta.url),'utf8'),\n readFile(new URL('../supabase/migrations/20261226010000_footballino_staff_effects_and_weekly_payroll.sql',import.meta.url),'utf8')
]);
for(const id of ['staffRole','staffTier','staffHireBtn','clubStaff','academyRole','academyScoutBtn','academyProspects']) assert.match(html,new RegExp('id="'+id+'"'));
for(const table of ['club_staff','academy_trials']) assert.ok(js.includes("from('"+table+"')")&&sql.includes('public.'+table),table+' must be loaded from the database');
for(const rpc of ['footballino_hire_staff','footballino_scout_academy','footballino_sign_academy_prospect','footballino_settle_payroll']) assert.ok(js.includes(rpc)&&(sql+'\\n'+financeSql).includes('function public.'+rpc),rpc+' must be wired');
assert.match(sql,/enable row level security/);
assert.match(sql,/club_staff_owner_read/);
assert.match(sql,/academy_trials_owner_read/);
assert.match(sql,/revoke all on function public\.footballino_hire_staff/);
assert.match(sql,/for update/);
assert.ok(js.includes("supabase.rpc('footballino_settle_payroll')"),'payroll settles on dashboard load');
assert.ok(js.includes('renderPayroll()'),'payroll summary is rendered');
assert.ok(sql.includes('pg_cron')&&sql.includes('footballino-weekly-payroll'),'weekly payroll cron exists');
assert.ok(sql.includes('weekly_wage')&&sql.includes('v_coach_tier')&&sql.includes('v_doctor_tier'),'staff payroll and gameplay effects exist');
console.log('Footballino staff, academy and payroll checks passed.');
