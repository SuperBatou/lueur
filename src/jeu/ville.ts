// Port-Fanal (v1.6), côté règles et sans Phaser : le Lumen, les Ateliers, la Boutique, le Bazar et le courrier.
// Le Jeu en garde une instance (jeu.ville) ; la scène de la ville et les panneaux l'appellent.
import { BAZAR, COURRIER, KIT_ATELIERS, type ArticleBazar } from '../data/ville.ts';
import { BONUS_RAILS, HEURES_MAX_USINE, HEURES_MAX_USINE_NUIT, PIECE, PIECE_PAR_OBJET, QUARTIER_USINES, estMachine, type Dir, type TypePiece } from '../data/usine.ts';
import { JOURNEE, MEUBLE_RESERVE, TAILLES_RESERVE, candidatsMode, formeDe, lotDe, vendable, type TypeMeubleReserve } from '../data/boutique.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { ENSEMBLE } from '../data/reliques.ts';
import { Usine, filonsQuartier } from './usine.ts';
import { Boutique, type Rot } from './boutique.ts';
import { aleatoire, hacher, jourLocal } from './outils.ts';
import type { Jeu } from './jeu.ts';

export interface BilanJournee { ventes: number; recette: number; pourboires: number; voleurs: number; attrapes: number; clients: number; meilleure: { id: string; total: number } | null }

export class PortFanal {
  private jeu: Jeu;
  private _usine: Usine | null = null;
  private _filons: (string | null)[] | null = null;
  private _boutique: Boutique | null = null;

  constructor(jeu: Jeu) { this.jeu = jeu; }

  private get etat() { return this.jeu.etat; }
  private bonus(id: string) { return this.etat.bonus.includes(id); }

  // ─── Le Lumen ───────────────────────────────────────────────────────
  /** Le Lumen est réparé : il fait la navette entre le Bourg et Port-Fanal, dans les deux sens. */
  lumenPret() { return this.jeu.chantier('port').etape >= 4; }
  /** La cale est bâtie : l'épave du Lumen attend au Port. */
  lumenAuPort() { return this.jeu.chantier('port').etape >= 3; }

  // ─── Les Ateliers ───────────────────────────────────────────────────
  ateliersOuverts() { return this.bonus('usine'); }
  filons() { return (this._filons ??= filonsQuartier(this.etat.graine)); }
  filon(x: number, y: number) { return this.filons()[y * QUARTIER_USINES.l + x] ?? null; }

  usine(): Usine {
    const e = this.etat.usine;
    if (!this._usine || this._usine.etat !== e) this._usine = new Usine(e, QUARTIER_USINES.l, QUARTIER_USINES.h, (x, y) => this.filon(x, y));
    const u = this._usine;
    u.vitesse = 1 + (this.bonus('usine_vitesse') ? BONUS_RAILS : 0) + this.jeu.bonusRelique('usine');
    u.heuresMax = this.bonus('usine_nuit') ? HEURES_MAX_USINE_NUIT : HEURES_MAX_USINE;
    return u;
  }

  /** Fait tourner les Ateliers jusqu'à maintenant (chaque seconde, et à chaque image quand on les regarde). */
  majUsine(maintenant = Date.now()) {
    if (!this.ateliersOuverts()) return;
    const e = this.etat.usine;
    const avant = Object.values(e.produit).reduce((a, b) => a + b, 0);
    this.usine().rattraper(maintenant);
    if (Object.values(e.produit).reduce((a, b) => a + b, 0) !== avant) this.jeu.marquer();
  }

  /** Margot offre de quoi démarrer, une seule fois. */
  donnerKit() {
    if (this.etat.ville.kit) return;
    this.etat.ville.kit = true;
    this.jeu.donner(KIT_ATELIERS, 'quete');
  }

