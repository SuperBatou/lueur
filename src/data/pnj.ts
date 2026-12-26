// Les habitants (PNJ) et leurs quêtes secondaires.
// Un habitant `actif` est dans le jeu : il a une maisonnette dans son royaume, des bavardages et des quêtes.
// Les autres sont prévus : leur sprite est repéré dans les assets, leurs idées de quêtes sont notées pour plus tard.
// Règles d'écriture : skill `lueur-univers`. Réglages et validation : skill `lueur-economie` (npm run check:eco).
import type { ActiviteId } from './activites.ts';
import type { Condition, RoyaumeId } from './types.ts';

export interface Pnj {
  id: string;
  nom: string;
  espece: string;           // ce qu'on lit dans le Codex sous son nom
  desc: string;             // sa page du Codex
  royaume: RoyaumeId;
  actif: boolean;           // false : prévu, pas encore dans le jeu
  /** Planche dans public/assets/sprout/ : taille d'une image, images de l'attente, vitesse. */
  visuel?: { cle: string; l: number; h: number; feuille: [number, number]; repos: number[]; fps: number; echelle?: number; chemin?: string; tete?: [number, number, number] };
  maison?: number;          // maison de l'habitant : index dans VUES_HABITANTS (src/data/maison.ts)
  activite?: ActiviteId;    // l'activité de l'île qu'il propose (src/monde/activites.ts)
  arrivee?: Condition;      // quand il s'installe ; absent : dès le début
  bavardages: string[];     // ce qu'il dit quand il n'a rien à demander
  source?: string;          // habitants prévus : où trouver son sprite
  idees?: string[];         // habitants prévus : pistes de quêtes
}

/** Objectif d'une quête secondaire. Les objectifs « compteur » partent de zéro quand on accepte la quête. */
export type ObjectifSecondaire =
  | { type: 'livrer'; objets: Record<string, number> }          // objets donnés à l'habitant en rendant la quête
  | { type: 'recolter'; ressource: string; n: number }          // compteur
  | { type: 'fabriquer'; recette: string; n: number }           // compteur
  | { type: 'apaiser'; n: number; creature?: string }            // compteur
  | { type: 'songe'; n: number }                                // compteur : Ombres dissipées
  | { type: 'meuble'; meuble?: string; n: number }              // meubles posés dans le Bourg
  | { type: 'charme'; n: number }                               // Charme du Bourg
  | { type: 'codex'; n: number }                                // matières découvertes
  | { type: 'relique'; n: number }                              // reliques trouvées
  | { type: 'braseros'; n: number }                             // braseros rallumés dans la Toundra
  | { type: 'pierres'; n: number }                              // pierres-étoiles rallumées dans la Plaine Astrale
  | { type: 'especes'; eau: 'etang' | 'glace' | 'mer'; n: number } // espèces pêchées dans une eau
  | { type: 'victoire'; songe?: string; veille?: number }       // un songe gagné (n'importe lequel ou celui-ci), à cette Veille au moins
  | { type: 'usine'; ressource?: string; n: number }            // Port-Fanal : produits arrivés dans les caisses des Ateliers (depuis l'acceptation)
  | { type: 'ventes'; n: number }                               // Port-Fanal : colis vendus à la Boutique (depuis l'acceptation)
  | { type: 'courrier'; n: number }                             // Port-Fanal : tournées de Cocotte réussies (depuis l'acceptation)
  | { type: 'reserve'; style: 'soignee'; colis: number }        // Port-Fanal : la réserve de la Boutique rangée avec soin, avec au moins ce nombre de colis
  | { type: 'journee'; sous: number };                          // Port-Fanal : une journée de Boutique qui rapporte au moins ça

export interface QueteSecondaire {
  id: string;
  pnj: string;
  titre: string;
  demande: string;          // ce que dit l'habitant en confiant la quête
  rappel: string;           // l'objectif en une ligne (journal, HUD)
  merci: string;            // ce qu'il dit quand on la lui rend
  apres?: string;           // quête secondaire à rendre d'abord
  prerequis?: Condition;    // ou une condition du monde (chantier, royaume, objet)
  objectif: ObjectifSecondaire;
  recompense: Record<string, number>;
  repetable?: true;         // revient sans fin, une fois les autres quêtes de l'habitant rendues
}

/** Les quêtes de l'histoire des habitants : celles qui reviennent sans fin ne comptent pas dans les totaux. */
export const quetesUniques = () => QUETES_SECONDAIRES.filter((q) => !q.repetable);

/** On peut épingler au plus ce nombre de quêtes secondaires dans le HUD. */
export const EPINGLES_MAX = 3;

