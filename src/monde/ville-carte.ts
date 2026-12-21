// Port-Fanal (v1.6) : le plan de la ville, sans Phaser. Contrairement aux îles, la ville est dessinée à la main :
// des rues droites, des pâtés de maisons, la Grand-Place, la Casse, le Jardin des Plantes, les Ateliers et le quai.
// Seuls les gisements, les tanukis et quelques détails sont tirés avec la graine de la partie (mêmes index à chaque visite).
//
//   x : 0-1 lisière · 2-19 ouest · 20 trottoir · 21-23 rue du Marché · 24 trottoir · 25-48 centre · 49 trottoir
//       50-52 rue des Ateliers · 53 trottoir · 54-81 est · 82-83 lisière
//   y : 0-1 lisière · 2-12 nord · 13 trottoir · 14-16 Boulevard · 17 trottoir · 18-35 milieu · 36 trottoir
//       37-39 avenue du Port · 40 trottoir · 41-48 sud · 49-50 quai · 51-59 la mer
import { CHANTIERS } from '../data/chantiers.ts';
import { CREATURES, GISEMENT } from '../data/monde.ts';
import { PNJS } from '../data/pnj.ts';
import { VUES_HABITANTS } from '../data/maison.ts';
import { QUARTIER_USINES } from '../data/usine.ts';
import { OBJETS_VILLE, type NomVille } from '../data/ville-planche.ts';
import { aleatoire, hacher } from '../jeu/outils.ts';
import type { Carte, ObjetCarte } from './carte.ts';

export const TAILLE_VILLE = { l: 84, h: 60 };
/** Centre de la carte : les positions des chantiers de la ville lui sont relatives. */
export const CENTRE_VILLE = { x: 42, y: 30 };

/** Sols de la ville (src/monde/ville.ts les dessine). */
export const SOL = { mer: 0, bitume: 1, trottoir: 2, place: 3, herbe: 4, terre: 5, atelier: 6, etang: 7, planches: 8 } as const;
export type SolVille = (typeof SOL)[keyof typeof SOL];

/** Un bâtiment posé (ni chantier, ni maison d'habitant) : milieu et pied de la façade, en cases. */
export interface BatimentVille { nom: NomVille; cx: number; bas: number }
/** Un décor : posé au milieu de la case (tx, ty), les pieds en bas de la case. `flotte` : sur l'eau, il tangue. */
export interface DecorVille { nom: NomVille; tx: number; ty: number; bloque: boolean; flotte?: boolean; lampe?: boolean }
/** Une porte où Cocotte envoie ses colis. */
export interface AdresseVille { nom: string; tx: number; ty: number }

export interface CarteVille {
  sol: Uint8Array;
  /** Marquage au sol (index de SOL_VILLE dans ville-planche.ts), -1 : rien. */
  marques: Int16Array;
  /** 1 : on ne passe pas (la mer, l'étang du Jardin, la lisière d'arbres). */
  bloque: Uint8Array;
  batiments: BatimentVille[];
  decors: DecorVille[];
  /** Le Lumen à quai : milieu et quille, en cases ; la jetée de planches qui y mène. */
  lumen: { cx: number; bas: number };
  ponton: { x0: number; y0: number; x1: number; y1: number };
  /** Où l'on pose le pied en descendant du Lumen. */
  arrivee: { tx: number; ty: number };
  /** Le sac postal de Cocotte, devant la Poste. */
  sacPostal: { tx: number; ty: number };
  adresses: AdresseVille[];
  /** Trajets des passants (cases) : en aller-retour, ou en boucle si `boucle`. */
  passants: { perso: number; chemin: [number, number][]; boucle?: boolean }[];
}

/** Rangées et colonnes des rues. */
const BOULEVARD = [14, 16], AVENUE = [37, 39], RUE_MARCHE = [21, 23], RUE_ATELIERS = [50, 52];
const TROTTOIRS_H = [12, 13, 17, 36, 40];
const TROTTOIRS_V = [20, 24, 49, 53];

/** Taille d'un sprite de la planche, en cases (arrondie au-dessus). */
const cases = (nom: NomVille) => ({ l: Math.ceil(OBJETS_VILLE[nom][2] / 16), h: Math.ceil(OBJETS_VILLE[nom][3] / 16) });

