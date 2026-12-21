// La Boutique de Port-Fanal (v1.6) : Moonlighter croisé avec Backpack Hero.
//
// - La RÉSERVE est une grille : chaque colis (un lot d'une même matière) y prend une forme, qu'on fait pivoter et
//   qu'on emboîte. Le rangement compte : colis d'une même famille qui se touchent (un rayon), familles qui vont
//   ensemble (un accord), écrin, glacière, présentoir et lampe posés à côté… Tout cela joue sur le prix.
//   La distance jusqu'à la porte de la réserve règle le temps pour regarnir un étal ; l'ordre de la réserve
//   décide quels clients entrent (une réserve soignée attire bourgeois et collectionneurs, un bric-à-brac les chineurs… et les voleurs).
// - Les ÉTALS montrent des colis de la réserve, au prix qu'on choisit. Les clients regardent, réagissent
//   (ravi, content, hésitant, fâché), achètent le colis entier ou repartent. Le CARNET DES PRIX garde ce qu'on a appris.
// - La POPULARITÉ de chaque matière bouge chaque jour ; la Gazette annonce celle qui est à la mode.
// Moteur : src/jeu/boutique.ts. Salle de vente (scène) : src/monde/Boutique.ts. Panneaux : src/ui/ville-ui.ts.
import { RESSOURCE, RESSOURCES } from './ressources.ts';
import { MEUBLE } from './meubles.ts';
import { POISSONS_ETANG, POISSONS_GLACE, POISSONS_MER } from './peche.ts';
import type { Ressource } from './types.ts';

// ─── Familles et formes ─────────────────────────────────────────────────
export type Famille = 'bois' | 'pierre' | 'metal' | 'textile' | 'herbes' | 'vivres' | 'peche' | 'precieux' | 'mecanique' | 'magie' | 'mobilier';
export const FAMILLES: Record<Famille, { nom: string; couleur: string }> = {
  bois: { nom: 'Bois', couleur: '#b07a45' },
  pierre: { nom: 'Pierre', couleur: '#a3a3b5' },
  metal: { nom: 'Métaux', couleur: '#7fa6c9' },
  textile: { nom: 'Étoffes', couleur: '#e08fb0' },
  herbes: { nom: 'Herbes', couleur: '#7cc46a' },
  vivres: { nom: 'Vivres', couleur: '#f0b13c' },
  peche: { nom: 'Marée', couleur: '#4fb6d8' },
  precieux: { nom: 'Précieux', couleur: '#d6a2ff' },
  mecanique: { nom: 'Mécanique', couleur: '#d98f4e' },
  magie: { nom: 'Merveilles', couleur: '#8f8cff' },
  mobilier: { nom: 'Mobilier', couleur: '#c9b27a' },
};

/** Cases occupées par chaque forme (avant rotation), en [x, y]. */
export type Forme = 'point' | 'barre2' | 'barre3' | 'carre' | 'equerre' | 'te' | 'zigzag' | 'pave' | 'grand_l';
export const FORMES: Record<Forme, [number, number][]> = {
  point: [[0, 0]],
  barre2: [[0, 0], [1, 0]],
  barre3: [[0, 0], [1, 0], [2, 0]],
  carre: [[0, 0], [1, 0], [0, 1], [1, 1]],
  equerre: [[0, 0], [0, 1], [1, 1]],
  te: [[0, 0], [1, 0], [2, 0], [1, 1]],
  zigzag: [[0, 0], [1, 0], [1, 1], [2, 1]],
  pave: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  grand_l: [[0, 0], [0, 1], [0, 2], [1, 2]],
};

/** Ce qu'on peut vendre à la Boutique (pas les clés, outils, runes, reliques uniques ni l'équipement des Songes). */
const VENDABLES = new Set(['bois', 'mineral', 'vegetal', 'animal', 'essence', 'collection', 'raffine', 'composant', 'tisane', 'meuble', 'songe', 'machine']);
export const vendable = (id: string) => { const r = RESSOURCE[id]; return !!r && VENDABLES.has(r.categorie) && id !== 'sou' && !r.secret && !id.startsWith('trophee_'); };

