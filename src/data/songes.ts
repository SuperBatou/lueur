// Les Songes : le second jeu de Lueur, un roguelite d'arène (survivre aux vagues d'Ombres avec son bâton runique).
// Quatre songes, du plus doux au plus rude, chacun avec sa Pierre à poser dans le Bourg, sa salle, ses Ombres et son boss.
// Ce qu'on y gagne (poussière, larmes, cristaux, savoirs) sert à l'équipement des arcanes et à la Constellation
// (src/data/constellation.ts). Les nombres sont réglables ici ; la scène est dans src/monde/Songe.ts.

export type PassifId = 'bottes' | 'coeur' | 'aimant' | 'sablier' | 'prisme' | 'trefle' | 'puits' | 'celerite';
import type { Element } from './runes.ts';
export type Emplacement = 'baton' | 'chapeau' | 'tenue' | 'bottes' | 'amulette' | 'grimoire';
/** L'ordre des emplacements à l'écran (v1.3 : chapeau, bottes et amulette s'ajoutent). */
export const EMPLACEMENTS: Emplacement[] = ['baton', 'chapeau', 'tenue', 'bottes', 'amulette', 'grimoire'];
export const NOM_EMPLACEMENT: Record<Emplacement, string> = {
  baton: 'Bâton ou livre', chapeau: 'Chapeau', tenue: 'Robe', bottes: 'Bottes', amulette: 'Amulette', grimoire: 'Grimoire',
};

export const NIVEAU_MAX_PASSIF = 5;
export const PASSIFS_MAX = 4;

interface Icone { icone: number; couleur?: string }

/** Images des sorts d'avant le bâton runique (v0.4 à v1.1), gardées pour dessiner certains projectiles. */
export const ICONES_SORTS: { id: string; icone: number; couleur?: string }[] = [
  { id: 'cristaux', icone: 206 }, { id: 'orbes', icone: 289 }, { id: 'etoile', icone: 336 },
];

export interface Passif extends Icone { id: PassifId; nom: string; desc: string }
export const PASSIFS: Passif[] = [
  { id: 'bottes', nom: 'Bottes de plume', desc: '+10 % de vitesse par niveau', icone: 130 },
  { id: 'coeur', nom: 'Cœur de lumière', desc: '+20 PV maximum par niveau', icone: 6 },
  { id: 'aimant', nom: 'Anneau-aimant', desc: '+35 % de portée de ramassage par niveau', icone: 133 },
  { id: 'sablier', nom: 'Sablier', desc: 'Bâton runique : −4 % de délai et de recharge par niveau', icone: 175 },
  { id: 'prisme', nom: 'Prisme', desc: '+10 % de dégâts par niveau', icone: 207 },
  { id: 'trefle', nom: 'Trèfle', desc: '+15 % de butin par niveau', icone: 191 },
  { id: 'puits', nom: 'Puits de mana', desc: 'Bâton runique : +20 % de mana et de régénération par niveau', icone: 289 },
  { id: 'celerite', nom: 'Célérité', desc: 'Bâton runique : −8 % de délai et de recharge par niveau', icone: 61 },
];
export const PASSIF: Record<PassifId, Passif> = Object.fromEntries(PASSIFS.map((p) => [p.id, p])) as Record<PassifId, Passif>;

/** Ce que fait un boss, en plus de marcher vers le lapin. */
export type MotifBoss =
  | { type: 'charge'; toutes: number }                         // fonce en ligne droite après un temps d'avertissement
  | { type: 'invocation'; toutes: number; ombre: string; n: number } // fait sortir des Ombres autour de lui
  | { type: 'salve'; toutes: number; n: number; degats: number };    // lance un anneau d'éclats à esquiver

export interface Ombre {
  id: string;            // planche public/assets/songes/<planche ou id>.png (4 cadres)
  nom: string;
  l: number; h: number;  // taille d'un cadre
  pv: number;
  vitesse: number;       // pixels par seconde
  degats: number;        // au contact
  xp: number;            // valeur du fragment de songe lâché
  planche?: string;      // reprend la planche d'une autre Ombre (les boss teintés)
  teinte?: number;
  echelle?: number;
  majeure?: boolean;     // Ombre majeure : lâche une larme d'ombre
  boss?: boolean;
  motifs?: MotifBoss[];
  tireur?: { toutes: number; degats: number; vitesse: number }; // lance des éclats lents vers le lapin
  /** Affinités (v1.0) : un élément résisté ne fait que 40 % des dégâts, un élément craint 160 %. */
  resiste?: Element[];
  faible?: Element[];
  armure?: number;       // retirée de chaque coup (au moins 20 % passent) : les petits coups rapides s'y cassent les dents
  bouclier?: number;     // coups de projectiles absorbés ; une onde, une étoile, une explosion ou une brume le brise d'un coup
  scinde?: { id: string; n: number }; // en se dissipant, se sépare en plus petites Ombres
}

