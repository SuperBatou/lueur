// La Constellation : la grande carte du ciel des Songes. On y allume des étoiles avec la poussière de songe,
// de proche en proche à partir de l'Étoile du Bourg, au centre.
// Sept figures rayonnent autour du centre, reliées par des ponts d'étoiles. Le ciel a quatre anneaux :
// le Ciel proche (dès la Lunette des songes), le Ciel du milieu (Lentille de lune), puis le Ciel lointain et le
// Ciel profond (Miroir des étoiles).
// Ciel profond (v1.8) : sept petites figures ouvertes à tous, et quatorze Voies, deux au bout de chaque figure.
// Une Voie est une spécialisation : on n'en suit que quelques-unes à la fois (Jeu.placesVoie). Leurs étoiles donnent
// des pouvoirs (POUVOIRS), joués par src/monde/talents-songe.ts.
// Les positions sont tirées d'une graine fixe : une même version du jeu donne toujours le même ciel.
// Les étoiles mineures donnent un petit bonus, les notables un gros, les étoiles-clés changent la façon de jouer
// (un grand avantage, un petit prix). Une étoile mineure s'allume jusqu'à trois fois (rangs II et III).
// Tout se rembourse gratuitement à la Lunette.
import { NOM_ELEMENT, type Element } from './runes.ts';

/** Ce qu'une étoile ajoute au profil de songe (pourcentages en points, sauf mention). */
export interface EffetEtoile {
  pv?: number;          // PV en plus
  pvPct?: number;       // % de PV max
  regen?: number;       // PV par seconde
  protection?: number;  // % de dégâts reçus en moins
  vitesse?: number;     // % de vitesse
  esquive?: number;     // % de chance d'éviter un coup
  degats?: number;      // % de dégâts de tous les sorts
  recharge?: number;    // % de recharge en moins
  critique?: number;    // % de chance de coup double
  zone?: number;        // % de taille des sorts de zone (onde, brume, étoiles, orbes)
  perce?: number;       // Ombres traversées en plus par les projectiles
  projectiles?: number; // projectiles en plus
  epines?: number;      // dégâts rendus à l'Ombre qui te touche
  aimant?: number;      // % de portée de ramassage
  xp?: number;          // % de lumière gagnée
  poussiere?: number;   // % de poussière rapportée
  chance?: number;      // % de chance de butin
  soin?: number;        // % de cœurs lâchés (−100 : plus aucun)
  choix?: number;       // choix en plus à chaque niveau
  relances?: number;    // relances par songe
  emplacements?: number; // emplacements de songe (runes ramassées pendant une nuit)
  passifsMax?: number;  // emplacements de passif
  niveauDepart?: number; // niveaux offerts au réveil dans le songe
  elements?: Partial<Record<Element, number>>; // % de dégâts des sorts d'un élément
  mana?: number;        // % de mana et de régénération du bâton
  rythme?: number;      // % de délai et de recharge du bâton en moins
  egide?: boolean; secondeChance?: boolean; moisson?: boolean;
  pouvoirs?: Partial<Record<PouvoirId, number>>; // v1.8 : ce qui change le déroulement d'une nuit
}

/** Les pouvoirs des étoiles : une valeur qui s'additionne d'une étoile à l'autre, et la phrase qui la décrit. */
export const POUVOIRS = {
  critDegats: (v) => `les coups doubles frappent ${v} % plus fort`,
  execution: (v) => `une Ombre ordinaire à moins de ${v} % de PV se dissipe d’un coup`,
  foulee: (v) => `+${v} % de dégâts quand tu cours`,
  ferveur: (v) => `+${v} % de dégâts au-dessus de 80 % de tes PV`,
  rage: (v) => `+${v} % de dégâts sous 40 % de tes PV`,
  masse: (v) => `+${v} % de dégâts par tranche de 50 PV max`,
  chasseur: (v) => `+${v} % de dégâts contre les Ombres majeures et les boss`,
  surLent: (v) => `+${v} % de dégâts sur les Ombres ralenties ou gelées`,
  surBrule: (v) => `+${v} % de dégâts sur les Ombres qui brûlent`,
  frenesie: (v) => `chaque Ombre dissipée donne +1 % de dégâts pendant 4 s (jusqu’à +${v} %)`,
  crescendo: (v) => `un tir sur dix frappe ${v} % plus fort`,
  catalyse: (v) => `réactions élémentaires ${v} % plus fortes`,
  frappeGel: (v) => `${v} % de chances de geler l’Ombre touchée`,
  frappeFoudre: (v) => `${v} % de chances qu’un coup saute sur deux voisines`,
  explosion: (v) => `${v} % de chances qu’une Ombre dissipée explose`,
  cendres: (v) => `une Ombre qui brûle explose en se dissipant (${v} % de ses PV)`,
  graines: (v) => `${v} % de chances qu’une Ombre dissipée fasse jaillir des ronces`,
  seve: (v) => `${v} PV rendus toutes les 10 Ombres dissipées`,
  aube: (v) => `une onde de lumière part de toi toutes les 8 s (force ${v} %)`,
  sablier: (v) => `toutes les 20 s, les Ombres sont ralenties pendant ${v} s`,
  maree: () => 'toutes les 20 s, toute la lumière de la salle vient à toi',
  epinesAura: (v) => `tes épines piquent autour de toi chaque seconde (${v} %)`,
  renards: (v) => `${v} renardeau${+v > 1 ? 'x' : ''} de feu se bat${+v > 1 ? 'tent' : ''} à tes côtés`,
  crocs: (v) => `+${v} % de dégâts des renardeaux`,
  ecume: (v) => `un bouclier d’écume (${v} % de tes PV max) revient après 8 s sans coup`,
  contre: (v) => `esquiver déclenche une riposte autour de toi (force ${v} %)`,
  esquiveMax: (v) => `+${v} au plafond d’esquive`,
  protectionMax: (v) => `+${v} au plafond de protection`,
  egideRapide: (v) => `l’égide revient ${v} s plus tôt`,
  elanDegats: (v) => `ton Élan frappe les Ombres traversées (force ${v} %)`,
  elanRecharge: (v) => `l’Élan revient ${v} % plus vite`,
  sillage: (v) => `+${v} % de dégâts pendant 2 s après un Élan`,
  larmes: (v) => `${v} % de chances d’une larme d’ombre de plus par Ombre majeure`,
  dorees: (v) => `${v} % de chances qu’une Ombre laisse un tas de poussière`,
  don: (v) => `commence la nuit avec ${v} passif${+v > 1 ? 's' : ''}`,
  sacoche: (v) => `commence la nuit avec ${v} rune${+v > 1 ? 's' : ''} de songe`,
} satisfies Record<string, (v: string) => string>;
export type PouvoirId = keyof typeof POUVOIRS;

