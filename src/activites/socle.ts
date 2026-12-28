// Les activités des îles : ce que les cinq scènes ont en commun.
// Elles ne connaissent pas la sauvegarde : le butin et les paiements passent par `page.caisse`.
// Trois gestes au plus (a, b, c) et une direction, au clavier, à la manette et au doigt.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { entrees, type Physique } from '../entrees.ts';
import type { ActiviteId } from '../data/activites.ts';
import { GISEMENT } from '../data/monde.ts';
import type { SpriteDef } from '../data/types.ts';
import { ajouterCadre, envolerIcone, jouerMusique, nomCadre } from '../monde/commun.ts';
import { nomBouton } from '../ui/touches.ts';
import { chargerActivites, animerActivites } from './ressources.ts';
import { don, page, vrai } from './page.ts';

export type Geste = 'a' | 'b' | 'c';
export interface GesteDef { nom: string | (() => string); visible?: () => boolean }
export interface Jauge { nom: string; v: number; classe?: string }

const CLAVIER: Record<Geste, string> = { a: 'E', b: 'R', c: 'C' };
const MANETTE: Record<Geste, Physique[]> = { a: ['A'], b: ['X', 'RB'], c: ['Y'] };

/** La touche d'un geste, dite pour ce que le joueur a en main (vide au doigt : les boutons portent leur nom). */
export const nomTouche = (g: Geste) => entrees.mode === 'manette' ? nomBouton(MANETTE[g][0]) : entrees.mode === 'tactile' ? '' : CLAVIER[g];

export abstract class Essai extends Phaser.Scene {
  abstract readonly activite: ActiviteId;
  abstract readonly musique: string;
  abstract readonly gestes: Partial<Record<Geste, GesteDef>>;
  protected butin: Record<string, number> = {};
  protected temps = 0;
  protected fini = false;
  protected enPause = false;
  protected k!: Record<string, Phaser.Input.Keyboard.Key>;
  private appuis = new Set<Geste>();

  preload() { chargerActivites(this); }

  /**
   * Le zoom : environ `hauteur` pixels du monde à l'écran, puis la « Distance de la caméra » choisie dans les options.
   * Suit les redimensionnements et les changements d'option. Peut être rappelé en route (`fin` : la longue-vue de la luge).
   */
  protected zoomer(hauteur = 340, fin = false) {
    this.reglerZoom = () => {
      const h = this.scale.height, m = ctx.jeu.etat.options.zoom ?? 1;
      // `fin` : par quarts, la longue-vue élargit la vue petit à petit. Sinon en pixels entiers, ou par demis sur un petit
      // écran, où l'on voit un peu moins large mais plus gros. L'option s'applique ensuite, au demi près comme ailleurs ;
      // la luge ne montre jamais plus de 720 pixels de haut : plus loin, la pente n'existe pas encore.
      const base = fin ? Math.max(0.75, Math.round((h * (h < 600 ? 1.2 : 1)) / hauteur * 4) / 4)
        : h < 600 ? Phaser.Math.Clamp(Math.round(h / (hauteur * 0.8) * 2) / 2, 1, 2) : Phaser.Math.Clamp(Math.round(h / hauteur), 1, 5);
      this.cameras.main.setZoom(m === 1 ? base : fin ? Math.max(0.75, Math.ceil(h / 720 * 4) / 4, Math.round(base * m * 4) / 4) : Math.max(1, Math.round(base * m * 2) / 2));
    };
    this.reglerZoom();
  }
  private reglerZoom: () => void = () => {};

