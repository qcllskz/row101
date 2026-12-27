import fs from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';

const root = dirname(fileURLToPath(import.meta.url));
const mode = process.argv[2];
assert(['issue', 'replay', 'check'].includes(mode), 'use check, replay or issue');
const published = join(root, 'proof');
const tool = name => join(root, 'node_modules', '@knolo', name, 'bin', name === 'cli' ? 'knolo.mjs' : 'knolo-' + name + '.mjs');
const temp = fs.mkdtempSync(join(root, '.temp-'));
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const save = (p, data) => fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
const hash = b => createHash('sha256').update(b).digest('hex');
function environment(home) {
  const env = { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, XDG_DATA_HOME: home,
    XDG_CACHE_HOME: home, TMP: home, TEMP: home, TMPDIR: home, NO_COLOR: '1' };
  for (const name of ['SystemRoot','WINDIR']) if (process.env[name]) env[name] = process.env[name];
  return { cwd: home, env, windowsHide: true };
}
function exec(home, name, ...args) {
  const run = spawnSync(process.execPath, [tool(name), ...args], {
    ...environment(home), timeout: 45000, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024
  });
  if (run.error) throw run.error;
  assert.equal(run.status, 0, run.stderr || run.stdout);
  return run.stdout.trim();
}
const cases = [
  ['preview limit', 'preview-limit', /unseen shipment/i],
  ['threshold bounds', 'threshold-bounds', /missing classifications/i],
  ['snapshot drift', 'snapshot-contract', /page cursors/i],
  ['aggregate repair', 'aggregate-repair', /SQL aggregate/i],
];
async function ask(home, config) {
  const proc = spawn(process.execPath, [tool('mcp'), '--config', config], {
    ...environment(home), stdio: ['pipe', 'pipe', 'inherit']
  });
  const closed = once(proc, 'close');
  const output = createInterface({ input: proc.stdout, crlfDelay: Infinity });
  const lines = output[Symbol.asyncIterator]();
  const timer = setTimeout(() => proc.kill(), 45000);
  let seq = 0;
  const send = obj => proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...obj }) + '\n');
  async function call(method, params) {
    const id = ++seq;
    send({ id, method, params });
    while (true) {
      const line = await lines.next();
      assert(!line.done, 'MCP closed before response');
      const msg = JSON.parse(line.value);
      if (msg.id !== id) continue;
      if (msg.error || msg.result?.isError) throw Error(JSON.stringify(msg));
      return msg.result;
    }
  }
  try {
    await call('initialize', { protocolVersion: '2025-11-25', capabilities: {},
      clientInfo: { name: 'row101', version: '1.0.0' } });
    send({ method: 'notifications/initialized' });
    let id;
    for (const [query, expected, pattern] of cases) {
      const result = await call('tools/call', { name: 'knolo_search', arguments: { query, imageIds: ['skills'] } });
      const { hits, receipts } = result.structuredContent;
      assert(hits.length, 'no hits for ' + query);
      assert.equal(hits[0].imageId, 'skills');
      assert.match(hits[0].excerpt, pattern);
      const receiptId = receipts[0].receiptId;
      assert.match(receiptId, /^qr_[a-f0-9]+$/i);
      assert.equal(read(join(home, 'audit', receiptId + '.json')).version, 'openclaw-knolo-query-v1');
      console.log('Top hit:', query, '->', expected);
      id ??= receiptId;
    }
    return id;
  } finally {
    proc.stdin.end();
    await closed;
    clearTimeout(timer);
    output.close();
  }
}
function build(home, out) {
  fs.mkdirSync(home);
  const skills = join(home, 'skills');
  const managed = join(home, 'managed');
  fs.mkdirSync(managed);
  for (const [, id] of cases) {
    fs.mkdirSync(join(skills, id), { recursive: true });
    fs.copyFileSync(join(root, 'skills', id, 'SKILL.md'), join(skills, id, 'SKILL.md'));
  }
  const cfg = ['--config', join(home, 'box.config.json')];
  exec(home, 'box', 'init', ...cfg, '--skills', skills, '--managed-skills', managed, '--agent', 'publisher');
  exec(home, 'box', 'build', ...cfg);
  const dir = join(home, '.knolo', 'box');
  const { sha256, stateRoot } = read(join(dir, 'pins.json')).scopes.skills;
  assert(sha256 && stateRoot);
  for (const file of ['skills.v5','policy.json']) fs.copyFileSync(join(dir, file), join(out, file));
  save(join(out, 'pin.json'), { sha256, stateRoot });
}
async function mount(home, out) {
  fs.mkdirSync(join(home, 'audit'));
  const config = join(home, 'knolo-mcp.json');
  const { sha256 } = read(join(out, 'pin.json'));
  exec(home, 'cli', 'mount', 'add', 'sha256:' + sha256, '--path', join(out, 'skills.v5'),
    '--policy', join(out, 'policy.json'), '--config', config, '--id', 'skills', '--agent', 'receiver',
    '--audit-dir', join(home, 'audit'));
  const id = await ask(home, config);
  exec(home, 'cli', 'receipt', 'export', id, '--config', config, '--out', join(out, 'query.json'));
}
function verify(home, out) {
  const image = join(out, 'skills.v5');
  const bundle = join(out, 'query.json');
  const pin = read(join(out, 'pin.json'));
  assert.equal(hash(fs.readFileSync(image)), pin.sha256);
  exec(home, 'cli', 'verify', image);
  const receipt = cmd => exec(home, 'cli', 'receipt', cmd, bundle, '--pack', image);
  const checked = receipt('verify');
  const citation = JSON.parse(receipt('cite'));
  assert.equal(citation.version, 'knolo-verified-answer-v1');
  assert.equal(citation.pack.byteSha256, pin.sha256);
  assert.equal(citation.pack.stateRoot, pin.stateRoot);
  assert.equal(citation.bundleSha256, 'sha256-' + hash(fs.readFileSync(bundle)));
  console.log(checked);
  console.log(JSON.stringify(citation, null, 2));
  return { checked, citation };
}
try {
  const out = join(temp, 'candidate');
  const home = join(temp, 'receiver');
  fs.mkdirSync(home);
  if (mode === 'check') {
    const { checked, citation } = verify(home, published);
    assert.deepEqual(citation, read(join(published, 'cite.json')));
    assert.equal(checked, fs.readFileSync(join(published, 'verify.txt'), 'utf8').trim());
  } else {
    fs.mkdirSync(out);
    if (mode === 'issue') {
      assert(!fs.existsSync(published), 'proof already exists; issue only in a fresh copy');
      build(join(temp, 'publisher'), out);
    } else {
      for (const file of ['pin.json', 'skills.v5', 'policy.json']) fs.copyFileSync(join(published, file), join(out, file));
    }
    await mount(home, out);
    const { checked, citation } = verify(home, out);
    if (mode === 'issue') {
      save(join(out, 'cite.json'), citation);
      fs.writeFileSync(join(out, 'verify.txt'), checked + '\n');
      for (const file of fs.readdirSync(out)) {
        const bytes = fs.readFileSync(join(out, file));
        for (const forbidden of [root, temp, '.temp-', 'file://', ':\\', '/Users/', '/home/']) {
          assert(!bytes.includes(forbidden), 'local path marker in ' + file);
        }
      }
      fs.renameSync(out, published);
    }
  }
} finally {
  if (dirname(resolve(temp)) === root && temp.startsWith(join(root, '.temp-'))) {
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
  }
}
