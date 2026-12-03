# BadNet TTS Annonces

Extension Chrome / Edge qui ajoute des annonces vocales à la page **Déroulement** de BadNet.

- Le bouton 📢 de chaque terrain dit : « Terrain N. Début du match, s'il vous plait. »
- Un nouveau bouton 📢 à côté du sélecteur de terrain de chaque match annonce le match complet.
- Bouton **TTS** (barre d'outils du déroulement, ou en bas à gauche) : choix du moteur, voix, vitesse, volume, sponsors des terrains.

## Installation

1. `chrome://extensions` (ou `edge://extensions`) → activer **Mode développeur**.
2. **Charger l'extension non empaquetée** → choisir le dossier `extension`.
3. Recharger la page BadNet (F5).

Après une mise à jour des fichiers : bouton ⟳ sur l'extension, puis F5 sur BadNet.

## Moteurs de voix

Si un moteur échoue (pas d'internet, clé invalide, plus de crédits), la voix du navigateur prend le relais automatiquement.

Dans le panneau TTS, chaque moteur a une rubrique « ℹ️ Comment configurer … ? » (ouverte tant que le moteur
n'est pas configuré) avec les étapes, les coûts et les liens utiles, et un bouton « 🔑 Obtenir » à côté du
champ de clé ouvre directement la page des clés API du service.

| Moteur | Ce qu'il faut renseigner | Où l'obtenir |
|---|---|---|
| **ElevenLabs** | Clé API | elevenlabs.io → Profile → API Keys. Les voix de la bibliothèque (voix françaises natives) nécessitent un abonnement payant ; collez leur ID dans « Autre ». |
| **Google Cloud TTS** | Clé API | console.cloud.google.com → activer « Cloud Text-to-Speech API » → Identifiants → Créer une clé API (restreindre la clé à cette API). Facturation à activer sur le projet. |
| **OpenAI TTS** | Clé API | platform.openai.com → API keys. Avec `gpt-4o-mini-tts`, le champ « Instructions » règle le style de la voix. |
| **Azure Speech** | Clé + région | portal.azure.com → créer une ressource « Speech » → Clés et point de terminaison. La région est celle de la ressource (ex. `francecentral`). |
| **Piper** | – (télécharger une voix) | Voir ci-dessous. Gratuit et hors ligne. |
| **Navigateur** | – | Dans Edge, choisir une voix « Online (Natural) ». |

## Piper (hors ligne, gratuit)

Piper tourne entièrement dans le navigateur (WebAssembly) : rien à installer, pas de serveur, pas de Python.
Internet n'est nécessaire que pour télécharger une voix ; ensuite les annonces fonctionnent hors ligne.

Dans le panneau TTS → moteur **Piper** :

- **Télécharger une voix** : choisir la langue puis la voix dans le catalogue officiel Piper (qualité, nombre
  de voix et taille indiqués). `fr_FR-siwis-medium` est proposée par défaut. Autres voix françaises :
  upmc, tom, gilles, mls… Écouter les voix : https://rhasspy.github.io/piper-samples/
- **Voix** : choix parmi les voix installées (« Automatique » = première voix française). Les voix à plusieurs
  locuteurs (ex. `fr_FR-upmc-medium` : Jessica / Pierre) apparaissent une ligne par locuteur.
  « Supprimer cette voix » libère la place.

La voix est chargée dès l'ouverture de la page Déroulement, pour que la première annonce ne soit pas retardée.

Les voix sont enregistrées dans le stockage privé de l'extension (OPFS) et disparaissent si l'extension est
désinstallée. Elles proviennent de l'étiquette `v1.0.0` du dépôt `rhasspy/piper-voices` (Hugging Face).

## Sécurité des clés

Les clés sont stockées dans le stockage de l'extension (`chrome.storage.local`), illisible par les scripts de BadNet.
Ne partagez pas votre profil de navigateur. Les requêtes passent par `background.js`, qui n'autorise que les
serveurs des moteurs ci-dessus.

## Licence

Copyright (C) 2026 Romain Rivière.

Ce programme est un logiciel libre, distribué sous la [GNU General Public License v3](LICENSE) ou toute version
ultérieure. Vous pouvez l'utiliser, l'étudier, le modifier et le redistribuer, à condition que toute version
redistribuée (modifiée ou non) reste sous la même licence et que son code source soit publié.

Les composants tiers inclus dans `extension/vendor/` gardent leur propre licence : voir
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