  // ─── La souris ──────────────────────────────────────────────────────
  /** Vrai dès que le joueur se sert de la souris dans cette sortie : elle garde alors la visée, même immobile. */
  private sourisPrise = false;
  /**
   * Le point du monde sous la souris, ou null si on joue sans elle. Il est recalculé à chaque appel, car la vue bouge avec
   * le lapin. Ne pas lire `pointer.worldX` ici : sans objet cliquable dans la scène, Phaser y laisse la position à l'écran,
   * sans la caméra ni le zoom.
   */
  protected souris(): { x: number; y: number } | null {
    if (entrees.mode !== 'clavier') this.sourisPrise = false;
    return this.sourisPrise ? this.sousPointeur(this.input.mousePointer ?? this.input.activePointer) : null;
  }
  protected sousPointeur(p: Phaser.Input.Pointer) { return p.positionToCamera(this.cameras.main) as Phaser.Math.Vector2; }
  /** Un frôlement ne suffit pas : qui joue tout au clavier garde la visée dans le sens de la marche. */
  private ecouterSouris() {
    this.sourisPrise = false;
    let x = NaN, y = NaN, chemin = 0;
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch || this.sourisPrise) return;
      if (!Number.isNaN(x)) chemin += Math.hypot(p.x - x, p.y - y);
      x = p.x; y = p.y;
      if (chemin > 24) { this.sourisPrise = true; chemin = 0; }
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) this.sourisPrise = true; });
  }

  protected preparer() {
    animerActivites(this);
    this.butin = {}; this.temps = 0; this.fini = false; this.enPause = false; this.appuis.clear();
    const clavier = this.input.keyboard!;
    this.k = clavier.addKeys('Q,D,A,Z,W,S,LEFT,RIGHT,UP,DOWN,E,SPACE,R,SHIFT,C', false) as Record<string, Phaser.Input.Keyboard.Key>;
    const touche = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Escape' || e.key === 'p') { this.pause(); return; }
      const g: Geste | null = e.key.toLowerCase() === 'e' || e.code === 'Space' ? 'a' : e.key.toLowerCase() === 'r' || e.key === 'Shift' ? 'b' : e.key.toLowerCase() === 'c' ? 'c' : null;
      if (g) this.appuyer(g);
    };
    clavier.on('keydown', touche);
    const commandes = (Object.keys(this.gestes) as Geste[]).map((g, n) => ({
      action: g, manette: MANETTE[g], tactile: { libelle: this.gestes[g]!.nom, principal: n === 0, visible: this.gestes[g]!.visible },
    }));
    const retirer = [
      entrees.definir([...commandes, { action: 'pause', manette: ['START'], tactile: { libelle: 'Pause', icone: '☰', haut: true } }]),
      ...(Object.keys(this.gestes) as Geste[]).map((g) => entrees.sur(g, () => this.appuyer(g))),
      entrees.sur('pause', () => this.pause()),
    ];
    this.ecouterSouris();
    const zoom = () => this.reglerZoom();
    this.scale.on(Phaser.Scale.Events.RESIZE, zoom);
    ctx.jeu.bus.on('options', zoom);
    const cachee = () => { if (document.hidden && !this.enPause) this.pause(); };
    document.addEventListener('visibilitychange', cachee);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      retirer.forEach((f) => f());
      this.scale.off(Phaser.Scale.Events.RESIZE, zoom);
      ctx.jeu.bus.off('options', zoom);
      clavier.off('keydown', touche);
      document.removeEventListener('visibilitychange', cachee);
      ctx.ui.invite(null);
    });
    ctx.ui.invite(null); // l'invite de l'île que l'on quitte
    jouerMusique(this, this.musique);
    page.commencer(this.activite, this.butin);
  }

  private appuyer(g: Geste) { if (!this.enPause && !this.fini) this.appuis.add(g); }
  /** Vrai une fois par appui. */
  protected vient(g: Geste) { const v = this.appuis.has(g); this.appuis.delete(g); return v; }
  protected tient(g: Geste) {
    const k = this.k;
    return (g === 'a' ? k.E.isDown || k.SPACE.isDown : g === 'b' ? k.R.isDown || k.SHIFT.isDown : k.C.isDown) || entrees.tenu(g);
  }
  /** La direction voulue, de longueur 1 au plus. */
  protected dir() {
    const k = this.k, a = entrees.axe();
    let x = a.x, y = a.y;
    if (k.LEFT.isDown || k.Q.isDown || k.A.isDown) x -= 1;
    if (k.RIGHT.isDown || k.D.isDown) x += 1;
    if (k.UP.isDown || k.Z.isDown || k.W.isDown) y -= 1;
    if (k.DOWN.isDown || k.S.isDown) y += 1;
    const m = Math.hypot(x, y);
    return m > 1 ? { x: x / m, y: y / m } : { x, y };
  }

  protected pause() {
    if (this.fini || this.enPause) return;
    this.enPause = true;
    this.scene.pause();
    page.pause(() => { this.enPause = false; this.appuis.clear(); entrees.capturerTout(); this.scene.resume(); }, () => this.quitter());
  }
  /** Quitter en route : le butin déjà en sac compte. */
  protected quitter() { this.scene.resume(); this.finir('Tu rentres', 'Tu ramènes ce que tu as pu.'); }

  protected gagner(id: string, n: number, x: number, y: number, rang = 0) {
    if (n <= 0) return;
    id = don(id);
    this.butin[id] = (this.butin[id] ?? 0) + n;
    envolerIcone(this, id, x, y, rang, n);
    page.butin(this.butin);
  }
  /** Quelques mots qui s'envolent dans le monde. */
  protected mot(texte: string, x: number, y: number, couleur = '#fff6dc', taille = 10) {
    const t = this.add.text(x, y, texte, { fontFamily: 'Pixelify Sans', fontSize: `${taille}px`, color: couleur, stroke: '#2a1f2e', strokeThickness: 3 })
      .setOrigin(0.5).setResolution(8).setDepth(200000);
    this.tweens.add({ targets: t, y: y - 22, alpha: { from: 1, to: 0 }, duration: 1100, ease: 'Cubic.easeIn', onComplete: () => t.destroy() });
  }

  protected finir(titre: string, texte: string, chiffres: [string, string][] = [], record?: number) {
    if (this.fini) return;
    this.fini = true;
    ctx.ui.invite(null);
    ctx.son('flute_4', 0.6);
    page.resultat({ titre, texte, butin: this.butin, chiffres: [...chiffres, ['Durée', duree(this.temps)]], record }, () => this.scene.restart());
  }

  // ─── Dessin ─────────────────────────────────────────────────────────
  protected poser(s: SpriteDef, x: number, y: number) {
    ajouterCadre(this, s);
    return this.add.image(x, y, s.cle, nomCadre(s)).setOrigin(0.5, 1).setDepth(y);
  }
  protected gisement(id: string, x: number, y: number) { return this.poser(GISEMENT[vrai(id)].sprite, x, y); }
  /** Une image du jeu, pour l'interface en HTML. */
  protected vignette(s: SpriteDef) { ajouterCadre(this, s); return this.textures.getBase64(s.cle, nomCadre(s)); }
  /** Le code des couleurs dans le monde : un anneau d'or qui respire pour ce qui se prend, un anneau rouge barbelé pour un danger. */
  protected cercler(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, quoi: 'bon' | 'mal', aplati = 1) {
    const h = r * aplati;
    if (quoi === 'bon') { const p = 1 + Math.sin(this.time.now / 260 + x) * 0.06; g.fillStyle(0xffd24a, 0.2).fillEllipse(x, y, r * 2 * p, h * 2 * p).lineStyle(4, 0x4a2a10, 0.55).strokeEllipse(x, y, r * 2 * p, h * 2 * p).lineStyle(2, 0xffe14a, 1).strokeEllipse(x, y, r * 2 * p, h * 2 * p); return; }
    g.fillStyle(0xe02a2a, 0.3).fillEllipse(x, y, r * 2, h * 2).lineStyle(2.5, 0xe02a2a, 1).strokeEllipse(x, y, r * 2, h * 2);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2; g.lineBetween(x + Math.cos(a) * r, y + Math.sin(a) * h, x + Math.cos(a) * (r + 5), y + Math.sin(a) * (h + 5 * aplati)); }
  }
  /** Une texture dessinée une fois, en pixels. */
  protected toile(cle: string, l: number, h: number, dessin: (c: CanvasRenderingContext2D) => void) {
    if (this.textures.exists(cle)) return cle;
    const t = this.textures.createCanvas(cle, l, h)!;
    const c = t.getContext();
    c.imageSmoothingEnabled = false;
    dessin(c);
    t.refresh();
    return cle;
  }
  /** Un grand carreau de sol, fait des tuiles pleines d'une planche Sprout (surtout nues, quelques touffes). */
  protected carreauSol(planche: string) {
    return this.toile(`carreau_${planche}`, 512, 512, (c) => {
      const im = this.textures.get(planche).getSourceImage() as CanvasImageSource;
      const simples = [143, 144, 154, 155, 165, 166, 176, 177, 187, 188, 198, 199], touffes = [147, 148, 158, 159, 169, 170, 180, 181];
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const l = Math.random() < 0.14 ? touffes : simples, f = Math.random() < 0.55 ? 12 : l[Math.floor(Math.random() * l.length)];
        c.drawImage(im, (f % 11) * 16, Math.floor(f / 11) * 16, 16, 16, x * 16, y * 16, 16, 16);
      }
    });
  }
}

export const duree = (s: number) => `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const hasard = (a: number, b: number) => a + Math.random() * (b - a);
export const entier = (a: number, b: number) => Math.floor(hasard(a, b + 1));
export const auChoix = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];
export function melanger<T>(l: readonly T[]): T[] {
  const r = [...l];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/** Un rectangle exact dans une planche. */
export const morceau = (cle: string, x: number, y: number, l: number, h: number): SpriteDef => ({ cle, frame: 0, largeur: Math.ceil(l / 16), hauteur: Math.ceil(h / 16), px: [x, y, l, h] });
