import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const cli = fileURLToPath(new URL('../bin/stagecrew.js', import.meta.url));
const text = file => fs.readFileSync(file, 'utf8');
const json = file => JSON.parse(text(file));
const save = (file, value) => fs.writeFileSync(file, JSON.stringify(value));

function fixture(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stagecrew-test-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }));
  const home = path.join(tmp, 'home');
  const codex = path.join(home, 'custom-codex');
  const env = { ...process.env, HOME: home, USERPROFILE: home, CODEX_HOME: codex };
  fs.mkdirSync(home);
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: 'pipe' });
  git(tmp, 'init', '-q', 'repository with spaces');
  const repo = path.normalize(git(path.join(tmp, 'repository with spaces'), 'rev-parse', '--show-toplevel').trimEnd());
  function run(cwd, args, preload) {
    const nodeArgs = preload ? ['--import', pathToFileURL(preload).href] : [];
    const result = spawnSync(process.execPath, [...nodeArgs, cli, ...args], { cwd, env, encoding: 'utf8' });
    if (result.error) throw result.error;
    return result;
  }
  const manifest = path.join(repo, '.codex', 'stagecrew-manifest.json');
  return { tmp, repo, home, codex, manifest, git, run };
}

function installedFiles(repo, manifest) {
  return Object.keys(json(manifest).files).map(key =>
    path.join(repo, key.startsWith('skills/') ? '.agents' : '.codex', key));
}

function ok(result) {
  assert.equal(result.status, 0, result.stderr);
}

test('only install/update and exactly one scope are accepted', t => {
  const { repo, run } = fixture(t);
  for (const args of [[], ['install'], ['install', '--other'], ['remove', '--local'],
    ['update', '--local', '--global'], ['install', '--local', '--local']]) {
    assert.equal(run(repo, args).status, 2);
  }
  assert.deepEqual(fs.readdirSync(repo), ['.git']);
});

test('local and global use independent paths, including a custom Codex home', t => {
  const { repo, home, codex, manifest, run } = fixture(t);
  const nested = path.join(repo, 'src');
  fs.mkdirSync(nested);
  ok(run(nested, ['install', '--local']));
  assert.equal(json(manifest).version, '1.0.0');
  assert.ok(installedFiles(repo, manifest).every(file => fs.existsSync(file)));
  assert.equal(fs.existsSync(path.join(nested, '.agents')), false);
  assert.equal(fs.existsSync(codex), false);
  ok(run(home, ['install', '--global']));
  const globalAgent = path.join(codex, 'agents', 'stagecrew-product-analyst.toml');
  fs.appendFileSync(globalAgent, '# edited');
  assert.ok(fs.existsSync(path.join(home, '.agents/skills/stagecrew/SKILL.md')));
  ok(run(repo, ['update', '--local']));
  assert.equal(run(repo, ['update', '--global']).status, 1);
  assert.equal(run(home, ['install', '--local']).status, 1);
});

test('first install lists all conflicts and writes nothing', t => {
  const { repo, manifest, run } = fixture(t);
  const role = path.join(repo, '.codex/agents/stagecrew-software-engineer.toml');
  fs.mkdirSync(path.dirname(role), { recursive: true });
  fs.writeFileSync(role, 'existing agent');
  fs.writeFileSync(manifest, 'existing manifest');
  const result = run(repo, ['install', '--local']);
  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes(role) && result.stderr.includes(manifest));
  assert.equal(text(role), 'existing agent');
  assert.equal(text(manifest), 'existing manifest');
  assert.equal(fs.existsSync(path.join(repo, '.agents')), false);
});

test('update lists every missing and edited file before changing anything', t => {
  const { repo, manifest, run } = fixture(t);
  ok(run(repo, ['install', '--local']));
  const [first, second] = installedFiles(repo, manifest);
  fs.appendFileSync(first, ' ');
  fs.unlinkSync(second);
  const baseline = text(manifest);
  const result = run(repo, ['update', '--local']);
  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes(first) && result.stderr.includes(second));
  assert.equal(fs.existsSync(second), false);
  assert.equal(text(manifest), baseline);
  assert.ok(text(first).endsWith(' '));
});