export const OMBRES: Ombre[] = [
  { id: 'cauchemar', nom: 'Petit cauchemar', l: 16, h: 16, pv: 8, vitesse: 30, degats: 5, xp: 1 },
  { id: 'lutin', nom: 'Lutin d’ombre', l: 16, h: 16, pv: 6, vitesse: 52, degats: 4, xp: 1 },
  { id: 'limace', nom: 'Limace de suie', l: 16, h: 16, pv: 16, vitesse: 18, degats: 6, xp: 2, faible: ['braise'] },
  { id: 'diablotin', nom: 'Diablotin', l: 16, h: 16, pv: 12, vitesse: 46, degats: 6, xp: 2 },
  { id: 'squelette', nom: 'Squelette rêveur', l: 16, h: 16, pv: 20, vitesse: 34, degats: 8, xp: 2, resiste: ['nature'], faible: ['lumiere'] },
  { id: 'vase', nom: 'Vase des marais', l: 16, h: 16, pv: 34, vitesse: 22, degats: 9, xp: 3, scinde: { id: 'sol_petit_slime', n: 2 }, resiste: ['nature'] },
  { id: 'masque', nom: 'Masque d’ombre', l: 16, h: 23, pv: 32, vitesse: 36, degats: 10, xp: 3, bouclier: 3 },
  { id: 'chaman', nom: 'Chaman des songes', l: 16, h: 23, pv: 26, vitesse: 40, degats: 10, xp: 3, tireur: { toutes: 4200, degats: 8, vitesse: 70 } },
  { id: 'cornu', nom: 'Cornu', l: 16, h: 23, pv: 40, vitesse: 50, degats: 12, xp: 4, armure: 3 },
  { id: 'givre', nom: 'Spectre de givre', l: 16, h: 16, pv: 55, vitesse: 30, degats: 13, xp: 5, resiste: ['givre'], faible: ['braise'] },
  { id: 'rodeur', nom: 'Rôdeur pâle', l: 16, h: 16, pv: 18, vitesse: 32, degats: 7, xp: 2 },
  { id: 'boue', nom: 'Boue des songes', l: 16, h: 16, pv: 30, vitesse: 20, degats: 8, xp: 3, scinde: { id: 'sol_petit_slime', n: 2 } },
  { id: 'grande_limace', nom: 'Grande limace', l: 16, h: 23, pv: 48, vitesse: 17, degats: 10, xp: 4, scinde: { id: 'limace', n: 2 }, faible: ['braise'] },
  { id: 'tisseur', nom: 'Tisseur de cauchemars', l: 16, h: 23, pv: 28, vitesse: 24, degats: 9, xp: 4, tireur: { toutes: 3200, degats: 9, vitesse: 80 } },
  { id: 'citrouille', nom: 'Citrouille hantée', l: 16, h: 23, pv: 36, vitesse: 44, degats: 11, xp: 4, faible: ['givre'], resiste: ['braise'] },
  { id: 'brute', nom: 'Brute d’ombre', l: 16, h: 23, pv: 62, vitesse: 33, degats: 14, xp: 5, armure: 5 },
  { id: 'grinche', nom: 'Grinche', l: 16, h: 23, pv: 34, vitesse: 58, degats: 10, xp: 4, resiste: ['foudre'] },
  { id: 'colosse', nom: 'Colosse endormi', l: 32, h: 36, pv: 260, vitesse: 26, degats: 16, xp: 20, majeure: true, armure: 6, bouclier: 6 },
  { id: 'ogre', nom: 'Ogre des cauchemars', l: 32, h: 36, pv: 420, vitesse: 30, degats: 20, xp: 30, majeure: true, armure: 9, faible: ['givre'] },
  // World of Solaria (Jamie Brownhill, Enemies 01b) : une rangée de face, 4 cadres de 16 px.
  { id: 'sol_petit_slime', nom: 'Gouttelette', l: 16, h: 16, pv: 6, vitesse: 36, degats: 4, xp: 1 },
  { id: 'sol_rat', nom: 'Rat des rêves', l: 16, h: 16, pv: 8, vitesse: 60, degats: 4, xp: 1 },
  { id: 'sol_champignon', nom: 'Champignon grognon', l: 16, h: 16, pv: 12, vitesse: 30, degats: 5, xp: 1 },
  { id: 'sol_slime_vert', nom: 'Gelée verte', l: 16, h: 16, pv: 14, vitesse: 26, degats: 6, xp: 2 },
  { id: 'sol_serpent_vert', nom: 'Couleuvre', l: 16, h: 16, pv: 12, vitesse: 48, degats: 6, xp: 2 },
  { id: 'sol_slime', nom: 'Gelée des songes', l: 16, h: 16, pv: 20, vitesse: 28, degats: 7, xp: 2, scinde: { id: 'sol_petit_slime', n: 2 } },
  { id: 'sol_chauve_souris', nom: 'Chauve-souris', l: 16, h: 16, pv: 10, vitesse: 64, degats: 5, xp: 2 },
  { id: 'sol_fantome', nom: 'Fantôme', l: 16, h: 16, pv: 18, vitesse: 38, degats: 7, xp: 2, resiste: ['nature'], faible: ['lumiere'] },
  { id: 'sol_fantome_vert', nom: 'Feu follet', l: 16, h: 16, pv: 22, vitesse: 44, degats: 8, xp: 3, resiste: ['nature', 'braise'] },
  { id: 'sol_zombie', nom: 'Dormeur', l: 16, h: 16, pv: 30, vitesse: 22, degats: 9, xp: 3 },
  { id: 'sol_squelette_bleu', nom: 'Squelette bleu', l: 16, h: 16, pv: 28, vitesse: 36, degats: 9, xp: 3, resiste: ['givre'], faible: ['braise'] },
  { id: 'sol_chauve_givre', nom: 'Chauve-souris de givre', l: 16, h: 16, pv: 26, vitesse: 66, degats: 9, xp: 3, resiste: ['givre'], faible: ['braise'] },
  { id: 'sol_champignon_bleu', nom: 'Champignon bleu', l: 16, h: 16, pv: 26, vitesse: 32, degats: 8, xp: 3, resiste: ['givre'], faible: ['braise'] },
  { id: 'sol_slime_bleu', nom: 'Gelée de givre', l: 16, h: 16, pv: 30, vitesse: 24, degats: 9, xp: 3, resiste: ['givre'], faible: ['braise'], scinde: { id: 'sol_petit_slime', n: 2 } },
  { id: 'sol_orbe', nom: 'Orbe qui veille', l: 16, h: 16, pv: 30, vitesse: 28, degats: 9, xp: 3, tireur: { toutes: 4000, degats: 9, vitesse: 76 }, bouclier: 2, resiste: ['lumiere'] },
  { id: 'sol_gobelin', nom: 'Gobelin des songes', l: 16, h: 16, pv: 34, vitesse: 46, degats: 10, xp: 3, armure: 3 },
  { id: 'sol_zombie_bleu', nom: 'Dormeur de givre', l: 16, h: 16, pv: 48, vitesse: 24, degats: 12, xp: 4, resiste: ['givre'], armure: 3 },
  { id: 'sol_fantome_mauve', nom: 'Spectre mauve', l: 16, h: 16, pv: 46, vitesse: 40, degats: 12, xp: 4, resiste: ['lumiere'], faible: ['foudre'] },
  { id: 'sol_champignon_mauve', nom: 'Champignon mauve', l: 16, h: 16, pv: 40, vitesse: 34, degats: 11, xp: 4, resiste: ['nature'], faible: ['braise'] },
  { id: 'sol_serpent', nom: 'Serpent d’ombre', l: 16, h: 16, pv: 38, vitesse: 54, degats: 11, xp: 4, faible: ['givre'] },
  { id: 'sol_chauve_braise', nom: 'Chauve-souris de braise', l: 16, h: 16, pv: 40, vitesse: 70, degats: 12, xp: 4, resiste: ['braise'], faible: ['givre'] },
  { id: 'sol_slime_feu', nom: 'Gelée de braise', l: 16, h: 16, pv: 44, vitesse: 30, degats: 12, xp: 4, resiste: ['braise'], faible: ['givre'], scinde: { id: 'sol_petit_slime', n: 2 } },
  { id: 'sol_champignon_feu', nom: 'Champignon de braise', l: 16, h: 16, pv: 52, vitesse: 36, degats: 13, xp: 5, resiste: ['braise'], faible: ['givre'], armure: 2 },
  { id: 'sol_orbe_feu', nom: 'Orbe de braise', l: 16, h: 16, pv: 50, vitesse: 30, degats: 13, xp: 5, tireur: { toutes: 3600, degats: 12, vitesse: 84 }, resiste: ['braise'], bouclier: 3 },
  // Les boss : un par songe.
  { id: 'grand_cauchemar', nom: 'Le Grand Cauchemar', l: 32, h: 36, pv: 3200, vitesse: 34, degats: 25, xp: 0, boss: true, echelle: 1.6,
    motifs: [{ type: 'charge', toutes: 7000 }] },
  { id: 'dormeur_pale', nom: 'Le Dormeur pâle', planche: 'colosse', teinte: 0xcfeedd, echelle: 1.8, l: 32, h: 36, pv: 7000, vitesse: 24, degats: 26, xp: 0, boss: true,
    motifs: [{ type: 'invocation', toutes: 6500, ombre: 'rodeur', n: 7 }, { type: 'charge', toutes: 11000 }], resiste: ['nature'], faible: ['lumiere'], armure: 4 },
  { id: 'gardien_cristal', nom: 'Le Gardien de cristal', planche: 'ogre', teinte: 0xa8e4ff, echelle: 1.8, l: 32, h: 36, pv: 11000, vitesse: 30, degats: 30, xp: 0, boss: true,
    motifs: [{ type: 'salve', toutes: 4200, n: 14, degats: 14 }, { type: 'charge', toutes: 9000 }], resiste: ['lumiere', 'givre'], faible: ['foudre'], armure: 8 },
  { id: 'reine_ombres', nom: 'La Reine des Ombres', planche: 'grand_cauchemar', teinte: 0xffb3d9, echelle: 2.1, l: 32, h: 36, pv: 17000, vitesse: 34, degats: 34, xp: 0, boss: true,
    motifs: [{ type: 'salve', toutes: 3800, n: 18, degats: 16 }, { type: 'invocation', toutes: 7000, ombre: 'grinche', n: 8 }, { type: 'charge', toutes: 8000 }], resiste: ['braise', 'givre'], armure: 6, bouclier: 40 },
  { id: 'insomnie', nom: 'L’Insomnie', planche: 'ogre', teinte: 0x9a6bff, echelle: 2.4, l: 32, h: 36, pv: 30000, vitesse: 36, degats: 40, xp: 0, boss: true,
    motifs: [{ type: 'salve', toutes: 3200, n: 22, degats: 18 }, { type: 'invocation', toutes: 6000, ombre: 'brute', n: 6 }, { type: 'charge', toutes: 7000 }],
    resiste: ['lumiere'], faible: ['nature'], armure: 10, bouclier: 60 },
];
export const OMBRE: Record<string, Ombre> = Object.fromEntries(OMBRES.map((o) => [o.id, o]));
/** Planche d'une Ombre (les boss teintés reprennent celle d'une autre). */
export const plancheOmbre = (o: Ombre) => o.planche ?? o.id;