  /** Pose une pièce tirée du sac. */
  poserPiece(objet: string, x: number, y: number, d: Dir): { ok: boolean; raison?: string } {
    const def = PIECE_PAR_OBJET[objet];
    if (!def) return { ok: false, raison: 'Ce n’est pas une pièce des Ateliers.' };
    if (!this.ateliersOuverts()) return { ok: false, raison: 'Les Ateliers sont encore fermés.' };
    if (this.jeu.a(objet) < 1) return { ok: false, raison: `Il te faut ${RESSOURCE[objet].nom.toLowerCase()} (Atelier mécanique de l’Entrepôt).` };
    const u = this.usine();
    u.rattraper();
    const v = u.peutPoser(def.type, x, y);
    if (!v.ok) return v;
    u.poser(def.type, x, y, d);
    this.jeu.retirer(objet, 1);
    this.jeu.bus.emit('son', 'metalClick');
    return { ok: true };
  }

  /** Retire une pièce : elle revient dans le sac, ce qu'elle portait part au stock des Ateliers. */
  retirerPiece(x: number, y: number): TypePiece | null {
    const u = this.usine();
    u.rattraper();
    const p = u.piece(x, y);
    if (!p) return null;
    // Une trémie rend son chargement dans le sac plutôt qu'au stock.
    if (p.t === 'tremie') for (const [id, n] of Object.entries(u.viderTremie(x, y))) this.jeu.ajouter(id, n);
    u.retirer(x, y);
    this.jeu.ajouter(PIECE[p.t].objet, 1);
    this.jeu.bus.emit('son', 'dropLeather');
    return p.t;
  }

  tournerPiece(x: number, y: number, sens = 1) {
    const ok = this.usine().tourner(x, y, sens);
    if (ok) { this.jeu.bus.emit('son', 'creak1'); this.jeu.changer(); }
    return ok;
  }

  choisirRecette(x: number, y: number, recette: string) {
    const ok = this.usine().choisirRecette(x, y, recette);
    if (ok) this.jeu.changer();
    return ok;
  }

  /** Charge une trémie depuis le sac. */
  chargerTremie(x: number, y: number, id: string, n: number): number {
    if (RESSOURCE[id]?.categorie === 'monnaie') return 0;
    const pris = this.usine().charger(x, y, id, Math.min(n, this.jeu.a(id)));
    if (pris > 0) { this.jeu.retirer(id, pris); this.jeu.bus.emit('son', 'dropLeather'); }
    return pris;
  }

  /** Tout le stock des Ateliers passe dans le sac. */
  ramasserStock(): Record<string, number> {
    const u = this.usine();
    u.rattraper();
    const pris = u.vider();
    for (const [id, n] of Object.entries(pris)) this.jeu.ajouter(id, n, 'fabrication');
    if (Object.keys(pris).length) this.jeu.bus.emit('son', 'handleCoins');
    return pris;
  }

  /** Les pièces posées, par type (pour le tableau des Ateliers). */
  comptePieces(): Partial<Record<TypePiece, number>> {
    const c: Partial<Record<TypePiece, number>> = {};
    for (const p of this.etat.usine.pieces) c[p.t] = (c[p.t] ?? 0) + 1;
    return c;
  }

  machinesEnPanne(): number {
    const u = this.usine();
    return this.etat.usine.pieces.filter((p) => (estMachine(p.t) || p.t === 'foreuse') && u.etatMachine(p).bloquee).length;
  }

  // ─── La Boutique ────────────────────────────────────────────────────
  boutiqueOuverte() { return this.bonus('boutique'); }

  boutique(): Boutique {
    const e = this.etat.boutique;
    if (!this._boutique || this._boutique.etat !== e) this._boutique = new Boutique(e);
    const b = this._boutique;
    b.ajusterEtals(b.nbEtals(this.jeu.chantier('boutique').etape));
    return b;
  }