const POISSONS = new Set([...POISSONS_ETANG, ...POISSONS_GLACE, ...POISSONS_MER].map((p) => p.id));
const FAMILLE_FORCEE: Record<string, Famille> = {
  planche: 'bois', planche_doree: 'bois', poutre: 'bois',
  pierre_taillee: 'pierre', mortier: 'pierre', brique: 'pierre', chaux: 'pierre', ciment: 'pierre', beton: 'pierre', argile: 'pierre', calcaire: 'pierre',
  ferraille: 'metal', acier: 'metal', tole: 'metal', metal_stellaire: 'metal', fer_meteorique: 'metal',
  gemme_brute: 'precieux', quartz: 'precieux', obsidienne: 'precieux', cristal_givre: 'precieux', quartz_stellaire: 'precieux', cristal_lueur: 'precieux',
  ambre_ancien: 'precieux', corail: 'precieux', gemme_taillee: 'precieux', perle: 'precieux', sextant_etoile: 'precieux',
  fibre: 'textile', corde: 'textile', fil_soie: 'textile', tissu: 'textile', tissu_lune: 'textile', soie: 'textile', soie_lune: 'textile', teinture_rose: 'textile',
  fraise: 'vivres', pomme: 'vivres', baie_givre: 'vivres', miel: 'vivres', gelee_royale: 'vivres', cire: 'vivres',
  coquillage: 'peche', baume_marin: 'peche', lanterne_marine: 'peche',
  papier: 'magie', encre: 'magie', parchemin_runique: 'magie', rune_vierge: 'magie', coeur_aube: 'magie',
  bougie: 'mobilier', torche: 'mobilier', lanterne: 'mobilier', vitrail: 'mobilier', verre: 'mobilier', verre_eternel: 'mobilier',
  caoutchouc: 'herbes',
  engrenage: 'mecanique', ressort: 'mecanique', mecanisme: 'mecanique', moteur: 'mecanique', cable: 'mecanique', fil_cuivre: 'mecanique', ampoule: 'mecanique',
};

export function familleDe(id: string): Famille {
  if (FAMILLE_FORCEE[id]) return FAMILLE_FORCEE[id];
  const r = RESSOURCE[id];
  if (!r) return 'mobilier';
  if (POISSONS.has(id)) return 'peche';
  switch (r.categorie) {
    case 'bois': return 'bois';
    case 'mineral': return id.startsWith('minerai') || id.startsWith('lingot') ? 'metal' : 'pierre';
    case 'vegetal': return 'herbes';
    case 'animal': return 'vivres';
    case 'essence': case 'songe': return 'magie';
    case 'raffine': return id.startsWith('lingot') ? 'metal' : 'textile';
    case 'composant': return 'magie';
    case 'tisane': return 'vivres';
    case 'meuble': return 'mobilier';
    case 'machine': return 'mecanique';
    case 'collection': return 'precieux';
    default: return 'mobilier';
  }
}

const FORME_FORCEE: Record<string, Forme> = {
  moteur: 'carre', cable: 'zigzag', fil_cuivre: 'equerre', ampoule: 'point', tole: 'carre', mecanisme: 'te', engrenage: 'point', ressort: 'point',
  poutre: 'barre3', planche_doree: 'barre3', lanterne: 'equerre', lanterne_marine: 'equerre', vitrail: 'carre',
  brochet: 'barre3', anguille_vase: 'barre3', anguille: 'barre3', calmar: 'equerre', pieuvre: 'carre', tortue_nenuphar: 'carre',
  coffret_englouti: 'carre', coffre_gele: 'carre', vieille_botte: 'equerre', corde: 'grand_l', tissu: 'equerre', tissu_lune: 'equerre',
  beton: 'pave', ciment: 'carre', brique: 'barre2', pierre_taillee: 'carre',
};

export function formeDe(id: string): Forme {
  if (FORME_FORCEE[id]) return FORME_FORCEE[id];
  const r = RESSOURCE[id];
  const f = familleDe(id);
  if (r?.categorie === 'meuble') {
    const p = MEUBLE[id]?.pieds ?? { l: 1, h: 1 };
    if (p.l >= 3) return 'pave';
    if (p.l >= 2 && p.h >= 2) return 'carre';
    if (p.l >= 2) return 'barre2';
    return 'equerre';
  }
  const p = r?.palier ?? 1;
  switch (f) {
    case 'bois': return p >= 2 ? 'barre3' : 'barre2';
    case 'pierre': return p >= 2 ? 'carre' : 'point';
    case 'metal': return r?.categorie === 'mineral' ? 'point' : 'barre2';
    case 'textile': return 'equerre';
    case 'herbes': return 'point';
    case 'vivres': return p >= 2 ? 'barre2' : 'point';
    case 'peche': return 'barre2';
    case 'precieux': return 'point';
    case 'mecanique': return 'te';
    case 'magie': return r?.categorie === 'composant' ? 'equerre' : 'point';
    default: return 'carre';
  }
}

