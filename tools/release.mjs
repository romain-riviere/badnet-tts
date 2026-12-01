#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Romain Rivière
// Bumps the extension version, commits, tags and pushes. The pushed tag starts the
// GitHub Actions release workflow (.github/workflows/release.yml), which uploads the
// build to the Chrome Web Store and submits it for review.
//
//   npm run release -- patch          # 2.0.0 -> 2.0.1
//   npm run release -- minor          # 2.0.0 -> 2.1.0
//   npm run release -- major          # 2.0.0 -> 3.0.0
//   npm run release -- 2.3.4          # explicit version
//
// Options:
//   --dry-run   show what would change, touch nothing
//   --no-push   commit and tag locally, don't push (no deployment)
//   --yes, -y   don't ask for confirmation before pushing
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = path.join(ROOT, 'extension', 'manifest.json');
const SCRIPT = path.join(ROOT, 'extension', 'badnet-tts.js');
const MANIFEST_RE = /("version"\s*:\s*")([^"]+)(")/;
const SCRIPT_RE = /^(\/\/\s*@version\s+)(\S+)/m;

function fail(msg) {
  console.error('Error: ' + msg);
  process.exit(1);
}

function git(args, opts = {}) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }) ?? '';
  } catch (e) {
    fail(`git ${args.join(' ')} failed${e.stderr ? ':\n' + String(e.stderr).trim() : ''}`);
  }
}

// ---------------------------------------------------------------- arguments
const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('-')));
const known = new Set(['--dry-run', '--no-push', '--yes', '-y']);
const unknown = [...flags].filter((f) => !known.has(f));
const positional = args.filter((a) => !a.startsWith('-'));
if (unknown.length || positional.length !== 1) {
  console.error('Usage: npm run release -- <patch|minor|major|x.y.z> [--dry-run] [--no-push] [--yes]');
  process.exit(2);
}
const bump = positional[0];
const dryRun = flags.has('--dry-run');
const noPush = flags.has('--no-push');
const yes = flags.has('--yes') || flags.has('-y');

// ---------------------------------------------------------------- versions
let manifest = fs.readFileSync(MANIFEST, 'utf8');
let script = fs.readFileSync(SCRIPT, 'utf8');
const current = (manifest.match(MANIFEST_RE) || [])[2];
const scriptVersion = (script.match(SCRIPT_RE) || [])[2];
if (!current) fail('version not found in extension/manifest.json');
if (!scriptVersion) fail('@version not found in extension/badnet-tts.js');
if (current !== scriptVersion) {
  console.warn(`Warning: versions differ: manifest.json=${current}, badnet-tts.js=${scriptVersion}. Using manifest.json.`);
}

const parts = current.split('.').map(Number);
while (parts.length < 3) parts.push(0);
const next = {
  major: `${parts[0] + 1}.0.0`,
  minor: `${parts[0]}.${parts[1] + 1}.0`,
  patch: `${parts[0]}.${parts[1]}.${parts[2] + 1}`,
}[bump] ?? bump;

// Chrome: 1 to 4 dot-separated integers, each 0-65535, no leading zeros
if (!/^(0|[1-9]\d{0,4})(\.(0|[1-9]\d{0,4})){0,3}$/.test(next) || next.split('.').some((n) => Number(n) > 65535)) {
  fail(`invalid version '${next}' (expected patch, minor, major or a version such as 2.1.0)`);
}
const compare = (a, b) => {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
};
if (compare(next, current) <= 0) {
  fail(`new version ${next} must be greater than ${current} (the Chrome Web Store rejects older versions)`);
}
const tag = 'v' + next;

console.log(`Version: ${current} -> ${next} (tag ${tag})`);
if (dryRun) {
  console.log(`[dry run] would update extension/manifest.json and extension/badnet-tts.js, commit, tag ${tag}` +
    (noPush ? '' : ' and push'));
  process.exit(0);
}

// ---------------------------------------------------------------- git checks
git(['rev-parse', '--is-inside-work-tree']);
if (git(['status', '--porcelain']).trim()) fail('working tree has uncommitted changes; commit or stash them first');
if (git(['tag', '--list', tag]).trim()) fail(`tag ${tag} already exists`);
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
if (branch === 'HEAD') fail('detached HEAD; check out a branch first');
if (!noPush) {
  git(['fetch', '--quiet', 'origin', branch]);
  const behind = Number(git(['rev-list', '--count', `HEAD..origin/${branch}`]).trim());
  if (behind > 0) fail(`branch ${branch} is ${behind} commit(s) behind origin/${branch}; pull first`);
}

// ---------------------------------------------------------------- update files
manifest = manifest.replace(MANIFEST_RE, `$1${next}$3`);
script = script.replace(SCRIPT_RE, `$1${next}`);
fs.writeFileSync(MANIFEST, manifest, 'utf8');
fs.writeFileSync(SCRIPT, script, 'utf8');

git(['add', '--', 'extension/manifest.json', 'extension/badnet-tts.js']);
git(['commit', '--quiet', '-m', `Release ${tag}`]);
git(['tag', '-a', tag, '-m', `Release ${tag}`]);
console.log(`Committed and tagged ${tag} on ${branch}.`);

if (noPush) {
  console.log(`Not pushed. To deploy: git push --atomic origin ${branch} ${tag}`);
  process.exit(0);
}
if (!yes) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`Push ${branch} and ${tag} to origin? This publishes ${next} to the Chrome Web Store [y/N] `);
  rl.close();
  if (!/^(y|yes|o|oui)$/i.test(answer.trim())) {
    console.log(`Not pushed. To deploy later: git push --atomic origin ${branch} ${tag}`);
    console.log(`To undo: git tag -d ${tag} && git reset --hard HEAD~1`);
    process.exit(0);
  }
}
git(['push', '--atomic', 'origin', branch, tag], { stdio: 'inherit' });
const remote = git(['remote', 'get-url', 'origin']).trim()
  .replace(/\.git$/, '')
  .replace(/^git@github\.com:/, 'https://github.com/');
console.log(`Pushed. Follow the deployment at ${remote}/actions`);
