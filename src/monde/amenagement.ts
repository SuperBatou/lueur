// Aménager l'île (Bourg étendu, après le phare) : une vue du dessus de toute l'île, où l'on attrape les arbres,
// les rochers, les fleurs et les décors pour les glisser ailleurs. Les bâtiments, eux, restent où ils sont.
// Souris : on glisse un objet, on glisse le sol pour se promener, la molette zoome.
// Doigt : pareil, et on pince pour zoomer. Manette : le stick vise, A prend et pose, LB / RB zooment, B termine.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { entrees } from '../entrees.ts';
import { TUILE } from './commun.ts';
import type { Carte } from './carte.ts';

/** Un élément de décor qu'on peut déplacer ; `pos` est l'entrée de la carte elle-même (on la modifie en place). */
export interface Mobile {
  cle: string;
  image: Phaser.GameObjects.Image;
  pos: { tx: number; ty: number };
  /** Cases occupées au sol, centrées sur `pos.tx` : 1, ou 3 pour les grands arbres. */
  largeur: number;
}

export interface HoteAmenagement {
  scene: Phaser.Scene;
  carte: Carte;
  mobiles: Mobile[];
  touches: Record<string, Phaser.Input.Keyboard.Key>;
  /** Recalcule les cases prises, sans compter l'élément `sauf` (celui qu'on tient). */
  recalculer(sauf?: { tx: number; ty: number }): void;
  caseLibre(tx: number, ty: number): boolean;
  caseJoueur(): { tx: number; ty: number };
  /** La vue se referme ; `bouge` : au moins un élément a changé de place. */
  fin(bouge: number): void;
}

interface Tenu {
  m: Mobile;
  fantome: Phaser.GameObjects.Image;
  cases: Phaser.GameObjects.Rectangle[];
  tx: number; ty: number; ok: boolean;
  /** Pris à la souris ou au doigt (on le pose en relâchant), sinon à la manette (on le pose avec A). */
  pointeur: boolean;
}

const ZOOM_MAX = 4;
const VERT = 0x8fc46a, ROUGE = 0xf07a5a, SURVOL = 0xffe9a0;

export class Amenagement {
  private cam: Phaser.Cameras.Scene2D.Camera;
  private zoomMin = 1;
  private curseur = { x: 0, y: 0 };
  private reticule: Phaser.GameObjects.Rectangle;
  private calque: Phaser.GameObjects.Graphics;
  private survol: Mobile | null = null;
  private tenu: Tenu | null = null;
  private glisse: { id: number; x: number; y: number; sx: number; sy: number } | null = null;
  private pince: { d: number; zoom: number } | null = null;
  private bouge = 0;
  private retirer: (() => void)[] = [];
  private fini = false;

  constructor(private h: HoteAmenagement) {
    const s = h.scene;
    this.cam = s.cameras.main;
    this.cam.stopFollow();
    this.cam.removeBounds();
    this.ajusterZoomMin();
    const { l, h: haut } = h.carte;
    this.cam.setZoom(this.zoomMin);
    this.centrer(l * TUILE / 2, haut * TUILE / 2);
    this.curseur = { x: l * TUILE / 2, y: haut * TUILE / 2 };
    this.calque = s.add.graphics().setDepth(98990);
    this.reticule = s.add.rectangle(0, 0, TUILE, TUILE).setOrigin(0).setStrokeStyle(1.5, 0xffffff, 0.95).setDepth(99010).setVisible(false);
    if (s.input.manager.pointersTotal < 3) s.input.addPointer(3 - s.input.manager.pointersTotal);

    document.body.classList.add('placement', 'amenagement');
    ctx.ui.bandeau('Aménager l’île');
    ctx.son('cloth1', 0.5);

    const surAppui = (p: Phaser.Input.Pointer) => this.appui(p);
    const surBouge = (p: Phaser.Input.Pointer) => this.bougePointeur(p);
    const surRelache = (p: Phaser.Input.Pointer) => this.relache(p);
    const surMolette = (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.zoomer(dy > 0 ? 1 / 1.2 : 1.2, p.x, p.y);
    const surTaille = () => { this.ajusterZoomMin(); this.borner(); };
    s.input.on(Phaser.Input.Events.POINTER_DOWN, surAppui);
    s.input.on(Phaser.Input.Events.POINTER_MOVE, surBouge);
    s.input.on(Phaser.Input.Events.POINTER_UP, surRelache);
    s.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, surRelache);
    s.input.on(Phaser.Input.Events.POINTER_WHEEL, surMolette);
    s.scale.on(Phaser.Scale.Events.RESIZE, surTaille);
    this.retirer.push(() => {
      s.input.off(Phaser.Input.Events.POINTER_DOWN, surAppui);
      s.input.off(Phaser.Input.Events.POINTER_MOVE, surBouge);
      s.input.off(Phaser.Input.Events.POINTER_UP, surRelache);
      s.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, surRelache);
      s.input.off(Phaser.Input.Events.POINTER_WHEEL, surMolette);
      s.scale.off(Phaser.Scale.Events.RESIZE, surTaille);
    });

