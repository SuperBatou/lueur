// Plaine Astrale : le billard de gravité. On vise, on se lance, et les astres courbent le vol. Ce que l'on traverse en vol se
// compte à l'atterrissage, multiplié par les étoiles reliées. Tomber dans le vide, c'est perdre le vol, rien de plus.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { ROYAUME } from '../data/monde.ts';
import { jouerFx } from '../monde/fx.ts';
import { lueurDouce } from '../monde/commun.ts';
import { entrees } from '../entrees.ts';
import { don, page } from './page.ts';
import { Essai, auChoix, entier, hasard, nomTouche } from './socle.ts';

type Pouvoir = 'attire' | 'repousse' | 'double' | 'porte';
interface Astre { x: number; y: number; r: number; /** poids : 1 pour une planète moyenne */ m: number; genre: 'planete' | 'trou' | Pouvoir; o: Phaser.GameObjects.GameObject[]; use?: boolean }
type Genre = 'quartz' | 'spore' | 'meteorite' | 'grand' | 'nebuleuse' | 'follet' | 'etoile';
interface Butin { g: Genre; x: number; y: number; r: number; s: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite; orbite?: { a: Astre; angle: number; d: number; v: number }; pris: boolean; t: number }

export const ASTRES = { lancers: 14, souffles: 3, min: 130, max: 330, g: 560, vide: 50, etoile: 0.5, chute: 420, largeur: 300 };
const POUVOIRS: Record<Pouvoir, { nom: string; couleur: number; aide: string }> = {
  attire: { nom: 'Astre ami', couleur: 0x7fd8ff, aide: 'une petite planète où se poser' }, repousse: { nom: 'Astre ressort', couleur: 0xff8f7a, aide: 'il te renvoie plus fort' },
  double: { nom: 'Astre miroir', couleur: 0xffe28a, aide: 'il double le butin du vol' }, porte: { nom: 'Astre porte', couleur: 0xc79bff, aide: 'il te jette plus haut' },
};

/** Le petit cosmonaute, au repos puis en vol (le bras levé), en pixels : 16 × 19. */
const TENUE: Record<string, string> = { k: '#2a2148', b: '#ffffff', g: '#c9cfe6', v: '#2b4a8c', c: '#8fe0ff', o: '#ff9a3c', r: '#e2503c', s: '#8a90b4' };
const CORPS = ['....kkkkkkk.....', '...kbbbbbbbk....', '..kbbbbbbbbbk...', '.kbbkkkkkkkgbk..', '.kbkvvvvvvvkgk..', '.kbkvccvvvvkgk..', '.kbkvcvvvvvkgk..', '.kbkvvvvvvvkgk..', '.kbbkkkkkkkggk..', '..kbbbbbbbggk...', '...kkkkkkkkk....'];
const REPOS = [...CORPS, '.kskoooooooksk..', '.kbbkbrbcbkbbk..', '.kbbkbbbbgkbbk..', '.kookbbbbgkook..', '..kkkoooookkk...', '...kbbkkbbk.....', '...kbbkkbbk.....', '...koookoook....'];
const VOL = ['kkk.kkkkkkk.kkk.', 'kook'.padEnd(4) + 'bbbbbbb' + 'kook.', 'kbbkbbbbbbbkbbk.', ...CORPS.slice(3, 9), '..kbbbbbbbggk...', '...kkkkkkkkk....', '..skooooooks....', '..skbrbcbgks....', '...kbbbbbgk.....', '...kooooook.....', '..kbbk..kbbk....', '.kbbk....kbbk...', '.kook....kook...'];

export class Astres extends Essai {
  readonly activite = 'astres' as const;
  readonly musique = ROYAUME.astral.musique;
  readonly gestes = { a: { nom: () => (this.sur ? 'Lancer' : 'Souffle') }, b: { nom: 'Poser', visible: () => !!this.sur && this.poche.length > 0 }, c: { nom: 'Astre', visible: () => this.poche.length > 1 } };
  private astres: Astre[] = []; private butins: Butin[] = [];
  private x = 0; private y = 0; private vx = 0; private vy = 0; private face = -Math.PI / 2;
  private sur: Astre | null = null; private dernier!: Astre;
  private angle = -Math.PI / 2; private force = 0.7;
  private heros!: Phaser.GameObjects.Image; private aura!: Phaser.GameObjects.Image; private pointilles!: Phaser.GameObjects.Graphics; private liens!: Phaser.GameObjects.Graphics; private vif!: Phaser.GameObjects.Graphics; private reperes!: Phaser.GameObjects.Graphics;
  private fond: Phaser.GameObjects.TileSprite[] = [];
  private haut = 0; private lancers = 0; private souffles = 0; private vol: Record<string, number> = {}; private etoiles: { x: number; y: number }[] = []; private double = 1;
  private altitude = 0; private palier = 1; private constellations = 0; private plusBelle = 0;
  private poche: Pouvoir[] = []; private debutVol = 0; private immunite = 0; private quitte: Astre | null = null;
  private tire: { x: number; y: number } | null = null; private traine: { x: number; y: number }[] = [];
  private regard = { x: 0, y: 0 };

