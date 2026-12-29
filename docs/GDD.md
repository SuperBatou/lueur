# Lueur — document de design

*Version 0.1 · jeu 2D d’exploration et d’artisanat, vue de dessus, dans le navigateur.*

## 1. Intention
Un jeu cosy où l’on reconstruit un monde en ruines, un bâtiment à la fois, en explorant des royaumes très différents. Beaucoup d’objectifs, beaucoup de jauges à remplir, beaucoup de choses à collectionner, et une économie où chaque ressource a une origine et un usage.

**Piliers**
1. **Reconstruire** : le Bourg d’Aube en ruines est la base. Chaque étape restaurée se voit sur la carte et rallume la Lueur.
2. **Explorer** : des portails mènent à sept royaumes, chacun avec son sol, sa musique, ses matières, sa créature et ses reliques.
3. **Fabriquer** : magie et artisanat. Les matières brutes deviennent des objets raffinés, puis des composants, puis des clés de portail.
4. **Revenir chaque jour** : trois quêtes du jour, la Flamme du Foyer, et les Offrandes venues de la vraie vie.

**Ce que Lueur n’est pas** : pas de faim, pas de soif, pas de ferme, pas de mort, aucune pénalité. Le seul combat se passe dans les **Songes**, un second jeu à part, et on n’y perd jamais rien.

## 2. Univers
La Lueur s’est éteinte et le Bourg d’Aube est tombé en ruines. Le joueur est le dernier Allumeur. Mira, l’esprit du Foyer, le guide. Restaurer le Bourg réveille les portails ; apaiser les créatures des royaumes donne leur essence, qui ouvre le royaume suivant. Ton et règles d’écriture : skill `lueur-univers`.

| Royaume | Ambiance | Essence | Créature | État v0.3 |
|---|---|---|---|---|
| Bourg d’Aube | prairie, ruines du village | — | — | jouable |
| Bois des Cerisiers | fleurs, abeilles, mares | essence florale | Grenouille chanteuse | jouable |
| Forêt des Brumes | automne éternel, brume, soie, ambre | essence spectrale | Esprit égaré | jouable |
| Mines Profondes | galeries en vue de côté, échelles, lanternes, filons | essence tellurique | Chauve-souris des galeries | jouable (vue de côté) |
| Toundra Givrée | lac gelé où l’on glisse, braseros à rallumer, neige qui tombe vers le ciel | essence de givre | Esprit du givre | jouable (Sprout Lands hiver) |
| Rivage Englouti | plage de sable, marée qui suit l’horloge, estran, épaves, pêche en mer | essence marine | Tortue des marées, Ondin des flaques | jouable (plage World of Solaria) |
| Plaine Astrale | prairie de nuit, ciel tout proche, étoiles filantes | essence astrale | Feu follet | jouable (v0.7) |

**Un monde, un style.** Chaque royaume peut avoir son propre gameplay (vue de dessus, vue de côté…) et ses propres graphismes. La cohérence graphique entre royaumes n’est pas recherchée : passer un portail doit donner l’impression de changer de monde. Le Bourg d’Aube garde le style Sprout Lands et sert de point commun ; la cohérence se joue sur les règles (ressources, essences, chantiers), pas sur l’image. Le champ `vue` de chaque royaume (`src/data/monde.ts`) fait ce choix : `dessus` (scène `Monde`) ou `cote` (scène `Galeries`). **Le héros reste toujours le lapin du Bourg** : seuls le décor, les créatures et la façon de jouer changent.

**Gemmes des profondeurs.** Chaque filon des Mines cache une gemme rare de collection : grenat dans la roche, citrine dans le cuivre, péridot dans le fer, tourmaline rose dans l’or, aigue-marine dans les géodes, et le très rare Cœur de la montagne, lui aussi dans les géodes.

**Signes dans le monde.** Une bulle « … » flotte au-dessus d’une créature encore agitée quand on s’en approche, un cœur une fois qu’elle est apaisée. Des étoiles surgissent au-dessus du lapin quand un métier gagne un niveau. Un « ! » rouge se balance au-dessus d’un chantier dès que le sac contient tout ce qu’il faut pour finir l’étape en cours.

**Mines Profondes (vue de côté).** Une mine neuve à chaque descente, sinueuse et profonde : voir « Les Mines Profondes ». Graphismes du pack HUGE de s4m_ur4i (tuiles de 8 px).

## 3. Boucles
**Boucle d’action (secondes)** : se déplacer → viser un gisement → appuyer sur E (ou garder E) → butin qui s’envole, XP, Codex.
**Boucle d’outils (heures)** : un gisement qui résiste → fabriquer l’outil du palier suivant → il s’ouvre, et les anciens gisements tombent plus vite.
**Boucle de session (10–20 min)** : quêtes du jour → récolter dans un royaume → fabriquer à l’établi ou dans une station → déposer au chantier → récompense.
**Boucle longue (semaines)** : restaurer les 11 bâtiments (29 étapes) et agrandir ta maison → ouvrir les 7 royaumes → monter 6 métiers jusqu’au niveau 50 → compléter le Codex (75 matières et objets, 12 pièces de collection, 28 reliques, 6 créatures, 7 royaumes).

## 4. Le Bourg et ses chantiers
| Bâtiment | Étapes et déblocages |
|---|---|
| Le Foyer | Déblayer (Établi) · Rallumer l’âtre (Autel des portails, Bois des Cerisiers) · Toit de chaume (Souffle +10) |
| La Scierie | Roue (station Scierie) · Lame (+1 bois par arbre) · Charpente (+10 % XP bûcheronnage) |
| L’Herboristerie | Jardin (tisanes, teintures) · Étagères (cueillette double 10 %) · Alambic (tisanes ×2 en durée) |
| La Bibliothèque des Arcanes | Rayonnages (parchemins runiques) · Grimoires (reliques ×2) · Dôme (+10 % XP arcanes) |
| La Forge | Foyer de forge (charbon de bois, lingots, verre, lanternes) · Enclume (minage double 10 %) · Cheminée (+10 % XP minage) |
| L’Atelier de tissage | Métier à tisser (fil, tissu) · Tentures (Souffle plus rapide) |
| Le Port | Ponton (pêche double 10 %) · Feu de pêche (+10 % XP pêche) |
| L’Observatoire | Coupole (Clé Astrale) · Grande lunette (reliques sur la carte) |
| Le Grand Phare de la Lueur | Fondations · Cœur · Rallumer la Lueur (fin de l’histoire principale) |
| L’Échoppe de Noisette | Comptoir (achat et revente) · Étagères du troc · Vitrine (meubles, papiers peints, parquets) |
| L’Étang du Bourg | Curer l’étang (ouvre la pêche et Papy Nénuphar) · Ponton (+10 m de ligne) |

L’ordre complet de progression, calculé par `npm run check:eco`, va du Foyer jusqu’au Grand Phare en passant par les sept royaumes.

## 5. Économie
### Outils à paliers
Quatre outils, un par métier de récolte : hache (bûcheronnage), pioche (minage), faucille (cueillette), canne (pêche). Les arcanes se pratiquent à mains nues.

| Palier | Hache | Pioche | Faucille | Canne | Où |
|---|---|---|---|---|---|
| 0 · mains nues | jeunes arbres | décombres | fleurs, herbes, buissons | — | — |
| 1 · pierre (canne en bois) | chêne, cerisier, arbre mort | rocher, roche, charbon, cuivre, dune | ruche, cocon, érable d’ambre, algues | huîtres | Établi |
| 2 · cuivre (canne de soie) | grand cerisier, vieil arbre | fer, bloc de glace | buisson de givre, champignons astraux | ponton | Forge, Tissage |
| 3 · fer | pin enneigé | or, géodes, cristaux de givre, quartz, roche dure, argent | — | — | Forge |
| 4 · or serti | — | météorite, obsidienne, roche de braise, cœur de cristal | — | — | Forge |

- Chaque gisement déclare `outil: n` (`src/data/monde.ts`). Sans l’outil, l’invite dit lequel il faut et E affiche un message doux, sans rien consommer.
- Chaque palier au-dessus du minimum retire un coup (au moins un coup).
- L’amélioration reprend l’outil précédent (pioche de pierre + 3 lingots de cuivre → pioche de cuivre). Le meilleur outil du sac est utilisé ; le panneau Métiers l’affiche.
- Le charbon se pioche dans les Mines ou se fait à la Forge : 3 bois (chêne, cerisier, pin ou bois flotté) → 2 charbons de bois.
- La Forge se rallume avec du cuivre (pioche de pierre) ; le fer demande la pioche de cuivre, et la Clé de Givre demande des lingots de fer.
- Les parties d’avant les outils (sauvegarde v1) qui avaient l’établi reçoivent hache, pioche et faucille de pierre.
- **Un outil ne se fabrique qu’une fois.** Dans le Carnet, sa recette est grisée avec « ✓ Déjà dans ton sac », ou « ✓ Tu as mieux : … » quand un palier supérieur du même outil est dans le sac. Pareil pour l’équipement (lanterne, lampes), les arcanes des Songes (bâtons, tenues, grimoires) et **les clés des portails** : une clé se fabrique une fois, et sa recette reste grisée (« ✓ Portail déjà ouvert ») une fois le portail allumé. Le bouton ×5 n’existe pas pour eux (`OBJETS_UNIQUES` dans `src/jeu/jeu.ts`).

### Passages d’exploration
Des lieux fermés que l’exploration ouvre une fois pour toutes (`src/data/passages.ts`). L’outil ou l’objet n’est jamais consommé.

| Lieu | Royaume | Ce qui barre | Il faut | Dedans |
|---|---|---|---|---|
| Le Verger oublié | Bourg | ronces dans l’entrée d’un enclos | faucille de pierre | pommiers, fraisiers, fleurs d’aube, coffre de chêne |
| Le Sanctuaire des pétales | Cerisiers | tronc abattu | hache de cuivre | grands cerisiers, ruche, souche runique, coffre de cerisier |
| Le Cœur de la brume | Brumes | brume épaisse qui cache tout l’enclos | lanterne des esprits (Autel, arcanes 3) | vieux arbres, tombe runique, cocon, coffre de bouleau |
| Les Profondeurs | Mines | porte des Grottes d’encre (étage 11), noir complet | lampe de mineur (Forge 5) | or, géodes, quartz, coffre d’argent au 15e étage |

- Une clairière est un enclos de 12 × 10 cases à clôture Sprout, placé loin du centre de l’île avec sa propre graine : le reste de l’île ne bouge pas. Le coffre se voit à travers la clôture.
- Le coffre donne des éclats, quelques matières du royaume et une relique de ce royaume pas encore trouvée (sinon 5 éclats de plus).
- Les Profondeurs s’ouvrent quand on franchit la porte des Grottes d’encre avec la lampe (voir « Les Mines Profondes »). Sans elle, l’or et les géodes sont hors d’atteinte, et les quêtes du jour ne les demandent pas.
- Codex : onglet « Lieux secrets » (jauge sur 4) ; le panneau Métiers compte aussi les lieux ouverts. Quêtes de Mira : « Le Verger oublié » (après les outils de pierre) et « Une lampe pour les profondeurs » (avant la Clé de Givre). 28 quêtes principales.
| La Grotte de givre | Toundra | mur de glace dans l’entrée | brasero portatif (Forge 6) | cristaux de givre, blocs de glace, pins, coffre d’argent |
| La Coque du Lumen | Rivage | barque échouée en travers de l’entrée | hache de fer | palmiers, tas de sable, algues, coffre de chêne |
- La Grotte de givre et la Coque du Lumen (v0.6) suivent les mêmes règles que les autres clairières.

### Meubles du Bourg
60 meubles : 42 se fabriquent (à l’Établi, à la Scierie, à l’Herboristerie, à la Forge, au Métier à tisser et à l’Autel), 18 s’achètent à la vitrine de l’Échoppe. Ils vont dans le Sac (onglet « Meubles »), puis se posent sur l’île principale : « Poser ici » dans la fiche de l’objet, la souris ou la case devant le lapin choisit l’endroit (vert : libre, rouge : pris), clic ou E pour poser, clic droit ou Échap pour annuler, **R** près d’un meuble pour le ranger. Les bâtiments, leurs seuils, les portails, Mira, les clairières et les gisements restent toujours dégagés.

- **Décoration** : chaque meuble ajoute du **Charme** au Bourg (3 exemplaires du même meuble comptent au plus). Paliers : 10 (+5 de souffle max), 30 (+10 % d’XP), 60 (+1 éclat par quête du jour), 100 (+20 % de poussière de songe).
- **Utilitaires** : le banc rend tout le souffle (une fois par heure), la ruche de jardin produit un pot de miel toutes les 3 h (3 au plus en attente), le panneau des avis change une quête du jour par jour, la Pierre des songes ouvre les Songes. Les lampes, bougies et la lanterne onirique éclairent doucement.

