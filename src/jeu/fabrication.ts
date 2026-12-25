// La fabrication en chaîne (v1.9) : à partir de ce qu'on veut, calcule les étapes intermédiaires à fabriquer
// (planches, cordes, lingots…) et ce qu'il faut vraiment aller récolter. Rien n'est retiré du sac avant `executer`.
import { CREATURES, GISEMENTS } from '../data/monde.ts';
import { RECETTES } from '../data/recettes.ts';
import type { Recette, RoyaumeId } from '../data/types.ts';
import type { Jeu } from './jeu.ts';

export interface Etape { recette: Recette; fois: number }

export interface Plan {
  /** Tout est là, au besoin en fabriquant les étapes d'abord. */
  ok: boolean;
  /** Ce qu'il faut fabriquer, dans l'ordre. */
  etapes: Etape[];
  /** Ce qui manque et ne se fabrique pas (ou pas encore) : à récolter. */
  manques: Record<string, number>;
  /** Pourquoi un manque ne peut pas être fabriqué alors qu'il a une recette connue (« Artisanat niveau 5 »). */
  raisons: Record<string, string>;
}

/** Au plus autant de fabrications d'un coup. */
export const FOIS_MAX = 99;

const PAR_PRODUIT = new Map<string, Recette[]>();
for (const r of RECETTES) PAR_PRODUIT.set(r.produit, [...(PAR_PRODUIT.get(r.produit) ?? []), r]);
export const recettesDe = (id: string) => PAR_PRODUIT.get(id) ?? [];

/** Les royaumes où une matière se récolte ou se reçoit d'une créature. */
const LIEUX = new Map<string, RoyaumeId[]>();
const lieu = (id: string, roy: RoyaumeId) => { const l = LIEUX.get(id) ?? []; if (!l.includes(roy)) l.push(roy); LIEUX.set(id, l); };
for (const g of GISEMENTS) for (const b of g.butin) lieu(b.ressource, g.royaume);
for (const c of CREATURES) lieu(c.essence, c.royaume);
/** Trouvé par chance (un engrenage dans la ferraille) : bon à savoir, mais on compte sur la recette. */
const COURANTES = new Set(LIEUX.keys());
for (const g of GISEMENTS) for (const b of g.rares ?? []) lieu(b.ressource, g.royaume);
export const lieuxDe = (id: string) => LIEUX.get(id) ?? [];

/** La place d'une recette dans la chaîne : 0 pour une matière brute transformée, puis un de plus à chaque étage. */
const RANGS = new Map<string, number>();
function rang(id: string, vus: string[] = []): number {
  const connu = RANGS.get(id);
  if (connu !== undefined) return connu;
  if (vus.includes(id)) return 0;
  const n = Math.max(-1, ...recettesDe(id).flatMap((r) => Object.keys(r.entrees).map((e) => rang(e, [...vus, id])))) + 1;
  RANGS.set(id, n);
  return n;
}

/** Ce qui empêche d'utiliser une recette, en dehors des ingrédients. */
export function verrou(j: Jeu, r: Recette): string | null {
  const e = j.etatRecette(r, true);
  return e.ok ? null : e.raison ?? 'Indisponible';
}

class Simulation {
  reste = new Map<string, number>();
  fois = new Map<Recette, number>();
  manques: Record<string, number> = {};
  raisons: Record<string, string> = {};
  private j: Jeu;
  constructor(j: Jeu) { this.j = j; }

  private a(id: string) { return this.reste.get(id) ?? this.j.a(id); }

  private copie() {
    const s = new Simulation(this.j);
    s.reste = new Map(this.reste); s.fois = new Map(this.fois);
    s.manques = { ...this.manques }; s.raisons = { ...this.raisons };
    return s;
  }
  private prendre(s: Simulation) { this.reste = s.reste; this.fois = s.fois; this.manques = s.manques; this.raisons = s.raisons; }
  private totalManque() { return Object.values(this.manques).reduce((a, b) => a + b, 0); }

  /** Réserve d'abord ce qui est déjà dans le sac, puis fabrique le reste : une étape ne vole pas un ingrédient direct. */
  besoins(cout: Record<string, number>, pile: string[] = []) {
    const restants: [string, number][] = [];
    for (const [id, n] of Object.entries(cout)) {
      const pris = Math.min(n, this.a(id));
      this.reste.set(id, this.a(id) - pris);
      if (n > pris) restants.push([id, n - pris]);
    }
    for (const [id, n] of restants) this.produire(id, n, pile);
  }

  private manquer(id: string, n: number, raison?: string) {
    this.manques[id] = (this.manques[id] ?? 0) + n;
    if (raison) this.raisons[id] = raison;
  }

