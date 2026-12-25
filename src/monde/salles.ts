// Les salles des Songes (v1.5) : chaque songe est une île de rêve qui flotte dans le vide étoilé.
// Le sol est un autotile Sprout Lands (bords arrondis et petite falaise), posé sur une falaise de roche,
// avec des îlots qui dérivent autour. Chaque salle a sa recette (RECETTES) et sa structure :
// étangs et allées du Jardin, cimetière et crypte des Brumes, bassins et cristaux des Grottes,
// nef pavée et colonnades des Étoiles, gouffres et horloges du Puits.
// Le jeu reste dans le rectangle de la zone (Songe.zone) : l'île le couvre tout entier et déborde autour.
import Phaser from 'phaser';
import type { SalleId } from '../data/songes.ts';
import type { SpriteDef } from '../data/types.ts';
import { TUILE as T, ajouterCadre, nomCadre } from './commun.ts';
import { textureColonne, textureGrappe, textureStalagmite, texturePierrePlate, texturesTapis } from './pixels.ts';

export interface Obstacle { x: number; y: number; r: number }

/** Ce que la salle demande au songe. */
export interface HoteSalle {
  scene: Phaser.Scene;
  W: number; H: number;                // la zone de jeu, en tuiles
  alea: Phaser.Math.RandomDataGenerator;
  obstacles: Obstacle[];               // la salle y ajoute ses arbres, colonnes, étangs…
  depart: { x: number; y: number };    // où le lapin apparaît : gardé dégagé
  lumieres: number[];                  // couleurs des lueurs du songe
  nuit: number;                        // 0 à 1 : plus sombre (profondeurs du Songe sans fond)
}

// ─── Les décors ────────────────────────────────────────────────────────
const P = (cle: string, x: number, y: number, l: number, h: number): SpriteDef => ({ cle, frame: -1, largeur: 1, hauteur: 1, px: [x, y, l, h] });
/** r : rayon d'obstacle à la base (px), sans r on passe à travers ; base : largeur pleine (haies) ;
 *  lueur : couleur d'un halo ; brut : garde ses couleurs la nuit (lampes, cristaux, flammes) ; plat : posé au sol. */
interface Prop { s: SpriteDef; r?: number; base?: number; lueur?: number; taille?: number; brut?: boolean; plat?: boolean }
const PROPS: Record<string, Prop> = {
  // Jardin (Sprout Lands, World of Solaria, Plaine astrale)
  grand_arbre: { s: P('arbres', 97, 0, 44, 48), r: 10 },
  arbre_rond: { s: P('arbres', 68, 16, 24, 31), r: 7 },
  arbre_haut: { s: P('arbres', 49, 17, 14, 29), r: 6 },
  arbuste_1: { s: P('arbres', 18, 16, 12, 15), r: 5 },
  arbuste_2: { s: P('arbres', 34, 16, 12, 15), r: 5 },
  arbuste_3: { s: P('arbres', 18, 32, 12, 16), r: 5 },
  arbuste_4: { s: P('arbres', 33, 32, 14, 15), r: 5 },
  buisson_1: { s: P('arbres', 145, 19, 13, 12), r: 6 },
  buisson_2: { s: P('arbres', 144, 32, 16, 16), r: 7 },
  haie_1: { s: P('arbres', 162, 20, 30, 12), r: 6, base: 26 },
  haie_2: { s: P('arbres', 160, 32, 32, 16), r: 7, base: 28 },
  fruitier_rouge: { s: P('arbres', 4, 80, 24, 31), r: 7 },
  fruitier_orange: { s: P('arbres', 36, 80, 24, 31), r: 7 },
  fruitier_poire: { s: P('arbres', 68, 80, 24, 31), r: 7 },
  fruitier_coeur: { s: P('arbres', 100, 80, 24, 31), r: 7 },
  baies_rouges: { s: P('arbres', 128, 64, 16, 16), r: 6 },
  baies_mauves: { s: P('arbres', 144, 64, 16, 16), r: 6 },
  baies_bleues: { s: P('arbres', 160, 64, 16, 16), r: 6 },
  souche_1: { s: P('arbres', 19, 116, 10, 10), plat: true },
  souche_2: { s: P('arbres', 38, 115, 10, 12), plat: true },
  grosse_souche: { s: P('arbres', 66, 112, 26, 16), r: 8, base: 20 },
  tronc: { s: P('arbres', 116, 113, 23, 14), plat: true },
  tronc_champi: { s: P('arbres', 148, 113, 23, 14), plat: true },
  arbre_fin: { s: P('biome_bourg', 1, 0, 14, 29), r: 5 },
  arbre_moyen: { s: P('biome_bourg', 20, 1, 24, 31), r: 7 },
  arbre_coeurs: { s: P('biome_bourg', 52, 1, 24, 31), r: 7 },
  champis_rouges: { s: P('biome_bourg', 82, 2, 13, 13), plat: true },
  champi_rouge: { s: P('biome_bourg', 100, 4, 10, 11), plat: true },
  champi_mauve: { s: P('biome_bourg', 115, 3, 7, 8), plat: true },
  champis_mauves: { s: P('biome_bourg', 129, 3, 14, 12), plat: true },
  herbe_1: { s: P('biome_bourg', 84, 23, 8, 5), plat: true },
  herbe_2: { s: P('biome_bourg', 97, 18, 13, 12), plat: true },
  caillou: { s: P('biome_bourg', 114, 18, 10, 8), plat: true },
  rocher_gris: { s: P('biome_bourg', 128, 18, 16, 12), r: 6 },
  fleur_jaune: { s: P('biome_bourg', 99, 39, 9, 6), plat: true },
  fleurs_jaunes: { s: P('biome_bourg', 114, 37, 11, 9), plat: true },
  fleur_rose: { s: P('biome_bourg', 99, 54, 9, 6), plat: true },
  fleurs_roses: { s: P('biome_bourg', 114, 52, 11, 9), plat: true },
  tournesol: { s: P('biome_bourg', 129, 34, 14, 29), r: 4 },
  buisson_baies: { s: P('biome_bourg', 0, 48, 16, 16), r: 7 },
  buisson_vert: { s: P('biome_bourg', 16, 48, 16, 16), r: 7 },
  haie_longue: { s: P('biome_bourg', 2, 68, 30, 12), r: 6, base: 26 },
  gros_rocher: { s: P('biome_bourg', 80, 67, 16, 12), r: 7 },
  petit_rocher: { s: P('biome_bourg', 99, 68, 10, 8), plat: true },
  nenuphar_1: { s: P('biome_bourg', 112, 68, 13, 9), plat: true },
  nenuphar_2: { s: P('biome_bourg', 128, 64, 16, 15), plat: true },
  cerisier_geant: { s: P('biome_cerisiers', 116, 0, 40, 48), r: 10 },
  cerisier: { s: P('biome_cerisiers', 84, 16, 24, 31), r: 7 },
  cerisier_fin: { s: P('biome_cerisiers', 65, 18, 14, 29), r: 5 },
  buisson_rose_1: { s: P('biome_cerisiers', 65, 67, 13, 12), r: 6 },
  buisson_rose_2: { s: P('biome_cerisiers', 80, 64, 16, 16), r: 7 },
  buisson_fleuri: { s: P('biome_cerisiers', 32, 64, 16, 16), r: 7 },
  herbe_3: { s: P('biome_cerisiers', 33, 5, 14, 10), plat: true },
  herbe_4: { s: P('biome_cerisiers', 48, 2, 16, 13), plat: true },
  sapin_nuit: { s: P('astral_decors', 7, 1, 35, 46), r: 9 },
  petit_sapin_nuit: { s: P('astral_decors', 0, 54, 16, 25), r: 6 },
  lampe_courbe: { s: P('astral_decors', 146, 81, 13, 14), r: 4, lueur: 0xffe7a0, taille: 60, brut: true },
  arbre_etoile: { s: P('astral_decors', 197, 10, 39, 53), r: 10, lueur: 0xfff0a0, taille: 90, brut: true },
  puits_vieux: { s: P('solaria_ext_obj1', 225, 1, 30, 30), r: 13 },
  lampadaire: { s: P('solaria_ext_obj1', 67, 35, 10, 28), r: 4, lueur: 0xffd98a, taille: 84, brut: true },
  // Brumes
  arbre_mort: { s: P('brumes_arbres', 146, 13, 29, 35), r: 6 },
  vieil_arbre: { s: P('brumes_arbres', 187, 12, 32, 52), r: 8 },
  erable: { s: P('brumes_arbres', 2, 0, 44, 48), r: 9 },
  jeune_erable: { s: P('brumes_arbres', 4, 61, 24, 34), r: 7 },
  souche_morte: { s: P('brumes_arbres', 102, 48, 18, 15), r: 6 },
  tronc_mousse: { s: P('brumes_arbres', 129, 72, 46, 24), r: 8, base: 40 },
  feuilles: { s: P('brumes_arbres', 209, 65, 31, 13), plat: true },
  stele_1: { s: P('steles', 0, 2, 16, 13), r: 6 },
  stele_2: { s: P('steles', 16, 0, 16, 15), r: 6 },
  stele_3: { s: P('steles', 32, 2, 16, 13), r: 6 },
  stele_croix: { s: P('steles', 51, 1, 10, 14), r: 5 },
  stele_4: { s: P('steles', 64, 2, 16, 13), r: 6 },
  stele_haute_1: { s: P('steles', 80, 9, 16, 22), r: 6 },
  stele_haute_2: { s: P('steles', 96, 11, 16, 20), r: 6 },
  stele_haute_3: { s: P('steles', 112, 13, 16, 18), r: 6 },
  stele_brisee: { s: P('steles', 64, 18, 16, 13), r: 6 },
  croix_bois: { s: P('steles', 131, 1, 10, 14), r: 4 },
  tertre: { s: P('steles', 1, 65, 14, 15), plat: true },
  tertre_fleuri: { s: P('steles', 49, 64, 14, 16), plat: true },
  tertre_mauve: { s: P('steles', 64, 64, 16, 16), plat: true },
  trou_tombe: { s: P('steles', 115, 67, 10, 9), plat: true },
  toile_grande: { s: P('toiles', 2, 6, 43, 35), plat: true },
  toile_petite: { s: P('toiles', 50, 9, 28, 21), plat: true },
  ossements: { s: P('toiles', 80, 20, 16, 11), plat: true },
  cocon: { s: P('toiles', 54, 37, 20, 23), r: 6 },
  bougie_1: { s: P('bougies', 5, 6, 5, 5), lueur: 0xffc46b, taille: 34, brut: true, plat: true },
  bougie_2: { s: P('bougies', 20, 5, 7, 7), lueur: 0xffc46b, taille: 40, brut: true, plat: true },
  bougie_3: { s: P('bougies', 33, 5, 14, 7), lueur: 0xffc46b, taille: 48, brut: true, plat: true },
  tombe_sol_1: { s: P('solaria_ext_obj1', 1, 240, 14, 16), r: 6 },
  tombe_sol_2: { s: P('solaria_ext_obj1', 17, 241, 14, 15), r: 6 },
  tombe_sol_3: { s: P('solaria_ext_obj1', 32, 240, 16, 16), r: 6 },
  tombe_haute_1: { s: P('solaria_ext_obj1', 48, 234, 16, 22), r: 6 },
  tombe_haute_2: { s: P('solaria_ext_obj1', 65, 232, 14, 24), r: 6 },
  tombe_cassee: { s: P('solaria_ext_obj1', 17, 227, 14, 13), r: 5 },
  citrouille: { s: P('solaria_ext_obj1', 33, 162, 14, 13), r: 5, lueur: 0xff9a3c, taille: 46, brut: true },
  arche: { s: P('arche', 1, 3, 30, 20), plat: false },
  champi_crane: { s: P('bois_champignons', 1, 64, 15, 15), plat: true },
  arbre_nu: { s: P('solaria_ext_obj2', 132, 2, 25, 30), r: 5 },
  // Grottes de cristal
  cristal_mauve: { s: P('rochers', 49, 52, 15, 11), r: 6, lueur: 0xc79bff, taille: 44, brut: true },
  cristal_bleu: { s: P('toundra_roches', 33, 4, 15, 11), r: 6, lueur: 0x8fe3ff, taille: 44, brut: true },
  cristal_astral: { s: P('astral_objets', 1, 4, 15, 11), r: 6, lueur: 0xb48cff, taille: 44, brut: true },
  gemmes_bleues: { s: P('rochers', 16, 51, 16, 12), r: 6, lueur: 0x7fd0ff, taille: 34, brut: true },
  gemmes_vertes: { s: P('rochers', 32, 51, 16, 12), r: 6, lueur: 0x9fffb0, taille: 34, brut: true },
  gemmes_rouges: { s: P('rochers', 0, 50, 16, 13), r: 6, lueur: 0xff8fb0, taille: 34, brut: true },
  filon_or: { s: P('rochers', 49, 34, 14, 13), r: 6, lueur: 0xffe08a, taille: 34, brut: true },
  champi_lueur: { s: P('astral_objets', 65, 0, 14, 16), r: 4, lueur: 0x7fe0ff, taille: 52, brut: true },
  roche_glace: { s: P('toundra_roches', 16, 3, 16, 12), r: 7 },
  roche_neige: { s: P('toundra_roches', 0, 3, 16, 12), r: 7 },
  roche_givre: { s: P('toundra_roches', 48, 3, 16, 12), r: 7 },
  roche_grise: { s: P('rochers', 0, 3, 16, 12), r: 7 },
  roche_plate: { s: P('rochers', 0, 19, 16, 12), r: 7 },
  roche_brune: { s: P('rochers', 32, 16, 16, 15), r: 7 },
  roche_astrale: { s: P('astral_objets', 17, 4, 14, 11), r: 6 },
  roche_etoilee: { s: P('astral_objets', 32, 3, 16, 12), r: 7 },
  roche_sombre: { s: P('astral_objets', 49, 4, 14, 11), r: 6 },
  // Puits de l'insomnie
  horloge: { s: P('solaria_int_obj2', 129, 33, 14, 31), r: 6 },
  pendule: { s: P('solaria_int_obj2', 224, 162, 16, 18), plat: true },
  chandelier: { s: P('solaria_int_obj2', 241, 97, 14, 15), r: 4, lueur: 0xff8fd8, taille: 54, brut: true },
  crane: { s: P('solaria_int_obj2', 162, 18, 11, 13), plat: true },
  os: { s: P('solaria_int_obj2', 162, 7, 12, 8), plat: true },
};