export type TypeEtoile = 'origine' | 'mineure' | 'notable' | 'cle';
export type Anneau = 0 | 1 | 2 | 3;
/** Une étoile mineure s'allume jusqu'à trois fois ; chaque rang ajoute la moitié de son effet. */
export const RANG_ETOILE_MAX = 3;

export interface Etoile {
  id: string;
  nom: string;
  type: TypeEtoile;
  figure: string;       // id de la figure, « seuil » pour le cercle central, « pont » pour les ponts
  anneau: Anneau;
  x: number; y: number; // position sur la carte du ciel (centre en 0, 0)
  effet: EffetEtoile;
  voie?: string;        // id de la Voie (spécialisation) dont elle fait partie
}

/** Une petite figure du Ciel profond, ou une Voie : une entrée, des étoiles mineures, trois notables et une clé. */
export interface FigureProfonde {
  id: string;
  nom: string;
  desc: string;
  couleur: string;
  mineurs: EffetEtoile[];
  notables: { nom: string; effet: EffetEtoile }[];
  cle: { nom: string; effet: EffetEtoile };
}
export interface Voie extends FigureProfonde { figure: string; porte: EffetEtoile }

export interface Figure {
  id: string;
  nom: string;
  desc: string;
  couleur: string;
  mineurs: EffetEtoile[];
  notables: { nom: string; effet: EffetEtoile }[];
  cle: { nom: string; effet: EffetEtoile };
  forme: { amplitude: number; phase: number; graine: number };
}

/** Les trois anneaux du ciel et l'objet qui permet de les voir (et d'y allumer des étoiles). */
export const ANNEAUX: { nom: string; rayon: number; objet: string | null }[] = [
  { nom: 'Ciel proche', rayon: 440, objet: null },
  { nom: 'Ciel du milieu', rayon: 710, objet: 'lentille_lune' },
  { nom: 'Ciel lointain', rayon: 1100, objet: 'miroir_etoiles' },
  { nom: 'Ciel profond', rayon: 99999, objet: 'miroir_etoiles' },
];

