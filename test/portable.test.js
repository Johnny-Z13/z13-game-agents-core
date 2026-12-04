import test from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';
import { project } from '../src/runs.js';
import { delays, detect, entryURL, validate } from '../src/vision.js';
import { score, target } from '../demo/rules.js';

const profile = JSON.parse(readFileSync(join(project, 'demo/profile.json')));
test('a response on the closing edge misses and the drill varies aim', () => {
  assert.equal(score(250, 249, true), 'hit');
  assert.equal(score(250, 250, true), 'miss');
  assert.equal(score(250, 1, false), 'miss');
  assert.notDeepEqual(target(1), target(2));
});

test('pixel centroid respects area, tolerance and region', () => {
  const frame = new PNG({ width: 4, height: 2 });
  for (const i of [0, 5, 7]) frame.data.set([255, 203, 66, 255], i * 4);
  const marker = { color: '#ffcc42', minPixels: 2, region: [0, 1, 4, 1] };
  assert.equal(detect(frame, marker), null);
  marker.tolerance = 1;
  assert.deepEqual(detect(frame, marker), { x: 2, y: 1, count: 2 });
  assert.equal(detect(frame, { ...marker, minPixels: 3 }), null);
});

test('reject unbounded input, unsafe navigation and ambiguous settings', () => {
  validate(profile);
  validate({ ...profile, action: 'Space' });
  for (const change of [{ seconds: Infinity }, { action: 'Meta+Q' }, { delayMs: -1 },
    { cue: { ...profile.cue, region: [601, 0, 40, 1] } }]) assert.throws(() => validate({ ...profile, ...change }));
  for (const url of ['file:///tmp/game', '//example.org/', 'https://example.org']) assert.throws(() => entryURL(url));
  for (const input of ['-1', '', '1,', '1,1', '3001', 'NaN']) assert.throws(() => delays(input));
  assert.deepEqual(delays('0,300'), [0, 300]);
});

async function isolated(t) {
  const tmp = mkdtempSync(join(tmpdir(), 'z13-report-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const code = join(tmp, 'checkout');
  mkdirSync(join(code, 'src'), { recursive: true });
  cpSync(join(project, 'src/runs.js'), join(code, 'src/runs.js'));
  writeFileSync(join(code, 'package.json'), JSON.stringify({ version: 'fixture', type: 'module' }));
  const previous = process.env.Z13_DATA_DIR;
  const url = pathToFileURL(join(code, 'src/runs.js')).href;
  try {
    process.env.Z13_DATA_DIR = join(code, 'personal');
    await assert.rejects(import(url + '?inside'), /outside/);
    process.env.Z13_DATA_DIR = 'relative';
    await assert.rejects(import(url + '?relative'), /absolute/);
    process.env.Z13_DATA_DIR = join(tmp, 'personal');
    return { tmp, ...await import(url) };
  } finally {
    if (previous === undefined) delete process.env.Z13_DATA_DIR;
    else process.env.Z13_DATA_DIR = previous;
  }
}

test('each attempt has an independent, machine-readable status, including failure', async t => {
  const { recordRun } = await isolated(t);
  const request = { game: 'fixture', mode: 'engine' };
  const execute = () => ({ body: '# Test', source: {}, metrics: { outcome: 'miss' } });
  const a = await recordRun(request, execute);
  const b = await recordRun(request, execute);
  assert.notEqual(a, b);
  const read = dir => JSON.parse(readFileSync(join(dir, 'report.json')));
  assert.equal(read(a).schema, 'z13-playtest/2');
  assert.equal(read(a).status, 'complete');
  let failed;
  await assert.rejects(recordRun(request, dir => {
    failed = dir;
    assert.equal(read(dir).status, 'running');
    throw Error('fixture interrupted');
  }), /interrupted/);
  assert.equal(read(failed).status, 'failed');
  assert(existsSync(join(failed, 'report.md')));
});

test('refuse to create reports inside a protected game or through a redirected runs directory', async t => {
  const { tmp, data, runs, recordRun } = await isolated(t);
  const request = { game: 'fixture', mode: 'engine', protect: [tmp] };
  await assert.rejects(recordRun(request, () => {}), /outside/);
  assert(!existsSync(runs));
  const game = join(tmp, 'game');
  mkdirSync(game);
  mkdirSync(data);
  symlinkSync(game, runs, 'junction');
  await assert.rejects(recordRun({ ...request, protect: [game] }, () => {}), /real runs/);
});

test('the quick start lists every command and all its relative links work', () => {
  const text = readFileSync(join(project, 'README.md'), 'utf8');
  const { scripts } = JSON.parse(readFileSync(join(project, 'package.json')));
  for (const name of Object.keys(scripts)) assert(text.includes(name === 'test' ? 'npm test' : 'npm run ' + name), name);
  for (const [, path] of text.matchAll(/\]\(([^)]+)\)/g)) {
    if (!path.startsWith('https://')) assert(existsSync(join(project, path)), path);
  }
});

test('separate installations use their own data even when they share one checkout', t => {
  const tmp = mkdtempSync(join(tmpdir(), 'z13-homes-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const run = (home, script, ...args) => spawnSync(process.execPath, [join(project, 'src', script), ...args], {
    cwd: tmp, env: { ...process.env, Z13_DATA_DIR: join(tmp, home) }, encoding: 'utf8',
  });
  const first = run('first', 'drill.js', '--mode', 'engine', '--delays', '250');
  assert.equal(first.status, 0, first.stderr);
  for (const name of ['first', 'second']) {
    const listed = run(name, 'list.js');
    assert.equal(listed.status, 0, listed.stderr);
    const index = readFileSync(join(tmp, name, 'runs/index.html'), 'utf8');
    assert.equal(index.includes('reaction-drill'), name === 'first');
    assert(existsSync(join(tmp, name, 'games')));
  }
  const traversal = run('first', 'screen.js', '--preset', '../second');
  assert.notEqual(traversal.status, 0);
  assert.match(traversal.stderr, /simple local preset/);
  const mixed = run('first', 'screen.js', '--preset', 'test', '--game', 'demo');
  assert.notEqual(mixed.status, 0);
  assert.match(mixed.stderr, /either a preset/);
});