/** Une vague : de `de` à `a` secondes, un lot d'Ombres toutes les `cadence` ms. Les PV montent avec le temps (×(1 + t/300)). */
export interface Vague { de: number; a: number; ombres: string[]; cadence: number; lot: number }

/** Décor d'une salle de songe : une image de l'atlas 0x72 (public/assets/songes/donjon.json). */
export interface DecorSonge { cadre: string; poids: number; bloque?: boolean; lumiere?: boolean }

export type SongeId = 'jardin' | 'brumes' | 'abime' | 'etoiles' | 'insomnie' | 'sans_fond';
export interface Songe {
  id: SongeId;
  nom: string;
  accroche: string;       // une ligne pour la carte du songe
  pierre: string;         // le meuble à poser dans le Bourg
  difficulte: number;     // 1 à 4 étoiles
  taille: { l: number; h: number }; // salle, en tuiles de 16 px
  /** Multiplicateurs : PV, dégâts et vitesse des Ombres, nombre d'Ombres, butin rapporté (poussière, larmes). */
  pv: number; degats: number; vitesse: number; densite: number; butin: number;
  vagues: Vague[];
  majeures: { t: number; id: string }[];
  boss: string;
  tempsBoss: number;      // secondes
  recompense: Record<string, number>; // en plus, quand le boss tombe
  musique: string;
  theme: {
    fond: string;         // le vide étoilé autour de la salle
    sol: number;          // teinte du sol
    mur: number;          // teinte des murs
    bannieres: ('blue' | 'green' | 'red' | 'yellow')[];
    fontaine: 'blue' | 'red';
    lumieres: number[];   // couleurs des feux follets et des halos
    brume: number;        // couleur des nappes de brume
    densiteBrume: number; // 0 à 1
    decors: DecorSonge[];
    colonnes: number;     // colonnes et obstacles par 100 tuiles de sol
  };
}

const DECORS_BASE: DecorSonge[] = [
  { cadre: 'skull', poids: 4 }, { cadre: 'floor_stairs', poids: 1 }, { cadre: 'flask_big_blue', poids: 1, lumiere: true },
  { cadre: 'flask_big_red', poids: 1, lumiere: true }, { cadre: 'chest_full_open_anim_f2', poids: 1 },
];

