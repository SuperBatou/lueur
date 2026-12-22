// La page d'accueil : le héros traverse les royaumes endormis, sa lanterne à la main. Devant lui, la nuit ;
// derrière lui, la Lueur revient. Tout est dessiné dans un petit canvas à la taille des pixels du jeu, agrandi par le CSS.
// On n'y voit que ce que la partie connaît déjà (royaumes visités, bâtiments relevés, habitants arrivés) ; le reste
// se devine dans une lande de nuit. Dessin fait avec les planches du jeu (elles resservent ensuite telles quelles). Aucun Phaser ici : la partie n'est pas encore lancée.
import { asset } from '../assets.ts';
import { COLONNES_HEROS, LARGEUR_HEROS, type HerosId } from '../data/heros.ts';
import { GISEMENT, ROYAUME, ROYAUMES } from '../data/monde.ts';
import type { RoyaumeId, SpriteDef } from '../data/types.ts';
import { ENSEIGNES_VILLE, OBJETS_VILLE, PASSANTS_VILLE, type NomVille } from '../data/ville-planche.ts';
import { AUTOTILE_PLEIN, cleAutotile } from '../monde/autotile.ts';

const T = 16;
const LARGEUR = 448;            // largeur d'un royaume dans le décor
const SOL = 112;                // hauteur de la bande de sol
const HAUT = 250;               // place au-dessus du sol pour les bâtiments (le phare)
const PIED = 66;                // les pieds du héros, depuis le haut du sol
const VITESSE = 26;             // pixels du jeu par seconde
const DEPART = 236;             // on commence devant le Foyer du Bourg d'Aube
const IMAGE_MS = 1000 / 30;

type Rect = readonly [number, number, number, number];
/** Un décor posé : planche, rectangle, milieu (depuis le bord gauche du royaume) et pied (depuis le haut du sol). */
interface Pose { cle: string; r: Rect; x: number; y: number; chantier?: string; ombre?: boolean }
interface Anime extends Pose { cadres: Rect[]; ips: number; flotte?: number; miroir?: boolean }
interface Lampe { x: number; y: number; r: number; c: string }
/** Un royaume visité, ou la lande de nuit qui cache tous les autres. */
type Pays = RoyaumeId | 'nuit';
/** Ce que la page a le droit de montrer. */
export interface Vue {
  heros: HerosId;
  connus: readonly RoyaumeId[];
  etendu: boolean;                      // les royaumes étendus, après la fin de l'histoire
  villeAllumee: boolean;                // les réverbères de Port-Fanal
  releve(chantier: string): number;     // 0 : en ruine, 1 : debout
  etape(chantier: string): number;
  present(pnj: string): boolean;
}
interface Scene { fixes: Pose[]; animes: Anime[]; lampes: Lampe[] }

/** Adresse d'une planche d'après sa clé Phaser (voir Boot.ts). */
function adresse(cle: string): string {
  const m = /^(solaria|ville|toundra|astral|s4m|etendu|has)_(.+)$/.exec(cle);
  return asset(m ? `assets/${m[1]}/${m[2]}.png` : cle.includes('/') ? `assets/${cle}.png` : `assets/sprout/${cle}.png`);
}

const planches = new Map<string, HTMLImageElement>();
async function charger(cles: Iterable<string>) {
  await Promise.all([...new Set(cles)].map(async (cle) => {
    const im = new Image();
    im.src = adresse(cle);
    await im.decode();
    planches.set(cle, im);
  }));
}

// ─── Le décor de chaque royaume ────────────────────────────────────────
const fixe = (cle: string, r: Rect, x: number, y: number): Pose => ({ cle, r, x, y });
const gis = (id: string, x: number, y: number): Pose => {
  const s: SpriteDef = GISEMENT[id].sprite;
  if (s.px) return fixe(s.cle, s.px, x, y);
  const colonnes = COLONNES_PLANCHE[s.cle];
  return fixe(s.cle, [(s.frame % colonnes) * T, Math.floor(s.frame / colonnes) * T, s.largeur * T, s.hauteur * T], x, y);
};
const COLONNES_PLANCHE: Record<string, number> = { biome_bourg: 9, biome_cerisiers: 10, ruche: 2 };
const ville = (nom: NomVille, x: number, y: number): Pose => fixe('ville_objets', OBJETS_VILLE[nom], x, y);
/** `n` cadres de `l` × `h` à la suite sur une ligne de la planche. */
const suite = (l: number, h: number, ligne: number, n: number, debut = 0): Rect[] => Array.from({ length: n }, (_, k) => [(debut + k) * l, ligne * h, l, h] as const);
const anime = (cle: string, cadres: Rect[], ips: number, x: number, y: number, o: Partial<Anime> = {}): Anime => ({ cle, r: cadres[0], cadres, ips, x, y, ...o });
/** Un habitant (planches de 48 px, les pieds à 32 px du haut). */
const habitant = (nom: string, x: number, y: number) => anime(`habitants/${nom}`, suite(48, 48, 0, 6), 6, x, y + 16);
const O1 = (c: number, r: number, l = 1, h = 1): Rect => [c * T, r * T, l * T, h * T];
const LAMPADAIRE = O1(4, 2, 1, 2);
const FLEURS = [8, 9, 10, 11].map((c) => O1(c, 8)).concat([O1(8, 9), O1(9, 9)]);
const feu = (x: number, y: number) => anime('feu', suite(16, 16, 0, 16), 12, x, y);

const semer = (cle: string, rects: readonly Rect[], places: readonly (readonly [number, number])[]): Pose[] =>
  places.map(([x, y], k) => fixe(cle, rects[k % rects.length], x, y));

const si = <X>(condition: boolean, ...choses: X[]): X[] => (condition ? choses : []);
const batiment = (chantier: string, cle: string, r: Rect, x: number, y: number): Pose => ({ ...fixe(cle, r, x, y), chantier });
const ombre = (p: Pose): Pose => ({ ...p, ombre: true });

