// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Romain Rivière
// Piper text-to-speech running fully in the browser (WebAssembly).
//  - phonemes: espeak-ng via piper_phonemize (vendor/piper)
//  - neural voice: onnxruntime-web (vendor/ort, global `ort` loaded by a <script> tag)
//  - voices: downloaded once from the official Piper catalogue, stored in OPFS
// No extension APIs here, so the module can be tested in a plain web page.

import { createPiperPhonemize } from './vendor/piper/piper_phonemize.js';

// Voice files pinned to the v1.0.0 tag of the official repository (stable format).
const VOICES_BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/';
const VENDOR = new URL('./vendor/', import.meta.url).href;
const OPFS_DIR = 'piper-voices';
const SENTENCE_SILENCE = 0.25; // seconds between sentences

const ort = globalThis.ort;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = VENDOR + 'ort/';

// ------------------------------------------------------------------ storage (OPFS)
async function dir() {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(OPFS_DIR, { create: true });
}
async function readFile(name) {
  try {
    return await (await (await dir()).getFileHandle(name)).getFile();
  } catch (e) {
    return null;
  }
}
async function writeFile(name, data) {
  const w = await (await (await dir()).getFileHandle(name, { create: true })).createWritable();
  await w.write(data);
  await w.close();
}
async function removeFile(name) {
  try { await (await dir()).removeEntry(name); } catch (e) { /* absent */ }
}

// ------------------------------------------------------------------ catalogue
let catalogCache = null;
export async function catalog(lang) {
  if (!catalogCache) {
    const res = await fetch(VOICES_BASE + 'voices.json');
    if (!res.ok) throw new Error('catalogue Piper indisponible (HTTP ' + res.status + ')');
    catalogCache = await res.json();
  }
  const installed = new Set((await installedVoices()).map((v) => v.key));
  return Object.values(catalogCache)
    .filter((v) => !lang || v.language.code.startsWith(lang))
    .map((v) => {
      const onnx = Object.entries(v.files).find(([p]) => p.endsWith('.onnx'));
      return {
        key: v.key,
        lang: v.language.code,
        langName: v.language.name_native + ' (' + v.language.country_english + ')',
        quality: v.quality,
        speakers: v.num_speakers,
        sizeMB: onnx ? Math.round(onnx[1].size_bytes / 1048576) : 0,
        installed: installed.has(v.key),
      };
    })
    .sort((a, b) => a.key.localeCompare(b.key));
}

// ------------------------------------------------------------------ installed voices
export async function installedVoices() {
  const out = [];
  for await (const [name, handle] of (await dir()).entries()) {
    if (!name.endsWith('.meta.json')) continue;
    try {
      const meta = JSON.parse(await (await handle.getFile()).text());
      if (await readFile(meta.key + '.onnx')) out.push(meta);
    } catch (e) { /* ignore broken entry */ }
  }
  return out.sort((a, b) => a.key.localeCompare(b.key));
}

async function fetchWithProgress(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('téléchargement impossible (HTTP ' + res.status + ')');
  const total = +(res.headers.get('Content-Length') || 0);
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    if (onProgress) onProgress(loaded, total);
  }
  return new Blob(chunks);
}

export async function addVoice(key, onProgress) {
  if (!catalogCache) await catalog('');
  const entry = catalogCache[key];
  if (!entry) throw new Error('voix inconnue : ' + key);
  const files = Object.entries(entry.files);
  const onnxPath = files.find(([p]) => p.endsWith('.onnx'))[0];
  const cfgPath = files.find(([p]) => p.endsWith('.onnx.json'))[0];

  const cfgBlob = await fetchWithProgress(VOICES_BASE + cfgPath);
  const cfg = JSON.parse(await cfgBlob.text());
  const total = entry.files[onnxPath].size_bytes;
  const onnx = await fetchWithProgress(VOICES_BASE + onnxPath, (loaded, t) => onProgress && onProgress(loaded, t || total));

  // speaker names: config first, then catalogue (v1.0.0 configs often omit them)
  let map = cfg.speaker_id_map && Object.keys(cfg.speaker_id_map).length ? cfg.speaker_id_map : entry.speaker_id_map || {};
  const num = cfg.num_speakers || entry.num_speakers || 1;
  let speakers = Object.entries(map).map(([name, id]) => ({ name, id }));
  if (num > 1 && !speakers.length) speakers = Array.from({ length: num }, (_, i) => ({ name: 'voix ' + i, id: i }));
  if (num <= 1) speakers = [];

  await writeFile(key + '.onnx', onnx);
  await writeFile(key + '.onnx.json', cfgBlob);
  await writeFile(key + '.meta.json', JSON.stringify({
    key, lang: entry.language.code, quality: entry.quality, speakers, sizeMB: Math.round(onnx.size / 1048576),
  }));
}