### Ta maison
Une ruine au sud de la place, à relever puis agrandir en quatre fois : cabane (après le Foyer 1), maisonnette (Scierie 1), maison (Forge 1), grande maison (Bibliothèque 1). Chaque niveau coûte des planches, puis de la pierre taillée, de la corde, des lingots, du verre, du tissu et des éclats, et agrandit la pièce (de 7 × 4 à 14 × 7 cases). On y entre par la porte ; le paillasson ouvre les plans.
- **Décorer** : les meubles « du dedans » (lits, tapis, plantes, étagères, horloge…) ne se posent que chez toi, ceux « du dehors » (puits, lampadaires, bancs de parc…) que dans le Bourg ; les autres vont partout. Papiers peints et parquets s’achètent à la vitrine de l’Échoppe puis se choisissent dans les plans.
- **Confort** : la somme du charme des meubles posés chez toi (trois exemplaires au plus par meuble). Paliers : 10 « Un nid douillet » (le Souffle revient 25 % plus vite), 25 « Une maison accueillante » (un troc de plus par jour), 45 « Un vrai foyer » (dormir dans ton lit donne « Bien reposé » : +10 % d’XP pendant une heure, une fois par jour), 70 « La maison de rêve » (+10 % de belles prises à l’étang).

### L’Échoppe de Noisette
Noisette, la marchande, tient boutique dès la première étape du chantier. Tout est remis à zéro chaque jour à minuit.
- **Comptoir** : vend par lots les matières que tu sais déjà récolter (royaume ouvert et bon outil), avec un stock par jour. Rachète tes matières contre des éclats, dans la limite d’une bourse de 30 éclats par jour ; le prix dépend de la catégorie (raffiné et composant valent plus que le brut). Les outils, l’équipement, les clés et les reliques ne se vendent pas.
- **Troc** : trois échanges par jour (quatre avec une maison accueillante), tirés parmi 15, seulement avec des matières que tu connais.
- **Vitrine** : six articles par jour parmi 18 meubles, 6 papiers peints et 5 parquets. Treize meubles ne s’obtiennent qu’ici.

### La Toundra Givrée (v0.6)
Une île de neige dans le style hiver de Sprout Lands, autour d’un **lac gelé** creusé dans l’île (15 × 11 cases).
- **La glissade** : sur la glace on file plus vite (120 au lieu de 82) mais on garde son élan ; il faut viser, et les blocs de glace servent de butées. Réglage : `LAC` dans `src/data/givre.ts`.
- **La pêche sous la glace** : un trou au milieu du lac ouvre la vue en coupe avec 6 espèces (éperlan, crevette de givre, omble, triton des neiges, coffre gelé, poisson-cristal). Flocon tient le carnet (touche R devant le trou) et récompense 2, 4 puis 6 espèces.
- **Les cinq braseros** : éteints, ils sont gris. Les rallumer coûte 2 charbons et 2 bois de pin, rapporte une essence de givre, 3 éclats et de l’XP d’arcanes ; les cinq ensemble ajoutent 20 éclats et 3 cristaux. La quête de Mira « Rallumer les braseros » en demande trois.
- **Ambiance** : la neige monte vers le ciel, l’eau est bleu glacier, des esprits du givre (élémentaires du HAS Creature Pack) errent entre les pins.
- **Flocon**, lièvre des neiges et gardien des braseros, vit dans une maison d’hiver World of Solaria : 4 quêtes (charbon, braseros, poissons sous la glace, tisane).

### Le Rivage Englouti (v0.6)
Une plage de sable World of Solaria, avec ses palmiers, bouées, caisses et barques.
- **La marée** suit l’horloge réelle (cycle de 8 min : basse 3,5 min, montée 30 s, haute 3,5 min, descente 30 s) et continue quand on n’est pas là. Un bandeau en haut de l’écran dit où elle en est. Réglage : `MAREE` dans `src/data/rivage.ts`.
- **L’estran** : une bande de 3 à 4 cases autour de l’île, en sable mouillé à marée basse, sous l’eau à marée haute. Ses huîtres et coquillages (et parfois une barque échouée) ne se récoltent qu’à marée basse. Si la mer monte pendant qu’on y est, les vagues ramènent doucement le héros sur le sable sec.
- **La pêche en mer** : un ponton de 5 planches au sud de l’île. 15 espèces de 0 à 100 m, de la truite des lagons à la baudroie-lanterne, avec une bouteille à la mer et un coffre d’épave. Le Capitaine Bigorneau tient le carnet et récompense 4, 8, 12 puis 15 espèces. L’étape « Le ponton » du Port double parfois les prises en mer.
- **Le Capitaine Bigorneau**, crabe et ancien capitaine du port, vit dans une cabane de plage : 4 quêtes (coquillages, espèces de la mer, bouteille à la mer, lanternes pour le port).
- Le matériel de pêche se règle toujours chez Papy Nénuphar et sert dans les trois eaux.

### La Plaine Astrale (v0.7)
Une prairie de nuit sous un ciel si proche qu’on l’entend grésiller (`src/data/astral.ts`, mécaniques dans `src/monde/royaumes.ts`).
- **Graphismes** : planches dérivées des images déjà importées par `tools/astral.py` (sol Sprout repeint en bleu nuit, rochers et champignons recolorés, arbres de l’hiver Sprout en indigo, feu follet dessiné au pixel). Mer de nuit, étoiles qui scintillent tout autour de l’île.
- **Gisements** : amas de quartz (pioche de fer), météorites (pioche d’or sertie), champignons astraux (faucille de cuivre).
- **Étoiles filantes** : toutes les 30 à 60 s, une étoile file dans le ciel et tombe dans l’herbe, à quelques pas du lapin. On a 45 s pour la ramasser (E) : 1 ou 2 quartz stellaires, parfois une essence astrale ou un métal stellaire, et de l’XP d’arcanes.
- **Les cinq pierres-étoiles** : les rallumer coûte 2 quartz stellaires et 2 spores lumineuses, rapporte une essence astrale, 3 éclats et de l’XP d’arcanes. Chaque paire de pierres voisines allumées trace un trait de lumière : les cinq ensemble dessinent la constellation de l’Allumeur et ajoutent 25 éclats et 3 métaux stellaires.
- **Feux follets** : cinq créatures à apaiser (18 de souffle), qui donnent l’essence astrale.

### La fin de l’histoire (v0.7)
Six quêtes de Mira après la Clé Astrale : entrer dans la Plaine, rallumer 3 pierres-étoiles, apaiser 3 feux follets, puis les trois étapes du Grand Phare. Quand la Lueur est rallumée, au retour dans le Bourg : la caméra monte jusqu’au sommet du phare, Mira parle, puis un écran de fin résume l’aventure (étapes, royaumes, créatures, Codex, étoiles, objets fabriqués). Le jeu continue ensuite. Le phare rallumé garde un grand halo et un faisceau qui tourne. Sauvegarde : `pierres`, `etoiles`, `fin`.

### Les royaumes étendus (v0.8, New Game+)
Après l’écran de fin, la Lueur agrandit toutes les cartes pour de bon (`etat.fin`, `Jeu.etendu()`). Chaque île est régénérée dans une version plus grande (`etendu.taille` dans `src/data/monde.ts`, autre graine) : environ 1,7 fois plus de terre, deux fois plus de gisements et de décors, 60 % de créatures en plus. Les galeries des Mines s’allongent (80 cases au lieu de 60). Les meubles du Bourg suivent le centre de l’île, tous les gisements repoussent.

| Île | Nouveaux gisements (`etendu: true`) | Matières |
|---|---|---|
| Bourg | chêne doré (hache 5), fleur de lueur (faucille 2) | bois doré, pétale de lueur |
| Cerisiers | cerisier éternel (hache 5), ruche dorée (faucille 2) | pétale éternel, gelée royale |
| Brumes | cocon de lune (faucille 5), souche d’ambre (pioche 3) | soie de lune, ambre ancien |
| Mines | veine de lueur, tous les étages (pioche 4) | cristal de lueur |
| Toundra | glace éternelle (pioche 5), pin d’aurore (hache 3) | glace éternelle, résine d’aurore |
| Rivage | récif de corail sur l’estran (pioche 4), épave du vieux port (hache 3) | corail, pièce du vieux port (collection) |
| Plaine Astrale | grand météore (pioche 5), fleur de nébuleuse (faucille 5) | fer météorique, poussière de nébuleuse |

- **Outils de lueur (palier 5)** : lingot de lueur (2 cristaux + 1 lingot d’or, Forge), puis hache, pioche et faucille de lueur à partir des meilleurs outils précédents.
- **Nouvelles recettes** : planche dorée, tissu de lune, verre éternel, cœur d’aube (Autel), lanterne marine (Forge), sextant d’étoile (Observatoire).
- **La Couronne du Grand Phare** : trois étapes de plus (`acheve: 3` : le phare est entier dès la 3e). Couronne dorée (+10 % d’XP partout), lentilles d’aube (10 % de récolte double partout), Lueur éternelle (souffle +20, faisceau deux fois plus long).
- **Quêtes de Mira** : « Des terres nouvelles », « Les outils de lueur », « La couronne du phare », « La Lueur éternelle ».
- Graphismes : `tools/etendu.py` recolore des sprites déjà importés (`public/assets/etendu/`).

### Le Bourg après le phare (v0.9)
Une fois la Lueur rallumée, l’île principale devient un chantier de bâtisseur : on automatise la première partie du jeu pour financer des constructions qui coûtent des centaines de matières.

- **Le Moulin des automates** (`moulin`, à l’ouest du Bourg, après Phare 3) : ses ailes tournent dès la 1re étape. Sept machines (`src/data/automates.ts`) travaillent même quand on ne joue pas (48 h rattrapées au plus) et remplissent le stock du moulin (12 h de production, 24 h avec la Halle). On ramasse tout d’un clic dans le panneau du moulin (E devant le moulin).

| Machine | Étape | Travail (niveau 1, par heure) |
|---|---|---|
| Bûcheron mécanique | 1 | 16 bois de chêne |
| Carrier à vapeur | 1 | 10 pierres |
| Cueilleur à ressorts | 2 | 10 fibres, 3 pollens, 3 fraises, 2 pommes |
| Scie du moulin | 3 | 2 bois du stock → 1 planche (4/h) |
| Charbonnière | 3 | 3 bois du stock → 2 charbons (2 fois/h) |
| Tailleur de pierre | 3 | 2 pierres du stock → 1 pierre taillée (4/h) |
| Cordier | 3 | 3 fibres du stock → 1 corde (3/h) |

  Chaque machine monte jusqu’au niveau 5 (cadence ×1, ×1,6, ×2,4, ×3,5, ×5) contre planches, lingots d’or, planches dorées, lingots de lueur et un cœur d’aube. Les transformeurs peuvent être arrêtés pour garder la matière brute.
- **La Grande Halle** (`halle`, à l’est, après Moulin 1) : 200 pierres taillées puis 400 planches… Elle double le stock du moulin, accélère les automates de 25 % et double ce que Noisette rachète chaque jour.
- **Le Chapiteau des fêtes** (`chapiteau`, après Moulin 1) : 200 cordes, 80 tissus, 200 bougies… Une fois monté, une fête par jour sous le chapiteau : 30 min d’inspiration, tout le souffle et 10 éclats.
- **Déplacer le Bourg** : après la fin, R près d’un arbre, d’un rocher, d’un buisson ou d’un décor du Bourg le soulève ; clic ou E pour le reposer sur une case libre, clic droit ou Échap pour annuler. Les positions sont gardées dans `etat.deplaces`.
- **Meubles de l’Aube** (12, cadres 100+ dans `public/assets/etendu/meubles.png`) : lampadaire de lueur, banc doré, grande table dorée, fauteuil et lit de lune, tapis d’aurore, lampe de lueur, horloge étoilée, bannière de lueur, puits de corail, et deux meubles qui produisent : la ruche dorée (une gelée royale toutes les 6 h) et la jardinière éternelle (un pétale éternel toutes les 4 h). Ils coûtent surtout des matières du moulin.
- **Nouveau palier de Charme** : « Un Bourg de lumière » (180) : les automates travaillent 25 % plus vite.
- **Tisanes de l’Aube** : tisane royale (rend tout le souffle), tisane de nébuleuse (+20 % de récoltes doubles pendant 5 min).
- **Créatures des îles étendues** : grenouille dorée (pétales de lueur), esprit de lune (soie de lune), esprit d’aurore (résine d’aurore), tortue de corail (corail), follet de nébuleuse (poussière de nébuleuse). Elles n’apparaissent qu’après la fin.
- **Quêtes de Mira** : « Le Moulin des automates », « La chaîne d’atelier », « La Grande Halle », « Un Bourg de lumière », « La fête de la Lueur ».