const scenesDe = (v: Vue): Record<Pays, Scene> => ({
  bourg: {
    fixes: [
      gis('chene', 16, 24), gis('pommier', 150, 22), gis('chene', 184, 18), gis('chene', 306, 20), gis('pommier', 336, 24), gis('chene', 432, 20),
      batiment('forge', 'solaria_forge', [0, 18, 128, 110], 86, 40), batiment('foyer', 'solaria_maisons1', [16, 21, 80, 97], 236, 40), batiment('echoppe', 'solaria_maisons4', [144, 5, 96, 113], 382, 40),
      fixe('solaria_ext_obj1', LAMPADAIRE, 180, 48), fixe('solaria_ext_obj1', LAMPADAIRE, 298, 48),
      fixe('solaria_ext_obj1', O1(6, 11), 158, 46), fixe('solaria_ext_obj1', O1(6, 7), 322, 46),
      ...semer('solaria_ext_obj2', FLEURS, [[30, 100], [44, 104], [130, 98], [212, 102], [226, 98], [300, 104], [352, 98], [366, 102], [430, 100]]),
      gis('rocher', 170, 104), gis('fraisier', 266, 104),
    ],
    animes: [
      ...si(v.etape('foyer') >= 2, feu(284, 46)), ...si(v.present('anselme'), habitant('anselme', 128, 48)),
      anime('solaria/animaux/poule_blanche', suite(48, 48, 1, 4), 5, 330, 118), anime('solaria/animaux/coq', suite(48, 48, 1, 4), 4, 76, 122),
    ],
    lampes: [
      { x: 180, y: 22, r: 26, c: '#ffd27a' }, { x: 298, y: 22, r: 26, c: '#ffd27a' }, ...si(v.etape('foyer') >= 2, { x: 284, y: 36, r: 30, c: '#ff9b4a' }),
      ...si(v.releve('foyer') >= 1, { x: 236, y: 26, r: 34, c: '#ffc46a' }), ...si(v.releve('forge') >= 1, { x: 120, y: 26, r: 22, c: '#ff8a3a' }), ...si(v.releve('echoppe') >= 1, { x: 382, y: 24, r: 34, c: '#ffc46a' }),
    ],
  },
  cerisiers: {
    fixes: [
      gis('grand_cerisier', 34, 22), gis('cerisier', 78, 18), gis('grand_cerisier', 122, 34), gis('jeune_cerisier', 160, 24), gis('grand_cerisier', 212, 24),
      gis('cerisier', 252, 38), gis('grand_cerisier', 296, 20), gis('cerisier', 338, 32), gis('jeune_cerisier', 370, 20), gis('grand_cerisier', 408, 30),
      gis('ruche', 176, 46), gis('buisson_rose', 60, 44), gis('buisson_rose', 318, 46), gis('champignons_roses', 232, 48), gis('champignons_roses', 384, 48),
      gis('souche_runique', 90, 102), gis('buisson_rose', 262, 106), ...semer('solaria_ext_obj2', FLEURS, [[24, 100], [140, 104], [154, 98], [214, 102], [330, 100], [344, 104], [410, 100]]),
    ],
    animes: [
      anime('grenouille', suite(16, 16, 2, 14), 8, 144, 50), anime('grenouille', suite(16, 16, 2, 14), 8, 292, 104, { miroir: true }),
      anime('abeille', suite(16, 16, 0, 8), 12, 190, 24, { flotte: 5 }), anime('abeille', suite(16, 16, 0, 8), 12, 166, 14, { flotte: 7, miroir: true }),
    ],
    lampes: [{ x: 176, y: 34, r: 24, c: '#ffd27a' }, { x: 296, y: 0, r: 40, c: '#ff9fc8' }, { x: 122, y: 10, r: 40, c: '#ff9fc8' }],
  },
  brumes: {
    fixes: [
      gis('erable_ambre', 30, 24), gis('vieil_arbre', 78, 32), gis('erable_ambre', 128, 20), gis('arbre_mort', 170, 34), gis('erable_ambre', 214, 26),
      gis('vieil_arbre', 266, 24), gis('erable_ambre', 314, 34), gis('arbre_mort', 358, 24), gis('erable_ambre', 408, 28),
      gis('tombe_runique', 104, 44), fixe('steles', [64, 0, 16, 16], 190, 46), gis('tombe_runique', 238, 44), fixe('steles', [80, 16, 16, 16], 292, 46),
      gis('toile', 344, 46), gis('cocon', 52, 44), fixe('bougies', [32, 0, 16, 16], 122, 48), fixe('bougies', [16, 0, 16, 16], 254, 48),
      gis('champignons_brume', 150, 102), gis('buisson_ambre', 70, 104), gis('buisson_ambre', 226, 100), gis('jeune_erable', 384, 48), gis('champignons_brume', 330, 104), fixe('bougies', [0, 0, 16, 16], 280, 104),
    ],
    animes: [
      anime('fantome', suite(16, 16, 0, 10), 6, 148, 34, { flotte: 4 }), anime('fantome', suite(16, 16, 0, 10), 6, 276, 18, { flotte: 6, miroir: true }), anime('fantome', suite(16, 16, 0, 10), 6, 372, 40, { flotte: 5 }),
    ],
    lampes: [{ x: 122, y: 40, r: 22, c: '#ffc46a' }, { x: 254, y: 40, r: 22, c: '#ffc46a' }, { x: 148, y: 24, r: 26, c: '#c9b6ff' }, { x: 276, y: 8, r: 26, c: '#c9b6ff' }, { x: 372, y: 30, r: 26, c: '#c9b6ff' }],
  },
  mines: {
    fixes: [
      ...['filon_cuivre', 'roche_mine', 'filon_or', 'geode'].map((id, k) => gis(id, 44 + k * 16, 30)),
      ...['roche_mine', 'filon_or', 'veine_quartz'].map((id, k) => gis(id, 60 + k * 16, 14)),
      ...['filon_fer', 'geode', 'roche_mine', 'filon_cuivre'].map((id, k) => gis(id, 214 + k * 16, 30)),
      ...['veine_quartz', 'filon_or'].map((id, k) => gis(id, 230 + k * 16, 14)),
      ...['coeur_cristal', 'roche_braise', 'filon_argent'].map((id, k) => gis(id, 368 + k * 16, 30)), gis('coeur_cristal', 384, 14),
      fixe('s4m_objets', [157, 124, 11, 12], 130, 44), fixe('s4m_objets', [56, 104, 9, 9], 196, 46), fixe('s4m_objets', [157, 124, 11, 12], 300, 46), fixe('s4m_objets', [128, 98, 16, 38], 116, 44), fixe('s4m_objets', [128, 98, 16, 38], 344, 44),
      gis('rocher', 80, 104), fixe('s4m_objets', [157, 124, 11, 12], 256, 102), gis('rocher', 336, 102),
    ],
    animes: [
      anime('s4m_ennemis', suite(30, 30, 6, 4), 10, 172, -22, { flotte: 8 }), anime('s4m_ennemis', suite(30, 30, 6, 4), 9, 306, -38, { flotte: 10, miroir: true }),
    ],
    lampes: [{ x: 116, y: 12, r: 32, c: '#ffc46a' }, { x: 344, y: 12, r: 32, c: '#ffc46a' }, { x: 160, y: 24, r: 34, c: '#ff9b4a' }, { x: 130, y: 38, r: 18, c: '#4fe0d0' }, { x: 300, y: 40, r: 18, c: '#4fe0d0' }, { x: 384, y: 10, r: 26, c: '#ffd27a' }],
  },
  givre: {
    fixes: [
      gis('pin_enneige', 30, 22), fixe('toundra_hiver', [48, 0, 48, 48], 76, 32), gis('pin_enneige', 126, 20), fixe('toundra_hiver', [144, 0, 48, 48], 172, 28),
      gis(v.etendu ? 'pin_aurore' : 'pin_enneige', 224, 38), gis('pin_enneige', 276, 22), fixe('toundra_hiver', [48, 0, 48, 48], 322, 34), gis('pin_enneige', 370, 20), fixe('toundra_hiver', [144, 0, 48, 48], 416, 30),
      fixe('toundra_hiver', [112, 64, 16, 32], 104, 48), fixe('toundra_hiver', [96, 48, 16, 16], 200, 50), fixe('toundra_hiver', [144, 48, 16, 16], 348, 50),
      gis('bloc_glace', 150, 48), gis('cristaux_givre', 296, 48), gis('cristaux_givre', 60, 104), gis('buisson_givre', 190, 104), gis('bloc_glace', 322, 104), gis('buisson_givre', 392, 100),
    ],
    animes: [
      feu(252, 50), anime('has/elementaire_glace', suite(16, 16, 0, 4), 5, 134, 50), anime('has/elementaire_glace', suite(16, 16, 0, 4), 5, 390, 48),
      anime('solaria/animaux/lapin_blanc', suite(48, 48, 1, 4), 5, 272, 120),
    ],
    lampes: [{ x: 252, y: 42, r: 32, c: '#ff9b4a' }, ...si(v.etendu, { x: 224, y: 14, r: 30, c: '#8ff5d2' }), { x: 296, y: 40, r: 24, c: '#8fd0ff' }, { x: 60, y: 96, r: 24, c: '#8fd0ff' }],
  },
  rivage: {
    fixes: [
      gis('palmier', 34, 34), gis('palmier', 84, 26), gis('epave', 146, 44), gis('palmier', 206, 32), gis('palmier', 238, 40), gis('epave', 330, 46), gis('palmier', 390, 28), gis('palmier', 420, 38),
      gis('algues', 62, 46), gis('coquillages', 108, 48), gis('dune', 280, 48), gis('coquillages', 366, 48),
      gis('coquillages', 40, 104), gis('algues', 132, 104), gis('dune', 224, 104), gis('coquillages', 304, 100), gis('algues', 384, 104),
    ],
    animes: [
      anime('ocean/poissons', [[128, 0, 16, 16]], 1, 180, 50), anime('ocean/poissons', [[128, 0, 16, 16]], 1, 262, 102), anime('has/elementaire_eau', suite(16, 16, 0, 4), 5, 304, 48),
      ...si(v.present('pipette'), habitant('pipette', 110, 46)),
    ],
    lampes: [{ x: 304, y: 40, r: 26, c: '#5fe0c8' }, { x: 146, y: 36, r: 24, c: '#ffd27a' }],
  },
  astral: {
    fixes: [
      fixe('astral_decors', [0, 0, 48, 48], 28, 22), fixe('astral_decors', [48, 0, 48, 48], 80, 32), fixe('astral_decors', [144, 0, 48, 48], 132, 20), fixe('astral_decors', [196, 8, 40, 56], 196, 40),
      fixe('astral_decors', [48, 0, 48, 48], 250, 22), fixe('astral_decors', [0, 0, 48, 48], 302, 34), fixe('astral_decors', [144, 0, 48, 48], 354, 20), fixe('astral_decors', [16, 48, 32, 32], 408, 34),
      gis('amas_quartz', 56, 48), gis('meteorite', 166, 48), gis('champignons_astraux', 226, 48), gis('amas_quartz', 330, 48), gis(v.etendu ? 'grand_meteore' : 'meteorite', 382, 50),
      gis('champignons_astraux', 110, 104), gis('amas_quartz', 214, 104), gis(v.etendu ? 'nebuleuse' : 'champignons_astraux', 280, 100), gis('meteorite', 350, 104),
    ],
    animes: [anime('astral_feu_follet', suite(16, 16, 0, 4), 7, 108, 40, { flotte: 6 }), anime('astral_feu_follet', suite(16, 16, 0, 4), 7, 274, 26, { flotte: 8 }), anime('astral_feu_follet', suite(16, 16, 0, 4), 7, 420, 44, { flotte: 5 })],
    lampes: [{ x: 196, y: -10, r: 34, c: '#ffe9a8' }, { x: 108, y: 30, r: 26, c: '#c79bff' }, { x: 274, y: 16, r: 26, c: '#c79bff' }, { x: 420, y: 34, r: 26, c: '#c79bff' }, { x: 56, y: 40, r: 22, c: '#9fc4ff' }, { x: 330, y: 40, r: 22, c: '#9fc4ff' }],
  },
  ville: {
    fixes: [
      ville('platane', 14, 26), ville('maison_bleue', 58, 34), { ...ville('boutique', 138, 34), chantier: 'boutique' }, ville('immeuble_orange', 232, 34), ville('platane', 292, 26), ville('phare', 368, 38),
      ville(v.villeAllumee ? 'lampadaire_allume' : 'lampadaire', 94, 46), ville('jardiniere', 138, 48), ville(v.villeAllumee ? 'lampadaire_allume' : 'lampadaire', 184, 46), ville('banc', 262, 46), ville(v.villeAllumee ? 'lampadaire_allume' : 'lampadaire', 304, 46), ville('caisses', 432, 46), ville('tonneau', 414, 48),
      ville('jardiniere', 60, 108), ville('caisse', 166, 108), ville('bouee', 316, 110), ville('cordage', 344, 106), ville('banc', 230, 108),
    ],
    animes: [
      anime('ville_passants', suite(16, 16, 0, 4), 4, 112, 48), anime('ville_passants', suite(16, 16, 0, 4, 8), 4, 210, 48), ...si(v.present('margot'), habitant('margot', 326, 46)),
      anime('ville_passants', suite(16, 16, 0, 4, (PASSANTS_VILLE.length - 1) * 4), 4, 282, 104),
    ],
    lampes: si(v.villeAllumee, { x: 94, y: 22, r: 28, c: '#ffc46a' }, { x: 184, y: 22, r: 28, c: '#ffc46a' }, { x: 304, y: 22, r: 28, c: '#ffc46a' }, { x: 138, y: 18, r: 30, c: '#ffc46a' }, { x: 368, y: -160, r: 60, c: '#ffe9a8' }),
  },
  // La lande de nuit : des silhouettes et des portails éteints. Rien n'y dit ce qu'il y a derrière.
  nuit: {
    fixes: [
      ...([[24, 22], [66, 30], [150, 20], [190, 32], [262, 20], [300, 28], [388, 22], [428, 30]] as const).map(([x, y]) => ombre(gis('chene', x, y))),
      fixe('arche', [1, 3, 30, 20], 108, 44), fixe('arche', [1, 3, 30, 20], 228, 46), fixe('arche', [1, 3, 30, 20], 346, 44),
      ...([[50, 48], [168, 104], [284, 48], [402, 102]] as const).map(([x, y]) => ombre(gis('rocher', x, y))),
    ],
    animes: [],
    lampes: [108, 228, 346].map((x) => ({ x, y: 36, r: 26, c: '#9d7bff' })),
  },
});

