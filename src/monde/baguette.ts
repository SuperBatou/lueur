// Le bâton runique en jeu : il lit sa suite de runes (src/data/runes.ts) et lance les sorts qu'elle compose.
// La scène du songe lui prête ses Ombres et sa façon de blesser (HoteBaguette) ; le bâton gère son mana,
// ses délais, et tous les effets qu'il fait naître (projectiles, ondes, brumes, foudre, ronces…).
import Phaser from 'phaser';
import {
  COULEUR_ELEMENT, DUREE_MARQUE, ELEMENTS_PRISME, MODS_VIDES, RUNE, fusionner, lireTir, passifsDe, reactionEntre, runeDe,
  type EffetPassif, type Element, type Mods, type Noeud, type Reaction, type SortRunique, type StatsBaton,
} from '../data/runes.ts';
import { StatutsFx, imageFx, jouerFx, transparence, type FxId } from './fx.ts';
import { BOUM_ELEMENT, IMPACT_ELEMENT, bruitageTir, type IdBruitage } from '../son/sfx.ts';

export interface CibleRune {
  s: Phaser.GameObjects.Sprite;
  rayon: number;
  mort: boolean;
  lent: number;
  brule?: { fin: number; dps: number; prochain: number };
  /** Marque élémentaire laissée par le dernier coup (réactions). */
  marque?: { el: Element; fin: number };
  /** Pris dans la glace jusqu'à (ms de songe) : l'Ombre ne bouge plus. */
  gel?: number;
  /** Armure ignorée jusqu'à (Supraconduction). */
  fragile?: number;
  /** PV, pour le Couperet. */
  pv?: number;
  pvMax?: number;
  /** Les gardiens résistent mieux au gel. */
  def?: { boss?: boolean };
}

export interface CoupRune { element: Element; zone?: boolean; recul?: number; critique?: number; brulure?: boolean; /** Né d'un pouvoir d'étoile : il n'en déclenche pas d'autre. */ etoile?: boolean }

export interface HoteBaguette {
  scene: Phaser.Scene;
  tms(): number;
  joueur(): { x: number; y: number };
  direction(): { x: number; y: number };
  ennemis(): CibleRune[];
  blesser(e: CibleRune, degats: number, coup: CoupRune): void;
  soigner(pv: number): void;
  /** Multiplicateurs du profil et des passifs : dégâts (selon l'élément), délais (recharge), zone, mana. */
  bonusDegats(element: Element): number;
  facteurDelai(): number;
  facteurZone(): number;
  bonusMana(): number;
  /** Chance qu'un tir parte deux fois (talent Résonance). */
  resonance(): number;
  /** Songe sans fond : régénération du mana (altération), force d'une rune de sort élevée, coût en mana d'une rune élevée. */
  facteurRegen?(): number;
  forceRune?(id: string): number;
  coutRune?(id: string): number;
  /** Pacte de sang : le lapin paie des PV pour lancer. */
  payerPv?(pv: number): void;
  /** Constellation et équipement : projectiles et Ombres traversées en plus pour les sorts en forme de projectile. */
  projectilesEnPlus?(): number;
  perceEnPlus?(): number;
  /** Constellation : force en plus des réactions élémentaires (1 = +100 %). */
  catalyse?(): number;
  /** Un bruitage, placé à gauche ou à droite selon x (et plus faible s'il est loin). */
  bruit?(id: IdBruitage, x?: number, y?: number): void;
}

interface Proj {
  img: Phaser.GameObjects.Image;
  /** Cœur du projectile (une image de FX qui tourne), par-dessus le halo. */
  coeur?: Phaser.GameObjects.Image;
  x: number; y: number; vx: number; vy: number;
  vitesse: number;
  age: number; vie: number;
  rayon: number;
  perce: number; rebonds: number;
  degats: number;
  s: SortRunique; m: Mods; noeud: Noeud | null;
  element: Element;
  touches: Map<CibleRune, number>;  // Ombre -> prochain coup possible
  cooldown: number;                 // perce infinie : délai entre deux coups sur la même Ombre
  angleOrbite: number; rayonOrbite: number;
  charges: number;
  profondeur: number;
  /** Centre de l'orbite et point de retour : null = le lapin ; un sort enchaîné tourne et revient là où il est né. */
  ancre: { x: number; y: number } | null;
  prochainSemis: number;            // Semeur et Traînée : âge du prochain dépôt
  prochaineBraise: number;
  eclats: boolean;                  // éclats de fission : ils ne se brisent plus
  prochainZap: number;              // Boule d'orage : prochain éclair
  prochainTir: number;              // Feu follet : prochain tir
  doubles: number;                  // Mitose : doubles qu'il peut encore faire naître
  familier: boolean;
}

interface Zone {
  img: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
  /** Brume qui respire (FX en boucle). */
  fx?: Phaser.GameObjects.Sprite | null;
  x: number; y: number; rayon: number;
  fin: number; prochain: number;
  degats: number;
  s: SortRunique; m: Mods; noeud: Noeud;
  element: Element;
  piege: boolean;
  touches: Map<CibleRune, number>;
  charges: number;
  profondeur: number;
  debut: number;
  prochainSemis: number;
}

/** Ce qui porte un sort enchaîné : le nœud, et combien de fois il est déjà parti. */
interface Porteur { noeud: Noeud | null; charges: number; profondeur: number }

const MAX_EFFETS = 420;
/** Éclairs, ronces et noms de réactions dessinés à la fois : au-delà, le coup porte mais ne se dessine pas. */
const MAX_TRAITS = 14, MAX_ETIQUETTES = 8;

/** Cœur des projectiles selon l'élément : une image de planche de FX. */
const COEUR: Record<Element, [FxId, number]> = {
  lumiere: ['nova', 3], givre: ['cristal', 1], braise: ['explosion', 2], foudre: ['nova', 3], nature: ['cristal', 1],
};
const PORTEE_VISEE = 280;
/** Un sort enchaîné frappe 25 % plus fort à chaque maillon : les longues chaînes valent le mana qu'elles coûtent. */
export const BONUS_MAILLON = 0.25;
const SEMIS_MAX = 6;
const SEMIS_TOUTES = 340;
const MORTS_MAX = 6;
/** Portée où un sort porté par le lapin (orbe, onde) cherche une Ombre pour lui confier la suite. */
const PORTEE_RELAIS = 190;

export class Baguette {
  suite: (string | null)[];
  index = 0;
  mana: number;
  private prochain = 600;
  private projs: Proj[] = [];
  private zones: Zone[] = [];
  private brules = new Set<CibleRune>();
  /** Dernier message pour l'interface (mana trop court, bâton vide…). */
  alerte = '';
  dernierTir = 0;
  /** Tirs lancés pendant la nuit (aptitude Concentration). */
  tirs = 0;
  /** Réactions déclenchées pendant la nuit, par réaction (pour le bilan et les quêtes). */
  reactions: Record<string, number> = {};
  private pastilles = new Map<CibleRune, Phaser.GameObjects.Arc>();
  private traits = 0;
  private etiquettes = 0;
  /** Flammes sur les Ombres qui brûlent, éclairs sur celles dont l'armure est brisée. */
  private flammes: StatutsFx;
  private auras: StatutsFx;
  /** Ce que donnent les runes passives du bâton. */
  bonus: Required<EffetPassif>;

  constructor(private h: HoteBaguette, public stats: StatsBaton, suite: (string | null)[]) {
    this.suite = [...suite];
    while (this.suite.length < stats.emplacements) this.suite.push(null);
    this.bonus = passifsDe(this.suite);
    this.mana = this.manaMax();
    if (stats.melange) Phaser.Utils.Array.Shuffle(this.suite);
    this.flammes = new StatutsFx(h.scene, 'flamme', { taille: 13, dy: -9, alpha: 0.95, important: true });
    this.auras = new StatutsFx(h.scene, 'aura', { taille: 30, dy: -8, ajout: true, alpha: 0.9, important: true });
  }