export const PNJS: Pnj[] = [
  // ─── Dans le jeu ────────────────────────────────────────────────────
  {
    id: 'flocon', nom: 'Flocon', espece: 'lièvre des neiges, gardien des braseros', royaume: 'givre', actif: true,
    desc: 'Flocon garde les cinq braseros de la Toundra depuis bien avant la longue nuit. Quand ils se sont éteints, il est resté, à souffler sur ses pattes en attendant que quelqu’un les rallume. Il connaît le lac gelé et les poissons qui dorment dessous.',
    visuel: { cle: 'pnj_flocon', chemin: 'solaria/animaux/lapin_blanc.png', l: 48, h: 48, feuille: [192, 192], repos: [4, 4, 4, 4, 4, 5, 6, 7, 4, 4], fps: 5 },
    maison: 3,
    bavardages: [
      'La neige tombe vers le ciel, ici. Personne ne sait pourquoi. Moi, je trouve ça joli.',
      'Le lac gelé glisse comme du beurre. Prends de l’élan, et laisse-toi porter !',
      'Un brasero, c’est deux charbons et deux bûches de pin. Et un peu de courage contre le vent.',
      'Les esprits du givre sont timides. Un peu de souffle, et ils se laissent approcher.',
    ],
  },
  {
    id: 'bigorneau', nom: 'Capitaine Bigorneau', espece: 'crabe, ancien capitaine du port', royaume: 'rivage', actif: true,
    desc: 'Le Capitaine Bigorneau commandait le port englouti, du temps où des bateaux venaient de partout. Il a gardé sa casquette, son carnet de pêche et l’idée fixe de revoir un jour des voiles au Bourg.',
    visuel: { cle: 'pnj_bigorneau', chemin: 'ocean/poissons.png', l: 16, h: 16, feuille: [160, 80], repos: [12], fps: 1, echelle: 1.5 },
    maison: 4,
    bavardages: [
      'Ahoy ! La marée descend toutes les quelques minutes : c’est là que l’estran livre ses trésors.',
      'Le ponton est au sud. Plus ta ligne descend, plus les poissons sont étranges.',
      'Le Lumen s’est échoué là-bas, au bout de l’estran. Une bonne hache de fer en viendrait à bout.',
      'Un jour, des voiles reviendront au Bourg. Je le sens dans mes pinces.',
    ],
  },
  {
    id: 'pipette', nom: 'Pipette', espece: 'petite fille humaine, collectionneuse', royaume: 'bourg', actif: true,
    desc: 'Pipette est une petite fille qui a grandi pendant la longue nuit, cachée au Bourg avec sa grand-mère. Elle a tout gardé : boutons, clés sans serrure, éclats de vitrail. Elle tient un cabinet de curiosités dans sa maisonnette violette et rêve de le remplir à nouveau.',
    visuel: { cle: 'pnj_pipette', chemin: 'habitants/pipette.png', l: 48, h: 48, feuille: [288, 48], repos: [0, 1, 2, 3, 4, 5], tete: [13, 13, 22], fps: 6, echelle: 0.75 },
    maison: 0,
    bavardages: [
      'Tu savais que chaque pierre du Bourg a une histoire ? Moi, je les connais presque toutes. Même les toutes petites.',
      'Mira dit que tu es un Allumeur. Moi, je dis que tu as de jolies oreilles.',
      'Si tu trouves quelque chose de bizarre, montre-le-moi d’abord !',
      'Mon cabinet manque encore de tant de choses…',
    ],
  },
  {
    id: 'marguerite', nom: 'Marguerite', espece: 'vache, amie des jolies choses', royaume: 'bourg', actif: true,
    desc: 'Marguerite est revenue au Bourg dès que le Foyer s’est rallumé. Elle aime les bancs au soleil, les fleurs aux fenêtres et le miel tiède. Pour elle, un village vit quand on a envie de s’y asseoir.',
    visuel: { cle: 'pnj_vache', l: 32, h: 32, feuille: [96, 64], repos: [0, 1, 2, 3, 4], fps: 3 },
    maison: 2,
    arrivee: { type: 'chantier', chantier: 'foyer', etape: 1 },
    bavardages: [
      'Meuh… pardon. On ne se refait pas.',
      'Un Bourg sans fleurs, c’est comme un pré sans herbe.',
      'Assieds-toi un peu, Allumeur. La lumière ne s’envole pas.',
      'Quand le Bourg sera tout beau, je ferai une fête. Tu viendras ?',
    ],
  },

  // ─── Les humains (v1.0) : ceux qui reviennent quand la nuit recule ──
  {
    id: 'anselme', nom: 'Anselme', espece: 'humain, dernier gardien du Grand Phare', royaume: 'bourg', actif: true,
    desc: 'Anselme montait chaque soir les cent douze marches du Grand Phare. Quand la Lueur a faibli, il est descendu dans les Songes pour comprendre pourquoi, et il s’est endormi entre les livres de la Bibliothèque. Il s’est réveillé avec une barbe de mille nuits et un journal auquel il manque toutes ses pages.',
    visuel: { cle: 'pnj_anselme', chemin: 'habitants/anselme.png', l: 48, h: 48, feuille: [288, 48], repos: [0, 1, 2, 3, 4, 5], tete: [13, 13, 22], fps: 5 },
    maison: 7,
    arrivee: { type: 'chantier', chantier: 'bibliotheque', etape: 1 },
    bavardages: [
      'Cent douze marches, chaque soir. Mes genoux s’en souviennent mieux que moi.',
      'Une flamme se nourrit de bois. La Lueur, elle, se nourrissait de rêves. Les tiens comptent aussi, petit lapin.',
      'Je ne dors plus depuis si longtemps que j’ai oublié de quel côté on se couche.',
      'Mira était déjà là quand j’étais enfant. Elle n’a pas changé. Moi, si.',
    ],
  },
  {
    id: 'ysolde', nom: 'Ysolde', espece: 'humaine, runiste de la Guilde d’Outre-mer', royaume: 'bourg', actif: true,
    desc: 'Ysolde a suivi les rêves de l’archipel jusqu’au Bourg, persuadée qu’ils cachaient des runes. Elle avait raison. Elle grave, elle compte, elle rature, et elle répète que la meilleure rune est toujours celle à laquelle personne n’a pensé.',
    visuel: { cle: 'pnj_ysolde', chemin: 'habitants/ysolde.png', l: 48, h: 48, feuille: [288, 48], repos: [0, 1, 2, 3, 4, 5], tete: [13, 13, 22], fps: 6 },
    maison: 8,
    arrivee: { type: 'principale', quete: 'premier_songe' },
    bavardages: [
      'Un bâton runique se lit de gauche à droite. Les modifications s’accrochent au sort qui les suit.',
      'Une Ombre qui rit du givre pleure souvent devant la braise. Regarde bien les chiffres qui sautent.',
      'Les boucliers ne craignent que ce qui frappe large : une onde, une chute, une explosion.',
      'Un déclencheur, c’est un sort qui en porte un autre. Et si ce deuxième en portait un troisième ?',
      'Mettre trop de runes dans un bâton, c’est comme mettre trop de sucre dans une tisane. Enfin… ça dépend des tisanes.',
    ],
  },
  {
    id: 'elise', nom: 'Élise', espece: 'humaine, cartographe venue par la mer', royaume: 'bourg', actif: true,
    desc: 'Élise est arrivée sur le premier bateau guidé par le phare rallumé. Sa famille avait fui l’archipel pendant la longue nuit ; elle est revenue avec des cartes jaunies qui ne correspondent plus à rien, car les îles ont grandi. Elle compte bien les redessiner toutes.',
    visuel: { cle: 'pnj_elise', chemin: 'habitants/elise.png', l: 48, h: 48, feuille: [288, 48], repos: [0, 1, 2, 3, 4, 5], tete: [13, 13, 22], fps: 6 },
    maison: 6,
    arrivee: { type: 'principale', quete: 'lueur' },
    bavardages: [
      'Sur la carte de ma grand-mère, le Bois des Cerisiers tenait dans un pouce. Regarde-le maintenant !',
      'Quand on a vu le phare se rallumer, tout l’équipage a pleuré. Même le cuisinier, qui ne pleure jamais.',
      'Une bonne carte, c’est une carte où l’on a marché. Le reste, c’est de l’imagination.',
      'D’autres bateaux viendront. Il faudra leur laisser de la place au Port.',
    ],
  },

  // ─── Prévus (sprites repérés, quêtes à écrire) ──────────────────────
  // v1.6 : Cocotte s'est installée à Port-Fanal, à la Poste de la Grand-Place (le courrier contre la montre).
  {
    id: 'cocotte', nom: 'Cocotte', espece: 'poule postière', royaume: 'ville', actif: true,
    desc: 'Cocotte distribue le courrier de Port-Fanal depuis que le facteur est parti sur le dernier bateau. Elle connaît toutes les portes de la ville, compte les secondes en caquetant et n’a jamais perdu un colis. Presque jamais.',
    visuel: { cle: 'pnj_cocotte', chemin: 'solaria/animaux/poule_rousse.png', l: 48, h: 48, feuille: [192, 192], repos: [4, 4, 4, 5, 4, 4, 6, 7, 4, 4], fps: 5 },
    maison: 12,
    bavardages: [
      'Cot ! Un colis en retard, c’est un colis qui pleure.',
      'Le plus court chemin, c’est la ligne droite. Sauf quand il y a une maison au milieu.',
      'Le sac postal est devant la Poste. Prends-le quand tu veux : il y a toujours une tournée qui attend.',
      'Les tanukis volent les timbres. Je le sais. Ils savent que je le sais.',
    ],
  },
  { id: 'tilio', nom: 'Tilio', espece: 'apprenti curieux', royaume: 'bourg', actif: false, desc: '', bavardages: [],
    source: 'Sprout Sorry pack, Tests/free_character_spritesheet_by-cupnooble.png',
    idees: ['Veut apprendre chaque métier : une quête de fabrication par station', 'Récompense : un plan de recette rare par station'] },
  { id: 'neige', nom: 'Neige', espece: 'souris blanche, poétesse', royaume: 'cerisiers', actif: false, desc: '', bavardages: [],
    source: 'Sprout Sorry pack, halloween/mobs/little_white_mouse.png',
    idees: ['Pétales et teintures pour ses poèmes', 'Un poème par royaume ouvert (lore)'] },
  { id: 'filomene', nom: 'Filomène', espece: 'araignée dorée, tisserande', royaume: 'brumes', actif: false, desc: '', bavardages: [],
    source: 'Sprout Sorry pack, halloween/mobs/lil_golden_spider_spritesheet.png',
    idees: ['Fil de soie et tissu pour l’Atelier de tissage', 'Récompense : une tenue des Songes unique'] },
  { id: 'charbonnette', nom: 'Charbonnette', espece: 'souris noire des galeries', royaume: 'mines', actif: false, desc: '', bavardages: [],
    source: 'Sprout Sorry pack, halloween/mobs/little_black_mouse.png (à poser en vue de côté)',
    idees: ['Charbon et torches pour éclairer les étages', 'Retrouver ses cousins perdus dans les galeries'] },
  { id: 'grisou', nom: 'Grisou', espece: 'vieux mineur', royaume: 'mines', actif: false, desc: '', bavardages: [],
    source: 'S4M, s4m_ur4i_huge-assetpack-characters.png (style des Mines)',
    idees: ['Filons et gemmes taillées', 'Réparer le monte-charge entre les étages'] },
  { id: 'marchand_sable', nom: 'Le Marchand de sable', espece: 'voyageur des Songes', royaume: 'bourg', actif: false, desc: '', bavardages: [],
    source: 'à choisir (style 0x72 des Songes)', idees: ['Échange poussière de songe contre objets rares', 'Défis de songe : tenir sans tel sort'] },
  // v1.2 : ajouté en dernier, pour que les maisonnettes des autres habitants ne bougent pas.
  {
    id: 'barnabe', nom: 'Barnabé', espece: 'humain, marchand de runes ambulant', royaume: 'bourg', actif: true,
    desc: 'Barnabé a fait le tour de l’archipel avec une charrette pleine de pierres qui grésillent. Il achète les runes qui dorment, vend celles qu’on ne grave nulle part, et fond trois runes pareilles en une seule, plus belle, dans un petit creuset. Il t’a montré le geste : ça marche aussi à l’Atelier du bâton.',
    visuel: { cle: 'pnj_barnabe', chemin: 'habitants/barnabe.png', l: 48, h: 48, feuille: [288, 48], repos: [0, 1, 2, 3, 4, 5], tete: [13, 13, 22], fps: 5 },
    maison: 1,
    arrivee: { type: 'principale', quete: 'premier_songe' },
    bavardages: [
      'Trois pareilles, et je t’en fonds une plus belle. C’est mon métier, et mon plaisir.',
      'Un halo au début du bâton, et tout ce qui suit en profite. Les débutants l’oublient toujours.',
      'Le Tourbillon ? Il aspire les Ombres. Mets une Mine juste après, et regarde.',
      'Je ne grave pas, moi. Je trouve, j’échange, je fonds. Ysolde grave ; moi, je voyage.',
      'Une rune qui dort dans un sac, c’est une rune triste. Revends-la-moi, ou donne-lui une case.',
    ],
  },
  // ─── Port-Fanal (v1.6) ──────────────────────────────────────────────
  {
    id: 'margot', nom: 'Margot', espece: 'humaine, mécanicienne des Ateliers', royaume: 'ville', actif: true,
    desc: 'Margot a grandi dans le quartier des Ateliers, entre les courroies et les sifflets. Quand la longue nuit a tout arrêté, elle est restée pour graisser les machines endormies, une par une, au cas où. Elle parle aux foreuses comme à de vieilles juments.',
    visuel: { cle: 'pnj_margot', chemin: 'habitants/margot.png', l: 48, h: 48, feuille: [288, 48], repos: [0, 1, 2, 3, 4, 5], tete: [13, 13, 22], fps: 6 },
    maison: 10,
    bavardages: [
      'Un tapis qui pointe vers une machine la nourrit. Une machine pousse ce qu’elle fabrique devant elle. Le reste, c’est de la patience.',
      'Une foreuse sans filon, c’est un presse-papier très cher.',
      'Les Ateliers tournent même quand tu dors. Moi, par contre, je dors.',
      'Mets une caisse de quai au bout de ta chaîne, sinon tout s’entasse et plus rien ne bouge.',
      'Le répartiteur envoie à tour de rôle devant, à gauche et à droite. Pratique pour nourrir deux fours avec une seule foreuse.',
    ],
  },
  {
    id: 'hortense', nom: 'Hortense', espece: 'humaine, ancienne marchande de la Grand-Place', royaume: 'ville', actif: true,
    desc: 'Hortense a tenu la plus belle boutique de la Grand-Place pendant quarante ans. Elle devine d’un coup d’œil ce qu’un client est prêt à payer, et elle a un avis sur la façon de ranger une réserve. Un avis très, très précis.',
    visuel: { cle: 'pnj_hortense', chemin: 'habitants/hortense.png', l: 48, h: 48, feuille: [288, 48], repos: [0, 1, 2, 3, 4, 5], tete: [13, 13, 22], fps: 5 },
    maison: 11,
    bavardages: [
      'Une réserve rangée, c’est une réserve qui vend. Les colis d’une même famille aiment se toucher.',
      'Regarde le visage du client avant qu’il ouvre la bouche. Ravi ? Tu vends trop bas. Fâché ? Trop haut.',
      'Les chineurs adorent le désordre. Les chapardeurs aussi, d’ailleurs.',
      'Une lampe près de la porte de la réserve, et tes étals se regarnissent deux fois plus vite.',
      'Lis la Gazette de Léo chaque matin : ce qui est à la mode se vend une fois et demie plus cher.',
    ],
  },
  {
    id: 'leo', nom: 'Léo', espece: 'humain, crieur de la Gazette', royaume: 'ville', actif: true,
    desc: 'Léo crie la Gazette de Port-Fanal à chaque coin de rue, même quand personne ne l’écoute. Il sait tout avant tout le monde : ce qui se vend, ce qui se porte, et qui a vu un tanuki sur les toits.',
    visuel: { cle: 'pnj_leo', chemin: 'habitants/leo.png', l: 48, h: 48, feuille: [288, 48], repos: [0, 1, 2, 3, 4, 5], tete: [13, 13, 22], fps: 6 },
    maison: 13,
    bavardages: [
      'Demandez la Gazette ! Le Lumen est revenu, et il a ramené un lapin !',
      'Les tanukis des toits gardent des étincelles dans leur fourrure. Approche doucement, avec un peu de souffle.',
      'Le café de mon oncle rouvrira quand la Centrale tournera. En attendant, je crie.',
    ],
  },
  // ─── Les activités des îles (v1.10) : un habitant par île, qui ouvre son activité et demande des récoltes ───
  {
    id: 'coassin', nom: 'Maître Coassin', espece: 'vieux crapaud, chef de chœur', royaume: 'cerisiers', actif: true, activite: 'troupe',
    desc: 'Maître Coassin dirigeait la grande chorale des mares, du temps où chaque soir finissait en chansons. La longue nuit a dispersé ses choristes. Il les rappelle une à une, et leur apprend à porter du bois en rythme : « Une grenouille qui travaille en chantant ne se fatigue jamais. »',
    visuel: { cle: 'pnj_coassin', chemin: 'habitants/coassin.png', l: 16, h: 16, feuille: [224, 16], repos: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], fps: 8, echelle: 1.5 },
    maison: 2,
    bavardages: [
      'Une voix, c’est joli. Vingt voix, ça déplace un cerisier.',
      'Les roses coupent, les bleues nagent, les dorées sentent la magie. Moi, je bats la mesure.',
      'Quand la tempête de pétales se lève, siffle tout le monde. On ne laisse jamais une choriste derrière.',
      'Mon chapeau ? Un cadeau du premier Allumeur. Il est un peu petit, mais je ne le dis à personne.',
    ],
  },
  {
    id: 'brumaille', nom: 'Brumaille', espece: 'petit fantôme, cousin de Mira', royaume: 'brumes', actif: true, activite: 'enquete',
    desc: 'Brumaille est le cousin de Mira. Il devait la rejoindre au Bourg, mais il a oublié le chemin, puis il a oublié qu’il cherchait un chemin. Il connaît tous les esprits de la forêt par leur petit nom, et il aimerait bien que quelqu’un les console.',
    visuel: { cle: 'pnj_brumaille', chemin: 'habitants/brumaille.png', l: 16, h: 16, feuille: [160, 16], repos: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], fps: 6, echelle: 1.5 },
    maison: 0,
    bavardages: [
      'Bouh ! … Pardon. C’est l’habitude.',
      'La lumière violette leur rappelle les veilleuses. C’est pour ça qu’ils se calment.',
      'Mira et moi, on est cousins. Elle, elle a de la mémoire. Moi, j’ai du charme.',
      'Les esprits rouges chapardent l’huile des lanternes. Ils ne sont pas méchants, ils ont peur du noir.',
    ],
  },
  {
    id: 'tilda', nom: 'Tilda', espece: 'humaine, lugeuse des sommets', royaume: 'givre', actif: true, activite: 'luge',
    desc: 'Tilda a passé la longue nuit tout en haut de la Toundra, parce que là-haut on voyait encore les étoiles. Pour redescendre chercher du bois, elle s’est fabriqué une luge. Depuis, elle ne sait plus marcher lentement.',
    visuel: { cle: 'pnj_tilda', chemin: 'habitants/tilda.png', l: 48, h: 48, feuille: [288, 48], repos: [0, 1, 2, 3, 4, 5], tete: [13, 13, 22], fps: 6 },
    maison: 3,
    bavardages: [
      'Freiner, c’est pour ceux qui n’ont pas vu l’arbre à temps.',
      'Longe les pins sans les toucher, et frappe au bon moment. Le bois tombe tout seul dans le traîneau.',
      'Un grand feu, une couverture, et on repart. Le froid court vite, mais pas plus que ma luge.',
      'Flocon dit que je fais trop de bruit. Moi, je dis que la neige aime qu’on rie.',
    ],
  },
  {
    id: 'malo', nom: 'Malo', espece: 'humain, jeune marin du Rivage', royaume: 'rivage', actif: true, activite: 'barque',
    desc: 'Malo a appris à naviguer avant d’apprendre à lire. Il a retapé une vieille barque avec du bois flotté et de la corde d’algue, et il la prête à qui sait tenir une barre. Il dessine une carte des îles du large, mais la brume efface ses repères chaque nuit.',
    visuel: { cle: 'pnj_malo', chemin: 'habitants/malo.png', l: 48, h: 48, feuille: [288, 48], repos: [0, 1, 2, 3, 4, 5], tete: [13, 13, 22], fps: 6 },
    maison: 4,
    bavardages: [
      'Range bien ta cale. Une cale en désordre, c’est la moitié du trésor qui reste à l’eau.',
      'À marée basse, les récifs sortent. Approche-toi doucement, ils mordent la coque.',
      'Souffle dans la conque : la mer répond toujours. Pas toujours poliment.',
      'Le Capitaine Bigorneau dit que ma barque est une coquille de noix. C’est un crabe, il s’y connaît en coquilles.',
    ],
  },
  {
    id: 'selene', nom: 'Sélène', espece: 'astronome de la Plaine Astrale', royaume: 'astral', actif: true, activite: 'astres',
    desc: 'Sélène a cousu son scaphandre elle-même pour aller regarder les étoiles de près. Elle saute d’astre en astre avec un carnet, relie les constellations et note tout. Elle dit que le ciel n’est pas loin, qu’il suffit de bien viser.',
    visuel: { cle: 'pnj_selene', chemin: 'habitants/selene.png', l: 20, h: 20, feuille: [40, 20], repos: [0, 0, 1, 1], fps: 3, echelle: 1.25 },
    maison: 8,
    bavardages: [
      'La gravité, c’est une main tendue. Il faut juste choisir laquelle tu attrapes.',
      'J’ai un scaphandre à ta taille. Enfin… à peu près.',
      'Relie les étoiles d’un seul vol, et tout ce que tu ramasses se multiplie. Je l’ai écrit trois fois dans mon carnet.',
      'Les trous noirs ne sont pas méchants. Ils ne savent pas rendre, voilà tout.',
    ],
  },
];
export const PNJ: Record<string, Pnj> = Object.fromEntries(PNJS.map((p) => [p.id, p]));