  /** Chaque jour : la popularité bouge et la Gazette annonce la mode du jour. */
  preparerBoutique() {
    const jour = jourLocal();
    const b = this.boutique();
    const candidats = candidatsMode((r) => this.jeu.saitRecolter(r.id) || (this.etat.decouvert[r.id] ?? 0) > 0);
    if (b.nouvelleJournee(jour, candidats, aleatoire(hacher(`${this.etat.graine}:gazette:${jour}`)).suivant)) this.jeu.marquer();
  }

  /** Un colis passe du sac à la réserve (à la première place libre, ou à la place donnée). */
  creerColis(id: string, place?: { x: number; y: number; rot: Rot }): { ok: boolean; raison?: string; uid?: number } {
    if (!vendable(id)) return { ok: false, raison: 'Ça ne se vend pas à la Boutique.' };
    const n = Math.min(lotDe(id), this.jeu.a(id));
    if (n <= 0) return { ok: false, raison: 'Tu n’en as plus dans ton sac.' };
    const b = this.boutique();
    const p = place ?? b.trouverPlace(formeDe(id));
    if (!p) return { ok: false, raison: 'Plus de place dans la réserve : range-la, ou agrandis-la.' };
    const c = b.placerColis(id, n, p.x, p.y, p.rot);
    if (!c) return { ok: false, raison: 'Ce colis ne rentre pas ici.' };
    this.jeu.retirer(id, n);
    this.jeu.bus.emit('son', 'dropLeather');
    return { ok: true, uid: c.uid };
  }

  /** Un colis de la réserve revient dans le sac (pas celui qu'un client tient en main). */
  rendreColis(uid: number) {
    if (this.boutique().enMain.has(uid)) return false;
    const c = this.boutique().retirerColis(uid);
    if (c) { this.jeu.ajouter(c.id, c.n); this.jeu.changer(); }
    return !!c;
  }

  prochaineTaille() {
    const t = this.etat.boutique.taille + 1;
    return t < TAILLES_RESERVE.length ? { ...TAILLES_RESERVE[t], niveau: t } : null;
  }

  agrandirReserve(): { ok: boolean; message: string } {
    const t = this.prochaineTaille();
    if (!t) return { ok: false, message: 'La réserve ne peut plus grandir.' };
    if (this.jeu.a('sou') < t.prix) return { ok: false, message: `Il faut ${t.prix} sous pour pousser les murs de la réserve.` };
    this.jeu.retirer('sou', t.prix);
    this.etat.boutique.taille = t.niveau;
    this.jeu.bus.emit('son', 'handleCoins');
    this.jeu.changer();
    return { ok: true, message: `La réserve passe à ${t.l} × ${t.h} cases.` };
  }

  acheterMeubleReserve(type: TypeMeubleReserve): { ok: boolean; message: string } {
    const m = MEUBLE_RESERVE[type];
    if (this.jeu.a('sou') < m.prix) return { ok: false, message: `${m.nom} : il faut ${m.prix} sous.` };
    this.jeu.retirer('sou', m.prix);
    const a = this.etat.boutique.achetes;
    a[type] = (a[type] ?? 0) + 1;
    this.jeu.bus.emit('son', 'handleCoins');
    this.jeu.changer();
    return { ok: true, message: `${m.nom} acheté : pose-le dans la réserve.` };
  }

  /** Multiplicateur du nombre de clients (enseigne, marché, ville rallumée, Clés de la ville). */
  attraitBoutique() {
    return 1 + (this.bonus('boutique_enseigne') ? 0.2 : 0) + (this.bonus('marche') ? 0.15 : 0) + (this.bonus('ville_allumee') ? 0.25 : 0)
      + (this.jeu.ensembleComplet('ville') && ENSEMBLE.ville ? 0.2 : 0);
  }
  /** Les clients acceptent des prix un peu plus hauts (Disque de la fanfare, Clés de la ville). */
  toleranceBoutique() { return 1 + this.jeu.bonusRelique('boutique'); }
  voleursBannis() { return this.jeu.ensembleComplet('ville'); }

  /** Combien de clients pour une journée de Boutique. */
  clientsJournee() { return Math.max(3, Math.round(this.boutique().clientsDuJour() * this.attraitBoutique())); }
  dureeJournee() { return JOURNEE.duree; }

