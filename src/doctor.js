import { accessSync, constants } from 'node:fs';
import { chromium } from 'playwright';
import { data, games, prepareData, runs } from './runs.js';

function check(ok, label, fix) {
  console.log((ok ? 'OK   ' : 'FIX  ') + label + (ok ? '' : ' — ' + fix));
  if (!ok) process.exitCode = 1;
}
check(Number(process.versions.node.split('.')[0]) >= 22, 'Node ' + process.version, 'install Node 22 or later');
prepareData();
console.log('Back up ' + data + ' separately from the code.');
for (const dir of [runs, games]) {
  let writable = true;
  try { accessSync(dir, constants.W_OK); } catch { writable = false; }
  check(writable, dir, 'choose a writable Z13_DATA_DIR outside the checkout');
}
try {
  const browser = await chromium.launch();
  console.log('OK   Headless Chromium ' + browser.version());
  await browser.close();
} catch {
  check(false, 'Headless Chromium launch', 'run npm run setup and check browser permissions or Linux system dependencies. Engine mode works without a browser.');
}
console.log('Start with npm run demo -- --mode engine');
