// Le cœur du jeu, sans Phaser : inventaire, métiers, chantiers, quêtes, série, offrandes.
// Le monde (Phaser) et l'interface (DOM) appellent ces méthodes et écoutent le bus.
import { RESSOURCE, RESSOURCES } from '../data/ressources.ts';
import { APTITUDE, NIVEAU_ELAN, PRIX_OUBLI, TALENT, TALENTS, pratiquePourNiveau, seuilPalier, type AptitudeId } from '../data/talents.ts';
import { BATONS, BATON_DE_BASE, RANG_MAX, RUNE, RUNES, baseRune, idRang, rangRune, runeDe, tousLesIdsRunes, type Element, type StatsBaton } from '../data/runes.ts';
import { AMELIORATION_BATON, COUT_PAGE, NIVEAUX_POUR_EVEIL, PAGES_MAX, batonAmeliore, niveauxTravailles, runeEcrite, type AmeliorationBaton } from '../data/batons.ts';
import { PNJ_RUNIER, RARETES, REMISE_ETAL, RUNES_PAR_FUSION, coutFusion, etalDuJour, prixRune, produitFusion, rachatRune } from '../data/runier.ts';
import { RECETTE, RECETTES, STATIONS } from '../data/recettes.ts';
import { CHANTIER, CHANTIERS, NB_ETAPES_TOTAL, NB_ETAPES_VILLE, chantiersDe } from '../data/chantiers.ts';
import { CREATURES, GISEMENTS, RELIQUES, ROYAUME, ROYAUMES } from '../data/monde.ts';
import { OUTIL_DU_METIER, OUTILS, outilDe } from '../data/outils.ts';
import { PASSAGE, obscuriteDe } from '../data/passages.ts';
import { ETAGES_PAR_PALIER, PALIERS_MINES, etagesDuPalier, palierDeLEtage, palierRiche } from '../data/mines.ts';
import type { EffetNuit } from '../data/decors.ts';
import { CHARME_MAX_EXEMPLAIRES, MEUBLE, PALIERS_CHARME, PIERRE_DES_SONGES, songeDeLaPierre } from '../data/meubles.ts';
import { charmeDesEveils, eveilDe } from './pierre.ts';
import { EPINGLES_MAX, PNJ, QUETES_SECONDAIRES, type ObjectifSecondaire, type QueteSecondaire } from '../data/pnj.ts';
import {
  EMPLACEMENTS, EQUIPEMENTS, OMBRES_PAR_XP_ARCANES, PASSIFS_MAX, POUSSIERE_PAR_MINUTE, POUSSIERE_VICTOIRE, SAVOIR, SAVOIRS, SONGE, SONGES,
  type Emplacement, type Equipement, type SongeId,
} from '../data/songes.ts';
import { ANNEAUX, ETOILE, VOIES, VOISINS, coutEtoile, effetAuRang, rangMax, type Anneau, type EffetEtoile, type PouvoirId } from '../data/constellation.ts';
import {
  DEBUT_FIL_VILLE, METIERS, MODELES_JOURNALIERS, NIVEAU_MAX, PALIERS_SERIE, QUETES_PRINCIPALES, QUETES_VILLE,
  RECOMPENSE_QUETE, RECOMPENSE_TOUTES, xpPourNiveau,
} from '../data/quetes.ts';
import type { Chantier, Condition, Creature, Gisement, MetierId, ModeleQuete, Passage, QuetePrincipale, Recette, Ressource, RoyaumeId } from '../data/types.ts';
import { CLE_SAUVEGARDE, chargerEtat, etatInitial, sauverEtat, type Descente, type Etat, type Offrande, type QueteJour } from './etat.ts';
import { maitrise, type Maitrise } from '../data/maitrise.ts';
import { DECORATION, NIVEAUX_MAISON, PALIERS_CONFORT } from '../data/maison.ts';
import { ACHATS, ECHOPPE, RACHAT_PAR_CATEGORIE, TROCS, VITRINE, type Troc } from '../data/echoppe.ts';
import { AMELIORATIONS, EAUX, LIGNE_PAR_CANNE, POISSON_PECHE, PROFONDEUR_MAX, type AmeliorationId, type EauId } from '../data/peche.ts';
import { BRASERO } from '../data/givre.ts';
import * as ABYSSE from '../data/abysse.ts';
import { ETOILE_FILANTE, PIERRE_ETOILE } from '../data/astral.ts';
import { AUTOMATE, AUTOMATES, CADENCE, COUT_AMELIORATION, FETE, HEURES_DE_STOCK, HEURES_MAX_RATTRAPAGE, type Automate } from '../data/automates.ts';
import { EFFET_RELIQUE, ENSEMBLE, ENSEMBLES, type EffetRelique, type PouvoirEnsemble } from '../data/reliques.ts';
import { aleatoire, Bus, hacher, jourLocal, joursEntre } from './outils.ts';
import { PortFanal } from './ville.ts';
import { Decors } from './decors.ts';
import { Secrets } from './secrets.ts';
import { Succes } from './succes.ts';

export type Origine = 'recolte' | 'fabrication' | 'quete' | 'offrande' | 'apaisement' | 'succes' | 'autre';

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
/** Dans les Mines, un filon épuisé le reste toute la descente (une date lointaine : la sauvegarde n'accepte pas l'infini). */
const JUSQU_A_LA_REMONTEE = Date.UTC(2100, 0, 1);

/** Ce que la scène des Songes rend à la fin d'un songe. */
export interface ResultatSonge {
  veille?: number;        // Veille jouée (0 = normale)
  temps: number;          // secondes tenues
  niveau: number;
  ombres: number;         // Ombres dissipées
  majeures: number;
  songe: SongeId;
  victoire: boolean;      // boss du songe vaincu
  butin: Record<string, number>; // ramassé pendant le songe (poussière, larmes, cristaux, essences)
  sortsMax: number;       // plus grand nombre de runes de sort dans le bâton pendant le songe
  intactMax: number;      // plus longue durée sans être touché (secondes)
  /** Songe sans fond : profondeur atteinte, profondeur de départ, Échos remontés (avant multiplicateurs), gardiens vaincus. */
  profondeur?: number; depart?: number; echos?: number; gardiens?: number;
}

/** Bilan d'une descente dans le Songe sans fond. */
export interface BilanAbysse { echos: number; profondeur: number; record: number; nouveauRecord: boolean; recordCycle: number }

/** Tout ce que l'équipement et la Constellation changent pour un songe. Pourcentages en points. */
export interface ProfilSonge {
  pv: number; pvPct: number; vitesse: number; degats: number; recharge: number; regen: number; protection: number; projectiles: number;
  choix: number; relances: number; aimant: number; poussiere: number; moisson: boolean; emplacements: number; passifsMax: number; xp: number;
  perce: number; zone: number; critique: number; esquive: number; epines: number; chance: number; soin: number; niveauDepart: number;
  /** % de dégâts des sorts d'un élément (Constellation). */
  elements: Partial<Record<Element, number>>;
  /** Runes de songe offertes au début de la nuit (celles du grimoire sont déjà dans le bâton, v1.8). */
  runesDepart: string[];
  egide: boolean; secondeChance: boolean;
  /** Bâton runique : % de mana et de régénération, % de délai en moins, chance qu'un tir parte deux fois. Élan (ruée) : niveau de Course. */
  mana: number; rythme: number; resonance: number; course: number;
  /** Pouvoirs des étoiles (v1.8), joués par src/monde/talents-songe.ts. */
  pouvoirs: Partial<Record<PouvoirId, number>>;
}
/** Effets chiffrés des étoiles qui s'additionnent tels quels au profil. */
const EFFETS_CHIFFRES = [
  'pv', 'pvPct', 'regen', 'protection', 'vitesse', 'esquive', 'degats', 'recharge', 'critique', 'zone', 'perce', 'projectiles', 'epines',
  'aimant', 'xp', 'poussiere', 'chance', 'soin', 'choix', 'relances', 'emplacements', 'passifsMax', 'niveauDepart', 'mana', 'rythme',
] as const satisfies readonly (keyof EffetEtoile & keyof ProfilSonge)[];
/** Effets chiffrés de l'équipement qui s'additionnent tels quels au profil (v1.3 : toute la garde-robe). */
const EFFETS_EQUIPEMENT = [
  'pv', 'vitesse', 'degats', 'recharge', 'regen', 'protection', 'projectiles', 'mana', 'zone', 'critique', 'esquive', 'epines',
  'aimant', 'xp', 'poussiere', 'chance', 'soin', 'choix', 'relances',
] as const satisfies readonly (keyof Equipement & keyof ProfilSonge)[];
export type EtatEtoile = 'allumee' | 'possible' | 'trop_cher' | 'loin' | 'cache' | 'verrou';
/** Victoires (sur des songes différents) qui ouvrent la deuxième et la troisième Voie ; le premier Éveil ouvre la quatrième. */
export const SONGES_POUR_VOIE = [4, 5];
export const TYPES_OFFRANDE = ['tache', 'focus', 'habitude', 'sommeil', 'sport', 'agenda', 'autre'] as const;
export const OFFRANDES_RECOMPENSEES_PAR_JOUR = 8;

/** Catégories dont un seul exemplaire suffit : la recette se grise une fois l'objet fabriqué. */
export const OBJETS_UNIQUES = new Set<string>(['outil', 'equipement', 'arcane', 'cle']);

export class Jeu {
  etat: Etat;
  bus = new Bus();
  private sale = false;
  /** Port-Fanal (v1.6) : le Lumen, les Ateliers, la Boutique, le Bazar et le courrier. */
  readonly ville = new PortFanal(this);
  /** Les secrets (v1.7) : montages de meubles, gestes et recoins. */
  readonly secrets = new Secrets(this);
  /** Les décors qui servent : autel, puits, tables, bannières, plantes… */
  readonly decors = new Decors(this);
  /** Succès, défis et Gloire (v1.7). */
  readonly succes = new Succes(this);

  /** Messages à montrer une fois le monde affiché (par exemple après une mise à niveau de la sauvegarde). */
  aAnnoncer: string[] = [];

  constructor(etat?: Etat) {
    this.etat = etat ?? chargerEtat() ?? etatInitial();
    const e = this.etat as Etat & { rendu?: number };
    if (e.rendu) this.aAnnoncer.push(`La Constellation a grandi : tes anciennes étoiles se sont éteintes et t’ont rendu ${e.rendu} poussières de songe. Pose une Lunette des songes pour allumer le nouveau ciel.`);
    delete e.rendu;
    // v1.6 : une partie où les voiles d'Élise sont déjà arrivées découvre le fil de Port-Fanal au premier chargement.
    if (this.filVilleOuvert() && !this.etat.ville.annonce) {
      this.etat.ville.annonce = true;
      const q = this.queteVille();
      if (q && this.etat.ville.fil === 0) this.aAnnoncer.push(q.texte);
    }
    this.preparerJournee();
  }

  // ─── Inventaire ─────────────────────────────────────────────────────
  a(id: string) { return this.etat.inventaire[id] ?? 0; }
  possede(cout: Record<string, number>) { return Object.entries(cout).every(([id, n]) => this.a(id) >= n); }

  ajouter(id: string, n: number, origine: Origine = 'autre') {
    if (n <= 0) return;
    this.etat.inventaire[id] = this.a(id) + n;
    this.succes.gagne(id, n, origine);
    if (!this.etat.decouvert[id]) {
      this.etat.decouvert[id] = Date.now();
      const r = RESSOURCE[id];
      if (r?.categorie === 'relique') {
        const effet = EFFET_RELIQUE[id];
        this.bus.emit('toast', { texte: `Relique trouvée : ${r.nom} !${effet ? ` ${effet.texte}.` : ''}`, icone: id, type: 'rare' });
        const rel = RELIQUES.find((x) => x.id === id);
        const ens = rel && ENSEMBLE[rel.royaume];
        if (ens && this.ensembleComplet(rel.royaume)) {
          this.bus.emit('toast', { texte: `Collection complète : ${ens.nom} ! ${ens.texte}`, icone: id, type: 'rare' });
          this.bus.emit('son', 'flute_4');
          this.bus.emit('ensemble', ens.pouvoir);
        }
      } else this.bus.emit('toast', { texte: `Nouveau dans le Codex : ${r?.nom ?? id}`, icone: id, type: 'codex' });
    }
    if (origine === 'recolte') this.progresser('recolter', id, n);
    this.bus.emit('butin', { id, n, origine });
    this.changer();
  }

  retirer(id: string, n: number) {
    this.etat.inventaire[id] = Math.max(0, this.a(id) - n);
    if (this.etat.inventaire[id] === 0) delete this.etat.inventaire[id];
    this.changer();
  }

  donner(recompense: Record<string, number>, origine: Origine) {
    for (const [id, n] of Object.entries(recompense)) this.ajouter(id, n, origine);
  }

  // ─── Souffle (magie) et effets ──────────────────────────────────────
  souffleMax() {
    return 40 + (this.etat.bonus.includes('souffle_max') ? 10 : 0) + (this.etat.bonus.includes('couronne_souffle') ? 20 : 0) + (this.etat.metiers.arcanes.niveau - 1) * 2 + (this.palierCharme() >= 0 ? 5 : 0)
      + this.bonusRelique('souffle_max') + this.talent('c_souffle') * 3 + this.niveauAptitude('souffle');
  }

  effetActif(id: string) { return this.etat.effets.some((e) => e.id === id && e.fin > Date.now()); }

  private accumulSouffle = 0;
  private dernierTick = Date.now();
  /** À appeler régulièrement : souffle, fin des effets, changement de jour, sauvegarde auto. */
  tick() {
    const maintenant = Date.now();
    const dt = (maintenant - this.dernierTick) / 1000;
    this.dernierTick = maintenant;
    const periode = (this.etat.bonus.includes('souffle_regen') ? 4 : 6) / (this.palierConfort() >= 0 ? 1.25 : 1) / (1 + this.bonusRelique('regen')) / this.decors.chaleur();
    this.accumulSouffle += dt;
    if (this.accumulSouffle >= periode) {
      const gain = Math.floor(this.accumulSouffle / periode);
      this.accumulSouffle -= gain * periode;
      if (this.etat.souffle < this.souffleMax()) {
        this.etat.souffle = Math.min(this.souffleMax(), this.etat.souffle + gain);
        this.changer();
      }
    }
    const avant = this.etat.effets.length;
    this.etat.effets = this.etat.effets.filter((e) => e.fin > maintenant);
    if (this.etat.effets.length !== avant) this.changer();
    if (this.etat.journee.date !== jourLocal()) {
      this.preparerJournee();
      this.bus.emit('toast', { texte: 'Un nouveau jour se lève : trois nouvelles quêtes t’attendent.', icone: 'eclat', type: 'quete' });
    }
    this.ville.majUsine(maintenant);
    this.ville.preparerBoutique();
    this.signalerQuetesVille();
    this.succes.verifier();
    if (this.sale) this.sauvegarder();
  }

  /** `force` : 1,5 pour une tisane réchauffée au chaudron. */
  boire(id: string, force = 1) {
    const r = RESSOURCE[id];
    if (!r || r.categorie !== 'tisane' || this.a(id) < 1) return;
    this.retirer(id, 1);
    const duree = (this.etat.bonus.includes('tisanes_longues') ? 10 : 5) * MINUTE * force;
    if (id === 'tisane_florale') {
      this.etat.souffle = Math.min(this.souffleMax(), this.etat.souffle + Math.round(30 * force));
    } else if (id === 'tisane_royale') {
      this.etat.souffle = this.souffleMax();
    } else {
      this.ajouterEffet(id, duree, 60 * MINUTE);
    }
    this.bus.emit('toast', { texte: `Tu bois : ${r.nom}.`, icone: id, type: 'info' });
    this.bus.emit('son', 'flute_2');
    this.changer();
  }

  ajouterEffet(id: string, duree: number, plafond: number) {
    const maintenant = Date.now();
    const existant = this.etat.effets.find((e) => e.id === id);
    if (existant) existant.fin = Math.min(maintenant + plafond, Math.max(existant.fin, maintenant) + duree);
    else this.etat.effets.push({ id, fin: maintenant + duree });
  }

  // ─── Métiers ────────────────────────────────────────────────────────
  multiplicateurXp(metier: MetierId) {
    let m = 1;
    if (this.effetActif('inspiration')) m += 0.5;
    if (metier !== 'artisanat' && metier !== 'arcanes' && this.effetActif('tisane_aube')) m += 0.25;
    if (this.etat.bonus.includes(`xp_${metier}`)) m += 0.1;
    if (this.etat.bonus.includes('couronne_xp')) m += 0.1;
    if (this.palierCharme() >= 1) m += 0.1;
    if (metier === 'artisanat') m += 0.06 * this.talent('a_xp');
    if (this.bienRepose()) m += 0.1;
    m += this.bonusRelique('xp', metier) + this.decors.bonusBanniere(metier);
    return m;
  }

  gagnerXp(metier: MetierId, xp: number) {
    const gain = Math.round(xp * this.multiplicateurXp(metier));
    const m = this.etat.metiers[metier];
    m.xp += gain;
    while (m.niveau < NIVEAU_MAX && m.xp >= xpPourNiveau(m.niveau)) {
      m.xp -= xpPourNiveau(m.niveau);
      m.niveau++;
      this.bus.emit('niveau', { metier, niveau: m.niveau });
      this.bus.emit('toast', { texte: `${METIERS[metier].nom} : niveau ${m.niveau} !`, type: 'niveau' });
      this.bus.emit('son', 'flute_4');
    }
    this.progresser('xp', metier, gain);
    this.changer();
  }

  // ─── Gisements ──────────────────────────────────────────────────────
  estEpuise(cle: string) {
    const t = this.etat.epuises[cle];
    if (!t) return false;
    if (t <= Date.now()) { delete this.etat.epuises[cle]; return false; }
    return true;
  }

  /** Un coup sur un gisement. Renvoie le butin quand la récolte est terminée. */
  // ─── Outils de récolte ──────────────────────────────────────────────
  /** Palier du meilleur outil du sac pour ce métier (0 = mains nues ; les arcanes n'ont pas d'outil). */
  palierOutil(metier: MetierId): number {
    const type = OUTIL_DU_METIER[metier];
    if (!type) return 0;
    let p = 0;
    for (const r of OUTILS) if (r.outil!.type === type && this.a(r.id) > 0) p = Math.max(p, r.outil!.palier);
    return p;
  }

  /** L'outil qu'il faudrait pour récolter ce gisement, ou null si le sac contient déjà ce qu'il faut. */
  outilManquant(g: Gisement): Ressource | null {
    const type = OUTIL_DU_METIER[g.metier];
    const requis = g.outil ?? 0;
    if (!type || requis <= 0 || this.palierOutil(g.metier) >= requis) return null;
    return outilDe(type, requis);
  }

  /** Coups nécessaires : un de moins par palier d'outil au-dessus du minimum, jamais moins d'un. */
  coupsNecessaires(g: Gisement): number {
    if (!OUTIL_DU_METIER[g.metier]) return g.coups;
    return Math.max(1, g.coups - Math.max(0, this.palierOutil(g.metier) - (g.outil ?? 0)) - this.maitrise(g.metier).coupsEnMoins);
  }