export async function removeVoice(key) {
  sessions.delete(key);
  await removeFile(key + '.onnx');
  await removeFile(key + '.onnx.json');
  await removeFile(key + '.meta.json');
}

// ------------------------------------------------------------------ synthesis
const sessions = new Map(); // key -> { session, config }

async function loadVoice(key) {
  if (sessions.has(key)) return sessions.get(key);
  const [onnx, cfgFile] = [await readFile(key + '.onnx'), await readFile(key + '.onnx.json')];
  if (!onnx || !cfgFile) throw new Error('voix Piper non installée : ' + key);
  const config = JSON.parse(await cfgFile.text());
  const session = await ort.InferenceSession.create(await onnx.arrayBuffer(), { executionProviders: ['wasm'] });
  if (sessions.size >= 2) sessions.delete(sessions.keys().next().value); // keep memory bounded
  const v = { session, config };
  sessions.set(key, v);
  return v;
}

// One phonemizer instance per call (Emscripten programs are run once). The espeak data
// file is a local extension file, so this stays fast.
function phonemize(sentences, espeakVoice) {
  return new Promise((resolve, reject) => {
    const results = [];
    createPiperPhonemize({
      print: (line) => {
        try { results.push(JSON.parse(line).phoneme_ids); } catch (e) { /* not JSON */ }
      },
      printErr: (line) => console.warn('[piper_phonemize]', line),
      locateFile: (f) => VENDOR + 'piper/' + f,
    })
      .then((mod) => {
        mod.callMain([
          '-l', espeakVoice,
          '--input', JSON.stringify(sentences.map((text) => ({ text }))),
          '--espeak_data', '/espeak-ng-data',
        ]);
        resolve(results);
      })
      .catch(reject);
  });
}

function splitSentences(text) {
  return text.replace(/\s+/g, ' ').split(/(?<=[.!?;])\s+/).map((s) => s.trim()).filter(Boolean);
}

async function resolveKey(voiceSpec) {
  let [key, speaker] = String(voiceSpec || '').split(':');
  const list = await installedVoices();
  if (!key || !list.some((v) => v.key === key)) {
    if (!list.length) throw new Error('aucune voix Piper installée – téléchargez-en une dans le panneau TTS');
    key = (list.find((v) => v.lang === 'fr_FR') || list[0]).key;
    speaker = undefined;
  }
  return [key, speaker];
}

// Load the voice model ahead of the first announcement (first load takes a few seconds).
export async function warmup(voiceSpec) {
  const [key] = await resolveKey(voiceSpec);
  await loadVoice(key);
}

// voiceSpec: "fr_FR-upmc-medium" or "fr_FR-upmc-medium:1" (speaker id). Empty = first French voice.
export async function synthesize(text, voiceSpec, rate = 1) {
  const [key, speaker] = await resolveKey(voiceSpec);
  const { session, config } = await loadVoice(key);
  const sampleRate = config.audio.sample_rate;
  const inf = config.inference || {};
  const lengthScale = (inf.length_scale || 1) / Math.min(2, Math.max(0.5, Number(rate) || 1));
  const multi = (config.num_speakers || 1) > 1;

  const idsList = await phonemize(splitSentences(text), config.espeak.voice);
  if (!idsList.length) throw new Error('phonémisation impossible');

  const pieces = [];
  for (const ids of idsList) {
    const feeds = {
      input: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
      input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
      scales: new ort.Tensor('float32', Float32Array.from([inf.noise_scale ?? 0.667, lengthScale, inf.noise_w ?? 0.8]), [3]),
    };
    if (multi) feeds.sid = new ort.Tensor('int64', BigInt64Array.from([BigInt(Number(speaker) || 0)]), [1]);
    const out = await session.run(feeds);
    pieces.push(out.output.data);
  }
  return toWav(pieces, sampleRate);
}

function toWav(pieces, sampleRate) {
  const gap = Math.round(SENTENCE_SILENCE * sampleRate);
  const total = pieces.reduce((n, p) => n + p.length, 0) + gap * (pieces.length - 1);
  const view = new DataView(new ArrayBuffer(44 + total * 2));
  const str = (o, s) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); view.setUint32(4, 36 + total * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); str(36, 'data'); view.setUint32(40, total * 2, true);
  // Normalise loudness like the native piper.exe does (peak at ~95%).
  let peak = 0;
  pieces.forEach((p) => { for (let i = 0; i < p.length; i++) peak = Math.max(peak, Math.abs(p[i])); });
  const gain = peak > 0.01 ? Math.min(4, 0.95 / peak) : 1;
  let off = 44;
  pieces.forEach((p, idx) => {
    for (let i = 0; i < p.length; i++, off += 2) {
      const s = Math.max(-1, Math.min(1, p[i] * gain));
      view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    if (idx < pieces.length - 1) off += gap * 2;
  });
  return new Blob([view.buffer], { type: 'audio/wav' });
}
