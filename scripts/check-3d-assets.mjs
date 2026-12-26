#!/usr/bin/env node
/**
 * Static integrity check for assets referenced by the live Three.js match renderer.
 * Run from the repository root: node scripts/check-3d-assets.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, basename } from 'node:path';

const root = process.cwd();
const rendererPath = resolve(root, 'match3d.js');
const manifestPath = resolve(root, 'assets/3d/mocap/UE5_MANIFEST.json');
const readyPath = resolve(root, 'assets/3d/mocap/source/UE5/READY.json');
const errors = [];
const checked = new Set();

function readJson(path, label) {
  try { return JSON.parse(readFileSync(path, 'utf8')); }
  catch (error) {
    errors.push(`${label}: cannot read/parse ${path}: ${error.message}`);
    return null;
  }
}
function checkAsset(relativePath, source) {
  const normalized = relativePath.replace(/^\.\//, '');
  if (checked.has(normalized)) return;
  checked.add(normalized);
  if (!existsSync(resolve(root, normalized))) errors.push(`${source}: missing asset ${normalized}`);
}

if (!existsSync(rendererPath)) {
  errors.push('Missing match3d.js');
} else {
  const source = readFileSync(rendererPath, 'utf8');
  const staticPaths = [...source.matchAll(/['"](assets\/3d\/[^'"]+)['"]/g)].map(match => match[1]);
  for (const path of staticPaths) checkAsset(path, 'match3d.js');

  const manifest = readJson(manifestPath, 'UE5 manifest');
  const ready = readJson(readyPath, 'UE5 ready marker');
  if (manifest) {
    if (!Array.isArray(manifest.clips)) errors.push('UE5 manifest: clips must be an array');
    else {
      if (manifest.clips.length !== 21) errors.push(`UE5 manifest: expected 21 clips, found ${manifest.clips.length}`);
      for (const clip of manifest.clips) {
        if (!clip?.file) { errors.push('UE5 manifest: clip entry has no file path'); continue; }
        checkAsset(`assets/3d/mocap/source/UE5/${basename(clip.file)}`, 'UE5 manifest');
      }
    }
  }
  if (ready) {
    if (ready.ready !== true || ready.assets_available !== true) errors.push('UE5 READY marker must declare ready=true and assets_available=true');
    if (Number(ready.clip_count) !== 21) errors.push(`UE5 READY marker: expected clip_count 21, found ${ready.clip_count}`);
  }
}

if (errors.length) {
  console.error('Footballino 3D asset integrity: FAILED');
  for (const error of errors) console.error(` - ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Footballino 3D asset integrity: PASS (${checked.size} unique renderer assets + 21 mocap clips + READY marker)`);
}