  private produire(id: string, n: number, pile: string[]) {
    // Une étape précédente a pu en laisser de reste.
    const deja = Math.min(n, this.a(id));
    if (deja) { this.reste.set(id, this.a(id) - deja); n -= deja; }
    if (n <= 0) return;
    const toutes = pile.includes(id) ? [] : recettesDe(id);
    const libres = toutes.filter((r) => !verrou(this.j, r));
    if (!libres.length) {
      const connue = toutes.find((r) => this.j.recetteConnue(r));
      this.manquer(id, n, connue && verrou(this.j, connue) || undefined);
      return;
    }
    const recoltable = COURANTES.has(id) && lieuxDe(id).some((roy) => this.j.etat.royaumesOuverts.includes(roy));
    // Plusieurs façons de l'obtenir : on prend la première qui passe avec le sac, quitte à en mêler deux.
    if (libres.length > 1 || recoltable) {
      for (const r of libres) {
        const voulu = Math.ceil(n / r.quantite);
        let bas = 0, haut = voulu, essai: Simulation | null = null;
        while (bas < haut) {
          const m = haut === voulu && !essai && bas === 0 ? voulu : Math.ceil((bas + haut) / 2);
          const s = this.copie();
          s.lancer(r, m, [...pile, id]);
          if (s.totalManque() === this.totalManque()) { bas = m; essai = s; } else haut = m - 1;
        }
        if (!essai) continue;
        this.prendre(essai);
        const obtenu = bas * r.quantite;
        if (obtenu >= n) { if (obtenu > n) this.reste.set(id, this.a(id) + obtenu - n); return; }
        n -= obtenu;
      }
      if (recoltable) { this.manquer(id, n); return; }
    }
    const r = libres[0], fois = Math.ceil(n / r.quantite);
    this.lancer(r, fois, [...pile, id]);
    if (fois * r.quantite > n) this.reste.set(id, this.a(id) + fois * r.quantite - n);
  }

  lancer(r: Recette, fois: number, pile: string[] = [r.produit]) {
    this.besoins(Object.fromEntries(Object.entries(r.entrees).map(([id, n]) => [id, n * fois])), pile);
    this.fois.set(r, (this.fois.get(r) ?? 0) + fois);
  }

  plan(): Plan {
    const etapes = [...this.fois].map(([recette, fois]) => ({ recette, fois })).sort((a, b) => rang(a.recette.produit) - rang(b.recette.produit));
    return { ok: !Object.keys(this.manques).length, etapes, manques: this.manques, raisons: this.raisons };
  }
}

/** Réunir des objets (une étape de chantier, une commande) : ce qu'il faut fabriquer, ce qu'il faut trouver. */
export function planBesoins(j: Jeu, ...couts: Record<string, number>[]): Plan {
  const s = new Simulation(j);
  for (const c of couts) s.besoins(c);
  return s.plan();
}

/** Fabriquer `fois` fois une recette, étapes intermédiaires comprises (la recette elle-même est la dernière étape). */
export function planRecette(j: Jeu, r: Recette, fois = 1): Plan {
  const s = new Simulation(j);
  s.lancer(r, fois);
  return s.plan();
}

/** Combien de fois on peut lancer cette recette avec ce qu'on a, en fabriquant les étapes. */
export function combienDeFois(j: Jeu, r: Recette, max = FOIS_MAX): number {
  if (!j.etatRecette(r, true).ok) return 0;
  if (j.objetUnique(r.produit)) max = 1;
  let bas = 0, haut = 1;
  while (haut <= max && planRecette(j, r, haut).ok) { bas = haut; haut *= 2; }
  haut = Math.min(haut - 1, max);
  while (bas < haut) {
    const m = Math.ceil((bas + haut) / 2);
    if (planRecette(j, r, m).ok) bas = m; else haut = m - 1;
  }
  return bas;
}

/** Lance les étapes d'un plan dans l'ordre. Renvoie le nombre de fabrications faites. */
export function executer(j: Jeu, plan: Plan): number {
  if (!plan.ok) return 0;
  let n = 0;
  for (const { recette, fois } of plan.etapes) n += j.fabriquer(recette.id, fois);
  return n;
}

/** Pour un coût qu'on ne peut pas encore réunir : fabrique tout de même ce qui peut l'être, objet par objet. */
export function preparer(j: Jeu, cout: Record<string, number>): Record<string, number> {
  const faits: Record<string, number> = {};
  for (const id of Object.keys(cout)) {
    // Les autres lignes du coût gardent ce qui est déjà dans le sac pour elles.
    const possible = (n: number) => planBesoins(j, Object.fromEntries(Object.entries(cout).map(([x, m]) => [x, x === id ? n : Math.min(m, j.a(x))])));
    let bas = Math.min(cout[id], j.a(id)), haut = cout[id];
    const avant = j.a(id);
    while (bas < haut) {
      const m = Math.ceil((bas + haut) / 2);
      if (possible(m).ok) bas = m; else haut = m - 1;
    }
    if (bas > avant) executer(j, possible(bas));
    if (j.a(id) > avant) faits[id] = j.a(id) - avant;
  }
  return faits;
}
