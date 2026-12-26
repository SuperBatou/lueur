// Les succès et les défis (v1.7), côté règles et sans Phaser. Données : src/data/succes.ts. Écran : src/ui/succes-ui.ts.
// Un succès atteint le reste pour toujours, même si son compteur redescend (éclats dépensés, meuble rangé).
import {
  CONTRAT, CONTRATS, DEFIS_PAR_SEMAINE, DEFIS_SEMAINE, GLOIRE_ETERNELLE, MATIERES_SUIVIES, RANGS_GLOIRE, RECOMPENSE_DEFI, RECOMPENSE_SEMAINE,
  SERIE, SERIES, SUCCES_EPINGLES_MAX, arrondir, cibleContrat, recompenseContrat, recompensePalier, type ModeleDefi, type SerieSucces,
} from '../data/succes.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { RELIQUES } from '../data/monde.ts';
import { EAUX, type EauId } from '../data/peche.ts';
import { PNJ } from '../data/pnj.ts';
import { AUTOMATES, CADENCE } from '../data/automates.ts';
import { NIVEAU_MAX, xpPourNiveau } from '../data/quetes.ts';
import { RUNES } from '../data/runes.ts';
import { SONGES } from '../data/songes.ts';
import type { EffetRelique } from '../data/reliques.ts';
import type { MetierId } from '../data/types.ts';
import { aleatoire, hacher, jourLocal } from './outils.ts';
import type { Jeu, ResultatSonge } from './jeu.ts';

/** Un défi en cours : `depart` est la valeur du compteur quand il a commencé. */
export interface DefiSemaine { id: string; cible: number; depart: number; reclame: boolean }
export interface EtatSucces {
  pret: boolean;                              // la partie d'avant la v1.7 a été relue (compteurs estimés, succès déjà atteints)
  compteurs: Record<string, number>;          // ce que le reste de la sauvegarde ne compte pas déjà
  atteints: Record<string, number>;           // paliers atteints par série (ne redescend jamais)
  reclames: Record<string, number>;           // paliers réclamés par série
  gloire: number;
  rang: number;                               // rangs de Gloire déjà fêtés (leurs trophées sont donnés)
  epingles: string[];
  semaine: { cle: string; defis: DefiSemaine[]; coffre: boolean };
  contrats: Record<string, { rang: number; depart: number }>;
}
export const succesVide = (): EtatSucces => ({
  pret: false, compteurs: {}, atteints: {}, reclames: {}, gloire: 0, rang: 0, epingles: [], semaine: { cle: '', defis: [], coffre: false }, contrats: {},
});

const somme = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
const GEMMES = ['grenat', 'citrine', 'peridot', 'tourmaline', 'aigue_marine', 'coeur_montagne', 'opale', 'larme_volcan'];

/** Le lundi de la semaine en cours (AAAA-MM-JJ, heure locale) : la clé des défis de la semaine. */
export function lundi(d = new Date()): string {
  const l = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return jourLocal(l);
}

export class Succes {
  private jeu: Jeu;
  constructor(jeu: Jeu) { this.jeu = jeu; }
  get etat(): EtatSucces { return this.jeu.etat.succes; }

  // ─── Compteurs ──────────────────────────────────────────────────────
  compter(cle: string, n = 1) { const c = this.etat.compteurs; c[cle] = (c[cle] ?? 0) + n; }
  private record(cle: string, n: number) { const c = this.etat.compteurs; c[cle] = Math.max(c[cle] ?? 0, n); }

  /** Tout objet qui entre dans le sac passe ici (Jeu.ajouter). Les récompenses de succès ne se comptent pas elles-mêmes. */
  gagne(id: string, n: number, origine: string) {
    if (origine === 'succes') return;
    if (origine === 'recolte') this.compter(`recolte:${id}`, n);
    if (id === 'eclat' || id === 'sou' || id === 'poussiere_songe') this.compter(id, n);
  }

  /** Fin d'un songe : les records qu'on ne garde pas ailleurs. */
  songeFini(r: ResultatSonge) {
    this.record('ombres_nuit', r.ombres);
    this.record('intact', Math.floor(r.intactMax));
    if (r.victoire && r.sortsMax <= 1 && r.profondeur === undefined) this.compter('un_sort');
  }

