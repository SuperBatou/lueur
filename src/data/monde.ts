import type { Creature, Decor, Gisement, Relique, Royaume, RoyaumeId, SpriteDef } from './types.ts';
import { OBJETS_VILLE, type NomVille } from './ville-planche.ts';

// ─── Royaumes ──────────────────────────────────────────────────────────
// Chaque royaume : un sol Sprout Lands, une musique, une essence (donnée par ses créatures apaisées).
// La clé du royaume suivant demande toujours l'essence du précédent : c'est le fil de la progression.

export const ROYAUMES: Royaume[] = [
  {
    id: 'bourg', nom: 'Bourg d’Aube', sol: 'sol_bourg', musique: 'calme1', essence: 'eclat', couleur: '#f2c14e',
    desc: 'Ton village, en ruines depuis que la Lueur s’est éteinte. Chaque bâtiment restauré la rallume un peu.',
    ouverture: null, jouable: true, taille: { l: 100, h: 76 }, etendu: { taille: { l: 130, h: 98 } }, vue: 'dessus',
  },
  {
    id: 'cerisiers', nom: 'Bois des Cerisiers', sol: 'sol_cerisiers', musique: 'calme3', essence: 'essence_florale', couleur: '#ff9fc8',
    desc: 'Un bois rose où les grenouilles chantent et où les abeilles gardent leurs ruches.',
    ouverture: { type: 'chantier', chantier: 'foyer', etape: 2 }, jouable: true, taille: { l: 64, h: 50 }, etendu: { taille: { l: 84, h: 64 } }, vue: 'dessus',
  },
  {
    id: 'brumes', nom: 'Forêt des Brumes', sol: 'sol_brumes', musique: 'calme6', essence: 'essence_spectrale', couleur: '#b29fdc',
    desc: 'Un automne sans fin, des toiles d’araignée et des esprits qui ont oublié leur nom.',
    ouverture: { type: 'objet', objet: 'cle_brumes' }, jouable: true, taille: { l: 64, h: 50 }, etendu: { taille: { l: 84, h: 64 } }, vue: 'dessus',
    ambiance: { brume: '#cfc2f2', lucioles: '#dccbff' },
  },
  {
    id: 'mines', nom: 'Mines Profondes', sol: 's4m_tuiles', musique: 'calme5', essence: 'essence_tellurique', couleur: '#e8925a',
    desc: 'Des galeries abandonnées, des échelles, des lanternes et des filons encore pleins. Ici, on voit le monde de côté.',
    ouverture: { type: 'objet', objet: 'cle_mines' }, jouable: true, taille: { l: 60, h: 40 }, etendu: { taille: { l: 80, h: 40 } }, vue: 'cote',
  },
  {
    id: 'givre', nom: 'Toundra Givrée', sol: 'sol_givre', musique: 'calme4', essence: 'essence_givre', couleur: '#9fc4ff',
    desc: 'La neige y tombe à l’envers et la glace ne fond jamais.',
    ouverture: { type: 'objet', objet: 'cle_givre' }, jouable: true, taille: { l: 60, h: 46 }, etendu: { taille: { l: 78, h: 60 } }, vue: 'dessus', ambiance: { neige: '#ffffff' },
  },
  {
    id: 'rivage', nom: 'Rivage Englouti', sol: 'sol_bourg', musique: 'calme2', essence: 'essence_marine', couleur: '#5fe0c8',
    desc: 'Une côte où la marée découvre les ruines d’un port plus ancien que le Bourg.',
    ouverture: { type: 'objet', objet: 'cle_rivage' }, jouable: true, taille: { l: 60, h: 48 }, etendu: { taille: { l: 78, h: 62 } }, vue: 'dessus',
  },
  {
    id: 'astral', nom: 'Plaine Astrale', sol: 'astral_sol', musique: 'calme6', essence: 'essence_astrale', couleur: '#c79bff',
    desc: 'Une plaine sous un ciel trop proche, où tombent des morceaux d’étoiles.',
    ouverture: { type: 'objet', objet: 'cle_astrale' }, jouable: true, taille: { l: 56, h: 44 }, etendu: { taille: { l: 74, h: 58 } }, vue: 'dessus',
    ambiance: { lucioles: '#ffe9a8', etoiles: '#e8f4ff' },
  },
  {
    id: 'ville', nom: 'Port-Fanal', sol: 'ville_sol', musique: 'ville', essence: 'etincelle', couleur: '#ffb35c',
    desc: 'La ville de l’autre côté de la mer, d’où venait la famille d’Élise. Ses réverbères dorment depuis la longue nuit, ses usines aussi : on y vient avec le Lumen, et on en repart quand on veut.',
    ouverture: { type: 'chantier', chantier: 'port', etape: 4 }, jouable: true, taille: { l: 84, h: 60 }, etendu: { taille: { l: 84, h: 60 } }, vue: 'dessus',
  },
];

export const ROYAUME = Object.fromEntries(ROYAUMES.map((r) => [r.id, r])) as Record<RoyaumeId, Royaume>;

// ─── Gisements ─────────────────────────────────────────────────────────
// sprite.frame = index de la tuile en haut à gauche dans la planche (grille de 16 px).
const S = (cle: string, frame: number, largeur = 1, hauteur = 1): SpriteDef => ({ cle, frame, largeur, hauteur });
/** Sprite hors grille : rectangle exact en pixels ; l'emprise sur la carte est arrondie à la tuile. */
const P = (cle: string, x: number, y: number, l: number, h: number): SpriteDef =>
  ({ cle, frame: -1, largeur: Math.ceil(l / 16), hauteur: Math.ceil(h / 16), px: [x, y, l, h] });
/** Toundra : « Sprout winter » et roches du donjon Sprout recolorées (tools/royaumes.py). */
const H = (x: number, y: number, l: number, h: number) => P('toundra_hiver', x, y, l, h);
const R = (n: number) => P('toundra_roches', n * 16, 0, 16, 16);
/** Rivage : objets de plage de World of Solaria (cases de 16 px). */
const B1 = (c: number, r: number, l = 1, h = 1) => P('solaria_plage_obj1', c * 16, r * 16, l * 16, h * 16);
const B2 = (c: number, r: number, l = 1, h = 1) => P('solaria_plage_obj2', c * 16, r * 16, l * 16, h * 16);
/** Filons des Mines : blocs S4M de 16 px (`tools/importer-assets.py`, composer_filons). */
const F = (n: number, epuise = false): SpriteDef => P('s4m_filons', n * 16, epuise ? 16 : 0, 16, 16);
/** Plaine Astrale : planches dérivées par tools/astral.py (objets en cases de 16 px, décors aux coordonnées de toundra/hiver). */
const O = (n: number) => P('astral_objets', n * 16, 0, 16, 16);
const N = (x: number, y: number, l: number, h: number) => P('astral_decors', x, y, l, h);
/** Royaumes étendus : planche dérivée par tools/etendu.py (coordonnées affichées par le script). */
const X = (x: number, l: number, h: number) => P('etendu_objets', x, 0, l, h);

