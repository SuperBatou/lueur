// Mini-jeu de pêche (vue en coupe), pour l'étang du Bourg, le trou dans la glace de la Toundra et la mer du Rivage.
// On lance la ligne : le flotteur se pose sur l'eau, l'hameçon coule tout seul et on le guide à gauche et à droite.
// S'il touche un poisson (ou au bout de la ligne), il remonte : chaque poisson touché pendant la remontée est pris,
// jusqu'à la capacité du moulinet. Plus on descend, plus les trouvailles sont rares (src/data/peche.ts).
// Le fil est une petite corde simulée (points reliés) : il ondule, traîne derrière l'hameçon et se tend à la remontée.
// L'interface (jauge de profondeur, cases des prises, carte du résultat) est en HTML, avec le papier de Humble Pixel.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { ROYAUME } from '../data/monde.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { EAUX, PROFONDEUR_MAX, type Eau, type EauId, type PoissonEtang } from '../data/peche.ts';
import { urlIcone } from '../ui/icones.ts';
import { entrees } from '../entrees.ts';
import { touche } from '../ui/touches.ts';
import { jouerMusique } from './commun.ts';

const SURFACE = 96;            // hauteur du ciel au-dessus de l'eau (px)
const PX_PAR_M = 12;
const FOND = SURFACE + PROFONDEUR_MAX * PX_PAR_M + 48;
const POINTS_CORDE = 18;

type Phase = 'pret' | 'lancer' | 'descente' | 'remontee' | 'sortie' | 'fini';

interface Nageur {
  p: PoissonEtang;
  s: Phaser.GameObjects.Image;
  vx: number;
  yBase: number;
  phase: number;
  sens: number;          // -1 ou 1 (et entre les deux pendant un demi-tour)
  pris: boolean;
  fuite: number;
  curieux: boolean;
  bulle: number;
  ombre: boolean;        // sous la limite de la ligne : silhouette seulement
}

interface Point { x: number; y: number; px: number; py: number }

// Petits dessins en pixels : o contour, s argent, h reflet, g plomb, G reflet du plomb, w ver, r rouge, R rouge clair, b blanc.
const DESSIN_HAMECON = [
  '..oo..',
  '.oGgo.',
  '.oggo.',
  '..oo..',
  '...o..',
  '..oho.',
  '..o.o.',
  '..oso.',
  '...so.',
  '...so.',
  'o..so.',
  'sw.so.',
  'swwso.',
  '.sss..',
  '..oo..',
];
const DESSIN_FLOTTEUR = [
  '..o..',
  '..o..',
  '.oRo.',
  'oRrro',
  'orrro',
  'obbbo',
  'obbbo',
  '.obo.',
  '..o..',
];
const COULEURS: Record<string, number> = { o: 0x2c2633, s: 0xc9d2e2, h: 0xffffff, g: 0x5d6274, G: 0x9aa0b4, w: 0xe98aa2, r: 0xd9453e, R: 0xff8a73, b: 0xfbf6ea };

export class Peche extends Phaser.Scene {
  private phase: Phase = 'pret';
  private eau: Eau = EAUX.etang;
  private largeur = 400;
  private hamecon!: Phaser.GameObjects.Image;
  private flotteur!: Phaser.GameObjects.Image;
  private lumiere!: Phaser.GameObjects.Image;
  private dessinCanne!: Phaser.GameObjects.Graphics;
  private dessinFil!: Phaser.GameObjects.Graphics;
  private vagues!: Phaser.GameObjects.Graphics;
  private corde: Point[] = [];
  private nageurs: Nageur[] = [];
  private prises: Nageur[] = [];
  private profondeurMax = 30;
  private capacite = 2;
  private ignore = 0;
  private vitesseDescente = 62;
  private vxHamecon = 0;
  private touches!: Record<string, Phaser.Input.Keyboard.Key>;
  private demande = false;
  private mains = { x: 0, y: 0 };
  private bout = { x: 0, y: 0 };
  private tension = 0;
  private heros!: Phaser.GameObjects.Sprite;
  private hud: HTMLDivElement | null = null;
  private profondeurAffichee = -1;
  private temps = 0;

  constructor() { super('Peche'); }

  init(data?: { eau?: EauId }) {
    this.eau = EAUX[data?.eau ?? 'etang'];
    this.phase = 'pret';
    this.nageurs = [];
    this.prises = [];
    this.corde = [];
    this.demande = false;
    this.vxHamecon = 0;
    this.tension = 0;
    this.profondeurAffichee = -1;
  }

