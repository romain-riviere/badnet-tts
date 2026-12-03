# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Chrome/Edge Manifest V3 extension that adds French text-to-speech announcements to BadNet's "Déroulement" (live match scheduling) page. Plain JavaScript, no build step for the extension itself, no dependencies, no linter. All user-facing strings (UI, error messages, spoken text) are in French; keep them French.

The loadable extension is the `extension/` folder (not the repo root): `chrome://extensions` → Developer mode → "Load unpacked" → `extension/`. After edits: reload the extension (⟳), then F5 on the BadNet page.

## Commands

Dev scripts are dependency-free Node (>= 18) so they run on Windows, Linux and macOS; `package.json` only holds npm scripts (no `npm install` needed).

- Build the Chrome Web Store zip: `npm run build` ([tools/build.mjs](tools/build.mjs)). Strips the dev `"key"` from the manifest and writes `dist/badnet-tts-<version>.zip` with its own minimal zip writer (forward-slash paths, fixed timestamps, reproducible).
- Release: `npm run release -- patch|minor|major|<x.y.z>` ([tools/release.mjs](tools/release.mjs); flags `--dry-run`, `--no-push`, `--yes`). Requires a clean working tree. It bumps the version in both `manifest.json` and the `badnet-tts.js` userscript header, commits `Release vX`, tags `vX` and pushes (after confirmation). The tag push triggers [.github/workflows/release.yml](.github/workflows/release.yml), which checks the versions, runs `npm run build`, uploads and submits the zip through the Chrome Web Store API v2, and creates a GitHub release. Needs `CWS_*` repository secrets (listed at the top of the workflow).
- Piper engine test harness (no extension APIs needed):
  `npm run test:piper`, then open `http://localhost:8765/test.html` in Chrome/Edge. The page downloads voices, synthesizes, and POSTs results/WAVs to `tests/piper-engine/out/` (`result.json` is also printed to the console). It requires internet access (Hugging Face voice catalogue).

There is no automated test suite for the content script; verify it against a real BadNet page (`test.badnet.org` is in the match list).

## Architecture

Three execution contexts communicate via `chrome.runtime.sendMessage`:

1. **Content script — [extension/badnet-tts.js](extension/badnet-tts.js)** (single IIFE, also valid as a userscript — see the `==UserScript==` header and the `canUseBackground` / `extStore` fallbacks to plain `fetch` / `localStorage`). It:
   - Hijacks BadNet's existing court bullhorn (`a.btn_manual_announcement`) in the capture phase and adds a per-match 📢 button next to each match's court select2 (`.line-match`). A `MutationObserver` re-decorates after BadNet's AJAX re-renders.
   - Builds announcement text from the DOM (`buildMatchText`, `formatPlayer` converts `"NOM Prénom - ..."` → `"Prénom Nom"`), with optional per-event court sponsors.
   - Defines the `ENGINES` registry: each engine declares `fields` (rendered in the settings panel), `defaults`, `ready(cfg)`, and either `request()` (returns an HTTP request spec + optional `json` extractor, sent via the background proxy) or a custom `synth()` (Piper). Any engine failure falls back to the browser `speechSynthesis` voice with a toast.
   - Settings live in `chrome.storage.local` under `badnetTts.settings`; `normalize()` migrates older flat v1.x settings and legacy `localStorage`.
   - Renders the settings panel (FAB bottom-left + toolbar button) and all CSS inline.

2. **Background service worker — [extension/background.js](extension/background.js)**:
   - `bntts-fetch`: network proxy for cloud engines, restricted to an `ALLOWED` regex list. Returns audio as base64. Adding a cloud engine requires updating both `ALLOWED` and `host_permissions` in [manifest.json](extension/manifest.json).
   - `bntts-piper`: forwards whitelisted `PIPER_CMDS` to the offscreen document (created on demand, reason `WORKERS`).

3. **Offscreen document — [offscreen.html](extension/offscreen.html) / [offscreen.js](extension/offscreen.js)** hosts [piper-engine.js](extension/piper-engine.js): Piper TTS entirely in WebAssembly (espeak-ng phonemization via `vendor/piper/piper_phonemize`, ONNX inference via `vendor/ort` loaded as a global `ort` script). Voices download from the Hugging Face `rhasspy/piper-voices` repo: catalogue pinned at tag `v1.0.0`, files from `v1.0.0` except voices listed in `VOICE_REVISIONS` (retrained siwis / upmc, with fallback to `v1.0.0`; `.meta.json` records the revision so the panel can offer an update), and are stored in OPFS (`piper-voices/`: `.onnx`, `.onnx.json`, `.meta.json`). Voice spec format is `"key"` or `"key:speakerId"`. `piper-engine.js` deliberately uses no extension APIs so the test harness can load it in a normal page — keep it that way.

`vendor/` contains third-party binaries (onnxruntime-web, piper_phonemize); don't edit them. The manifest CSP allows `'wasm-unsafe-eval'` for them.

## Notes

- The manifest `"key"` pins the dev extension ID (`mjekglggedjfkbmpgjhmecoknibfnolb`); the store build removes it.
- Version is duplicated in [manifest.json](extension/manifest.json) and the userscript header of `badnet-tts.js`; bump both.
- Line endings: LF everywhere, per `.gitattributes`.
