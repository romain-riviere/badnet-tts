# Composants tiers / Third-party notices

BadNet TTS Annonces est distribué sous la licence GNU GPL v3 ou ultérieure (voir `LICENSE`).
Il inclut les composants tiers suivants, chacun sous sa propre licence. Leurs fichiers se trouvent dans
`extension/vendor/` et ne sont pas modifiés.

| Composant | Fichiers | Licence | Code source |
|---|---|---|---|
| ONNX Runtime Web 1.18.0 (Microsoft) | `vendor/ort/` | MIT | https://github.com/microsoft/onnxruntime |
| piper-phonemize (Michael Hansen / Rhasspy), compilé en WebAssembly | `vendor/piper/piper_phonemize.js`, `.wasm` | MIT | https://github.com/rhasspy/piper-phonemize |
| eSpeak NG (inclus dans piper_phonemize, avec ses données de langues) | `vendor/piper/piper_phonemize.wasm`, `.data` | GPL-3.0-or-later | https://github.com/espeak-ng/espeak-ng |

Les voix Piper ne sont pas incluses dans l'extension : elles sont téléchargées à la demande depuis
https://huggingface.co/rhasspy/piper-voices et chaque voix a sa propre licence (indiquée dans sa fiche `MODEL_CARD`).

## Licence MIT (ONNX Runtime, piper-phonemize)

```
MIT License

Copyright (c) Microsoft Corporation.
Copyright (c) 2023 Michael Hansen

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## eSpeak NG

eSpeak NG est distribué sous la GNU GPL v3 ou ultérieure, dont le texte complet se trouve dans `LICENSE`.
