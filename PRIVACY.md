# Politique de confidentialité – BadNet TTS Annonces

*Dernière mise à jour : 1er décembre 2026*

BadNet TTS Annonces est une extension Chrome / Edge qui lit à voix haute les annonces de matchs sur la page
« Déroulement » de BadNet. Elle est développée de manière indépendante et n'est pas affiliée à BadNet.

## En résumé

- Le développeur ne collecte **aucune** donnée : pas de compte, pas de statistiques, pas de publicité, pas de serveur.
- Vos réglages et vos clés API restent sur votre ordinateur.
- Le texte d'une annonce n'est envoyé qu'au service de synthèse vocale que **vous** avez choisi.

## Données stockées sur votre ordinateur

L'extension enregistre dans le stockage local du navigateur (`chrome.storage.local`) :

- vos réglages : moteur de voix, voix, vitesse, volume ;
- les clés API des services de synthèse vocale que vous avez saisies ;
- les noms de sponsors associés aux terrains, par tournoi.

Les voix Piper téléchargées sont enregistrées dans le stockage privé de l'extension (OPFS).

Ces données ne sont jamais transmises au développeur. Le site BadNet ne peut pas les lire. Elles sont
supprimées lorsque vous désinstallez l'extension.

## Données lues sur la page BadNet

Pour construire une annonce, l'extension lit sur la page Déroulement le numéro du match, le numéro du
terrain et le nom des joueurs. Ces informations ne sont ni stockées ni envoyées ailleurs, sauf au service
de synthèse vocale choisi, comme décrit ci-dessous, et uniquement lorsque vous cliquez sur un bouton d'annonce.

## Services tiers

Selon le moteur choisi dans le panneau TTS, le texte de l'annonce (par exemple « Terrain 3. Match numéro 12.
Marie Dupont contre Julie Martin. ») est envoyé, avec votre clé API, à l'un de ces services :

| Moteur | Destinataire | Politique de confidentialité |
|---|---|---|
| Piper | Aucun : la synthèse a lieu sur votre ordinateur | – |
| Voix du navigateur | Selon la voix : les voix locales restent sur l'ordinateur ; les voix « Online » d'Edge sont générées par Microsoft | https://privacy.microsoft.com/ |
| ElevenLabs | ElevenLabs (`api.elevenlabs.io`) | https://elevenlabs.io/privacy-policy |
| Google Cloud TTS | Google (`texttospeech.googleapis.com`) | https://policies.google.com/privacy |
| OpenAI TTS | OpenAI (`api.openai.com`) | https://openai.com/policies/privacy-policy |
| Azure Speech | Microsoft (`*.tts.speech.microsoft.com`) | https://privacy.microsoft.com/ |

Ces services utilisent les données selon leurs propres conditions, avec le compte associé à votre clé.
L'extension ne communique avec aucun autre serveur, à une exception près : pour télécharger une voix Piper,
elle contacte Hugging Face (`huggingface.co`), sans envoyer aucune donnée personnelle.

## Utilisation des données

Les données ne sont ni vendues, ni transférées à des tiers en dehors des cas ci-dessus, ni utilisées à des
fins sans rapport avec la fonction de l'extension, ni utilisées pour évaluer une solvabilité ou accorder un prêt.

## Contact

Pour toute question, ouvrez une issue sur https://github.com/romain-riviere/badnet-tts/issues.