test('a fresh clone works with CRLF and a linked worktree uses its own root', t => {
  const { repo, manifest, run, git, tmp } = fixture(t);
  ok(run(repo, ['install', '--local']));
  git(repo, 'add', '.');
  git(repo, '-c', 'user.name=Stagecrew Test', '-c', 'user.email=test@example.invalid',
    '-c', 'commit.gpgSign=false', 'commit', '-qm', 'Commit local workflow');
  const clone = path.join(tmp, 'clone');
  git(tmp, 'clone', '--local', '-q', 'repository with spaces', 'clone');
  const skill = path.join(clone, '.agents/skills/stagecrew/SKILL.md');
  fs.writeFileSync(skill, text(skill).replace(/\r?\n/g, '\r\n'));
  ok(run(clone, ['update', '--local']));
  const linked = path.join(tmp, 'linked');
  git(repo, 'worktree', 'add', '--detach', linked, 'HEAD');
  const nested = path.join(linked, 'nested');
  fs.mkdirSync(nested);
  fs.appendFileSync(installedFiles(repo, manifest)[0], 'main worktree edit');
  ok(run(nested, ['update', '--local']));
});

test('a missing manifest and missing assets are reported together', t => {
  const { repo, manifest, run } = fixture(t);
  ok(run(repo, ['install', '--local']));
  const [skill] = installedFiles(repo, manifest);
  fs.unlinkSync(manifest);
  fs.unlinkSync(skill);
  const result = run(repo, ['update', '--local']);
  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes(manifest) && result.stderr.includes(skill));
});

test('a second writer leaves the active installation lock and files alone', t => {
  const { repo, manifest, run } = fixture(t);
  ok(run(repo, ['install', '--local']));
  const lock = path.join(path.dirname(manifest), 'stagecrew.lock');
  fs.mkdirSync(lock);
  const state = text(manifest);
  const result = run(repo, ['update', '--local']);
  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes(lock));
  assert.equal(text(manifest), state);
  assert.ok(fs.statSync(lock).isDirectory());
});

test('downgrades and invalid manifests stop without rewriting the installation', t => {
  const { repo, manifest, run } = fixture(t);
  ok(run(repo, ['install', '--local']));
  const state = json(manifest);
  state.version = '10.0.0';
  save(manifest, state);
  const result = run(repo, ['update', '--local']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /installed 10\.0\.0 to requested 1\.0\.0/);
  assert.equal(json(manifest).version, '10.0.0');
  state.files['../../other'] = '0'.repeat(64);
  save(manifest, state);
  assert.equal(run(repo, ['update', '--local']).status, 1);
  assert.deepEqual(json(manifest), state);
});

test('a blocked update restores prior bytes and reports the failing path', t => {
  const { tmp, repo, manifest, run } = fixture(t);
  ok(run(repo, ['install', '--local']));
  const state = json(manifest);
  state.version = '0.9.9';
  const files = installedFiles(repo, manifest);
  for (const [index, key] of Object.keys(state.files).entries()) {
    const bytes = 'previous release\n';
    fs.writeFileSync(files[index], bytes);
    state.files[key] = createHash('sha256').update(bytes).digest('hex');
  }
  save(manifest, state);
  const preload = path.join(tmp, 'fail-rename.mjs');
  fs.writeFileSync(preload, `import fs from 'node:fs';
    const original = fs.renameSync;
    fs.renameSync = (src, dest) => {
      if (dest === ${JSON.stringify(files[1])}) throw new Error('Locked: ' + dest);
      original(src, dest);
    };`);
  const result = run(repo, ['update', '--local'], preload);
  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes(files[1]), result.stderr);
  assert.deepEqual(json(manifest), state);
  for (const file of files) assert.equal(text(file), 'previous release\n');

  // Fail the second replacement again and deny restoration of the first file.
  fs.appendFileSync(preload, `
    const replace = fs.renameSync;
    let restored = false;
    fs.renameSync = (src, dest) => {
      if (dest === ${JSON.stringify(files[0])}) {
        if (restored) throw new Error('Locked during restoration: ' + dest);
        restored = true;
      }
      replace(src, dest);
    };`);
  const partial = run(repo, ['update', '--local'], preload);
  assert.equal(partial.status, 1);
  assert.ok(partial.stderr.includes('Needs repair: ' + files[0]), partial.stderr);
  const lock = path.join(path.dirname(manifest), 'stagecrew.lock');
  assert.ok(fs.statSync(lock).isDirectory());
  assert.deepEqual(json(manifest), state);
  fs.writeFileSync(files[0], 'previous release\n');
  fs.rmdirSync(lock);
  ok(run(repo, ['update', '--local']));
  assert.equal(json(manifest).version, '1.0.0');
  assert.ok(files.every(file => text(file) !== 'previous release\n'));
});