export const QUETES_SECONDAIRES: QueteSecondaire[] = [
  // ─── Flocon (Toundra Givrée) ───
  {
    id: 'flocon_charbon', pnj: 'flocon', titre: 'Un peu de chaleur',
    demande: 'Brr… Mes braseros dorment depuis la longue nuit. Il me faudrait du charbon, beaucoup de charbon. Tu m’en apportes six ?',
    rappel: 'Apporter 6 charbons à Flocon', merci: 'Six ! Je sens déjà mes moustaches dégeler. Tiens, pour ta peine.',
    objectif: { type: 'livrer', objets: { charbon: 6 } }, recompense: { eclat: 8, baie_givre: 4 },
  },
  {
    id: 'flocon_braseros', pnj: 'flocon', titre: 'Les cinq braseros', apres: 'flocon_charbon',
    demande: 'Il y a cinq braseros dans la Toundra. Quand ils brûlaient tous, la neige chantait. Rallume-les tous, veux-tu ?',
    rappel: 'Rallumer les 5 braseros de la Toundra', merci: 'Écoute… la neige chante de nouveau. Merci, Allumeur.',
    objectif: { type: 'braseros', n: 5 }, recompense: { eclat: 20, cristal_givre: 3 },
  },
  {
    id: 'flocon_peche', pnj: 'flocon', titre: 'Ce qui dort sous la glace', apres: 'flocon_braseros',
    demande: 'Sous le lac gelé vivent des poissons que personne n’a vus depuis longtemps. Pêches-en trois espèces différentes, par le trou dans la glace.',
    rappel: 'Pêcher 3 espèces sous la glace', merci: 'Trois ! Le lac se souvient de toi, maintenant.',
    objectif: { type: 'especes', eau: 'glace', n: 3 }, recompense: { eclat: 15, essence_givre: 2 },
  },
  {
    id: 'flocon_tisane', pnj: 'flocon', titre: 'Une tisane pour l’hiver', apres: 'flocon_peche',
    demande: 'Une tisane de givre bien chaude, voilà ce qui ferait plaisir à mes vieilles pattes. Deux tasses, si tu peux.',
    rappel: 'Apporter 2 tisanes de givre à Flocon', merci: 'Mmm… ça réchauffe jusqu’au bout des oreilles. Garde ça, tu l’as bien mérité.',
    objectif: { type: 'livrer', objets: { tisane_givre: 2 } }, recompense: { eclat: 18, fragment_runique: 2 },
  },
  // ─── Capitaine Bigorneau (Rivage Englouti) ───
  {
    id: 'bigorneau_coquillages', pnj: 'bigorneau', titre: 'Coquillages pour le mortier',
    demande: 'Ahoy, moussaillon ! Pour rebâtir mon port, il faut du mortier, et pour le mortier, des coquillages. Huit, ça ira.',
    rappel: 'Apporter 8 coquillages au Capitaine', merci: 'Huit beaux coquillages ! On en fera un mortier solide comme un rocher.',
    objectif: { type: 'livrer', objets: { coquillage: 8 } }, recompense: { eclat: 10, sable: 6 },
  },
  {
    id: 'bigorneau_especes', pnj: 'bigorneau', titre: 'Le carnet du capitaine', apres: 'bigorneau_coquillages',
    demande: 'Mon carnet de pêche a pris l’eau. Aide-moi à le refaire : pêche six espèces différentes depuis le ponton.',
    rappel: 'Pêcher 6 espèces en mer', merci: 'Six espèces, bien notées ! Mon carnet revit, grâce à toi.',
    objectif: { type: 'especes', eau: 'mer', n: 6 }, recompense: { eclat: 18, perle: 1 },
  },
  {
    id: 'bigorneau_bouteille', pnj: 'bigorneau', titre: 'Un message à la mer', apres: 'bigorneau_especes',
    demande: 'La mer rend parfois des bouteilles, quand on pêche assez profond. Rapporte-m’en une : j’aime lire le courrier des marins perdus.',
    rappel: 'Apporter une bouteille à la mer', merci: '« Si tu lis ceci, le port t’attend »… Ha ! Ils avaient raison, tu vois.',
    objectif: { type: 'livrer', objets: { bouteille_mer: 1 } }, recompense: { eclat: 15, baume_marin: 2 },
  },
  {
    id: 'bigorneau_phare', pnj: 'bigorneau', titre: 'Des feux pour le port', apres: 'bigorneau_bouteille',
    demande: 'Un port sans lumière, c’est un piège pour les bateaux. Deux lanternes, et je dormirai tranquille.',
    rappel: 'Apporter 2 lanternes au Capitaine', merci: 'Deux feux sur la jetée ! Les bateaux sauront où rentrer.',
    objectif: { type: 'livrer', objets: { lanterne: 2 } }, recompense: { eclat: 25, gemme_taillee: 1 },
  },
  // ─── Pipette ────────────────────────────────────────────────────────
  {
    id: 'pipette_nid', pnj: 'pipette', titre: 'Une cabane pour l’hiver',
    demande: 'Oh ! Un lapin qui rallume les lumières ! Moi, c’est Pipette. Ma maisonnette est toute froide : tu m’apporterais de la fibre et un peu de chêne ? Je veux me faire une cabane douillette dedans !',
    rappel: 'Apporter 10 fibres végétales et 3 bois de chêne à Pipette',
    merci: 'Que c’est douillet ! Tiens, ce tabouret : je le gardais pour un ami. Maintenant, c’est toi.',
    objectif: { type: 'livrer', objets: { fibre: 10, bois_chene: 3 } },
    recompense: { eclat: 4, tabouret: 1 },
  },
  {
    id: 'pipette_curiosites', pnj: 'pipette', titre: 'Le cabinet de curiosités', apres: 'pipette_nid',
    demande: 'Je collectionne tout ce qui existe ! Remplis ton Codex : quand tu auras vu vingt matières différentes, reviens me les raconter.',
    rappel: 'Découvrir 20 matières dans le Codex',
    merci: 'Vingt ! Et tu as tout retenu ? Voilà un pot de fleurs pour ta maison, il ira très bien près d’une fenêtre.',
    objectif: { type: 'codex', n: 20 },
    recompense: { eclat: 6, pot_fleurs: 1 },
  },
  {
    id: 'pipette_relique', pnj: 'pipette', titre: 'Un trésor d’autrefois', apres: 'pipette_curiosites',
    demande: 'Avant la longue nuit, chaque royaume cachait ses trésors. On les appelle des reliques. Trouve-en une, n’importe laquelle, je veux juste la voir !',
    rappel: 'Trouver une relique dans un royaume',
    merci: 'Elle est magnifique… Garde-la, elle est à toi. Mais prends ces bougies : un trésor se regarde mieux à la lueur d’une flamme.',
    objectif: { type: 'relique', n: 1 },
    recompense: { eclat: 8, bougies: 1 },
  },
  {
    id: 'pipette_confiture', pnj: 'pipette', titre: 'Confiture des deux royaumes', apres: 'pipette_relique',
    prerequis: { type: 'royaume', royaume: 'cerisiers' },
    demande: 'J’ai lu une vieille recette : des fraises du Bourg et du miel des Cerisiers. Tu m’en rapportes ? Je partagerai, promis.',
    rappel: 'Apporter 12 fraises des bois et 2 miels à Pipette',
    merci: 'Ça sent l’été d’avant ! Tiens, deux tisanes florales pour accompagner la confiture.',
    objectif: { type: 'livrer', objets: { fraise: 12, miel: 2 } },
    recompense: { eclat: 6, tisane_florale: 2 },
  },

  // ─── Marguerite ─────────────────────────────────────────────────────
  {
    id: 'marguerite_banc', pnj: 'marguerite', titre: 'Un coin pour rêvasser',
    demande: 'Bonjour, petit Allumeur. Il manque une chose au Bourg : un banc. Fabrique-en un à l’Établi et pose-le où tu veux, au soleil de préférence.',
    rappel: 'Poser un banc dans le Bourg',
    merci: 'Parfait. On voit tout le Bourg d’ici. Prends ces fraises, je les ai cueillies ce matin.',
    objectif: { type: 'meuble', meuble: 'banc', n: 1 },
    recompense: { eclat: 5, fraise: 8 },
  },
  {
    id: 'marguerite_fleurs', pnj: 'marguerite', titre: 'Des fleurs aux fenêtres', apres: 'marguerite_banc',
    demande: 'Les maisons sont tristes sans fleurs. Pose deux pots de fleurs dans le Bourg, et tu verras : même les pierres sourient.',
    rappel: 'Poser 2 pots de fleurs dans le Bourg',
    merci: 'Tu vois ? Elles sourient ! Voilà du pollen doré, les abeilles m’en laissent toujours un peu.',
    objectif: { type: 'meuble', meuble: 'pot_fleurs', n: 2 },
    recompense: { eclat: 6, pollen: 6 },
  },
  {
    id: 'marguerite_charme', pnj: 'marguerite', titre: 'Un Bourg accueillant', apres: 'marguerite_fleurs',
    demande: 'Le Bourg reprend vie. Encore un effort : quand son Charme atteindra 30, les voyageurs auront envie de s’arrêter. Décore comme tu le sens.',
    rappel: 'Porter le Charme du Bourg à 30',
    merci: 'Regarde-moi ça. On dirait le Bourg de mon enfance. Ce tournesol te revient, il a poussé rien que pour toi.',
    objectif: { type: 'charme', n: 30 },
    recompense: { eclat: 10, tournesol: 1 },
  },
  {
    id: 'marguerite_miel', pnj: 'marguerite', titre: 'Le goût du miel', apres: 'marguerite_charme',
    demande: 'Pour la fête du Bourg, il me faudrait du miel. Celui des Cerisiers, ou celui d’une ruche que tu poserais ici. Cinq pots, ce serait merveilleux.',
    rappel: 'Apporter 5 miels à Marguerite',
    merci: 'La fête aura lieu ! Tiens, garde ces tisanes : c’est toi l’invité d’honneur.',
    objectif: { type: 'livrer', objets: { miel: 5 } },
    recompense: { eclat: 8, tisane_aube: 2, tisane_florale: 1 },
  },
  // ─── Anselme : le journal du gardien (une page par royaume) ───
  {
    id: 'anselme_reveil', pnj: 'anselme', titre: 'Un réveil difficile',
    demande: 'Hmm… Quel jour sommes-nous ? Quel siècle, plutôt ? Un lapin, avec une lanterne au fond des yeux… Tu es un Allumeur. Pardon, j’ai la gorge sèche comme du vieux papier. Une tisane d’aube, et je te raconte tout.',
    rappel: 'Apporter une tisane d’aube à Anselme',
    merci: 'Ah… Ça réveille. Je m’appelle Anselme, j’étais le gardien du Grand Phare. Pendant mon sommeil, mon journal a perdu ses pages : le vent les a semées dans tous les royaumes. Voici la seule qui me reste. Lis-la, tu comprendras.',
    objectif: { type: 'livrer', objets: { tisane_aube: 1 } }, recompense: { eclat: 6, page_journal_1: 1 },
  },
  {
    id: 'anselme_brumes', pnj: 'anselme', titre: 'La page des Brumes', apres: 'anselme_reveil', prerequis: { type: 'royaume', royaume: 'brumes' },
    demande: 'Les esprits des Brumes ramassent tout ce qui flotte, même les souvenirs. Si une de mes pages est tombée là-bas, l’un d’eux la garde. Apaise-en trois, et ouvre bien les yeux.',
    rappel: 'Apaiser 3 esprits égarés dans les Brumes',
    merci: 'Ma deuxième page ! Un esprit te l’a rendue ? Ils ont toujours été polis, dans les Brumes.',
    objectif: { type: 'apaiser', n: 3, creature: 'esprit_brumes' }, recompense: { eclat: 10, page_journal_2: 1, essence_spectrale: 1 },
  },
  {
    id: 'anselme_mines', pnj: 'anselme', titre: 'La page des Mines', apres: 'anselme_brumes', prerequis: { type: 'royaume', royaume: 'mines' },
    demande: 'Les mineurs écrivaient leurs noms sur les murs des galeries. Une de mes pages est sûrement coincée sous un filon de fer. Creuse, et rapporte-moi ce que tu trouves.',
    rappel: 'Récolter 8 minerais de fer dans les Mines',
    merci: 'Elle sent la suie… mais c’est bien mon écriture. Les lanternes faiblissaient, déjà, à l’époque.',
    objectif: { type: 'recolter', ressource: 'minerai_fer', n: 8 }, recompense: { eclat: 12, page_journal_3: 1, lingot_fer: 1 },
  },
  {
    id: 'anselme_givre', pnj: 'anselme', titre: 'La page du givre', apres: 'anselme_mines', prerequis: { type: 'royaume', royaume: 'givre' },
    demande: 'Flocon m’a montré quelque chose, la dernière nuit. C’est écrit sur une page qui doit dormir sous la neige. Les esprits du givre savent où. Apaise-en trois.',
    rappel: 'Apaiser 3 esprits du givre dans la Toundra',
    merci: 'La quatrième. C’est celle que je redoutais : c’est là que j’ai compris ce qui buvait la Lueur.',
    objectif: { type: 'apaiser', n: 3, creature: 'esprit_givre' }, recompense: { eclat: 14, page_journal_4: 1, cristal_givre: 1 },
  },
  {
    id: 'anselme_rivage', pnj: 'anselme', titre: 'La page de la mer', apres: 'anselme_givre', prerequis: { type: 'royaume', royaume: 'rivage' },
    demande: 'Le jour du départ, une page s’est envolée vers le large. La mer finit toujours par rendre ce qu’on lui confie… à ceux qui pêchent assez loin. Pêche trois espèces depuis le ponton.',
    rappel: 'Pêcher 3 espèces en mer',
    merci: 'Mouillée, mais lisible. Le jour où ils sont tous partis… Je les revois encore, sur le quai.',
    objectif: { type: 'especes', eau: 'mer', n: 3 }, recompense: { eclat: 16, page_journal_5: 1, perle: 1 },
  },
  {
    id: 'anselme_ciel', pnj: 'anselme', titre: 'La page du ciel', apres: 'anselme_rivage', prerequis: { type: 'royaume', royaume: 'astral' },
    demande: 'Avant de descendre dans les Songes, j’ai écrit un chemin dans le ciel, pour celui qui viendrait après moi. Les cinq pierres-étoiles de la Plaine… Rallume-les toutes, et la page reviendra.',
    rappel: 'Rallumer les 5 pierres-étoiles de la Plaine Astrale',
    merci: 'La constellation de l’Allumeur ! Je l’ai dessinée pour toi, tu sais. Enfin, pour quelqu’un comme toi. Je ne savais pas encore que tu aurais de si grandes oreilles.',
    objectif: { type: 'pierres', n: 5 }, recompense: { eclat: 20, page_journal_6: 1, essence_astrale: 2 },
  },
  {
    id: 'anselme_puits', pnj: 'anselme', titre: 'La dernière page', apres: 'anselme_ciel', prerequis: { type: 'principale', quete: 'la_fete' },
    demande: 'La Lueur brille, le Bourg fait la fête… et moi, je ne dors toujours pas. Quelque chose boit encore nos rêves, tout au fond des Songes. La dernière page est là-bas. Taille une pierre de l’insomnie et offre-la à ta Pierre des songes : elle ouvrira l’œil sur le Puits.',
    rappel: 'Offrir une pierre de l’insomnie à ta Pierre des songes',
    merci: 'La pierre est noire comme une nuit blanche. Tiens, la dernière page : je l’avais gardée dans ma poche sans oser la relire. Maintenant, tu sais ce qui t’attend en bas.',
    objectif: { type: 'meuble', meuble: 'pierre_insomnie', n: 1 }, recompense: { eclat: 25, page_journal_7: 1, eclat_runique: 3 },
  },
  {
    id: 'anselme_sommeil', pnj: 'anselme', titre: 'Le sommeil du gardien', apres: 'anselme_puits', prerequis: { type: 'victoire', songe: 'insomnie' },
    demande: 'Tu l’as fait. Je le sens : les rêves reviennent, comme la marée. Il ne me manque qu’une chose pour dormir enfin… une tisane royale, bien chaude. Celle de ma grand-mère.',
    rappel: 'Apporter une tisane royale à Anselme',
    merci: 'Merci, Allumeur. Je vais monter les cent douze marches une dernière fois, regarder la Lueur… et dormir jusqu’à midi. Garde mon journal : c’est le tien, maintenant.',
    objectif: { type: 'livrer', objets: { tisane_royale: 1 } }, recompense: { eclat: 60, poussiere_songe: 80, fragment_runique: 5 },
  },
  // ─── Ysolde : la runiste (le bâton runique, pas à pas) ───
  {
    id: 'ysolde_rune', pnj: 'ysolde', titre: 'Une pierre vierge',
    demande: 'Tu reviens des Songes avec de la poussière plein les poches ! Je suis Ysolde, runiste. Les rêves de cet archipel sont pleins de runes, il suffit de les graver. Taille des pierres vierges à l’Autel : on y gravera tes premiers sorts.',
    rappel: 'Tailler des pierres vierges à l’Autel des portails',
    merci: 'Parfait. Retiens ceci : dans un bâton runique, une rune de sort tire, une rune de modification change le sort qui la suit, et le bâton lit tout de gauche à droite. Tiens, une rune de rebond, pour jouer.',
    objectif: { type: 'fabriquer', recette: 'rune_vierge', n: 1 }, recompense: { eclat: 6, rune_rebond: 1 },
  },
  {
    id: 'ysolde_ombres', pnj: 'ysolde', titre: 'Cent Ombres', apres: 'ysolde_rune',
    demande: 'Une rune ne se comprend qu’en la lançant. Dissipe cent Ombres dans les Songes, avec le bâton que tu veux. Regarde ce que fait chaque case.',
    rappel: 'Dissiper 100 Ombres dans les Songes',
    merci: 'Cent ! Tu commences à sentir le rythme. Une rune « double » fait lire deux sorts d’un coup : mets-la devant deux sorts, et ils partiront ensemble.',
    objectif: { type: 'songe', n: 100 }, recompense: { eclat: 10, rune_double: 1, fragment_runique: 2 },
  },
  {
    id: 'ysolde_elements', pnj: 'ysolde', titre: 'La braise et le givre', apres: 'ysolde_ombres', prerequis: { type: 'victoire', songe: 'jardin' },
    demande: 'Les Ombres n’aiment pas toutes les mêmes choses. Dans la Crypte des brumes, les morts rient des ronces et des pétales, mais la lumière les brûle, et leur Dormeur pâle porte une armure. Bats-le : tu verras qu’un bâton unique ne suffit pas.',
    rappel: 'Vaincre le Dormeur pâle de la Crypte des brumes',
    merci: 'Tu as changé de bâton en route, avoue. C’est bien. Voici un déclencheur : pose-le entre deux sorts, et le second part de l’Ombre que le premier touche. C’est là que ça devient amusant.',
    objectif: { type: 'victoire', songe: 'brumes' }, recompense: { eclat: 16, rune_declencheur: 1, eclat_runique: 2 },
  },
  {
    id: 'ysolde_veille', pnj: 'ysolde', titre: 'La première Veille', apres: 'ysolde_elements',
    demande: 'Un songe gagné, c’est un songe qui t’a laissé gagner. Monte d’une Veille dans le panneau des Songes : les Ombres seront plus solides, plus nombreuses, plus protégées. Puis gagne quand même.',
    rappel: 'Gagner un songe en Veille 1 ou plus',
    merci: 'Te voilà runiste, ou presque. Une rune chercheuse fait tourner les projectiles vers la cible la plus proche. Avec un rebond, ça devient très bête… et très fort.',
    objectif: { type: 'victoire', veille: 1 }, recompense: { eclat: 20, rune_chercheur: 1, eclat_runique: 3 },
  },
  {
    id: 'ysolde_abime', pnj: 'ysolde', titre: 'Les Grottes de cristal', apres: 'ysolde_veille', prerequis: { type: 'victoire', songe: 'brumes' },
    demande: 'Sous la montagne rêvée, il y a les Grottes de cristal. Leurs gelées se scindent quand on les frappe, leurs masques portent des boucliers, et leur Gardien ne craint ni la lumière ni le givre. La foudre, peut-être ? Prépare un bâton qui frappe large, et va voir.',
    rappel: 'Vaincre le Gardien des Grottes de cristal',
    merci: 'Tu as cassé leurs boucliers ? Avec quoi ? Non, ne me dis rien, je veux deviner. Prends ce bâton jumeau : il lit deux fois plus vite que les autres.',
    objectif: { type: 'victoire', songe: 'abime' }, recompense: { eclat: 30, baton_jumeau: 1 },
  },
  {
    id: 'ysolde_fou', pnj: 'ysolde', titre: 'Le bâton du rêveur fou', apres: 'ysolde_abime',
    demande: 'J’ai un dernier bâton, que personne n’a su tenir : douze cases, et il mélange ses runes à chaque tour. Gagne un songe en Veille 3, et il est à toi. Après, je ne réponds plus de rien.',
    rappel: 'Gagner un songe en Veille 3 ou plus',
    merci: 'Le voilà. Mets-y des déclencheurs, des orbites, des échos… et regarde le ciel des songes prendre feu. Tu m’enverras un dessin.',
    objectif: { type: 'victoire', veille: 3 }, recompense: { eclat: 40, baton_fou: 1, eclat_runique: 5 },
  },
  // ─── Élise : la cartographe (les îles agrandies) ───
  {
    id: 'elise_arrivee', pnj: 'elise', titre: 'Des voiles à l’horizon',
    demande: 'Bonjour ! Le phare nous a guidés toute la nuit. Je suis Élise, cartographe. Notre coque a souffert dans les récifs : avec dix planches et quatre cordes, on pourrait la réparer avant la prochaine marée.',
    rappel: 'Apporter 10 planches et 4 cordes à Élise',
    merci: 'La coque tiendra ! Tu sais, ma grand-mère est partie d’ici sur le dernier bateau. Elle disait que les îles étaient petites. Elles ne le sont plus : il va falloir tout redessiner.',
    objectif: { type: 'livrer', objets: { planche: 10, corde: 4 } }, recompense: { eclat: 15, lingot_or: 1 },
  },
  {
    id: 'elise_cerisiers', pnj: 'elise', titre: 'Les cerisiers éternels', apres: 'elise_arrivee',
    demande: 'Sur ma carte, le Bois des Cerisiers n’avait que de jeunes arbres. On m’a parlé de cerisiers qui ne perdent jamais leurs fleurs. Rapporte-m’en six pétales, que je les colle dans la marge.',
    rappel: 'Récolter 6 pétales éternels dans le Bois des Cerisiers',
    merci: 'Ils sentent comme au printemps, même dans ma poche. Je note : « cerisiers éternels, au nord du bois ».',
    objectif: { type: 'recolter', ressource: 'petale_eternel', n: 6 }, recompense: { eclat: 15, gelee_royale: 2 },
  },
  {
    id: 'elise_brumes', pnj: 'elise', titre: 'La soie de lune', apres: 'elise_cerisiers',
    demande: 'La Forêt des Brumes a des cocons qui brillent la nuit, paraît-il. Je ne marche pas dans la brume sans un fil pour retrouver mon chemin : six soies de lune, s’il te plaît.',
    rappel: 'Récolter 6 soies de lune dans les Brumes',
    merci: 'Avec ça, je ne me perdrai plus. Et ma carte des Brumes aura enfin des sentiers.',
    objectif: { type: 'recolter', ressource: 'soie_lune', n: 6 }, recompense: { eclat: 18, ambre_ancien: 2 },
  },
  {
    id: 'elise_toundra', pnj: 'elise', titre: 'La glace qui ne fond pas', apres: 'elise_brumes',
    demande: 'Il me faut un poids pour tenir mes cartes à plat, et on m’a dit que la Toundra avait une glace qui ne fond jamais. Quatre blocs, ce sera parfait.',
    rappel: 'Récolter 4 glaces éternelles dans la Toundra',
    merci: 'Froides comme un matin d’hiver, et pas une goutte sur mes cartes. Merveilleux.',
    objectif: { type: 'recolter', ressource: 'glace_eternelle', n: 4 }, recompense: { eclat: 20, resine_aurore: 2 },
  },
  {
    id: 'elise_rivage', pnj: 'elise', titre: 'Les pièces du vieux port', apres: 'elise_toundra',
    demande: 'Sous l’estran dorment des épaves bien plus vieilles que le Bourg. Leurs pièces portent un phare. Rapporte-m’en trois : je veux savoir qui l’a construit le premier.',
    rappel: 'Apporter 3 pièces du vieux port à Élise',
    merci: 'Regarde l’effigie : c’est le même phare, mais en bois. Il y a eu une Lueur avant la Lueur…',
    objectif: { type: 'livrer', objets: { piece_ancienne: 3 } }, recompense: { eclat: 24, corail: 4 },
  },
  {
    id: 'elise_astral', pnj: 'elise', titre: 'Un ciel en poudre', apres: 'elise_rivage',
    demande: 'Je veux colorier le ciel de ma carte avec la vraie couleur de la Plaine Astrale. La poussière des fleurs de nébuleuse ferait une encre parfaite. Six, s’il te plaît.',
    rappel: 'Récolter 6 poussières de nébuleuse dans la Plaine Astrale',
    merci: 'Mon ciel brille, maintenant. Personne ne croira que c’est de l’encre.',
    objectif: { type: 'recolter', ressource: 'poussiere_nebuleuse', n: 6 }, recompense: { eclat: 26, fer_meteorique: 2 },
  },
  {
    id: 'elise_atlas', pnj: 'elise', titre: 'L’atlas de l’archipel', apres: 'elise_astral',
    demande: 'Il me reste à nommer tout ce qui pousse, roule et brille sur ces îles. Ton Codex est le meilleur guide qui soit : quand il comptera deux cent vingt matières, l’atlas sera complet.',
    rappel: 'Découvrir 220 matières dans le Codex',
    merci: 'L’atlas de l’archipel ! Je l’enverrai par le prochain bateau : bientôt, tout le monde saura que les îles se sont réveillées. Et que c’est grâce à toi.',
    objectif: { type: 'codex', n: 220 }, recompense: { eclat: 60, cristal_lueur: 4, lingot_lueur: 1 },
  },
  {
    id: 'elise_fanal', pnj: 'elise', titre: 'La maison de grand-mère', apres: 'elise_arrivee', prerequis: { type: 'royaume', royaume: 'ville' },
    demande: 'Tu es allé à Port-Fanal ! Ma grand-mère y a vécu après la longue nuit, au-dessus de la Poste. Elle écrivait des lettres qu’elle n’envoyait jamais. Si tu portes le courrier de Cocotte, demande-lui s’il en reste… Trois tournées, et elle te fera confiance.',
    rappel: 'Réussir 3 tournées du courrier de Cocotte, à Port-Fanal',
    merci: 'Une lettre de grand-mère, adressée « à celui qui rallumera le phare ». Elle savait. Je ne sais pas comment, mais elle savait.',
    objectif: { type: 'courrier', n: 3 }, recompense: { eclat: 20, sou: 120 },
  },
  // ─── Port-Fanal (v1.6) : Margot, Hortense, Cocotte et Léo ───
  {
    id: 'margot_grille', pnj: 'margot', titre: 'La grille rouillée', prerequis: { type: 'chantier', chantier: 'entrepot', etape: 1 },
    demande: 'Toi, tu sais réparer, ça se voit. La grille des Ateliers est rouillée jusqu’à l’âme : apporte-moi six barres d’acier de ta Fonderie et dix planches pour les cales, et je la remets d’aplomb pour le jour où tu rouvriras le Bureau.',
    rappel: 'Apporter 6 aciers et 10 planches à Margot',
    merci: 'Elle grince encore, mais elle tourne ! Garde ça : deux engrenages, ça finit toujours par servir.',
    objectif: { type: 'livrer', objets: { acier: 6, planche: 10 } }, recompense: { sou: 120, engrenage: 2 },
  },
  {
    id: 'margot_acier', pnj: 'margot', titre: 'L’acier qui roule', apres: 'margot_grille', prerequis: { type: 'chantier', chantier: 'ateliers', etape: 1 },
    demande: 'Une foreuse sur la ferraille, une autre sur le charbon, les deux tapis vers le même four réglé sur l’acier… et une caisse au bout. Fais arriver vingt barres dans les caisses, et je te prête ma presse.',
    rappel: 'Faire arriver 20 aciers dans les caisses des Ateliers',
    merci: 'Deux matières pour une seule machine : tu as compris le principe ! Voilà la presse, elle fait des tôles, des engrenages ou des ressorts.',
    objectif: { type: 'usine', ressource: 'acier', n: 20 }, recompense: { presse: 1, sou: 200 },
  },
  {
    id: 'margot_cuivre', pnj: 'margot', titre: 'Le fil de cuivre', apres: 'margot_acier',
    demande: 'La Centrale aura besoin de kilomètres de fil. Une foreuse sur la veine de cuivre, un four pour les lingots, une tréfileuse pour le fil. Quarante bobines, et je te donne mon assembleuse.',
    rappel: 'Faire arriver 40 fils de cuivre dans les caisses des Ateliers',
    merci: 'Trois machines à la file sans un seul bouchon. Je n’aurais pas fait mieux. Enfin, si, mais pas de beaucoup.',
    objectif: { type: 'usine', ressource: 'fil_cuivre', n: 40 }, recompense: { assembleuse: 1, sou: 300 },
  },
  {
    id: 'margot_moteur', pnj: 'margot', titre: 'Le cœur qui ronronne', apres: 'margot_cuivre',
    demande: 'Mécanismes, tôles, câbles : un moteur, c’est toute une usine dans une boîte. Apporte-m’en deux. Le premier pour la Centrale, le second… pour que je l’écoute ronronner.',
    rappel: 'Apporter 2 moteurs à Margot',
    merci: 'Écoute-le. Non, vraiment, écoute. C’est le plus beau bruit de Port-Fanal depuis la longue nuit.',
    objectif: { type: 'livrer', objets: { moteur: 2 } }, recompense: { sou: 800, fragment_runique: 2, etincelle: 4 },
  },
  {
    id: 'hortense_vitrine', pnj: 'hortense', titre: 'La vitrine rallumée', prerequis: { type: 'chantier', chantier: 'boutique', etape: 1 },
    demande: 'Ma vieille boutique rouvre ! Écoute bien : un colis dans la réserve, un colis sur l’étal, un prix sur l’étiquette. Ouvre la porte, regarde les visages, et vends-moi cinq colis. Ensuite, on parlera rangement.',
    rappel: 'Vendre 5 colis à la Boutique',
    merci: 'Cinq ! Et tu as vu leur tête quand le prix est juste ? C’est ça, le commerce. Le reste, c’est de la comptabilité.',
    objectif: { type: 'ventes', n: 5 }, recompense: { sou: 100, papier: 10 },
  },
  {
    id: 'hortense_rangement', pnj: 'hortense', titre: 'Une réserve soignée', apres: 'hortense_vitrine',
    demande: 'Ta réserve ressemble à mon grenier. Range-la : les familles ensemble, les accords qui se touchent (le bois contre le métal, les herbes contre les vivres…). Huit colis au moins, et une réserve « soignée », s’il te plaît. Les bourgeoises le sentent depuis la rue.',
    rappel: 'Ranger la réserve avec soin (style « soignée », 8 colis au moins)',
    merci: 'Ah, ça ! Chaque chose à sa place. Tu verras : les clientes qui paient bien vont arriver, et les chapardeurs vont bouder.',
    objectif: { type: 'reserve', style: 'soignee', colis: 8 }, recompense: { sou: 250 },
  },
  {
    id: 'hortense_journee', pnj: 'hortense', titre: 'Une belle journée', apres: 'hortense_rangement',
    demande: 'Une bonne marchande se juge à ses grandes journées. Fais-moi une journée à six cents sous : la mode de la Gazette, les bons prix, des étals bien garnis.',
    rappel: 'Gagner 600 sous en une journée de Boutique',
    merci: 'Six cents ! De mon temps, c’était une journée de fête. Tu as le coup d’œil.',
    objectif: { type: 'journee', sous: 600 }, recompense: { sou: 300, gemme_taillee: 2 },
  },
  {
    id: 'hortense_cent', pnj: 'hortense', titre: 'La meilleure boutique du port', apres: 'hortense_journee',
    demande: 'Cent colis vendus, et je te cède mon vieux carnet de commandes. Il n’y a pas de secret : des étals pleins, une réserve rangée, et le sourire.',
    rappel: 'Vendre 100 colis à la Boutique',
    merci: 'Cent ! La Grand-Place n’avait pas vu ça depuis quarante ans. La boutique est à toi, pour de bon.',
    objectif: { type: 'ventes', n: 100 }, recompense: { sou: 1000, gemme_taillee: 4 },
  },
  {
    id: 'cocotte_tournee', pnj: 'cocotte', titre: 'Le sac qui déborde',
    demande: 'Cot cot ! Tu as des jambes, toi ! Le sac postal déborde depuis la longue nuit. Fais-moi une tournée : trois colis, trois portes, et pas de flânerie. Le sac est devant la Poste.',
    rappel: 'Réussir une tournée de courrier (le sac postal, devant la Poste)',
    merci: 'Trois colis, trois portes, pas une plume de travers ! Te voilà facteur de Port-Fanal. Cot.',
    objectif: { type: 'courrier', n: 1 }, recompense: { sou: 60, papier: 10 },
  },
  {
    id: 'cocotte_facteur', pnj: 'cocotte', titre: 'Le facteur du quai', apres: 'cocotte_tournee',
    demande: 'Les habitants reviennent peu à peu, et ils écrivent ! Cinq tournées réussies, et je te donne ma casquette de facteur. Enfin, une copie. La mienne, je la garde.',
    rappel: 'Réussir 5 tournées de courrier',
    merci: 'Cinq tournées ! Tu cours presque aussi vite que moi quand il pleut.',
    objectif: { type: 'courrier', n: 5 }, recompense: { sou: 150, encre: 4 },
  },
  {
    id: 'cocotte_lettres', pnj: 'cocotte', titre: 'Papier, encre et cire', apres: 'cocotte_facteur',
    demande: 'Plus d’enveloppes ! Plus de cire ! Plus rien ! Apporte-moi trente feuilles de papier, six encres et six cires, que je puisse cacheter les lettres comme il faut.',
    rappel: 'Apporter 30 papiers, 6 encres et 6 cires à Cocotte',
    merci: 'Des lettres cachetées à la cire, comme avant ! Port-Fanal redevient une vraie ville.',
    objectif: { type: 'livrer', objets: { papier: 30, encre: 6, cire: 6 } }, recompense: { sou: 250, eclat: 15 },
  },
  {
    id: 'cocotte_express', pnj: 'cocotte', titre: 'Le courrier express', apres: 'cocotte_lettres',
    demande: 'Quinze tournées, et ton nom sera gravé sur la boîte aux lettres de la Poste. Juste en dessous du mien. En plus petit.',
    rappel: 'Réussir 15 tournées de courrier',
    merci: 'Ton nom est sur la boîte ! En plus petit, comme promis. Cot cot cot !',
    objectif: { type: 'courrier', n: 15 }, recompense: { sou: 500, fragment_runique: 1 },
  },
  {
    id: 'leo_tanukis', pnj: 'leo', titre: 'Les tanukis des toits',
    demande: 'Scoop ! Des tanukis sur les toits de la ville, et personne n’a réussi à les approcher. Apaise-en quatre, et je fais ma une avec toi !',
    rappel: 'Apaiser 4 tanukis des toits',
    merci: '« Un lapin apprivoise les tanukis de Port-Fanal » ! Ça va se vendre comme des petits pains.',
    objectif: { type: 'apaiser', n: 4, creature: 'tanuki' }, recompense: { sou: 80, etincelle: 2 },
  },
  {
    id: 'leo_papier', pnj: 'leo', titre: 'La Gazette du matin', apres: 'leo_tanukis',
    demande: 'La Gazette ne paraît plus faute de papier. Quarante feuilles et huit encres, et elle reparaîtra chaque matin… avec la matière à la mode du jour. Ta Boutique va adorer.',
    rappel: 'Apporter 40 papiers et 8 encres à Léo',
    merci: 'Elle sort ce soir ! Regarde la une chaque jour : ce qui est à la mode se vend une fois et demie plus cher.',
    objectif: { type: 'livrer', objets: { papier: 40, encre: 8 } }, recompense: { sou: 200, eclat: 10 },
  },
  {
    id: 'leo_lumiere', pnj: 'leo', titre: 'La une du siècle', apres: 'leo_papier', prerequis: { type: 'chantier', chantier: 'centrale', etape: 3 },
    demande: 'Port-Fanal est rallumée ! Il me faut une photo pour la une : dix ampoules pour le flash, et toute la ville sur la Grand-Place.',
    rappel: 'Apporter 10 ampoules à Léo',
    merci: '« PORT-FANAL BRILLE DE NOUVEAU » ! En lettres grandes comme ça. Merci, Allumeur.',
    objectif: { type: 'livrer', objets: { ampoule: 10 } }, recompense: { sou: 600, eclat: 30 },
  },
  // ─── Maître Coassin : récoltes ───
  {
    id: 'coassin_petales', pnj: 'coassin', titre: 'Un tapis pour la scène',
    demande: 'Une chorale sans tapis de pétales, c’est une réunion. Rapporte-moi quarante pétales, et mes choristes auront enfin une vraie scène.',
    rappel: 'Récolter 40 × pétales de cerisier, à pied ou avec la troupe', merci: 'Quarante ! Écoute ce silence… C’est celui qui vient juste avant la musique.',
    objectif: { type: 'recolter', ressource: 'petale', n: 40 }, recompense: { eclat: 8, essence_florale: 2 },
  },
  {
    id: 'coassin_estrade', pnj: 'coassin', titre: 'L’estrade', apres: 'coassin_petales',
    demande: 'Maintenant, il nous faut une estrade. Quarante bois de cerisier. Mes grenouilles coupent en cadence, si tu leur montres l’arbre.',
    rappel: 'Récolter 40 × bois de cerisier, à pied ou avec la troupe', merci: 'Du beau bois, et pas une fausse note. Monte dessus, essaie : elle ne grince même pas.',
    objectif: { type: 'recolter', ressource: 'bois_cerisier', n: 40 }, recompense: { eclat: 10, miel: 3 },
  },
  {
    id: 'coassin_lampions', pnj: 'coassin', titre: 'Des lampions roses', apres: 'coassin_estrade',
    demande: 'Les champignons roses luisent doucement, le soir. Vingt-cinq, et nous aurons des lampions tout autour de la mare.',
    rappel: 'Récolter 25 × champignon rosé, à pied ou avec la troupe', merci: 'Oh… On dirait que la mare a rougi. C’est parfait.',
    objectif: { type: 'recolter', ressource: 'champignon_rose', n: 25 }, recompense: { eclat: 12, fragment_runique: 2 },
  },
  {
    id: 'coassin_gorges', pnj: 'coassin', titre: 'Du miel pour les gorges', apres: 'coassin_lampions',
    demande: 'Grand concert demain ! Mais mes choristes ont la voix qui râpe. Dix miels, et la forêt entière nous entendra.',
    rappel: 'Récolter 10 × miel, à pied ou avec la troupe', merci: 'Hum, hum… Coaaa ! Parfait. Le premier rang est pour toi, ce soir et tous les autres.',
    objectif: { type: 'recolter', ressource: 'miel', n: 10 }, recompense: { eclat: 20, essence_florale: 4 },
  },
  {
    id: 'coassin_encore_bois', pnj: 'coassin', titre: 'Du bois en rythme', apres: 'coassin_gorges', repetable: true,
    demande: 'Il faut toujours du bois à une chorale qui grandit. Quatre-vingts, et une chanson pour la route ?',
    rappel: 'Récolter 80 × bois de cerisier, à pied ou avec la troupe', merci: 'En mesure, et sans une écharde ! Bravo.',
    objectif: { type: 'recolter', ressource: 'bois_cerisier', n: 80 }, recompense: { eclat: 4, essence_florale: 1 },
  },
  {
    id: 'coassin_encore_petale', pnj: 'coassin', titre: 'Une pluie de pétales', apres: 'coassin_gorges', repetable: true,
    demande: 'Pour le final, je veux une pluie de pétales. Cent, pas un de moins.',
    rappel: 'Récolter 100 × pétales de cerisier, à pied ou avec la troupe', merci: 'Cent ! Le public va pleurer. Moi aussi, d’ailleurs.',
    objectif: { type: 'recolter', ressource: 'petale', n: 100 }, recompense: { eclat: 4, essence_florale: 1 },
  },
  {
    id: 'coassin_encore_fibre', pnj: 'coassin', titre: 'Des cordes pour les lyres', apres: 'coassin_gorges', repetable: true,
    demande: 'Nos lyres perdent leurs cordes. Cinquante fibres, et elles rechanteront.',
    rappel: 'Récolter 50 × fibre végétale, à pied ou avec la troupe', merci: 'Écoute ça : pling ! Presque juste.',
    objectif: { type: 'recolter', ressource: 'fibre', n: 50 }, recompense: { eclat: 4, essence_florale: 1 },
  },
  // ─── Brumaille : récoltes ───
  {
    id: 'brumaille_cabane', pnj: 'brumaille', titre: 'Une cabane qui se souvient',
    demande: 'J’oublie toujours où j’habite. Avec trente bois spectraux, je ferai une cabane qui se souvient de moi.',
    rappel: 'Récolter 30 × bois spectral, à pied ou à la lanterne', merci: 'Elle m’a dit bonjour par mon prénom ! Enfin, je crois que c’est mon prénom.',
    objectif: { type: 'recolter', ressource: 'bois_spectral', n: 30 }, recompense: { eclat: 8, essence_spectrale: 2 },
  },
  {
    id: 'brumaille_feuilles', pnj: 'brumaille', titre: 'Des feuilles pour écrire', apres: 'brumaille_cabane',
    demande: 'Je vais tout noter, pour ne plus rien oublier ! Il me faut quarante feuilles d’ambre. Je crois. Attends… oui, quarante.',
    rappel: 'Récolter 40 × feuille d’ambre, à pied ou à la lanterne', merci: 'Première page : « Aujourd’hui, un ami m’a aidé. » Voilà, c’est écrit.',
    objectif: { type: 'recolter', ressource: 'feuille_ambre', n: 40 }, recompense: { eclat: 10, champignon_brume: 4 },
  },
  {
    id: 'brumaille_doudous', pnj: 'brumaille', titre: 'Des doudous pour les esprits', apres: 'brumaille_feuilles',
    demande: 'Les petits esprits ont du mal à s’endormir. Vingt soies, et je leur couds des doudous.',
    rappel: 'Récolter 20 × soie d’araignée, à pied ou à la lanterne', merci: 'Regarde, celui-là serre déjà le sien. Il ne chapardera plus. Enfin… moins.',
    objectif: { type: 'recolter', ressource: 'soie', n: 20 }, recompense: { eclat: 12, fragment_runique: 2 },
  },
  {
    id: 'brumaille_soupe', pnj: 'brumaille', titre: 'La soupe de Mira', apres: 'brumaille_doudous',
    demande: 'Mira faisait une soupe de champignons de brume. Vingt, c’est bien ça ? Si je la réussis, je lui en porterai un bol.',
    rappel: 'Récolter 20 × champignon brumeux, à pied ou à la lanterne', merci: 'Un peu trop de sel, comme la sienne. C’est exactement ça. Merci, vraiment.',
    objectif: { type: 'recolter', ressource: 'champignon_brume', n: 20 }, recompense: { eclat: 20, essence_spectrale: 4 },
  },
  {
    id: 'brumaille_encore_bois', pnj: 'brumaille', titre: 'Une pièce de plus', apres: 'brumaille_soupe', repetable: true,
    demande: 'Ma cabane veut une pièce de plus. Soixante-dix bois spectraux, elle a dit.',
    rappel: 'Récolter 70 × bois spectral, à pied ou à la lanterne', merci: 'Elle ronronne. C’est bon signe, pour une cabane.',
    objectif: { type: 'recolter', ressource: 'bois_spectral', n: 70 }, recompense: { eclat: 4, essence_spectrale: 1 },
  },
  {
    id: 'brumaille_encore_soie', pnj: 'brumaille', titre: 'Encore des doudous', apres: 'brumaille_soupe', repetable: true,
    demande: 'Il arrive de nouveaux petits esprits chaque nuit. Quarante soies, tu veux bien ?',
    rappel: 'Récolter 40 × soie d’araignée, à pied ou à la lanterne', merci: 'Tout le monde a le sien. Chut, ils dorment.',
    objectif: { type: 'recolter', ressource: 'soie', n: 40 }, recompense: { eclat: 4, essence_spectrale: 1 },
  },
  {
    id: 'brumaille_encore_feuille', pnj: 'brumaille', titre: 'Un nouveau carnet', apres: 'brumaille_soupe', repetable: true,
    demande: 'Mon carnet est plein. Ou alors je l’ai perdu. Soixante-dix feuilles d’ambre, pour en faire un gros.',
    rappel: 'Récolter 70 × feuille d’ambre, à pied ou à la lanterne', merci: 'Celui-là, je l’attache à ma manche.',
    objectif: { type: 'recolter', ressource: 'feuille_ambre', n: 70 }, recompense: { eclat: 4, essence_spectrale: 1 },
  },
  // ─── Tilda : récoltes ───
  {
    id: 'tilda_luge', pnj: 'tilda', titre: 'Une luge à toute épreuve',
    demande: 'Tu veux descendre ? Alors il faut une luge solide ! Rapporte-moi quarante bois de pin, et je te renforce la mienne.',
    rappel: 'Récolter 40 × bois de pin, à pied ou en luge', merci: 'Quarante, et pas un tordu ! Tiens-toi bien, elle va filer.',
    objectif: { type: 'recolter', ressource: 'bois_pin', n: 40 }, recompense: { eclat: 8, essence_givre: 2 },
  },
  {
    id: 'tilda_piste', pnj: 'tilda', titre: 'Une piste comme un miroir', apres: 'tilda_luge',
    demande: 'Ma piste est toute bosselée. Avec quarante glaces, je la rends lisse comme un miroir.',
    rappel: 'Récolter 40 × glace pure, à pied ou en luge', merci: 'Hiii ! On s’y voit dedans ! Bon, on ne va pas s’y voir longtemps, on va trop vite.',
    objectif: { type: 'recolter', ressource: 'glace', n: 40 }, recompense: { eclat: 10, resine: 4 },
  },
  {
    id: 'tilda_gouter', pnj: 'tilda', titre: 'Le goûter des sommets', apres: 'tilda_piste',
    demande: 'Là-haut, on a toujours faim. Quarante baies de givre, et je fais une tarte pour toute la Toundra. Même pour Flocon.',
    rappel: 'Récolter 40 × baies de givre, à pied ou en luge', merci: 'Une part pour toi, une pour Flocon, et… oh. Il reste une demi-part. J’ai goûté.',
    objectif: { type: 'recolter', ressource: 'baie_givre', n: 40 }, recompense: { eclat: 12, fragment_runique: 2 },
  },
  {
    id: 'tilda_fanions', pnj: 'tilda', titre: 'Des fanions qui brillent', apres: 'tilda_gouter',
    demande: 'Je veux que la piste se voie de nuit. Quinze cristaux de givre sur des fanions, ça brillera jusqu’au Bourg !',
    rappel: 'Récolter 15 × cristal de givre, à pied ou en luge', merci: 'Regarde ça scintiller ! Maintenant, même les étoiles vont vouloir descendre.',
    objectif: { type: 'recolter', ressource: 'cristal_givre', n: 15 }, recompense: { eclat: 20, essence_givre: 4 },
  },
  {
    id: 'tilda_encore_bois', pnj: 'tilda', titre: 'Des bûches pour les feux', apres: 'tilda_fanions', repetable: true,
    demande: 'Les feux de la piste mangent des arbres entiers. Cent vingt bois de pin, ça te tente ?',
    rappel: 'Récolter 120 × bois de pin, à pied ou en luge', merci: 'Avec ça, personne n’aura froid aux moufles.',
    objectif: { type: 'recolter', ressource: 'bois_pin', n: 120 }, recompense: { eclat: 4, essence_givre: 1 },
  },
  {
    id: 'tilda_encore_glace', pnj: 'tilda', titre: 'Refaire la piste', apres: 'tilda_fanions', repetable: true,
    demande: 'Trois descentes, et ma piste est déjà rayée. Soixante glaces, s’il te plaît !',
    rappel: 'Récolter 60 × glace pure, à pied ou en luge', merci: 'Lisse. Parfaite. Je l’abîme tout de suite.',
    objectif: { type: 'recolter', ressource: 'glace', n: 60 }, recompense: { eclat: 4, essence_givre: 1 },
  },
  {
    id: 'tilda_encore_resine', pnj: 'tilda', titre: 'De la cire pour les patins', apres: 'tilda_fanions', repetable: true,
    demande: 'La résine, c’est le secret de la vitesse. Quarante, et on battra le vent.',
    rappel: 'Récolter 40 × résine de pin, à pied ou en luge', merci: 'Le vent boude. C’est qu’on a gagné.',
    objectif: { type: 'recolter', ressource: 'resine', n: 40 }, recompense: { eclat: 4, essence_givre: 1 },
  },
  // ─── Malo : récoltes ───
  {
    id: 'malo_barque', pnj: 'malo', titre: 'Une barque pour deux',
    demande: 'Ma barque est à toi quand tu veux, mais elle ne tient pas la mer à deux. Quarante bois flottés, et on embarquera un ami.',
    rappel: 'Récolter 40 × bois flotté, à pied ou en barque', merci: 'Elle flotte ! Je veux dire… évidemment qu’elle flotte. Je n’ai jamais douté.',
    objectif: { type: 'recolter', ressource: 'bois_flotte', n: 40 }, recompense: { eclat: 8, essence_marine: 2 },
  },
  {
    id: 'malo_cordages', pnj: 'malo', titre: 'Des cordages neufs', apres: 'malo_barque',
    demande: 'Mes cordes s’effilochent. L’algue séchée, bien tressée, c’est la meilleure. Il m’en faudrait quarante.',
    rappel: 'Récolter 40 × algue, à pied ou en barque', merci: 'Tire dessus. Plus fort ! Tu vois ? Elle ne bouge pas.',
    objectif: { type: 'recolter', ressource: 'algue', n: 40 }, recompense: { eclat: 10, coquillage: 4 },
  },
  {
    id: 'malo_collier', pnj: 'malo', titre: 'Des repères pour la carte', apres: 'malo_cordages',
    demande: 'Pour ma carte, je colle un coquillage sur chaque île. Il y en a plus que je pensais : vingt-cinq, au moins.',
    rappel: 'Récolter 25 × coquillage, à pied ou en barque', merci: 'Voilà. Vingt-cinq îles, vingt-cinq coquillages. Et là, tout au bord… je ne sais pas encore.',
    objectif: { type: 'recolter', ressource: 'coquillage', n: 25 }, recompense: { eclat: 12, fragment_runique: 2 },
  },
  {
    id: 'malo_perles', pnj: 'malo', titre: 'Trois perles pour la nuit', apres: 'malo_collier',
    demande: 'Les vieux marins accrochaient des perles à la proue, pour que la lune les reconnaisse. Trois me suffiraient.',
    rappel: 'Récolter 3 × perle, à pied ou en barque', merci: 'Regarde, la lune est sortie. Elle t’a reconnu aussi.',
    objectif: { type: 'recolter', ressource: 'perle', n: 3 }, recompense: { eclat: 20, essence_marine: 4 },
  },
  {
    id: 'malo_encore_bois', pnj: 'malo', titre: 'Réparer après le grain', apres: 'malo_perles', repetable: true,
    demande: 'Le grain a encore cassé un banc. Quatre-vingt-dix bois flottés, et j’en fais deux.',
    rappel: 'Récolter 90 × bois flotté, à pied ou en barque', merci: 'Un banc pour ramer, un banc pour rêver.',
    objectif: { type: 'recolter', ressource: 'bois_flotte', n: 90 }, recompense: { eclat: 4, essence_marine: 1 },
  },
  {
    id: 'malo_encore_algue', pnj: 'malo', titre: 'Encore des cordages', apres: 'malo_perles', repetable: true,
    demande: 'Une bonne corde s’use, c’est qu’elle a servi. Quatre-vingts algues ?',
    rappel: 'Récolter 80 × algue, à pied ou en barque', merci: 'De quoi amarrer une baleine. Si elle est d’accord.',
    objectif: { type: 'recolter', ressource: 'algue', n: 80 }, recompense: { eclat: 4, essence_marine: 1 },
  },
  {
    id: 'malo_encore_sable', pnj: 'malo', titre: 'Du lest pour la cale', apres: 'malo_perles', repetable: true,
    demande: 'Une barque trop légère, le vent la chahute. Soixante sables au fond de la cale, et elle se tiendra.',
    rappel: 'Récolter 60 × sable fin, à pied ou en barque', merci: 'Bien lourde, bien sage. Merci, matelot.',
    objectif: { type: 'recolter', ressource: 'sable', n: 60 }, recompense: { eclat: 4, essence_marine: 1 },
  },
  // ─── Sélène : récoltes ───
  {
    id: 'selene_lentille', pnj: 'selene', titre: 'Une lentille pour voir loin',
    demande: 'Ma lunette voit flou. Il me faut vingt-cinq quartz stellaires pour tailler une lentille. Tu sais viser ?',
    rappel: 'Récolter 25 × quartz stellaire, à pied ou d’astre en astre', merci: 'Ça y est, c’est net ! Il y a une étoile qui nous fait signe, là. Fais-lui signe aussi.',
    objectif: { type: 'recolter', ressource: 'quartz_stellaire', n: 25 }, recompense: { eclat: 8, essence_astrale: 2 },
  },
  {
    id: 'selene_encre', pnj: 'selene', titre: 'De l’encre qui brille', apres: 'selene_lentille',
    demande: 'Dessiner des étoiles à l’encre noire, quelle idée ! Avec vingt spores lumineuses, je ferai de l’encre qui brille.',
    rappel: 'Récolter 20 × spore lumineuse, à pied ou d’astre en astre', merci: 'Ma carte éclaire toute la pièce. Je ne pourrai plus jamais dormir. C’est merveilleux.',
    objectif: { type: 'recolter', ressource: 'spore_lumineuse', n: 20 }, recompense: { eclat: 10, quartz_stellaire: 4 },
  },
  {
    id: 'selene_trepied', pnj: 'selene', titre: 'Un trépied solide', apres: 'selene_encre',
    demande: 'Ma lunette tremble quand je ris, et je ris beaucoup. Douze métaux stellaires pour un trépied bien lourd.',
    rappel: 'Récolter 12 × métal stellaire, à pied ou d’astre en astre', merci: 'Ha ha ha ! Tu vois ? Elle ne bouge plus.',
    objectif: { type: 'recolter', ressource: 'metal_stellaire', n: 12 }, recompense: { eclat: 12, fragment_runique: 2 },
  },
  {
    id: 'selene_carte', pnj: 'selene', titre: 'La grande carte du ciel', apres: 'selene_trepied',
    demande: 'Dernière étape : une carte du ciel aussi grande qu’un toit. Un quartz par étoile, et j’en ai compté soixante.',
    rappel: 'Récolter 60 × quartz stellaire, à pied ou d’astre en astre', merci: 'Soixante étoiles, et une place vide au milieu. C’est la tienne.',
    objectif: { type: 'recolter', ressource: 'quartz_stellaire', n: 60 }, recompense: { eclat: 20, essence_astrale: 4 },
  },
  {
    id: 'selene_encore_quartz', pnj: 'selene', titre: 'De nouvelles étoiles', apres: 'selene_carte', repetable: true,
    demande: 'J’ai trouvé un coin de ciel que je n’avais jamais dessiné ! Soixante quartz, vite !',
    rappel: 'Récolter 60 × quartz stellaire, à pied ou d’astre en astre', merci: 'Et voilà un nouveau coin de ciel. Je te laisse lui donner un nom.',
    objectif: { type: 'recolter', ressource: 'quartz_stellaire', n: 60 }, recompense: { eclat: 4, essence_astrale: 1 },
  },
  {
    id: 'selene_encore_spore', pnj: 'selene', titre: 'Encore de l’encre', apres: 'selene_carte', repetable: true,
    demande: 'Mon encrier est vide. Quarante-cinq spores, et je reprends où j’en étais.',
    rappel: 'Récolter 45 × spore lumineuse, à pied ou d’astre en astre', merci: 'Attention, ça tache. Pour quelques siècles.',
    objectif: { type: 'recolter', ressource: 'spore_lumineuse', n: 45 }, recompense: { eclat: 4, essence_astrale: 1 },
  },
  {
    id: 'selene_encore_metal', pnj: 'selene', titre: 'Des coques pour les fusées', apres: 'selene_carte', repetable: true,
    demande: 'J’ai une idée. Elle est bruyante. Il me faut vingt-cinq métaux stellaires.',
    rappel: 'Récolter 25 × métal stellaire, à pied ou d’astre en astre', merci: 'Recule un peu. Encore un peu. Voilà, là c’est bien.',
    objectif: { type: 'recolter', ressource: 'metal_stellaire', n: 25 }, recompense: { eclat: 4, essence_astrale: 1 },
  },
];
export const QUETE_SECONDAIRE: Record<string, QueteSecondaire> = Object.fromEntries(QUETES_SECONDAIRES.map((q) => [q.id, q]));
