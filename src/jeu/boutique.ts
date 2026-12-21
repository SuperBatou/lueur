// Le moteur de la Boutique de Port-Fanal (v1.6), sans Phaser. Données et réglages : src/data/boutique.ts.
// La réserve est une grille de colis aux formes emboîtées ; on analyse le rangement (bonus de prix, temps pour
// regarnir, ordre, clients attirés), puis chaque client réagit au prix d'un étal et achète, ou non.
import {
  ACCORDS, BONUS_RANGEMENT, CLIENT, CLIENTS, ETALS_PAR_ETAPE, FAMILLES, FORMES, JOURNEE, MEUBLE_RESERVE, POPULARITE, REACTIONS,
  TAILLES_RESERVE, familleDe, formeDe, lotDe, vendable,
  type DefClient, type Famille, type Forme, type Reaction, type TypeClient, type TypeMeubleReserve,
} from '../data/boutique.ts';
import { valeurDe } from '../data/valeurs.ts';

export type Rot = 0 | 1 | 2 | 3;
export interface ColisPose { uid: number; id: string; n: number; x: number; y: number; rot: Rot }
export interface MeublePoseReserve { uid: number; type: TypeMeubleReserve; x: number; y: number; rot: Rot }
/** Ce qu'on a appris des prix d'une matière (prix à l'unité, ramenés à un client ordinaire et un colis sans bonus). */
export interface Carnet { ravi?: number; content?: [number, number]; hesitant?: [number, number]; fache?: number }

export interface EtatBoutique {
  taille: number;                                  // index dans TAILLES_RESERVE
  colis: ColisPose[];
  meubles: MeublePoseReserve[];
  achetes: Partial<Record<TypeMeubleReserve, number>>; // meubles de réserve achetés (posés ou pas)
  etals: (number | null)[];                         // uid du colis montré sur chaque étal
  prix: Record<string, number>;                     // prix à l'unité choisi pour chaque matière
  carnet: Record<string, Carnet>;
  popularite: Record<string, number>;
  jour: string;
  mode: string | null;
  vendusJour: Record<string, number>;
  renommee: number;
  stats: { journees: number; ventes: number; recette: number; pourboires: number; voleurs: number; recordJour: number; meilleure: { id: string; total: number } | null };
  uid: number;
}

export const boutiqueVide = (): EtatBoutique => ({
  taille: 0, colis: [], meubles: [], achetes: {}, etals: [], prix: {}, carnet: {}, popularite: {}, jour: '', mode: null,
  vendusJour: {}, renommee: 0, stats: { journees: 0, ventes: 0, recette: 0, pourboires: 0, voleurs: 0, recordJour: 0, meilleure: null }, uid: 1,
});

/** Les cases d'une forme tournée de `rot` quarts de tour, ramenées en haut à gauche. */
export function casesForme(forme: Forme, rot: Rot): [number, number][] {
  let c = FORMES[forme].map(([x, y]) => [x, y] as [number, number]);
  for (let k = 0; k < rot; k++) c = c.map(([x, y]) => [-y, x] as [number, number]);
  const mx = Math.min(...c.map((p) => p[0])), my = Math.min(...c.map((p) => p[1]));
  return c.map(([x, y]) => [x - mx, y - my] as [number, number]);
}

export interface AnalyseColis {
  uid: number;
  famille: Famille;
  bonus: number;                 // multiplicateur de prix (1 = aucun)
  raisons: string[];             // « Rayon Métaux », « Accord Atelier », « Écrin »…
  temps: number;                 // secondes pour regarnir un étal avec ce colis
  cases: [number, number][];
}
export interface AnalyseReserve {
  colis: Map<number, AnalyseColis>;
  ordre: number;                 // 0 (bric-à-brac) à 1 (impeccable)
  style: 'soignee' | 'ordinaire' | 'bric';
  poids: Record<TypeClient, number>;
  occupees: number;
  libres: number;
}

export class Boutique {
  etat: EtatBoutique;
  /** Colis qu'un client tient en ce moment (pendant une journée de vente) : ni à prendre dans la réserve, ni à montrer. Pas sauvegardé. */
  enMain = new Set<number>();
  constructor(etat: EtatBoutique) { this.etat = etat; }

  dimensions() { return TAILLES_RESERVE[Math.min(this.etat.taille, TAILLES_RESERVE.length - 1)]; }
  /** La porte de la réserve : à gauche, au milieu (hors de la grille). */
  porte() { return { x: -1, y: Math.floor(this.dimensions().h / 2) }; }