  private parCategorie(...cat: string[]) {
    let n = 0;
    for (const id of MATIERES_SUIVIES) if (cat.includes(RESSOURCE[id].categorie)) n += this.etat.compteurs[`recolte:${id}`] ?? 0;
    return n;
  }
  /** Expérience gagnée depuis toujours dans un métier (les niveaux passés, plus la jauge en cours). */
  private xpTotale(m: MetierId) {
    const s = this.jeu.etat.metiers[m];
    let n = s.xp;
    for (let k = 1; k < s.niveau; k++) n += xpPourNiveau(k);
    return n;
  }

  /** La valeur actuelle d'un compteur. */
  mesurer(cle: string): number {
    const j = this.jeu, e = j.etat, c = this.etat.compteurs, st = e.songes.stats;
    const [type, arg] = cle.split(':');
    if (arg) switch (type) {
      case 'recolte': return c[cle] ?? 0;
      case 'apaise': return e.creaturesApaisees[arg] ?? 0;
      case 'niveau': return e.metiers[arg as MetierId].niveau;
      case 'boss': return e.songes.parSonge[arg as keyof typeof e.songes.parSonge]?.victoires ?? 0;
      case 'usine': return e.usine.produit[arg] ?? 0;
    }
    const metiers = Object.keys(e.metiers) as MetierId[];
    const vaincus = SONGES.filter((s) => s.id !== 'sans_fond').map((s) => e.songes.parSonge[s.id]);
    const eaux = Object.keys(EAUX) as EauId[];
    switch (cle) {
      case 'recoltes': return e.stats.recoltes;
      case 'bois': return this.parCategorie('bois');
      case 'mineral': return this.parCategorie('mineral');
      case 'vegetal': return this.parCategorie('vegetal');
      case 'animal': return this.parCategorie('animal');
      case 'prises': return somme(e.peche.prises);
      case 'sorties': return e.peche.sorties;
      case 'especes': case 'ex_poissons': return eaux.reduce((n, eau) => n + j.especesPechees(eau), 0);
      case 'etoiles': return e.etoiles;
      case 'gemmes': return GEMMES.reduce((n, id) => n + Math.max(c[`recolte:${id}`] ?? 0, e.decouvert[id] ? 1 : 0), 0);
      case 'moulin': return c.moulin ?? 0;
      case 'apaisees': return e.stats.apaisees;
      case 'niveaux': return metiers.reduce((n, m) => n + e.metiers[m].niveau, 0);
      case 'xp': return metiers.reduce((n, m) => n + this.xpTotale(m), 0);
      case 'talents': return somme(e.talents);
      case 'fabrications': return somme(e.stats.fabriques);
      case 'recettes': return Object.keys(e.stats.fabriques).filter((id) => !id.startsWith('fusion:')).length;
      case 'marche': return Math.floor((e.aptitudes.course ?? 0) / 16_000); // 16 pixels = 1 m
      case 'etapes': return j.etapesFaites();
      case 'etapes_ville': return j.etapesFaitesVille();
      case 'contributions': return e.stats.contributions;
      case 'eclats': return c.eclat ?? 0;
      case 'secondaires': return Object.values(e.secondaires).filter((q) => q.etat === 'rendue' || q.fois).length;
      case 'quetes_jour': return c.quetes_jour ?? 0;
      case 'flamme': return e.serie.record;
      case 'charme': return j.charme();
      case 'confort': return j.confort();
      case 'meubles': return e.meubles.length + e.songes.pierres.length; // les pierres offertes à la Pierre des songes comptent toujours
      case 'codex': return Object.keys(e.decouvert).filter((id) => RESSOURCE[id]).length;
      case 'reliques': case 'ex_reliques': return RELIQUES.filter((r) => e.decouvert[r.id]).length;
      case 'secrets': return j.secrets.nombre();
      case 'rencontres': return e.pnjRencontres.filter((id) => PNJ[id]).length;
      case 'harmonie': return Math.floor(somme(e.harmonie as Record<string, number>));
      case 'offrandes': return Object.keys(e.offrandes.recues).length;
      case 'songes': return st.songes;
      case 'ombres': return st.ombres;
      case 'majeures': return st.majeures;
      case 'ombres_nuit': return c.ombres_nuit ?? 0;
      case 'veilles': return vaincus.reduce((n, r) => n + (r?.veilleMax ?? 0), 0);
      case 'poussiere': return c.poussiere_songe ?? 0;
      case 'constellation': return e.songes.constellation.length;
      case 'tirs': return Math.floor(e.aptitudes.concentration ?? 0);
      case 'encaisse': return Math.floor(e.aptitudes.vitalite ?? 0);
      case 'runes': return RUNES.filter((r) => e.decouvert[r.id]).length;
      case 'fusions': return Object.entries(e.stats.fabriques).reduce((n, [id, q]) => n + (id.startsWith('fusion:') ? q : 0), 0);
      case 'profondeur': return e.abysse.record;
      case 'echos': return Math.floor(e.abysse.total);
      case 'lucidite': return e.abysse.lucidite;
      case 'sous': return c.sou ?? 0;
      case 'ventes': return e.boutique.stats.ventes;
      case 'record_jour': return e.boutique.stats.recordJour ?? 0;
      case 'journees': return e.boutique.stats.journees;
      case 'usine': return somme(e.usine.produit);
      case 'tournees': return e.ville.courrier.tournees;
      case 'ex_fin': return e.fin ? 1 : 0;
      case 'ex_metier50': return metiers.some((m) => e.metiers[m].niveau >= NIVEAU_MAX) ? 1 : 0;
      case 'ex_metiers50': return metiers.filter((m) => e.metiers[m].niveau >= NIVEAU_MAX).length;
      case 'ex_stock': return Math.max(0, ...MATIERES_SUIVIES.map((id) => j.a(id)));
      case 'ex_greniers': return MATIERES_SUIVIES.filter((id) => j.a(id) >= 500).length;
      case 'ex_eclats': return j.a('eclat');
      case 'ex_sous': return j.a('sou');
      case 'ex_vente': return e.boutique.stats.meilleure?.total ?? 0;
      case 'ex_pages': return [1, 2, 3, 4, 5, 6, 7].filter((k) => e.decouvert[`page_journal_${k}`]).length;
      case 'ex_automates': return AUTOMATES.filter((a) => (e.automates.niveaux[a.id] ?? 1) >= CADENCE.length).length;
      case 'ex_intact': case 'ex_intact_long': return c.intact ?? 0;
      case 'ex_un_sort': return c.un_sort ?? 0;
      case 'ex_cinq_boss': return vaincus.filter((r) => (r?.victoires ?? 0) > 0).length;
      case 'ex_veille10': return Math.max(0, ...vaincus.map((r) => r?.veilleMax ?? 0));
      case 'ex_veilles10': return vaincus.filter((r) => (r?.veilleMax ?? 0) >= 10).length;
      case 'ex_rang3': return RUNES.filter((r) => [3, 4, 5].some((k) => j.a(`${r.id}@${k}`) > 0)).length;
      case 'ex_hebdo': return c.semaines ?? 0;
      case 'ex_contrat': return Math.max(0, ...Object.values(this.etat.contrats).map((k) => k.rang));
      case 'ex_cent': case 'ex_trois_cents': return somme(this.etat.reclames);
    }
    return NaN; // compteur inconnu : tools/valider-economie.mjs le signale
  }

