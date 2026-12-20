// Les Songes : une salle fermée où le lapin survit aux vagues d'Ombres. Les sorts partent tout seuls,
// on se déplace, on ramasse les fragments de lumière, on choisit un sort ou un passif à chaque niveau.
// Quatre songes (src/data/songes.ts), chacun avec sa salle, son ambiance, ses Ombres et son boss.
// Les salles sont bâties avec l'atlas du DungeonTileset II de 0x72 (CC0). Interface : src/ui/songe-ui.ts.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { ROYAUME } from '../data/monde.ts';
import {
  NIVEAU_MAX_PASSIF, NIVEAU_MAX_SORT, OMBRE, PASSIFS, SONGE, SORT, plancheOmbre,
  type MotifBoss, type Ombre, type PassifId, type Songe as DefSonge, type SongeId, type SortId,
} from '../data/songes.ts';
import type { ProfilSonge, ResultatSonge } from '../jeu/jeu.ts';
import { jouerMusique, suivreZoom, textureHalo } from './commun.ts';
import type { ChoixSonge } from '../ui/songe-ui.ts';
import { Baguette, type CoupRune } from './baguette.ts';
import { jouerFx } from './fx.ts';
import { EMPLACEMENTS_SONGE_MAX, RUNES, type Element } from '../data/runes.ts';
import { NIVEAU_ELAN, dureeRecharge } from '../data/talents.ts';
import {
  ALTERATION, PV_GARDIEN, SONGE_SANS_FOND, coutManaRune, echosProfondeur, fmt, forceRune, genererProfondeur, type Profondeur,
} from '../data/abysse.ts';

const T = 16;
const VITESSE_BASE = 92;
const AIMANT_BASE = 40;
const MAX_OMBRES = 230;
const SOLS = ['floor_1', 'floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8'];
const POIDS_SOLS = [30, 6, 6, 4, 3, 3, 2, 2];

interface Ennemi {
  s: Phaser.GameObjects.Sprite;
  def: Ombre;
  pv: number;
  pvMax: number;
  rayon: number;
  vitesse: number;
  degats: number;
  biais: number;       // petit écart de cap, pour contourner les colonnes
  teinte: number | null;
  lent: number;        // ralenti jusqu'à (ms de songe)
  orbe: number;        // prochain coup d'orbe possible
  flash: number;
  tir: number;         // prochain éclat (Ombres qui tirent)
  mort: boolean;
  armure: number;
  bouclier: number;
  brule?: { fin: number; dps: number; prochain: number };
  marque?: { el: Element; fin: number };
  gel?: number;        // pris dans la glace jusqu'à (réaction Gel)
  fragile?: number;    // armure ignorée jusqu'à (réaction Supraconduction)
  petit?: boolean;     // né d'une scission (Songe sans fond) : ne se scinde plus
}

/** Ce qu'une descente emporte d'une profondeur à la suivante du Songe sans fond. */
export interface DescenteSansFond {
  profondeur: number; depart: number; graine: number; echos: number; gardiens: number; tmsTotal: number;
  report?: {
    niveau: number; xp: number; niveauxEnAttente: number; sorts: [SortId, number][]; passifs: [PassifId, number][];
    pv: number; pvMax: number; suite: (string | null)[]; emplacementsSonge: number; butin: Record<string, number>;
    ombres: number; majeures: number; relances: number; secondeChance: boolean; egide: boolean;
    sortsMax: number; intactMax: number; degats: number; tirs: number; reactions: Record<string, number>;
  };
}

interface Projectile {
  img: Phaser.GameObjects.Image;
  vx: number; vy: number;
  vie: number;
  degats: number;
  perce: number;
  rayon: number;
  sort: SortId;
  touches: Set<Ennemi>;
  chercheur?: { vitesse: number; cible: Ennemi | null };
  tourne?: number;
}

/** Un éclat lancé par une Ombre : il fond sur les colonnes, il faut l'esquiver ou se cacher. */
interface Eclat { img: Phaser.GameObjects.Image; vx: number; vy: number; vie: number; degats: number }

interface Ramassable {
  img: Phaser.GameObjects.Image;
  type: 'xp' | 'objet' | 'soin';
  valeur: number;
  id?: string;
  attire: boolean;
}

interface Brume { img: Phaser.GameObjects.Image; fx?: Phaser.GameObjects.Sprite | null; x: number; y: number; rayon: number; fin: number; prochain: number; degats: number }
interface Obstacle { x: number; y: number; r: number }
interface Point { x: number; y: number; cache: boolean }

export class Songe extends Phaser.Scene {
  private idSonge: SongeId = 'jardin';
  private songe!: DefSonge;
  private profil!: ProfilSonge;
  private joueur!: Phaser.GameObjects.Sprite;
  private zone = new Phaser.Geom.Rectangle();
  private obstacles: Obstacle[] = [];
  private touches!: Record<string, Phaser.Input.Keyboard.Key>;
  private particules!: Phaser.GameObjects.Particles.ParticleEmitter;
  private fumee!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dir = new Phaser.Math.Vector2(1, 0);
  private dirAnim: 'bas' | 'haut' | 'gauche' | 'droite' = 'bas';

  private tms = 0;                     // temps du songe en ms (s'arrête pendant les choix)
  private pv = 60;
  private pvMax = 60;
  private niveau = 1;
  private xp = 0;
  private niveauxEnAttente = 0;
  private sorts = new Map<SortId, { niveau: number; prochain: number }>();
  private passifs = new Map<PassifId, number>();
  private ennemis: Ennemi[] = [];
  private projectiles: Projectile[] = [];
  private eclats: Eclat[] = [];
  private ramassables: Ramassable[] = [];
  private brumes: Brume[] = [];
  private orbes: Phaser.GameObjects.Image[] = [];
  private angleOrbes = 0;
  private prochaineVague = 0;
  private majeuresLancees = 0;
  private boss: Ennemi | null = null;
  private motifs: { m: MotifBoss; prochain: number }[] = [];
  private charge: { phase: 'vise' | 'fonce'; fin: number; vx: number; vy: number } | null = null;
  private invulnerable = 0;
  private egide = 0;                    // bouclier prêt à partir de cet instant (0 = pas de bouclier)
  private egideImg: Phaser.GameObjects.Image | null = null;
  private secondeChance = false;
  private relances = 0;
  private dernierCoup = 0;
  private intactMax = 0;
  private sortsMax = 0;
  private ombresDissipees = 0;
  private majeuresDissipees = 0;
  private butin: Record<string, number> = {};
  private enPause = false;
  private fini = false;
  private victoire = false;
  private prochainHud = 0;
  private baguette!: Baguette;
  private veille = 0;
  private emplacementsSonge = 0;     // emplacements ajoutés au bâton pendant cette nuit
  private degatsEncaisses = 0;
  private elan = { pret: 0, fin: 0, vx: 0, vy: 0 };   // ruée (aptitude Course)
  // Songe sans fond
  private descente: DescenteSansFond | null = null;
  private prof: Profondeur | null = null;
  private bonusAb = { degats: 1, pv: 1, mana: 1, delai: 1, echos: 1, butin: 1, niveauDepart: 0 };
  private breche: { x: number; y: number; objets: Phaser.GameObjects.GameObject[] } | null = null;
  private descendu = false;

  constructor() {
    super('Songe');
  }

  init(data?: { songe?: SongeId; descente?: DescenteSansFond }) {
    this.idSonge = data?.songe && SONGE[data.songe] ? data.songe : 'jardin';
    if (this.idSonge === SONGE_SANS_FOND) {
      const depart = ctx.jeu.departAbysse();
      this.descente = data?.descente ?? { profondeur: depart, depart, graine: (Math.random() * 2 ** 32) >>> 0, echos: 0, gardiens: 0, tmsTotal: 0 };
    } else this.descente = null;
    this.prof = null; this.breche = null; this.descendu = false;
    this.tms = 0; this.niveau = 1; this.xp = 0; this.niveauxEnAttente = 0;
    this.sorts = new Map(); this.passifs = new Map();
    this.ennemis = []; this.projectiles = []; this.eclats = []; this.ramassables = []; this.brumes = []; this.orbes = []; this.obstacles = [];
    this.angleOrbes = 0; this.prochaineVague = 0; this.majeuresLancees = 0; this.boss = null; this.motifs = []; this.charge = null;
    this.invulnerable = 0; this.egide = 0; this.egideImg = null; this.dernierCoup = 0; this.intactMax = 0; this.sortsMax = 0;
    this.ombresDissipees = 0; this.majeuresDissipees = 0; this.butin = {};
    this.enPause = false; this.fini = false; this.victoire = false; this.prochainHud = 0; this.emplacementsSonge = 0; this.degatsEncaisses = 0; this.elan = { pret: 0, fin: 0, vx: 0, vy: 0 };
    this.dir.set(1, 0);
  }