### Les Mines Profondes (v0.6.5)
Trente étages en six paliers de cinq (`src/data/mines.ts`). Chaque palier a sa roche teintée, son ambiance (de plus en plus sombre, la lampe du lapin perce autour de lui) et ses filons (`etageMin` / `etageMax` dans `src/data/monde.ts`).
| Palier | Étages | Pour franchir la porte | Filons |
|---|---|---|---|
| Les Galeries hautes | 1–5 | — | roche tendre, grès tendre (sable), charbon, cuivre |
| Les Veines rouillées | 6–10 | pioche de cuivre | fer, et ceux du dessus |
| Les Grottes d’encre | 11–15 | lampe de mineur | or, géodes, veines de quartz ; coffre des Profondeurs |
| Les Salles d’argent | 16–20 | pioche de fer | roche dure, filons d’argent |
| La Forge enfouie | 21–25 | pioche d’or sertie | coulées d’obsidienne, roche de braise (braises qui montent) |
| Le Cœur de la montagne | 26–30 | lanterne de cristal | cœurs de cristal (quartz, gemmes, opales, cœur de la montagne) |
- **Une mine neuve à chaque descente (v1.9)** : chaque départ du Bourg tire une graine (`mines.descente` dans la sauvegarde), et rien ne bouge jusqu’à la remontée, même si l’on ferme le jeu. `src/monde/plan-galeries.ts` creuse une galerie principale qui serpente (couloirs en pente, gouffres à passerelles, grandes salles à plateformes, cheminées, puits à échelles), un raccourci, puis des boyaux sans issue. Les lanternes suivent la galerie principale ; les boyaux restent sombres.
- **Toujours praticable** : le générateur vérifie qu’on atteint le fond et qu’on revient de partout (`parcours`), et recommence sinon. `npm run check:eco` trace 480 mines.
- **Filons** : en poches d’une même matière, plus nombreuses et plus rares en descendant (environ 85 filons par palier). Ils ne repoussent pas : la descente suivante en apporte d’autres. « Patience de la roche » donne 3 % de filons en plus par rang.
- **Boyaux** : une belle poche au bout, parfois un petit coffre (deux matières du palier et 1 à 3 éclats). Certains sont bouchés par un éboulis à dégager en trois coups.
- **Remonter** : la porte du haut, ou le monte-charge tout en bas du palier. De retour au Bourg, une ligne résume ce qu’on remonte.
- **Sous le trentième étage** : la dernière porte donne sur une galerie inexplorée, puis une autre, sans fin (+10 % de filons à chaque fois, 50 % au plus).
- **Sauts** : on peut encore sauter juste après avoir quitté un bord, « bas » traverse une planche, et « haut » et le côté tenus ensemble sortent d’un puits.
- **Portes** : en haut de chaque palier, une porte remonte au Bourg ; une fois un deuxième palier atteint, elle ouvre le panneau des Mines (remonter, ou changer de palier). Tout en bas, une porte scellée mène au palier suivant ; son invite dit ce qui manque. Rien n’est consommé.
- **Un portail par royaume (v1.9)** (`src/monde/portes.ts`, images de `tools/portes.py`) : chaque portail ouvert a sa forme, son paysage, ses particules et un panneau à son pied. Éteint, c’est une arche nue marquée « ??? » : son nom n’apparaît qu’une fois sa clé obtenue.
- **Choisir où descendre** : au portail des Mines, le panneau liste les six paliers. Ceux déjà atteints sont des points de départ ; le suivant montre ce qu’il faut ; les plus profonds restent « ??? ».
- **Nouvelles matières** : quartz laiteux, minerai et lingot d’argent, obsidienne, pierre de braise ; opale de lune et larme de volcan pour la collection. Recettes de Forge : lingot d’argent, verre de quartz (3 verres pour 1 quartz), lingots de fer à la braise (3 lingots pour 5 minerais et 1 braise), lanterne de cristal (quartz, argent, obsidienne, braise). L’Échoppe échange 3 obsidiennes contre 2 gemmes brutes.
- **Palier riche** : chaque jour, un palier (jamais le premier) a 30 % de filons en plus ; le Flair du prospecteur le montre dans le panneau.
- Un numéro est gravé au début de chaque étage, et le bandeau du haut affiche « palier · étage n sur 30 ».
- Sauvegarde : `mines.atteint`, `mines.actuel` et `mines.descente`. Qui avait déjà éclairé les anciennes Profondeurs retrouve les Grottes d’encre.

### Port-Fanal, la ville de l’autre côté de la mer (v1.6)
- **Le prétexte** : une fois les voiles revenues (« Des voiles à l’horizon »), Bigorneau veut renflouer le Lumen. Le Port gagne deux étapes : « La cale de radoub » (à la grande marée, on remorque l’épave jusqu’à la cale) puis « Le Lumen renfloué ». Un chemin de terre descend du Port jusqu’à une jetée de planches ; aucune maisonnette ne se pose dessus, et le bateau amarré reste toujours entier dans la carte.
- **Le Lumen** : E au bout de la jetée pour embarquer, une traversée de quelques secondes, et on débarque sur le ponton de Port-Fanal, à côté du bateau ; E pour rentrer au Bourg. Aller-retour sans limite : le bateau ne s’échoue jamais.
- **La ville** : une carte fixe de 84 × 60 cases (rues, trottoirs, passages piétons, Grand-Place pavée, quai, rails du vieux tram, phare). Seuls les gisements et les tanukis sont tirés avec la graine. Des passants flânent. Le HUD montre la « Lueur de Port-Fanal » (les étapes des chantiers de la ville) et les sous.
- **Gisements** : la Casse (ferraille), les berges du canal (argile), les vieux quais (calcaire), les hévéas du Jardin des Plantes (caoutchouc), et les tanukis des toits, qu’on approche avec un peu de souffle pour une étincelle.
- **Le sou**, monnaie de la ville : gagné à la Boutique et au courrier, dépensé au Bazar, dans les chantiers de la ville et pour agrandir la réserve.
- **Nouvelles matières** : ferraille, argile, calcaire, caoutchouc et étincelle, puis brique, chaux, ciment, béton, acier, tôle, engrenage, ressort, fil de cuivre, câble, ampoule, mécanisme et moteur (Fonderie et Atelier mécanique de l’Entrepôt, ou machines des Ateliers).
- **Chantiers de la ville** (14 étapes, leur propre jauge) : l’Entrepôt du quai, la nouvelle base (Fonderie, Atelier mécanique, mezzanine avec un banc qui rend le souffle) ; la Boutique ; les Ateliers ; le Marché couvert et son Bazar ; la Centrale, qui rallume Port-Fanal.
- **Les Ateliers, l’automatisation simple** : un quartier de 26 × 11 cases où l’on pose des foreuses sur 7 sortes de filons, des tapis roulants (deux tapis qui pointent vers le même se rejoignent), un répartiteur, une trémie chargée depuis le sac, un four, une presse, une tréfileuse, une assembleuse (16 recettes en tout) et une caisse d’expédition. Ni électricité ni bras. Margot offre de quoi monter une première chaîne. Les Ateliers tournent pendant l’absence (12 heures, 24 avec le grand tableau) ; le stock se ramasse au tableau.
- **La Boutique, Moonlighter croisé avec Backpack Hero** :
  - la **réserve** est une grille (6 × 4 au départ, agrandissable) où chaque colis, un lot d’une matière, a une forme qu’on fait pivoter et qu’on emboîte. Le rangement compte : des colis d’une même famille qui se touchent forment un rayon (+10 %), deux familles qui vont ensemble un accord (+10 %), et l’écrin, la glacière, le présentoir ou la lampe posés à côté ajoutent leur bonus. La distance jusqu’à la porte règle le temps pour regarnir un étal, et l’ordre de la réserve décide qui entre : une réserve soignée attire bourgeoises et collectionneurs, un bric-à-brac les chineurs… et les chapardeurs ;
  - les **étals** (4, puis 6, puis 8) montrent un colis et un prix ;
  - la **journée de vente** se joue dans la salle de la Boutique : on ouvre au comptoir, les clients entrent, regardent, réagissent d’une bulle (ravi, content, hésitant, fâché), prennent le colis et font la queue pour payer, avec un pourboire si le marchand est au comptoir. L’étal vidé se regarnit seul depuis la réserve. Un chapardeur file vers la porte avec son colis : on l’attrape en le touchant. Le carnet retient les bons prix, la Gazette de Léo annonce la matière à la mode, et Hortense fait le bilan du soir.
- **Habitants** : Léo, crieur de la Gazette ; Hortense, ancienne marchande de la Grand-Place ; Margot, mécanicienne des Ateliers ; Cocotte, poule postière. 15 quêtes, et une pour Élise à Port-Fanal.
- **Mini-jeux** : la journée de vente, et le courrier de Cocotte (trois colis à porter contre la montre, d’une porte de la ville à une autre).
- **Le fil de Port-Fanal** : 11 quêtes, de « Le Lumen » à « Rallumer Port-Fanal », sur leur propre carte dans le HUD et dans le journal.

### Les secrets (v1.7)
Vingt et une surprises sans quête ni flèche, une par recoin du jeu (`src/data/secrets.ts` pour les textes, `src/jeu/secrets.ts` pour les règles, `src/monde/cachettes.ts` et `src/monde/secrets.ts` pour ce qu’on voit). Mira en parle une fois, après la quête des meubles.
- **Les montages (10)** : des meubles posés l’un contre l’autre (de côté ou en diagonale), au Bourg ou dans la maison, ouvrent un secret et donnent un objet. Les meubles restent en place. Si deux pièces d’un montage se touchent et qu’il en manque une, l’air frémit. Deux montages demandent des récompenses d’autres secrets (l’échange de chapeaux, le bal de minuit). Des meubles déjà réunis avant la v1.7 s’éveillent au retour au Bourg.
- **Les gestes et les recoins (11)** : le puits du Bourg, une poule, la ronde de champignons des Cerisiers, les veilleuses des Brumes, le mur creux des Mines, le bonhomme de la Toundra, la bouteille et la croix du Rivage, l’étoile de la Plaine, la porte de craie de Port-Fanal, un songe gagné sans équipement, trois pêches bredouilles. Les places sont tirées de la graine de la partie.
- **Codex, page « Secrets »** : une énigme par secret dès que le royaume est visité, le nombre de pièces d’un montage et l’ombre de la récompense. La Théière bavarde y ajoute un indice clair par jour.
- **Récompenses** : 14 objets à poser (dont l’Épouvantail, la Théière, l’Horloge de la treizième heure, le Chat de braise, le Puits à souhaits, la Boule à facettes), 2 pièces d’équipement des Songes, 2 compagnes qu’on peut laisser au repos (Bizz, l’Étoile timide), la Conque des marées et des bonus permanents. Aucune ne se vend ni ne se fabrique. Les 21 réunis : la statue dorée du héros, 100 éclats et 300 XP d’arcanes.

### Succès, Gloire et défis (v1.7)
Panneau **Succès** (touche G ou bouton du menu, avec le nombre de récompenses à réclamer). Données dans `src/data/succes.ts`, règles dans `src/jeu/succes.ts`, écran dans `src/ui/succes-ui.ts`.
- **Succès** : 156 séries et 673 paliers en huit catégories (Récolte, Matières, Créatures, Métiers, Bourg, Songes, Port-Fanal, Exploits), chacun avec sa jauge. Une série existe pour chaque matière à récolter, chaque créature, chaque métier et chaque boss des Songes. Les derniers paliers et les 23 exploits sont faits pour être très longs.
- **Récompenses** : éclats, fragments runiques et objets, à réclamer un par un ou tous d’un coup. Chaque palier donne aussi des points de **Gloire**.
- **Rangs de Gloire** : 12 rangs, de 50 à 11 000 points, avec des bonus permanents qui se cumulent et cinq trophées à poser au Bourg. Au-delà, chaque tranche de 500 points donne 1 % d’XP en plus, sans fin.
- **Défis de la semaine** : cinq défis tirés parmi 17 chaque lundi, et un coffre quand les cinq sont faits. Un défi fini mais oublié est réclamé tout seul au changement de semaine.
- **Défis sans fin** : neuf défis dont l’objectif monte de 30 % à chaque rang ; le surplus est gardé et un trésor tombe tous les cinq rangs.
- **Suivre** : jusqu’à trois succès affichés à l’écran avec leur jauge.
- Les anciennes sauvegardes gardent leur progression passée, autant que le jeu l’avait notée.

### Noms des bâtiments
Au-dessus de chaque bâtiment du Bourg (et de l’étang), une étiquette donne son nom et son état : coche verte une fois restauré, camembert ambré et « n/total » en chantier, cadenas gris s’il n’est pas encore accessible. Elle s’efface quand le lapin passe juste dessous.