  // ─── Passages d'exploration ─────────────────────────────────────────
  passageOuvert(id: string): boolean { return !!this.etat.passages?.[id]; }

  // ─── Toundra : les braseros ─────────────────────────────────────────
  braserosAllumes(): number { return this.etat.braseros?.length ?? 0; }
  braseroAllume(n: number): boolean { return !!this.etat.braseros?.includes(n); }

  /** Rallume le brasero n : il coûte du charbon et du pin, rapporte de l'essence de givre ; le dernier rapporte un cadeau. */
  allumerBrasero(n: number): { ok: boolean; raison?: string; tous?: boolean } {
    if (this.braseroAllume(n)) return { ok: false, raison: 'Ce brasero brûle déjà.' };
    if (!this.possede(BRASERO.cout)) {
      const manque = Object.entries(BRASERO.cout).filter(([id, q]) => this.a(id) < q).map(([id, q]) => `${q} × ${RESSOURCE[id].nom}`);
      return { ok: false, raison: `Pour rallumer ce brasero, il te faut ${manque.join(' et ')}.` };
    }
    for (const [r, q] of Object.entries(BRASERO.cout)) this.retirer(r, q);
    this.etat.braseros = [...(this.etat.braseros ?? []), n];
    this.donner(BRASERO.gain, 'autre');
    this.gagnerXp('arcanes', BRASERO.xp);
    const tous = this.braserosAllumes() >= BRASERO.nombre;
    if (tous) this.donner(BRASERO.tous, 'autre');
    this.bus.emit('son', 'flute_3');
    this.changer();
    return { ok: true, tous };
  }

  // ─── Plaine Astrale : pierres-étoiles et étoiles filantes ──────────────
  pierresAllumees(): number { return this.etat.pierres?.length ?? 0; }
  pierreAllumee(n: number): boolean { return !!this.etat.pierres?.includes(n); }

  /** Rallume la pierre-étoile n : du quartz et des spores ; la dernière complète la constellation et rapporte un cadeau. */
  allumerPierre(n: number): { ok: boolean; raison?: string; tous?: boolean } {
    if (this.pierreAllumee(n)) return { ok: false, raison: 'Cette pierre brille déjà.' };
    if (!this.possede(PIERRE_ETOILE.cout)) {
      const manque = Object.entries(PIERRE_ETOILE.cout).filter(([id, q]) => this.a(id) < q).map(([id, q]) => `${q} × ${RESSOURCE[id].nom}`);
      return { ok: false, raison: `Pour rallumer cette pierre, il te faut ${manque.join(' et ')}.` };
    }
    for (const [r, q] of Object.entries(PIERRE_ETOILE.cout)) this.retirer(r, q);
    this.etat.pierres = [...(this.etat.pierres ?? []), n];
    this.donner(PIERRE_ETOILE.gain, 'autre');
    this.gagnerXp('arcanes', PIERRE_ETOILE.xp);
    const tous = this.pierresAllumees() >= PIERRE_ETOILE.nombre;
    if (tous) this.donner(PIERRE_ETOILE.tous, 'autre');
    this.bus.emit('son', 'flute_2');
    this.changer();
    return { ok: true, tous };
  }

  /** Ramasse une étoile filante tombée : du quartz stellaire, parfois une essence ou du métal. Renvoie ce qui a été trouvé. */
  ramasserEtoile(): Record<string, number> {
    const butin: Record<string, number> = {};
    for (const [id, [min, max]] of Object.entries(ETOILE_FILANTE.butin)) butin[id] = min + Math.floor(Math.random() * (max - min + 1));
    for (const r of ETOILE_FILANTE.rares) if (Math.random() < r.chance) butin[r.ressource] = (butin[r.ressource] ?? 0) + 1;
    this.etat.etoiles = (this.etat.etoiles ?? 0) + 1;
    this.donner(butin, 'recolte');
    this.gagnerXp('arcanes', ETOILE_FILANTE.xp);
    this.changer();
    return butin;
  }

  /** La Lueur est rallumée (dernière étape du Grand Phare) : la fin de l'histoire principale, vue une seule fois. */
  histoireFinie(): boolean { return this.chantier('phare').etape >= (CHANTIER.phare.acheve ?? CHANTIER.phare.etapes.length); }
  /** Après l'écran de fin, toutes les cartes passent en version étendue (New Game+). */
  etendu(): boolean { return !!this.etat.fin; }

  /** Fin vue : les cartes s'agrandissent. Les meubles du Bourg suivent le centre de l'île, tout repousse. */
  marquerFin() {
    if (this.etat.fin) return;
    const b = ROYAUME.bourg;
    const dx = Math.floor(b.etendu.taille.l / 2) - Math.floor(b.taille.l / 2);
    const dy = Math.floor(b.etendu.taille.h / 2) - Math.floor(b.taille.h / 2);
    for (const m of this.etat.meubles) if (!m.lieu) { m.tx += dx; m.ty += dy; }
    this.etat.epuises = {};
    this.etat.position = null;
    this.etat.fin = true;
    this.changer();
  }

  // ─── Le Moulin des automates (Bourg étendu) ─────────────────────────
  automatesDebloques(): Automate[] { return AUTOMATES.filter((a) => this.chantier('moulin').etape >= a.etape); }
  niveauAutomate(id: string): number { return this.etat.automates.niveaux[id] ?? 1; }
  automateEnMarche(id: string): boolean { return !this.etat.automates.arretes.includes(id); }
  /** Cadence d'une machine (niveau, Grande Halle). */
  private cadenceAutomate(id: string): number {
    return CADENCE[this.niveauAutomate(id) - 1] * (this.etat.bonus.includes('halle_vitesse') ? 1.25 : 1) * (this.palierCharme() >= 4 ? 1.25 : 1) * (1 + 0.05 * this.talent('a_automates'));
  }
  private heuresDeStock() { return HEURES_DE_STOCK * (this.etat.bonus.includes('halle_stock') ? 2 : 1); }

  /** Ce qu'une machine produit (ou transforme) par heure, à sa cadence actuelle. */
  productionAutomate(a: Automate): Record<string, number> {
    const k = this.cadenceAutomate(a.id);
    if (a.produit) return Object.fromEntries(Object.entries(a.produit).map(([id, q]) => [id, q * k]));
    const t = a.transforme!;
    return Object.fromEntries(Object.entries(t.sortie).map(([id, q]) => [id, q * t.parHeure * k]));
  }

  /** Le plafond du stock pour chaque matière : quelques heures de ce que les machines en font. */
  plafondsMoulin(): Record<string, number> {
    const p: Record<string, number> = {};
    for (const a of this.automatesDebloques()) {
      for (const [id, q] of Object.entries(this.productionAutomate(a))) p[id] = (p[id] ?? 0) + q * this.heuresDeStock();
    }
    return p;
  }

  /** Fait tourner les machines depuis la dernière visite (par pas de 6 minutes, 48 h au plus). */
  majAutomates() {
    const au = this.etat.automates;
    const maintenant = Date.now();
    if (!au.maj || this.chantier('moulin').etape < 1) { au.maj = maintenant; return; }
    const heures = Math.min(HEURES_MAX_RATTRAPAGE, (maintenant - au.maj) / HEURE);
    au.maj = maintenant;
    if (heures <= 0) return;
    const machines = this.automatesDebloques();
    const plafond = this.plafondsMoulin();
    const pas = 0.1;
    for (let t = 0; t < heures; t += pas) {
      const dt = Math.min(pas, heures - t);
      for (const a of machines) {
        if (!a.produit) continue;
        for (const [id, q] of Object.entries(this.productionAutomate(a))) au.stock[id] = Math.min(plafond[id], (au.stock[id] ?? 0) + q * dt);
      }
      for (const a of machines) {
        const tr = a.transforme;
        if (!tr || !this.automateEnMarche(a.id)) continue;
        let n = tr.parHeure * this.cadenceAutomate(a.id) * dt;
        for (const [id, q] of Object.entries(tr.entree)) n = Math.min(n, (au.stock[id] ?? 0) / q);
        for (const [id, q] of Object.entries(tr.sortie)) n = Math.min(n, (plafond[id] - (au.stock[id] ?? 0)) / q);
        if (n <= 0) continue;
        for (const [id, q] of Object.entries(tr.entree)) au.stock[id] = (au.stock[id] ?? 0) - n * q;
        for (const [id, q] of Object.entries(tr.sortie)) au.stock[id] = (au.stock[id] ?? 0) + n * q;
      }
    }
  }

  /** Vide le stock du moulin dans le sac (seulement les unités entières). */
  ramasserAutomates(): Record<string, number> {
    this.majAutomates();
    const pris: Record<string, number> = {};
    for (const [id, q] of Object.entries(this.etat.automates.stock)) {
      const n = Math.floor(q + 1e-6);
      if (n < 1) continue;
      this.etat.automates.stock[id] = q - n;
      pris[id] = n;
    }
    if (Object.keys(pris).length) { this.succes.compter('moulin', Object.values(pris).reduce((a, b) => a + b, 0)); this.donner(pris, 'autre'); this.bus.emit('son', 'handleCoins'); }
    this.changer();
    return pris;
  }

  coutAmeliorationAutomate(id: string): Record<string, number> | null { return COUT_AMELIORATION[this.niveauAutomate(id) - 1] ?? null; }

  ameliorerAutomate(id: string): { ok: boolean; message: string } {
    const a = AUTOMATE[id];
    const cout = this.coutAmeliorationAutomate(id);
    if (!a || !cout) return { ok: false, message: 'Cette machine tourne déjà à plein régime.' };
    if (!this.possede(cout)) return { ok: false, message: 'Il te manque des matières pour cette amélioration.' };
    this.majAutomates(); // ce qui a été produit avant compte à l'ancienne cadence
    for (const [r, q] of Object.entries(cout)) this.retirer(r, q);
    this.etat.automates.niveaux[id] = this.niveauAutomate(id) + 1;
    this.gagnerXp('artisanat', 30 * this.niveauAutomate(id));
    this.bus.emit('son', 'metalClick');
    this.changer();
    return { ok: true, message: `${a.nom} : niveau ${this.niveauAutomate(id)} !` };
  }

  basculerAutomate(id: string) {
    this.majAutomates();
    const au = this.etat.automates;
    au.arretes = this.automateEnMarche(id) ? [...au.arretes, id] : au.arretes.filter((x) => x !== id);
    this.changer();
  }

  // ─── Le Chapiteau des fêtes ─────────────────────────────────────────
  feteDisponible(): boolean { return this.etat.bonus.includes('fete') && this.etat.fete !== jourLocal(); }
  faireLaFete(): { ok: boolean; message: string } {
    if (!this.etat.bonus.includes('fete')) return { ok: false, message: 'Le chapiteau n’est pas encore prêt pour la fête.' };
    if (!this.feteDisponible()) return { ok: false, message: 'La fête d’aujourd’hui est finie. Le Bourg fera de nouveau la fête demain !' };
    this.etat.fete = jourLocal();
    this.ajouterEffet('inspiration', FETE.inspirationMinutes * MINUTE, 120 * MINUTE);
    this.etat.souffle = this.souffleMax();
    this.ajouter('eclat', FETE.eclats, 'autre');
    this.bus.emit('son', 'flute_1');
    this.changer();
    return { ok: true, message: `Quelle fête ! Inspiration pendant ${FETE.inspirationMinutes} min, tout ton souffle, et ${FETE.eclats} éclats.` };
  }

  // ─── Déplacer arbres, rochers et décors (Bourg étendu) ──────────────
  peutDeplacer(): boolean { return this.etendu() && this.etat.royaume === 'bourg'; }
  deplacer(cle: string, tx: number, ty: number) {
    if (!this.peutDeplacer()) return;
    this.etat.deplaces[cle] = { tx, ty };
    this.bus.emit('son', 'dropLeather');
    this.changer();
  }

  /** Ce qu'il manque pour ouvrir ce passage (outil ou objet), ou null si le sac contient ce qu'il faut. */
  manqueAuPassage(p: Passage): Ressource | null {
    if ('outil' in p.requis) {
      const metier = (Object.keys(OUTIL_DU_METIER) as MetierId[]).find((m) => OUTIL_DU_METIER[m] === (p.requis as { outil: string }).outil)!;
      return this.palierOutil(metier) >= p.requis.palier ? null : outilDe(p.requis.outil, p.requis.palier);
    }
    return this.a(p.requis.objet) > 0 ? null : RESSOURCE[p.requis.objet];
  }

  /** Ouvre le passage pour toujours. L'outil ou l'objet n'est pas consommé. */
  ouvrirPassage(id: string): boolean {
    const p = PASSAGE[id];
    if (!p || this.passageOuvert(id) || this.manqueAuPassage(p)) return false;
    this.etat.passages[id] = Date.now();
    this.bus.emit('toast', { texte: `Lieu découvert : ${p.nom} !`, type: 'royaume' });
    this.ajouterHarmonie(p.royaume, 5);
    this.changer();
    return true;
  }

  coffreOuvert(id: string): boolean { return !!this.etat.coffres?.[id]; }

  /** Le coffre d'un passage ouvert : éclats, matières, et une relique du royaume pas encore trouvée. */
  ouvrirCoffre(id: string): { id: string; n: number }[] {
    const p = PASSAGE[id];
    if (!p || !this.passageOuvert(id) || this.coffreOuvert(id)) return [];
    this.etat.coffres[id] = Date.now();
    const butin = [{ id: 'eclat', n: Math.round(p.coffre.eclats * (1 + this.bonusRelique('coffres'))) }, ...Object.entries(p.coffre.objets).map(([o, n]) => ({ id: o, n }))];
    const relique = RELIQUES.find((r) => r.royaume === p.royaume && !this.etat.decouvert[r.id]);
    if (relique) butin.push({ id: relique.id, n: 1 });
    else butin[0].n += 5;
    for (const b of butin) this.ajouter(b.id, b.n, 'autre');
    this.bus.emit('toast', { texte: `Coffre ouvert : ${p.nom}`, icone: 'eclat', type: 'rare' });
    return butin;
  }

  /** Le Flair du prospecteur : chaque jour, environ un filon des Mines sur sept est gorgé de gemmes (il scintille). */
  filonGorge(cle: string): boolean {
    return cle.startsWith('mines:') && this.pouvoir('flair') && hacher(`${jourLocal()}:${cle}`) % 1000 < 150;
  }

  /** Vrai si ce gisement dort hors de portée : derrière une porte des Mines qu'on ne peut pas encore franchir. */
  dansLeNoir(g: Gisement): boolean {
    if (g.royaume === 'mines') {
      for (let p = 1; p <= palierDeLEtage(g.etageMin ?? 0); p++) if (this.manqueAuPalier(p)) return true;
      return false;
    }
    const nuit = obscuriteDe(g.royaume);
    return !!nuit && (g.etageMin ?? 0) >= (nuit.etageMin ?? 0) && !this.passageOuvert(nuit.id);
  }

  // ─── Mines Profondes : six paliers de cinq étages ───────────────────
  /** Le palier le plus profond déjà atteint. Qui avait éclairé les anciennes profondeurs retrouve les Grottes d'encre. */
  palierAtteint(): number {
    return Math.max(this.etat.mines?.atteint ?? 0, this.passageOuvert('profondeurs') ? 2 : 0);
  }

  palierActuel(): number { return Math.min(this.etat.mines?.actuel ?? 0, this.palierAtteint()); }

  /** Ce qui manque pour franchir la porte de ce palier (null : rien ne manque). Rien n'est consommé. */
  manqueAuPalier(p: number): Ressource | null {
    const r = PALIERS_MINES[p]?.requis;
    if (!r) return null;
    if ('objet' in r) return this.a(r.objet) > 0 ? null : RESSOURCE[r.objet];
    const metier = (Object.keys(OUTIL_DU_METIER) as MetierId[]).find((m) => OUTIL_DU_METIER[m] === r.outil)!;
    return this.palierOutil(metier) >= r.palier ? null : outilDe(r.outil, r.palier);
  }

  /** Choisir où descendre, parmi les paliers déjà atteints. */
  choisirPalier(p: number): boolean {
    if (!Number.isInteger(p) || p < 0 || p > this.palierAtteint()) return false;
    this.etat.mines = { ...this.etat.mines, atteint: this.palierAtteint(), actuel: p };
    this.etat.position = null;
    this.changer();
    return true;
  }

  /** Franchir la porte du bas d'un palier : on atteint le suivant s'il ne manque rien. */
  descendrePalier(p: number): { ok: boolean; manque: Ressource | null } {
    if (!PALIERS_MINES[p] || p > this.palierAtteint() + 1) return { ok: false, manque: null };
    const manque = this.manqueAuPalier(p);
    if (manque) return { ok: false, manque };
    const nouveau = p > this.palierAtteint();
    this.etat.mines = { ...this.etat.mines, atteint: Math.max(p, this.palierAtteint()), actuel: p };
    this.etat.position = null;
    if (nouveau) {
      const [a, b] = etagesDuPalier(p);
      this.bus.emit('toast', { texte: `Nouveau palier : ${PALIERS_MINES[p].nom} (étages ${a} à ${b})`, type: 'royaume' });
      this.ajouterHarmonie('mines', 3);
    }
    // Les Grottes d'encre sont le lieu « Profondeurs » du Codex : y entrer avec la lampe l'ouvre pour toujours.
    const nuit = obscuriteDe('mines');
    if (nuit && p >= palierDeLEtage(nuit.etageMin ?? 0)) this.ouvrirPassage(nuit.id);
    this.changer();
    return { ok: true, manque: null };
  }

  /** Une mine toute neuve : d'autres galeries, et des filons intacts à tous les paliers. */
  nouvelleDescente(boucle = 0) {
    const e = this.etat;
    for (const registre of [e.epuises, e.coupsEnCours, e.repos]) for (const cle of Object.keys(registre)) if (cle.startsWith('mines:')) delete registre[cle];
    e.position = null;
    e.mines = {
      atteint: this.palierAtteint(), actuel: this.palierActuel(),
      descente: {
        graine: Math.floor(Math.random() * 2 ** 31), riche: palierRiche(jourLocal()), etendu: this.etendu(), boucle,
        bonus: 0.03 * this.talentMetier('minage', 'repousse') + Math.min(0.5, 0.1 * boucle),
        butin: boucle ? e.mines?.descente?.butin ?? {} : {},
      },
    };
  }

  /** La descente en cours (une partie d'avant les mines sinueuses en reçoit une). */
  descente(): Descente {
    if (!this.etat.mines?.descente) this.nouvelleDescente();
    return this.etat.mines!.descente!;
  }

  /** Tout au fond de la montagne, une galerie que personne n'a creusée : la descente continue, sans fin. */
  descendreEncore() {
    this.nouvelleDescente(this.descente().boucle + 1);
    this.changer();
  }

  private noterButin(butin: { id: string; n: number }[]) {
    const sac = this.descente().butin;
    for (const b of butin) sac[b.id] = (sac[b.id] ?? 0) + b.n;
  }