  // ─── Reprise d'une partie ───────────────────────────────────────────
  /**
   * La première fois : ce qu'on n'avait jamais compté est estimé d'après la sauvegarde (ce qu'on a encore, plus ce qui
   * a servi), et les paliers déjà atteints attendent d'être réclamés, sans pluie de notifications.
   */
  private preparer() {
    const e = this.jeu.etat, s = this.etat, c = s.compteurs;
    for (const id of MATIERES_SUIVIES) { const n = this.jeu.aEu(id); if (n > 0) c[`recolte:${id}`] = Math.max(c[`recolte:${id}`] ?? 0, n); }
    c.eclat = Math.max(c.eclat ?? 0, this.jeu.aEu('eclat'));
    c.poussiere_songe = Math.max(c.poussiere_songe ?? 0, this.jeu.aEu('poussiere_songe') + (e.songes.depense.poussiere_songe ?? 0));
    c.sou = Math.max(c.sou ?? 0, e.boutique.stats.recette + e.boutique.stats.pourboires + e.ville.courrier.sous, this.jeu.a('sou'));
    c.quetes_jour = Math.max(c.quetes_jour ?? 0, e.serie.record);
    s.pret = true;
    for (const serie of SERIES) { const n = this.palierMesure(serie); if (n) s.atteints[serie.id] = n; }
    const n = this.aReclamer();
    if (n) this.jeu.bus.emit('toast', { texte: `Ton aventure compte déjà : ${n} succès t’attendent (touche G).`, icone: 'gloire', type: 'succes' });
  }

