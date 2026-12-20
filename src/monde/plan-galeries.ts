// Génération des galeries (royaumes en vue de côté), sans Phaser.
// Un palier de cinq étages horizontaux creusés dans la roche, reliés par des puits équipés d'échelles.
// Une porte en haut (on remonte au Bourg), une porte en bas (vers le palier suivant).
// Tout dépend de la graine de la sauvegarde et du palier : les mêmes galeries reviennent à chaque visite.
import { CREATURES, DECORS, GISEMENTS, ROYAUME } from '../data/monde.ts';
import { obscuriteDe } from '../data/passages.ts';
import { ETAGES_PAR_PALIER, PALIERS_MINES, palierDeLEtage } from '../data/mines.ts';
import type { Decor, Gisement, RoyaumeId } from '../data/types.ts';
import { aleatoire, hacher } from '../jeu/outils.ts';

export interface Etage { sol: number; x0: number; x1: number }

export interface PlanGaleries {
  l: number;
  h: number;
  /** 1 = roche pleine (cases de 16 px). */
  roche: Uint8Array;
  /** Cases équipées d'une échelle. */
  echelles: Set<number>;
  /** Haut des puits : case vide dont le bord supérieur porte une planche franchissable. */
  trappes: { tx: number; ty: number }[];
  etages: Etage[];
  objets: { gisement: Gisement; tx: number; ty: number; index: number; etage: number }[];
  /** Premier étage du palier (0 = tout en haut des Mines) : l'étage k du plan est l'étage `premier + k`. */
  premier: number;
  creatures: { id: string; tx: number; ty: number; index: number }[];
  decors: { decor: Decor; tx: number; ty: number }[];
  /** Coffre des profondeurs, au dernier étage du premier palier dans le noir (null ailleurs). */
  coffre: { tx: number; ty: number } | null;
  /** Porte de retour vers le Bourg (case vide posée sur le sol du premier étage). */
  entree: { tx: number; ty: number };
  /** Porte vers le palier suivant, au bout du dernier étage (null tout au fond). */
  sortie: { tx: number; ty: number } | null;
}

const NB_ETAGES = ETAGES_PAR_PALIER;
const PAS_ETAGE = 7;   // un étage tous les 7 rangs
const HAUTEUR = 4;     // 4 cases d'air au-dessus du sol (64 px)