// ─── Les recettes ──────────────────────────────────────────────────────
type Tirage = [string, number][];
interface Recette {
  sol: string;               // planche Sprout Lands du sol (autotile)
  teinteSol: number;
  fleurs: number;            // part des tuiles de remplissage à touffes et fleurs (0 à 1)
  falaise: 'roche' | 'lierre' | 'briques';
  teinteFalaise: number;
  teinte: number;            // la nuit sur les décors
  bord: Tirage;              // décors du pourtour de l'île (hors de la zone de jeu)
  obstacles: Tirage;         // obstacles semés dans la salle
  nbObstacles: number;       // par 100 tuiles
  petits: Tirage;            // petits décors qu'on traverse
  nbPetits: number;          // par 100 tuiles
  lucioles: number[];        // couleurs des lucioles
  eau: number;               // teinte des étangs et bassins
}
const RECETTES: Record<SalleId, Recette> = {
  jardin: {
    sol: 'sol_cerisiers', teinteSol: 0x7393d0, fleurs: 0.3, falaise: 'lierre', teinteFalaise: 0x857aae, teinte: 0x9cabee,
    bord: [['arbre_rond', 4], ['arbre_moyen', 3], ['arbre_haut', 3], ['cerisier', 2], ['sapin_nuit', 2], ['petit_sapin_nuit', 2], ['buisson_2', 3], ['haie_2', 2], ['buisson_rose_2', 2], ['arbre_fin', 2], ['cerisier_fin', 1]],
    obstacles: [['arbre_rond', 3], ['arbre_coeurs', 2], ['fruitier_coeur', 2], ['fruitier_poire', 1], ['cerisier', 2], ['buisson_2', 3], ['buisson_baies', 2], ['buisson_fleuri', 2], ['baies_bleues', 1], ['baies_mauves', 1], ['gros_rocher', 1]],
    nbObstacles: 0.75,
    petits: [['fleurs_roses', 4], ['fleurs_jaunes', 3], ['fleur_rose', 3], ['fleur_jaune', 3], ['herbe_2', 5], ['herbe_3', 4], ['herbe_4', 3], ['champis_mauves', 2], ['champi_rouge', 1], ['souche_1', 1], ['tronc_champi', 1], ['caillou', 1]],
    nbPetits: 4, lucioles: [0xe8ff9a, 0xfff2a8, 0xc9ffb0], eau: 0x5f86d8,
  },
  crypte: {
    sol: 'sol_givre', teinteSol: 0x5b7569, fleurs: 0.15, falaise: 'roche', teinteFalaise: 0x5a6563, teinte: 0xa3b8ac,
    bord: [['arbre_mort', 4], ['vieil_arbre', 2], ['arbre_nu', 2], ['jeune_erable', 2], ['erable', 1], ['stele_haute_1', 2], ['stele_haute_2', 2], ['croix_bois', 2], ['souche_morte', 2], ['tombe_haute_1', 1], ['tombe_haute_2', 1]],
    obstacles: [['arbre_mort', 3], ['vieil_arbre', 1], ['arbre_nu', 1], ['jeune_erable', 1], ['souche_morte', 2], ['cocon', 1], ['tronc_mousse', 1]],
    nbObstacles: 0.3,
    petits: [['ossements', 3], ['feuilles', 2], ['champi_crane', 2], ['tertre', 2], ['tertre_fleuri', 1], ['tertre_mauve', 1], ['trou_tombe', 2], ['bougie_2', 1], ['bougie_3', 1], ['herbe_1', 3], ['caillou', 2], ['toile_petite', 1]],
    nbPetits: 3, lucioles: [0xbfffe0, 0xe8fff4, 0x9fd8c0], eau: 0x4f7f72,
  },
  cristal: {
    sol: 'sol_givre', teinteSol: 0x424b86, fleurs: 0.08, falaise: 'roche', teinteFalaise: 0x363d6e, teinte: 0x8394d0,
    bord: [['roche_grise', 3], ['roche_plate', 2], ['roche_glace', 3], ['roche_givre', 2], ['roche_neige', 1], ['roche_etoilee', 1]],
    obstacles: [['roche_grise', 2], ['roche_glace', 2], ['roche_givre', 1], ['roche_brune', 1], ['roche_etoilee', 1], ['roche_sombre', 1]],
    nbObstacles: 0.2,
    petits: [['caillou', 4], ['petit_rocher', 3], ['champi_lueur', 1], ['cristal_bleu', 1], ['cristal_mauve', 1], ['gemmes_bleues', 1]],
    nbPetits: 1.6, lucioles: [0x8fe3ff, 0xd8f6ff, 0xb48cff], eau: 0x2f8ad6,
  },
  nef: {
    sol: 'sol_astral', teinteSol: 0xa79fd8, fleurs: 0.25, falaise: 'briques', teinteFalaise: 0xc2ad84, teinte: 0xe2d8f0,
    bord: [['petit_sapin_nuit', 2], ['roche_etoilee', 2], ['cristal_astral', 1], ['lampe_courbe', 1], ['sapin_nuit', 1]],
    obstacles: [], nbObstacles: 0,
    petits: [['herbe_3', 2], ['fleur_jaune', 1]],
    nbPetits: 0.4, lucioles: [0xffd36b, 0xfff0c0, 0xffb3d9], eau: 0x8f7fe0,
  },
  puits: {
    sol: 'sol_givre', teinteSol: 0x3f3560, fleurs: 0.06, falaise: 'briques', teinteFalaise: 0x31284d, teinte: 0x8576b8,
    bord: [['roche_sombre', 3], ['roche_astrale', 2], ['horloge', 2], ['cristal_astral', 1]],
    obstacles: [['horloge', 3], ['roche_sombre', 1], ['roche_astrale', 1], ['chandelier', 1]],
    nbObstacles: 0.3,
    petits: [['pendule', 3], ['crane', 2], ['os', 2], ['caillou', 2], ['champi_mauve', 1]],
    nbPetits: 1.4, lucioles: [0xff6bd5, 0x8f6bff, 0xffffff], eau: 0x8f6bff,
  },
};
/** Couleurs des grappes de cristaux des Grottes. */
const CRISTAUX = [0x6fe8ff, 0x6fe8ff, 0xb48cff, 0xb48cff, 0xff8fd0, 0x8fffc0, 0xffd36b];

