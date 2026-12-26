// Les îles de l'expédition en barque : leur forme, leurs décors et ce qu'on y trouve. Chaque île a son caractère.
import type { SpriteDef } from '../data/types.ts';
import { GISEMENT } from '../data/monde.ts';
import { auChoix, hasard, melanger, morceau } from './socle.ts';

export type Theme = 'port' | 'marche' | 'phare' | 'cabanes' | 'tresor' | 'bivouac' | 'ferme' | 'sauvage';
export interface IleMer { x: number; y: number; r: number; theme: Theme }
export type Point = 'margot' | 'barnabe' | 'hortense' | 'anselme' | 'pipette' | 'leo' | 'feu' | 'tresor' | 'coffre' | 'palmier' | 'coquillage' | 'bouteille';
export interface Plan { decors: { s: SpriteDef; x: number; y: number; mur?: [number, number] }[]; points: { quoi: Point; x: number; y: number }[]; betes: { cle: string; x: number; y: number }[] }

const O1 = (x: number, y: number, l: number, h: number) => morceau('solaria_plage_obj1', x, y, l, h);
const O2 = (x: number, y: number, l: number, h: number) => morceau('solaria_plage_obj2', x, y, l, h);
export const DECOR = {
  phare: morceau('solaria_plage3', 0, 5, 112, 241), boutique: morceau('solaria_plage3', 144, 6, 96, 138), sauveteur: morceau('solaria_plage1', 16, 16, 80, 128), cabanes: morceau('solaria_plage1', 16, 160, 96, 64), cabanesBleues: morceau('solaria_plage1', 144, 160, 96, 64),
  etalRouge: O2(65, 81, 63, 62), etalBleu: O2(1, 145, 63, 62), etalBlanc: O2(1, 81, 63, 62), paillote: O2(80, 144, 48, 63),
  palmier: O2(1, 0, 30, 32), palmier2: O2(65, 0, 30, 32), roseaux: O2(2, 59, 12, 18), herbe: O2(17, 34, 13, 11), herbe2: O2(2, 35, 12, 10),
  parasolRouge: O1(129, 39, 30, 39), parasolBleu: O1(216, 7, 39, 32), chateau: O1(97, 224, 30, 30), caisses: O1(146, 155, 28, 21), caisse: O1(129, 162, 14, 14), bouee: O1(81, 119, 14, 25), pancarte: O1(198, 230, 20, 25), tableau: O1(130, 231, 28, 24),
  corde: O1(192, 181, 15, 10), ballon: O1(17, 193, 14, 14), surf: O1(66, 90, 12, 21), surf2: O1(82, 90, 12, 21), seau: O1(33, 228, 14, 12), rocher: GISEMENT.rocher.sprite, branche: O1(228, 226, 25, 10), branche2: O1(226, 242, 28, 13),
  bateauHaut: O1(165, 189, 22, 34), bateauBas: O1(133, 189, 22, 34), bateauCote: O1(198, 198, 36, 25), coffre: morceau('coffre', 8, 6, 17, 15), coffreOuvert: morceau('coffre', 137, 0, 17, 21), croix: morceau('secrets_decor', 73, 15, 15, 12),
};

/** Le caractère de chaque île, dans l'ordre où on les pose : le port d'abord, puis de quoi vendre, voir loin et chercher. */
export const THEMES: Theme[] = ['port', 'marche', 'phare', 'cabanes', 'tresor', 'ferme', 'bivouac', 'tresor', 'sauvage', 'sauvage'];

