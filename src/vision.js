import assert from 'node:assert/strict';
import { readFile, realpath } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { PNG } from 'pngjs';

const origin = 'http://game.localhost';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

export function entryURL(entry) {
  const url = new URL(entry, origin);
  assert(url.origin === origin && !url.username && !url.password, 'Use a relative static game entry');
  return url.href;
}

// Supply static assets directly. The game gets a fresh browser profile, no
// live server, no desktop keys and no file-write endpoint.
export async function staticGame(browser, folder, { width, height }) {
  const root = await realpath(folder);
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', acceptDownloads: false });
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', async route => {
    try {
      const request = route.request();
      const url = new URL(request.url());
      const parts = decodeURIComponent(url.pathname).split('/');
      if (request.method() !== 'GET' || url.origin !== origin || parts.some(p => p.startsWith('.') || p.includes('\\'))) return route.abort();
      const file = await realpath(join(root, ...parts));
      if (!file.startsWith(root + sep) || file.split(sep).some(p => p.startsWith('.'))) return route.abort();
      return route.fulfill({ body: await readFile(file), contentType: types[extname(file)] ?? 'application/octet-stream' });
    } catch {
      return route.abort();
    }
  });
  return context;
}

export function integer(n, low, high, name) {
  assert(Number.isSafeInteger(n) && n >= low && n <= high, name + ' must be an integer from ' + low + ' to ' + high);
  return n;
}

export function delays(input = '150,300,450,600') {
  const values = input.split(',').map(n => integer(n.trim() ? Number(n) : NaN, 0, 3000, 'delay (ms)'));
  assert(values.length <= 10 && new Set(values).size === values.length, 'Use up to ten different delays');
  return values;
}

export function validate(p) {
  assert(/^[a-z0-9-]{1,64}$/.test(p.game ?? ''), 'Use a short lowercase game name');
  assert(typeof p.entry === 'string' && p.entry);
  entryURL(p.entry);
  integer(p.width, 100, 2560, 'width');
  integer(p.height, 100, 1440, 'height');
  integer(p.seconds, 1, 120, 'seconds');
  integer(p.delayMs, 0, 3000, 'delayMs');
  integer(p.cooldownMs, 50, 5000, 'cooldownMs');
  assert(/^(click|Space|Enter|Arrow(Left|Right|Up|Down)|[a-z0-9])$/.test(p.action), 'Choose click or one game key');
  for (const marker of [p.cue, p.success, p.failure]) {
    assert(/^#[0-9a-f]{6}$/i.test(marker?.color), 'Specify cue, success and failure RGB colours');
    integer(marker.minPixels, 1, p.width * p.height, 'minPixels');
    integer(marker.tolerance ?? 0, 0, 64, 'tolerance');
    const [x, y, w, h] = marker.region ?? [0, 0, p.width, p.height];
    integer(x, 0, p.width - 1, 'x');
    integer(y, 0, p.height - 1, 'y');
    integer(w, 1, p.width - x, 'region width');
    integer(h, 1, p.height - y, 'region height');
  }
  return p;
}

export function detect({ width, height, data }, marker) {
  const [red, green, blue] = marker.color.slice(1).match(/../g).map(x => parseInt(x, 16));
  const t = marker.tolerance ?? 0;
  const [x, y, w, h] = marker.region ?? [0, 0, width, height];
  let count = 0, sx = 0, sy = 0;
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) {
      const k = (j * width + i) * 4;
      if (Math.abs(data[k] - red) > t || Math.abs(data[k+1] - green) > t || Math.abs(data[k+2] - blue) > t) continue;
      count++;
      sx += i;
      sy += j;
    }
  }
  return count >= marker.minPixels ? { x: Math.round(sx / count), y: Math.round(sy / count), count } : null;
}

export async function observe(page, p) {
  const png = await page.screenshot({ timeout: 5000 });
  const frame = PNG.sync.read(png);
  const hit = detect(frame, p.success);
  const miss = detect(frame, p.failure);
  assert(!(hit && miss), 'Both result colours visible. Narrow the marker regions.');
  return { png, point: detect(frame, p.cue), outcome: hit ? 'hit' : miss ? 'miss' : null };
}

export async function act(page, action, point) {
  if (action === 'click') await page.mouse.click(point.x, point.y);
  else await page.keyboard.press(action);
}

// Called only after the visual decision loop ends.
export async function telemetry(page, id) {
  assert(/^[a-zA-Z][\w-]*$/.test(id ?? ''), 'Hybrid needs telemetryId');
  const raw = await page.locator('#' + id).textContent({ timeout: 2000 });
  assert(raw && raw.length <= 65536, 'Missing or excessive end telemetry');
  return JSON.parse(raw);
}