  /** Un client paie au comptoir : les sous vont tout de suite dans le sac (la vente est déjà comptée par Boutique.vendreColis). */
  encaisser(total: number, pourboire: number) {
    this.etat.boutique.stats.pourboires += pourboire;
    if (total + pourboire > 0) this.jeu.ajouter('sou', total + pourboire, 'autre');
    else this.jeu.changer();
  }

  /** Un chapardeur a passé la porte avec un colis : il est perdu. */
  perdreColis(uid: number) {
    if (!this.boutique().retirerColis(uid)) return false;
    this.etat.boutique.stats.voleurs++;
    this.jeu.changer();
    return true;
  }

  /** La journée finie : les sous sont déjà encaissés, client par client ; on garde les records. */
  cloturerJournee(b: BilanJournee) {
    const s = this.etat.boutique.stats;
    s.journees++;
    const total = b.recette + b.pourboires;
    if (total > (s.recordJour ?? 0)) s.recordJour = total;
    this.jeu.changer();
  }

  // ─── Le Bazar du Marché couvert ─────────────────────────────────────
  bazarOuvert() { return this.bonus('bazar'); }
  articlesBazar(): (ArticleBazar & { restants: number })[] {
    const z = this.etat.ville.bazar;
    if (z.jour !== jourLocal()) { z.jour = jourLocal(); z.achats = {}; }
    return BAZAR.filter((a) => !a.verrieres || this.bonus('marche')).map((a) => ({ ...a, restants: a.parJour - (z.achats[a.id] ?? 0) }));
  }
  acheterBazar(id: string): { ok: boolean; message: string } {
    const a = this.articlesBazar().find((x) => x.id === id);
    if (!a) return { ok: false, message: 'Le Bazar n’a pas ça.' };
    if (a.restants <= 0) return { ok: false, message: 'Plus rien aujourd’hui : revenez demain !' };
    if (this.jeu.a('sou') < a.prix) return { ok: false, message: `Il faut ${a.prix} sous.` };
    this.jeu.retirer('sou', a.prix);
    this.etat.ville.bazar.achats[id] = (this.etat.ville.bazar.achats[id] ?? 0) + 1;
    this.jeu.ajouter(id, a.n, 'autre');
    this.jeu.bus.emit('son', 'handleCoins');
    return { ok: true, message: `${a.n} × ${RESSOURCE[id].nom} pour ${a.prix} sous.` };
  }

  // ─── Le courrier de Cocotte ─────────────────────────────────────────
  /** Temps donné pour porter un colis sur cette distance (en cases). */
  delaiColis(distance: number) { return COURRIER.secondesBase + distance * COURRIER.secondesParCase; }

  /** Une tournée finie : `livres` colis livrés, `rapidite` (0 à 1) par colis. */
  finirTournee(rapidites: number[], reussie: boolean): number {
    const c = this.etat.ville.courrier;
    if (c.jour !== jourLocal()) { c.jour = jourLocal(); c.duJour = 0; }
    const plein = c.duJour < COURRIER.tourneesPleines ? 1 : 0.5;
    let sous = 0;
    for (const r of rapidites) sous += COURRIER.sousParColis + Math.round(COURRIER.bonusRapideMax * Math.max(0, Math.min(1, r)));
    if (reussie) sous += COURRIER.bonusTournee;
    sous = Math.round(sous * plein);
    c.duJour++;
    if (reussie) c.tournees++;
    c.record = Math.max(c.record, sous);
    c.sous += sous;
    if (sous > 0) this.jeu.ajouter('sou', sous, 'quete');
    this.jeu.changer();
    return sous;
  }
}

/** Pour la boutique : quelles pièces de réserve existent (dans l'ordre d'affichage). */
export const TYPES_MEUBLE_RESERVE = Object.keys(MEUBLE_RESERVE) as TypeMeubleReserve[];