/** Meuble une île : (0, 0) est son centre, en pixels. `sable(x, y)` dit s'il y a de la terre ferme à cet endroit. */
export function meubler(ile: IleMer, sable: (x: number, y: number) => boolean): Plan {
  const p: Plan = { decors: [], points: [], betes: [] };
  const pris: [number, number, number][] = [];
  const pose = (s: SpriteDef, x: number, y: number, mur?: [number, number], r = 20) => { p.decors.push({ s, x, y, mur }); pris.push([x, y - 4, r]); };
  const point = (quoi: Point, x: number, y: number) => { p.points.push({ quoi, x, y }); pris.push([x, y, 18]); };
  const D = DECOR;
  if (ile.theme === 'port') {
    pose(D.cabanes, -36, -16, [96, 24], 58); pose(D.etalRouge, 58, 4, [56, 8], 40); pose(D.caisses, 14, -18, [24, 8]); pose(D.bouee, 92, 0); pose(D.pancarte, 26, 74, [14, 4]);
    point('barnabe', 58, 14); point('margot', -34, 12); point('coffre', -82, 14);
  } else if (ile.theme === 'marche') {
    pose(D.etalBlanc, -52, -4, [56, 8], 40); pose(D.etalBleu, 18, -10, [56, 8], 40); pose(D.paillote, 72, 8, [44, 8], 34); pose(D.caisses, -14, -4, [24, 8]); pose(D.tableau, -20, 42, [26, 4]);
    point('hortense', 18, 2); point('leo', -52, 8);
  } else if (ile.theme === 'phare') {
    pose(D.phare, 0, 26, [64, 26], 70); pose(D.caisse, 62, 24, [14, 6]); pose(D.corde, -58, 30);
    point('anselme', 38, 40);
  } else if (ile.theme === 'cabanes') {
    pose(D.boutique, -44, 0, [84, 26], 62); pose(D.cabanesBleues, 60, -10, [92, 24], 56); pose(D.parasolRouge, 10, 46, [6, 4]); pose(D.chateau, 52, 50); pose(D.ballon, 28, 58); pose(D.surf, 0, 4, [10, 4]); pose(D.surf2, 10, 4, [10, 4]);
    point('pipette', 38, 34);
  } else if (ile.theme === 'bivouac') {
    pose(D.etalBlanc, -22, -8, [56, 8], 40); pose(D.branche, 30, 34); pose(D.caisse, -48, 16, [14, 6]);
    point('feu', 20, 14); point('coffre', -20, 2);
  } else if (ile.theme === 'ferme') {
    pose(D.paillote, -30, -14, [44, 8], 34); pose(D.caisses, 4, -16, [24, 8]); pose(D.seau, -4, 8);
    for (let k = 0; k < 6; k++) p.betes.push({ cle: auChoix(['lapin_blanc', 'lapin_brun', 'poule_blanche', 'poule_rousse']), x: hasard(-50, 60), y: hasard(-20, 50) });
    point('coffre', 40, -6);
  } else if (ile.theme === 'tresor') { point('tresor', hasard(-30, 30), hasard(-20, 30)); pose(D.rocher, -40, -20, [12, 6]); pose(D.rocher, 46, 18, [12, 6]); }
  const R = ile.r * 16;
  // Le reste se sème au hasard, là où il y a du sable libre.
  const semer = (n: number, f: (x: number, y: number) => void, ecart = 22) => {
    for (let k = 0, e = 0; k < n && e < 400; e++) {
      const a = hasard(0, 6.283), d = Math.sqrt(Math.random()) * R, x = Math.cos(a) * d, y = Math.sin(a) * d * 0.85;
      if (!sable(x, y) || !sable(x - 12, y) || !sable(x + 12, y) || !sable(x, y - 12) || pris.some(([a1, b1, r]) => Math.hypot(a1 - x, b1 - y) < r + ecart * 0.6)) continue;
      f(x, y); pris.push([x, y, ecart * 0.5]); k++;
    }
  };
  const vert = ile.theme === 'sauvage' || ile.theme === 'tresor' ? 1.7 : 1;
  semer(Math.round(ile.r * 0.9 * vert), (x, y) => point('palmier', x, y));
  semer(2 + Math.round(Math.random() * 2), (x, y) => point('coquillage', x, y));
  if (Math.random() < 0.6) semer(1, (x, y) => point('bouteille', x, y));
  if (ile.theme === 'sauvage') semer(1, (x, y) => point('coffre', x, y));
  semer(Math.round(ile.r * 1.6 * vert), (x, y) => p.decors.push({ s: auChoix([D.herbe, D.herbe2, D.herbe, D.roseaux, D.branche2]), x, y }), 14);
  if (ile.theme === 'port' || ile.theme === 'marche') semer(3, (x, y) => p.decors.push({ s: auChoix(melanger([D.parasolBleu, D.parasolRouge, D.caisse])), x, y, mur: [8, 4] }), 30);
  return p;
}
