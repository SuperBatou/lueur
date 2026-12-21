// Le moteur des Ateliers de Port-Fanal (v1.6), sans Phaser : une grille, des pièces, des objets qui roulent.
// Données et réglages : src/data/usine.ts. Rendu : src/monde/ateliers.ts.
//
// Règles :
// - un tapis porte au plus un objet ; l'objet avance de VITESSE_TAPIS cases par seconde vers la case où il pointe ;
// - une case accepte un objet si c'est un tapis vide (qui ne pointe pas vers l'arrivant), un répartiteur vide,
//   une machine dont la recette en a besoin (et qui n'en a pas déjà trop), ou une caisse (stock pas plein) ;
// - foreuses et machines poussent ce qu'elles ont fini sur la case devant elles ;
// - on simule par petits pas ; les tapis sont traités de l'aval vers l'amont pour qu'une file pleine avance d'un bloc.
import {
  CADENCE_FOREUSE, DX, DY, HEURES_MAX_USINE, MINUTES_SIMULEES, RECETTE_USINE, RESERVE_MACHINE, SORTIE_MAX, STOCK_MAX,
  FILONS_USINE, QUARTIER_USINES, TREMIE_MAX, VITESSE_TAPIS, estMachine, opposee, recettesDe, type Dir, type TypePiece,
} from '../data/usine.ts';
import { aleatoire, hacher } from './outils.ts';

/**
 * Les filons du quartier des usines, tirés avec la graine de la partie : une case = la matière qu'une foreuse en tire.
 * Les taches ne se touchent pas et laissent libre la première colonne (l'entrée du quartier).
 */
export function filonsQuartier(graine: number): (string | null)[] {
  const { l, h } = QUARTIER_USINES;
  const g: (string | null)[] = new Array(l * h).fill(null);
  const rng = aleatoire(hacher(`${graine}:ateliers`));
  const libre = (x0: number, y0: number, w: number, hh: number) => {
    for (let y = y0 - 1; y <= y0 + hh; y++) for (let x = x0 - 1; x <= x0 + w; x++) {
      if (x < 0 || y < 0 || x >= l || y >= h) continue;
      if (g[y * l + x]) return false;
    }
    return x0 >= 2 && y0 >= 0 && x0 + w <= l && y0 + hh <= h;
  };
  for (const f of FILONS_USINE) for (let n = 0; n < f.taches; n++) {
    for (let essai = 0; essai < 200; essai++) {
      const [w, hh] = rng.suivant() < 0.5 ? f.taille : [f.taille[1], f.taille[0]];
      const x0 = 2 + Math.floor(rng.suivant() * (l - 2 - w + 1)), y0 = Math.floor(rng.suivant() * (h - hh + 1));
      if (!libre(x0, y0, w, hh)) continue;
      for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) g[y * l + x] = f.ressource;
      break;
    }
  }
  return g;
}

/** Un objet qui passe sur un tapis ou dans un répartiteur : `p` va de 0 (entrée par le côté `de`) à 1 (sortie). */
export interface ObjetEnRoute { id: string; p: number; de: Dir; vers?: Dir }

export interface PieceUsine {
  t: TypePiece;
  x: number;
  y: number;
  d: Dir;
  r?: string;                       // machine : recette choisie (src/data/usine.ts)
  e?: Record<string, number>;       // machine : entrées en réserve
  s?: Record<string, number>;       // foreuse et machine : produits finis, prêts à partir ; trémie : ce qu'on y a chargé
  prog?: number;                    // foreuse et machine : secondes de travail en cours
  marche?: boolean;                 // machine : une fabrication est en cours (ses entrées sont déjà prises)
  o?: ObjetEnRoute | null;          // tapis et répartiteur : ce qui passe
  tour?: number;                    // répartiteur : la prochaine sortie à essayer
}

export interface EtatUsine {
  pieces: PieceUsine[];
  stock: Record<string, number>;    // ce que les caisses ont reçu, à ramasser
  produit: Record<string, number>;  // tout ce qui est arrivé dans une caisse, depuis toujours
  maj: number;                      // dernière simulation (ms)
}
export const usineVide = (): EtatUsine => ({ pieces: [], stock: {}, produit: {}, maj: 0 });