### La pêche à l’étang
Une fois l’étang curé, Papy Nénuphar (une vieille grenouille) attend au bout du ponton. « Pêcher dans l’étang » ouvre une vue en coupe :
- l’hameçon descend seul ; on le guide à gauche et à droite. Il remonte au premier poisson touché, ou au bout de la ligne ;
- pendant la remontée, chaque poisson touché est pris, jusqu’à la capacité du moulinet ;
- plus on descend, plus les trouvailles sont rares : 13 espèces de 0 à 100 m, de l’ablette et de la vieille botte jusqu’à la tortue-nénuphar, l’ammonite et le poisson-lueur.
- **Le matériel** (chez Papy) : ligne plus longue (+10 m par niveau, 4 niveaux), moulinet (+1 prise par niveau), plomb (ignore les premiers poissons touchés à la descente, et descend plus vite), appât (plus de belles prises). La canne fixe la profondeur de base (30 m en bois, 45 m en cuivre…), le ponton ajoute 10 m.
- **La collection** : Papy récompense 3, 6, 9 puis les 13 espèces (éclats, tonneau, fragments runiques, gemmes taillées). Les poissons se revendent à l’Échoppe ou servent au troc.
- **La scène (v0.6.5)** : vue moins zoomée (largeur du monde adaptée à l’écran), lapin sur un ponton de planches (ou une corniche de glace), canne qui plie selon la tension, fil souple (une corde simulée de 18 points entre le flotteur et l’hameçon), lancer en arc, flotteur qui s’enfonce à la touche. Hameçon et flotteur dessinés au pixel ; halo doux qui éclaire les profondeurs. Les poissons accélèrent et ralentissent, font demi-tour en douceur, ondulent, s’assombrissent avec la profondeur, et un sur trois vient voir l’hameçon. Les prises s’envolent jusqu’au panier.
- **L’interface** (papier de Humble Pixel) : jauge de profondeur à gauche avec les espèces à leur profondeur (silhouettes tant qu’elles sont inconnues) et la limite de la ligne, cases de prises en haut, carte de résultat avec ruban et tampon « Nouveau ! ». Le HUD du jeu se cache pendant la pêche.

### Maîtrise des métiers
Chaque niveau de métier compte, et le panneau Métiers dit ce qu’il apporte et le prochain cap :
- **Récolte** (bûcheronnage, minage, cueillette, pêche) : +0,6 % de chance de récolte double par niveau (30 % au plus), un coup de moins au niveau 15 et deux au niveau 35, trouvailles rares plus fréquentes (jusqu’à ×2), gisements qui repoussent plus vite (jusqu’à 40 %).
- **Artisanat** : +0,5 % par niveau (25 % au plus) de fabriquer un lot en plus pour les objets raffinés et les composants (« Main sûre »).
- **Arcanes** : un point de souffle de moins pour apaiser une créature tous les 10 niveaux, et +1 % de poussière de songe par niveau (50 % au plus).

### Talents et aptitudes (v1.0)
Dans le profil (P), chaque métier a son onglet et son **arbre de talents** (`src/data/talents.ts`) : 6 talents par métier (4 pour la pêche) sur **4 paliers**, ouverts à 0, 6, 16 et 30 points dépensés dans ce métier (le dernier à 24 en Artisanat et 19 en Pêche, dont les arbres sont plus petits). Chaque niveau de métier donne un point (niveau − 1). Les talents jouent sur l’efficacité (récolte double, lots en plus), la vitesse (couper, miner, cueillir), la repousse, les trouvailles rares, et un talent ultime par métier (« Tempête de bûches », « Cœur de filon », « Main d’or », « Résonance »…). Les Arcanes ont des talents pour le bâton runique (mana, rythme, PV dans les Songes). **Oublier** un arbre rend ses points contre 15 éclats.

Quatre **aptitudes** montent toutes seules avec la pratique (20 niveaux chacune) :
| Aptitude | Pratique | Effets |
|---|---|---|
| Course | marcher et courir | +1,5 % de vitesse par niveau, puis l’**Élan** au niveau 5 (Maj : une ruée, recharge de 2,6 s qui descend jusqu’à 0,9 s) |
| Souffle | apaiser des créatures | +1 de souffle maximum par niveau |
| Vitalité | encaisser des coups dans les Songes | +3 PV dans les Songes par niveau |
| Concentration | lancer des sorts avec le bâton runique | +3 % de mana et de régénération du bâton par niveau |

### Ton personnage
Le lapin reste le héros par défaut. Dans les Options, on peut prendre à la place Charlie, Zoé ou Odderf (World of Solaria) ; le même héros t’accompagne partout : Bourg, royaumes, Mines en vue de côté, pêche et Songes. Hache et pioche changent de couleur avec le palier de l’outil (pierre, cuivre, fer, or).

### Les Songes (second jeu)
Une survie en arène, façon « survivors » : le lapin se déplace, son **bâton runique** tire tout seul, les Ombres arrivent par vagues de plus en plus denses. On ramasse des fragments de lumière (XP) ; à chaque niveau, on choisit parmi 3 (ou plus) : une **rune de songe** pour la nuit, un **renfort du bâton** (mana, cadence, une case de plus, aiguiser une rune d’un rang) ou un passif. Depuis la v1.2, il n’y a plus de sorts automatiques à côté du bâton : tout passe par lui. Des Ombres majeures ponctuent la nuit, puis **le boss se lève** ; le dissiper termine le songe en victoire. Tomber ou se réveiller (Échap) termine aussi le songe, et **on garde tout ce qui a été ramassé**.

- **Une nuit vivante (v1.8)** (`src/data/nuit.ts`, `src/monde/vie-songe.ts`, `src/ui/nuit-ui.ts`) : les salles sont environ trois fois plus grandes, avec une petite carte qui garde les lieux déjà vus. **Tout s’active en restant dans un cercle**, sans touche de plus. Rien de ce qui suit ne survit au réveil : l’équilibre permanent n’en dépend pas.
  - **Lunes** : la monnaie de la nuit, lâchée par les Ombres et les caisses. Chaque **coffre** payé rend le suivant 30 % plus cher ; les Ombres majeures, les événements réussis et les défis donnent des **coffres offerts** (1, 3 ou 5 objets).
  - **24 objets de nuit** en quatre raretés, cumulables. La chance (étoiles, trèfle, talisman, objets) rend les coffres plus riches.
  - **Lieux** : 4 autels (une faveur sur trois), 2 stèles de défi (quatre champions en 45 s), 2 miroirs des pactes (un don et son prix, on peut refuser), 2 fontaines (la moitié des PV), un passage à deux bouts, des caisses à casser (lunes, cœur, aimant, bombe, gel) et la **cloche de l’aube**, qui appelle le boss dès 60 % de la nuit pour une récompense de boss 50 % plus grosse.
  - **Sept événements**, un toutes les 30 à 50 s : voleur de rêves, pluie d’étoiles, ruée, veilleuse à rallumer, éclipse, avis de recherche, marchand de sable.
  - **Champions** : de temps en temps une Ombre ordinaire naît géante, véloce, explosive ou blindée. Les Ombres apparaissent juste hors de l’écran, et celles qu’on sème reviennent. Les niveaux s’espacent au fil de la nuit. Hors Songe sans fond, PV et dégâts montent davantage avec le temps et les boss ont 60 % de PV en plus.
  - **Fureur** : quand les Ombres fondent en moins de 6 s, la nuit gagne 1 à 5 points de Fureur toutes les 4 s (par point : PV ×1,12, dégâts +4 %, plus d’Ombres, mais plus de lunes et de chance). Elle retombe quand le lapin peine. Un personnage très avancé trouve ainsi de la résistance, sans durcir la nuit d’un débutant. Dans le Songe sans fond, elle suit une autre mesure (voir plus bas).