  /** De retour au jour : ce qu'on remonte, en une ligne. */
  private bilanDescente() {
    const sac = Object.entries(this.etat.mines?.descente?.butin ?? {}).sort((a, b) => b[1] - a[1]);
    if (!sac.length) return;
    const total = sac.reduce((n, [, q]) => n + q, 0);
    const detail = sac.slice(0, 3).map(([id, n]) => `${RESSOURCE[id].nom} ×${n}`).join(', ');
    this.bus.emit('toast', { texte: `Tu remontes avec ${total} trouvaille${total > 1 ? 's' : ''} : ${detail}${sac.length > 3 ? '…' : '.'}`, icone: sac[0][0], type: 'info' });
  }

  /** Un éboulis des Mines : trois coups le dégagent, jusqu'à la prochaine descente. */
  degagerEboulis(cle: string): { termine: boolean; butin: { id: string; n: number }[] } {
    if (this.estEpuise(cle)) return { termine: true, butin: [] };
    const coups = (this.etat.coupsEnCours[cle] ?? 0) + 1;
    if (coups < 3) { this.etat.coupsEnCours[cle] = coups; return { termine: false, butin: [] }; }
    delete this.etat.coupsEnCours[cle];
    this.etat.epuises[cle] = JUSQU_A_LA_REMONTEE;
    const butin = [{ id: 'pierre', n: 2 }];
    for (const b of butin) this.ajouter(b.id, b.n, 'recolte');
    this.noterButin(butin);
    return { termine: true, butin };
  }

  /** Un petit coffre au fond d'un boyau : deux belles matières du palier que l'on sait miner, et des éclats. */
  ouvrirTresor(cle: string, palier: number): { id: string; n: number }[] {
    if (this.estEpuise(cle)) return [];
    this.etat.epuises[cle] = JUSQU_A_LA_REMONTEE;
    const fond = palier * ETAGES_PAR_PALIER + ETAGES_PAR_PALIER - 1;
    const filons = GISEMENTS.filter((g) => g.royaume === 'mines' && (!g.etendu || this.etendu()) && !this.outilManquant(g) && (g.etageMin ?? 0) <= fond && (g.etageMax ?? Infinity) >= fond)
      .sort((a, b) => b.xp - a.xp).slice(0, 4).sort(() => Math.random() - 0.5).slice(0, 2);
    const butin = [{ id: 'eclat', n: 1 + Math.floor(palier / 2) }, ...filons.map((g) => ({ id: g.butin[0].ressource, n: Math.max(2, g.butin[0].max * 2) }))];
    for (const b of butin) this.ajouter(b.id, b.n, 'recolte');
    this.noterButin(butin);
    this.changer();
    return butin;
  }

  frapper(cle: string, g: Gisement): { termine: boolean; coups: number; butin: { id: string; n: number }[] } {
    if (this.estEpuise(cle) || this.outilManquant(g)) return { termine: false, coups: 0, butin: [] };
    const force = (g.metier === 'bucheronnage' || g.metier === 'minage') ? this.talentMetier(g.metier, 'force') * 0.05 : 0;
    const coups = (this.etat.coupsEnCours[cle] ?? 0) + (Math.random() < force ? 2 : 1);
    if (coups < this.coupsNecessaires(g)) {
      this.etat.coupsEnCours[cle] = coups;
      return { termine: false, coups, butin: [] };
    }
    delete this.etat.coupsEnCours[cle];
    const mt = this.maitrise(g.metier);
    const fleurs = g.metier === 'cueillette' && this.pouvoir('fleurs') ? 0.5 : 1;
    const talentRepousse = Math.max(0.4, 1 - 0.05 * this.talentMetier(g.metier, 'repousse'));
    this.etat.epuises[cle] = Date.now() + g.repousse * 1000 * mt.repousse * Math.max(0.3, 1 - this.bonusRelique('repousse')) * fleurs * talentRepousse * this.secrets.repousse(g.royaume);
    // Aux Mines, rien ne repousse : c'est la descente suivante qui apporte des filons neufs.
    if (g.royaume === 'mines') this.etat.epuises[cle] = JUSQU_A_LA_REMONTEE;
    if (g.metier === 'minage' && this.talent('m_coeur') && Math.random() < 0.15) delete this.etat.epuises[cle];
    const butin: { id: string; n: number }[] = [];
    const double = (g.metier === 'cueillette' && this.etat.bonus.includes('cueillette_double'))
      || (g.metier === 'minage' && this.etat.bonus.includes('minage_double'))
      || (g.metier === 'peche' && this.etat.bonus.includes('peche_double'))
      || this.etat.bonus.includes('couronne_double');
    const nebuleuse = this.effetActif('tisane_nebuleuse') ? 0.2 : 0;
    const tempete = g.metier === 'bucheronnage' && this.talent('b_tempete') && Math.random() < 0.1 ? 3 : 1;
    const fois = tempete * (Math.random() < (double ? 0.1 : 0) + nebuleuse + mt.double + this.bonusRelique('double', g.metier) + 0.02 * this.talentMetier(g.metier, 'double') ? 2 : 1);
    const rares = mt.rares * (1 + this.bonusRelique('rares', g.metier)) * (this.filonGorge(cle) ? 3 : 1) * (1 + 0.1 * this.talentMetier(g.metier, 'rare'));
    for (const b of g.butin) {
      let n = b.min + Math.floor(Math.random() * (b.max - b.min + 1));
      if (g.metier === 'bucheronnage' && RESSOURCE[b.ressource]?.categorie === 'bois' && this.etat.bonus.includes('bois_plus')) n += 1;
      n *= fois;
      if (n > 0) butin.push({ id: b.ressource, n });
    }
    for (const r of g.rares ?? []) if (Math.random() < r.chance * rares) butin.push({ id: r.ressource, n: 1 });
    const multRelique = (this.etat.bonus.includes('reliques') ? 2 : 1) * (this.effetActif('tisane_givre') ? 2 : 1) * rares;
    for (const rel of RELIQUES) {
      if (rel.source === g.id && !this.etat.decouvert[rel.id] && Math.random() < rel.chance * multRelique) {
        butin.push({ id: rel.id, n: 1 });
        this.ajouterHarmonie(g.royaume, 10);
      }
    }
    this.etat.stats.recoltes++;
    if (g.metier === 'cueillette' && this.talent('c_essaim') && Math.random() < 0.2) butin.push({ id: Math.random() < 0.5 ? 'pollen' : 'miel', n: 1 });
    for (const b of butin) this.ajouter(b.id, b.n, 'recolte');
    if (g.royaume === 'mines') this.noterButin(butin);
    this.gagnerXp(g.metier, g.xp);
    this.ajouterHarmonie(g.royaume, 0.5);
    return { termine: true, coups, butin };
  }

  // ─── Créatures ──────────────────────────────────────────────────────
  enRepos(cle: string) {
    const t = this.etat.repos[cle];
    return !!t && t > Date.now();
  }

  apaiser(cle: string, c: Creature): { ok: boolean; raison?: string } {
    if (this.enRepos(cle)) return { ok: false, raison: `${c.nom} est déjà apaisée. Reviens plus tard.` };
    const cout = this.coutApaiser(c);
    if (this.etat.souffle < cout) return { ok: false, raison: `Il te faut ${cout} de souffle (tu en as ${Math.floor(this.etat.souffle)}).` };
    this.etat.souffle -= cout;
    this.pratiquer('souffle', cout);
    this.etat.repos[cle] = Date.now() + c.repos * 1000;
    this.etat.stats.apaisees++;
    this.etat.creaturesApaisees[c.id] = (this.etat.creaturesApaisees[c.id] ?? 0) + 1;
    this.ajouter(c.essence, c.quantite, 'apaisement');
    this.gagnerXp('arcanes', 8);
    this.ajouterHarmonie(c.royaume, 4);
    this.progresser('apaiser', c.id, 1);
    return { ok: true };
  }

  /** Souffle demandé pour apaiser une créature (la maîtrise des Arcanes en épargne). */
  coutApaiser(c: Creature) {
    return Math.max(1, Math.round((c.souffle - this.maitrise('arcanes').souffleEpargne - this.talent('r_voix')) * (1 - Math.min(0.6, this.bonusRelique('souffle')))));
  }

  // ─── Reliques : effets un par un, et pouvoirs des collections complètes ──
  /** Somme des effets de ce type donnés par les reliques trouvées et les collections complètes. */
  bonusRelique(type: EffetRelique['type'], metier?: MetierId): number {
    const d = this.etat.decouvert;
    const vaut = (e: EffetRelique) => {
      if (e.type !== type) return 0;
      if ('metier' in e && e.metier !== 'tous' && e.metier !== metier) return 0;
      return e.v;
    };
    let total = 0;
    for (const r of RELIQUES) if (d[r.id] && EFFET_RELIQUE[r.id]) total += vaut(EFFET_RELIQUE[r.id].effet);
    for (const ens of ENSEMBLES) if (ens.effets && this.ensembleComplet(ens.royaume)) for (const e of ens.effets) total += vaut(e);
    for (const e of this.secrets.effets()) total += vaut(e);
    return total + this.succes.bonus(vaut); // les rangs de Gloire donnent les mêmes effets
  }
  reliquesTrouvees(royaume: RoyaumeId) { return RELIQUES.filter((r) => r.royaume === royaume && this.etat.decouvert[r.id]).length; }
  ensembleComplet(royaume: RoyaumeId) {
    const rels = RELIQUES.filter((r) => r.royaume === royaume);
    return rels.length > 0 && rels.every((r) => this.etat.decouvert[r.id]);
  }
  /** Vrai si la collection qui donne ce pouvoir est complète. */
  pouvoir(p: PouvoirEnsemble) {
    const ens = ENSEMBLES.find((e) => e.pouvoir === p);
    return !!ens && this.ensembleComplet(ens.royaume);
  }
  /** Le Dé du destin : une quête du jour pas encore réclamée est remplacée par une autre, une fois par jour. */
  peutRelancer() { return this.pouvoir('destin') && !this.etat.journee.relance; }
  relancerQuete(id: string): boolean {
    if (!this.peutRelancer()) return false;
    const j = this.etat.journee;
    const k = j.quetes.findIndex((q) => q.id === id);
    const q = j.quetes[k];
    if (!q || q.reclamee) return false;
    const pris = new Set(j.quetes.map((x) => JSON.stringify(x.modele)));
    const possibles = MODELES_JOURNALIERS.filter((m) => this.faisable(m) && !pris.has(JSON.stringify(m)));
    if (!possibles.length) return false;
    const m = possibles[Math.floor(Math.random() * possibles.length)];
    const cible = this.cibleQuete(m);
    j.quetes[k] = { id: `${j.date}:r${k}`, titre: this.titreQuete(m, cible), modele: m, cible, progres: 0, reclamee: false };
    j.relance = true;
    this.bus.emit('toast', { texte: `Le Dé du destin roule… Nouvelle quête : ${j.quetes[k].titre}.`, icone: 'rel_de', type: 'quete' });
    this.bus.emit('son', 'bing_1');
    this.changer();
    return true;
  }

  /** Ce que le niveau d'un métier apporte (src/data/maitrise.ts). */
  maitrise(metier: MetierId): Maitrise { return maitrise(metier, this.etat.metiers[metier].niveau); }

  // ─── Talents et aptitudes (v1.0) ────────────────────────────────────
  talent(id: string) { return this.etat.talents[id] ?? 0; }
  /** Rang d'un talent de récolte selon le métier : `effet` = double, vitesse, force, repousse ou rare. */
  talentMetier(metier: MetierId, effet: 'double' | 'vitesse' | 'force' | 'repousse' | 'rare') {
    const prefixe = { cueillette: 'c', bucheronnage: 'b', minage: 'm', peche: 'p', artisanat: 'a', arcanes: 'r' }[metier];
    return this.talent(`${prefixe}_${effet}`);
  }
  pointsDepenses(metier: MetierId) { return TALENTS.filter((x) => x.metier === metier).reduce((n, x) => n + this.talent(x.id), 0); }
  pointsLibres(metier: MetierId) { return Math.max(0, this.etat.metiers[metier].niveau - 1 - this.pointsDepenses(metier)); }
  peutApprendre(id: string) {
    const x = TALENT[id];
    return !!x && this.talent(id) < x.rangs && this.pointsLibres(x.metier) > 0 && this.pointsDepenses(x.metier) >= seuilPalier(x.metier, x.palier);
  }
  apprendreTalent(id: string) {
    if (!this.peutApprendre(id)) return false;
    this.etat.talents[id] = this.talent(id) + 1;
    this.bus.emit('son', 'bing_1');
    this.changer();
    return true;
  }
  oublierTalents(metier: MetierId) {
    if (!this.pointsDepenses(metier) || this.a('eclat') < PRIX_OUBLI) return false;
    this.retirer('eclat', PRIX_OUBLI);
    for (const x of TALENTS) if (x.metier === metier) delete this.etat.talents[x.id];
    this.changer();
    return true;
  }
  /** Multiplicateur du temps entre deux coups de récolte. */
  cadenceRecolte(metier?: MetierId) { return metier ? Math.max(0.5, 1 - 0.06 * this.talentMetier(metier, 'vitesse')) : 1; }

  niveauAptitude(id: AptitudeId) {
    const a = APTITUDE[id];
    const p = this.etat.aptitudes[id] ?? 0;
    let n = 0;
    while (n < a.max && p >= pratiquePourNiveau(a, n + 1)) n++;
    return n;
  }
  /** On pratique : l'aptitude monte toute seule, et on le dit quand elle passe un niveau. */
  pratiquer(id: AptitudeId, quantite: number) {
    if (quantite <= 0) return;
    const avant = this.niveauAptitude(id);
    this.etat.aptitudes[id] = (this.etat.aptitudes[id] ?? 0) + quantite;
    const apres = this.niveauAptitude(id);
    if (apres > avant) {
      const a = APTITUDE[id];
      this.bus.emit('toast', { texte: `${a.nom} niveau ${apres} ! ${a.effets(apres)[apres === 5 && id === 'course' ? 1 : 0]}.`, icone: 'profil', type: 'harmonie' });
      this.bus.emit('son', 'flute_2');
      this.changer();
    }
  }

  // ─── Artisanat ──────────────────────────────────────────────────────
  /**
   * Outils, lampes et équipement des Songes : un seul exemplaire sert. Renvoie l'objet du sac qui rend
   * la recette inutile (le même, ou un outil du même type d'un palier supérieur), sinon null.
   */
  dejaPossede(produit: string): string | null {
    const r = RESSOURCE[produit];
    if (!r || !this.objetUnique(produit)) return null;
    if (this.a(produit) > 0) return produit;
    if (r.outil) {
      const mieux = RESSOURCES.find((x) => x.outil?.type === r.outil!.type && x.outil.palier > r.outil!.palier && this.a(x.id) > 0);
      if (mieux) return mieux.id;
    }
    return null;
  }

  /** Une clé ne sert qu'une fois : son portail déjà ouvert, la refaire ne sert à rien. */
  portailDejaOuvert(cle: string): boolean {
    return ROYAUMES.some((k) => k.ouverture?.type === 'objet' && k.ouverture.objet === cle && this.etat.royaumesOuverts.includes(k.id));
  }

  /** Outils, lampes, clés, équipement des Songes, pierres à offrir : un seul exemplaire sert. */
  objetUnique(id: string) { return OBJETS_UNIQUES.has(RESSOURCE[id]?.categorie) || !!songeDeLaPierre(id); }

  /** Une recette dont l'atelier est restauré et le savoir appris (son niveau de métier peut encore manquer). */
  recetteConnue(r: Recette) { return this.etat.stations.includes(r.station) && (!r.savoir || !!this.etat.songes.savoirs[r.savoir]); }

  /** `sansIngredients` : ne regarde que l'atelier, le savoir et le niveau (le sac est jugé ailleurs, voir fabrication.ts). */
  etatRecette(r: Recette, sansIngredients = false): { ok: boolean; raison?: string; deja?: boolean } {
    if (RESSOURCE[r.produit]?.categorie === 'cle' && this.portailDejaOuvert(r.produit)) return { ok: false, deja: true, raison: 'Portail déjà ouvert' };
    const songe = songeDeLaPierre(r.produit);
    if (songe && this.etat.songes.pierres.includes(songe)) return { ok: false, deja: true, raison: 'Déjà offerte à ta Pierre des songes' };
    const deja = this.dejaPossede(r.produit);
    if (deja) return { ok: false, deja: true, raison: deja === r.produit ? 'Déjà dans ton sac' : `Tu as mieux : ${RESSOURCE[deja].nom}` };
    if (!this.etat.stations.includes(r.station)) return { ok: false, raison: `Restaure ${STATIONS[r.station].lieu}` };
    if (r.savoir && !this.etat.songes.savoirs[r.savoir]) return { ok: false, raison: `Savoir des Songes : « ${SAVOIR[r.savoir].titre} »` };
    if (this.etat.metiers[r.metier].niveau < r.niveau) return { ok: false, raison: `${METIERS[r.metier].nom} niveau ${r.niveau}` };
    if (!sansIngredients && !this.possede(r.entrees)) return { ok: false, raison: 'Il manque des ingrédients' };
    return { ok: true };
  }

  fabriquer(id: string, fois = 1): number {
    const r = RECETTE[id];
    let faits = 0, epargnes = 0, bonus = 0;
    while (faits < fois && this.etatRecette(r).ok) {
      // Talent « Économe » : parfois, les ingrédients ne sont pas consommés.
      const econome = Math.random() < 0.03 * this.talent('a_econome');
      if (!econome) for (const [e, n] of Object.entries(r.entrees)) this.retirer(e, n);
      else epargnes++;
      this.ajouter(r.produit, r.quantite, 'fabrication');
      // Maîtrise de l'artisanat : parfois un lot de plus, pour les matériaux seulement (et plus avec « Main d'or »).
      const cat = RESSOURCE[r.produit]?.categorie;
      const lot = cat === 'raffine' || cat === 'composant' || (this.talent('a_or') > 0 && (cat === 'rune' || cat === 'tisane' || cat === 'meuble'));
      if (lot && Math.random() < this.maitrise('artisanat').fabrication + 0.02 * this.talent('a_lot')) {
        this.ajouter(r.produit, r.quantite, 'fabrication');
        bonus += r.quantite;
      }
      this.etat.stats.fabriques[id] = (this.etat.stats.fabriques[id] ?? 0) + 1;
      this.gagnerXp(r.metier, r.xp);
      this.progresser('fabriquer', id, 1);
      faits++;
    }
    if (epargnes) this.bus.emit('toast', { texte: `Économe : les ingrédients sont restés dans ton sac${epargnes > 1 ? ` (${epargnes} fois)` : ''} !`, icone: r.produit, type: 'info' });
    if (bonus) this.bus.emit('toast', { texte: `Main sûre : ${bonus} ${RESSOURCE[r.produit].nom.toLowerCase()} de plus !`, icone: r.produit, type: 'info' });
    if (faits) this.bus.emit('son', 'metalClick');
    return faits;
  }

  // ─── Chantiers et Lueur du Bourg ────────────────────────────────────
  chantier(id: string) {
    return (this.etat.chantiers[id] ??= { etape: 0, depot: {} });
  }

  chantierAccessible(c: Chantier) { return this.conditionRemplie(c.prerequis); }