const total = (r?: Record<string, number>) => (r ? Object.values(r).reduce((a, b) => a + b, 0) : 0);
const assez = (r: Record<string, number> | undefined, besoin: Record<string, number>) => Object.entries(besoin).every(([id, q]) => (r?.[id] ?? 0) >= q);

export class Usine {
  private grille = new Map<number, PieceUsine>();
  /** Tapis et répartiteurs, de l'aval vers l'amont. */
  private roulants: PieceUsine[] = [];
  /** Foreuses et machines. */
  private producteurs: PieceUsine[] = [];

  etat: EtatUsine;
  readonly l: number;
  readonly h: number;
  private readonly filonDe: (x: number, y: number) => string | null;
  /** Multiplicateur de vitesse (Grands rails, Montre à gousset). */
  vitesse = 1;
  /** Heures d'absence rattrapées au plus. */
  heuresMax = HEURES_MAX_USINE;

  constructor(etat: EtatUsine, l: number, h: number, filonDe: (x: number, y: number) => string | null) {
    this.etat = etat;
    this.l = l;
    this.h = h;
    this.filonDe = filonDe;
    // Une pièce hors de la grille (le quartier a changé de taille) revient au stock sous forme de matière.
    this.etat.pieces = this.etat.pieces.filter((p) => this.dedans(p.x, p.y));
    this.indexer();
  }

  dedans(x: number, y: number) { return x >= 0 && y >= 0 && x < this.l && y < this.h; }
  piece(x: number, y: number): PieceUsine | null { return this.dedans(x, y) ? this.grille.get(y * this.l + x) ?? null : null; }
  filon(x: number, y: number) { return this.dedans(x, y) ? this.filonDe(x, y) : null; }

  /** Après chaque changement de la grille : index des cases et ordre de traitement des tapis. */
  private indexer() {
    this.grille.clear();
    for (const p of this.etat.pieces) this.grille.set(p.y * this.l + p.x, p);
    this.producteurs = this.etat.pieces.filter((p) => p.t === 'foreuse' || p.t === 'tremie' || estMachine(p.t));
    const roulants = this.etat.pieces.filter((p) => p.t === 'tapis' || p.t === 'repartiteur');
    // Successeurs roulants de chaque tapis ou répartiteur ; on range d'abord ceux qui ne nourrissent aucun autre.
    const suivants = new Map<PieceUsine, PieceUsine[]>();
    const avant = new Map<PieceUsine, PieceUsine[]>();
    for (const p of roulants) {
      const dirs: Dir[] = p.t === 'tapis' ? [p.d] : [0, 1, 2, 3];
      const s: PieceUsine[] = [];
      for (const d of dirs) {
        const q = this.piece(p.x + DX[d], p.y + DY[d]);
        if (q && (q.t === 'tapis' || q.t === 'repartiteur') && q !== p) {
          if (q.t === 'tapis' && q.d === opposee(d)) continue; // il pointe vers nous : ce n'est pas une sortie
          s.push(q);
          (avant.get(q) ?? avant.set(q, []).get(q)!).push(p);
        }
      }
      suivants.set(p, s);
    }
    const restants = new Map(roulants.map((p) => [p, suivants.get(p)!.length]));
    const file = roulants.filter((p) => restants.get(p) === 0);
    const ordre: PieceUsine[] = [];
    const vu = new Set<PieceUsine>();
    while (file.length) {
      const p = file.shift()!;
      if (vu.has(p)) continue;
      vu.add(p);
      ordre.push(p);
      for (const q of avant.get(p) ?? []) {
        const n = restants.get(q)! - 1;
        restants.set(q, n);
        if (n <= 0) file.push(q);
      }
    }
    for (const p of roulants) if (!vu.has(p)) ordre.push(p); // boucles : n'importe quel ordre
    this.roulants = ordre;
  }

  // ─── Construction ───────────────────────────────────────────────────
  peutPoser(t: TypePiece, x: number, y: number): { ok: boolean; raison?: string } {
    if (!this.dedans(x, y)) return { ok: false, raison: 'Hors du quartier des usines.' };
    if (this.piece(x, y)) return { ok: false, raison: 'Il y a déjà quelque chose ici.' };
    if (t === 'foreuse' && !this.filonDe(x, y)) return { ok: false, raison: 'Une foreuse se pose sur un filon.' };
    return { ok: true };
  }