  manaMax() { return Math.round((this.stats.mana + this.bonus.mana) * this.h.bonusMana()); }
  regen() { return (this.stats.regen + this.bonus.regen) * this.h.bonusMana() * (this.h.facteurRegen?.() ?? 1); }
  aDesSorts() { return this.suite.some((id) => runeDe(id)?.type === 'sort'); }

  /** Sucre d'orge : une Ombre dissipée rend du mana. */
  ombreDissipee() {
    if (this.stats.manaParOmbre) this.mana = Math.min(this.manaMax(), this.mana + this.stats.manaParOmbre);
  }

  /** L'atelier a changé la suite pendant la nuit : on reprend la lecture au début. */
  majSuite(suite: (string | null)[]) {
    this.suite = [...suite];
    this.index = 0;
    this.bonus = passifsDe(this.suite);
    this.mana = Math.min(this.mana, this.manaMax());
  }

  /** Ajoute une rune de songe : dans un emplacement libre, sinon dans un emplacement de plus. */
  ajouterRune(id: string, emplacementsEnPlus: number) {
    const libre = this.suite.indexOf(null);
    if (libre >= 0) this.suite[libre] = id;
    else if (emplacementsEnPlus > 0) this.suite.push(id);
    else return false;
    return true;
  }

  maj(dt: number) {
    const t = this.h.tms();
    this.mana = Math.min(this.manaMax(), this.mana + this.regen() * dt / 1000);
    if (t >= this.prochain) this.tirer(t);
    this.majProjs(dt, t);
    this.majZones(t, dt);
    this.majBrulures(t);
    this.majPastilles(t);
    this.majStatuts(t);
  }

  private majStatuts(t: number) {
    const ennemis = this.h.ennemis();
    this.flammes.maj(ennemis.map((e) => ({ cle: e, x: e.s.x, y: e.s.y, actif: !e.mort && !!e.brule && e.brule.fin > t })));
    this.auras.maj(ennemis.map((e) => ({ cle: e, x: e.s.x, y: e.s.y, actif: !e.mort && (e.fragile ?? 0) > t })));
  }

  detruire() {
    for (const p of this.projs) { p.img.destroy(); p.coeur?.destroy(); }
    for (const z of this.zones) { z.img.destroy(); z.fx?.destroy(); }
    this.flammes.detruire(); this.auras.detruire();
    for (const c of this.pastilles.values()) c.destroy();
    this.projs = []; this.zones = []; this.pastilles.clear();
  }

  // ─── Lecture et tir ─────────────────────────────────────────────────
  private tirer(t: number) {
    const st = this.stats;
    if (!this.aDesSorts()) { this.alerte = 'Ton bâton n’a aucune rune de sort.'; this.prochain = t + 1000; return; }
    // Livre des hasards : les pages sont rebattues avant chaque tir.
    if (st.melangeTir) { Phaser.Utils.Array.Shuffle(this.suite); this.index = 0; }
    const l = lireTir(this.suite, this.index, st.lancer, this.h.coutRune);
    if (!l.noeuds.length) { this.index = 0; this.prochain = t + 300; return; }
    // Flûte du farceur : un tir sur N est gratuit et part deux fois.
    const farce = !!st.farce && this.tirs % st.farce === st.farce - 1;
    if (st.sang) {
      // Livre de sang : pas de mana, des PV.
      this.h.payerPv?.(Math.max(1, Math.round(l.mana * st.sang)));
    } else if (farce) {
      // gratuit
    } else if (l.mana > this.manaMax()) {
      // Comme un sort trop lourd pour le bâton : on le saute, et on le dit.
      this.alerte = `Ce tir coûte ${l.mana} de mana : ton bâton n’en a que ${this.manaMax()}.`;
      this.index = l.index;
      this.prochain = t + 400;
      return;
    } else if (l.mana > this.mana) {
      this.alerte = st.manaParOmbre ? 'Mana à sec : dissipe des Ombres pour le remplir.' : 'Mana à sec…';
      this.prochain = t + 60;
      this.h.bruit?.('mana_vide');
      return;
    }
    else this.mana = Math.min(this.manaMax(), this.mana - l.mana);
    this.alerte = '';
    this.index = l.index;
    const j = this.h.joueur();
    const d = this.h.direction();
    const angle = st.viseMarche ? Math.atan2(d.y, d.x) : this.viser(j.x, j.y);
    // Règles du bâton : prisme pour tous, branches de la fourche, tir dans le dos.
    const noeuds = st.prisme ? l.noeuds.map((n) => ({ ...n, mods: fusionner(n.mods, { prisme: true }) })) : l.noeuds;
    const branches = st.fourche && st.fourche > 1 ? Array.from({ length: st.fourche }, (_, k) => (k - (st.fourche! - 1) / 2) * 0.26) : [0];
    const force = branches.length > 1 ? 0.45 : 1;
    const salve = (mult: number) => {
      const p = this.h.joueur();
      for (const n of noeuds) for (const b of branches) {
        this.lancer(n, p.x, p.y - 6, angle + b, 0, force * mult);
        if (st.dos) this.lancer(n, p.x, p.y - 6, angle + b + Math.PI, 0, force * mult);
      }
    };
    salve(1);
    if (farce) {
      this.h.bruit?.('pouet');
      this.h.scene.time.delayedCall(140, () => salve(1));
      jouerFx(this.h.scene, 'scintille', j.x, j.y - 14, { teinte: 'lumiere', taille: 46, ajout: true, important: true });
      const mot = this.h.scene.add.text(j.x, j.y - 22, 'Pouet !', { fontFamily: 'Pixelify Sans', fontSize: '11px', color: '#ffe08a', stroke: '#2b2346', strokeThickness: 3 })
        .setOrigin(0.5).setDepth(70000);
      this.h.scene.tweens.add({ targets: mot, y: mot.y - 16, alpha: 0, duration: 700, onComplete: () => mot.destroy() });
    }
    if (st.echo) this.h.scene.time.delayedCall(350, () => salve(st.echo!));
    if (Math.random() < this.h.resonance()) this.h.scene.time.delayedCall(110, () => salve(1));
    this.tirs++;
    const f = this.h.facteurDelai();
    const cadence = 1 - this.bonus.cadence;
    let attente = Math.max(35, (this.stats.delai + l.delai) * f * cadence);
    if (l.boucle && !st.melangeTir) {
      attente += Math.max(0, (this.stats.recharge + l.recharge) * f * cadence);
      this.index = 0;
      if (this.stats.melange) Phaser.Utils.Array.Shuffle(this.suite);
      if (st.soinTour) this.h.soigner(st.soinTour);
      this.h.bruit?.('recharge');
    }
    this.prochain = t + attente;
    this.dernierTir = t;
  }

  /** Vise l'Ombre la plus proche, sinon droit devant. */
  private viser(x: number, y: number, sauf?: CibleRune) {
    const c = this.plusProche(x, y, PORTEE_VISEE, sauf);
    if (c) return Math.atan2(c.s.y - 6 - y, c.s.x - x);
    const d = this.h.direction();
    return Math.atan2(d.y, d.x);
  }

  private plusProche(x: number, y: number, portee: number, sauf?: CibleRune | Set<CibleRune> | Map<CibleRune, number>) {
    let meilleur: CibleRune | null = null, dMin = portee;
    for (const e of this.h.ennemis()) {
      if (e.mort) continue;
      if (sauf && (sauf instanceof Set || sauf instanceof Map ? sauf.has(e) : sauf === e)) continue;
      const d = Math.hypot(e.s.x - x, e.s.y - 6 - y);
      if (d < dMin) { dMin = d; meilleur = e; }
    }
    return meilleur;
  }