  constructor() { super('Astres'); }

  create() {
    this.preparer();
    this.zoomer(430);
    this.astres = []; this.butins = []; this.etoiles = []; this.vol = {}; this.poche = ['attire']; this.traine = []; this.tire = null; this.quitte = null;
    this.haut = 60; this.lancers = ASTRES.lancers; this.double = 1; this.altitude = 0; this.palier = 1; this.constellations = this.plusBelle = this.debutVol = this.immunite = 0;
    this.angle = -Math.PI / 2; this.force = 0.7; this.vx = this.vy = 0;
    this.cameras.main.setBackgroundColor('#15122e');
    this.fond = [0, 1].map((n) => this.add.tileSprite(0, 0, 3600, 3600, this.toile(`ciel_${n}`, 256, 256, (c) => {
      for (let k = 0; k < (n ? 26 : 70); k++) { c.fillStyle = auChoix(n ? ['#cfc4ff', '#fff3cf'] : ['#4a4380', '#6a5fa8', '#3a3568']); const t = n && Math.random() < 0.3 ? 2 : 1; c.fillRect(Math.floor(Math.random() * 255), Math.floor(Math.random() * 255), t, t); }
    })).setScrollFactor(0).setDepth(-1000 + n));
    this.liens = this.add.graphics().setDepth(-10); this.vif = this.add.graphics().setDepth(500); this.reperes = this.add.graphics().setDepth(-25); this.pointilles = this.add.graphics().setDepth(499);
    const base = this.planete(0, 40, 40);
    this.generer();
    this.aura = lueurDouce(this, 0, 0, 0xbfa8ff, 30, 599) as unknown as Phaser.GameObjects.Image;
    const tenue = (cle: string, l: string[]) => this.toile(cle, 16, 19, (c) => l.forEach((r, y) => [...r].forEach((p, x) => { if (TENUE[p]) { c.fillStyle = TENUE[p]; c.fillRect(x, y, 1, 1); } })));
    tenue('cosmonaute_vol', VOL);
    this.heros = this.add.image(0, 0, tenue('cosmonaute', REPOS)).setOrigin(0.45, 0.95).setScale(1.25).setDepth(600);
    this.poserSur(base, -Math.PI / 2);
    this.regard = { x: 0, y: this.y - 60 };
    // La fronde : on tire en arrière, on lâche. N'importe où sur l'écran.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.sur) this.tire = { x: p.x, y: p.y }; else { const m = this.sousPointeur(p); this.souffler(m.x, m.y); } });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.tire || !this.sur) { this.tire = null; return; }
      const d = Math.hypot(p.x - this.tire.x, p.y - this.tire.y);
      this.tire = null;
      if (d > 22) this.lancer();
    });
    page.annonce('Vise, et laisse la gravité courber ton vol', 3200);
    page.legende([['bon', 'Cerclé d’or : traverse-le'], ['vif', 'Orange : lance-toi plus fort'], ['etoile', 'Étoiles : multiplient le butin'], ['mal', 'Trou noir et vide : vol perdu']]);
  }

  // ─── Le ciel ────────────────────────────────────────────────────────
  private planete(x: number, y: number, r: number, genre: Astre['genre'] = 'planete'): Astre {
    const a: Astre = { x, y, r, m: r / 25, genre, o: [] };
    const teinte = genre === 'planete' ? auChoix([['#5f4f9c', '#8a76cf', '#b6a4ee'], ['#3f6a94', '#5f97c0', '#9bd0e4'], ['#8d4f83', '#c073ac', '#eba9cf'], ['#54736b', '#7fa694', '#bcdcb7']])
      : genre === 'trou' ? ['#05040c', '#0c0918', '#1b1233'] : ['#2a2350', '#' + POUVOIRS[genre as Pouvoir].couleur.toString(16).padStart(6, '0'), '#ffffff'];
    const D = Math.ceil(r) * 2 + 2, cle = `astre_${genre}_${Math.ceil(r)}_${teinte[1]}`;
    this.toile(cle, D, D, (c) => {
      for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) {
        const dx = i + 0.5 - D / 2, dy = j + 0.5 - D / 2, d = Math.hypot(dx, dy);
        if (d > r) continue;
        const l = Math.hypot(dx + r * 0.35, dy + r * 0.4) / r + (((i * 7 + j * 13) % 5) - 2) * 0.025;
        c.fillStyle = d > r - 1.3 ? '#1d1838' : l < 0.45 ? teinte[2] : l < 1.02 ? teinte[1] : teinte[0];
        c.fillRect(i, j, 1, 1);
      }
      if (genre === 'planete') for (let k = 0; k < r / 4; k++) { const q = Math.random() * 6.28, e = Math.random() * r * 0.65, t = 2 + Math.random() * r * 0.13; c.fillStyle = teinte[0]; c.beginPath(); c.arc(D / 2 + Math.cos(q) * e, D / 2 + Math.sin(q) * e, t, 0, 7); c.fill(); }
    });
    const halo = lueurDouce(this, x, y, genre === 'trou' ? 0xff6a4a : genre === 'planete' ? 0x8f7fe0 : POUVOIRS[genre as Pouvoir].couleur, r * 2.1, -50) as unknown as Phaser.GameObjects.Image;
    a.o = [halo, this.add.image(x, y, cle).setDepth(0)];
    if (genre === 'trou') { a.m = 1.5; const an = this.add.ellipse(x, y, r * 4, r * 1.4).setStrokeStyle(3, 0xffa25c, 0.9).setDepth(1); this.tweens.add({ targets: an, angle: 360, duration: 5000, repeat: -1 }); a.o.push(an); }
    this.astres.push(a);
    return a;
  }

  private mettre(g: Genre, x: number, y: number, orbite?: Butin['orbite']) {
    const s = g === 'quartz' ? this.gisement('amas_quartz', x, y) : g === 'spore' ? this.gisement('champignons_astraux', x, y) : g === 'meteorite' ? this.gisement('meteorite', x, y).setScale(1.3)
      : g === 'grand' ? this.gisement('grand_meteore', x, y).setScale(1.2) : g === 'nebuleuse' ? this.add.image(x, y, this.dessinNebuleuse()).setAlpha(0.75) : g === 'follet' ? this.add.sprite(x, y, 'astral_feu_follet').play('feu_follet').setScale(1.3)
        : this.add.image(x, y, this.toile('etoile_lien', 15, 15, (c) => { c.fillStyle = '#ffe9a0'; c.fillRect(7, 0, 1, 15); c.fillRect(0, 7, 15, 1); c.fillRect(5, 3, 5, 9); c.fillRect(3, 5, 9, 5); c.fillStyle = '#ffffff'; c.fillRect(6, 5, 3, 5); c.fillRect(5, 6, 5, 3); }));
    s.setOrigin(0.5).setDepth(g === 'nebuleuse' ? -20 : 20);
    if (g === 'etoile') this.tweens.add({ targets: s, scale: { from: 0.85, to: 1.15 }, duration: 900, yoyo: true, repeat: -1 });
    this.butins.push({ g, x, y, r: ({ quartz: 15, spore: 15, meteorite: 17, grand: 26, nebuleuse: 44, follet: 17, etoile: 21 } as Record<Genre, number>)[g], s, orbite, pris: false, t: 0 });
  }
  private dessinNebuleuse() {
    return this.toile('nebuleuse', 100, 76, (c) => { for (let k = 0; k < 420; k++) { const a = Math.random() * 6.28, r = Math.pow(Math.random(), 0.7); c.fillStyle = auChoix(['rgba(255,140,210,.45)', 'rgba(150,120,255,.45)', 'rgba(110,220,255,.4)', 'rgba(255,230,250,.6)']); const t = Math.random() < 0.6 ? 4 : 2; c.fillRect(Math.round((48 + Math.cos(a) * r * 44) / 2) * 2, Math.round((36 + Math.sin(a) * r * 33) / 2) * 2, t, t); } });
  }

  private libre(x: number, y: number, r: number) { return this.astres.every((a) => Math.hypot(a.x - x, a.y - y) > a.r + r) && this.butins.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r * 0.6); }
  private generer() {
    const L = ASTRES.largeur;
    while (this.haut > this.y - 900) {
      const y = this.haut -= 150, alt = -y, dur = Math.min(1, alt / 5000);
      if (alt < 60) continue;
      // Au moins une planète par bande, puis de quoi remplir le vol.
      const n = Math.random() < 0.55 - dur * 0.35 ? 2 : 1, x0 = hasard(-L + 60, L - 60);
      for (let k = 0; k < n; k++) {
        const x = k ? (x0 > 0 ? x0 - hasard(190, 270) : x0 + hasard(190, 270)) : x0, yy = y + hasard(-35, 35), r = hasard(16, 32 - dur * 8);
        if (!this.libre(x, yy, r + 26)) continue;
        const a = this.planete(x, yy, r);
        const nb = entier(1, 3);
        for (let q = 0; q < nb; q++) { const angle = hasard(0, 6.28), d = r + hasard(24, 40), g = auChoix<Genre>(['quartz', 'quartz', 'spore', 'follet', 'quartz']); this.mettre(g, x + Math.cos(angle) * d, yy + Math.sin(angle) * d, { a, angle, d, v: hasard(-0.5, 0.5) * (g === 'follet' ? 2.4 : 1) }); }
      }
      const essai = (g: Genre, chance: number, r: number) => { if (Math.random() > chance) return; for (let e = 0; e < 8; e++) { const x = hasard(-L + 20, L - 20), yy = y + hasard(-75, 75); if (this.libre(x, yy, r)) { this.mettre(g, x, yy); return; } } };
      essai('etoile', 0.8, 24);
      // Des guirlandes d'étoiles : le tracé d'un beau vol, à condition de trouver l'angle.
      if (Math.random() < 0.6) {
        let sx = hasard(-L * 0.7, L * 0.7), sy = y + 60, a = -Math.PI / 2 + hasard(-0.7, 0.7);
        const courbe = hasard(-0.28, 0.28);
        for (let k = entier(3, 5); k > 0; k--) { if (this.libre(sx, sy, 20)) this.mettre('etoile', sx, sy); a += courbe; sx += Math.cos(a) * 62; sy += Math.sin(a) * 62; }
      }
      essai('meteorite', 0.65, 28); essai('spore', 0.5, 24); essai('quartz', 0.5, 24); essai('nebuleuse', 0.38, 55); essai('grand', 0.12 + dur * 0.25, 40);
      if (alt > 1300 && Math.random() < 0.16 + dur * 0.2) { const x = hasard(-L, L); if (this.libre(x, y + 60, 80)) this.planete(x, y + 60, 13, 'trou'); }
    }
  }

  // ─── Viser et se lancer ─────────────────────────────────────────────
  private poserSur(a: Astre, angle: number) {
    this.sur = this.dernier = a; this.face = angle;
    this.x = a.x + Math.cos(angle) * a.r; this.y = a.y + Math.sin(angle) * a.r;
    this.vx = this.vy = 0; this.souffles = ASTRES.souffles; this.traine = [];
    if (Math.cos(this.angle - angle) < 0) this.angle = angle; // on ne vise jamais à travers la planète
  }
  private depart() { const v = ASTRES.min + (ASTRES.max - ASTRES.min) * this.force; return { x: this.x + Math.cos(this.face) * 4, y: this.y + Math.sin(this.face) * 4, vx: Math.cos(this.angle) * v, vy: Math.sin(this.angle) * v }; }
  private viser(dt: number) {
    if (this.tire) {
      const p = this.input.activePointer, dx = this.tire.x - p.x, dy = this.tire.y - p.y, d = Math.hypot(dx, dy);
      if (d > 12) { this.angle = Math.atan2(dy, dx); this.force = Phaser.Math.Clamp((d - 12) / (Math.min(this.scale.height, 720) * 0.3), 0, 1); }
    } else {
      const d = this.dir(), m = Math.hypot(d.x, d.y), a = entrees.axe();
      if (Math.hypot(a.x, a.y) > 0.35) { this.angle = Phaser.Math.Angle.RotateTo(this.angle, Math.atan2(a.y, a.x), 5 * dt); this.force = Phaser.Math.Clamp((m - 0.35) / 0.65, 0, 1); }
      else if (m > 0) { this.angle += d.x * 1.7 * dt; this.force = Phaser.Math.Clamp(this.force - d.y * 0.8 * dt, 0, 1); }
    }
    const ecart = Phaser.Math.Angle.Wrap(this.angle - this.face);
    if (Math.abs(ecart) > 1.45) this.angle = this.face + Math.sign(ecart) * 1.45;
  }
  private attraction(x: number, y: number, sans: Astre | null) {
    let ax = 0, ay = ASTRES.vide; // le vide tire doucement vers le bas : aucun vol ne dure toujours
    for (const a of this.astres) {
      if (a === sans || a.genre === 'double' || a.genre === 'porte') continue;
      const dx = a.x - x, dy = a.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > a.r * 5 + 70) continue;
      const f = ASTRES.g * a.m * Math.min(1, a.r / d) ** 1.25 * (a.genre === 'repousse' ? -0.8 : 1);
      ax += dx / d * f; ay += dy / d * f;
    }
    return { ax, ay };
  }
  private predire(): { x: number; y: number }[] {
    const p = this.depart(), pts = [];
    for (let k = 0; k < 84; k++) {
      const { ax, ay } = this.attraction(p.x, p.y, k < 24 ? this.sur : null);
      p.vx += ax / 60; p.vy += ay / 60; p.x += p.vx / 60; p.y += p.vy / 60;
      if (this.astres.some((a) => a !== this.sur && Math.hypot(a.x - p.x, a.y - p.y) < a.r)) { pts.push({ x: p.x, y: p.y }); break; }
      if (k % 4 === 3) pts.push({ x: p.x, y: p.y });
    }
    return pts;
  }
  private lancer() {
    const d = this.depart();
    this.quitte = this.sur; this.sur = null; this.immunite = 0.4; this.debutVol = this.temps;
    this.x = d.x; this.y = d.y; this.vx = d.vx; this.vy = d.vy;
    this.vol = {}; this.etoiles = []; this.double = 1; this.lancers--;
    ctx.son('squick_1', 0.4);
    jouerFx(this, 'vapeur', this.x, this.y, { teinte: 'blanc', taille: 40, alpha: 0.7 });
  }
  private souffler(wx?: number, wy?: number) {
    if (this.sur || this.souffles <= 0 || this.fini) return;
    const d = this.dir(), v = Math.hypot(this.vx, this.vy) || 1;
    let a = Math.hypot(d.x, d.y) > 0.2 ? Math.atan2(d.y, d.x) : Math.atan2(this.vy, this.vx);
    if (wx !== undefined) a = Math.atan2(wy! - this.y, wx - this.x);
    this.souffles--;
    // Un souffle dévie franchement, sans annuler l'élan.
    this.vx = this.vx * 0.55 + Math.cos(a) * Math.max(150, v * 0.6); this.vy = this.vy * 0.55 + Math.sin(a) * Math.max(150, v * 0.6);
    ctx.son('cloth1', 0.6);
    jouerFx(this, 'anneau', this.x, this.y, { teinte: 'givre', taille: 44 });
  }

  // ─── Une image ──────────────────────────────────────────────────────
  update(_t: number, ms: number) {
    if (this.fini) return;
    const dt = Math.min(0.034, ms / 1000);
    this.temps += dt;
    for (const b of this.butins) if (b.orbite && !b.pris) { b.orbite.angle += b.orbite.v * dt; b.x = b.orbite.a.x + Math.cos(b.orbite.angle) * b.orbite.d; b.y = b.orbite.a.y + Math.sin(b.orbite.angle) * b.orbite.d; b.s.setPosition(b.x, b.y); }
    if (this.sur) {
      if (this.lancers <= 0) { this.bilan('Le ciel se calme', 'Tu n’as plus de lancer.'); return; }
      this.viser(dt);
      if (this.vient('c') && this.poche.length > 1) { this.poche.push(this.poche.shift()!); ctx.son('bip_1', 0.4); }
      if (this.vient('b')) this.poserAstre();
      if (this.vient('a')) this.lancer();
    } else {
      this.vient('b'); this.vient('c');
      if (this.vient('a')) this.souffler();
      this.voler(dt);
    }
    this.generer();
    this.nettoyer();
    this.afficher(dt);
  }

  private voler(dt: number) {
    this.immunite -= dt;
    for (let k = 0; k < 2 && !this.sur; k++) {
      const h = dt / 2, { ax, ay } = this.attraction(this.x, this.y, this.immunite > 0 ? this.quitte : null);
      this.vx += ax * h; this.vy += ay * h;
      const v = Math.hypot(this.vx, this.vy);
      if (v > 420) { this.vx *= 420 / v; this.vy *= 420 / v; }
      this.x += this.vx * h; this.y += this.vy * h;
      for (const a of this.astres) {
        if (Math.hypot(a.x - this.x, a.y - this.y) > a.r + 3 || (this.immunite > 0 && a === this.quitte)) continue;
        if (this.toucherAstre(a)) return;
      }
    }
    this.cueillir(dt);
    if (this.y > this.dernier.y + ASTRES.chute || Math.abs(this.x) > ASTRES.largeur + 330 || this.temps - this.debutVol > 13) this.tomber('Perdu dans le vide');
  }
  private toucherAstre(a: Astre): boolean {
    if (a.genre === 'trou') { this.tomber('Avalé par un trou noir'); return true; }
    const nx = (this.x - a.x) / a.r, ny = (this.y - a.y) / a.r;
    if (a.genre === 'repousse') { const v = Math.max(300, Math.hypot(this.vx, this.vy) * 1.1), l = Math.hypot(nx, ny); this.vx = nx / l * v; this.vy = ny / l * v; this.souffles = Math.min(3, this.souffles + 1); this.x = a.x + nx / l * (a.r + 5); this.y = a.y + ny / l * (a.r + 5); ctx.son('squick_1', 0.7); return false; }
    if (a.genre === 'double' || a.genre === 'porte') {
      if (a.use) return false;
      a.use = true; a.o.forEach((o) => (o as Phaser.GameObjects.Image).setAlpha(0.2));
      if (a.genre === 'double') { this.double *= 2; this.mot('Butin doublé !', this.x, this.y - 24, '#ffe28a', 13); } else { this.y -= 420; this.vy = -Math.abs(this.vy) - 90; this.mot('Hop !', this.x, this.y - 24, '#dcc6ff', 13); this.generer(); }
      ctx.son('flute_2', 0.7);
      return false;
    }
    this.atterrir(a);
    return true;
  }

  private cueillir(dt: number) {
    const v = Math.hypot(this.vx, this.vy);
    for (const b of this.butins) {
      if (b.pris || Math.hypot(b.x - this.x, b.y - this.y) > b.r + 8) continue;
      let ligne = 0;
      const plus = (brut: string, n: number) => { const id = don(brut); this.vol[id] = (this.vol[id] ?? 0) + n; if (b.g !== 'nebuleuse') this.mot(`+${n} ${RESSOURCE[id].nom}`, b.x, b.y - 18 - 12 * ligne++, '#ffe28a', 11); };
      if (b.g === 'nebuleuse') { b.t += dt; if (b.t > 0.13) { b.t = 0; plus('poussiere_nebuleuse', 1); this.mot('+1', this.x, this.y - 12, '#ffb8e6'); b.s.alpha -= 0.16; if (b.s.alpha < 0.12) this.prendre(b); } continue; }
      if (v < this.seuil(b)) { const dx = this.x - b.x, dy = this.y - b.y, l = Math.hypot(dx, dy) || 1; this.vx = dx / l * v * 0.8; this.vy = dy / l * v * 0.8; this.x = b.x + dx / l * (b.r + 10); this.y = b.y + dy / l * (b.r + 10); this.mot('Pas assez d’élan', b.x, b.y - 20, '#ffb0a0'); ctx.son('metalClick', 0.5); continue; }
      this.prendre(b);
      if (b.g === 'etoile') { this.etoiles.push({ x: b.x, y: b.y }); ctx.son(`flute_${Math.min(4, this.etoiles.length)}`, 0.6); this.mot(`×${this.multi()}`, b.x, b.y - 16, '#ffe28a', 12); continue; }
      ctx.son(b.g === 'spore' || b.g === 'follet' ? 'blup_2' : 'metalClick', 0.5);
      if (b.g === 'quartz') plus('quartz_stellaire', 2); else if (b.g === 'spore') plus('spore_lumineuse', 2); else if (b.g === 'follet') plus('essence_astrale', 1);
      else { plus('metal_stellaire', b.g === 'grand' ? 1 : 2); if (b.g === 'grand') plus('fer_meteorique', 3); else if (Math.random() < 0.3) plus('fragment_runique', 1); this.vx *= 0.85; this.vy *= 0.85; this.cameras.main.shake(120, 0.005); }
      jouerFx(this, b.g === 'spore' || b.g === 'follet' ? 'scintille' : 'cristal', b.x, b.y, { teinte: b.g === 'spore' ? 'nature' : 'foudre', taille: b.g === 'grand' ? 90 : 54 });
    }
  }
  private prendre(b: Butin) { b.pris = true; b.s.destroy(); }
  private multi() { return (1 + this.etoiles.length * ASTRES.etoile) * this.double; }

  private atterrir(a: Astre) {
    const m = this.multi(), n = this.etoiles.length;
    Object.entries(this.vol).forEach(([id, q], k) => this.gagner(id, Math.round(q * m), this.x, this.y - 12, k));
    this.poserSur(a, Math.atan2(this.y - a.y, this.x - a.x));
    ctx.son('dropLeather', 0.6);
    jouerFx(this, 'anneau', this.x, this.y, { teinte: 'lumiere', taille: 50 });
    if (n >= 2) { const g = this.liens; this.tracer(g, this.etoiles, 0xffe9a0, 0.5); }
    if (n >= 3) {
      this.constellations++; this.plusBelle = Math.max(this.plusBelle, n);
      const p = auChoix(Object.keys(POUVOIRS) as Pouvoir[]);
      this.poche.push(p);
      if (n >= 4) this.lancers++;
      page.annonce(`Constellation de ${n} étoiles, ×${m} ! ${POUVOIRS[p].nom} gagné${n >= 4 ? ', et un lancer' : ''}`, 3200);
      ctx.son('flute_4', 0.7);
    } else if (m > 1 && Object.keys(this.vol).length) this.mot(`Butin ×${m}`, this.x, this.y - 34, '#ffe28a', 13);
    this.altitude = Math.max(this.altitude, Math.round(-this.y / 4));
    if (this.altitude >= this.palier * 200) { this.palier = Math.floor(this.altitude / 200) + 1; this.lancers += 2; this.time.delayedCall(n >= 3 ? 1800 : 0, () => { if (!this.fini) page.annonce(`${this.altitude} m : deux lancers de plus`); }); }
    this.vol = {}; this.etoiles = []; this.double = 1;
  }
  private tomber(mot: string) {
    const a = this.dernier, perdu = Object.values(this.vol).reduce((s, n) => s + n, 0);
    this.vol = {}; this.etoiles = []; this.double = 1;
    ctx.son('boo_1', 0.5);
    page.annonce(perdu ? `${mot} : ${perdu} objet${perdu > 1 ? 's' : ''} de ce vol perdu${perdu > 1 ? 's' : ''}` : `${mot}. Ce que tu avais posé est à l’abri`);
    this.poserSur(a, -Math.PI / 2);
    this.cameras.main.flash(250, 60, 40, 110);
  }

  private pointPose() { const r = 70 + this.force * 90; return { x: this.x + Math.cos(this.angle) * r, y: this.y + Math.sin(this.angle) * r }; }
  private poserAstre() {
    const g = this.poche[0];
    if (!g) return;
    const p = this.pointPose(), r = g === 'attire' ? 17 : 13;
    if (!this.astres.every((a) => Math.hypot(a.x - p.x, a.y - p.y) > a.r + r + 6)) { this.mot('Pas la place ici', p.x, p.y, '#ffb0a0'); return; }
    this.poche.shift();
    this.planete(p.x, p.y, r, g);
    ctx.son('bing_1', 0.6);
    this.mot(POUVOIRS[g].nom, p.x, p.y - r - 8, '#ffffff', 11);
  }

  private nettoyer() {
    const bas = this.dernier.y + 900;
    this.astres = this.astres.filter((a) => { if (a.y < bas) return true; a.o.forEach((o) => o.destroy()); return false; });
    this.butins = this.butins.filter((b) => { if (b.pris) return false; if (b.y < bas) return true; b.s.destroy(); return false; });
  }
  protected quitter() { this.scene.resume(); this.bilan('Tu redescends', 'Tu gardes tout ce que tu as ramené.'); }
  private bilan(t: string, x: string) { this.finir(t, x, [['Altitude', `${this.altitude} m`], ['Constellations', String(this.constellations)], ['La plus belle', `${this.plusBelle} étoiles`]], this.altitude); }

  private tracer(g: Phaser.GameObjects.Graphics, l: { x: number; y: number }[], coul: number, alpha: number) {
    g.lineStyle(2, coul, alpha);
    for (let k = 1; k < l.length; k++) g.lineBetween(l[k - 1].x, l[k - 1].y, l[k].x, l[k].y);
  }
  /** La vitesse qu'il faut pour briser ce rocher ; 0 pour ce qui se cueille en passant. */
  private seuil(b: Butin) { return b.g === 'grand' ? 285 : b.g === 'meteorite' ? 185 : 0; }
  /** Le code des couleurs : or pour ce qui rapporte, orange pour ce qui demande plus d'élan, rouge pour ce qui fait perdre le vol. */
  private cercles(g: Phaser.GameObjects.Graphics) {
    const v = this.sur ? ASTRES.min + (ASTRES.max - ASTRES.min) * this.force : Math.hypot(this.vx, this.vy), vue = this.cameras.main.worldView;
    for (const b of this.butins) {
      if (b.pris || b.y < vue.y - 60 || b.y > vue.bottom + 60 || b.g === 'etoile') continue;
      if (v >= this.seuil(b)) this.cercler(g, b.x, b.y, b.r + 2, 'bon', b.g === 'nebuleuse' ? 0.8 : 1);
      else { g.lineStyle(2, 0xff9a3c, 0.9); for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(b.x, b.y, b.r + 3, k * 0.785, k * 0.785 + 0.45); g.strokePath(); } }
    }
    for (const a of this.astres) if (a.genre === 'trou') this.cercler(g, a.x, a.y, a.r * 2.3, 'mal');
    // Le bord du vide : au-delà, le vol est perdu.
    const bas = this.dernier.y + ASTRES.chute, cote = ASTRES.largeur + 330;
    g.fillStyle(0xe02a2a, 0.22).fillRect(vue.x, bas, vue.width, 400).fillRect(cote, vue.y, 600, vue.height).fillRect(-cote - 600, vue.y, 600, vue.height);
    g.lineStyle(3, 0xe02a2a, 0.9).lineBetween(vue.x, bas, vue.right, bas).lineBetween(cote, vue.y, cote, vue.bottom).lineBetween(-cote, vue.y, -cote, vue.bottom);
  }
  private afficher(dt: number) {
    const h = this.heros, enVol = !this.sur;
    // En vol, le casque pointe vers l'avant et le réacteur laisse sa flamme derrière.
    const cap = Math.atan2(this.vy, this.vx);
    h.setTexture(enVol ? 'cosmonaute_vol' : 'cosmonaute').setOrigin(0.45, enVol ? 0.5 : 0.95).setPosition(this.x, this.y).setRotation((enVol ? cap : this.face) + Math.PI / 2);
    this.aura.setPosition(this.x, this.y);
    const g = this.pointilles.clear(), v = this.vif.clear();
    this.cercles(this.reperes.clear());
    if (enVol) { const f = 9 + Math.random() * 6, q = (d: number, e: number) => [this.x - Math.cos(cap) * d - Math.sin(cap) * e, this.y - Math.sin(cap) * d + Math.cos(cap) * e] as const; for (const [l, t, c] of [[f, 4, 0xff7a2c], [f * 0.6, 2.4, 0xffe28a]] as const) { const [a, b] = q(11, -t), [i, j] = q(11, t), [m, n] = q(11 + l, 0); v.fillStyle(c, 0.95).fillTriangle(a, b, i, j, m, n); } }
    if (this.sur) {
      const trace = this.predire(), fin = trace[trace.length - 1], perdu = !!fin && this.astres.some((a) => a.genre === 'trou' && Math.hypot(a.x - fin.x, a.y - fin.y) < a.r + 4);
      trace.forEach((p, k) => g.fillStyle(perdu ? 0xff5a4a : 0xfff2c0, 1 - k * 0.04).fillCircle(p.x, p.y, 2.6 - k * 0.07));
      const f = this.force, bx = this.x + Math.cos(this.angle) * 14, by = this.y + Math.sin(this.angle) * 14;
      v.lineStyle(4, 0x1d1838, 0.8).lineBetween(bx, by, bx + Math.cos(this.angle) * 34, by + Math.sin(this.angle) * 34).lineStyle(3, f > 0.75 ? 0xff8f5c : f > 0.4 ? 0xffd86b : 0x9be86a, 1).lineBetween(bx, by, bx + Math.cos(this.angle) * 34 * Math.max(0.08, f), by + Math.sin(this.angle) * 34 * Math.max(0.08, f));
      if (this.poche.length) { const p = this.pointPose(); v.lineStyle(1.5, POUVOIRS[this.poche[0]].couleur, 0.45).strokeCircle(p.x, p.y, 13); }
    } else {
      this.traine.push({ x: this.x, y: this.y });
      if (this.traine.length > 26) this.traine.shift();
      this.traine.forEach((p, k) => g.fillStyle(0xcbb8ff, k / 40).fillCircle(p.x, p.y, 1 + k * 0.13));
      this.tracer(v, [...this.etoiles, { x: this.x, y: this.y }], 0xffe9a0, 0.9);
    }
    const cam = this.cameras.main, vis = this.sur ? { x: this.x * 0.7 + Math.cos(this.angle) * 40, y: this.y - 60 + Math.sin(this.angle) * 40 } : { x: this.x * 0.85 + this.vx * 0.15, y: this.y + this.vy * 0.2 - 20 }, k = 1 - Math.exp(-(this.sur ? 3 : 6) * dt);
    this.regard.x += (vis.x - this.regard.x) * k; this.regard.y += (vis.y - this.regard.y) * k;
    cam.centerOn(this.regard.x, this.regard.y);
    this.fond.forEach((f, n) => f.setPosition(cam.width / 2, cam.height / 2).setTilePosition(this.regard.x * (0.12 + n * 0.14), this.regard.y * (0.12 + n * 0.14)));
    const t = nomTouche('a'), tb = nomTouche('b'), p = this.poche[0];
    ctx.ui.invite(this.sur ? `${t ? `[${t}] ` : ''}Se lancer${p ? `    ${tb ? `[${tb}] ` : ''}${POUVOIRS[p].nom} : ${POUVOIRS[p].aide}` : ''}` : null);
    const vol = Object.values(this.vol).reduce((s, n) => s + n, 0);
    page.jauges([{ nom: this.sur ? 'Force du lancer' : `Vitesse${Math.hypot(this.vx, this.vy) > 285 ? ' : brise tout' : Math.hypot(this.vx, this.vy) > 185 ? ' : brise les météorites' : ''}`, v: this.sur ? this.force : Math.hypot(this.vx, this.vy) / 420, classe: 'or' }]);
    page.but(`<span>${this.lancers} lancer${this.lancers > 1 ? 's' : ''}</span><span>${Math.max(0, Math.round(-this.y / 4))} m</span>${enVol ? `<span>Souffles ${this.souffles}</span><span class="multi">${vol} ×${this.multi()}</span>` : `<span>Astres ${this.poche.length}</span>`}`);
  }
}
