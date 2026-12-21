// Les habitants (PNJ) et leurs quêtes secondaires.
// Un habitant `actif` est dans le jeu : il a une maisonnette dans son royaume, des bavardages et des quêtes.
// Les autres sont prévus : leur sprite est repéré dans les assets, leurs idées de quêtes sont notées pour plus tard.
// Règles d'écriture : skill `lueur-univers`. Réglages et validation : skill `lueur-economie` (npm run check:eco).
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
}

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
    id: 'pipette', nom: 'Pipette', espece: 'souris grise, collectionneuse', royaume: 'bourg', actif: true,
    desc: 'Pipette a vécu toute la longue nuit dans les murs du Bourg. Elle a tout gardé : boutons, clés sans serrure, éclats de vitrail. Elle tient un cabinet de curiosités dans sa maisonnette violette et rêve de le remplir à nouveau.',
    visuel: { cle: 'pnj_souris_grise', l: 16, h: 16, feuille: [208, 64], repos: [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25], fps: 6, echelle: 2 },
    maison: 0,
    bavardages: [
      'Tu savais que chaque pierre du Bourg a une histoire ? Moi, je les connais presque toutes.',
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
  { id: 'cocotte', nom: 'Cocotte', espece: 'poule postière', royaume: 'bourg', actif: false, desc: '', bavardages: [],
    source: 'Sprout Lands, Characters/Free Chicken Sprites.png',
    idees: ['Livraisons entre habitants (porter un objet d’un royaume à l’autre)', 'Le courrier des royaumes : lettres qui racontent l’histoire', 'Arrive avec le Port'] },
  { id: 'tilio', nom: 'Tilio', espece: 'apprenti curieux', royaume: 'bourg', actif: false, desc: '', bavardages: [],
    source: 'Sprout Sorry pack, Tests/free_character_spritesheet_by-cupnooble.png',
    idees: ['Veut apprendre chaque métier : une quête de fabrication par station', 'Récompense : un plan de recette rare par station'] },
  { id: 'neige', nom: 'Neige', espece: 'souris blanche, poétesse', royaume: 'cerisiers', actif: false, desc: '', bavardages: [],
    source: 'Sprout Sorry pack, halloween/mobs/little_white_mouse.png',
    idees: ['Pétales et teintures pour ses poèmes', 'Un poème par royaume ouvert (lore)'] },
  { id: 'coassin', nom: 'Maître Coassin', espece: 'vieux crapaud chef de chœur', royaume: 'cerisiers', actif: false, desc: '', bavardages: [],
    source: 'Sprout Sorry pack, Plant update 2/frog/frog_spritesheet2.png',
    idees: ['Apaiser toutes les grenouilles pour reformer la chorale', 'Concert du soir : une tisane de cerisier en cadeau'] },
  { id: 'brumaille', nom: 'Brumaille', espece: 'petit fantôme, cousin de Mira', royaume: 'brumes', actif: false, desc: '', bavardages: [],
    source: 'Sprout Sorry pack, halloween/mobs/chost_spritesheet.png',
    idees: ['Ses souvenirs perdus sont les reliques des Brumes', 'Lanterne des esprits : le guider dans la brume épaisse'] },
  { id: 'filomene', nom: 'Filomène', espece: 'araignée dorée, tisserande', royaume: 'brumes', actif: false, desc: '', bavardages: [],
    source: 'Sprout Sorry pack, halloween/mobs/lil_golden_spider_spritesheet.png',
    idees: ['Fil de soie et tissu pour l’Atelier de tissage', 'Récompense : une tenue des Songes unique'] },
  { id: 'charbonnette', nom: 'Charbonnette', espece: 'souris noire des galeries', royaume: 'mines', actif: false, desc: '', bavardages: [],
    source: 'Sprout Sorry pack, halloween/mobs/little_black_mouse.png (à poser en vue de côté)',
    idees: ['Charbon et torches pour éclairer les étages', 'Retrouver ses cousins perdus dans les galeries'] },
  { id: 'grisou', nom: 'Grisou', espece: 'vieux mineur', royaume: 'mines', actif: false, desc: '', bavardages: [],
    source: 'S4M, s4m_ur4i_huge-assetpack-characters.png (style des Mines)',
    idees: ['Filons et gemmes taillées', 'Réparer le monte-charge entre les étages'] },
  { id: 'selene', nom: 'Sélène', espece: 'astronome', royaume: 'astral', actif: false, desc: '', bavardages: [],
    source: 'à choisir', idees: ['Constellations à relier dans la Plaine Astrale', 'Lentilles de verre pour l’Observatoire'] },
  { id: 'marchand_sable', nom: 'Le Marchand de sable', espece: 'voyageur des Songes', royaume: 'bourg', actif: false, desc: '', bavardages: [],
    source: 'à choisir (style 0x72 des Songes)', idees: ['Échange poussière de songe contre objets rares', 'Défis de songe : tenir sans tel sort'] },
  // v1.2 : ajouté en dernier, pour que les maisonnettes des autres habitants ne bougent pas.
  {
    id: 'barnabe', nom: 'Barnabé', espece: 'humain, marchand de runes ambulant', royaume: 'bourg', actif: true,
    desc: 'Barnabé a fait le tour de l’archipel avec une charrette pleine de pierres qui grésillent. Il achète les runes qui dorment, vend celles qu’on ne grave nulle part, et fond trois runes pareilles en une seule, plus belle, dans un petit creuset qu’il ne prête à personne.',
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
    id: 'pipette_nid', pnj: 'pipette', titre: 'Un nid pour l’hiver',
    demande: 'Oh ! Un lapin qui rallume les lumières ! Moi, c’est Pipette. Ma maisonnette est toute froide : tu m’apporterais de la fibre et un peu de chêne pour refaire mon nid ?',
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
    demande: 'La Lueur brille, le Bourg fait la fête… et moi, je ne dors toujours pas. Quelque chose boit encore nos rêves, tout au fond des Songes. La dernière page est là-bas. Taille une pierre de l’insomnie et pose-la dans le Bourg : elle ouvre le Puits.',
    rappel: 'Poser une pierre de l’insomnie dans le Bourg',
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
    merci: 'Tu as changé de bâton en route, avoue. C’est bien. Voici un déclencheur : le sort qui le suit part de l’endroit où le premier touche. C’est là que ça devient amusant.',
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
];
export const QUETE_SECONDAIRE: Record<string, QueteSecondaire> = Object.fromEntries(QUETES_SECONDAIRES.map((q) => [q.id, q]));
