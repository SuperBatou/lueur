# Lueur — les royaumes à rallumer

Jeu 2D d’exploration et d’artisanat, vue de dessus, jouable dans le navigateur. Le Bourg d’Aube est en ruines : récolte, fabrique, restaure ses bâtiments et rallume les portails vers sept royaumes.

## Lancer
```
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # typage + build de production dans dist/
npm run check:eco  # vérifie que toute l’économie est cohérente et atteignable
npm run skills     # recopie .agents/skills dans .claude/skills
```

## Commandes
ZQSD / WASD / flèches : se déplacer · E ou Espace : agir (garder pour récolter) · R : ranger un meuble, ou déplacer un arbre ou un rocher du Bourg après la fin · Mines (vue de côté) : Espace ou haut pour sauter, haut/bas sur une échelle pour grimper, E pour agir · Maj : Élan (dès le niveau 5 de Course) · I Sac · C Artisanat (recherche, clic droit sur une recette pour l’épingler) · J Quêtes · K Codex · P Métiers et talents · N Songes · B Atelier du bâton (Tab pendant un songe) · V accéléré des Songes (×1, ×2, ×5) · O Offrandes · Échap Options.

**Manette** (Xbox, PlayStation, Switch Pro) : stick ou croix pour bouger · A agir · B annuler · Y ranger · RB/RT Élan · Select rentrer au Bourg · Start menu. Dans les menus : croix pour le curseur, A valider, B fermer, X clic droit, LB/RB panneau, LT/RT onglet.

**Mobile** : détecté seul (réglable dans les Options). Joystick sous le pouce gauche, bouton d’action à droite qui dit ce qu’il fait, menu ☰ en haut à droite, appui long pour le clic droit. Se joue en paysage et s’installe sur l’écran d’accueil.

## Structure
| Dossier | Rôle |
|---|---|
| `src/data/` | contenu : ressources, recettes, royaumes, gisements, chantiers, quêtes |
| `src/jeu/` | moteur de règles sans Phaser : état, sauvegarde, quêtes, offrandes |
| `src/monde/` | rendu Phaser : génération de carte, scènes, interactions |
| `src/ui/` | interface HTML : HUD, panneaux, icônes |
| `tools/` | import des assets, validateur d’économie, synchro des skills |
| `docs/` | `GDD.md` (design) et `CREDITS.md` (sources et licences) |
| `.agents/skills/` | package de skills du projet (voir son README) |

## Licences
Le code est à toi. Les assets ont chacun leur licence (`docs/CREDITS.md`). Sprout Lands est réservé à un usage non commercial et ne peut pas être redistribué : garde ce projet privé ou remplace ces assets avant de le publier.