  /** Les n Ombres les plus proches d'un point. */
  private proches(x: number, y: number, portee: number, n: number) {
    return this.h.ennemis().filter((e) => !e.mort && Math.hypot(e.s.x - x, e.s.y - 6 - y) < portee)
      .sort((a, b) => Math.hypot(a.s.x - x, a.s.y - 6 - y) - Math.hypot(b.s.x - x, b.s.y - 6 - y)).slice(0, n);
  }

  private effets() { return this.projs.length + this.zones.length; }

  /** Lance un nœud (un sort et ses modifications, ou un groupe) depuis (x, y). */
  lancer(n: Noeud, x: number, y: number, angle: number, profondeur: number, mult: number, sauf?: CibleRune) {
    if (profondeur > 8 || this.effets() > MAX_EFFETS) return;
    if (n.groupe) {
      const k0 = (n.groupe.length - 1) / 2;
      n.groupe.forEach((g, k) => this.lancer({ ...g, mods: fusionner(g.mods, n.mods) }, x, y, angle + (k - k0) * 0.14, profondeur, mult, sauf));
      return;
    }
    const m = n.mods;
    if (m.sang > 0 && profondeur === 0) this.h.payerPv?.(m.sang);
    const fois = 1 + m.echo;
    for (let e = 0; e < fois; e++) {
      const tir = () => this.lancerUnSort(n, x, y, angle, profondeur, mult * (e > 0 ? 0.7 : 1), sauf);
      if (e === 0) tir(); else this.h.scene.time.delayedCall(130 * e, tir);
    }
  }

  private lancerUnSort(n: Noeud, x: number, y: number, angle: number, profondeur: number, mult: number, sauf?: CibleRune) {
    const s = n.sort!.sort!;
    const projectile = s.forme === 'projectile' || s.forme === 'orbite';
    // Passives du bâton et Constellation : coups doubles, projectiles et Ombres traversées en plus.
    const m = { ...n.mods, critique: n.mods.critique + this.bonus.critique, perce: n.mods.perce + (projectile ? this.h.perceEnPlus?.() ?? 0 : 0) };
    const copies = (s.copies ?? 0) + (projectile ? this.h.projectilesEnPlus?.() ?? 0 : 0);
    const angles: number[] = [];
    if (m.anneau > 0) {
      const total = m.anneau + 1 + copies;
      for (let k = 0; k < total; k++) angles.push(angle + k / total * Math.PI * 2);
    } else {
      const total = m.eventail + 1 + copies;
      const pas = s.copies ? 0.16 : 0.24;
      for (let k = 0; k < total; k++) angles.push(angle + (k - (total - 1) / 2) * pas);
    }
    if (m.miroir) for (const a of [...angles]) angles.push(a + Math.PI);
    // Ce qui tourne en rond se répartit autour du centre, au lieu de se superposer.
    if (s.forme === 'orbite' || s.forme === 'familier' || (m.orbite && projectile)) angles.forEach((_, k) => { angles[k] = angle + k / angles.length * Math.PI * 2; });
    // Trop-plein : plus le bâton est plein, plus le sort frappe fort.
    const plein = m.surcharge ? 1 + Math.max(0, this.mana) / Math.max(1, this.manaMax()) : 1;
    const base = n.sort ? this.h.forceRune?.(n.sort.base ?? n.sort.id) ?? 1 : 1;
    if (n.sort) {
      const el = m.prisme ? ELEMENTS_PRISME[this.tirs % ELEMENTS_PRISME.length] : m.element ?? s.element;
      this.h.bruit?.(bruitageTir(n.sort.base ?? n.sort.id, el, s.element, projectile), x, y);
    }
    angles.forEach((a0, k) => {
      const a = m.chaos ? Math.random() * Math.PI * 2 : a0;
      const element = m.prisme ? ELEMENTS_PRISME[(this.tirs + k) % ELEMENTS_PRISME.length] : m.element ?? s.element;
      const facteur = m.multDegats * mult * plein * base * this.h.bonusDegats(element) * (1 + this.bonus.degats)
        * (this.stats.force ?? 1) * (1 + BONUS_MAILLON * profondeur);
      const degats = (s.degats + m.degats) * facteur;
      const forme = m.orbite && projectile ? 'orbite' : s.forme;
      switch (forme) {
        case 'projectile': case 'orbite': this.creerProj(n, s, m, x, y, a, degats, element, profondeur, forme === 'orbite', false, false, sauf); break;
        case 'familier': this.creerProj(n, s, m, x, y, a, facteur, element, profondeur, true, false, true); break; // ses « dégâts » : ce qui multiplie ceux de ses tirs
        case 'onde': this.onde(n, s, m, x, y, degats, element, profondeur); break;
        case 'chute': this.chute(n, s, m, x, y, a, degats, element, profondeur, k); break;
        case 'zone': case 'piege': this.creerZone(n, s, m, x, y, a, degats, element, profondeur, forme === 'piege', k); break;
        case 'chaine': this.foudre(n, s, m, x, y, degats, element, profondeur); break;
        case 'rayon': this.rayon(n, s, m, x, y, a, degats, element, profondeur); break;
      }
    });
  }

  /** Coup porté par un sort runique : élément, ralentissement, brûlure, vol de vie. */
  private toucher(e: CibleRune, degats: number, element: Element, m: Mods, s: SortRunique, zone = false, porteur?: Porteur) {
    const t = this.h.tms();
    if (e.mort) return;
    if (m.execution > 0 && e.pv !== undefined && e.pvMax && e.pv < e.pvMax * 0.4) degats *= 1 + m.execution;
    // Marque ou réaction : un autre élément sur une Ombre marquée la fait réagir.
    let reaction: Reaction | null = null;
    if (element !== 'lumiere' && !e.mort) {
      const marque = e.marque && e.marque.fin > t ? e.marque : null;
      reaction = marque ? reactionEntre(marque.el, element) : null;
      e.marque = reaction ? undefined : { el: element, fin: t + DUREE_MARQUE };
      if (!reaction) this.pastille(e, element);
    }
    const force = 1 + m.catalyse + (this.h.catalyse?.() ?? 0);
    const mult = reaction?.id === 'fonte' ? 1 + 1.5 * force : 1;
    if (!zone) {
      jouerFx(this.h.scene, 'scintille', e.s.x + (Math.random() - 0.5) * 6, e.s.y - 8, { teinte: element, taille: 30, ajout: true });
      this.h.bruit?.(IMPACT_ELEMENT[element], e.s.x, e.s.y);
    }
    this.h.blesser(e, degats * mult, { element, zone, recul: (s.recul ?? 3) + m.recul, critique: m.critique });
    if (reaction) this.reagir(reaction, e, degats, force, t);
    const lent = (s.ralentit ?? 0) + m.ralentit;
    if (lent > 0) e.lent = Math.max(e.lent, t + lent);
    const brulure = m.brulure + (s.brulure ?? 0);
    if (brulure > 0 && !e.mort) {
      const dps = degats * brulure / 2;
      e.brule = { fin: t + 2000, dps: Math.max(dps, e.brule && e.brule.fin > t ? e.brule.dps : 0), prochain: t + 250 };
      this.brules.add(e);
    }
    if (m.vampire > 0) this.h.soigner(m.vampire);
    // Dernier souffle : l'Ombre vient de se dissiper, le sort enchaîné part d'elle.
    if (e.mort && porteur?.noeud?.charge?.quand === 'mort' && porteur.charges < MORTS_MAX + m.cascade) {
      porteur.charges++;
      this.partir(porteur.noeud.charge.noeud, e.s.x, e.s.y - 6, porteur.profondeur, e);
    }
  }

