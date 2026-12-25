import fs from 'node:fs';
import assert from 'node:assert/strict';

const source = fs.readFileSync(new URL('../match3d.js', import.meta.url), 'utf8');
assert.match(source, /from ['"]https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/examples\/jsm\/loaders\/FBXLoader\.js['"]/);
const manifestBlock = source.match(/const externalMotionFiles=\[([\s\S]*?)\n  \];/);
assert.ok(manifestBlock, '21-clip FBX manifest must exist');
const entries = [...manifestBlock[1].matchAll(/name:'([^']+)',path:'([^']+\.fbx)',kind:'([^']+)'/g)];
assert.equal(entries.length, 21, 'manifest must contain exactly 21 FBX clips');
assert.equal(new Set(entries.map(([, name]) => name)).size, 21, 'clip names must be unique');
assert.equal(new Set(entries.map(([, , path]) => path)).size, 21, 'FBX paths must be unique');
for (const [, , path] of entries) {
  assert.ok(path.startsWith('assets/3d/mocap/Rokoko_Default/'), `unexpected mocap path: ${path}`);
}
for (const event of ['mocap_dribble', 'mocap_power_kick', 'mocap_goal_celebration', 'mocap_goalkeeper_save', 'mocap_defending', 'mocap_yellow_card', 'mocap_yellow_red_card']) {
  assert.ok(source.includes(event), `missing event mapping: ${event}`);
}
assert.match(source, /expectedRetargets:externalMotionFiles\.length\*2/);
assert.match(source, /retargetedRigs===externalMotionFiles\.length\*2/);
assert.match(source, /FOOTBALLINO_MOCAP_ERRORS/);
console.log('Footballino mocap manifest checks passed: 21 unique FBX clips, event mappings, two-rig retarget diagnostics.');
