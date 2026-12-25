// Rivage Englouti : l'expédition en barque. Une mer cachée sous la brume, une cale de 25 cases à ranger, et la nuit qui vient.
// Marée haute : on passe partout, on drague le sable. Marée basse : les hauts-fonds barrent la route, coraux et huîtres affleurent.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { GISEMENT, ROYAUME } from '../data/monde.ts';
import { RESSOURCE } from '../data/ressources.ts';
import type { Carte } from '../monde/carte.ts';
import { TUILE } from '../monde/commun.ts';
import { jouerFx } from '../monde/fx.ts';
import { dessinerSolRivage } from '../monde/royaumes.ts';
import { urlIcone } from '../ui/icones.ts';
import { entrees } from '../entrees.ts';
import { page } from './page.ts';
import { Essai, auChoix, entier, hasard, nomTouche } from './socle.ts';

type Genre = 'bois' | 'algues' | 'epave' | 'doree' | 'corail' | 'huitres' | 'coquillages';
interface Chose { g: Genre; x: number; y: number; s: Phaser.GameObjects.Image; reste: number; vx: number; vy: number; ici: number }
interface Lot { id: string; n: number; forme: [number, number][]; x: number; y: number }

export const BARQUE = { l: 150, h: 112, duree: 300, maree: 80, vitesse: 104, coque: 5, corde: 100, vue: 8 };
const COTE = 5;
/** La place que prend chaque ressource : [formes en cases], quantité au plus par lot. */
const FORMES: Record<string, { cases: [number, number][]; pile: number }> = {
  bois_flotte: { cases: [[0, 0], [1, 0], [2, 0]], pile: 12 }, planche: { cases: [[0, 0], [1, 0], [0, 1], [1, 1]], pile: 8 }, algue: { cases: [[0, 0]], pile: 8 },
  sable: { cases: [[0, 0], [1, 0]], pile: 14 }, coquillage: { cases: [[0, 0]], pile: 6 }, perle: { cases: [[0, 0]], pile: 6 }, corail: { cases: [[0, 0], [0, 1], [1, 1]], pile: 6 },
  piece_ancienne: { cases: [[0, 0]], pile: 10 },
};
const FOND: Record<string, string> = { bois_flotte: '#b98a5a', planche: '#d0a468', algue: '#6fae7a', sable: '#e6cf94', coquillage: '#f0b9a8', perle: '#dfe6f7', corail: '#ee8896', piece_ancienne: '#e8bd4a' };
/** Ce que la conque sait chercher. */
const CONQUE: [string, Genre[]][] = [['bois_flotte', ['bois', 'epave']], ['planche', ['doree']], ['algue', ['algues']], ['corail', ['corail']], ['perle', ['huitres']], ['coquillage', ['coquillages', 'huitres']]];

export class Barque extends Essai {
  readonly activite = 'barque' as const;
  readonly musique = ROYAUME.rivage.musique;
  readonly gestes = { a: { nom: () => this.verbe }, b: { nom: 'Conque' }, c: { nom: 'Cale' } };
  private terre!: Uint8Array; private estran!: Uint8Array;
  private maree!: Phaser.Tilemaps.TilemapLayer[];
  private x = 0; private y = 0; private vx = 0; private vy = 0; private cap = Math.PI / 2;
  private port = { x: 0, y: 0 };
  private bateau!: Phaser.GameObjects.Image; private heros!: Phaser.GameObjects.Sprite; private ombre!: Phaser.GameObjects.Ellipse;
  private choses: Chose[] = []; private lots: Lot[] = [];
  private brume!: Phaser.Textures.CanvasTexture; private derniere = -1;
  private mini: HTMLCanvasElement | null = null; private fondMini!: HTMLCanvasElement;
  private corde!: Phaser.GameObjects.Graphics;
  private prise: { c: Chose; k: number; tension: number } | null = null;
  private verbe = 'Grappin'; private lache = 0; private abri = 0; private coque = 5; private vent = 0; private sableT = 0;
  private cible = -1; private echo: { x: number; y: number; t: number; id: string } | null = null; private prochainSon = 0;
  private tortues: { x: number; y: number; a: number; s: Phaser.GameObjects.Sprite; lien: number; fait: boolean }[] = [];
  private voile!: Phaser.GameObjects.Rectangle; private rapporte = 0; private pleine = 0;
  private main: Lot | null = null; private vise = 0;

  constructor() { super('Barque'); }