  private palierMesure(serie: SerieSucces) {
    const v = this.mesurer(serie.compteur);
    let k = 0;
    while (k < serie.paliers.length && v >= serie.paliers[k]) k++;
    return k;
  }

  /** À chaque seconde : nouveaux paliers atteints, défis finis, semaine qui tourne. */
  verifier() {
    const s = this.etat;
    if (!s.pret) this.preparer();
    this.preparerSemaine();
    for (const d of CONTRATS) if (!s.contrats[d.id] && this.defiOuvert(d)) s.contrats[d.id] = { rang: 0, depart: this.mesurer(d.compteur) };
    const nouveaux: [SerieSucces, number][] = [];
    for (const serie of SERIES) {
      const avant = s.atteints[serie.id] ?? 0;
      if (avant >= serie.paliers.length) continue;
      const k = this.palierMesure(serie);
      if (k > avant) { s.atteints[serie.id] = k; nouveaux.push([serie, k]); }
    }
    const finis = this.defisFinis();
    const defis = finis.filter((id) => !this.defisSignales.has(id));
    this.defisSignales = new Set(finis);
    if (nouveaux.length) {
      if (nouveaux.length <= 3) for (const [serie, k] of nouveaux) {
        this.jeu.bus.emit('toast', { texte: `Succès : ${serie.nom}${serie.paliers.length > 1 ? ` ${CHIFFRES[k]}` : ''} !`, icone: serie.icone, type: 'succes' });
      } else this.jeu.bus.emit('toast', { texte: `${nouveaux.length} succès d’un coup ! Va les réclamer (touche G).`, icone: 'gloire', type: 'succes' });
      this.jeu.bus.emit('son', 'flute_4');
    }
    if (defis.length && this.premierPassage) this.jeu.bus.emit('toast', { texte: defis.length > 1 ? `${defis.length} défis relevés !` : 'Défi relevé ! Va le réclamer (touche G).', icone: 'gloire', type: 'succes' });
    this.premierPassage = true;
    if (nouveaux.length || defis.length) this.jeu.changer();
  }
  private defisSignales = new Set<string>();
  private premierPassage = false;

  // ─── Séries ─────────────────────────────────────────────────────────
  atteint(id: string) { return this.etat.atteints[id] ?? 0; }
  reclame(id: string) { return Math.min(this.etat.reclames[id] ?? 0, this.atteint(id)); }
  peutReclamer(id: string) { return this.reclame(id) < this.atteint(id); }
  /** Cachée tant que son royaume n'a pas été visité (sauf si on a déjà commencé). */
  visible(serie: SerieSucces) { return !serie.royaume || this.jeu.etat.royaumesVisites.includes(serie.royaume) || this.mesurer(serie.compteur) > 0; }

  /** La jauge vers le prochain palier (ou celui qu'on peut réclamer). */
  jauge(serie: SerieSucces): { valeur: number; cible: number; palier: number; fini: boolean } {
    const k = this.reclame(serie.id);
    const fini = k >= serie.paliers.length;
    const palier = Math.min(k, serie.paliers.length - 1);
    const mesure = this.mesurer(serie.compteur);
    // Un palier atteint le reste : si la valeur est redescendue, la jauge reste pleine.
    const valeur = this.atteint(serie.id) > palier ? Math.max(mesure, serie.paliers[palier]) : mesure;
    return { valeur, cible: serie.paliers[palier], palier: palier + 1, fini };
  }