export const FIGURES: Figure[] = [
  {
    id: 'lievre', nom: 'Le Lièvre', couleur: '#9fe8ff', forme: { amplitude: 70, phase: 0.4, graine: 11 },
    desc: 'Vitesse, esquive et longues foulées.',
    mineurs: [{ vitesse: 3 }, { esquive: 2 }, { vitesse: 3 }, { aimant: 8 }, { esquive: 2 }, { recharge: 2 }],
    notables: [
      { nom: 'Pattes de velours', effet: { vitesse: 8, esquive: 3 } },
      { nom: 'Bond de printemps', effet: { vitesse: 6, aimant: 20 } },
      { nom: 'Oreilles aux aguets', effet: { esquive: 6, protection: 3 } },
      { nom: 'Course de minuit', effet: { vitesse: 10, recharge: 4 } },
      { nom: 'Terrier sûr', effet: { pv: 15, esquive: 4 } },
    ],
    cle: { nom: 'Lièvre de lune', effet: { vitesse: 30, esquive: 12, pvPct: -25 } },
  },
  {
    id: 'lanterne', nom: 'La Lanterne', couleur: '#ffe08a', forme: { amplitude: 90, phase: 2.1, graine: 23 },
    desc: 'Lumière, ramassage, poussière et chance.',
    mineurs: [{ aimant: 10 }, { xp: 4 }, { poussiere: 4 }, { chance: 5 }, { xp: 4 }, { aimant: 10 }],
    notables: [
      { nom: 'Mèche longue', effet: { aimant: 35, xp: 6 } },
      { nom: 'Lueur gourmande', effet: { poussiere: 12, chance: 8 } },
      { nom: 'Moisson des songes', effet: { moisson: true, chance: 5 } },
      { nom: 'Verre clair', effet: { xp: 12 } },
      { nom: 'Flamme heureuse', effet: { chance: 15, soin: 25 } },
    ],
    cle: { nom: 'Tout ce qui brille', effet: { xp: 35, poussiere: 25, aimant: -40 } },
  },
  {
    id: 'chouette', nom: 'La Chouette', couleur: '#c9b6ff', forme: { amplitude: 60, phase: 4.0, graine: 37 },
    desc: 'Patience, savoir et choix à chaque niveau.',
    mineurs: [{ recharge: 2 }, { xp: 3 }, { recharge: 2 }, { degats: 2 }, { recharge: 2 }, { xp: 3 }],
    notables: [
      { nom: 'Œil de nuit', effet: { recharge: 6, xp: 5 } },
      { nom: 'Plume savante', effet: { relances: 1 } },
      { nom: 'Hibou patient', effet: { niveauDepart: 1 } },
      { nom: 'Grand savoir', effet: { choix: 1 } },
      { nom: 'Vol silencieux', effet: { recharge: 5, vitesse: 4 } },
    ],
    cle: { nom: 'Sagesse de la Chouette', effet: { choix: 1, relances: 2, emplacements: -1 } },
  },
  {
    id: 'baleine', nom: 'La Baleine', couleur: '#6fb4ff', forme: { amplitude: 100, phase: 1.2, graine: 41 },
    desc: 'Souffle, santé et protection.',
    mineurs: [{ pv: 8 }, { regen: 0.15 }, { pvPct: 3 }, { pv: 8 }, { protection: 2 }, { regen: 0.15 }],
    notables: [
      { nom: 'Souffle profond', effet: { pv: 25, regen: 0.3 } },
      { nom: 'Bulle d’égide', effet: { egide: true, protection: 2 } },
      { nom: 'Chant des marées', effet: { regen: 0.6 } },
      { nom: 'Ventre de baleine', effet: { pvPct: 12 } },
      { nom: 'Écume', effet: { protection: 6, pvPct: 6 } },
    ],
    cle: { nom: 'Chant des abysses', effet: { pvPct: 50, regen: 1, vitesse: -15 } },
  },
  {
    id: 'cerf', nom: 'Le Cerf', couleur: '#9fd8a0', forme: { amplitude: 80, phase: 3.3, graine: 53 },
    desc: 'Ramures, épines et sorts plus larges.',
    mineurs: [{ protection: 2 }, { epines: 4 }, { zone: 3 }, { pv: 6 }, { epines: 4 }, { protection: 2 }],
    notables: [
      { nom: 'Bois de chêne', effet: { epines: 15, protection: 3 } },
      { nom: 'Pas de mousse', effet: { zone: 8, vitesse: 3 } },
      { nom: 'Renouveau', effet: { secondeChance: true } },
      { nom: 'Écorce', effet: { protection: 8 } },
      { nom: 'Brame', effet: { epines: 20, zone: 5 } },
    ],
    cle: { nom: 'Ramure', effet: { epines: 60, protection: 10, recharge: -12 } },
  },
  {
    id: 'renard', nom: 'Le Renard', couleur: '#ff9f6b', forme: { amplitude: 75, phase: 5.2, graine: 67 },
    desc: 'Coups doubles, projectiles et ruse.',
    mineurs: [{ critique: 2 }, { degats: 3 }, { critique: 2 }, { degats: 3 }, { critique: 2 }, { vitesse: 2 }],
    notables: [
      { nom: 'Croc vif', effet: { critique: 6, degats: 4 } },
      { nom: 'Queue de flamme', effet: { perce: 1 } },
      { nom: 'Ruse', effet: { critique: 5, esquive: 4 } },
      { nom: 'Meute de feux', effet: { projectiles: 1 } },
      { nom: 'Œil d’ambre', effet: { critique: 8 } },
    ],
    cle: { nom: 'Ruse du Renard', effet: { critique: 25, perce: 1, pvPct: -15 } },
  },
  {
    id: 'couronne', nom: 'La Couronne', couleur: '#ffb3d9', forme: { amplitude: 85, phase: 0.9, graine: 79 },
    desc: 'Puissance pure et maîtrise des sorts.',
    mineurs: [
      { degats: 3 }, { elements: { lumiere: 12 } }, { zone: 3 }, { elements: { foudre: 12 } }, { degats: 3 }, { elements: { givre: 12 } },
      { elements: { nature: 12 } }, { elements: { braise: 12 } }, { degats: 3 }, { elements: { lumiere: 12 } }, { elements: { givre: 12 } }, { elements: { braise: 12 } },
    ],
    notables: [
      { nom: 'Diadème', effet: { degats: 10 } },
      { nom: 'Joyau d’onde', effet: { zone: 12 } },
      { nom: 'Sceptre', effet: { degats: 6, recharge: 4 } },
      { nom: 'Cœur de la Couronne', effet: { passifsMax: 1 } },
      { nom: 'Gemme royale', effet: { degats: 8, zone: 6 } },
    ],
    cle: { nom: 'Couronne du veilleur', effet: { degats: 30, zone: 20, soin: -100 } },
  },
];
/** Les sept petites figures du Ciel profond, entre les grandes : les cinq éléments, le bâton et le voyage. */
export const PETITES_FIGURES: FigureProfonde[] = [
  {
    id: 'flocon', nom: 'Le Flocon', couleur: '#bfe8ff', desc: 'Givre : ralentir, geler, briser.',
    mineurs: [{ elements: { givre: 10 } }, { pouvoirs: { surLent: 4 } }, { pouvoirs: { frappeGel: 1 } }, { zone: 2 }],
    notables: [
      { nom: 'Cœur de glace', effet: { elements: { givre: 15 }, pouvoirs: { frappeGel: 4 } } },
      { nom: 'Engelure', effet: { pouvoirs: { surLent: 20 } } },
      { nom: 'Nuit blanche', effet: { pouvoirs: { sablier: 3 } } },
    ],
    cle: { nom: 'Hiver sans fin', effet: { elements: { givre: 60 }, vitesse: -10, pouvoirs: { frappeGel: 6 } } },
  },
  {
    id: 'salamandre', nom: 'La Salamandre', couleur: '#ff8a4a', desc: 'Braise : brûler, puis faire sauter.',
    mineurs: [{ elements: { braise: 10 } }, { pouvoirs: { surBrule: 4 } }, { degats: 2 }, { regen: 0.1 }],
    notables: [
      { nom: 'Langue de feu', effet: { elements: { braise: 25 }, pouvoirs: { surBrule: 10 } } },
      { nom: 'Cendres vives', effet: { pouvoirs: { cendres: 10 } } },
      { nom: 'Fournaise', effet: { pouvoirs: { surBrule: 25 } } },
    ],
    cle: { nom: 'Cœur de volcan', effet: { elements: { braise: 40 }, soin: -40, pouvoirs: { cendres: 15 } } },
  },
  {
    id: 'orage', nom: 'L’Orage', couleur: '#c9b0ff', desc: 'Foudre : des coups qui sautent d’Ombre en Ombre.',
    mineurs: [{ elements: { foudre: 10 } }, { pouvoirs: { frappeFoudre: 2 } }, { recharge: 1 }, { vitesse: 2 }],
    notables: [
      { nom: 'Paratonnerre', effet: { pouvoirs: { frappeFoudre: 8 } } },
      { nom: 'Ciel chargé', effet: { elements: { foudre: 25 }, rythme: 3 } },
      { nom: 'Tonnerre', effet: { critique: 4, pouvoirs: { critDegats: 20 } } },
    ],
    cle: { nom: 'Tempête', effet: { elements: { foudre: 40 }, protection: -8, pouvoirs: { frappeFoudre: 15 } } },
  },
  {
    id: 'rameau', nom: 'Le Rameau', couleur: '#9fe87a', desc: 'Nature : des ronces, de la sève et des soins.',
    mineurs: [{ elements: { nature: 10 } }, { pouvoirs: { graines: 1 } }, { pv: 8 }, { soin: 6 }],
    notables: [
      { nom: 'Pluie de pollen', effet: { pouvoirs: { graines: 5 } } },
      { nom: 'Montée de sève', effet: { pouvoirs: { seve: 2 } } },
      { nom: 'Racines', effet: { elements: { nature: 25 }, pvPct: 5 } },
    ],
    cle: { nom: 'Forêt des songes', effet: { elements: { nature: 40 }, vitesse: -8, pouvoirs: { graines: 12 } } },
  },
  {
    id: 'soleil', nom: 'Le Soleil', couleur: '#ffe08a', desc: 'Lumière : des ondes qui partent de toi.',
    mineurs: [{ elements: { lumiere: 10 } }, { pouvoirs: { aube: 10 } }, { xp: 3 }, { pouvoirs: { ferveur: 3 } }],
    notables: [
      { nom: 'Premier rayon', effet: { pouvoirs: { aube: 80 } } },
      { nom: 'Zénith', effet: { pouvoirs: { ferveur: 20 } } },
      { nom: 'Midi', effet: { elements: { lumiere: 25 }, xp: 8 } },
    ],
    cle: { nom: 'Soleil de minuit', effet: { elements: { lumiere: 40 }, pvPct: -12, pouvoirs: { aube: 150 } } },
  },
  {
    id: 'plume', nom: 'La Plume', couleur: '#8fd0c8', desc: 'Le bâton : du mana, du rythme et un tir énorme de temps en temps.',
    mineurs: [{ mana: 4 }, { rythme: 1 }, { pouvoirs: { crescendo: 10 } }, { critique: 1 }],
    notables: [
      { nom: 'Encre vive', effet: { mana: 20 } },
      { nom: 'Grande phrase', effet: { pouvoirs: { crescendo: 100 } } },
      { nom: 'Main légère', effet: { rythme: 8 } },
    ],
    cle: { nom: 'Page blanche', effet: { mana: 50, rythme: -8, pouvoirs: { crescendo: 150 } } },
  },
  {
    id: 'boussole', nom: 'La Boussole', couleur: '#ffcf6b', desc: 'Le voyage : de la chance et des bagages bien remplis.',
    mineurs: [{ chance: 5 }, { aimant: 8 }, { poussiere: 3 }, { vitesse: 2 }],
    notables: [
      { nom: 'Aiguille folle', effet: { chance: 20 } },
      { nom: 'Bagages', effet: { pouvoirs: { sacoche: 1 } } },
      { nom: 'Grand voyage', effet: { pouvoirs: { don: 1 } } },
    ],
    cle: { nom: 'Étoile du Nord', effet: { chance: 40, degats: -10, pouvoirs: { maree: 1 } } },
  },
];