/** Combien d'unités dans un colis. */
export function lotDe(id: string): number {
  const r = RESSOURCE[id];
  if (!r) return 1;
  const f = familleDe(id);
  if (r.categorie === 'meuble' || r.categorie === 'machine') return 1;
  if (f === 'peche') return 3;
  if (f === 'precieux' || r.categorie === 'composant') return r.palier >= 3 ? 1 : 2;
  if (r.categorie === 'essence') return 3;
  if (r.categorie === 'songe') return 5;
  return r.palier <= 1 ? 10 : r.palier === 2 ? 6 : r.palier === 3 ? 3 : 1;
}

// ─── Rangement de la réserve ───────────────────────────────────────────
/** Deux familles qui se mettent en valeur quand leurs colis se touchent. */
export const ACCORDS: { a: Famille; b: Famille; nom: string }[] = [
  { a: 'bois', b: 'metal', nom: 'Charpente' },
  { a: 'pierre', b: 'bois', nom: 'Bâtisseur' },
  { a: 'metal', b: 'mecanique', nom: 'Atelier' },
  { a: 'textile', b: 'mobilier', nom: 'Décoration' },
  { a: 'herbes', b: 'vivres', nom: 'Épicerie' },
  { a: 'peche', b: 'vivres', nom: 'Marée du jour' },
  { a: 'precieux', b: 'magie', nom: 'Merveilles' },
  { a: 'herbes', b: 'magie', nom: 'Herboristerie' },
  { a: 'textile', b: 'precieux', nom: 'Parure' },
];

export const BONUS_RANGEMENT = {
  voisinFamille: 0.1,     // touche au moins un colis de la même famille
  grandRayon: 0.1,        // en plus, dans un rayon de 4 colis ou plus de la même famille
  accord: 0.1,            // touche une famille complémentaire (une fois par colis)
  tempsBase: 2,           // secondes pour regarnir un étal, plus…
  tempsParCase: 0.7,      // …par case de distance jusqu'à la porte de la réserve
};

/** Meubles de réserve : achetés en sous, posés dans la grille comme des colis. */
export type TypeMeubleReserve = 'ecrin' | 'glaciere' | 'presentoir' | 'lampe' | 'caisse_outils';
export interface MeubleReserve {
  type: TypeMeubleReserve;
  nom: string;
  desc: string;
  forme: Forme;
  prix: number;            // en sous
  familles?: Famille[];    // familles mises en valeur à côté
  bonus?: number;          // + au prix de ces colis voisins
  vitesse?: number;        // × sur le temps pour regarnir (colis à une case ou moins)
  couleur: string;
}
export const MEUBLES_RESERVE: MeubleReserve[] = [
  { type: 'ecrin', nom: 'Écrin de velours', forme: 'point', prix: 180, familles: ['precieux', 'magie'], bonus: 0.3, couleur: '#7a3a6e',
    desc: 'Les colis précieux et merveilleux qui le touchent se vendent 30 % plus cher… et les collectionneurs le savent.' },
  { type: 'glaciere', nom: 'Glacière', forme: 'barre2', prix: 260, familles: ['peche', 'vivres'], bonus: 0.2, couleur: '#8fd3ff',
    desc: 'Poissons et vivres qui la touchent restent frais : +20 %. Les marins font le détour.' },
  { type: 'presentoir', nom: 'Présentoir', forme: 'barre2', prix: 220, familles: ['mobilier', 'textile'], bonus: 0.2, couleur: '#c9a26a',
    desc: 'Meubles et étoffes qui le touchent : +20 %.' },
  { type: 'caisse_outils', nom: 'Caisse d’outillage', forme: 'point', prix: 160, familles: ['metal', 'mecanique', 'bois'], bonus: 0.15, couleur: '#b0703c',
    desc: 'Métaux, pièces mécaniques et bois qui la touchent : +15 %. Les artisans adorent.' },
  { type: 'lampe', nom: 'Lampe de réserve', forme: 'point', prix: 120, vitesse: 0.5, couleur: '#ffe08a',
    desc: 'Les colis à une case ou moins (même en diagonale) se retrouvent deux fois plus vite.' },
];
export const MEUBLE_RESERVE: Record<TypeMeubleReserve, MeubleReserve> = Object.fromEntries(MEUBLES_RESERVE.map((m) => [m.type, m])) as Record<TypeMeubleReserve, MeubleReserve>;

/** Tailles de la réserve : la première avec la Boutique, puis agrandissements (prix en sous), façon sac de Backpack Hero. */
export const TAILLES_RESERVE: { l: number; h: number; prix: number }[] = [
  { l: 6, h: 4, prix: 0 }, { l: 7, h: 5, prix: 400 }, { l: 8, h: 6, prix: 1200 }, { l: 9, h: 7, prix: 3000 }, { l: 10, h: 8, prix: 7000 },
];

