import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
const page = await browser.newPage({viewport:{width:1365,height:900}});
const errors=[];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if(message.type()==='error') errors.push(message.text()); });
try {
  await page.goto('http://127.0.0.1:4173/', {waitUntil:'domcontentloaded',timeout:30000});
  await page.waitForTimeout(12000);
  assert.equal(await page.title(), 'فوتبالینو | مدیریت باشگاه');
  assert.equal(await page.locator('#pitch').count(), 1);
  assert.equal(await page.locator('#startBtn').count(), 1);
  assert.equal(await page.locator('#squadList').count(), 1);
  const canvasCount=await page.locator('#pitch3d').count();
  assert.equal(canvasCount, 1, `3D canvas should initialize in Chromium SwiftShader; canvasCount=${canvasCount}; errors=${errors.join(' | ')}`);
  assert.equal(await page.evaluate(() => window.FOOTBALLINO_3D_READY === true), true, '3D scene boot marker missing');
  assert.deepEqual(errors, [], 'Browser runtime errors detected');
  console.log('Footballino Chromium browser smoke test passed.');
} finally {
  await browser.close();
}