  etapeCourante(id: string) {
    const c = CHANTIER[id];
    return c.etapes[this.chantier(id).etape] ?? null;
  }

  /** Dépose tout ce qui est utile pour l'étape en cours. Renvoie le nombre d'objets déposés. */
  contribuer(id: string): number {
    const c = CHANTIER[id];
    if (!this.chantierAccessible(c)) return 0;
    const etape = this.etapeCourante(id);
    if (!etape || !this.etapeOuverte(id)) return 0;
    const ch = this.chantier(id);
    let depose = 0;
    for (const [res, besoin] of Object.entries(etape.cout)) {
      const manque = besoin - (ch.depot[res] ?? 0);
      const n = Math.min(manque, this.a(res));
      if (n > 0) {
        this.retirer(res, n);
        ch.depot[res] = (ch.depot[res] ?? 0) + n;
        depose += n;
      }
    }
    if (depose) {
      this.etat.stats.contributions += depose;
      this.progresser('contribuer', id, depose);
      this.bus.emit('son', 'dropLeather');
    }
    if (Object.entries(etape.cout).every(([res, n]) => (ch.depot[res] ?? 0) >= n)) this.terminerEtape(c);
    this.changer();
    return depose;
  }

  private terminerEtape(c: Chantier) {
    const ch = this.chantier(c.id);
    const etape = c.etapes[ch.etape];
    ch.etape++;
    ch.depot = {};
    for (const s of etape.debloque?.stations ?? []) if (!this.etat.stations.includes(s)) this.etat.stations.push(s);
    for (const b of etape.debloque?.bonus ?? []) if (!this.etat.bonus.includes(b)) this.etat.bonus.push(b);
    for (const r of etape.debloque?.royaumes ?? []) this.ouvrirRoyaume(r);
    if (etape.debloque?.bonus?.includes('usine')) this.ville.donnerKit();
    this.gagnerXp('artisanat', 15 * ch.etape);
    this.bus.emit('etape', { chantier: c.id, etape: ch.etape });
    this.bus.emit('toast', { texte: `${c.nom} : « ${etape.nom} » terminé ! ${etape.recompense}`, type: 'chantier' });
    this.bus.emit('son', 'flute_1');
  }

  /** L'étape en cours attend-elle encore quelque chose dans l'histoire (la cale du Port attend le bateau d'Élise) ? */
  etapeOuverte(id: string): boolean {
    const etape = this.etapeCourante(id);
    return !!etape && this.conditionRemplie(etape.condition ?? null);
  }

  /** Vrai si le dépôt et le sac suffisent pour finir l'étape en cours du chantier. */
  etapeFinissable(id: string): boolean {
    const c = CHANTIER[id];
    const etape = this.etapeCourante(id);
    if (!etape || !this.chantierAccessible(c) || !this.etapeOuverte(id)) return false;
    const ch = this.chantier(id);
    return Object.entries(etape.cout).every(([res, n]) => (ch.depot[res] ?? 0) + this.a(res) >= n);
  }

  /** Étapes faites des chantiers du Bourg (la Lueur du Bourg). Les chantiers de Port-Fanal ont leur propre jauge. */
  etapesFaites() { return chantiersDe('bourg').reduce((n, c) => n + Math.min(this.chantier(c.id).etape, c.etapes.length), 0); }
  lueur() { return Math.min(1, this.etapesFaites() / NB_ETAPES_TOTAL); }
  /** Port-Fanal rallumé : étapes faites des chantiers de la ville. */
  etapesFaitesVille() { return chantiersDe('ville').reduce((n, c) => n + Math.min(this.chantier(c.id).etape, c.etapes.length), 0); }
  lueurVille() { return Math.min(1, this.etapesFaitesVille() / NB_ETAPES_VILLE); }

  // ─── Royaumes ───────────────────────────────────────────────────────
  conditionRemplie(c: Condition | null): boolean {
    if (!c) return true;
    if (c.type === 'chantier') return this.chantier(c.chantier).etape >= c.etape;
    if (c.type === 'objet') return this.a(c.objet) > 0;
    if (c.type === 'principale') return this.principaleFaite(c.quete);
    if (c.type === 'victoire') return (this.etat.songes.parSonge[c.songe as SongeId]?.victoires ?? 0) > 0;
    return this.etat.royaumesOuverts.includes(c.royaume);
  }

  /** La quête principale `id` est-elle derrière nous ? */
  principaleFaite(id: string): boolean {
    const k = QUETES_PRINCIPALES.findIndex((q) => q.id === id);
    return k >= 0 && this.etat.principale > k;
  }

  private ouvrirRoyaume(id: RoyaumeId) {
    if (this.etat.royaumesOuverts.includes(id)) return;
    this.etat.royaumesOuverts.push(id);
    this.bus.emit('toast', { texte: `Un portail s’éveille : ${ROYAUME[id].nom} !`, type: 'royaume' });
    this.bus.emit('royaume', id);
  }

  /** Le joueur sait-il où mène ce portail ? Il est ouvert, ou sa clé est déjà passée entre ses mains. */
  portailConnu(id: RoyaumeId): boolean {
    const c = ROYAUME[id].ouverture;
    return this.etat.royaumesOuverts.includes(id) || (c?.type === 'objet' && this.aEu(c.objet) > 0);
  }

  /** Tente d'ouvrir le portail d'un royaume (consomme sa clé). */
  ouvrirPortail(id: RoyaumeId): { ok: boolean; message: string } {
    const roy = ROYAUME[id];
    if (this.etat.royaumesOuverts.includes(id)) {
      if (!roy.jouable) return { ok: false, message: `${roy.nom} est ouvert, mais ce royaume se construit encore. Il arrive dans une prochaine version !` };
      return { ok: true, message: '' };
    }
    const c = roy.ouverture;
    if (c?.type === 'objet' && this.a(c.objet) > 0) {
      if (!roy.jouable) return { ok: false, message: `Tu as la ${RESSOURCE[c.objet].nom}, mais ${roy.nom} se construit encore. Garde-la précieusement : il arrive dans une prochaine version !` };
      this.retirer(c.objet, 1);
      this.ouvrirRoyaume(id);
      return { ok: true, message: '' };
    }
    // Pas de spoil : la clé porte le nom du royaume, on ne la nomme que si le joueur l'a déjà eue.
    if (c?.type === 'objet') return { ok: false, message: this.portailConnu(id) ? `Ce portail est éteint. Il lui faut la ${RESSOURCE[c.objet].nom}.` : 'Ce portail dort encore. Sa clé se forge à l’Autel des portails.' };
    if (c?.type === 'chantier') return { ok: false, message: `Ce portail est éteint. Termine l’étape ${c.etape} : ${CHANTIER[c.chantier].nom}.` };
    return { ok: false, message: 'Ce portail est éteint.' };
  }

  visiter(id: RoyaumeId) {
    if (id === 'mines') this.nouvelleDescente();
    else if (this.etat.royaume === 'mines') this.bilanDescente();
    this.etat.royaume = id;
    this.etat.position = null;
    if (!this.etat.royaumesVisites.includes(id)) this.etat.royaumesVisites.push(id);
    this.progresser('visiter', id, 1);
    this.changer();
  }

  ajouterHarmonie(id: RoyaumeId, n: number) {
    const avant = this.etat.harmonie[id] ?? 0;
    const apres = Math.min(100, avant + n);
    this.etat.harmonie[id] = apres;
    for (const [seuil, eclat] of [[25, 3], [50, 5], [75, 8], [100, 15]] as const) {
      const cle = `${id}:${seuil}`;
      if (apres >= seuil && !this.etat.harmoniePaliers[cle]) {
        this.etat.harmoniePaliers[cle] = true;
        this.bus.emit('toast', { texte: `Harmonie du ${ROYAUME[id].nom} : ${seuil} % ! (+${eclat} éclats)`, icone: 'eclat', type: 'harmonie' });
        this.ajouter('eclat', eclat, 'quete');
      }
    }
  }

  // ─── Meubles du Bourg et Charme ─────────────────────────────────────
  /** Charme du Bourg : somme du charme des meubles posés, trois exemplaires au plus par meuble. */
  charme(): number {
    const compte: Record<string, number> = {};
    for (const m of this.etat.meubles) if (!m.lieu) compte[m.id] = (compte[m.id] ?? 0) + 1;
    return Object.entries(compte).reduce((s, [id, n]) => s + (MEUBLE[id]?.charme ?? 0) * Math.min(n, CHARME_MAX_EXEMPLAIRES), compte[PIERRE_DES_SONGES] ? charmeDesEveils(this.etat) : 0);
  }

  /** Palier de Charme atteint (-1 : aucun). Les bonus suivent le charme actuel. */
  palierCharme(): number {
    const c = this.charme();
    let p = -1;
    PALIERS_CHARME.forEach((x, i) => { if (c >= x.seuil) p = i; });
    return p;
  }

  private annoncerCharme() {
    const p = this.palierCharme();
    while (this.etat.charmePalier < p) {
      this.etat.charmePalier++;
      const x = PALIERS_CHARME[this.etat.charmePalier];
      this.bus.emit('toast', { texte: `Charme du Bourg : « ${x.nom} » ! ${x.bonus}.`, icone: 'coeur', type: 'harmonie' });
      this.bus.emit('son', 'flute_4');
    }
  }

  pierreDesSonges() { return this.songesOuverts().length > 0; }
  /** Une Pierre des songes dans le Bourg : c'est elle qui porte le charme des éveils (sinon, celle de la maison). */
  private pierreDehors() { return this.etat.meubles.some((m) => m.id === PIERRE_DES_SONGES && !m.lieu); }
  /** La forme de la Pierre des songes, de 1 à 6. */
  eveilPierre() { return eveilDe(this.etat); }
  /** Les pierres du sac que la Pierre des songes attend, dans l'ordre des songes. */
  pierresAOffrir() { return SONGES.filter((s) => songeDeLaPierre(s.pierre) && this.a(s.pierre) > 0 && !this.etat.songes.pierres.includes(s.id)); }
  /** Offre à la Pierre la première pierre qui l'attend dans le sac : un songe de plus s'ouvre, elle change de forme. */
  offrirPierre(): SongeId | null {
    const s = this.pierresAOffrir()[0];
    if (!s || !this.pierreDesSonges()) return null;
    this.retirer(s.pierre, 1);
    this.etat.songes.pierres.push(s.id);
    this.etat.songes.choisi = s.id;
    if (this.pierreDehors()) this.annoncerCharme(); else this.annoncerConfort();
    this.changer();
    return s.id;
  }
  /** Meubles posés (d'une sorte, ou tous). Une pierre offerte à la Pierre des songes compte comme posée. */
  meublesPoses(id?: string): number {
    const offertes = this.etat.songes.pierres.filter((s) => !id || SONGE[s].pierre === id).length;
    return this.etat.meubles.filter((m) => !id || m.id === id).length + offertes;
  }

  poserMeuble(id: string, tx: number, ty: number, lieu?: 'maison'): boolean {
    const def = MEUBLE[id];
    if (!def || songeDeLaPierre(id) || this.a(id) < 1 || this.etat.royaume !== 'bourg') return false;
    this.retirer(id, 1);
    this.etat.meubles.push({ id, tx, ty, ...(lieu ? { lieu } : {}), ...(def.usage?.type === 'production' ? { depuis: Date.now() } : {}) });
    if (lieu) this.annoncerConfort(); else this.annoncerCharme();
    this.bus.emit('son', 'dropLeather');
    this.changer();
    return true;
  }

  rangerMeuble(index: number) {
    const m = this.etat.meubles[index];
    if (!m) return;
    this.recolterMeuble(index);
    this.etat.meubles.splice(index, 1);
    this.ajouter(m.id, 1);
    this.bus.emit('son', 'cloth1');
    this.changer();
  }

  /** Production prête d'un meuble (ruche…). */
  produitPret(index: number): number {
    const m = this.etat.meubles[index];
    const u = m && MEUBLE[m.id]?.usage;
    if (!m || u?.type !== 'production' || !m.depuis) return 0;
    return Math.min(u.max, Math.floor((Date.now() - m.depuis) / (u.heures * HEURE)));
  }

  /** Millisecondes avant la prochaine production. */
  prochaineProduction(index: number): number {
    const m = this.etat.meubles[index];
    const u = m && MEUBLE[m.id]?.usage;
    if (!m || u?.type !== 'production' || !m.depuis) return 0;
    const periode = u.heures * HEURE;
    return periode - ((Date.now() - m.depuis) % periode);
  }

  recolterMeuble(index: number): number {
    const m = this.etat.meubles[index];
    const u = m && MEUBLE[m.id]?.usage;
    const n = this.produitPret(index);
    if (!n || u?.type !== 'production') return 0;
    m.depuis = n >= u.max ? Date.now() : m.depuis! + n * u.heures * HEURE;
    this.ajouter(u.ressource, n, 'recolte');
    return n;
  }

  /** Banc : tout le souffle revient, une fois par heure. */
  seReposer(): { ok: boolean; message: string } {
    const reste = this.etat.banc - Date.now();
    if (reste > 0) return { ok: false, message: `Tu t’es reposé il y a peu. Reviens dans ${Math.ceil(reste / MINUTE)} min.` };
    this.etat.souffle = this.souffleMax();
    this.etat.banc = Date.now() + HEURE;
    this.bus.emit('son', 'flute_2');
    this.changer();
    return { ok: true, message: 'Tu t’assieds un moment. Ton souffle est au maximum.' };
  }

  // ─── Ta maison ──────────────────────────────────────────────────────
  niveauMaison() { return this.etat.maison.niveau; }

  /** Le prochain niveau de la maison, s'il existe. */
  prochainNiveauMaison() { return NIVEAUX_MAISON[this.etat.maison.niveau + 1] ?? null; }

  etatAgrandissement(): { ok: boolean; raison?: string } {
    const n = this.prochainNiveauMaison();
    if (!n) return { ok: false, raison: 'Ta maison est déjà la plus belle du Bourg.' };
    if (!this.conditionRemplie(n.prerequis)) {
      const p = n.prerequis as { chantier: string; etape: number };
      return { ok: false, raison: `Restaure d’abord ${CHANTIER[p.chantier].nom} (étape ${p.etape})` };
    }
    if (!this.possede(n.cout)) return { ok: false, raison: 'Il manque des matériaux' };
    return { ok: true };
  }

  agrandirMaison(): boolean {
    const n = this.prochainNiveauMaison();
    if (!n || !this.etatAgrandissement().ok) return false;
    for (const [id, q] of Object.entries(n.cout)) this.retirer(id, q);
    this.etat.maison.niveau = n.niveau;
    // Les meubles qui ne tiennent plus (jamais en pratique : la pièce grandit) restent posés.
    this.bus.emit('toast', { texte: n.niveau === 1 ? 'Ta cabane est debout. Bienvenue chez toi !' : `Ta maison s’agrandit : ${n.nom.toLowerCase()} !`, icone: 'planche', type: 'rare' });
    this.bus.emit('son', 'flute_4');
    this.bus.emit('maison');
    this.gagnerXp('artisanat', 20 * n.niveau);
    this.changer();
    return true;
  }

  /** Confort de la maison : charme des meubles posés dedans, trois exemplaires au plus par meuble. */
  confort(): number {
    const compte: Record<string, number> = {};
    for (const m of this.etat.meubles) if (m.lieu === 'maison') compte[m.id] = (compte[m.id] ?? 0) + 1;
    return Object.entries(compte).reduce((s, [id, n]) => s + (MEUBLE[id]?.charme ?? 0) * Math.min(n, CHARME_MAX_EXEMPLAIRES), compte[PIERRE_DES_SONGES] && !this.pierreDehors() ? charmeDesEveils(this.etat) : 0);
  }

  palierConfort(): number {
    const c = this.confort();
    let p = -1;
    PALIERS_CONFORT.forEach((x, i) => { if (c >= x.seuil) p = i; });
    return p;
  }

  private confortAnnonce = -2;
  private annoncerConfort() {
    const p = this.palierConfort();
    if (this.confortAnnonce === -2) this.confortAnnonce = p - 1;
    if (p > this.confortAnnonce && p >= 0) {
      const x = PALIERS_CONFORT[p];
      this.bus.emit('toast', { texte: `Confort : ${x.nom} ! ${x.bonus}.`, icone: 'carnet', type: 'rare' });
    }
    this.confortAnnonce = Math.max(this.confortAnnonce, p);
  }

  choisirDecoration(id: string) {
    const d = DECORATION[id];
    if (!d || !this.etat.maison.decorations.includes(id)) return;
    if (id.startsWith('mur_')) this.etat.maison.mur = id; else this.etat.maison.sol = id;
    this.bus.emit('maison');
    this.changer();
  }

  bienRepose() { return this.etat.repose.fin > Date.now(); }

  /** Dormir dans un lit de la maison : souffle plein, et « Bien reposé » une fois par jour avec un vrai foyer. */
  dormir(): { ok: boolean; message: string } {
    const r = this.seReposer();
    const auj = jourLocal();
    if (this.palierConfort() >= 2 && this.etat.repose.jour !== auj) {
      this.etat.repose = { jour: auj, fin: Date.now() + HEURE };
      this.changer();
      return { ok: true, message: 'Tu fais une vraie sieste dans ton lit. Bien reposé : +10 % d’XP pendant une heure.' };
    }
    if (!r.ok) return r;
    return { ok: true, message: this.palierConfort() >= 2 ? 'Une petite sieste : ton souffle est au maximum. (Bien reposé : déjà pris aujourd’hui.)' : 'Une petite sieste : ton souffle est au maximum. Une maison plus douillette (confort 45) te reposerait mieux.' };
  }

  // ─── L'Échoppe de Noisette ──────────────────────────────────────────
  echoppeOuverte(comptoir: 'echoppe_achat' | 'echoppe_troc' | 'echoppe_vitrine') { return this.etat.bonus.includes(comptoir); }

  /** L'état du jour de l'Échoppe (remis à zéro à minuit, avec ses tirages du jour). */
  private jourEchoppe() {
    const e = this.etat.echoppe;
    const auj = jourLocal();
    if (e.jour !== auj) {
      const rng = aleatoire(hacher(`${this.etat.graine}:${auj}:echoppe`));
      const tirer = <T>(liste: T[], n: number) => { const l = [...liste], r: T[] = []; while (l.length && r.length < n) r.push(l.splice(Math.floor(rng.suivant() * l.length), 1)[0]); return r; };
      this.etat.echoppe = {
        jour: auj, achats: {}, rachat: 0, trocs: tirer(TROCS, TROCS.length).map((x) => x.id), vitrine: tirer(VITRINE, ECHOPPE.vitrineJour).map((x) => x.id), faits: [],
      };
    }
    return this.etat.echoppe;
  }

  /** On ne vend que ce que tu sais déjà récolter : royaume ouvert et outil suffisant pour un de ses gisements. */
  saitRecolter(id: string): boolean {
    return GISEMENTS.some((g) => (this.etat.royaumesOuverts.includes(g.royaume) || g.royaume === 'bourg') && (!g.etendu || this.etendu())
      && g.butin.some((b) => b.ressource === id) && !this.outilManquant(g));
  }