  create() {
    if (this.descente) {
      this.prof = genererProfondeur(this.descente.profondeur, this.descente.graine);
      this.songe = this.prof.songe;
      this.bonusAb = ctx.jeu.bonusAbysse();
    } else this.songe = SONGE[this.idSonge];
    this.profil = ctx.jeu.profilSonge();
    this.veille = ctx.jeu.veilleSonge(this.idSonge);
    this.baguette = new Baguette({
      scene: this,
      tms: () => this.tms,
      joueur: () => this.joueur,
      direction: () => this.dir,
      ennemis: () => this.ennemis,
      blesser: (e, degats, coup) => this.blesser(e as Ennemi, degats, coup.recul ?? 0, true, coup),
      soigner: (pv) => { this.pv = Math.min(this.pvMax, this.pv + pv); },
      bonusDegats: () => this.bonusDegats(),
      facteurDelai: () => Math.max(0.3, 1 - (this.profil.recharge + this.profil.rythme + (this.passifs.get('sablier') ?? 0) * 4 + (this.passifs.get('celerite') ?? 0) * 8) / 100) * (this.descente ? this.bonusAb.delai : 1),
      facteurZone: () => this.facteurZone(),
      bonusMana: () => (1 + (this.passifs.get('puits') ?? 0) * 0.2 + this.profil.mana / 100) * (this.descente ? this.bonusAb.mana : 1),
      facteurRegen: () => (this.prof?.alterations.includes('mana_tari') ? 0.65 : 1),
      forceRune: (id) => (this.descente ? forceRune(ctx.jeu.niveauRuneAbysse(id)) : 1),
      coutRune: (id) => (this.descente ? coutManaRune(ctx.jeu.niveauRuneAbysse(id)) : 1),
      resonance: () => this.profil.resonance,
    }, ctx.jeu.statsBaton(), ctx.jeu.suiteRunes());
    this.pvMax = this.pv = Math.round(this.profil.pv * (this.descente ? this.bonusAb.pv : 1));
    this.secondeChance = this.profil.secondeChance;
    this.relances = this.profil.relances;
    if (this.profil.egide) this.egide = 1;
    for (const s of this.profil.depart) this.sorts.set(s, { niveau: 1, prochain: 600 });
    const niveauDepart = this.profil.niveauDepart + (this.descente && !this.descente.report ? this.bonusAb.niveauDepart : 0);
    if (niveauDepart > 0) { this.niveau += niveauDepart; this.niveauxEnAttente += niveauDepart; }
    this.reprendreDescente();
    this.majOrbes();

    textureHalo(this);
    this.creerTextures();
    const th = this.songe.theme;
    this.cameras.main.setBackgroundColor(th.fond);
    this.construireSalle();

    const { l: W, h: H } = this.songe.taille;
    this.joueur = this.add.sprite(W * T / 2, H * T / 2 + 2 * T, 'joueur', 0).setOrigin(0.5, 0.65).play('repos_bas');
    if (this.profil.egide) {
      this.egideImg = this.add.image(0, 0, 'halo_doux').setTint(0x9fe8ff).setDisplaySize(34, 34).setAlpha(0.4)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(69000);
    }
    const cam = this.cameras.main;
    cam.setBounds(-3 * T, -6 * T, (W + 6) * T, (H + 10) * T);
    cam.startFollow(this.joueur, true, 0.2, 0.2);
    suivreZoom(this, () => Math.max(2, Math.floor(Math.min(this.scale.width / 460, this.scale.height / 280))));

    // Lumières de rêve qui montent du sol de la salle.
    this.add.particles(0, 0, 'halo_doux', {
      x: { min: 0, max: W * T }, y: { min: 0, max: H * T }, lifespan: 5200, frequency: 70,
      scale: { start: 0.05, end: 0 }, alpha: { start: 0.6, end: 0 }, speedY: { min: -12, max: -3 }, speedX: { min: -5, max: 5 },
      tint: th.lumieres, blendMode: Phaser.BlendModes.ADD,
    }).setDepth(50000);
    this.particules = this.add.particles(0, 0, 'halo_doux', {
      emitting: false, lifespan: 420, speed: { min: 20, max: 70 }, scale: { start: 0.12, end: 0 }, alpha: { start: 0.9, end: 0 },
      tint: [...th.lumieres, 0xffffff], blendMode: Phaser.BlendModes.ADD,
    }).setDepth(60000);
    this.fumee = this.add.particles(0, 0, 'halo_doux', {
      emitting: false, lifespan: 600, speed: { min: 8, max: 30 }, scale: { start: 0.2, end: 0.05 }, alpha: { start: 0.55, end: 0 },
      tint: [0x2a1f45, 0x3b2d5c, 0x150f26],
    }).setDepth(40000);

    const k = this.input.keyboard!;
    this.touches = k.addKeys('Z,Q,S,D,W,A,UP,DOWN,LEFT,RIGHT,SHIFT', false) as Record<string, Phaser.Input.Keyboard.Key>;
    const surEchap = () => { void this.mettreEnPause(); };
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', surEchap);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', surEchap);
      document.body.classList.remove('en-songe');
      ctx.songeUi.cacher();
      this.baguette.detruire();
    });

    document.body.classList.add('en-songe');
    ctx.songeUi.montrer();
    jouerMusique(this, this.songe.musique);
    ctx.ui.apparition();
    if (this.prof) {
      const alt = this.prof.alterations.map((id) => ALTERATION[id].nom).join(', ');
      ctx.songeUi.annonce(`Profondeur ${this.prof.p}${this.prof.gardien ? ` : ${OMBRE[this.prof.gardien].nom} t’attend` : ''}${alt ? ` · ${alt}` : ''}`);
    } else {
      const duBoss = OMBRE[this.songe.boss].nom.replace(/^Le /, 'du ').replace(/^La /, 'de la ');
      ctx.songeUi.annonce(`${this.songe.nom}… Tiens jusqu’au lever ${duBoss}.`);
    }
    this.majHud(true);
  }

  /** Petites textures dessinées une fois : fragment de lumière, point, éclat d'Ombre, ciel étoilé. */
  private creerTextures() {
    if (this.textures.exists('ciel_songe')) return;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff, 1).fillTriangle(3, 0, 6, 4, 0, 4).fillTriangle(0, 4, 6, 4, 3, 8);
    g.generateTexture('fragment_songe', 7, 9);
    g.clear().fillStyle(0xffffff, 1).fillCircle(4, 4, 4);
    g.generateTexture('point_songe', 8, 8);
    g.clear().fillStyle(0xffffff, 1).fillTriangle(4, 0, 8, 4, 0, 4).fillTriangle(0, 4, 8, 4, 4, 8);
    g.fillStyle(0x000000, 0.35).fillTriangle(4, 2, 6, 4, 2, 4);
    g.generateTexture('eclat_ombre', 8, 8);
    g.clear();
    for (let n = 0; n < 70; n++) {
      g.fillStyle(0xffffff, 0.15 + Math.random() * 0.55);
      g.fillRect(Math.floor(Math.random() * 128), Math.floor(Math.random() * 128), 1, 1);
    }
    g.generateTexture('ciel_songe', 128, 128);
    g.destroy();
  }

  // ─── La salle ───────────────────────────────────────────────────────
  private construireSalle() {
    const th = this.songe.theme;
    const { l: W, h: H } = this.songe.taille;
    const alea = new Phaser.Math.RandomDataGenerator([`${this.idSonge}:${Date.now()}`]);
    const choisir = <V>(valeurs: V[], poids: number[]) => {
      let r = alea.frac() * poids.reduce((a, b) => a + b, 0);
      for (let i = 0; i < valeurs.length; i++) { r -= poids[i]; if (r <= 0) return valeurs[i]; }
      return valeurs[0];
    };
    this.zone.setTo(7, 6, W * T - 14, (H - 1) * T - 10);

    // Le vide étoilé autour de la salle, et quelques étoiles qui scintillent.
    this.add.tileSprite(-24 * T, -24 * T, (W + 48) * T, (H + 48) * T, 'ciel_songe').setOrigin(0).setDepth(-300).setAlpha(0.8);
    for (let n = 0; n < 36; n++) {
      const bord = alea.between(0, 3);
      const x = bord < 2 ? alea.between(-10 * T, (W + 10) * T) : bord === 2 ? alea.between(-10 * T, -2 * T) : alea.between((W + 2) * T, (W + 10) * T);
      const y = bord >= 2 ? alea.between(-10 * T, (H + 10) * T) : bord === 0 ? alea.between(-10 * T, -3 * T) : alea.between((H + 2) * T, (H + 10) * T);
      const e = this.add.image(x, y, 'halo_doux').setDisplaySize(6, 6).setTint(alea.pick(th.lumieres)).setBlendMode(Phaser.BlendModes.ADD).setDepth(-290).setAlpha(0.2);
      this.tweens.add({ targets: e, alpha: 0.9, duration: alea.between(900, 2400), yoyo: true, repeat: -1, delay: alea.between(0, 2000), ease: 'Sine.easeInOut' });
    }

    // Le sol, d'un seul tenant.
    const sol = this.add.renderTexture(0, 0, W * T, H * T).setOrigin(0).setDepth(-200);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sol.stamp('donjon', choisir(SOLS, POIDS_SOLS), x * T, y * T, { originX: 0, originY: 0 });

    // Les murs : le fond et les côtés sous les personnages, le mur du bas devant eux.
    const fond = this.add.renderTexture(-T, -2 * T, (W + 2) * T, (H + 1) * T).setOrigin(0).setDepth(-180);
    const devant = this.add.renderTexture(-T, (H - 1) * T, (W + 2) * T, 2 * T).setOrigin(0).setDepth((H - 1) * T);
    const auFond = (cadre: string, tx: number, ty: number) => fond.stamp('donjon', cadre, (tx + 1) * T, (ty + 2) * T, { originX: 0, originY: 0 });
    const enAvant = (cadre: string, tx: number, ty: number) => devant.stamp('donjon', cadre, (tx + 1) * T, (ty - H + 1) * T, { originX: 0, originY: 0 });
    for (let x = 0; x < W; x++) { auFond('wall_top_mid', x, -2); auFond('wall_mid', x, -1); enAvant('wall_top_mid', x, H - 1); enAvant('wall_mid', x, H); }
    for (let y = -1; y < H - 1; y++) { auFond('wall_edge_mid_left', -1, y); auFond('wall_edge_mid_right', W, y); }
    auFond('wall_edge_top_left', -1, -2); auFond('wall_edge_top_right', W, -2);
    enAvant('wall_edge_bottom_left', -1, H - 1); enAvant('wall_edge_bottom_right', W, H - 1);
    enAvant('wall_left', -1, H); enAvant('wall_right', W, H);

    // Fontaines, bannières et fissures sur le mur du fond.
    const fontaines = [Math.round(W * 0.3), Math.round(W * 0.7)];
    for (const fx of fontaines) {
      auFond('wall_fountain_top_1', fx, -2);
      this.add.sprite(fx * T, -T, 'donjon').setOrigin(0).setDepth(-170).setTint(th.mur).play(`fontaine_mid_${th.fontaine}`);
      this.add.sprite(fx * T, 0, 'donjon').setOrigin(0).setDepth(-170).play(`fontaine_basin_${th.fontaine}`);
      this.lumiere(fx * T + 8, T, th.fontaine === 'blue' ? 0x8fd3ff : 0xff8a8a, 70, 0.4);
    }
    for (let x = 2; x < W - 2; x++) {
      if (fontaines.some((f) => Math.abs(f - x) < 2)) continue;
      if (x % 6 === 3) auFond(`wall_banner_${th.bannieres[(x / 6 | 0) % th.bannieres.length]}`, x, -1);
      else if (alea.frac() < 0.08) {
        const c = alea.pick(['wall_hole_1', 'wall_hole_2', 'wall_goo']);
        auFond(c, x, -1);
        if (c === 'wall_goo') sol.stamp('donjon', 'wall_goo_base', x * T, 0, { originX: 0, originY: 0 });
      }
    }
    sol.render().setTint(th.sol);
    fond.render().setTint(th.mur);
    devant.render().setTint(th.mur);

    // Colonnes (et caisses) : de vrais obstacles, posés en miroir pour que la salle ait l'air bâtie.
    const caisses = th.decors.some((d) => d.bloque);
    const nb = Math.round(W * H / 100 * th.colonnes);
    const libre = (x: number, y: number, marge: number) =>
      Math.hypot(x - W / 2, y - (H / 2 + 2)) > 5 && this.obstacles.every((o) => Math.hypot(o.x - (x * T + 8), o.y - (y + 1) * T) > marge * T);
    for (let essai = 0; essai < 500 && this.obstacles.length < nb; essai++) {
      const x = alea.between(2, Math.floor(W / 2) - 2), y = alea.between(2, H - 3);
      const miroir = W - 1 - x;
      if (!libre(x, y, 4) || !libre(miroir, y, 4)) continue;
      const cadre = caisses && alea.frac() < 0.3 ? 'crate' : 'column';
      this.poserObstacle(cadre, x, y);
      this.poserObstacle(cadre, miroir, y);
    }

    // Petits décors au sol (crânes, fioles, escaliers…), et des flaques de lumière.
    const decors = th.decors.filter((d) => !d.bloque);
    const nbDecors = Math.round(W * H / 45);
    for (let n = 0; n < nbDecors; n++) {
      const d = choisir(decors, decors.map((x) => x.poids));
      const x = alea.between(1, W - 2), y = alea.between(1, H - 2);
      if (this.obstacles.some((o) => Math.hypot(o.x - (x * T + 8), o.y - (y * T + 8)) < 20)) continue;
      this.add.image(x * T + 8, y * T + 8, 'donjon', d.cadre).setDepth(-150).setAlpha(0.95);
      if (d.lumiere) this.lumiere(x * T + 8, y * T + 8, alea.pick(th.lumieres), 46, 0.35);
    }
    for (let n = 0; n < 5; n++) {
      this.lumiere(alea.between(3, W - 3) * T, alea.between(3, H - 3) * T, alea.pick(th.lumieres), alea.between(120, 190), 0.12);
    }

    // Nappes de brume qui dérivent lentement, sous et au-dessus des personnages.
    const nappes = Math.round(5 + 9 * th.densiteBrume);
    for (let n = 0; n < nappes; n++) {
      const dessus = n % 3 === 0;
      const img = this.add.image(alea.between(0, W * T), alea.between(0, H * T), 'halo_doux')
        .setTint(th.brume).setDisplaySize(alea.between(220, 360), alea.between(120, 200))
        .setAlpha((dessus ? 0.05 : 0.09) + 0.1 * th.densiteBrume).setDepth(dessus ? 80000 : -140);
      this.tweens.add({ targets: img, x: img.x + alea.between(-90, 90), y: img.y + alea.between(-30, 30), duration: alea.between(9000, 15000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private poserObstacle(cadre: 'column' | 'crate', tx: number, ty: number) {
    const x = tx * T + 8, y = (ty + 1) * T;
    this.add.ellipse(x, y - 2, 16, 6, 0x000000, 0.28).setDepth(-145);
    this.add.image(x, y, 'donjon', cadre).setOrigin(0.5, 1).setDepth(y - 3).setTint(this.songe.theme.mur);
    this.obstacles.push({ x, y: y - 5, r: 7 });
  }

  /** Une flaque de lumière douce qui respire. */
  private lumiere(x: number, y: number, teinte: number, taille: number, alpha: number) {
    const img = this.add.image(x, y, 'halo_doux').setTint(teinte).setDisplaySize(taille, taille * 0.8)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(-130).setAlpha(alpha * 0.7);
    this.tweens.add({ targets: img, alpha, duration: 1400 + Math.random() * 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** Repousse un point hors des colonnes et le garde dans la salle. */
  private contenir(o: { x: number; y: number }, rayon: number) {
    for (const ob of this.obstacles) {
      const dx = o.x - ob.x, dy = o.y - ob.y;
      const d = Math.hypot(dx, dy);
      const min = ob.r + rayon;
      if (d < min && d > 0.001) { o.x = ob.x + dx / d * min; o.y = ob.y + dy / d * min; }
    }
    const z = this.zone;
    o.x = Phaser.Math.Clamp(o.x, z.x, z.right);
    o.y = Phaser.Math.Clamp(o.y, z.y, z.bottom);
  }

  // ─── Réglages issus du profil et des passifs ────────────────────────
  private bonusDegats(sort?: SortId) {
    return 1 + (this.profil.degats + (this.passifs.get('prisme') ?? 0) * 10 + (sort ? this.profil.sorts[sort] ?? 0 : 0)) / 100;
  }
  private facteurRecharge() { return Math.max(0.4, 1 - (this.profil.recharge + (this.passifs.get('sablier') ?? 0) * 7) / 100); }
  private facteurZone() { return Math.max(0.5, 1 + this.profil.zone / 100); }
  private vitesse() { return VITESSE_BASE * Math.max(0.4, 1 + (this.profil.vitesse + this.profil.course * 1.5 + (this.passifs.get('bottes') ?? 0) * 10) / 100); }
  private aimant() { return AIMANT_BASE * Math.max(0.3, 1 + (this.profil.aimant + (this.passifs.get('aimant') ?? 0) * 35) / 100); }
  private chance() { return 1 + (this.passifs.get('trefle') ?? 0) * 0.15 + this.profil.chance / 100; }
  private xpPourNiveau(n: number) { return 4 + 6 * (n - 1); }

  // ─── Boucle ─────────────────────────────────────────────────────────
  update(_temps: number, delta: number) {
    if (this.enPause || this.fini) { this.joueur.anims.pause(); return; }
    this.joueur.anims.resume();
    const dt = Math.min(delta, 50);
    this.tms += dt;
    const sec = this.tms / 1000;

    this.deplacerJoueur(dt);
    this.faireApparaitre(sec);
    this.majBoss();
    this.deplacerEnnemis(dt);
    this.lancerSorts();
    this.baguette.maj(dt);
    this.deplacerProjectiles(dt);
    this.deplacerEclats(dt);
    this.majBrumes();
    this.majOrbesPosition(dt);
    this.ramasser(dt);
    this.toucherJoueur();

    if (this.breche && !this.descendu && Math.hypot(this.joueur.x - this.breche.x, this.joueur.y - this.breche.y) < 14) { this.descendre(); return; }
    if (this.profil.regen > 0 && this.pv < this.pvMax && !this.sansRepit) this.pv = Math.min(this.pvMax, this.pv + this.profil.regen * dt / 1000);
    if (this.egideImg) this.egideImg.setPosition(this.joueur.x, this.joueur.y - 4).setVisible(this.egide > 0 && this.tms >= this.egide);
    this.intactMax = Math.max(this.intactMax, (this.tms - this.dernierCoup) / 1000);
    this.sortsMax = Math.max(this.sortsMax, this.sorts.size);

    // Après la victoire, plus de choix de lumière : le songe se rallume tout de suite.
    if (this.niveauxEnAttente > 0 && !this.enPause && !this.victoire) void this.choisirNiveau();
    if (this.tms >= this.prochainHud) { this.prochainHud = this.tms + 120; this.majHud(); }
  }

  private deplacerJoueur(dt: number) {
    const t = this.touches;
    let vx = 0, vy = 0;
    if (t.LEFT.isDown || t.Q.isDown || t.A.isDown) vx -= 1;
    if (t.RIGHT.isDown || t.D.isDown) vx += 1;
    if (t.UP.isDown || t.Z.isDown || t.W.isDown) vy -= 1;
    if (t.DOWN.isDown || t.S.isDown) vy += 1;
    // L'Élan (Course niveau 5) : une ruée sur Maj, un court instant intouchable.
    if (this.profil.course >= NIVEAU_ELAN && t.SHIFT.isDown && this.tms >= this.elan.pret) {
      const d = vx || vy ? new Phaser.Math.Vector2(vx, vy).normalize() : this.dir.clone();
      this.elan = { pret: this.tms + dureeRecharge(this.profil.course), fin: this.tms + 160, vx: d.x, vy: d.y };
      this.invulnerable = Math.max(this.invulnerable, this.tms + 260);
      this.particules.explode(6, this.joueur.x, this.joueur.y - 4);
      ctx.son('cloth1', 0.4);
    }
    if (this.tms < this.elan.fin) {
      const d = 420 * dt / 1000;
      this.joueur.x += this.elan.vx * d;
      this.joueur.y += this.elan.vy * d;
      this.joueur.setAlpha(0.6);
    } else if (this.joueur.alpha < 1 && this.tms >= this.invulnerable) this.joueur.setAlpha(1);
    if (vx || vy) {
      const v = new Phaser.Math.Vector2(vx, vy).normalize();
      this.dir.copy(v);
      const d = this.vitesse() * dt / 1000;
      this.joueur.x += v.x * d;
      this.joueur.y += v.y * d;
      this.dirAnim = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'gauche' : 'droite') : (vy < 0 ? 'haut' : 'bas');
      this.joueur.play(`marche_${this.dirAnim}`, true);
    } else {
      this.joueur.play(`repos_${this.dirAnim}`, true);
    }
    this.contenir(this.joueur, 5);
    this.joueur.setDepth(this.joueur.y + 4);
  }

  // ─── Ombres ─────────────────────────────────────────────────────────
  private faireApparaitre(sec: number) {
    const vague = this.songe.vagues.find((v) => sec >= v.de && sec < v.a);
    if (vague && this.tms >= this.prochaineVague) {
      this.prochaineVague = this.tms + vague.cadence;
      const lot = Math.max(1, Math.round(vague.lot * this.songe.densite * (1 + this.veille * 0.06)));
      const vivants = this.ennemis.length;
      for (let n = 0; n < lot && vivants + n < MAX_OMBRES; n++) this.creerEnnemi(OMBRE[Phaser.Utils.Array.GetRandom(vague.ombres)], sec);
    }
    const majeures = this.songe.majeures;
    while (this.majeuresLancees < majeures.length && sec >= majeures[this.majeuresLancees].t) {
      this.creerEnnemi(OMBRE[majeures[this.majeuresLancees].id], sec);
      this.majeuresLancees++;
      ctx.songeUi.annonce('Une Ombre majeure s’éveille…');
      ctx.son('boo_1', 0.5);
    }
    if (sec >= this.songe.tempsBoss) {
      if (this.prof && !this.prof.gardien) { if (!this.breche) this.ouvrirBreche(); }
      else if (!this.boss) this.leverBoss(sec);
    }
  }

  /** Un point d'apparition : au bord de la salle, hors de la vue si possible ; sinon loin du lapin, dans une bouffée d'ombre. */
  private pointApparition(): Point {
    const v = this.cameras.main.worldView, z = this.zone;
    const visible = (x: number, y: number) => x > v.x - 14 && x < v.right + 14 && y > v.y - 20 && y < v.bottom + 14;
    for (let k = 0; k < 10; k++) {
      const cote = Phaser.Math.Between(0, 3);
      const x = cote < 2 ? Phaser.Math.FloatBetween(z.x, z.right) : cote === 2 ? z.x + 2 : z.right - 2;
      const y = cote >= 2 ? Phaser.Math.FloatBetween(z.y, z.bottom) : cote === 0 ? z.y + 2 : z.bottom - 2;
      if (!visible(x, y)) return { x, y, cache: true };
    }
    for (let k = 0; k < 20; k++) {
      const x = Phaser.Math.FloatBetween(z.x, z.right), y = Phaser.Math.FloatBetween(z.y, z.bottom);
      if (Math.hypot(x - this.joueur.x, y - this.joueur.y) > 160 && this.obstacles.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + 6)) return { x, y, cache: false };
    }
    return { x: z.x + 4, y: z.y + 4, cache: false };
  }

  private creerEnnemi(def: Ombre, sec: number, ou?: Point): Ennemi {
    const p = ou ?? this.pointApparition();
    const cle = `ombre_${plancheOmbre(def)}`;
    const s = this.add.sprite(p.x, p.y, cle, 0).setOrigin(0.5, 0.85).play(cle);
    s.anims.setProgress(Math.random());
    const pvMax = Math.round((def.boss ? def.pv : def.pv * (1 + sec / 300)) * this.songe.pv * (1 + this.veille * 0.25));
    const teinte = def.teinte ?? (def.majeure ? 0xd9c7ff : null);
    if (teinte !== null) s.setTint(teinte);
    if (def.echelle) s.setScale(def.echelle);
    const e: Ennemi = {
      s, def, pv: pvMax, pvMax, rayon: def.boss ? 10 * (def.echelle ?? 1.6) : def.majeure ? 11 : Math.max(5, def.l / 3),
      vitesse: def.vitesse * this.songe.vitesse * (1 + this.veille * 0.02) * (0.9 + Math.random() * 0.2), degats: def.degats * this.songe.degats * (1 + this.veille * 0.15),
      armure: (def.armure ?? 0) + (def.armure ? Math.floor(this.veille / 2) : 0), bouclier: Math.round((def.bouclier ?? 0) * (1 + this.veille * 0.2)),
      biais: (Math.random() - 0.5) * 0.6, teinte, lent: 0, orbe: 0, flash: 0, mort: false,
      tir: this.tms + (def.tireur ? def.tireur.toutes * (0.5 + Math.random()) : 0),
    };
    if (!p.cache) {
      s.setAlpha(0);
      this.tweens.add({ targets: s, alpha: 1, duration: 380 });
      this.fumee.explode(def.boss ? 30 : 8, p.x, p.y - 6);
    }
    if (this.prof) this.alterer(e);
    this.ennemis.push(e);
    return e;
  }

  // ─── Songe sans fond ────────────────────────────────────────────────
  private get sansRepit() { return !!this.prof?.alterations.includes('sans_repit'); }

  /** Les altérations de la profondeur sur une Ombre qui naît. */
  private alterer(e: Ennemi) {
    const pr = this.prof!, a = pr.alterations;
    if (a.includes('carapaces')) e.armure += 3;
    if (a.includes('boucliers') && !e.def.boss) e.bouclier += 2;
    const tireur = a.includes('eclats_noirs') && !e.def.boss && !e.def.tireur && (e.def.majeure || Math.random() < 0.2);
    if (pr.resiste || tireur) {
      const def: Ombre = { ...e.def };
      if (pr.resiste) def.resiste = [...new Set([...(def.resiste ?? []), pr.resiste])];
      if (tireur) {
        def.tireur = { toutes: 3200, degats: Math.max(6, def.degats * 0.7), vitesse: 78 };
        e.tir = this.tms + 1500 + Math.random() * 2000;
      }
      e.def = def;
    }
  }

  /** Reprend ce que la descente a emporté de la profondeur précédente. */
  private reprendreDescente() {
    const rp = this.descente?.report;
    if (!rp) return;
    this.niveau = rp.niveau; this.xp = rp.xp; this.niveauxEnAttente = rp.niveauxEnAttente;
    this.sorts = new Map(rp.sorts.map(([id, n]) => [id, { niveau: n, prochain: 600 }]));
    this.passifs = new Map(rp.passifs);
    this.pvMax = rp.pvMax;
    this.pv = Math.min(rp.pvMax, rp.pv + rp.pvMax * 0.25);   // descendre soigne un peu
    this.baguette.suite = [...rp.suite];
    this.emplacementsSonge = rp.emplacementsSonge;
    this.butin = { ...rp.butin };
    this.ombresDissipees = rp.ombres; this.majeuresDissipees = rp.majeures;
    this.relances = rp.relances; this.secondeChance = rp.secondeChance;
    if (rp.egide) this.egide = 1;
    this.sortsMax = rp.sortsMax; this.intactMax = rp.intactMax; this.degatsEncaisses = rp.degats;
    this.baguette.tirs = rp.tirs; this.baguette.reactions = { ...rp.reactions };
  }

  /** La brèche vers la profondeur suivante : un portail au centre de la salle (ou près du lapin si une colonne y est). */
  private ouvrirBreche(x?: number, y?: number) {
    const { l: W, h: H } = this.songe.taille;
    let bx = x ?? W * T / 2, by = y ?? H * T / 2;
    const libre = (px: number, py: number) => this.obstacles.every((o) => Math.hypot(o.x - px, o.y - py) > o.r + 14);
    if (!libre(bx, by)) {
      for (let k = 0; k < 24; k++) {
        const a = k / 24 * Math.PI * 2, d = 50 + (k % 3) * 20;
        const px = this.joueur.x + Math.cos(a) * d, py = this.joueur.y + Math.sin(a) * d;
        if (libre(px, py) && this.zone.contains(px, py)) { bx = px; by = py; break; }
      }
    }
    const halo = this.add.image(bx, by, 'halo_doux').setTint(0x7fe0ff).setDisplaySize(96, 96).setBlendMode(Phaser.BlendModes.ADD).setDepth(by - 30).setAlpha(0.7);
    this.tweens.add({ targets: halo, alpha: 0.3, duration: 900, yoyo: true, repeat: -1 });
    const fx = jouerFx(this, 'breche', bx, by - 4, { teinte: 'givre', taille: 70, boucle: true, ajout: true, important: true, profondeur: by - 20 });
    this.breche = { x: bx, y: by, objets: fx ? [halo, fx] : [halo] };
    ctx.songeUi.annonce(`Une brèche s’ouvre vers la profondeur ${this.prof!.p + 1}… Entres-y, ou réveille-toi (Échap) pour remonter avec tes Échos.`);
    ctx.son('flute_4', 0.6);
    this.cameras.main.flash(300, 160, 220, 255);
  }

  /** Le gardien d'une profondeur tombe : la salle se calme et la brèche s'ouvre là où il était. */
  private gardienVaincu(x: number, y: number) {
    this.descente!.gardiens++;
    this.charge = null;
    ctx.son('flute_4', 0.9);
    this.cameras.main.flash(500, 255, 240, 200);
    for (const e of [...this.ennemis]) this.blesser(e, 99999, 0, false);
    for (const e of this.eclats) e.img.destroy();
    this.eclats = [];
    this.ouvrirBreche(x, y);
  }

  /** Entrer dans la brèche : les Échos de la profondeur sont gagnés, et on descend en gardant tout (niveau, sorts, runes…). */
  private descendre() {
    const d = this.descente!, pr = this.prof!;
    this.descendu = true;
    this.fini = true;
    for (const r of [...this.ramassables]) if (r.type === 'objet' && r.id) this.prendre(r);
    const gain = echosProfondeur(pr.p, pr.bonusEchos);
    const suivante: DescenteSansFond = {
      ...d, profondeur: pr.p + 1, echos: d.echos + gain, tmsTotal: d.tmsTotal + this.tms,
      report: {
        niveau: this.niveau, xp: this.xp, niveauxEnAttente: this.niveauxEnAttente,
        sorts: [...this.sorts.entries()].map(([id, x]) => [id, x.niveau]), passifs: [...this.passifs.entries()],
        pv: this.pv, pvMax: this.pvMax, suite: [...this.baguette.suite], emplacementsSonge: this.emplacementsSonge, butin: { ...this.butin },
        ombres: this.ombresDissipees, majeures: this.majeuresDissipees, relances: this.relances, secondeChance: this.secondeChance,
        egide: this.egide > 0, sortsMax: this.sortsMax, intactMax: this.intactMax, degats: this.degatsEncaisses,
        tirs: this.baguette.tirs, reactions: { ...this.baguette.reactions },
      },
    };
    ctx.songeUi.annonce(`+${fmt(gain * this.bonusAb.echos)} Échos · tu descends vers la profondeur ${pr.p + 1}…`);
    ctx.son('flute_3', 0.7);
    this.cameras.main.fadeOut(500, 3, 1, 10);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart({ songe: SONGE_SANS_FOND, descente: suivante }));
  }

  private deplacerEnnemis(dt: number) {
    const jx = this.joueur.x, jy = this.joueur.y;
    const grille = new Map<number, Ennemi[]>();
    const cle = (x: number, y: number) => (Math.floor(x / 14) + 5000) * 100000 + Math.floor(y / 14) + 5000;
    for (const e of this.ennemis) {
      const dx = jx - e.s.x, dy = jy - e.s.y;
      const d = Math.hypot(dx, dy) || 1;
      if (e === this.boss && this.charge) {
        if (this.charge.phase === 'fonce') { e.s.x += this.charge.vx * dt / 1000; e.s.y += this.charge.vy * dt / 1000; }
      } else {
        const v = (e.gel ?? 0) > this.tms ? 0 : e.vitesse * (e.lent > this.tms ? 0.55 : 1) * dt / 1000;
        const c = Math.cos(e.biais), s = Math.sin(e.biais);
        const ux = dx / d, uy = dy / d;
        e.s.x += (ux * c - uy * s) * v;
        e.s.y += (ux * s + uy * c) * v;
      }
      e.s.setFlipX(dx < 0);
      this.contenir(e.s, Math.min(8, e.rayon * 0.6));
      if (e.def.tireur && this.tms >= e.tir && d < 260 && e.s.alpha > 0.9 && !((e.gel ?? 0) > this.tms)) {
        e.tir = this.tms + e.def.tireur.toutes * (0.8 + Math.random() * 0.4);
        this.lancerEclat(e.s.x, e.s.y - 8, Math.atan2(dy, dx), e.def.tireur.vitesse, e.def.tireur.degats * this.songe.degats);
      }
      const k = cle(e.s.x, e.s.y);
      const liste = grille.get(k);
      if (liste) liste.push(e); else grille.set(k, [e]);
      if (e.flash && this.tms > e.flash) { e.flash = 0; if (e.teinte !== null) e.s.setTint(e.teinte); else e.s.clearTint(); }
      // Pris dans la glace : bleu pâle tant que dure le Gel.
      const gele = (e.gel ?? 0) > this.tms;
      if (gele && !e.flash) e.s.setTint(0xbfe8ff);
      else if (!gele && e.gel && !e.flash) { e.gel = 0; if (e.teinte !== null) e.s.setTint(e.teinte); else e.s.clearTint(); }
    }
    // Écartement : les Ombres d'une même case se repoussent un peu.
    for (const liste of grille.values()) {
      for (let i = 0; i < liste.length; i++) for (let j = i + 1; j < liste.length; j++) {
        const a = liste[i], b = liste[j];
        const dx = b.s.x - a.s.x, dy = b.s.y - a.s.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const min = a.rayon + b.rayon;
        if (d < min) {
          const p = (min - d) / 2 / d;
          a.s.x -= dx * p; a.s.y -= dy * p;
          b.s.x += dx * p; b.s.y += dy * p;
        }
      }
    }
    for (const e of this.ennemis) e.s.setDepth(e.s.y);
  }

  // ─── Le boss du songe ───────────────────────────────────────────────
  private leverBoss(sec: number) {
    const def = this.prof ? { ...OMBRE[this.songe.boss], pv: PV_GARDIEN } : OMBRE[this.songe.boss];
    const { l: W } = this.songe.taille;
    this.boss = this.creerEnnemi(def, sec, { x: W * T / 2, y: 3 * T, cache: false });
    this.motifs = (def.motifs ?? []).map((m, i) => ({ m, prochain: this.tms + 3500 + i * 1800 }));
    ctx.songeUi.annonce(`${def.nom} se lève ! Dissipe-${def.nom.startsWith('La ') ? 'la' : 'le'} pour rallumer le songe.`);
    this.cameras.main.shake(400, 0.006);
    ctx.son('boo_1', 0.8);
  }

  private majBoss() {
    const b = this.boss;
    if (!b || b.mort) return;
    const ch = this.charge;
    if (ch && this.tms >= ch.fin) {
      if (ch.phase === 'vise') {
        const dx = this.joueur.x - b.s.x, dy = this.joueur.y - b.s.y, d = Math.hypot(dx, dy) || 1;
        this.charge = { phase: 'fonce', fin: this.tms + 750, vx: dx / d * 330, vy: dy / d * 330 };
        ctx.son('boo_1', 0.4);
      } else {
        this.charge = null;
        b.flash = this.tms + 1;
      }
    }
    if (this.charge) return;
    for (const mo of this.motifs) {
      if (this.tms < mo.prochain) continue;
      mo.prochain = this.tms + mo.m.toutes;
      this.lancerMotif(mo.m, b);
      return;
    }
  }

  private lancerMotif(m: MotifBoss, b: Ennemi) {
    if (m.type === 'charge') {
      this.charge = { phase: 'vise', fin: this.tms + 850, vx: 0, vy: 0 };
      b.s.setTint(0xff6b6b);
      this.tweens.add({ targets: b.s, scaleX: b.s.scaleX * 1.08, scaleY: b.s.scaleY * 0.92, duration: 140, yoyo: true, repeat: 2 });
    } else if (m.type === 'invocation') {
      ctx.songeUi.annonce(`${b.def.nom} appelle ses Ombres…`);
      for (let k = 0; k < m.n; k++) {
        const a = k / m.n * Math.PI * 2;
        const p = { x: b.s.x + Math.cos(a) * 40, y: b.s.y + Math.sin(a) * 30, cache: false };
        this.contenir(p, 6);
        this.creerEnnemi(OMBRE[m.ombre], this.tms / 1000, p);
      }
    } else {
      const decal = Math.random() * Math.PI;
      for (let k = 0; k < m.n; k++) this.lancerEclat(b.s.x, b.s.y - 14, decal + k / m.n * Math.PI * 2, 85, m.degats * this.songe.degats);
      ctx.son('metalClick', 0.4);
    }
  }

  private lancerEclat(x: number, y: number, angle: number, vitesse: number, degats: number) {
    const teinte = this.songe.id === 'abime' ? 0x9fe8ff : this.songe.id === 'etoiles' ? 0xffb3d9 : 0xc9a6ff;
    const img = this.add.image(x, y, 'eclat_ombre').setTint(teinte).setDepth(70500).setScale(1.2);
    this.eclats.push({ img, vx: Math.cos(angle) * vitesse, vy: Math.sin(angle) * vitesse, vie: 5000, degats });
  }

  private deplacerEclats(dt: number) {
    const z = this.zone;
    const garder: Eclat[] = [];
    for (const e of this.eclats) {
      e.vie -= dt;
      e.img.x += e.vx * dt / 1000;
      e.img.y += e.vy * dt / 1000;
      e.img.rotation += dt / 200;
      const bloque = this.obstacles.some((o) => Math.hypot(o.x - e.img.x, o.y - 8 - e.img.y) < o.r + 2);
      const dehors = e.img.x < z.x - 20 || e.img.x > z.right + 20 || e.img.y < z.y - 30 || e.img.y > z.bottom + 20;
      if (!bloque && !dehors && e.vie > 0 && this.tms >= this.invulnerable && Math.hypot(this.joueur.x - e.img.x, this.joueur.y - 6 - e.img.y) < 7) {
        this.subirCoup(e.degats);
        e.vie = 0;
      }
      if (bloque || dehors || e.vie <= 0) {
        if (bloque) this.particules.explode(3, e.img.x, e.img.y);
        e.img.destroy();
      } else garder.push(e);
    }
    this.eclats = garder;
  }

  /** Un coup sur une Ombre : élément (résistances), armure, bouclier, coup double. `coup` absent : lumière, coup simple. */
  private blesser(e: Ennemi, degats: number, recul = 0, duLapin = true, coup?: CoupRune) {
    if (e.mort) return;
    const element: Element = coup?.element ?? 'lumiere';
    const zone = !!coup?.zone;
    if (duLapin && e.bouclier > 0 && !coup?.brulure) {
      if (zone) { e.bouclier = 0; this.particules.explode(8, e.s.x, e.s.y - 8); }
      else {
        e.bouclier--;
        e.flash = this.tms + 90;
        e.s.setTint(0x9fd8ff);
        return;
      }
    }
    if (duLapin) {
      if (e.def.resiste?.includes(element)) degats *= 0.4;
      else if (e.def.faible?.includes(element)) degats *= 1.6;
      if (e.armure > 0 && !coup?.brulure && !((e.fragile ?? 0) > this.tms)) degats = Math.max(degats * 0.2, degats - e.armure);
    }
    const critique = duLapin && Math.random() * 100 < this.profil.critique + (coup?.critique ?? 0);
    e.pv -= critique ? degats * 2 : degats;
    e.flash = this.tms + 90;
    e.s.setTint(critique ? 0xffe08a : coup?.brulure ? 0xffb070 : 0xff9a9a);
    if (recul && !e.def.boss && !e.def.majeure) {
      const dx = e.s.x - this.joueur.x, dy = e.s.y - this.joueur.y;
      const d = Math.hypot(dx, dy) || 1;
      e.s.x += dx / d * recul; e.s.y += dy / d * recul;
    }
    if (e.pv <= 0) this.dissiper(e);
  }

  private dissiper(e: Ennemi) {
    e.mort = true;
    this.ombresDissipees++;
    this.particules.explode(e.def.boss ? 40 : e.def.majeure ? 16 : 6, e.s.x, e.s.y - 6);
    const s = e.s;
    this.tweens.add({ targets: s, alpha: 0, scaleY: 0.2, duration: 220, onComplete: () => s.destroy() });
    this.ennemis = this.ennemis.filter((x) => x !== e);
    const x = s.x, y = s.y;
    if (e.def.xp) this.lacher('xp', x, y, e.def.xp);
    const chance = this.chance();
    const poussiere = Math.max(1, Math.round(this.songe.butin));
    if (this.prof?.alterations.includes('scission') && !e.def.boss && !e.def.majeure && !e.petit && this.ennemis.length < MAX_OMBRES) {
      for (let k = 0; k < 2; k++) {
        const petit = this.creerEnnemi(e.def, this.tms / 1000, { x: x + (k - 0.5) * 10, y: y + (Math.random() - 0.5) * 6, cache: true });
        petit.pv = petit.pvMax = e.pvMax * 0.4;
        petit.petit = true;
        petit.s.setScale((e.def.echelle ?? 1) * 0.75);
      }
    }
    if (e.def.scinde && this.ennemis.length < MAX_OMBRES) {
      for (let k = 0; k < e.def.scinde.n; k++) {
        const petit = this.creerEnnemi(OMBRE[e.def.scinde.id], this.tms / 1000, { x: x + (k - 0.5) * 12, y: y + (Math.random() - 0.5) * 8, cache: true });
        petit.s.setScale(0.85);
      }
    }
    if (e.def.boss) {
      Object.entries(this.songe.recompense).forEach(([id, n], k) => this.lacher('objet', x + k * 8, y, id === 'eclat_runique' ? n + Math.floor(this.veille / 2) : n, id));
      for (let n = 0; n < 6; n++) this.lacher('objet', x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 30, 3 * poussiere, 'poussiere_songe');
      this.gagner();
      return;
    }
    if (e.def.majeure) {
      this.majeuresDissipees++;
      this.lacher('objet', x, y, this.songe.difficulte >= 3 ? 2 : 1, 'larme_ombre');
      if (this.songe.difficulte >= 2 || Math.random() < 0.5 || this.veille > 0) this.lacher('objet', x - 4, y - 6, 1 + (this.veille >= 5 ? 1 : 0), 'eclat_runique');
      this.lacher('objet', x + 6, y + 4, 5 * poussiere, 'poussiere_songe');
      if (this.profil.moisson) {
        const essences = ctx.jeu.etat.royaumesOuverts.map((r) => ROYAUME[r].essence).filter(Boolean);
        if (essences.length) this.lacher('objet', x - 6, y + 4, 1, Phaser.Utils.Array.GetRandom(essences));
      }
      ctx.son('bing_1', 0.6);
      return;
    }
    const soin = this.profil.soin <= -100 ? 0 : 0.012 * chance * (1 + this.profil.soin / 100);
    if (Math.random() < 0.06 * chance) this.lacher('objet', x + 4, y, poussiere, 'poussiere_songe');
    else if (Math.random() < soin && !this.sansRepit) this.lacher('soin', x, y, 20);
  }

  private lacher(type: Ramassable['type'], x: number, y: number, valeur: number, id?: string) {
    let img: Phaser.GameObjects.Image;
    if (type === 'xp') {
      img = this.add.image(x, y, 'fragment_songe').setTint(valeur >= 10 ? 0xffd36b : valeur >= 3 ? 0xc9a6ff : 0x8fd3ff);
    } else if (type === 'soin') {
      img = this.add.image(x, y, 'icone:coeur').setScale(0.35);
    } else {
      img = this.add.image(x, y, `icone:${id}`).setScale(id === 'cristal_reve' ? 0.6 : 0.4);
    }
    img.setDepth(y - 20);
    this.tweens.add({ targets: img, y: y - 3, duration: 700 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.ramassables.push({ img, type, valeur, id, attire: false });
  }

  private ramasser(dt: number) {
    const jx = this.joueur.x, jy = this.joueur.y - 4;
    const portee = this.aimant();
    const garder: Ramassable[] = [];
    for (const r of this.ramassables) {
      const dx = jx - r.img.x, dy = jy - r.img.y;
      const d = Math.hypot(dx, dy);
      if (!r.attire && (d < portee || this.victoire)) { r.attire = true; this.tweens.killTweensOf(r.img); }
      if (r.attire) {
        const v = Math.min(d, (240 + (this.victoire ? 300 : 0)) * dt / 1000);
        r.img.x += dx / (d || 1) * v;
        r.img.y += dy / (d || 1) * v;
      }
      if (d < 8) {
        this.prendre(r);
        r.img.destroy();
      } else garder.push(r);
    }
    this.ramassables = garder;
  }

  private prendre(r: Ramassable) {
    if (r.type === 'xp') {
      this.xp += r.valeur * (1 + this.profil.xp / 100);
      while (this.xp >= this.xpPourNiveau(this.niveau)) {
        this.xp -= this.xpPourNiveau(this.niveau);
        this.niveau++;
        this.niveauxEnAttente++;
      }
      ctx.son('blup_1', 0.15);
    } else if (r.type === 'soin') {
      this.pv = Math.min(this.pvMax, this.pv + r.valeur);
      ctx.son('flute_2', 0.4);
    } else if (r.id) {
      this.butin[r.id] = (this.butin[r.id] ?? 0) + r.valeur;
      ctx.son('handleCoins', 0.3);
    }
  }

  private toucherJoueur() {
    if (this.tms < this.invulnerable) return;
    const jx = this.joueur.x, jy = this.joueur.y;
    for (const e of this.ennemis) {
      if (e.s.alpha < 0.7) continue; // encore en train d'apparaître
      const d = Math.hypot(e.s.x - jx, e.s.y - 3 - jy);
      if (d > e.rayon + 5) continue;
      if (this.profil.epines > 0) this.blesser(e, this.profil.epines * this.bonusDegats(), 8, false);
      this.subirCoup(e.degats);
      return;
    }
  }

  /** Un coup reçu (contact ou éclat) : esquive, égide, protection, puis les PV. */
  private subirCoup(degats: number) {
    const jx = this.joueur.x, jy = this.joueur.y;
    this.invulnerable = this.tms + 800;
    if (this.profil.esquive > 0 && Math.random() * 100 < this.profil.esquive) {
      this.invulnerable = this.tms + 450;
      this.particules.explode(6, jx, jy - 4);
      this.tweens.add({ targets: this.joueur, alpha: 0.4, duration: 90, yoyo: true, repeat: 1 });
      ctx.son('cloth1', 0.4);
      return;
    }
    this.dernierCoup = this.tms;
    if (this.egide > 0 && this.tms >= this.egide) {
      this.egide = this.tms + 20000;
      this.particules.explode(10, jx, jy - 4);
      ctx.son('metalClick', 0.5);
      return;
    }
    this.pv -= degats * (1 - this.profil.protection / 100);
    this.degatsEncaisses += degats * (1 - this.profil.protection / 100);
    this.joueur.setTint(0xff8080);
    this.time.delayedCall(140, () => this.joueur.clearTint());
    this.cameras.main.shake(90, 0.003);
    ctx.son('squick_1', 0.35);
    if (this.pv <= 0) {
      if (this.secondeChance) {
        this.secondeChance = false;
        this.pv = this.pvMax / 2;
        this.invulnerable = this.tms + 2000;
        this.onde(60, 0, 40);
        ctx.songeUi.annonce('Seconde chance ! Tu te relèves.');
      } else {
        void this.finir();
      }
    }
  }

  // ─── Sorts ──────────────────────────────────────────────────────────
  private lancerSorts() {
    const zone = this.facteurZone();
    const perce = this.profil.perce;
    for (const [id, s] of this.sorts) {
      if (id === 'orbes' || this.tms < s.prochain) continue;
      const def = SORT[id];
      const n = s.niveau - 1;
      s.prochain = this.tms + def.recharge[n] * this.facteurRecharge();
      const degats = def.degats[n] * this.bonusDegats(id);
      const bonus = this.profil.projectiles;
      if (id === 'etincelle') {
        const cibles = this.plusProches(this.joueur.x, this.joueur.y, (def.nombre![n] ?? 1) + bonus, 260);
        for (const c of cibles) this.tirer('etincelle', c.s.x - this.joueur.x, c.s.y - 6 - this.joueur.y, degats, def.perce![n] + perce, def.vitesse!);
        if (cibles.length) ctx.son('blup_2', 0.12);
      } else if (id === 'onde') {
        this.onde(def.rayon![n] * zone, degats, 10);
      } else if (id === 'petales') {
        const nb = def.nombre![n] + bonus;
        const base = Math.atan2(this.dir.y, this.dir.x);
        for (let k = 0; k < nb; k++) {
          const a = base + (nb === 1 ? 0 : (k / (nb - 1) - 0.5) * 0.9);
          this.tirer('petales', Math.cos(a), Math.sin(a), degats, def.perce![n] + perce, def.vitesse!);
        }
      } else if (id === 'cristaux') {
        const nb = def.nombre![n] + bonus;
        const decal = Math.random() * Math.PI;
        for (let k = 0; k < nb; k++) {
          const a = decal + k / nb * Math.PI * 2;
          this.tirer('cristaux', Math.cos(a), Math.sin(a), degats, def.perce![n] + perce, def.vitesse!);
        }
      } else if (id === 'lucioles') {
        const nb = def.nombre![n] + bonus;
        for (let k = 0; k < nb; k++) {
          const a = Math.random() * Math.PI * 2;
          this.tirer('lucioles', Math.cos(a), Math.sin(a), degats, 1 + perce, def.vitesse!, true);
        }
      } else if (id === 'brume') {
        const cible = this.plusProches(this.joueur.x, this.joueur.y, 1, 180)[0];
        const x = cible ? cible.s.x : this.joueur.x + this.dir.x * 40, y = cible ? cible.s.y : this.joueur.y + this.dir.y * 40;
        const r = def.rayon![n] * zone;
        const img = this.add.image(x, y, 'halo_doux').setTint(0xb9a2ff).setDisplaySize(r * 2.4, r * 2.4).setAlpha(0).setDepth(y - 30)
          .setBlendMode(Phaser.BlendModes.ADD);
        const fx = jouerFx(this, 'vapeur', x, y, { teinte: 'foudre', taille: r * 2.7, boucle: true, yoyo: true, vitesse: 0.6, alpha: 0, ajout: true, profondeur: y - 25 });
        this.tweens.add({ targets: img, alpha: 0.45, duration: 250 });
        if (fx) this.tweens.add({ targets: fx, alpha: 0.5, duration: 250 });
        this.brumes.push({ img, fx, x, y, rayon: r, fin: this.tms + 3000, prochain: this.tms, degats });
      } else if (id === 'etoile') {
        const v = this.cameras.main.worldView;
        const visibles = this.ennemis.filter((e) => v.contains(e.s.x, e.s.y));
        const nb = def.nombre![n];
        for (let k = 0; k < nb && visibles.length; k++) {
          const e = Phaser.Utils.Array.RemoveRandomElement(visibles) as Ennemi;
          this.etoileFilante(e.s.x, e.s.y - 4, def.rayon![n] * zone, degats);
        }
      }
    }
  }

  private plusProches(x: number, y: number, n: number, portee: number) {
    return this.ennemis
      .map((e) => ({ e, d: Math.hypot(e.s.x - x, e.s.y - y) }))
      .filter((o) => o.d < portee)
      .sort((a, b) => a.d - b.d)
      .slice(0, n)
      .map((o) => o.e);
  }

  private tirer(sort: SortId, dx: number, dy: number, degats: number, perce: number, vitesse: number, chercheur = false) {
    const d = Math.hypot(dx, dy) || 1;
    const x = this.joueur.x, y = this.joueur.y - 6;
    let img: Phaser.GameObjects.Image;
    if (sort === 'etincelle') img = this.add.image(x, y, 'halo_doux').setTint(0xffe08a).setDisplaySize(10, 10).setBlendMode(Phaser.BlendModes.ADD);
    else if (sort === 'lucioles') img = this.add.image(x, y, 'halo_doux').setTint(0xd6ff8a).setDisplaySize(8, 8).setBlendMode(Phaser.BlendModes.ADD);
    else img = this.add.image(x, y, `icone:${sort === 'petales' ? 'petale' : 'sort:cristaux'}`).setScale(0.32);
    img.setDepth(70000);
    if (sort === 'cristaux') img.setRotation(Math.atan2(dy, dx) + Math.PI / 4);
    this.projectiles.push({
      img, vx: dx / d * vitesse, vy: dy / d * vitesse, vie: chercheur ? 3000 : 1300, degats, perce, rayon: sort === 'etincelle' ? 5 : 6, sort,
      touches: new Set(), chercheur: chercheur ? { vitesse, cible: null } : undefined, tourne: sort === 'petales' ? 9 : 0,
    });
  }

  private deplacerProjectiles(dt: number) {
    const garder: Projectile[] = [];
    for (const p of this.projectiles) {
      p.vie -= dt;
      if (p.chercheur) {
        if (!p.chercheur.cible || p.chercheur.cible.mort) p.chercheur.cible = this.plusProches(p.img.x, p.img.y, 1, 200)[0] ?? null;
        const c = p.chercheur.cible;
        if (c) {
          const dx = c.s.x - p.img.x, dy = c.s.y - 6 - p.img.y;
          const d = Math.hypot(dx, dy) || 1;
          p.vx += (dx / d * p.chercheur.vitesse - p.vx) * Math.min(1, dt / 160);
          p.vy += (dy / d * p.chercheur.vitesse - p.vy) * Math.min(1, dt / 160);
        }
      }
      p.img.x += p.vx * dt / 1000;
      p.img.y += p.vy * dt / 1000;
      if (p.tourne) p.img.rotation += p.tourne * dt / 1000;
      for (const e of this.ennemis) {
        if (p.perce <= 0) break;
        if (p.touches.has(e)) continue;
        if (Math.hypot(e.s.x - p.img.x, e.s.y - 6 - p.img.y) < e.rayon + p.rayon) {
          p.touches.add(e);
          p.perce--;
          jouerFx(this, 'scintille', e.s.x, e.s.y - 8, { teinte: p.sort === 'etincelle' ? 'lumiere' : p.sort === 'cristaux' ? 'givre' : 'nature', taille: 28, ajout: true });
          this.blesser(e, p.degats, 3);
        }
      }
      if (p.vie <= 0 || p.perce <= 0) p.img.destroy();
      else garder.push(p);
    }
    this.projectiles = garder;
  }

  private onde(rayon: number, degats: number, recul: number) {
    const x = this.joueur.x, y = this.joueur.y - 4;
    const anneau = this.add.circle(x, y, rayon, 0xffe9a8, 0).setStrokeStyle(1, 0xffe9a8, 0.45).setDepth(65000).setScale(0.2);
    jouerFx(this, 'anneau', x, y, { teinte: 'lumiere', taille: rayon * 2.5, ajout: true, important: true, profondeur: 65001 });
    this.tweens.add({ targets: anneau, scale: 1, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => anneau.destroy() });
    for (const e of [...this.ennemis]) {
      if (Math.hypot(e.s.x - x, e.s.y - y) < rayon + e.rayon) this.blesser(e, degats, recul, true, { element: 'lumiere', zone: true });
    }
  }

  private etoileFilante(x: number, y: number, rayon: number, degats: number) {
    const etoile = this.add.image(x + 40, y - 140, 'icone:sort:etoile').setScale(0.4).setDepth(80000);
    this.tweens.add({
      targets: etoile, x, y, duration: 360, ease: 'Quad.easeIn',
      onComplete: () => {
        etoile.destroy();
        const eclat = this.add.image(x, y, 'halo_doux').setTint(0xffe08a).setDisplaySize(rayon * 2.6, rayon * 2.6).setBlendMode(Phaser.BlendModes.ADD).setDepth(65000).setAlpha(0.55);
        jouerFx(this, 'nova', x, y, { teinte: 'lumiere', taille: rayon * 2.6, ajout: true, important: true, profondeur: 71000 });
        this.tweens.add({ targets: eclat, alpha: 0, duration: 380, onComplete: () => eclat.destroy() });
        for (const e of [...this.ennemis]) if (Math.hypot(e.s.x - x, e.s.y - y) < rayon + e.rayon) this.blesser(e, degats, 6, true, { element: 'lumiere', zone: true });
        ctx.son('chop', 0.25);
      },
    });
  }

  private majBrumes() {
    this.brumes = this.brumes.filter((b) => {
      if (this.tms >= b.fin) {
        this.tweens.add({ targets: b.fx ? [b.img, b.fx] : b.img, alpha: 0, duration: 300, onComplete: () => { b.img.destroy(); b.fx?.destroy(); } });
        return false;
      }
      if (this.tms >= b.prochain) {
        b.prochain = this.tms + 500;
        for (const e of [...this.ennemis]) {
          if (Math.hypot(e.s.x - b.x, e.s.y - b.y) < b.rayon + e.rayon) {
            e.lent = this.tms + 700;
            this.blesser(e, b.degats / 2, 0, true, { element: 'givre', zone: true });
          }
        }
      }
      return true;
    });
  }

  private majOrbes() {
    for (const o of this.orbes) o.destroy();
    this.orbes = [];
    const s = this.sorts.get('orbes');
    if (!s) return;
    const nb = SORT.orbes.nombre![s.niveau - 1];
    for (let k = 0; k < nb; k++) {
      this.orbes.push(this.add.image(0, 0, 'icone:sort:orbes').setScale(0.36).setDepth(70000));
    }
  }

  private majOrbesPosition(dt: number) {
    const s = this.sorts.get('orbes');
    if (!s || !this.orbes.length) return;
    const n = s.niveau - 1;
    const def = SORT.orbes;
    this.angleOrbes += (2.6 + n * 0.2) * dt / 1000;
    const r = def.rayon![n] * this.facteurZone();
    const degats = def.degats[n] * this.bonusDegats('orbes');
    this.orbes.forEach((o, k) => {
      const a = this.angleOrbes + k / this.orbes.length * Math.PI * 2;
      o.setPosition(this.joueur.x + Math.cos(a) * r, this.joueur.y - 6 + Math.sin(a) * r * 0.8);
      for (const e of this.ennemis) {
        if (e.orbe > this.tms) continue;
        if (Math.hypot(e.s.x - o.x, e.s.y - 6 - o.y) < e.rayon + 6) {
          e.orbe = this.tms + def.recharge[n] * this.facteurRecharge();
          this.blesser(e, degats, 8);
        }
      }
    });
  }

  // ─── Niveaux ────────────────────────────────────────────────────────
  private options(): ChoixSonge[] {
    const opts: ChoixSonge[] = [];
    for (const [id, s] of this.sorts) if (s.niveau < NIVEAU_MAX_SORT) opts.push({ type: 'sort', id, niveau: s.niveau + 1 });
    if (this.sorts.size < this.profil.sortsMax) {
      for (const id of this.profil.pool) if (!this.sorts.has(id)) opts.push({ type: 'sort', id, niveau: 1 });
    }
    for (const [id, n] of this.passifs) if (n < NIVEAU_MAX_PASSIF) opts.push({ type: 'passif', id, niveau: n + 1 });
    if (this.passifs.size < this.profil.passifsMax) {
      for (const p of PASSIFS) if (!this.passifs.has(p.id)) opts.push({ type: 'passif', id: p.id, niveau: 1 });
    }
    // Runes de songe : elles rejoignent le bâton pour cette nuit (un emplacement libre, sinon un emplacement de plus).
    const placeRune = this.baguette.suite.includes(null) || this.emplacementsSonge < EMPLACEMENTS_SONGE_MAX;
    if (placeRune) {
      const tirage = RUNES.flatMap((r) => Array<string>(r.rarete === 1 ? 6 : r.rarete === 2 ? 3 : 1).fill(r.id));
      for (let k = 0; k < 2; k++) opts.push({ type: 'rune', id: Phaser.Utils.Array.GetRandom(tirage), niveau: 1 });
    }
    Phaser.Utils.Array.Shuffle(opts);
    const choix = opts.slice(0, this.profil.choix);
    if (!choix.length) choix.push({ type: 'soin', niveau: 0 }, { type: 'poussiere', niveau: 0 });
    return choix;
  }

  private async choisirNiveau() {
    this.enPause = true;
    ctx.son('flute_4', 0.6);
    while (this.niveauxEnAttente > 0) {
      let opts = this.options();
      let res: number | 'relance';
      do {
        res = await ctx.songeUi.choisir(opts, this.niveau - this.niveauxEnAttente + 1, this.relances);
        if (res === 'relance') { this.relances--; opts = this.options(); }
      } while (res === 'relance');
      this.appliquer(opts[res]);
      this.niveauxEnAttente = Math.max(0, this.niveauxEnAttente - 1);
    }
    this.enPause = false;
    this.majHud(true);
  }

  private appliquer(c: ChoixSonge) {
    if (c.type === 'sort') {
      const s = this.sorts.get(c.id as SortId);
      if (s) s.niveau = c.niveau;
      else this.sorts.set(c.id as SortId, { niveau: 1, prochain: this.tms + 200 });
      if (c.id === 'orbes') this.majOrbes();
    } else if (c.type === 'passif') {
      this.passifs.set(c.id as PassifId, c.niveau);
      if (c.id === 'coeur') { this.pvMax += 20; this.pv += 20; }
    } else if (c.type === 'rune') {
      const libre = this.baguette.suite.includes(null);
      if (this.baguette.ajouterRune(c.id!, EMPLACEMENTS_SONGE_MAX - this.emplacementsSonge) && !libre) this.emplacementsSonge++;
    } else if (c.type === 'soin') {
      this.pv = this.pvMax;
    } else {
      this.butin.poussiere_songe = (this.butin.poussiere_songe ?? 0) + 3;
    }
  }

  // ─── Pause, victoire, réveil ────────────────────────────────────────
  private async mettreEnPause() {
    if (this.enPause || this.fini) return;
    this.enPause = true;
    const b = this.baguette;
    const quitter = await ctx.songeUi.pause({ suite: () => b.suite, echanger: (x, y) => { [b.suite[x], b.suite[y]] = [b.suite[y], b.suite[x]]; b.index = 0; } },
      this.prof ? `La profondeur ${this.prof.p} attend. Si tu te réveilles, tu remontes avec tout ce que tu as ramassé et tes Échos (ceux de cette profondeur à 30 %).` : undefined);
    this.enPause = false;
    if (quitter) void this.finir();
  }

  private gagner() {
    if (this.prof) { const b = this.boss; this.gardienVaincu(b?.s.x ?? this.joueur.x, b?.s.y ?? this.joueur.y); return; }
    if (this.victoire) return;
    this.victoire = true;
    this.charge = null;
    for (const e of this.eclats) e.img.destroy();
    this.eclats = [];
    ctx.songeUi.annonce(`${OMBRE[this.songe.boss].nom} se dissipe… Le songe se rallume !`);
    ctx.son('flute_4', 0.9);
    this.cameras.main.flash(500, 255, 240, 200);
    for (const e of [...this.ennemis]) this.blesser(e, 99999, 0, false);
    this.time.delayedCall(2200, () => { void this.finir(); });
  }

  private async finir() {
    if (this.fini) return;
    this.fini = true;
    for (const r of this.ramassables) if (r.type === 'objet' && r.id && (this.victoire || r.attire)) this.prendre(r);
    const res: ResultatSonge = {
      temps: this.tms / 1000, niveau: this.niveau, ombres: this.ombresDissipees, majeures: this.majeuresDissipees, songe: this.idSonge, veille: this.veille,
      victoire: this.victoire, butin: { ...this.butin }, sortsMax: this.sortsMax, intactMax: this.intactMax,
    };
    if (this.descente && this.prof) {
      const d = this.descente, pr = this.prof;
      // La profondeur en cours compte un peu, au prorata du temps tenu.
      const partiel = Math.round(echosProfondeur(pr.p, pr.bonusEchos) * Math.min(1, this.tms / 1000 / pr.duree) * 0.3);
      Object.assign(res, { profondeur: pr.p, depart: d.depart, echos: d.echos + partiel, gardiens: d.gardiens, temps: (d.tmsTotal + this.tms) / 1000, victoire: d.gardiens > 0 });
    }
    ctx.jeu.pratiquer('vitalite', Math.round(this.degatsEncaisses));
    ctx.jeu.pratiquer('concentration', this.baguette.tirs);
    const bilan = ctx.jeu.terminerSonge(res);
    await ctx.songeUi.resultat(res, bilan);
    await ctx.ui.fondu();
    this.scene.start('Monde', { depuis: null });
  }

  private majHud(force = false) {
    ctx.songeUi.maj({
      pv: this.pv, pvMax: this.pvMax, niveau: this.niveau, xp: this.xp, xpBesoin: this.xpPourNiveau(this.niveau),
      temps: this.tms / 1000, ombres: this.ombresDissipees, butin: this.butin,
      sorts: [...this.sorts.entries()].map(([id, s]) => ({ id, niveau: s.niveau })),
      passifs: [...this.passifs.entries()].map(([id, n]) => ({ id, niveau: n })),
      boss: this.boss && !this.boss.mort ? this.boss.pv / this.boss.pvMax : null,
      egide: this.egide > 0 ? this.tms >= this.egide : null,
      nomBoss: this.prof ? (this.prof.gardien ? OMBRE[this.prof.gardien].nom : 'La brèche') : OMBRE[this.songe.boss].nom, tempsBoss: this.songe.tempsBoss,
      profondeur: this.prof?.p, alterations: this.prof?.alterations.map((id) => ALTERATION[id].nom), breche: !!this.breche,
      baton: { suite: this.baguette.suite, index: this.baguette.index, mana: this.baguette.mana, manaMax: this.baguette.manaMax(), alerte: this.baguette.alerte },
      veille: this.veille,
    }, force);
  }
}