// ─── L'autotile Sprout Lands (11 colonnes, version falaise ; voir carte.ts) ──
const TS = { HG: 0, H: 1, HD: 2, G: 11, C: 12, D: 13, BG: 22, B: 23, BD: 24, V_HAUT: 3, V_MIL: 14, V_BAS: 25, H_GAU: 33, H_MIL: 34, H_DRO: 35, SEUL: 36, COIN_SE: 16, COIN_SO: 17, COIN_NE: 27, COIN_NO: 28 };
const REMPLI_SIMPLE = [143, 144, 154, 155, 165, 166, 176, 177, 187, 188, 198, 199];
const REMPLI_TOUFFES = [147, 148, 158, 159, 169, 170, 180, 181];
const REMPLI_FLEURS = [151, 152, 162, 163, 195, 196, 217, 218];
/** Faces de falaise dans murs_ruines.png (12 colonnes). */
const FACES = { roche: [192, 193, 194], lierre: [228, 229, 230, 231, 193], briques: [73, 73, 73, 109, 110] };
/** Sol de terre battue de murs_ruines.png : surtout uni, parfois des cailloux ou des os. */
const TERRE = [16, 17, 18, 19, 16, 17, 18, 19, 16, 17, 18, 19, 15, 20, 12, 13, 14, 1, 2, 6, 7];
const MARGE = 6; // tuiles d'île possibles autour de la zone

type Est = (x: number, y: number) => boolean;
interface Dallage { cases: Map<number, [string, string]>; teinte: number; profondeur: number }

// ─── La construction ───────────────────────────────────────────────────
export function construireSalle(h: HoteSalle, salle: SalleId) {
  new Batisseur(h, salle).batir();
}

class Batisseur {
  private readonly sc: Phaser.Scene;
  private readonly r: Recette;
  private readonly W: number;
  private readonly H: number;
  private readonly GW: number;
  private readonly GH: number;
  /** 1 = sol ; 2 = trou réservé (étang, gouffre) que le lissage ne comble pas. */
  private readonly grille: Uint8Array;
  /** Places prises (décors et obstacles), en px : on n'empile pas. */
  private readonly prises: { x: number; y: number; r: number }[] = [];
  private readonly trous: { cx: number; cy: number; rx: number; ry: number; eau: boolean }[] = [];
  private readonly dallages: Dallage[] = [];
  /** Cases de l'allée du Jardin : un chemin de pierres plates qu'on garde libre d'obstacles. */
  private readonly allee = new Set<number>();
  private readonly teinteNuit: number;
  /** Combien de fois la salle est plus grande que celles d'avant (44 × 30) : les décors suivent. */
  private readonly ampleur: number;

  constructor(private readonly h: HoteSalle, private readonly salle: SalleId) {
    this.sc = h.scene;
    this.r = RECETTES[salle];
    this.W = h.W; this.H = h.H;
    this.GW = h.W + 2 * MARGE; this.GH = h.H + 2 * MARGE;
    this.grille = new Uint8Array(this.GW * this.GH);
    this.teinteNuit = assombrir(this.r.teinte, h.nuit);
    this.ampleur = Math.max(1, h.W * h.H / 1400);
  }
  private fois(n: number) { return Math.round(n * this.ampleur); }

  private i(x: number, y: number) { return (y + MARGE) * this.GW + (x + MARGE); }
  private dans(x: number, y: number) { return x >= -MARGE && y >= -MARGE && x < this.W + MARGE && y < this.H + MARGE; }
  /** Une case de sol (île). */
  private readonly est: Est = (x, y) => this.dans(x, y) && this.grille[this.i(x, y)] === 1;
  private hasard() { return this.h.alea.frac(); }
  private entre(a: number, b: number) { return this.h.alea.realInRange(a, b); }
  private parmi<V>(v: V[]): V { return v[Math.floor(this.hasard() * v.length)]; }
  private tirer(t: Tirage): string {
    let v = this.hasard() * t.reduce((s, [, p]) => s + p, 0);
    for (const [n, p] of t) { v -= p; if (v <= 0) return n; }
    return t[0][0];
  }

  batir() {
    this.forme();
    this.structure();       // allée, étangs, crypte, nef, gouffres…
    this.lisser();
    this.peindreSol();
    this.peindreFalaise();
    this.eaux();
    this.taches();
    this.structureDecors(); // ce que la structure pose une fois le sol peint
    this.pourtour();
    this.semer();
    this.ilots();
    this.ambiance();
  }