  private trocConnu(x: Troc) {
    return [...Object.keys(x.donne), ...Object.keys(x.recoit)].every((id) => id === 'eclat' || this.etat.decouvert[id]);
  }

  achatsDuJour() {
    const e = this.jourEchoppe();
    const remise = 1 - Math.min(0.5, this.bonusRelique('achat'));
    return ACHATS.filter((a) => this.saitRecolter(a.ressource)).map((a) => ({ ...a, prix: Math.max(1, Math.round(a.prix * remise)), reste: a.stock - (e.achats[a.ressource] ?? 0) }));
  }

  acheter(ressource: string): { ok: boolean; message: string } {
    if (!this.echoppeOuverte('echoppe_achat')) return { ok: false, message: 'Le comptoir n’est pas encore relevé.' };
    const a = this.achatsDuJour().find((x) => x.ressource === ressource);
    if (!a || a.reste <= 0) return { ok: false, message: 'Noisette n’en a plus aujourd’hui. Reviens demain !' };
    if (this.a('eclat') < a.prix) return { ok: false, message: `Il te faut ${a.prix} éclats.` };
    this.retirer('eclat', a.prix);
    this.ajouter(ressource, a.lot, 'autre');
    this.etat.echoppe.achats[ressource] = (this.etat.echoppe.achats[ressource] ?? 0) + 1;
    this.bus.emit('son', 'bing_1');
    this.changer();
    return { ok: true, message: `Noisette te remet ${a.lot} × ${RESSOURCE[ressource].nom}.` };
  }

  /** Éclats que rapporte une unité vendue (les poissons de l'étang ont leur propre prix). */
  prixRachat(id: string): number {
    const p = POISSON_PECHE[id];
    const base = p ? p.valeur : RACHAT_PAR_CATEGORIE[RESSOURCE[id]?.categorie ?? ''] ?? 0;
    return base * (1 + this.bonusRelique('vente'));
  }

  bourseRestante() { return ECHOPPE.bourseJour * (this.etat.bonus.includes('halle_bourse') ? 2 : 1) - this.jourEchoppe().rachat; }

  /** Vend jusqu'à `n` unités : les fractions d'éclat sont arrondies au lot de 5. */
  vendre(id: string, n: number): { ok: boolean; message: string } {
    if (!this.echoppeOuverte('echoppe_achat')) return { ok: false, message: 'Le comptoir n’est pas encore relevé.' };
    const prix = this.prixRachat(id);
    if (!prix || this.a(id) < 1) return { ok: false, message: 'Noisette ne rachète pas ça.' };
    const lot = prix >= 1 ? 1 : Math.round(1 / prix);
    const q = Math.min(n, this.a(id)) - (Math.min(n, this.a(id)) % lot);
    if (q <= 0) return { ok: false, message: `Il en faut au moins ${lot} pour un éclat.` };
    const gain = Math.min(Math.round(q * prix), this.bourseRestante());
    if (gain <= 0) return { ok: false, message: 'Noisette n’a plus d’éclats à dépenser aujourd’hui.' };
    const vendus = Math.min(q, Math.ceil(gain / prix));
    this.retirer(id, vendus);
    this.ajouter('eclat', gain, 'autre');
    this.etat.echoppe.rachat += gain;
    this.bus.emit('son', 'bing_1');
    this.changer();
    return { ok: true, message: `Vendu : ${vendus} × ${RESSOURCE[id].nom} pour ${gain} éclat${gain > 1 ? 's' : ''}.` };
  }

  trocsDuJour(): (Troc & { fait: boolean })[] {
    const e = this.jourEchoppe();
    const n = ECHOPPE.trocsJour + (this.palierConfort() >= 1 ? 1 : 0);
    // Ordre du jour fixé à minuit ; on ne montre que les trocs dont tu connais toutes les matières.
    return e.trocs.map((id) => TROCS.find((x) => x.id === id)).filter((x): x is Troc => !!x && this.trocConnu(x)).slice(0, n)
      .map((x) => ({ ...x, fait: e.faits.includes(`troc:${x.id}`) }));
  }

  troquer(id: string): { ok: boolean; message: string } {
    if (!this.echoppeOuverte('echoppe_troc')) return { ok: false, message: 'Les étagères du troc ne sont pas encore montées.' };
    const x = this.trocsDuJour().find((t) => t.id === id);
    if (!x || x.fait) return { ok: false, message: 'Ce troc est déjà fait pour aujourd’hui.' };
    if (!this.possede(x.donne)) return { ok: false, message: 'Il te manque de quoi troquer.' };
    for (const [r, q] of Object.entries(x.donne)) this.retirer(r, q);
    this.donner(x.recoit, 'autre');
    this.etat.echoppe.faits.push(`troc:${x.id}`);
    this.bus.emit('son', 'bing_1');
    this.changer();
    return { ok: true, message: 'Marché conclu !' };
  }

  vitrineDuJour() {
    const e = this.jourEchoppe();
    return e.vitrine.map((id) => {
      const v = VITRINE.find((x) => x.id === id)!;
      const deja = v.type !== 'meuble' && this.etat.maison.decorations.includes(id);
      return { ...v, deja, vendu: e.faits.includes(`vitrine:${id}`) };
    });
  }

  acheterVitrine(id: string): { ok: boolean; message: string } {
    if (!this.echoppeOuverte('echoppe_vitrine')) return { ok: false, message: 'La vitrine n’est pas encore installée.' };
    const v = this.vitrineDuJour().find((x) => x.id === id);
    if (!v || v.vendu || v.deja) return { ok: false, message: 'Déjà acheté.' };
    if (this.a('eclat') < v.prix) return { ok: false, message: `Il te faut ${v.prix} éclats.` };
    this.retirer('eclat', v.prix);
    if (v.type === 'meuble') this.ajouter(id, 1, 'autre');
    else this.etat.maison.decorations.push(id);
    this.etat.echoppe.faits.push(`vitrine:${id}`);
    this.bus.emit('son', 'bing_1');
    this.changer();
    const nom = v.type === 'meuble' ? RESSOURCE[id].nom : DECORATION[id].nom;
    return { ok: true, message: v.type === 'meuble' ? `${nom} rejoint ton sac.` : `${nom} : à choisir dans les plans de ta maison.` };
  }

  // ─── L'étang et la pêche ────────────────────────────────────────────
  pecheOuverte() { return this.etat.bonus.includes('etang'); }

  amelioration(id: AmeliorationId) { return this.etat.peche.ameliorations[id] ?? 0; }

  /** Profondeur atteinte (m) : canne, ligne, ponton. */
  profondeurMax() {
    const canne = LIGNE_PAR_CANNE[Math.min(LIGNE_PAR_CANNE.length - 1, this.palierOutil('peche'))];
    return Math.min(PROFONDEUR_MAX, canne + this.amelioration('ligne') * 10 + (this.etat.bonus.includes('ponton') ? 10 : 0));
  }

  capacitePeche() { return 2 + this.amelioration('moulinet'); }

  /** Multiplicateur des belles prises : appât, maîtrise de la pêche, confort 70. */
  chanceBelles() {
    return (1 + this.amelioration('appat') * 0.25) * this.maitrise('peche').rares * (this.palierConfort() >= 3 ? 1.1 : 1) * (1 + this.bonusRelique('belles')) * (1 + 0.08 * this.talent('p_belles') + 0.1 * this.talent('p_rare'));
  }

  etatAmelioration(id: AmeliorationId): { ok: boolean; cout: Record<string, number> | null; raison?: string } {
    const a = AMELIORATIONS.find((x) => x.id === id)!;
    const cout = a.couts[this.amelioration(id)] ?? null;
    if (!cout) return { ok: false, cout: null, raison: 'Au maximum' };
    if (!this.possede(cout)) return { ok: false, cout, raison: 'Il manque de quoi payer Papy' };
    return { ok: true, cout };
  }

  ameliorer(id: AmeliorationId): boolean {
    const e = this.etatAmelioration(id);
    if (!e.ok || !e.cout) return false;
    for (const [r, q] of Object.entries(e.cout)) this.retirer(r, q);
    this.etat.peche.ameliorations[id] = this.amelioration(id) + 1;
    this.bus.emit('son', 'metalClick');
    this.changer();
    return true;
  }

  /** Fin d'une remontée : les prises vont dans le sac (le coffret donne ses éclats), avec l'XP de pêche. */
  rentrerPrises(ids: string[]): { id: string; n: number }[] {
    const gains: Record<string, number> = {};
    let xp = 0;
    for (const id of ids) {
      const p = POISSON_PECHE[id];
      if (!p) continue;
      // Maîtrise : une prise double de temps en temps (sauf les trouvailles uniques) ; le ponton du Port ajoute 10 % en mer.
      const bonus = p.eau === 'mer' && this.etat.bonus.includes('peche_double') ? 0.1 : 0;
      const n = !p.eclats && Math.random() < this.maitrise('peche').double + bonus + 0.02 * this.talent('p_double') ? 2 : 1;
      if (this.talent('p_tresor') && Math.random() < 0.05) gains.eclat = (gains.eclat ?? 0) + 1;
      gains[id] = (gains[id] ?? 0) + n;
      if (p.eclats) gains.eclat = (gains.eclat ?? 0) + p.eclats;
      this.etat.peche.prises[id] = (this.etat.peche.prises[id] ?? 0) + n;
      xp += p.xp;
    }
    this.etat.peche.sorties++;
    this.secrets.retourDePeche(ids.length);
    this.donner(gains, 'recolte');
    if (xp) this.gagnerXp('peche', xp);
    this.changer();
    return Object.entries(gains).map(([id, n]) => ({ id, n }));
  }

  especesPechees(eau: EauId = 'etang') { return EAUX[eau].poissons.filter((p) => this.etat.peche.prises[p.id]).length; }

  /** Récompenses déjà reçues dans une eau (celles de Papy gardent leur ancien compteur). */
  paliersPeche(eau: EauId): number { return eau === 'etang' ? this.etat.peche.recompenses : this.etat.peche.paliers?.[eau] ?? 0; }

  /** On pêche dans la glace et en mer dès qu'on a une canne (l'étang attend d'être curé). */
  peutPecher(eau: EauId): boolean { return this.palierOutil('peche') > 0 && (eau !== 'etang' || this.pecheOuverte()); }

  /** Récompense suivante de Papy Nénuphar, prête ou non. */
  recompensePecheur(eau: EauId = 'etang') {
    const r = EAUX[eau].recompenses[this.paliersPeche(eau)];
    return r ? { ...r, prete: this.especesPechees(eau) >= r.especes } : null;
  }

  reclamerPecheur(eau: EauId = 'etang'): string | null {
    const r = this.recompensePecheur(eau);
    if (!r || !r.prete) return null;
    if (eau === 'etang') this.etat.peche.recompenses++;
    else this.etat.peche.paliers = { ...this.etat.peche.paliers, [eau]: this.paliersPeche(eau) + 1 };
    this.donner(r.objets, 'autre');
    this.bus.emit('son', 'flute_4');
    this.changer();
    return r.mot;
  }

  /** Panneau des avis : une fois par jour, une quête du jour pas encore faite est remplacée par une autre. */
  changerQueteDuJour(): { ok: boolean; message: string } {
    const j = this.etat.journee;
    if (j.avis) return { ok: false, message: 'Le panneau a déjà servi aujourd’hui. Reviens demain !' };
    const q = j.quetes.find((x) => !x.reclamee && x.progres < x.cible);
    if (!q) return { ok: false, message: 'Toutes tes quêtes du jour sont déjà faites.' };
    const memes = (a: ModeleQuete, b: ModeleQuete) => JSON.stringify(a) === JSON.stringify(b);
    const possibles = MODELES_JOURNALIERS.filter((m) => this.faisable(m) && !j.quetes.some((x) => memes(x.modele, m)));
    if (!possibles.length) return { ok: false, message: 'Aucune autre demande pour l’instant.' };
    const m = possibles[Math.floor(Math.random() * possibles.length)];
    q.modele = m;
    q.cible = this.cibleQuete(m);
    q.titre = this.titreQuete(m, q.cible);
    q.progres = 0;
    j.avis = true;
    this.bus.emit('son', 'bookFlip1');
    this.changer();
    return { ok: true, message: `Nouvelle quête du jour : ${q.titre}.` };
  }

  // ─── Les Songes (roguelite) ─────────────────────────────────────────
  equiper(id: string) {
    const e = EQUIPEMENTS[id];
    if (!e || this.a(id) < 1) return;
    const s = this.etat.songes;
    // Chaque bâton garde sa suite : on la range en le quittant, on la reprend en le rééquipant.
    if (e.emplacement === 'baton') s.suites[this.equipe('baton') ?? 'branche'] = [...this.suiteRunes()];
    s.equipe[e.emplacement] = s.equipe[e.emplacement] === id ? null : id;
    if (e.emplacement === 'baton') s.runes = [...(s.suites[this.equipe('baton') ?? 'branche'] ?? [])];
    // Le bâton ou le grimoire change : les runes offertes prennent les cases libres, il n'y a plus qu'à les ranger.
    if (e.emplacement === 'baton' || e.emplacement === 'grimoire') this.poserOffertes();
    this.bus.emit('son', 'cloth1');
    this.changer();
  }

  /** Bâtons runiques qu'on possède (la Branche de rêve est toujours là). */
  batonsPossedes(): string[] { return Object.keys(BATONS).filter((id) => this.a(id) > 0); }

  equipe(emplacement: Emplacement): string | null {
    const id = this.etat.songes.equipe[emplacement];
    return id && this.a(id) > 0 ? id : null;
  }

  // ─── Bâton runique (v1.0) ───────────────────────────────────────────
  /** Caractéristiques du bâton équipé (la Branche de rêve sans bâton). */
  statsBaton(): StatsBaton {
    return this.statsDuBaton(this.equipe('baton'));
  }
  /** Un bâton avec ses améliorations, et les pages du grimoire équipé en plus. */
  statsDuBaton(id: string | null): StatsBaton {
    return batonAmeliore((id && BATONS[id]) || BATON_DE_BASE, this.niveauxBaton(id), this.pagesGrimoire().length);
  }

  // ─── Améliorer son bâton (v1.8, src/data/batons.ts) ──────────────────
  niveauxBaton(id = this.equipe('baton')) { return this.etat.songes.batons[id ?? 'branche'] ?? {}; }
  etatAmeliorationBaton(quoi: AmeliorationBaton): { niveau: number; cout: Record<string, number> | null; ok: boolean; raison?: string } {
    const a = AMELIORATION_BATON[quoi], n = this.niveauxBaton(), niveau = n[quoi] ?? 0;
    if (niveau >= a.max) return { niveau, cout: null, ok: false, raison: 'Au plus haut' };
    const cout = a.cout(niveau);
    if (quoi === 'eveil' && niveauxTravailles(n) < NIVEAUX_POUR_EVEIL) return { niveau, cout, ok: false, raison: `Il faut ${NIVEAUX_POUR_EVEIL} niveaux dans le reste (${niveauxTravailles(n)} pour l’instant)` };
    return { niveau, cout, ok: this.possede(cout), raison: 'Il manque des matières des Songes' };
  }
  ameliorerBaton(quoi: AmeliorationBaton): boolean {
    const e = this.etatAmeliorationBaton(quoi);
    if (!e.ok || !e.cout) return false;
    for (const [r, n] of Object.entries(e.cout)) this.retirer(r, n);
    this.etat.songes.batons[this.equipe('baton') ?? 'branche'] = { ...this.niveauxBaton(), [quoi]: e.niveau + 1 };
    this.bus.emit('son', quoi === 'eveil' ? 'flute_4' : 'bing_1');
    this.changer();
    return true;
  }

  // ─── Le grimoire et ses pages (v1.8) ─────────────────────────────────
  /** Pages du grimoire équipé : la rune que chacune offre (null : page blanche). */
  pagesGrimoire(): (string | null)[] {
    const id = this.equipe('grimoire');
    const origine = id ? EQUIPEMENTS[id]?.rune : undefined;
    if (!id || !origine) return [];
    const pages = this.etat.songes.pages[id] ?? [null];
    return pages.map((r, k) => (r && runeDe(r) ? runeEcrite(r) : k === 0 ? origine : null));
  }
  /** Runes offertes par le grimoire : elles se rangent dans le bâton, mais ne se vendent pas et ne se fondent pas. */
  offertes(id: string) { return this.pagesGrimoire().filter((x) => x === id).length; }
  private poserOffertes() {
    const suite = this.suiteRunes();
    for (const id of new Set(this.pagesGrimoire())) {
      if (!id) continue;
      for (let n = suite.filter((x) => x === id).length; n < this.offertes(id); n++) {
        const libre = suite.indexOf(null);
        if (libre >= 0) suite[libre] = id;
      }
    }
    this.etat.songes.runes = suite;
  }
  /** Réécrit une page avec une rune libre du sac (elle y gagne un rang), ou rend la page à son état d'origine (rune : null). */
  ecrirePage(k: number, rune: string | null): boolean {
    const id = this.equipe('grimoire');
    const avant = this.pagesGrimoire();
    if (!id || k < 0 || k >= avant.length) return false;
    if (rune && (!runeDe(rune) || this.runesLibres(rune) < 1)) return false;
    const suite = this.suiteRunes();
    const pages = [...(this.etat.songes.pages[id] ?? [null])];
    // La rune qui y était écrite retourne dans le sac.
    if (pages[k]) this.etat.inventaire[pages[k]!] = this.a(pages[k]!) + 1;
    if (rune) this.retirer(rune, 1);
    pages[k] = rune;
    this.etat.songes.pages[id] = pages;
    // Dans le bâton, la nouvelle rune prend la place de l'ancienne.
    const place = avant[k] ? suite.lastIndexOf(avant[k]) : suite.indexOf(null);
    const neuve = this.pagesGrimoire()[k];
    if (place >= 0) suite[place] = neuve;
    this.etat.songes.runes = suite;
    this.poserOffertes();
    this.bus.emit('son', 'bookFlip1');
    this.changer();
    return true;
  }
  coutPage(): Record<string, number> | null {
    const n = this.pagesGrimoire().length;
    return n && n < PAGES_MAX ? COUT_PAGE[n - 1] : null;
  }
  ajouterPage(): boolean {
    const id = this.equipe('grimoire'), cout = this.coutPage();
    if (!id || !cout || !this.possede(cout)) return false;
    for (const [r, n] of Object.entries(cout)) this.retirer(r, n);
    this.etat.songes.pages[id] = [...(this.etat.songes.pages[id] ?? [null]), null];
    this.bus.emit('son', 'bookFlip1');
    this.changer();
    return true;
  }

  /** La suite de runes du grimoire, à la taille du bâton, sans rune qu'on ne possède plus. */
  suiteRunes(): (string | null)[] {
    const n = this.statsBaton().emplacements;
    const brute = this.etat.songes.runes;
    const comptes: Record<string, number> = {};
    const suite: (string | null)[] = [];
    for (let k = 0; k < n; k++) {
      const id = brute[k] ?? null;
      if (id && runeDe(id) && (comptes[id] ?? 0) < this.a(id) + this.offertes(id)) { comptes[id] = (comptes[id] ?? 0) + 1; suite.push(id); }
      else suite.push(null);
    }
    return suite;
  }