export function genererVille(graine: number): Carte {
  const { l, h } = TAILLE_VILLE;
  const i = (x: number, y: number) => y * l + x;
  const dans = (x: number, y: number) => x >= 0 && y >= 0 && x < l && y < h;
  const sol = new Uint8Array(l * h).fill(SOL.herbe);
  const marques = new Int16Array(l * h).fill(-1);
  const bloque = new Uint8Array(l * h);
  const rect = (x0: number, y0: number, x1: number, y1: number, s: SolVille) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (dans(x, y)) sol[i(x, y)] = s;
  };

  // ─── 1. Les sols ──────────────────────────────────────────────────
  rect(0, 51, l - 1, h - 1, SOL.mer);
  rect(2, 2, 19, 12, SOL.terre);          // la Casse
  rect(25, 18, 48, 35, SOL.place);        // la Grand-Place
  rect(54, 18, 81, 35, SOL.atelier);      // le quartier des Ateliers
  rect(2, 41, 81, 48, SOL.trottoir);      // le sud : immeubles, Entrepôt, docks
  for (const y of TROTTOIRS_H) rect(2, y, 81, y, SOL.trottoir);
  for (const x of TROTTOIRS_V) rect(x, 2, x, 48, SOL.trottoir);
  rect(2, 12, 19, 12, SOL.terre);         // la Casse va jusqu'au trottoir
  rect(2, 49, 81, 50, SOL.trottoir);      // le quai
  rect(2, BOULEVARD[0], 81, BOULEVARD[1], SOL.bitume);
  rect(2, AVENUE[0], 81, AVENUE[1], SOL.bitume);
  rect(RUE_MARCHE[0], 2, RUE_MARCHE[1], 48, SOL.bitume);
  rect(RUE_ATELIERS[0], 2, RUE_ATELIERS[1], 48, SOL.bitume);
  // L'étang du Jardin des Plantes, aux coins arrondis.
  for (let y = 24; y <= 29; y++) for (let x = 6; x <= 13; x++) {
    if ((x === 6 || x === 13) && (y === 24 || y === 29)) continue;
    sol[i(x, y)] = SOL.etang;
  }
  // La jetée du phare (pierre) et le ponton du Lumen (planches).
  rect(77, 51, 81, 56, SOL.trottoir);
  const ponton = { x0: 37, y0: 51, x1: 39, y1: 54 };
  rect(ponton.x0, ponton.y0, ponton.x1, ponton.y1, SOL.planches);

  // Ce qui bloque : l'eau et la lisière.
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const s = sol[i(x, y)];
    if (s === SOL.mer || s === SOL.etang || x <= 1 || x >= l - 2 || y <= 1) bloque[i(x, y)] = 1;
  }

  // ─── 2. Le marquage des rues ──────────────────────────────────────
  const carrefour = (x: number, y: number) => (x >= 20 && x <= 24) || (x >= 49 && x <= 53) || (y >= 13 && y <= 17) || (y >= 36 && y <= 40);
  for (let x = 3; x <= 80; x += 2) {
    if (!carrefour(x, 0)) { marques[i(x, 15)] = 2; marques[i(x, 38)] = 2; }  // tirets_h
  }
  for (let y = 3; y <= 47; y += 2) {
    if (!carrefour(0, y)) { marques[i(22, y)] = 3; marques[i(51, y)] = 3; }   // tirets_v
  }
  // Passages piétons : là où les trottoirs traversent les rues.
  for (const x of TROTTOIRS_V) for (const [y0, y1] of [BOULEVARD, AVENUE]) for (let y = y0; y <= y1; y++) marques[i(x, y)] = 4;  // pietons_h
  for (const y of [13, 17, 36, 40]) for (const [x0, x1] of [RUE_MARCHE, RUE_ATELIERS]) for (let x = x0; x <= x1; x++) marques[i(x, y)] = 5; // pietons_v
  // Les rails du vieux tram, le long du quai.
  for (let x = 3; x <= 75; x++) if (x < ponton.x0 - 1 || x > ponton.x1 + 1) marques[i(x, 49)] = 11;

  // ─── 3. Bâtiments, chantiers, maisons des habitants ───────────────
  const batiments: BatimentVille[] = [
    { nom: 'hotel', cx: 34, bas: 12 },
    { nom: 'banque', cx: 58, bas: 12 },
    { nom: 'capitainerie', cx: 45.5, bas: 49 },
    { nom: 'immeuble_orange', cx: 6, bas: 49 },
    { nom: 'immeuble_bleu', cx: 14, bas: 49 },
    { nom: 'phare', cx: 79.5, bas: 56 },
  ];
  const chantiers: Carte['chantiers'] = CHANTIERS.filter((c) => c.royaume === 'ville')
    .map((c) => ({ id: c.id, tx: CENTRE_VILLE.x + c.position.x, ty: CENTRE_VILLE.y + c.position.y }));
  /** Maisons des habitants : coin haut-gauche et pied de la façade (comme pour les îles). */
  const PLACE_MAISON: Record<string, { x0: number; bas: number }> = {
    leo: { x0: 25, bas: 12 }, hortense: { x0: 38, bas: 12 }, margot: { x0: 44, bas: 12 }, cocotte: { x0: 43, bas: 35 },
  };
  const maisons: Carte['maisons'] = [];
  for (const p of PNJS.filter((x) => x.actif && x.royaume === 'ville' && x.maison !== undefined)) {
    const place = PLACE_MAISON[p.id];
    if (!place) continue;
    const vue = VUES_HABITANTS[(p.maison ?? 0) % VUES_HABITANTS.length];
    const W = Math.ceil(vue.px[2] / 16), Hb = Math.ceil((vue.px[3] - (vue.pied ?? 0)) / 16);
    maisons.push({ pnj: p.id, x0: place.x0, y0: place.bas - Hb, tx: place.x0 + Math.floor(W / 2), ty: place.bas, l: W, h: Hb, vue });
  }

  // Emprise au sol (cases prises par les murs) : ni gisement, ni décor, ni tanuki dessus.
  const pris = new Uint8Array(l * h);
  const prendre = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = Math.floor(y0); y <= Math.floor(y1); y++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) if (dans(x, y)) pris[i(x, y)] = 1;
  };
  const emprise = (cx: number, bas: number, lpx: number, hpx: number) => prendre(cx - lpx / 32, bas - hpx / 16, cx + lpx / 32 - 0.01, bas - 1);
  for (const b of batiments) emprise(b.cx, b.bas, OBJETS_VILLE[b.nom][2], OBJETS_VILLE[b.nom][3]);
  for (const c of chantiers) { const d = CHANTIERS.find((x) => x.id === c.id)!; emprise(c.tx + 0.5, c.ty, d.sprite.l, d.sprite.h - (d.sprite.pied ?? 0)); }
  for (const m of maisons) prendre(m.x0, m.y0, m.x0 + m.l - 1, m.y0 + m.h - 1);
  prendre(ponton.x0, ponton.y0, ponton.x1, ponton.y1);

  // ─── 4. Décors ────────────────────────────────────────────────────
  const decors: DecorVille[] = [];
  const poser = (nom: NomVille, tx: number, ty: number, bloquant = true, extra: Partial<DecorVille> = {}) => {
    decors.push({ nom, tx, ty, bloque: bloquant, ...extra });
    if (bloquant) pris[i(tx, ty)] = 1;
  };
  // La lisière : une rangée de platanes tout autour.
  for (let x = 0; x < l; x += 2) poser(x % 4 ? 'platane_rond' : 'platane', x, 1, false);
  for (let y = 4; y <= 49; y += 2) { poser(y % 4 ? 'platane' : 'platane_rond', 0, y, false); poser(y % 4 ? 'platane_rond' : 'platane', l - 1, y, false); }
  // Les réverbères, le long des trottoirs (ils s'allument avec la Centrale).
  const lampe = (tx: number, ty: number) => poser('lampadaire', tx, ty, true, { lampe: true });
  for (const x of [4, 10, 16, 31, 36, 43, 55, 62, 71, 76, 80]) lampe(x, 13);   // pas devant les portes du nord
  for (const x of [4, 10, 16, 27, 33, 43, 47, 55, 62, 68, 74, 80]) lampe(x, 17);
  for (const x of [4, 10, 16, 27, 33, 39, 56, 62, 68, 74, 80]) lampe(x, 36);
  for (const x of [4, 10, 16, 41, 47, 56, 62, 68, 74]) lampe(x, 40);
  for (const y of [5, 9, 21, 27, 33, 44]) { lampe(20, y); lampe(24, y); lampe(49, y); lampe(53, y); }
  // La Grand-Place : la fontaine, des bancs, des jardinières, les bannières et l'affiche des spectacles.
  poser('fontaine', 37, 29);
  for (const [x, y] of [[31, 26], [43, 26], [40, 33]]) poser('banc', x, y);
  for (const [x, y] of [[28, 20], [46, 20]]) poser('jardiniere', x, y);
  poser('banniere_rouge', 26, 27); poser('banniere_bleue', 48, 27);
  poser('affiche', 42, 23); poser('poubelle_rue', 25, 34); poser('poubelle_rue', 48, 34);
  poser('distributeur', 33, 22); poser('arbre_jeune', 26, 19); poser('arbre_jeune', 48, 19);
  // Le Jardin des Plantes : des arbres, des massifs, des bancs au bord de l'étang.
  for (const [x, y] of [[3, 19], [17, 19], [3, 34], [18, 34], [11, 34]]) poser('platane', x, y);
  for (const [x, y] of [[8, 19], [13, 19], [16, 27], [3, 27]]) poser('arbuste', x, y);
  poser('banc', 10, 31); poser('banc', 9, 22); poser('lanterne', 15, 23, false); poser('lanterne', 5, 31, false);
  // La Casse : une haie devant, des fûts, des caisses et des sacs.
  for (const x of [3, 6, 14, 17]) poser('haie', x, 12);
  for (const [x, y] of [[3, 3], [18, 3], [18, 10]]) poser('tonneau', x, y);
  for (const [x, y] of [[4, 6], [16, 7]]) poser('caisses', x, y);
  for (const [x, y] of [[12, 3], [9, 10]]) poser('sac_poubelle', x, y, false);
  poser('poubelles_tri', 8, 3);
  poser('panneau', 12, 12, true);
  // Le nord : derrière les maisons, des jardinets ; la Banque, le château d'eau, l'éolienne et la pompe.
  poser('chateau_eau', 74, 10); poser('eolienne', 78, 10); poser('pompe', 61, 11);
  for (const [x, y] of [[31, 3], [37, 4], [49 - 1, 3]]) poser('arbuste', x, y);
  // Les Ateliers : distributeurs, caisses et fûts au bord du quartier.
  poser('distributeur', 64, 19); poser('distributeur_vert', 66, 19);
  for (const [x, y] of [[70, 21], [73, 21], [79, 19]]) poser('caisses', x, y);
  for (const [x, y] of [[76, 22], [77, 22], [63, 23]]) poser('tonneau', x, y);
  poser('etabli', 69, 23);
  // Le sud : les docks, le quai, ses bittes d'amarrage, une bouée et une longue-vue.
  for (const [x, y] of [[57, 42], [73, 42], [74, 46]]) poser('caisses', x, y);
  for (const [x, y] of [[55, 47], [62, 42], [71, 47]]) poser('tonneau', x, y);
  poser('canot', 66, 47);
  for (const x of [5, 12, 18, 27, 33, 43, 48, 57, 64, 70]) poser('bitte', x, 50);
  poser('bouee', 36, 50); poser('jumelles', 73, 50);
  poser('caisses', 3, 42); poser('poubelle_rue', 19, 41); poser('banniere_rouge', 41, 41);
  // Sur l'eau : une barque et un canot amarrés.
  poser('barque', 30, 53, false, { flotte: true });
  poser('canot', 58, 54, false, { flotte: true });

  // ─── 5. Gisements (tirés avec la graine, dans leurs quartiers) ────
  const rng = aleatoire(hacher(`${graine}:ville`));
  const objets: ObjetCarte[] = [];
  const libre = (x: number, y: number, marge = 1) => {
    for (let yy = y - marge; yy <= y + marge; yy++) for (let xx = x - marge; xx <= x + marge; xx++) {
      if (!dans(xx, yy) || pris[i(xx, yy)]) return false;
    }
    return !bloque[i(x, y)];
  };
  const melanger = <T,>(t: T[]) => { for (let k = t.length - 1; k > 0; k--) { const j = Math.floor(rng.suivant() * (k + 1)); [t[k], t[j]] = [t[j], t[k]]; } return t; };
  const zone = (x0: number, y0: number, x1: number, y1: number) => {
    const c: [number, number][] = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) c.push([x, y]);
    return melanger(c);
  };
  const semer = (id: string, n: number, candidats: [number, number][]) => {
    const g = GISEMENT[id];
    for (const [x, y] of candidats) {
      if (objets.filter((o) => o.gisement.id === id).length >= n) break;
      if (!libre(x, y)) continue;
      objets.push({ gisement: g, tx: x, ty: y, index: objets.length });
      prendre(x - 1, y, x + 1, y);
      pris[i(x, y - 1)] = 1;
    }
  };
  const casse = zone(3, 4, 18, 10);
  semer('tas_ferraille', 5, casse);
  semer('vieux_pneus', 4, casse);
  semer('poubelle', 2, casse);
  const rive: [number, number][] = [];
  for (let x = 7; x <= 12; x++) rive.push([x, 23], [x, 30]);
  for (let y = 25; y <= 28; y++) rive.push([5, y], [14, y]);
  semer('berge_argile', 5, melanger(rive));
  semer('hevea', 5, zone(3, 19, 18, 34).filter(([x, y]) => x < 5 || x > 14 || y < 22 || y > 31));
  semer('bloc_calcaire', 6, zone(55, 42, 74, 47));

  // ─── 6. Les tanukis des toits ─────────────────────────────────────
  const creatures: Carte['creatures'] = [];
  const coins = melanger([...zone(3, 20, 18, 33), ...zone(26, 25, 47, 33), ...zone(4, 5, 17, 9), ...zone(56, 43, 74, 47)]);
  for (const c of CREATURES.filter((x) => x.royaume === 'ville' && !x.etendu)) {
    let n = 0;
    for (const [x, y] of coins) {
      if (n >= c.nombre) break;
      if (!libre(x, y, 0) || creatures.some((k) => Math.abs(k.tx - x) + Math.abs(k.ty - y) < 6)) continue;
      creatures.push({ id: c.id, tx: x, ty: y, index: creatures.length });
      n++;
    }
  }

  // ─── 7. Ce qui reste : le Lumen, les adresses du courrier, les passants ───
  const adresses: AdresseVille[] = [
    { nom: 'le Café de Léo', tx: 27, ty: 12 },
    { nom: 'l’Hôtel des Voyageurs', tx: 34, ty: 12 },
    { nom: 'la maison d’Hortense', tx: 39, ty: 12 },
    { nom: 'la maison de Margot', tx: 45, ty: 12 },
    { nom: 'la Banque de Port-Fanal', tx: 58, ty: 12 },
    { nom: 'la Capitainerie', tx: 45, ty: 49 },
    { nom: 'l’immeuble des Orangers', tx: 6, ty: 49 },
    { nom: 'l’immeuble Bleu', tx: 14, ty: 49 },
    { nom: 'le phare du port', tx: 79, ty: 56 },
  ];
  const passants: CarteVille['passants'] = [
    { perso: 0, chemin: [[3, 13], [47, 13]] },
    { perso: 1, chemin: [[25, 17], [81, 17]] },
    { perso: 2, chemin: [[3, 36], [44, 36]] },
    { perso: 3, chemin: [[42, 40], [81, 40]] },
    { perso: 4, chemin: [[20, 3], [20, 47]] },
    { perso: 5, chemin: [[53, 3], [53, 47]] },
    { perso: 6, chemin: [[27, 25], [46, 25], [46, 30], [27, 30]], boucle: true },
    { perso: 7, chemin: [[3, 49], [35, 49]] },
    { perso: 8, chemin: [[41, 49], [75, 49]] },
    { perso: 9, chemin: [[24, 3], [24, 47]] },
    { perso: 10, chemin: [[3, 40], [19, 40], [19, 46]] },
    { perso: 11, chemin: [[55, 13], [81, 13]] },
  ];

  // La terre ferme, pour les créatures et la caméra : tout ce qui ne bloque pas et n'est pas un mur.
  const terre = new Uint8Array(l * h);
  for (let k = 0; k < l * h; k++) terre[k] = !bloque[k] && !pris[k] ? 1 : 0;
  for (let y = ponton.y0; y <= ponton.y1; y++) for (let x = ponton.x0; x <= ponton.x1; x++) terre[i(x, y)] = 1;

  const ville: CarteVille = {
    sol, marques, bloque, batiments, decors, ponton,
    lumen: { cx: 38.5, bas: 57 },
    arrivee: { tx: 38, ty: 53 },
    sacPostal: { tx: 42, ty: 35 },
    adresses, passants,
  };
  return {
    l, h, terre, tuiles: new Int16Array(l * h).fill(-1), objets, portails: [], chantiers, creatures,
    depart: { tx: ville.arrivee.tx, ty: ville.arrivee.ty }, esprit: null, decors: [], clairieres: [], maisons, ville,
  };
}

/** Le quartier des usines, en cases de la carte. */
export const quartierUsines = () => ({ ...QUARTIER_USINES });
export { cases as casesSprite };
