#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Romain Rivière
// Builds the Chrome Web Store upload: dist/badnet-tts-<version>.zip
// The Store assigns its own extension ID, so the development "key" is removed from manifest.json.
//
//   npm run build          (or: node tools/build.mjs)
//
// No dependencies: the zip is written with node:zlib, entries use forward slashes and a fixed
// timestamp, so the same sources always give the same zip on Windows, Linux and macOS.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'extension');
const DIST = path.join(ROOT, 'dist');
const IGNORED = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

function listFiles(dir, prefix = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (IGNORED.has(ent.name)) continue;
    const rel = prefix + ent.name;
    if (ent.isDirectory()) out.push(...listFiles(path.join(dir, ent.name), rel + '/'));
    else if (ent.isFile()) out.push(rel);
  }
  return out;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Minimal zip writer (deflate, or store when deflate doesn't help). Fixed date 1980-01-01.
function zip(entries) {
  const DOS_TIME = 0;
  const DOS_DATE = (0 << 9) | (1 << 5) | 1;
  const UTF8 = 0x0800;
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(UTF8, 6);
    local.writeUInt16LE(useDeflate ? 8 : 0, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, nameBuf, body);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4); // version made by
    cd.writeUInt16LE(20, 6); // version needed
    cd.writeUInt16LE(UTF8, 8);
    cd.writeUInt16LE(useDeflate ? 8 : 0, 10);
    cd.writeUInt16LE(DOS_TIME, 12);
    cd.writeUInt16LE(DOS_DATE, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(body.length, 20);
    cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    // extra len, comment len, disk, internal attrs, external attrs: 0
    cd.writeUInt32LE(offset, 42);
    central.push(cd, nameBuf);

    offset += local.length + nameBuf.length + body.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cdBuf, end]);
}

const entries = listFiles(SRC).map((name) => ({ name, data: fs.readFileSync(path.join(SRC, name)) }));
// Licence texts live at the repo root; ship them in the zip too (GPL: the licence travels with every copy).
for (const name of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  entries.push({ name, data: fs.readFileSync(path.join(ROOT, name)) });
}
const manifestEntry = entries.find((e) => e.name === 'manifest.json');
if (!manifestEntry) throw new Error('extension/manifest.json not found');
const manifest = JSON.parse(manifestEntry.data.toString('utf8'));
delete manifest.key; // development-only fixed ID
manifestEntry.data = Buffer.from(JSON.stringify(manifest, null, 2) + '\n', 'utf8');

fs.mkdirSync(DIST, { recursive: true });
const out = path.join(DIST, `badnet-tts-${manifest.version}.zip`);
const buf = zip(entries);
fs.writeFileSync(out, buf);
console.log(`Created ${path.relative(ROOT, out)} (${entries.length} files, ${(buf.length / 1048576).toFixed(1)} MB)`);
