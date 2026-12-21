// Génération des cartes (sans Phaser). Une carte = une île posée sur l'eau, générée avec une graine :
// la même sauvegarde redonne toujours la même île, donc les gisements gardent leur index.
import { CHANTIERS } from '../data/chantiers.ts';
import { CREATURES, DECORS, GISEMENT, GISEMENTS, ROYAUMES } from '../data/monde.ts';
import { PASSAGES } from '../data/passages.ts';
import { PNJS } from '../data/pnj.ts';
import { NIVEAUX_MAISON, POSITION_MAISON, VUES_HABITANTS, type VueMaison } from '../data/maison.ts';
import type { Decor, Gisement, Passage, RoyaumeId } from '../data/types.ts';
import { aleatoire, hacher } from '../jeu/outils.ts';
import { BRASERO, LAC } from '../data/givre.ts';
import { MAREE } from '../data/rivage.ts';
import { PIERRE_ETOILE } from '../data/astral.ts';
import { genererVille, type CarteVille } from './ville-carte.ts';

export interface ObjetCarte { gisement: Gisement; tx: number; ty: number; index: number }
export interface PortailCarte { vers: RoyaumeId; tx: number; ty: number }
/** Clairière close : un enclos (bord = clôture), une entrée de deux cases en bas, un coffre et des gisements dedans. */
export interface ClairiereCarte {
  passage: Passage;
  x0: number; y0: number; l: number; h: number;
  porte: { tx: number; ty: number };   // case gauche de l'entrée (l'entrée fait deux cases)
  coffre: { tx: number; ty: number };
  objets: ObjetCarte[];
}
export interface Carte {
  l: number;
  h: number;
  terre: Uint8Array;           // 1 = terre
  tuiles: Int16Array;          // index de tuile du sol (gabarit Sprout « Grass_Tile_Layers »), -1 = eau
  objets: ObjetCarte[];
  portails: PortailCarte[];
  chantiers: { id: string; tx: number; ty: number }[];
  creatures: { id: string; tx: number; ty: number; index: number }[];
  depart: { tx: number; ty: number };
  esprit: { tx: number; ty: number } | null;
  decors: { decor: Decor; tx: number; ty: number }[];
  clairieres: ClairiereCarte[];
  /** Maisonnettes des habitants : coin haut-gauche (4 × 4 cases) et case où l'habitant se tient, devant. */
  maisons: { pnj: string; x0: number; y0: number; tx: number; ty: number; l: number; h: number; vue: VueMaison }[];
  /** Bourg : chemins de terre (1) et place pavée (2). */
  chemins?: Uint8Array;
  /** Bourg : pied de la façade de ta maison. */
  maisonJoueur?: { tx: number; ty: number };
  /** Bourg : l'étang (centre et rayons en tuiles) et la case du ponton sur la rive sud. */
  etang?: { cx: number; cy: number; rx: number; ry: number; rive: { tx: number; ty: number } };
  /** Bourg : la place pavée (rectangle en tuiles). */
  place?: { x0: number; y0: number; x1: number; y1: number };
  /** Toundra : le lac gelé (1 = glace, on y glisse), son trou de pêche et les braseros. */
  glace?: Uint8Array;
  lac?: { cx: number; cy: number; trou: { tx: number; ty: number } };
  braseros?: { tx: number; ty: number }[];
  /** Plaine Astrale : les cinq pierres-étoiles à rallumer. */
  pierres?: { tx: number; ty: number }[];
  /** Rivage : l'estran (1 = sable découvert à marée basse) et le ponton de pêche, de la plage vers le large. */
  estran?: Uint8Array;
  pontonMer?: { tx: number; ty: number }[];
  /**
   * Bourg (v1.6) : le quai du Lumen, sous le Port. Colonnes x0 et x1 ; de la rangée y0 jusqu'à `mer` (exclue), un chemin
   * sur la terre ; de `mer` à y1, une jetée de planches sur l'eau. Le Lumen mouille au bout (milieu bx, quille sous by).
   */
  quaiLumen?: { x0: number; x1: number; y0: number; mer: number; y1: number; bx: number; by: number };
  /** Port-Fanal (v1.6) : la ville dessinée à la main (src/monde/ville-carte.ts). */
  ville?: CarteVille;
}

// Gabarit commun à tous les sols Sprout Lands « Grass_Tile_Layers » (11 colonnes, version falaise).
const T = { HG: 0, H: 1, HD: 2, G: 11, C: 12, D: 13, BG: 22, B: 23, BD: 24, V_HAUT: 3, V_MIL: 14, V_BAS: 25, H_GAU: 33, H_MIL: 34, H_DRO: 35, SEUL: 36, COIN_SE: 16, COIN_SO: 17, COIN_NE: 27, COIN_NO: 28 };
// Tuiles de remplissage : surtout de l'herbe simple, parfois des touffes, rarement des fleurs.
/** Même gabarit, version à plat (5 lignes plus bas) : bord d'une couche posée sur une autre (neige sur glace). */
const A_PLAT = 55;
const REMPLI_SIMPLE = [143, 144, 154, 155, 165, 166, 176, 177, 187, 188, 198, 199];
const REMPLI_TOUFFES = [147, 148, 158, 159, 169, 170, 180, 181];
const REMPLI_FLEURS = [151, 152, 162, 163, 195, 196, 217, 218];

/** Le cercle des portails du Bourg : un portail par royaume, dans l'ordre de progression. */
export const PORTAILS_BOURG: { vers: RoyaumeId; dx: number; dy: number }[] = [
  { vers: 'cerisiers', dx: -8, dy: 6 }, { vers: 'brumes', dx: -5, dy: 7 }, { vers: 'mines', dx: -2, dy: 8 },
  { vers: 'givre', dx: 2, dy: 8 }, { vers: 'rivage', dx: 5, dy: 7 }, { vers: 'astral', dx: 8, dy: 6 },
];