  /** Exemplaires d'une rune encore libres (pas déjà dans le bâton). */
  runesLibres(id: string) { return this.a(id) - Math.max(0, this.suiteRunes().filter((x) => x === id).length - this.offertes(id)); }
  /** Exemplaires qu'on peut encore poser dans le bâton : les libres, et ceux que le grimoire offre. */
  runesPosables(id: string) { return this.a(id) + this.offertes(id) - this.suiteRunes().filter((x) => x === id).length; }

  batonArme() { return this.suiteRunes().some((id) => runeDe(id)?.type === 'sort'); }

  /** Pose une rune de la réserve (dans la case donnée, sinon la première libre). Celle qui était là retourne dans la réserve. */
  placerRune(id: string, emplacement?: number) {
    if (!runeDe(id) || this.runesPosables(id) < 1) return false;
    const suite = this.suiteRunes();
    const k = emplacement ?? suite.indexOf(null);
    if (k < 0 || k >= suite.length) return false;
    suite[k] = id;
    this.etat.songes.runes = suite;
    this.changer();
    return true;
  }

  /** Ce qu'on peut poser dans le bâton : le sac et les runes offertes par le grimoire. */
  reservePosable(): { id: string; n: number }[] {
    return tousLesIdsRunes().filter((id) => this.a(id) + this.offertes(id) > 0).map((id) => ({ id, n: this.runesPosables(id) })).filter((x) => x.n > 0);
  }

  /** Toutes les runes possédées (rangs compris), avec ce qui en reste hors du bâton. */
  reserveRunes(): { id: string; n: number; libres: number }[] {
    return tousLesIdsRunes().filter((id) => this.a(id) > 0).map((id) => ({ id, n: this.a(id), libres: this.runesLibres(id) }));
  }

  /** Suites enregistrées : on garde la suite du bâton, on la remet plus tard (avec les runes qu'on a encore). */
  enregistrerSuite(k: number, nom?: string) {
    const s = this.etat.songes;
    while (s.presets.length < 4) s.presets.push(null);
    if (k < 0 || k >= 4) return;
    const suite = this.suiteRunes();
    if (!suite.some(Boolean)) { s.presets[k] = null; this.changer(); return; }
    const premier = suite.map((id) => runeDe(id)).find((r) => r?.type === 'sort');
    s.presets[k] = { nom: nom || `${this.statsBaton().nom}${premier ? ` · ${premier.nom}` : ''}`, suite };
    this.bus.emit('toast', { texte: `Suite enregistrée : ${s.presets[k]!.nom}`, icone: 'rune_etincelle', type: 'info' });
    this.changer();
  }
  chargerSuite(k: number): number {
    const p = this.etat.songes.presets[k];
    if (!p) return 0;
    const n = this.statsBaton().emplacements;
    const comptes: Record<string, number> = {};
    const suite: (string | null)[] = [];
    let manque = 0;
    for (let i = 0; i < n; i++) {
      const id = p.suite[i] ?? null;
      if (id && (comptes[id] ?? 0) < this.a(id) + this.offertes(id)) { comptes[id] = (comptes[id] ?? 0) + 1; suite.push(id); }
      else { if (id) manque++; suite.push(null); }
    }
    manque += p.suite.slice(n).filter(Boolean).length;
    this.etat.songes.runes = suite;
    if (manque) this.bus.emit('toast', { texte: `${manque} rune${manque > 1 ? 's' : ''} de cette suite ne ${manque > 1 ? 'sont' : 'est'} plus là (ou le bâton est trop court).`, icone: 'rune_etincelle', type: 'info' });
    this.changer();
    return manque;
  }

  /**
   * Où en est une rune : combien on en a (tous rangs), si on sait la graver, et sinon pourquoi.
   * `source` : « recette » (gravure), « barnabe » (rareté du marchand).
   */
  etatRune(base: string): { possedees: number; rangs: number[]; recette: Recette | null; ok: boolean; raison: string; source: 'recette' | 'barnabe' } {
    const r = RUNE[base];
    const rangs = Array.from({ length: RANG_MAX }, (_, k) => this.a(idRang(base, k + 1)));
    const possedees = rangs.reduce((a, b) => a + b, 0);
    const recette = RECETTES.find((x) => x.produit === base) ?? null;
    if (!recette || r.exclusive) {
      const ici = this.pnjPresent(PNJ_RUNIER);
      return { possedees, rangs, recette: null, ok: false, source: 'barnabe', raison: ici ? 'Vendue par Barnabé, le marchand de runes' : 'Une rareté de Barnabé, le marchand de runes (il arrive après ton premier songe)' };
    }
    const e = this.etatRecette(recette);
    return { possedees, rangs, recette, ok: e.ok, source: 'recette', raison: e.ok ? 'Tu peux la graver' : e.raison ?? '' };
  }

  /** Runes dont on connaît la recette (station restaurée et niveau d'Arcanes atteint). */
  runesConnues(): string[] {
    return RUNES.filter((r) => {
      const rc = RECETTES.find((x) => x.produit === r.id);
      return rc && !r.exclusive && this.etat.stations.includes(rc.station) && this.etat.metiers[rc.metier].niveau >= rc.niveau;
    }).map((r) => r.id);
  }

  // ─── Barnabé, le marchand de runes (v1.2) ───────────────────────────
  etalRunier(): { id: string; prix: Record<string, number>; rarete: boolean }[] {
    const etal = etalDuJour(jourLocal(), this.runesConnues());
    return [
      ...RARETES.map((id) => ({ id, prix: prixRune(id), rarete: true })),
      ...etal.map((id) => ({ id, prix: prixRune(id, REMISE_ETAL), rarete: false })),
    ];
  }
  acheterRune(id: string): boolean {
    const offre = this.etalRunier().find((o) => o.id === id);
    if (!offre || !this.possede(offre.prix)) return false;
    for (const [r, n] of Object.entries(offre.prix)) this.retirer(r, n);
    this.ajouter(id, 1, 'autre');
    this.bus.emit('toast', { texte: `Barnabé te vend : ${runeDe(id)!.nom}`, icone: id, type: 'rare' });
    this.bus.emit('son', 'handleCoins');
    this.changer();
    return true;
  }
  /** Revendre une rune libre (pas dans le bâton). */
  vendreRune(id: string): boolean {
    if (!runeDe(id) || this.runesLibres(id) < 1) return false;
    this.retirer(id, 1);
    this.donner(rachatRune(id), 'autre');
    this.bus.emit('son', 'handleCoins');
    this.changer();
    return true;
  }
  /** Fondre trois runes pareilles en une rune d'un rang plus haut (v1.8 : à l'atelier aussi, celles du bâton comptent). */
  peutFondre(id: string): { ok: boolean; raison?: string; cout?: Record<string, number> } {
    const cout = coutFusion(id);
    if (!cout) return { ok: false, raison: 'Rang le plus haut' };
    if (this.a(id) < RUNES_PAR_FUSION) return { ok: false, raison: `Il en faut ${RUNES_PAR_FUSION} pareilles`, cout };
    if (!this.possede(cout)) return { ok: false, raison: 'Il manque des éclats ou de la poussière', cout };
    return { ok: true, cout };
  }
  fondreRunes(id: string): string | null {
    const p = this.peutFondre(id);
    if (!p.ok) return null;
    const produit = produitFusion(id);
    // Les runes libres d'abord ; s'il en faut du bâton, la nouvelle prend la place de la première.
    const suite = this.suiteRunes();
    let prises = Math.max(0, RUNES_PAR_FUSION - this.runesLibres(id)), posee = false;
    for (let k = 0; k < suite.length && prises > 0; k++) {
      if (suite[k] !== id) continue;
      suite[k] = posee ? null : produit;
      posee = true;
      prises--;
    }
    this.retirer(id, RUNES_PAR_FUSION);
    for (const [r, n] of Object.entries(p.cout!)) this.retirer(r, n);
    this.ajouter(produit, 1, 'fabrication');
    this.etat.songes.runes = suite;
    this.etat.stats.fabriques[`fusion:${baseRune(id)}`] = (this.etat.stats.fabriques[`fusion:${baseRune(id)}`] ?? 0) + 1;
    this.bus.emit('toast', { texte: `Trois runes n’en font plus qu’une : ${runeDe(produit)!.nom} !`, icone: produit, type: 'rare' });
    this.bus.emit('son', 'flute_4');
    this.changer();
    return produit;
  }
  /** Rang le plus haut atteint pour une rune (pour l'affichage). */
  rangMaxRune(base: string) { return Array.from({ length: RANG_MAX }, (_, k) => RANG_MAX - k).find((k) => this.a(idRang(base, k)) > 0) ?? 0; }

  retirerRune(emplacement: number) {
    const suite = this.suiteRunes();
    if (!suite[emplacement]) return;
    suite[emplacement] = null;
    this.etat.songes.runes = suite;
    this.changer();
  }

  echangerRunes(a: number, b: number) {
    const suite = this.suiteRunes();
    if (a < 0 || b < 0 || a >= suite.length || b >= suite.length) return;
    [suite[a], suite[b]] = [suite[b], suite[a]];
    this.etat.songes.runes = suite;
    this.changer();
  }

  viderBaton() { this.etat.songes.runes = []; this.changer(); }

  /** Veille d'un songe : la plus haute permise est celle d'après la meilleure victoire (10 au plus). */
  veilleMaxPermise(id: SongeId) {
    const rec = this.etat.songes.parSonge[id];
    if (!rec?.victoires || id === ABYSSE.SONGE_SANS_FOND) return 0;
    return Math.min(10, (rec.veilleMax ?? 0) + 1);
  }
  veilleSonge(id: SongeId) { return Math.min(this.etat.songes.veille[id] ?? 0, this.veilleMaxPermise(id)); }
  choisirVeille(id: SongeId, v: number) {
    this.etat.songes.veille[id] = Math.max(0, Math.min(this.veilleMaxPermise(id), v));
    this.changer();
  }

  /** Songes ouverts : le Jardin dès que la Pierre des songes est posée, puis ceux qu'on y a éveillés. */
  songesOuverts(): SongeId[] {
    if (!this.etat.meubles.some((m) => m.id === PIERRE_DES_SONGES)) return [];
    return SONGES.filter((s) => s.pierre === PIERRE_DES_SONGES || this.etat.songes.pierres.includes(s.id)).map((s) => s.id);
  }

  // ─── La Constellation ───────────────────────────────────────────────
  lunettePosee() { return this.etat.meubles.some((m) => m.id === 'lunette_songes'); }
  anneauVisible(a: Anneau) { const o = ANNEAUX[a].objet; return !o || this.a(o) > 0; }
  etoileAllumee(id: string) { return id === 'origine' || this.etat.songes.constellation.includes(id); }
  /** L'Observatoire restauré aide à lire le ciel : les étoiles coûtent 15 % de poussière en moins. */
  remiseCiel() { return Math.min(0.5, (this.chantier('observatoire').etape >= 1 ? 0.15 : 0) + this.bonusRelique('ciel')); }

  /** Rang d'une étoile : 0 éteinte, 1 allumée, 2 ou 3 renforcée. */
  rangEtoile(id: string) { return this.etoileAllumee(id) ? this.etat.songes.rangs[id] ?? 1 : 0; }
  /** Les Voies suivies en ce moment. */
  voiesSuivies() { return VOIES.filter((v) => this.etat.songes.constellation.some((id) => ETOILE[id]?.voie === v.id)); }
  songesVaincus() { return SONGES.filter((s) => s.id !== ABYSSE.SONGE_SANS_FOND && (this.etat.songes.parSonge[s.id]?.victoires ?? 0) > 0).length; }
  /** Combien de Voies on peut suivre à la fois. */
  placesVoie() { return 1 + SONGES_POUR_VOIE.filter((n) => this.songesVaincus() >= n).length + (this.etat.abysse.eveils > 0 ? 1 : 0); }

  /** Prix du prochain rang d'une étoile (l'allumer, puis la renforcer). */
  prixEtoile(id: string): Record<string, number> {
    const s = this.etat.songes, rang = this.rangEtoile(id) + 1;
    // Une étoile d'avant la v1.8 a déjà été payée : elle se rallume pour rien.
    if (rang === 1 && s.acquises.includes(id)) return {};
    const c = coutEtoile(ETOILE[id], Math.min(rang, rangMax(ETOILE[id])));
    if (c.poussiere_songe) c.poussiere_songe = Math.max(1, Math.round(c.poussiere_songe * (1 - this.remiseCiel())));
    return c;
  }

  etatEtoile(id: string): EtatEtoile {
    const e = ETOILE[id];
    if (!e) return 'cache';
    if (this.etoileAllumee(id)) return 'allumee';
    if (!this.anneauVisible(e.anneau)) return 'cache';
    if (!VOISINS[id]?.some((v) => this.etoileAllumee(v))) return 'loin';
    if (e.voie) {
      const suivies = this.voiesSuivies();
      if (!suivies.some((v) => v.id === e.voie) && suivies.length >= this.placesVoie()) return 'verrou';
    }
    return this.possede(this.prixEtoile(id)) ? 'possible' : 'trop_cher';
  }

  /** Une étoile allumée peut-elle encore être renforcée ? null au rang le plus haut (ou si elle est éteinte). */
  etatRenfort(id: string): 'possible' | 'trop_cher' | null {
    const e = ETOILE[id];
    if (!e || e.type === 'origine' || !this.etoileAllumee(id) || this.rangEtoile(id) >= rangMax(e)) return null;
    return this.possede(this.prixEtoile(id)) ? 'possible' : 'trop_cher';
  }

  private payerEtoile(id: string) {
    const s = this.etat.songes, voie = ETOILE[id].voie;
    for (const [r, n] of Object.entries(this.prixEtoile(id))) {
      this.retirer(r, n);
      s.depense[r] = (s.depense[r] ?? 0) + n;
      if (voie) { const d = s.depenseVoies[voie] ??= {}; d[r] = (d[r] ?? 0) + n; }
    }
  }

  renforcerEtoile(id: string): boolean {
    if (this.etatRenfort(id) !== 'possible') return false;
    this.payerEtoile(id);
    this.etat.songes.rangs[id] = this.rangEtoile(id) + 1;
    this.bus.emit('son', 'bing_1');
    this.changer();
    return true;
  }

  /** Quitte une Voie : ses étoiles s'éteignent et tout ce qu'elles ont coûté est rendu. */
  quitterVoie(voie: string) {
    const s = this.etat.songes;
    const siennes = s.constellation.filter((id) => ETOILE[id]?.voie === voie);
    if (!siennes.length) return;
    for (const [r, n] of Object.entries(s.depenseVoies[voie] ?? {})) {
      this.etat.inventaire[r] = this.a(r) + n;
      s.depense[r] = Math.max(0, (s.depense[r] ?? 0) - n);
    }
    delete s.depenseVoies[voie];
    for (const id of siennes) delete s.rangs[id];
    s.constellation = s.constellation.filter((id) => !siennes.includes(id));
    this.bus.emit('son', 'flute_2');
    this.changer();
  }

  allumerEtoile(id: string): boolean {
    if (this.etatEtoile(id) !== 'possible') return false;
    const s = this.etat.songes;
    this.payerEtoile(id);
    s.constellation.push(id);
    const e = ETOILE[id];
    if (e.type !== 'mineure') this.bus.emit('toast', { texte: `${e.type === 'cle' ? 'Étoile-clé' : 'Étoile'} allumée : ${e.nom}`, icone: 'poussiere_songe', type: 'rare' });
    this.bus.emit('son', e.type === 'mineure' ? 'blup_2' : 'flute_4');
    this.changer();
    return true;
  }

  /** Éteint tout le ciel et rend exactement ce qu'il a coûté. Les étoiles d'avant la v1.8 se rallument gratuitement. */
  eteindreCiel() {
    const s = this.etat.songes;
    if (!s.constellation.length) return;
    for (const [r, n] of Object.entries(s.depense)) if (n > 0) this.etat.inventaire[r] = this.a(r) + n;
    s.constellation = [];
    s.depense = {}; s.rangs = {}; s.depenseVoies = {};
    this.bus.emit('toast', { texte: `Le ciel s’éteint doucement. Tout ce qu’il avait coûté t’est rendu${s.acquises.length ? ', et tes anciennes étoiles se rallument gratuitement' : ''}.`, icone: 'poussiere_songe', type: 'info' });
    this.bus.emit('son', 'flute_2');
    this.changer();
  }

  profilSonge(): ProfilSonge {
    const p: ProfilSonge = {
      pv: 60, pvPct: 0, vitesse: 0, degats: 0, recharge: 0, regen: 0, protection: 0, projectiles: 0, choix: 3, relances: 0, aimant: 0,
      poussiere: this.palierCharme() >= 3 ? 20 : 0, moisson: false, emplacements: 0, passifsMax: PASSIFS_MAX, xp: 0,
      perce: 0, zone: 0, critique: 0, esquive: 0, epines: 0, chance: 0, soin: 0, niveauDepart: 0, elements: {}, runesDepart: [],
      egide: false, secondeChance: false,
      mana: 6 * this.talent('r_mana') + 3 * this.niveauAptitude('concentration'), rythme: 4 * this.talent('r_rythme'), pouvoirs: {},
      resonance: this.talent('r_resonance') ? 0.12 : 0, course: this.niveauAptitude('course'),
    };
    p.pv += 6 * this.talent('r_corps') + 3 * this.niveauAptitude('vitalite');
    for (const emp of EMPLACEMENTS) {
      const id = this.equipe(emp);
      const e = id ? EQUIPEMENTS[id] : null;
      if (!e) continue;
      for (const k of EFFETS_EQUIPEMENT) p[k] += e[k] ?? 0;
      for (const [el, v] of Object.entries(e.elements ?? {}) as [Element, number][]) p.elements[el] = (p.elements[el] ?? 0) + v;
      if (e.secondeChance) p.secondeChance = true;
    }
    const ajouter = (f: EffetEtoile) => {
      for (const k of EFFETS_CHIFFRES) p[k] += f[k] ?? 0;
      for (const [el, v] of Object.entries(f.elements ?? {}) as [Element, number][]) p.elements[el] = (p.elements[el] ?? 0) + v;
      if (f.egide) p.egide = true;
      if (f.secondeChance) p.secondeChance = true;
      if (f.moisson) p.moisson = true;
      for (const [k, v] of Object.entries(f.pouvoirs ?? {}) as [PouvoirId, number][]) p.pouvoirs[k] = (p.pouvoirs[k] ?? 0) + v;
    };
    for (const id of this.etat.songes.constellation) if (ETOILE[id]) ajouter(effetAuRang(ETOILE[id], this.rangEtoile(id)));
    // L'autel de cristal, le linge propre et la Lanterne onirique (src/jeu/decors.ts).
    for (const [k, v] of Object.entries(this.decors.effetsNuit()) as [keyof EffetNuit, number][]) p[k] += v;
    // Les rangs donnent des demi-points : on garde deux décimales.
    for (const k of EFFETS_CHIFFRES) p[k] = Math.round(p[k] * 100) / 100;
    // La Voie du vent apprend l'Élan à qui ne l'a pas encore.
    if (p.pouvoirs.elanDegats) p.course = Math.max(p.course, NIVEAU_ELAN);
    p.pv = Math.max(10, Math.round(p.pv * (1 + p.pvPct / 100)));
    p.choix = Math.max(1, p.choix);
    p.protection = Math.min(60 + (p.pouvoirs.protectionMax ?? 0), p.protection);
    p.esquive = Math.min(45 + (p.pouvoirs.esquiveMax ?? 0), p.esquive);
    // Un bâton sans rune de sort : l'Étincelle vient d'elle-même, le temps de la nuit.
    if (!this.batonArme()) p.runesDepart.unshift('rune_etincelle');
    return p;
  }