// ─── Clients ───────────────────────────────────────────────────────────
export type TypeClient = 'badaud' | 'chineur' | 'artisan' | 'bourgeois' | 'collectionneur' | 'marin' | 'voleur';
export interface DefClient {
  type: TypeClient;
  nom: string;
  desc: string;
  poids: number;           // fréquence de base
  tolerance: number;       // × sur le prix qu'il trouve juste
  aime?: Famille[];        // familles qu'il regarde en premier…
  bonusAime?: number;      // …et qu'il paie plus volontiers
  seulement?: boolean;     // ne regarde que ce qu'il aime
  pourboire: number;       // chance de pourboire quand il est ravi
}
export const CLIENTS: DefClient[] = [
  { type: 'badaud', nom: 'Badaud', poids: 4, tolerance: 1, pourboire: 0.2, desc: 'Il passait par là.' },
  { type: 'chineur', nom: 'Chineuse', poids: 2, tolerance: 0.88, pourboire: 0.1, desc: 'Elle adore les bonnes affaires et les boutiques en désordre.' },
  { type: 'artisan', nom: 'Artisan', poids: 2, tolerance: 1, aime: ['bois', 'pierre', 'metal', 'mecanique', 'textile'], bonusAime: 0.15, pourboire: 0.15,
    desc: 'Il cherche de la matière pour son atelier.' },
  { type: 'bourgeois', nom: 'Bourgeoise', poids: 1, tolerance: 1.22, aime: ['mobilier', 'precieux', 'textile'], bonusAime: 0.1, pourboire: 0.35,
    desc: 'Elle paie bien, mais seulement dans une boutique soignée.' },
  { type: 'collectionneur', nom: 'Collectionneur', poids: 0.5, tolerance: 1.15, aime: ['precieux', 'magie'], bonusAime: 0.3, seulement: true, pourboire: 0.4,
    desc: 'Il ne regarde que les merveilles, mais il les paie très cher.' },
  { type: 'marin', nom: 'Marin', poids: 1, tolerance: 1.05, aime: ['peche', 'vivres'], bonusAime: 0.15, pourboire: 0.2,
    desc: 'Du poisson, des vivres, et il repart en mer.' },
  { type: 'voleur', nom: 'Chapardeur', poids: 0.3, tolerance: 1, pourboire: 0, desc: 'Il attrape un colis et file vers la porte : rattrape-le !' },
];
export const CLIENT: Record<TypeClient, DefClient> = Object.fromEntries(CLIENTS.map((c) => [c.type, c])) as Record<TypeClient, DefClient>;

/** Les réactions, selon le prix demandé rapporté au prix que le client trouve juste. */
export type Reaction = 'ravi' | 'content' | 'hesitant' | 'fache';
export const REACTIONS: { reaction: Reaction; jusqua: number; achat: number; popularite: number; nom: string }[] = [
  { reaction: 'ravi', jusqua: 0.85, achat: 1, popularite: 0.02, nom: 'Une affaire !' },
  { reaction: 'content', jusqua: 1.02, achat: 1, popularite: 0, nom: 'Le juste prix.' },
  { reaction: 'hesitant', jusqua: 1.28, achat: 0.5, popularite: -0.01, nom: 'Un peu cher…' },
  { reaction: 'fache', jusqua: Infinity, achat: 0, popularite: -0.05, nom: 'Trop cher !' },
];

export const POPULARITE = {
  min: 0.6, max: 1.6,
  saturation: 0.03,     // chaque colis vendu dans la journée fait baisser l'envie
  derive: 0.08,         // dérive au hasard chaque jour (±)
  retour: 0.3,          // part du chemin vers 1 refaite chaque jour
  mode: 1.5,            // la matière à la mode du jour
};

/** Une journée de vente. */
export const JOURNEE = {
  duree: 150,            // secondes
  clientsBase: 6,
  clientsParEtal: 1.5,
  attenteComptoir: 6,    // secondes qu'un client attend au comptoir avant que la vendeuse s'en charge
  bonusComptoir: 0.1,    // pourboire en plus si tu es derrière le comptoir quand il paie
};

/** Les étals, selon l'étape de la Boutique. */
export const ETALS_PAR_ETAPE = [0, 4, 6, 8];

/** Les matières à la mode possibles : tout ce qui est vendable et assez connu. */
export const candidatsMode = (connus: (r: Ressource) => boolean) => RESSOURCES.filter((r) => vendable(r.id) && connus(r)).map((r) => r.id);