/** `riche` : le palier du jour où les filons sont plus nombreux. */
export function genererGaleries(royaume: RoyaumeId, graine: number, palier = 0, riche = false, etendu = false): PlanGaleries {
  const def = ROYAUME[royaume];
  // Version étendue : des galeries plus longues (la hauteur, faite pour cinq étages, ne change pas).
  const { l } = etendu ? def.etendu.taille : def.taille, { h } = def.taille;
  const premier = palier * ETAGES_PAR_PALIER;
  const rng = aleatoire(hacher(`${graine}:${royaume}:galeries:${palier}${etendu ? ':etendu' : ''}`));
  const roche = new Uint8Array(l * h).fill(1);
  const i = (x: number, y: number) => y * l + x;
  const vide = (x: number, y: number) => x >= 0 && y >= 0 && x < l && y < h && roche[i(x, y)] === 0;
  const creuser = (x: number, y: number) => { if (x > 0 && y > 0 && x < l - 1 && y < h - 1) roche[i(x, y)] = 0; };
  const remplir = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < l && y < h) roche[i(x, y)] = 1; };

  // 1. Les étages.
  const etages: Etage[] = [];
  for (let k = 0; k < NB_ETAGES; k++) {
    const sol = 6 + k * PAS_ETAGE;
    const x0 = rng.entre(2, 7), x1 = rng.entre(l - 8, l - 3);
    etages.push({ sol, x0, x1 });
    for (let x = x0; x <= x1; x++) for (let y = sol - HAUTEUR; y < sol; y++) creuser(x, y);
    // Plafond irrégulier : des voûtes plus hautes et quelques stalactites.
    for (let x = x0 + 2; x < x1 - 2; x++) {
      const r = rng.suivant();
      if (r < 0.08) { const n = rng.entre(3, 6); for (let d = 0; d < n && x + d < x1; d++) creuser(x + d, sol - HAUTEUR - 1); x += n; }
      else if (r < 0.12) { remplir(x, sol - HAUTEUR); }
    }
    // Sol irrégulier : des marches d'une case à franchir d'un saut (jamais près de l'entrée).
    for (let x = x0 + 6; x < x1 - 3; x++) {
      if (rng.suivant() < 0.06) { const n = rng.entre(2, 5); for (let d = 0; d < n && x + d < x1 - 1; d++) remplir(x + d, sol - 1); x += n + 3; }
    }
  }

  // 2. Les puits à échelles entre deux étages voisins.
  const echelles = new Set<number>();
  const trappes: { tx: number; ty: number }[] = [];
  const colonnesPuits = new Set<number>();
  for (let k = 0; k < NB_ETAGES - 1; k++) {
    const a = etages[k], b = etages[k + 1];
    const g = Math.max(a.x0, b.x0) + 3, d = Math.min(a.x1, b.x1) - 3;
    const xs = [rng.entre(g, g + Math.floor((d - g) / 3)), rng.entre(d - Math.floor((d - g) / 3), d)];
    for (const x of xs) {
      for (let y = a.sol - 1; y <= b.sol - 1; y++) { creuser(x, y); echelles.add(i(x, y)); }
      // Le palier au-dessus et en dessous reste libre pour monter et descendre.
      creuser(x, a.sol - 2); creuser(x, b.sol - 2);
      trappes.push({ tx: x, ty: a.sol });
      colonnesPuits.add(x);
    }
  }

  // 3. L'entrée, au bout gauche du premier étage.
  const e0 = etages[0];
  const entree = { tx: e0.x0 + 1, ty: e0.sol - 1 };
  for (let x = e0.x0; x <= e0.x0 + 3; x++) { creuser(x, e0.sol - 1); creuser(x, e0.sol - 2); }

  const surSol = (x: number, y: number) => vide(x, y) && !vide(x, y + 1) && !echelles.has(i(x, y)) && !colonnesPuits.has(x);
  const occupe = new Set<number>();
  const marquer = (x: number, y: number, marge: number) => { for (let d = -marge; d <= marge; d++) occupe.add(i(x + d, y)); };
  marquer(entree.tx, entree.ty, 3);

  // 4. Les gisements : plus on descend, plus les filons rares sont fréquents.
  const objets: PlanGaleries['objets'] = [];
  const candidats = GISEMENTS.filter((g) => g.royaume === royaume && (etendu || !g.etendu));
  let index = 0;
  etages.forEach((e, k) => {
    const etage = premier + k;
    const possibles = candidats.filter((g) => (g.etageMin ?? 0) <= etage && etage <= (g.etageMax ?? Infinity));
    if (!possibles.length) return;
    const cases: number[] = [];
    for (let x = e.x0 + 1; x < e.x1; x++) for (let y = e.sol - 2; y <= e.sol - 1; y++) if (surSol(x, y)) cases.push(i(x, y));
    const voulu = Math.round((e.x1 - e.x0) * (riche ? 0.32 : 0.24));
    for (let n = 0, essais = 0; n < voulu && essais < 200; essais++) {
      const c = rng.choix(cases);
      if (c === undefined || occupe.has(c)) continue;
      const tx = c % l, ty = Math.floor(c / l);
      // Un filon devient plus fréquent dans les quatre étages qui suivent son apparition.
      const gisement = rng.pondere(possibles, (g) => g.densite * (g.etageMin !== undefined ? 1 + 0.35 * Math.min(4, etage - g.etageMin) : 1));
      objets.push({ gisement, tx, ty, index: index++, etage: k });
      marquer(tx, ty, 1);
      n++;
    }
  });

  // 5. Les créatures volent au milieu des galeries (une par étage, en commençant par le deuxième).
  const creatures: PlanGaleries['creatures'] = [];
  let ic = 0;
  for (const c of CREATURES.filter((c) => c.royaume === royaume)) {
    for (let n = 0; n < c.nombre; n++) {
      const e = etages[1 + (n % (NB_ETAGES - 1))];
      creatures.push({ id: c.id, tx: rng.entre(e.x0 + 3, e.x1 - 3), ty: e.sol - 2, index: ic++ }); // à hauteur de tête
    }
  }

  // 6. Les décors : lanternes au plafond, torches au mur, cristaux et coffres au sol.
  const decors: PlanGaleries['decors'] = [];
  const parPlace = (p: NonNullable<Decor['place']>) => DECORS.filter((d) => d.royaume === royaume && (d.place ?? 'sol') === p);
  const plafond = parPlace('plafond'), mur = parPlace('mur'), sol = parPlace('sol');
  for (const e of etages) {
    for (let x = e.x0 + 1; x < e.x1; x++) {
      if (colonnesPuits.has(x)) continue;
      const r = rng.suivant();
      const yPlafond = [e.sol - HAUTEUR - 1, e.sol - HAUTEUR].find((y) => vide(x, y) && !vide(x, y - 1));
      if (plafond.length && yPlafond !== undefined && r < 0.13) decors.push({ decor: rng.pondere(plafond, (d) => d.densite), tx: x, ty: yPlafond });
      else if (mur.length && r < 0.22 && vide(x, e.sol - 2) && vide(x, e.sol - 3)) decors.push({ decor: rng.pondere(mur, (d) => d.densite), tx: x, ty: e.sol - 3 });
      else if (sol.length && r < 0.34) {
        const y = [e.sol - 1, e.sol - 2].find((yy) => surSol(x, yy));
        if (y !== undefined && !occupe.has(i(x, y))) { decors.push({ decor: rng.pondere(sol, (d) => d.densite), tx: x, ty: y }); occupe.add(i(x, y)); }
      }
    }
  }

  // 7. La porte du bas, au bout droit du dernier étage (sauf tout au fond), et le coffre des profondeurs
  //    au bout gauche du dernier étage du premier palier dans le noir. Sans tirage : le reste ne bouge pas.
  const pris = new Set(objets.map((o) => i(o.tx, o.ty)));
  const fin = etages[NB_ETAGES - 1];
  const libre = (x: number, y: number) => surSol(x, y) && !pris.has(i(x, y)) && !pris.has(i(x - 1, y)) && !pris.has(i(x + 1, y));
  let sortie: PlanGaleries['sortie'] = null;
  if (palier + 1 < PALIERS_MINES.length) {
    sortie = { tx: fin.x1 - 1, ty: fin.sol - 1 };
    for (let x = fin.x1 - 4; x <= fin.x1; x++) { creuser(x, fin.sol - 1); creuser(x, fin.sol - 2); }
    for (const o of [...objets]) if (o.etage === NB_ETAGES - 1 && o.tx >= fin.x1 - 4) objets.splice(objets.indexOf(o), 1);
    for (const d of [...decors]) if (d.ty >= fin.sol - 2 && d.ty < fin.sol && d.tx >= fin.x1 - 4) decors.splice(decors.indexOf(d), 1);
  }
  let coffre: PlanGaleries['coffre'] = null;
  const nuit = obscuriteDe(royaume);
  if (nuit && palier === palierDeLEtage(nuit.etageMin ?? 0)) {
    for (let x = fin.x0 + 3; x < fin.x1 - 6 && !coffre; x++) {
      for (const y of [fin.sol - 1, fin.sol - 2]) if (libre(x, y)) { coffre = { tx: x, ty: y }; break; }
    }
  }

  return { l, h, roche, echelles, trappes, etages, objets, creatures, decors, entree, sortie, coffre, premier };
}