  /** Fin d'un songe : on garde tout ce qui a été ramassé, avec un bonus au temps tenu et à la victoire. */
  terminerSonge(r: ResultatSonge): { gains: Record<string, number>; savoirs: string[]; xp: number; abysse?: BilanAbysse } {
    const s = this.etat.songes;
    const prof = this.profilSonge();
    const songe = SONGE[r.songe];
    const base = (r.butin.poussiere_songe ?? 0) + Math.round((Math.floor(r.temps / 60) * POUSSIERE_PAR_MINUTE + (r.victoire ? POUSSIERE_VICTOIRE : 0)) * songe.butin);
    const gains: Record<string, number> = { ...r.butin, poussiere_songe: Math.round(base * (1 + prof.poussiere / 100 + this.maitrise('arcanes').poussiere + 0.05 * this.talent('r_poussiere'))) };
    const abysse = r.songe === ABYSSE.SONGE_SANS_FOND && r.profondeur ? this.terminerAbysse(r) : undefined;
    if (abysse) {
      const m = this.bonusAbysse().butin;
      for (const k of ['poussiere_songe', 'larme_ombre', 'eclat_runique']) if (gains[k]) gains[k] = Math.round(gains[k] * m);
    }
    for (const k of Object.keys(gains)) if (!gains[k]) delete gains[k];
    this.donner(gains, 'autre');
    s.stats.songes++;
    s.stats.ombres += r.ombres;
    s.stats.majeures += r.majeures;
    this.succes.songeFini(r);
    if (r.victoire) s.stats.victoires++;
    s.stats.meilleurTemps = Math.max(s.stats.meilleurTemps, Math.floor(r.temps));
    s.stats.meilleurNiveau = Math.max(s.stats.meilleurNiveau, r.niveau);
    const rec = s.parSonge[r.songe] ??= { tentatives: 0, victoires: 0, meilleurTemps: 0, meilleurNiveau: 0 };
    rec.tentatives++;
    if (r.victoire) rec.victoires++;
    rec.meilleurTemps = Math.max(rec.meilleurTemps, Math.floor(r.temps));
    rec.meilleurNiveau = Math.max(rec.meilleurNiveau, r.niveau);
    if (r.victoire) rec.veilleMax = Math.max(rec.veilleMax ?? 0, r.veille ?? 0);
    if (r.victoire) this.secrets.songeGagne();
    this.decors.nuitFinie();
    const xp = Math.floor(r.ombres / OMBRES_PAR_XP_ARCANES);
    if (xp) this.gagnerXp('arcanes', xp);
    this.progresser('songe', '', r.ombres);
    const nouveaux: string[] = [];
    for (const sv of SAVOIRS) {
      if (s.savoirs[sv.id]) continue;
      const c = sv.condition;
      const ok = c.type === 'songes' ? s.stats.songes >= c.n
        : c.type === 'temps' ? r.temps >= c.s
        : c.type === 'niveau' ? r.niveau >= c.n
        : c.type === 'ombres' ? s.stats.ombres >= c.n
        : c.type === 'majeure' ? s.stats.majeures > 0
        : c.type === 'boss' ? r.victoire && r.songe === c.songe
        : c.type === 'sorts' ? r.sortsMax >= c.n
        : r.intactMax >= c.s;
      if (!ok) continue;
      s.savoirs[sv.id] = Date.now();
      nouveaux.push(sv.id);
      this.bus.emit('toast', { texte: `Savoir des Songes : « ${sv.titre} »`, icone: 'codex', type: 'rare' });
    }
    this.changer();
    this.sauvegarder();
    return { gains, savoirs: nouveaux, xp, abysse };
  }

  // ─── Le Songe sans fond (après-jeu incrémental) ───────────────────────
  niveauAbysse(id: ABYSSE.AmeliorationId) { return this.etat.abysse.niveaux[id] ?? 0; }
  /** Prix du prochain niveau, ou null au plafond. */
  coutAbysse(id: ABYSSE.AmeliorationId): number | null {
    const a = ABYSSE.AMELIORATION[id];
    const n = this.niveauAbysse(id);
    return a.max !== undefined && n >= a.max ? null : ABYSSE.coutAmelioration(a, n);
  }
  /** Achète un niveau (ou autant que possible). Renvoie le nombre de niveaux achetés. */
  acheterAbysse(id: ABYSSE.AmeliorationId, tout = false) {
    const ab = this.etat.abysse;
    let achats = 0;
    for (let k = 0; k < (tout ? 1000 : 1); k++) {
      const c = this.coutAbysse(id);
      if (c === null || ab.echos < c) break;
      ab.echos -= c;
      ab.niveaux[id] = this.niveauAbysse(id) + 1;
      achats++;
    }
    if (achats) { this.bus.emit('son', 'bing_1'); this.changer(); }
    return achats;
  }
  niveauRuneAbysse(id: string) { return this.etat.abysse.runes[id] ?? 0; }
  coutRuneAbysse(id: string) { return ABYSSE.coutElevation(id, this.niveauRuneAbysse(id)); }
  /** Élève une rune qu'on possède : un sort frappe plus fort, une autre rune coûte moins de mana. */
  eleverRune(id: string, tout = false) {
    if (!RUNE[id] || this.a(id) < 1) return 0;
    const ab = this.etat.abysse;
    let n = 0;
    for (let k = 0; k < (tout ? 1000 : 1); k++) {
      const c = this.coutRuneAbysse(id);
      if (ab.echos < c) break;
      ab.echos -= c;
      ab.runes[id] = this.niveauRuneAbysse(id) + 1;
      n++;
    }
    if (n) { this.bus.emit('son', 'bing_1'); this.changer(); }
    return n;
  }
  /** Multiplicateurs du Songe sans fond : améliorations du Puits et Lucidité. */
  bonusAbysse() {
    const L = this.etat.abysse.lucidite;
    const n = (id: ABYSSE.AmeliorationId) => this.niveauAbysse(id);
    return {
      degats: Math.pow(1.12, n('force')) * ABYSSE.lucidite.degats(L),
      pv: Math.pow(1.1, n('vie')) * ABYSSE.lucidite.pv(L),
      mana: Math.pow(1.08, n('mana')),
      delai: Math.pow(0.96, n('hate')),
      echos: Math.pow(1.15, n('moisson')) * ABYSSE.lucidite.echos(L),
      butin: Math.pow(1.2, n('butin')),
      niveauDepart: n('savoir'),
    };
  }
  /** Profondeurs où l'on peut commencer : de 5 en 5, jusqu'à l'Ancre et sans dépasser le record du cycle. */
  departsAbysse(): number[] {
    const ab = this.etat.abysse;
    const max = Math.min(1 + 5 * this.niveauAbysse('ancre'), Math.max(1, ab.recordCycle - 4));
    const l: number[] = [];
    for (let p = 1; p <= max; p += 5) l.push(p);
    return l;
  }
  departAbysse() {
    const d = this.departsAbysse();
    return d.includes(this.etat.abysse.depart) ? this.etat.abysse.depart : 1;
  }
  choisirDepartAbysse(p: number) {
    if (!this.departsAbysse().includes(p)) return;
    this.etat.abysse.depart = p;
    this.changer();
  }
  productionPuits() {
    return ABYSSE.productionPuitsParHeure(this.etat.abysse.recordCycle, this.bonusAbysse().echos, this.niveauAbysse('murmure'));
  }
  /** Échos accumulés par le Puits depuis la dernière récolte (12 h au plus). */
  echosDuPuits() {
    const ab = this.etat.abysse;
    if (!ab.murmure) return 0;
    const h = Math.min(ABYSSE.HEURES_PUITS, Math.max(0, (Date.now() - ab.murmure) / 3600000));
    return Math.floor(this.productionPuits() * h);
  }
  recolterPuits() {
    const n = this.echosDuPuits();
    this.etat.abysse.murmure = Date.now();
    if (n > 0) {
      this.gagnerEchos(n);
      this.bus.emit('toast', { texte: `Le Puits t’a gardé ${ABYSSE.fmt(n)} Échos.`, icone: 'eclat_runique', type: 'rare' });
      this.bus.emit('son', 'flute_2');
    }
    this.changer();
    return n;
  }
  private gagnerEchos(n: number) {
    const ab = this.etat.abysse;
    ab.echos += n; ab.totalCycle += n; ab.total += n;
  }
  /** L'Éveil : on remet les Échos, le Puits et les runes élevées à zéro, contre de la Lucidité pour toujours. */
  eveiller() {
    const ab = this.etat.abysse;
    const l = ABYSSE.luciditeGagnee(ab.recordCycle);
    if (l <= 0) return 0;
    ab.lucidite += l; ab.eveils++;
    ab.echos = 0; ab.totalCycle = 0; ab.niveaux = {}; ab.runes = {}; ab.recordCycle = 0; ab.depart = 1;
    ab.murmure = Date.now();
    this.bus.emit('toast', { texte: `Éveil ! +${l} Lucidité (${ab.lucidite} en tout). Le Songe sans fond t’attend, plus clair qu’avant.`, icone: 'cristal_reve', type: 'rare' });
    this.bus.emit('son', 'flute_4');
    this.changer();
    this.sauvegarder();
    return l;
  }
  private terminerAbysse(r: ResultatSonge): BilanAbysse {
    const ab = this.etat.abysse;
    const echos = Math.round((r.echos ?? 0) * this.bonusAbysse().echos);
    this.gagnerEchos(echos);
    const p = r.profondeur ?? 1;
    const nouveauRecord = p > ab.record;
    ab.record = Math.max(ab.record, p);
    ab.recordCycle = Math.max(ab.recordCycle, p);
    ab.descentes++;
    if (!ab.murmure) ab.murmure = Date.now();
    ab.meilleures.push({ p, depart: r.depart ?? 1, temps: Math.floor(r.temps), niveau: r.niveau, echos, date: Date.now(), eveil: ab.eveils });
    ab.meilleures.sort((a, b) => b.p - a.p || a.temps - b.temps);
    ab.meilleures = ab.meilleures.slice(0, 8);
    return { echos, profondeur: p, record: ab.record, nouveauRecord, recordCycle: ab.recordCycle };
  }

  // ─── Quêtes du jour ─────────────────────────────────────────────────
  private royaumesJouables() {
    return this.etat.royaumesOuverts.filter((r) => ROYAUME[r].jouable);
  }

  /** Gisements récoltables aujourd'hui : royaume jouable et outil suffisant dans le sac. */
  private recoltables() {
    const jouables = this.royaumesJouables();
    return GISEMENTS.filter((g) => jouables.includes(g.royaume) && (!g.etendu || this.etendu()) && !this.outilManquant(g) && !this.dansLeNoir(g));
  }

  private obtenable(id: string, profondeur = 0): boolean {
    const jouables = this.royaumesJouables();
    if (this.recoltables().some((g) => g.butin.some((b) => b.ressource === id))) return true;
    if (CREATURES.some((c) => jouables.includes(c.royaume) && (!c.etendu || this.etendu()) && c.essence === id)) return true;
    if ((id === 'poussiere_songe' || id === 'larme_ombre') && this.pierreDesSonges()) return true;
    if (profondeur > 2) return false;
    return RECETTES.some((r) => r.produit === id && this.etat.stations.includes(r.station)
      && Object.keys(r.entrees).every((e) => this.obtenable(e, profondeur + 1)));
  }

  private faisable(m: ModeleQuete): boolean {
    const jouables = this.royaumesJouables();
    switch (m.type) {
      case 'recolter': return this.recoltables().some((g) => g.butin.some((b) => b.ressource === m.ressource));
      case 'fabriquer': {
        const r = RECETTE[m.recette];
        return this.etat.stations.includes(r.station) && this.etat.metiers[r.metier].niveau >= r.niveau && Object.keys(r.entrees).every((e) => this.obtenable(e));
      }
      case 'apaiser': return CREATURES.some((c) => jouables.includes(c.royaume));
      case 'contribuer': return CHANTIERS.some((c) => this.chantierAccessible(c) && this.etapeCourante(c.id));
      case 'xp': return m.metier === 'artisanat' ? this.etat.stations.includes('etabli') : this.recoltables().some((g) => g.metier === m.metier);
      case 'visiter': return m.royaume !== 'bourg' && jouables.includes(m.royaume);
      case 'songe': return this.pierreDesSonges();
    }
  }

  private titreQuete(m: ModeleQuete, n: number) {
    switch (m.type) {
      case 'recolter': return `Récolter ${n} × ${RESSOURCE[m.ressource].nom}`;
      case 'fabriquer': return `Fabriquer ${n} × ${RESSOURCE[RECETTE[m.recette].produit].nom}`;
      case 'apaiser': return `Apaiser ${n} créatures`;
      case 'contribuer': return `Déposer ${n} objets dans les chantiers`;
      case 'xp': return `Gagner ${n} XP de ${METIERS[m.metier].nom}`;
      case 'visiter': return `Te promener dans : ${ROYAUME[m.royaume].nom}`;
      case 'songe': return `Dissiper ${n} Ombres dans les Songes`;
    }
  }

  preparerJournee() {
    const date = jourLocal();
    if (this.etat.journee.date === date) return;
    const rng = aleatoire(hacher(`${this.etat.graine}:${date}`));
    const possibles = MODELES_JOURNALIERS.filter((m) => this.faisable(m));
    const choisis: ModeleQuete[] = [];
    const types = new Set<string>();
    // On évite deux quêtes du même type tant que possible.
    for (let essai = 0; essai < 40 && choisis.length < 3 && possibles.length; essai++) {
      const m = rng.choix(possibles);
      if (choisis.includes(m)) continue;
      if (types.has(m.type) && essai < 25) continue;
      choisis.push(m);
      types.add(m.type);
    }
    this.etat.journee = {
      date,
      bonusRecupere: false,
      quetes: choisis.map((m, i) => {
        const cible = this.cibleQuete(m);
        return { id: `${date}:${i}`, titre: this.titreQuete(m, cible), modele: m, cible, progres: 0, reclamee: false };
      }),
    };
    this.changer();
  }

  /** Les quêtes du jour grandissent avec les métiers : +25 % tous les 15 niveaux cumulés. */
  private cibleQuete(m: ModeleQuete) {
    if (m.type === 'visiter') return 1;
    const niveauTotal = Object.values(this.etat.metiers).reduce((s, x) => s + x.niveau, 0);
    return Math.max(1, Math.round(m.base * (1 + Math.floor(niveauTotal / 15) * 0.25)));
  }

  private progresser(type: ModeleQuete['type'], cle: string, n: number) {
    let modifie = this.progresserSecondaires(type, cle, n);
    for (const q of this.etat.journee.quetes) {
      if (q.reclamee || q.progres >= q.cible || q.modele.type !== type) continue;
      const m = q.modele;
      const correspond = (m.type === 'recolter' && m.ressource === cle)
        || (m.type === 'fabriquer' && m.recette === cle)
        || (m.type === 'xp' && m.metier === cle)
        || (m.type === 'visiter' && m.royaume === cle)
        || m.type === 'apaiser' || m.type === 'contribuer' || m.type === 'songe';
      if (!correspond) continue;
      q.progres = Math.min(q.cible, q.progres + n);
      modifie = true;
      if (q.progres >= q.cible) {
        this.bus.emit('toast', { texte: `Quête du jour terminée : ${q.titre}. Va la réclamer (touche J) !`, icone: 'eclat', type: 'quete' });
        this.bus.emit('son', 'bing_1');
      }
    }
    if (modifie) this.changer();
  }

  reclamerQuete(id: string) {
    const q = this.etat.journee.quetes.find((x) => x.id === id);
    if (!q || q.reclamee || q.progres < q.cible) return;
    q.reclamee = true;
    this.succes.compter('quetes_jour');
    this.donner(RECOMPENSE_QUETE, 'quete');
    if (this.palierCharme() >= 2) this.ajouter('eclat', 1, 'quete');
    if (this.bonusRelique('quetes')) this.ajouter('eclat', this.bonusRelique('quetes'), 'quete');
    this.bus.emit('son', 'handleCoins');
    this.avancerSerie();
    if (!this.etat.journee.bonusRecupere && this.etat.journee.quetes.every((x) => x.reclamee)) {
      this.etat.journee.bonusRecupere = true;
      this.donner(RECOMPENSE_TOUTES, 'quete');
      this.bus.emit('toast', { texte: 'Les trois quêtes du jour sont faites : coffre bonus !', icone: 'eclat', type: 'quete' });
    }
    this.changer();
  }

  /** Série « Flamme du Foyer » : un jour manqué est pardonné (une braise reste allumée), deux jours l'éteignent. */
  private avancerSerie() {
    const s = this.etat.serie;
    const auj = jourLocal();
    if (s.dernierJour === auj) return;
    const ecart = s.dernierJour ? joursEntre(s.dernierJour, auj) : 99;
    if (ecart <= 2) s.jours++;
    else { s.jours = 1; s.paliers = []; }
    s.dernierJour = auj;
    s.record = Math.max(s.record, s.jours);
    for (const p of PALIERS_SERIE) {
      if (s.jours >= p.jours && !s.paliers.includes(p.jours)) {
        s.paliers.push(p.jours);
        this.donner(p.recompense, 'quete');
        this.bus.emit('toast', { texte: `Flamme du Foyer : ${p.jours} jours d’affilée !`, icone: 'eclat', type: 'serie' });
      }
    }
  }

  // ─── Habitants et quêtes secondaires ────────────────────────────────
  /** Un habitant est là s'il est actif et que sa condition d'arrivée est remplie. */
  pnjPresent(id: string): boolean {
    const p = PNJ[id];
    return !!p?.actif && this.conditionRemplie(p.arrivee ?? null);
  }

  /** La quête qu'un habitant peut confier maintenant (la première de sa liste qui n'est pas encore acceptée et dont les prérequis sont remplis). */
  queteProposee(pnj: string): QueteSecondaire | null {
    for (const q of QUETES_SECONDAIRES) {
      if (q.pnj !== pnj || q.repetable || this.etat.secondaires[q.id]) continue;
      if (q.apres && this.etat.secondaires[q.apres]?.etat !== 'rendue') return null;
      if (!this.conditionRemplie(q.prerequis ?? null)) return null;
      return q;
    }
    // Son histoire est finie : ses demandes de tous les jours reviennent, la moins souvent rendue d'abord.
    const fois = (q: QueteSecondaire) => this.etat.secondaires[q.id]?.fois ?? 0;
    return QUETES_SECONDAIRES.filter((q) => q.pnj === pnj && q.repetable && (!q.apres || this.etat.secondaires[q.apres]?.etat === 'rendue'))
      .sort((a, b) => fois(a) - fois(b))[0] ?? null;
  }