  create() {
    this.preparer();
    this.zoomer(330);
    this.choses = []; this.lots = []; this.tortues = []; this.prise = null; this.echo = null; this.main = null;
    this.derniere = this.cible = -1; this.lache = this.abri = this.prochainSon = this.rapporte = this.pleine = this.sableT = this.vx = this.vy = 0; this.coque = BARQUE.coque; this.vent = hasard(0, 7);
    this.verbe = 'Grappin';
    this.creerMer();
    this.dessiner();
    this.peupler();
    this.x = this.port.x; this.y = this.port.y + 26; this.cap = Math.PI / 2;
    this.ombre = this.add.ellipse(0, 0, 40, 26, 0x123a56, 0.25).setDepth(10);
    this.bateau = this.add.image(0, 0, 'barque').setDepth(5000);
    this.heros = this.add.sprite(0, 0, 'joueur', 0).setDepth(5001).play('repos_bas');
    this.corde = this.add.graphics().setDepth(4999);
    this.voile = this.add.rectangle(0, 0, 10, 10, 0x1a1c4a).setDepth(70000).setAlpha(0);
    this.cameras.main.setBounds(0, 0, BARQUE.l * TUILE, BARQUE.h * TUILE).startFollow(this.bateau, true, 0.1, 0.1);
    this.creerMini();
    this.reveler();
    page.annonce('Approche une épave et garde le grappin serré', 3400);
  }

  // ─── La mer ─────────────────────────────────────────────────────────
  private creerMer() {
    const { l, h } = BARQUE, terre = new Uint8Array(l * h), estran = new Uint8Array(l * h);
    const cx = Math.floor(l / 2), cy = Math.floor(h / 2);
    const iles: [number, number, number][] = [[cx, cy - 6, 6]];
    for (let n = 0; n < 900 && iles.length < 15; n++) { const r = hasard(2.6, 6.5), x = hasard(9, l - 9), y = hasard(8, h - 9); if (iles.every(([a, b, c]) => Math.hypot(a - x, b - y) > c + r + 9)) iles.push([x, y, r]); }
    const hauts: [number, number, number][] = [];
    for (let n = 0; n < 600 && hauts.length < 9; n++) { const r = hasard(2.4, 4), x = hasard(8, l - 8), y = hasard(8, h - 8); if (iles.every(([a, b, c]) => Math.hypot(a - x, b - y) > c + r + 5) && hauts.every(([a, b, c]) => Math.hypot(a - x, b - y) > c + r + 6)) hauts.push([x, y, r]); }
    const bosse = (x: number, y: number, p: [number, number, number]) => { const a = Math.atan2(y - p[1], x - p[0]); return Math.hypot(x - p[0], (y - p[1]) * 1.15) - p[2] * (1 + 0.2 * Math.sin(a * 3 + p[0]) + 0.12 * Math.sin(a * 5 + p[1])); };
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < l - 2; x++) {
      const di = Math.min(...iles.map((p) => bosse(x, y, p)));
      if (di < 0) terre[y * l + x] = 1; else if (di < 2.6 || hauts.some((p) => bosse(x, y, p) < 0)) estran[y * l + x] = 1;
    }
    // Pas de pointe d'une seule case : la planche du sable ne sait pas la dessiner.
    for (let p = 0; p < 4; p++) for (const g of [terre, estran]) for (let y = 1; y < h - 1; y++) for (let x = 1; x < l - 1; x++) {
      const k = y * l + x, plein = (q: number) => (g === terre ? terre[q] : terre[q] || estran[q]) as number;
      if (g[k] && ((!plein(k - 1) && !plein(k + 1)) || (!plein(k - l) && !plein(k + l)))) g[k] = 0;
    }
    for (let k = 0; k < l * h; k++) if (terre[k]) estran[k] = 0;
    // Le ponton, au sud de la première île : son chenal reste toujours profond.
    let ty = cy; while (terre[ty * l + cx]) ty++;
    const pontonMer = [0, 1, 2, 3, 4].map((n) => ({ tx: cx, ty: ty + n }));
    for (let y = ty; y < ty + 9; y++) for (let x = cx - 3; x <= cx + 3; x++) if (!terre[y * l + x]) estran[y * l + x] = 0;
    this.port = { x: (cx + 0.5) * TUILE, y: (ty + 5) * TUILE };
    this.terre = terre; this.estran = estran;
    this.maree = dessinerSolRivage(this, { l, h, terre, estran, pontonMer } as unknown as Carte).maree;
    this.toile('planche_ponton', 16, 16, (c) => { c.fillStyle = '#5a3a2a'; c.fillRect(0, 0, 16, 16); for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#b57f4d' : '#c99159'; c.fillRect(1, k * 4, 14, 3); } });
    for (const p of pontonMer) this.add.image((p.tx + 0.5) * TUILE, (p.ty + 0.5) * TUILE, 'planche_ponton').setDepth(20);
    this.brume = this.textures.exists('brume_mer') ? this.textures.get('brume_mer') as Phaser.Textures.CanvasTexture : this.textures.createCanvas('brume_mer', l, h)!;
    const c = this.brume.getContext();
    c.globalCompositeOperation = 'copy'; c.fillStyle = 'rgba(205,220,232,.97)'; c.fillRect(0, 0, l, h); c.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 500; k++) { c.fillStyle = `rgba(${auChoix(['232,240,246', '176,198,216'])},.25)`; c.beginPath(); c.arc(hasard(0, l), hasard(0, h), hasard(2, 6), 0, 7); c.fill(); }
    this.brume.refresh();
    this.brume.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.add.image(0, 0, 'brume_mer').setOrigin(0).setScale(TUILE).setDepth(60000);
  }