  create() {
    const jeu = ctx.jeu;
    this.profondeurMax = jeu.profondeurMax();
    this.capacite = jeu.capacitePeche();
    this.ignore = jeu.amelioration('plomb');
    this.vitesseDescente = 62 * (1 + 0.2 * this.ignore);

    // Moins de zoom qu'avant : la scène s'élargit pour remplir l'écran (pixels entiers, 2× ou 3×).
    const zoom = this.zoomVoulu();
    this.largeur = Math.max(300, Math.ceil(this.scale.width / zoom));
    this.creerTextures();
    this.dessinerDecor();
    this.peupler(jeu.chanceBelles());

    // Le héros au bout du ponton, la canne en main.
    const xHeros = Math.round(this.largeur * 0.28);
    this.heros = this.add.sprite(xHeros, SURFACE - 10, 'joueur', 0).setOrigin(0.5, 0.65).setDepth(20).play('repos_droite');
    this.mains = { x: xHeros + 5, y: SURFACE - 13 };
    this.bout = { x: xHeros + 40, y: SURFACE - 36 };
    this.dessinCanne = this.add.graphics().setDepth(21);
    this.dessinFil = this.add.graphics().setDepth(19);
    this.lumiere = this.add.image(0, 0, 'peche_halo').setBlendMode(Phaser.BlendModes.ADD).setDepth(9).setAlpha(0);
    this.hamecon = this.add.image(this.bout.x, this.bout.y + 18, 'peche_hamecon').setOrigin(0.5, 0.1).setDepth(30);
    this.flotteur = this.add.image(this.bout.x, this.bout.y + 10, 'peche_flotteur').setOrigin(0.5, 0.6).setDepth(31);

    const cam = this.cameras.main;
    cam.setBackgroundColor(this.eau.couleurs.ciel);
    cam.setZoom(zoom);
    cam.setBounds(0, 0, this.largeur, FOND);
    cam.startFollow(this.hamecon, true, 0.1, 0.1, 0, -30);
    const ajuster = () => cam.setZoom(Math.max(this.zoomVoulu(), this.scale.width / this.largeur));
    this.scale.on(Phaser.Scale.Events.RESIZE, ajuster);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, ajuster));

    const k = this.input.keyboard!;
    this.touches = k.addKeys('Q,D,A,LEFT,RIGHT,E,SPACE,ESC', false) as Record<string, Phaser.Input.Keyboard.Key>;
    const agir = () => { this.demande = true; };
    const partir = () => { if (this.phase === 'pret' || this.phase === 'fini') this.rentrer(); };
    k.on('keydown-E', agir); k.on('keydown-SPACE', agir); k.on('keydown-ESC', partir);
    // Manette et tactile (v1.4) : A lance et relance, B rentre ; le stick ou le joystick guide l'hameçon.
    const auBord = () => this.phase === 'pret' || this.phase === 'fini';
    const retirer = [
      entrees.definir([
        { action: 'agir', manette: ['A', 'X'], tactile: { libelle: () => (this.phase === 'pret' ? 'Lancer' : this.phase === 'fini' ? 'Relancer' : '…'), principal: true, visible: auBord } },
        { action: 'partir', manette: ['B'], tactile: { libelle: this.eau.id === 'etang' ? 'Rentrer' : 'Rive', visible: auBord } },
        { action: 'menu', manette: ['START'], tactile: { libelle: 'Menu', icone: '☰', haut: true, visible: auBord } },
      ]),
      entrees.sur('agir', agir), entrees.sur('partir', partir), entrees.sur('menu', () => { if (auBord()) ctx.ui.menu(); }),
    ];
    // Les aides de la pêche suivent la manette, le clavier ou le tactile.
    let modeVu = entrees.mode;
    const surMode = () => { if (entrees.mode !== modeVu) { modeVu = entrees.mode; this.majHud(); this.majCarteAide(); } };
    const veille = this.time.addEvent({ delay: 250, loop: true, callback: surMode });
    document.body.classList.add('en-peche');
    this.creerHud();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      retirer.forEach((f) => f());
      veille.remove();
      k.off('keydown-E', agir); k.off('keydown-SPACE', agir); k.off('keydown-ESC', partir);
      document.body.classList.remove('en-peche');
      this.hud?.remove();
      this.hud = null;
    });

    jouerMusique(this, ROYAUME[this.eau.royaume]?.musique ?? ROYAUME.bourg.musique);
    ctx.ui.apparition();
    ctx.ui.invite(null);
  }

  private zoomVoulu() { return Phaser.Math.Clamp(Math.round(this.scale.height / 380), 2, 3); }

  // ─── Textures dessinées en pixels ───────────────────────────────────
  private creerTextures() {
    const faire = (cle: string, dessin: string[]) => {
      if (this.textures.exists(cle)) return;
      const g = this.make.graphics({}, false);
      dessin.forEach((ligne, y) => [...ligne].forEach((c, x) => { if (COULEURS[c] !== undefined) g.fillStyle(COULEURS[c], 1).fillRect(x, y, 1, 1); }));
      g.generateTexture(cle, dessin[0].length, dessin.length);
      g.destroy();
    };
    faire('peche_hamecon', DESSIN_HAMECON);
    faire('peche_flotteur', DESSIN_FLOTTEUR);
    if (!this.textures.exists('peche_halo')) {
      // Halo doux (dégradé radial) autour de l'hameçon, qui éclaire les profondeurs.
      const c = this.textures.createCanvas('peche_halo', 96, 96)!;
      const x = c.getContext();
      const d = x.createRadialGradient(48, 48, 0, 48, 48, 48);
      d.addColorStop(0, 'rgba(255, 241, 196, 0.55)');
      d.addColorStop(0.4, 'rgba(255, 236, 180, 0.22)');
      d.addColorStop(1, 'rgba(255, 236, 180, 0)');
      x.fillStyle = d; x.fillRect(0, 0, 96, 96);
      c.refresh();
    }
    if (!this.textures.exists('peche_point')) {
      const g = this.make.graphics({}, false);
      g.fillStyle(0xffffff, 1).fillCircle(3, 3, 3);
      g.generateTexture('peche_point', 6, 6);
      g.destroy();
    }
  }

  // ─── Décor : ciel, berge, ponton, eau en dégradé, rayons, fond ──────
  private dessinerDecor() {
    const L = this.largeur;
    const cl = this.eau.couleurs;
    const g = this.add.graphics().setDepth(-10);
    // Rive lointaine, en face.
    g.fillStyle(Phaser.Display.Color.ValueToColor(cl.berge).darken(18).color, 1).fillRect(0, SURFACE - 8, L, 8);
    for (let x = 0; x < L; x += 26) g.fillEllipse(x + 10, SURFACE - 8, 30 + (x % 3) * 8, 10 + (x % 4) * 3);
    // L'eau, du clair au profond.
    const haut = Phaser.Display.Color.ValueToColor(cl.haut), bas = Phaser.Display.Color.ValueToColor(cl.bas);
    const bandes = 48;
    for (let k = 0; k < bandes; k++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(haut, bas, bandes - 1, k);
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
      g.fillRect(0, SURFACE + (k * (FOND - SURFACE)) / bandes, L, (FOND - SURFACE) / bandes + 1);
    }
    // Nuages.
    for (let k = 0; k < 4; k++) {
      const n = this.add.ellipse(Math.random() * L, 14 + k * 13, 40 + k * 12, 9, 0xffffff, 0.55).setDepth(-11);
      this.tweens.add({ targets: n, x: n.x + 40 + k * 10, duration: 18000 + k * 4000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // Rayons de lumière sous la surface.
    for (let k = 0; k < 5; k++) {
      const x = (k + 0.5) * (L / 5) + (Math.random() - 0.5) * 30;
      const r = this.add.polygon(0, 0, [x - 6, SURFACE, x + 10, SURFACE, x + 46, SURFACE + 230, x + 10, SURFACE + 230], 0xfff8d8, 0.07)
        .setOrigin(0, 0).setBlendMode(Phaser.BlendModes.ADD).setDepth(-8);
      this.tweens.add({ targets: r, alpha: 0.015, duration: 2600 + k * 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // La berge et le ponton (ou le bord du trou dans la glace).
    const xp = Math.round(L * 0.28);
    if (this.eau.id === 'glace') {
      g.fillStyle(cl.ponton, 1).fillRect(0, SURFACE - 12, xp + 30, 16);
      g.fillStyle(cl.pilotis, 1).fillRect(0, SURFACE + 2, xp + 30, 3);
      g.fillStyle(cl.ponton, 1).fillRect(xp + 84, SURFACE - 12, L - xp - 84, 16);
      g.fillStyle(cl.pilotis, 1).fillRect(xp + 84, SURFACE + 2, L - xp - 84, 3);
      for (let x = 4; x < L; x += 17) if (x < xp + 26 || x > xp + 88) g.fillStyle(0xffffff, 0.7).fillRect(x, SURFACE - 11, 6, 1);
    } else {
      g.fillStyle(cl.berge, 1).fillRect(0, SURFACE - 10, Math.max(40, xp - 50), 12);
      g.fillStyle(cl.pilotis, 1);
      for (let x = xp - 44; x < xp + 22; x += 16) g.fillRect(x, SURFACE - 6, 3, 22);
      for (let x = Math.max(36, xp - 52); x < xp + 26; x += 8) {
        g.fillStyle(((x / 8) | 0) % 2 ? cl.ponton : Phaser.Display.Color.ValueToColor(cl.ponton).darken(8).color, 1).fillRect(x, SURFACE - 9, 8, 4);
      }
      g.fillStyle(0x000000, 0.18).fillRect(Math.max(36, xp - 52), SURFACE - 5, xp + 26 - Math.max(36, xp - 52), 1);
    }
    // Repères de profondeur, discrets, sur le bord droit.
    for (let m = 10; m <= PROFONDEUR_MAX; m += 10) {
      const y = SURFACE + m * PX_PAR_M;
      g.fillStyle(0xffffff, 0.1).fillRect(L - 18, y, 14, 1);
      this.add.text(L - 20, y - 4, `${m} m`, { fontFamily: '"Pixelify Sans"', fontSize: '7px', color: '#e6f4fb', resolution: 6 }).setOrigin(1, 0).setAlpha(0.45).setDepth(-7);
    }
    // Le bout de la ligne : pointillés dorés, puis l'eau plus sombre en dessous.
    const limite = SURFACE + this.profondeurMax * PX_PAR_M;
    for (let x = 0; x < L; x += 8) g.fillStyle(0xffd27a, 0.6).fillRect(x, limite, 4, 1);
    if (this.profondeurMax < PROFONDEUR_MAX) {
      this.add.rectangle(0, limite + 1, L, FOND - limite, 0x05070d, 0.32).setOrigin(0).setDepth(12);
      this.add.text(L / 2, limite + 4, this.eau.id === 'etang' ? 'Bout de la ligne — Papy Nénuphar peut l’allonger' : 'Bout de la ligne — allonge-la auprès de Papy Nénuphar, à l’étang',
        { fontFamily: '"Pixelify Sans"', fontSize: '7px', color: '#ffe4a8', resolution: 6 }).setOrigin(0.5, 0).setDepth(13).setAlpha(0.8);
    }
    // Le fond : sable, cailloux et herbes qui ondulent.
    g.fillStyle(cl.fond, 1).fillRect(0, FOND - 20, L, 20);
    for (let x = 0; x < L; x += 14) g.fillStyle(cl.fondClair, 1).fillEllipse(x + (x % 3) * 3, FOND - 20, 12 + (x % 5) * 3, 6);
    for (let k = 0; k * 11 < L; k++) {
      if (k % 3 === 2) continue;
      const h = 14 + ((k * 37) % 5) * 7;
      const herbe = this.add.rectangle(6 + k * 11, FOND - 18, 2, h, cl.plantes, 0.85).setOrigin(0.5, 1).setDepth(-7);
      this.tweens.add({ targets: herbe, angle: { from: -6, to: 6 }, duration: 1700 + k * 60, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // Bulles qui montent, et vagues de surface redessinées à chaque image.
    this.add.particles(0, 0, 'peche_point', {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, SURFACE + 30, L, FOND - SURFACE - 60) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      lifespan: 4200, frequency: 200, speedY: { min: -24, max: -10 }, speedX: { min: -3, max: 3 }, scale: { start: 0.35, end: 0.15 },
      alpha: { start: 0.35, end: 0 }, tint: cl.bulles,
    }).setDepth(-6);
    this.vagues = this.add.graphics().setDepth(18);
  }

  /** Remplit l'eau de poissons, bande de profondeur par bande de profondeur (plus il y a de place, plus il y en a). */
  private peupler(belles: number) {
    const L = this.largeur;
    const parBande = L / 320;
    for (let m = 3; m < PROFONDEUR_MAX; m += 4) {
      const possibles = this.eau.poissons.filter((p) => m >= p.min && m <= p.max);
      if (!possibles.length) continue;
      const n = Math.max(1, Math.round((m < 20 ? 2 : 1 + Math.random()) * parBande));
      for (let k = 0; k < n; k++) {
        const total = possibles.reduce((s, p) => s + p.poids * (p.rare ? belles : 1), 0);
        let r = Math.random() * total;
        const p = possibles.find((x) => (r -= x.poids * (x.rare ? belles : 1)) <= 0) ?? possibles[0];
        const y = SURFACE + (m + Math.random() * 4) * PX_PAR_M;
        const x = 20 + Math.random() * (L - 40);
        const s = this.add.image(x, y, `icone:${p.id}`).setScale(p.echelle).setDepth(10);
        const vx = p.vitesse * (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.6);
        const ombre = m > this.profondeurMax + 1;
        if (ombre) s.setTint(0x2a3446).setAlpha(0.75);
        this.nageurs.push({ p, s, vx, yBase: y, phase: Math.random() * 10, sens: vx > 0 ? -1 : 1, pris: false, fuite: 0, curieux: Math.random() < 0.3, bulle: Math.random() * 4, ombre });
      }
    }
  }

  // ─── Boucle ─────────────────────────────────────────────────────────
  update(_t: number, dtMs: number) {
    const dt = Math.min(0.05, dtMs / 1000);
    this.temps += dt;
    const bloque = ctx.ui.panneauOuvert();
    const t = this.touches;
    let dx = 0;
    if (!bloque) {
      if (t.LEFT.isDown || t.Q.isDown || t.A.isDown) dx -= 1;
      if (t.RIGHT.isDown || t.D.isDown) dx += 1;
      dx = Phaser.Math.Clamp(dx + entrees.axe().x * 1.2, -1, 1);
    }
    const demande = this.demande && !bloque;
    this.demande = false;

    this.animerPoissons(dt);
    const h = this.hamecon;
    const profondeur = Math.max(0, (h.y - SURFACE) / PX_PAR_M);
    // Le guidage a un peu d'inertie : l'hameçon glisse dans l'eau au lieu de sauter d'un pixel à l'autre.
    const guider = (vitesse: number) => {
      this.vxHamecon += (dx * vitesse - this.vxHamecon) * Math.min(1, dt * 7);
      h.x = Phaser.Math.Clamp(h.x + this.vxHamecon * dt, 8, this.largeur - 8);
      h.setAngle(Phaser.Math.Clamp(-this.vxHamecon * 0.12, -14, 14));
    };

    if (this.phase === 'pret') {
      // La ligne pend sous le bout de la canne, et se balance doucement.
      const balance = Math.sin(this.temps * 1.8) * 3;
      this.flotteur.setPosition(this.bout.x + balance * 0.6, this.bout.y + 14);
      h.setPosition(this.bout.x + balance, this.bout.y + 24).setAngle(balance * 2);
      if (demande) this.lancer();
    } else if (this.phase === 'descente') {
      guider(100);
      h.y += this.vitesseDescente * dt * Math.min(1, 0.35 + profondeur / 3);
      const touche = this.toucher();
      if (touche) {
        if (this.ignore > 0) {
          this.ignore--;
          touche.fuite = 1.2;
          touche.vx = touche.s.x < h.x ? -Math.abs(touche.vx) - 20 : Math.abs(touche.vx) + 20;
          ctx.son('blup_1', 0.4);
          this.majHud();
        } else this.commencerRemontee(touche);
      } else if (profondeur >= this.profondeurMax) this.commencerRemontee(null);
    } else if (this.phase === 'remontee') {
      guider(115);
      h.y -= 135 * dt;
      if (this.prises.length < this.capacite) {
        const touche = this.toucher();
        if (touche) this.attraper(touche);
      }
      if (h.y <= SURFACE + 3) this.sortirDeLEau();
    } else if (this.phase === 'fini' && demande) {
      this.scene.restart({ eau: this.eau.id });
      return;
    }

    // Les prises frétillent au bout de l'hameçon.
    this.prises.forEach((n, k) => {
      if (this.phase === 'sortie' || this.phase === 'fini') return;
      const fretille = Math.sin(this.temps * 22 + k) * 12;
      n.s.setPosition(h.x + (k % 2 ? 4 : -4), h.y + 10 + k * 5).setAngle(80 + fretille);
    });
    // Le flotteur suit l'hameçon sur l'eau (avec du retard) et danse sur les vagues.
    if (this.phase === 'descente' || this.phase === 'remontee') {
      const f = this.flotteur;
      f.x += (h.x - f.x) * Math.min(1, dt * 1.6);
      f.y = SURFACE - 1 + Math.sin(this.temps * 3 + f.x * 0.05) * 1.2 + (this.tension > 0.5 ? 2 : 0);
    }
    this.tension = Phaser.Math.Linear(this.tension, this.phase === 'remontee' ? 1 : 0, Math.min(1, dt * 4));

    // La petite lumière de l'hameçon se voit de plus en plus en descendant.
    this.lumiere.setPosition(h.x, h.y + 8).setAlpha(Phaser.Math.Clamp((profondeur - 4) / 40, 0, 0.55));
    this.dessinerCanneEtFil(dt);
    this.dessinerVagues();
    if (this.phase === 'descente' || this.phase === 'remontee') {
      const m = Math.floor(profondeur);
      if (m !== this.profondeurAffichee) { this.profondeurAffichee = m; this.majProfondeur(m); }
    }
  }

  private animerPoissons(dt: number) {
    const h = this.hamecon;
    const actif = this.phase === 'descente' || this.phase === 'remontee';
    const rayonLumiere = 46;
    for (const n of this.nageurs) {
      if (n.pris) continue;
      const s = n.s;
      n.fuite = Math.max(0, n.fuite - dt);
      // Vitesse qui varie un peu, comme un poisson qui hésite.
      const elan = 1 + 0.35 * Math.sin(this.temps * 0.8 + n.phase);
      let vx = n.vx * elan * (n.fuite > 0 ? 3 : 1);
      // Les curieux s'approchent de l'hameçon quand il passe près d'eux.
      const dxH = h.x - s.x, dyH = h.y + 10 - s.y;
      const dist = Math.hypot(dxH, dyH);
      if (actif && n.curieux && !n.ombre && n.fuite <= 0 && dist < 48 && n.p.vitesse > 0) {
        vx += Math.sign(dxH) * 10;
        n.yBase += Math.sign(dyH) * Math.min(Math.abs(dyH), 6 * dt);
      }
      s.x += vx * dt;
      if (s.x < 10 || s.x > this.largeur - 10 || (n.p.vitesse > 0 && Math.random() < dt * 0.06)) {
        n.vx = -n.vx;
        s.x = Phaser.Math.Clamp(s.x, 10, this.largeur - 10);
      }
      // Demi-tour en douceur : le poisson s'amincit puis se retourne.
      const sensVoulu = n.vx > 0 ? -1 : 1;
      n.sens += (sensVoulu - n.sens) * Math.min(1, dt * 7);
      const nage = n.p.vitesse > 0;
      const queue = nage ? 1 + 0.07 * Math.sin(this.temps * (10 + n.p.vitesse * 0.2) + n.phase) : 1;
      s.setScale(n.p.echelle * n.sens * queue, n.p.echelle * (nage ? 1 - 0.03 * Math.sin(this.temps * 10 + n.phase) : 1));
      s.setAngle(nage ? Math.sin(this.temps * 5 + n.phase) * 5 : Math.sin(this.temps * 0.7 + n.phase) * 8);
      s.y = n.yBase + Math.sin(this.temps * 1.3 + n.phase) * (nage ? 3 : 1.2);
      // Plus c'est profond, plus c'est sombre… sauf près de la lumière de l'hameçon.
      if (!n.ombre) {
        const fond = Phaser.Math.Clamp((s.y - SURFACE) / (PROFONDEUR_MAX * PX_PAR_M), 0, 1);
        const eclaire = actif ? Phaser.Math.Clamp(1 - dist / rayonLumiere, 0, 1) : 0;
        const k = Math.max(0, fond * 0.55 - eclaire * 0.55);
        const c = Math.round(255 * (1 - k));
        s.setTint(Phaser.Display.Color.GetColor(c, c, Math.min(255, c + Math.round(50 * k))));
      }
      // Une bulle de temps en temps, et un éclat pour les belles prises.
      n.bulle -= dt;
      if (n.bulle <= 0 && !n.ombre) {
        n.bulle = 2.5 + Math.random() * 4;
        const b = this.add.image(s.x - 6 * n.sens, s.y - 2, 'peche_point').setScale(0.3).setAlpha(0.6).setTint(this.eau.couleurs.bulles).setDepth(11);
        this.tweens.add({ targets: b, y: b.y - 26, alpha: 0, scale: 0.45, duration: 1500, onComplete: () => b.destroy() });
        if (n.p.rare) {
          const e = this.add.image(s.x + (Math.random() - 0.5) * 10, s.y - 4, 'peche_point').setScale(0.4).setTint(0xfff2a8).setBlendMode(Phaser.BlendModes.ADD).setDepth(12);
          this.tweens.add({ targets: e, scale: 0.05, alpha: 0, duration: 700, onComplete: () => e.destroy() });
        }
      }
    }
  }

  // ─── Canne, fil et vagues ───────────────────────────────────────────
  private dessinerCanneEtFil(dt: number) {
    const g = this.dessinCanne.clear();
    // La canne plie un peu, et beaucoup plus quand un poisson tire.
    const pli = 4 + this.tension * 9;
    const bx = this.bout.x, by = this.bout.y + this.tension * 7;
    const cx = (this.mains.x + bx) / 2 + 2, cy = (this.mains.y + by) / 2 - pli;
    const canne = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(this.mains.x, this.mains.y), new Phaser.Math.Vector2(cx, cy), new Phaser.Math.Vector2(bx, by));
    g.lineStyle(3, 0x3d2a22, 1); canne.draw(g, 16);
    g.lineStyle(1.4, 0xb07a44, 1); canne.draw(g, 16);
    g.fillStyle(0x3d2a22, 1).fillCircle(this.mains.x + 3, this.mains.y + 1, 2.2); // le moulinet

    const fil = this.dessinFil.clear();
    fil.lineStyle(0.8, 0xf6f2e6, 0.85);
    const f = this.flotteur, h = this.hamecon;
    // Du bout de la canne au flotteur : le fil pend, puis se tend quand on remonte.
    const mou = (this.phase === 'pret' ? 2 : 14) * (1 - this.tension) + 1;
    const haut = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(bx, by), new Phaser.Math.Vector2((bx + f.x) / 2, Math.max(by, f.y) + mou), new Phaser.Math.Vector2(f.x, f.y - 4));
    haut.draw(fil, 14);
    // Du flotteur à l'hameçon : une petite corde simulée.
    this.simulerCorde(dt, f.x, f.y + 3, h.x, h.y);
    fil.beginPath();
    fil.moveTo(this.corde[0].x, this.corde[0].y);
    for (let i = 1; i < this.corde.length; i++) fil.lineTo(this.corde[i].x, this.corde[i].y);
    fil.strokePath();
  }

  private simulerCorde(dt: number, ax: number, ay: number, bx: number, by: number) {
    const n = POINTS_CORDE;
    if (this.corde.length !== n + 1) {
      this.corde = Array.from({ length: n + 1 }, (_, i) => {
        const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n;
        return { x, y, px: x, py: y };
      });
    }
    const c = this.corde;
    const dansLEau = this.phase === 'descente' || this.phase === 'remontee';
    const longueur = Math.hypot(bx - ax, by - ay) * (this.phase === 'pret' ? 1.02 : 1.05 + 0.08 * (1 - this.tension)) / n;
    const pas = Math.min(1, dt * 60);
    for (let i = 1; i < n; i++) {
      const p = c[i];
      const vx = (p.x - p.px) * 0.86, vy = (p.y - p.py) * 0.86;
      p.px = p.x; p.py = p.y;
      // Dans l'eau, le fil flotte presque et ondule avec le courant.
      const courant = dansLEau ? Math.sin(this.temps * 1.6 + i * 0.5) * 0.05 : 0;
      p.x += vx + courant * pas;
      p.y += vy + (dansLEau ? 0.015 : 0.12) * pas;
    }
    c[0].x = ax; c[0].y = ay; c[n].x = bx; c[n].y = by;
    for (let k = 0; k < 6; k++) {
      for (let i = 0; i < n; i++) {
        const a = c[i], b = c[i + 1];
        const ex = b.x - a.x, ey = b.y - a.y;
        const d = Math.hypot(ex, ey) || 0.0001;
        const diff = (d - longueur) / d;
        if (diff < 0 && k > 0) continue; // un fil se plie, il ne pousse pas
        const wa = i === 0 ? 0 : 0.5, wb = i + 1 === n ? 0 : 0.5;
        a.x += ex * diff * wa; a.y += ey * diff * wa;
        b.x -= ex * diff * wb; b.y -= ey * diff * wb;
      }
    }
  }

  private dessinerVagues() {
    const g = this.vagues.clear();
    const L = this.largeur;
    g.lineStyle(1, 0xffffff, 0.55).beginPath();
    for (let x = 0; x <= L; x += 4) {
      const y = SURFACE + Math.sin(x * 0.09 + this.temps * 2.2) * 0.9 + Math.sin(x * 0.031 - this.temps * 1.3) * 0.7;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokePath();
  }

  // ─── Lancer, touches, remontée ──────────────────────────────────────
  private lancer() {
    this.phase = 'lancer';
    this.majHud();
    ctx.son('cloth1', 0.5);
    const arrivee = Phaser.Math.Clamp(this.bout.x + 46 + Math.random() * 30, 20, this.largeur - 20);
    // Le flotteur et l'hameçon volent en arc jusqu'à l'eau.
    const depart = { x: this.flotteur.x, y: this.flotteur.y };
    const vol = { t: 0 };
    this.tweens.add({
      targets: vol, t: 1, duration: 520, ease: 'Sine.easeOut',
      onUpdate: () => {
        const x = Phaser.Math.Linear(depart.x, arrivee, vol.t);
        const y = Phaser.Math.Linear(depart.y, SURFACE - 1, vol.t) - Math.sin(vol.t * Math.PI) * 34;
        this.flotteur.setPosition(x, y);
        this.hamecon.setPosition(x + 2, y + 8);
      },
      onComplete: () => {
        this.eclabousser(arrivee, 1);
        ctx.son('blup_2', 0.6);
        this.phase = 'descente';
        this.hamecon.setPosition(arrivee, SURFACE + 4);
        this.majHud();
      },
    });
  }

  private toucher(): Nageur | null {
    const h = this.hamecon;
    for (const n of this.nageurs) {
      if (n.pris || n.fuite > 0) continue;
      const r = 6 + 10 * n.p.echelle;
      if (Math.abs(n.s.x - h.x) < r && Math.abs(n.s.y - (h.y + 10)) < r * 0.7) return n;
    }
    return null;
  }

  private commencerRemontee(premier: Nageur | null) {
    this.phase = 'remontee';
    this.majHud();
    if (premier) this.attraper(premier);
    else ctx.son('blup_2', 0.5);
    // Le flotteur plonge d'un coup : ça mord !
    if (premier) {
      this.tweens.add({ targets: this.flotteur, y: SURFACE + 5, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
      this.eclabousser(this.flotteur.x, 0.6);
    }
    this.cameras.main.shake(140, 0.004);
  }

  private attraper(n: Nageur) {
    n.pris = true;
    this.prises.push(n);
    n.s.clearTint().setAlpha(1).setDepth(31).setScale(n.p.echelle);
    ctx.son(n.p.rare ? 'flute_2' : 'blup_1', n.p.rare ? 0.6 : 0.5);
    // « Prise ! » qui s'envole, et une couronne de bulles.
    const txt = this.add.text(n.s.x, n.s.y - 8, n.p.rare ? 'Belle prise !' : 'Prise !', {
      fontFamily: '"Pixelify Sans"', fontSize: '8px', color: n.p.rare ? '#ffe28a' : '#ffffff', stroke: '#21324a', strokeThickness: 2, resolution: 6,
    }).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: txt, y: txt.y - 20, alpha: 0, duration: 900, ease: 'Quad.easeOut', onComplete: () => txt.destroy() });
    for (let k = 0; k < 6; k++) {
      const b = this.add.image(n.s.x, n.s.y, 'peche_point').setScale(0.4).setTint(0xe8f7ff).setAlpha(0.8).setDepth(32);
      const a = (k / 6) * Math.PI * 2;
      this.tweens.add({ targets: b, x: b.x + Math.cos(a) * 12, y: b.y + Math.sin(a) * 12 - 6, alpha: 0, scale: 0.1, duration: 500, onComplete: () => b.destroy() });
    }
    this.majHud(n.p.id);
  }

  private eclabousser(x: number, force: number) {
    const e = this.add.particles(x, SURFACE, 'peche_point', {
      speed: { min: 25 * force, max: 70 * force }, angle: { min: 210, max: 330 }, gravityY: 260, lifespan: 600,
      scale: { start: 0.45, end: 0.1 }, tint: 0xeaf8ff, emitting: false,
    }).setDepth(33);
    e.explode(Math.round(12 * force));
    this.time.delayedCall(900, () => e.destroy());
    const rond = this.add.ellipse(x, SURFACE + 1, 6, 2, 0xffffff, 0).setStrokeStyle(1, 0xffffff, 0.8).setDepth(18);
    this.tweens.add({ targets: rond, scaleX: 5 * force + 1, scaleY: 2, alpha: 0, duration: 700, onComplete: () => rond.destroy() });
  }

  /** Les prises jaillissent de l'eau et volent jusqu'au panier, puis la carte du résultat s'affiche. */
  private sortirDeLEau() {
    this.phase = 'sortie';
    this.majHud();
    this.eclabousser(this.hamecon.x, this.prises.length ? 1.2 : 0.5);
    ctx.son(this.prises.length ? 'blup_1' : 'blup_2', 0.6);
    const panier = { x: this.heros.x - 14, y: SURFACE - 12 };
    this.prises.forEach((n, k) => {
      const depart = { x: n.s.x, y: n.s.y };
      const vol = { t: 0 };
      n.s.setAngle(0);
      this.tweens.add({
        targets: vol, t: 1, duration: 650, delay: k * 120, ease: 'Sine.easeInOut',
        onUpdate: () => {
          n.s.setPosition(Phaser.Math.Linear(depart.x, panier.x, vol.t), Phaser.Math.Linear(depart.y, panier.y, vol.t) - Math.sin(vol.t * Math.PI) * 40);
          n.s.setAngle(vol.t * 360);
        },
        onComplete: () => { n.s.setVisible(false); ctx.son('handleCoins', 0.25); },
      });
    });
    this.tweens.add({ targets: this.hamecon, x: this.bout.x, y: this.bout.y + 24, angle: 0, duration: 600, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.flotteur, x: this.bout.x, y: this.bout.y + 14, duration: 600, ease: 'Sine.easeOut' });
    this.time.delayedCall(650 + this.prises.length * 120, () => this.finir());
  }

  private finir() {
    this.phase = 'fini';
    const jeu = ctx.jeu;
    const nouveaux = new Set(this.prises.filter((n) => !jeu.etat.decouvert[n.p.id]).map((n) => n.p.id));
    const gains = jeu.rentrerPrises(this.prises.map((n) => n.p.id));
    if (this.prises.some((n) => n.p.rare)) ctx.son('flute_4', 0.6);
    this.montrerResultat(gains, nouveaux);
  }

  private async rentrer() {
    this.phase = 'fini';
    this.hud?.classList.add('part');
    ctx.ui.invite(null);
    await ctx.ui.fondu();
    this.scene.start('Monde', { depuis: null });
  }

  // ─── Interface (HTML) ───────────────────────────────────────────────
  private creerHud() {
    const jeu = ctx.jeu;
    const div = document.createElement('div');
    div.id = 'hud-peche';
    const especes = [...this.eau.poissons].sort((a, b) => a.min - b.min);
    const repere = (m: number) => `${(m / PROFONDEUR_MAX) * 100}%`;
    const icones = especes.map((p, i) => {
      const connue = !!jeu.etat.peche.prises[p.id];
      const nom = connue ? `${RESSOURCE[p.id]?.nom ?? p.id} — dès ${p.min} m` : `Une espèce inconnue — dès ${p.min} m`;
      return `<img class="espece ${connue ? '' : 'inconnue'} ${i % 2 ? 'decale' : ''}" style="top:${repere(p.min)}" src="${urlIcone(p.id)}" alt="" title="${nom}">`;
    }).join('');
    div.innerHTML = `
      <div class="jauge-peche">
        <div class="titre">${this.eau.nom}</div>
        <div class="regle">
          <div class="ombre-ligne" style="top:${repere(this.profondeurMax)}"></div>
          <div class="limite" style="top:${repere(this.profondeurMax)}"><span>${this.profondeurMax} m</span></div>
          ${[10, 20, 30, 40, 50, 60, 70, 80, 90].map((m) => `<i style="top:${repere(m)}"></i>`).join('')}
          <div class="curseur" style="top:0%"><b>0 m</b></div>
          ${icones}
        </div>
      </div>
      <div class="prises-peche">${Array.from({ length: this.capacite }, () => '<div class="case-peche"></div>').join('')}<small class="plomb"></small></div>
      <div class="touches-peche"></div>
      <div class="carte-peche cache"></div>`;
    document.body.appendChild(div);
    this.hud = div;
    this.majHud();
  }

  private majHud(nouvelle?: string) {
    const div = this.hud;
    if (!div) return;
    const cases = div.querySelectorAll<HTMLDivElement>('.case-peche');
    this.prises.forEach((n, k) => {
      const c = cases[k];
      if (!c || c.dataset.id) return;
      c.dataset.id = n.p.id;
      c.innerHTML = `<img src="${urlIcone(n.p.id)}" alt="">`;
      c.classList.toggle('rare', !!n.p.rare);
      if (n.p.id === nouvelle) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
    });
    const plomb = div.querySelector<HTMLElement>('.plomb')!;
    plomb.textContent = this.ignore > 0 ? `Plomb : ignore encore ${this.ignore} poisson${this.ignore > 1 ? 's' : ''}` : '';
    const partir = this.eau.id === 'etang' ? 'rentrer au Bourg' : 'revenir sur la rive';
    const m = entrees.mode;
    div.querySelector<HTMLElement>('.touches-peche')!.innerHTML =
      this.phase === 'pret' ? (m === 'tactile' ? 'Lance la ligne, puis guide l’hameçon avec le joystick' : `${this.aide('agir')} lancer la ligne · ${this.aide('retour')} ${partir}`)
      : this.phase === 'descente' ? (m === 'manette' ? 'Stick gauche : guider l’hameçon' : m === 'tactile' ? 'Joystick : guider l’hameçon' : '<b>Q</b>/<b>D</b> ou <b>←</b>/<b>→</b> guider l’hameçon')
      : this.phase === 'remontee' ? 'Ça remonte ! Guide l’hameçon vers d’autres poissons'
      : '';
  }

  private majProfondeur(m: number) {
    const c = this.hud?.querySelector<HTMLElement>('.curseur');
    if (!c) return;
    c.style.top = `${(Math.min(m, PROFONDEUR_MAX) / PROFONDEUR_MAX) * 100}%`;
    c.querySelector('b')!.textContent = `${m} m`;
  }

  private montrerResultat(gains: { id: string; n: number }[], nouveaux: Set<string>) {
    const carte = this.hud?.querySelector<HTMLDivElement>('.carte-peche');
    if (!carte) return;
    const poissons = gains.filter((g) => g.id !== 'eclat');
    const eclats = gains.find((g) => g.id === 'eclat');
    const vide = this.eau.id === 'etang' ? 'Rien cette fois… Papy dit que l’étang aime les gens patients.'
      : this.eau.id === 'glace' ? 'Rien cette fois… Sous la glace, les poissons prennent leur temps.'
      : 'Rien cette fois… La mer est grande, moussaillon !';
    const titre = poissons.length ? (this.prises.some((n) => n.p.rare) ? 'Superbe pêche !' : 'Belle pêche !') : 'Pas de chance…';
    carte.innerHTML = `
      <div class="ruban"><span>${titre}</span></div>
      <div class="papier">
        ${poissons.length ? `<div class="liste">${poissons.map((g) => `
          <div class="prise ${nouveaux.has(g.id) ? 'neuve' : ''}">
            <img src="${urlIcone(g.id)}" alt=""><span>${RESSOURCE[g.id]?.nom ?? g.id}${g.n > 1 ? ` <b>×${g.n}</b>` : ''}</span>
            ${nouveaux.has(g.id) ? '<em class="tampon">Nouveau !</em>' : ''}
          </div>`).join('')}</div>` : `<p class="rien">${vide}</p>`}
        ${eclats ? `<p class="bonus"><img src="${urlIcone('eclat')}" alt=""> +${eclats.n} éclats</p>` : ''}
        <p class="suite"></p>
      </div>`;
    carte.classList.remove('cache');
    this.majCarteAide();
    this.majHud();
  }

  /** Une touche du clavier (en gras, comme avant) ou un bouton de manette. */
  private aide(g: 'agir' | 'retour') {
    return entrees.mode === 'manette' ? touche(g) : `<b>${g === 'agir' ? 'E' : 'Échap'}</b>`;
  }

  /** La ligne du bas de la carte de prise : relancer, ou rentrer. */
  private majCarteAide() {
    const p = this.hud?.querySelector<HTMLElement>('.carte-peche .suite');
    if (!p) return;
    const partir = this.eau.id === 'etang' ? 'rentrer au Bourg' : 'revenir sur la rive';
    p.innerHTML = entrees.mode === 'tactile' ? `« Relancer » ou « ${this.eau.id === 'etang' ? 'Rentrer' : 'Rive'} »` : `${this.aide('agir')} relancer · ${this.aide('retour')} ${partir}`;
  }
}
