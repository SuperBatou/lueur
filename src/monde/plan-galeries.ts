// Génération des mines (royaumes en vue de côté), sans Phaser.
// Chaque descente (« expédition ») a sa propre graine : la mine n'est jamais deux fois la même, mais elle ne bouge
// pas tant qu'on n'est pas remonté. Un palier est une longue galerie qui serpente vers le fond, coupée de puits,
// de cheminées, de gouffres et de grandes salles, avec des boyaux sans issue où dorment les plus belles poches.
// Une porte en haut (on remonte au Bourg) ; tout en bas, un monte-charge et la porte du palier suivant.
// Chaque plan est vérifié avant d'être rendu : tout ce qu'on atteint, on peut en revenir (voir `parcours`).
import { CREATURES, DECORS, GISEMENTS, ROYAUME } from '../data/monde.ts';
import { obscuriteDe } from '../data/passages.ts';
import { ETAGES_PAR_PALIER, PALIERS_MINES, palierDeLEtage } from '../data/mines.ts';
import type { Decor, Gisement, RoyaumeId } from '../data/types.ts';
import { aleatoire, hacher } from '../jeu/outils.ts';

interface Case { tx: number; ty: number }

export interface PlanGaleries {
  l: number;
  h: number;
  /** 1 = roche pleine (cases de 16 px). */
  roche: Uint8Array;
  /** Cases équipées d'une échelle. */
  echelles: Set<number>;
  /** Planches franchissables par-dessous (haut des puits, passerelles, plateformes) : sur le bord supérieur de la case. */
  trappes: Case[];
  /** Éboulis de deux cases de haut qui bouchent un boyau : `ty` est la case du bas. */
  eboulis: Case[];
  /** Où l'on se tient debout sans dégager d'éboulis, dans l'ordre de lecture. */
  sols: Case[];
  /** Écriteau de chaque étage, sur la galerie principale. */
  etages: Case[];
  objets: { gisement: Gisement; tx: number; ty: number; index: number }[];
  /** Premier étage du palier (0 = tout en haut des Mines) : la tranche k du plan est l'étage `premier + k`. */
  premier: number;
  /** Les chauves-souris volent entre les colonnes x0 et x1. */
  creatures: { id: string; tx: number; ty: number; x0: number; x1: number; index: number }[];
  decors: { decor: Decor; tx: number; ty: number }[];
  /** Petits coffres de l'expédition, au fond des boyaux. */
  tresors: Case[];
  /** Coffre des profondeurs, au dernier étage du premier palier dans le noir (null ailleurs). */
  coffre: Case | null;
  /** Porte de retour vers le Bourg (case vide posée sur le sol). */
  entree: Case;
  /** Le monte-charge du fond, qui remonte au Bourg ; `haut` : la première case de sa cage. */
  monteCharge: Case & { haut: number };
  /** Porte vers le palier suivant (tout au fond : vers une galerie inexplorée). */
  sortie: Case;
}

export interface OptionsGaleries {
  /** Le palier du jour où les filons sont plus nombreux. */
  riche?: boolean;
  /** Version étendue : des mines plus larges, avec les veines de lueur. */
  etendu?: boolean;
  /** Filons en plus (0.1 = +10 %) : talents, descentes au-delà du trentième étage. */
  bonus?: number;
}

const HAUT = 7;            // le sol de l'entrée
const PAS_ETAGE = 20;      // un étage tous les 20 rangs
const HAUTEUR = HAUT + ETAGES_PAR_PALIER * PAS_ETAGE + 6;
const FOND = HAUTEUR - 5;  // le sol le plus bas
const MARGE = 4;

/** L'étage (0 à 4 dans le palier) où se trouve une case. */
export const trancheDe = (ty: number) => Math.max(0, Math.min(ETAGES_PAR_PALIER - 1, Math.floor((ty - HAUT + 3) / PAS_ETAGE)));

export function genererGaleries(royaume: RoyaumeId, graine: number, palier = 0, options: OptionsGaleries = {}): PlanGaleries {
  // Un tirage malheureux (une case d'où l'on ne revient pas, un fond inatteignable) est simplement refait.
  for (let essai = 0; essai < 200; essai++) {
    const plan = essayer(royaume, graine, palier, options, essai);
    if (plan) return plan;
  }
  throw new Error(`Mines : aucun plan praticable (graine ${graine}, palier ${palier})`);
}