/** Les Voies : deux spécialisations au bout de chaque grande figure. */
export const VOIES: Voie[] = [
  {
    id: 'vent', figure: 'lievre', nom: 'La Voie du vent', couleur: '#c4f4ff', desc: 'Ton Élan devient une arme.',
    porte: { vitesse: 5, pouvoirs: { elanDegats: 120 } },
    mineurs: [{ vitesse: 3 }, { pouvoirs: { elanRecharge: 3 } }, { pouvoirs: { foulee: 3 } }, { pouvoirs: { elanDegats: 20 } }],
    notables: [
      { nom: 'Sillage', effet: { pouvoirs: { sillage: 40 } } },
      { nom: 'Coup de vent', effet: { pouvoirs: { elanDegats: 250, elanRecharge: 10 } } },
      { nom: 'Pieds légers', effet: { pouvoirs: { foulee: 20 } } },
    ],
    cle: { nom: 'Bourrasque', effet: { pvPct: -10, pouvoirs: { elanRecharge: 25, sillage: 60, foulee: 15 } } },
  },
  {
    id: 'reflet', figure: 'lievre', nom: 'La Voie du reflet', couleur: '#7fc8e8', desc: 'Esquiver, et rendre le coup.',
    porte: { esquive: 5, pouvoirs: { contre: 80 } },
    mineurs: [{ esquive: 1 }, { pouvoirs: { contre: 20 } }, { vitesse: 2 }, { critique: 1 }],
    notables: [
      { nom: 'Double', effet: { pouvoirs: { contre: 200 } } },
      { nom: 'Insaisissable', effet: { esquive: 6, pouvoirs: { esquiveMax: 10 } } },
      { nom: 'Riposte', effet: { critique: 5, pouvoirs: { contre: 100 } } },
    ],
    cle: { nom: 'Lièvre sans ombre', effet: { esquive: 10, pvPct: -15, pouvoirs: { esquiveMax: 10, contre: 200 } } },
  },
  {
    id: 'chiffonnier', figure: 'lanterne', nom: 'La Voie du chiffonnier', couleur: '#e8c860', desc: 'Des nuits qui rapportent plus.',
    porte: { poussiere: 8, pouvoirs: { dorees: 0.3 } },
    mineurs: [{ chance: 5 }, { poussiere: 3 }, { pouvoirs: { larmes: 4 } }, { pouvoirs: { dorees: 0.1 } }],
    notables: [
      { nom: 'Poches percées', effet: { pouvoirs: { dorees: 0.5 } } },
      { nom: 'Collection de larmes', effet: { pouvoirs: { larmes: 30 } } },
      { nom: 'Bonne étoile', effet: { chance: 25 } },
    ],
    cle: { nom: 'Roi des chiffonniers', effet: { chance: 20, degats: -15, pouvoirs: { dorees: 0.8, larmes: 40 } } },
  },
  {
    id: 'aurore', figure: 'lanterne', nom: 'La Voie de l’aurore', couleur: '#fff0b0', desc: 'La lumière vient à toi, et repart en ondes.',
    porte: { aimant: 20, pouvoirs: { maree: 1 } },
    mineurs: [{ xp: 3 }, { aimant: 10 }, { pouvoirs: { aube: 15 } }, { soin: 8 }],
    notables: [
      { nom: 'Aube douce', effet: { soin: 20, pouvoirs: { seve: 2 } } },
      { nom: 'Rayons', effet: { pouvoirs: { aube: 120 } } },
      { nom: 'Lampée de lumière', effet: { xp: 20 } },
    ],
    cle: { nom: 'Grand matin', effet: { xp: 15, recharge: -8, pouvoirs: { aube: 200 } } },
  },
  {
    id: 'savoir', figure: 'chouette', nom: 'La Voie du savoir', couleur: '#dccfff', desc: 'Commencer la nuit déjà prêt, et mieux choisir.',
    porte: { relances: 1, xp: 5 },
    mineurs: [{ xp: 3 }, { degats: 2 }, { recharge: 1 }, { mana: 3 }],
    notables: [
      { nom: 'Bibliothèque', effet: { relances: 1, pouvoirs: { sacoche: 1 } } },
      { nom: 'Vieux souvenirs', effet: { niveauDepart: 1, pouvoirs: { don: 1 } } },
      { nom: 'Main pleine', effet: { passifsMax: 1 } },
    ],
    cle: { nom: 'Mémoire du monde', effet: { choix: 1, niveauDepart: 3, pvPct: -10, pouvoirs: { don: 1 } } },
  },
  {
    id: 'temps', figure: 'chouette', nom: 'La Voie du temps', couleur: '#a898e8', desc: 'Ralentir la nuit, et frapper pendant qu’elle dort.',
    porte: { pouvoirs: { sablier: 2 } },
    mineurs: [{ rythme: 1 }, { recharge: 1 }, { pouvoirs: { sablier: 0.2 } }, { pouvoirs: { surLent: 3 } }],
    notables: [
      { nom: 'Minute volée', effet: { pouvoirs: { sablier: 2, surLent: 15 } } },
      { nom: 'Ralenti', effet: { recharge: 6, rythme: 5 } },
      { nom: 'Dernière seconde', effet: { pouvoirs: { rage: 40 } } },
    ],
    cle: { nom: 'L’heure suspendue', effet: { vitesse: -10, pouvoirs: { sablier: 4, surLent: 30 } } },
  },
  {
    id: 'ecume', figure: 'baleine', nom: 'La Voie de l’écume', couleur: '#a8dcff', desc: 'Un bouclier qui revient sans cesse.',
    porte: { pouvoirs: { ecume: 10 } },
    mineurs: [{ pouvoirs: { ecume: 1.5 } }, { protection: 1 }, { regen: 0.1 }, { pv: 8 }],
    notables: [
      { nom: 'Ressac', effet: { pouvoirs: { ecume: 12 } } },
      { nom: 'Carapace', effet: { protection: 5, pouvoirs: { protectionMax: 8 } } },
      { nom: 'Marée basse', effet: { egide: true, pouvoirs: { egideRapide: 8 } } },
    ],
    cle: { nom: 'Mur d’eau', effet: { protection: 6, vitesse: -10, pouvoirs: { ecume: 25, protectionMax: 7 } } },
  },
  {
    id: 'colosse', figure: 'baleine', nom: 'La Voie du colosse', couleur: '#4f8fe0', desc: 'Plus tu as de PV, plus tu frappes fort.',
    porte: { pvPct: 4, pouvoirs: { masse: 1 } },
    mineurs: [{ pvPct: 2 }, { pouvoirs: { masse: 0.2 } }, { pv: 10 }, { regen: 0.1 }],
    notables: [
      { nom: 'Grand cœur', effet: { pvPct: 15 } },
      { nom: 'Poids des abysses', effet: { pouvoirs: { masse: 2 } } },
      { nom: 'Cœur battant', effet: { regen: 0.4, pouvoirs: { ferveur: 25 } } },
    ],
    cle: { nom: 'Léviathan', effet: { pvPct: 40, esquive: -10, pouvoirs: { masse: 3 } } },
  },
  {
    id: 'ronces', figure: 'cerf', nom: 'La Voie des ronces', couleur: '#c8e890', desc: 'Rester au milieu des Ombres et les laisser se piquer.',
    porte: { epines: 15, pouvoirs: { epinesAura: 30 } },
    mineurs: [{ epines: 6 }, { protection: 1 }, { pouvoirs: { epinesAura: 5 } }, { pv: 8 }],
    notables: [
      { nom: 'Roncier', effet: { pouvoirs: { epinesAura: 60 } } },
      { nom: 'Bois de fer', effet: { epines: 40 } },
      { nom: 'Peau dure', effet: { protection: 5, pvPct: 8 } },
    ],
    cle: { nom: 'Couronne d’épines', effet: { epines: 80, recharge: -10, pouvoirs: { epinesAura: 80 } } },
  },
  {
    id: 'bosquet', figure: 'cerf', nom: 'La Voie du bosquet', couleur: '#7fc080', desc: 'Des ronces partout, et des sorts plus larges.',
    porte: { zone: 5, pouvoirs: { graines: 4 } },
    mineurs: [{ zone: 2 }, { pouvoirs: { graines: 0.6 } }, { soin: 8 }, { elements: { nature: 8 } }],
    notables: [
      { nom: 'Semis', effet: { pouvoirs: { graines: 8 } } },
      { nom: 'Clairière', effet: { zone: 18 } },
      { nom: 'Sous-bois', effet: { pvPct: 5, pouvoirs: { seve: 2 } } },
    ],
    cle: { nom: 'Vieille forêt', effet: { zone: 20, vitesse: -10, pouvoirs: { graines: 12 } } },
  },
  {
    id: 'meute', figure: 'renard', nom: 'La Voie de la meute', couleur: '#ffb890', desc: 'Des renardeaux de feu se battent pour toi.',
    porte: { pouvoirs: { renards: 1 } },
    mineurs: [{ pouvoirs: { crocs: 8 } }, { degats: 2 }, { critique: 1 }, { vitesse: 2 }],
    notables: [
      { nom: 'Petit frère', effet: { pouvoirs: { renards: 1 } } },
      { nom: 'Crocs pointus', effet: { pouvoirs: { crocs: 60 } } },
      { nom: 'Petite sœur', effet: { pouvoirs: { renards: 1 } } },
    ],
    cle: { nom: 'La meute entière', effet: { degats: -10, pouvoirs: { renards: 3, crocs: 50 } } },
  },
  {
    id: 'guet', figure: 'renard', nom: 'La Voie du guet-apens', couleur: '#e87848', desc: 'Des coups doubles énormes, et le coup de grâce.',
    porte: { pouvoirs: { critDegats: 25, execution: 4 } },
    mineurs: [{ critique: 1 }, { pouvoirs: { critDegats: 6 } }, { pouvoirs: { execution: 0.4 } }, { degats: 2 }],
    notables: [
      { nom: 'Coup de grâce', effet: { pouvoirs: { execution: 6 } } },
      { nom: 'Point faible', effet: { pouvoirs: { critDegats: 50 } } },
      { nom: 'Patience', effet: { critique: 4, pouvoirs: { chasseur: 25 } } },
    ],
    cle: { nom: 'Renard de minuit', effet: { critique: 10, pvPct: -15, pouvoirs: { critDegats: 75, execution: 5 } } },
  },
  {
    id: 'archimage', figure: 'couronne', nom: 'La Voie de l’archimage', couleur: '#ffd0ea', desc: 'Des réactions élémentaires bien plus fortes.',
    porte: { pouvoirs: { catalyse: 25 } },
    mineurs: [{ elements: { givre: 6, braise: 6 } }, { elements: { foudre: 6, nature: 6 } }, { pouvoirs: { catalyse: 5 } }, { mana: 3 }],
    notables: [
      { nom: 'Grand mélange', effet: { pouvoirs: { catalyse: 50 } } },
      { nom: 'Quatre sceaux', effet: { elements: { givre: 15, braise: 15, foudre: 15, nature: 15 } } },
      { nom: 'Source sans fin', effet: { mana: 25 } },
    ],
    cle: { nom: 'Maître des éléments', effet: { elements: { givre: 25, braise: 25, foudre: 25, nature: 25, lumiere: -30 }, pouvoirs: { catalyse: 75 } } },
  },
  {
    id: 'cataclysme', figure: 'couronne', nom: 'La Voie du cataclysme', couleur: '#ff7fb8', desc: 'Des Ombres qui explosent en chaîne.',
    porte: { pouvoirs: { explosion: 4 } },
    mineurs: [{ pouvoirs: { explosion: 0.5 } }, { zone: 2 }, { degats: 2 }, { pouvoirs: { frenesie: 4 } }],
    notables: [
      { nom: 'Réaction en chaîne', effet: { pouvoirs: { explosion: 8 } } },
      { nom: 'Frénésie', effet: { pouvoirs: { frenesie: 40 } } },
      { nom: 'Crescendo royal', effet: { pouvoirs: { crescendo: 150 } } },
    ],
    cle: { nom: 'Fin du monde', effet: { protection: -10, pouvoirs: { explosion: 12, frenesie: 40 } } },
  },
];
export const VOIE: Record<string, Voie> = Object.fromEntries(VOIES.map((v) => [v.id, v]));
/** Toutes les figures du ciel, grandes, petites et Voies. */
export const FIGURE: Record<string, Figure | FigureProfonde> = Object.fromEntries([...FIGURES, ...PETITES_FIGURES, ...VOIES].map((f) => [f.id, f]));