  /** Effet d'une réaction élémentaire. Les coups qu'elle porte ne marquent pas et ne réagissent pas. */
  private reagir(r: Reaction, e: CibleRune, degats: number, force: number, t: number) {
    this.reactions[r.id] = (this.reactions[r.id] ?? 0) + 1;
    const x = e.s.x, y = e.s.y - 6;
    this.h.bruit?.(`reac_${r.id}` as IdBruitage, x, y);
    const autour = (rayon: number, n: number) => this.h.ennemis()
      .filter((o) => o !== e && !o.mort && Math.hypot(o.s.x - x, o.s.y - 6 - y) < rayon + o.rayon)
      .sort((a, b) => Math.hypot(a.s.x - x, a.s.y - y) - Math.hypot(b.s.x - x, b.s.y - y)).slice(0, n);
    switch (r.id) {
      case 'fonte': // le coup lui-même a frappé plus fort, dans un nuage de vapeur
        jouerFx(this.h.scene, 'vapeur', x, y, { teinte: 'blanc', taille: 54, alpha: 0.85, important: true });
        break;
      case 'surcharge': {
        const rayon = 46 * Math.sqrt(force) * this.h.facteurZone();
        if (jouerFx(this.h.scene, 'explosion', x, y, { teinte: 'braise', taille: rayon * 2.3, ajout: true, important: true, profondeur: 72000 })) {
          const eclat = this.h.scene.add.image(x, y, 'halo_doux').setTint(r.couleur).setDisplaySize(rayon * 2.4, rayon * 2.4)
            .setBlendMode(Phaser.BlendModes.ADD).setDepth(y + 5).setAlpha(0.6 * transparence());
          this.h.scene.tweens.add({ targets: eclat, alpha: 0, scale: eclat.scale * 1.3, duration: 260, onComplete: () => eclat.destroy() });
        }
        jouerFx(this.h.scene, 'foudre', x, y, { taille: rayon * 1.2, ajout: true, important: true, profondeur: 72001 });
        for (const o of [e, ...autour(rayon, 99)]) if (!o.mort) this.h.blesser(o, degats * 0.7 * force, { element: 'braise', zone: true, recul: 6 });
        break;
      }
      case 'embrasement':
        for (const o of [e, ...autour(70, 2)]) {
          if (o.mort) continue;
          jouerFx(this.h.scene, 'eclat', o.s.x, o.s.y - 8, { teinte: 'braise', taille: 44, ajout: true, important: true });
          const dps = degats * force / 3;
          o.brule = { fin: t + 3000, dps: Math.max(dps, o.brule && o.brule.fin > t ? o.brule.dps : 0), prochain: t + 250 };
          this.brules.add(o);
        }
        break;
      case 'supraconduction':
        jouerFx(this.h.scene, 'foudre', x, y, { taille: 40, ajout: true, important: true });
        e.fragile = t + 4000 * force;
        e.gel = Math.max(e.gel ?? 0, t + 500);
        break;
      case 'gel':
        jouerFx(this.h.scene, 'cristal', x, y, { teinte: 'givre', taille: 48, ajout: true, important: true });
        e.gel = Math.max(e.gel ?? 0, t + (e.def?.boss ? 400 : 1500) * force);
        break;
      case 'ronces': {
        const cibles = autour(95, 3 * force);
        const g = this.tracer(y + 6, 220)?.lineStyle(2, r.couleur, 0.9);
        for (const o of cibles) {
          g?.lineBetween(x, y, o.s.x, o.s.y - 6);
          jouerFx(this.h.scene, 'griffes', o.s.x, o.s.y - 8, { teinte: 'nature', taille: 40, ajout: true, important: true });
          this.h.blesser(o, degats * 0.6 * force, { element: 'nature', recul: 2 });
        }
        break;
      }
    }
    this.etiquette(r.nom, x, y - 14, r.couleur);
  }

  /** Un dessin d'éclair qui s'efface tout seul, ou null s'il y en a déjà trop à l'écran. */
  private tracer(profondeur: number, duree: number): Phaser.GameObjects.Graphics | null {
    if (this.traits >= MAX_TRAITS) return null;
    this.traits++;
    const g = this.h.scene.add.graphics().setDepth(profondeur);
    g.once(Phaser.GameObjects.Events.DESTROY, () => { this.traits--; });
    this.h.scene.tweens.add({ targets: g, alpha: 0, duration: duree, onComplete: () => g.destroy() });
    return g;
  }

