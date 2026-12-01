// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Romain Rivière
// Hidden extension page that runs Piper (WebAssembly). Driven by background.js.
import * as engine from './piper-engine.js';

let job = null; // current voice download: { key, state: running|done|error, loaded, total, error }

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

async function status() {
  return { ok: true, voices: await engine.installedVoices(), job };
}

async function handle(msg) {
  switch (msg.cmd) {
    case 'status':
      return status();
    case 'catalog':
      return { ok: true, voices: await engine.catalog(msg.lang || '') };
    case 'addVoice': {
      if (job && job.state === 'running') throw new Error('un téléchargement est déjà en cours');
      job = { key: msg.voice, state: 'running', loaded: 0, total: 0 };
      const current = job;
      engine
        .addVoice(msg.voice, (loaded, total) => { current.loaded = loaded; current.total = total; })
        .then(() => { current.state = 'done'; })
        .catch((e) => { current.state = 'error'; current.error = e.message; });
      return status();
    }
    case 'removeVoice':
      await engine.removeVoice(msg.voice);
      return status();
    case 'warmup':
      await engine.warmup(msg.voice);
      return { ok: true };
    case 'speak': {
      const wav = await engine.synthesize(msg.text, msg.voice, msg.rate);
      return { ok: true, type: 'audio/wav', b64: await blobToBase64(wav) };
    }
    default:
      throw new Error('commande inconnue : ' + msg.cmd);
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== 'bntts-offscreen') return false;
  handle(msg).then(sendResponse, (e) => sendResponse({ ok: false, error: e.message }));
  return true;
});