/** Port-Fanal : planche assemblée par tools/ville.py (rectangles nommés dans ville-planche.ts). */
export const V = (nom: NomVille): SpriteDef => { const [x, y, l, h] = OBJETS_VILLE[nom]; return P('ville_objets', x, y, l, h); };

export const GISEMENTS: Gisement[] = [
  // Bourg d'Aube
  { id: 'chene', nom: 'Chêne', royaume: 'bourg', sprite: P('solaria_ext_obj2', 0, 192, 32, 32), epuise: P('solaria_ext_obj1', 96, 80, 16, 16), metier: 'bucheronnage', coups: 3, outil: 1, xp: 6, butin: [{ ressource: 'bois_chene', min: 2, max: 3 }], repousse: 90, densite: 10, bloque: true },
  { id: 'jeune_chene', nom: 'Jeune chêne', royaume: 'bourg', sprite: P('solaria_ext_obj2', 160, 0, 16, 32), epuise: P('solaria_ext_obj1', 96, 96, 16, 16), metier: 'bucheronnage', coups: 2, xp: 4, butin: [{ ressource: 'bois_chene', min: 1, max: 2 }], repousse: 60, densite: 6, bloque: true },
  { id: 'pommier', nom: 'Pommier', royaume: 'bourg', sprite: P('solaria_arbres1', 0, 96, 32, 32), epuise: P('solaria_arbres1', 32, 32, 32, 32), metier: 'cueillette', coups: 2, xp: 5, butin: [{ ressource: 'pomme', min: 1, max: 2 }], repousse: 120, densite: 4, bloque: true },
  { id: 'rocher', nom: 'Rocher', royaume: 'bourg', sprite: P('solaria_ext_obj2', 176, 160, 16, 16), metier: 'minage', coups: 3, outil: 1, xp: 5, butin: [{ ressource: 'pierre', min: 1, max: 2 }], repousse: 80, densite: 8, bloque: true },
  { id: 'decombres', nom: 'Décombres', royaume: 'bourg', sprite: P('solaria_ext_obj1', 112, 64, 16, 16), metier: 'minage', coups: 2, xp: 5, butin: [{ ressource: 'pierre', min: 1, max: 2 }], rares: [{ ressource: 'fragment_runique', chance: 0.3 }], repousse: 150, densite: 7, bloque: true },
  { id: 'herbes', nom: 'Herbes hautes', royaume: 'bourg', sprite: P('solaria_ext_obj2', 224, 96, 16, 16), metier: 'cueillette', coups: 1, xp: 2, butin: [{ ressource: 'fibre', min: 1, max: 2 }], repousse: 45, densite: 12 },
  { id: 'fraisier', nom: 'Fraisier sauvage', royaume: 'bourg', sprite: S('biome_bourg', 27), epuise: S('biome_bourg', 28), metier: 'cueillette', coups: 1, xp: 3, butin: [{ ressource: 'fraise', min: 1, max: 3 }], repousse: 90, densite: 5, bloque: true },
  { id: 'fleur_aube', nom: 'Fleur d’aube', royaume: 'bourg', sprite: P('solaria_ext_obj2', 144, 144, 16, 16), metier: 'cueillette', coups: 1, xp: 3, butin: [{ ressource: 'pollen', min: 1, max: 2 }], repousse: 70, densite: 8 },

  // Bois des Cerisiers
  { id: 'cerisier', nom: 'Cerisier', royaume: 'cerisiers', sprite: S('biome_cerisiers', 15, 2, 2), epuise: S('biome_cerisiers', 34), metier: 'bucheronnage', coups: 3, outil: 1, xp: 7, butin: [{ ressource: 'bois_cerisier', min: 2, max: 3 }, { ressource: 'petale', min: 1, max: 2 }], repousse: 100, densite: 8, bloque: true },
  { id: 'grand_cerisier', nom: 'Grand cerisier', royaume: 'cerisiers', sprite: S('biome_cerisiers', 7, 3, 3), epuise: S('biome_cerisiers', 35, 2, 1), metier: 'bucheronnage', coups: 5, outil: 2, xp: 12, butin: [{ ressource: 'bois_cerisier', min: 3, max: 5 }, { ressource: 'petale', min: 2, max: 3 }], repousse: 180, densite: 2, bloque: true },
  { id: 'jeune_cerisier', nom: 'Jeune cerisier', royaume: 'cerisiers', sprite: S('biome_cerisiers', 14, 1, 2), epuise: S('biome_cerisiers', 33), metier: 'bucheronnage', coups: 2, xp: 4, butin: [{ ressource: 'bois_cerisier', min: 1, max: 2 }, { ressource: 'petale', min: 0, max: 1 }], repousse: 70, densite: 5, bloque: true },
  { id: 'buisson_rose', nom: 'Buisson fleuri', royaume: 'cerisiers', sprite: S('biome_cerisiers', 44), epuise: S('biome_cerisiers', 40), metier: 'cueillette', coups: 1, xp: 3, butin: [{ ressource: 'petale', min: 2, max: 3 }], repousse: 80, densite: 8, bloque: true },
  { id: 'champignons_roses', nom: 'Champignons rosés', royaume: 'cerisiers', sprite: S('biome_cerisiers', 23), metier: 'cueillette', coups: 1, xp: 3, butin: [{ ressource: 'champignon_rose', min: 1, max: 2 }], repousse: 90, densite: 6 },
  { id: 'ruche', nom: 'Ruche sauvage', royaume: 'cerisiers', sprite: S('ruche', 0, 2, 2), metier: 'cueillette', coups: 2, outil: 1, xp: 8, butin: [{ ressource: 'miel', min: 1, max: 2 }, { ressource: 'cire', min: 1, max: 2 }], repousse: 150, densite: 3, bloque: true },
  { id: 'pousses', nom: 'Jeunes pousses', royaume: 'cerisiers', sprite: S('biome_cerisiers', 3), metier: 'cueillette', coups: 1, xp: 2, butin: [{ ressource: 'fibre', min: 1, max: 2 }], repousse: 45, densite: 6 },
  { id: 'souche_runique', nom: 'Vieille souche gravée', royaume: 'cerisiers', sprite: S('biome_cerisiers', 38, 2, 1), metier: 'arcanes', coups: 2, xp: 6, butin: [{ ressource: 'bois_cerisier', min: 1, max: 1 }], rares: [{ ressource: 'fragment_runique', chance: 0.5 }], repousse: 240, densite: 2, bloque: true },

  // Forêt des Brumes (extension automne / Halloween de Sprout Lands)
  { id: 'arbre_mort', nom: 'Arbre spectral', royaume: 'brumes', sprite: P('brumes_arbres', 146, 13, 29, 35), epuise: P('brumes_arbres', 102, 48, 18, 15), metier: 'bucheronnage', coups: 3, outil: 1, xp: 8, butin: [{ ressource: 'bois_spectral', min: 2, max: 3 }], repousse: 100, densite: 8, bloque: true },
  { id: 'vieil_arbre', nom: 'Vieil arbre creux', royaume: 'brumes', sprite: P('brumes_arbres', 187, 12, 32, 52), epuise: P('brumes_arbres', 102, 78, 22, 18), metier: 'bucheronnage', coups: 5, outil: 2, xp: 14, butin: [{ ressource: 'bois_spectral', min: 3, max: 5 }], rares: [{ ressource: 'fragment_runique', chance: 0.15 }], repousse: 200, densite: 3, bloque: true },
  { id: 'erable_ambre', nom: 'Érable d’ambre', royaume: 'brumes', sprite: P('brumes_arbres', 50, 0, 44, 48), epuise: P('brumes_arbres', 98, 0, 44, 48), metier: 'cueillette', coups: 2, outil: 1, xp: 6, butin: [{ ressource: 'feuille_ambre', min: 2, max: 4 }], repousse: 120, densite: 5, bloque: true },
  { id: 'jeune_erable', nom: 'Jeune érable', royaume: 'brumes', sprite: P('brumes_arbres', 4, 61, 24, 34), epuise: P('brumes_arbres', 68, 61, 24, 34), metier: 'cueillette', coups: 1, xp: 3, butin: [{ ressource: 'feuille_ambre', min: 1, max: 2 }], repousse: 90, densite: 5, bloque: true },
  { id: 'buisson_ambre', nom: 'Tas de feuilles d’ambre', royaume: 'brumes', sprite: P('brumes_arbres', 224, 65, 16, 13), epuise: P('brumes_arbres', 209, 84, 14, 10), metier: 'cueillette', coups: 1, xp: 4, butin: [{ ressource: 'feuille_ambre', min: 1, max: 3 }], repousse: 80, densite: 6 },
  { id: 'toile', nom: 'Toile d’araignée', royaume: 'brumes', sprite: P('toiles', 50, 9, 28, 21), epuise: P('toiles', 80, 20, 16, 11), metier: 'cueillette', coups: 1, xp: 4, butin: [{ ressource: 'soie', min: 1, max: 2 }], repousse: 90, densite: 6 },
  { id: 'cocon', nom: 'Cocon de soie', royaume: 'brumes', sprite: P('toiles', 54, 37, 20, 23), metier: 'cueillette', coups: 2, outil: 1, xp: 6, butin: [{ ressource: 'soie', min: 2, max: 3 }], repousse: 150, densite: 3 },
  { id: 'champignons_brume', nom: 'Champignons brumeux', royaume: 'brumes', sprite: P('bois_champignons', 17, 64, 14, 16), metier: 'cueillette', coups: 1, xp: 4, butin: [{ ressource: 'champignon_brume', min: 1, max: 2 }], repousse: 90, densite: 6 },
  { id: 'tombe_runique', nom: 'Stèle runique', royaume: 'brumes', sprite: P('steles', 32, 0, 16, 16), metier: 'arcanes', coups: 2, xp: 8, butin: [{ ressource: 'pierre', min: 1, max: 2 }], rares: [{ ressource: 'fragment_runique', chance: 0.5 }], repousse: 240, densite: 2, bloque: true },

  // Mines Profondes
  // 30 étages en 6 paliers de 5 (src/data/mines.ts) : chaque filon a sa tranche d'étages (0 = tout en haut).
  { id: 'roche_mine', nom: 'Roche tendre', royaume: 'mines', sprite: F(0), epuise: F(0, true), metier: 'minage', coups: 3, outil: 1, xp: 5, butin: [{ ressource: 'pierre', min: 2, max: 3 }, { ressource: 'charbon', min: 0, max: 1 }], rares: [{ ressource: 'grenat', chance: 0.04 }], repousse: 80, densite: 10, bloque: true, etageMax: 14 },
  { id: 'gres_tendre', nom: 'Grès tendre', royaume: 'mines', sprite: F(6), epuise: F(6, true), metier: 'minage', coups: 2, outil: 1, xp: 4, butin: [{ ressource: 'sable', min: 1, max: 2 }, { ressource: 'pierre', min: 0, max: 1 }], repousse: 70, densite: 5, bloque: true, etageMax: 9 },
  { id: 'veine_charbon', nom: 'Veine de charbon', royaume: 'mines', sprite: F(1), epuise: F(1, true), metier: 'minage', coups: 3, outil: 1, xp: 6, butin: [{ ressource: 'charbon', min: 2, max: 3 }], repousse: 100, densite: 6, bloque: true, etageMax: 24 },
  { id: 'filon_cuivre', nom: 'Filon de cuivre', royaume: 'mines', sprite: F(2), epuise: F(2, true), metier: 'minage', coups: 4, outil: 1, xp: 8, butin: [{ ressource: 'minerai_cuivre', min: 1, max: 3 }], rares: [{ ressource: 'citrine', chance: 0.05 }], repousse: 120, densite: 5, bloque: true, etageMax: 14 },
  { id: 'filon_fer', nom: 'Filon de fer', royaume: 'mines', sprite: F(3), epuise: F(3, true), metier: 'minage', coups: 4, outil: 2, xp: 9, butin: [{ ressource: 'minerai_fer', min: 1, max: 3 }], rares: [{ ressource: 'peridot', chance: 0.06 }], repousse: 120, densite: 6, bloque: true, etageMin: 5, etageMax: 24 },
  { id: 'filon_or', nom: 'Filon d’or', royaume: 'mines', sprite: F(4), epuise: F(4, true), metier: 'minage', coups: 5, outil: 3, xp: 14, butin: [{ ressource: 'minerai_or', min: 1, max: 2 }], rares: [{ ressource: 'tourmaline', chance: 0.08 }], repousse: 200, densite: 3, bloque: true, etageMin: 10 },
  { id: 'geode', nom: 'Géode', royaume: 'mines', sprite: F(5), epuise: F(5, true), metier: 'minage', coups: 5, outil: 3, xp: 14, butin: [{ ressource: 'gemme_brute', min: 1, max: 1 }], rares: [{ ressource: 'fragment_runique', chance: 0.2 }, { ressource: 'aigue_marine', chance: 0.15 }, { ressource: 'coeur_montagne', chance: 0.03 }], repousse: 240, densite: 2, bloque: true, etageMin: 10 },
  { id: 'veine_quartz', nom: 'Veine de quartz', royaume: 'mines', sprite: F(9), epuise: F(9, true), metier: 'minage', coups: 4, outil: 3, xp: 12, butin: [{ ressource: 'quartz', min: 1, max: 2 }], rares: [{ ressource: 'opale', chance: 0.06 }], repousse: 180, densite: 3, bloque: true, etageMin: 10 },
  { id: 'roche_dure', nom: 'Roche dure', royaume: 'mines', sprite: F(7), epuise: F(7, true), metier: 'minage', coups: 4, outil: 3, xp: 8, butin: [{ ressource: 'pierre', min: 3, max: 4 }, { ressource: 'charbon', min: 0, max: 1 }], rares: [{ ressource: 'fragment_runique', chance: 0.04 }], repousse: 90, densite: 8, bloque: true, etageMin: 15 },
  { id: 'filon_argent', nom: 'Filon d’argent', royaume: 'mines', sprite: F(8), epuise: F(8, true), metier: 'minage', coups: 5, outil: 3, xp: 15, butin: [{ ressource: 'minerai_argent', min: 1, max: 3 }], rares: [{ ressource: 'aigue_marine', chance: 0.05 }], repousse: 200, densite: 4, bloque: true, etageMin: 15 },
  { id: 'filon_obsidienne', nom: 'Coulée d’obsidienne', royaume: 'mines', sprite: F(10), epuise: F(10, true), metier: 'minage', coups: 5, outil: 4, xp: 18, butin: [{ ressource: 'obsidienne', min: 1, max: 2 }], rares: [{ ressource: 'larme_volcan', chance: 0.06 }], repousse: 240, densite: 4, bloque: true, etageMin: 20 },
  { id: 'roche_braise', nom: 'Roche de braise', royaume: 'mines', sprite: F(11), epuise: F(11, true), metier: 'minage', coups: 4, outil: 4, xp: 16, butin: [{ ressource: 'pierre_braise', min: 1, max: 2 }, { ressource: 'charbon', min: 0, max: 1 }], repousse: 200, densite: 4, bloque: true, etageMin: 20 },
  { id: 'coeur_cristal', nom: 'Cœur de cristal', royaume: 'mines', sprite: F(12), epuise: F(12, true), metier: 'minage', coups: 6, outil: 4, xp: 26, butin: [{ ressource: 'quartz', min: 2, max: 3 }, { ressource: 'gemme_brute', min: 1, max: 1 }], rares: [{ ressource: 'opale', chance: 0.12 }, { ressource: 'coeur_montagne', chance: 0.08 }], repousse: 300, densite: 2, bloque: true, etageMin: 25 },

  // Toundra Givrée
  { id: 'pin_enneige', nom: 'Pin enneigé', royaume: 'givre', sprite: H(96, 0, 48, 48), metier: 'bucheronnage', coups: 3, outil: 3, xp: 8, butin: [{ ressource: 'bois_pin', min: 2, max: 3 }, { ressource: 'resine', min: 0, max: 1 }], repousse: 100, densite: 9, bloque: true },
  { id: 'bloc_glace', nom: 'Bloc de glace', royaume: 'givre', sprite: R(0), epuise: R(1), metier: 'minage', coups: 3, outil: 2, xp: 8, butin: [{ ressource: 'glace', min: 1, max: 2 }], repousse: 100, densite: 6, bloque: true },
  { id: 'cristaux_givre', nom: 'Cristaux de givre', royaume: 'givre', sprite: R(2), epuise: R(3), metier: 'minage', coups: 4, outil: 3, xp: 12, butin: [{ ressource: 'cristal_givre', min: 1, max: 1 }], rares: [{ ressource: 'fragment_runique', chance: 0.25 }], repousse: 200, densite: 3, bloque: true },
  { id: 'buisson_givre', nom: 'Buisson de givre', royaume: 'givre', sprite: H(64, 48, 16, 16), epuise: H(48, 48, 16, 16), metier: 'cueillette', coups: 1, outil: 2, xp: 4, butin: [{ ressource: 'baie_givre', min: 1, max: 3 }], repousse: 90, densite: 6, bloque: true },

  // Rivage Englouti
  { id: 'dune', nom: 'Tas de sable', royaume: 'rivage', sprite: P('has_sable', 0, 16, 32, 16), metier: 'minage', coups: 2, outil: 1, xp: 5, butin: [{ ressource: 'sable', min: 2, max: 3 }], repousse: 70, densite: 8 },
  { id: 'algues', nom: 'Algues échouées', royaume: 'rivage', sprite: B2(0, 2), epuise: B2(1, 3), metier: 'cueillette', coups: 1, outil: 1, xp: 4, butin: [{ ressource: 'algue', min: 1, max: 3 }], repousse: 80, densite: 7 },
  { id: 'huitres', nom: 'Banc d’huîtres', royaume: 'rivage', sprite: P('ocean_poissons', 80, 48, 16, 16), estran: true, metier: 'peche', coups: 2, outil: 1, xp: 8, butin: [{ ressource: 'coquillage', min: 1, max: 2 }], rares: [{ ressource: 'perle', chance: 0.2 }], repousse: 150, densite: 4, bloque: true },
  { id: 'coquillages', nom: 'Coquillages', royaume: 'rivage', sprite: B1(0, 7), metier: 'cueillette', coups: 1, outil: 1, xp: 4, butin: [{ ressource: 'coquillage', min: 1, max: 2 }], rares: [{ ressource: 'perle', chance: 0.05 }], repousse: 90, densite: 6, estran: true },
  { id: 'palmier', nom: 'Palmier', royaume: 'rivage', sprite: B2(4, 0, 2, 2), metier: 'bucheronnage', coups: 3, outil: 1, xp: 6, butin: [{ ressource: 'bois_flotte', min: 1, max: 2 }], repousse: 110, densite: 6, bloque: true },
  { id: 'epave', nom: 'Barque échouée', royaume: 'rivage', sprite: B1(12, 12, 3, 2), metier: 'bucheronnage', coups: 4, outil: 2, xp: 10, butin: [{ ressource: 'bois_flotte', min: 2, max: 3 }], rares: [{ ressource: 'planche', chance: 0.3 }], repousse: 220, densite: 2, bloque: true, estran: true },

  // Plaine Astrale
  { id: 'amas_quartz', nom: 'Amas de quartz', royaume: 'astral', sprite: O(0), epuise: O(1), metier: 'minage', coups: 4, outil: 3, xp: 12, butin: [{ ressource: 'quartz_stellaire', min: 1, max: 2 }], repousse: 150, densite: 6, bloque: true },
  { id: 'meteorite', nom: 'Météorite', royaume: 'astral', sprite: O(2), epuise: O(3), metier: 'minage', coups: 5, outil: 4, xp: 15, butin: [{ ressource: 'metal_stellaire', min: 1, max: 2 }], rares: [{ ressource: 'fragment_runique', chance: 0.3 }], repousse: 200, densite: 4, bloque: true },
  { id: 'champignons_astraux', nom: 'Champignons astraux', royaume: 'astral', sprite: O(4), metier: 'cueillette', coups: 1, outil: 2, xp: 6, butin: [{ ressource: 'spore_lumineuse', min: 1, max: 2 }], repousse: 100, densite: 4 },

  // Port-Fanal (v1.6) : la Casse, les berges du canal, le Jardin des Plantes, les vieux quais et les rues.
  { id: 'tas_ferraille', nom: 'Tas de ferraille', royaume: 'ville', sprite: V('tas_ferraille'), epuise: V('tas_ferraille_vide'), metier: 'minage', coups: 4, outil: 2, xp: 10, butin: [{ ressource: 'ferraille', min: 2, max: 4 }], rares: [{ ressource: 'engrenage', chance: 0.08 }, { ressource: 'ressort', chance: 0.06 }], repousse: 110, densite: 8, bloque: true },
  { id: 'vieux_pneus', nom: 'Pile de vieux pneus', royaume: 'ville', sprite: V('vieux_pneus'), epuise: V('vieux_pneus_vide'), metier: 'cueillette', coups: 2, outil: 1, xp: 6, butin: [{ ressource: 'caoutchouc', min: 1, max: 2 }], repousse: 100, densite: 5, bloque: true },
  { id: 'hevea', nom: 'Hévéa', royaume: 'ville', sprite: V('hevea'), epuise: V('hevea_incise'), metier: 'cueillette', coups: 3, outil: 2, xp: 9, butin: [{ ressource: 'caoutchouc', min: 2, max: 3 }], repousse: 150, densite: 5, bloque: true },
  { id: 'berge_argile', nom: 'Berge d’argile', royaume: 'ville', sprite: V('berge_argile'), epuise: V('berge_argile_vide'), metier: 'minage', coups: 2, outil: 1, xp: 6, butin: [{ ressource: 'argile', min: 2, max: 3 }], repousse: 90, densite: 6 },
  { id: 'bloc_calcaire', nom: 'Bloc de quai', royaume: 'ville', sprite: V('bloc_calcaire'), epuise: V('bloc_calcaire_vide'), metier: 'minage', coups: 3, outil: 2, xp: 8, butin: [{ ressource: 'calcaire', min: 2, max: 3 }], rares: [{ ressource: 'fragment_runique', chance: 0.05 }], repousse: 110, densite: 6, bloque: true },
  { id: 'poubelle', nom: 'Poubelle renversée', royaume: 'ville', sprite: V('poubelle'), epuise: V('poubelle_vide'), metier: 'cueillette', coups: 1, xp: 4, butin: [{ ressource: 'ferraille', min: 0, max: 1 }, { ressource: 'papier', min: 0, max: 1 }], rares: [{ ressource: 'verre', chance: 0.2 }], repousse: 80, densite: 4, bloque: true },

  // ─── Royaumes étendus (après la fin de l'histoire) : n'apparaissent que dans les grandes cartes ───
  { id: 'chene_dore', nom: 'Chêne doré', royaume: 'bourg', etendu: true, sprite: X(0, 32, 32), metier: 'bucheronnage', coups: 4, outil: 5, xp: 18, butin: [{ ressource: 'bois_dore', min: 2, max: 3 }], repousse: 180, densite: 4, bloque: true },
  { id: 'fleur_lueur', nom: 'Fleur de lueur', royaume: 'bourg', etendu: true, sprite: X(32, 16, 16), metier: 'cueillette', coups: 1, outil: 2, xp: 8, butin: [{ ressource: 'petale_lueur', min: 1, max: 2 }], repousse: 120, densite: 5 },
  { id: 'cerisier_eternel', nom: 'Cerisier éternel', royaume: 'cerisiers', etendu: true, sprite: X(48, 48, 48), metier: 'bucheronnage', coups: 5, outil: 5, xp: 22, butin: [{ ressource: 'bois_cerisier', min: 2, max: 4 }, { ressource: 'petale_eternel', min: 1, max: 2 }], repousse: 220, densite: 2, bloque: true },
  { id: 'ruche_royale', nom: 'Ruche dorée', royaume: 'cerisiers', etendu: true, sprite: X(96, 32, 32), metier: 'cueillette', coups: 2, outil: 2, xp: 12, butin: [{ ressource: 'miel', min: 1, max: 2 }, { ressource: 'gelee_royale', min: 1, max: 1 }], repousse: 200, densite: 3, bloque: true },
  { id: 'cocon_lune', nom: 'Cocon de lune', royaume: 'brumes', etendu: true, sprite: X(128, 20, 23), metier: 'cueillette', coups: 2, outil: 5, xp: 18, butin: [{ ressource: 'soie_lune', min: 1, max: 2 }], repousse: 200, densite: 3 },
  { id: 'souche_ambre', nom: 'Souche d’ambre', royaume: 'brumes', etendu: true, sprite: X(148, 22, 18), metier: 'minage', coups: 3, outil: 3, xp: 12, butin: [{ ressource: 'ambre_ancien', min: 1, max: 2 }], repousse: 180, densite: 3, bloque: true },
  { id: 'glacier', nom: 'Glace éternelle', royaume: 'givre', etendu: true, sprite: X(170, 32, 32), metier: 'minage', coups: 5, outil: 5, xp: 22, butin: [{ ressource: 'glace_eternelle', min: 1, max: 2 }], rares: [{ ressource: 'cristal_givre', chance: 0.3 }], repousse: 220, densite: 3, bloque: true },
  { id: 'pin_aurore', nom: 'Pin d’aurore', royaume: 'givre', etendu: true, sprite: X(202, 48, 48), metier: 'bucheronnage', coups: 4, outil: 3, xp: 14, butin: [{ ressource: 'bois_pin', min: 2, max: 3 }, { ressource: 'resine_aurore', min: 1, max: 1 }], repousse: 180, densite: 3, bloque: true },
  { id: 'recif_corail', nom: 'Récif de corail', royaume: 'rivage', etendu: true, estran: true, sprite: X(250, 16, 16), metier: 'minage', coups: 3, outil: 4, xp: 16, butin: [{ ressource: 'corail', min: 1, max: 2 }], rares: [{ ressource: 'perle', chance: 0.15 }], repousse: 200, densite: 4, bloque: true },
  { id: 'epave_doree', nom: 'Épave du vieux port', royaume: 'rivage', etendu: true, sprite: X(266, 48, 32), metier: 'bucheronnage', coups: 5, outil: 3, xp: 16, butin: [{ ressource: 'bois_flotte', min: 2, max: 4 }, { ressource: 'planche', min: 1, max: 2 }], rares: [{ ressource: 'piece_ancienne', chance: 0.25 }], repousse: 260, densite: 2, bloque: true },
  { id: 'grand_meteore', nom: 'Grand météore', royaume: 'astral', etendu: true, sprite: X(314, 32, 32), metier: 'minage', coups: 6, outil: 5, xp: 26, butin: [{ ressource: 'fer_meteorique', min: 1, max: 2 }, { ressource: 'metal_stellaire', min: 0, max: 1 }], repousse: 260, densite: 2, bloque: true },
  { id: 'nebuleuse', nom: 'Fleur de nébuleuse', royaume: 'astral', etendu: true, sprite: X(346, 16, 16), metier: 'cueillette', coups: 1, outil: 5, xp: 12, butin: [{ ressource: 'poussiere_nebuleuse', min: 1, max: 2 }], repousse: 150, densite: 4 },
  { id: 'veine_lueur', nom: 'Veine de lueur', royaume: 'mines', etendu: true, sprite: P('etendu_filons', 0, 0, 16, 16), epuise: P('etendu_filons', 16, 0, 16, 16), metier: 'minage', coups: 5, outil: 4, xp: 20, butin: [{ ressource: 'cristal_lueur', min: 1, max: 2 }], rares: [{ ressource: 'gemme_brute', chance: 0.1 }], repousse: 240, densite: 3, bloque: true },
];