  private etiquette(texte: string, x: number, y: number, couleur: number) {
    if (this.etiquettes >= MAX_ETIQUETTES) return;
    this.etiquettes++;
    const sc = this.h.scene;
    const txt = sc.add.text(x, y, texte, {
      fontFamily: 'monospace', fontSize: '9px', fontStyle: 'bold', color: '#' + couleur.toString(16).padStart(6, '0'), stroke: '#1b1630', strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(100000).setResolution(4);
    // Lisible un instant, puis s'efface en montant.
    sc.tweens.add({ targets: txt, y: y - 6, duration: 380, ease: 'Cubic.easeOut' });
    sc.tweens.add({ targets: txt, y: y - 14, alpha: 0, delay: 380, duration: 520, ease: 'Cubic.easeIn', onComplete: () => { txt.destroy(); this.etiquettes--; } });
  }

  /** Petite pastille de couleur au-dessus d'une Ombre marquée. */
  private pastille(e: CibleRune, element: Element) {
    let c = this.pastilles.get(e);
    if (!c) { c = this.h.scene.add.circle(0, 0, 2.5, 0xffffff).setStrokeStyle(1, 0x1b1630).setDepth(99990); this.pastilles.set(e, c); }
    c.setFillStyle(COULEUR_ELEMENT[element]);
  }

  private majPastilles(t: number) {
    for (const [e, c] of this.pastilles) {
      if (e.mort || !e.marque || e.marque.fin <= t) { c.destroy(); this.pastilles.delete(e); continue; }
      c.setPosition(e.s.x, e.s.y - e.s.displayHeight * e.s.originY - 4);
      c.setAlpha(e.marque.fin - t < 600 ? 0.4 + 0.6 * ((t / 90) % 2 < 1 ? 1 : 0) : 1);
    }
  }

  /** Le sort enchaîné part de (x, y) : vers une autre Ombre que celle qu'on vient de toucher, s'il y en a une à portée. */
  private partir(n: Noeud, x: number, y: number, profondeur: number, touchee?: CibleRune, mult = 1) {
    const autre = this.plusProche(x, y, PORTEE_VISEE, touchee);
    const cible = autre ?? (touchee && !touchee.mort ? touchee : null);
    const angle = cible ? Math.atan2(cible.s.y - 6 - y, cible.s.x - x) : Math.random() * Math.PI * 2;
    jouerFx(this.h.scene, 'scintille', x, y, { teinte: 'blanc', taille: 34, ajout: true });
    this.lancer(n, x, y, angle, profondeur + 1, mult, autre ? touchee : undefined);
  }

  /** Lance le sort enchaîné si c'est son moment. `relais` : le porteur colle au lapin ou attend à ses pieds, la suite part de l'Ombre la plus proche. */
  private declencher(p: Porteur, quand: 'impact' | 'fin' | 'minuteur' | 'semeur', x: number, y: number, sauf?: CibleRune, relais = false) {
    const c = p.noeud?.charge;
    if (!c || c.quand !== quand) return;
    const max = quand === 'semeur' ? SEMIS_MAX + p.noeud!.mods.cascade : 1 + p.noeud!.mods.cascade;
    if (p.charges >= max) return;
    if (relais && !sauf) {
      const o = this.plusProche(x, y, PORTEE_RELAIS);
      if (o) { x = o.s.x; y = o.s.y - 6; sauf = o; }
    }
    p.charges++;
    this.partir(c.noeud, x, y, p.profondeur, sauf, quand === 'semeur' ? 0.6 : 1);
  }

  /** Le porteur s'éteint : ce qui n'est pas encore parti part maintenant (un Minuteur trop court, un Déclencheur sans contact). */
  private derniereCharge(p: Porteur, x: number, y: number, relais = false) {
    const c = p.noeud?.charge;
    if (!c || c.quand === 'mort' || p.charges > 0) return;
    this.declencher(p, c.quand, x, y, undefined, relais);
  }

  // ─── Projectiles (et orbes) ─────────────────────────────────────────
  private creerProj(n: Noeud | null, s: SortRunique, m: Mods, x: number, y: number, a: number, degats: number, element: Element,
    profondeur: number, orbite: boolean, eclats = false, familier = false, sauf?: CibleRune) {
    const taille = m.taille;
    const rayon = s.rayon * taille;
    const vitesse = (s.vitesse ?? 200) * m.vitesse;
    const id = n?.sort?.base ?? n?.sort?.id ?? 'rune_etincelle';
    const img = this.imageSort(id, element, rayon, x, y);
    if (id === 'rune_lame') img.setRotation(a);
    let coeur: Phaser.GameObjects.Image | undefined;
    if (!['rune_petale', 'rune_cristal', 'rune_orbe', 'rune_bulle', 'rune_lame'].includes(id)) {
      const [fx, k] = COEUR[element];
      coeur = this.h.scene.add.image(x, y, `fx_${fx}`, imageFx(fx, element, k)).setDisplaySize(rayon * 4.6, rayon * 4.6)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(70001).setRotation(Math.random() * Math.PI);
    }
    const perce = (s.perce ?? 1) + m.perce;
    // Un sort né d'un autre reste où il est né ; une arbalète reste plantée.
    const ancre = profondeur > 0 || s.fixe ? { x, y } : null;
    // Il part vers une autre Ombre : celle qui vient d'être touchée ne l'arrête pas.
    const touches = new Map<CibleRune, number>();
    if (sauf && !orbite) touches.set(sauf, Infinity);
    this.projs.push({
      img, coeur, x, y, vx: Math.cos(a) * vitesse, vy: Math.sin(a) * vitesse, vitesse, age: 0, vie: (s.vie ?? 1000) * m.vie,
      rayon, perce, rebonds: (s.rebonds ?? 0) + m.rebonds, degats, s, m, noeud: n, element, touches,
      cooldown: familier ? 99999 : perce >= 50 || orbite ? 450 : 0,
      angleOrbite: a, rayonOrbite: familier ? (s.fixe ? 1 + (m.eventail ? 14 : 0) : 34) : orbite ? 30 * Math.sqrt(taille) + 6 : 0,
      charges: 0, profondeur, ancre, prochainSemis: SEMIS_TOUTES * 0.6, prochaineBraise: 120, eclats, prochainZap: 0, prochainTir: 300, familier, doubles: 3,
    });
  }

  private imageSort(id: string, element: Element, rayon: number, x: number, y: number) {
    const sc = this.h.scene;
    const couleur = COULEUR_ELEMENT[element];
    let img: Phaser.GameObjects.Image;
    if (id === 'rune_petale') img = sc.add.image(x, y, 'icone:petale').setDisplaySize(rayon * 3, rayon * 3);
    else if (id === 'rune_cristal') img = sc.add.image(x, y, 'icone:sort:cristaux').setDisplaySize(rayon * 2.8, rayon * 2.8);
    else if (id === 'rune_orbe') img = sc.add.image(x, y, 'icone:sort:orbes').setDisplaySize(rayon * 2.6, rayon * 2.6);
    else if (id === 'rune_bulle') img = sc.add.image(x, y, 'halo_doux').setTint(couleur).setDisplaySize(rayon * 2.6, rayon * 2.6).setAlpha(0.7);
    else if (id === 'rune_lame') img = sc.add.image(x, y, 'halo_doux').setTint(couleur).setDisplaySize(rayon * 1.2, rayon * 4).setBlendMode(Phaser.BlendModes.ADD);
    else if (id === 'rune_boule_orage') img = sc.add.image(x, y, `fx_aura`, 0).setTint(couleur).setDisplaySize(rayon * 4, rayon * 4).setBlendMode(Phaser.BlendModes.ADD);
    else img = sc.add.image(x, y, 'halo_doux').setTint(couleur).setDisplaySize(rayon * 2.8, rayon * 2.8).setBlendMode(Phaser.BlendModes.ADD);
    if (id === 'rune_petale' || id === 'rune_cristal') img.setTint(couleur === 0xffe08a ? 0xffffff : couleur);
    return img.setDepth(70000);
  }

  private majProjs(dt: number, t: number) {
    const garder: Proj[] = [];
    const lapin = this.h.joueur();
    const avant = this.projs;
    this.projs = [];  // ce qui naît pendant la boucle (déclencheurs, fission) s'y ajoute
    for (const p of avant) {
      p.age += dt;
      p.vie -= dt;
      const j = p.ancre ? { x: p.ancre.x, y: p.ancre.y + 6 } : lapin;
      if (p.rayonOrbite) {
        p.angleOrbite += (p.s.fixe ? 0 : p.familier ? 1.6 : (p.s.forme === 'orbite' ? p.s.vitesse ?? 3 : 3.2) * p.m.vitesse) * dt / 1000;
        p.x = j.x + Math.cos(p.angleOrbite) * p.rayonOrbite;
        p.y = j.y - 6 + Math.sin(p.angleOrbite) * p.rayonOrbite * 0.85;
      } else {
        if (p.m.chercheur || (p.s.chercheur && p.age > (p.s.copies ? 260 : 0))) {
          const c = this.plusProche(p.x, p.y, 200, p.touches);
          if (c) {
            const dx = c.s.x - p.x, dy = c.s.y - 6 - p.y, d = Math.hypot(dx, dy) || 1;
            const k = Math.min(1, dt / 150);
            p.vx += (dx / d * p.vitesse - p.vx) * k;
            p.vy += (dy / d * p.vitesse - p.vy) * k;
          }
        }
        if (p.m.retour && p.age > (p.vie + p.age) * 0.45) {
          // Il fait demi-tour : un Testament s'ouvre ici, au plus loin, pas au retour dans la main.
          this.declencher(p, 'fin', p.x, p.y);
          const dx = j.x - p.x, dy = j.y - 6 - p.y, d = Math.hypot(dx, dy) || 1;
          const k = Math.min(1, dt / 120);
          p.vx += (dx / d * p.vitesse - p.vx) * k;
          p.vy += (dy / d * p.vitesse - p.vy) * k;
          if (d < 8) p.vie = 0;
        }
        if (p.m.spirale) {
          const r = p.m.spirale * dt / 1000, c = Math.cos(r), sn = Math.sin(r);
          [p.vx, p.vy] = [p.vx * c - p.vy * sn, p.vx * sn + p.vy * c];
        }
        p.x += p.vx * dt / 1000;
        p.y += p.vy * dt / 1000;
      }
      const relais = !!p.rayonOrbite && p.profondeur === 0;
      // Trou noir et Gravité : les Ombres glissent vers le projectile.
      const attire = (p.s.attire ?? 0) + p.m.gravite;
      if (attire > 0 && !p.familier) this.attirer(p.x, p.y, attire, 46 + p.rayon * 3, dt);
      if (p.noeud?.charge?.quand === 'semeur' && p.age >= p.prochainSemis) { p.prochainSemis = p.age + SEMIS_TOUTES; this.declencher(p, 'semeur', p.x, p.y, undefined, relais); }
      if (p.m.trainee > 0 && p.age >= p.prochaineBraise && !p.familier) { p.prochaineBraise = p.age + 170; this.braise(p); }
      // Boule d'orage : un éclair vers l'Ombre la plus proche, à intervalles réguliers.
      if (p.s.zap && p.age >= p.prochainZap) {
        p.prochainZap = p.age + p.s.zap.toutes;
        const c = this.plusProche(p.x, p.y, p.s.zap.portee);
        if (c) {
          const g = this.h.scene.add.graphics().setDepth(75000).setBlendMode(Phaser.BlendModes.ADD);
          g.lineStyle(1.5, COULEUR_ELEMENT[p.element], 0.95);
          g.lineBetween(p.x, p.y, c.s.x, c.s.y - 6);
          this.h.scene.tweens.add({ targets: g, alpha: 0, duration: 160, onComplete: () => g.destroy() });
          this.toucher(c, p.s.zap.degats * p.degats / Math.max(0.1, p.s.degats), p.element, p.m, p.s, false, p);
        }
      }
      // Feu follet : il tire vers les Ombres, avec les modifications de son sort.
      if (p.familier && p.s.tir && p.age >= p.prochainTir) {
        p.prochainTir = p.age + p.s.tir.toutes;
        const c = this.plusProche(p.x, p.y, 220);
        if (c) {
          const a = Math.atan2(c.s.y - 6 - p.y, c.s.x - p.x);
          const tir: SortRunique = { forme: 'projectile', degats: p.s.tir.degats, element: p.element, rayon: 3.5, vitesse: p.s.tir.vitesse, vie: 900, perce: 1 };
          const m = { ...p.m, orbite: false, retour: false, echo: 0, sang: 0 };
          // Un familier ne touche rien lui-même : ce sont ses tirs qui portent le sort enchaîné.
          const charge = p.noeud?.charge && p.noeud.charge.quand !== 'fin' ? p.noeud.charge : undefined;
          const noeud: Noeud | null = charge ? { mods: m, charge } : null;
          if (charge) p.charges++;
          const k0 = m.eventail / 2;
          for (let k = 0; k <= m.eventail; k++) {
            this.creerProj(k === 0 ? noeud : null, tir, m, p.x, p.y, a + (k - k0) * 0.2, (p.s.tir.degats + p.m.degats) * p.degats, p.element, p.profondeur, false, true);
          }
        }
      }
      p.img.setPosition(p.x, p.y);
      if (p.coeur) { p.coeur.setPosition(p.x, p.y); p.coeur.rotation += 7 * dt / 1000; }
      if (p.familier) p.img.setAlpha(0.75 + 0.25 * Math.sin(p.age / 120));
      if (p.noeud?.sort?.symbole === RUNE.rune_petale.symbole || p.noeud?.sort?.symbole === RUNE.rune_cristal.symbole) p.img.rotation += 8 * dt / 1000;
      if (p.age >= 500 && !p.familier) this.declencher(p, 'minuteur', p.x, p.y, undefined, relais);
      // Contacts (un feu follet ne touche pas : il tire)
      for (const e of p.familier ? [] : this.h.ennemis()) {
        if (p.perce <= 0 || p.vie <= 0) break;
        if (e.mort) continue;
        const prochain = p.touches.get(e);
        if (prochain !== undefined && (p.cooldown === 0 || t < prochain)) continue;
        if (Math.hypot(e.s.x - p.x, e.s.y - 6 - p.y) >= e.rayon + p.rayon) continue;
        p.touches.set(e, t + p.cooldown);
        const deg = p.degats * (1 + p.m.croissance * p.age / 1000);
        this.toucher(e, deg, p.element, p.m, p.s, false, p);
        this.declencher(p, 'impact', e.s.x, e.s.y - 6, e);
        if (p.m.mitose > 0 && !p.rayonOrbite) this.dedoubler(p, e);
        if (p.rebonds > 0 && !p.rayonOrbite) {
          p.rebonds--;
          const c = this.plusProche(p.x, p.y, 150, p.touches);
          if (c) {
            const a = Math.atan2(c.s.y - 6 - p.y, c.s.x - p.x);
            p.vx = Math.cos(a) * p.vitesse; p.vy = Math.sin(a) * p.vitesse;
            p.vie = Math.max(p.vie, 500);
          } else p.perce--;
        } else if (p.cooldown === 0) p.perce--;
      }
      if (p.vie <= 0 || p.perce <= 0) this.finProj(p);
      else garder.push(p);
    }
    this.projs = [...garder, ...this.projs];
  }

  private finProj(p: Proj) {
    p.img.destroy();
    p.coeur?.destroy();
    const boum = (p.s.explosion ?? 0) + p.m.explosion;
    if (boum > 0 && !p.familier) this.explosion(p.x, p.y, boum * p.m.taille * this.h.facteurZone(), p.degats * (p.s.attire ? 4 : 0.8), p.element, p.m, p.s, 'explosion', p);
    if (p.m.fission > 0 && !p.eclats) {
      const base = RUNE.rune_etincelle.sort!;
      const decal = Math.random() * Math.PI * 2;
      const charge = p.m.heritage ? p.noeud?.charge : undefined;
      const m = { ...MODS_VIDES, element: p.element, brulure: p.m.brulure, ralentit: p.m.ralentit, vampire: p.m.vampire, critique: p.m.critique, catalyse: p.m.catalyse };
      for (let k = 0; k < p.m.fission; k++) {
        this.creerProj(charge ? { mods: m, charge } : null, base, m, p.x, p.y, decal + k / p.m.fission * Math.PI * 2, p.degats * 0.4, p.element, p.profondeur, false, true);
      }
    }
    this.derniereCharge(p, p.x, p.y, !!p.rayonOrbite && p.profondeur === 0);
  }

  /** Mitose : un double repart de l'Ombre touchée, un peu plus faible, avec une génération de moins. */
  private dedoubler(p: Proj, e: CibleRune) {
    // Un projectile qui s'arrête là laisse deux doubles ; un projectile qui traverse en laisse un par Ombre (trois au plus).
    const n = Math.min(p.doubles, p.perce <= 1 && p.rebonds <= 0 ? 2 : 1);
    if (n <= 0 || this.effets() > MAX_EFFETS) return;
    p.doubles -= n;
    const m = { ...p.m, mitose: p.m.mitose - 1, sang: 0 };
    const c = this.plusProche(p.x, p.y, 200, p.touches);
    const a = c ? Math.atan2(c.s.y - 6 - p.y, c.s.x - p.x) : Math.random() * Math.PI * 2;
    const noeud = p.noeud ? { ...p.noeud, mods: m } : null;
    for (let k = 0; k < n; k++) this.creerProj(noeud, p.s, m, p.x, p.y, a + (n > 1 ? (k - 0.5) * 0.9 : (Math.random() - 0.5) * 0.3), p.degats * 0.7, p.element, p.profondeur, false, p.eclats, false, e);
  }

  /** Traînée de braises : une petite flaque qui brûle là où passe le projectile. */
  private braise(p: Proj) {
    if (this.effets() > MAX_EFFETS) return;
    const element = p.element === 'lumiere' ? 'braise' : p.element;
    const rayon = Math.max(9, p.rayon * 1.6), t = this.h.tms();
    const img = this.h.scene.add.image(p.x, p.y, 'halo_doux').setTint(COULEUR_ELEMENT[element]).setDisplaySize(rayon * 2.4, rayon * 2.4)
      .setAlpha(0.5).setDepth(p.y - 30).setBlendMode(Phaser.BlendModes.ADD);
    const s: SortRunique = { forme: 'zone', degats: 0, element, rayon, recul: 0 };
    this.zones.push({
      img, fx: null, x: p.x, y: p.y, rayon, fin: t + 1500, prochain: t + 100, degats: Math.max(0.5, p.degats * p.m.trainee), s, m: { ...MODS_VIDES, critique: p.m.critique },
      noeud: { mods: MODS_VIDES }, element, piege: false, touches: new Map(), charges: 0, profondeur: p.profondeur, debut: t, prochainSemis: Infinity,
    });
  }

  private attirer(x: number, y: number, force: number, portee: number, dt: number) {
    for (const e of this.h.ennemis()) {
      if (e.mort || e.def?.boss) continue;
      const dx = x - e.s.x, dy = y - e.s.y, d = Math.hypot(dx, dy);
      if (d < portee && d > 4) { e.s.x += dx / d * force * dt / 1000; e.s.y += dy / d * force * dt / 1000; }
    }
  }

  private explosion(x: number, y: number, rayon: number, degats: number, element: Element, m: Mods, s: SortRunique, fx: FxId = 'explosion', porteur?: Porteur) {
    const sc = this.h.scene;
    const boum = jouerFx(sc, fx, x, y, { teinte: element, taille: rayon * (fx === 'nova' ? 2.6 : 2.3), ajout: true, important: true, profondeur: 71000 });
    this.h.bruit?.(BOUM_ELEMENT[element], x, y);
    if (boum) {
      const eclat = sc.add.image(x, y, 'halo_doux').setTint(COULEUR_ELEMENT[element]).setDisplaySize(rayon * 2.6, rayon * 2.6)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(65000).setAlpha(0.55 * transparence());
      sc.tweens.add({ targets: eclat, alpha: 0, scale: eclat.scale * 1.2, duration: 320, onComplete: () => eclat.destroy() });
    }
    for (const e of [...this.h.ennemis()]) {
      if (!e.mort && Math.hypot(e.s.x - x, e.s.y - y) < rayon + e.rayon) this.toucher(e, degats, element, m, s, true, porteur);
    }
  }

  // ─── Onde, étoile, foudre, rayon ────────────────────────────────────
  private onde(n: Noeud, s: SortRunique, m: Mods, x: number, y: number, degats: number, element: Element, profondeur: number) {
    const sc = this.h.scene;
    const rayon = s.rayon * m.taille * this.h.facteurZone();
    const c = COULEUR_ELEMENT[element];
    const anneau = sc.add.circle(x, y, rayon, c, 0).setStrokeStyle(1, c, 0.45).setDepth(65000).setScale(0.2);
    jouerFx(sc, 'anneau', x, y, { teinte: element, taille: rayon * 2.5, ajout: true, important: true, profondeur: 65001 });
    sc.tweens.add({ targets: anneau, scale: 1, alpha: 0, duration: 360, ease: 'Cubic.easeOut', onComplete: () => anneau.destroy() });
    const p: Porteur = { noeud: n, charges: 0, profondeur };
    const touchees = this.proches(x, y, rayon + 30, 999).filter((e) => Math.hypot(e.s.x - x, e.s.y - y) < rayon + e.rayon);
    for (const e of touchees) this.toucher(e, degats, element, m, s, true, p);
    // Autour du lapin, la suite part des Ombres touchées ; sinon du bord de l'onde, du côté de l'Ombre la plus proche.
    const a = this.viser(x, y);
    const bord = profondeur > 0 ? { x, y } : { x: x + Math.cos(a) * rayon, y: y + Math.sin(a) * rayon };
    this.chargeApres(p, touchees, n.charge?.quand === 'fin' && touchees.length ? { x: touchees.at(-1)!.s.x, y: touchees.at(-1)!.s.y - 6 } : bord);
  }

  /**
   * Les formes instantanées (onde, foudre, rayon, étoile) lancent la suite juste après : au contact, depuis les Ombres touchées ;
   * en chemin, depuis trois d'entre elles ; sinon depuis le bout de leur course.
   */
  private chargeApres(p: Porteur, touchees: CibleRune[], fin: { x: number; y: number }) {
    const c = p.noeud?.charge;
    if (!c || c.quand === 'mort') return;
    const cascade = p.noeud!.mods.cascade;
    const n = c.quand === 'impact' ? 1 + cascade : c.quand === 'semeur' ? 3 + cascade : 0;
    const departs = touchees.slice(0, n).map((e) => ({ x: e.s.x, y: e.s.y - 6, e: e as CibleRune | undefined }));
    if (!departs.length) departs.push({ ...fin, e: undefined });
    this.h.scene.time.delayedCall(c.quand === 'minuteur' ? 500 : 90, () => {
      for (const d of departs) this.partir(c.noeud, d.x, d.y, p.profondeur, d.e, c.quand === 'semeur' ? 0.6 : 1);
    });
  }

  private chute(n: Noeud, s: SortRunique, m: Mods, x: number, y: number, a: number, degats: number, element: Element, profondeur: number, rang: number) {
    const sc = this.h.scene;
    // Chaque copie vise une autre Ombre. Un sort enchaîné tombe là où il est né.
    const cibles = m.chaos ? [] : this.proches(x, y, profondeur > 0 ? 120 : 240, rang + 1);
    const cible = cibles[rang] ?? (cibles.length ? cibles[rang % cibles.length] : null);
    const ecart = rang >= cibles.length && rang > 0 ? 22 : 0, loin = profondeur > 0 ? 26 * Math.min(1, rang) : 70;
    const tx = (cible ? cible.s.x : x + Math.cos(a) * loin) + (Math.random() - 0.5) * ecart, ty = (cible ? cible.s.y - 4 : y + Math.sin(a) * loin) + (Math.random() - 0.5) * ecart;
    const rayon = (s.rayon + m.explosion * 0.6) * m.taille * this.h.facteurZone();
    const [fx, cadre] = COEUR[element];
    const etoile = sc.add.image(tx + 40, ty - 140, `fx_${fx}`, imageFx(fx, element, cadre)).setDisplaySize(rayon * 1.1 + 8, rayon * 1.1 + 8)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(80000);
    sc.tweens.add({
      targets: etoile, x: tx, y: ty, angle: 220, duration: 340, ease: 'Quad.easeIn',
      onComplete: () => {
        etoile.destroy();
        const p: Porteur = { noeud: n, charges: 0, profondeur };
        const touchees = this.proches(tx, ty, rayon + 20, 8);
        this.explosion(tx, ty, rayon, degats, element, m, s, 'nova', p);
        this.chargeApres(p, touchees, { x: tx, y: ty });
      },
    });
  }

  private foudre(n: Noeud, s: SortRunique, m: Mods, x: number, y: number, degats: number, element: Element, profondeur: number) {
    const sc = this.h.scene;
    const sauts = (s.rebonds ?? 0) + m.rebonds + 1;
    const portee = (s.portee ?? 90) * m.taille;
    const touches = new Set<CibleRune>();
    let px = x, py = y;
    const p: Porteur = { noeud: n, charges: 0, profondeur };
    const g = this.tracer(75000, 220)?.setBlendMode(Phaser.BlendModes.ADD).lineStyle(2, COULEUR_ELEMENT[element], 0.95);
    for (let k = 0; k < sauts; k++) {
      const c = this.plusProche(px, py, k === 0 ? Math.max(portee, 200) : portee, touches);
      if (!c) break;
      touches.add(c);
      const cx = c.s.x, cy = c.s.y - 6;
      if (g) { // un trait en zigzag
        g.beginPath(); g.moveTo(px, py);
        const segs = 4;
        for (let i = 1; i < segs; i++) g.lineTo(px + (cx - px) * i / segs + (Math.random() - 0.5) * 8, py + (cy - py) * i / segs + (Math.random() - 0.5) * 8);
        g.lineTo(cx, cy); g.strokePath();
      }
      if (element === 'foudre') jouerFx(sc, 'foudre', cx, cy, { taille: 30, ajout: true });
      this.toucher(c, degats, element, m, s, false, p);
      px = cx; py = cy;
    }
    if (touches.size) this.chargeApres(p, [...touches], { x: px, y: py });
  }

  private rayon(n: Noeud, s: SortRunique, m: Mods, x: number, y: number, a: number, degats: number, element: Element, profondeur: number) {
    const sc = this.h.scene;
    const long = (s.portee ?? 160) * m.taille * Math.max(1, m.vitesse);
    const larg = s.rayon * m.taille;
    const fx = x + Math.cos(a) * long, fy = y + Math.sin(a) * long;
    const g = sc.add.graphics().setDepth(75000).setBlendMode(Phaser.BlendModes.ADD);
    g.lineStyle(larg, COULEUR_ELEMENT[element], 0.5); g.lineBetween(x, y, fx, fy);
    g.lineStyle(Math.max(1, larg / 3), 0xffffff, 0.9); g.lineBetween(x, y, fx, fy);
    sc.tweens.add({ targets: g, alpha: 0, duration: 240, onComplete: () => g.destroy() });
    const ux = Math.cos(a), uy = Math.sin(a);
    const p: Porteur = { noeud: n, charges: 0, profondeur };
    const touchees: { e: CibleRune; d: number }[] = [];
    for (const e of [...this.h.ennemis()]) {
      if (e.mort) continue;
      const ex = e.s.x - x, ey = e.s.y - 6 - y;
      const proj = ex * ux + ey * uy;
      if (proj < 0 || proj > long) continue;
      const dist = Math.abs(ex * uy - ey * ux);
      if (dist < e.rayon + larg / 2) {
        touchees.push({ e, d: proj });
        this.toucher(e, degats, element, m, s, false, p);
      }
    }
    touchees.sort((u, v) => u.d - v.d);
    const premier = touchees[0]?.e;
    jouerFx(sc, 'eclat', premier?.s.x ?? fx, premier ? premier.s.y - 6 : fy, { teinte: element, taille: 44, ajout: true });
    this.chargeApres(p, touchees.map((u) => u.e), { x: fx, y: fy });
  }

  // ─── Brumes et ronces ───────────────────────────────────────────────
  private creerZone(n: Noeud, s: SortRunique, m: Mods, x: number, y: number, a: number, degats: number, element: Element, profondeur: number, piege: boolean, rang = 0) {
    const sc = this.h.scene;
    let zx = x, zy = y + (piege ? 6 : 0);
    if (profondeur > 0 || piege) {
      // Né d'un autre sort : exactement là. Les copies se posent autour.
      if (rang > 0) { zx += Math.cos(a + rang * 2.4) * 26; zy += Math.sin(a + rang * 2.4) * 22; }
    } else {
      const c = m.chaos ? null : this.proches(x, y, 170, rang + 1)[rang];
      zx = c ? c.s.x : x + Math.cos(a) * 40; zy = c ? c.s.y : y + Math.sin(a) * 40;
    }
    const rayon = s.rayon * m.taille * this.h.facteurZone();
    const couleur = COULEUR_ELEMENT[element];
    const mine = piege && !!s.explosion;
    const img = mine
      ? sc.add.image(zx, zy, 'halo_doux').setTint(couleur).setDisplaySize(rayon * 1.6, rayon * 1.6).setBlendMode(Phaser.BlendModes.ADD).setDepth(zy - 20)
      : piege
      ? jouerFx(sc, 'vrilles', zx, zy - rayon * 0.4, { teinte: element, taille: rayon * 3.4, garder: true, important: true, profondeur: zy - 20 })!
      : sc.add.image(zx, zy, 'halo_doux').setTint(couleur).setDisplaySize(rayon * 2.4, rayon * 2.4).setAlpha(0).setDepth(zy - 30).setBlendMode(Phaser.BlendModes.ADD);
    const brume = piege ? null : jouerFx(sc, 'vapeur', zx, zy, { teinte: element === 'lumiere' ? 'blanc' : element, taille: rayon * 2.7, boucle: true, yoyo: true, vitesse: 0.6, alpha: 0, ajout: true, profondeur: zy - 25 });
    if (!piege) sc.tweens.add({ targets: brume ? [img, brume] : img, alpha: { getEnd: (o: unknown) => (o === img ? 0.4 : 0.5) }, duration: 220 });
    if (mine) sc.tweens.add({ targets: img, alpha: 0.35, duration: 380, yoyo: true, repeat: -1 });
    // Tourbillon : la brume tourne sur elle-même.
    if (s.attire && brume) sc.tweens.add({ targets: brume, angle: -360, duration: 1100, repeat: -1 });
    const t = this.h.tms();
    this.zones.push({
      img, fx: brume, x: zx, y: zy, rayon, fin: t + (s.vie ?? 3000) * m.vie, prochain: t, degats, s, m, noeud: n, element, piege,
      touches: new Map(), charges: 0, profondeur, debut: t, prochainSemis: SEMIS_TOUTES,
    });
  }

  private majZones(t: number, dt: number) {
    const avant = this.zones;
    this.zones = [];
    const garder = avant.filter((z) => {
      // Tourbillon : les Ombres glissent vers son cœur.
      if (!z.piege && (z.s.attire || z.m.gravite)) this.attirer(z.x, z.y, (z.s.attire ?? 0) + z.m.gravite, z.rayon * 1.6, dt);
      if (z.noeud.charge?.quand === 'semeur' && t - z.debut >= z.prochainSemis) {
        z.prochainSemis += SEMIS_TOUTES * 1.5;
        const a = Math.random() * Math.PI * 2, d = Math.random() * z.rayon;
        this.declencher(z, 'semeur', z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, undefined, z.piege && z.profondeur === 0);
      }
      if (t - z.debut >= 500) this.declencher(z, 'minuteur', z.x, z.y, undefined, z.piege && z.profondeur === 0);
      if (t >= z.fin) {
        this.derniereCharge(z, z.x, z.y, z.piege && z.profondeur === 0);
        const img = z.img, fx = z.fx;
        this.h.scene.tweens.killTweensOf(fx ? [img, fx] : img);
        this.h.scene.tweens.add({ targets: fx ? [img, fx] : img, alpha: 0, duration: 250, onComplete: () => { img.destroy(); fx?.destroy(); } });
        return false;
      }
      if (z.piege) {
        for (const e of this.h.ennemis()) {
          if (e.mort || (z.touches.get(e) ?? 0) > t) continue;
          if (Math.hypot(e.s.x - z.x, e.s.y - z.y) < z.rayon + e.rayon) {
            z.touches.set(e, t + 600);
            if (z.s.explosion) {
              // Mine : elle saute au premier pas, et la ronce s'efface.
              this.explosion(z.x, z.y, (z.s.explosion + z.m.explosion) * z.m.taille * this.h.facteurZone(), z.degats, z.element, z.m, z.s, 'explosion', z);
              this.declencher(z, 'impact', e.s.x, e.s.y - 6, e);
              z.fin = t;
              break;
            }
            jouerFx(this.h.scene, 'pointes', e.s.x, e.s.y - 6, { teinte: z.element, taille: 40, ajout: true, important: true });
            this.toucher(e, z.degats, z.element, z.m, z.s, false, z);
            this.declencher(z, 'impact', e.s.x, e.s.y - 6, e);
          }
        }
      } else if (t >= z.prochain) {
        z.prochain = t + 400;
        let touche: CibleRune | null = null;
        for (const e of [...this.h.ennemis()]) {
          if (!e.mort && Math.hypot(e.s.x - z.x, e.s.y - z.y) < z.rayon + e.rayon) { this.toucher(e, z.degats, z.element, z.m, z.s, true, z); touche = e; }
        }
        if (touche) this.declencher(z, 'impact', touche.s.x, touche.s.y - 6, touche);
      }
      return true;
    });
    this.zones = [...garder, ...this.zones];
  }

  private majBrulures(t: number) {
    for (const e of this.brules) {
      const b = e.brule;
      if (e.mort || !b || t >= b.fin) { this.brules.delete(e); if (b && t >= b.fin) e.brule = undefined; continue; }
      if (t >= b.prochain) {
        b.prochain = t + 250;
        this.h.blesser(e, b.dps / 4, { element: 'braise', zone: true, brulure: true });
      }
    }
  }
}
