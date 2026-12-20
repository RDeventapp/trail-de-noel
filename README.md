# TraceTeam

Tous les parcours d'un événement sur une seule carte, pour les équipes qui balisent, débalisent et se déplacent sur la course.

En ligne : https://rdeventapp.github.io/trail-de-noel/

- `index.html` : écrans et style
- `app.js` : accueil, création d'événement, sauvegarde dans le téléphone, partage par lien
- `geo.js` : lecture des GPX, distance, dénivelé, tronc commun, intersections, sections
- `plan.js` : calcul du plan de balisage (équipes, barrières, postes, retrait) selon départs et barrières horaires
- `notes.js` : lecture des messages de l'organisation (lieu, étape, limite d'heure)
- `balise.js` : outil Balisage (infos saisies, puis plan : balisage, débalisage, signaleurs)
- `map.js` : carte, position GPS, boussole, profil, détails
- `events/` : infos de règlements, ajoutées à un événement par un lien `#import-nom`
- `data.js`, `net.js`, `t/` : événement Trail de Noël (Cassis), vérifié avec les données de rues IGN

Aucun serveur : les événements créés restent dans le navigateur. Le lien de partage contient tout l'événement.

## Partage
- `#v=…` : lecture seule pour les équipes (carte, position live, plan, affichage ; aucune modification). `#p=…` : copie modifiable.
- Le lien contient l'événement tel qu'il est au moment du partage.
- `affiche.js` : panneaux A4 (intersections, barrières horaires), export JPG et PDF.

## Traces
- `traces.js` repère les écarts entre GPX (moins de 35 m, même chemin), les petits allers-retours et les départs décalés, puis fusionne ceux choisis dans l'onglet Traces (`corrige.js`). La trace d'origine est gardée dans `o`.
- Carte, plan et GPX exportés utilisent la même géométrie (`analyse().path`) ; les kilomètres restent ceux du GPX d'origine.
- `dessin.js` : modification à la main sur la carte (redessiner, surligner pour supprimer, déplacer), appliquée à tous les parcours affichés qui passent au même endroit. Ravitos et barrières gardent leur lieu, leurs kilomètres suivent. Entre deux points, le tracé suit les chemins (itinéraire piéton IGN).
