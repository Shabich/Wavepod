# Wavepod

Messagerie privée et réseau social de proximité qui fonctionnent **sans internet, sans réseau mobile et sans satellite**. Le téléphone se connecte en Bluetooth à un petit module radio LoRa, qui transmet les messages de proche en proche sur plusieurs kilomètres.

<p align="center">
  <img src="docs/images/accueil.png" width="250" alt="Écran d'accueil : liste des conversations" />
  &nbsp;
  <img src="docs/images/conversation.png" width="250" alt="Conversation avec messages, émojis et position partagée" />
  &nbsp;
  <img src="docs/images/carte.png" width="250" alt="Position partagée sur la carte hors ligne" />
</p>

<p align="center"><em>Accueil, conversation avec une position partagée, et carte hors ligne. Captures du simulateur iOS, conversation de démonstration.</em></p>

## Ce que fait l'application

- **Messages privés** chiffrés de bout en bout dans le téléphone, avant de partir à la radio. Les clés ne quittent jamais le téléphone.
- **Groupes** jusqu'à 8 personnes, avec renvoi automatique aux membres qui n'ont pas accusé réception.
- **Accusés de livraison** à deux niveaux : « reçu par son module », puis « livré » et « lu ».
- **Partage de position** : sa position GPS, ou un point choisi sur la carte (lieu de rendez-vous).
- **Cartes hors ligne** de la France métropolitaine, une par département (8 à 93 Mo), à télécharger avant de partir.
- **Présence discrète** : « vu il y a 4 min », jamais « en ligne ». Un mode discret coupe toute émission spontanée.
- **Contacts par QR code**, échangés en personne.
- **Profil** : pseudo, courte bio, icône et couleur.

Wavepod configure lui-même le module : l'application Meshtastic n'est pas nécessaire.

## Quel module radio utiliser

Wavepod fonctionne avec **n'importe quel module sous firmware [Meshtastic](https://meshtastic.org)** qui remplit trois conditions :

1. **Bande 868 MHz** (Europe). Beaucoup de modèles existent en 868 et en 915 MHz : prendre la version 868.
2. **Bluetooth** (BLE), pour parler au téléphone.
3. **Firmware Meshtastic 2.6.0 ou plus récent**. Wavepod vérifie la version à chaque connexion.

Il faut un module par personne. Le module reste dans la poche ou le sac, le téléphone s'y connecte tout seul.

**À valider** : à ce stade, Wavepod a été testé avec des nœuds Meshtastic simulés. Les essais sur matériel réel (deux modules, deux téléphones) restent à faire, et les modèles ci-dessous ne sont pas encore validés un par un.

### Modules prêts à l'emploi

