// Toundra Givrée : la grande descente. On dévale une pente sans fin, un traîneau derrière soi, et l'on récolte à la volée.
// La pente est faite de tronçons (forêt, lac, falaise) ; au bout de chacun, trois couloirs annoncent le suivant, puis un feu
// réchauffe et met le chargement à l'abri. Le froid est le chrono.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { GISEMENT, ROYAUME } from '../data/monde.ts';
import { jouerFx } from '../monde/fx.ts';
import { lueurDouce } from '../monde/commun.ts';
import { LUGE_ATELIER, niveau } from './atelier.ts';
import { don, page, vrai } from './page.ts';
import { urlIcone } from '../ui/icones.ts';
import { Essai, auChoix, entier, hasard, melanger, morceau } from './socle.ts';

type Troncon = 'foret' | 'lac' | 'falaise';
type Genre = 'pin' | 'aurore' | 'glace' | 'buisson' | 'rocher' | 'bosse' | 'cristal' | 'glacier' | 'esprit';
interface Chose { g: Genre; x: number; y: number; s: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite; pv: number; fait: boolean; ombre?: Phaser.GameObjects.GameObject; t?: number }

/** Réglages de la descente. */
export const LUGE = {
  demi: 250,            // demi-largeur de la pente (px)
  troncon: 3400,        // longueur d'un tronçon
  vitesse: 175, gain: 10, vitesseMax: 265, // vitesse de croisière, ce qu'un tronçon y ajoute, plafond
  froid: 1.3, froidGain: 0.12, // chaleur perdue par seconde, et en plus par tronçon
  feu: 45,              // chaleur rendue par un feu
  choc: 9,              // chaleur perdue en percutant un obstacle
  portee: 42,           // portée de la hache
};
const NOMS: Record<Troncon, [string, string[]]> = {
  foret: ['La forêt', ['bois_pin', 'resine']], lac: ['Le lac', ['glace', 'baie_givre']], falaise: ['La falaise', ['cristal_givre', 'resine_aurore']],
};
const COULEUR: Record<Troncon, number> = { foret: 0x6fae5c, lac: 0x5aa9e6, falaise: 0x8a86a8 };
const POIDS: Record<Troncon, [Genre, number][]> = {
  foret: [['pin', 60], ['buisson', 12], ['bosse', 7], ['rocher', 6], ['glace', 5], ['esprit', 3]],
  lac: [['glace', 48], ['buisson', 24], ['pin', 8], ['glacier', 6], ['bosse', 7], ['esprit', 4]],
  falaise: [['bosse', 26], ['pin', 20], ['rocher', 18], ['glace', 10], ['glacier', 5], ['esprit', 4]],
};

export class Luge extends Essai {
  readonly activite = 'luge' as const;
  readonly musique = ROYAUME.givre.musique;
  readonly gestes = { a: { nom: () => (this.z > 0 ? 'Figure' : 'Frapper') }, b: { nom: 'Planer', visible: () => this.z > 0 } };
  private joueur!: Phaser.GameObjects.Container;
  private corps!: Phaser.GameObjects.Sprite;
  private ombre!: Phaser.GameObjects.Ellipse;
  private traineau!: Phaser.GameObjects.Container;
  private outil!: Phaser.GameObjects.Image;
  private sol!: Phaser.GameObjects.TileSprite;
  private givre!: Phaser.GameObjects.Image;
  private traces!: Phaser.GameObjects.Graphics;
  private trace: { x: number; y: number }[] = [];
  private choses: Chose[] = [];
  private decors: { y: number; o: Phaser.GameObjects.GameObject }[] = [];
  private murs: { x: number; y0: number; y1: number }[] = [];
  private lacs: { y0: number; y1: number }[] = [];
  private x = 0; private y = 0; private z = 0; private vx = 0; private vy = 0; private vz = 0;
  private chaleur = 100;
  private genere = 0;
  private debut = 0;
  private rang = 0;
  private type: Troncon = 'foret';
  private choix: Troncon[] = [];
  private charge: Record<string, number> = {};
  private coup = 0; private invincible = 0; private figure = 0; private tours = 0; private bonus = 0; private bonusN = 0;
  private sillage = 0;
  private figures = 0;
  private fourche: Troncon[] = [];
  private pret = false;
  private cercles!: Phaser.GameObjects.Graphics;
  private n = { patins: 0, cire: 0, caisse: 0, vue: 0, couverture: 0, hache: 0, pare: 0 };
  private emission: Phaser.GameObjects.Particles.ParticleEmitter | null = null;

  constructor() { super('Luge'); }

