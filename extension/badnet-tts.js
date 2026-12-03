// ==UserScript==
// @name         BadNet TTS Annonces
// @namespace    badnet-tts
// @version      0.0.4
// @description  Annonces vocales (text-to-speech) sur la page Déroulement de BadNet
// @match        https://test.badnet.org/*
// @match        https://badnet.fr/*
// @match        https://www.badnet.fr/*
// @match        https://badnet.org/*
// @match        https://www.badnet.org/*
// @grant        none
// @run-at       document-idle
// @license      GPL-3.0-or-later
// @copyright    2026, Romain Rivière
// ==/UserScript==

(function () {
  'use strict';
  if (window.__badnetTtsLoaded) return;
  window.__badnetTtsLoaded = true;

  const STORE_KEY = 'badnetTts.settings';
  const BTN_CLASS = 'bntts-match-btn';

  // =====================================================================================
  // Engines
  // =====================================================================================
  // Each engine declares its settings fields and how to turn text into audio.
  // request() returns { url, method, headers, body, json?: (obj) => base64 audio }.

  const xmlEscape = (s) =>
    s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

  const ENGINES = {
    elevenlabs: {
      label: 'ElevenLabs',
      fields: [
        { k: 'key', label: 'Clé API', type: 'password', placeholder: 'sk_...',
          link: 'https://elevenlabs.io/app/settings/api-keys' },
        {
          k: 'voice', label: 'Voix', type: 'voice', placeholder: 'ID de voix',
          options: [
            ['EXAVITQu4vr4xnSDxMaL', 'Sarah (femme)'],
            ['FGY2WhTYpPnrIDTdsKH5', 'Laura (femme)'],
            ['Xb7hH8MSUJpSbSDYk0k2', 'Alice (femme)'],
            ['XrExE9yKIg1WjnnlVkGX', 'Matilda (femme)'],
            ['JBFqnCBsd6RMkjVDRZzb', 'George (homme)'],
            ['onwK4e9ZLuTAKqWW03F9', 'Daniel (homme)'],
            ['nPczCjzI2devNBz1zQrb', 'Brian (homme)'],
            ['IKne3meq5aSn9XLyUdCD', 'Charlie (homme)'],
          ],
        },
        {
          k: 'model', label: 'Modèle', type: 'select',
          options: [
            ['eleven_multilingual_v2', 'Multilingual v2 (meilleure qualité)'],
            ['eleven_flash_v2_5', 'Flash v2.5 (rapide, 2× moins de crédits)'],
          ],
        },
      ],
      help: {
        intro: 'Voix très naturelles. Offre gratuite limitée en crédits chaque mois, puis abonnement.',
        steps: [
          'Créez un compte sur elevenlabs.io (l’offre gratuite suffit pour essayer).',
          'Menu en bas à gauche → Developers → API Keys → « Create API key ».',
          'Donnez-lui un nom (ex. « BadNet »). Vous pouvez limiter ses droits à « Text to Speech ».',
          'Copiez la clé (elle commence par sk_) et collez-la dans le champ « Clé API » ci-dessous. Elle n’est affichée qu’une fois.',
          'Choisissez une voix. Pour une voix de la bibliothèque (voix françaises natives, abonnement payant) : Voices → … → « Copy voice ID », puis « Autre (saisie libre) ».',
        ],
        cost: 'Environ 1 crédit par caractère avec Multilingual v2, 0,5 avec Flash v2.5. Une annonce de match ≈ 100 caractères.',
        links: [
          ['Clés API', 'https://elevenlabs.io/app/settings/api-keys'],
          ['Bibliothèque de voix', 'https://elevenlabs.io/app/voice-library'],
          ['Tarifs', 'https://elevenlabs.io/pricing'],
        ],
      },
      defaults: { key: '', voice: 'EXAVITQu4vr4xnSDxMaL', model: 'eleven_multilingual_v2' },
      ready: (c) => !!c.key,
      request: (text, c, rate) => ({
        url: 'https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(c.voice) + '?output_format=mp3_44100_128',
        method: 'POST',
        headers: { 'xi-api-key': c.key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify({
          text,
          model_id: c.model,
          language_code: c.model === 'eleven_flash_v2_5' ? 'fr' : undefined,
          voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: clamp(rate, 0.7, 1.2) },
        }),
      }),
    },

    google: {
      label: 'Google Cloud TTS',
      fields: [
        { k: 'key', label: 'Clé API Google Cloud', type: 'password', placeholder: 'AIza...',
          link: 'https://console.cloud.google.com/apis/credentials' },
        {
          k: 'voice', label: 'Voix', type: 'voice', placeholder: 'ex. fr-FR-Chirp3-HD-Aoede',
          options: [
            ['fr-FR-Chirp3-HD-Aoede', 'Chirp 3 HD – Aoede (femme)'],
            ['fr-FR-Chirp3-HD-Kore', 'Chirp 3 HD – Kore (femme)'],
            ['fr-FR-Chirp3-HD-Leda', 'Chirp 3 HD – Leda (femme)'],
            ['fr-FR-Chirp3-HD-Zephyr', 'Chirp 3 HD – Zephyr (femme)'],
            ['fr-FR-Chirp3-HD-Charon', 'Chirp 3 HD – Charon (homme)'],
            ['fr-FR-Chirp3-HD-Fenrir', 'Chirp 3 HD – Fenrir (homme)'],
            ['fr-FR-Chirp3-HD-Orus', 'Chirp 3 HD – Orus (homme)'],
            ['fr-FR-Chirp3-HD-Puck', 'Chirp 3 HD – Puck (homme)'],
            ['fr-FR-Neural2-A', 'Neural2 A (femme)'],
            ['fr-FR-Neural2-B', 'Neural2 B (homme)'],
            ['fr-FR-Wavenet-A', 'WaveNet A (femme)'],
            ['fr-FR-Wavenet-B', 'WaveNet B (homme)'],
          ],
        },
      ],
      help: {
        intro: 'Voix Google de très bonne qualité. Un quota gratuit mensuel couvre largement un tournoi, mais la facturation doit être activée.',
        steps: [
          'Ouvrez la console Google Cloud et créez un projet (ex. « badnet-tts »).',
          'Activez la facturation sur ce projet (une carte est demandée, même pour le quota gratuit).',
          'Activez l’API « Cloud Text-to-Speech » (lien ci-dessous → « Activer »).',
          'API et services → Identifiants → « Créer des identifiants » → « Clé API ».',
          'Modifiez la clé → « Restreindre la clé » → cochez uniquement « Cloud Text-to-Speech API » → Enregistrer.',
          'Copiez la clé (elle commence par AIza) et collez-la ci-dessous.',
        ],
        cost: 'Quota gratuit chaque mois selon le type de voix, puis paiement au caractère (voir les tarifs).',
        links: [
          ['Activer l’API', 'https://console.cloud.google.com/apis/library/texttospeech.googleapis.com'],
          ['Identifiants (clés API)', 'https://console.cloud.google.com/apis/credentials'],
          ['Liste des voix', 'https://cloud.google.com/text-to-speech/docs/list-voices-and-types'],
          ['Tarifs', 'https://cloud.google.com/text-to-speech/pricing'],
        ],
      },
      defaults: { key: '', voice: 'fr-FR-Chirp3-HD-Aoede' },
      ready: (c) => !!c.key,
      request: (text, c, rate) => {
        const audioConfig = { audioEncoding: 'MP3' };
        if (Math.abs(rate - 1) > 0.01) audioConfig.speakingRate = rate;
        return {
          url: 'https://texttospeech.googleapis.com/v1/text:synthesize?key=' + encodeURIComponent(c.key),
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: { text },
            voice: { languageCode: c.voice.split('-').slice(0, 2).join('-') || 'fr-FR', name: c.voice },
            audioConfig,
          }),
          json: (o) => ({ b64: o.audioContent, type: 'audio/mpeg' }),
        };
      },
    },

    openai: {
      label: 'OpenAI TTS',
      fields: [
        { k: 'key', label: 'Clé API OpenAI', type: 'password', placeholder: 'sk-...',
          link: 'https://platform.openai.com/api-keys' },
        {
          k: 'model', label: 'Modèle', type: 'select',
          options: [
            ['gpt-4o-mini-tts', 'gpt-4o-mini-tts (pilotable par instructions)'],
            ['tts-1-hd', 'tts-1-hd'],
            ['tts-1', 'tts-1 (rapide)'],
          ],
        },
        {
          k: 'voice', label: 'Voix', type: 'voice', placeholder: 'nom de voix',
          options: [
            ['coral', 'Coral (femme)'], ['nova', 'Nova (femme)'], ['shimmer', 'Shimmer (femme)'],
            ['sage', 'Sage (femme)'], ['alloy', 'Alloy (neutre)'], ['ash', 'Ash (homme)'],
            ['ballad', 'Ballad (homme)'], ['echo', 'Echo (homme)'], ['onyx', 'Onyx (homme)'],
            ['verse', 'Verse (homme)'], ['fable', 'Fable'],
          ],
        },
        { k: 'instructions', label: 'Instructions de style (gpt-4o-mini-tts)', type: 'textarea' },
      ],
      help: {
        intro: 'Voix naturelles ; avec gpt-4o-mini-tts, le ton se règle par des instructions écrites. Paiement à l’usage (crédits prépayés).',
        steps: [
          'Créez un compte sur platform.openai.com (un abonnement ChatGPT ne donne pas accès à l’API).',
          'Settings → Billing : ajoutez un moyen de paiement et quelques dollars de crédit.',
          'API keys → « Create new secret key », nommez-la (ex. « BadNet »).',
          'Copiez la clé (elle commence par sk-) et collez-la ci-dessous. Elle n’est affichée qu’une fois.',
          'Écoutez les voix sur openai.fm, puis choisissez la voix et le modèle.',
        ],
        cost: 'Quelques centimes pour des centaines d’annonces (voir les tarifs).',
        links: [
          ['Clés API', 'https://platform.openai.com/api-keys'],
          ['Facturation', 'https://platform.openai.com/settings/organization/billing/overview'],
          ['Écouter les voix', 'https://www.openai.fm'],
          ['Tarifs', 'https://openai.com/api/pricing'],
        ],
      },
      defaults: {
        key: '', model: 'gpt-4o-mini-tts', voice: 'coral',
        instructions:
          'Parle en français de France, sans accent étranger. Ton clair, posé et chaleureux d’un annonceur ' +
          'de gymnase pendant un tournoi de badminton. Articule bien les noms et les numéros.',
      },
      ready: (c) => !!c.key,
      request: (text, c, rate) => {
        const body = { model: c.model, voice: c.voice, input: text, response_format: 'mp3' };
        if (c.model === 'gpt-4o-mini-tts') { if (c.instructions) body.instructions = c.instructions; }
        else body.speed = clamp(rate, 0.25, 4);
        return {
          url: 'https://api.openai.com/v1/audio/speech',
          method: 'POST',
          headers: { Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        };
      },
    },

    azure: {
      label: 'Azure Speech',
      fields: [
        { k: 'key', label: 'Clé Azure Speech', type: 'password',
          link: 'https://portal.azure.com/#browse/Microsoft.CognitiveServices%2Faccounts' },
        { k: 'region', label: 'Région', type: 'text', placeholder: 'ex. francecentral, westeurope' },
        {
          k: 'voice', label: 'Voix', type: 'voice', placeholder: 'ex. fr-FR-DeniseNeural',
          options: [
            ['fr-FR-DeniseNeural', 'Denise (femme)'],
            ['fr-FR-VivienneMultilingualNeural', 'Vivienne multilingue (femme)'],
            ['fr-FR-BrigitteNeural', 'Brigitte (femme)'],
            ['fr-FR-YvetteNeural', 'Yvette (femme)'],
            ['fr-FR-HenriNeural', 'Henri (homme)'],
            ['fr-FR-RemyMultilingualNeural', 'Rémy multilingue (homme)'],
            ['fr-FR-JeromeNeural', 'Jérôme (homme)'],
            ['fr-FR-AlainNeural', 'Alain (homme)'],
          ],
        },
      ],
      help: {
        intro: 'Voix neuronales Microsoft. Le niveau gratuit (F0) offre un quota mensuel qui suffit pour un tournoi.',
        steps: [
          'Créez un compte Azure sur portal.azure.com (une carte est demandée à l’inscription).',
          'Créez une ressource « Speech » (lien ci-dessous) : choisissez un groupe de ressources, la région « France Central » et le niveau tarifaire « Free F0 ».',
          'Une fois la ressource créée : menu « Clés et point de terminaison ».',
          'Copiez « Clé 1 » dans le champ « Clé Azure Speech » ci-dessous.',
          'Copiez « Emplacement/Région » (ex. francecentral) dans le champ « Région ».',
        ],
        cost: 'Niveau Free F0 : quota gratuit chaque mois. Au-delà, paiement au caractère (niveau S0).',
        links: [
          ['Créer une ressource Speech', 'https://portal.azure.com/#create/Microsoft.CognitiveServicesSpeechServices'],
          ['Mes ressources (clés)', 'https://portal.azure.com/#browse/Microsoft.CognitiveServices%2Faccounts'],
          ['Galerie des voix', 'https://speech.microsoft.com/portal/voicegallery'],
          ['Tarifs', 'https://azure.microsoft.com/pricing/details/cognitive-services/speech-services/'],
        ],
      },
      defaults: { key: '', region: 'francecentral', voice: 'fr-FR-DeniseNeural' },
      ready: (c) => !!c.key && !!c.region,
      request: (text, c, rate) => ({
        url: 'https://' + encodeURIComponent(c.region.trim()) + '.tts.speech.microsoft.com/cognitiveservices/v1',
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': c.key,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3',
        },
        body:
          '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="fr-FR">' +
          '<voice name="' + xmlEscape(c.voice) + '">' +
          '<prosody rate="' + Math.round((rate - 1) * 100) + '%">' + xmlEscape(text) + '</prosody>' +
          '</voice></speak>',
      }),
    },

    piper: {
      label: 'Piper (gratuit, hors ligne)',
      fields: [], // custom-rendered in the panel (voices download / remove)
      help: {
        intro: 'Gratuit, sans compte ni clé : la voix est calculée sur cet ordinateur. Fonctionne sans internet une fois la voix téléchargée.',
        steps: [
          'Dans « Voix conseillées », cliquez sur « Installer » à côté de Siwis (voix féminine, recommandée) ou de Pierre (voix masculine). Quelques dizaines de Mo, une seule fois.',
          'La voix est sélectionnée automatiquement : cliquez sur « Tester ».',
          'Comparez les deux voix dans la salle, à travers la sono, et gardez celle qui porte le mieux.',
          'Évitez les voix « low » : leur son plus étouffé est moins intelligible dans une salle.',
        ],
        cost: 'Gratuit. Uniquement dans l’extension Chrome / Edge (pas en userscript). Les noms à consonance anglaise ou slave peuvent être mal prononcés : testez-les avant le tournoi.',
        links: [['Écouter les voix Piper', 'https://rhasspy.github.io/piper-samples/']],
      },
      defaults: { voice: '' },
      ready: () => !!canUseBackground,
      // Runs in the extension's offscreen document (WebAssembly), no network once the voice is downloaded.
      synth: async (text, c, rate) => {
        const r = await piperCmd('speak', { text, voice: c.voice, rate });
        if (!r.ok) throw new Error(r.error || 'erreur Piper');
        return b64ToBlob(r.b64, r.type);
      },
    },

    browser: {
      label: 'Voix du navigateur',
      fields: [], // custom-rendered in the panel (voice list + pitch)
      help: {
        intro: 'Aucune configuration : utilise les voix installées dans le navigateur ou le système. Sert aussi de secours si un autre moteur échoue.',
        steps: [
          'Microsoft Edge : choisissez une voix « Online (Natural) », par exemple « Microsoft Denise Online (Natural) ». Ce sont les plus naturelles (internet requis, texte envoyé à Microsoft).',
          'Chrome : la voix « Google français » est correcte (internet requis).',
          'Pour plus de voix hors ligne sous Windows : Paramètres → Heure et langue → Voix → Ajouter des voix → Français.',
          'Si la liste est vide, rechargez la page (F5).',
        ],
        cost: 'Gratuit.',
        links: [],
      },
      defaults: { voiceURI: '', pitch: 1 },
      ready: () => true,
    },
  };

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, Number(v) || 1));
  }

  // =====================================================================================
  // Settings
  // =====================================================================================
  const extStore =
    typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome.storage.local : null;

  let settings = null;

  function normalize(stored) {
    stored = stored || {};
    const s = {
      engine: ENGINES[stored.engine] ? stored.engine : 'elevenlabs',
      rate: Number(stored.rate) || 1,
      volume: stored.volume == null ? 1 : Number(stored.volume),
      sponsors: stored.sponsors || {},
      cfg: {},
    };
    const cfg = stored.cfg || {};
    Object.keys(ENGINES).forEach((id) => {
      s.cfg[id] = Object.assign({}, ENGINES[id].defaults, cfg[id] || {});
    });
    // migrate v1.0 / v1.1 flat settings
    if (stored.elKey) s.cfg.elevenlabs.key = stored.elKey;
    if (stored.elVoice) s.cfg.elevenlabs.voice = stored.elVoice;
    if (stored.elModel) s.cfg.elevenlabs.model = stored.elModel;
    if (stored.voiceURI) s.cfg.browser.voiceURI = stored.voiceURI;
    if (stored.pitch) s.cfg.browser.pitch = Number(stored.pitch);
    return s;
  }

  async function loadSettings() {
    let stored = null;
    if (extStore) {
      stored = (await extStore.get(STORE_KEY))[STORE_KEY] || null;
      const legacy = localStorage.getItem(STORE_KEY);
      if (!stored && legacy) { try { stored = JSON.parse(legacy); } catch (e) { /* ignore */ } }
      if (legacy) localStorage.removeItem(STORE_KEY);
    } else {
      try { stored = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { /* ignore */ }
    }
    settings = normalize(stored);
    saveSettings();
  }
  function saveSettings() {
    if (extStore) extStore.set({ [STORE_KEY]: settings });
    else localStorage.setItem(STORE_KEY, JSON.stringify(settings));
  }

  function getEventId() {
    const m = /[?&]eventid=(\d+)/.exec(location.search);
    if (m) return m[1];
    const el = document.querySelector('[data-eventid]');
    return el ? el.getAttribute('data-eventid') : 'default';
  }
  function getSponsor(courtNum) {
    const ev = settings.sponsors[getEventId()] || {};
    return (ev[courtNum] || '').trim();
  }
  function setSponsor(courtNum, value) {
    const id = getEventId();
    settings.sponsors[id] = settings.sponsors[id] || {};
    settings.sponsors[id][courtNum] = value;
    saveSettings();
  }

  // =====================================================================================
  // Network: in the extension, requests go through the background worker (no CORS /
  // mixed-content / localhost restrictions). As a userscript, plain fetch is used.
  // =====================================================================================
  const canUseBackground = typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage;

  function b64ToBlob(b64, type) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type });
  }

  async function httpRequest(req) {
    if (canUseBackground) {
      const r = await chrome.runtime.sendMessage({
        type: 'bntts-fetch',
        url: req.url,
        init: { method: req.method, headers: req.headers, body: req.body },
      });
      if (!r) throw new Error('extension en arrière-plan injoignable (rechargez l’extension)');
      if (r.error) throw new Error(r.error);
      return { ok: r.ok, status: r.status, type: r.contentType || '', blob: b64ToBlob(r.b64, r.contentType || '') };
    }
    const res = await fetch(req.url, { method: req.method, headers: req.headers, body: req.body });
    return { ok: res.ok, status: res.status, type: res.headers.get('content-type') || '', blob: await res.blob() };
  }

  // Piper runs in the extension's offscreen document; commands go through background.js.
  async function piperCmd(cmd, extra) {
    if (!canUseBackground) return { ok: false, error: 'disponible uniquement dans l’extension' };
    try {
      const r = await chrome.runtime.sendMessage(Object.assign({ type: 'bntts-piper', cmd }, extra || {}));
      return r || { ok: false, error: 'extension en arrière-plan injoignable (rechargez la page)' };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  function errorMessage(status, bodyText) {
    let msg = 'HTTP ' + status;
    try {
      const o = JSON.parse(bodyText);
      const e = o.error || o.detail || o;
      const m = typeof e === 'string' ? e : e.message || e.status;
      if (m) msg += ' – ' + m;
    } catch (e) {
      if (bodyText) msg += ' – ' + bodyText.slice(0, 120);
    }
    return msg;
  }

  // =====================================================================================
  // Speech
  // =====================================================================================
  const audioCache = new Map();
  let queue = Promise.resolve();
  let currentAudio = null;
  let stopGen = 0;

  async function synth(engineId, text) {
    const engine = ENGINES[engineId];
    const cfg = settings.cfg[engineId];
    const rate = Number(settings.rate) || 1;
    const cacheKey = engineId + '|' + JSON.stringify(cfg) + '|' + rate + '|' + text;
    if (audioCache.has(cacheKey)) return audioCache.get(cacheKey);

    let blob;
    if (engine.synth) {
      blob = await engine.synth(text, cfg, rate);
    } else {
      const req = engine.request(text, cfg, rate);
      const res = await httpRequest(req);
      if (!res.ok) throw new Error(errorMessage(res.status, await res.blob.text()));
      blob = res.blob;
      if (req.json) {
        const out = req.json(JSON.parse(await blob.text()));
        if (!out || !out.b64) throw new Error('réponse sans audio');
        blob = b64ToBlob(out.b64, out.type);
      } else if (/json|text\/html/i.test(res.type)) {
        throw new Error(errorMessage(res.status, await blob.text()));
      }
    }

    const url = URL.createObjectURL(blob);
    audioCache.set(cacheKey, url);
    if (audioCache.size > 200) {
      const [oldKey, oldUrl] = audioCache.entries().next().value;
      URL.revokeObjectURL(oldUrl);
      audioCache.delete(oldKey);
    }
    return url;
  }

  function playUrl(url) {
    return new Promise((resolve) => {
      const a = new Audio(url);
      a.volume = Math.min(1, Math.max(0, Number(settings.volume)));
      currentAudio = a;
      a.onended = a.onerror = a.onpause = () => { currentAudio = null; resolve(); };
      a.play().catch(() => resolve());
    });
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'bntts-toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 7000);
  }

  function stopAll() {
    stopGen++;
    queue = Promise.resolve();
    if (currentAudio) currentAudio.pause();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }

  function speak(text) {
    console.log('[BadNet TTS]', text);
    const id = settings.engine;
    const engine = ENGINES[id];
    if (id === 'browser') return speakBrowser(text);
    if (!engine.ready(settings.cfg[id])) {
      toast(engine.label + ' n’est pas configuré – voix du navigateur utilisée. Ouvrez le panneau TTS.');
      return speakBrowser(text);
    }
    const gen = stopGen;
    const audioP = synth(id, text); // start generating now, play in click order
    audioP.catch(() => {});
    queue = queue.then(async () => {
      if (gen !== stopGen) return;
      try {
        const url = await audioP;
        if (gen === stopGen) await playUrl(url);
      } catch (err) {
        console.warn('[BadNet TTS] ' + engine.label + ' error, browser voice used instead:', err);
        toast(engine.label + ' indisponible (' + err.message + ') – voix du navigateur utilisée.');
        if (gen === stopGen) speakBrowser(text);
      }
    });
  }

  // ---- browser speechSynthesis
  function voiceScore(v) {
    let s = 0;
    if (/natural|neural/i.test(v.name)) s += 100;
    if (/online/i.test(v.name)) s += 50;
    if (/google/i.test(v.name)) s += 40;
    if (/denise|vivienne|henri|remy|eloise/i.test(v.name)) s += 10;
    if (/^fr-FR$/i.test(v.lang)) s += 5;
    if (v.localService === false) s += 5;
    return s;
  }
  function frenchVoices() {
    return speechSynthesis.getVoices()
      .filter((v) => /^fr(-|_|$)/i.test(v.lang))
      .sort((a, b) => voiceScore(b) - voiceScore(a));
  }
  function pickVoice() {
    const uri = settings.cfg.browser.voiceURI;
    if (uri) {
      const v = speechSynthesis.getVoices().find((x) => x.voiceURI === uri);
      if (v) return v;
    }
    return frenchVoices()[0] || null;
  }
  // Chrome cuts long utterances (~15 s), so speak sentence by sentence.
  function speakBrowser(text) {
    if (!('speechSynthesis' in window)) {
      alert('La synthèse vocale n’est pas supportée par ce navigateur.');
      return;
    }
    const voice = pickVoice();
    text.split(/(?<=[.!?])\s+/).filter((p) => p.trim()).forEach((part) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = voice ? voice.lang : 'fr-FR';
      if (voice) u.voice = voice;
      u.rate = Number(settings.rate) || 1;
      u.pitch = Number(settings.cfg.browser.pitch) || 1;
      u.volume = Number(settings.volume);
      speechSynthesis.speak(u);
    });
  }

  // =====================================================================================
  // Announcement texts
  // =====================================================================================
  const titleCase = (s) =>
    s.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu, (m, sep, ch) => sep + ch.toUpperCase());

  // "ABRAMI Martin - Sen - N2 - BML78"  ->  "Martin Abrami"
  function formatPlayer(raw) {
    const name = raw.split(' - ')[0].replace(/\s+/g, ' ').trim();
    const tokens = name.split(' ');
    const isUpper = (t) => /\p{L}/u.test(t) && t === t.toUpperCase();
    const last = [];
    const first = [];
    tokens.forEach((t) => (isUpper(t) && first.length === 0 ? last : first).push(t));
    if (!last.length || !first.length) return titleCase(name);
    return first.join(' ') + ' ' + titleCase(last.join(' '));
  }

  function pairNames(pairEl) {
    if (!pairEl) return '';
    return Array.from(pairEl.querySelectorAll('a.player'))
      .map((a) => formatPlayer(a.textContent))
      .filter(Boolean)
      .join(' et ');
  }

  function courtLabel(num) {
    return 'Terrain ' + num;
  }

  function buildMatchText(line) {
    const numEl = line.querySelector('.live-nummatch');
    const matchNum = (numEl ? numEl.textContent : line.getAttribute('data-num') || '').trim();
    const select = line.querySelector('.live-court select');
    const court = select ? select.value : '';
    const p1 = pairNames(line.querySelector('.live-pair-h'));
    const p2 = pairNames(line.querySelector('.live-pair-v'));

    const hasCourt = court && court !== '0';
    const sponsor = hasCourt ? getSponsor(court) : '';
    const courtPart = hasCourt ? courtLabel(court) + (sponsor ? ', ' + sponsor : '') + '. ' : '';
    const recall = hasCourt ? courtLabel(court) + ', ' : '';

    return (
      courtPart +
      'Match numéro ' + matchNum + '. ' +
      p1 + ' contre ' + p2 + '. ' +
      recall + 'match numéro ' + matchNum + '.'
    );
  }

  // =====================================================================================
  // Feature 1: existing court bullhorn → TTS (capture phase beats BadNet's handlers)
  // =====================================================================================
  window.addEventListener(
    'click',
    function (e) {
      const btn = e.target.closest && e.target.closest('a.btn_manual_announcement');
      if (!btn) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!settings) return;
      speak(courtLabel(btn.getAttribute('data-court')) + '. Début du match, s’il vous plait.');
    },
    true
  );

  // =====================================================================================
  // Feature 2: per-match announce button next to the court select2
  // =====================================================================================
  function makeMatchButton() {
    const b = document.createElement('a');
    b.href = '#';
    b.className = BTN_CLASS;
    b.title = 'Annoncer le match (TTS)';
    b.innerHTML = '<i class="fa fa-bullhorn"></i>';
    return b;
  }

  function decorate(root) {
    root.querySelectorAll('.line-match span.selection').forEach((sel) => {
      const container = sel.closest('.select2-container') || sel;
      const host = container.parentElement;
      if (!host || host.querySelector(':scope > .' + BTN_CLASS)) return;
      host.classList.add('bntts-host');
      container.insertAdjacentElement('afterend', makeMatchButton());
    });
    // Fallback if select2 isn't initialised: put it after the raw <select>
    root.querySelectorAll('.line-match .live-court-select').forEach((host) => {
      if (host.querySelector('span.selection') || host.querySelector(':scope > .' + BTN_CLASS)) return;
      const select = host.querySelector('select');
      if (!select) return;
      host.classList.add('bntts-host');
      select.insertAdjacentElement('afterend', makeMatchButton());
    });
  }

  document.addEventListener(
    'click',
    function (e) {
      const btn = e.target.closest && e.target.closest('.' + BTN_CLASS);
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const line = btn.closest('.line-match');
      if (line && settings) speak(buildMatchText(line));
    },
    true
  );

  // =====================================================================================
  // Settings panel
  // =====================================================================================
  function courtNumbers() {
    const nums = Array.from(document.querySelectorAll('#live_courts [data-num], a.btn_manual_announcement[data-court]'))
      .map((el) => el.getAttribute('data-num') || el.getAttribute('data-court'));
    return Array.from(new Set(nums)).filter(Boolean).sort((a, b) => a - b);
  }

  function el(tag, props, children) {
    const e = Object.assign(document.createElement(tag), props || {});
    (children || []).forEach((c) => e.append(c));
    return e;
  }

  function externalLink(url, text) {
    return el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', textContent: text });
  }

  // "How to set up this engine" box: open by default while the engine isn't configured yet.
  function renderHelp(engine, cfg) {
    const h = engine.help;
    if (!h) return null;
    const d = el('details', { className: 'bntts-help', open: !engine.ready(cfg) }, [
      el('summary', { textContent: 'ℹ️ Comment configurer ' + engine.label.replace(/ \(.*\)$/, '') + ' ?' }),
    ]);
    if (h.intro) d.append(el('p', { textContent: h.intro }));
    if (h.steps && h.steps.length) d.append(el('ol', {}, h.steps.map((t) => el('li', { textContent: t }))));
    if (h.cost) d.append(el('p', { className: 'bntts-hint', textContent: '💶 ' + h.cost }));
    if (h.links && h.links.length) {
      d.append(el('div', { className: 'bntts-links' }, h.links.map(([t, u]) => externalLink(u, t + ' ↗'))));
    }
    return d;
  }

  function renderEngineFields(box) {
    box.textContent = '';
    const id = settings.engine;
    const cfg = settings.cfg[id];
    const help = renderHelp(ENGINES[id], cfg);
    if (help) box.append(help);

    if (id === 'browser') {
      const sel = el('select');
      const fill = () => {
        sel.textContent = '';
        sel.append(new Option('Automatique (meilleure voix française)', ''));
        frenchVoices().forEach((v) => sel.append(new Option(v.name + ' (' + v.lang + ')', v.voiceURI)));
        sel.value = cfg.voiceURI || '';
      };
      fill();
      speechSynthesis.addEventListener('voiceschanged', fill);
      sel.addEventListener('change', () => { cfg.voiceURI = sel.value; saveSettings(); });
      const out = el('span', { textContent: Number(cfg.pitch).toFixed(2) });
      const pitch = el('input', { type: 'range', min: 0.5, max: 1.5, step: 0.05, value: cfg.pitch });
      pitch.addEventListener('input', () => {
        cfg.pitch = Number(pitch.value);
        out.textContent = cfg.pitch.toFixed(2);
        saveSettings();
      });
      box.append(
        el('label', {}, ['Voix', sel]),
        el('label', {}, ['Hauteur ', out, pitch]),
        el('div', { className: 'bntts-hint', textContent: 'Astuce : dans Microsoft Edge, les voix « Online (Natural) » sont les meilleures.' })
      );
      return;
    }

    if (id === 'piper') {
      renderPiper(box, cfg);
      return;
    }

    ENGINES[id].fields.forEach((f) => {
      let input;
      if (f.type === 'select') {
        input = el('select');
        f.options.forEach(([v, l]) => input.append(new Option(l, v)));
        input.value = cfg[f.k];
        input.addEventListener('change', () => { cfg[f.k] = input.value; saveSettings(); });
        box.append(el('label', {}, [f.label, input]));
      } else if (f.type === 'voice') {
        const sel = el('select');
        f.options.forEach(([v, l]) => sel.append(new Option(l, v)));
        sel.append(new Option('Autre (saisie libre)…', '__custom'));
        const custom = el('input', { type: 'text', placeholder: f.placeholder || '' });
        const known = f.options.some(([v]) => v === cfg[f.k]);
        sel.value = known ? cfg[f.k] : '__custom';
        custom.value = known ? '' : cfg[f.k];
        const sync = () => {
          custom.style.display = sel.value === '__custom' ? '' : 'none';
          cfg[f.k] = sel.value === '__custom' ? custom.value.trim() : sel.value;
          saveSettings();
        };
        sel.addEventListener('change', sync);
        custom.addEventListener('input', sync);
        custom.style.display = sel.value === '__custom' ? '' : 'none';
        box.append(el('label', {}, [f.label, sel, custom]));
      } else if (f.type === 'textarea') {
        input = el('textarea', { rows: 3, value: cfg[f.k] || '' });
        input.addEventListener('input', () => { cfg[f.k] = input.value; saveSettings(); });
        box.append(el('label', {}, [f.label, input]));
      } else {
        input = el('input', { type: f.type, placeholder: f.placeholder || '', value: cfg[f.k] || '', autocomplete: 'off' });
        input.addEventListener('input', () => { cfg[f.k] = input.value.trim(); saveSettings(); });
        if (f.link) {
          const go = externalLink(f.link, '🔑 Obtenir');
          go.className = 'bntts-keylink';
          go.title = 'Ouvrir la page des clés dans un nouvel onglet';
          box.append(el('label', {}, [f.label, el('span', { className: 'bntts-keyrow' }, [input, go])]));
        } else box.append(el('label', {}, [f.label, input]));
      }
    });
  }

  // ---- Piper section: installed voices, download / remove voices (all in the browser)
  const PIPER_LANGS = [
    ['fr', 'Français'], ['en', 'English'], ['de', 'Deutsch'], ['es', 'Español'],
    ['it', 'Italiano'], ['nl', 'Nederlands'], ['pt', 'Português'], ['', 'Toutes les langues'],
  ];
  const PIPER_RECOMMENDED = 'fr_FR-siwis-medium';
  // Voices suggested for announcements over a PA system ("medium" = best quality available in French).
  const PIPER_SUGGESTED = [
    {
      key: 'fr_FR-siwis-medium', speaker: '', title: 'Siwis', who: 'voix féminine',
      note: 'recommandée – licence CC BY 4.0 (données SIWIS)', approxMB: 63,
    },
    {
      key: 'fr_FR-upmc-medium', speaker: 'pierre', title: 'Pierre', who: 'voix masculine',
      note: 'alternative – licence CC BY-SA 4.0 (UPMC)', approxMB: 75,
    },
  ];

  function renderPiper(box, cfg) {
    const status = el('div', { className: 'bntts-status', textContent: 'Chargement du moteur Piper…' });
    const progress = el('progress', { max: 1, value: 0, className: 'bntts-progress' });
    progress.style.display = 'none';
    const voiceSel = el('select');
    const bRemove = el('button', { type: 'button', textContent: 'Supprimer cette voix', className: 'bntts-link' });
    const langSel = el('select');
    PIPER_LANGS.forEach(([v, l]) => langSel.append(new Option(l, v)));
    const catSel = el('select');
    const bAdd = el('button', { type: 'button', textContent: 'Télécharger' });

    const installedBlock = el('div', {}, [el('label', {}, ['Voix', voiceSel]), bRemove]);
    const updateBox = el('div');
    const suggestBox = el('div', { className: 'bntts-suggest' });
    box.append(
      status,
      progress,
      updateBox,
      installedBlock,
      el('div', { className: 'bntts-sub', textContent: 'Voix conseillées' }),
      suggestBox,
      el('div', {
        className: 'bntts-hint',
        textContent: 'Les deux se valent : comparez-les dans la salle, à travers la vraie sono.',
      }),
      el('div', { className: 'bntts-sub', textContent: 'Autres voix' }),
      el('label', {}, ['Langue', langSel]),
      el('div', { className: 'bntts-row' }, [catSel, bAdd]),
      el('div', {
        className: 'bntts-hint',
        textContent: 'Les voix sont téléchargées une fois puis fonctionnent sans internet. Écouter : rhasspy.github.io/piper-samples',
      })
    );

    let pollTimer = null;
    let lastJobState = null;
    let pendingSelect = null; // { key, speaker } to select once its download finishes
    let installed = [];
    const catalogs = {};
    const alive = () => document.body.contains(box);

    // Voice spec for a suggested voice once installed ("key" or "key:speakerId").
    function suggestedSpec(sug, voices) {
      const v = voices.find((x) => x.key === sug.key);
      if (!v) return null;
      if (!sug.speaker) return v.key;
      const sp = (v.speakers || []).find((x) => String(x.name).toLowerCase() === sug.speaker);
      return sp ? v.key + ':' + sp.id : v.key;
    }

    function selectVoice(spec) {
      cfg.voice = spec;
      saveSettings();
      fillVoices(installed);
      renderSuggestions(installed, false);
      piperCmd('warmup', { voice: cfg.voice });
    }

    async function download(key) {
      lastJobState = 'running';
      apply(await piperCmd('addVoice', { voice: key }));
    }

    function renderSuggestions(voices, running) {
      suggestBox.textContent = '';
      // "Automatique" = first installed French voice, default speaker (same rule as the engine).
      const auto = voices.find((v) => v.lang === 'fr_FR') || voices[0];
      PIPER_SUGGESTED.forEach((sug) => {
        const spec = suggestedSpec(sug, voices);
        const inUse = !!spec && (cfg.voice === spec || (!cfg.voice && !!auto && spec === auto.key));
        const btn = el('button', { type: 'button' });
        if (inUse) { btn.textContent = '✓ Utilisée'; btn.disabled = true; }
        else if (spec) { btn.textContent = 'Utiliser'; btn.addEventListener('click', () => selectVoice(spec)); }
        else {
          btn.textContent = 'Installer (~' + sug.approxMB + ' Mo)';
          btn.disabled = running;
          btn.addEventListener('click', () => { pendingSelect = sug; download(sug.key); });
        }
        suggestBox.append(el('div', { className: 'bntts-suggest-item' + (inUse ? ' bntts-in-use' : '') }, [
          el('div', {}, [
            el('strong', { textContent: (sug.key === PIPER_RECOMMENDED ? '★ ' : '') + sug.title }),
            el('span', { textContent: ' – ' + sug.who }),
            el('div', { className: 'bntts-hint', textContent: sug.note }),
          ]),
          btn,
        ]));
      });
    }

    // Voices downloaded by an older version, for which a licence-clean retrained revision exists.
    function renderUpdates(voices, running) {
      updateBox.textContent = '';
      voices.filter((v) => v.outdated).forEach((v) => {
        const b = el('button', { type: 'button', textContent: 'Mettre à jour', disabled: running });
        b.addEventListener('click', () => download(v.key));
        updateBox.append(el('div', { className: 'bntts-status bntts-warn bntts-row' }, [
          el('span', { textContent: 'Nouvelle version de ' + v.key + ' (réentraînée, licence clarifiée).' }),
          b,
        ]));
      });
    }

    function fillVoices(voices) {
      voiceSel.textContent = '';
      voiceSel.append(new Option('Automatique (première voix française)', ''));
      voices.forEach((v) => {
        if (v.speakers && v.speakers.length) {
          v.speakers.forEach((s) => voiceSel.append(new Option(v.key + ' – ' + s.name, v.key + ':' + s.id)));
        } else voiceSel.append(new Option(v.key, v.key));
      });
      const values = Array.from(voiceSel.options).map((o) => o.value);
      voiceSel.value = values.includes(cfg.voice) ? cfg.voice : '';
      bRemove.style.display = voiceSel.value ? '' : 'none';
      installedBlock.style.display = voices.length ? '' : 'none';
    }

    async function fillCatalog(force) {
      const lang = langSel.value;
      if (force) Object.keys(catalogs).forEach((k) => delete catalogs[k]);
      catSel.textContent = '';
      catSel.append(new Option('Chargement du catalogue…', ''));
      if (!catalogs[lang]) {
        const r = await piperCmd('catalog', { lang });
        if (!alive()) return;
        if (!r.ok) { catSel.textContent = ''; catSel.append(new Option('Catalogue indisponible (internet ?)', '')); return; }
        catalogs[lang] = r.voices;
      }
      catSel.textContent = '';
      const suggested = PIPER_SUGGESTED.map((x) => x.key);
      const rank = (v) => (suggested.includes(v.key) ? 0 : v.quality === 'low' || v.quality === 'x_low' ? 2 : 1);
      catalogs[lang].slice().sort((a, b) => rank(a) - rank(b) || a.key.localeCompare(b.key)).forEach((v) => {
        const label = (suggested.includes(v.key) ? '★ ' : '') + v.key + ' – ' + v.quality +
          (rank(v) === 2 ? ' (déconseillée en sono)' : '') + (v.speakers > 1 ? ', ' + v.speakers + ' voix' : '') +
          ', ' + v.sizeMB + ' Mo' + (v.installed ? ' ✓' : '');
        const o = new Option(label, v.key);
        o.disabled = !!v.installed;
        catSel.append(o);
      });
      const free = Array.from(catSel.options).filter((o) => !o.disabled);
      const rec = free.find((o) => o.value === PIPER_RECOMMENDED);
      if (rec || free[0]) catSel.value = (rec || free[0]).value;
    }

    function apply(st) {
      clearTimeout(pollTimer);
      if (!alive()) return;
      if (!st.ok) {
        status.className = 'bntts-status bntts-warn';
        status.textContent = 'Moteur Piper : ' + st.error;
        return;
      }
      installed = st.voices;
      fillVoices(st.voices);
      const job = st.job;
      const running = job && job.state === 'running';
      renderSuggestions(st.voices, running);
      renderUpdates(st.voices, running);
      bAdd.disabled = running;
      progress.style.display = running ? '' : 'none';
      if (running) {
        const mb = (n) => Math.round(n / 1048576);
        progress.max = job.total || 1;
        progress.value = job.loaded || 0;
        status.className = 'bntts-status';
        status.textContent = 'Téléchargement de ' + job.key + ' : ' + mb(job.loaded) + (job.total ? ' / ' + mb(job.total) : '') + ' Mo…';
        pollTimer = setTimeout(refresh, 700);
      } else if (job && job.state === 'error' && lastJobState === 'running') {
        status.className = 'bntts-status bntts-warn';
        status.textContent = 'Échec du téléchargement de ' + job.key + ' : ' + job.error;
      } else if (!st.voices.length) {
        status.className = 'bntts-status bntts-warn';
        status.textContent = 'Aucune voix installée. Installez une voix conseillée ci-dessous (Siwis recommandée).';
      } else {
        status.className = 'bntts-status bntts-ok';
        status.textContent = '● Piper prêt – ' + st.voices.length + ' voix installée' + (st.voices.length > 1 ? 's' : '') + ', fonctionne hors ligne';
      }
      if (job && lastJobState === 'running' && job.state === 'done') {
        const spec = pendingSelect && pendingSelect.key === job.key ? suggestedSpec(pendingSelect, st.voices) : null;
        pendingSelect = null;
        if (spec) selectVoice(spec);
        else piperCmd('warmup', { voice: cfg.voice });
        fillCatalog(true);
      }
      lastJobState = job ? job.state : null;
    }

    async function refresh() { apply(await piperCmd('status')); }

    voiceSel.addEventListener('change', () => {
      cfg.voice = voiceSel.value;
      saveSettings();
      bRemove.style.display = voiceSel.value ? '' : 'none';
      piperCmd('warmup', { voice: cfg.voice });
    });
    bRemove.addEventListener('click', async () => {
      const key = voiceSel.value.split(':')[0];
      if (!key || !confirm('Supprimer la voix ' + key + ' ?')) return;
      cfg.voice = '';
      saveSettings();
      apply(await piperCmd('removeVoice', { voice: key }));
      fillCatalog(true);
    });
    langSel.addEventListener('change', () => fillCatalog(false));
    bAdd.addEventListener('click', () => {
      if (catSel.value) download(catSel.value);
    });

    refresh();
    fillCatalog(false);
  }

  function openPanel() {
    let panel = document.getElementById('bntts-panel');
    if (panel) { panel.remove(); return; }
    if (!settings) return;
    panel = el('div', { id: 'bntts-panel' });
    panel.innerHTML = `
      <div class="bntts-head"><strong>Annonces vocales</strong><button type="button" data-act="close">×</button></div>
      <label>Moteur<select data-k="engine"></select></label>
      <div class="bntts-engine"></div>
      <label>Vitesse <span data-v="rate"></span><input type="range" min="0.7" max="1.3" step="0.05" data-k="rate"></label>
      <label>Volume <span data-v="volume"></span><input type="range" min="0" max="1" step="0.05" data-k="volume"></label>
      <div class="bntts-sub">Sponsors des terrains (optionnel)</div>
      <div class="bntts-courts"></div>
      <div class="bntts-actions">
        <button type="button" data-act="test">Tester</button>
        <button type="button" data-act="stop">Stop</button>
      </div>`;
    document.body.appendChild(panel);

    const engineSel = panel.querySelector('[data-k="engine"]');
    Object.entries(ENGINES).forEach(([id, e]) => engineSel.append(new Option(e.label, id)));
    engineSel.value = settings.engine;
    const engineBox = panel.querySelector('.bntts-engine');
    renderEngineFields(engineBox);
    engineSel.addEventListener('change', () => {
      settings.engine = engineSel.value;
      saveSettings();
      renderEngineFields(engineBox);
    });

    ['rate', 'volume'].forEach((k) => {
      const input = panel.querySelector('[data-k="' + k + '"]');
      const out = panel.querySelector('[data-v="' + k + '"]');
      input.value = settings[k];
      out.textContent = Number(settings[k]).toFixed(2);
      input.addEventListener('input', () => {
        settings[k] = Number(input.value);
        out.textContent = settings[k].toFixed(2);
        saveSettings();
      });
    });

    const courtsBox = panel.querySelector('.bntts-courts');
    const nums = courtNumbers();
    if (!nums.length) courtsBox.textContent = 'Aucun terrain détecté sur cette page.';
    nums.forEach((n) => {
      const input = el('input', { type: 'text', placeholder: 'Sponsor', value: getSponsor(n) });
      input.addEventListener('input', () => setSponsor(n, input.value));
      courtsBox.append(el('label', { className: 'bntts-court' }, [el('span', { textContent: courtLabel(n) }), input]));
    });

    panel.addEventListener('click', (e) => {
      const act = e.target.getAttribute('data-act');
      if (act === 'close') panel.remove();
      if (act === 'stop') stopAll();
      if (act === 'test') {
        const n = nums[0] || '1';
        const sp = getSponsor(n);
        speak(courtLabel(n) + (sp ? ', ' + sp : '') + '. Début du match, s’il vous plait.');
      }
    });
  }

  function ensureFab() {
    const onLive = document.getElementById('live_courts') || document.getElementById('live_matchs');
    let fab = document.getElementById('bntts-fab');
    if (!onLive) { if (fab) fab.remove(); return; }
    if (fab) return;
    fab = el('button', { id: 'bntts-fab', type: 'button', title: 'Réglages des annonces vocales' });
    fab.innerHTML = '<i class="fa fa-bullhorn"></i> TTS';
    fab.addEventListener('click', openPanel);
    document.body.appendChild(fab);
  }

  // Second entry point in the Déroulement toolbar, next to "Actualiser le déroulement".
  function ensureToolbarBtn() {
    const reload = document.getElementById('reload_live');
    if (!reload || document.getElementById('bntts-toolbar')) return;
    const b = el('a', { id: 'bntts-toolbar', href: '#', className: 'btn btn-light mr-1', title: 'Réglages des annonces vocales (TTS)' });
    b.innerHTML = '<i class="fa fa-bullhorn"></i> TTS';
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openPanel(); });
    reload.insertAdjacentElement('afterend', b);
  }

  // =====================================================================================
  // Styles
  // =====================================================================================
  const style = document.createElement('style');
  style.textContent = `
    .bntts-host { display:flex !important; align-items:center; gap:4px; }
    .bntts-host > .select2-container, .bntts-host > select { flex:1 1 auto; min-width:0; }
    .${BTN_CLASS} { flex:0 0 auto; display:inline-flex; align-items:center; justify-content:center;
      width:26px; height:26px; border-radius:4px; background:#26a69a; color:#fff !important; text-decoration:none; }
    .${BTN_CLASS}:hover { background:#1e877d; }
    #bntts-fab { position:fixed; left:16px; bottom:16px; z-index:10050; border:0; border-radius:20px;
      padding:8px 14px; background:#26a69a; color:#fff; font-weight:600; box-shadow:0 2px 8px rgba(0,0,0,.25); cursor:pointer; }
    #bntts-panel { position:fixed; left:16px; bottom:64px; z-index:10051; width:320px; max-height:75vh; overflow:auto;
      background:#fff; color:#222; border-radius:8px; box-shadow:0 4px 20px rgba(0,0,0,.3); padding:12px; font-size:13px; }
    #bntts-panel label { display:block; margin:6px 0; }
    #bntts-panel select, #bntts-panel input[type=range] { display:block; width:100%; }
    #bntts-panel input[type=password], #bntts-panel input[type=text], #bntts-panel textarea {
      display:block; width:100%; padding:2px 4px; border:1px solid #ccc; border-radius:3px; margin-top:2px; }
    #bntts-panel .bntts-engine { border-left:3px solid #26a69a; padding-left:8px; margin:6px 0; }
    #bntts-panel .bntts-hint { color:#666; font-size:12px; }
    #bntts-panel .bntts-row { display:flex; gap:4px; align-items:center; margin:6px 0; }
    #bntts-panel .bntts-row select { flex:1; min-width:0; }
    #bntts-panel .bntts-engine button { padding:4px 8px; border:0; border-radius:4px; background:#26a69a; color:#fff; cursor:pointer; }
    #bntts-panel .bntts-engine button:disabled { background:#b0bec5; cursor:default; }
    #bntts-panel .bntts-engine button.bntts-link { background:none; color:#c62828; padding:0; font-size:12px; text-decoration:underline; }
    #bntts-panel .bntts-status { padding:6px 8px; border-radius:4px; background:#eceff1; margin:4px 0; }
    #bntts-panel .bntts-status.bntts-ok { background:#e0f2f1; color:#00695c; }
    #bntts-panel .bntts-status.bntts-warn { background:#fff3e0; color:#e65100; }
    #bntts-panel .bntts-progress { width:100%; height:8px; }
    #bntts-panel .bntts-suggest-item { display:flex; align-items:center; justify-content:space-between; gap:8px;
      border:1px solid #d7ecea; border-radius:4px; padding:6px 8px; margin:4px 0; }
    #bntts-panel .bntts-suggest-item.bntts-in-use { background:#e0f2f1; }
    #bntts-panel .bntts-suggest-item button { flex:0 0 auto; white-space:nowrap; }
    #bntts-panel .bntts-status.bntts-row { justify-content:space-between; }
    #bntts-panel details { margin-top:6px; }
    #bntts-panel .bntts-help { background:#f5f9f9; border:1px solid #d7ecea; border-radius:4px; padding:4px 8px; margin:0 0 6px; }
    #bntts-panel .bntts-help summary { color:#00695c; font-weight:600; }
    #bntts-panel .bntts-help p { margin:6px 0; }
    #bntts-panel .bntts-help ol { margin:6px 0; padding-left:18px; }
    #bntts-panel .bntts-help li { margin:3px 0; }
    #bntts-panel .bntts-links { display:flex; flex-wrap:wrap; gap:4px 10px; margin:6px 0 2px; }
    #bntts-panel a { color:#00796b; }
    #bntts-panel .bntts-keyrow { display:flex; gap:4px; align-items:center; margin-top:2px; }
    #bntts-panel .bntts-keyrow input { flex:1; min-width:0; margin:0; }
    #bntts-panel a.bntts-keylink { flex:0 0 auto; padding:3px 8px; border-radius:4px; background:#26a69a; color:#fff;
      text-decoration:none; font-size:12px; white-space:nowrap; }
    #bntts-panel a.bntts-keylink:hover { background:#1e877d; }
    #bntts-panel summary { cursor:pointer; color:#666; }
    #bntts-panel .bntts-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; }
    #bntts-panel .bntts-head button { border:0; background:none; font-size:18px; cursor:pointer; }
    #bntts-panel .bntts-sub { margin-top:10px; font-weight:600; }
    #bntts-panel .bntts-court { display:flex; align-items:center; gap:6px; }
    #bntts-panel .bntts-court span { width:70px; flex:0 0 auto; }
    #bntts-panel .bntts-court input { flex:1; margin:0; }
    #bntts-panel .bntts-actions { display:flex; gap:6px; margin-top:10px; }
    #bntts-panel .bntts-actions button { flex:1; padding:5px; border:0; border-radius:4px; background:#26a69a; color:#fff; cursor:pointer; }
    .bntts-toast { position:fixed; left:50%; bottom:24px; transform:translateX(-50%); z-index:10060; background:#333; color:#fff;
      padding:8px 14px; border-radius:6px; font-size:13px; box-shadow:0 2px 8px rgba(0,0,0,.3); max-width:80vw; }
  `;
  document.head.appendChild(style);

  // =====================================================================================
  // Start: observe AJAX re-renders
  // =====================================================================================
  let scheduled = false;
  const refresh = () => {
    scheduled = false;
    decorate(document);
    ensureFab();
    ensureToolbarBtn();
  };
  loadSettings().then(() => {
    new MutationObserver(() => {
      if (!scheduled) { scheduled = true; requestAnimationFrame(refresh); }
    }).observe(document.body, { childList: true, subtree: true });
    refresh();
    // Piper: load the voice model now so the first announcement isn't delayed.
    if (settings.engine === 'piper' && (document.getElementById('live_courts') || document.getElementById('live_matchs'))) {
      piperCmd('warmup', { voice: settings.cfg.piper.voice });
    }
  });
  if ('speechSynthesis' in window) speechSynthesis.getVoices(); // warm up voice list
})();