const SOLS: Record<Pays, { plein: string; bord: string }> = {
  bourg: { plein: '#1ebc73', bord: '#14805a' }, cerisiers: { plein: '#c0e09a', bord: '#86b583' }, brumes: { plein: '#d9a066', bord: '#a56f50' }, mines: { plein: '#4a4560', bord: '#2a2738' },
  givre: { plein: '#f2f3e8', bord: '#a9d8c4' }, rivage: { plein: '#fcb955', bord: '#d98d45' }, astral: { plein: '#463c84', bord: '#2f2a63' }, ville: { plein: '#9babb2', bord: '#625565' },
  nuit: { plein: '#4b4770', bord: '#2c2950' },
};

const hasard = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const modulo = (a: number, n: number) => ((a % n) + n) % n;
const toile = (l: number, h: number) => { const c = document.createElement('canvas'); c.width = l; c.height = h; return c; };
const crayon = (c: HTMLCanvasElement) => { const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; return g; };

/** Le sol d'un royaume, avec un peu de marge à gauche et à droite pour fondre les bords. */
function dessinerSol(id: Pays): HTMLCanvasElement {
  const c = toile(LARGEUR + 32, SOL);
  const g = crayon(c);
  g.fillStyle = SOLS[id].plein;
  g.fillRect(0, 0, c.width, SOL);
  const tuile = (cle: string, sx: number, sy: number, x: number, y: number) => g.drawImage(planches.get(cle)!, sx, sy, T, T, x, y, T, T);
  const sprout = ({ cerisiers: 'sol_cerisiers', brumes: 'sol_brumes', givre: 'sol_givre', astral: 'astral_sol' } as Partial<Record<Pays, string>>)[id];
  for (let ty = 0; ty < SOL / T; ty++) for (let tx = 0; tx < c.width / T; tx++) {
    const v = hasard(tx * 13 + ty * 71 + id.length * 997), x = tx * T, y = ty * T;
    if (id === 'bourg') tuile('solaria_herbe', v < 0.16 ? 16 : v < 0.28 ? 32 : 0, 0, x, y);
    else if (id === 'rivage') tuile('solaria_sable', (tx % 4) * T, 0, x, y);
    else if (id === 'ville') {
      if (ty === 3 || ty === 4) tuile('ville_sol', v < 0.5 ? 0 : 16, 0, x, y);
      else tuile('ville_trottoir', (AUTOTILE_PLEIN % 25) * T, Math.floor(AUTOTILE_PLEIN / 25) * T, x, y);
    } else if (sprout && v < 0.4) tuile(sprout, Math.floor(v * 25) % 10 * T, (13 + Math.floor(v * 97) % 5) * T, x, y);
    // La route de terre du Bourg, là où marche le héros.
    if (id === 'bourg' && ty >= 3 && ty <= 4) {
      const n = cleAutotile((_, b) => b >= 3 && b <= 4, tx, ty);
      tuile('solaria_chemin', (n % 25) * T, Math.floor(n / 25) * T, x, y);
    }
  }
  if (id === 'ville') for (let x = 0; x < c.width; x += T * 2) tuile('ville_sol', 32, 0, x, 56);
  if (id === 'mines' || id === 'nuit') for (let k = 0; k < 150; k++) {
    g.fillStyle = id === 'nuit' ? (k % 3 ? '#423e64' : '#5a5583') : k % 3 ? '#3b374f' : '#625b7d';
    g.fillRect(Math.floor(hasard(k) * c.width), Math.floor(hasard(k + 500) * SOL), 2 + (k % 4), 1 + (k % 2));
  }
  return c;
}