/** Vide creusé d'un seul tenant : on le prépare, puis on ne le garde que s'il traverse de la roche intacte. */
interface Fouille { vides: Set<number>; echelles: number[]; planches: number[]; eboulis: Case[]; bout: Case; origine: Case }

function essayer(royaume: RoyaumeId, graine: number, palier: number, options: OptionsGaleries, essai: number): PlanGaleries | null {
  const { riche = false, etendu = false, bonus = 0 } = options;
  const def = ROYAUME[royaume];
  const l = (etendu ? def.etendu.taille : def.taille).l, h = HAUTEUR;
  const premier = palier * ETAGES_PAR_PALIER;
  const rng = aleatoire(hacher(`${graine}:${royaume}:mine:${palier}:${essai}${etendu ? ':etendu' : ''}`));
  const roche = new Uint8Array(l * h).fill(1);
  const i = (x: number, y: number) => y * l + x;
  const vide = (x: number, y: number) => x >= 0 && y >= 0 && x < l && y < h && roche[i(x, y)] === 0;
  const creuser = (x: number, y: number) => { if (x > 0 && y > 0 && x < l - 1 && y < h - 1) roche[i(x, y)] = 0; };
  const echelles = new Set<number>();
  const planches = new Set<number>();
  const echelle = (x: number, y0: number, y1: number) => { for (let y = y0; y <= y1; y++) { creuser(x, y); echelles.add(i(x, y)); } };
  const planche = (x: number, sol: number) => { if (vide(x, sol + 1)) planches.add(i(x, sol + 1)); };

  // ── 1. La galerie principale ──
  // Le curseur (x, y) est la case où l'on se tient ; `dir` le sens de la marche.
  let x = rng.suivant() < 0.5 ? rng.entre(MARGE + 1, MARGE + 6) : rng.entre(l - MARGE - 7, l - MARGE - 2);
  let y = HAUT;
  let dir = x < l / 2 ? 1 : -1;
  const place = () => (dir > 0 ? l - 1 - MARGE - x : x - MARGE);
  const colonne = (haut = 3) => { for (let d = 0; d <= haut; d++) creuser(x, y - d); };
  let voute = 3;
  const avancer = (n: number, plat = false) => {
    let palierPlat = 2;
    for (let k = 0; k < n && place() > 0; k++) {
      x += dir;
      if (!plat && --palierPlat <= 0) {
        const r = rng.suivant();
        if (r < 0.34 && y < FOND - 4) { y++; palierPlat = rng.entre(1, 3); }
        else if (r < 0.42 && y < FOND - 4) { y += 2; palierPlat = 2; }
        else if (r < 0.54 && y > HAUT + 1) { y--; palierPlat = rng.entre(2, 4); }
      }
      if (rng.suivant() < 0.3) voute = rng.entre(3, 5);
      colonne(voute);
    }
  };

  // L'entrée : un vestibule plat.
  const entree = { tx: x, ty: y };
  for (let d = -1; d <= 1; d++) for (let e = 0; e <= 4; e++) creuser(x + d, y - e);
  avancer(5, true);

  /** Débuts possibles de boyaux : une case du sol et le côté où la roche est intacte. `echelle` : on y entre depuis un puits. */
  const amorces: { x: number; y: number; dir: number; puits: boolean }[] = [];

  /** Un gouffre : la passerelle de planches a des trous, et le fond cache souvent un filon. */
  const gouffre = () => {
    const n = rng.entre(5, 8), d = rng.entre(3, 5);
    if (place() < n + 4 || y + d > FOND - 4) return;
    avancer(1, true);
    const x0 = x;
    for (let k = 1; k <= n; k++) { x += dir; for (let e = -4; e <= d; e++) creuser(x, y + e); }
    for (let k = 2, trou = 0; k < n; k++) {
      if (!trou && rng.suivant() < 0.45) { trou = 1; if (rng.suivant() < 0.5) k++; continue; }
      trou = 0;
      planche(x0 + dir * k, y);
    }
    echelle(x0 + dir * (rng.suivant() < 0.5 ? 1 : n), y, y + d);
    avancer(2, true);
  };

  /** Une grande salle : on y entre par le haut, on descend de plateforme en plateforme. */
  const salle = () => {
    const n = rng.entre(12, 18), d = Math.min(rng.entre(4, 8), FOND - 4 - y);
    if (place() < n + 3 || d < 3) return;
    avancer(1, true);
    const x0 = x, y0 = y;
    for (let k = 1; k <= n; k++) {
      const dome = Math.round(Math.sin((k / (n + 1)) * Math.PI) * 3);
      for (let e = y0 - 3 - dome; e <= y0 + d; e++) creuser(x0 + dir * k, e);
    }
    // L'escalier de planches le long du bord, puis quelques plateformes suspendues.
    for (let sol = y0 + 2, cote = 0; sol < y0 + d; sol += 2, cote ^= 1) for (const k of cote ? [4, 5] : [2, 3]) planche(x0 + dir * k, sol);
    let hauteur = 2;
    for (let k = 7; k < n - 2; k += rng.entre(3, 4)) {
      for (let e = 0; e < rng.entre(2, 3); e++) planche(x0 + dir * (k + e), y0 + d - hauteur);
      hauteur = Math.min(d + 1, Math.max(2, hauteur + (rng.suivant() < 0.65 ? 2 : -2)));
    }
    x = x0 + dir * n; y = y0 + d;
    amorces.push({ x: x0 + dir, y, dir: -dir, puits: false }); // sous l'entrée de la salle
    avancer(2, true);
  };

  /** Descendre d'un cran : puits à échelle, cheminée de plateformes, ou à-pic. */
  const descendre = () => {
    const reste = FOND - y;
    let d = Math.min(rng.entre(7, 12), reste);
    if (reste - d < 5) d = reste;
    const r = rng.suivant();
    if (r < 0.45 && place() >= 6 && d >= 6) {
      const x0 = x;
      for (let k = 1; k <= 5; k++) for (let e = -3; e <= d; e++) creuser(x0 + dir * k, y + e);
      for (let sol = y + 2, cote = 0; sol < y + d; sol += 2, cote ^= 1) for (const k of cote ? [4, 5] : [1, 2]) planche(x0 + dir * k, sol);
      x = x0 + dir * 3; y += d;
    } else {
      if (place() > 0) { x += dir; colonne(); }
      const x0 = x, haut = y;
      echelle(x, y, y + d);
      planches.add(i(x, y + 1));
      y += d;
      // Une poche d'air au pied de l'échelle, et parfois un puits plus large.
      for (let e = 0; e < 4; e++) { creuser(x - 1, y - e); creuser(x + 1, y - e); }
      if (d >= 9) for (const cote of [-1, 1]) amorces.push({ x: x0, y: haut + rng.entre(4, d - 5), dir: cote, puits: true });
    }
    // Le plus souvent on repart dans l'autre sens : la mine serpente.
    const demiTour = place() < 16 || (rng.suivant() < 0.72 && (dir > 0 ? x - MARGE : l - 1 - MARGE - x) > 14);
    if (demiTour) dir = -dir;
    const large = y - 3;
    for (let k = -2; k <= 2; k++) for (let e = large; e <= y; e++) if (x + k >= MARGE && x + k <= l - 1 - MARGE) creuser(x + k, e);
    const bord = x - dir * 2;
    if (bord > MARGE && bord < l - 1 - MARGE) amorces.push({ x: bord, y, dir: -dir, puits: false });
    x += dir * 2;
  };

  for (let tour = 0; y < FOND && tour < 40; tour++) {
    const long = Math.min(place(), rng.entre(12, 26));
    const fin = x + dir * long;
    while (Math.abs(fin - x) > 3 && place() > 3 && y < FOND - 4) {
      avancer(Math.min(Math.abs(fin - x), rng.entre(4, 8)));
      const r = rng.suivant();
      if (r < 0.28) gouffre(); else if (r < 0.5) salle();
      if ((fin - x) * dir <= 3) break;
    }
    descendre();
  }
  if (y !== FOND) return null;

  // Le fond : une grande salle plate, le monte-charge puis la porte du palier suivant.
  if (place() < 15) dir = -dir;
  const debutFond = x;
  for (let k = 0; k < 14; k++) { x += dir; for (let e = 0; e <= 4; e++) creuser(x, y - e); }
  const monteCharge = { tx: debutFond + dir * 6, ty: y, haut: y - 9 };
  for (let e = monteCharge.haut; e <= y; e++) for (let d = -1; d <= 1; d++) creuser(monteCharge.tx + d, e);
  const sortie = { tx: debutFond + dir * 12, ty: y };

  const principal = roche.slice();
  const surPrincipal = (tx: number, ty: number) => principal[i(tx, ty)] === 0;

  // ── 2. Les boyaux sans issue ──
  const impasses: { bout: Case; ferme: boolean }[] = [];
  const poser = (f: Fouille): boolean => {
    for (const c of f.vides) {
      const cx = c % l, cy = Math.floor(c / l);
      if (cx < 2 || cx > l - 3 || cy < 3 || cy > FOND) return false;
      if (Math.abs(cx - f.origine.tx) <= 1) continue; // l'ouverture touche forcément la galerie
      for (let dy = -2; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) if (vide(cx + dx, cy + dy) && Math.abs(cx + dx - f.origine.tx) > 0) return false;
    }
    for (const c of f.vides) roche[c] = 0;
    for (const c of f.echelles) echelles.add(c);
    for (const c of f.planches) planches.add(c);
    eboulis.push(...f.eboulis);
    return true;
  };
  const eboulis: Case[] = [];
  const boyau = (ox: number, oy: number, sens: number, ferme: boolean): Fouille => {
    const f: Fouille = { vides: new Set(), echelles: [], planches: [], eboulis: [], bout: { tx: ox, ty: oy }, origine: { tx: ox, ty: oy } };
    let bx = ox, by = oy;
    const col = (haut: number) => { for (let e = 0; e <= haut; e++) f.vides.add(i(bx, by - e)); };
    for (let k = 0; k < 3; k++) { bx += sens; col(ferme ? 1 : 3); if (ferme && k === 1) f.eboulis.push({ tx: bx, ty: by }); }
    const troncons = rng.entre(1, 2);
    for (let t = 0; t < troncons; t++) {
      for (let k = rng.entre(3, 7); k > 0; k--) {
        bx += sens;
        const r = rng.suivant();
        if (r < 0.3) by++; else if (r < 0.42) by--;
        col(3);
      }
      if (t < troncons - 1 && by + 9 < FOND) {
        const d = rng.entre(5, 8);
        bx += sens; col(3);
        for (let e = 0; e <= d; e++) { f.vides.add(i(bx, by + e)); f.echelles.push(i(bx, by + e)); }
        f.planches.push(i(bx, by + 1));
        by += d;
        col(3);
        if (rng.suivant() < 0.4) sens = -sens;
      }
    }
    // La chambre du bout.
    const milieu = bx + sens * 3;
    for (let k = 0; k < 6; k++) { bx += sens; col(k === 0 || k === 5 ? 3 : 4); }
    f.bout = { tx: milieu, ty: by };
    return f;
  };
  const voulus = etendu ? 11 : 8;
  let fermes = 0;
  // D'abord les amorces naturelles (pied des puits, flancs des échelles), puis des trous d'échelle dans le sol.
  for (const a of amorces) {
    if (impasses.length >= voulus) break;
    for (let n = 0; n < 12; n++) {
      const ferme = !a.puits && fermes < 3 && rng.suivant() < 0.6;
      const f = boyau(a.x, a.y, a.dir, ferme);
      if (!poser(f)) continue;
      impasses.push({ bout: f.bout, ferme });
      if (ferme) fermes++;
      break;
    }
  }

  // ── 3. Un raccourci : une échelle entre deux boucles de la galerie ──
  for (let n = 0, faits = 0; n < 80 && faits < (etendu ? 2 : 1); n++) {
    const tx = rng.entre(MARGE + 2, l - MARGE - 3), ty = rng.entre(HAUT + 4, FOND - 16);
    if (!surPrincipal(tx, ty) || !vide(tx, ty - 1) || vide(tx, ty + 1) || planches.has(i(tx, ty + 1))) continue;
    let bas = ty + 1;
    while (bas < FOND && !vide(tx, bas)) bas++;
    if (bas - ty < 4 || bas - ty > 11 || !vide(tx, bas)) continue;
    while (bas < FOND && vide(tx, bas + 1) && !planches.has(i(tx, bas + 1))) bas++;
    if ([-1, 0, 1].some((d) => { for (let e = ty - 1; e <= bas; e++) if (echelles.has(i(tx + d, e))) return true; return false; })) continue;
    echelle(tx, ty, bas);
    planches.add(i(tx, ty + 1));
    faits++;
  }

  // Une galerie creusée plus tard a pu couper le pied d'une échelle : elle descend toujours jusqu'au sol.
  for (const c of [...echelles]) for (let bas = c + l; !echelles.has(bas) && roche[bas] === 0 && !planches.has(bas); bas += l) echelles.add(bas);

  // ── 4. Vérification : on va partout, et on revient de partout ──
  const grille = { l, h, roche, echelles, planches };
  const ferme = parcours(grille, entree, new Set(eboulis.flatMap((e) => [i(e.tx, e.ty), i(e.tx, e.ty - 1)])));
  const ouvert = parcours(grille, entree, new Set());
  if (!ferme.retour || !ouvert.retour) return null;
  if (!ferme.debout.has(i(sortie.tx, sortie.ty)) || !ferme.debout.has(i(monteCharge.tx, monteCharge.ty))) return null;
  if (impasses.some((b) => !(b.ferme ? ouvert : ferme).debout.has(i(b.bout.tx, b.bout.ty)))) return null;
  if (impasses.length < 3) return null;

  const enCases = (s: Set<number>) => [...s].sort((a, b) => a - b).map((c) => ({ tx: c % l, ty: Math.floor(c / l) }));
  const sols = enCases(ferme.debout).filter((c) => !echelles.has(i(c.tx, c.ty)));

  // ── 5. Les filons : en poches d'une même matière, plus nombreuses et plus rares en descendant ──
  const occupe = new Set<number>();
  const marquer = (tx: number, ty: number, marge: number) => { for (let e = -1; e <= 1; e++) for (let d = -marge; d <= marge; d++) occupe.add(i(tx + d, ty + e)); };
  marquer(entree.tx, entree.ty, 3);
  marquer(monteCharge.tx, monteCharge.ty, 2);
  marquer(sortie.tx, sortie.ty, 2);
  for (const c of echelles) occupe.add(c);
  for (const e of eboulis) marquer(e.tx, e.ty, 1);
  const libre = (tx: number, ty: number) => ouvert.debout.has(i(tx, ty)) && !occupe.has(i(tx, ty));

  // Le coffre des profondeurs et les petits coffres prennent d'abord le fond des boyaux.
  const nuit = obscuriteDe(royaume);
  let coffre: Case | null = null;
  const tresors: Case[] = [];
  const parProfondeur = [...impasses].sort((a, b) => b.bout.ty - a.bout.ty);
  if (nuit && palier === palierDeLEtage(nuit.etageMin ?? 0)) coffre = (parProfondeur.find((b) => !b.ferme) ?? parProfondeur[0]).bout;
  for (const b of parProfondeur) {
    if (b.bout === coffre) { marquer(b.bout.tx, b.bout.ty, 1); continue; }
    if (tresors.length < 4 && (b.ferme || !tresors.length || rng.suivant() < 0.2)) { tresors.push(b.bout); marquer(b.bout.tx, b.bout.ty, 1); }
  }

  const objets: PlanGaleries['objets'] = [];
  const candidats = GISEMENTS.filter((g) => g.royaume === royaume && (etendu || !g.etendu));
  const possiblesA = (etage: number) => candidats.filter((g) => (g.etageMin ?? 0) <= etage && etage <= (g.etageMax ?? Infinity));
  const tirer = (etage: number, belle: boolean) => rng.pondere(possiblesA(etage), (g) => belle
    ? g.xp * g.xp * (g.etendu ? 0.2 : 1) // les veines de lueur, partout chez elles, laissent leur place
    // Un filon devient plus fréquent dans les quatre étages qui suivent son apparition.
    : g.densite * (g.etageMin !== undefined ? 1 + 0.35 * Math.min(4, etage - g.etageMin) : 1));
  const poche = (tx: number, ty: number, n: number, belle: boolean) => {
    const gisement = tirer(premier + trancheDe(ty), belle);
    let poses = 0;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [3, 0], [-3, 0], [2, 1], [-2, 1]]) {
      if (poses >= n) break;
      if (!libre(tx + dx, ty + dy)) continue;
      objets.push({ gisement, tx: tx + dx, ty: ty + dy, index: objets.length });
      occupe.add(i(tx + dx, ty + dy));
      poses++;
    }
    // On garde un passage nu autour de la poche.
    for (let d = -4; d <= 4; d++) for (let e = -1; e <= 1; e++) if (rng.suivant() < 0.5) occupe.add(i(tx + d, ty + e));
    return poses;
  };
  const abondance = (riche ? 1.3 : 1) * (1 + bonus);
  for (const b of impasses) poche(b.bout.tx, b.bout.ty, Math.round(rng.entre(3, 5) * abondance), true);
  for (let k = 0; k < ETAGES_PAR_PALIER; k++) {
    const cases = sols.filter((c) => trancheDe(c.ty) === k);
    const voulu = Math.round(cases.length * (0.16 + 0.02 * k) * abondance);
    for (let n = 0, essais = 0; n < voulu && essais < 300; essais++) {
      const c = rng.choix(cases);
      if (c && libre(c.tx, c.ty)) n += poche(c.tx, c.ty, rng.entre(1, 2 + Math.floor((k + 1) / 2)), rng.suivant() < 0.06 * k);
    }
  }
  // Chaque matière du palier est là, même un jour de malchance.
  for (const g of candidats) {
    const dedans = (o: PlanGaleries['objets'][number]) => { const e = premier + trancheDe(o.ty); return (g.etageMin ?? 0) <= e && e <= (g.etageMax ?? Infinity); };
    const place = objets.filter(dedans);
    const compte = new Map<string, number>();
    for (const o of objets) compte.set(o.gisement.id, (compte.get(o.gisement.id) ?? 0) + 1);
    for (let n = compte.get(g.id) ?? 0; place.length && n < 3; n++) {
      const abondants = place.filter((o) => o.gisement !== g && compte.get(o.gisement.id)! > 6);
      if (!abondants.length) break;
      const o = rng.choix(abondants);
      compte.set(o.gisement.id, compte.get(o.gisement.id)! - 1);
      o.gisement = g;
    }
  }

  // ── 6. Les écriteaux d'étage, sur la galerie principale ──
  const surGalerie = sols.filter((c) => surPrincipal(c.tx, c.ty) && !planches.has(i(c.tx, c.ty + 1)));
  const etages = Array.from({ length: ETAGES_PAR_PALIER }, (_, k) => (k ? surGalerie.find((c) => trancheDe(c.ty) === k && vide(c.tx, c.ty - 2)) : null) ?? { tx: entree.tx, ty: entree.ty });

  // ── 7. Les créatures volent dans les galeries (à partir du deuxième étage) ──
  const creatures: PlanGaleries['creatures'] = [];
  for (const c of CREATURES.filter((c) => c.royaume === royaume)) for (let n = 0; n < c.nombre; n++) {
    const tranche = surGalerie.filter((s) => trancheDe(s.ty) === 1 + (n % (ETAGES_PAR_PALIER - 1)) && vide(s.tx, s.ty - 1));
    if (!tranche.length) continue;
    const s = rng.choix(tranche), ty = s.ty - 1;
    let x0 = s.tx, x1 = s.tx;
    while (s.tx - x0 < 5 && vide(x0 - 1, ty)) x0--;
    while (x1 - s.tx < 5 && vide(x1 + 1, ty)) x1++;
    creatures.push({ id: c.id, tx: s.tx, ty, x0, x1, index: creatures.length });
  }

  // ── 8. Les décors. Les lanternes et les torches suivent la galerie principale : les boyaux restent sans lumière. ──
  const decors: PlanGaleries['decors'] = [];
  const parPlace = (p: NonNullable<Decor['place']>) => DECORS.filter((d) => d.royaume === royaume && (d.place ?? 'sol') === p);
  const plafond = parPlace('plafond'), mur = parPlace('mur'), sol = parPlace('sol');
  const lumieres: Case[] = [];
  const loin = (tx: number, ty: number) => lumieres.every((c) => Math.abs(c.tx - tx) + Math.abs(c.ty - ty) > 5);
  for (const s of enCases(ouvert.debout)) {
    if (echelles.has(i(s.tx, s.ty))) continue;
    if (surPrincipal(s.tx, s.ty) && loin(s.tx, s.ty - 3) && rng.suivant() < 0.5) {
      let haut = s.ty;
      while (vide(s.tx, haut - 1) && s.ty - haut < 6) haut--;
      const colonneLibre = !planches.has(i(s.tx, haut)) && !echelles.has(i(s.tx, haut));
      if (plafond.length && !vide(s.tx, haut - 1) && s.ty - haut >= 3 && colonneLibre && rng.suivant() < 0.6) { decors.push({ decor: rng.pondere(plafond, (d) => d.densite), tx: s.tx, ty: haut }); lumieres.push({ tx: s.tx, ty: haut }); continue; }
      if (mur.length && vide(s.tx, s.ty - 2) && !planches.has(i(s.tx, s.ty - 1))) { decors.push({ decor: rng.pondere(mur, (d) => d.densite), tx: s.tx, ty: s.ty - 2 }); lumieres.push({ tx: s.tx, ty: s.ty - 2 }); continue; }
    }
    if (sol.length && rng.suivant() < 0.12 && !occupe.has(i(s.tx, s.ty)) && !vide(s.tx, s.ty + 1)) { decors.push({ decor: rng.pondere(sol, (d) => d.densite), tx: s.tx, ty: s.ty }); occupe.add(i(s.tx, s.ty)); }
  }

  return { l, h, roche, echelles, trappes: enCases(planches), eboulis, sols, etages, objets, creatures, decors, tresors, coffre, entree, monteCharge, sortie, premier };
}

