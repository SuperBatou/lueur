// Les pouvoirs des étoiles pendant un songe (Ciel profond et Voies, src/data/constellation.ts).
// La scène du songe prête ses Ombres et sa façon de blesser (HoteTalents) et prévient aux moments clés :
// un pas de temps, un coup porté, une Ombre dissipée, une esquive, un coup reçu, un Élan.
// Les coups nés d'un pouvoir portent « etoile » : ils ne déclenchent pas d'autres coups. Seules les morts
// peuvent s'enchaîner (explosions, ronces) ; elles passent par une file, pour éclater l'une après l'autre.
import Phaser from 'phaser';
import type { PouvoirId } from '../data/constellation.ts';
import { COULEUR_ELEMENT, type Element } from '../data/runes.ts';
import { jouerFx, type FxId } from './fx.ts';
import type { CibleRune, CoupRune } from './baguette.ts';

export interface CibleTalent extends CibleRune { pv: number; pvMax: number; def: { boss?: boolean; majeure?: boolean } }

export interface HoteTalents {
  scene: Phaser.Scene;
  pouvoirs: Partial<Record<PouvoirId, number>>;
  tms(): number;
  joueur(): { x: number; y: number };
  pv(): number;
  pvMax(): number;
  /** PV max du profil, sans les multiplicateurs du Songe sans fond (ils y montent sans fin). */
  pvProfil: number;
  niveau(): number;
  epines: number;
  ennemis(): CibleTalent[];
  blesser(e: CibleTalent, degats: number, coup: CoupRune): void;
  soigner(pv: number): void;
  bonusDegats(el?: Element): number;
  facteurZone(): number;
  tirs(): number;
  /** Attire toute la lumière tombée dans la salle. */
  attirerLumiere(): void;
}

interface Souffle { x: number; y: number; rayon: number; degats: number; element: Element; fx: FxId; lent?: number }
interface Flamme { img: Phaser.GameObjects.Image; x: number; y: number; cible: CibleTalent; vie: number }

const TOUTES_AUBE = 8000;
const TOUTES_SABLIER = 20000;
const REPOS_ECUME = 8000;
const TOUTES_RENARD = 900;
/** Explosions jouées par pas de temps, et en attente au plus : une chaîne reste fluide. */
const SOUFFLES_PAR_PAS = 6;
const SOUFFLES_MAX = 80;

export class TalentsSonge {
  private file: Souffle[] = [];
  private frenesie = { n: 0, fin: 0 };
  private morts = 0;
  private finSillage = 0;
  private prochain = { aube: TOUTES_AUBE, sablier: TOUTES_SABLIER, maree: TOUTES_SABLIER, epines: 1000 };
  private ecume = 0;
  private dernierCoup = 0;
  private bulle: Phaser.GameObjects.Image | null = null;
  private renards: { img: Phaser.GameObjects.Sprite; pret: number }[] = [];
  private flammes: Flamme[] = [];
  private traverses = new Set<CibleTalent>();
  private position: { x: number; y: number } | null = null;
  private court = false;

  constructor(private h: HoteTalents) {
    this.ecume = this.ecumeMax();
    if (this.v('ecume')) {
      this.bulle = h.scene.add.image(0, 0, 'halo_doux').setTint(0xa8dcff).setDisplaySize(40, 40).setBlendMode(Phaser.BlendModes.ADD).setDepth(69001);
    }
    for (let k = 0; k < Math.floor(this.v('renards')); k++) {
      const img = jouerFx(h.scene, 'flamme', 0, 0, { taille: 13, boucle: true, important: true, profondeur: 69500 });
      if (img) this.renards.push({ img, pret: 500 + k * 170 });
    }
  }

  private v(id: PouvoirId) { return this.h.pouvoirs[id] ?? 0; }
  private ecumeMax() { return this.h.pvMax() * this.v('ecume') / 100; }
  /** La force d'un coup d'étoile : elle suit les dégâts du lapin et son niveau de la nuit. */
  private puissance(el?: Element) { return 14 * (1 + 0.12 * this.h.niveau()) * this.h.bonusDegats(el); }