  create() {
    this.preparer();
    this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 60; this.vz = 0; this.chaleur = 100; this.genere = 0; this.debut = 0; this.rang = 0;
    this.type = 'foret'; this.choses = []; this.decors = []; this.murs = []; this.lacs = []; this.charge = {}; this.trace = [];
    this.coup = this.invincible = this.figure = this.tours = this.bonus = this.bonusN = this.sillage = this.figures = this.plein = 0;
    this.textures.exists('luge') || this.dessiner();
    const cam = this.cameras.main.setBackgroundColor('#eef0e4');
    this.sol = this.add.tileSprite(0, 0, 2048, 1536, this.carreauSol('sol_givre')).setDepth(-1000);
    this.traces = this.add.graphics().setDepth(-500);
    this.ombre = this.add.ellipse(0, 0, 18, 8, 0x4a6a8a, 0.3).setDepth(-400);
    this.traineau = this.add.container(0, 0, [this.add.image(0, 0, 'luge_traineau')]);
    this.corps = this.add.sprite(0, -9, 'joueur', 0).play('repos_bas');
    this.outil = this.add.image(0, -8, 'icone:hache_or').setScale(0.6).setOrigin(0.1, 0.9).setVisible(false);
    this.joueur = this.add.container(0, 0, [this.add.image(0, 0, 'luge'), this.corps, this.outil]);
    this.emission = this.add.particles(0, 0, 'luge_point', { lifespan: 500, frequency: 28, speedX: { min: -30, max: 30 }, speedY: { min: -30, max: 5 }, scale: { start: 1, end: 0.2 }, alpha: { start: 0.9, end: 0 }, tint: [0xffffff, 0xcfe4f2] }).setDepth(-300);
    this.givre = this.add.image(0, 0, 'luge_givre').setScrollFactor(0).setDepth(150000).setAlpha(0);
    // La neige de la Toundra tombe vers le ciel.
    this.add.particles(0, 0, 'toundra_flocons', { frame: [0, 1, 2], emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-420, -260, 840, 620) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      lifespan: 2600, frequency: 60, speedY: { min: -40, max: -15 }, scale: { min: 0.3, max: 0.7 }, alpha: { start: 0.8, end: 0 }, tint: 0xa9c4dd }).setDepth(90000).startFollow(this.joueur);
    this.cercles = this.add.graphics().setDepth(-350);
    this.feux = []; this.choix = []; this.fourche = melanger<Troncon>(['foret', 'lac', 'falaise']);
    this.pret = false;
    this.zoomer(360, true);
    cam.startFollow(this.joueur, true, 0.12, 0.3);
    this.poserStand();
    this.generer();
    this.afficher(0, false);
    this.atelier();
  }

  /** Le stand, en haut de la pente : on y améliore la luge avant chaque descente. */
  private poserStand() {
    const s = this.poser(morceau('solaria_plage_obj2', 1, 145, 63, 62), 74, 14);
    const b = this.gisement('bloc_glace', 116, 16);
    this.decors.push({ y: 0, o: s }, { y: 0, o: b });
  }
  private atelier() {
    const v = (id: string) => this.vignette(GISEMENT[id].sprite);
    const image = (id: string, t: string, c: 'bon' | 'mal') => `<figure class="${c}"><img src="${v(id)}" alt=""><figcaption>${t}</figcaption></figure>`;
    page.atelier({
      titre: 'Le stand de la luge', intro: 'Prépare ta luge avec ce que tu as rapporté. Tu repasses ici avant chaque descente.', groupes: [{ lignes: LUGE_ATELIER }], partir: 'Dévaler la pente',
      avant: `<div class="e-images">${image('pin_enneige', 'Frappe-le en le longeant', 'bon')}${image('bloc_glace', 'Fonce dedans', 'bon')}${image('buisson_givre', 'Passe dessus', 'bon')}${image('cristaux_givre', 'Saute par une bosse', 'bon')}${vrai('glacier') === 'glacier' ? image('glacier', 'Frappe plusieurs fois', 'bon') : ''}${image('rocher', 'Évite-le !', 'mal')}</div>`,
      fini: () => {
        this.n = Object.fromEntries(Object.keys(this.n).map((k) => [k, niveau(`luge_${k}`)])) as typeof this.n;
        this.zoomer([360, 415, 485, 575][this.n.vue], true);
        this.pret = true;
        page.legende([['bon', 'À récolter'], ['mal', 'Rocher : évite']]);
        page.annonce('Longe un pin et frappe quand il est à côté de toi', 3600);
      },
    });
  }
  private get capacite() { return 40 + this.n.caisse * 25; }
  private get poids() { return Object.values(this.charge).reduce((s, n) => s + n, 0); }

  /** Luge, traîneau, bosse, corniche, givre des bords : de petits dessins en pixels. */
  private dessiner() {
    const r = (c: CanvasRenderingContext2D, l: [string, number, number, number, number][]) => l.forEach(([f, x, y, w, h]) => { c.fillStyle = f; c.fillRect(x, y, w, h); });
    this.toile('luge', 22, 28, (c) => r(c, [['#4a3128', 3, 2, 3, 24], ['#4a3128', 16, 2, 3, 24], ['#c9d2e2', 3, 24, 3, 3], ['#c9d2e2', 16, 24, 3, 3], ['#4a3128', 2, 5, 18, 17], ['#c4703c', 3, 6, 16, 4], ['#e08b4a', 3, 11, 16, 4], ['#c4703c', 3, 16, 16, 5], ['#f7c07a', 3, 6, 16, 1], ['#f7c07a', 3, 11, 16, 1]]));
    this.toile('luge_traineau', 24, 22, (c) => r(c, [['#4a3128', 2, 1, 20, 20], ['#8a5638', 3, 2, 18, 18], ['#6b4230', 5, 4, 14, 14], ['#a86c45', 3, 2, 18, 1], ['#c9d2e2', 2, 20, 4, 2], ['#c9d2e2', 18, 20, 4, 2]]));
    this.toile('luge_bosse', 64, 26, (c) => { r(c, [['#b9cfe0', 2, 8, 60, 16], ['#d9e7ee', 4, 5, 56, 12], ['#ffffff', 6, 3, 52, 6], ['#8fb0cc', 2, 22, 60, 3]]); c.fillStyle = '#e8765a'; for (const x of [20, 32, 44]) { c.fillRect(x - 5, 9, 10, 2); c.fillRect(x - 3, 11, 6, 2); c.fillRect(x - 1, 13, 2, 2); } });
    this.toile('luge_corniche', 34, 40, (c) => r(c, [['#55708c', 3, 6, 28, 33], ['#7893ab', 5, 8, 24, 29], ['#6a859e', 5, 20, 10, 17], ['#91aabf', 18, 12, 8, 14], ['#ffffff', 2, 2, 30, 9], ['#dcebf2', 4, 10, 26, 3]]));
    this.toile('luge_point', 4, 4, (c) => r(c, [['#ffffff', 0, 1, 4, 2], ['#ffffff', 1, 0, 2, 4]]));
    this.toile('luge_givre', 256, 160, (c) => { const d = c.createRadialGradient(128, 80, 58, 128, 80, 150); d.addColorStop(0, 'rgba(190,225,255,0)'); d.addColorStop(0.55, 'rgba(180,215,250,.55)'); d.addColorStop(1, 'rgba(225,242,255,1)'); c.fillStyle = d; c.fillRect(0, 0, 256, 160); });
  }

  // ─── La pente ───────────────────────────────────────────────────────
  private mettre(g: Genre, x: number, y: number) {
    let s: Chose['s'];
    let pv = 1;
    if (g === 'pin') { s = this.gisement('pin_enneige', x, y + 6); pv = 2; }
    else if (g === 'aurore') s = this.gisement('pin_aurore', x, y + 6);
    else if (g === 'glace') s = this.gisement('bloc_glace', x, y + 7).setScale(1.25);
    else if (g === 'buisson') s = this.gisement('buisson_givre', x, y + 6).setScale(1.2);
    else if (g === 'rocher') s = this.gisement('rocher', x, y + 7).setTint(0xc4d2e0).setScale(1.3);
    else if (g === 'bosse') s = this.add.image(x, y, 'luge_bosse').setDepth(-450);
    else if (g === 'glacier') { s = this.gisement('glacier', x, y + 12).setScale(vrai('glacier') === 'glacier' ? 1.6 : 2.6); pv = 5; }
    else if (g === 'esprit') s = this.add.sprite(x, y, 'has_glace').play('esprit_givre_marche').setScale(1.4).setDepth(y);
    else { this.decors.push({ y, o: this.add.image(x, y + 8, 'luge_corniche').setOrigin(0.5, 1).setDepth(y) }); s = this.gisement('cristaux_givre', x, y - 24).setScale(1.3).setDepth(y + 1); }
    const c: Chose = { g, x, y, s, pv, fait: false };
    this.choses.push(c);
    return c;
  }

  private libre(x: number, y: number, r: number) { return !this.choses.some((c) => Math.abs(c.y - y) < r && Math.abs(c.x - x) < r); }

  private generer() {
    const L = LUGE;
    while (this.genere < this.y + 620) {
      const y = this.genere, dans = y - this.debut;
      // Les bords de la piste : une haie de pins qui ne se récolte pas.
      for (const cote of [-1, 1]) for (let k = 0; k < 3; k++) {
        const x = cote * (L.demi + 26 + k * 40 + hasard(-8, 8));
        this.decors.push({ y, o: this.gisement('pin_enneige', x, y + hasard(-10, 10)).setTint(0xb9cede) });
      }
      if (dans === 0 && this.type === 'lac') this.poserLac(y, y + L.troncon - 500);
      if (dans > 160 && dans < L.troncon - 470) {
        const debutant = this.rang === 0 && dans < 1100;
        const n = debutant ? 1 : this.type === 'foret' ? 2 + (Math.random() < 0.5 ? 1 : 0) : 2;
        for (let k = 0; k < n; k++) this.semer(y + hasard(0, 40), debutant);
      }
      if (dans >= L.troncon - 440 && dans < L.troncon - 392) this.poserFourche(y);
      this.genere += 48;
      if (dans + 48 >= L.troncon) { this.debut = this.genere; this.rang++; this.poserFeu(this.genere - 60); this.type = 'foret'; /* corrigé au passage de la fourche */ }
      if (this.genere === this.debut && this.y < this.genere - 350) break; // on attend de savoir quel couloir est pris
    }
    const fini = this.y - 260;
    this.choses = this.choses.filter((c) => { if (c.y > fini) return true; c.s.destroy(); return false; });
    this.decors = this.decors.filter((d) => { if (d.y > fini) return true; d.o.destroy(); return false; });
  }

  private semer(y: number, debutant: boolean) {
    const poids = debutant ? [['pin', 1]] as [Genre, number][] : POIDS[this.type];
    let r = Math.random() * poids.reduce((s, p) => s + p[1], 0);
    const g = poids.find((p) => (r -= p[1]) <= 0)![0];
    const x = hasard(-LUGE.demi + 24, LUGE.demi - 24);
    if (!this.libre(x, y, g === 'glacier' || g === 'bosse' ? 62 : 44)) return;
    this.mettre(g, x, y);
    if (g !== 'bosse') return;
    // Derrière une bosse, une récompense qu'on n'atteint qu'en vol.
    const loin = this.type === 'falaise' ? 3 : 1;
    for (let k = 0; k < loin; k++) {
      const yy = y + 105 + k * 62, xx = Phaser.Math.Clamp(x + hasard(-16, 16) * k, -LUGE.demi + 20, LUGE.demi - 20);
      if (!this.libre(xx, yy, 34)) continue;
      const quoi: Genre = k === 2 ? 'aurore' : 'cristal';
      const c = this.mettre(quoi, xx, yy);
      if (quoi === 'aurore') this.decors.push({ y: yy, o: lueurDouce(this, c.x, c.y - 26, 0x8ff5d2, 26, yy + 1) });
    }
  }

  private poserLac(y0: number, y1: number) {
    this.lacs.push({ y0, y1 });
    const l = this.add.tileSprite(0, y0, 420, y1 - y0, this.toile('luge_lac', 64, 32, (c) => {
      const im = this.textures.get('toundra_glace').getSourceImage() as CanvasImageSource; c.drawImage(im, 0, 0, 64, 32, 0, 0, 64, 32);
    })).setOrigin(0.5, 0).setTint(0xc9e4ff).setDepth(-900);
    this.decors.push({ y: y1 + 100, o: l });
    for (const c of [-1, 1]) this.decors.push({ y: y1 + 100, o: this.add.rectangle(c * 210, y0, 6, y1 - y0, 0xffffff, 0.9).setOrigin(0.5, 0).setDepth(-899) });
  }

  private poserFourche(y: number) {
    this.choix = this.fourche;
    this.choix.forEach((t, n) => {
      const x = (n - 1) * 166;
      const [nom, res] = NOMS[t];
      const o: Phaser.GameObjects.GameObject[] = [
        this.add.rectangle(x, y + 26, 86, 34, 0x4a3128).setDepth(y + 60), this.add.rectangle(x, y + 26, 82, 30, 0xf7ead0).setDepth(y + 60),
        this.add.text(x, y + 18, nom, { fontFamily: 'Pixelify Sans', fontSize: '10px', color: '#3b2a24' }).setOrigin(0.5).setResolution(8).setDepth(y + 61),
        ...[...new Set(res.map(don))].map((r, k) => this.add.image(x - 9 + k * 18, y + 32, `icone:${r}`).setScale(0.45).setDepth(y + 61)),
        this.add.rectangle(x, y + 47, 4, 10, 0x4a3128).setDepth(y + 59),
        this.add.rectangle(x, y + 235, 150, 290, COULEUR[t], 0.32).setDepth(-890),
      ];
      o.forEach((i) => this.decors.push({ y: y + 380, o: i }));
    });
    for (const x of [-83, 83]) {
      for (let yy = y + 100; yy < y + 370; yy += 22) this.decors.push({ y: yy, o: this.gisement('rocher', x, yy).setTint(0xc4d2e0).setScale(1.4) });
      this.murs.push({ x, y0: y + 86, y1: y + 372 });
    }
  }

  private poserFeu(y: number) {
    for (const x of [-150, -60, 60, 150]) {
      const b = this.add.image(x, y, 'toundra_feu_camp', 10).setOrigin(0.5, 1).setDepth(y).setScale(1.4);
      const f = this.add.sprite(x, y - 7, 'feu').setOrigin(0.5, 1).setScale(1.5).setDepth(y + 1).play('feu');
      for (const o of [b, f, lueurDouce(this, x, y - 8, 0xffb35c, 60, y + 2)]) this.decors.push({ y, o });
    }
    this.feux.push(y);
  }
  private feux: number[] = [];
  private plein = 0;

  // ─── La descente ────────────────────────────────────────────────────
  update(_t: number, ms: number) {
    if (this.fini || !this.pret || page.ouvert) return;
    const dt = Math.min(0.04, ms / 1000);
    this.temps += dt;
    const d = this.dir(), a = this.vient('a');
    const enLair = this.z > 0;
    const poids = Object.values(this.charge).reduce((s, n) => s + n, 0);
    const lourd = 1 - 0.28 * Math.min(1, poids / this.capacite), agile = 1 + this.n.patins * 0.2;
    const surLac = !enLair && Math.abs(this.x) < 208 && this.lacs.some((l) => this.y > l.y0 && this.y < l.y1);
    // Virer : la neige accroche, la glace beaucoup moins, l'air presque pas.
    const prise = (enLair ? 1.2 : surLac ? 1.8 + this.n.patins * 0.9 : 7) * lourd * agile;
    this.vx += (d.x * 205 * (1 + this.n.patins * 0.1) - this.vx) * Math.min(1, prise * dt);
    const croisiere = Math.min(LUGE.vitesseMax, LUGE.vitesse + this.rang * LUGE.gain) * (surLac ? 1.15 : 1) * (1 + this.n.cire * 0.1);
    const voulue = d.y < -0.35 ? 0 : croisiere * (d.y > 0.35 ? 1.25 : 1);
    if (!enLair) this.vy += Phaser.Math.Clamp(voulue - this.vy, -330 * dt, 130 * dt);
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (Math.abs(this.x) > LUGE.demi) { this.x = Math.sign(this.x) * LUGE.demi; this.vx *= -0.3; }
    for (const m of this.murs) if (this.y > m.y0 && this.y < m.y1 && Math.abs(this.x - m.x) < 13) { this.x = m.x + (this.x < m.x ? -13 : 13); this.vx *= -0.2; }
    if (enLair) this.voler(dt, a);
    else if (a && this.temps > this.coup) this.frapper();
    this.toucher(dt, poids);

    // Le couloir pris décide du tronçon suivant.
    if (this.genere === this.debut && this.choix.length && this.y > this.debut - 340) {
      this.type = this.choix[this.x < -83 ? 0 : this.x > 83 ? 2 : 1];
      page.annonce(NOMS[this.type][0]);
      this.choix = []; this.fourche = melanger<Troncon>(['foret', 'lac', 'falaise']);
    }
    if (this.choix.length === 0 || this.genere !== this.debut) this.generer();
    while (this.feux.length && this.y > this.feux[0]) { this.feux.shift(); this.seRechauffer(); }

    this.chaleur -= (LUGE.froid + this.rang * LUGE.froidGain) * (1 - this.n.couverture * 0.12) * dt;
    if (this.chaleur <= 0) { this.geler(); return; }
    this.afficher(dt, surLac);
  }

  private voler(dt: number, a: boolean) {
    const plane = this.tient('b') && this.vz < 30;
    this.vz -= (plane ? 95 : 235) * dt;
    this.z += this.vz * dt;
    if (a && this.figure <= 0) { this.figure = 1; ctx.son('cloth1', 0.5); }
    if (this.figure > 0) {
      this.figure -= dt / 0.42;
      if (this.figure <= 0) { this.figure = 0; this.tours++; this.mot(this.tours > 1 ? `${this.tours} tours !` : 'Un tour !', this.x, this.y - this.z - 30, '#ffe28a'); ctx.son('bing_1', 0.35); }
    }
    if (this.z > 0) return;
    this.z = 0; this.vz = 0;
    if (this.figure > 0.35) { this.figure = 0; this.tours = 0; this.tomber('Atterrissage raté !'); return; }
    this.figure = 0;
    jouerFx(this, 'vapeur', this.x, this.y, { teinte: 'blanc', taille: 46, profondeur: -200, alpha: 0.7 });
    ctx.son('dropLeather', 0.5);
    if (this.tours) { this.figures += this.tours; this.bonus = this.tours + 1; this.bonusN = 3; this.mot(`Trois prochaines prises ×${this.bonus}`, this.x, this.y - 34, '#ffe28a', 11); }
    this.tours = 0;
  }

  private prendre(id: string, n: number, x: number, y: number, rang = 0) {
    id = don(id);
    const place = this.capacite - this.poids;
    if (place <= 0) { if (this.temps > this.plein) { this.plein = this.temps + 2.5; this.mot('Traîneau plein !', this.x, this.y - 34, '#ffb0a0', 12); page.annonce('Traîneau plein : le prochain feu le videra'); } return; }
    n = Math.min(n, place);
    this.charge[id] = (this.charge[id] ?? 0) + n;
    this.gagner(id, n, x, y, rang);
  }
  /** Le multiplicateur gagné par une figure s'use à chaque prise. */
  private multi() {
    if (!this.bonusN) return 1;
    const m = this.bonus;
    if (--this.bonusN === 0) this.bonus = 0;
    return m;
  }

  private frapper() {
    this.coup = this.temps + 0.3;
    ctx.son('chop', 0.25);
    const proches = this.choses.filter((c) => !c.fait && (c.g === 'pin' || c.g === 'glace' || c.g === 'glacier' || c.g === 'buisson')
      && Math.abs(c.x - this.x) < LUGE.portee * (1 + this.n.hache * 0.2) + (c.g === 'glacier' ? 14 : 0) && c.y - this.y > -26 && c.y - this.y < 34);
    proches.sort((p, q) => Math.hypot(p.x - this.x, p.y - this.y) - Math.hypot(q.x - this.x, q.y - this.y));
    const c = proches[0];
    const cote = c ? Math.sign(c.x - this.x) || 1 : this.vx < 0 ? -1 : 1;
    this.outil.setTexture(c && c.g !== 'pin' && c.g !== 'buisson' ? 'icone:pioche_or' : 'icone:hache_or').setVisible(true).setFlipX(cote < 0).setOrigin(cote < 0 ? 0.9 : 0.1, 0.9).setAngle(-70 * cote);
    this.tweens.add({ targets: this.outil, angle: 60 * cote, duration: 170, ease: 'Quad.easeOut', onComplete: () => this.outil.setVisible(false) });
    if (!c) return;
    jouerFx(this, 'eclat', c.x, c.y - 12, { teinte: c.g === 'pin' ? 'nature' : 'givre', taille: 44 });
    if (c.g === 'pin') {
      const plein = Math.abs(c.y - this.y) < 13;
      c.pv -= plein ? 2 : 1;
      if (plein) this.mot('En plein !', c.x, c.y - 44, '#c9f59a');
      if (c.pv <= 0) this.abattre(c, plein); else this.tweens.add({ targets: c.s, angle: { from: -6 * cote, to: 0 }, duration: 220 });
    } else if (c.g === 'glacier') {
      this.cameras.main.shake(70, 0.003);
      if (--c.pv <= 0) { const m = this.multi(); this.briser(c); this.prendre('glace_eternelle', entier(2, 3) * m, c.x, c.y - 20); } else this.mot(`Encore ${c.pv}`, c.x, c.y - 40);
    } else this.cueillir(c);
  }

  private abattre(c: Chose, plein: boolean) {
    c.fait = true;
    const m = this.multi();
    this.prendre('bois_pin', (plein ? 4 : 2) * m, c.x, c.y - 24);
    if (plein || Math.random() < 0.4) this.prendre('resine', m, c.x, c.y - 24, 1);
    ctx.son('chop', 0.6);
    this.tweens.add({ targets: c.s, angle: (c.x > this.x ? -1 : 1) * 80, scale: 0.5, alpha: 0.2, x: this.traineau.x, y: c.y + 46, duration: 330, ease: 'Quad.easeIn', onComplete: () => c.s.setVisible(false) });
  }
  private cueillir(c: Chose) {
    const m = this.multi();
    if (c.g === 'glace') this.prendre('glace', entier(2, 3) * m, c.x, c.y - 10); else this.prendre('baie_givre', entier(2, 3) * m, c.x, c.y - 10);
    this.briser(c);
  }
  private briser(c: Chose) {
    c.fait = true;
    c.s.setVisible(false);
    if (c.g === 'buisson') { ctx.son('cloth1', 0.4); jouerFx(this, 'scintille', c.x, c.y - 6, { teinte: 'nature', taille: 40 }); return; }
    ctx.son('metalClick', 0.5);
    jouerFx(this, 'cristal', c.x, c.y - 6, { teinte: 'givre', taille: 56 });
  }

  private toucher(dt: number, _poids: number) {
    let proche = false;
    for (const c of this.choses) {
      const dx = c.x - this.x, dy = c.y - this.y;
      if (c.g === 'esprit' && !c.fait) {
        // L'esprit file devant : on l'apaise en restant dans son sillage.
        if (dy > 220) continue;
        c.t = (c.t ?? 0) + dt;
        c.y += Math.min(this.vy * 0.97 + (dy < 40 ? 60 : dy > 110 ? -50 : 0), 330) * dt;
        c.x = Phaser.Math.Clamp(c.x + Math.sin(c.t * 1.7) * 95 * dt, -215, 215);
        c.s.setPosition(c.x, c.y).setDepth(c.y);
        if (Math.abs(dx) < 30 && dy > 0 && dy < 130) {
          proche = true;
          this.sillage += dt;
          if (this.sillage > 1.8) { c.fait = true; this.sillage = 0; ctx.son('flute_2', 0.6); this.prendre('essence_givre', this.multi(), c.x, c.y - 14); this.tweens.add({ targets: c.s, alpha: 0, scale: 2, duration: 500 }); }
        } else if (c.t > 14) { c.fait = true; this.tweens.add({ targets: c.s, alpha: 0, duration: 400 }); }
        continue;
      }
      if (c.fait || Math.abs(dy) > 16 || Math.abs(dx) > 40) continue;
      if (c.g === 'bosse') {
        if (this.z === 0 && Math.abs(dx) < 34 && this.vy > 70) { this.z = 0.1; this.vz = 62 + this.vy * 0.42; ctx.son('squick_1', 0.35); this.vy = Math.max(this.vy, 170); }
      } else if (c.g === 'cristal') {
        if (this.z > 14 && Math.abs(dx) < 26) { c.fait = true; c.s.setVisible(false); jouerFx(this, 'cristal', c.x, c.y - 26, { teinte: 'givre', taille: 60 }); ctx.son('metalClick', 0.6); const m = this.multi(); this.prendre('cristal_givre', m, c.x, c.y - 30); if (Math.random() < 0.25) this.prendre('fragment_runique', 1, c.x, c.y - 30, 1); }
        else if (this.z <= 14) this.tropBas(c);
      } else if (c.g === 'aurore') {
        if (this.z > 9 && Math.abs(dx) < 28) { c.fait = true; ctx.son('flute_1', 0.4); jouerFx(this, 'scintille', c.x, c.y - 26, { teinte: 'nature', taille: 60 }); const m = this.multi(); this.prendre('resine_aurore', entier(1, 2) * m, c.x, c.y - 30); this.prendre('bois_pin', 2 * m, c.x, c.y - 30, 1); c.s.setTint(0x9ab8b0); }
        else if (this.z <= 9) this.tropBas(c);
      } else if (this.z < 12) {
        if (c.g === 'buisson' && Math.abs(dx) < 19) this.cueillir(c);
        else if (c.g === 'glace' && Math.abs(dx) < 19 && this.vy > 95) { this.cueillir(c); this.vy *= 0.86; this.cameras.main.shake(80, 0.004); }
        else if (c.g === 'pin' && Math.abs(dx) < 11) { c.pv = 0; this.vy *= 0.6; ctx.son('dropLeather', 0.5); this.abattre(c, false); }
        else if (c.g === 'glacier' && Math.abs(dx) < 27 && dy > 0) { this.vy = Math.min(this.vy, 25); if (this.temps > this.coup) this.frapper(); }
        else if (c.g === 'rocher' && Math.abs(dx) < 14) this.percuter();
      }
    }
    if (!proche) this.sillage = Math.max(0, this.sillage - dt);
  }

  /** Une prise en hauteur manquée ne blesse pas : on passe dessous. */
  private tropBas(c: Chose) { if (c.t) return; c.t = 1; this.mot('Trop haut : prends une bosse', c.x, c.y - 50, '#dff2ff'); }
  private percuter() {
    if (this.temps < this.invincible) return;
    this.tomber('Aïe, un rocher !');
  }
  private tomber(mot: string) {
    this.invincible = this.temps + 1.3;
    this.vy *= 0.15; this.vx *= -0.4; this.chaleur -= LUGE.choc * (1 - this.n.pare * 0.25); this.bonus = this.bonusN = 0;
    this.cameras.main.shake(180, 0.009);
    ctx.son('boo_1', 0.35);
    this.mot(mot, this.x, this.y - 30, '#ff9a8a', 12);
    // Un choc fait tomber un peu du chargement.
    const ids = Object.keys(this.charge).filter((i) => this.charge[i] > 0);
    if (ids.length) { const id = auChoix(ids), n = Math.min(this.charge[id], 2); this.charge[id] -= n; this.butin[id] -= n; page.butin(this.butin); const ic = this.add.image(this.traineau.x, this.traineau.y, `icone:${id}`).setScale(0.5).setDepth(this.y); this.tweens.add({ targets: ic, x: ic.x + hasard(-40, 40), y: ic.y - 20, alpha: 0, angle: 180, duration: 900, onComplete: () => ic.destroy() }); }
  }

  private seRechauffer() {
    this.chaleur = Math.min(100, this.chaleur + LUGE.feu);
    const n = Object.values(this.charge).reduce((s, q) => s + q, 0);
    this.charge = {};
    ctx.son('flute_3', 0.6);
    page.annonce(n ? `Un feu ! ${n} prises à l’abri` : 'Un feu !');
  }
  private geler() {
    let perdu = 0;
    for (const [id, n] of Object.entries(this.charge)) { const p = Math.floor(n / 2); this.butin[id] -= p; perdu += p; }
    this.terminer('Flocon te ramène au chaud', perdu ? `Le froid a gagné. Il a fallu laisser ${perdu} prises sur le traîneau.` : 'Le froid a gagné, mais tout était à l’abri.');
  }
  protected quitter() { this.scene.resume(); this.terminer('Tu rentres', 'Tu ramènes tout ton chargement.'); }
  private terminer(t: string, x: string) { const m = Math.floor(this.y / 10); this.feux = []; this.finir(t, x, [['Distance', `${m} m`], ['Tours en l’air', String(this.figures)]], m); }

  private afficher(dt: number, surLac: boolean) {
    const j = this.joueur;
    j.setPosition(this.x, this.y - this.z).setDepth(this.y + 4 + (this.z > 0 ? 40 : 0));
    j.setAngle(this.figure > 0 ? (1 - this.figure) * 360 : Phaser.Math.Clamp(-this.vx * 0.09, -20, 20)).setScale(1 + this.z * 0.004);
    j.setAlpha(this.temps < this.invincible && Math.floor(this.temps * 14) % 2 ? 0.45 : 1);
    this.ombre.setPosition(this.x, this.y + 6).setScale(1 + this.z * 0.008).setAlpha(0.35 - Math.min(0.2, this.z * 0.003));
    // Le traîneau suit la trace, avec un peu de retard.
    this.trace.push({ x: this.x, y: this.y });
    while (this.trace.length > 2 && this.y - this.trace[0].y > 130) this.trace.shift();
    const derriere = this.trace.reduce((m, p) => (Math.abs(this.y - p.y - 27) < Math.abs(this.y - m.y - 27) ? p : m), this.trace[0]);
    const tr = this.traineau;
    tr.setPosition(derriere.x, Math.min(derriere.y, this.y - 24) - this.z * 0.8).setDepth(this.y - 2).setAngle(Phaser.Math.Clamp((tr.x - this.x) * 1.2, -30, 30));
    const total = Object.entries(this.charge).filter(([, n]) => n > 0);
    const cases = total.flatMap(([id, n]) => Array.from({ length: Math.ceil(n / 5) }, () => id)).slice(0, 14);
    if (tr.length - 1 !== cases.length) {
      tr.removeBetween(1, undefined, true);
      cases.forEach((id, k) => tr.add(this.add.image(-5 + (k % 3) * 5, 5 - Math.floor(k / 3) * 5, `icone:${id}`).setScale(0.36)));
    }
    const g = this.traces.clear();
    g.fillStyle(surLac ? 0xffffff : 0xb4cad9, surLac ? 0.5 : 0.75);
    for (let k = 1; k < this.trace.length; k++) { const p = this.trace[k]; g.fillRect(p.x - 8, p.y - 6, 2, 7); g.fillRect(p.x + 6, p.y - 6, 2, 7); }
    this.emission?.setPosition(this.x, this.y + 8);
    if (this.emission) this.emission.emitting = this.z === 0 && this.vy > 60;
    const cam = this.cameras.main;
    // La luge se tient tout en haut de l'écran : presque toute la vue montre la pente à venir.
    cam.setFollowOffset(0, -cam.height / cam.zoom * 0.33);
    this.baliser();
    const v = cam.midPoint;
    this.sol.setPosition(Math.round(v.x), Math.round(v.y)).setTilePosition(Math.round(v.x), Math.round(v.y));
    this.givre.setPosition(cam.width / 2, cam.height / 2).setDisplaySize(cam.width / cam.zoom + 4, cam.height / cam.zoom + 4).setAlpha(Phaser.Math.Clamp((55 - this.chaleur) / 55, 0, 1));
    page.jauges([{ nom: 'Chaleur', v: this.chaleur / 100, classe: this.chaleur < 30 ? 'rouge' : 'or' }, { nom: 'Prochain feu', v: ((this.y % LUGE.troncon) / LUGE.troncon), classe: 'bleu' }, { nom: `Traîneau ${this.poids}/${this.capacite}`, v: this.poids / this.capacite, classe: this.poids >= this.capacite ? 'rouge' : '' }]);
    page.but(`<b>${Math.floor(this.y / 10)} m</b>${this.bonusN ? `<span class="multi">×${this.bonus} pour ${this.bonusN} prise${this.bonusN > 1 ? 's' : ''}</span>` : ''}`);
    void dt;
  }

  /** Les anneaux au sol, et l'annonce des trois chemins bien avant la fourche. */
  private baliser() {
    const g = this.cercles.clear();
    for (const c of this.choses) {
      if (c.fait || c.g === 'bosse' || Math.abs(c.y - this.y) > 700) continue;
      const r = ({ pin: 17, aurore: 24, glace: 15, buisson: 14, rocher: 17, cristal: 20, glacier: 30, esprit: 16 } as Record<Exclude<Genre, 'bosse'>, number>)[c.g];
      this.cercler(g, c.x, c.y + (c.g === 'glacier' ? 4 : 2), r, c.g === 'rocher' ? 'mal' : 'bon', 0.55);
    }
    const dans = this.y % LUGE.troncon, reste = LUGE.troncon - 354 - dans;
    if (reste < 0 || dans < 1500) { page.bas(''); return; }
    const ici = this.x < -83 ? 0 : this.x > 83 ? 2 : 1;
    page.bas(`<b>Choisis ton chemin, dans ${Math.ceil(reste / 100) * 10} m</b><div>${this.fourche.map((t, k) => `<span class="${k === ici ? 'ici' : ''}" style="--t:#${COULEUR[t].toString(16)}">${['◀ ', '▼ ', ''][k]}${NOMS[t][0]}${k === 2 ? ' ▶' : ''}<i>${[...new Set(NOMS[t][1].map(don))].map((r) => `<img src="${urlIcone(r)}" alt="">`).join('')}</i></span>`).join('')}</div>`, 'fourche');
  }
}