- **Des îles de rêve (v1.5)** (80×54 à 94×62 cases depuis la v1.8, `src/monde/salles.ts`) : chaque songe flotte dans le vide étoilé sur sa propre île, avec ses packs d’assets. Sol en autotile Sprout Lands aux bords arrondis, falaise sous l’île (lierre, roche ou briques), îlots qui dérivent autour, lucioles, et une nuit qui fonce à mesure qu’on descend dans le Songe sans fond. Cinq salles (`theme.salle` dans `src/data/songes.ts`) : **le Jardin** (allée qui serpente, chemin de pierres plates et lampadaires, deux ou trois étangs à nénuphars, vieux puits, cerisiers, fruitiers et massifs de fleurs), **la Crypte** (crypte en ruine sur terre battue, mur du fond en trois pans, colonnes, arche, cimetière de stèles des deux côtés, arbres morts), **les Grottes de cristal** (bassins, grappes de cristaux qui éclairent, bouquets de stalagmites, poussière de cristal qui tombe), **la Nef** (dallage de vieille pierre d’un bout à l’autre, tapis étoilé bordé d’or d’un autel à l’autre, colonnades, étoiles tombées) et **le Puits** (gouffres, restes de dallage, horloges géantes, colonnes brisées, chandeliers). Les grands décors (arbres, colonnes, stèles, rochers, étangs, gouffres) bloquent les Ombres et leurs éclats ; le départ du lapin reste dégagé. Les Ombres entrent par les bords hors de vue, ou dans un nuage de fumée si elles apparaissent plus près.
- **Le son des songes (v1.5)** (`src/son/`) : tout est synthétisé dans le navigateur, sans fichier audio. **67 bruitages** (118 variantes préparées en une demi-seconde au lancement) : un tir par rune (Étincelle, Givre, Foudre, Météore, Tourbillon…), qui suit l’élément si un Prisme ou une rune d’élément le change, un impact par élément, une explosion par élément, un son par réaction, et les Ombres (dissipée, majeure, éclats, bouclier, critique), le boss (arrivée, charge, salve), le lapin (coup reçu, Élan, esquive, égide, seconde chance), les fragments de lumière (une gamme qui monte quand on les enchaîne), le butin, le niveau, la brèche, la descente, la victoire et la défaite. Chaque son a un écart minimum, un nombre de voix et une priorité, pour rester lisible en ×5 ; il est placé à gauche ou à droite selon l’écran et s’atténue hors de vue. **La musique** (`src/son/musique.ts`) est écrite pour chaque salle et jouée en direct : Jardin (118 BPM, ré dorien, kalimba et flûte), Crypte (128, la mineur, clavecin et orgue), Grottes (122, fa# mineur, verre et cloche), Nef (132, fa majeur, puce et chorale), Puits (142, do mineur, pluck et scie). Mélodie composée à partir d’une graine, sections a, b, pont, batterie, basse, arpège et nappe qui s’ajoutent quand la nuit se charge (Ombre majeure, foule, approche du boss), grille et tempo du boss quand il se lève, fanfare de victoire ou complainte de défaite. La musique s’étouffe pendant la pause, l’atelier et le choix d’un niveau. Dans le Songe sans fond, chaque profondeur accélère un peu et change de tonalité toutes les 5 profondeurs. Le tout coûte environ 5 % d’un cœur de processeur.
- **Six songes**, chacun avec sa pierre, ses vagues, son décor, son boss et ses multiplicateurs (PV, dégâts, vitesse, densité, butin) :

  | Songe | Pierre | Difficulté | Boss (attaques) | Butin |
  |---|---|---|---|---|
  | Le Jardin endormi | Pierre des songes | ★ | Grand Cauchemar à 8:00 (charge) | ×1 |
  | La Crypte des brumes | Pierre des brumes | ★★ | Dormeur pâle à 8:00 (charge, appelle 7 rôdeurs) | ×1,6 |
  | Les Grottes de cristal | Pierre d’abîme | ★★★ | Gardien de cristal à 8:30 (charge, salve de 14 éclats) | ×2,3 |
  | La Nef des étoiles | Pierre étoilée | ★★★★ | Reine des Ombres à 9:00 (charge, salve de 18 éclats, appelle 8 grinches) | ×3,2 |
  | Le Puits de l’insomnie (v1.0) | Pierre d’insomnie | ★★★★★ | L’Insomnie à 10:00 (30 000 PV) | 4 cristaux de rêve, 8 larmes, 6 éclats runiques |
  | Le Songe sans fond (v1.1) | Pierre sans fond | ★★★★★★ | un gardien toutes les 5 profondeurs (6 000 PV) | ×3, puis +0,12 par profondeur |

  Chaque boss vaincu donne le savoir qui débloque la pierre suivante (et le Dormeur, le Miroir des étoiles). Records par songe (victoires, nuits, meilleur temps et niveau) dans le panneau des Songes.
- **23 Ombres** (pack 0x72) : 10 d’origine, 7 nouvelles (rôdeur, boue, grande limace, tisseur qui tire, citrouille, brute, grinche), 2 majeures, 4 boss (teintés et agrandis). Le chaman et le tisseur lancent des éclats.
- **La Pierre des songes (v1.9)** (`src/jeu/pierre.ts`, `src/monde/portes.ts`) : une seule pierre au Bourg. Les pierres des autres songes ne se posent plus : on touche la Pierre avec elles dans le sac, elle les boit, grandit et change de forme (stèle, niche au feu follet, cristaux, arche à l’étoile, œil cornu, pierre brisée autour du vide). Son charme compte celui des pierres offertes. Les anciennes stèles posées s’y réunissent au chargement ; les exemplaires en double rendent leurs ingrédients.
- **Entrée** : fabriquer la Pierre des songes (Autel), la poser dans le Bourg, la toucher. Le panneau montre les six songes ; on choisit celui où entrer, et sa **Veille**.
- **Veilles (v1.0)** : chaque songe gagné ouvre la Veille suivante (jusqu’à 10). Chaque Veille ajoute +25 % de PV, +15 % de dégâts, +6 % d’Ombres, +20 % de boucliers et de l’armure, et plus d’éclats runiques au butin.
- **8 passifs** (bottes, cœur, anneau-aimant, sablier, prisme, trèfle, puits de mana, célérité). Les 8 sorts automatiques de la v0.4 (Étincelle, Onde, Orbes…) sont devenus des runes (v1.2). Chaque **grimoire** équipé offre une rune de songe au début de chaque nuit (Orbe gardien, Pétale tranchant, Brume glacée, Luciole, Éclat de cristal, Étoile filante). Un bâton sans rune de sort reçoit une Étincelle pour la nuit.
- **Équipement** fabriqué dans le Bourg, **six emplacements** depuis la v1.3 : bâton ou livre, chapeau, robe, bottes, amulette, grimoire (`EQUIPEMENTS` dans `src/data/songes.ts`). Chaque pièce peut toucher tout le profil : PV, vitesse, dégâts, recharge, régénération, protection, mana, zone, coups doubles, esquive, épines, ramassage, lumière, poussière, butin, soin, choix et relances par niveau, dégâts d’un élément, seconde chance. Le panneau des Songes résume tout (« Et aussi : … »).
- **La garde-robe (v1.3)** : **7 chapeaux** (pointu, bonnet de nuit, paille, couronne de fleurs, heaume du rêveur, capuche d’ombre, couronne des songes), **7 robes et tenues de plus** (cinq robes d’élément à +25 %, le Caleçon à cœurs très rapide mais fragile, l’Armure de casseroles lente mais solide), **5 paires de bottes** (vent, sept lieues, chaussons-lapins, ombre, sabots de fer), **6 amulettes et anneaux** (trèfle, mana, crocs, phénix pour une seconde chance, œil de lynx, anneau des possibles pour un choix de plus). Robes, chapeaux et bottes se cousent à l’Atelier de tissage, le métal et les bijoux à la Forge ; les plus forts demandent un savoir des Songes (Reine, Insomnie, Songe sans fond).
- **Ce qu’on rapporte** : poussière de songe (3 par minute tenue, +25 en cas de victoire, et des gouttes, le tout multiplié par le butin du songe), larmes d’ombre (Ombres majeures, 2 à partir des Grottes), cristal de rêve (boss), essences des royaumes (étoile « Moisson des songes »), XP d’arcanes (1 pour 8 Ombres).
- **13 savoirs** (onglet « Savoirs » du Codex) : les 10 d’origine, plus le Dormeur, le Gardien et la Reine. Onze débloquent une recette ou une pierre.
- **Quêtes** : trois quêtes principales (« Un peu de douceur », « La Pierre des songes », « Le premier songe ») et une quête du jour « Dissiper N Ombres ».

### Le bâton runique (v1.0, revu en v1.2)
Le cœur du « bac à sable » des sorts, façon Noita ou Magicraft (`src/data/runes.ts`, moteur dans `src/monde/baguette.ts`). Le bâton lit sa **suite de runes** de gauche à droite, lance ce qu’elle compose, puis recharge quand il ne reste que des cases vides ou des passives. C’est la seule arme des Songes depuis la v1.2.

- **46 runes** en quatre familles : **14 sorts** (Étincelle, Dard de givre, Boule de braise, Arc de foudre, Rayon de lune, Ronce, Orbe gardien…), **26 modifications** posées avant un sort (Puissance, Hâte, Perçant, Rebond, Œil chercheur, Éventail, Géant, Fission, Orbite, Retour, Chaos, Écho, Sang de lune, enchantements d’élément, Prisme, Catalyse…), **3 multi-lancers** (Double, Triple, Quadruple : les sorts suivants partent ensemble) et **3 déclencheurs** (Déclencheur à l’impact, Minuteur, Testament à la disparition : le sort porte le suivant et le relâche).
- **Le bâton** : mana, régénération, délai entre deux sorts, recharge en fin de suite, nombre de sorts lancés par tour, nombre de cases. **8 bâtons** de 3 à 12 cases : Branche de rêve (de base), novice, cerisier, Baguette du colibri (rapide, peu de mana), spectral, cristal, **Bâton jumeau** (2 lancers), **Bâton du rêveur fou** (12 cases qui se mélangent à chaque tour), Bâton de lueur.
- **Les Ombres résistent** : éléments auxquels elles résistent, armure (retire des dégâts par coup), boucliers (absorbent des coups), et certaines se scindent. Un seul sort ne suffit plus en Veille haute : il faut un bâton pensé.
- **Réactions élémentaires** : un coup de givre, braise, foudre ou nature **marque** l’Ombre 3 s (pastille de couleur). Un autre élément la fait réagir : **Fonte** (givre + braise, ×2,5), **Surcharge** (braise + foudre, explosion qui brise les boucliers), **Embrasement** (braise + nature, brûlure qui se propage à deux voisines), **Supraconduction** (givre + foudre, armure ignorée 4 s), **Gel** (givre + nature, immobilisée 1,5 s, moins pour un boss), **Ronces électriques** (foudre + nature, chaîne vers trois Ombres). **Prisme** change d’élément à chaque tir et chaque copie, **Catalyse** double les réactions, **Sève** rend un sort nature et soigne un peu. L’aide est dans le grimoire.
- **Fabriquer les runes** : une rune vierge + poussière de songe + une matière liée à l’effet (charbon, glace, quartz, larmes, gemmes…), à l’Autel ou à la Bibliothèque. Les plus fortes demandent des **éclats runiques**, lâchés par les Ombres majeures et les boss (plus en Veille haute).
- **v1.2, 27 runes de plus (73 en tout, six familles)** : **23 sorts** (dont Lame de lune, Rafale d’aiguilles, Nuage de spores, Météore, Comète, Mine runique, et trois raretés : Tourbillon qui aspire les Ombres, Boule d’orage qui foudroie autour d’elle, Feu follet qui tire à tes côtés), **34 modifications** (Explosif, Venin, Lourdeur, Miroir, Spirale, Trop-plein, Affûtage, Pacte de sang qui paie en PV…), **5 halos** qui changent **tous les sorts à leur droite** (force, braise, givre, vent, lune), 3 multi-lancers, 3 déclencheurs et **5 passives** qui agissent tant qu’elles sont dans le bâton sans se lancer (Source de mana, Vigueur, Trèfle runique, Cadence, Amplificateur).
- **Rangs** : trois runes pareilles se fondent en une rune de rang II, puis III (sort : dégâts ×1,6 puis ×2,2 et mana −10 % par rang ; autres runes : effet ×1,5 puis ×2 et mana −20 % par rang ; délai −20 % par rang). Une étoile d’or par rang sur l’icône.
- **L’Atelier du bâton** (touche **B**, bouton « Bâton » du menu ; pendant une nuit **Tab** ou B, ou le bouton « Atelier » à côté du bâton) : on glisse les runes de la réserve dans les cases, on glisse une case sur une autre pour échanger, on la remet dans la réserve (ou clic droit) pour la vider ; clic sur une case puis une rune marche aussi. Fiche de la rune, aperçu d’un tour (tirs, mana, dégâts/s estimés, passives) et alertes (mana trop court, halo sans sort à sa droite, modification en fin de suite). Trois onglets dans le Bourg : **Le bâton** (choix du bâton, chacun garde sa suite ; quatre **suites enregistrées** à recharger), **Graver des runes** (toutes les recettes de runes, filtre « ce que je peux graver ») et **Toutes les runes** (les 73, possédées, gravables ou grisées, avec la façon de les débloquer). L’écran de pause n’édite plus le bâton.
- **v1.8, enchaîner et fusionner** :
  - **Enchaîner** : un déclencheur se pose **entre** deux sorts (`Étincelle · Testament · Onde`) ; les chaînes peuvent être longues, et chaque maillon frappe 25 % plus fort. Après un multi-lancer, il vaut pour tout le groupe. Les suites d’avant la v1.8 (déclencheur devant) sont réordonnées au chargement (`suiteVersEntreDeux`).
  - **Un sort enchaîné ne part jamais du lapin** : il naît de l’Ombre touchée ou du bout de la course, vise une autre Ombre s’il y en a une, et ses orbes tournent là où il est né. Si le porteur colle au lapin (orbe, onde, piège à ses pieds), la suite part de l’Ombre la plus proche. Un Retour ouvre son Testament au plus loin. Un Minuteur trop court part à la fin du sort.
  - **17 runes de plus (90 en tout)** : Nuée de feuilles, Arbalète fantôme, Pluie d’étoiles, Trou noir, Supernova ; Mitraille, Titan, Mitose, Gravité, Traînée de braises, Couperet, Cascade, Héritage ; Halo jumeau ; Grand chœur (tout part ensemble) ; Dernier souffle (à chaque Ombre dissipée) et Semeur (tout le long du chemin).
  - **Rangs I à V** : dégâts d’un sort ×1, 1,7, 2,8, 4,5, 7 ; effet des autres runes ×1, 1,5, 2, 2,6, 3,3. Aux rangs III et V la rune **s’éveille** (un exemplaire, une vague, des sauts… de plus). La fusion se fait dans l’atelier (et chez Barnabé), celles du bâton comptent ; elle est gratuite pendant une nuit, où une rune proposée sur deux niveaux environ est une rune déjà tenue.
  - **Améliorer un bâton** (`src/data/batons.ts`, onglet « Améliorer ») : dégâts (10 niveaux), mana (8), cadence (8), cases (4), puis l’Éveil (un sort de plus par tir) dès 12 niveaux. Chaque bâton garde les siens ; un bâton au plus haut coûte environ 23 000 poussières.
  - **Grimoires** : chaque page ajoute une case au bâton et offre sa rune, visible et déplaçable dans l’atelier. Une page se réécrit avec une rune du sac (qui y gagne un rang et peut être reprise) ; un grimoire peut avoir trois pages.
- **Runes de songe** : chaque niveau propose au moins une rune ; elle va dans une case libre, sinon dans la **sacoche** de la nuit, qu’on range à l’atelier. Rien de tout cela ne reste après le réveil.
- **Barnabé, le marchand de runes** (habitant du Bourg dès « Le premier songe », `src/data/runier.ts`) : il vend ses cinq raretés (jamais gravables), un étal du jour à −20 % parmi les runes qu’on sait graver, rachète les runes libres (un bon tiers de leur valeur) et **fond** trois runes pareilles en une du rang au-dessus (éclats runiques et poussière).
- **Effets visuels (FX)** : chaque élément a sa couleur dans des planches animées (`src/monde/fx.ts`, préparées par `tools/fx.py` depuis `assets-fx/`). Les projectiles ont un cœur qui tourne, chaque coup fait une petite étincelle, l’Onde un anneau, l’Étoile filante une nova, la Boule de braise une explosion, la Brume une vapeur qui respire, la Ronce des vrilles puis des pointes. Chaque réaction a son effet (vapeur, explosion et éclair, flammes qui suivent l’Ombre tant qu’elle brûle, aura électrique tant que son armure est brisée, étoile de glace, griffes de ronces). Au-delà de 140 FX à l’écran, les petits impacts ne naissent plus.
- **Bâtons rigolos (v1.3)**, chacun avec sa règle (`regle` dans `BATONS`) : **Baguette de pain** (chaque tour rend 3 PV), **Fourche du jardinier** (trois branches à 45 %), **Flûte du farceur** (un tir sur cinq gratuit et doublé, « Pouet ! »), **Houlette du berger** (ne vise pas, tire où l’on marche, +60 % de dégâts), **Sucre d’orge** (le mana ne remonte qu’en dissipant des Ombres), **Baguette arc-en-ciel** (tous ses sorts en Prisme), **Plumeau** (chaque tir part aussi derrière soi).
- **Livres de sorts (v1.3)**, dans la main à la place d’un bâton, des pages au lieu de cases : **Livre des rafales** (toute la page d’un coup, puis 2,4 s pour tourner la page), **Livre des hasards** (pages rebattues avant chaque tir, jamais de recharge), **Livre des échos** (chaque tir se relance à 60 %, mana lent), **Livre de sang** (pas de mana : chaque tir coûte des PV, +80 % de dégâts). Ils se fabriquent à la Bibliothèque ; l’atelier affiche la règle et adapte l’aperçu.
- **Ysolde la runiste** enseigne tout cela par ses six quêtes, qui donnent Rebond, Double, Déclencheur, Œil chercheur, le Bâton jumeau et le Bâton du rêveur fou.

### Le Songe sans fond (v1.1, la fin de partie)
Un songe sans fin pour continuer après l’histoire, dans [src/data/abysse.ts](../src/data/abysse.ts). Il reprend les boucles des jeux incrémentaux : des ennemis dont la force monte de façon géométrique, une monnaie qui monte un peu moins vite, des améliorations sans plafond dont le prix monte aussi, et un prestige (l’Éveil) qui remet à zéro contre un multiplicateur permanent. On finit toujours par buter sur un mur, et chaque cycle le repousse.

- **Entrée** : la Pierre sans fond (Autel, savoir de l’Insomnie : pierre taillée ×10, cristal de rêve ×5, larmes ×12, éclats runiques ×8, lingots d’or ×3), posée dans le Bourg. Le songe s’ajoute au panneau des Songes, avec son record et le bouton du **Puits des échos**.
- **Profondeurs** : chaque profondeur est générée à nouveau (graine au hasard) : décor, Ombres tirées selon la profondeur, 75 s + 1 s par profondeur (jusqu’à 2 min). PV des Ombres ×3 × 1,16 par profondeur, dégâts ×1,8 × 1,085, vitesse et densité qui montent doucement. À la fin du temps, une **brèche** s’ouvre (vortex bleu) : y entrer fait descendre d’une profondeur en gardant tout (niveau, sorts, runes de songe, PV, butin). Échap pour remonter.
- **Gardiens** : toutes les 5 profondeurs, un boss (6 000 PV, multipliés comme les Ombres) ferme la profondeur ; la brèche s’ouvre là où il tombe. Le premier gardien vaincu donne le savoir « Le fond n’a pas de fond ».
- **Altérations** : à partir de la profondeur 2, une à cinq altérations par profondeur (une de plus toutes les 3), chacune avec un bonus d’Échos (+15 à +20 %) : Ombres véloces, Carapaces (+3 armure), Boucliers de nuit (+2), Nuée, Colosses, Rage (dégâts +40 %), Prisme noir (résistance à un élément), Mana tari, Sans répit (ni cœurs, ni régénération, ni soins des sorts), Éclats noirs (une Ombre sur cinq tire), Scission (les Ombres se scindent en deux), Nuit des majeures. Elles poussent à changer de bâton d’une profondeur à l’autre.
- **La nuit te répond** : on ne touche que les Ombres entrées dans la vue, quelle que soit la portée des sorts, et elles ne tirent pas avant d’y être. La **Fureur** (`FUREUR_SANS_FOND`, `src/data/nuit.ts`) mesure combien de temps une Ombre tient une fois à l’écran : sous 0,7 s, elle gagne 1 à 5 points toutes les 4 s ; elle s’arrête à 90 Ombres vivantes, et retombe quand les Ombres tiennent plus de 6 s ou que le lapin est en danger. Elle se garde d’une profondeur à l’autre, et ne durcit un gardien qu’à moitié.
- **L’acharnement** (`ACHARNEMENT`, `src/data/nuit.ts`) : la Fureur du Songe sans fond aide aussi les Ombres à atteindre le lapin. Par point : recul et gel −3 % (−85 % au plus), vitesse +1,5 % (+60 % au plus), et les soins gagnés en combattant s’usent (÷ 1 + 0,04 × Fureur ; fontaines, cœurs et présents gardent leur plein effet). Une Ombre ne reste jamais gelée plus de 2 s d’affilée, puis résiste au gel un moment. Un lapin que rien n’a touché depuis 15 s fait monter la Fureur d’un point toutes les 4 s, jusqu’à 3 + la profondeur ; elle ne retombe à cause des PV que s’il prend encore des coups.
- **Portée** (`PORTEE_SANS_FOND`) : 330 × 190 px autour du lapin, quel que soit le zoom choisi. Une Ombre encore hors de portée reste pâle.
- **Après un gardien** : la salle se calme (ni Ombres, ni événements, ni défis), mais coffres, présents, autels, pactes, passages et fontaines servent encore avant de descendre.
- **Le grand saut** (`SAUT`, `src/data/abysse.ts`) : la brèche descend d’une profondeur, plus une tous les 4 points de Fureur, jusqu’à 10 d’un coup ; un grand saut s’arrête sur le dernier gardien à portée. Les profondeurs traversées donnent tous leurs Échos, et les sautées des larmes, des éclats runiques et de la poussière. Chaque profondeur sautée rend un point de Fureur : la nuit reste un peu plus dure qu’avant.
- **Échos** : 4 × 1,17 par profondeur franchie, plus les bonus d’altérations ; en remontant, la profondeur en cours compte à 30 %. Le butin habituel (poussière, larmes, éclats runiques) monte aussi avec la profondeur : c’est le meilleur endroit pour farmer.
- **Le Puits des échos** (panneau) : 9 améliorations sans plafond, sauf mention (prix × 1,3 à × 2,2 par niveau) : Force (dégâts ×1,12), Vie (PV ×1,1), Mana (×1,08), Hâte (−4 %, 15 niv.), Moisson (Échos ×1,15), Butin (×1,2, 25 niv.), Savoir (+1 niveau au départ, 15 niv.), Ancre (partir 5 profondeurs plus bas, jusqu’au record du cycle moins 4), Murmure (production du Puits ×1,25).
- **Runes élevées** : chaque rune possédée s’élève avec des Échos : un sort frappe ×1,15 par niveau, une autre rune coûte 5 % de mana en moins par niveau (jusqu’à −65 %). C’est ce qui rend les sorts de plus en plus forts sans limite.
- **Le Puits murmure** : à partir de la profondeur 3, il produit des Échos pendant l’absence, selon le record du cycle, jusqu’à 12 h ; on les récolte dans le panneau.
- **L’Éveil** (prestige) : ouvert à la profondeur 15 d’un même cycle. Il remet à zéro les Échos, les améliorations, les runes élevées et le record du cycle, et donne de la **Lucidité** : (record du cycle ÷ 8)^1,8, arrondi en dessous. Chaque point, pour toujours : dégâts ×1,05, PV ×1,03, Échos ×1,06, qui se multiplient entre eux.
- **Records** : meilleure profondeur, record du cycle, 8 plus belles descentes (profondeur, départ, temps, niveau, Échos, cycle). Les grands nombres s’écrivent en k, M, Md, T puis en notation scientifique.
- **Équilibrage** : tout est dans `src/data/abysse.ts` (raisons des suites, prix, gains de Lucidité). Les Échos n’agissent que dans le Songe sans fond, pas dans les autres songes.

### La Constellation
Un grand arbre de passifs en forme de ciel, dans [src/data/constellation.ts](../src/data/constellation.ts). On l’ouvre en posant la **Lunette des songes** (Forge, après le premier songe) dans le Bourg.

- **204 étoiles, 252 liens**, générés depuis une graine fixe : le Bourg au centre, 7 étoiles du seuil, une corolle, puis **7 figures** (Lièvre, Lanterne, Chouette, Baleine, Cerf, Renard, Couronne) qui rayonnent, chacune avec sa colonne de 9 étoiles, ses branches, sa boucle, ses ponts vers les figures voisines et un arc extérieur.
- **Types** : étoiles mineures (petits bonus), **35 notables** (effets nommés, comme « Bulle d’égide » ou « Renouveau »), **7 étoiles clés**, une par figure, puissantes mais avec un prix (« Lièvre de lune » : +30 % vitesse, +12 % esquive, −25 % PV).
- **Trois anneaux** : Ciel proche (visible d’office), Ciel du milieu (Lentille de lune, Autel), Ciel lointain (Miroir des étoiles, savoir du Dormeur). Les anneaux fermés sont voilés.
- **Prix** : poussière (4 / 10 / 24 selon le type, +50 % par anneau, et qui monte avec le nombre d’étoiles allumées) ; les notables demandent aussi des larmes d’ombre, les clés un cristal de rêve. L’Observatoire restauré retire 15 %. Tout allumer coûte environ 9 000 poussières.
- **Règle** : on allume une étoile reliée à une étoile déjà allumée. « Éteindre le ciel » rend tout ce qui a été dépensé.
- **La carte** : plein écran, déplacer en glissant, molette ou +/− pour zoomer, survol pour la fiche (effet, prix, ce qui manque), clic pour allumer. Le panneau de côté résume le lapin dans les songes, les anneaux et les figures.
- **v1.8, le ciel agrandi** : 456 étoiles. Un quatrième anneau, le Ciel profond (Miroir des étoiles), porte sept petites figures ouvertes à tous (cinq éléments, le bâton, le voyage) et quatorze **Voies**, deux par grande figure. On suit une Voie à la fois, deux après 4 songes différents vaincus, trois après 5, une de plus après le premier Éveil ; on peut quitter une Voie, tout est rendu. Leurs pouvoirs sont joués par [src/monde/talents-songe.ts](../src/monde/talents-songe.ts).
- **Rangs et prix (v1.8, ils remplacent les prix ci-dessus)** : une étoile mineure monte au rang III (+50 % de son effet par rang, pour deux puis quatre fois son prix). Le prix dépend du type et de l’anneau, plus du nombre d’étoiles allumées. Repère : une nuit gagnée rapporte environ 350 poussières au Jardin et 4 600 au Puits de l’insomnie, avant les bonus ; tout allumer hors Voies en coûte 94 000, tout renforcer 180 000 de plus. Les étoiles allumées avant la v1.8 restent acquises et se rallument gratuitement.
- **Ancienne Constellation (15 nœuds)** : à la mise à jour de la sauvegarde (v5), la poussière dépensée est rendue et Mira le dit.

### Habitants et quêtes secondaires
Les habitants (PNJ) vivent dans des maisonnettes Sprout Lands, posées près de la place du Bourg avec leur propre graine (`src/data/pnj.ts`, placement dans `src/monde/carte.ts`). Bulle au-dessus de leur tête : **!** une quête à confier, **…** une quête en cours, **étoiles** une quête prête à rendre. E pour leur parler : ils confient leur quête (acceptée d’office), rappellent l’objectif, reprennent les objets à livrer et donnent la récompense, ou bavardent.

| Habitant | Sprite | Arrivée | Quêtes (dans l’ordre) |
|---|---|---|---|
| Pipette, souris grise collectionneuse | `little_grey_mouse` (extension halloween), ×2 | dès le début | Un nid pour l’hiver (fibre, chêne) → Le cabinet de curiosités (20 matières au Codex) → Un trésor d’autrefois (1 relique) → Confiture des deux royaumes (fraises, miel ; après les Cerisiers) |
| Marguerite, vache amie des jolies choses | `Free Cow Sprites` (pack de base) | Foyer étape 1 (elle arrive en cours de partie, avec un message) | Un coin pour rêvasser (poser un banc) → Des fleurs aux fenêtres (2 pots de fleurs) → Un Bourg accueillant (Charme 30) → Le goût du miel (5 miels) |
| Anselme, gardien du Grand Phare (humain, v1.0) | `habitants/anselme.png` | Bibliothèque étape 1 (il dormait entre les rayonnages) | La tisane du réveil → une quête par royaume (Brumes, Mines, Givre, Rivage, Plaine) → Le puits sans fond → Un vrai sommeil (après l’Insomnie). Chaque quête rend une **page de son journal** (7 pages, onglet Collection) qui raconte la longue nuit. |
| Ysolde, runiste (humaine, v1.0) | `habitants/ysolde.png` | après « Le premier songe » | Première rune → Les ombres solides → Les éléments → La première Veille → Les Grottes de cristal → Le bâton du rêveur fou (Veille 3) |
| Élise, cartographe (humaine, v1.0) | `habitants/elise.png` | après la Lueur rallumée | Une quête par île agrandie (planches et cordes, pétales éternels, soie de lune, glace éternelle, pièces anciennes, poussière de nébuleuse) → L’atlas complet (Codex 220) |

- **Objectifs possibles** : livrer des objets (repris en rendant la quête), récolter, fabriquer, apaiser, dissiper des Ombres (compteurs qui partent de zéro), poser des meubles, atteindre un Charme, remplir le Codex, trouver des reliques, gagner un songe (un songe précis, à une Veille minimale).
- **Les humains (v1.0)** : leurs sprites sont dérivés des héros Charlie et Zoé (`tools/habitants.py`, changement de palette). Leur arrivée peut dépendre d’une étape de chantier, d’une quête de Mira ou d’une victoire dans un songe. Récompenses : éclats, meubles, matières, tisanes.
- **Épingler** : une quête acceptée s’épingle d’office s’il reste de la place. Elle s’affiche à droite de l’écran, sous la quête de Mira, avec sa jauge. Le journal (J) a une section « Quêtes secondaires » avec Épingler / Désépingler, **3 épingles au plus** (`EPINGLES_MAX`). Une quête rendue se désépingle.
- **Codex** : onglet « Habitants » (jauge sur tous les habitants, prévus compris).
- **Habitants prévus** (12, `actif: false`, avec leur sprite repéré et des idées de quêtes) : Cocotte la poule postière, Tilio l’apprenti (Bourg) ; Neige la souris poétesse, Maître Coassin le crapaud (Cerisiers) ; Brumaille le petit fantôme, Filomène l’araignée tisserande (Brumes) ; Charbonnette la souris noire, Grisou le mineur (Mines) ; Flocon (Toundra), Capitaine Bigorneau (Rivage), Sélène (Plaine Astrale), le Marchand de sable (Songes).
- Pour activer un habitant : remplir `visuel`, `maison`, `desc`, `bavardages`, passer `actif: true`, écrire ses quêtes, importer son sprite (`tools/importer-assets.py`), puis `npm run check:eco`. Un habitant hors du Bourg attendra que les maisonnettes existent dans les autres royaumes (et en vue de côté pour les Mines).

### Les activités des îles (v1.10)
Cinq îles ont un habitant dédié qui propose une activité et demande des récoltes. L’île et sa récolte à pied ne changent pas : l’activité est une autre façon d’aller chercher les mêmes ressources, et tout compte dans les mêmes quêtes.

| Île | Habitant | Activité | Scène |
|---|---|---|---|
| Bois des Cerisiers | Maître Coassin | la troupe de grenouilles | `Troupe` |
| Forêt des Brumes | Brumaille | l’enquête des esprits | `Enquete` |
| Toundra Givrée | Tilda | la grande descente en luge | `Luge` |
| Rivage Englouti | Malo | la mer à fouiller, en barque | `Barque` |
| Plaine Astrale | Sélène | le billard de gravité | `Astres` |

- **Quêtes** (`src/data/pnj.ts`) : quatre récoltes qui racontent une petite histoire, puis trois demandes qui reviennent sans fin (`repetable`), la moins souvent rendue d’abord. Celles-là ne se prennent que si on le veut, et ne comptent pas dans les totaux.
- **Butin** (`src/monde/activites.ts`) : il va dans le vrai sac, avec un point d’expérience par objet et un peu d’harmonie. Les améliorations se paient avec le sac et restent dans `etat.activites`.
- **Rien n’est dévoilé** : une matière qu’on ne sait pas encore récolter à pied est remplacée par sa cousine simple (`COUSINES`), un habitant de la mer pas encore rencontré n’a que son métier, et les sous gagnés avant Port-Fanal attendent dans une bourse.
- **Essayer** : `npm run essais` ouvre le jeu sur une partie à part, avec une barre pour aller d’une île à l’autre.

### Les décors utiles (v1.11)
Un objet qui a l’air de servir sert. Tout meuble, sauf les tapis, a une fonction (`src/data/decors.ts` pour les chiffres, `src/jeu/decors.ts` pour les règles, `src/monde/decors.ts` pour les gestes). Le Sac l’annonce sur la ligne « Utile : … ».
- **Autel de cristal** : une offrande de poussières (ou une grande, avec des larmes, à l’effet doublé) donne une faveur parmi six pour la prochaine nuit de Songes. Une seule à la fois, effacée au réveil.
- **Table d’alchimie** : trois essences d’une sorte en deviennent une autre. **Chaudron** : une tisane chaude agit moitié plus fort ou plus longtemps.
- **Tables** : un repas ou un banquet. **Horloge** : ce qui se prépare et dans combien de temps. **Poteau indicateur** : voyage vers une île déjà ouverte. **Boîte aux lettres** : une lettre par jour.
- **Cristaux** qui chantent et se répondent, **bannières** (une seule hissée, +10 % d’XP dans ses métiers), **lampes** à allumer ou éteindre, **corde à linge** et **lanternes** pour la prochaine nuit, plantes à arroser, étagères à fouiller, livres à lire.
- **Sur les îles** : stèles, bougies, toiles, cocons, bonshommes et chats de neige, sapins de fête, casiers, tonneaux, barques, arbre étoilé. **À Port-Fanal** : distributeurs, puits aux vœux, affiches, plan de la ville, poubelles.
- **Règle** : les cadeaux reviennent une fois par jour, et l’invite dit « (à demain) » quand c’est déjà fait. Un nouveau décor qui ressemble à un outil doit recevoir une fonction.

### Ressources et recettes
336 ressources en 18 catégories : outils, équipement, bois, minéraux, végétaux, produits animaux, essences, collections (poissons du Rivage, gemmes des Mines), objets raffinés, composants, tisanes, clés, monnaie (Éclats de Lueur), reliques, meubles, arcanes (équipement des Songes), matières des Songes et runes. 181 recettes réparties sur 8 stations : Établi, Autel des portails, Scierie, Herboristerie, Bibliothèque, Forge, Métier à tisser, Observatoire. 42 types de gisements. Règles et validateur : skill `lueur-economie`.

**Le Carnet d’artisan (C, refait en v1.9)** : les objets sont rangés par usage (Matériaux, Outils et clés, Meubles, Tenue des Songes, Runes, Ateliers), et dans chaque onglet par état : prêt, il manque des matières, niveau à atteindre, déjà à toi, à découvrir. Un point bleu marque ce qu’on n’a jamais fabriqué.
- **Fabrication en chaîne** (`src/jeu/fabrication.ts`) : « Fabriquer » fait aussi les étapes intermédiaires (planches, cordes, lingots…), annoncées avant l’appui. Trois couleurs partout : vert, c’est là ; orange, ça se fabrique en route ; rouge, à trouver. La fiche dit alors ce qui manque vraiment, en matières brutes, et où le récolter.
- **Ma liste** : on y ajoute des recettes (avec une quantité) et des chantiers, 8 au plus ; la quête de Mira et les quêtes épinglées qui demandent des objets s’y ajoutent seules. Elle additionne ce qu’il reste à récolter, royaume par royaume, et s’affiche à droite de l’écran. Une recette fabriquée est rayée de la liste.
- Un chantier a deux boutons de plus : « Fabriquer ce qui manque » et « Ajouter à ma liste ».
- Clic droit (appui long, X à la manette) sur un objet : le fabriquer ou l’ajouter à la liste sans ouvrir sa fiche.
- Jamais de spoil : un objet jamais vu, sans recette connue, reste « ??? ».

## 6. Jauges et récompenses
Lueur du Bourg, étapes de chantier, 6 métiers, Harmonie par royaume (paliers à 25/50/75/100 %), Codex, Souffle, Flamme du Foyer (paliers à 3/7/14/30 jours). Détails et règles : skill `lueur-progression`.

**Quêtes du jour** : trois quêtes faisables tirées chaque jour parmi 24 modèles de six types (récolter, fabriquer, apaiser, déposer, gagner de l’XP, visiter). +3 éclats chacune, coffre de 5 éclats pour les trois.

**Quêtes secondaires** : 37 quêtes confiées par Pipette, Marguerite, Flocon, le Capitaine Bigorneau, Anselme, Ysolde et Élise, à épingler dans le HUD (voir « Habitants et quêtes secondaires »).

**Quêtes principales** : soixante-deux quêtes racontées par Mira, de « Premiers pas » à « L’aube » (Brumes, esprits égarés, soie, métier à tisser, encre, grimoires, Mines, chauves-souris, charbon et fer, Forge, lingots, puis Toundra, braseros, Rivage, Coque du Lumen, ponton du Port, Clé astrale, Plaine Astrale, Grand Phare, royaumes étendus, Bourg après le phare). **v1.0** : six quêtes s’insèrent dans le récit (« La runiste », « Le dormeur », « Les voiles », puis le dernier chapitre : « Le gardien ne dort pas », « La dernière nuit » contre l’Insomnie et « L’aube »). Le journal d’Anselme dit ce que Mira ne savait pas : la Lueur se nourrissait des rêves du Bourg, et l’Insomnie, née des soucis, les boit. Une sauvegarde v6 reprend juste après la dernière quête faite.

**Restauration visible** : un bâtiment en ruine ne montre que le bas de ses murs, gris et entouré de gravats. Chaque étape le relève, lui rend ses couleurs et ajoute ses décors (âtre allumé, piles de bois, fleurs, bougies…). Terminé, il brille doucement.

**Reliques (v0.6.5)** : chaque relique trouvée donne un petit effet permanent, et les quatre reliques d’un royaume réunies éveillent un pouvoir (`src/data/reliques.ts`, Codex → Reliques).
| Royaume | Effets des reliques | Collection complète |
|---|---|---|
| Bourg | +5 % d’XP partout, apaiser −15 % de souffle, +6 % de vitesse, coffres +50 % d’éclats | **Le Trousseau du gardien** : H ramène au Bourg, ou devant le Foyer |
| Cerisiers | +15 % d’XP des Arcanes, cueillette double +8 %, +1 éclat par quête du jour, cueillette rare +25 % | **Le Chœur du Bois** : des pétales sous tes pas, les fleurs repoussent deux fois plus vite |
| Brumes | repousse +10 %, +10 de souffle max, récolte double +4 %, trouvailles rares +10 % | **Le Fil du destin** : une fois par jour, « Relancer » une quête du jour |
| Mines | minage double +8 %, achats −10 %, minage rare +25 %, rachat +10 % | **Le Flair du prospecteur** : filons gorgés de gemmes qui scintillent (×3 rares), palier riche révélé |
| Givre | bûcheronnage double +8 %, meilleure prise sur la glace, belles prises +10 %, souffle +15 % plus vite | **Les Patins d’argent** : sur la glace, 40 % plus vite, sans glisser, avec une traînée de givre |
| Rivage | +4 % de vitesse, trouvailles rares +5 %, belles prises +15 %, marée basse +1 min | **L’Amie des marées** : Perle, une petite tortue, te suit ; marée basse +1 min 30 |
| Astral | Constellation −5 %, +5 % d’XP, +10 de souffle max, repousse +5 % | **Le Ciel retrouvé** : étoiles filantes sur le Bourg, Constellation −10 % de plus |
## 7. Vie réelle : les Offrandes
Une tâche terminée, une session de concentration, une habitude tenue ou du sport deviennent une Offrande : Inspiration (+50 % d’XP pendant 10 min), Souffle et un éclat, dans la limite de 8 par jour. Saisie à la main, import JSON, ou `window.lueur.offrande()` pour un futur connecteur d’agenda, de liste de tâches ou de santé. Règles et format : skill `lueur-vie-reelle`.

## 8. Commandes
ZQSD, WASD ou flèches pour se déplacer · E ou Espace pour agir (et parler aux habitants) (garder pour récolter en continu) · **en vue de côté** : gauche/droite pour courir, Espace (ou haut) pour sauter, haut/bas pour grimper aux échelles, E pour agir · R ranger un meuble (et, après la fin, déplacer un arbre, un rocher ou un décor du Bourg) · Maj Élan (une ruée, dès Course 5) · H rentrer au Bourg (avec le Trousseau du gardien) · I Sac · C Artisanat (recherche, clic droit sur une recette) · J Quêtes · G Succès · K Codex · P Métiers · N Songes · B Atelier du bâton · O Offrandes · Échap Options ou fermer. **Options** : « Distance de la caméra » (Très loin, Loin, Normale, Proche, Très proche) éloigne ou rapproche la vue du jeu dans le Bourg, les royaumes, les Mines et les Songes ; l’interface garde sa taille. **Dans les Songes** : ZQSD, WASD ou flèches pour bouger, 1 à 4 ou clic pour choisir une lumière, Tab (ou B) pour l’atelier du bâton, Échap pour la pause, V (ou le bouton à côté de l’horloge) pour l’accéléré ×1, ×2, ×5 (gardé d’une nuit à l’autre).

**Manette (v1.4)** : toute manette reconnue par le navigateur (Xbox, PlayStation, Switch Pro ; les noms des boutons s’adaptent). Stick gauche ou croix pour se déplacer, en analogique · A agir, parler, récolter en le gardant · B annuler une pose · Y ranger ou déplacer un décor · RB ou RT Élan · Select rentrer au Bourg · Start ouvrir le dernier menu. **Dans les menus** : croix ou stick pour déplacer le curseur, A valider, B revenir ou fermer, X faire le clic droit (épingler une recette, menu d’un objet), LB et RB changer de panneau, LT et RT changer d’onglet, stick droit faire défiler. **Mines** : A sauter, X agir. **Pêche** : A lancer, B rentrer. **Songes** : stick pour bouger, A, RB ou RT Élan, Y ou Select atelier du bâton, X accéléré, Start pause, croix et A pour choisir une lumière. **Constellation** : stick gauche pour parcourir le ciel, stick droit ou gâchettes pour zoomer, le viseur accroche l’étoile la plus proche, A l’allumer, Y l’éteindre, X recentrer, Select le panneau des anneaux. Le jeu bascule seul entre clavier, manette et tactile selon ce qu’on touche en dernier, et toutes les aides à l’écran suivent.

**Tactile (v1.4)** : sur téléphone ou tablette, le jeu passe seul en version tactile (réglable dans les Options : Auto, Toujours, Jamais). Joystick flottant sous le pouce gauche, gros bouton d’action à droite dont le nom suit ce qu’on vise (« Couper », « Parler », « Pêcher »), boutons Élan, Autre, Annuler, Sauter, Lancer ou Rentrer selon la scène, et en haut à droite Menu, Foyer et Pause. Pour poser un meuble : toucher une case pour viser, puis « Poser ». Appui long sur une recette ou un objet pour le clic droit. Constellation : glisser pour parcourir, pincer pour zoomer, toucher une étoile pour la lire, la toucher encore pour l’allumer. Panneaux en plein écran sur les petits écrans, plein écran et paysage demandés au lancement, et le jeu s’installe sur l’écran d’accueil (manifeste et icônes). Les confirmations se font par un second appui au lieu des fenêtres du navigateur.
**Écran dégagé** : au tactile, les notifications passent une par une, en petit, en haut de l’écran (au-delà de trois en attente, elles se résument en une ligne), la carte de droite ne montre que la quête principale (« N autres » déplie le reste, toucher la carte la réduit à son compteur) et les jauges tiennent sur une ligne. Options > Affichage règle tout cela sur chaque appareil, et permet de couper une famille de notifications : découvertes, succès et défis, quêtes, niveaux et chantiers. Les réponses à un geste (type `info`) s’affichent toujours. Une nouvelle notification passe par `bus.emit('toast', …)` avec un type rangé dans une famille de `src/ui/affichage.ts`.

## 9. Technique
Phaser 4.3 + TypeScript + Vite. Moteur de règles indépendant de Phaser (`src/jeu`), contenu déclaratif (`src/data`), rendu Phaser (`src/monde`), interface HTML (`src/ui`). Son des Songes synthétisé en WebAudio (`src/son` : bruitages préparés hors ligne, musique jouée par un séquenceur en direct, branchés sur le volume et la sourdine de Phaser). Cartes générées à partir d’une graine propre à chaque sauvegarde (île, autotile, gisements). Sauvegarde automatique dans le navigateur, export et import en JSON (version 7). Sprites : chaque décor a un rectangle exact dans sa planche, et un bâtiment peut avoir un `pied` (perron ou marches qui dépassent devant les murs) qui ne compte pas dans son emprise sur la carte.

## 10. Feuille de route
- **v0.2 (faite)** : Forêt des Brumes jouable (sol automnal, brume, lucioles, esprits égarés, soie, ambre), restauration visible de tous les bâtiments, sept nouvelles quêtes principales.
- **v0.3 (faite)** : Mines Profondes jouables en vue de côté (style S4M, six étages, échelles, filons selon la profondeur, chauves-souris), six nouvelles quêtes jusqu’à la Clé de Givre.
- **v0.3.1 (faite)** : icônes exactes de RPG Items - Retro Pack pour 40 matières, collection de 6 gemmes dans les Mines, bulles d’émotion et « ! » des chantiers (RPG Asset Pack 2), grenouilles redécoupées.
- **v0.3.2 (faite)** : outils à paliers (hache, pioche, faucille, canne ; pierre → cuivre → fer → or), 26 gisements verrouillés, trois nouvelles quêtes (outils de pierre, pioche de cuivre, fer), Forge rallumée au cuivre.
- **v0.3.3 (faite)** : passages d’exploration (Verger oublié, Sanctuaire des pétales, Cœur de la brume, Profondeurs des Mines), lanterne des esprits et lampe de mineur, coffres et onglet « Lieux secrets ».
- **v0.4 (faite)** : chiffres lisibles partout (police système nette pour les chiffres, badges sombres), nouveau Sac (onglets, fiche d’objet avec origine et usages), 19 meubles à poser dans le Bourg et Charme, les Songes (roguelite de survie, 8 sorts, 6 passifs, 13 Ombres, équipement, Constellation, 10 savoirs), filtre « ce que je peux fabriquer » dans le Carnet.
- **v0.4.1 (faite)** : outils et équipements fabriqués une seule fois, distance de la caméra dans les Options, deux habitants (Pipette, Marguerite) et 8 quêtes secondaires à épingler, 12 habitants prévus, onglet « Habitants » du Codex.
- **Habitants, suite** : activer Cocotte et Tilio dans le Bourg, puis un ou deux habitants par royaume ; maisonnettes hors du Bourg et en vue de côté.
- **Progression, couche suivante** : recettes découvertes en ramassant une matière ou en trouvant un plan (les coffres des passages pourront en contenir).
- **v0.3.x** : marqueurs de reliques de la Grande lunette ; chariots ou monte-charges entre les étages.
- **v0.4.2 (faite)** : salles des Songes fermées et décorées, quatre songes avec leurs pierres, difficultés et boss à attaques, Constellation de 204 étoiles sur trois anneaux, Lunette, Lentille et Miroir, carte du ciel.
- **v0.5 (faite)** : refonte du Bourg avec World of Solaria (herbe, eau animée, chemins tracés entre les bâtiments, place pavée, bâtiments et maisons, animaux), décors plus denses dans tous les royaumes, maîtrise des métiers, l’Échoppe de Noisette (achat, troc, vitrine), ta maison à agrandir et décorer (murs, sols, confort), l’étang et son mini-jeu de pêche avec Papy Nénuphar, un onglet par bâtiment dans le carnet d’artisan, trois héros au choix, 24 nouvelles Ombres.
- **v0.6.5 (faite)** : pêche refaite (fil souple, canne qui plie, poissons animés, interface en papier), Mines de 30 étages en 6 paliers avec portes et choix du palier, 7 nouveaux filons et 7 matières, noms et état au-dessus des bâtiments, clés fabriquées une seule fois, effets des 28 reliques et 7 pouvoirs de collection.
- **v0.8 (faite)** : royaumes étendus après la fin (New Game+) : toutes les cartes plus grandes et plus fournies, 13 nouveaux gisements, 20 nouvelles matières, outils de lueur (palier 5), Couronne du Grand Phare en trois étapes, quatre quêtes de Mira.
- **v0.9 (faite)** : le Bourg après le phare : Moulin des automates (6 machines à 5 niveaux), Grande Halle, Chapiteau des fêtes, déplacer arbres, rochers et décors du Bourg, 12 meubles de l’Aube, 2 tisanes, 5 créatures des îles étendues, 5 quêtes de Mira.
- **v1.0 (faite)** : Carnet avec recherche, clic droit et recettes épinglées ; talents de métier (arbres de 4 paliers) et aptitudes de pratique (Course et son Élan, Souffle, Vitalité, Concentration) ; bâton runique à 46 runes et 8 bâtons, réactions élémentaires, Ombres à résistances, armure et boucliers, Veilles 0 à 10, Puits de l’insomnie ; trois habitants humains (Anselme, Ysolde, Élise) et 21 quêtes, journal du gardien, six quêtes de Mira jusqu’à « L’aube » ; décors coupés corrigés partout ; FX animés pour les sorts et les réactions (packs de BDragon1727 et d’unTied Games).
- **v1.1 (faite)** : le Songe sans fond, la fin de partie : profondeurs générées sans fin, 12 altérations, gardiens toutes les 5 profondeurs, brèches, Échos, Puits des échos (9 améliorations, runes élevées, production pendant l’absence), Éveil et Lucidité, records.
- **v1.2 (faite)** : le bâton runique seul dans les Songes (plus de sorts automatiques), Atelier du bâton (glisser-déposer, réserve, sacoche, suites enregistrées, aperçu et alertes), gravure et catalogue des 73 runes, 27 nouvelles runes dont halos et passives, rangs II et III, Barnabé le marchand de runes (achat, revente, fusion).
- **v1.3 (faite)** : la garde-robe des songes : six emplacements d’équipement (chapeau, bottes et amulette en plus), 7 bâtons rigolos et 4 livres de sorts aux règles à part, 7 chapeaux, 7 robes et tenues, 5 bottes, 6 amulettes, 36 recettes.
- **v1.4 (faite)** : jouable à la manette (Xbox, PlayStation, Switch Pro : déplacement analogique, curseur dans tous les menus, glyphes des bons boutons, Constellation au viseur) et version mobile tactile détectée seule (joystick flottant, boutons d’action contextuels, menu ☰, appui long, pincer pour zoomer, mise en page compacte, plein écran et installation sur l’écran d’accueil).
- **v1.4.1 (faite)** : accéléré des Songes (×1, ×2, ×5), portes peintes dans les maisons de Solaria qui n’en avaient pas, bloc de pierre en trop sous la Forge, buisson des ronces entier, souches des chênes coupés, habitants et Mira qu’on ne traverse plus, annonces des Songes qui ne clignotent plus, dalles jusqu’aux murs de côté.
- **v1.5 (faite)** : les salles des Songes deviennent des îles de rêve qui flottent dans le vide (Jardin, Crypte, Grottes de cristal, Nef, Puits), et tout le son des Songes est refait : 67 bruitages synthétisés (chaque sort fait du bruit), une musique rythmée par salle qui monte avec la nuit, change pour le boss et finit en fanfare.
- **v1.6 (faite)** : Port-Fanal. Le Port rebâti et le Lumen renfloué font la navette entre le Bourg et la ville ; une carte urbaine, l’Entrepôt comme nouvelle base, 18 nouvelles matières et 9 pièces d’usine, la Fonderie et l’Atelier mécanique, les Ateliers automatisés (foreuses, tapis roulants, machines), la Boutique (réserve à emboîter, étals, journée de vente avec clients et chapardeurs), le Bazar, le courrier de Cocotte, quatre habitants et 26 quêtes.
- **v1.9 (en test)** : Carnet d’artisan refait, fabrication en chaîne, « Ma liste », sac rangé par étagères avec une recherche.
- **v1.9, les mines sinueuses (en test)** : une mine neuve à chaque descente, bien plus profonde, avec plateformes, boyaux, éboulis, coffres et monte-charge.
- **v1.10, les activités des îles (en test)** : une activité par île, son habitant et ses quêtes de récolte.
- **v1.11, les décors utiles (en test)** : une fonction pour chaque meuble, pour une quinzaine de décors des îles et pour ceux de Port-Fanal.
- **v1.7 (en test)** : succès (156 séries, 673 paliers), rangs de Gloire à bonus permanents, cinq trophées, défis de la semaine et défis sans fin.
- **v1.7, les secrets (en test)** : 21 secrets cachés dans tous les royaumes, dont 10 montages de meubles, avec leurs énigmes dans le Codex.
- **Suite possible de la v1.6** : des meubles de ville pour la Boutique et la maison, d’autres mini-jeux en ville (livraisons à vélo, concours de vitrines), des commandes spéciales de clients, une deuxième ligne du Lumen vers d’autres îles.
- **Suite possible de la v1.5** : le même son pour le Bourg et les royaumes, une salle propre au Songe sans fond, un réglage séparé pour les bruitages des sorts.
- **Suite possible de la v1.4** : vibrations de la manette, réglage de la taille des boutons tactiles, remappage des boutons.
- **Suite possible de la v1.3** : voir le chapeau et la robe sur le lapin dans les Songes, des ensembles (bonus quand on porte trois pièces assorties), des pièces trouvées seulement dans le Songe sans fond.
- **Suite possible de la v1.2** : reliques de songe (effets permanents pendant une nuit, façon Magicraft), runes trouvées dans les coffres des passages, défis à bâton imposé.
- **Suite possible de la v1.1** : défis de la semaine (graine fixe pour tous, bâton imposé), altérations qui donnent des runes uniques, un second prestige au-dessus de l’Éveil, des gardiens propres au Songe sans fond.
- **Suite possible de la v1.0** : runes trouvées dans les coffres et les passages, un autel pour fusionner deux runes, défis de la semaine dans les Songes (bâton imposé), habitants humains dans les autres royaumes.
- **Suite possible de la v0.9** : automates dans les autres îles (une pompe à corail, une ruche mécanique), clairières secrètes dans les grandes cartes, déplacer aussi les bâtiments.
- **v0.6 (faite)** : Toundra Givrée (lac gelé et glissade, cinq braseros, pêche sous la glace, neige qui monte, esprits du givre) et Rivage Englouti (plage de sable, marée en temps réel, estran, ponton et pêche en mer, ondins), Flocon et le Capitaine Bigorneau avec 8 quêtes secondaires, Grotte de givre et Coque du Lumen, 17 nouvelles matières, sept quêtes de Mira jusqu’à la Clé astrale.
- **Suite possible de la v0.6** : bateau pour rejoindre un îlot au large à marée basse, aurores boréales la nuit dans la Toundra, coquillages de collection.
- **v0.7 (faite)** : Plaine Astrale jouable (prairie de nuit, étoiles filantes, cinq pierres-étoiles et leur constellation, feux follets), six quêtes de Mira jusqu’au Grand Phare, fin de l’histoire principale avec son écran de fin, phare rallumé avec halo et faisceau.
- **Suite possible de la v0.7** : Sélène l’astronome et ses quêtes dans la Plaine, une clairière secrète astrale, un monde « après la fin » (défis quotidiens du phare).
- **Vie réelle** : pont local qui transforme un export d’agenda ou de liste de tâches en Offrandes.
- **Avant toute diffusion publique** : remplacer les assets Sprout Lands (licence non commerciale, sans redistribution) ou obtenir l’accord de l’auteur.