  casesColis(c: { id: string; x: number; y: number; rot: Rot }): [number, number][] {
    return casesForme(formeDe(c.id), c.rot).map(([x, y]) => [x + c.x, y + c.y] as [number, number]);
  }
  casesMeuble(m: { type: TypeMeubleReserve; x: number; y: number; rot: Rot }): [number, number][] {
    return casesForme(MEUBLE_RESERVE[m.type].forme, m.rot).map(([x, y]) => [x + m.x, y + m.y] as [number, number]);
  }

  /** Grille des occupants : `c12` (colis), `m3` (meuble de réserve). */
  private occupation(sauf?: string): Map<string, string> {
    const g = new Map<string, string>();
    for (const c of this.etat.colis) if (`c${c.uid}` !== sauf) for (const [x, y] of this.casesColis(c)) g.set(`${x},${y}`, `c${c.uid}`);
    for (const m of this.etat.meubles) if (`m${m.uid}` !== sauf) for (const [x, y] of this.casesMeuble(m)) g.set(`${x},${y}`, `m${m.uid}`);
    return g;
  }

  peutPlacer(cases: [number, number][], sauf?: string): boolean {
    const { l, h } = this.dimensions();
    const g = this.occupation(sauf);
    return cases.every(([x, y]) => x >= 0 && y >= 0 && x < l && y < h && !g.has(`${x},${y}`));
  }

