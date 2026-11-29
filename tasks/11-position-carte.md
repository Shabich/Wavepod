# 11 · Position et cartes hors ligne

Objectif : partager sa position avec un contact ou un groupe et la voir sur une carte, sans réseau.

## Conception décidée

- Cartes par région : l'utilisateur choisit une région dans un catalogue et la télécharge avant de partir (Wi‑Fi). Fichiers PMTiles extraits d'OpenStreetMap (Protomaps), affichés par MapLibre React Native v11, 100 % hors ligne. Mention « © OpenStreetMap » obligatoire (ODbL).
- Taille indicative au zoom 14 : 270 à 400 Mo par ancienne région (chiffres MapTiler), 30 à 50 Mo par ville. France entière estimée à 5 à 8 Go, trop lourde pour un téléchargement complet.
- Position prise sur le GPS du téléphone (le GPS du module reste coupé), seulement quand l'utilisateur la partage. Elle n'est jamais envoyée automatiquement.
- **Décision (implémentée)** : la position voyage comme un message texte, dont le corps est une URI `geo:` (RFC 5870) précédée du caractère invisible U+001F, par exemple `geo:45.92310,6.86973;u=12`. Cela fait 27 octets utiles, avec une précision de 1 m (5 décimales) et un rayon d'incertitude en mètres. Ce choix réutilise toute la chaîne existante sans nouveau type de paquet : outbox, accusés, groupes, copies de secours et notifications. L'heure est celle du message. Un client qui ne reconnaît pas le format affiche le texte brut.
- **Décision (implémentée)** : le style de carte reprend les calques Protomaps (`@protomaps/basemaps`, BSD-3), en français, clair et sombre, sans pictogrammes (aucun sprite). Les polices Noto Sans (3 graisses, plages 0-255, 256-511 et 8192-8447, environ 0,8 Mo) se téléchargent avec la première région.
- **Décision (implémentée)** : une carte par département métropolitain (96 fichiers, Corse comprise), le découpage le plus léger, avec un zoom maximal de 13 au lieu de 14 (chaque niveau double environ la taille). La liste est intégrée à l'app, avec recherche et bouton « Autour de moi » : aucune adresse à saisir. Les emprises viennent des contours Admin Express (IGN, licence ouverte Etalab).
- **Décision (implémentée)** : hébergement sur une release GitHub du dépôt public (`maps-v1`). Protomaps déconseille le lien direct vers ses fichiers quotidiens, car leurs adresses changent. Les fichiers se produisent avec `npm run maps:build` (extraction par requêtes partielles depuis le dernier build Protomaps, puis `--upload` pour les publier). Le script met aussi à jour `app/src/maps/sizes.json`, qui donne les tailles affichées dans l'app.
- Mesuré (build Protomaps du 2026-11-28) : 3,03 Go pour les 96 départements, de 8 Mo (Hauts-de-Seine) à 93 Mo (Nord), 37 Mo pour la Haute-Savoie.
- À valider : la lisibilité des sentiers au zoom 13.
- Le téléchargement passe par un fichier `.part`, renommé une fois complet : une coupure ne laisse jamais une région à moitié installée. Il n'y a pas de reprise partielle (le téléchargement recommence au début). Sur iOS, les fichiers sont exclus de la sauvegarde iCloud.

## Sous-tâches

- [x] **[décision]** Hébergement : release GitHub `maps-v1`, un fichier par département.
- [ ] **[données]** Lancer `npm run maps:build -- --upload` (nécessite `brew install pmtiles`), puis committer `app/src/maps/sizes.json`.
- [x] **[code]** Message « position » (URI geo dans un message texte), partage ponctuel depuis une conversation ou un groupe, carte de position dans la conversation.
- [x] **[code]** Partage d'un point choisi sur la carte (toucher pour placer, puis « Envoyer »), en plus de la position GPS.
- [x] **[code]** Écran carte : position reçue, la sienne et la distance, hors ligne, attribution OSM. À faire : afficher plusieurs positions récentes à la fois.
- [x] **[code]** Catalogue de régions, téléchargement avec progression, suppression. Reste à faire : reprise partielle et contrôle de l'espace disque libre.
- [x] **[code]** Style de carte hors ligne (polices locales, clair et sombre). Les couleurs de la charte ne sont pas encore appliquées.
- [ ] **[vérif]** Parcours complet sur simulateur : catalogue local, téléchargement de l'extrait de démo Florence, affichage de la carte et partage de position. Le build et le lancement ont été vérifiés, pas encore l'affichage de la carte.
- [ ] **[terrain]** Partager une position en randonnée et la retrouver sur la carte sans réseau.