  poser(t: TypePiece, x: number, y: number, d: Dir): PieceUsine | null {
    if (!this.peutPoser(t, x, y).ok) return null;
    const p: PieceUsine = { t, x, y, d };
    if (estMachine(t)) p.r = recettesDe(t)[0]?.id;
    this.etat.pieces.push(p);
    this.indexer();
    return p;
  }

  /** Retire une pièce ; ce qu'elle contenait (objet en route, réserves, produits) part au stock. */
  retirer(x: number, y: number): PieceUsine | null {
    const p = this.piece(x, y);
    if (!p) return null;
    this.etat.pieces.splice(this.etat.pieces.indexOf(p), 1);
    if (p.o) this.versStock(p.o.id, 1);
    for (const [id, n] of Object.entries(p.e ?? {})) this.versStock(id, n);
    for (const [id, n] of Object.entries(p.s ?? {})) this.versStock(id, n);
    if (p.marche && p.r) for (const [id, n] of Object.entries(RECETTE_USINE[p.r].entrees)) this.versStock(id, n);
    this.indexer();
    return p;
  }

  tourner(x: number, y: number, sens = 1): boolean {
    const p = this.piece(x, y);
    if (!p) return false;
    p.d = ((p.d + sens + 4) % 4) as Dir;
    if (p.o) p.o.vers = undefined;
    this.indexer();
    return true;
  }

  /** Change la recette d'une machine : ce qui était en réserve repart au stock. */
  choisirRecette(x: number, y: number, id: string): boolean {
    const p = this.piece(x, y);
    const r = RECETTE_USINE[id];
    if (!p || !r || r.machine !== p.t) return false;
    if (p.r === id) return true;
    for (const [k, n] of Object.entries(p.e ?? {})) this.versStock(k, n);
    if (p.marche && p.r) for (const [k, n] of Object.entries(RECETTE_USINE[p.r].entrees)) this.versStock(k, n);
    p.e = {};
    p.marche = false;
    p.prog = 0;
    p.r = id;
    return true;
  }

  /** Charge une trémie : renvoie combien d'objets y sont entrés. */
  charger(x: number, y: number, id: string, n: number): number {
    const p = this.piece(x, y);
    if (!p || p.t !== 'tremie' || n <= 0) return 0;
    const s = (p.s ??= {});
    const place = Math.max(0, TREMIE_MAX - total(s));
    const pris = Math.min(place, Math.floor(n));
    if (pris > 0) s[id] = (s[id] ?? 0) + pris;
    return pris;
  }

  /** Vide une trémie : renvoie ce qu'elle contenait. */
  viderTremie(x: number, y: number): Record<string, number> {
    const p = this.piece(x, y);
    if (!p || p.t !== 'tremie' || !p.s) return {};
    const rendu = { ...p.s };
    p.s = {};
    return rendu;
  }

  private versStock(id: string, n: number) {
    if (n > 0) this.etat.stock[id] = (this.etat.stock[id] ?? 0) + n;
  }

  // ─── Simulation ─────────────────────────────────────────────────────
  /** Une case reçoit-elle `id`, arrivé par son côté `de` ? Si oui, elle le prend. */
  private accepter(c: PieceUsine | null, id: string, de: Dir, p0 = 0): boolean {
    if (!c) return false;
    switch (c.t) {
      case 'tapis':
        if (c.o || c.d === de) return false;
        c.o = { id, p: p0, de };
        return true;
      case 'repartiteur':
        if (c.o) return false;
        c.o = { id, p: p0, de };
        return true;
      case 'caisse':
        if ((this.etat.stock[id] ?? 0) >= STOCK_MAX) return false;
        this.etat.stock[id] = (this.etat.stock[id] ?? 0) + 1;
        this.etat.produit[id] = (this.etat.produit[id] ?? 0) + 1;
        return true;
      case 'foreuse': case 'tremie':
        return false;
      default: {
        const r = c.r ? RECETTE_USINE[c.r] : null;
        const besoin = r?.entrees[id];
        if (!besoin) return false;
        const e = (c.e ??= {});
        if ((e[id] ?? 0) >= besoin * RESERVE_MACHINE) return false;
        e[id] = (e[id] ?? 0) + 1;
        return true;
      }
    }
  }