const SEUIL: EffetEtoile[] = [{ pv: 6 }, { degats: 3 }, { vitesse: 3 }, { aimant: 10 }, { recharge: 2 }, { xp: 4 }, { protection: 2 }];
const COROLLE: EffetEtoile[] = [{ pv: 10, regen: 0.1 }, { degats: 5 }, { vitesse: 4, aimant: 10 }, { xp: 6 }, { recharge: 4 }, { critique: 3 }, { protection: 3, pv: 5 }];
const PONTS: EffetEtoile[] = [{ pv: 5 }, { degats: 2 }, { xp: 3 }, { vitesse: 2 }, { aimant: 8 }, { recharge: 2 }, { protection: 2 }, { critique: 2 }];
const NOMS_MINEURS = ['Lueur', 'Scintille', 'Poussière d’étoile', 'Petite étoile', 'Étoile pâle', 'Clarté', 'Étincelle'];

/** « Le Lièvre » → « du Lièvre », « La Lanterne » → « de la Lanterne ». */
const deLa = (nom: string) => nom.replace(/^Le /, 'du ').replace(/^La /, 'de la ').replace(/^L’/, 'de l’');

// ─── Génération du ciel ────────────────────────────────────────────────
function graine(n: number) {
  let s = n >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hacher = (t: string) => [...t].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0) | 0, 7);

