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
  visuel?: { cle: string; l: number; h: number; feuille: [number, number]; repos: number[]; fps: number; echelle?: number; chemin?: string };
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
  | { type: 'especes'; eau: 'etang' | 'glace' | 'mer'; n: number }; // espèces pêchées dans une eau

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
];
export const QUETE_SECONDAIRE: Record<string, QueteSecondaire> = Object.fromEntries(QUETES_SECONDAIRES.map((q) => [q.id, q]));