  // ─── 1. La forme de l'île ───────────────────────────────────────────
  private forme() {
    const { W, H } = this;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) this.grille[this.i(x, y)] = 1;
    // Des renflements tout autour : la zone reste un rectangle, l'île non.
    const nb = Math.round((W + H) / 5);
    for (let n = 0; n < nb; n++) {
      const cote = n % 4;
      const rx = this.entre(2.5, 6), ry = this.entre(1.8, 3.6);
      let cx: number, cy: number, ex: number, ey: number;
      if (cote < 2) { cx = this.entre(-1, W + 1); cy = cote === 0 ? this.entre(-1.5, 0.5) : this.entre(H - 0.5, H + 1.5); ex = rx; ey = ry; }
      else { cy = this.entre(-1, H + 1); cx = cote === 2 ? this.entre(-1.5, 0.5) : this.entre(W - 0.5, W + 1.5); ex = ry; ey = rx; }
      for (let y = Math.floor(cy - ey) - 1; y <= cy + ey + 1; y++) for (let x = Math.floor(cx - ex) - 1; x <= cx + ex + 1; x++) {
        if (x < -MARGE + 2 || y < -MARGE + 2 || x >= W + MARGE - 2 || y >= H + MARGE - 3) continue;
        if (((x + 0.5 - cx) / ex) ** 2 + ((y + 0.5 - cy) / ey) ** 2 <= 1) this.grille[this.i(x, y)] = 1;
      }
    }
  }

  /** Creuse un trou elliptique (étang, bassin, gouffre) loin du départ, des autres trous et de l'allée. */
  private creuser(rx: number, ry: number, eau: boolean, essais = 40): boolean {
    const { W, H } = this;
    for (let k = 0; k < essais; k++) {
      const cx = this.entre(rx + 3, W - rx - 3), cy = this.entre(ry + 3, H - ry - 3);
      const dx = (cx - this.h.depart.x / T) / (rx + 6), dy = (cy - this.h.depart.y / T) / (ry + 5);
      if (dx * dx + dy * dy < 1) continue;
      if (this.trous.some((t) => Math.abs(t.cx - cx) < t.rx + rx + 4 && Math.abs(t.cy - cy) < t.ry + ry + 4)) continue;
      let gene = false;
      for (let y = Math.floor(cy - ry) - 2; y <= cy + ry + 2 && !gene; y++) for (let x = Math.floor(cx - rx) - 2; x <= cx + rx + 2; x++) if (this.allee.has(this.i(x, y))) { gene = true; break; }
      if (gene) continue;
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.grille[this.i(x, y)] = 2;
      }
      this.trous.push({ cx, cy, rx, ry, eau });
      // Obstacles : des cercles le long du grand axe, un peu en retrait du bord.
      const large = rx >= ry, petit = Math.min(rx, ry), longueur = Math.abs(rx - ry);
      const n = Math.max(1, Math.ceil(longueur / (petit * 0.7)) + 1);
      for (let j = 0; j < n; j++) {
        const t = n === 1 ? 0 : -longueur + (2 * longueur * j) / (n - 1);
        this.h.obstacles.push({ x: (large ? cx + t : cx) * T, y: (large ? cy : cy + t) * T, r: petit * T * 0.82 });
      }
      this.prises.push({ x: cx * T, y: cy * T, r: Math.max(rx, ry) * T + 6 });
      return true;
    }
    return false;
  }

  /** Lissage : pas de case isolée ni de diagonale que l'autotile ne sait pas dessiner. */
  private lisser() {
    const g = this.grille;
    const terre = this.est;
    for (let pass = 0; pass < 8; pass++) {
      let change = false;
      for (let y = -MARGE + 1; y < this.H + MARGE - 1; y++) for (let x = -MARGE + 1; x < this.W + MARGE - 1; x++) {
        const k = this.i(x, y);
        const n = +terre(x, y - 1) + +terre(x, y + 1) + +terre(x - 1, y) + +terre(x + 1, y);
        const coeur = x >= 0 && y >= 0 && x < this.W && y < this.H;
        if (g[k] === 1 && n < 2 && !coeur) { g[k] = 0; change = true; }
        else if (g[k] === 0 && n >= 3) { g[k] = 1; change = true; }
        else if (g[k] === 2 && n >= 3 && !terre(x, y - 1) === false && !terre(x, y + 1) === false) { g[k] = 1; change = true; }
        if (terre(x, y) && terre(x + 1, y + 1) && !terre(x + 1, y) && !terre(x, y + 1)) { g[this.i(x + 1, y)] = 1; change = true; }
        if (terre(x + 1, y) && terre(x, y + 1) && !terre(x, y) && !terre(x + 1, y + 1)) { g[k] = 1; change = true; }
      }
      if (!change) break;
    }
  }

  // ─── 2. Le sol ──────────────────────────────────────────────────────
  private cadre(cle: string, n: number, colonnes: number) {
    const tex = this.sc.textures.get(cle);
    const nom = `t${n}`;
    if (!tex.has(nom)) tex.add(nom, 0, (n % colonnes) * T, Math.floor(n / colonnes) * T, T, T);
    return nom;
  }

  /** La tuile Sprout Lands d'une case de sol, selon ses voisines. */
  private tuile(est: Est, x: number, y: number): number {
    const n = est(x, y - 1), s = est(x, y + 1), o = est(x - 1, y), e = est(x + 1, y);
    if (n && s && o && e) {
      if (!est(x + 1, y + 1)) return TS.COIN_SE;
      if (!est(x - 1, y + 1)) return TS.COIN_SO;
      if (!est(x + 1, y - 1)) return TS.COIN_NE;
      if (!est(x - 1, y - 1)) return TS.COIN_NO;
      const v = this.hasard();
      const f = this.r.fleurs;
      return v < f * 0.25 ? this.parmi(REMPLI_FLEURS) : v < f ? this.parmi(REMPLI_TOUFFES) : v < 0.55 ? this.parmi(REMPLI_SIMPLE) : TS.C;
    }
    if (!n && !s) return !o && !e ? TS.SEUL : !o ? TS.H_GAU : !e ? TS.H_DRO : TS.H_MIL;
    if (!o && !e) return !n ? TS.V_HAUT : !s ? TS.V_BAS : TS.V_MIL;
    if (!n) return !o ? TS.HG : !e ? TS.HD : TS.H;
    if (!s) return !o ? TS.BG : !e ? TS.BD : TS.B;
    return !o ? TS.G : TS.D;
  }

  private calque(profondeur: number, bas = 0) {
    return this.sc.add.renderTexture(-MARGE * T, -MARGE * T, this.GW * T, (this.GH + bas) * T).setOrigin(0).setDepth(profondeur);
  }

  private peindreSol() {
    const rt = this.calque(-200);
    for (let y = -MARGE; y < this.H + MARGE; y++) for (let x = -MARGE; x < this.W + MARGE; x++) {
      if (!this.est(x, y)) continue;
      rt.stamp(this.r.sol, this.cadre(this.r.sol, this.tuile(this.est, x, y), 11), (x + MARGE) * T, (y + MARGE) * T, { originX: 0, originY: 0 });
    }
    rt.render().setTint(assombrir(this.r.teinteSol, this.h.nuit));
    // Les dallages de la structure (crypte, nef, débris du Puits), par-dessus l'herbe.
    for (const d of this.dallages) {
      const rtd = this.calque(d.profondeur);
      for (const [k, [cle, cadre]] of d.cases) {
        const x = (k % this.GW) - MARGE, y = Math.floor(k / this.GW) - MARGE;
        if (!this.est(x, y)) continue;
        rtd.stamp(cle, cadre, (x + MARGE) * T, (y + MARGE) * T, { originX: 0, originY: 0 });
      }
      rtd.render().setTint(assombrir(d.teinte, this.h.nuit));
    }
  }

  /** Sous chaque bord bas de l'île (et des gouffres), la roche qui plonge dans le vide. Pas sous l'eau. */
  private peindreFalaise() {
    const rt = this.calque(-205, 3);
    const faces = FACES[this.r.falaise];
    for (let y = -MARGE; y < this.H + MARGE; y++) for (let x = -MARGE; x < this.W + MARGE; x++) {
      if (!this.est(x, y) || this.est(x, y + 1)) continue;
      const trou = this.dans(x, y + 1) && this.grille[this.i(x, y + 1)] === 2;
      if (trou && this.trous.some((t) => t.eau && Math.abs(x + 0.5 - t.cx) <= t.rx + 1 && Math.abs(y + 1.5 - t.cy) <= t.ry + 1)) continue;
      const prof = trou ? 2 : 3;
      for (let k = 1; k <= prof; k++) {
        if (this.est(x, y + k)) break;
        rt.stamp('murs_ruines', this.cadre('murs_ruines', this.parmi(faces), 12), (x + MARGE) * T, (y + k + MARGE) * T - 3,
          { originX: 0, originY: 0, alpha: k === 1 ? 1 : k === 2 ? 0.5 : 0.2 });
      }
    }
    rt.render().setTint(assombrir(this.r.teinteFalaise, this.h.nuit));
  }

  /** L'eau des étangs et des bassins, sous le sol (elle se voit par les trous). */
  private eaux() {
    const cristal = this.salle === 'cristal';
    for (const t of this.trous) {
      if (!t.eau) continue;
      const x0 = Math.floor(t.cx - t.rx - 1) * T, y0 = Math.floor(t.cy - t.ry - 1) * T;
      const l = Math.ceil(t.rx * 2 + 3) * T, ht = Math.ceil(t.ry * 2 + 3) * T;
      const eau = this.sc.add.tileSprite(x0, y0, l, ht, 'eau', 0).setOrigin(0).setDepth(-210).setTint(assombrir(this.r.eau, this.h.nuit * 0.6));
      let image = 0;
      this.sc.time.addEvent({ delay: 380, loop: true, callback: () => { image = (image + 1) % 4; eau.setFrame(image); } });
      // Reflet de lune (Jardin) ou lueur du bassin (Grottes).
      const reflet = this.sc.add.image(t.cx * T, t.cy * T, 'halo_doux').setTint(this.r.eau).setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(t.rx * T * (cristal ? 3 : 1.6), t.ry * T * (cristal ? 2.6 : 1.2)).setAlpha(cristal ? 0.32 : 0.3).setDepth(cristal ? -130 : -198);
      this.sc.tweens.add({ targets: reflet, alpha: cristal ? 0.16 : 0.15, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  /** Des ombres douces et des flaques de lune sur le sol : il n'est plus d'une seule couleur. */
  private taches() {
    const { W, H } = this;
    for (let k = 0; k < Math.round(W * H / 90); k++) {
      this.sc.add.image(this.entre(-2, W + 2) * T, this.entre(-2, H + 2) * T, 'halo_doux').setTint(0x000000)
        .setDisplaySize(this.entre(90, 200), this.entre(60, 130)).setAlpha(this.entre(0.12, 0.22)).setDepth(-196);
    }
    for (let k = 0; k < Math.round(W * H / 260); k++) {
      this.sc.add.image(this.entre(2, W - 2) * T, this.entre(2, H - 2) * T, 'halo_doux').setTint(this.parmi(this.h.lumieres))
        .setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(this.entre(110, 190), this.entre(70, 120)).setAlpha(0.08).setDepth(-195);
    }
  }

  // ─── 3. Les structures propres à chaque salle ───────────────────────
  /** Un dallage : une tuile par case, choisie par `motif`. `ebreche` : part des cases du bord qui manquent. */
  private paver(cases: [number, number][], motif: (x: number, y: number) => [string, string], teinte: number, profondeur = -198) {
    const d: Dallage = { cases: new Map(), teinte, profondeur };
    for (const [x, y] of cases) d.cases.set(this.i(x, y), motif(x, y));
    this.dallages.push(d);
  }
  private rectangle(x0: number, y0: number, x1: number, y1: number, ebreche = 0, trous = 0): [number, number][] {
    const cases: [number, number][] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const bord = x === x0 || x === x1 || y === y0 || y === y1;
      if ((bord && this.hasard() < ebreche) || this.hasard() < trous) continue;
      cases.push([x, y]);
    }
    return cases;
  }

  private structure() {
    const { W, H } = this;
    const cx = Math.round(W / 2), cy = Math.round(H / 2);
    switch (this.salle) {
      case 'jardin': {
        // Une allée qui serpente d'un bord à l'autre, puis deux ou trois étangs à l'écart.
        const amp = this.entre(2.5, 4.5), freq = (Math.PI * 2) / this.entre(W * 0.7, W * 1.1), phase = this.entre(0, Math.PI * 2);
        this.ondeAllee = (x: number) => Math.round(cy - 1 + amp * Math.sin(x * freq + phase));
        this.ondeLisse = (x: number) => cy - 1 + amp * Math.sin(x * freq + phase);
        for (let x = -MARGE; x < W + MARGE; x++) {
          const y = this.ondeAllee(x), avant = this.ondeAllee(x - 1);
          for (let yy = Math.min(y, avant) - 1; yy <= Math.max(y, avant) + 1; yy++) if (this.dans(x, yy)) this.allee.add(this.i(x, yy));
        }
        const n = this.fois(this.h.alea.between(2, 3));
        for (let k = 0; k < n; k++) this.creuser(this.entre(2.6, 4.2), this.entre(1.8, 2.8), true);
        break;
      }
      case 'crypte': {
        // La crypte en ruine : un sol de terre battue au centre, ébréché sur les bords.
        const terre = (_x: number, _y: number): [string, string] => ['murs_ruines', this.cadre('murs_ruines', this.parmi(TERRE), 12)];
        this.paver(this.rectangle(cx - 8, cy - 5, cx + 8, cy + 5, 0.4), terre, 0x93a39c);
        break;
      }
      case 'cristal': {
        const n = this.fois(this.h.alea.between(2, 4));
        for (let k = 0; k < n; k++) this.creuser(this.entre(2.2, 3.6), this.entre(1.8, 2.6), true);
        break;
      }
      case 'nef': {
        // La nef : un dallage de vieille pierre claire d'un bout à l'autre (le tapis étoilé vient ensuite).
        const dalles = ['floor_1', 'floor_1', 'floor_1', 'floor_1', 'floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8'];
        this.paver(this.rectangle(1, 2, W - 2, H - 3, 0.25), () => ['donjon', this.parmi(dalles)], 0xd9cfe6, -199);
        break;
      }
      case 'puits': {
        const n = this.fois(this.h.alea.between(5, 8));
        for (let k = 0; k < n; k++) this.creuser(this.entre(1.6, 3.4), this.entre(1.5, 2.6), false, 30);
        // Des restes de dallage, ici et là.
        const dalles = ['floor_1', 'floor_1', 'floor_1', 'floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8'];
        for (let k = 0; k < this.fois(6); k++) {
          const px = this.entre(4, W - 4), py = this.entre(4, H - 4), rx = this.entre(2, 4.5), ry = this.entre(1.5, 3);
          const cases: [number, number][] = [];
          for (let y = Math.floor(py - ry); y <= py + ry; y++) for (let x = Math.floor(px - rx); x <= px + rx; x++) {
            if (((x + 0.5 - px) / rx) ** 2 + ((y + 0.5 - py) / ry) ** 2 <= 1 + (this.hasard() - 0.5) * 0.6) cases.push([x, y]);
          }
          this.paver(cases, () => ['donjon', this.parmi(dalles)], 0x8c80b8);
        }
        break;
      }
    }
  }
  private ondeAllee: (x: number) => number = () => 0;
  private ondeLisse: (x: number) => number = () => 0;

  private structureDecors() {
    const { W, H } = this;
    const cx = Math.round(W / 2), cy = Math.round(H / 2);
    switch (this.salle) {
      case 'jardin': {
        // Nénuphars et roseaux sur les étangs.
        for (const t of this.trous) {
          for (let k = 0; k < 3; k++) {
            const a = this.entre(0, Math.PI * 2), d = this.entre(0.15, 0.55);
            this.poser(this.parmi(['nenuphar_1', 'nenuphar_2']), t.cx * T + Math.cos(a) * t.rx * T * d, t.cy * T + Math.sin(a) * t.ry * T * d, { libre: true, profondeur: -197 });
          }
          for (let k = 0; k < 4; k++) {
            const a = this.entre(0, Math.PI * 2);
            this.essayer(this.parmi(['herbe_4', 'herbe_3', 'fleurs_roses']), (t.cx + Math.cos(a) * (t.rx + 0.6)) * T, (t.cy + Math.sin(a) * (t.ry + 0.7)) * T, 0);
          }
        }
        // Le chemin de pierres plates, qui suit l'allée en zigzaguant un peu.
        for (let x = -MARGE * T; x < (W + MARGE) * T; x += this.entre(11, 15)) {
          const y = (this.ondeLisse(x / T) + 1) * T + this.entre(-3, 3) + (Math.round(x / 13) % 2 ? 5 : -5);
          if (!this.surSol(x, y)) continue;
          this.sc.add.image(Math.round(x), Math.round(y), texturePierrePlate(this.sc, this.h.alea.between(0, 7))).setDepth(-160).setTint(assombrir(0xb8c0f0, this.h.nuit));
        }
        // Des lampadaires le long de l'allée, de part et d'autre.
        for (let x = 3 + this.h.alea.between(0, 3); x < W - 2; x += this.h.alea.between(6, 9)) {
          const y = this.ondeAllee(x);
          this.essayer('lampadaire', x * T + 8, (x % 2 ? y : y + 3) * T, 4);
        }
        // Le vieux puits au bout d'un petit chemin, les grands arbres, des massifs de fleurs.
        this.essayer('puits_vieux', this.entre(6, W - 6) * T, this.parmi([this.entre(4, cy - 5), this.entre(cy + 6, H - 3)]) * T, 30);
        for (let k = 0; k < this.fois(3); k++) this.essayer('grand_arbre', this.entre(5, W - 5) * T, this.entre(4, H - 3) * T, 30);
        for (let k = 0; k < this.fois(1); k++) this.essayer('cerisier_geant', this.entre(5, W - 5) * T, this.entre(4, H - 3) * T, 30);
        for (let k = 0; k < this.fois(3); k++) this.massif(this.entre(5, W - 5) * T, this.entre(4, H - 4) * T);
        for (let k = 0; k < this.fois(5); k++) this.essayer('lampe_courbe', this.entre(3, W - 3) * T, this.entre(3, H - 3) * T, 20);
        break;
      }
      case 'crypte': {
        const x0 = cx - 8, x1 = cx + 8, y0 = cy - 5, y1 = cy + 5;
        // Le mur du fond de la crypte, en trois pans (on passe entre).
        for (const [a, b] of [[x0, x0 + 4], [cx - 2, cx + 2], [x1 - 4, x1]]) this.pan(a, b, y0, a === cx - 2);
        // Des colonnes aux coins, deux brisées au milieu des côtés, l'arche à l'entrée.
        for (const [x, y] of [[x0 + 1, y0 + 2], [x1 - 1, y0 + 2], [x0 + 1, y1 - 1], [x1 - 1, y1 - 1]]) this.colonne(x * T + 8, y * T + 14, 0xb3c4ba, 0x7f8f86);
        for (const [x, y] of [[x0 + 1, cy + 1], [x1 - 1, cy + 1]]) this.colonne(x * T + 8, y * T + 14, 0xb3c4ba, 0x7f8f86, true);
        this.poser('arche', cx * T + 8, (y1 + 1) * T + 6, { obstacle: [{ dx: -11, r: 5 }, { dx: 11, r: 5 }] });
        for (let k = 0; k < 12; k++) this.essayer(this.parmi(['bougie_1', 'bougie_2', 'bougie_3']), (cx + this.entre(-7.5, 7.5)) * T, (cy + this.entre(-4, 5)) * T, 14);
        this.essayer('toile_grande', (x0 + 2) * T, (y0 + 3) * T, 30);
        this.essayer('toile_grande', (x1 - 1) * T, (y1 - 0.5) * T, 30);
        for (let k = 0; k < 6; k++) this.essayer(this.parmi(['ossements', 'champi_crane', 'crane']), (cx + this.entre(-7, 7)) * T, (cy + this.entre(-3, 4)) * T, 8);
        // Le cimetière : des rangées de stèles à gauche et à droite de la crypte.
        const steles = ['stele_1', 'stele_2', 'stele_3', 'stele_4', 'stele_croix', 'stele_haute_1', 'stele_haute_2', 'stele_haute_3', 'stele_brisee', 'tombe_sol_1', 'tombe_sol_2', 'tombe_sol_3', 'tombe_haute_1', 'tombe_haute_2', 'croix_bois'];
        for (const [xa, xb] of [[3, x0 - 4], [x1 + 4, W - 3]]) {
          for (let y = 4; y < H - 2; y += 4) for (let x = xa; x <= xb; x += 3) {
            if (this.hasard() < 0.35) continue;
            this.essayer(this.parmi(steles), (x + this.entre(-0.3, 0.3)) * T + 8, y * T, 10);
            if (this.hasard() < 0.25) this.essayer(this.parmi(['tertre', 'tertre_fleuri', 'trou_tombe', 'bougie_2']), (x + 0.5) * T, (y + 1) * T, 2);
          }
        }
        for (let k = 0; k < this.fois(4); k++) this.essayer('citrouille', this.entre(3, W - 3) * T, this.entre(3, H - 2) * T, 16);
        for (let k = 0; k < this.fois(3); k++) this.fantome();
        break;
      }
      case 'cristal': {
        // Des grappes de cristaux qui éclairent la grotte, des stalagmites en bouquets.
        const grappes = Math.round(W * H / 130);
        for (let k = 0, n = 0; k < grappes * 6 && n < grappes; k++) if (this.grappe(this.entre(3, W - 3) * T, this.entre(3, H - 1) * T, this.hasard() < 0.4 ? 3 : 2)) n++;
        const bouquets = Math.round(W * H / 170);
        for (let k = 0; k < bouquets; k++) this.stalagmites(this.entre(3, W - 3) * T, this.entre(3, H - 1) * T);
        for (const t of this.trous) {
          for (let j = 0; j < 3; j++) {
            const a = this.entre(0, Math.PI * 2);
            this.grappe((t.cx + Math.cos(a) * (t.rx + 0.9)) * T, (t.cy + Math.sin(a) * (t.ry + 1.1)) * T, 1);
          }
        }
        break;
      }
      case 'nef': this.nef(); break;
      case 'puits': {
        // Des débris au bord des gouffres, des horloges géantes, des colonnes brisées, des chandeliers.
        for (const t of this.trous) {
          for (let j = 0; j < 2; j++) {
            const a = this.entre(0, Math.PI * 2);
            this.essayer(this.parmi(['pendule', 'crane', 'caillou', 'os']), (t.cx + Math.cos(a) * (t.rx + 0.8)) * T, (t.cy + Math.sin(a) * (t.ry + 0.8)) * T, 4);
          }
        }
        for (let k = 0; k < this.fois(4); k++) this.essayer('horloge', this.entre(4, W - 4) * T, this.entre(4, H - 3) * T, 26, { echelle: 2 });
        for (let k = 0; k < this.fois(7); k++) {
          const x = this.entre(4, W - 4) * T, y = this.entre(4, H - 3) * T;
          if (this.placeLibre(x, y, 24) && this.surSol(x, y) && this.loinDuDepart(x, y, 8)) this.colonne(x, y, 0x8a7fb0, 0x5e4f86, true);
        }
        for (let k = 0; k < this.fois(4); k++) this.essayer('chandelier', this.entre(4, W - 4) * T, this.entre(4, H - 3) * T, 20);
        this.horlogesFlottantes();
        break;
      }
    }
  }

  /** Un massif de fleurs bordé de buissons (on le traverse). */
  private massif(x: number, y: number) {
    if (!this.placeLibre(x, y, 40) || !this.surSol(x, y) || !this.loinDuDepart(x, y, 20)) return;
    const fleurs = ['fleurs_roses', 'fleurs_jaunes', 'fleur_rose', 'fleur_jaune', 'tournesol', 'champis_mauves'];
    for (let k = 0; k < 12; k++) {
      const a = this.entre(0, Math.PI * 2), d = this.entre(0, 22);
      this.essayer(this.parmi(fleurs), x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, -2);
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + this.entre(-0.4, 0.4);
      this.essayer(this.parmi(['buisson_fleuri', 'buisson_rose_2', 'buisson_rose_1', 'buisson_baies']), x + Math.cos(a) * 34, y + Math.sin(a) * 24, 2);
    }
  }

  /** Un pan du mur de la crypte (DungeonTileset de 0x72), de la case x0 à x1, posé sur la ligne y. */
  private pan(x0: number, x1: number, y: number, banniere: boolean) {
    const rt = this.sc.add.renderTexture(x0 * T, (y - 2) * T, (x1 - x0 + 1) * T, 2 * T).setOrigin(0).setDepth(y * T - 1);
    for (let x = x0; x <= x1; x++) {
      rt.stamp('donjon', 'wall_top_mid', (x - x0) * T, 0, { originX: 0, originY: 0 });
      const milieu = banniere && x === Math.round((x0 + x1) / 2);
      rt.stamp('donjon', milieu ? 'wall_banner_green' : this.hasard() < 0.15 ? this.parmi(['wall_hole_1', 'wall_hole_2']) : 'wall_mid', (x - x0) * T, T, { originX: 0, originY: 0 });
    }
    rt.render().setTint(assombrir(0xb9cabf, this.h.nuit));
    this.sc.add.rectangle((x0 * T + (x1 + 1) * T) / 2, y * T + 2, (x1 - x0 + 1) * T, 5, 0x000000, 0.25).setDepth(-145);
    for (let px = x0 * T + 6; px <= (x1 + 1) * T - 6; px += 10) this.h.obstacles.push({ x: px, y: y * T - 7, r: 7 });
    this.prises.push({ x: (x0 + x1 + 1) * T / 2, y: y * T - 8, r: (x1 - x0 + 1) * T / 2 + 4 });
  }

  /** La nef des étoiles : deux colonnades de marbre et d'or, des braseros, quatre arbres d'étoiles, deux autels. */
  private nef() {
    const { W, H } = this;
    const cy = Math.round(H / 2);
    // Le tapis étoilé, bordé d'un galon d'or, d'un autel à l'autre.
    texturesTapis(this.sc);
    const x0 = 3 * T, x1 = (W - 3) * T, y0 = (cy - 1) * T - 8, haut = 3 * T;
    const nuit = assombrir(0xffffff, this.h.nuit);
    this.sc.add.tileSprite(x0, y0, x1 - x0, haut, 'tapis_etoile').setOrigin(0).setDepth(-190).setTint(nuit);
    for (const y of [y0 - 2, y0 + haut - 2]) this.sc.add.tileSprite(x0, y, x1 - x0, 4, 'tapis_bord').setOrigin(0).setDepth(-189).setTint(nuit);
    // Dans une grande nef, d'autres colonnades au loin, de chaque côté.
    for (const ry of [cy - 18, cy - 6, cy + 6, cy + 18]) {
      if (ry < 5 || ry > H - 4) continue;
      for (let x = 5; x <= W - 5; x += 5) {
        this.colonne(x * T + 8, ry * T + 14, 0xf4ecd8, 0xe0b04a);
        if (x + 5 <= W - 5) this.brasero((x + 2.5) * T + 8, ry * T + 12);
      }
    }
    for (const [x, y] of [[3, cy - 4], [W - 3, cy - 4], [3, cy + 5], [W - 3, cy + 5]]) this.poser('arbre_etoile', x * T, y * T, {});
    for (const x of [2, W - 2]) {
      const halo = this.sc.add.image(x * T, cy * T + 8, 'halo_doux').setTint(0xffe7a0).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(90, 80).setDepth(-130).setAlpha(0.55);
      this.sc.tweens.add({ targets: halo, alpha: 0.25, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // Des étoiles tombées sur les dalles, loin de l'allée.
    for (let k = 0; k < this.fois(16); k++) this.essayer(this.parmi(['cristal_astral', 'roche_etoilee', 'lampe_courbe', 'champi_lueur']), this.entre(3, W - 3) * T, this.parmi([this.entre(3, cy - 8), this.entre(cy + 8, H - 2)]) * T, 14);
  }

  /** Une colonne de marbre (texture dessinée), obstacle. */
  private colonne(x: number, y: number, marbre: number, or: number, brisee = false) {
    const cle = textureColonne(this.sc, marbre, or, brisee);
    this.sc.add.ellipse(x, y - 2, 18, 6, 0x000000, 0.3).setDepth(-145);
    this.sc.add.image(x, y, cle).setOrigin(0.5, 1).setDepth(y - 3).setTint(this.salle === 'nef' ? assombrir(0xffffff, this.h.nuit) : this.teinteNuit);
    if (brisee) {
      const f = this.sc.add.image(x + this.parmi([-14, 14]), y + this.entre(-2, 3), cle).setOrigin(0.5, 1).setDepth(-150).setAngle(90).setScale(0.6).setTint(assombrir(0xd8d8d8, this.h.nuit));
      f.setCrop(0, 0, 14, 12);
    }
    this.h.obstacles.push({ x, y: y - 5, r: 7 });
    this.prises.push({ x, y: y - 5, r: 14 });
  }

  private brasero(x: number, y: number) {
    this.sc.add.ellipse(x, y + 1, 12, 5, 0x000000, 0.3).setDepth(-145);
    this.sc.add.sprite(x, y, 'feu', 0).setOrigin(0.5, 1).setDepth(y).play('feu');
    this.lumiere(x, y - 6, 0xffb45a, 84, 0.45);
    this.prises.push({ x, y, r: 10 });
  }

  /** Une grappe de cristaux qui brille (taille 1 : on la traverse ; 2 et 3 : obstacle). */
  private grappe(x: number, y: number, taille: 1 | 2 | 3) {
    const r = [6, 10, 14][taille - 1];
    if (!this.surSol(x, y) || !this.placeLibre(x, y, r + (taille > 1 ? 22 : 4))) return false;
    if (taille > 1 && this.dansZone(x, y, 8) && !this.loinDuDepart(x, y, r)) return false;
    const couleur = this.parmi(CRISTAUX);
    const cle = textureGrappe(this.sc, couleur, taille, this.h.alea.between(0, 3));
    const img = this.sc.add.image(Math.round(x), Math.round(y), cle).setOrigin(0.5, 1).setDepth(taille > 1 ? y - 2 : -150 + y / 10000);
    img.setTint(assombrir(0xffffff, this.h.nuit * 0.4));
    if (taille > 1) this.sc.add.ellipse(x, y - 1, r * 2.2, 6, 0x000000, 0.3).setDepth(-145);
    const ht = img.height;
    this.lumiere(x, y - ht * 0.45, couleur, [46, 90, 130][taille - 1], [0.35, 0.5, 0.55][taille - 1]);
    if (taille > 1) {
      this.h.obstacles.push({ x, y: y - r * 0.5, r });
      // Des éclats qui scintillent sur les cristaux.
      this.sc.tweens.add({ targets: img, alpha: 0.85, duration: this.entre(1200, 2200), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    this.prises.push({ x, y: y - 3, r });
    return true;
  }

  /** Un bouquet de deux ou trois stalagmites. */
  private stalagmites(x: number, y: number) {
    if (!this.surSol(x, y) || !this.placeLibre(x, y, 30) || (this.dansZone(x, y, 8) && !this.loinDuDepart(x, y, 10))) return;
    const n = this.h.alea.between(1, 3);
    for (let k = 0; k < n; k++) {
      const px = x + (k === 0 ? 0 : this.entre(-12, 12)), py = y + (k === 0 ? 0 : this.entre(-6, 6));
      const cle = textureStalagmite(this.sc, 0x7078b0, this.h.alea.between(0, 5));
      this.sc.add.ellipse(px, py - 1, 14, 5, 0x000000, 0.3).setDepth(-145);
      this.sc.add.image(Math.round(px), Math.round(py), cle).setOrigin(0.5, 1).setDepth(py - 2).setTint(this.teinteNuit);
      this.h.obstacles.push({ x: px, y: py - 3, r: 6 });
    }
    this.prises.push({ x, y, r: 18 });
  }

  /** Les horloges et pendules qui dérivent dans le vide autour du Puits. */
  private horlogesFlottantes() {
    const { W, H } = this;
    for (let k = 0; k < 9; k++) {
      const cote = k % 4;
      const x = cote === 2 ? -MARGE - this.entre(1, 6) : cote === 3 ? W + MARGE + this.entre(1, 6) : this.entre(-MARGE, W + MARGE);
      const y = cote === 0 ? -MARGE - this.entre(1, 5) : cote === 1 ? H + MARGE + this.entre(0, 3) : this.entre(-MARGE, H + MARGE);
      const nom = this.parmi(['horloge', 'pendule', 'pendule']);
      const p = PROPS[nom];
      ajouterCadre(this.sc, p.s);
      const e = this.entre(0.8, 1.6);
      const img = this.sc.add.image(x * T, y * T, p.s.cle, nomCadre(p.s)).setScale(e).setAlpha(0.6).setDepth(-260).setScrollFactor(0.75).setAngle(this.entre(-30, 30)).setTint(0xb8a8e8);
      this.sc.tweens.add({ targets: img, y: img.y + this.entre(8, 16), angle: img.angle + this.entre(-25, 25), duration: this.entre(3000, 6000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private fantome() {
    const x = this.entre(3, this.W - 3) * T, y = this.entre(3, this.H - 3) * T;
    const f = this.sc.add.sprite(x, y, 'fantome', 0).setAlpha(0.45).setDepth(79000).play('fantome').setTint(0xd8fff0);
    this.sc.tweens.add({ targets: f, x: x + this.entre(-120, 120), y: y + this.entre(-60, 60), duration: this.entre(9000, 15000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.sc.tweens.add({ targets: f, alpha: 0.15, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ─── 4. Les décors ──────────────────────────────────────────────────
  private surSol(x: number, y: number) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    return this.est(tx, ty) && this.est(tx, ty - 1) && this.est(tx - 1, ty) && this.est(tx + 1, ty);
  }
  private placeLibre(x: number, y: number, r: number) {
    return this.prises.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + r);
  }
  private dansZone(x: number, y: number, marge = 0) {
    return x > 7 - marge && x < this.W * T - 7 + marge && y > 6 - marge && y < (this.H - 1) * T - 4 + marge;
  }
  private loinDuDepart(x: number, y: number, r: number) {
    return Math.hypot(x - this.h.depart.x, y - this.h.depart.y) > 64 + r;
  }
  /** Un obstacle sur l'allée la boucherait : on la garde libre. */
  private surAllee(x: number, y: number) {
    return this.allee.has(this.i(Math.floor(x / T), Math.floor(y / T))) || this.allee.has(this.i(Math.floor(x / T), Math.floor(y / T) - 1));
  }

  /** Pose un décor s'il y a la place. `marge` : écart minimal avec les voisins (px). */
  private essayer(nom: string, x: number, y: number, marge = 10, o: { echelle?: number } = {}) {
    const p = PROPS[nom];
    const r = Math.max(p.r ?? 0, (p.base ?? p.s.px![2] * 0.6) / 2) * (o.echelle ?? 1);
    if (!this.surSol(x, y) || !this.placeLibre(x, y, r + marge)) return false;
    if (p.r && this.dansZone(x, y, 8) && (!this.loinDuDepart(x, y, r) || this.surAllee(x, y))) return false;
    this.poser(nom, x, y, { echelle: o.echelle });
    return true;
  }

  private poser(nom: string, x: number, y: number, o: { echelle?: number; libre?: boolean; profondeur?: number; obstacle?: { dx: number; r: number }[] }) {
    const p = PROPS[nom];
    ajouterCadre(this.sc, p.s);
    const e = o.echelle ?? 1;
    const [, , l, ht] = p.s.px!;
    x = Math.round(x); y = Math.round(y);
    const img = this.sc.add.image(x, y, p.s.cle, nomCadre(p.s)).setOrigin(0.5, 1).setScale(e);
    img.setDepth(o.profondeur ?? (p.plat ? -150 + y / 10000 : y - 2));
    img.setTint(p.brut ? assombrir(0xffffff, this.h.nuit * 0.5) : this.teinteNuit);
    if (!p.plat && !o.libre) this.sc.add.ellipse(x, y - 1, Math.max(10, l * 0.75) * e, 5 * e, 0x000000, 0.25).setDepth(-145);
    if (p.lueur) this.lumiere(x, y - ht * e * 0.5, p.lueur, (p.taille ?? 50) * Math.sqrt(e), 0.42);
    if (o.libre) return;
    if (o.obstacle) for (const c of o.obstacle) this.h.obstacles.push({ x: x + c.dx, y: y - 4, r: c.r });
    else if (p.r) {
      const r = p.r * e, base = (p.base ?? 0) * e;
      if (base > r * 2.2) {
        const n = Math.ceil(base / (r * 1.6));
        for (let k = 0; k < n; k++) this.h.obstacles.push({ x: x - base / 2 + r + (k * (base - 2 * r)) / Math.max(1, n - 1), y: y - r * 0.6, r });
      } else this.h.obstacles.push({ x, y: y - r * 0.6, r });
    }
    this.prises.push({ x, y: y - 3, r: Math.max(p.r ?? 3, (p.base ?? l * 0.6) / 2) * e });
  }

  /** Le pourtour : sur les renflements de l'île, hors de la zone de jeu, et le long des bords. */
  private pourtour() {
    const { W, H } = this;
    const cases: [number, number][] = [];
    for (let y = -MARGE; y < H + MARGE; y++) for (let x = -MARGE; x < W + MARGE; x++) {
      if (!this.est(x, y)) continue;
      const dehors = x < 0 || y < 0 || x >= W || y >= H;
      const bord = !dehors && (y === 0 || x === 0 || x === W - 1);
      if (dehors || bord) cases.push([x, y]);
    }
    Phaser.Utils.Array.Shuffle(cases);
    for (const [x, y] of cases) {
      if (this.hasard() < 0.45) continue;
      const px = (x + this.entre(0.2, 0.8)) * T, py = (y + this.entre(0.5, 1)) * T;
      if (this.salle === 'cristal' && this.hasard() < 0.5) {
        if (this.hasard() < 0.5) this.stalagmites(px, py); else this.grappe(px, py, this.hasard() < 0.5 ? 2 : 1);
        continue;
      }
      this.essayer(this.tirer(this.r.bord), px, py, 2);
    }
  }

  /** Obstacles et petits décors semés dans la salle. */
  private semer() {
    const { W, H } = this;
    const aire = W * H / 100;
    const nbObs = Math.round(this.r.nbObstacles * aire);
    for (let k = 0, poses = 0; k < nbObs * 8 && poses < nbObs; k++) {
      if (this.essayer(this.tirer(this.r.obstacles), this.entre(2, W - 2) * T, this.entre(2, H - 1) * T, 26)) poses++;
    }
    const nbPetits = Math.round(this.r.nbPetits * aire);
    for (let k = 0; k < nbPetits; k++) this.essayer(this.tirer(this.r.petits), this.entre(1, W - 1) * T, this.entre(1, H) * T, 2);
  }

  // ─── 5. Les îlots et l'ambiance ─────────────────────────────────────
  /** Des îlots qui flottent loin autour de l'île, un peu en arrière (parallaxe), avec un décor dessus. */
  private ilots() {
    const { W, H } = this;
    const n = this.h.alea.between(5, 8);
    const faces = FACES[this.r.falaise];
    for (let k = 0; k < n; k++) {
      const l = this.h.alea.between(4, 7), ht = this.h.alea.between(3, 4);
      const forme: Est = (cx, cy) => cx >= 0 && cy >= 0 && cx < l && cy < ht && ((cx + 0.5 - l / 2) / (l / 2)) ** 2 + ((cy + 0.5 - ht / 2) / (ht / 2)) ** 2 <= 1.2;
      const cote = k % 4;
      const x = cote === 2 ? -MARGE - this.entre(3, 8) : cote === 3 ? W + MARGE + this.entre(1, 6) : this.entre(-MARGE, W + MARGE);
      const y = cote === 0 ? -MARGE - this.entre(2, 5) : cote === 1 ? H + MARGE + this.entre(1, 3) : this.entre(-MARGE, H + MARGE);
      const rt = this.sc.add.renderTexture(x * T, y * T, l * T, (ht + 3) * T + 24).setOrigin(0.5).setDepth(-250);
      const haut = 24;
      for (let cy = 0; cy < ht; cy++) for (let cx = 0; cx < l; cx++) {
        if (!forme(cx, cy)) continue;
        rt.stamp(this.r.sol, this.cadre(this.r.sol, this.tuile(forme, cx, cy), 11), cx * T, haut + cy * T, { originX: 0, originY: 0 });
        if (!forme(cx, cy + 1)) for (let j = 1; j <= 2; j++) {
          rt.stamp('murs_ruines', this.cadre('murs_ruines', this.parmi(faces), 12), cx * T, haut + (cy + j) * T - 3, { originX: 0, originY: 0, alpha: j === 1 ? 1 : 0.4 });
        }
      }
      // Un décor sur l'îlot (pas pour le Puits, dont les horloges flottent déjà).
      const deco = PROPS[this.tirer(this.r.bord)];
      if (deco && this.salle !== 'puits') {
        ajouterCadre(this.sc, deco.s);
        rt.stamp(deco.s.cle, nomCadre(deco.s), (l * T) / 2, haut + (ht / 2 + 0.6) * T, { originX: 0.5, originY: 1 });
      }
      const e = this.entre(0.55, 0.85);
      rt.render().setTint(assombrir(this.r.teinteSol, 0.3 + this.h.nuit * 0.5)).setScale(e).setAlpha(0.85).setScrollFactor(0.7 + e * 0.2);
      this.sc.tweens.add({ targets: rt, y: rt.y + this.entre(5, 10), duration: this.entre(2600, 4200), yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: this.entre(0, 2000) });
    }
  }

  private ambiance() {
    const { W, H } = this;
    // Des lucioles qui dérivent au ras du sol, et s'allument puis s'éteignent.
    this.sc.add.particles(0, 0, 'halo_doux', {
      x: { min: 0, max: W * T }, y: { min: 0, max: H * T }, lifespan: { min: 3000, max: 6000 }, frequency: 150 / this.ampleur,
      scale: { start: 0.035, end: 0.012 }, speedY: { min: -8, max: 8 }, speedX: { min: -10, max: 10 },
      alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, t: number) => Math.sin(t * Math.PI) * 0.9 },
      tint: this.r.lucioles, blendMode: Phaser.BlendModes.ADD,
    }).setDepth(50001);
    // Les Grottes : une poussière de cristal qui tombe lentement.
    if (this.salle === 'cristal') {
      this.sc.add.particles(0, 0, 'halo_doux', {
        x: { min: 0, max: W * T }, y: { min: -40, max: H * T }, lifespan: 5000, frequency: 90 / this.ampleur,
        scale: { start: 0.02, end: 0.005 }, speedY: { min: 6, max: 16 }, speedX: { min: -3, max: 3 },
        alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, t: number) => Math.sin(t * Math.PI) * 0.8 },
        tint: CRISTAUX, blendMode: Phaser.BlendModes.ADD,
      }).setDepth(80001);
    }
  }

  /** Une flaque de lumière douce qui respire. */
  private lumiere(x: number, y: number, teinte: number, taille: number, alpha: number) {
    const img = this.sc.add.image(x, y, 'halo_doux').setTint(teinte).setDisplaySize(taille, taille * 0.8)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(-130).setAlpha(alpha * 0.7);
    this.sc.tweens.add({ targets: img, alpha, duration: 1400 + Math.random() * 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
}

/** Assombrit une teinte vers la nuit (0 : inchangée, 1 : très sombre). */
function assombrir(teinte: number, nuit: number) {
  if (nuit <= 0) return teinte;
  const k = 1 - Math.min(0.75, nuit * 0.6);
  const r = ((teinte >> 16) & 255) * k, g = ((teinte >> 8) & 255) * k, b = (teinte & 255) * Math.min(1, k + 0.1);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