// ─── Parcours : ce que le lapin peut faire, en cases ───────────────────
interface Grille { l: number; h: number; roche: Uint8Array; echelles: Set<number>; planches: Set<number> }

/**
 * Où mène chaque geste depuis une case. Le modèle est un peu plus sévère que la vraie physique (saut de 39 px de haut, trois cases de long) :
 * deux cases de haut, deux de côté, ou un trou de deux cases à plat.
 */
function deplacements(g: Grille, murs: Set<number>) {
  const { l, roche, echelles, planches } = g;
  const vide = (c: number) => roche[c] === 0 && !murs.has(c);
  const porte = (c: number) => !vide(c + l) || planches.has(c + l);
  const suivants = (c: number): number[] => {
    const s: number[] = [];
    const aller = (d: number) => { if (vide(d)) s.push(d); };
    const surEchelle = echelles.has(c);
    if (surEchelle) { if (echelles.has(c - l)) aller(c - l); aller(c + l); aller(c - 1); aller(c + 1); }
    if (echelles.has(c + l)) aller(c + l);
    if (!porte(c)) { aller(c + l); return s; } // en l'air : on tombe tout droit
    aller(c - 1); aller(c + 1);
    if (planches.has(c + l)) aller(c + l); // bas : on se laisse tomber à travers la planche
    for (let haut = 0; haut <= 2; haut++) {
      if (haut && !vide(c - haut * l)) break;
      if (haut && porte(c - haut * l)) s.push(c - haut * l);
      if (haut === 2 && !vide(c - 3 * l)) break; // sans place au-dessus de la tête, le grand saut est trop juste
      for (const sens of [-1, 1]) for (let d = 1; d <= (haut ? 2 : 3); d++) {
        const v = c - haut * l + sens * d;
        if (!vide(v) || (!haut && !vide(v - l))) break;
        // Attraper une échelle au vol, c'est possible, mais on ne le demande à personne.
        if ((d > 1 || haut) && (porte(v) || !echelles.has(v))) s.push(v);
      }
    }
    return s;
  };
  return { suivants, porte };
}

/** Toutes les cases atteignables depuis `depart`, et si l'on peut revenir au départ depuis chacune où l'on tient debout. */
export function parcours(g: Grille, depart: Case, murs: Set<number>): { debout: Set<number>; retour: boolean } {
  const { l } = g;
  const { suivants, porte } = deplacements(g, murs);
  const debut = depart.ty * l + depart.tx;
  const vus = new Set([debut]);
  const inverse = new Map<number, number[]>();
  const file = [debut];
  while (file.length) {
    const c = file.pop()!;
    for (const v of suivants(c)) {
      const r = inverse.get(v);
      if (r) r.push(c); else inverse.set(v, [c]);
      if (!vus.has(v)) { vus.add(v); file.push(v); }
    }
  }
  const reviennent = new Set([debut]);
  file.push(debut);
  while (file.length) for (const v of inverse.get(file.pop()!) ?? []) if (!reviennent.has(v)) { reviennent.add(v); file.push(v); }
  const debout = new Set([...vus].filter(porte));
  return { debout, retour: [...debout].every((c) => reviennent.has(c)) };
}