  // ─── Un pas de temps ────────────────────────────────────────────────
  maj(dt: number) {
    const t = this.h.tms(), j = this.h.joueur();
    this.court = !!this.position && Math.hypot(j.x - this.position.x, j.y - this.position.y) > 0.2;
    this.position = { x: j.x, y: j.y };

    if (this.v('aube') && t >= this.prochain.aube) {
      this.prochain.aube = t + TOUTES_AUBE;
      this.onde(95, this.puissance('lumiere') * this.v('aube') / 100, 'lumiere');
    }
    if (this.v('sablier') && t >= this.prochain.sablier) {
      this.prochain.sablier = t + TOUTES_SABLIER;
      for (const e of this.h.ennemis()) e.lent = Math.max(e.lent, t + this.v('sablier') * 1000);
      jouerFx(this.h.scene, 'anneau', j.x, j.y - 4, { teinte: 'givre', taille: 320, ajout: true, important: true, profondeur: 65001 });
    }
    if (this.v('maree') && t >= this.prochain.maree) { this.prochain.maree = t + TOUTES_SABLIER; this.h.attirerLumiere(); }
    if (this.v('epinesAura') && this.h.epines > 0 && t >= this.prochain.epines) {
      this.prochain.epines = t + 1000;
      const degats = this.h.epines * this.h.bonusDegats('nature') * this.v('epinesAura') / 100;
      const proches = this.autour(j.x, j.y, 44 * this.h.facteurZone());
      if (proches.length) jouerFx(this.h.scene, 'pointes', j.x, j.y - 4, { teinte: 'nature', taille: 90 * this.h.facteurZone(), ajout: true, profondeur: j.y - 1 });
      for (const e of proches) this.h.blesser(e, degats, { element: 'nature', etoile: true });
    }
    for (const s of this.file.splice(0, SOUFFLES_PAR_PAS)) this.souffler(s);
    this.majEcume(t, j);
    this.majRenards(dt, t, j);
  }

  private autour(x: number, y: number, rayon: number) {
    return this.h.ennemis().filter((e) => !e.mort && Math.hypot(e.s.x - x, e.s.y - 4 - y) < rayon + e.rayon);
  }

  /** Une onde qui part du lapin. */
  private onde(rayon: number, degats: number, element: Element) {
    const j = this.h.joueur(), r = rayon * this.h.facteurZone();
    jouerFx(this.h.scene, 'anneau', j.x, j.y - 4, { teinte: element, taille: r * 2.5, ajout: true, important: true, profondeur: 65001 });
    for (const e of this.autour(j.x, j.y, r)) this.h.blesser(e, degats, { element, zone: true, recul: 10, etoile: true });
  }

  private souffler(s: Souffle) {
    jouerFx(this.h.scene, s.fx, s.x, s.y, { teinte: s.element, taille: s.rayon * 2.3, ajout: true, profondeur: 71000 });
    const t = this.h.tms();
    for (const e of this.autour(s.x, s.y, s.rayon)) {
      if (s.lent) e.lent = Math.max(e.lent, t + s.lent);
      this.h.blesser(e, s.degats, { element: s.element, zone: true, etoile: true });
    }
  }

  // ─── Les coups du lapin ─────────────────────────────────────────────
  /** Un tir sur dix part beaucoup plus fort (compté au moment du tir). */
  forceTir() { return this.v('crescendo') && this.h.tirs() % 10 === 9 ? 1 + this.v('crescendo') / 100 : 1; }

  /** Multiplicateur d'un coup, selon l'état du lapin et de l'Ombre. */
  force(e: CibleTalent) {
    const t = this.h.tms(), pv = this.h.pv() / Math.max(1, this.h.pvMax());
    let b = this.v('masse') * Math.floor(this.h.pvProfil / 50);
    if (this.court) b += this.v('foulee');
    if (pv >= 0.8) b += this.v('ferveur');
    if (pv < 0.4) b += this.v('rage');
    if (t < this.finSillage) b += this.v('sillage');
    if (t < this.frenesie.fin) b += Math.min(this.v('frenesie'), this.frenesie.n);
    if (e.def.boss || e.def.majeure) b += this.v('chasseur');
    if (e.lent > t || (e.gel ?? 0) > t) b += this.v('surLent');
    if (e.brule && e.brule.fin > t) b += this.v('surBrule');
    return 1 + b / 100;
  }

  multCritique() { return 2 + this.v('critDegats') / 100; }

  /** Après un coup de sort : geler, faire sauter la foudre, achever. */
  frappe(e: CibleTalent, degats: number, coup?: CoupRune) {
    if (e.mort) return;
    if (!e.def.boss && !e.def.majeure && e.pv > 0 && e.pv < e.pvMax * this.v('execution') / 100) e.pv = 0;
    if (coup?.etoile || coup?.brulure) return;
    const t = this.h.tms();
    if (Math.random() * 100 < this.v('frappeGel')) {
      e.gel = Math.max(e.gel ?? 0, t + (e.def.boss ? 200 : 800));
      jouerFx(this.h.scene, 'cristal', e.s.x, e.s.y - 6, { teinte: 'givre', taille: 36, ajout: true });
    }
    if (Math.random() * 100 < this.v('frappeFoudre')) {
      const voisines = this.autour(e.s.x, e.s.y, 90).filter((o) => o !== e).slice(0, 2);
      if (!voisines.length) return;
      const g = this.h.scene.add.graphics().setDepth(75000).setBlendMode(Phaser.BlendModes.ADD).lineStyle(2, COULEUR_ELEMENT.foudre, 0.9);
      for (const o of voisines) {
        g.lineBetween(e.s.x, e.s.y - 6, o.s.x, o.s.y - 6);
        this.h.blesser(o, degats * 0.5, { element: 'foudre', etoile: true });
      }
      this.h.scene.tweens.add({ targets: g, alpha: 0, duration: 180, onComplete: () => g.destroy() });
    }
  }

