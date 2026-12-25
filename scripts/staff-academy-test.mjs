import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [html,js,sql]=await Promise.all([
 readFile(new URL('../index.html',import.meta.url),'utf8'),
 readFile(new URL('../cloud-game.js',import.meta.url),'utf8'),
 readFile(new URL('../supabase/migrations/20261226001000_footballino_staff_and_academy.sql',import.meta.url),'utf8')
]);
for(const id of ['staffRole','staffTier','staffHireBtn','clubStaff','academyRole','academyScoutBtn','academyProspects']) assert.match(html,new RegExp('id="'+id+'"'));
for(const table of ['club_staff','academy_trials']) assert.ok(js.includes("from('"+table+"')")&&sql.includes('public.'+table),table+' must be loaded from the database');
for(const rpc of ['footballino_hire_staff','footballino_scout_academy','footballino_sign_academy_prospect']) assert.ok(js.includes(rpc)&&sql.includes('function public.'+rpc),rpc+' must be wired');
assert.match(sql,/enable row level security/);
assert.match(sql,/club_staff_owner_read/);
assert.match(sql,/academy_trials_owner_read/);
assert.match(sql,/revoke all on function public\.footballino_hire_staff/);
assert.match(sql,/for update/);
console.log('Footballino staff and academy checks passed.');