  private dessiner() {
    this.toile('barque', 40, 24, (c) => {
      // Vue de dessus, la proue à droite : on la fait tourner avec le cap.
      const forme = (m: number) => { c.beginPath(); c.moveTo(2 + m, 4 + m); c.lineTo(26, 2 + m); c.quadraticCurveTo(36 - m, 5 + m, 39 - m * 1.6, 12); c.quadraticCurveTo(36 - m, 19 - m, 26, 22 - m); c.lineTo(2 + m, 20 - m); c.closePath(); c.fill(); };
      c.fillStyle = '#3f2620'; forme(0); c.fillStyle = '#c4814a'; forme(1.5); c.fillStyle = '#7a4a32'; forme(4);
      c.fillStyle = '#d99a5e'; c.fillRect(8, 5, 3, 14); c.fillRect(22, 5, 3, 14); c.fillStyle = '#e8c07c'; c.fillRect(31, 11, 5, 2);
    });
    this.toile('algue_mer', 26, 26, (c) => { for (let k = 0; k < 9; k++) { const x = 2 + (k * 7) % 22, y = 4 + (k * 11) % 18; c.fillStyle = k % 2 ? '#2f7d5c' : '#4fa36b'; c.fillRect(x, y, 3, 8); c.fillRect(x - 2, y + 2, 2, 3); c.fillRect(x + 3, y + 4, 2, 3); } });
    this.toile('bois_mer', 30, 12, (c) => { c.fillStyle = '#4a3026'; c.fillRect(1, 2, 28, 8); c.fillStyle = '#a8794e'; c.fillRect(2, 3, 25, 5); c.fillStyle = '#c99a66'; c.fillRect(4, 3, 18, 2); c.fillStyle = '#e0bb84'; c.fillRect(25, 4, 3, 4); c.fillStyle = '#7a5238'; c.fillRect(9, 0, 3, 3); });
  }

  private sorte(x: number, y: number) {
    const tx = Math.floor(x / TUILE), ty = Math.floor(y / TUILE);
    if (tx < 2 || ty < 2 || tx >= BARQUE.l - 2 || ty >= BARQUE.h - 2) return 'terre';
    const k = ty * BARQUE.l + tx;
    return this.terre[k] ? 'terre' : this.estran[k] ? 'estran' : 'mer';
  }
  /** 1 à marée haute, 0 à marée basse. */
  private niveau() { return 0.5 + 0.5 * Math.cos((this.temps / BARQUE.maree) * Math.PI * 2); }

  private peupler() {
    const mettre = (g: Genre, sur: string, n: number, reste: number, ecart = 34) => {
      for (let k = 0, e = 0; k < n && e < 9000; e++) {
        const x = hasard(40, BARQUE.l * TUILE - 40), y = hasard(40, BARQUE.h * TUILE - 40);
        if (this.sorte(x, y) !== sur || Math.hypot(x - this.port.x, y - this.port.y) < 70 || this.choses.some((c) => Math.hypot(c.x - x, c.y - y) < ecart)) continue;
        if (sur === 'estran' && ![[52, 0], [-52, 0], [0, 52], [0, -52]].some(([a, b]) => this.sorte(x + a, y + b) === 'mer')) continue; // toujours à portée depuis l'eau profonde
        const s = g === 'algues' ? this.add.image(x, y, 'algue_mer').setAlpha(0.8) : g === 'bois' ? this.add.image(x, y, 'bois_mer')
          : this.gisement(({ epave: 'epave', doree: 'epave_doree', corail: 'recif_corail', huitres: 'huitres', coquillages: 'coquillages' } as Record<string, string>)[g], x, y + 8);
        s.setDepth(100 + y);
        this.choses.push({ g, x, y, s, reste, vx: g === 'bois' ? hasard(-6, 6) : 0, vy: g === 'bois' ? hasard(-6, 6) : 0, ici: hasard(0, 6) });
        k++;
      }
    };
    mettre('doree', 'mer', 9, 3, 90); mettre('epave', 'mer', 13, 2, 70); mettre('corail', 'estran', 30, 1); mettre('huitres', 'estran', 24, 1); mettre('coquillages', 'estran', 22, 1); mettre('bois', 'mer', 46, 1);
    // Les algues poussent en champs, à traverser.
    for (let n = 0; n < 13; n++) {
      const x = hasard(80, BARQUE.l * TUILE - 80), y = hasard(80, BARQUE.h * TUILE - 80);
      for (let k = 0; k < 9; k++) { const a = x + hasard(-55, 55), b = y + hasard(-40, 40); if (this.sorte(a, b) === 'mer') this.choses.push({ g: 'algues', x: a, y: b, s: this.add.image(a, b, 'algue_mer').setAlpha(0.8).setDepth(50), reste: 1, vx: 0, vy: 0, ici: hasard(0, 6) }); }
    }
    for (let n = 0; n < 5; n++) { let x = 0, y = 0; do { x = hasard(60, BARQUE.l * TUILE - 60); y = hasard(60, BARQUE.h * TUILE - 60); } while (this.sorte(x, y) !== 'mer'); this.tortues.push({ x, y, a: hasard(0, 7), s: this.add.sprite(x, y, 'ocean_poissons', 8).setScale(1.4).setDepth(60), lien: 0, fait: false }); }
  }