export const SONGES: Songe[] = [
  {
    id: 'jardin', nom: 'Le Jardin endormi', accroche: 'Le premier songe : une salle tranquille où dorment les plus vieilles peurs du Bourg.',
    pierre: 'pierre_songes', difficulte: 1, taille: { l: 44, h: 30 },
    pv: 1, degats: 1, vitesse: 1, densite: 1, butin: 1,
    vagues: [
      { de: 0, a: 30, ombres: ['cauchemar', 'lutin'], cadence: 1500, lot: 1 },
      { de: 30, a: 60, ombres: ['cauchemar', 'lutin'], cadence: 1300, lot: 2 },
      { de: 60, a: 120, ombres: ['cauchemar', 'lutin', 'limace', 'diablotin'], cadence: 950, lot: 3 },
      { de: 120, a: 180, ombres: ['lutin', 'diablotin', 'squelette'], cadence: 850, lot: 3 },
      { de: 180, a: 240, ombres: ['squelette', 'vase', 'masque'], cadence: 750, lot: 4 },
      { de: 240, a: 300, ombres: ['masque', 'chaman', 'cornu', 'diablotin'], cadence: 680, lot: 4 },
      { de: 300, a: 360, ombres: ['cornu', 'vase', 'givre', 'squelette'], cadence: 620, lot: 5 },
      { de: 360, a: 420, ombres: ['givre', 'cornu', 'chaman', 'masque'], cadence: 560, lot: 6 },
      { de: 420, a: 480, ombres: ['givre', 'cornu', 'vase', 'masque', 'chaman'], cadence: 500, lot: 6 },
      { de: 480, a: 99999, ombres: ['squelette', 'masque', 'cornu', 'givre'], cadence: 900, lot: 4 },
    ],
    majeures: [{ t: 150, id: 'colosse' }, { t: 240, id: 'colosse' }, { t: 330, id: 'ogre' }, { t: 400, id: 'colosse' }, { t: 450, id: 'ogre' }],
    boss: 'grand_cauchemar', tempsBoss: 480, recompense: { cristal_reve: 1, larme_ombre: 2, eclat_runique: 1 }, musique: 'calme6',
    theme: {
      fond: '#140f26', sol: 0xb3a6e0, mur: 0xc9bdf0, bannieres: ['blue', 'yellow'], fontaine: 'blue',
      lumieres: [0xc9b6ff, 0x9fe8ff, 0xffe08a], brume: 0x9d7bff, densiteBrume: 0.4,
      decors: [...DECORS_BASE, { cadre: 'hole', poids: 1 }], colonnes: 1.1,
    },
  },
  {
    id: 'brumes', nom: 'La Crypte des brumes', accroche: 'Une crypte noyée de brume pâle. Les morts y rêvent debout, et le Dormeur appelle ses rôdeurs.',
    pierre: 'pierre_brumes', difficulte: 2, taille: { l: 46, h: 32 },
    pv: 1.7, degats: 1.3, vitesse: 1.05, densite: 1.15, butin: 1.6,
    vagues: [
      { de: 0, a: 40, ombres: ['rodeur', 'cauchemar'], cadence: 1300, lot: 2 },
      { de: 40, a: 100, ombres: ['rodeur', 'squelette', 'boue'], cadence: 1000, lot: 3 },
      { de: 100, a: 170, ombres: ['squelette', 'boue', 'tisseur', 'rodeur'], cadence: 850, lot: 3 },
      { de: 170, a: 240, ombres: ['citrouille', 'tisseur', 'vase', 'squelette'], cadence: 760, lot: 4 },
      { de: 240, a: 320, ombres: ['citrouille', 'grande_limace', 'tisseur', 'rodeur'], cadence: 680, lot: 5 },
      { de: 320, a: 400, ombres: ['citrouille', 'grande_limace', 'givre', 'tisseur'], cadence: 600, lot: 5 },
      { de: 400, a: 480, ombres: ['givre', 'citrouille', 'grande_limace', 'tisseur', 'squelette'], cadence: 520, lot: 6 },
      { de: 480, a: 99999, ombres: ['rodeur', 'squelette', 'citrouille'], cadence: 850, lot: 4 },
    ],
    majeures: [{ t: 130, id: 'colosse' }, { t: 220, id: 'colosse' }, { t: 300, id: 'ogre' }, { t: 370, id: 'colosse' }, { t: 430, id: 'ogre' }, { t: 455, id: 'colosse' }],
    boss: 'dormeur_pale', tempsBoss: 480, recompense: { cristal_reve: 1, larme_ombre: 3, eclat_runique: 2 }, musique: 'calme6',
    theme: {
      fond: '#0f1714', sol: 0xa9c2b4, mur: 0xb8cfc2, bannieres: ['green'], fontaine: 'blue',
      lumieres: [0xbfffe0, 0xe8fff4, 0x9fd8c0], brume: 0xcfeedd, densiteBrume: 0.85,
      decors: [{ cadre: 'skull', poids: 8 }, { cadre: 'hole', poids: 3 }, { cadre: 'floor_ladder', poids: 1 }, { cadre: 'flask_big_green', poids: 2, lumiere: true }], colonnes: 1.3,
    },
  },
  {
    id: 'abime', nom: 'Les Grottes de cristal', accroche: 'Sous la montagne rêvée, des cristaux chantent. Le Gardien n’aime pas qu’on les écoute.',
    pierre: 'pierre_abime', difficulte: 3, taille: { l: 48, h: 34 },
    pv: 2.5, degats: 1.6, vitesse: 1.1, densite: 1.3, butin: 2.3,
    vagues: [
      { de: 0, a: 40, ombres: ['limace', 'lutin', 'grinche'], cadence: 1200, lot: 2 },
      { de: 40, a: 110, ombres: ['grinche', 'grande_limace', 'diablotin'], cadence: 950, lot: 3 },
      { de: 110, a: 180, ombres: ['brute', 'grinche', 'chaman', 'givre'], cadence: 820, lot: 4 },
      { de: 180, a: 260, ombres: ['brute', 'givre', 'masque', 'chaman'], cadence: 720, lot: 4 },
      { de: 260, a: 340, ombres: ['brute', 'givre', 'cornu', 'grande_limace'], cadence: 640, lot: 5 },
      { de: 340, a: 420, ombres: ['brute', 'cornu', 'givre', 'chaman', 'grinche'], cadence: 560, lot: 6 },
      { de: 420, a: 510, ombres: ['brute', 'cornu', 'givre', 'masque', 'grinche'], cadence: 500, lot: 7 },
      { de: 510, a: 99999, ombres: ['brute', 'grinche', 'givre'], cadence: 850, lot: 4 },
    ],
    majeures: [{ t: 120, id: 'ogre' }, { t: 200, id: 'colosse' }, { t: 280, id: 'ogre' }, { t: 350, id: 'ogre' }, { t: 420, id: 'colosse' }, { t: 470, id: 'ogre' }],
    boss: 'gardien_cristal', tempsBoss: 510, recompense: { cristal_reve: 2, larme_ombre: 4, eclat_runique: 3 }, musique: 'calme6',
    theme: {
      fond: '#0a1226', sol: 0x9cbdf0, mur: 0xaec8f5, bannieres: ['blue', 'yellow'], fontaine: 'blue',
      lumieres: [0x8fe3ff, 0xd8f6ff, 0x9fb8ff], brume: 0x6fb4ff, densiteBrume: 0.5,
      decors: [{ cadre: 'crate', poids: 3, bloque: true }, { cadre: 'flask_big_blue', poids: 3, lumiere: true }, { cadre: 'skull', poids: 2 }, { cadre: 'floor_stairs', poids: 1 }], colonnes: 1.5,
    },
  },
  {
    id: 'etoiles', nom: 'La Nef des étoiles', accroche: 'Le songe le plus haut : une nef ouverte sur le ciel, où règne la Reine des Ombres.',
    pierre: 'pierre_etoiles', difficulte: 4, taille: { l: 50, h: 34 },
    pv: 3.6, degats: 2, vitesse: 1.15, densite: 1.45, butin: 3.2,
    vagues: [
      { de: 0, a: 40, ombres: ['diablotin', 'grinche', 'lutin'], cadence: 1100, lot: 3 },
      { de: 40, a: 110, ombres: ['cornu', 'citrouille', 'grinche', 'tisseur'], cadence: 900, lot: 3 },
      { de: 110, a: 190, ombres: ['brute', 'masque', 'tisseur', 'citrouille'], cadence: 780, lot: 4 },
      { de: 190, a: 270, ombres: ['brute', 'cornu', 'givre', 'chaman', 'grinche'], cadence: 680, lot: 5 },
      { de: 270, a: 350, ombres: ['brute', 'cornu', 'givre', 'tisseur', 'grande_limace'], cadence: 600, lot: 6 },
      { de: 350, a: 450, ombres: ['brute', 'cornu', 'givre', 'masque', 'citrouille', 'tisseur'], cadence: 520, lot: 7 },
      { de: 450, a: 540, ombres: ['brute', 'cornu', 'givre', 'grinche', 'citrouille'], cadence: 460, lot: 8 },
      { de: 540, a: 99999, ombres: ['brute', 'cornu', 'grinche'], cadence: 800, lot: 5 },
    ],
    majeures: [{ t: 100, id: 'ogre' }, { t: 170, id: 'colosse' }, { t: 240, id: 'ogre' }, { t: 310, id: 'ogre' }, { t: 380, id: 'colosse' }, { t: 440, id: 'ogre' }, { t: 500, id: 'ogre' }],
    boss: 'reine_ombres', tempsBoss: 540, recompense: { cristal_reve: 3, larme_ombre: 6, eclat_runique: 4 }, musique: 'calme6',
    theme: {
      fond: '#07051a', sol: 0xd6c6a0, mur: 0xe6d8b6, bannieres: ['yellow', 'red'], fontaine: 'red',
      lumieres: [0xffd36b, 0xfff0c0, 0xffb3d9], brume: 0xffd36b, densiteBrume: 0.35,
      decors: [...DECORS_BASE, { cadre: 'flask_big_yellow', poids: 3, lumiere: true }], colonnes: 1.2,
    },
  },
  {
    id: 'insomnie', nom: 'Le Puits de l’insomnie', accroche: 'Le songe de ceux qui ne dorment plus. Rien n’y est doux : il faut un bâton runique pensé jusqu’au bout.',
    pierre: 'pierre_insomnie', difficulte: 5, taille: { l: 52, h: 36 },
    pv: 5, degats: 2.4, vitesse: 1.2, densite: 1.6, butin: 4.5,
    vagues: [
      { de: 0, a: 40, ombres: ['grinche', 'cornu', 'masque'], cadence: 1000, lot: 3 },
      { de: 40, a: 120, ombres: ['brute', 'citrouille', 'masque', 'tisseur'], cadence: 820, lot: 4 },
      { de: 120, a: 220, ombres: ['brute', 'givre', 'chaman', 'grande_limace', 'masque'], cadence: 700, lot: 5 },
      { de: 220, a: 320, ombres: ['brute', 'cornu', 'givre', 'tisseur', 'citrouille', 'masque'], cadence: 600, lot: 6 },
      { de: 320, a: 440, ombres: ['brute', 'cornu', 'givre', 'grinche', 'grande_limace', 'chaman'], cadence: 520, lot: 7 },
      { de: 440, a: 600, ombres: ['brute', 'cornu', 'givre', 'masque', 'citrouille', 'tisseur', 'grinche'], cadence: 450, lot: 8 },
      { de: 600, a: 99999, ombres: ['brute', 'cornu', 'grinche', 'masque'], cadence: 700, lot: 6 },
    ],
    majeures: [{ t: 90, id: 'colosse' }, { t: 150, id: 'ogre' }, { t: 210, id: 'ogre' }, { t: 270, id: 'colosse' }, { t: 330, id: 'ogre' },
      { t: 390, id: 'ogre' }, { t: 450, id: 'colosse' }, { t: 500, id: 'ogre' }, { t: 550, id: 'ogre' }],
    boss: 'insomnie', tempsBoss: 600, recompense: { cristal_reve: 4, larme_ombre: 8, eclat_runique: 6 }, musique: 'calme6',
    theme: {
      fond: '#05010d', sol: 0x8a7fb0, mur: 0x9a8cc4, bannieres: ['red'], fontaine: 'red',
      lumieres: [0xff6bd5, 0x8f6bff, 0xffffff], brume: 0x5a2a8f, densiteBrume: 0.7,
      decors: [...DECORS_BASE, { cadre: 'skull', poids: 6 }, { cadre: 'hole', poids: 2 }], colonnes: 1.4,
    },
  },
  {
    // Le Songe sans fond : ce gabarit sert à la carte du panneau ; chaque profondeur est générée (src/data/abysse.ts).
    id: 'sans_fond', nom: 'Le Songe sans fond', accroche: 'Sous le Puits, le rêve continue de descendre. Chaque profondeur est neuve, et toujours plus dure. Jusqu’où iras-tu ?',
    pierre: 'pierre_sans_fond', difficulte: 6, taille: { l: 48, h: 32 },
    pv: 3, degats: 1.8, vitesse: 1, densite: 1.2, butin: 3,
    vagues: [
      { de: 0, a: 40, ombres: ['grinche', 'lutin', 'diablotin'], cadence: 1100, lot: 2 },
      { de: 40, a: 76, ombres: ['grinche', 'brute', 'masque'], cadence: 900, lot: 3 },
      { de: 76, a: 99999, ombres: ['brute', 'grinche', 'masque'], cadence: 800, lot: 3 },
    ],
    majeures: [{ t: 50, id: 'ogre' }],
    boss: 'grand_cauchemar', tempsBoss: 76, recompense: { cristal_reve: 1, larme_ombre: 3, eclat_runique: 2 }, musique: 'calme6',
    theme: {
      fond: '#03010a', sol: 0x7a86b8, mur: 0x8a94c8, bannieres: ['blue'], fontaine: 'blue',
      lumieres: [0x7fe0ff, 0xb48cff, 0xffffff], brume: 0x3a4a8f, densiteBrume: 0.6,
      decors: [...DECORS_BASE, { cadre: 'skull', poids: 4 }, { cadre: 'hole', poids: 3 }], colonnes: 1.3,
    },
  },
];
/** Les Ombres de World of Solaria se mêlent aux vagues de chaque songe, de plus en plus coriaces. */
const MELANGE: Record<SongeId, string[][]> = {
  jardin: [['sol_petit_slime', 'sol_rat'], ['sol_petit_slime', 'sol_champignon'], ['sol_champignon', 'sol_slime_vert', 'sol_rat'], ['sol_slime_vert', 'sol_serpent_vert'], ['sol_serpent_vert', 'sol_slime'], ['sol_slime', 'sol_fantome']],
  brumes: [['sol_chauve_souris'], ['sol_fantome', 'sol_chauve_souris'], ['sol_fantome_vert', 'sol_zombie'], ['sol_squelette_bleu', 'sol_zombie'], ['sol_fantome_vert', 'sol_squelette_bleu']],
  abime: [['sol_chauve_givre', 'sol_champignon_bleu'], ['sol_slime_bleu', 'sol_champignon_bleu'], ['sol_orbe', 'sol_gobelin'], ['sol_zombie_bleu', 'sol_orbe'], ['sol_gobelin', 'sol_zombie_bleu']],
  insomnie: [['sol_fantome_mauve', 'sol_orbe_feu'], ['sol_champignon_feu', 'sol_serpent'], ['sol_orbe_feu', 'sol_zombie_bleu'], ['sol_slime_feu', 'sol_orbe'], ['sol_gobelin', 'sol_fantome_mauve', 'sol_orbe_feu']],
  sans_fond: [[]],
  etoiles: [['sol_fantome_mauve', 'sol_chauve_braise'], ['sol_champignon_mauve', 'sol_serpent'], ['sol_orbe_feu', 'sol_slime_feu'], ['sol_champignon_feu', 'sol_orbe_feu'], ['sol_slime_feu', 'sol_fantome_mauve']],
};
for (const s of SONGES) {
  s.vagues.forEach((v, i) => {
    const ajout = MELANGE[s.id][Math.min(i, MELANGE[s.id].length - 1)];
    for (const id of ajout) if (!v.ombres.includes(id)) v.ombres.push(id);
  });
}