/** `etendu` : la grande version de l'île, une fois la Lueur rallumée (autre graine, gisements et décors en plus). */
export function genererCarte(royaume: RoyaumeId, graine: number, etendu = false): Carte {
  if (royaume === 'ville') return genererVille(graine);
  const def = ROYAUMES.find((r) => r.id === royaume)!;
  const { l, h } = etendu ? def.etendu.taille : def.taille;
  const rng = aleatoire(hacher(`${graine}:${royaume}${etendu ? ':etendu' : ''}`));
  const present = (x: { etendu?: boolean }) => etendu || !x.etendu;
  const terre = new Uint8Array(l * h);
  const i = (x: number, y: number) => y * l + x;
  const dans = (x: number, y: number) => x >= 0 && y >= 0 && x < l && y < h;
  const estTerre = (x: number, y: number) => dans(x, y) && terre[i(x, y)] === 1;
  const cx = Math.floor(l / 2);
  const cy = Math.floor(h / 2);

  // 1. Forme de l'île : ellipse + bruit de valeur lissé.
  const grille = 6;
  const gl = Math.ceil(l / grille) + 2;
  const gh = Math.ceil(h / grille) + 2;
  const bruitG = Array.from({ length: gl * gh }, () => rng.suivant());
  const bruit = (x: number, y: number) => {
    const fx = x / grille, fy = y / grille;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const v = (a: number, b: number) => bruitG[b * gl + a];
    const lisse = (t: number) => t * t * (3 - 2 * t);
    const a = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * lisse(tx);
    const b = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * lisse(tx);
    return a + (b - a) * lisse(ty);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const dx = (x - cx) / (l / 2 - 3), dy = (y - cy) / (h / 2 - 3);
    const d = Math.sqrt(dx * dx + dy * dy) + (bruit(x, y) - 0.5) * 0.55;
    terre[i(x, y)] = d < 0.9 ? 1 : 0;
  }
  // Bords toujours dans l'eau.
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) if (x < 2 || y < 2 || x >= l - 2 || y >= h - 3) terre[i(x, y)] = 0;

  // 2. Zones réservées (place du Bourg, chantiers, portails) : toujours en terre ferme.
  const reserve = new Uint8Array(l * h);
  const reserver = (x0: number, y0: number, w: number, hh: number, forcerTerre = true) => {
    for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) if (dans(x, y)) {
      reserve[i(x, y)] = 1;
      if (forcerTerre) terre[i(x, y)] = 1;
    }
  };
  const chantiers: Carte['chantiers'] = [];
  const portails: PortailCarte[] = [];
  let esprit: Carte['esprit'] = null;
  if (royaume === 'bourg') {
    reserver(cx - 9, cy - 8, 19, 18);
    for (const c of CHANTIERS) {
      if (!present(c) || (c.royaume ?? 'bourg') !== 'bourg') continue; // les chantiers de Port-Fanal sont dans la ville
      const tx = cx + c.position.x, ty = cy + c.position.y;
      chantiers.push({ id: c.id, tx, ty });
      const w = Math.ceil(c.sprite.l / 16), hh = Math.ceil((c.sprite.h - (c.sprite.pied ?? 0)) / 16);
      reserver(tx - Math.ceil(w / 2) - 1, ty - hh, w + 3, hh + 3);
    }
    for (const p of PORTAILS_BOURG) {
      portails.push({ vers: p.vers, tx: cx + p.dx, ty: cy + p.dy });
      reserver(cx + p.dx - 1, cy + p.dy - 1, 3, 3);
    }
    esprit = { tx: cx + 3, ty: cy - 1 };
    // Ta maison : on réserve la place du plus grand niveau.
    const grande = NIVEAUX_MAISON[NIVEAUX_MAISON.length - 1].vue.px;
    const wm = Math.ceil(grande[2] / 16), hm = Math.ceil(grande[3] / 16);
    reserver(cx + POSITION_MAISON.x - Math.ceil(wm / 2) - 1, cy + POSITION_MAISON.y - hm, wm + 3, hm + 3);
  } else {
    reserver(cx - 4, cy - 3, 9, 8);
    portails.push({ vers: 'bourg', tx: cx, ty: cy + 2 });
  }

  // 3. Lissage (automate cellulaire) puis nettoyage des formes que l'autotile ne sait pas dessiner.
  for (let pass = 0; pass < 3; pass++) {
    const copie = terre.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < l - 1; x++) {
      if (reserve[i(x, y)]) continue;
      let n = 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if ((ox || oy) && terre[i(x + ox, y + oy)]) n++;
      copie[i(x, y)] = n >= 5 ? 1 : n <= 3 ? 0 : terre[i(x, y)];
    }
    terre.set(copie);
  }
  for (let pass = 0; pass < 6; pass++) {
    let change = false;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < l - 1; x++) {
      const n = +estTerre(x, y - 1) + +estTerre(x, y + 1) + +estTerre(x - 1, y) + +estTerre(x + 1, y);
      if (terre[i(x, y)] && n < 2 && !reserve[i(x, y)]) { terre[i(x, y)] = 0; change = true; }
      else if (!terre[i(x, y)] && n >= 3) { terre[i(x, y)] = 1; change = true; }
      // Diagonales isolées : on comble pour garder des bords dessinables.
      if (estTerre(x, y) && estTerre(x + 1, y + 1) && !estTerre(x + 1, y) && !estTerre(x, y + 1)) { terre[i(x + 1, y)] = 1; change = true; }
      if (estTerre(x + 1, y) && estTerre(x, y + 1) && !estTerre(x, y) && !estTerre(x + 1, y + 1)) { terre[i(x, y)] = 1; change = true; }
    }
    if (!change) break;
  }
  // On ne garde que l'île principale (reliée au centre).
  const vu = new Uint8Array(l * h);
  const pile = [i(cx, cy)];
  vu[i(cx, cy)] = 1;
  while (pile.length) {
    const k = pile.pop()!;
    const x = k % l, y = Math.floor(k / l);
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + ox, ny = y + oy;
      if (estTerre(nx, ny) && !vu[i(nx, ny)]) { vu[i(nx, ny)] = 1; pile.push(i(nx, ny)); }
    }
  }
  for (let k = 0; k < terre.length; k++) if (!vu[k]) terre[k] = 0;

  // 3 bis. Toundra : le lac gelé est creusé dans l'île, assez loin du portail. On choisit l'endroit
  // où il y a déjà le plus de terre, puis on comble ce qui manque (lac + deux cases de neige autour).
  let lacCentre: { x: number; y: number } | null = null;
  if (royaume === 'givre') {
    const rl0 = aleatoire(hacher(`${graine}:givre:lac`));
    const { rx, ry } = LAC, R = 2;
    let meilleur = -1;
    for (let y = ry + R + 1; y < h - ry - R - 2; y++) for (let x = rx + R + 1; x < l - rx - R - 1; x++) {
      const d = Math.hypot(x - cx, (y - cy) * 1.2);
      if (d < 11 || d > 20) continue;
      let score = 0, libre = true;
      for (let yy = y - ry - R; yy <= y + ry + R && libre; yy++) for (let xx = x - rx - R; xx <= x + rx + R; xx++) {
        if (reserve[i(xx, yy)]) { libre = false; break; }
        score += terre[i(xx, yy)];
      }
      if (!libre) continue;
      score += rl0.suivant() * 4;
      if (score > meilleur) { meilleur = score; lacCentre = { x, y }; }
    }
    if (lacCentre) {
      const c = lacCentre;
      for (let y = c.y - ry - R; y <= c.y + ry + R; y++) for (let x = c.x - rx - R; x <= c.x + rx + R; x++) {
        if (((x - c.x) / (rx + R)) ** 2 + ((y - c.y) / (ry + R)) ** 2 <= 1.05) terre[i(x, y)] = 1;
      }
    }
  }
  // 4. Autotile.
  const tuiles = new Int16Array(l * h).fill(-1);
  const tuileDe = (est: (x: number, y: number) => boolean, x: number, y: number, r: typeof rng): number => {
    const n = est(x, y - 1), s = est(x, y + 1), o = est(x - 1, y), e = est(x + 1, y);
    if (n && s && o && e) {
      if (!est(x + 1, y + 1)) return T.COIN_SE;
      if (!est(x - 1, y + 1)) return T.COIN_SO;
      if (!est(x + 1, y - 1)) return T.COIN_NE;
      if (!est(x - 1, y - 1)) return T.COIN_NO;
      const v = r.suivant();
      return v < 0.04 ? r.choix(REMPLI_FLEURS) : v < 0.16 ? r.choix(REMPLI_TOUFFES) : v < 0.5 ? r.choix(REMPLI_SIMPLE) : T.C;
    }
    if (!n && !s) return !o && !e ? T.SEUL : !o ? T.H_GAU : !e ? T.H_DRO : T.H_MIL;
    if (!o && !e) return !n ? T.V_HAUT : !s ? T.V_BAS : T.V_MIL;
    if (!n) return !o ? T.HG : !e ? T.HD : T.H;
    if (!s) return !o ? T.BG : !e ? T.BD : T.B;
    return !o ? T.G : T.D;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    if (terre[i(x, y)]) tuiles[i(x, y)] = tuileDe(estTerre, x, y, rng);
  }

  /** Des points bien répartis sur l'île, loin du portail et des cases réservées (braseros, pierres-étoiles). */
  const repartir = (nombre: number, cle: string) => {
    const rb = aleatoire(hacher(cle));
    const cand: [number, number][] = [];
    for (let y = 3; y < h - 4; y++) for (let x = 3; x < l - 3; x++) {
      if (Math.hypot(x - cx, y - cy) < 8) continue;
      let ok = true;
      for (let yy = y - 2; yy <= y + 1 && ok; yy++) for (let xx = x - 1; xx <= x + 1; xx++) if (!estTerre(xx, yy) || reserve[i(xx, yy)]) { ok = false; break; }
      if (ok) cand.push([x, y]);
    }
    const points: { tx: number; ty: number }[] = [];
    for (let n = 0; n < nombre && cand.length; n++) {
      let meilleur = cand[Math.floor(rb.suivant() * cand.length)], dMax = -1;
      if (n > 0) for (const k of cand) {
        const d = Math.min(...points.map((b) => Math.hypot(b.tx - k[0], b.ty - k[1])), Math.hypot(cx - k[0], cy - k[1]) + 4) + rb.suivant() * 2;
        if (d > dMax) { dMax = d; meilleur = k; }
      }
      points.push({ tx: meilleur[0], ty: meilleur[1] });
      reserver(meilleur[0] - 1, meilleur[1] - 2, 3, 4, false);
    }
    return points;
  };

  // 4 ter. Toundra : un lac gelé (on y glisse), avec un trou de pêche au milieu et des blocs de glace dessus.
  let glace: Uint8Array | undefined, lac: Carte['lac'], braseros: Carte['braseros'];
  const surLac: ObjetCarte[] = [];
  if (royaume === 'givre') {
    glace = new Uint8Array(l * h);
    const rl = aleatoire(hacher(`${graine}:givre:lac`));
    const { rx, ry } = LAC;
    if (lacCentre) {
      const c = lacCentre;
      const dedans = (x: number, y: number) => ((x + 0.5 - (c.x + 0.5)) / rx) ** 2 + ((y + 0.5 - (c.y + 0.5)) / ry) ** 2 <= 1;
      for (let y = c.y - ry; y <= c.y + ry; y++) for (let x = c.x - rx; x <= c.x + rx; x++) if (dedans(x, y)) glace[i(x, y)] = 1;
      // La neige qui borde le lac : tuiles à plat, calculées comme si la glace était de l'eau.
      const neige = (x: number, y: number) => estTerre(x, y) && !glace![i(x, y)];
      for (let y = c.y - ry - 1; y <= c.y + ry + 1; y++) for (let x = c.x - rx - 1; x <= c.x + rx + 1; x++) {
        if (!dans(x, y)) continue;
        if (glace[i(x, y)]) { tuiles[i(x, y)] = -2; reserve[i(x, y)] = 1; continue; }
        if (!terre[i(x, y)]) continue;
        let bord = false;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (dans(x + ox, y + oy) && glace[i(x + ox, y + oy)]) bord = true;
        if (bord) { tuiles[i(x, y)] = tuileDe(neige, x, y, rl) + A_PLAT; reserve[i(x, y)] = 1; }
      }
      lac = { cx: c.x, cy: c.y, trou: { tx: c.x, ty: c.y } };
      // Quelques blocs de glace sur le lac : des obstacles où l'on s'arrête en glissant (et de la glace à miner).
      const bloc = GISEMENT.bloc_glace;
      for (let n = 0, essai = 0; bloc && n < 4 && essai < 200; essai++) {
        const x = c.x - rx + 1 + Math.floor(rl.suivant() * (rx * 2 - 1)), y = c.y - ry + 1 + Math.floor(rl.suivant() * (ry * 2 - 1));
        if (!glace[i(x, y)] || Math.abs(x - c.x) + Math.abs(y - c.y) < 3) continue;
        if (surLac.some((o) => Math.abs(o.tx - x) + Math.abs(o.ty - y) < 4)) continue;
        surLac.push({ gisement: bloc, tx: x, ty: y, index: 3000 + n });
        n++;
      }
    }
    // Les braseros : loin du portail et du lac, bien répartis sur l'île.
    braseros = repartir(BRASERO.nombre, `${graine}:givre:braseros`);
  }
  // Plaine Astrale : les pierres-étoiles, réparties de la même façon.
  let pierres: Carte['pierres'];
  if (royaume === 'astral') pierres = repartir(PIERRE_ETOILE.nombre, `${graine}:astral:pierres`);

  // 4 quater. Rivage : l'estran, une bande d'eau peu profonde autour de l'île, découverte à marée basse.
  let estran: Uint8Array | undefined, pontonMer: Carte['pontonMer'];
  if (royaume === 'rivage') {
    estran = new Uint8Array(l * h);
    const dist = new Int16Array(l * h).fill(99);
    const file: number[] = [];
    for (let k = 0; k < terre.length; k++) if (terre[k]) { dist[k] = 0; file.push(k); }
    for (let q = 0; q < file.length; q++) {
      const k = file[q], x = k % l, y = Math.floor(k / l);
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + ox, ny = y + oy;
        if (!dans(nx, ny) || dist[i(nx, ny)] <= dist[k] + 1) continue;
        dist[i(nx, ny)] = dist[k] + 1;
        file.push(i(nx, ny));
      }
    }
    for (let y = 1; y < h - 2; y++) for (let x = 1; x < l - 1; x++) {
      const k = i(x, y);
      if (terre[k]) continue;
      const largeur = MAREE.largeurEstran + (bruit(x * 1.7, y * 1.7) > 0.62 ? 1 : 0);
      if (dist[k] <= largeur) estran[k] = 1;
    }
    // Le ponton : au sud, au plus près du milieu, cinq cases vers le large.
    for (const dx of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
      const x = cx + dx;
      let y = h - 4;
      while (y > cy && !terre[i(x, y)]) y--;
      if (y <= cy + 4 || !terre[i(x, y)] || !terre[i(x - 1, y)] || !terre[i(x + 1, y)]) continue;
      const cases = [1, 2, 3, 4, 5].map((n) => ({ tx: x, ty: y + n }));
      if (cases.some((c) => !dans(c.tx, c.ty) || c.ty >= h - 2 || terre[i(c.tx, c.ty)])) continue;
      pontonMer = cases;
      reserver(x - 1, y - 1, 3, 2);
      for (const c of cases) estran[i(c.tx, c.ty)] = 0;
      break;
    }
    // Pas de place au sud (une baie, une île tordue) : on cherche une rive libre tout autour de l'île.
    if (!pontonMer) {
      const decalages = Array.from({ length: 41 }, (_, n) => (n % 2 ? 1 : -1) * Math.ceil(n / 2));
      chercher: for (const [ox, oy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        for (const d of decalages) {
          let x = cx + (oy ? d : 0), y = cy + (ox ? d : 0);
          if (!dans(x, y) || !terre[i(x, y)]) continue;
          // Le dernier sable avant la mer, en partant du milieu.
          while (dans(x + ox, y + oy) && terre[i(x + ox, y + oy)]) { x += ox; y += oy; }
          const cotes = [[x + oy, y + ox], [x - oy, y - ox]];
          if (cotes.some(([a, b]) => !dans(a, b) || !terre[i(a, b)]) || reserve[i(x, y)]) continue;
          const cases = [1, 2, 3, 4, 5].map((n) => ({ tx: x + ox * n, ty: y + oy * n }));
          if (cases.some((c) => c.tx < 2 || c.ty < 2 || c.tx >= l - 2 || c.ty >= h - 2 || terre[i(c.tx, c.ty)])) continue;
          pontonMer = cases;
          reserver(x - 1, y - 1, 3, 3, false);
          for (const c of cases) estran[i(c.tx, c.ty)] = 0;
          break chercher;
        }
      }
    }
  }

  // 4 bis. L'étang du Bourg : une cuvette d'eau au milieu de sa zone réservée (pas de rive pour l'ancien sol Sprout).
  let etang: Carte['etang'];
  const chEtang = royaume === 'bourg' ? CHANTIERS.find((c) => c.forme === 'etang') : undefined;
  if (chEtang) {
    const tx = cx + chEtang.position.x, ty = cy + chEtang.position.y;
    const w = Math.ceil(chEtang.sprite.l / 16), hh = Math.ceil(chEtang.sprite.h / 16);
    const ec = { cx: tx + 0.5, cy: ty - hh / 2 - 0.5, rx: w / 2 - 1, ry: hh / 2 - 1.2 };
    for (let y = ty - hh; y < ty; y++) for (let x = tx - Math.ceil(w / 2); x <= tx + Math.ceil(w / 2); x++) {
      const dx = (x + 0.5 - ec.cx) / ec.rx, dy = (y + 0.5 - ec.cy) / ec.ry;
      if (dans(x, y) && dx * dx + dy * dy <= 1) { terre[i(x, y)] = 0; tuiles[i(x, y)] = -1; }
    }
    // Le ponton part de la rive sud, au milieu.
    let ry = Math.floor(ec.cy);
    while (ry < h - 1 && !terre[i(tx, ry)]) ry++;
    etang = { ...ec, rive: { tx, ty: ry } };
  }

  // 5. Gisements : posés sur la terre, loin du bord de l'eau, jamais sur les zones réservées.
  const occupe = new Uint8Array(l * h);
  const libre = (x0: number, y0: number, w: number, hh: number, marge: number) => {
    for (let y = y0 - marge; y < y0 + hh + marge; y++) for (let x = x0 - marge; x < x0 + w + marge; x++) {
      if (!estTerre(x, y) || reserve[i(x, y)] || occupe[i(x, y)]) return false;
    }
    return true;
  };
  const candidats = GISEMENTS.filter((g) => g.royaume === royaume && !g.estran && present(g));
  const cases: number[] = [];
  for (let k = 0; k < terre.length; k++) if (terre[k] && !reserve[k]) cases.push(k);
  for (let k = cases.length - 1; k > 0; k--) { const j = Math.floor(rng.suivant() * (k + 1)); [cases[k], cases[j]] = [cases[j], cases[k]]; }
  const objets: ObjetCarte[] = [];
  const cible = Math.floor(cases.length * 0.11);
  for (const k of cases) {
    if (objets.length >= cible || !candidats.length) break;
    const g = rng.pondere(candidats, (x) => x.densite);
    const w = g.sprite.largeur, hh = g.sprite.hauteur;
    const x0 = (k % l) - Math.floor(w / 2), y0 = Math.floor(k / l) - hh + 1;
    if (!libre(x0, y0, w, hh, 1)) continue;
    for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) occupe[i(x, y)] = 1;
    objets.push({ gisement: g, tx: k % l, ty: Math.floor(k / l), index: objets.length });
  }

  objets.push(...surLac);
  // 5 bis. Rivage : huîtres, coquillages et barques sur l'estran (graine à part).
  if (estran) {
    const re = aleatoire(hacher(`${graine}:rivage:estran`));
    const surEstran = GISEMENTS.filter((g) => g.royaume === royaume && g.estran && present(g));
    const libreEstran = (x0: number, y0: number, w: number, hh: number) => {
      for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) if (!dans(x, y) || !estran[i(x, y)] || occupe[i(x, y)]) return false;
      return true;
    };
    const cellules: number[] = [];
    for (let k = 0; k < estran.length; k++) if (estran[k]) cellules.push(k);
    const voulu = Math.floor(cellules.length * 0.05);
    for (let n = 0, essai = 0; surEstran.length && n < voulu && essai < voulu * 30; essai++) {
      const k = re.choix(cellules);
      const g = re.pondere(surEstran, (x) => x.densite);
      const w = g.sprite.largeur, hh = g.sprite.hauteur;
      const x0 = (k % l) - Math.floor(w / 2), y0 = Math.floor(k / l) - hh + 1;
      if (!libreEstran(x0 - 1, y0 - 1, w + 2, hh + 2)) continue;
      for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) occupe[i(x, y)] = 1;
      objets.push({ gisement: g, tx: k % l, ty: Math.floor(k / l), index: 2000 + n });
      n++;
    }
  }

  // 6. Créatures : elles partent d'une case libre et se promènent.
  const creatures: Carte['creatures'] = [];
  for (const c of CREATURES.filter((x) => x.royaume === royaume && (!x.etendu || etendu))) {
    const nombre = etendu ? Math.ceil(c.nombre * 1.6) : c.nombre;
    for (let n = 0, essai = 0; n < nombre && essai < 500; essai++) {
      const k = rng.choix(cases);
      const x = k % l, y = Math.floor(k / l);
      if (occupe[k] || !libre(x, y, 1, 1, 1)) continue;
      creatures.push({ id: c.id, tx: x, ty: y, index: creatures.length });
      n++;
    }
  }

  // 7. Décors (après tout le reste, pour ne pas déplacer les gisements des cartes déjà générées).
  const decors: Carte['decors'] = [];
  const choixDecors = DECORS.filter((d) => d.royaume === royaume && present(d));
  if (choixDecors.length) {
    const rive = (x: number, y: number) => estTerre(x, y) && (!estTerre(x + 1, y) || !estTerre(x - 1, y) || !estTerre(x, y + 1) || !estTerre(x, y - 1));
    const poser = (d: Decor, tx: number, ty: number) => {
      const w = d.sprite.largeur, hh = d.sprite.hauteur;
      const x0 = tx - Math.floor(w / 2), y0 = ty - hh + 1;
      if (d.place === 'rive') {
        if (!rive(tx, ty) || reserve[i(tx, ty)] || occupe[i(tx, ty)]) return false;
        // Les grands décors de rive (barques, coraux) ne se chevauchent pas : toute leur emprise doit être libre.
        if (w * hh > 1) for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) if (dans(x, y) && (occupe[i(x, y)] || reserve[i(x, y)])) return false;
      } else if (!libre(x0, y0, w, hh, 0)) return false;
      for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) if (dans(x, y)) occupe[i(x, y)] = 1;
      decors.push({ decor: d, tx, ty });
      return true;
    };
    const cibleDecors = Math.floor(cases.length * 0.07);
    const surRive = choixDecors.filter((d) => d.place === 'rive');
    const ailleurs = choixDecors.filter((d) => d.place !== 'rive');
    const rives = cases.filter((k) => rive(k % l, Math.floor(k / l)));
    for (let essai = 0; decors.length < cibleDecors && essai < cibleDecors * 20; essai++) {
      const auBord = surRive.length && rives.length && rng.suivant() < 0.18;
      const k = auBord ? rng.choix(rives) : rng.choix(cases);
      const d = rng.pondere(auBord ? surRive : ailleurs, (x) => x.densite);
      if (!d) continue;
      if (!poser(d, k % l, Math.floor(k / l))) continue;
      // Touffes et bouquets : quelques voisins du même décor.
      for (let n = 1; n < (d.groupe ?? 1); n++) poser(d, k % l + Math.floor(rng.suivant() * 5) - 2, Math.floor(k / l) + Math.floor(rng.suivant() * 3) - 1);
    }
  }

  // 8. Clairières closes des passages (graine à part : le reste de l'île ne bouge pas).
  const clairieres: ClairiereCarte[] = [];
  PASSAGES.filter((p) => p.royaume === royaume && p.forme === 'clairiere').forEach((p, n) => {
    const rp = aleatoire(hacher(`${graine}:${royaume}:passage:${p.id}`));
    const L = 12, H = 10, M = 1; // enclos de 12 × 10 cases, une case de marge autour
    const valide = (x0: number, y0: number) => {
      for (let y = y0 - M; y < y0 + H + M; y++) for (let x = x0 - M; x < x0 + L + M; x++) {
        if (!estTerre(x, y) || reserve[i(x, y)]) return false;
        if (clairieres.some((c) => x >= c.x0 - M && x < c.x0 + c.l + M && y >= c.y0 - M && y < c.y0 + c.h + M)) return false;
      }
      return true;
    };
    // On préfère les coins éloignés du centre : il faut explorer pour les trouver.
    const places: { x0: number; y0: number; d: number }[] = [];
    for (let y0 = M; y0 < h - H - M; y0++) for (let x0 = M; x0 < l - L - M; x0++) {
      if (valide(x0, y0)) places.push({ x0, y0, d: Math.hypot(x0 + L / 2 - cx, y0 + H / 2 - cy) + rp.suivant() * 6 });
    }
    if (!places.length) return;
    places.sort((a, b) => b.d - a.d);
    const { x0, y0 } = places[Math.floor(rp.suivant() * Math.min(4, places.length))];
    const dedans = (x: number, y: number, marge: number) => x >= x0 - marge && x < x0 + L + marge && y >= y0 - marge && y < y0 + H + marge;
    // On libère l'enclos et ses abords (les gisements gardent leur numéro : on n'en retire que quelques-uns).
    for (let k = objets.length - 1; k >= 0; k--) {
      const o = objets[k];
      const w = o.gisement.sprite.largeur, hh = o.gisement.sprite.hauteur;
      const ox = o.tx - Math.floor(w / 2), oy = o.ty - hh + 1;
      let touche = false;
      for (let y = oy; y < oy + hh && !touche; y++) for (let x = ox; x < ox + w; x++) if (dedans(x, y, 1)) { touche = true; break; }
      if (touche) objets.splice(k, 1);
    }
    for (let k = decors.length - 1; k >= 0; k--) {
      const d = decors[k];
      if (dedans(d.tx, d.ty, 1) || dedans(d.tx, d.ty - d.decor.sprite.hauteur + 1, 1)) decors.splice(k, 1);
    }
    for (let k = creatures.length - 1; k >= 0; k--) if (dedans(creatures[k].tx, creatures[k].ty, 2)) creatures.splice(k, 1);
    // Intérieur : le coffre au fond, une allée libre au milieu, des gisements de part et d'autre.
    const porte = { tx: x0 + L / 2 - 1, ty: y0 + H - 1 };
    const coffre = { tx: x0 + L / 2 - 1, ty: y0 + 2 };
    const pris = new Uint8Array(L * H);
    const prendre = (x: number, y: number) => { pris[(y - y0) * L + (x - x0)] = 1; };
    // Le pied et le tronc restent dans l'enclos ; la cime d'un grand arbre peut dépasser derrière la clôture du fond.
    const placeLibre = (gx: number, gy: number, w: number, y: number) => {
      for (let yy = gy; yy <= y; yy++) for (let xx = gx; xx < gx + w; xx++) {
        if (xx <= x0 || xx >= x0 + L - 1) return false;
        if (yy > y0 && pris[(yy - y0) * L + (xx - x0)]) return false;
      }
      return true;
    };
    for (let y = y0 + 1; y < y0 + H - 1; y++) for (const x of [porte.tx, porte.tx + 1]) prendre(x, y); // allée
    for (let x = coffre.tx - 1; x <= coffre.tx + 2; x++) prendre(x, coffre.ty), prendre(x, coffre.ty - 1);
    const interieur: ObjetCarte[] = [];
    const cellules: [number, number][] = [];
    for (let y = y0 + 2; y < y0 + H - 1; y++) for (let x = x0 + 1; x < x0 + L - 1; x++) cellules.push([x, y]);
    for (let k = cellules.length - 1; k > 0; k--) { const j = Math.floor(rp.suivant() * (k + 1)); [cellules[k], cellules[j]] = [cellules[j], cellules[k]]; }
    (p.contenu ?? []).forEach((id, m) => {
      const g = GISEMENT[id];
      if (!g) return;
      const w = g.sprite.largeur, hh = g.sprite.hauteur;
      for (const [x, y] of cellules) {
        const gx = x - Math.floor(w / 2), gy = y - hh + 1;
        if (!placeLibre(gx, gy, w, y)) continue;
        for (let yy = Math.max(gy, y0 + 1); yy <= y; yy++) for (let xx = gx - 1; xx <= gx + w; xx++) if (xx > x0 && xx < x0 + L - 1) prendre(xx, yy);
        interieur.push({ gisement: g, tx: x, ty: y, index: 1000 + n * 50 + m });
        break;
      }
    });
    clairieres.push({ passage: p, x0, y0, l: L, h: H, porte, coffre, objets: interieur });
  });

  // Bourg (v1.6) : sous le Port, le chemin jusqu'à la mer et la jetée du Lumen (sans hasard : rien d'autre ne bouge).
  // Monde ne les trace qu'une fois la cale de radoub bâtie ; aucune maisonnette ne doit s'y poser (étape 9).
  let quaiLumen: Carte['quaiLumen'];
  const port = royaume === 'bourg' ? chantiers.find((c) => c.id === 'port') : undefined;
  if (port) {
    const x0 = port.tx, x1 = port.tx + 1;
    let y = port.ty + 1;
    while (y < h - 3 && (estTerre(x0, y) || estTerre(x1, y))) y++;
    // Le Lumen s'amarre trois rangs sous le bout de la jetée : on garde sa coque dans la carte (sinon le bas du bateau est coupé).
    const y1 = Math.min(y + 2, h - 3);
    quaiLumen = { x0, x1, y0: port.ty + 1, mer: y, y1, bx: x1, by: y1 + 3 };
  }
  const surLeQuai = (x0: number, y0: number, x1: number, y1: number) =>
    !!quaiLumen && x1 >= quaiLumen.x0 - 1 && x0 <= quaiLumen.x1 + 1 && y1 >= quaiLumen.y0 && y0 <= quaiLumen.y1;

  // 9. Maisonnettes des habitants actifs (graine à part ; on libère leur terrain comme pour les clairières).
  const maisons: Carte['maisons'] = [];
  for (const p of PNJS.filter((x) => x.actif && x.royaume === royaume && x.maison !== undefined)) {
    const rp = aleatoire(hacher(`${graine}:${royaume}:pnj:${p.id}`));
    const vue = VUES_HABITANTS[(p.maison ?? 0) % VUES_HABITANTS.length];
    const W = Math.ceil(vue.px[2] / 16), Hb = Math.ceil((vue.px[3] - (vue.pied ?? 0)) / 16), H = Hb + 2, M = 1; // la maison et deux rangées devant
    const valide = (x0: number, y0: number) => {
      for (let y = y0 - M; y < y0 + H + M; y++) for (let x = x0 - M; x < x0 + W + M; x++) {
        if (!estTerre(x, y) || reserve[i(x, y)]) return false;
        if (clairieres.some((c) => x >= c.x0 - 1 && x < c.x0 + c.l + 1 && y >= c.y0 - 1 && y < c.y0 + c.h + 1)) return false;
        if (maisons.some((m) => x >= m.x0 - 1 && x < m.x0 + W + 1 && y >= m.y0 - 1 && y < m.y0 + H + 1)) return false;
      }
      return true;
    };
    // Près de la place du Bourg, mais hors des zones réservées : on choisit parmi les places les plus proches.
    const places: { x0: number; y0: number; d: number }[] = [];
    // Bourg très habité : si tout est pris près de la place, on cherche un peu plus loin (même graine, mêmes maisons qu'avant sinon).
    for (const rayon of [30, 40]) {
      for (let y0 = M; y0 < h - H - M; y0++) for (let x0 = M; x0 < l - W - M; x0++) {
        const d = Math.hypot(x0 + W / 2 - cx, y0 + H / 2 - cy);
        if (d < rayon && valide(x0, y0)) places.push({ x0, y0, d: d + rp.suivant() * 4 });
      }
      if (places.length) break;
    }
    if (!places.length) continue;
    places.sort((a, b) => a.d - b.d);
    // Le chemin du Lumen reste libre : seule une maisonnette tirée dessus est reposée ailleurs (les autres ne bougent pas).
    const tirage = rp.suivant();
    const gene = (c: { x0: number; y0: number }) => surLeQuai(c.x0 - M, c.y0 - M, c.x0 + W + M - 1, c.y0 + H + M - 1);
    let choix = places[Math.floor(tirage * Math.min(5, places.length))];
    if (gene(choix)) {
      const permises = places.filter((c) => !gene(c));
      if (!permises.length) continue;
      choix = permises[Math.floor(tirage * Math.min(5, permises.length))];
    }
    const { x0, y0 } = choix;
    const dedans = (x: number, y: number) => x >= x0 - M && x < x0 + W + M && y >= y0 - M && y < y0 + H + M;
    for (let k = objets.length - 1; k >= 0; k--) {
      const o = objets[k];
      const w = o.gisement.sprite.largeur, hh = o.gisement.sprite.hauteur;
      const ox = o.tx - Math.floor(w / 2), oy = o.ty - hh + 1;
      let touche = false;
      for (let y = oy; y < oy + hh && !touche; y++) for (let x = ox; x < ox + w; x++) if (dedans(x, y)) { touche = true; break; }
      if (touche) objets.splice(k, 1);
    }
    for (let k = decors.length - 1; k >= 0; k--) {
      const d = decors[k];
      if (dedans(d.tx, d.ty) || dedans(d.tx, d.ty - d.decor.sprite.hauteur + 1)) decors.splice(k, 1);
    }
    for (let k = creatures.length - 1; k >= 0; k--) if (dedans(creatures[k].tx, creatures[k].ty)) creatures.splice(k, 1);
    maisons.push({ pnj: p.id, x0, y0, tx: x0 + Math.floor(W / 2), ty: y0 + Hb, l: W, h: Hb, vue });
  }

  // 10. Bourg : place pavée et chemins de terre jusqu'aux portes (sans hasard : le reste ne bouge pas).
  let chemins: Uint8Array | undefined, maisonJoueur: Carte['maisonJoueur'], place: Carte['place'];
  if (royaume === 'bourg') {
    chemins = new Uint8Array(l * h);
    maisonJoueur = { tx: cx + POSITION_MAISON.x, ty: cy + POSITION_MAISON.y };
    place = { x0: cx - 7, y0: cy - 3, x1: cx + 7, y1: cy + 4 };
    const bloque = new Uint8Array(l * h);
    const bloquer = (x0: number, y0: number, x1: number, y1: number) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (dans(x, y)) bloque[i(x, y)] = 1;
    };
    const batiments: { tx: number; ty: number; l: number; h: number }[] = [];
    for (const c of chantiers) {
      const def = CHANTIERS.find((d) => d.id === c.id)!;
      if (def.forme === 'etang') continue;
      batiments.push({ tx: c.tx, ty: c.ty, l: def.sprite.l, h: def.sprite.h - (def.sprite.pied ?? 0) });
    }
    const vm = NIVEAUX_MAISON[NIVEAUX_MAISON.length - 1].vue.px;
    batiments.push({ tx: maisonJoueur.tx, ty: maisonJoueur.ty, l: vm[2], h: vm[3] });
    for (const b of batiments) {
      const demi = Math.ceil(b.l / 32);
      bloquer(b.tx - demi, b.ty - Math.ceil(b.h / 16), b.tx + demi - 1, b.ty - 1);
    }
    for (const m of maisons) bloquer(m.x0, m.y0, m.x0 + m.l - 1, m.y0 + m.h - 1);
    for (const c of clairieres) bloquer(c.x0 - 1, c.y0 - 1, c.x0 + c.l, c.y0 + c.h);
    for (const p of portails) bloquer(p.tx - 1, p.ty - 1, p.tx + 1, p.ty);
    const praticable = (x: number, y: number) => estTerre(x, y) && !bloque[i(x, y)];
    // La place : un rectangle aux coins arrondis.
    for (let y = place.y0; y <= place.y1; y++) for (let x = place.x0; x <= place.x1; x++) {
      const coin = (x === place.x0 || x === place.x1) && (y === place.y0 || y === place.y1);
      if (!coin && praticable(x, y)) chemins[i(x, y)] = 2;
    }
    // Chemins : du seuil de chaque porte jusqu'à la place, en préférant les chemins déjà tracés et en fuyant l'eau.
    const portes: [number, number][] = [
      ...batiments.map((b) => [b.tx - 1, b.ty] as [number, number]),
      ...maisons.map((m) => [m.tx - 1, m.ty] as [number, number]),
      ...portails.map((p) => [p.tx, p.ty + 1] as [number, number]),
    ];
    if (etang) portes.push([etang.rive.tx - 1, etang.rive.ty]);
    for (const [px0, py0] of portes) {
      if (!praticable(px0, py0)) continue;
      const cout = new Float64Array(l * h).fill(Infinity), venu = new Int32Array(l * h).fill(-1);
      const tas = new TasMin();
      tas.pousser(0, i(px0, py0));
      cout[i(px0, py0)] = 0;
      let arrivee = -1;
      while (tas.taille) {
        const [c, k] = tas.tirer();
        if (c > cout[k]) continue;
        if (chemins[k] === 2) { arrivee = k; break; }
        const x = k % l, y = Math.floor(k / l);
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + ox, ny = y + oy;
          if (!praticable(nx, ny) || !praticable(nx + 1, ny)) continue;
          const nk = i(nx, ny);
          const pres = !estTerre(nx, ny - 1) || !estTerre(nx + 2, ny) || !estTerre(nx - 1, ny) || !estTerre(nx, ny + 1);
          const nc = c + (chemins[nk] ? 0.35 : 1) + (pres ? 2 : 0);
          if (nc < cout[nk]) { cout[nk] = nc; venu[nk] = k; tas.pousser(nc, nk); }
        }
      }
      for (let k = arrivee; k >= 0; k = venu[k]) {
        const x = k % l, y = Math.floor(k / l);
        for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (praticable(x + ox, y + oy) && !chemins[i(x + ox, y + oy)]) chemins[i(x + ox, y + oy)] = 1;
      }
    }
    // On retire ce qui pousse sur les chemins (les autres gisements gardent leur numéro).
    const surChemin = (tx: number, ty: number, w: number) => { for (let x = tx - Math.floor(w / 2); x < tx - Math.floor(w / 2) + w; x++) if (dans(x, ty) && chemins![i(x, ty)]) return true; return false; };
    for (let k = objets.length - 1; k >= 0; k--) if (surChemin(objets[k].tx, objets[k].ty, objets[k].gisement.sprite.largeur)) objets.splice(k, 1);
    for (let k = decors.length - 1; k >= 0; k--) if (surChemin(decors[k].tx, decors[k].ty, decors[k].decor.sprite.largeur)) decors.splice(k, 1);
  }

  return { l, h, terre, tuiles, objets, portails, chantiers, creatures, depart: { tx: cx, ty: cy + 4 }, esprit, decors, clairieres, maisons, chemins, maisonJoueur, etang, place, glace, lac, braseros, pierres, estran, pontonMer, quaiLumen };
}

/** File de priorité (tas binaire) pour tracer les chemins du Bourg. */
class TasMin {
  private c: number[] = [];
  private v: number[] = [];
  get taille() { return this.c.length; }
  pousser(cout: number, val: number) {
    const c = this.c, v = this.v;
    let n = c.length;
    c.push(cout); v.push(val);
    while (n > 0) {
      const p = (n - 1) >> 1;
      if (c[p] <= c[n]) break;
      [c[p], c[n]] = [c[n], c[p]]; [v[p], v[n]] = [v[n], v[p]];
      n = p;
    }
  }
  tirer(): [number, number] {
    const c = this.c, v = this.v;
    const haut: [number, number] = [c[0], v[0]];
    const dc = c.pop()!, dv = v.pop()!;
    if (c.length) {
      c[0] = dc; v[0] = dv;
      let n = 0;
      for (;;) {
        const g = 2 * n + 1, d = g + 1;
        let m = n;
        if (g < c.length && c[g] < c[m]) m = g;
        if (d < c.length && c[d] < c[m]) m = d;
        if (m === n) break;
        [c[m], c[n]] = [c[n], c[m]]; [v[m], v[n]] = [v[n], v[m]];
        n = m;
      }
    }
    return haut;
  }
}