  // ─── Une image ──────────────────────────────────────────────────────
  update(_t: number, ms: number) {
    if (this.fini || page.ouvert) return;
    const dt = Math.min(0.04, ms / 1000);
    this.temps += dt;
    const haute = this.niveau() > 0.45;
    this.naviguer(dt, haute);
    if (this.vient('c')) { this.ouvrirCale(); return; }
    if (this.vient('b')) this.sonner();
    this.vient('a');
    this.agir(dt, haute);
    this.vivre(dt, haute);
    this.reveler();
    if (Math.hypot(this.x - this.port.x, this.y - this.port.y) < 40 && this.lots.length) this.decharger();
    if (this.coque <= 0) { this.naufrage('La coque a cédé'); return; }
    if (this.temps >= BARQUE.duree) { this.naufrage('La nuit est tombée'); return; }
    this.afficher(dt, haute);
  }

  private naviguer(dt: number, haute: boolean) {
    const d = this.dir(), m = Math.hypot(d.x, d.y);
    this.vent += Math.sin(this.temps * 0.13) * 0.05 * dt;
    if (m > 0.1) {
      const v = Math.atan2(d.y, d.x);
      this.cap = Phaser.Math.Angle.RotateTo(this.cap, v, 3.4 * dt);
      const vent = 1 + 0.28 * Math.cos(Phaser.Math.Angle.Wrap(this.cap - this.vent));
      const algues = this.choses.some((c) => c.g === 'algues' && Math.hypot(c.x - this.x, c.y - this.y) < 20) ? 0.7 : 1;
      const vit = BARQUE.vitesse * vent * m * algues * (this.prise ? 0.35 : 1);
      this.vx += (Math.cos(this.cap) * vit - this.vx) * Math.min(1, 2.4 * dt); this.vy += (Math.sin(this.cap) * vit - this.vy) * Math.min(1, 2.4 * dt);
    } else { this.vx *= 1 - 1.1 * dt; this.vy *= 1 - 1.1 * dt; }
    const bloque = (x: number, y: number) => { const s = this.sorte(x, y); return s === 'terre' || (s === 'estran' && !haute); };
    const coince = bloque(this.x, this.y);
    const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt, r = 9;
    const heurte = !coince && (bloque(nx + Math.sign(this.vx) * r, this.y) || bloque(this.x, ny + Math.sign(this.vy) * r));
    if (heurte) {
      if (Math.hypot(this.vx, this.vy) > 84 && this.temps > this.abri) this.choc('La coque racle !');
      if (bloque(nx + Math.sign(this.vx) * r, this.y)) this.vx *= -0.4;
      if (bloque(this.x, ny + Math.sign(this.vy) * r)) this.vy *= -0.4;
      return;
    }
    this.x = nx; this.y = ny;
    if (coince) {
      // La mer s'est retirée sous la barque : elle glisse vers l'eau la plus proche.
      for (let ray = 16; ray < 200; ray += 12) for (let a = 0; a < 6.28; a += 0.4) if (!bloque(this.x + Math.cos(a) * ray, this.y + Math.sin(a) * ray)) { this.x += Math.cos(a) * 45 * dt; this.y += Math.sin(a) * 45 * dt; return; }
    }
  }
  private choc(t: string) { this.coque--; this.abri = this.temps + 1.5; this.cameras.main.shake(220, 0.008); ctx.son('creak1', 0.8); this.mot(t, this.x, this.y - 30, '#ff9a8a', 12); }