/** Une Voie : la porte, deux chemins qui se croisent, puis la clé. Rayon, écart à l'axe, type. */
const DESSIN_VOIE: [number, number, TypeEtoile][] = [
  [1200, 0, 'notable'], [1275, -0.45, 'mineure'], [1275, 0.45, 'mineure'], [1355, -0.85, 'notable'], [1350, 0, 'mineure'], [1355, 0.85, 'notable'],
  [1430, -0.4, 'mineure'], [1430, 0.4, 'mineure'], [1505, 0, 'notable'], [1570, -0.42, 'mineure'], [1570, 0.42, 'mineure'], [1645, 0, 'cle'],
];
const TRAITS_VOIE: [number, number][] = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [2, 5], [3, 6], [4, 6], [4, 7], [5, 7], [6, 8], [7, 8], [8, 9], [8, 10], [9, 11], [10, 11]];
/** Une petite figure : une tige qui serpente, trois notables sur ses côtés, la clé au bout. */
const DESSIN_PETITE: [number, number, TypeEtoile][] = [
  [1160, 0, 'mineure'], [1230, -0.5, 'mineure'], [1290, -1, 'notable'], [1305, 0.1, 'mineure'], [1375, 0.55, 'mineure'], [1350, 1.05, 'notable'],
  [1450, 0, 'mineure'], [1500, -0.6, 'mineure'], [1560, -1, 'notable'], [1525, 0.5, 'mineure'], [1590, 0.05, 'mineure'], [1675, 0.1, 'cle'],
];
const TRAITS_PETITE: [number, number][] = [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [4, 6], [6, 7], [7, 8], [6, 9], [7, 10], [9, 10], [10, 11]];

const R0 = 240;          // rayon où commencent les figures
const LONGUEUR = 700;    // longueur d'une figure vers l'extérieur
const anneauDe = (x: number, y: number): Anneau => {
  const r = Math.hypot(x, y);
  return r < ANNEAUX[0].rayon ? 0 : r < ANNEAUX[1].rayon ? 1 : r < ANNEAUX[2].rayon ? 2 : 3;
};