/** La montagne des Mines Profondes, creusée d'une grande entrée. */
function dessinerMontagne(g: CanvasRenderingContext2D, x0: number) {
  const crete = (x: number) => {
    const t = x / LARGEUR, bosse = Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
    return Math.round((bosse ** 0.6 * 88 + Math.sin(x / 19) * 7 + Math.sin(x / 7) * 3) / 3) * 3;
  };
  for (let x = 4; x < LARGEUR - 4; x++) {
    const h = Math.max(0, crete(x));
    g.fillStyle = '#2f2b40'; g.fillRect(x0 + x, HAUT - h, 1, h + 26);
    g.fillStyle = '#6d6688'; g.fillRect(x0 + x, HAUT - h, 1, 3);
    g.fillStyle = '#4b4563'; g.fillRect(x0 + x, HAUT - h + 3, 1, 5 + Math.floor(hasard(Math.floor(x / 5)) * 9));
  }
  for (let k = 0; k < 90; k++) {
    const x = 20 + hasard(k + 40) * (LARGEUR - 40), h = crete(x);
    g.fillStyle = k % 2 ? '#3d3853' : '#25212f';
    g.fillRect(x0 + Math.floor(x), HAUT + 14 - Math.floor(hasard(k + 90) * Math.max(0, h - 10)), 4 + (k % 5) * 2, 2);
  }
  // L'entrée : une bouche noire, un cadre de bois.
  g.fillStyle = '#15121d'; g.fillRect(x0 + 142, HAUT - 12, 36, 42); g.fillRect(x0 + 146, HAUT - 16, 28, 4);
  g.fillStyle = '#8a5a3c'; g.fillRect(x0 + 139, HAUT - 12, 5, 42); g.fillRect(x0 + 176, HAUT - 12, 5, 42); g.fillRect(x0 + 135, HAUT - 18, 50, 6);
  g.fillStyle = '#c98a55'; g.fillRect(x0 + 135, HAUT - 18, 50, 2); g.fillRect(x0 + 139, HAUT - 12, 2, 42); g.fillRect(x0 + 176, HAUT - 12, 2, 42);
}