  // ─── Récolter ───────────────────────────────────────────────────────
  private possible(c: Chose, haute: boolean) {
    const r = Math.hypot(c.x - this.x, c.y - this.y);
    if (c.g === 'algues') return false;
    if (c.g === 'corail' || c.g === 'huitres' || c.g === 'coquillages') return !haute && r < 66;
    return r < 86;
  }
  private agir(dt: number, haute: boolean) {
    const tient = this.tient('a');
    // La corde : on tire tant qu'on appuie, elle chauffe ; trop tendue, elle casse.
    if (this.prise) {
      const p = this.prise, dur = p.c.g === 'doree' ? 1 : 0.8;
      if (tient) { p.k += dt / (dur * 1.5); p.tension += (46 + 26 * Math.sin(this.temps * 3.1 + p.c.ici) + (p.c.g === 'doree' ? 16 : 0)) * dt; } else p.tension -= 85 * dt;
      p.tension = Math.max(0, p.tension);
      if (p.tension >= BARQUE.corde) { this.prise = null; this.lache = this.temps + 1.6; ctx.son('creak1', 0.7); this.mot('La corde lâche !', this.x, this.y - 30, '#ff9a8a', 12); return; }
      if (Math.hypot(p.c.x - this.x, p.c.y - this.y) > 130) { this.prise = null; return; }
      if (p.k >= 1) { this.prise = null; this.remonter(p.c); }
      return;
    }
    const c = this.choses.filter((q) => this.possible(q, haute)).sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0];
    const sable = !c && this.presDuSable();
    this.verbe = c ? (c.g === 'bois' || c.g === 'epave' || c.g === 'doree' ? 'Grappin' : 'Cueillir') : sable ? 'Draguer' : 'Grappin';
    if (!tient || this.temps < this.lache) { if (!tient) this.sableT = 0; return; }
    if (c && (c.g === 'epave' || c.g === 'doree')) { this.prise = { c, k: 0, tension: 0 }; ctx.son('metalLatch', 0.6); return; }
    if (c) { this.lache = this.temps + 0.45; this.remonter(c); return; }
    if (sable) {
      this.sableT += dt;
      if (this.sableT > 0.85) { this.sableT = 0; this.embarquer('sable', entier(3, 4), this.x, this.y); ctx.son('blup_1', 0.4); }
    }
  }
  private presDuSable() { return [[0, 0], [26, 0], [-26, 0], [0, 26], [0, -26]].some(([a, b]) => this.sorte(this.x + a, this.y + b) === 'estran'); }

  private remonter(c: Chose) {
    const e = (id: string, a: number, b: number) => this.embarquer(id, entier(a, b), c.x, c.y);
    let ok = true;
    if (c.g === 'bois') ok = e('bois_flotte', 3, 5);
    else if (c.g === 'epave') { ok = e('bois_flotte', 4, 6); if (Math.random() < 0.4) e('planche', 1, 2); }
    else if (c.g === 'doree') { ok = e('planche', 2, 3); if (Math.random() < 0.5) e('piece_ancienne', 1, 2); }
    else if (c.g === 'corail') { ok = e('corail', 2, 3); if (Math.random() < 0.2) e('perle', 1, 1); }
    else if (c.g === 'huitres') { ok = e('coquillage', 1, 2); if (Math.random() < 0.45) e('perle', 1, 1); }
    else if (c.g === 'coquillages') ok = e('coquillage', 2, 3);
    if (!ok) return; // plus de place : la prise reste à l'eau
    ctx.son('blup_2', 0.5);
    jouerFx(this, 'vapeur', c.x, c.y, { teinte: 'givre', taille: 44, alpha: 0.7 });
    if (--c.reste > 0) return;
    this.tweens.add({ targets: c.s, x: this.x, y: this.y, scale: 0.2, alpha: 0, duration: 320, onComplete: () => c.s.destroy() });
    this.choses.splice(this.choses.indexOf(c), 1);
  }

  /** Range un lot tout seul : d'abord sur une pile du même genre, sinon à la première place qui convient. */
  private embarquer(id: string, n: number, x: number, y: number): boolean {
    const f = FORMES[id];
    let reste = n;
    for (const l of this.lots) if (l.id === id && l.n < f.pile) { const q = Math.min(reste, f.pile - l.n); l.n += q; reste -= q; if (!reste) break; }
    while (reste > 0) {
      const lot = this.placer(id, Math.min(reste, f.pile));
      if (!lot) break;
      reste -= lot.n;
    }
    const pris = n - reste;
    if (pris) this.mot(`+${pris} ${RESSOURCE[id].nom}`, x, y - 12);
    if (reste && this.temps > this.pleine) { this.pleine = this.temps + 4; page.annonce('La cale est pleine. Range-la, ou rentre au ponton', 3000); ctx.son('bip_1', 0.6); }
    this.majCale();
    return pris > 0;
  }
  private placer(id: string, n: number): Lot | null {
    let forme = FORMES[id].cases;
    for (let r = 0; r < 4; r++) {
      for (let y = 0; y < COTE; y++) for (let x = 0; x < COTE; x++) if (this.tient25(forme, x, y)) { const l: Lot = { id, n, forme, x, y }; this.lots.push(l); return l; }
      forme = tourner(forme);
    }
    return null;
  }
  private tient25(f: [number, number][], x: number, y: number) { return f.every(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < COTE && y + b < COTE && !this.lotEn(x + a, y + b)); }
  private lotEn(x: number, y: number) { return this.lots.find((l) => l.forme.some(([a, b]) => l.x + a === x && l.y + b === y)); }
  private majCale() {
    const b: Record<string, number> = {};
    for (const l of this.lots) b[l.id] = (b[l.id] ?? 0) + l.n;
    page.butin(b);
  }

  private decharger() {
    const cases = this.lots.reduce((s, l) => s + l.forme.length, 0);
    this.lots.forEach((l, k) => this.gagner(l.id, l.n, this.port.x, this.port.y - 40, k % 5));
    this.rapporte += cases;
    this.lots = [];
    this.coque = BARQUE.coque;
    ctx.son('handleCoins', 0.7);
    page.annonce(`${cases} cases déchargées, coque réparée`);
    this.majCale();
  }

  // ─── La cale ────────────────────────────────────────────────────────
  private ouvrirCale() { this.main = null; this.vise = 0; this.scene.pause(); ctx.son('dropLeather', 0.5); this.dessinerCale(); }
  private dessinerCale() {
    const main = this.main;
    const cases = Array.from({ length: COTE * COTE }, (_, k) => {
      const l = this.lotEn(k % COTE, Math.floor(k / COTE)), tete = l && l.y * COTE + l.x + l.forme[0][1] * COTE + l.forme[0][0] === k;
      return `<button class="case" data-e="k${k}" ${k === this.vise ? 'data-premier' : ''} style="${l ? `background:${FOND[l.id]}` : ''}" aria-label="${l ? RESSOURCE[l.id].nom : 'vide'}">${l ? `<img src="${urlIcone(l.id)}" alt="" style="opacity:${tete ? 1 : 0.35}">${tete ? `<span>${l.n}</span>` : ''}` : ''}</button>`;
    }).join('');
    const pile = main ? `<b>${RESSOURCE[main.id].nom} ×${main.n}</b><br>Choisis où le poser.` : 'Touche un lot pour le prendre, puis la case où le poser.';
    page.fenetre(`<div class="e-boite" style="--c:#2f9fb0"><h2>La cale</h2><div class="e-cale"><div class="grille" style="grid-template-columns:repeat(${COTE},auto)">${cases}</div>
      <div><p>${pile}</p><p class="e-boutons">${main ? '<button data-e="tourne">Tourner</button><button data-e="jette">Jeter à l’eau</button>' : ''}<button data-e="non" class="fort">${main ? 'Reposer et fermer' : 'Reprendre la mer'}</button></p></div></div></div>`, {
      non: () => { if (main) this.reposer(main); this.main = null; this.majCale(); page.fermer(); entrees.capturerTout(); this.scene.resume(); },
      tourne: () => { if (this.main) this.main = { ...this.main, forme: tourner(this.main.forme) }; this.dessinerCale(); },
      jette: () => { this.main = null; ctx.son('blup_1', 0.6); this.majCale(); this.dessinerCale(); },
      ...Object.fromEntries(Array.from({ length: COTE * COTE }, (_, k) => [`k${k}`, () => this.toucherCase(k)])),
    });
    // La place que prendrait le lot tenu, sous le curseur.
    const boutons = [...document.querySelectorAll<HTMLElement>('.e-cale .case')];
    const montrer = (k: number) => {
      this.vise = k;
      boutons.forEach((b) => b.classList.remove('ok', 'non'));
      if (!main) return;
      const x = k % COTE, y = Math.floor(k / COTE), ok = this.tient25(main.forme, x, y);
      for (const [a, b] of main.forme) if (x + a < COTE && y + b < COTE) boutons[(y + b) * COTE + x + a].classList.add(ok ? 'ok' : 'non');
    };
    boutons.forEach((b, k) => { b.addEventListener('pointerenter', () => montrer(k)); b.addEventListener('focus', () => montrer(k)); });
    montrer(this.vise);
  }
  /** Referme avec un lot en main : il retourne à sa place s'il y tient encore, sinon où il peut, dans son sens d'origine. */
  private reposer(l: Lot) {
    if (this.tient25(l.forme, l.x, l.y)) { this.lots.push(l); return; }
    if (this.placer(l.id, l.n)) return;
    for (let k = 0, f = l.forme; k < 4; k++, f = tourner(f)) if (this.tient25(f, l.x, l.y)) { this.lots.push({ ...l, forme: f }); return; }
  }
  private toucherCase(k: number) {
    const x = k % COTE, y = Math.floor(k / COTE);
    this.vise = k;
    if (this.main) {
      if (!this.tient25(this.main.forme, x, y)) { ctx.son('bip_1', 0.5); return; }
      this.lots.push({ ...this.main, x, y }); this.main = null; ctx.son('dropLeather', 0.5);
    } else { const l = this.lotEn(x, y); if (!l) return; this.lots.splice(this.lots.indexOf(l), 1); this.main = l; ctx.son('cloth1', 0.5); }
    this.majCale();
    this.dessinerCale();
  }

  // ─── La vie de la mer ───────────────────────────────────────────────
  private vivre(dt: number, haute: boolean) {
    for (const c of [...this.choses]) {
      if (c.g === 'bois') {
        const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
        if (this.sorte(nx, ny) === 'mer') { c.x = nx; c.y = ny; } else { c.vx *= -1; c.vy *= -1; }
        if (c.s.active) c.s.setPosition(c.x, c.y + Math.sin(this.temps * 2 + c.ici) * 1.5).setAngle(Math.sin(this.temps + c.ici) * 8);
      } else if (c.g === 'algues' && Math.hypot(c.x - this.x, c.y - this.y) < 17) this.filet(c);
      else if (c.g === 'corail' || c.g === 'huitres' || c.g === 'coquillages') c.s.setAlpha(haute ? 0.35 : 1);
    }
    // Rester près d'une tortue assez longtemps, et elle te remercie.
    for (const t of this.tortues) {
      t.a += Math.sin(this.temps * 0.4 + t.x * 0.01) * 0.5 * dt;
      const nx = t.x + Math.cos(t.a) * 34 * dt, ny = t.y + Math.sin(t.a) * 34 * dt;
      if (this.sorte(nx + Math.cos(t.a) * 20, ny + Math.sin(t.a) * 20) === 'mer') { t.x = nx; t.y = ny; } else t.a += 2.4 * dt;
      const pres = !t.fait && Math.hypot(t.x - this.x, t.y - this.y) < 62;
      t.lien = Phaser.Math.Clamp(t.lien + (pres ? dt / 6 : -dt / 8), 0, 1);
      t.s.setPosition(t.x, t.y).setFlipX(Math.cos(t.a) < 0);
      if (t.lien >= 1) { t.fait = true; t.lien = 0; ctx.son('flute_2', 0.7); this.gagner('essence_marine', 3, t.x, t.y); page.annonce('La tortue te confie son essence'); this.majCale(); this.tweens.add({ targets: t.s, alpha: 0.35, duration: 600 }); }
    }
  }
  private filet(c: Chose) {
    if (!this.embarquer('algue', entier(1, 2), c.x, c.y)) return;
    ctx.son('cloth1', 0.2);
    c.s.destroy();
    this.choses.splice(this.choses.indexOf(c), 1);
  }

  private sonner() {
    if (this.temps < this.prochainSon) return;
    this.prochainSon = this.temps + 0.5;
    this.cible = (this.cible + 1) % CONQUE.length;
    const [id, genres] = CONQUE[this.cible];
    ctx.son('flute_1', 0.7);
    const c = this.choses.filter((q) => genres.includes(q.g)).sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0];
    if (!c) { page.annonce(`Plus de ${RESSOURCE[id].nom.toLowerCase()} dans ces eaux`); return; }
    this.echo = { x: c.x, y: c.y, t: this.temps, id };
    page.annonce(`La conque répond : ${RESSOURCE[id].nom.toLowerCase()}`);
  }

  private reveler() {
    const tx = Math.floor(this.x / TUILE), ty = Math.floor(this.y / TUILE), k = ty * BARQUE.l + tx;
    if (k === this.derniere) return;
    this.derniere = k;
    const c = this.brume.getContext(), R = BARQUE.vue * 1.9;
    c.globalCompositeOperation = 'destination-out';
    const g = c.createRadialGradient(tx, ty, R * 0.6, tx, ty, R);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(tx - R, ty - R, R * 2, R * 2);
    c.globalCompositeOperation = 'source-over';
    this.brume.refresh();
    this.dessinerMini();
  }
  private creerMini() {
    const { l, h } = BARQUE;
    const f = this.fondMini = document.createElement('canvas'); f.width = l; f.height = h;
    const c = f.getContext('2d')!;
    for (let k = 0; k < l * h; k++) { c.fillStyle = this.terre[k] ? '#e8cf92' : this.estran[k] ? '#8fd0c8' : '#3f8fb8'; c.fillRect(k % l, Math.floor(k / l), 1, 1); }
    c.fillStyle = '#c0563f'; c.fillRect(this.port.x / TUILE - 1.5, this.port.y / TUILE - 1.5, 4, 4);
    this.mini = document.createElement('canvas'); this.mini.width = l; this.mini.height = h; this.mini.className = 'e-mini';
    document.querySelector('#e-hud')!.append(this.mini);
  }
  private dessinerMini() {
    const c = this.mini?.getContext('2d');
    if (!c) return;
    c.drawImage(this.fondMini, 0, 0);
    c.drawImage(this.brume.getSourceImage() as HTMLCanvasElement, 0, 0);
    c.fillStyle = '#c0563f'; c.fillRect(this.port.x / TUILE - 1.5, this.port.y / TUILE - 1.5, 4, 4);
    c.fillStyle = '#2a1f2e'; c.fillRect(this.x / TUILE - 2, this.y / TUILE - 2, 5, 5); c.fillStyle = '#fff'; c.fillRect(this.x / TUILE - 1, this.y / TUILE - 1, 3, 3);
  }

  protected quitter() { this.scene.resume(); if (Math.hypot(this.x - this.port.x, this.y - this.port.y) < 60) { this.decharger(); this.bilan('Retour au ponton', 'Tout est à terre.'); } else this.naufrage('Tu rentres à la rame'); }
  private naufrage(titre: string) {
    let perdu = 0;
    for (const l of this.lots) { const g = Math.floor(l.n / 2); perdu += l.n - g; if (g) this.butin[l.id] = (this.butin[l.id] ?? 0) + g; }
    this.bilan(titre, perdu ? `Tu n’étais pas au ponton : ${perdu} prises de la cale sont perdues.` : 'La cale était vide, rien n’est perdu.');
  }
  private bilan(t: string, x: string) { this.finir(t, x, [['Cases rapportées', String(this.rapporte)]], this.rapporte); }

  private afficher(dt: number, haute: boolean) {
    const n = this.niveau(), roulis = Math.sin(this.temps * 2.2) * 1.2;
    this.maree.forEach((m) => m.setAlpha(Phaser.Math.Clamp((n - 0.25) / 0.4, 0, 0.86)));
    this.bateau.setPosition(this.x, this.y + roulis).setRotation(this.cap).setAlpha(this.temps < this.abri && Math.floor(this.temps * 12) % 2 ? 0.5 : 1);
    this.ombre.setPosition(this.x + 2, this.y + 5);
    const cx = Math.cos(this.cap), cy = Math.sin(this.cap), sens = Math.abs(cx) > 0.7 ? (cx < 0 ? 'gauche' : 'droite') : cy < 0 ? 'haut' : 'bas';
    this.heros.setPosition(this.x - cx * 5, this.y - 7 + roulis - cy * 4).play(`repos_${sens}`, true);
    if (Math.hypot(this.vx, this.vy) > 30 && Math.random() < 0.3) { const e = this.add.ellipse(this.x - cx * 18 + hasard(-4, 4), this.y - cy * 18 + hasard(-4, 4), 5, 3, 0xffffff, 0.7).setDepth(40); this.tweens.add({ targets: e, scale: 3, alpha: 0, duration: 900, onComplete: () => e.destroy() }); }
    const g = this.corde.clear();
    if (this.prise) {
      const p = this.prise, t = p.tension / BARQUE.corde, coul = t > 0.75 ? 0xff5a4a : t > 0.45 ? 0xffc14a : 0x9be86a;
      g.lineStyle(2, coul, 1).lineBetween(this.x + cx * 14, this.y + cy * 14, p.c.x, p.c.y);
      g.fillStyle(0x2a1f2e, 0.85).fillRect(this.x - 25, this.y - 38, 50, 13).fillStyle(coul, 1).fillRect(this.x - 23, this.y - 36, 46 * Math.min(1, t), 4).fillStyle(0xfff6dc, 1).fillRect(this.x - 23, this.y - 30, 46 * Math.min(1, p.k), 3);
    }
    for (const t of this.tortues) if (t.lien > 0.02) g.lineStyle(3, 0x8ff5d2, 1).beginPath().arc(t.x, t.y, 17, -1.57, -1.57 + t.lien * 6.28).strokePath();
    if (this.echo && this.temps - this.echo.t < 9) {
      const dx = this.echo.x - this.x, dy = this.echo.y - this.y, l = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), r = Math.min(l, 52 + Math.sin(this.temps * 6) * 3), px = this.x + Math.cos(a) * r, py = this.y + Math.sin(a) * r;
      g.fillStyle(0xfff6dc, 1).fillTriangle(px + Math.cos(a) * 9, py + Math.sin(a) * 9, px + Math.cos(a + 2.4) * 7, py + Math.sin(a + 2.4) * 7, px + Math.cos(a - 2.4) * 7, py + Math.sin(a - 2.4) * 7);
      if (l < 60) this.echo = null;
    }
    const nuit = Phaser.Math.Clamp((this.temps - BARQUE.duree + 80) / 80, 0, 1), cam = this.cameras.main.worldView;
    this.voile.setPosition(cam.centerX, cam.centerY).setSize(cam.width + 20, cam.height + 20).setDisplaySize(cam.width + 20, cam.height + 20).setAlpha(nuit * 0.5);
    if (nuit > 0 && nuit - dt / 80 <= 0) page.annonce('Le soir tombe. Pense à rentrer au ponton', 3600);
    const places = this.lots.reduce((s, l) => s + l.forme.length, 0), t = nomTouche('a');
    const but: Partial<Record<string, string>> = { Grappin: 'Lancer le grappin (garde appuyé)', Cueillir: 'Cueillir', Draguer: 'Draguer le sable (garde appuyé)' };
    const pres = this.choses.some((c) => this.possible(c, haute)) || this.presDuSable();
    ctx.ui.invite(this.prise ? 'Garde appuyé pour tirer, relâche avant que la corde soit rouge' : pres ? `${t ? `[${t}] ` : ''}${but[this.verbe]}` : null);
    page.jauges([{ nom: 'Avant la nuit', v: 1 - this.temps / BARQUE.duree, classe: this.temps > BARQUE.duree - 80 ? 'rouge' : 'or' }, { nom: 'Coque', v: this.coque / BARQUE.coque, classe: this.coque < 3 ? 'rouge' : '' }, { nom: haute ? 'Marée haute' : 'Marée basse : cueille les récifs', v: Math.round(n * 20) / 20, classe: 'bleu' }]);
    const fleche = `<span title="Vent" style="display:inline-block;transform:rotate(${Math.round(this.vent * 57.3)}deg)">➤</span>`;
    page.but(`<span>Vent ${fleche}</span><span>Cale ${places}/${COTE * COTE}</span>${this.rapporte ? `<span class="multi">${this.rapporte} rapportées</span>` : ''}`);
  }
}

/** Un quart de tour, ramené contre le bord. */
function tourner(f: [number, number][]): [number, number][] {
  const r = f.map(([x, y]) => [-y, x] as [number, number]), mx = Math.min(...r.map((p) => p[0])), my = Math.min(...r.map((p) => p[1]));
  return r.map(([x, y]) => [x - mx, y - my] as [number, number]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