export const SONGE: Record<SongeId, Songe> = Object.fromEntries(SONGES.map((s) => [s.id, s])) as Record<SongeId, Songe>;

/** Équipement des arcanes, fabriqué dans le Bourg (ressources de catégorie « arcane »). */
export interface Equipement {
  emplacement: Emplacement;
  pv?: number;           // PV en plus (ou en moins)
  vitesse?: number;      // % de vitesse en plus
  degats?: number;       // % de dégâts en plus
  recharge?: number;     // % de recharge en moins
  regen?: number;        // PV par seconde
  protection?: number;   // % de dégâts reçus en moins
  projectiles?: number;  // projectiles en plus (sorts en forme de projectile du bâton)
  rune?: string;         // grimoire : rune de songe offerte au début de chaque nuit
  // v1.3 : la garde-robe touche aussi le reste du profil.
  mana?: number;         // % de mana et de régénération du bâton
  zone?: number;         // % de taille des zones et explosions
  critique?: number;     // % de coups doubles
  esquive?: number;      // % d'esquive
  epines?: number;       // dégâts rendus au contact
  aimant?: number;       // % de portée de ramassage
  xp?: number;           // % de lumière (XP)
  poussiere?: number;    // % de poussière de songe au réveil
  chance?: number;       // % de butin
  soin?: number;         // % de soin des gouttes
  choix?: number;        // choix en plus à chaque niveau
  relances?: number;     // relances des choix
  elements?: Partial<Record<Element, number>>; // % de dégâts d'un élément
  secondeChance?: boolean;
}
export const EQUIPEMENTS: Record<string, Equipement> = {
  baton_novice: { emplacement: 'baton', degats: 15 },
  baton_cerisier: { emplacement: 'baton', degats: 30, recharge: 5 },
  baton_spectral: { emplacement: 'baton', degats: 45, recharge: 10 },
  baton_cristal: { emplacement: 'baton', degats: 70, recharge: 15, projectiles: 1 },
  baton_colibri: { emplacement: 'baton', degats: 20, recharge: 10 },
  baton_fou: { emplacement: 'baton', degats: 40 },
  baton_jumeau: { emplacement: 'baton', degats: 50, recharge: 5 },
  baton_lueur: { emplacement: 'baton', degats: 90, recharge: 20, projectiles: 1 },
  // v1.3 : bâtons rigolos et livres de sorts (leurs règles sont dans BATONS, src/data/runes.ts).
  baton_pain: { emplacement: 'baton', degats: 10, pv: 10 },
  baton_fourche: { emplacement: 'baton', degats: 25 },
  baton_flute: { emplacement: 'baton', degats: 30 },
  baton_houlette: { emplacement: 'baton', degats: 60, vitesse: 5 },
  baton_sucre: { emplacement: 'baton', degats: 45 },
  baton_arc_en_ciel: { emplacement: 'baton', degats: 35 },
  baton_plumeau: { emplacement: 'baton', degats: 30, vitesse: 5 },
  livre_rafales: { emplacement: 'baton', degats: 40 },
  livre_hasard: { emplacement: 'baton', degats: 30, chance: 10 },
  livre_echos: { emplacement: 'baton', degats: 45 },
  livre_sang: { emplacement: 'baton', degats: 80, pv: 40 },
  // Chapeaux (v1.3)
  chapeau_pointu: { emplacement: 'chapeau', zone: 15, mana: 10 },
  bonnet_nuit: { emplacement: 'chapeau', xp: 25, vitesse: -5 },
  chapeau_paille: { emplacement: 'chapeau', aimant: 40, poussiere: 10 },
  couronne_fleurs: { emplacement: 'chapeau', regen: 0.4, soin: 30 },
  heaume_reveur: { emplacement: 'chapeau', protection: 12, pv: 20, vitesse: -6 },
  capuche_ombre: { emplacement: 'chapeau', esquive: 10, vitesse: 4 },
  couronne_songes: { emplacement: 'chapeau', critique: 10, chance: 15, relances: 1 },
  // Robes et tenues
  cape_voyageur: { emplacement: 'tenue', pv: 15 },
  robe_petales: { emplacement: 'tenue', pv: 30, vitesse: 8 },
  manteau_brume: { emplacement: 'tenue', pv: 50, vitesse: 12, regen: 0.3 },
  habit_etoile: { emplacement: 'tenue', pv: 80, vitesse: 15, protection: 15 },
  robe_braise: { emplacement: 'tenue', pv: 25, elements: { braise: 25 } },
  robe_givre: { emplacement: 'tenue', pv: 25, elements: { givre: 25 } },
  robe_orage: { emplacement: 'tenue', pv: 25, elements: { foudre: 25 } },
  robe_sylve: { emplacement: 'tenue', pv: 25, elements: { nature: 25 } },
  robe_lune: { emplacement: 'tenue', pv: 25, elements: { lumiere: 25 } },
  calecon_coeurs: { emplacement: 'tenue', pv: -20, vitesse: 25, esquive: 15 },
  armure_casseroles: { emplacement: 'tenue', pv: 40, protection: 25, vitesse: -15, epines: 3 },
  // Bottes
  bottes_vent: { emplacement: 'bottes', vitesse: 12 },
  bottes_sept_lieues: { emplacement: 'bottes', vitesse: 25, pv: -10 },
  chaussons_lapin: { emplacement: 'bottes', regen: 0.3, aimant: 25, vitesse: -5 },
  bottes_ombre: { emplacement: 'bottes', esquive: 8, vitesse: 6 },
  sabots_fer: { emplacement: 'bottes', epines: 6, protection: 6, vitesse: -8 },
  // Amulettes et anneaux
  talisman_trefle: { emplacement: 'amulette', chance: 20, poussiere: 10 },
  anneau_mana: { emplacement: 'amulette', mana: 20 },
  collier_crocs: { emplacement: 'amulette', epines: 6, critique: 4 },
  pendentif_phenix: { emplacement: 'amulette', secondeChance: true },
  oeil_lynx: { emplacement: 'amulette', critique: 12 },
  anneau_possibles: { emplacement: 'amulette', choix: 1 },
  // Grimoires (une rune de songe offerte chaque nuit)
  grimoire_orbes: { emplacement: 'grimoire', rune: 'rune_orbe' },
  grimoire_petales: { emplacement: 'grimoire', rune: 'rune_petale' },
  grimoire_brumes: { emplacement: 'grimoire', rune: 'rune_brume' },
  grimoire_lucioles: { emplacement: 'grimoire', rune: 'rune_luciole' },
  grimoire_cristaux: { emplacement: 'grimoire', rune: 'rune_cristal' },
  grimoire_etoiles: { emplacement: 'grimoire', rune: 'rune_etoile' },
};

