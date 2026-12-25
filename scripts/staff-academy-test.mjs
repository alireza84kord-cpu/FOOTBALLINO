import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [html,js,academySql,effectsSql,payrollSql,wrapperSql]=await Promise.all([
 readFile(new URL('../index.html',import.meta.url),'utf8'),
 readFile(new URL('../cloud-game.js',import.meta.url),'utf8'),
 readFile(new URL('../supabase/migrations/20261226001000_footballino_staff_and_academy.sql',import.meta.url),'utf8'),
 readFile(new URL('../supabase/migrations/20261226010000_footballino_staff_effects_and_weekly_payroll.sql',import.meta.url),'utf8'),
 readFile(new URL('../supabase/migrations/20261226013000_footballino_payroll_summary_rpc.sql',import.meta.url),'utf8'),
 readFile(new URL('../supabase/migrations/20261226014000_footballino_private_rpc_wrappers.sql',import.meta.url),'utf8')
]);
for(const id of ['staffRole','staffTier','staffHireBtn','clubStaff','academyRole','academyScoutBtn','academyProspects','payrollSummary','weeklyPayroll','payrollDebt']) assert.match(html,new RegExp('id="'+id+'"'));
for(const table of ['club_staff','academy_trials']) assert.ok(js.includes("from('"+table+"')")&&academySql.includes('public.'+table),table+' must be loaded from database');
for(const rpc of ['footballino_hire_staff','footballino_scout_academy','footballino_sign_academy_prospect','footballino_settle_payroll']) assert.ok(js.includes(rpc)&&(academySql+effectsSql+payrollSql+wrapperSql).includes('function public.'+rpc),rpc+' must be wired');
assert.match(academySql,/enable row level security/);
assert.match(academySql,/club_staff_owner_read/);
assert.match(academySql,/academy_trials_owner_read/);
assert.ok(js.includes("supabase.rpc('footballino_settle_payroll')"),'payroll settles on dashboard load');
assert.ok(js.includes('renderPayroll()'),'payroll summary is rendered');
assert.ok(effectsSql.includes('pg_cron')&&effectsSql.includes('footballino-weekly-payroll'),'weekly payroll cron exists');
assert.ok(effectsSql.includes('weekly_wage')&&effectsSql.includes('v_coach_tier')&&effectsSql.includes('v_doctor_tier'),'staff payroll and gameplay effects exist');
assert.ok(effectsSql.includes('footballino_process_club_payroll')&&effectsSql.includes('auth.uid()'),'per-club payroll access must be scoped to caller');
assert.ok(payrollSql.includes('weekly_player_wages')&&payrollSql.includes('weekly_staff_wages'),'payroll RPC returns safe summary values');
assert.match(wrapperSql,/security invoker/);
console.log('Footballino staff, academy, bonuses and payroll checks passed.');

const economyMigration=await readFile(new URL('../supabase/migrations/20261226015000_footballino_stadium_matchday_economy.sql',import.meta.url),'utf8');
assert.ok(economyMigration.includes('footballino_credit_home_match_revenue'),'home match ticket revenue trigger exists');
assert.ok(economyMigration.includes('match_ticket_revenue'),'ticket income ledger reason exists');
assert.ok(economyMigration.includes('stadium_maintenance'),'weekly stadium upkeep ledger reason exists');
assert.ok(economyMigration.includes('footballino_calculate_ticket_revenue'),'attendance is capped by stadium capacity');
assert.ok(js.includes('stadiumMaintenanceDebt')&&html.includes('id="stadiumMaintenanceDebt"'),'maintenance debt appears in dashboard');
console.log('Stadium matchday economy checks passed.');