export const GISEMENT: Record<string, Gisement> = Object.fromEntries(GISEMENTS.map((g) => [g.id, g]));

// ─── Créatures : on les apaise avec du souffle, jamais de combat ───────
export const CREATURES: Creature[] = [
  { id: 'grenouille', nom: 'Grenouille chanteuse', royaume: 'cerisiers', essence: 'essence_florale', quantite: 1, souffle: 8, repos: 120, nombre: 6,
    visuel: { cle: 'grenouille', repos: 'grenouille_repos', deplacement: 'grenouille_saut', distance: 30 } },
  { id: 'esprit_brumes', nom: 'Esprit égaré', royaume: 'brumes', essence: 'essence_spectrale', quantite: 1, souffle: 10, repos: 150, nombre: 6,
    visuel: { cle: 'fantome', repos: 'fantome', teinte: '#b8a4f2', alpha: 0.8, flotte: true, distance: 44 } },
  { id: 'chauve_souris', nom: 'Chauve-souris des galeries', royaume: 'mines', essence: 'essence_tellurique', quantite: 1, souffle: 12, repos: 150, nombre: 6, visuel: { cle: 's4m_ennemis', repos: 'chauve_souris', flotte: true, distance: 56 } },
  { id: 'esprit_givre', nom: 'Esprit du givre', royaume: 'givre', essence: 'essence_givre', quantite: 1, souffle: 14, repos: 180, nombre: 5,
    visuel: { cle: 'has_glace', repos: 'esprit_givre_repos', deplacement: 'esprit_givre_marche', droite: true, distance: 34 } },
  { id: 'tortue', nom: 'Tortue des marées', royaume: 'rivage', essence: 'essence_marine', quantite: 1, souffle: 16, repos: 180, nombre: 4,
    visuel: { cle: 'ocean_poissons', repos: 'tortue_repos', distance: 18 } },
  { id: 'ondin', nom: 'Ondin des flaques', royaume: 'rivage', essence: 'essence_marine', quantite: 1, souffle: 16, repos: 200, nombre: 3,
    visuel: { cle: 'has_eau', repos: 'ondin_repos', deplacement: 'ondin_marche', droite: true, distance: 30 } },
  { id: 'feu_follet', nom: 'Feu follet', royaume: 'astral', essence: 'essence_astrale', quantite: 1, souffle: 18, repos: 200, nombre: 5,
    visuel: { cle: 'astral_feu_follet', repos: 'feu_follet', flotte: true, distance: 40 } },
  { id: 'tanuki', nom: 'Tanuki des toits', royaume: 'ville', essence: 'etincelle', quantite: 1, souffle: 20, repos: 240, nombre: 6,
    visuel: { cle: 'ville_passants', repos: 'tanuki_repos', deplacement: 'tanuki_marche', distance: 36 } },
  // Royaumes étendus (v0.9) : des cousins rares, touchés par la Lueur, qui donnent les matières des terres nouvelles
  { id: 'grenouille_doree', nom: 'Grenouille dorée', royaume: 'cerisiers', essence: 'petale_lueur', quantite: 2, souffle: 20, repos: 300, nombre: 3, etendu: true,
    visuel: { cle: 'grenouille', repos: 'grenouille_repos', deplacement: 'grenouille_saut', distance: 30, teinte: '#ffd34d' } },
  { id: 'esprit_lune', nom: 'Esprit de lune', royaume: 'brumes', essence: 'soie_lune', quantite: 1, souffle: 22, repos: 300, nombre: 3, etendu: true,
    visuel: { cle: 'fantome', repos: 'fantome', teinte: '#bfe0ff', alpha: 0.85, flotte: true, distance: 50 } },
  { id: 'esprit_aurore', nom: 'Esprit d’aurore', royaume: 'givre', essence: 'resine_aurore', quantite: 1, souffle: 24, repos: 300, nombre: 3, etendu: true,
    visuel: { cle: 'has_glace', repos: 'esprit_givre_repos', deplacement: 'esprit_givre_marche', droite: true, distance: 34, teinte: '#8ff5d2' } },
  { id: 'tortue_corail', nom: 'Tortue de corail', royaume: 'rivage', essence: 'corail', quantite: 1, souffle: 24, repos: 300, nombre: 3, etendu: true,
    visuel: { cle: 'ocean_poissons', repos: 'tortue_repos', distance: 18, teinte: '#ff9a8a' } },
  { id: 'follet_nebuleux', nom: 'Follet de nébuleuse', royaume: 'astral', essence: 'poussiere_nebuleuse', quantite: 1, souffle: 26, repos: 300, nombre: 3, etendu: true,
    visuel: { cle: 'astral_feu_follet', repos: 'feu_follet', flotte: true, distance: 46, teinte: '#ff9fe8' } },
];

