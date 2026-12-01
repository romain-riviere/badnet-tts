// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Romain Rivière
// Background service worker.
//  - 'bntts-fetch': network proxy for the cloud TTS engines (avoids CORS issues in the content script).
//  - 'bntts-piper': forwards Piper commands to the offscreen document that runs Piper in WebAssembly.

const ALLOWED = [
  /^https:\/\/api\.elevenlabs\.io\//,
  /^https:\/\/texttospeech\.googleapis\.com\//,
  /^https:\/\/api\.openai\.com\//,
  /^https:\/\/[a-z0-9-]+\.tts\.speech\.microsoft\.com\//,
];
const PIPER_CMDS = ['status', 'catalog', 'addVoice', 'removeVoice', 'warmup', 'speak'];

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

let creatingOffscreen = null;
async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen
      .createDocument({
        url: 'offscreen.html',
        reasons: ['WORKERS'],
        justification: 'Synthèse vocale Piper hors ligne (WebAssembly) pour les annonces de matchs.',
      })
      .finally(() => { creatingOffscreen = null; });
  }
  await creatingOffscreen;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return false;

  if (msg.type === 'bntts-piper') {
    if (!PIPER_CMDS.includes(msg.cmd)) {
      sendResponse({ ok: false, error: 'commande inconnue' });
      return false;
    }
    ensureOffscreen()
      .then(() => chrome.runtime.sendMessage(Object.assign({}, msg, { type: undefined, target: 'bntts-offscreen' })))
      .then((r) => sendResponse(r || { ok: false, error: 'moteur Piper injoignable' }))
      .catch((e) => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  if (msg.type === 'bntts-fetch') {
    if (!ALLOWED.some((re) => re.test(msg.url))) {
      sendResponse({ error: 'adresse non autorisée : ' + msg.url });
      return false;
    }
    fetch(msg.url, msg.init)
      .then(async (res) =>
        sendResponse({
          ok: res.ok,
          status: res.status,
          contentType: res.headers.get('content-type') || '',
          b64: toBase64(await res.arrayBuffer()),
        })
      )
      .catch((err) => sendResponse({ error: 'connexion impossible (' + err.message + ')' }));
    return true;
  }

  return false;
});