  /** Réclame le prochain palier d'une série. */
  reclamer(id: string): boolean {
    const serie = SERIE[id];
    if (!serie || !this.peutReclamer(id)) return false;
    const k = this.reclame(id) + 1;
    this.etat.reclames[id] = k;
    const r = recompensePalier(serie, k);
    this.recompenser(r.objets, r.gloire);
    return true;
  }

  /** Tout ce qui est prêt d'un coup : paliers, défis de la semaine et défis sans fin. */
  toutReclamer(): { n: number; objets: Record<string, number>; gloire: number } {
    const avant = { ...this.jeu.etat.inventaire }, gloire = this.etat.gloire;
    let n = 0;
    for (const s of SERIES) while (this.reclamer(s.id)) n++;
    for (const d of this.etat.semaine.defis) if (this.reclamerDefi(d.id)) n++;
    if (this.reclamerCoffre()) n++;
    for (const c of CONTRATS) while (this.reclamerContrat(c.id)) n++;
    const objets: Record<string, number> = {};
    for (const [id, q] of Object.entries(this.jeu.etat.inventaire)) if (q > (avant[id] ?? 0)) objets[id] = q - (avant[id] ?? 0);
    return { n, objets, gloire: this.etat.gloire - gloire };
  }

  /** Combien de récompenses attendent (la pastille du menu). */
  aReclamer(): number {
    let n = 0;
    for (const s of SERIES) n += this.atteint(s.id) - this.reclame(s.id);
    return n + this.defisFinis().length + (this.coffrePret() ? 1 : 0);
  }

  epingler(id: string): { ok: boolean; message?: string } {
    const s = this.etat;
    if (s.epingles.includes(id)) s.epingles = s.epingles.filter((k) => k !== id);
    else if (!SERIE[id]) return { ok: false };
    else if (s.epingles.length >= SUCCES_EPINGLES_MAX) return { ok: false, message: `Tu suis déjà ${SUCCES_EPINGLES_MAX} succès : retires-en un d’abord.` };
    else s.epingles.push(id);
    this.jeu.changer();
    return { ok: true };
  }

  // ─── Gloire ─────────────────────────────────────────────────────────
  rang(): number {
    let k = 0;
    while (k < RANGS_GLOIRE.length && this.etat.gloire >= RANGS_GLOIRE[k].seuil) k++;
    return k;
  }
  /** +1 % d'expérience par tranche de points au-delà du dernier rang. */
  gloireEternelle() { return Math.max(0, Math.floor((this.etat.gloire - RANGS_GLOIRE[RANGS_GLOIRE.length - 1].seuil) / GLOIRE_ETERNELLE)); }
  /** Ce que les rangs de Gloire ajoutent aux effets des reliques (Jeu.bonusRelique). */
  bonus(vaut: (e: EffetRelique) => number): number {
    let total = 0;
    const r = this.rang();
    for (let k = 0; k < r; k++) for (const e of RANGS_GLOIRE[k].effets) total += vaut(e);
    const plus = this.gloireEternelle();
    return plus ? total + vaut({ type: 'xp', metier: 'tous', v: 0.01 * plus }) : total;
  }

  private recompenser(objets: Record<string, number>, gloire: number) {
    this.jeu.donner(objets, 'succes');
    this.etat.gloire += gloire;
    while (this.etat.rang < this.rang()) {
      const r = RANGS_GLOIRE[this.etat.rang++];
      this.jeu.bus.emit('toast', { texte: `Rang de Gloire : ${r.nom} ! ${r.texte}.`, icone: 'gloire', type: 'succes' });
      if (r.trophee) this.jeu.ajouter(r.trophee, 1, 'succes');
      this.jeu.bus.emit('son', 'flute_1');
    }
    this.jeu.changer();
  }