  /** Une Ombre se dissipe : explosions, ronces, sève et frénésie. */
  dissipee(e: CibleTalent) {
    const t = this.h.tms(), x = e.s.x, y = e.s.y - 4;
    if (this.v('frenesie')) this.frenesie = { n: t < this.frenesie.fin ? this.frenesie.n + 1 : 1, fin: t + 4000 };
    if (this.v('seve') && ++this.morts % 10 === 0) this.h.soigner(this.v('seve'));
    if (e.def.boss || this.file.length >= SOUFFLES_MAX) return;
    const rayon = 42 * this.h.facteurZone();
    if (Math.random() * 100 < this.v('explosion')) this.file.push({ x, y, rayon, degats: e.pvMax * 0.3 + this.puissance(), element: 'lumiere', fx: 'nova' });
    if (this.v('cendres') && e.brule && e.brule.fin > t) this.file.push({ x, y, rayon, degats: e.pvMax * this.v('cendres') / 100, element: 'braise', fx: 'explosion' });
    if (Math.random() * 100 < this.v('graines')) this.file.push({ x, y, rayon, degats: this.puissance('nature') * 1.5, element: 'nature', fx: 'vrilles', lent: 1500 });
  }

  // ─── Se défendre ────────────────────────────────────────────────────
  esquive() { if (this.v('contre')) this.onde(60, this.puissance() * this.v('contre') / 100, 'lumiere'); }

  /** Le bouclier d'écume prend ce qu'il peut ; renvoie ce qui passe. */
  absorber(degats: number) {
    this.dernierCoup = this.h.tms();
    const pris = Math.min(this.ecume, degats);
    this.ecume -= pris;
    return degats - pris;
  }

  private majEcume(t: number, j: { x: number; y: number }) {
    if (!this.bulle) return;
    const max = this.ecumeMax();
    if (this.ecume < max && t - this.dernierCoup >= REPOS_ECUME) {
      this.ecume = max;
      jouerFx(this.h.scene, 'anneau', j.x, j.y - 4, { teinte: 'givre', taille: 50, ajout: true, important: true, profondeur: 69002 });
    }
    this.bulle.setPosition(j.x, j.y - 4).setAlpha(max > 0 ? 0.55 * this.ecume / max : 0);
  }

  // ─── L'Élan ─────────────────────────────────────────────────────────
  /** Un Élan commence. */
  elan() { this.traverses.clear(); this.finSillage = this.h.tms() + 2000; }
  /** Pendant l'Élan : chaque Ombre traversée est frappée une fois. */
  enElan() {
    if (!this.v('elanDegats')) return;
    const j = this.h.joueur();
    for (const e of this.autour(j.x, j.y, 20)) {
      if (this.traverses.has(e)) continue;
      this.traverses.add(e);
      jouerFx(this.h.scene, 'griffes', e.s.x, e.s.y - 6, { teinte: 'givre', taille: 40, ajout: true });
      this.h.blesser(e, this.puissance() * this.v('elanDegats') / 100, { element: 'lumiere', zone: true, recul: 8, etoile: true });
    }
  }
  rechargeElan(ms: number) { return ms * Math.max(0.3, 1 - this.v('elanRecharge') / 100); }

  // ─── Les renardeaux ─────────────────────────────────────────────────
  private majRenards(dt: number, t: number, j: { x: number; y: number }) {
    this.renards.forEach((r, k) => {
      const a = t / 900 + k / this.renards.length * Math.PI * 2;
      const x = j.x + Math.cos(a) * 26, y = j.y - 4 + Math.sin(a) * 18;
      r.img.setPosition(x, y);
      if (t < r.pret) return;
      const cible = this.autour(x, y, 190).sort((p, q) => Math.hypot(p.s.x - x, p.s.y - y) - Math.hypot(q.s.x - x, q.s.y - y))[0];
      if (!cible) return;
      r.pret = t + TOUTES_RENARD;
      const img = this.h.scene.add.image(x, y, 'halo_doux').setTint(0xff9f6b).setDisplaySize(13, 13).setBlendMode(Phaser.BlendModes.ADD).setDepth(70000);
      this.flammes.push({ img, x, y, cible, vie: 1500 });
    });
    this.flammes = this.flammes.filter((f) => {
      f.vie -= dt;
      const dx = f.cible.s.x - f.x, dy = f.cible.s.y - 6 - f.y, d = Math.hypot(dx, dy) || 1;
      const pas = 0.23 * dt;
      if (f.cible.mort || f.vie <= 0) { f.img.destroy(); return false; }
      if (d <= pas + f.cible.rayon) {
        f.img.destroy();
        this.h.blesser(f.cible, this.puissance('braise') * 0.8 * (1 + this.v('crocs') / 100), { element: 'braise', recul: 3, etoile: true });
        return false;
      }
      f.x += dx / d * pas; f.y += dy / d * pas;
      f.img.setPosition(f.x, f.y);
      return true;
    });
  }
}