  queteActive(pnj: string): QueteSecondaire | null {
    return QUETES_SECONDAIRES.find((q) => q.pnj === pnj && this.etat.secondaires[q.id]?.etat === 'active') ?? null;
  }

  quetesActives(): QueteSecondaire[] {
    return QUETES_SECONDAIRES.filter((q) => this.etat.secondaires[q.id]?.etat === 'active');
  }

  progresSecondaire(q: QueteSecondaire): { fait: number; total: number } {
    const o = q.objectif;
    const e = this.etat;
    const borne = (fait: number, total: number) => ({ fait: Math.min(fait, total), total });
    switch (o.type) {
      case 'livrer': {
        const total = Object.values(o.objets).reduce((s, n) => s + n, 0);
        return { fait: Object.entries(o.objets).reduce((s, [id, n]) => s + Math.min(n, this.a(id)), 0), total };
      }
      case 'recolter': case 'fabriquer': case 'apaiser': case 'songe':
        return borne(e.secondaires[q.id]?.progres ?? 0, o.n);
      case 'meuble': return borne(this.meublesPoses(o.meuble), o.n);
      case 'charme': return borne(this.charme(), o.n);
      case 'codex': return borne(RESSOURCES.filter((r) => r.categorie !== 'relique' && e.decouvert[r.id]).length, o.n);
      case 'relique': return borne(RELIQUES.filter((r) => e.decouvert[r.id]).length, o.n);
      case 'braseros': return borne(this.braserosAllumes(), o.n);
      case 'pierres': return borne(this.pierresAllumees(), o.n);
      case 'especes': return borne(this.especesPechees(o.eau), o.n);
      case 'victoire': {
        const recs = o.songe ? [this.etat.songes.parSonge[o.songe as SongeId]] : Object.values(this.etat.songes.parSonge);
        const ok = recs.some((r) => r && r.victoires > 0 && (r.veilleMax ?? 0) >= (o.veille ?? 0));
        return { fait: ok ? 1 : 0, total: 1 };
      }
      case 'usine': case 'ventes': case 'courrier':
        return borne(this.compteurVille(o) - (e.secondaires[q.id]?.depart ?? 0), o.n);
      case 'reserve': {
        if (!this.ville.boutiqueOuverte()) return { fait: 0, total: o.colis };
        const a = this.ville.boutique().analyser();
        const n = a.colis.size;
        return { fait: a.style === o.style ? Math.min(n, o.colis) : Math.min(n, o.colis - 1), total: o.colis };
      }
      case 'journee': return borne(e.boutique.stats.recordJour ?? 0, o.sous);
    }
  }

  /** Compteurs de Port-Fanal qu'une quête suit depuis son acceptation. */
  private compteurVille(o: ObjectifSecondaire): number {
    const e = this.etat;
    if (o.type === 'usine') return o.ressource ? e.usine.produit[o.ressource] ?? 0 : Object.values(e.usine.produit).reduce((a, b) => a + b, 0);
    if (o.type === 'ventes') return e.boutique.stats.ventes;
    if (o.type === 'courrier') return e.ville.courrier.tournees;
    return 0;
  }

  /** Les quêtes de Port-Fanal se remplissent sans geste du joueur (Ateliers, ventes) : on prévient une fois. */
  private signalerQuetesVille() {
    for (const q of this.quetesActives()) {
      const t = q.objectif.type;
      if (t !== 'usine' && t !== 'ventes' && t !== 'courrier' && t !== 'reserve' && t !== 'journee') continue;
      const s = this.etat.secondaires[q.id];
      if (s.progres > 0 || !this.queteSecondaireFinie(q)) continue;
      s.progres = 1;
      this.bus.emit('toast', { texte: `${q.titre} : c’est fait ! Va voir ${PNJ[q.pnj].nom}.`, icone: 'eclat', type: 'quete' });
      this.bus.emit('son', 'bing_1');
      this.changer();
    }
  }

  queteSecondaireFinie(q: QueteSecondaire) {
    const p = this.progresSecondaire(q);
    return p.fait >= p.total;
  }

  /** Ce que montre la bulle au-dessus d'un habitant. */
  etatPnj(id: string): 'nouvelle' | 'prete' | 'en_cours' | 'rien' {
    const active = this.queteActive(id);
    if (active) return this.queteSecondaireFinie(active) ? 'prete' : 'en_cours';
    // Une demande qui revient n'appelle pas à grands signes : pas de « ! » pour elle.
    const q = this.queteProposee(id);
    return q && !q.repetable ? 'nouvelle' : 'rien';
  }

  /**
   * Parler à un habitant : rendre la quête finie, rappeler la quête en cours, confier la suivante, ou bavarder.
   * Renvoie ce qu'il dit, pour la boîte de dialogue.
   */
  parlerPnj(id: string): { titre: string; texte: string } {
    const p = PNJ[id];
    if (!this.etat.pnjRencontres.includes(id)) {
      this.etat.pnjRencontres.push(id);
      this.bus.emit('toast', { texte: `Nouvel habitant dans le Codex : ${p.nom}`, icone: 'carnet', type: 'rare' });
    }
    const active = this.queteActive(id);
    if (active) {
      if (!this.queteSecondaireFinie(active)) {
        const pr = this.progresSecondaire(active);
        this.changer();
        return { titre: `${p.nom} · ${active.titre}`, texte: `${active.rappel} (${pr.fait}/${pr.total}).` };
      }
      if (active.objectif.type === 'livrer') for (const [o, n] of Object.entries(active.objectif.objets)) this.retirer(o, n);
      this.etat.secondaires[active.id] = { etat: 'rendue', progres: 0, ...(active.repetable ? { fois: (this.etat.secondaires[active.id].fois ?? 0) + 1 } : {}) };
      this.etat.epinglees = this.etat.epinglees.filter((x) => x !== active.id);
      this.donner(active.recompense, 'quete');
      this.bus.emit('toast', { texte: `Quête de ${p.nom} terminée : ${active.titre}`, icone: 'eclat', type: 'quete' });
      this.bus.emit('son', 'handleCoins');
      this.changer();
      return { titre: `${p.nom} · ${active.titre}`, texte: active.merci };
    }
    const q = this.queteProposee(id);
    if (q) {
      this.etat.secondaires[q.id] = { ...this.etat.secondaires[q.id], etat: 'active', progres: 0, depart: this.compteurVille(q.objectif) };
      const epinglee = this.etat.epinglees.length < EPINGLES_MAX;
      if (epinglee) this.etat.epinglees.push(q.id);
      this.bus.emit('toast', { texte: `Nouvelle quête de ${p.nom} : ${q.titre}${epinglee ? ' (épinglée)' : ''}`, icone: 'carnet', type: 'quete' });
      this.bus.emit('son', 'bing_1');
      this.changer();
      return { titre: `${p.nom} · ${q.titre}`, texte: q.demande };
    }
    this.changer();
    // Léo crie la Gazette du jour : la matière à la mode, celle que les clients de la Boutique paient plus cher.
    if (id === 'leo' && this.ville.boutiqueOuverte() && Math.random() < 0.6) {
      this.ville.preparerBoutique();
      const mode = this.etat.boutique.mode;
      if (mode && RESSOURCE[mode]) return { titre: p.nom, texte: `Demandez la Gazette ! Aujourd’hui, tout Port-Fanal ne parle que de ça : « ${RESSOURCE[mode].nom} » ! Les clients en donnent jusqu’à moitié plus.` };
    }
    const b = p.bavardages;
    return { titre: p.nom, texte: b[Math.floor(Math.random() * b.length)] ?? '…' };
  }

  /** Épingle ou désépingle une quête secondaire dans le HUD. */
  epingler(id: string): { ok: boolean; message?: string } {
    const e = this.etat;
    if (e.epinglees.includes(id)) {
      e.epinglees = e.epinglees.filter((x) => x !== id);
    } else {
      if (e.secondaires[id]?.etat !== 'active') return { ok: false };
      if (e.epinglees.length >= EPINGLES_MAX) return { ok: false, message: `Tu ne peux épingler que ${EPINGLES_MAX} quêtes à la fois. Désépingle-en une d’abord.` };
      e.epinglees.push(id);
    }
    this.changer();
    return { ok: true };
  }

  /** Objectifs à compteur des quêtes secondaires actives. Renvoie true si quelque chose a bougé. */
  private progresserSecondaires(type: ModeleQuete['type'], cle: string, n: number): boolean {
    let modifie = false;
    for (const q of this.quetesActives()) {
      const o: ObjectifSecondaire = q.objectif;
      const correspond = (o.type === 'recolter' && type === 'recolter' && o.ressource === cle)
        || (o.type === 'fabriquer' && type === 'fabriquer' && o.recette === cle)
        || (o.type === 'apaiser' && type === 'apaiser' && (!o.creature || o.creature === cle))
        || (o.type === 'songe' && type === 'songe');
      if (!correspond || !('n' in o)) continue;
      const s = this.etat.secondaires[q.id];
      if (s.progres >= o.n) continue;
      s.progres = Math.min(o.n, s.progres + n);
      modifie = true;
      if (s.progres >= o.n) this.bus.emit('toast', { texte: `${q.titre} : c’est fait ! Va voir ${PNJ[q.pnj].nom}.`, icone: 'eclat', type: 'quete' });
    }
    return modifie;
  }

  // ─── Quête principale ───────────────────────────────────────────────
  principale() { return QUETES_PRINCIPALES[this.etat.principale] ?? null; }

  progresPrincipale(): { fait: number; total: number } {
    const q = this.principale();
    return q ? this.progresCondition(q.condition) : { fait: 1, total: 1 };
  }

  // ─── Le fil de Port-Fanal (v1.6) : une seconde histoire, ouverte dès l'arrivée des voiles d'Élise ───
  filVilleOuvert() { return this.principaleFaite(DEBUT_FIL_VILLE); }
  queteVille(): QuetePrincipale | null { return this.filVilleOuvert() ? QUETES_VILLE[this.etat.ville.fil] ?? null : null; }
  progresVille(): { fait: number; total: number } {
    const q = this.queteVille();
    return q ? this.progresCondition(q.condition) : { fait: 1, total: 1 };
  }
  /** Le fil de Port-Fanal est-il arrivé au bout ? */
  filVilleFini() { return this.etat.ville.fil >= QUETES_VILLE.length; }

  private progresCondition(c: QuetePrincipale['condition']): { fait: number; total: number } {
    switch (c.type) {
      case 'posseder': {
        const total = Object.values(c.objets).reduce((s, n) => s + n, 0);
        // Une clé dont le portail est déjà ouvert compte comme possédée : ouvrir le portail la consomme,
        // et si on l'a fait avant que la quête ne soit active, la quête restait bloquée pour toujours.
        const fait = Object.entries(c.objets).reduce((s, [id, n]) => s + Math.min(n, this.portailDejaOuvert(id) ? n : this.aEu(id)), 0);
        return { fait, total };
      }
      case 'chantier': return { fait: Math.min(c.etape, this.chantier(c.chantier).etape), total: c.etape };
      case 'fabrique': return { fait: Math.min(c.n, this.etat.stats.fabriques[c.recette] ?? 0), total: c.n };
      case 'visiter': return { fait: this.etat.royaumesVisites.includes(c.royaume) ? 1 : 0, total: 1 };
      case 'apaise': {
        const n = c.creature ? this.etat.creaturesApaisees[c.creature] ?? 0 : this.etat.stats.apaisees;
        return { fait: Math.min(c.n, n), total: c.n };
      }
      case 'passage': return { fait: this.passageOuvert(c.passage) ? 1 : 0, total: 1 };
      case 'meuble': {
        const n = this.meublesPoses(c.meuble);
        return { fait: Math.min(c.n, n), total: c.n };
      }
      case 'songe': return { fait: Math.min(c.n, this.etat.songes.stats.songes), total: c.n };
      case 'maison': return { fait: Math.min(c.niveau, this.etat.maison.niveau), total: c.niveau };
      case 'braseros': return { fait: Math.min(c.n, this.braserosAllumes()), total: c.n };
      case 'pierres': return { fait: Math.min(c.n, this.pierresAllumees()), total: c.n };
      case 'secondaire': return { fait: this.etat.secondaires[c.quete]?.etat === 'rendue' ? 1 : 0, total: 1 };
      case 'victoire': return { fait: (this.etat.songes.parSonge[c.songe as SongeId]?.victoires ?? 0) > 0 ? 1 : 0, total: 1 };
      case 'usine': return { fait: Math.min(c.n, this.etat.usine.produit[c.ressource] ?? 0), total: c.n };
      case 'ventes': return { fait: Math.min(c.n, this.etat.boutique.stats.ventes), total: c.n };
    }
  }

  /**
   * Ce qu'on a eu d'un objet : ce qu'il reste dans le sac, plus ce qui a déjà servi dans une fabrication
   * ou un chantier. Une quête « posséder » ne reste donc pas bloquée si on a déjà utilisé les objets
   * avant qu'elle soit active (charbon et cuivre donnés à la Forge, pioche fondue dans une meilleure…).
   */
  aEu(id: string): number {
    let n = this.a(id);
    for (const r of RECETTES) {
      const fois = this.etat.stats.fabriques[r.id] ?? 0;
      if (fois && r.entrees[id]) n += fois * r.entrees[id];
    }
    for (const c of CHANTIERS) {
      const ch = this.etat.chantiers[c.id];
      if (!ch) continue;
      n += ch.depot[id] ?? 0;
      for (const e of c.etapes.slice(0, ch.etape)) n += e.cout[id] ?? 0;
    }
    return n;
  }

  /** Revérifie la quête principale (au chargement d'une scène) : une quête déjà remplie se valide seule. */
  verifierQuetes() {
    const avant = this.etat.principale, fil = this.etat.ville.fil;
    this.verifierPrincipale();
    if (this.etat.principale !== avant || this.etat.ville.fil !== fil) this.changer();
  }

  private verifEnCours = false;
  private verifierPrincipale() {
    if (this.verifEnCours) return; // donner() rappelle changer() : pas de réentrance
    this.verifEnCours = true;
    try {
      let q;
      while ((q = this.principale())) {
        const p = this.progresPrincipale();
        if (p.fait < p.total) break;
        const fil = this.queteVille();
        this.etat.principale++;
        this.bus.emit('toast', { texte: `Quête accomplie : ${q.titre}`, type: 'principale' });
        this.bus.emit('son', 'bing_1');
        this.donner(q.recompense, 'quete');
        const suivante = this.principale();
        this.bus.emit('dialogue', suivante
          ? { texte: suivante.texte, titre: suivante.titre }
          : { texte: 'La Lueur brille de nouveau sur tous les royaumes. L’histoire est finie, mais le monde continue : restaure ce qui reste, remplis le Codex, allume tout le ciel et garde ta Flamme allumée !', titre: 'Merci, Allumeur' });
        // Les voiles d'Élise viennent d'arriver : le fil de Port-Fanal s'ouvre, Mira en parle aussitôt.
        if (!fil && this.queteVille()) {
          this.etat.ville.annonce = true;
          this.bus.emit('dialogue', { titre: this.queteVille()!.titre, texte: this.queteVille()!.texte });
        }
      }
      // Le fil de Port-Fanal avance de son côté.
      while ((q = this.queteVille())) {
        const p = this.progresVille();
        if (p.fait < p.total) break;
        this.etat.ville.fil++;
        this.bus.emit('toast', { texte: `Port-Fanal : ${q.titre}`, type: 'principale' });
        this.bus.emit('son', 'bing_1');
        this.donner(q.recompense, 'quete');
        const suivante = this.queteVille();
        this.bus.emit('dialogue', suivante
          ? { texte: suivante.texte, titre: suivante.titre }
          : { texte: 'Port-Fanal brille de nouveau. Ses habitants reviennent, ses usines ronronnent, et le Lumen fait la navette chaque jour. La Lueur a traversé la mer, Allumeur.', titre: 'La ville rallumée' });
      }
    } finally {
      this.verifEnCours = false;
    }
  }

  // ─── Offrandes : récompenses venues de la vie réelle ─────────────────
  recevoirOffrande(o: Offrande): { ok: boolean; message: string } {
    if (!o || typeof o.id !== 'string' || !o.id) return { ok: false, message: 'Offrande sans identifiant.' };
    if (!TYPES_OFFRANDE.includes(o.type)) return { ok: false, message: `Type d’offrande inconnu : ${o.type}` };
    if (this.etat.offrandes.recues[o.id]) return { ok: false, message: 'Cette offrande a déjà été reçue.' };
    const date = o.date ?? jourLocal();
    const nb = this.etat.offrandes.parJour[date] ?? 0;
    this.etat.offrandes.recues[o.id] = date;
    this.etat.offrandes.parJour[date] = nb + 1;
    let effet: string;
    if (nb < OFFRANDES_RECOMPENSEES_PAR_JOUR) {
      this.ajouterEffet('inspiration', 10 * MINUTE, 60 * MINUTE);
      this.etat.souffle = Math.min(this.souffleMax(), this.etat.souffle + 15);
      this.ajouter('eclat', 1, 'offrande');
      effet = 'Inspiration +10 min, +15 souffle, +1 éclat';
    } else {
      effet = 'Merci ! (les récompenses du jour sont déjà au maximum)';
    }
    const titre = (o.titre ?? '').slice(0, 60);
    this.etat.offrandes.journal.unshift({ ...o, titre, date, recueLe: Date.now(), effet });
    this.etat.offrandes.journal = this.etat.offrandes.journal.slice(0, 50);
    this.bus.emit('toast', { texte: `Offrande reçue${titre ? ` : ${titre}` : ''}. ${effet}`, icone: 'eclat', type: 'offrande' });
    this.bus.emit('son', 'flute_3');
    this.changer();
    return { ok: true, message: effet };
  }

  // ─── Sauvegarde ─────────────────────────────────────────────────────
  changer() {
    this.sale = true;
    this.verifierPrincipale();
    this.bus.emit('change');
  }

  /** Vrai après un import : la page va se recharger, plus rien ne doit écraser la sauvegarde importée. */
  private sauvegardeGelee = false;

  sauvegarder() {
    if (this.sauvegardeGelee) return;
    sauverEtat(this.etat);
    this.sale = false;
  }

  /** Remplace la partie par une sauvegarde importée, puis recharge la page. */
  importerSauvegarde(texte: string) {
    this.sauvegardeGelee = true;
    localStorage.setItem(CLE_SAUVEGARDE, texte);
    location.reload();
  }

  /** Note qu'il faudra sauvegarder, sans rafraîchir l'interface (les Ateliers qui tournent, la Gazette du matin). */
  marquer() { this.sale = true; }

  /** Retient la position du joueur sans rafraîchir l'interface. */
  memoriserPosition(x: number, y: number) {
    this.etat.position = { x: Math.round(x), y: Math.round(y) };
    this.sale = true;
  }

  recommencer() {
    this.etat = etatInitial();
    this.preparerJournee();
    this.sauvegarder();
  }
}

export const toutesLesRecettes = RECETTES;
export const tousLesRoyaumes = ROYAUMES;