  /** Les sorties possibles d'un répartiteur pour un objet arrivé par `de`, en commençant par son prochain tour. */
  private sortiesRepartiteur(p: PieceUsine, de: Dir): Dir[] {
    const ordre: Dir[] = [p.d, ((p.d + 3) % 4) as Dir, ((p.d + 1) % 4) as Dir, opposee(p.d)];
    const possibles = ordre.filter((s) => s !== de && !!this.piece(p.x + DX[s], p.y + DY[s]));
    const k = (p.tour ?? 0) % Math.max(1, possibles.length);
    return [...possibles.slice(k), ...possibles.slice(0, k)];
  }

  private pas(dt: number) {
    // 1. Ce qui roule : de l'aval vers l'amont.
    for (const p of this.roulants) {
      const o = p.o;
      if (!o) continue;
      if (p.t === 'repartiteur' && o.vers === undefined && o.p + dt * VITESSE_TAPIS >= 0.5) o.vers = this.sortiesRepartiteur(p, o.de)[0];
      const avance = o.p + dt * VITESSE_TAPIS;
      if (avance < 1) { o.p = avance; continue; }
      o.p = 1;
      const reste = Math.min(0.5, avance - 1);
      if (p.t === 'tapis') {
        if (this.accepter(this.piece(p.x + DX[p.d], p.y + DY[p.d]), o.id, opposee(p.d), reste)) p.o = null;
        continue;
      }
      const sorties = this.sortiesRepartiteur(p, o.de);
      if (o.vers !== undefined && sorties.includes(o.vers)) sorties.splice(sorties.indexOf(o.vers), 1), sorties.unshift(o.vers);
      for (const s of sorties) {
        if (!this.accepter(this.piece(p.x + DX[s], p.y + DY[s]), o.id, opposee(s), reste)) continue;
        p.o = null;
        p.tour = (p.tour ?? 0) + 1;
        break;
      }
    }
    // 2. Foreuses et machines travaillent, puis poussent un produit fini devant elles.
    for (const p of this.producteurs) {
      if (p.t === 'tremie') { /* rien à fabriquer : elle pousse ce qu'on y a chargé */ }
      else if (p.t === 'foreuse') {
        const res = this.filonDe(p.x, p.y);
        if (res && total(p.s) < SORTIE_MAX) {
          p.prog = (p.prog ?? 0) + dt;
          if (p.prog >= CADENCE_FOREUSE) {
            p.prog -= CADENCE_FOREUSE;
            const s = (p.s ??= {});
            s[res] = (s[res] ?? 0) + 1;
          }
        }
      } else {
        const r = p.r ? RECETTE_USINE[p.r] : null;
        if (r) {
          if (!p.marche && assez(p.e, r.entrees) && total(p.s) + total(r.sortie) <= SORTIE_MAX) {
            for (const [id, q] of Object.entries(r.entrees)) p.e![id] -= q;
            p.marche = true;
            p.prog = 0;
          }
          if (p.marche) {
            p.prog = (p.prog ?? 0) + dt;
            if (p.prog >= r.duree) {
              const s = (p.s ??= {});
              for (const [id, q] of Object.entries(r.sortie)) s[id] = (s[id] ?? 0) + q;
              p.marche = false;
              p.prog = 0;
            }
          }
        }
      }
      // Pousser un produit fini sur la case de devant.
      if (p.s) for (const [id, n] of Object.entries(p.s)) {
        if (n <= 0) continue;
        if (this.accepter(this.piece(p.x + DX[p.d], p.y + DY[p.d]), id, opposee(p.d))) {
          p.s[id] = n - 1;
          if (!p.s[id]) delete p.s[id];
        }
        break;
      }
    }
  }

  /** Avance la simulation de `secondes`, par pas d'au plus `pasMax`. */
  avancer(secondes: number, pasMax = 1 / 30) {
    if (secondes <= 0) return;
    const n = Math.ceil(secondes / pasMax);
    const dt = secondes / n;
    for (let k = 0; k < n; k++) this.pas(dt);
  }