export const CREATURE: Record<string, Creature> = Object.fromEntries(CREATURES.map((c) => [c.id, c]));

// ─── Décors : rien à récolter, juste de l'ambiance ─────────────────────
/** Décor Solaria en tuiles de 16 px (colonne, ligne) dans Ext_Obj_01 / Ext_Obj_02. */
const D1 = (c: number, r: number, l = 1, h = 1) => P('solaria_ext_obj1', c * 16, r * 16, l * 16, h * 16);
/** Jeune pousse : sa tige dépasse de la case d'origine (le rectangle remonte, l'emprise reste d'une case). */
const POUSSE: SpriteDef = { cle: 'solaria_ext_obj2', frame: -1, largeur: 1, hauteur: 1, px: [240, 139, 16, 17] };
const D2 = (c: number, r: number, l = 1, h = 1) => P('solaria_ext_obj2', c * 16, r * 16, l * 16, h * 16);
const FLEURS = { rouge: D2(8, 8), jaune: D2(9, 8), blanche: D2(10, 8), bleue: D2(11, 8), rouges: D2(8, 9), jaunes: D2(9, 9) };
const TOUFFES = [D2(12, 4), D2(13, 4), D2(14, 5), D2(15, 6)];

export const DECORS: Decor[] = [
  // Bourg d'Aube (World of Solaria)
  ...Object.values(FLEURS).map((sprite) => ({ royaume: 'bourg' as const, sprite, densite: 5, groupe: 3 })),
  ...TOUFFES.map((sprite) => ({ royaume: 'bourg' as const, sprite, densite: 4, groupe: 2 })),
  { royaume: 'bourg', sprite: D2(12, 8), densite: 2, groupe: 2 },
  { royaume: 'bourg', sprite: D2(8, 10), densite: 2 },
  { royaume: 'bourg', sprite: D2(9, 11), densite: 2 },
  { royaume: 'bourg', sprite: D2(10, 10), densite: 2 },
  { royaume: 'bourg', sprite: D2(8, 7), densite: 3 },
  { royaume: 'bourg', sprite: D1(6, 6), densite: 1 },
  { royaume: 'bourg', sprite: D1(4, 9), densite: 1 },
  { royaume: 'bourg', sprite: D2(12, 0, 1, 2), densite: 1 },
  { royaume: 'bourg', sprite: D2(10, 2, 1, 2), densite: 1, fonction: 'sapin_fete' },
  { royaume: 'bourg', sprite: D2(14, 10, 2, 2), densite: 4, place: 'rive' },
  { royaume: 'bourg', sprite: POUSSE, densite: 4, place: 'rive', groupe: 2 },
  // Bois des Cerisiers : fleurs pâles, champignons, roseaux au bord de l'eau
  { royaume: 'cerisiers', sprite: FLEURS.rouge, densite: 4, groupe: 3 },
  { royaume: 'cerisiers', sprite: FLEURS.blanche, densite: 5, groupe: 3 },
  { royaume: 'cerisiers', sprite: FLEURS.rouges, densite: 4, groupe: 2 },
  { royaume: 'cerisiers', sprite: FLEURS.bleue, densite: 2, groupe: 2 },
  ...TOUFFES.map((sprite) => ({ royaume: 'cerisiers' as const, sprite, densite: 3, groupe: 2 })),
  { royaume: 'cerisiers', sprite: D2(13, 8), densite: 2, groupe: 2 },
  { royaume: 'cerisiers', sprite: D2(8, 10), densite: 2 },
  { royaume: 'cerisiers', sprite: P('solaria_arbres1', 224, 192, 32, 32), densite: 1 },
  { royaume: 'cerisiers', sprite: D2(14, 10, 2, 2), densite: 3, place: 'rive' },
  { royaume: 'cerisiers', sprite: POUSSE, densite: 3, place: 'rive', groupe: 2 },
  // Forêt des Brumes : arbres morts, souches, roches d'automne, champignons en ronds
  { royaume: 'brumes', sprite: D2(8, 0, 2, 2), densite: 2 },
  { royaume: 'brumes', sprite: D2(12, 2, 1, 2), densite: 2 },
  { royaume: 'brumes', sprite: D2(13, 2, 1, 2), densite: 2 },
  { royaume: 'brumes', sprite: D2(10, 11), densite: 2, groupe: 2 },
  { royaume: 'brumes', sprite: D2(11, 11), densite: 2 },
  { royaume: 'brumes', sprite: D2(12, 9), densite: 3, groupe: 3 },
  { royaume: 'brumes', sprite: D2(13, 9), densite: 2, groupe: 2 },
  { royaume: 'brumes', sprite: D1(6, 5), densite: 2 },
  { royaume: 'brumes', sprite: D1(6, 8, 1, 2), densite: 1 },
  { royaume: 'brumes', sprite: D2(14, 10, 2, 2), densite: 3, place: 'rive' },
  // Mines Profondes (planche S4M, vue de côté)
  { royaume: 'mines', sprite: P('s4m_objets', 144, 96, 8, 16), densite: 5, place: 'plafond' },
  { royaume: 'mines', sprite: P('s4m_objets', 152, 104, 7, 7), densite: 3, place: 'plafond' },
  { royaume: 'mines', sprite: P('s4m_objets', 124, 192, 5, 8), densite: 4, place: 'mur' },
  { royaume: 'mines', sprite: P('s4m_objets', 157, 124, 11, 12), densite: 3, place: 'sol' },
  { royaume: 'mines', sprite: P('s4m_objets', 56, 104, 9, 9), densite: 1, place: 'sol' },
  { royaume: 'mines', sprite: P('s4m_objets', 170, 163, 5, 5), densite: 2, place: 'sol' },
  { royaume: 'mines', sprite: P('s4m_objets', 216, 128, 24, 16), densite: 1, place: 'sol' },
  { royaume: 'mines', sprite: P('s4m_objets', 112, 112, 16, 16), densite: 1, place: 'sol' },
  { royaume: 'mines', sprite: { ...P('s4m_objets', 128, 98, 16, 38), hauteur: 2 }, densite: 2, place: 'sol' },
  { royaume: 'brumes', sprite: P('bougies', 0, 0, 16, 16), densite: 3, fonction: 'bougie' },
  { royaume: 'brumes', sprite: P('bougies', 16, 0, 16, 16), densite: 3, fonction: 'bougie' },
  { royaume: 'brumes', sprite: P('bougies', 32, 0, 16, 16), densite: 2, fonction: 'bougie' },
  { royaume: 'brumes', sprite: P('brumes_arbres', 129, 72, 46, 24), densite: 2 },
  { royaume: 'brumes', sprite: P('brumes_arbres', 102, 48, 18, 15), densite: 2 },
  { royaume: 'brumes', sprite: P('brumes_arbres', 209, 68, 14, 10), densite: 4 },
  { royaume: 'brumes', sprite: P('toiles', 80, 20, 16, 11), densite: 3 },
  { royaume: 'brumes', sprite: P('toiles', 2, 6, 43, 35), densite: 1, fonction: 'toile' },
  { royaume: 'brumes', sprite: P('steles', 64, 0, 16, 16), densite: 1, fonction: 'stele' },
  { royaume: 'brumes', sprite: P('toiles', 86, 36, 20, 24), densite: 1, fonction: 'cocon' },
  // Toundra Givrée (Sprout winter) : sapins, bonshommes et chats de neige, fleurs d'hiver
  { royaume: 'givre', sprite: H(144, 0, 48, 48), densite: 3 },
  { royaume: 'givre', sprite: H(48, 0, 48, 48), densite: 2 },
  { royaume: 'givre', sprite: H(0, 48, 16, 32), densite: 3, groupe: 2 },
  { royaume: 'givre', sprite: H(16, 48, 32, 32), densite: 3 },
  { royaume: 'givre', sprite: H(48, 48, 16, 16), densite: 3, groupe: 2 },
  { royaume: 'givre', sprite: H(144, 48, 16, 16), densite: 1, fonction: 'bonhomme' },
  { royaume: 'givre', sprite: H(160, 48, 16, 16), densite: 1, fonction: 'bonhomme' },
  { royaume: 'givre', sprite: H(176, 48, 16, 16), densite: 1, fonction: 'bonhomme' },
  { royaume: 'givre', sprite: H(112, 64, 16, 32), densite: 1, fonction: 'bonhomme' },
  { royaume: 'givre', sprite: H(96, 48, 16, 16), densite: 1, fonction: 'chat_neige' },
  { royaume: 'givre', sprite: H(112, 48, 16, 16), densite: 1, fonction: 'chat_neige' },
  { royaume: 'givre', sprite: H(128, 48, 16, 16), densite: 1, fonction: 'chat_neige' },
  { royaume: 'givre', sprite: H(160, 64, 16, 16), densite: 2, groupe: 2 },
  { royaume: 'givre', sprite: H(176, 64, 16, 16), densite: 2, groupe: 2 },
  { royaume: 'givre', sprite: H(144, 80, 16, 16), densite: 3, groupe: 3 },
  { royaume: 'givre', sprite: H(160, 80, 16, 16), densite: 3, groupe: 3 },
  { royaume: 'givre', sprite: H(176, 80, 16, 16), densite: 2, groupe: 3 },
  // Rivage Englouti (World of Solaria) : palmiers, bois flotté, coquillages, filets et barques
  { royaume: 'rivage', sprite: B2(0, 0, 2, 2), densite: 4 }, // palmier sans noix (celui aux noix de coco se récolte)
  { royaume: 'rivage', sprite: B2(6, 1), densite: 1 },
  { royaume: 'rivage', sprite: B2(0, 3, 1, 2), densite: 2 },
  { royaume: 'rivage', sprite: B2(1, 4), densite: 3, groupe: 3 },
  { royaume: 'rivage', sprite: B2(1, 2), densite: 3, groupe: 2 },
  { royaume: 'rivage', sprite: { ...P('solaria_plage_obj1', 240, 194, 16, 30), largeur: 2 }, densite: 2, place: 'rive' },
  { royaume: 'rivage', sprite: B1(14, 14, 2, 2), densite: 1, place: 'rive' },
  { royaume: 'rivage', sprite: B1(2, 7), densite: 2, groupe: 2 },
  { royaume: 'rivage', sprite: B1(3, 7), densite: 2, groupe: 2 },
  { royaume: 'rivage', sprite: B1(12, 11), densite: 1 },
  { royaume: 'rivage', sprite: B1(8, 10), densite: 1, fonction: 'casier' },
  { royaume: 'rivage', sprite: B1(0, 10), densite: 1, fonction: 'tonneau' },
  { royaume: 'rivage', sprite: { ...P('solaria_plage_obj1', 80, 118, 16, 26), hauteur: 1 }, densite: 1 },
  { royaume: 'rivage', sprite: { ...P('solaria_plage_obj1', 132, 188, 24, 36), hauteur: 2 }, densite: 1, place: 'rive', fonction: 'barque' },

  // Plaine Astrale : arbres bleu nuit, buissons de lueur, et un rare arbre couronné d'étoile.
  { royaume: 'astral', sprite: N(0, 0, 48, 48), densite: 3 },
  { royaume: 'astral', sprite: N(48, 0, 48, 48), densite: 2 },
  { royaume: 'astral', sprite: N(144, 0, 48, 48), densite: 2 },
  { royaume: 'astral', sprite: { ...N(196, 8, 40, 56), hauteur: 3 }, densite: 1, fonction: 'arbre_etoile' },
  { royaume: 'astral', sprite: N(0, 48, 16, 32), densite: 3, groupe: 2 },
  { royaume: 'astral', sprite: N(16, 48, 32, 32), densite: 2 },
  { royaume: 'astral', sprite: N(48, 48, 16, 16), densite: 3, groupe: 2 },
  { royaume: 'astral', sprite: N(64, 48, 16, 16), densite: 2, groupe: 2 },
  { royaume: 'astral', sprite: N(144, 80, 16, 16), densite: 3, groupe: 3 },
  { royaume: 'astral', sprite: N(160, 80, 16, 16), densite: 3, groupe: 3 },
  { royaume: 'astral', sprite: N(176, 80, 16, 16), densite: 2, groupe: 3 },
];