function construire() {
  const etoiles: Etoile[] = [];
  const liens: [string, string][] = [];
  const ajouter = (e: Omit<Etoile, 'anneau'>) => {
    const x = Math.round(e.x), y = Math.round(e.y);
    etoiles.push({ ...e, x, y, anneau: e.type === 'origine' ? 0 : anneauDe(x, y) });
    return e.id;
  };
  const lier = (a: string, b: string) => liens.push([a, b]);

  ajouter({ id: 'origine', nom: 'Étoile du Bourg', type: 'origine', figure: 'seuil', x: 0, y: 0, effet: {} });
  const n = FIGURES.length;
  const angle = (i: number) => -Math.PI / 2 + i * Math.PI * 2 / n;

  // Le cercle du seuil : une étoile vers chaque figure, reliées entre elles et au centre.
  const seuil: string[] = [];
  FIGURES.forEach((_, i) => {
    const a = angle(i);
    seuil.push(ajouter({ id: `seuil_${i}`, nom: 'Étoile du seuil', type: 'mineure', figure: 'seuil', x: Math.cos(a) * 125, y: Math.sin(a) * 125, effet: SEUIL[i % SEUIL.length] }));
    lier('origine', `seuil_${i}`);
  });
  seuil.forEach((id, i) => lier(id, seuil[(i + 1) % n]));
  // La corolle : entre deux figures, un pétale de trois étoiles qui va d'une étoile du seuil à la suivante.
  const pas = Math.PI * 2 / n;
  FIGURES.forEach((_, i) => {
    const a = angle(i);
    let prec = seuil[i];
    [[0.3, 235], [0.5, 310], [0.7, 235]].forEach(([t, r], s) => {
      const id = ajouter({ id: `corolle_${i}_${s}`, nom: s === 1 ? 'Cœur de pétale' : 'Pétale', type: 'mineure', figure: 'seuil',
        x: Math.cos(a + pas * t) * r, y: Math.sin(a + pas * t) * r, effet: s === 1 ? COROLLE[i % COROLLE.length] : SEUIL[(i + s + 3) % SEUIL.length] });
      lier(prec, id);
      prec = id;
    });
    lier(prec, seuil[(i + 1) % n]);
  });

  // Les figures.
  const bouts: { droite: string; gauche: string; tete: [string, string] }[] = [];
  FIGURES.forEach((f, i) => {
    const a = angle(i);
    const dir = { x: Math.cos(a), y: Math.sin(a) }, perp = { x: -Math.sin(a), y: Math.cos(a) };
    const alea = graine(f.forme.graine);
    const monde = (u: number, v: number) => ({ x: dir.x * (R0 + u) + perp.x * v, y: dir.y * (R0 + u) + perp.y * v });
    let mineur = 0, notable = 0, k = 0;
    const etoile = (u: number, v: number, type: TypeEtoile) => {
      const id = `${f.id}_${k++}`;
      const p = monde(u, v);
      const nom = type === 'cle' ? f.cle.nom : type === 'notable' ? (f.notables[notable] ?? f.notables[f.notables.length - 1]).nom
        : `${NOMS_MINEURS[(k + i) % NOMS_MINEURS.length]} ${deLa(f.nom)}`;
      const effet = type === 'cle' ? f.cle.effet : type === 'notable' ? (f.notables[notable++] ?? f.notables[0]).effet : f.mineurs[mineur++ % f.mineurs.length];
      return ajouter({ id, nom, type, figure: f.id, x: p.x, y: p.y, effet });
    };
    // Colonne vertébrale : 9 étoiles qui ondulent vers l'extérieur.
    const largeur = (u: number) => (R0 + u) * 0.3;
    const colonne: { id: string; u: number; v: number }[] = [];
    for (let s = 0; s < 9; s++) {
      const u = s * (LONGUEUR / 8);
      const v = Math.max(-largeur(u) * 0.5, Math.min(largeur(u) * 0.5, f.forme.amplitude * Math.sin(s * 0.9 + f.forme.phase) * (s / 8) + (alea() - 0.5) * 16));
      const type: TypeEtoile = s === 8 ? 'cle' : s === 4 ? 'notable' : 'mineure';
      colonne.push({ id: etoile(u, v, type), u, v });
      if (s > 0) lier(colonne[s - 1].id, colonne[s].id);
    }
    lier(seuil[i], colonne[0].id);
    // Un bourgeon près du centre : la première notable, facile à atteindre.
    const b = colonne[1];
    const bourgeon = etoile(b.u + 40, b.v + (f.forme.phase > 3 ? -1 : 1) * 62, 'notable');
    lier(b.id, bourgeon);
    // Une branche vers chaque voisine, et une boucle qui revient sur la colonne.
    const branche = (depart: number, cote: -1 | 1, pas: number, longueur: number) => {
      const o = colonne[depart];
      let prec = o.id;
      const ids: string[] = [];
      for (let s = 1; s <= longueur; s++) {
        const u = o.u + s * pas * 0.62;
        const v = o.v + cote * Math.min(largeur(u) * 0.95, s * pas * 0.78 + (alea() - 0.5) * 14);
        const id = etoile(u, v, s === longueur ? 'notable' : 'mineure');
        lier(prec, id);
        ids.push(id);
        prec = id;
      }
      return ids;
    };
    const gauche = branche(2, -1, 78, 3);
    const droite = branche(4, 1, 82, 3);
    const boucle = branche(5, -1, 70, 2);
    lier(boucle[boucle.length - 1], colonne[7].id);
    // La tête : deux étoiles de part et d'autre de l'étoile-clé.
    const c7 = colonne[7], c8 = colonne[8];
    const tg = etoile(c8.u - 30, c8.v - 74, 'mineure');
    const td = etoile(c8.u - 30, c8.v + 74, 'mineure');
    lier(c7.id, tg); lier(c7.id, td); lier(tg, c8.id); lier(td, c8.id);
    bouts.push({ droite: droite[droite.length - 1], gauche: gauche[gauche.length - 1], tete: [tg, td] });
  });

  // Les ponts entre figures voisines : un pont du milieu (bout de branche à bout de branche) et un arc lointain (tête à tête).
  let p = 0;
  const pont = (de: string, a: string, nb: number, courbe: number) => {
    const A = etoiles.find((e) => e.id === de)!, B = etoiles.find((e) => e.id === a)!;
    const ra = Math.hypot(A.x, A.y), rb = Math.hypot(B.x, B.y);
    let aa = Math.atan2(A.y, A.x), ab = Math.atan2(B.y, B.x);
    if (ab < aa) ab += Math.PI * 2;
    let prec = de;
    const ids: string[] = [];
    for (let s = 1; s <= nb; s++) {
      const t = s / (nb + 1);
      const r = ra + (rb - ra) * t + courbe * Math.sin(t * Math.PI);
      const ang = aa + (ab - aa) * t;
      const id = ajouter({ id: `pont_${p}`, nom: 'Étoile vagabonde', type: 'mineure', figure: 'pont', x: Math.cos(ang) * r, y: Math.sin(ang) * r, effet: PONTS[p % PONTS.length] });
      ids.push(id);
      p++;
      lier(prec, id);
      prec = id;
    }
    lier(prec, a);
    return ids;
  };
  const arcs = bouts.map((b, i) => {
    const suivant = bouts[(i + 1) % n];
    pont(b.droite, suivant.gauche, 2, 20);
    return pont(b.tete[1], suivant.tete[0], 3, 60);
  });

  // Le Ciel profond : chaque dessin est posé en (rayon, écart d'angle) autour de son axe.
  const poser = (f: FigureProfonde, axe: number, dessin: [number, number, TypeEtoile][], traits: [number, number][], depuis: string, porte?: EffetEtoile) => {
    const alea = graine(hacher(f.id));
    let mineur = 0, notable = 0;
    const ids = dessin.map(([r, ecart, type], k) => {
      const seuilVoie = k === 0 && porte;
      const effet = seuilVoie ? porte : type === 'cle' ? f.cle.effet : type === 'notable' ? f.notables[notable].effet : f.mineurs[mineur++ % f.mineurs.length];
      const nom = seuilVoie ? f.nom : type === 'cle' ? f.cle.nom : type === 'notable' ? f.notables[notable++].nom : `${NOMS_MINEURS[k % NOMS_MINEURS.length]} ${deLa(f.nom)}`;
      const ang = axe + ecart * 0.125 + (alea() - 0.5) * 0.012, rr = r + (alea() - 0.5) * 14;
      return ajouter({ id: `${f.id}_${k}`, nom, type, figure: f.id, x: Math.cos(ang) * rr, y: Math.sin(ang) * rr, effet, ...(porte ? { voie: f.id } : {}) });
    });
    lier(depuis, ids[0]);
    for (const [a, b] of traits) lier(ids[a], ids[b]);
  };
  FIGURES.forEach((f, i) => {
    VOIES.filter((v) => v.figure === f.id).forEach((v, c) => {
      poser(v, angle(i) + (c ? 0.15 : -0.15), DESSIN_VOIE, TRAITS_VOIE, bouts[i].tete[c], v.porte);
    });
    poser(PETITES_FIGURES[i], angle(i) + pas / 2, DESSIN_PETITE, TRAITS_PETITE, arcs[i][1]);
  });
  return { etoiles, liens };
}

