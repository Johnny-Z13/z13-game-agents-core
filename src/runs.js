import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const project = fileURLToPath(new URL('../', import.meta.url));
function canonical(path) {
  if (existsSync(path)) return realpathSync(path);
  const parent = dirname(path);
  assert(parent !== path, 'Cannot resolve the data directory');
  return join(canonical(parent), basename(path));
}

const chosen = process.env.Z13_DATA_DIR || join(homedir(), 'Z13-Game-Agents');
assert(isAbsolute(chosen), 'Z13_DATA_DIR must be an absolute path outside the checkout');
export const data = canonical(resolve(chosen));
assertOutside(data, project);
export const games = join(data, 'games');
export const runs = join(data, 'runs');
const version = JSON.parse(readFileSync(join(project, 'package.json'), 'utf8')).version;

export function assertOutside(target, protectedPath) {
  const parent = realpathSync(protectedPath);
  const path = resolve(target);
  assert(path !== parent && !path.startsWith(parent + sep), 'Keep local data outside the checkout and game directory');
}

export function prepareData(protect = []) {
  for (const path of protect) assertOutside(data, path);
  for (const dir of [data, runs, games]) {
    if (existsSync(dir)) assert.equal(realpathSync(dir), dir, 'Use real runs and games directories');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    assert.equal(realpathSync(dir), dir, 'Unexpected redirected data directory');
  }
}

export function writeJSON(path, value) {
  writeFileSync(path + '.tmp', JSON.stringify(value, null, 2) + '\n');
  renameSync(path + '.tmp', path);
}

// Every adapter owns its measurements. This envelope makes failed and
// interrupted attempts visible alongside completed runs, including losses.
export async function recordRun({ game, mode, settings = {}, protect = [] }, execute) {
  assert(/^[a-z0-9-]+$/.test(game) && /^[a-z-]+$/.test(mode));
  prepareData(protect);
  const started = new Date().toISOString();
  const dir = mkdtempSync(join(runs, started.replaceAll(':', '-') + '-' + game + '-' + mode + '-'));
  const base = { schema: 'z13-playtest/2', version, game, mode, started, node: process.version, settings };
  const json = join(dir, 'report.json');
  const markdown = join(dir, 'report.md');
  writeJSON(json, { ...base, status: 'running' });
  console.log('Run folder ' + dir);
  try {
    const { body, source, metrics, limitations = [], evidence = [] } = await execute(dir);
    const report = { ...base, status: 'complete', finished: new Date().toISOString(), source, metrics, limitations, evidence };
    const notes = limitations.length ? '\n## Limits\n\n' + limitations.map(x => '- ' + x).join('\n') + '\n' : '';
    const header = 'Z13 Game Agents ' + version + ' · ' + game + ' · ' + mode + ' · ' + started;
    writeFileSync(markdown, body.trimEnd() + '\n' + notes + '\n' + header + '\n');
    writeJSON(json, report);
    console.log(body.trimEnd().split('\n## Unmet objectives')[0], '\nReport ' + markdown);
    return dir;
  } catch (error) {
    writeJSON(json, { ...base, status: 'failed', finished: new Date().toISOString(), error: error.message });
    writeFileSync(markdown, '# Incomplete playtest\n\n' + game + ' · ' + mode + '\n\n' + error.message + '\n');
    throw error;
  }
}

export function listReports() {
  console.log('Reports in ' + runs);
  prepareData();
  const items = [];
  for (const entry of readdirSync(runs, { withFileTypes: true }).reverse()) {
    if (!entry.isDirectory()) continue;
    const dir = join(runs, entry.name);
    const json = join(dir, 'report.json');
    const md = join(dir, 'report.md');
    if (existsSync(json)) {
      let r;
      try { r = JSON.parse(readFileSync(json, 'utf8')); }
      catch { console.warn('Unreadable report ' + json); continue; }
      const status = r.status === 'running' ? 'running or interrupted' : r.status;
      console.log([r.game, r.mode, status, existsSync(md) ? md : json].join(' · '));
      items.push({ dir, name: entry.name, title: r.game + ' · ' + r.mode, status, date: r.started });
    } else if (existsSync(md)) {
      console.log('Earlier report · ' + md);
      items.push({ dir, name: entry.name, title: entry.name, status: 'earlier format', date: '' });
    }
  }
  const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const rows = items.map(item => {
    const links = [['curve.html', 'Chart'], ['report.md', 'Markdown'], ['report.json', 'JSON']]
      .filter(([file]) => existsSync(join(item.dir, file)))
      .map(([file, label]) => '<a href="' + encodeURIComponent(item.name) + '/' + file + '">' + label + '</a>').join(' · ');
    return '<article><strong>' + escape(item.title) + '</strong> · ' + escape(item.status) +
      '<br><small>' + escape(item.date) + '</small><br>' + links + '</article>';
  });
  const index = join(runs, 'index.html');
  const temp = index + '.' + process.pid + '.tmp';
  writeFileSync(temp, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Z13 Game Agents · Local reports</title><style>
body{font:17px/1.6 system-ui;background:#fafaf6;color:#193039;margin:4vw auto;max-width:780px;padding:0 5vw}
article{border-top:1px solid #ced7d5;padding:16px 0}a{color:#086559}small{color:#52646b}
input{font:inherit;padding:6px;width:95%;margin:0 0 24px}</style>
<h1>Local playtest reports</h1><p>${items.length} reports. Refresh this list with <code>npm run reports</code>.</p>
<label>Filter by game, mode, status or date<input type="search"></label>
${rows.join('\n')}
<script>document.querySelector('input').oninput = e => {
  for (const row of document.querySelectorAll('article')) row.hidden = !row.textContent.toLowerCase().includes(e.target.value.toLowerCase());
};</script></html>`, { flag: 'wx' });
  renameSync(temp, index);
  console.log('Open ' + index);
}