// ─── Reliques : 4 par royaume, très rares, à chercher dans un gisement précis ──
export const RELIQUES: Relique[] = [
  { id: 'rel_miroir', royaume: 'bourg', source: 'decombres', chance: 0.04 },
  { id: 'rel_lyre', royaume: 'bourg', source: 'decombres', chance: 0.03 },
  { id: 'rel_carte', royaume: 'bourg', source: 'chene', chance: 0.015 },
  { id: 'rel_trousseau', royaume: 'bourg', source: 'rocher', chance: 0.02 },
  { id: 'rel_ocarina', royaume: 'cerisiers', source: 'grand_cerisier', chance: 0.06 },
  { id: 'rel_flute', royaume: 'cerisiers', source: 'cerisier', chance: 0.02 },
  { id: 'rel_collier', royaume: 'cerisiers', source: 'ruche', chance: 0.04 },
  { id: 'rel_herbier', royaume: 'cerisiers', source: 'buisson_rose', chance: 0.02 },
  { id: 'rel_sablier', royaume: 'brumes', source: 'tombe_runique', chance: 0.05 },
  { id: 'rel_grimoire', royaume: 'brumes', source: 'arbre_mort', chance: 0.02 },
  { id: 'rel_de', royaume: 'brumes', source: 'toile', chance: 0.02 },
  { id: 'rel_carte_tarot', royaume: 'brumes', source: 'champignons_brume', chance: 0.02 },
  { id: 'rel_pioche', royaume: 'mines', source: 'roche_mine', chance: 0.015 },
  { id: 'rel_couronne', royaume: 'mines', source: 'filon_or', chance: 0.06 },
  { id: 'rel_coffre', royaume: 'mines', source: 'geode', chance: 0.05 },
  { id: 'rel_tresor', royaume: 'mines', source: 'filon_cuivre', chance: 0.02 },
  { id: 'rel_cor', royaume: 'givre', source: 'pin_enneige', chance: 0.02 },
  { id: 'rel_bague', royaume: 'givre', source: 'cristaux_givre', chance: 0.05 },
  { id: 'rel_lune', royaume: 'givre', source: 'bloc_glace', chance: 0.02 },
  { id: 'rel_chapelet', royaume: 'givre', source: 'buisson_givre', chance: 0.02 },
  { id: 'rel_botte', royaume: 'rivage', source: 'epave', chance: 0.04 },
  { id: 'rel_epave', royaume: 'rivage', source: 'epave', chance: 0.02 },
  { id: 'rel_hamecon', royaume: 'rivage', source: 'huitres', chance: 0.03 },
  { id: 'rel_tortue', royaume: 'rivage', source: 'dune', chance: 0.015 },
  { id: 'rel_telescope', royaume: 'astral', source: 'meteorite', chance: 0.04 },
  { id: 'rel_aube', royaume: 'astral', source: 'amas_quartz', chance: 0.03 },
  { id: 'rel_soleil', royaume: 'astral', source: 'champignons_astraux', chance: 0.02 },
  { id: 'rel_crepuscule', royaume: 'astral', source: 'meteorite', chance: 0.03 },
  { id: 'rel_ticket', royaume: 'ville', source: 'poubelle', chance: 0.03 },
  { id: 'rel_montre', royaume: 'ville', source: 'tas_ferraille', chance: 0.025 },
  { id: 'rel_disque', royaume: 'ville', source: 'vieux_pneus', chance: 0.03 },
  { id: 'rel_cle_ville', royaume: 'ville', source: 'bloc_calcaire', chance: 0.02 },
];