/** Ce que les Songes apprennent : des pages de savoir, gagnées par des exploits. Certaines débloquent des recettes. */
export type ConditionSavoir =
  | { type: 'songes'; n: number }         // songes terminés
  | { type: 'temps'; s: number }          // survivre s secondes dans un même songe
  | { type: 'niveau'; n: number }         // atteindre ce niveau dans un songe
  | { type: 'ombres'; n: number }         // Ombres dissipées au total
  | { type: 'majeure' }                   // dissiper une Ombre majeure
  | { type: 'boss'; songe: SongeId }      // vaincre le boss de ce songe
  | { type: 'sorts'; n: number }          // avoir n runes de sort dans son bâton pendant un songe
  | { type: 'intact'; s: number };        // tenir s secondes sans être touché
export interface Savoir { id: string; titre: string; texte: string; condition: ConditionSavoir; indice: string }
export const SAVOIRS: Savoir[] = [
  { id: 'eveil', titre: 'Le premier éveil', indice: 'Termine un premier songe.', condition: { type: 'songes', n: 1 },
    texte: 'Quand la Lueur s’est éteinte, les rêves du Bourg sont restés sans veilleur. Les Ombres y sont nées : de vieilles peurs qui ont pris forme. Chaque Ombre dissipée redevient poussière de lumière.' },
  { id: 'tenir', titre: 'Tenir jusqu’à l’aube', indice: 'Survis cinq minutes dans un même songe.', condition: { type: 'temps', s: 300 },
    texte: 'Les tisserandes d’autrefois cousaient des pétales dans leurs robes pour veiller plus longtemps. La recette de la Robe de pétales te revient.' },
  { id: 'larme', titre: 'Ce que pleure une Ombre', indice: 'Dissipe une Ombre majeure.', condition: { type: 'majeure' },
    texte: 'Une Ombre majeure ne meurt pas : elle pleure, et sa larme garde un peu de nuit. Taillé dans le bois des Brumes, un bâton peut la porter. Tu sais maintenant fabriquer le Bâton spectral.' },
  { id: 'sans_egratignure', titre: 'Pas de loup', indice: 'Tiens trois minutes sans être touché.', condition: { type: 'intact', s: 180 },
    texte: 'Les lucioles ne suivent que ceux qui marchent sans bruit. Tu peux écrire le Grimoire des lucioles.' },
  { id: 'cinq_cents', titre: 'Le compte des nuits', indice: 'Dissipe 500 Ombres en tout.', condition: { type: 'ombres', n: 500 },
    texte: 'À force de les dissiper, tu reconnais leur tissu : de la brume serrée, comme un manteau. Tu sais coudre le Manteau de brume.' },
  { id: 'niveau_quinze', titre: 'L’esprit clair', indice: 'Atteins le niveau 15 dans un songe.', condition: { type: 'niveau', n: 15 },
    texte: 'Un esprit clair voit le cristal sous la pierre. Tu peux écrire le Grimoire des cristaux.' },
  { id: 'quatre_sorts', titre: 'Les quatre lumières', indice: 'Aie quatre runes de sort dans ton bâton pendant un songe.', condition: { type: 'sorts', n: 4 },
    texte: 'Une lanterne qui brûle de plusieurs lumières à la fois éloigne les mauvais rêves du Bourg. Tu sais fabriquer la Lanterne onirique.' },
  { id: 'grand_cauchemar', titre: 'Le Grand Cauchemar', indice: 'Vaincs le Grand Cauchemar.', condition: { type: 'boss', songe: 'jardin' },
    texte: 'Le plus vieux des cauchemars s’est dissipé en un cristal clair comme un matin. Avec lui, tu peux écrire le Grimoire des étoiles et tailler le Bâton de cristal. Et sous la stèle, une autre pierre attend : celle des brumes.' },
  { id: 'dormeur', titre: 'Le Dormeur pâle', indice: 'Vaincs le Dormeur pâle, dans la Crypte des brumes.', condition: { type: 'boss', songe: 'brumes' },
    texte: 'Le Dormeur s’est réveillé en souriant. Dans sa main, une pierre froide comme le fond d’une mine : la Pierre d’abîme. Et dans son œil, un reflet d’étoiles : de quoi polir un Miroir des étoiles.' },
  { id: 'gardien', titre: 'Le chant des cristaux', indice: 'Vaincs le Gardien de cristal, dans les Grottes de cristal.', condition: { type: 'boss', songe: 'abime' },
    texte: 'Le Gardien s’est tu, et les cristaux chantent pour toi. Ils donnent l’air d’une dernière pierre, la plus haute : la Pierre étoilée.' },
  { id: 'reine', titre: 'La Reine des Ombres', indice: 'Vaincs la Reine des Ombres, dans la Nef des étoiles.', condition: { type: 'boss', songe: 'etoiles' },
    texte: 'La Reine n’était qu’une petite peur qui avait grandi toute seule, très longtemps. Elle s’est endormie dans ta lumière. Les Songes du Bourg n’ont plus de reine : ils ont un veilleur.' },
  { id: 'deux_mille', titre: 'Veilleur des rêves', indice: 'Dissipe 2 000 Ombres en tout.', condition: { type: 'ombres', n: 2000 },
    texte: 'Les rêveurs du Bourg dorment mieux depuis que tu veilles. Pour les veilleurs, on cousait jadis l’Habit étoilé.' },
  { id: 'insomnie', titre: 'Celle qui ne dort jamais', indice: 'Vaincs l’Insomnie, au fond du Puits de l’insomnie.', condition: { type: 'boss', songe: 'insomnie' },
    texte: 'L’Insomnie s’est enfin couchée. Dans le silence, tu entends les runes chanter entre elles : elles se répondent, se portent, se multiplient. Le Bâton de lueur peut naître.' },
  { id: 'sans_fond', titre: 'Le fond n’a pas de fond', indice: 'Vaincs un gardien du Songe sans fond.', condition: { type: 'boss', songe: 'sans_fond' },
    texte: 'Le gardien s’efface, et sous lui la nuit continue. Le Puits ne finit pas : il répond. Chaque Écho que tu remontes le fait chanter un peu plus fort.' },
  { id: 'runes', titre: 'La grammaire des runes', indice: 'Survis dix minutes dans un même songe.', condition: { type: 'temps', s: 600 },
    texte: 'Une rune seule est un mot. Plusieurs runes à la suite sont une phrase : la modification parle au sort qui la suit, le déclencheur fait naître un sort d’un autre. Tu sais tailler le Bâton jumeau.' },
  { id: 'dix_songes', titre: 'Dix nuits', indice: 'Termine dix songes.', condition: { type: 'songes', n: 10 },
    texte: 'Dix nuits passées dans les Songes. Mira dit que les rêves ont la couleur de ceux qui les traversent : les tiens sont dorés.' },
];
export const SAVOIR: Record<string, Savoir> = Object.fromEntries(SAVOIRS.map((s) => [s.id, s]));

/** Ce que rapporte un songe, en plus des ramassages. */
export const POUSSIERE_PAR_MINUTE = 3;
export const POUSSIERE_VICTOIRE = 25;
export const OMBRES_PAR_XP_ARCANES = 8; // 1 XP d'arcanes dans le Bourg toutes les 8 Ombres dissipées