/** Le sprite d'un décor, noyé dans la nuit. */
function silhouette(p: Pose): HTMLCanvasElement {
  const [sx, sy, l, h] = p.r, c = toile(l, h), g = crayon(c);
  g.drawImage(planches.get(p.cle)!, sx, sy, l, h, 0, 0, l, h);
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.86; g.fillStyle = '#37335c';
  g.fillRect(0, 0, l, h);
  return c;
}

/** Un bâtiment pas fini, comme dans le Bourg (Monde.creerChantier) : le bas des murs, grisé, et des gravats devant. */
function dessinerRuine(c: CanvasRenderingContext2D, p: Pose, x: number, y: number, debout: number) {
  const [sx, sy, l, h] = p.r, coupe = Math.round(h * 0.58 * (1 - debout));
  const t = toile(l, h), g = crayon(t);
  g.drawImage(planches.get(p.cle)!, sx, sy + coupe, l, h - coupe, 0, coupe, l, h - coupe);
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.4 * (1 - debout); g.fillStyle = '#4a4658';
  g.fillRect(0, 0, l, h);
  c.drawImage(t, x, y);
  const debris: [string, Rect][] = [['solaria_ext_obj1', O1(7, 3)], ['solaria_ext_obj1', O1(7, 4)], ['solaria_ext_obj2', O1(10, 10)]];
  (debout ? [-30, 26] : [-26, -8, 10, 28]).forEach((dx, n) => {
    const [cle, r] = debris[n % 3];
    c.drawImage(planches.get(cle)!, r[0], r[1], T, T, Math.round(x + l / 2 + dx - 8), y + h - 13 - (n % 2) * 3, T, T);
  });
}