const CIEL = construire();
export const ETOILES: Etoile[] = CIEL.etoiles;
/** Étoiles qu'on peut toutes allumer : tout le ciel sauf les Voies, entre lesquelles il faut choisir. */
export const NB_ETOILES_LIBRES = ETOILES.filter((e) => e.type !== 'origine' && !e.voie).length;
export const LIENS: [string, string][] = CIEL.liens;
export const ETOILE: Record<string, Etoile> = Object.fromEntries(ETOILES.map((e) => [e.id, e]));
export const VOISINS: Record<string, string[]> = {};
for (const [a, b] of LIENS) {
  (VOISINS[a] ??= []).push(b);
  (VOISINS[b] ??= []).push(a);
}

/** Poussière demandée pour allumer une étoile, selon son type et son anneau. */
const PRIX_ETOILE: Record<Exclude<TypeEtoile, 'origine'>, [number, number, number, number]> = {
  mineure: [20, 60, 130, 320],
  notable: [70, 200, 420, 950],
  cle: [1500, 1500, 1500, 3500],
};
/** Les rangs II et III coûtent deux, puis quatre fois le prix de l'étoile. */
const PRIX_RANG = [1, 2, 4];

export const rangMax = (e: Etoile) => e.type === 'mineure' ? RANG_ETOILE_MAX : 1;

/** Prix d'une étoile pour atteindre `rang` (1 : l'allumer). Une nuit au Jardin rapporte environ 350 poussières, au Puits de l'insomnie 4 500. */
export function coutEtoile(e: Etoile, rang = 1): Record<string, number> {
  if (e.type === 'origine') return {};
  const cout: Record<string, number> = { poussiere_songe: PRIX_ETOILE[e.type][e.anneau] * PRIX_RANG[rang - 1] };
  if (e.type === 'notable') cout.larme_ombre = 1 + e.anneau;
  if (e.type === 'cle') cout.cristal_reve = e.anneau === 3 ? 3 : 1;
  return cout;
}

/** L'effet d'une étoile à un rang donné : +50 % de l'effet de départ par rang. */
export function effetAuRang(e: Etoile, rang: number): EffetEtoile {
  if (rang <= 1) return e.effet;
  const fois = (v: number) => Math.round(v * (1 + 0.5 * (rang - 1)) * 100) / 100;
  const f = Object.fromEntries(Object.entries(e.effet).map(([k, v]) => [k, typeof v === 'number' ? fois(v)
    : typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([c, x]) => [c, fois(x as number)])) : v]));
  return f as EffetEtoile;
}

/** Texte court d'un effet, pour les infobulles. */
export function decrireEffet(f: EffetEtoile): string {
  const parts: string[] = [];
  const nb = (v: number) => String(Math.abs(v)).replace('.', ',');
  const signe = (v: number) => (v > 0 ? `+${nb(v)}` : `−${nb(v)}`);
  const pct = (v: number, txt: string) => parts.push(`${signe(v)} % ${txt}`);
  if (f.pv) parts.push(`${signe(f.pv)} PV`);
  if (f.pvPct) pct(f.pvPct, 'de PV max');
  if (f.regen) parts.push(`${signe(f.regen)} PV par seconde`);
  if (f.protection) pct(f.protection, 'de protection');
  if (f.vitesse) pct(f.vitesse, 'de vitesse');
  if (f.esquive) pct(f.esquive, 'd’esquive');
  if (f.degats) pct(f.degats, 'de dégâts');
  if (f.recharge) parts.push(`${f.recharge > 0 ? '−' : '+'}${nb(f.recharge)} % de recharge`);
  if (f.mana) pct(f.mana, 'de mana et de régénération du bâton');
  if (f.rythme) parts.push(`${f.rythme > 0 ? '−' : '+'}${nb(f.rythme)} % de délai du bâton`);
  if (f.critique) pct(f.critique, 'de coups doubles');
  if (f.zone) pct(f.zone, 'de taille des sorts de zone');
  if (f.perce) parts.push(`${signe(f.perce)} Ombre traversée par projectile`);
  if (f.projectiles) parts.push(`${signe(f.projectiles)} projectile`);
  if (f.epines) parts.push(`${signe(f.epines)} dégâts d’épines`);
  if (f.aimant) pct(f.aimant, 'de portée de ramassage');
  if (f.xp) pct(f.xp, 'de lumière');
  if (f.poussiere) pct(f.poussiere, 'de poussière rapportée');
  if (f.chance) pct(f.chance, 'de chance de butin');
  if (f.soin === -100) parts.push('plus aucun cœur ne tombe');
  else if (f.soin) pct(f.soin, 'de cœurs');
  if (f.choix) parts.push(`${signe(f.choix)} choix à chaque niveau`);
  if (f.relances) parts.push(`${signe(f.relances)} relance par songe`);
  if (f.emplacements) parts.push(`${signe(f.emplacements)} emplacement de songe`);
  if (f.passifsMax) parts.push(`${signe(f.passifsMax)} emplacement de passif`);
  if (f.niveauDepart) parts.push(`commence le songe avec ${f.niveauDepart} niveau d’avance`);
  for (const [el, v] of Object.entries(f.elements ?? {})) pct(v!, `de dégâts de ${NOM_ELEMENT[el as Element].toLowerCase()}`);
  if (f.egide) parts.push('un bouclier arrête un coup toutes les 20 s');
  if (f.secondeChance) parts.push('la première chute te relève avec la moitié de tes PV');
  if (f.moisson) parts.push('les Ombres majeures lâchent une essence de royaume');
  for (const [id, v] of Object.entries(f.pouvoirs ?? {})) parts.push(POUVOIRS[id as PouvoirId](nb(v!)));
  return parts.join(' · ');
}

/** Les quinze étoiles de l'ancienne Constellation (v0.4) et leur prix, pour rembourser les sauvegardes. */
export const ANCIENNES_ETOILES: Record<string, number> = {
  vigueur1: 5, vigueur2: 12, regen: 20, egide: 35, seconde_chance: 60,
  puissance1: 5, celerite: 12, puissance2: 20, multiplication: 40, clairvoyance: 60,
  aimant: 5, recolte_onirique: 12, relance: 20, moisson: 35, reveur_lucide: 60,
};