  // ─── Défis de la semaine et défis sans fin ──────────────────────────
  private defiOuvert(d: ModeleDefi): boolean {
    const j = this.jeu;
    switch (d.si) {
      case 'songes': return j.pierreDesSonges();
      case 'ateliers': return j.ville.ateliersOuverts();
      case 'boutique': return j.ville.boutiqueOuverte();
      case 'courrier': return j.etat.royaumesVisites.includes('ville') && j.pnjPresent('cocotte');
      case 'peche': return j.pecheOuverte() && j.palierOutil('peche') > 0;
      case 'mines': case 'cerisiers': return j.etat.royaumesVisites.includes(d.si);
    }
    return true;
  }

  private preparerSemaine() {
    const s = this.etat;
    const cle = lundi();
    if (s.semaine.cle === cle) return;
    // La semaine est finie : ce qui était prêt est réclamé tout seul, rien n'est perdu.
    for (const d of s.semaine.defis) this.reclamerDefi(d.id);
    this.reclamerCoffre();
    const rng = aleatoire(hacher(`${this.jeu.etat.graine}:semaine:${cle}`));
    const possibles = DEFIS_SEMAINE.filter((d) => this.defiOuvert(d));
    const force = 1 + Math.floor(this.mesurer('niveaux') / 15) * 0.25;
    const defis: DefiSemaine[] = [];
    while (defis.length < DEFIS_PAR_SEMAINE && possibles.length) {
      const d = possibles.splice(Math.floor(rng.suivant() * possibles.length), 1)[0];
      defis.push({ id: d.id, cible: d.fixe ? d.base : arrondir(d.base * force), depart: this.mesurer(d.compteur), reclame: false });
    }
    const premiere = !s.semaine.cle;
    s.semaine = { cle, defis, coffre: false };
    if (!premiere) this.jeu.bus.emit('toast', { texte: 'Nouvelle semaine : cinq nouveaux défis t’attendent (touche G).', icone: 'gloire', type: 'succes' });
    this.jeu.changer();
  }

  progresDefi(d: DefiSemaine) {
    const m = DEFIS_SEMAINE.find((k) => k.id === d.id);
    return { modele: m, fait: m ? Math.max(0, Math.min(d.cible, this.mesurer(m.compteur) - d.depart)) : 0 };
  }
  private defiFini(d: DefiSemaine) { return this.progresDefi(d).fait >= d.cible; }
  coffrePret() { const w = this.etat.semaine; return !w.coffre && w.defis.length > 0 && w.defis.every((d) => d.reclame); }

  /** Les défis finis et pas encore réclamés. */
  private defisFinis(): string[] {
    return [
      ...this.etat.semaine.defis.filter((d) => !d.reclame && this.defiFini(d)).map((d) => d.id),
      ...CONTRATS.filter((c) => { const p = this.progresContrat(c.id); return p && p.fait >= p.cible; }).map((c) => c.id),
    ];
  }

  reclamerDefi(id: string): boolean {
    const d = this.etat.semaine.defis.find((k) => k.id === id);
    if (!d || d.reclame || !this.defiFini(d)) return false;
    d.reclame = true;
    this.recompenser(RECOMPENSE_DEFI.objets, RECOMPENSE_DEFI.gloire);
    return true;
  }
  reclamerCoffre(): boolean {
    if (!this.coffrePret()) return false;
    this.etat.semaine.coffre = true;
    this.compter('semaines');
    this.recompenser(RECOMPENSE_SEMAINE.objets, RECOMPENSE_SEMAINE.gloire);
    return true;
  }

  /** Un défi sans fin : null tant qu'il n'est pas ouvert. */
  progresContrat(id: string): { rang: number; fait: number; cible: number } | null {
    const k = this.etat.contrats[id], c = CONTRAT[id];
    if (!k || !c) return null;
    return { rang: k.rang, fait: Math.max(0, this.mesurer(c.compteur) - k.depart), cible: cibleContrat(c, k.rang) };
  }
  reclamerContrat(id: string): boolean {
    const p = this.progresContrat(id);
    if (!p || p.fait < p.cible) return false;
    const k = this.etat.contrats[id];
    k.depart += p.cible; // le surplus compte pour le rang suivant
    k.rang++;
    const r = recompenseContrat(CONTRAT[id], p.rang);
    this.recompenser(r.objets, r.gloire);
    return true;
  }
}

/** Le numéro d'un palier, en chiffres romains. */
export const CHIFFRES = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