/** Tout le tour des royaumes, une fois pour toutes : ce qui passe derrière le héros, et ce qui passe devant. */
function dessinerMonde(pays: readonly Pays[], scenes: Record<Pays, Scene>, vue: Vue) {
  const TOUR = LARGEUR * pays.length;
  const fond = toile(TOUR, HAUT + SOL), devant = toile(TOUR, SOL);
  const g = crayon(fond), d = crayon(devant);
  const sols = pays.map(dessinerSol);
  // La frontière entre deux royaumes ondule, et le haut du sol est un peu irrégulier.
  const onde = (y: number, n: number) => Math.round(Math.sin(y / 9 + n * 2) * 6 + Math.sin(y / 3.7 + n) * 2);
  pays.forEach((id, n) => {
    const x0 = n * LARGEUR;
    for (let y = 0; y < SOL; y++) {
      const a = onde(y, n), b = LARGEUR + onde(y, (n + 1) % pays.length);
      g.drawImage(sols[n], a + T, y, b - a, 1, x0 + a, HAUT + y, b - a, 1);
      // Le premier royaume déborde sur la fin du tour, et inversement : le défilement boucle sans couture.
      if (n === 0 && a < 0) g.drawImage(sols[0], a + T, y, -a, 1, TOUR + a, HAUT + y, -a, 1);
    }
  });
  // Le dernier royaume peut aussi mordre sur le début du tour.
  for (let y = 0; y < SOL; y++) { const a = onde(y, 0); if (a > 0) g.drawImage(sols[sols.length - 1], T, y, a, 1, 0, HAUT + y, a, 1); }
  pays.forEach((id, n) => {
    const x0 = n * LARGEUR;
    for (let x = 0; x < LARGEUR; x++) {
      const creux = Math.floor(hasard(Math.floor((x0 + x) / 3)) * 3);
      if (creux) g.clearRect(x0 + x, HAUT, 1, creux);
      g.fillStyle = SOLS[id].bord; g.fillRect(x0 + x, HAUT + creux, 1, 2);
    }
    if (id === 'mines') dessinerMontagne(g, x0);
    for (const p of [...scenes[id].fixes].sort((a, b) => a.y - b.y)) {
      const [sx, sy, l, h] = p.r, avant = p.y > PIED;
      const c = avant ? d : g, y = (avant ? 0 : HAUT) + p.y - h, x = Math.round(x0 + p.x - l / 2);
      const im = p.ombre ? silhouette(p) : planches.get(p.cle)!, [ox, oy] = p.ombre ? [0, 0] : [sx, sy];
      const debout = p.chantier ? vue.releve(p.chantier) : 1;
      if (debout < 1) { dessinerRuine(c, p, x, y, debout); continue; }
      c.drawImage(im, ox, oy, l, h, x, y, l, h);
      if (p.chantier === 'boutique') {
        const e = ENSEIGNES_VILLE.boutique!;
        c.font = '10px "Pixelify Sans"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = e.clair ? '#fff6dc' : '#3b2a24';
        c.fillText(e.mot, x + e.x, y + e.y, e.l - 6);
      }
    }
  });
  return { fond, devant };
}

// ─── Ciel, nuit et lumières ────────────────────────────────────────────
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const melange = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const degrade = (couleurs: Rgb[], t: number) => { const p = Math.min(0.9999, Math.max(0, t)) * (couleurs.length - 1), k = Math.floor(p); return melange(couleurs[k], couleurs[k + 1], p - k); };
const AUBE = ['#5a5f9e', '#9a7fb8', '#e79ab0', '#ffc59a', '#ffe6ae'].map(rgb);
const NUIT = ['#0f1030', '#1a1a45', '#28275c', '#3a3672', '#544a86'].map(rgb);
const JOUR: Rgb = [255, 246, 228], SOMBRE: Rgb = [66, 70, 138];

/** Peint une toile pixel par pixel, en peu de teintes et tramée : un dégradé en pixel art. */
function peindre(l: number, h: number, couleur: (x: number, y: number, trame: number) => Rgb): HTMLCanvasElement {
  const c = toile(l, h), g = crayon(c), im = g.createImageData(l, h);
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < l; x++, k += 4) {
    const [r, v, b] = couleur(x, y, BAYER[(y & 3) * 4 + (x & 3)]);
    im.data[k] = r; im.data[k + 1] = v; im.data[k + 2] = b; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}

const halos = new Map<string, HTMLCanvasElement>();
function halo(couleur: string, r: number): HTMLCanvasElement {
  const cle = couleur + r;
  let c = halos.get(cle);
  if (!c) {
    c = toile(r * 2, r * 2);
    const g = crayon(c), d = g.createRadialGradient(r, r, 0, r, r, r), [a, b, e] = rgb(couleur);
    for (let k = 0; k <= 4; k++) d.addColorStop(k / 4, `rgba(${a},${b},${e},${[0.5, 0.26, 0.11, 0.03, 0][k]})`);
    g.fillStyle = d; g.fillRect(0, 0, r * 2, r * 2);
    halos.set(cle, c);
  }
  return c;
}

/** Ce qui flotte dans l'air de chaque royaume. */
const AIR: Partial<Record<Pays, { couleurs: string[]; genre: 'tombe' | 'luciole'; n: number }>> = {
  bourg: { couleurs: ['#ffe9a8'], genre: 'luciole', n: 14 }, cerisiers: { couleurs: ['#ffc4dc', '#ff9fc8', '#fff0f6'], genre: 'tombe', n: 34 },
  brumes: { couleurs: ['#dccbff', '#ffcf7a'], genre: 'luciole', n: 22 }, mines: { couleurs: ['#ffc46a'], genre: 'luciole', n: 10 },
  nuit: { couleurs: ['#9d7bff', '#dccbff'], genre: 'luciole', n: 18 },
  givre: { couleurs: ['#ffffff', '#d8ecff'], genre: 'tombe', n: 46 }, astral: { couleurs: ['#ffe9a8', '#e8f4ff', '#c79bff'], genre: 'luciole', n: 30 },
};

const INCONNU = { nom: '???', desc: 'D’autres royaumes dorment encore, quelque part dans la nuit.', couleur: '#c9b6ff' };

export interface Accueil { arreter(): void }

