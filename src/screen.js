import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { games, project, recordRun } from './runs.js';
import { act, entryURL, observe, staticGame, telemetry, validate } from './vision.js';

const { values } = parseArgs({ options: {
  game: { type: 'string' }, profile: { type: 'string' }, preset: { type: 'string' }, hybrid: { type: 'boolean' },
} });
if (values.preset !== undefined) {
  assert(/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(values.preset), 'Use a simple local preset name');
  assert(values.game === undefined && values.profile === undefined, 'Choose either a preset or explicit paths');
  const file = join(games, values.preset + '.json');
  const preset = JSON.parse(readFileSync(file, 'utf8'));
  for (const key of ['game', 'profile']) {
    assert(typeof preset[key] === 'string' && preset[key].trim(), 'Missing preset path ' + key);
    values[key] = resolve(dirname(file), preset[key]);
  }
}
assert(Boolean(values.game) === Boolean(values.profile), 'Pass both --game DIRECTORY and --profile FILE, or neither for the drill');
const folder = realpathSync(values.game ?? join(project, 'demo'));
const bytes = readFileSync(values.profile ?? join(folder, 'profile.json'));
const p = validate(JSON.parse(bytes));
const mode = values.hybrid ? 'hybrid' : 'screen';
await recordRun({ game: p.game, mode, settings: p, protect: [folder] }, async dir => {
  const browser = await chromium.launch();
  try {
    const context = await staticGame(browser, folder, p);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(entryURL(p.entry), { timeout: 15000 });
    const start = performance.now();
    const now = () => Math.round(performance.now() - start);
    const limit = p.seconds * 1000;
    const actions = [], evidence = ['first.png', 'last.png'];
    let frames = 0, frame, outcome = 'timeout', next = 0;
    do {
      frame = await observe(page, p);
      if (!frames++) writeFileSync(join(dir, 'first.png'), frame.png);
      if (now() > limit) break;
      if (frame.outcome) { outcome = frame.outcome; break; }
      if (frame.point && now() >= next) {
        const detectedMs = now();
        if (detectedMs + p.delayMs >= limit) {
          await wait(20);
          continue;
        }
        if (!actions.length) {
          writeFileSync(join(dir, 'cue.png'), frame.png);
          evidence.push('cue.png');
        }
        await wait(p.delayMs);
        if (now() >= limit) break;
        const sentMs = now();
        await act(page, p.action, frame.point);
        actions.push({ detectedMs, sentMs, ...frame.point });
        next = now() + p.cooldownMs;
      } else await wait(20);
    } while (now() < limit);
    writeFileSync(join(dir, 'last.png'), frame.png);
    assert(!errors.length, 'Game script error: ' + errors[0]);
    const metrics = { outcome, frames, elapsedMs: now(), actions };
    if (values.hybrid && outcome !== 'timeout') {
      metrics.telemetry = await telemetry(page, p.telemetryId);
      if (Object.hasOwn(metrics.telemetry, 'outcome')) {
        metrics.agreement = metrics.telemetry.outcome === outcome;
      }
    }
    const summary = 'One attempt · ' + outcome + ' · ' + actions.length + ' inputs · ' + frames +
      ' frames sampled · ' + metrics.elapsedMs + ' ms elapsed.';
    const body = ['# ' + p.game, '', summary, '', 'Input ' + p.action + ' · requested delay ' + p.delayMs + ' ms.',
      ...(metrics.agreement === undefined ? [] : ['', 'Screen and final telemetry ' + (metrics.agreement ? 'agree.' : 'DISAGREE. Review the markers.')]),
      '', 'Inspect the first and last sampled frames alongside the action times in report.json.'].join('\n');
    return { body, metrics, evidence, source: { revision: p.revision ?? 'unspecified by operator',
      profileSHA256: createHash('sha256').update(bytes).digest('hex'), chromium: browser.version() },
      limitations: ['Real clock. Capture, recognition and dispatch add latency. Inputs record attempts. The result depends on the configured colours. A timeout is inconclusive.'] };
  } finally { await browser.close(); }
});