| | Module | Points forts |
|---|---|---|
| <img src="https://raw.githubusercontent.com/meshtastic/meshtastic/master/static/img/hardware/seeed/t1000-e-new.webp" width="160" alt="Seeed SenseCAP T1000-E" /> | **[Seeed SenseCAP Card Tracker T1000-E](https://meshtastic.org/docs/hardware/devices/seeed-studio/sensecap/card-tracker/)** <br> Module de référence de Wavepod | Format carte de crédit, étanche, batterie et GPS intégrés, sans écran. Le plus simple : on le charge, on l'oublie. |
| <img src="https://raw.githubusercontent.com/meshtastic/meshtastic/master/static/img/hardware/rak/pocket-v2.webp" width="160" alt="RAK WisMesh Pocket" /> | **[RAK WisMesh Pocket](https://meshtastic.org/docs/hardware/devices/rak-wireless/wismesh/pocket/)** <br> Module de comparaison | Boîtier robuste avec écran, grosse batterie et GPS. |
| <img src="https://raw.githubusercontent.com/meshtastic/meshtastic/master/static/img/hardware/heltec/meshpocket.webp" width="160" alt="Heltec MeshPocket" /> | **[Heltec MeshPocket](https://meshtastic.org/docs/hardware/devices/heltec-automation/meshpocket/)** | Format batterie externe avec écran à encre électronique. |
| <img src="https://raw.githubusercontent.com/meshtastic/meshtastic/master/static/img/hardware/t-echo-lilygo.webp" width="160" alt="LilyGO T-Echo" /> | **[LilyGO T-Echo](https://meshtastic.org/docs/hardware/devices/lilygo/techo/)** | Compact, écran à encre électronique, GPS. |

### Le fabriquer soi-même

On peut aussi assembler son module à partir d'une carte électronique, d'une batterie, d'une antenne et d'un boîtier (imprimé en 3D ou acheté). C'est moins cher et plus personnalisable, mais demande un peu de bricolage.

| | Base | Pour qui |
|---|---|---|
| <img src="https://raw.githubusercontent.com/meshtastic/meshtastic/master/static/img/hardware/rak/RAK4631.webp" width="160" alt="Module RAK4631" /> | **[RAK WisBlock](https://meshtastic.org/docs/hardware/devices/rak-wireless/wisblock/)** (carte de base et module RAK4631) | Modulaire, sans soudure, très économe en énergie. Le meilleur choix pour un module autonome sur batterie. |
| <img src="https://raw.githubusercontent.com/meshtastic/meshtastic/master/static/img/hardware/heltec/heltec-V4.webp" width="160" alt="Heltec WiFi LoRa 32 V4" /> | **[Heltec WiFi LoRa 32](https://meshtastic.org/docs/hardware/devices/heltec-automation/lora32/)** | Carte avec petit écran, très répandue et bon marché. Consomme plus : prévoir une batterie plus grosse. |

Étapes :

1. Choisir la **version 868 MHz** de la carte et une antenne 868 MHz.
2. **Ne jamais allumer le module sans antenne** : l'émission sans antenne peut endommager la radio.
3. Installer le firmware Meshtastic avec le **[flasheur web](https://flasher.meshtastic.org/)** (navigateur Chrome ou Edge, câble USB). Voir la [documentation Meshtastic](https://meshtastic.org/docs/getting-started/flashing-firmware/).
4. Brancher une batterie LiPo adaptée et fermer le boîtier.
5. Dans Wavepod, ouvrir l'écran **Module** et choisir le module : l'application règle elle-même la région, le nom neutre et les paramètres de confidentialité.

Photos : documentation Meshtastic ([meshtastic/meshtastic](https://github.com/meshtastic/meshtastic), GPL-3.0), affichées par lien.

## Portée et limites

- La portée dépend énormément du terrain : quelques centaines de mètres en ville dense, plusieurs kilomètres en terrain dégagé, davantage entre deux sommets. Chaque module relaie les messages des autres, ce qui étend le réseau. **À valider** par des mesures sur le terrain.
- Les messages sont courts : 169 octets pour un message privé, 149 pour un groupe. Un émoji compte pour 4.
- Texte uniquement : pas de voix, de photos ni d'appels. La radio LoRa est lente et partagée par tous.
- Le temps d'émission est limité par la réglementation européenne (10 % sur la bande utilisée). Wavepod respecte un budget d'antenne par fonctionnalité.

## Pour les développeurs

L'application est en React Native (TypeScript), dans [`app/`](app/).

```sh
cd app
npm install
npm test             # tests unitaires
npm run ios          # build de développement (lancer `npm start` avant)
npm run ios:release  # build autonome, sans Metro
npm run sim:start    # deux nœuds Meshtastic simulés (Docker)
npm run sim:test
```

Sur un build de développement, `xcrun simctl openurl booted wavepod://demo` crée la conversation de démonstration des captures ci-dessus.

Documentation :

- [`WAVEPOD.md`](WAVEPOD.md) : document de référence (architecture, protocole, budget d'antenne).
- [`PLAN.md`](PLAN.md) : plan et choix techniques.
- [`tasks/`](tasks/) : tâches et avancement.
- [`CLAUDE.md`](CLAUDE.md) : conventions du projet.

Données cartographiques © contributeurs [OpenStreetMap](https://www.openstreetmap.org/copyright) (licence ODbL), via [Protomaps](https://protomaps.com).