/** Lance la scène de l'accueil. Si une planche manque, la page garde son fond de nuit et le jeu se lance quand même. */
export function lancerAccueil(racine: HTMLElement, vue: Vue): Accueil {
  const heros = vue.heros;
  const pays: Pays[] = ROYAUMES.map((r) => r.id).filter((id) => vue.connus.includes(id));
  if (pays.length < ROYAUMES.length) pays.push('nuit');
  const TOUR = LARGEUR * pays.length;
  const scenes = scenesDe(vue);
  const canvas = racine.querySelector<HTMLCanvasElement>('canvas')!;
  const legende = racine.querySelector<HTMLElement>('.royaume')!;
  const g = canvas.getContext('2d')!;
  const calme = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cleHeros = heros === 'lapin' ? 'joueur' : `heros/${heros}`;
  const pasHeros: Rect[] = heros === 'lapin' ? suite(48, 48, 3, 2, 2)
    : suite(48, 48, 3, COLONNES_HEROS.marche[1], COLONNES_HEROS.marche[0]);
  let arrete = false, boucle = 0, dernier = 0, debut = 0, affiche = '';
  let monde: ReturnType<typeof dessinerMonde> | null = null;
  let ciel: HTMLCanvasElement, nuit: HTMLCanvasElement;
  let l = 0, h = 0, ySol = 0, xHeros = 0;

  /** Le canvas prend la taille de la fenêtre en pixels du jeu, agrandis d'un nombre entier de pixels de l'écran. */
  function cadrer() {
    const dpr = window.devicePixelRatio || 1;
    const echelle = Math.max(1, Math.round((window.innerHeight * dpr) / 340)) / dpr;
    l = Math.ceil(window.innerWidth / echelle);
    h = Math.ceil(window.innerHeight / echelle);
    canvas.width = l; canvas.height = h;
    canvas.style.width = `${l * echelle}px`; canvas.style.height = `${h * echelle}px`;
    g.imageSmoothingEnabled = false;
    ySol = h - SOL;
    xHeros = Math.round(l / 2);
    // La frontière de la lumière : juste devant le héros, un peu penchée, avec un rond clair autour de sa lanterne.
    const lumiere = (x: number, y: number) => {
      const front = (xHeros + 34 - x + (ySol - y) * 0.12) / 96;
      const rond = 1.25 - Math.hypot(x - xHeros, (y - ySol - PIED + 10) * 1.15) / 92;
      return Math.min(1, Math.max(0, front, rond));
    };
    ciel = peindre(l, h, (x, y, t) => {
      const v = Math.min(1, y / ySol), k = Math.min(1, Math.max(0, (xHeros + l * 0.22 - x) / (l * 0.5)));
      const q = (n: number, pas: number) => Math.round(n * pas + t) / pas;
      return melange(degrade(NUIT, q(v, 18)), degrade(AUBE, q(v, 18)), Math.min(1, Math.max(0, q(k, 14))));
    });
    nuit = peindre(l, h, (x, y, t) => melange(SOMBRE, JOUR, Math.min(1, Math.max(0, Math.round(lumiere(x, y) * 7 + t) / 7))));
  }

  /** Les endroits de l'écran où se trouve le point `x` du tour (il peut y en avoir deux sur un écran très large). */
  function* aLEcran(x: number, cam: number, marge: number) {
    for (let e = modulo(x - cam + marge, TOUR) - marge; e < l + marge; e += TOUR) yield Math.round(e);
  }
  function defiler(c: HTMLCanvasElement, cam: number, y: number) {
    for (let x = -modulo(cam, TOUR); x < l; x += TOUR) g.drawImage(c, x, y);
  }

  function dessiner(t: number) {
    const cam = Math.floor(DEPART + t * VITESSE) - xHeros;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.drawImage(ciel, 0, 0);
    // Les étoiles, du côté de la nuit.
    for (let k = 0; k < 110; k++) {
      const x = Math.floor(hasard(k) * l), y = Math.floor(hasard(k + 200) * ySol * 0.85);
      const a = Math.min(1, Math.max(0, (x - l * 0.42) / (l * 0.3))) * (0.55 + 0.45 * Math.sin(t * (0.6 + hasard(k + 400)) * 2 + k));
      if (a <= 0.05) continue;
      g.globalAlpha = a; g.fillStyle = k % 5 ? '#e8f4ff' : '#ffe9a8';
      g.fillRect(x, y, 1, 1);
      if (k % 13 === 0) { g.globalAlpha = a * 0.5; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
    }
    g.globalAlpha = 1;
    // Au loin : des îles, puis la mer.
    for (const [pas, haut, couleur] of [[0.08, 34, '#8f86b8'], [0.16, 20, '#6f78a8']] as const) {
      g.fillStyle = couleur;
      for (let x = 0; x < l; x += 2) {
        const u = x + Math.floor((t * VITESSE * pas) / 2) * 2;
        const m = Math.round((Math.sin(u / 61) + Math.sin(u / 27 + 1) * 0.5 + Math.sin(u / 139 + 4) * 1.1) * haut * 0.5 / 2) * 2;
        if (m > 0) g.fillRect(x, ySol - 16 - m, 2, m);
      }
    }
    g.fillStyle = '#4d9be6'; g.fillRect(0, ySol - 16, l, 24);
    g.fillStyle = '#8fd3ff';
    for (let k = 0; k < 46; k++) {
      const x = modulo(hasard(k) * l * 1.2 - t * VITESSE * 0.3, l + 12) - 6;
      if (Math.sin(t * 1.6 + k * 2.1) > -0.1) g.fillRect(Math.floor(x), ySol - 14 + (k * 5) % 13, 3 + (k % 4), 1);
    }
    if (!monde) return;
    defiler(monde.fond, cam, ySol - HAUT);

    const lampes: [number, number, Lampe][] = [];
    const marcher = () => {
      const c = pasHeros[Math.floor(t * (pasHeros.length > 2 ? 10 : 7)) % pasHeros.length];
      const y = ySol + PIED;
      g.fillStyle = 'rgba(30,24,50,.3)'; g.fillRect(xHeros - 6, y - 1, 12, 3);
      g.drawImage(planches.get(cleHeros)!, c[0], c[1], 48, 48, xHeros - 24, y - 32, 48, 48);
      // Sa lanterne, tenue devant lui.
      const b = Math.floor(t * 7) % 2;
      g.fillStyle = '#4a3128'; g.fillRect(xHeros + 8, y - 13 + b, 5, 1); g.fillRect(xHeros + 8, y - 6 + b, 5, 1);
      g.fillStyle = '#ffd34d'; g.fillRect(xHeros + 8, y - 12 + b, 5, 6);
      g.fillStyle = '#fff8dc'; g.fillRect(xHeros + 9, y - 11 + b, 3, 4);
      // Mira, l'esprit du Foyer, le suit.
      const m = Math.floor(t * 6) % 10;
      g.drawImage(planches.get('fantome')!, m * 16, 0, 16, 16, xHeros - 34, y - 26 + Math.round(Math.sin(t * 2) * 3), 16, 16);
    };
    const animer = (avant: boolean) => pays.forEach((id, n) => {
      for (const a of scenes[id].animes) {
        if (a.y > PIED !== avant) continue;
        const [sx, sy, cl, ch] = a.cadres[Math.floor(t * a.ips + a.x) % a.cadres.length];
        const dy = a.flotte ? Math.round(Math.sin(t * 1.7 + a.x) * a.flotte) : 0;
        for (const x of aLEcran(n * LARGEUR + a.x - cl / 2, cam, cl)) {
          const y = ySol + a.y - ch + dy, im = planches.get(a.cle)!;
          if (a.miroir) { g.save(); g.translate(x + cl, y); g.scale(-1, 1); g.drawImage(im, sx, sy, cl, ch, 0, 0, cl, ch); g.restore(); } else g.drawImage(im, sx, sy, cl, ch, x, y, cl, ch);
        }
      }
    });
    animer(false);
    marcher();
    defiler(monde.devant, cam, ySol);
    animer(true);

    // La nuit tombe sur tout ce qui est devant lui (le ciel a déjà la sienne).
    g.globalCompositeOperation = 'multiply';
    g.drawImage(nuit, 0, 0);
    g.globalCompositeOperation = 'lighter';
    pays.forEach((id, n) => {
      for (const p of scenes[id].lampes) for (const x of aLEcran(n * LARGEUR + p.x, cam, p.r)) lampes.push([x, ySol + p.y, p]);
    });
    // Les lampes s'allument quand il passe devant.
    for (const [x, y, p] of lampes) {
      const a = Math.min(1, Math.max(0, (xHeros + 30 - x) / 40));
      if (!a) continue;
      g.globalAlpha = a * (0.75 + 0.15 * Math.sin(t * 5 + x * 0.01 + p.r));
      g.drawImage(halo(p.c, p.r), x - p.r, y - p.r);
    }
    g.globalAlpha = 0.42 + 0.05 * Math.sin(t * 6);
    g.drawImage(halo('#ffc46a', 74), xHeros + 10 - 74, ySol + PIED - 9 - 74);

    g.globalCompositeOperation = 'source-over';
    pays.forEach((id, n) => {
      const air = AIR[id];
      if (!air) return;
      for (let k = 0; k < air.n; k++) {
        const s = k + n * 100, haut = 150 + SOL;
        const chute = air.genre === 'tombe'; // dans la Toundra Givrée, la neige tombe à l'envers
        const y = chute ? modulo(hasard(s) * haut + t * (12 + hasard(s + 7) * 12) * (id === 'givre' ? -1 : 1), haut) - 150 : hasard(s) * 130 - 50 + Math.sin(t * 0.8 + s) * 8;
        const bx = hasard(s + 50) * LARGEUR + Math.sin(t * (chute ? 1.1 : 0.5) + s) * (chute ? 9 : 14);
        for (const x of aLEcran(n * LARGEUR + bx, cam, 4)) {
          const eclaire = x < xHeros + 40;
          g.globalAlpha = (eclaire ? 0.95 : 0.35) * (chute ? 1 : 0.5 + 0.5 * Math.sin(t * 2.2 + s * 3));
          if (g.globalAlpha < 0.04) continue;
          g.fillStyle = air.couleurs[k % air.couleurs.length];
          g.fillRect(x, Math.round(ySol + y), k % 3 ? 1 : 2, k % 3 ? 1 : 2);
        }
      }
    });
    g.globalAlpha = 1;

    const ici = pays[Math.floor(modulo(cam + xHeros, TOUR) / LARGEUR)];
    if (ici !== affiche) {
      affiche = ici;
      legende.classList.remove('visible');
      setTimeout(() => {
        const { nom, desc, couleur } = ici === 'nuit' ? INCONNU : ROYAUME[ici];
        legende.querySelector('b')!.textContent = nom;
        legende.querySelector('span')!.textContent = /^.*?\.(?= |$)/.exec(desc)?.[0] ?? desc;
        legende.style.setProperty('--c', couleur);
        legende.classList.add('visible');
      }, 350);
    }
  }

  function image(ms: number) {
    if (arrete) return;
    boucle = requestAnimationFrame(image);
    if (ms - dernier < IMAGE_MS - 4) return;
    // Un onglet resté caché reprend là où il en était.
    if (dernier) debut += Math.max(0, ms - dernier - 250);
    else debut = ms;
    dernier = ms;
    dessiner((ms - debut) / 1000);
  }
  function relancer() {
    cancelAnimationFrame(boucle);
    if (arrete || !monde) return;
    if (calme.matches) dessiner(0);
    else boucle = requestAnimationFrame(image);
  }
  const auRedimensionnement = () => { cadrer(); if (calme.matches) relancer(); };
  window.addEventListener('resize', auRedimensionnement);
  calme.addEventListener('change', relancer);

  const cles = pays.map((id) => scenes[id]).flatMap((s) => [...s.fixes, ...s.animes].map((p) => p.cle));
  charger([...cles, cleHeros, 'solaria_ext_obj1', 'solaria_ext_obj2', 'fantome', 'solaria_herbe', 'solaria_chemin', 'solaria_sable', 'sol_cerisiers', 'sol_brumes', 'sol_givre', 'astral_sol', 'ville_sol', 'ville_trottoir']).then(() => {
    if (arrete) return;
    cadrer();
    monde = dessinerMonde(pays, scenes, vue);
    relancer();
    canvas.classList.add('pret');
  }).catch((e) => console.warn('Accueil : décor indisponible', e));

  return {
    arreter() {
      arrete = true;
      cancelAnimationFrame(boucle);
      window.removeEventListener('resize', auRedimensionnement);
      calme.removeEventListener('change', relancer);
      // Les grandes toiles ne servent plus une fois la partie lancée.
      monde = null; planches.clear(); halos.clear(); canvas.width = canvas.height = 0;
    },
  };
}
