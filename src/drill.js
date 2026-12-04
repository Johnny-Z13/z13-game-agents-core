import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { score } from '../demo/rules.js';
import { project, recordRun } from './runs.js';
import { act, delays, entryURL, observe, staticGame, telemetry, validate } from './vision.js';

const folder = join(project, 'demo');
const p = validate(JSON.parse(readFileSync(join(folder, 'profile.json'))));
const { values } = parseArgs({ options: { mode: { type: 'string' }, delays: { type: 'string' } } });
const modes = values.mode && values.mode !== 'all' ? [values.mode] : ['engine', 'screen', 'hybrid'];
const settings = { windows: [600, 400, 250, 150], delays: delays(values.delays), clock: 'controlled' };
const hash = createHash('sha256');
for (const name of ['index.html', 'rules.js', 'profile.json']) hash.update(readFileSync(join(folder, name)));
const source = { sha256: hash.digest('hex') };

async function visual(context, mode, round, windowMs, delayMs, dir, evidence) {
  const page = await context.newPage();
  try {
    await page.clock.install({ time: new Date(0) });
    await page.clock.pauseAt(new Date(10000));
    await page.goto(entryURL('index.html?window=' + windowMs + '&round=' + round));
    const before = await observe(page, p);
    assert(before.point && !before.outcome, 'Expected a visible cue');
    await page.clock.runFor(delayMs);
    await act(page, p.action, before.point);
    const after = await observe(page, p);
    assert(after.outcome, 'No visible result');
    if (!evidence.length || !evidence.includes(after.outcome + '.png')) {
      for (const [name, bytes] of [['cue-' + after.outcome, before.png], [after.outcome, after.png]]) {
        writeFileSync(join(dir, name + '.png'), bytes);
        evidence.push(name + '.png');
      }
    }
    const result = { outcome: after.outcome, point: before.point };
    if (mode === 'hybrid') {
      result.telemetry = await telemetry(page, p.telemetryId);
      assert.equal(result.outcome, result.telemetry.outcome, 'Screen and game disagree');
    }
    return result;
  } finally { await page.close(); }
}

for (const mode of modes) {
  assert(['engine', 'screen', 'hybrid'].includes(mode), 'Use engine, screen, hybrid or all');
  await recordRun({ game: p.game, mode, settings }, async dir => {
    const evidence = [], trials = [];
    const browser = mode === 'engine' ? null : await chromium.launch();
    try {
      const context = browser && await staticGame(browser, folder, p);
      for (const windowMs of settings.windows) {
        for (const delayMs of settings.delays) {
          const result = context ? await visual(context, mode, trials.length, windowMs, delayMs, dir, evidence)
            : { outcome: score(windowMs, delayMs, true) };
          assert.equal(result.outcome, score(windowMs, delayMs, true), 'Drill differs from the expected deadline');
          trials.push({ windowMs, delayMs, ...result });
        }
      }
      const lines = ['# Reaction drill', '', mode + ' · ' + trials.filter(t => t.outcome === 'hit').length +
        '/' + trials.length + ' hits. Each cell is one attempt. A response exactly on the deadline misses.',
        '', '| Window | ' + settings.delays.map(d => d + ' ms delay').join(' | ') + ' |',
        '|---|' + '---|'.repeat(settings.delays.length)];
      for (const w of settings.windows) lines.push('| ' + w + ' ms | ' +
        trials.filter(t => t.windowMs === w).map(t => t.outcome).join(' | ') + ' |');
      if (mode === 'hybrid') lines.push('', 'Every visible result matched the game’s separate end record.');
      return { body: lines.join('\n'), metrics: { trials }, evidence, source: { ...source, chromium: browser?.version() },
        limitations: ['Controlled clock and a stationary cue. This checks the harness. Delays are prescribed, with no measurement of human or device latency.'] };
    } finally { await browser?.close(); }
  });
}