  /**
   * Rattrape le temps écoulé depuis la dernière simulation : pas à pas pendant MINUTES_SIMULEES au plus,
   * puis on prolonge le débit des caisses mesuré sur les 5 dernières minutes simulées (HEURES_MAX_USINE au plus).
   */
  rattraper(maintenant = Date.now()) {
    const e = this.etat;
    if (!e.maj) { e.maj = maintenant; return; }
    const reel = Math.min(this.heuresMax * 3600, Math.max(0, (maintenant - e.maj) / 1000));
    e.maj = maintenant;
    const secondes = reel * this.vitesse;
    if (secondes <= 0) return;
    if (reel < 1.5) { this.avancer(secondes, 1 / 60); return; }
    const exact = Math.min(secondes, MINUTES_SIMULEES * 60);
    const fenetre = Math.min(exact, 300);
    this.avancer(exact - fenetre, 0.25);
    const avant = { ...e.produit };
    const tremies = this.etat.pieces.filter((p) => p.t === 'tremie');
    const chargeAvant = tremies.map((p) => total(p.s));
    this.avancer(fenetre, 0.25);
    let reste = secondes - exact;
    if (reste <= 0 || fenetre <= 0) return;
    // Une trémie qui se vide arrête ce qu'elle nourrit : on ne prolonge pas au-delà de la première à sec.
    tremies.forEach((p, k) => {
      const debit = (chargeAvant[k] - total(p.s)) / fenetre;
      if (debit > 0) reste = Math.min(reste, total(p.s) / debit);
    });
    tremies.forEach((p, k) => {
      const debit = (chargeAvant[k] - total(p.s)) / fenetre;
      if (debit <= 0 || !p.s) return;
      let aRetirer = Math.floor(debit * reste);
      for (const id of Object.keys(p.s)) {
        const n = Math.min(p.s[id], aRetirer);
        p.s[id] -= n;
        aRetirer -= n;
        if (p.s[id] <= 0) delete p.s[id];
      }
    });
    for (const [id, n] of Object.entries(e.produit)) {
      const debit = (n - (avant[id] ?? 0)) / fenetre;
      if (debit <= 0) continue;
      const gain = Math.min(Math.floor(debit * reste), STOCK_MAX - (e.stock[id] ?? 0));
      if (gain <= 0) continue;
      e.stock[id] = (e.stock[id] ?? 0) + gain;
      e.produit[id] = n + gain;
    }
  }

  /** Vide le stock (unités entières). */
  vider(): Record<string, number> {
    const pris: Record<string, number> = {};
    for (const [id, n] of Object.entries(this.etat.stock)) if (n >= 1) { pris[id] = Math.floor(n); this.etat.stock[id] = n - pris[id]; }
    for (const id of Object.keys(this.etat.stock)) if (this.etat.stock[id] <= 0) delete this.etat.stock[id];
    return pris;
  }

  /** Où dessiner l'objet d'un tapis ou d'un répartiteur, en cases (centre de la case = x + 0,5). */
  positionObjet(p: PieceUsine): { x: number; y: number } | null {
    const o = p.o;
    if (!o) return null;
    const cx = p.x + 0.5, cy = p.y + 0.5;
    const sortie: Dir = p.t === 'tapis' ? p.d : o.vers ?? opposee(o.de);
    if (o.p < 0.5) {
      const k = o.p * 2;
      return { x: cx + DX[o.de] * 0.5 * (1 - k), y: cy + DY[o.de] * 0.5 * (1 - k) };
    }
    const k = (o.p - 0.5) * 2;
    return { x: cx + DX[sortie] * 0.5 * k, y: cy + DY[sortie] * 0.5 * k };
  }

  /** Pour l'interface : ce que fait une machine (recette, réserve, progression). */
  etatMachine(p: PieceUsine): { recette: string | null; progres: number; entrees: Record<string, number>; produits: Record<string, number>; bloquee: boolean } {
    const r = p.r ? RECETTE_USINE[p.r] : null;
    const devant = this.piece(p.x + DX[p.d], p.y + DY[p.d]);
    return {
      recette: r?.id ?? null,
      progres: r ? (p.marche ? (p.prog ?? 0) / r.duree : 0) : p.t === 'foreuse' ? (p.prog ?? 0) / CADENCE_FOREUSE : 0,
      entrees: { ...(p.e ?? {}) },
      produits: { ...(p.s ?? {}) },
      bloquee: total(p.s) >= SORTIE_MAX && !devant,
    };
  }
}