  /** Une place libre pour une forme (le premier trou qui convient, en essayant les rotations). */
  trouverPlace(forme: Forme): { x: number; y: number; rot: Rot } | null {
    const { l, h } = this.dimensions();
    for (const rot of [0, 1, 2, 3] as Rot[]) for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      const cases = casesForme(forme, rot).map(([a, b]) => [a + x, b + y] as [number, number]);
      if (this.peutPlacer(cases)) return { x, y, rot };
    }
    return null;
  }

  placerColis(id: string, n: number, x: number, y: number, rot: Rot): ColisPose | null {
    if (!vendable(id) || n <= 0) return null;
    const c: ColisPose = { uid: this.etat.uid++, id, n, x, y, rot };
    if (!this.peutPlacer(this.casesColis(c))) { this.etat.uid--; return null; }
    this.etat.colis.push(c);
    return c;
  }

  deplacerColis(uid: number, x: number, y: number, rot: Rot): boolean {
    const c = this.etat.colis.find((k) => k.uid === uid);
    if (!c) return false;
    if (!this.peutPlacer(this.casesColis({ id: c.id, x, y, rot }), `c${uid}`)) return false;
    c.x = x; c.y = y; c.rot = rot;
    return true;
  }

  /** Retire un colis de la réserve (et de son étal) ; renvoie ce qu'il contenait. */
  retirerColis(uid: number): ColisPose | null {
    const k = this.etat.colis.findIndex((c) => c.uid === uid);
    if (k < 0) return null;
    const [c] = this.etat.colis.splice(k, 1);
    this.etat.etals = this.etat.etals.map((u) => (u === uid ? null : u));
    this.enMain.delete(uid);
    return c;
  }

  meublesLibres(type: TypeMeubleReserve) { return (this.etat.achetes[type] ?? 0) - this.etat.meubles.filter((m) => m.type === type).length; }

  poserMeuble(type: TypeMeubleReserve, x: number, y: number, rot: Rot): boolean {
    if (this.meublesLibres(type) <= 0) return false;
    const m: MeublePoseReserve = { uid: this.etat.uid++, type, x, y, rot };
    if (!this.peutPlacer(this.casesMeuble(m))) { this.etat.uid--; return false; }
    this.etat.meubles.push(m);
    return true;
  }

  deplacerMeuble(uid: number, x: number, y: number, rot: Rot): boolean {
    const m = this.etat.meubles.find((k) => k.uid === uid);
    if (!m) return false;
    if (!this.peutPlacer(this.casesMeuble({ type: m.type, x, y, rot }), `m${uid}`)) return false;
    m.x = x; m.y = y; m.rot = rot;
    return true;
  }

  retirerMeuble(uid: number): boolean {
    const k = this.etat.meubles.findIndex((m) => m.uid === uid);
    if (k < 0) return false;
    this.etat.meubles.splice(k, 1);
    return true;
  }

  // ─── Analyse du rangement ───────────────────────────────────────────
  analyser(): AnalyseReserve {
    const { l, h } = this.dimensions();
    const porte = this.porte();
    const g = this.occupation();
    const colis = new Map<number, AnalyseColis>();
    const parUid = new Map(this.etat.colis.map((c) => [c.uid, c]));
    const meubleDe = new Map(this.etat.meubles.map((m) => [m.uid, m]));
    // Voisins (4-connexité) de chaque colis : colis et meubles.
    const voisins = new Map<number, { colis: Set<number>; meubles: Set<number> }>();
    for (const c of this.etat.colis) {
      const cases = this.casesColis(c);
      const v = { colis: new Set<number>(), meubles: new Set<number>() };
      for (const [x, y] of cases) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const o = g.get(`${x + dx},${y + dy}`);
        if (!o) continue;
        const u = Number(o.slice(1));
        if (o[0] === 'c' && u !== c.uid) v.colis.add(u);
        if (o[0] === 'm') v.meubles.add(u);
      }
      voisins.set(c.uid, v);
      colis.set(c.uid, { uid: c.uid, famille: familleDe(c.id), bonus: 1, raisons: [], temps: 0, cases });
    }
    // Rayons : composantes connexes de colis d'une même famille.
    const rayon = new Map<number, number>();
    for (const c of this.etat.colis) {
      if (rayon.has(c.uid)) continue;
      const f = familleDe(c.id);
      const pile = [c.uid];
      const membres: number[] = [];
      rayon.set(c.uid, -1);
      while (pile.length) {
        const u = pile.pop()!;
        membres.push(u);
        for (const w of voisins.get(u)!.colis) if (!rayon.has(w) && familleDe(parUid.get(w)!.id) === f) { rayon.set(w, -1); pile.push(w); }
      }
      for (const u of membres) rayon.set(u, membres.length);
    }
    let ranges = 0;
    for (const c of this.etat.colis) {
      const a = colis.get(c.uid)!;
      const v = voisins.get(c.uid)!;
      const fams = new Set([...v.colis].map((u) => familleDe(parUid.get(u)!.id)));
      let bonus = 0;
      if (fams.has(a.famille)) {
        ranges++;
        bonus += BONUS_RANGEMENT.voisinFamille;
        a.raisons.push(`Rayon ${FAMILLES[a.famille].nom}`);
        if ((rayon.get(c.uid) ?? 0) >= 4) { bonus += BONUS_RANGEMENT.grandRayon; a.raisons.push('Grand rayon'); }
      }
      const accord = ACCORDS.find((x) => (x.a === a.famille && fams.has(x.b)) || (x.b === a.famille && fams.has(x.a)));
      if (accord) { bonus += BONUS_RANGEMENT.accord; a.raisons.push(`Accord ${accord.nom}`); }
      for (const u of v.meubles) {
        const def = MEUBLE_RESERVE[meubleDe.get(u)!.type];
        if (def.familles?.includes(a.famille) && def.bonus) { bonus += def.bonus; a.raisons.push(def.nom); }
      }
      a.bonus = 1 + bonus;
      // Temps pour le sortir : distance de sa case la plus proche jusqu'à la porte ; une lampe proche le divise.
      const d = Math.min(...a.cases.map(([x, y]) => Math.abs(x - porte.x) + Math.abs(y - porte.y)));
      let temps = BONUS_RANGEMENT.tempsBase + BONUS_RANGEMENT.tempsParCase * (d - 1);
      const lampe = this.etat.meubles.some((m) => MEUBLE_RESERVE[m.type].vitesse
        && this.casesMeuble(m).some(([mx, my]) => a.cases.some(([x, y]) => Math.max(Math.abs(mx - x), Math.abs(my - y)) <= 1)));
      if (lampe) { temps *= 0.5; a.raisons.push('Lampe'); }
      a.temps = Math.round(temps * 10) / 10;
    }
    const n = this.etat.colis.length;
    const ordre = n <= 2 ? 0.5 : ranges / n;
    const style = ordre >= 0.7 ? 'soignee' : ordre <= 0.3 ? 'bric' : 'ordinaire';
    // Les clients qu'attire la réserve.
    const part = (fs: Famille[]) => (n ? this.etat.colis.filter((c) => fs.includes(familleDe(c.id))).length / n : 0);
    const poids = Object.fromEntries(CLIENTS.map((c) => [c.type, c.poids])) as Record<TypeClient, number>;
    if (style === 'soignee') { poids.bourgeois *= 2.5; poids.collectionneur *= 2; poids.chineur *= 0.5; poids.voleur *= 0.3; }
    if (style === 'bric') { poids.chineur *= 2.5; poids.voleur *= 2.5; poids.bourgeois *= 0.3; }
    poids.artisan *= 1 + 2 * part(['bois', 'pierre', 'metal', 'mecanique', 'textile']);
    poids.marin *= 1 + 3 * part(['peche', 'vivres']);
    poids.collectionneur *= 0.5 + 4 * part(['precieux', 'magie']);
    if (this.etat.meubles.some((m) => m.type === 'ecrin')) poids.collectionneur *= 1.5;
    if (this.etat.meubles.some((m) => m.type === 'glaciere')) poids.marin *= 1.5;
    const occupees = this.occupation().size;
    return { colis, ordre, style, poids, occupees, libres: this.dimensions().l * this.dimensions().h - occupees };
  }

  // ─── Prix, popularité et carnet ─────────────────────────────────────
  popularite(id: string) { return (this.etat.popularite[id] ?? 1) * (this.etat.mode === id ? POPULARITE.mode : 1); }

  /** Chaque matin : la popularité dérive, revient vers 1, et la Gazette annonce une matière à la mode. */
  nouvelleJournee(jour: string, candidats: string[], hasard: () => number) {
    if (this.etat.jour === jour) return false;
    this.etat.jour = jour;
    for (const [id, p] of Object.entries(this.etat.popularite)) {
      const v = p + (1 - p) * POPULARITE.retour + (hasard() * 2 - 1) * POPULARITE.derive;
      this.etat.popularite[id] = Math.min(POPULARITE.max, Math.max(POPULARITE.min, v));
    }
    this.etat.vendusJour = {};
    this.etat.mode = candidats.length ? candidats[Math.floor(hasard() * candidats.length)] : null;
    return true;
  }

  /** Le prix à l'unité qu'un client trouve juste pour ce colis. */
  prixJuste(c: ColisPose, client: DefClient, analyse: AnalyseReserve): number {
    const a = analyse.colis.get(c.uid);
    const aime = client.aime?.includes(familleDe(c.id)) ? 1 + (client.bonusAime ?? 0) : 1;
    return valeurDe(c.id) * this.popularite(c.id) * (a?.bonus ?? 1) * client.tolerance * aime;
  }

  reaction(c: ColisPose, prix: number, client: DefClient, analyse: AnalyseReserve): Reaction {
    const q = prix / Math.max(0.01, this.prixJuste(c, client, analyse));
    return REACTIONS.find((r) => q <= r.jusqua)!.reaction;
  }

  /** Note la réaction dans le carnet (prix ramené à un client ordinaire, colis sans bonus, popularité du jour). */
  noter(c: ColisPose, prix: number, reaction: Reaction, client: DefClient, analyse: AnalyseReserve) {
    const a = analyse.colis.get(c.uid);
    const aime = client.aime?.includes(familleDe(c.id)) ? 1 + (client.bonusAime ?? 0) : 1;
    const p = Math.round(prix / ((a?.bonus ?? 1) * client.tolerance * aime));
    const k = (this.etat.carnet[c.id] ??= {});
    const bande = (b: [number, number] | undefined): [number, number] => (b ? [Math.min(b[0], p), Math.max(b[1], p)] : [p, p]);
    if (reaction === 'ravi') k.ravi = Math.max(k.ravi ?? 0, p);
    if (reaction === 'content') k.content = bande(k.content);
    if (reaction === 'hesitant') k.hesitant = bande(k.hesitant);
    if (reaction === 'fache') k.fache = Math.min(k.fache ?? Infinity, p);
  }

  /** Après une réaction : la popularité bouge (et baisse un peu à chaque vente : l'envie s'épuise). */
  apresReaction(id: string, reaction: Reaction, vendu: boolean) {
    const r = REACTIONS.find((x) => x.reaction === reaction)!;
    let p = (this.etat.popularite[id] ?? 1) + r.popularite;
    if (vendu) { p -= POPULARITE.saturation; this.etat.vendusJour[id] = (this.etat.vendusJour[id] ?? 0) + 1; }
    this.etat.popularite[id] = Math.min(POPULARITE.max, Math.max(POPULARITE.min, p));
    if (reaction === 'ravi' || reaction === 'content') this.etat.renommee += reaction === 'ravi' ? 2 : 1;
    if (reaction === 'fache') this.etat.renommee = Math.max(0, this.etat.renommee - 1);
  }

  /** Un client achète le colis d'un étal : renvoie le total payé (sans pourboire). Le colis quitte la réserve. */
  vendre(etal: number): { id: string; n: number; total: number } | null {
    const uid = this.etat.etals[etal];
    return uid != null ? this.vendreColis(uid) : null;
  }

  /** Vend un colis (au prix à l'unité convenu avec le client, sinon au prix affiché) ; il quitte la réserve et son étal. */
  vendreColis(uid: number, prixUnite?: number): { id: string; n: number; total: number } | null {
    const c = this.etat.colis.find((k) => k.uid === uid);
    if (!c) return null;
    const prix = Math.max(1, Math.round(prixUnite ?? this.prixDe(c.id)));
    const total = prix * c.n;
    this.retirerColis(c.uid);
    const s = this.etat.stats;
    s.ventes++;
    s.recette += total;
    if (!s.meilleure || total > s.meilleure.total) s.meilleure = { id: c.id, total };
    return { id: c.id, n: c.n, total };
  }

  prixDe(id: string) { return Math.max(1, Math.round(this.etat.prix[id] ?? valeurDe(id))); }
  fixerPrix(id: string, prix: number) { this.etat.prix[id] = Math.max(1, Math.min(99999, Math.round(prix))); }

  /** Le prochain colis de la même matière à sortir de la réserve (le plus rapide à atteindre), hors colis déjà promis. */
  prochainColis(id: string, analyse: AnalyseReserve, exclus?: ReadonlySet<number>): ColisPose | null {
    const montres = new Set(this.etat.etals.filter((u): u is number => u != null));
    const candidats = this.etat.colis.filter((c) => c.id === id && !montres.has(c.uid) && !this.enMain.has(c.uid) && !exclus?.has(c.uid));
    candidats.sort((a, b) => (analyse.colis.get(a.uid)?.temps ?? 99) - (analyse.colis.get(b.uid)?.temps ?? 99));
    return candidats[0] ?? null;
  }

  nbEtals(etapeBoutique: number) { return ETALS_PAR_ETAPE[Math.min(etapeBoutique, ETALS_PAR_ETAPE.length - 1)]; }

  /** Ajuste la liste des étals à leur nombre, sans perdre ce qui y est montré. */
  ajusterEtals(n: number) {
    const e = this.etat.etals.slice(0, n);
    while (e.length < n) e.push(null);
    const valides = new Set(this.etat.colis.map((c) => c.uid));
    this.etat.etals = e.map((u) => (u != null && valides.has(u) ? u : null));
  }

  montrer(etal: number, uid: number | null) {
    if (etal < 0 || etal >= this.etat.etals.length) return false;
    if (uid != null && (!this.etat.colis.some((c) => c.uid === uid) || this.enMain.has(uid))) return false;
    this.etat.etals = this.etat.etals.map((u, k) => (k === etal ? uid : u === uid ? null : u));
    return true;
  }

  /** Combien de clients viendront aujourd'hui. */
  clientsDuJour(): number {
    const etals = this.etat.etals.filter((u) => u != null).length;
    return Math.round(JOURNEE.clientsBase + etals * JOURNEE.clientsParEtal + Math.min(12, this.etat.renommee / 25));
  }

  tirerClient(analyse: AnalyseReserve, hasard: () => number): DefClient {
    const entrees = Object.entries(analyse.poids) as [TypeClient, number][];
    const somme = entrees.reduce((s, [, p]) => s + p, 0);
    let t = hasard() * somme;
    for (const [type, p] of entrees) { t -= p; if (t <= 0) return CLIENT[type]; }
    return CLIENT.badaud;
  }

  /** L'étal qu'un client regarde : d'abord ce qu'il aime ; un collectionneur ne regarde que ça. */
  choisirEtal(client: DefClient, hasard: () => number): number | null {
    const garnis = this.etat.etals.map((u, k) => ({ u, k })).filter((e) => e.u != null);
    if (!garnis.length) return null;
    const colisDe = (u: number) => this.etat.colis.find((c) => c.uid === u);
    const aimes = garnis.filter((e) => client.aime?.includes(familleDe(colisDe(e.u!)?.id ?? '')));
    if (client.seulement && !aimes.length) return null;
    const liste = aimes.length && hasard() < 0.75 ? aimes : garnis;
    return liste[Math.floor(hasard() * liste.length)].k;
  }

  lotDe(id: string) { return lotDe(id); }
}
