import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import semver from 'semver';

const release = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version;
const roles = ['product-analyst', 'software-architect', 'software-engineer', 'quality-engineer'];
const bundleFiles = [
  'skills/stagecrew/SKILL.md',
  'skills/stagecrew/agents/openai.yaml',
  ...roles.map(role => `agents/stagecrew-${role}.toml`),
];

function layout(scope) {
  let base = os.homedir();
  if (scope === '--local') {
    try {
      base = execFileSync('git', ['rev-parse', '--show-toplevel'], {
        encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      }).replace(/\r?\n$/, '');
    } catch (error) {
      throw new Error(`--local requires a Git worktree. ${error.stderr?.toString().trim() || error.message}`);
    }
  }
  const codex = scope === '--global' && process.env.CODEX_HOME
    ? path.resolve(process.env.CODEX_HOME) : path.join(base, '.codex');
  const skills = path.join(base, '.agents');
  const entries = bundleFiles.map(key => {
    const root = key.startsWith('skills/') ? skills : codex;
    return { key, root, file: path.join(root, key) };
  });
  return { entries, manifest: path.join(codex, 'stagecrew-manifest.json'), codex };
}

function digest(bytes) {
  // Latin-1 maps every input byte to one character, including invalid UTF-8.
  const normalized = bytes.toString('latin1').replaceAll('\r\n', '\n');
  return createHash('sha256').update(normalized, 'latin1').digest('hex');
}

function stat(file) {
  return fs.lstatSync(file, { throwIfNoEntry: false });
}

function checkParents(root, file) {
  let dir = path.dirname(file);
  while (true) {
    const info = stat(dir);
    if (info && !info.isDirectory()) throw new Error(`Expected a directory: ${dir}`);
    if (dir === root) return;
    dir = path.dirname(dir);
  }
}

function readManifest(file) {
  const info = stat(file);
  if (!info?.isFile()) throw new Error(`Missing or invalid installation manifest: ${file}`);
  try {
    const { version, files } = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!semver.valid(version) || !files || Object.keys(files).length !== bundleFiles.length ||
        !bundleFiles.every(key => typeof files[key] === 'string' && /^[a-f0-9]{64}$/.test(files[key]))) {
      throw new Error('Expected an installed version and a SHA-256 hash for each bundled file');
    }
    return { version, files };
  } catch (error) {
    throw new Error(`Invalid installation manifest ${file}: ${error.message}`);
  }
}

function preflight(command, { entries, manifest, codex }) {
  checkParents(codex, manifest);
  for (const { root, file } of entries) checkParents(root, file);
  if (command === 'install') {
    const conflicts = [...entries.map(entry => entry.file), manifest].filter(file => stat(file));
    if (conflicts.length) throw new Error('Existing destinations:\n' + conflicts.join('\n'));
    return;
  }
  const issues = [];
  let installed;
  try {
    installed = readManifest(manifest);
  } catch (error) {
    issues.push(error.message);
  }
  for (const { key, file } of entries) {
    const info = stat(file);
    if (!info) issues.push(`Missing: ${file}`);
    else if (!info.isFile() || (installed && digest(fs.readFileSync(file)) !== installed.files[key])) {
      issues.push(`Edited: ${file}`);
    }
  }
  if (installed && semver.gt(installed.version, release)) {
    issues.push(`Cannot downgrade installed ${installed.version} to requested ${release}.`);
  }
  if (issues.length) throw new Error(issues.join('\n'));
}

function replaceFile(file, bytes) {
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temporary, bytes, { flag: 'wx' });
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

function apply(command, files) {
  const changed = [];
  try {
    for (const { file, bytes } of files) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      if (command === 'install') {
        // Exclusive creation also protects files created after preflight.
        const fd = fs.openSync(file, 'wx');
        changed.push({ file });
        try {
          fs.writeFileSync(fd, bytes);
        } finally {
          fs.closeSync(fd);
        }
      } else {
        const original = fs.readFileSync(file);
        if (original.equals(bytes)) continue;
        replaceFile(file, bytes);
        changed.push({ file, original });
      }
    }
  } catch (error) {
    const repair = [];
    for (const { file, original } of changed.reverse()) {
      try {
        if (original === undefined) fs.unlinkSync(file);
        else replaceFile(file, original);
      } catch {
        repair.push(file);
      }
    }
    if (!repair.length) throw error;
    const partial = new Error([error.message, ...repair.map(file => `Needs repair: ${file}`)].join('\n'));
    partial.needsRepair = true;
    throw partial;
  }
}

export function manage(command, scope) {
  const installation = layout(scope);
  const { entries, codex, manifest } = installation;
  preflight(command, installation);
  const hashes = {};
  const files = entries.map(({ key, file }) => {
    const bytes = fs.readFileSync(new URL(`../bundle/${key}`, import.meta.url));
    hashes[key] = digest(bytes);
    return { file, bytes };
  });
  const json = JSON.stringify({ version: release, files: hashes }, null, 2) + '\n';
  files.push({ file: manifest, bytes: Buffer.from(json) });

  fs.mkdirSync(codex, { recursive: true });
  const lock = path.join(codex, 'stagecrew.lock');
  try {
    fs.mkdirSync(lock);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error(`Installation is locked: ${lock}. If a previous run was interrupted, inspect the installation before removing the lock.`);
  }
  let keepLock = false;
  try {
    preflight(command, installation);
    apply(command, files);
  } catch (error) {
    keepLock = error.needsRepair === true;
    if (keepLock) throw new Error(`${error.message}\nAfter repairing these paths, remove the lock: ${lock}`);
    throw error;
  } finally {
    if (!keepLock) fs.rmdirSync(lock);
  }
  return `Stagecrew ${release} ${command === 'install' ? 'installed' : 'updated'} (${scope.slice(2)}). Manifest: ${manifest}`;
}