    // La manette et les boutons tactiles de la vue (ils remplacent ceux de la marche jusqu'à la fin).
    this.retirer.push(
      entrees.definir([
        { action: 'plan_agir', manette: ['A', 'X'] },
        { action: 'plan_retour', manette: ['B'], tactile: { libelle: () => (this.tenu ? 'Annuler' : 'Terminer'), principal: true } },
        { action: 'plan_moins', manette: ['LB', 'LT'], tactile: { libelle: 'Moins', icone: '−', haut: true } },
        { action: 'plan_plus', manette: ['RB', 'RT'], tactile: { libelle: 'Plus', icone: '+', haut: true } },
        { action: 'menu', manette: ['START'], tactile: { libelle: 'Menu', icone: '☰', haut: true } },
      ]),
      entrees.sur('plan_agir', () => this.agirManette()),
      entrees.sur('plan_retour', () => this.retour()),
      entrees.sur('plan_moins', () => this.zoomer(1 / 1.4)),
      entrees.sur('plan_plus', () => this.zoomer(1.4)),
    );
    s.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.nettoyer());
    this.majInvite();
  }

  // ─── Commandes ──────────────────────────────────────────────────────
  /** B, Échap, clic droit : d'abord on lâche ce qu'on tient, ensuite on termine. */
  retour() {
    if (this.tenu) { this.lacher(); this.majInvite(); return; }
    this.terminer();
  }

  terminer() {
    if (this.fini) return;
    if (this.tenu) this.lacher();
    this.nettoyer();
    this.h.fin(this.bouge);
  }

  private agirManette() {
    if (ctx.ui.panneauOuvert()) return;
    if (this.tenu) { this.viser(this.curseur.x, this.curseur.y); this.poser(); }
    else {
      const m = this.mobileSous(this.curseur.x, this.curseur.y);
      if (m) { this.prendre(m, false); this.viser(this.curseur.x, this.curseur.y); }
    }
    this.majInvite();
  }

  // ─── La souris et les doigts ────────────────────────────────────────
  private appui(p: Phaser.Input.Pointer) {
    if (ctx.ui.panneauOuvert()) return;
    if (p.rightButtonDown()) { this.retour(); return; }
    const doigts = this.doigtsPoses();
    if (doigts.length >= 2) {
      // Deux doigts : on pince pour zoomer (et on repose ce qu'un doigt tenait).
      if (this.tenu?.pointeur) this.lacher();
      this.glisse = null;
      this.pince = { d: Phaser.Math.Distance.Between(doigts[0].x, doigts[0].y, doigts[1].x, doigts[1].y), zoom: this.cam.zoom };
      return;
    }
    const w = this.monde(p.x, p.y);
    if (this.tenu) { this.viser(w.x, w.y); this.poser(); this.majInvite(); return; }
    const m = this.mobileSous(w.x, w.y);
    if (m) { this.prendre(m, true); this.viser(w.x, w.y); }
    else this.glisse = { id: p.id, x: p.x, y: p.y, sx: this.cam.scrollX, sy: this.cam.scrollY };
    this.majInvite();
  }

  private bougePointeur(p: Phaser.Input.Pointer) {
    if (this.pince) {
      const doigts = this.doigtsPoses();
      if (doigts.length >= 2) {
        const d = Phaser.Math.Distance.Between(doigts[0].x, doigts[0].y, doigts[1].x, doigts[1].y);
        this.zoomer((this.pince.zoom * d / Math.max(1, this.pince.d)) / this.cam.zoom, (doigts[0].x + doigts[1].x) / 2, (doigts[0].y + doigts[1].y) / 2);
      }
      return;
    }
    const w = this.monde(p.x, p.y);
    if (this.tenu?.pointeur) { this.viser(w.x, w.y); this.majInvite(); return; }
    if (this.glisse && p.id === this.glisse.id && p.isDown) {
      const dx = p.x - this.glisse.x, dy = p.y - this.glisse.y;
      this.cam.scrollX = this.glisse.sx - dx / this.cam.zoom;
      this.cam.scrollY = this.glisse.sy - dy / this.cam.zoom;
      this.borner();
      return;
    }
    if (!p.wasTouch) this.survoler(this.mobileSous(w.x, w.y));
  }

  private relache(p: Phaser.Input.Pointer) {
    if (this.pince) { if (this.doigtsPoses().length < 2) this.pince = null; return; }
    if (this.tenu?.pointeur) {
      const w = this.monde(p.x, p.y);
      this.viser(w.x, w.y);
      this.poser();
      this.majInvite();
    }
    if (this.glisse && p.id === this.glisse.id) this.glisse = null;
  }

  private doigtsPoses() {
    return this.h.scene.input.manager.pointers.filter((q) => q.isDown && q.wasTouch);
  }

  // ─── Chaque image : la manette, le clavier ──────────────────────────
  maj(dt: number) {
    if (this.fini || ctx.ui.panneauOuvert()) return;
    const t = this.h.touches;
    const pas = Math.min(dt, 50) / 1000;
    // Flèches et ZQSD : on se promène sur l'île.
    let kx = 0, ky = 0;
    if (t.LEFT.isDown || t.Q.isDown || t.A.isDown) kx -= 1;
    if (t.RIGHT.isDown || t.D.isDown) kx += 1;
    if (t.UP.isDown || t.Z.isDown || t.W.isDown) ky -= 1;
    if (t.DOWN.isDown || t.S.isDown) ky += 1;
    if (kx || ky) {
      this.cam.scrollX += kx * 520 * pas / this.cam.zoom;
      this.cam.scrollY += ky * 520 * pas / this.cam.zoom;
      this.borner();
    }
    const manette = entrees.mode === 'manette';
    this.reticule.setVisible(manette);
    if (manette) {
      // Le stick gauche promène le curseur ; la vue le suit quand il approche du bord.
      const a = entrees.axe();
      const { l, h } = this.h.carte;
      this.curseur.x = Phaser.Math.Clamp(this.curseur.x + a.x * 300 * pas / this.cam.zoom, 0, l * TUILE - 1);
      this.curseur.y = Phaser.Math.Clamp(this.curseur.y + a.y * 300 * pas / this.cam.zoom, 0, h * TUILE - 1);
      const d = entrees.axeDroit;
      if (Math.abs(d.y) > 0.3) this.zoomer(Math.pow(1.8, -d.y * pas));
      const vw = this.cam.width / this.cam.zoom, vh = this.cam.height / this.cam.zoom;
      const marge = Math.min(vw, vh) * 0.18;
      const g = this.cam.scrollX + (this.cam.width - vw) / 2, hh = this.cam.scrollY + (this.cam.height - vh) / 2;
      if (this.curseur.x < g + marge) this.cam.scrollX -= g + marge - this.curseur.x;
      if (this.curseur.x > g + vw - marge) this.cam.scrollX += this.curseur.x - (g + vw - marge);
      if (this.curseur.y < hh + marge) this.cam.scrollY -= hh + marge - this.curseur.y;
      if (this.curseur.y > hh + vh - marge) this.cam.scrollY += this.curseur.y - (hh + vh - marge);
      this.borner();
      const tx = Math.floor(this.curseur.x / TUILE), ty = Math.floor(this.curseur.y / TUILE);
      this.reticule.setPosition(tx * TUILE, ty * TUILE);
      if (this.tenu && !this.tenu.pointeur) this.viser(this.curseur.x, this.curseur.y);
      else if (!this.tenu) this.survoler(this.mobileSous(this.curseur.x, this.curseur.y));
      this.majInvite();
    }
  }

  // ─── Prendre, viser, poser ──────────────────────────────────────────
  private prendre(m: Mobile, pointeur: boolean) {
    this.survoler(null);
    this.h.recalculer(m.pos);
    m.image.setAlpha(0.3);
    const s = this.h.scene;
    const fantome = s.add.image(0, 0, m.image.texture.key, m.image.frame.name).setOrigin(0.5, 1).setAlpha(0.85).setDepth(99000);
    const cases: Phaser.GameObjects.Rectangle[] = [];
    for (let k = 0; k < m.largeur; k++) cases.push(s.add.rectangle(0, 0, TUILE - 2, TUILE - 2, VERT, 0.4).setOrigin(0).setDepth(98999).setStrokeStyle(1, 0xffffff, 0.8));
    this.tenu = { m, fantome, cases, tx: m.pos.tx, ty: m.pos.ty, ok: true, pointeur };
    this.dessinerCasesPrises();
    ctx.son('cloth1', 0.5);
  }

  private viser(x: number, y: number) {
    const t = this.tenu;
    if (!t) return;
    const tx = Math.floor(x / TUILE), ty = Math.floor(y / TUILE);
    const j = this.h.caseJoueur();
    let ok = true;
    t.cases.forEach((c, k) => {
      const cx = tx - (t.m.largeur >> 1) + k;
      const libre = this.h.caseLibre(cx, ty) && !(cx === j.tx && ty === j.ty);
      ok &&= libre;
      c.setPosition(cx * TUILE + 1, ty * TUILE + 1).setFillStyle(libre ? VERT : ROUGE, 0.45);
    });
    t.tx = tx; t.ty = ty; t.ok = ok;
    t.fantome.setPosition(tx * TUILE + TUILE / 2, (ty + 1) * TUILE).setTint(ok ? 0xffffff : 0xff8f8f);
  }

  private poser() {
    const t = this.tenu;
    if (!t) return;
    if (t.tx === t.m.pos.tx && t.ty === t.m.pos.ty) { this.lacher(); return; }
    if (!t.ok) {
      ctx.son('boo_1', 0.4);
      ctx.ui.message('Pas ici : choisis une case d’herbe libre.');
      // À la souris ou au doigt, l'objet revient à sa place ; à la manette, on le garde en main pour viser ailleurs.
      if (t.pointeur) this.lacher();
      return;
    }
    const m = t.m;
    m.pos.tx = t.tx; m.pos.ty = t.ty;
    const x = t.tx * TUILE + TUILE / 2, y = (t.ty + 1) * TUILE;
    m.image.setPosition(x, y).setDepth(y);
    ctx.jeu.deplacer(m.cle, t.tx, t.ty);
    this.bouge++;
    this.lacher();
  }

  /** Repose ce qu'on tient (à sa place, ou là où `poser` l'a mis). */
  private lacher() {
    const t = this.tenu;
    if (!t) return;
    t.fantome.destroy();
    for (const c of t.cases) c.destroy();
    t.m.image.setAlpha(1);
    this.tenu = null;
    this.calque.clear();
    this.h.recalculer();
  }

  /** Les cases où l'on ne peut rien poser, voilées de rouge pendant qu'on tient quelque chose. */
  private dessinerCasesPrises() {
    const { l, h, terre, tuiles } = this.h.carte;
    const g = this.calque.clear();
    g.fillStyle(ROUGE, 0.38);
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      const k = y * l + x;
      if (terre[k] && tuiles[k] >= 0 && !this.h.caseLibre(x, y)) g.fillRect(x * TUILE, y * TUILE, TUILE, TUILE);
    }
  }

  private mobileSous(x: number, y: number): Mobile | null {
    let meilleur: Mobile | null = null;
    const tx = Math.floor(x / TUILE), ty = Math.floor(y / TUILE);
    for (const m of this.h.mobiles) {
      const surCase = ty === m.pos.ty && Math.abs(tx - m.pos.tx) <= (m.largeur >> 1);
      if (!surCase && !m.image.getBounds().contains(x, y)) continue;
      if (!meilleur || m.image.depth > meilleur.image.depth) meilleur = m;
    }
    return meilleur;
  }

  private survoler(m: Mobile | null) {
    if (m === this.survol) return;
    this.survol?.image.clearTint();
    this.survol = m;
    m?.image.setTint(SURVOL);
  }

  // ─── La caméra ──────────────────────────────────────────────────────
  private ajusterZoomMin() {
    const { l, h } = this.h.carte;
    this.zoomMin = Math.min(1, Math.min(this.cam.width / (l * TUILE), this.cam.height / (h * TUILE)) * 0.96);
  }

  /** Le point du monde sous un point de l'écran (caméra centrée sur son milieu). */
  private monde(sx: number, sy: number) {
    const c = this.cam;
    return { x: c.scrollX + c.width / 2 + (sx - c.width / 2) / c.zoom, y: c.scrollY + c.height / 2 + (sy - c.height / 2) / c.zoom };
  }

  private centrer(x: number, y: number) {
    this.cam.scrollX = x - this.cam.width / 2;
    this.cam.scrollY = y - this.cam.height / 2;
  }

  /** Zoome d'un facteur, autour d'un point de l'écran (le milieu par défaut) qui reste sous le doigt. */
  private zoomer(f: number, sx = this.cam.width / 2, sy = this.cam.height / 2) {
    const avant = this.monde(sx, sy);
    this.cam.setZoom(Phaser.Math.Clamp(this.cam.zoom * f, this.zoomMin, ZOOM_MAX));
    const apres = this.monde(sx, sy);
    this.cam.scrollX += avant.x - apres.x;
    this.cam.scrollY += avant.y - apres.y;
    this.borner();
  }

  /** Le milieu de la vue reste au-dessus de l'île. */
  private borner() {
    const { l, h } = this.h.carte;
    const cx = Phaser.Math.Clamp(this.cam.scrollX + this.cam.width / 2, 0, l * TUILE);
    const cy = Phaser.Math.Clamp(this.cam.scrollY + this.cam.height / 2, 0, h * TUILE);
    this.centrer(cx, cy);
  }

  // ─── L'aide à l'écran ───────────────────────────────────────────────
  private majInvite() {
    const t = this.tenu;
    let texte: string;
    if (entrees.mode === 'manette') {
      texte = t
        ? (t.ok ? 'E : poser ici' : 'Pas ici : la case est prise') + ' · Clic droit ou Échap : annuler'
        : `${this.survol ? 'E : prendre · ' : ''}Stick gauche : viser · LB RB : zoom · Clic droit ou Échap : terminer`;
    } else if (entrees.mode === 'tactile') {
      texte = t
        ? (t.ok ? 'Lâche-le sur une case verte' : 'Pas ici : la case est prise')
        : 'Fais glisser un arbre, un rocher ou une fleur · Glisse le sol pour te promener, pince pour zoomer';
    } else {
      texte = t
        ? (t.ok ? 'Relâche pour le poser ici' : 'Pas ici : la case est prise') + ' · Clic droit ou Échap : annuler'
        : 'Glisse un arbre, un rocher ou une fleur pour le déplacer · Glisse le sol ou ZQSD pour te promener · Molette : zoom · M ou Échap : terminer';
    }
    ctx.ui.invite(texte);
  }

  private nettoyer() {
    if (this.fini) return;
    this.fini = true;
    this.survoler(null);
    this.retirer.forEach((f) => f());
    this.retirer = [];
    this.calque.destroy();
    this.reticule.destroy();
    document.body.classList.remove('placement', 'amenagement');
    ctx.ui.bandeau(null);
    ctx.ui.invite(null);
  }
}
