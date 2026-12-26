// Les Songes : une salle fermée où le lapin survit aux vagues d'Ombres. Le bâton runique tire tout seul,
// on se déplace, on ramasse les fragments de lumière ; à chaque niveau on choisit une rune de songe, un passif
// ou un renfort du bâton. Les runes de songe attendent dans la sacoche : l'atelier (Tab) les pose dans le bâton.
// Quatre songes (src/data/songes.ts), chacun avec sa salle, son ambiance, ses Ombres et son boss.
// Chaque salle est une île de rêve qui flotte dans le vide (src/monde/salles.ts). Interface : src/ui/songe-ui.ts.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { ROYAUME } from '../data/monde.ts';
import {
  NIVEAU_MAX_PASSIF, OMBRE, PASSIFS, SONGE, plancheOmbre,
  type MotifBoss, type Ombre, type PassifId, type Songe as DefSonge, type SongeId,
} from '../data/songes.ts';
import type { ProfilSonge, ResultatSonge } from '../jeu/jeu.ts';
import { VITESSES_SONGE, type VitesseSonge } from '../jeu/etat.ts';
import { couperMusique, jouerMusique, suivreZoom, textureHalo } from './commun.ts';
import { bruitages, type IdBruitage } from '../son/sfx.ts';
import { orchestre } from '../son/musique.ts';
import type { ChoixSonge } from '../ui/songe-ui.ts';
import { Baguette, type CoupRune } from './baguette.ts';
import { TalentsSonge } from './talents-songe.ts';
import { construireSalle } from './salles.ts';
import { jouerFx } from './fx.ts';
import { EMPLACEMENTS_SONGE_MAX, RANG_MAX, RUNES, baseRune, idRang, rangRune, runeDe, type Element } from '../data/runes.ts';
import { RUNES_PAR_FUSION, fusionsPossibles } from '../data/runier.ts';
import { NIVEAU_ELAN, dureeRecharge } from '../data/talents.ts';
import { entrees } from '../entrees.ts';
import {
  ALTERATION, PV_GARDIEN, SONGE_SANS_FOND, arriveeBreche, butinSaute, coutManaRune, echosDescente, echosProfondeur, fmt, forceRune, genererProfondeur, type Profondeur,
} from '../data/abysse.ts';

import { VieSonge, bonusCloche, heureCloche, type EtatVie } from './vie-songe.ts';
import { ACHARNEMENT, FUREUR_SANS_FOND, PORTEE_SANS_FOND, gelMax, tenacite, type ChampionId } from '../data/nuit.ts';

const T = 16;
const VITESSE_BASE = 92;
const AIMANT_BASE = 40;
const MAX_OMBRES = 230;
/** Songe sans fond : une Ombre devient touchable quand elle est entrée de tant de px dans la vue (on la voit arriver), et ne l'est plus une fois ressortie de tant. */
const ENTREE_VUE = 28, SORTIE_VUE = 30;
/** Transparence d'une Ombre encore hors de portée. */
const ALPHA_LOIN = 0.55;
/** Hauteurs (demi-tons) des éclats ramassés d'affilée : une gamme pentatonique qui monte. */
const GAMME_XP = [0, 2, 4, 7, 9, 12, 14, 16];

export interface Ennemi {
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
  champion?: ChampionId; // une Ombre ordinaire avec un trait (src/data/nuit.ts)
  voleur?: boolean;    // le voleur de rêves : il fuit et ne blesse pas
  defi?: boolean;      // fait partie du défi d'une stèle
  chasse?: boolean;    // recherché par l'événement « Avis de recherche »
  vueA?: number;       // Songe sans fond : entrée dans la vue à (ms de songe)
  gelDepuis?: number;  // Songe sans fond : gelée sans répit depuis (ms de songe)
  sansGel?: number;    // et ne peut plus geler avant (ms de songe)
  entree: boolean;     // touchable : toujours vrai, sauf dans le Songe sans fond tant qu'elle n'est pas entrée dans la vue
}

/** Ce qu'une descente emporte d'une profondeur à la suivante du Songe sans fond. */
export interface DescenteSansFond {
  profondeur: number; depart: number; graine: number; echos: number; gardiens: number; tmsTotal: number;
  report?: {
    niveau: number; xp: number; niveauxEnAttente: number; passifs: [PassifId, number][]; sacoche: string[]; nuit: { mana: number; cadence: number };
    pv: number; pvMax: number; suite: (string | null)[]; emplacementsSonge: number; butin: Record<string, number>;
    ombres: number; majeures: number; relances: number; secondeChance: boolean; secondesChances: number; egide: boolean;
    sortsMax: number; intactMax: number; degats: number; tirs: number; reactions: Record<string, number>; vie: EtatVie;
  };
}

/** Un éclat lancé par une Ombre : il fond sur les colonnes, il faut l'esquiver ou se cacher. */
interface Eclat { img: Phaser.GameObjects.Image; vx: number; vy: number; vie: number; degats: number }

interface Ramassable {
  img: Phaser.GameObjects.Image;
  type: 'xp' | 'objet' | 'soin' | 'lune';
  valeur: number;
  id?: string;
  attire: boolean;
}

interface Obstacle { x: number; y: number; r: number }
interface Point { x: number; y: number; cache: boolean }

export class Songe extends Phaser.Scene {
  private idSonge: SongeId = 'jardin';
  private songe!: DefSonge;
  private profil!: ProfilSonge;
  private joueur!: Phaser.GameObjects.Sprite;
  private zone = new Phaser.Geom.Rectangle();
  private obstacles: Obstacle[] = [];
  /** Les obstacles rangés par case de 32 px : dans une grande salle, on ne regarde que les plus proches. */
  private grille = new Map<number, Obstacle[]>();
  /** Lieux, événements, coffres et objets de nuit (src/monde/vie-songe.ts). */
  private vie!: VieSonge;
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
  private passifs = new Map<PassifId, number>();
  /** Runes de songe gagnées cette nuit et pas encore posées (ou retirées du bâton) : l'atelier les pose. */
  private sacoche: string[] = [];
  /** Renforts du bâton choisis aux niveaux : mana et régénération (+20 % chacun), cadence (−8 % chacun). */
  private nuit = { mana: 0, cadence: 0 };
  private finModale = 0;
  private ennemis: Ennemi[] = [];
  /** Les Ombres que le bâton et les étoiles peuvent viser (les mêmes, sauf dans le Songe sans fond : celles qu'on voit). */
  private visibles: Ennemi[] = [];
  private eclats: Eclat[] = [];
  private ramassables: Ramassable[] = [];
  private prochaineVague = 0;
  private majeuresLancees = 0;
  private boss: Ennemi | null = null;
  private motifs: { m: MotifBoss; prochain: number }[] = [];
  private charge: { phase: 'vise' | 'fonce'; fin: number; vx: number; vy: number } | null = null;
  private invulnerable = 0;
  private egide = 0;                    // bouclier prêt à partir de cet instant (0 = pas de bouclier)
  private egideImg: Phaser.GameObjects.Image | null = null;
  private secondeChance = false;
  private secondesChances = 0;          // peluches trouvées dans les coffres
  private relances = 0;
  private dernierCoup = 0;
  private intactMax = 0;
  private sortsMax = 0;
  private ombresDissipees = 0;
  private majeuresDissipees = 0;
  private butin: Record<string, number> = {};
  private enPause = false;
  private comboXp = 0;
  private dernierXp = 0;
  private prochaineMusique = 0;
  private fini = false;
  private victoire = false;
  private prochainHud = 0;
  private baguette!: Baguette;
  private talents!: TalentsSonge;
  private veille = 0;
  private emplacementsSonge = 0;     // emplacements ajoutés au bâton pendant cette nuit
  private degatsEncaisses = 0;
  private elan = { pret: 0, fin: 0, vx: 0, vy: 0 };   // ruée (aptitude Course)
  // Songe sans fond
  private descente: DescenteSansFond | null = null;
  private prof: Profondeur | null = null;
  private bonusAb = { degats: 1, pv: 1, mana: 1, delai: 1, echos: 1, butin: 1, niveauDepart: 0 };
  private breche: { x: number; y: number; vers: number; objets: Phaser.GameObjects.GameObject[] } | null = null;
  private descendu = false;
  /** Accéléré (×1, ×2, ×5) : la simulation fait plusieurs pas par image ; horloge, tweens et animations suivent. */
  private accelere: VitesseSonge = 1;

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
    this.passifs = new Map(); this.sacoche = []; this.nuit = { mana: 0, cadence: 0 };
    this.ennemis = []; this.visibles = []; this.eclats = []; this.ramassables = []; this.obstacles = [];
    this.vie = undefined!; // créée dans create(), une fois la salle et le lapin en place
    this.prochaineVague = 0; this.majeuresLancees = 0; this.boss = null; this.motifs = []; this.charge = null;
    this.invulnerable = 0; this.egide = 0; this.egideImg = null; this.dernierCoup = 0; this.intactMax = 0; this.sortsMax = 0;
    this.ombresDissipees = 0; this.majeuresDissipees = 0; this.butin = {};
    this.secondesChances = this.descente?.report?.secondesChances ?? 0;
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
      ennemis: () => this.cibles(),
      blesser: (e, degats, coup) => this.blesser(e as Ennemi, degats, coup.recul ?? 0, true, coup),
      soigner: (pv) => { if (!this.sansRepit) this.guerir(pv); },
      bonusDegats: (el) => this.bonusDegats(el) * this.talents.forceTir(),
      facteurDelai: () => Math.max(0.3, 1 - (this.profil.recharge + this.profil.rythme + (this.passifs.get('sablier') ?? 0) * 4 + (this.passifs.get('celerite') ?? 0) * 8) / 100) * (1 - Math.min(0.5, this.nuit.cadence)) * (this.descente ? this.bonusAb.delai : 1),
      facteurZone: () => this.facteurZone(),
      bonusMana: () => (1 + (this.passifs.get('puits') ?? 0) * 0.2 + this.profil.mana / 100 + this.nuit.mana) * (this.descente ? this.bonusAb.mana : 1),
      payerPv: (pv) => { this.pv = Math.max(1, this.pv - pv); },
      projectilesEnPlus: () => this.profil.projectiles,
      perceEnPlus: () => this.profil.perce,
      facteurRegen: () => (this.prof?.alterations.includes('mana_tari') ? 0.65 : 1),
      forceRune: (id) => (this.descente ? forceRune(ctx.jeu.niveauRuneAbysse(id)) : 1),
      coutRune: (id) => (this.descente ? coutManaRune(ctx.jeu.niveauRuneAbysse(id)) : 1),
      resonance: () => this.profil.resonance,
      catalyse: () => (this.profil.pouvoirs.catalyse ?? 0) / 100,
      bruit: (id, x, y) => this.bruit(id, x, y),
    }, ctx.jeu.statsBaton(), ctx.jeu.suiteRunes());
    this.pvMax = this.pv = Math.round(this.profil.pv * (this.descente ? this.bonusAb.pv : 1)) + this.baguette.bonus.pv;
    this.secondeChance = this.profil.secondeChance;
    this.relances = this.profil.relances;
    if (this.profil.egide) this.egide = 1;
    // Grimoire équipé (ou bâton sans sort) : une rune de songe offerte, posée tout de suite si possible.
    if (!this.descente?.report) for (const id of this.profil.runesDepart) this.recevoirRune(id, false);
    const niveauDepart = this.profil.niveauDepart + (this.descente && !this.descente.report ? this.bonusAb.niveauDepart : 0);
    if (niveauDepart > 0) { this.niveau += niveauDepart; this.niveauxEnAttente += niveauDepart; }
    this.reprendreDescente();

    textureHalo(this);
    this.creerTextures();
    const th = this.songe.theme;
    this.cameras.main.setBackgroundColor(th.fond);
    this.construireSalle();

    const { l: W, h: H } = this.songe.taille;
    this.joueur = this.add.sprite(W * T / 2, H * T / 2 + 2 * T, 'joueur', 0).setOrigin(0.5, 0.65).play('repos_bas');
    if (this.profil.egide) {
      this.egideImg = this.imageEgide();
    }
    const cam = this.cameras.main;
    cam.setBounds(-10 * T, -12 * T, (W + 20) * T, (H + 24) * T);
    cam.startFollow(this.joueur, true, 0.2, 0.2);
    suivreZoom(this, () => Math.max(2, Math.floor(Math.min(this.scale.width / 460, this.scale.height / 280))));

    // Lumières de rêve qui montent du sol de la salle.
    this.add.particles(0, 0, 'halo_doux', {
      x: { min: 0, max: W * T }, y: { min: 0, max: H * T }, lifespan: 5200, frequency: Math.max(16, 92400 / (W * H)),
      scale: { start: 0.05, end: 0 }, alpha: { start: 0.6, end: 0 }, speedY: { min: -12, max: -3 }, speedX: { min: -5, max: 5 },
      tint: th.lumieres, blendMode: Phaser.BlendModes.ADD,
    }).setDepth(50000);
    this.talents = new TalentsSonge({
      scene: this, pouvoirs: this.profil.pouvoirs, pvProfil: this.profil.pv, epines: this.profil.epines,
      tms: () => this.tms, joueur: () => this.joueur, pv: () => this.pv, pvMax: () => this.pvMax, niveau: () => this.niveau,
      ennemis: () => this.cibles(),
      blesser: (e, degats, coup) => this.blesser(e as Ennemi, degats, coup.recul ?? 0, true, coup),
      soigner: (pv) => { if (!this.sansRepit) this.guerir(pv); },
      bonusDegats: (el) => this.bonusDegats(el), facteurZone: () => this.facteurZone(), tirs: () => this.baguette.tirs,
      attirerLumiere: () => { for (const r of this.ramassables) if (r.type === 'xp' && !r.attire) { r.attire = true; this.tweens.killTweensOf(r.img); } },
    });
    if (!this.descente?.report) this.cadeauxDuCiel();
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
    const surAtelier = () => { void this.ouvrirAtelier(); };
    const surVitesse = () => this.changerVitesse();
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', surEchap);
    k.addCapture('TAB');
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'TAB', surAtelier);
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'B', surAtelier);
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'V', surVitesse);
    ctx.songeUi.surAtelier = surAtelier;
    ctx.songeUi.surVitesse = surVitesse;
    this.accelere = ctx.jeu.etat.options.vitesseSonge;
    this.appliquerVitesse();
    // Manette et tactile (v1.4) : le bâton vise tout seul, il reste l'élan, l'atelier et la pause.
    const retirer = [
      entrees.definir([
        { action: 'elan', manette: ['A', 'RB', 'RT'], tactile: { libelle: 'Élan', principal: true, visible: () => this.profil.course >= NIVEAU_ELAN } },
        { action: 'atelier', manette: ['Y', 'SELECT'] },
        { action: 'pause', manette: ['START'], tactile: { libelle: 'Pause', icone: '❚❚', haut: true } },
        { action: 'vitesse', manette: ['X'] },
      ]),
      entrees.sur('atelier', surAtelier), entrees.sur('pause', surEchap), entrees.sur('vitesse', surVitesse),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      retirer.forEach((f) => f());
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', surEchap);
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'TAB', surAtelier);
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'B', surAtelier);
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'V', surVitesse);
      ctx.songeUi.surVitesse = null;
      this.anims.globalTimeScale = 1; // l'accéléré ne déborde pas sur le Bourg
      k.removeCapture('TAB');
      ctx.songeUi.surAtelier = null;
      document.body.classList.remove('en-songe');
      ctx.songeUi.cacher();
      ctx.nuitUi.cacher();
      this.baguette.detruire();
      orchestre.arreter(1.2);
    });

    this.creerVie();

    document.body.classList.add('en-songe');
    ctx.songeUi.montrer();
    this.lancerMusique();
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

  /** Branche les lieux, les événements et les objets de nuit sur la scène. */
  private creerVie() {
    this.vie = new VieSonge({
      scene: this, songe: this.songe, sansFond: !!this.prof, profil: this.profil, zone: this.zone, obstacles: this.obstacles,
      tms: () => this.tms,
      vitesse: () => this.accelere,
      joueur: () => this.joueur,
      ennemis: () => this.ennemis,
      pv: () => ({ pv: this.pv, max: this.pvMax }),
      soigner: (pv) => { this.pv = Math.min(this.pvMax, this.pv + pv); },
      grignoter: (pv) => { if (!this.sansRepit) this.guerir(pv); },
      dernierCoup: () => this.dernierCoup,
      profondeur: () => this.prof?.p ?? 0,
      changerPvMax: (ecart) => { this.pvMax = Math.max(10, this.pvMax + ecart); this.pv = Math.max(1, Math.min(this.pvMax, this.pv + Math.max(0, ecart))); },
      donnerEgide: () => {
        this.profil.egide = true;
        if (!this.egide) this.egide = 1;
        this.egideImg ??= this.imageEgide();
      },
      donnerSecondeChance: () => { this.secondesChances++; },
      chance: () => this.chance(),
      bonusDegats: () => this.bonusDegats(),
      naitre: (id, ou) => this.creerEnnemi(OMBRE[id], this.tms / 1000, ou ? { ...ou, cache: false } : undefined),
      bord: () => this.pointApparition(),
      frapper: (e, degats, recul) => this.blesser(e, degats, recul ?? 0, true, { element: 'lumiere', zone: true }),
      escamoter: (e) => { e.mort = true; this.ennemis = this.ennemis.filter((x) => x !== e); this.fumee.explode(10, e.s.x, e.s.y - 6); e.s.destroy(); },
      blesserJoueur: (degats) => { if (this.tms >= this.invulnerable) this.subirCoup(degats); },
      attirerTout: () => { for (const r of this.ramassables) if (!r.attire) { r.attire = true; this.tweens.killTweensOf(r.img); } },
      lacherLunes: (x, y, n) => { for (let k = 0; k < n; k++) this.lacher('lune', x + (n > 1 ? (Math.random() - 0.5) * 30 : 0), y + (n > 1 ? (Math.random() - 0.5) * 22 : 0), 1); },
      suspendre: (f) => { void this.suspendre(f); },
      peutAppelerBoss: () => !this.prof && !this.boss && this.tms / 1000 >= heureCloche(this.songe.tempsBoss) && this.tms / 1000 < this.songe.tempsBoss,
      bruit: (id, x, y) => this.bruit(id, x, y),
    }, this.descente?.report?.vie);
  }

  private imageEgide() {
    return this.add.image(0, 0, 'halo_doux').setTint(0x9fe8ff).setDisplaySize(34, 34).setAlpha(0.4).setBlendMode(Phaser.BlendModes.ADD).setDepth(69000);
  }

  /** La nuit attend pendant une fenêtre (coffre, autel, pacte, marchand). */
  private async suspendre(f: () => Promise<void>) {
    this.enPause = true;
    orchestre.etouffer(true);
    await f();
    orchestre.etouffer(false);
    this.enPause = false;
    this.finModale = performance.now();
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
  /** Le vide étoilé, l'île du songe (src/monde/salles.ts) et les nappes de brume. */
  private construireSalle() {
    const th = this.songe.theme;
    const { l: W, h: H } = this.songe.taille;
    const alea = new Phaser.Math.RandomDataGenerator([`${this.idSonge}:${this.prof?.p ?? 0}:${Date.now()}`]);
    this.zone.setTo(7, 6, W * T - 14, (H - 1) * T - 10);
    // Plus on descend dans le Songe sans fond, plus la nuit est noire.
    const nuit = this.prof ? Math.min(1, (this.prof.p - 1) / 40) : 0;

    // Le vide étoilé, en arrière (il bouge moins vite que l'île : elle flotte), et des nébuleuses.
    this.add.tileSprite(-30 * T, -30 * T, (W + 60) * T, (H + 60) * T, 'ciel_songe').setOrigin(0).setDepth(-300).setAlpha(0.8).setScrollFactor(0.35);
    for (let n = 0; n < 7; n++) {
      const neb = this.add.image(alea.between(-8, W + 8) * T, alea.between(-8, H + 8) * T, 'halo_doux').setTint(alea.pick(th.lumieres))
        .setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(alea.between(260, 480), alea.between(160, 300)).setAlpha(0.07).setDepth(-295).setScrollFactor(0.5);
      this.tweens.add({ targets: neb, alpha: 0.13, duration: alea.between(4000, 7000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    for (let n = 0; n < 40; n++) {
      const e = this.add.image(alea.between(-14, W + 14) * T, alea.between(-14, H + 14) * T, 'halo_doux').setDisplaySize(6, 6).setTint(alea.pick(th.lumieres))
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(-290).setAlpha(0.2).setScrollFactor(0.55);
      this.tweens.add({ targets: e, alpha: 0.9, duration: alea.between(900, 2400), yoyo: true, repeat: -1, delay: alea.between(0, 2000), ease: 'Sine.easeInOut' });
    }

    construireSalle({
      scene: this, W, H, alea, obstacles: this.obstacles, lumieres: th.lumieres, nuit,
      depart: { x: W * T / 2, y: H * T / 2 + 2 * T },
    }, th.salle);
    this.rangerObstacles();

    // Nappes de brume qui dérivent lentement, sous et au-dessus des personnages.
    const nappes = Math.round(5 + 9 * th.densiteBrume);
    for (let n = 0; n < nappes; n++) {
      const dessus = n % 3 === 0;
      const img = this.add.image(alea.between(0, W * T), alea.between(0, H * T), 'halo_doux')
        .setTint(th.brume).setDisplaySize(alea.between(220, 360), alea.between(120, 200))
        .setAlpha((dessus ? 0.04 : 0.06) + 0.08 * th.densiteBrume).setDepth(dessus ? 80000 : -140);
      this.tweens.add({ targets: img, x: img.x + alea.between(-90, 90), y: img.y + alea.between(-30, 30), duration: alea.between(9000, 15000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private caseDe(x: number, y: number) { return (Math.floor(x / 32) + 50) * 1000 + Math.floor(y / 32) + 50; }
  private rangerObstacles() {
    this.grille.clear();
    for (const o of this.obstacles) {
      const r = o.r + 14; // le plus grand rayon demandé à contenir(), avec un peu de marge
      for (let x = Math.floor((o.x - r) / 32); x <= Math.floor((o.x + r) / 32); x++) for (let y = Math.floor((o.y - r) / 32); y <= Math.floor((o.y + r) / 32); y++) {
        const k = this.caseDe(x * 32, y * 32), liste = this.grille.get(k);
        if (liste) liste.push(o); else this.grille.set(k, [o]);
      }
    }
  }

  /** Repousse un point hors des colonnes et le garde dans la salle. */
  private contenir(o: { x: number; y: number }, rayon: number) {
    for (const ob of this.grille.get(this.caseDe(o.x, o.y)) ?? []) {
      const dx = o.x - ob.x, dy = o.y - ob.y;
      const d = Math.hypot(dx, dy);
      const min = ob.r + rayon;
      if (d < min && d > 0.001) { o.x = ob.x + dx / d * min; o.y = ob.y + dy / d * min; }
    }
    const z = this.zone;
    o.x = Phaser.Math.Clamp(o.x, z.x, z.right);
    o.y = Phaser.Math.Clamp(o.y, z.y, z.bottom);
  }

  /** Étoiles « don » et « sacoche » : des passifs et des runes de songe au réveil. */
  private cadeauxDuCiel() {
    const p = this.profil.pouvoirs;
    const libres = Phaser.Utils.Array.Shuffle(PASSIFS.filter((x) => !this.passifs.has(x.id)));
    for (const x of libres.slice(0, Math.min((p.don ?? 0), this.profil.passifsMax))) this.appliquer({ type: 'passif', id: x.id, niveau: 1 });
    const communes = RUNES.filter((r) => r.rarete < 3);
    for (let n = 0; n < (p.sacoche ?? 0); n++) this.recevoirRune(Phaser.Utils.Array.GetRandom(communes).id, false);
  }

  // ─── Réglages issus du profil et des passifs ────────────────────────
  private bonusDegats(element?: Element) {
    return Math.max(0.1, 1 + (this.profil.degats + (this.passifs.get('prisme') ?? 0) * 10 + (element ? this.profil.elements[element] ?? 0 : 0)) / 100)
      * (this.descente ? this.bonusAb.degats : 1) * (this.vie?.facteurDegats() ?? 1);
  }
  private facteurZone() { return Math.max(0.5, 1 + this.profil.zone / 100); }
  private vitesse() { return VITESSE_BASE * Math.max(0.4, 1 + (this.profil.vitesse + this.profil.course * 1.5 + (this.passifs.get('bottes') ?? 0) * 10) / 100); }
  private aimant() { return AIMANT_BASE * Math.max(0.3, 1 + (this.profil.aimant + (this.passifs.get('aimant') ?? 0) * 35) / 100); }
  private chance() { return 1 + (this.passifs.get('trefle') ?? 0) * 0.15 + this.profil.chance / 100; }
  /** Les niveaux ralentissent au fil de la nuit (les coffres prennent le relais), Songe sans fond compris. */
  private xpPourNiveau(n: number) { return Math.round(4 + 6 * (n - 1) + 0.4 * (n - 1) ** 2); }

  // ─── Boucle ─────────────────────────────────────────────────────────
  update(_temps: number, delta: number) {
    if (this.enPause || this.fini) { this.joueur.anims.pause(); return; }
    this.joueur.anims.resume();
    const dt = Math.min(delta, 50);
    // En accéléré, on rejoue le même pas plusieurs fois : les collisions restent justes (pas de grand saut de temps).
    for (let i = 0; i < this.accelere && !this.enPause && !this.fini && !this.descendu; i++) this.pas(dt);
    const maintenant = performance.now();
    if (maintenant >= this.prochainHud) { this.prochainHud = maintenant + 120; this.majHud(); }
    if (maintenant >= this.prochaineMusique) { this.prochaineMusique = maintenant + 500; this.majMusique(); }
  }

  // ─── Son ────────────────────────────────────────────────────────────
  /** Un bruitage : placé à gauche ou à droite de l'écran selon x, plus faible quand il vient de loin. */
  private bruit(id: IdBruitage, x?: number, y?: number) {
    let pan = 0, volume = 1;
    if (x !== undefined) {
      const cam = this.cameras.main;
      const demi = Math.max(1, cam.width / cam.zoom / 2);
      pan = Phaser.Math.Clamp((x - cam.midPoint.x) / demi, -1, 1) * 0.6;
      if (y !== undefined) {
        const d = Math.hypot(x - cam.midPoint.x, (y - cam.midPoint.y) * 1.3) / demi;
        if (d > 1) volume = Math.max(0.2, 1 - (d - 1) * 0.7);
      }
    }
    bruitages.jouer(id, { pan, volume });
  }

  /** La musique de la salle : un orchestre synthétisé (ou l'ancienne musique si le navigateur n'a pas WebAudio). */
  private lancerMusique() {
    const sm = this.sound;
    if (!(sm instanceof Phaser.Sound.WebAudioSoundManager)) { jouerMusique(this, 'calme6'); return; }
    couperMusique(this);
    const salle = this.songe.theme.salle;
    orchestre.jouer(sm.context, sm.destination, salle, {
      volume: ctx.jeu.etat.options.musique,
      profondeur: this.prof?.p,
      // Le Songe sans fond change de mélodie à chaque gardien.
      graine: this.prof ? `${salle}:${Math.floor(this.prof.p / 5)}` : salle,
    });
  }

  /** L'arrangement suit la nuit : il s'étoffe quand les Ombres affluent ou qu'une Ombre majeure rôde. */
  private majMusique() {
    if (this.fini) return;
    const sec = this.tms / 1000, n = this.ennemis.length;
    const majeure = this.ennemis.some((e) => e.def.majeure && !e.mort);
    orchestre.intensite(majeure || n >= 40 || sec > this.songe.tempsBoss * 0.6 ? 2 : n >= 14 || sec > 30 ? 1 : 0);
  }

  /** ×1 → ×2 → ×5 → ×1. Le choix reste pour les nuits suivantes. */
  private changerVitesse() {
    if (this.fini) return;
    const i = VITESSES_SONGE.indexOf(this.accelere);
    this.accelere = VITESSES_SONGE[(i + 1) % VITESSES_SONGE.length];
    ctx.jeu.etat.options.vitesseSonge = this.accelere;
    ctx.jeu.sauvegarder();
    this.appliquerVitesse();
    this.bruit(this.accelere === 1 ? 'vitesse_moins' : 'vitesse_plus');
    ctx.songeUi.annonce(this.accelere === 1 ? 'Vitesse normale' : `Nuit en accéléré : ×${this.accelere}`);
    this.majHud(true);
  }

  private appliquerVitesse() {
    this.time.timeScale = this.accelere;
    this.tweens.timeScale = this.accelere;
    this.anims.globalTimeScale = this.accelere;
  }

  private pas(dt: number) {
    this.tms += dt;
    const sec = this.tms / 1000;

    this.deplacerJoueur(dt);
    this.faireApparaitre(sec);
    this.majBoss();
    this.deplacerEnnemis(dt);
    this.majVisibles();
    this.baguette.maj(dt);
    this.talents.maj(dt);
    this.deplacerEclats(dt);
    this.ramasser(dt);
    this.toucherJoueur();
    if (this.fini) return;
    this.vie.maj(dt);
    if (this.fini) return;

    if (this.breche && !this.descendu && Math.hypot(this.joueur.x - this.breche.x, this.joueur.y - this.breche.y) < 14) { this.descendre(); return; }
    if (this.profil.regen > 0 && this.pv < this.pvMax && !this.sansRepit) this.guerir(this.profil.regen * dt / 1000);
    if (this.egideImg) this.egideImg.setPosition(this.joueur.x, this.joueur.y - 4).setVisible(this.egide > 0 && this.tms >= this.egide);
    this.intactMax = Math.max(this.intactMax, (this.tms - this.dernierCoup) / 1000);
    this.sortsMax = Math.max(this.sortsMax, this.baguette.suite.filter((id) => runeDe(id)?.type === 'sort').length);

    // Après la victoire, plus de choix de lumière : le songe se rallume tout de suite.
    if (this.niveauxEnAttente > 0 && !this.enPause && !this.victoire) void this.choisirNiveau();
  }

  private deplacerJoueur(dt: number) {
    const t = this.touches;
    let vx = 0, vy = 0;
    if (t.LEFT.isDown || t.Q.isDown || t.A.isDown) vx -= 1;
    if (t.RIGHT.isDown || t.D.isDown) vx += 1;
    if (t.UP.isDown || t.Z.isDown || t.W.isDown) vy -= 1;
    if (t.DOWN.isDown || t.S.isDown) vy += 1;
    // Stick, croix ou joystick tactile : un stick à demi penché fait avancer moins vite.
    const a = entrees.axe();
    vx += a.x; vy += a.y;
    const force = Math.min(1, Math.hypot(vx, vy) * 1.15);
    // L'Élan (Course niveau 5) : une ruée sur Maj, un court instant intouchable.
    if (this.profil.course >= NIVEAU_ELAN && (t.SHIFT.isDown || entrees.tenu('elan')) && this.tms >= this.elan.pret) {
      const d = vx || vy ? new Phaser.Math.Vector2(vx, vy).normalize() : this.dir.clone();
      this.elan = { pret: this.tms + this.talents.rechargeElan(dureeRecharge(this.profil.course)), fin: this.tms + 160, vx: d.x, vy: d.y };
      this.invulnerable = Math.max(this.invulnerable, this.tms + 260);
      this.particules.explode(6, this.joueur.x, this.joueur.y - 4);
      this.bruit('elan');
      this.talents.elan();
    }
    if (this.tms < this.elan.fin) {
      const d = 420 * dt / 1000;
      this.joueur.x += this.elan.vx * d;
      this.joueur.y += this.elan.vy * d;
      this.joueur.setAlpha(0.6);
      this.talents.enElan();
    } else if (this.joueur.alpha < 1 && this.tms >= this.invulnerable) this.joueur.setAlpha(1);
    if (vx || vy) {
      const v = new Phaser.Math.Vector2(vx, vy).normalize();
      this.dir.copy(v);
      const d = this.vitesse() * force * dt / 1000;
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
      const lot = Math.max(1, Math.round(vague.lot * this.songe.densite * (1 + this.veille * 0.06) * this.vie.densite()));
      const vivants = this.ennemis.length;
      for (let n = 0; n < lot && vivants + n < MAX_OMBRES; n++) this.creerEnnemi(OMBRE[Phaser.Utils.Array.GetRandom(vague.ombres)], sec);
    }
    const majeures = this.songe.majeures;
    while (this.majeuresLancees < majeures.length && sec >= majeures[this.majeuresLancees].t) {
      this.creerEnnemi(OMBRE[majeures[this.majeuresLancees].id], sec);
      this.majeuresLancees++;
      ctx.songeUi.annonce('Une Ombre majeure s’éveille…');
      this.bruit('majeure');
    }
    if (sec >= (this.vie.bossAppele ?? this.songe.tempsBoss)) {
      if (this.prof && !this.prof.gardien) { if (!this.breche) this.ouvrirBreche(); }
      else if (!this.boss) this.leverBoss(sec);
    }
  }

  /** Un point d'apparition : au bord de la salle, hors de la vue si possible ; sinon loin du lapin, dans une bouffée d'ombre. */
  private pointApparition(): Point {
    const v = this.cameras.main.worldView, z = this.zone;
    const visible = (x: number, y: number) => x > v.x - 14 && x < v.right + 14 && y > v.y - 20 && y < v.bottom + 14;
    // Juste hors de l'écran, là où la salle continue : dans une grande carte, les Ombres ne viennent pas du bout du monde.
    for (let k = 0; k < 14; k++) {
      const cote = Phaser.Math.Between(0, 3), marge = Phaser.Math.Between(18, 46);
      const x = cote < 2 ? Phaser.Math.FloatBetween(v.x - 30, v.right + 30) : cote === 2 ? v.x - marge : v.right + marge;
      const y = cote >= 2 ? Phaser.Math.FloatBetween(v.y - 20, v.bottom + 20) : cote === 0 ? v.y - marge : v.bottom + marge;
      if (z.contains(x, y) && !(this.grille.get(this.caseDe(x, y)) ?? []).some((o) => Math.hypot(o.x - x, o.y - y) < o.r + 4)) return { x, y, cache: true };
    }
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
    const pvMax = Math.round((def.boss ? def.pv * (this.prof ? 1 : 1.6) : def.pv * (1 + sec / 300 + (this.prof ? 0 : (sec / 400) ** 2))) * this.songe.pv * (1 + this.veille * 0.25));
    const teinte = def.teinte ?? (def.majeure ? 0xd9c7ff : null);
    if (teinte !== null) s.setTint(teinte);
    if (def.echelle) s.setScale(def.echelle);
    const e: Ennemi = {
      s, def, pv: pvMax, pvMax, rayon: def.boss ? 10 * (def.echelle ?? 1.6) : def.majeure ? 11 : Math.max(5, def.l / 3),
      vitesse: def.vitesse * this.songe.vitesse * (1 + this.veille * 0.02) * (0.9 + Math.random() * 0.2), degats: def.degats * this.songe.degats * (1 + this.veille * 0.15) * (this.prof || def.boss ? 1 : 1 + sec / 480),
      armure: (def.armure ?? 0) + (def.armure ? Math.floor(this.veille / 2) : 0), bouclier: Math.round((def.bouclier ?? 0) * (1 + this.veille * 0.2)),
      biais: (Math.random() - 0.5) * 0.6, teinte, lent: 0, flash: 0, mort: false,
      tir: this.tms + (def.tireur ? def.tireur.toutes * (0.5 + Math.random()) : 0),
      entree: !this.prof || this.dansLaVue(p.x, p.y, ENTREE_VUE),
    };
    if (p.cache) { if (!e.entree) s.setAlpha(ALPHA_LOIN); } else {
      s.setAlpha(0);
      this.tweens.add({ targets: s, alpha: 1, duration: 380 });
      this.fumee.explode(def.boss ? 30 : 8, p.x, p.y - 6);
    }
    if (this.prof) this.alterer(e);
    this.vie.surNaissance(e);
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
    this.passifs = new Map(rp.passifs);
    this.sacoche = [...rp.sacoche]; this.nuit = { ...rp.nuit };
    this.pvMax = rp.pvMax;
    this.pv = Math.min(rp.pvMax, rp.pv + rp.pvMax * 0.25);   // descendre soigne un peu
    this.baguette.majSuite(rp.suite);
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
    const p = this.prof!.p, vers = arriveeBreche(p, this.vie.fureur);
    this.breche = { x: bx, y: by, vers, objets: fx ? [halo, fx] : [halo] };
    ctx.songeUi.annonce(`${vers > p + 1 ? `Ta puissance déchire le songe : la brèche plonge de ${vers - p} profondeurs, jusqu’à la ${vers}` : `Une brèche s’ouvre vers la profondeur ${vers}`}… Entres-y, ou réveille-toi (${entrees.mode === 'manette' ? 'Start, puis Se réveiller' : entrees.mode === 'tactile' ? 'Pause, puis Se réveiller' : 'Échap'}) pour remonter avec tes Échos.`);
    this.bruit('breche');
    this.cameras.main.flash(300, 160, 220, 255);
  }

  /** Le gardien d'une profondeur tombe : la salle se calme et la brèche s'ouvre là où il était. */
  private gardienVaincu(x: number, y: number) {
    this.descente!.gardiens++;
    this.vie.apaiser();
    this.charge = null;
    this.bruit('gardien');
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
    const vers = this.breche?.vers ?? pr.p + 1, gain = echosDescente(pr.p, vers, pr.bonusEchos);
    for (const [id, n] of Object.entries(butinSaute(pr.p, vers))) this.butin[id] = (this.butin[id] ?? 0) + n;
    this.vie.fureur = Math.max(0, this.vie.fureur - FUREUR_SANS_FOND.parProfondeur * (vers - pr.p - 1));
    const suivante: DescenteSansFond = {
      ...d, profondeur: vers, echos: d.echos + gain, tmsTotal: d.tmsTotal + this.tms,
      report: {
        niveau: this.niveau, xp: this.xp, niveauxEnAttente: this.niveauxEnAttente,
        passifs: [...this.passifs.entries()], sacoche: [...this.sacoche], nuit: { ...this.nuit },
        pv: this.pv, pvMax: this.pvMax, suite: [...this.baguette.suite], emplacementsSonge: this.emplacementsSonge, butin: { ...this.butin },
        ombres: this.ombresDissipees, majeures: this.majeuresDissipees, relances: this.relances, secondeChance: this.secondeChance, secondesChances: this.secondesChances,
        egide: this.egide > 0, sortsMax: this.sortsMax, intactMax: this.intactMax, degats: this.degatsEncaisses,
        tirs: this.baguette.tirs, reactions: { ...this.baguette.reactions }, vie: this.vie.etat(),
      },
    };
    ctx.songeUi.annonce(`+${fmt(gain * this.bonusAb.echos)} Échos · tu descends vers la profondeur ${vers}…`);
    this.bruit('descente');
    this.cameras.main.fadeOut(500, 3, 1, 10);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart({ songe: SONGE_SANS_FOND, descente: suivante }));
  }

  /** Ce qu'un sort peut atteindre. */
  private cibles() { return this.prof ? this.visibles : this.ennemis; }

  /** Dans la vue, à `marge` px du bord vers l'intérieur (négatif : un peu au-delà). */
  private dansLaVue(x: number, y: number, marge: number) {
    const v = this.cameras.main.worldView;
    return x > v.x + marge && x < v.right - marge && y > v.y + marge && y < v.bottom - marge;
  }

  /** Songe sans fond : on ne touche que ce qu'on voit, quelle que soit la portée des sorts. */
  private majVisibles() {
    if (!this.prof) return;
    for (const e of this.ennemis) {
      const avant = e.entree, large = avant ? SORTIE_VUE : 0;
      e.entree = this.dansLaVue(e.s.x, e.s.y - 6, avant ? -SORTIE_VUE : ENTREE_VUE)
        && Math.abs(e.s.x - this.joueur.x) < PORTEE_SANS_FOND.x + large && Math.abs(e.s.y - this.joueur.y) < PORTEE_SANS_FOND.y + large;
      // Hors de portée, une Ombre reste pâle : on voit d'un coup d'œil ce que les sorts peuvent toucher.
      if (avant !== e.entree) e.s.setAlpha(e.entree ? 1 : ALPHA_LOIN);
      if (e.entree) e.vueA ??= this.tms;
    }
    this.visibles = this.ennemis.filter((e) => e.entree);
  }

  /** La Fureur du Songe sans fond ; 0 dans les autres Songes. */
  private get fureurSansFond() { return this.prof ? this.vie.fureur : 0; }

  /** Rend des PV au lapin : dans le Songe sans fond, la Fureur use les soins. */
  private guerir(pv: number) {
    this.pv = Math.min(this.pvMax, this.pv + pv / (1 + ACHARNEMENT.soin * this.fureurSansFond));
  }

  /** Songe sans fond : une Ombre gelée trop longtemps se libère, puis résiste un moment au gel. */
  private degeler(e: Ennemi) {
    const t = this.tms;
    if ((e.gel ?? 0) <= t) { e.gelDepuis = undefined; return; }
    if (t < (e.sansGel ?? 0)) { e.gel = t; return; }
    e.gelDepuis ??= t;
    if (t - e.gelDepuis < gelMax(this.fureurSansFond)) return;
    e.gel = t; e.gelDepuis = undefined;
    e.sansGel = t + Math.min(ACHARNEMENT.repitMax, ACHARNEMENT.repit * this.fureurSansFond);
  }

  private deplacerEnnemis(dt: number) {
    const jx = this.joueur.x, jy = this.joueur.y;
    const elan = 1 + Math.min(ACHARNEMENT.vitesseMax, ACHARNEMENT.vitesse * this.fureurSansFond);
    const grille = new Map<number, Ennemi[]>();
    const cle = (x: number, y: number) => (Math.floor(x / 14) + 5000) * 100000 + Math.floor(y / 14) + 5000;
    for (const e of this.ennemis) {
      const dx = jx - e.s.x, dy = jy - e.s.y;
      const d = Math.hypot(dx, dy) || 1;
      if (this.prof && e.gel) this.degeler(e);
      if (e === this.boss && this.charge) {
        if (this.charge.phase === 'fonce') { e.s.x += this.charge.vx * dt / 1000; e.s.y += this.charge.vy * dt / 1000; }
      } else if (!e.voleur) {
        const v = (e.gel ?? 0) > this.tms ? 0 : e.vitesse * elan * (e.lent > this.tms ? 0.55 : 1) * dt / 1000;
        const c = Math.cos(e.biais), s = Math.sin(e.biais);
        const ux = dx / d, uy = dy / d;
        e.s.x += (ux * c - uy * s) * v;
        e.s.y += (ux * s + uy * c) * v;
      }
      if (!e.voleur) e.s.setFlipX(dx < 0);
      this.contenir(e.s, Math.min(8, e.rayon * 0.6));
      if (e.def.tireur && this.tms >= e.tir && d < 260 && e.entree && e.s.alpha > 0.9 && !((e.gel ?? 0) > this.tms)) {
        e.tir = this.tms + e.def.tireur.toutes * (0.8 + Math.random() * 0.4);
        this.lancerEclat(e.s.x, e.s.y - 8, Math.atan2(dy, dx), e.def.tireur.vitesse, e.def.tireur.degats * this.songe.degats);
        this.bruit('eclat_ombre', e.s.x, e.s.y);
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
    const ou = { x: this.joueur.x, y: this.joueur.y - 130 };
    if (ou.y < this.zone.y + 30) ou.y = this.joueur.y + 130;
    this.contenir(ou, 12);
    this.boss = this.creerEnnemi(def, sec, { ...ou, cache: false });
    this.motifs = (def.motifs ?? []).map((m, i) => ({ m, prochain: this.tms + 3500 + i * 1800 }));
    ctx.songeUi.annonce(`${def.nom} se lève ! Dissipe-${def.nom.startsWith('La ') ? 'la' : 'le'} pour rallumer le songe.`);
    this.cameras.main.shake(400, 0.006);
    this.bruit('boss_arrive');
    orchestre.boss();
  }

  private majBoss() {
    const b = this.boss;
    if (!b || b.mort) return;
    const ch = this.charge;
    if (ch && this.tms >= ch.fin) {
      if (ch.phase === 'vise') {
        const dx = this.joueur.x - b.s.x, dy = this.joueur.y - b.s.y, d = Math.hypot(dx, dy) || 1;
        this.charge = { phase: 'fonce', fin: this.tms + 750, vx: dx / d * 330, vy: dy / d * 330 };
        this.bruit('charge', b.s.x, b.s.y);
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
      this.bruit('salve_boss', b.s.x, b.s.y);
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
    if (e.mort || (duLapin && !e.entree)) return;
    const element: Element = coup?.element ?? 'lumiere';
    const zone = !!coup?.zone;
    if (duLapin && e.bouclier > 0 && !coup?.brulure) {
      this.bruit('bouclier', e.s.x, e.s.y);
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
    if (duLapin) degats *= this.talents.force(e) * this.vie.facteurCible(e);
    const critique = duLapin && Math.random() * 100 < this.profil.critique + (coup?.critique ?? 0);
    if (critique) this.bruit('critique', e.s.x, e.s.y);
    e.pv -= critique ? degats * this.talents.multCritique() : degats;
    if (duLapin) this.talents.frappe(e, degats, coup);
    e.flash = this.tms + 90;
    e.s.setTint(critique ? 0xffe08a : coup?.brulure ? 0xffb070 : 0xff9a9a);
    recul *= 1 - tenacite(this.fureurSansFond);
    if (recul && !e.def.boss && !e.def.majeure && !e.voleur) {
      const dx = e.s.x - this.joueur.x, dy = e.s.y - this.joueur.y;
      const d = Math.hypot(dx, dy) || 1;
      e.s.x += dx / d * recul; e.s.y += dy / d * recul;
    }
    if (e.pv <= 0) this.dissiper(e);
  }

  private dissiper(e: Ennemi) {
    e.mort = true;
    this.ombresDissipees++;
    this.baguette.ombreDissipee();
    this.vie.surDissipe(e);
    if (!this.victoire) this.talents.dissipee(e);
    this.particules.explode(e.def.boss ? 40 : e.def.majeure ? 16 : 6, e.s.x, e.s.y - 6);
    const s = e.s;
    this.tweens.add({ targets: s, alpha: 0, scaleY: 0.2, duration: 220, onComplete: () => s.destroy() });
    this.ennemis = this.ennemis.filter((x) => x !== e);
    const x = s.x, y = s.y;
    if (!e.def.boss && !e.def.majeure) this.bruit('dissipe', x, y);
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
      Object.entries(this.songe.recompense).forEach(([id, n], k) => this.lacher('objet', x + k * 8, y, bonusCloche(this.vie, id === 'eclat_runique' ? n + Math.floor(this.veille / 2) : n), id));
      for (let n = 0; n < 6; n++) this.lacher('objet', x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 30, 3 * poussiere, 'poussiere_songe');
      this.gagner();
      return;
    }
    if (e.def.majeure) {
      this.majeuresDissipees++;
      this.lacher('objet', x, y, (this.songe.difficulte >= 3 ? 2 : 1) + (Math.random() * 100 < (this.profil.pouvoirs.larmes ?? 0) ? 1 : 0), 'larme_ombre');
      if (this.songe.difficulte >= 2 || Math.random() < 0.5 || this.veille > 0) this.lacher('objet', x - 4, y - 6, 1 + (this.veille >= 5 ? 1 : 0), 'eclat_runique');
      this.lacher('objet', x + 6, y + 4, 5 * poussiere, 'poussiere_songe');
      if (this.profil.moisson) {
        const essences = ctx.jeu.etat.royaumesOuverts.map((r) => ROYAUME[r].essence).filter(Boolean);
        if (essences.length) this.lacher('objet', x - 6, y + 4, 1, Phaser.Utils.Array.GetRandom(essences));
      }
      this.bruit('dissipe_majeure', x, y);
      return;
    }
    const soin = this.profil.soin <= -100 ? 0 : 0.012 * chance * (1 + this.profil.soin / 100);
    if (Math.random() < 0.06 * chance) this.lacher('objet', x + 4, y, poussiere, 'poussiere_songe');
    else if (Math.random() * 100 < (this.profil.pouvoirs.dorees ?? 0)) this.lacher('objet', x + 4, y, 2 * poussiere, 'poussiere_songe');
    else if (Math.random() < soin && !this.sansRepit) this.lacher('soin', x, y, 20);
  }

  private lacher(type: Ramassable['type'], x: number, y: number, valeur: number, id?: string) {
    // Trop d'éclats laissés par terre dans la grande carte : le nouveau grossit un ancien.
    if (type === 'xp' && this.ramassables.length > 450) {
      const ancien = this.ramassables.find((r) => r.type === 'xp' && !r.attire);
      if (ancien) { ancien.valeur += valeur; ancien.img.setTint(0xffd36b); return; }
    }
    let img: Phaser.GameObjects.Image;
    if (type === 'lune') {
      img = this.add.image(x, y, 'donjon', 'coin_anim_f0').setTint(0xbcd4ff).setScale(1.1);
    } else if (type === 'xp') {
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
      this.xp += r.valeur * (1 + this.profil.xp / 100) * this.vie.facteurXp();
      while (this.xp >= this.xpPourNiveau(this.niveau)) {
        this.xp -= this.xpPourNiveau(this.niveau);
        this.niveau++;
        this.niveauxEnAttente++;
        this.vie.surNiveau();
      }
      // Les éclats ramassés d'affilée montent la gamme, comme un arpège.
      const maintenant = performance.now();
      this.comboXp = maintenant - this.dernierXp < 400 ? Math.min(this.comboXp + 1, GAMME_XP.length - 1) : 0;
      this.dernierXp = maintenant;
      bruitages.jouer('xp', { hauteur: GAMME_XP[this.comboXp] });
    } else if (r.type === 'lune') {
      this.vie.gagnerLunes(r.valeur);
      this.bruit('butin');
    } else if (r.type === 'soin') {
      this.pv = Math.min(this.pvMax, this.pv + r.valeur);
      this.bruit('soin');
    } else if (r.id) {
      this.butin[r.id] = (this.butin[r.id] ?? 0) + r.valeur;
      this.bruit('butin');
    }
  }

  private toucherJoueur() {
    if (this.tms < this.invulnerable) return;
    const jx = this.joueur.x, jy = this.joueur.y;
    for (const e of this.ennemis) {
      if (e.voleur || e.s.alpha < 0.7) continue; // encore en train d'apparaître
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
      this.bruit('esquive');
      this.talents.esquive();
      return;
    }
    this.dernierCoup = this.tms;
    if (this.egide > 0 && this.tms >= this.egide) {
      this.egide = this.tms + Math.max(4000, 20000 - 1000 * (this.profil.pouvoirs.egideRapide ?? 0));
      this.particules.explode(10, jx, jy - 4);
      this.bruit('egide');
      return;
    }
    const recu = degats * (1 - this.profil.protection / 100);
    this.degatsEncaisses += recu;
    this.pv -= this.talents.absorber(recu);
    this.joueur.setTint(0xff8080);
    this.time.delayedCall(140, () => this.joueur.clearTint());
    this.cameras.main.shake(90, 0.003);
    this.bruit('aie');
    this.vie.surTouche();
    if (this.pv <= 0) {
      if (this.secondeChance || this.secondesChances > 0) {
        if (this.secondeChance) this.secondeChance = false; else this.secondesChances--;
        this.pv = this.pvMax / 2;
        this.invulnerable = this.tms + 2000;
        // Une onde de lumière repousse les Ombres autour du lapin.
        jouerFx(this, 'anneau', this.joueur.x, this.joueur.y - 4, { teinte: 'lumiere', taille: 150, ajout: true, important: true, profondeur: 65001 });
        for (const e of this.ennemis) {
          const dx = e.s.x - this.joueur.x, dy = e.s.y - this.joueur.y, d = Math.hypot(dx, dy) || 1;
          if (d < 60 + e.rayon) { e.s.x += dx / d * 40; e.s.y += dy / d * 40; }
        }
        ctx.songeUi.annonce('Seconde chance ! Tu te relèves.');
        this.bruit('seconde_chance');
      } else {
        orchestre.defaite();
        this.bruit('defaite');
        void this.finir();
      }
    }
  }

  // ─── Niveaux ────────────────────────────────────────────────────────
  /** Emplacements que le bâton peut encore gagner cette nuit. */
  private emplacementsPossibles() { return Math.max(0, EMPLACEMENTS_SONGE_MAX + this.profil.emplacements - this.emplacementsSonge); }

  private options(): ChoixSonge[] {
    const passifs: ChoixSonge[] = [];
    for (const [id, n] of this.passifs) if (n < NIVEAU_MAX_PASSIF) passifs.push({ type: 'passif', id, niveau: n + 1 });
    if (this.passifs.size < this.profil.passifsMax) {
      for (const p of PASSIFS) if (!this.passifs.has(p.id)) passifs.push({ type: 'passif', id: p.id, niveau: 1 });
    }
    // Runes de songe : elles vont dans le bâton s'il a une case libre, sinon dans la sacoche (atelier : Tab).
    const tirage = RUNES.flatMap((r) => Array<string>(r.rarete === 1 ? 6 : r.rarete === 2 ? 3 : 1).fill(r.id));
    const runes: ChoixSonge[] = [];
    // Une fois sur deux, la première rune est une de celles qu'on a déjà cette nuit : trois pareilles se fondent à l'atelier.
    const tenues = this.runesTenues().filter((id) => rangRune(id) === 1);
    if (tenues.length && Math.random() < 0.5) runes.push({ type: 'rune', id: Phaser.Utils.Array.GetRandom(tenues), niveau: 1 });
    for (let essai = 0; runes.length < 3 && essai < 20; essai++) {
      const id = Phaser.Utils.Array.GetRandom(tirage);
      if (!runes.some((x) => x.id === id)) runes.push({ type: 'rune', id, niveau: 1 });
    }
    // Renforts du bâton pour la nuit.
    const renforts: ChoixSonge[] = [{ type: 'baton', id: 'mana', niveau: 1 }, { type: 'baton', id: 'cadence', niveau: 1 }];
    if (this.emplacementsPossibles() > 0) renforts.push({ type: 'baton', id: 'emplacement', niveau: 1 });
    const aiguisables = this.baguette.suite.map((id, k) => ({ id, k })).filter((x) => x.id && rangRune(x.id) < RANG_MAX);
    if (aiguisables.length) {
      const c = Phaser.Utils.Array.GetRandom(aiguisables);
      renforts.push({ type: 'baton', id: 'rang', niveau: rangRune(c.id!) + 1, cible: c.k, rune: c.id! });
    }
    for (const c of runes) c.tenues = this.runesTenues().filter((id) => id === c.id).length;
    Phaser.Utils.Array.Shuffle(renforts);
    Phaser.Utils.Array.Shuffle(passifs);
    // Le bâton d'abord : toujours une rune, puis une rune ou un renfort, puis un passif ; le reste au hasard.
    const choix: ChoixSonge[] = [];
    if (runes.length) choix.push(runes.shift()!);
    if (Math.random() < 0.5 && runes.length) choix.push(runes.shift()!); else if (renforts.length) choix.push(renforts.shift()!);
    if (passifs.length) choix.push(passifs.shift()!);
    const reste = Phaser.Utils.Array.Shuffle([...runes, ...renforts.slice(0, 1), ...passifs]);
    while (choix.length < this.profil.choix && reste.length) choix.push(reste.shift()!);
    choix.length = Math.min(choix.length, this.profil.choix);
    if (!choix.length) choix.push({ type: 'soin', niveau: 0 }, { type: 'poussiere', niveau: 0 });
    return Phaser.Utils.Array.Shuffle(choix);
  }

  /** Toutes les runes de la nuit : celles du bâton et celles de la sacoche. */
  private runesTenues() { return [...this.baguette.suite, ...this.sacoche].filter((id): id is string => !!id); }

  /** Une rune de songe arrive : dans une case libre du bâton, sinon dans la sacoche. */
  private recevoirRune(id: string, annoncer = true) {
    const fusionPossible = rangRune(id) < RANG_MAX && this.runesTenues().filter((x) => x === id).length === RUNES_PAR_FUSION - 1;
    const libre = this.baguette.suite.indexOf(null);
    if (libre >= 0) {
      const suite = [...this.baguette.suite];
      suite[libre] = id;
      this.majBaton(suite);
    } else {
      this.sacoche.push(id);
      if (annoncer && !fusionPossible) ctx.songeUi.annonce(`${runeDe(id)?.nom ?? 'Une rune'} t’attend dans ta sacoche : Tab pour ouvrir l’atelier.`);
    }
    if (annoncer && fusionPossible) ctx.songeUi.annonce(`Trois ${runeDe(id)!.nom} : ouvre l’atelier (Tab) pour les fondre !`);
  }

  /** Le bâton change pendant la nuit (atelier, rune, rang) : la lecture reprend au début, la Vigueur suit. */
  private majBaton(suite: (string | null)[]) {
    const avant = this.baguette.bonus.pv;
    this.baguette.majSuite(suite);
    const ecart = this.baguette.bonus.pv - avant;
    if (ecart) { this.pvMax = Math.max(10, this.pvMax + ecart); this.pv = Math.max(1, Math.min(this.pvMax, this.pv + Math.max(0, ecart))); }
    this.majHud(true);
  }

  /** L'atelier du bâton, pendant la nuit : le songe attend. On y range les runes de la sacoche. */
  private async ouvrirAtelier() {
    // La touche qui ferme une fenêtre ne doit pas la rouvrir aussitôt.
    if (this.enPause || this.fini || performance.now() - this.finModale < 300) return;
    this.enPause = true;
    orchestre.etouffer(true);
    const b = this.baguette;
    const res = await ctx.songeUi.atelier({
      stats: b.stats, suite: [...b.suite], sacoche: [...this.sacoche],
      bonusMana: (1 + (this.passifs.get('puits') ?? 0) * 0.2 + this.profil.mana / 100 + this.nuit.mana) * (this.descente ? this.bonusAb.mana : 1),
    });
    this.sacoche = res.sacoche;
    this.majBaton(res.suite);
    orchestre.etouffer(false);
    this.enPause = false;
    this.finModale = performance.now();
  }

  private async choisirNiveau() {
    this.enPause = true;
    this.bruit('niveau');
    orchestre.etouffer(true);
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
    orchestre.etouffer(false);
    this.enPause = false;
    this.majHud(true);
  }

  private appliquer(c: ChoixSonge) {
    if (c.type === 'passif') {
      this.passifs.set(c.id as PassifId, c.niveau);
      if (c.id === 'coeur') { this.pvMax += 20; this.pv += 20; }
    } else if (c.type === 'rune') {
      this.recevoirRune(c.id!);
    } else if (c.type === 'baton') {
      if (c.id === 'mana') this.nuit.mana += 0.2;
      else if (c.id === 'cadence') this.nuit.cadence += 0.08;
      else if (c.id === 'emplacement' && this.emplacementsPossibles() > 0) {
        this.emplacementsSonge++;
        const suite = [...this.baguette.suite, null];
        // Une rune de la sacoche prend la nouvelle case.
        if (this.sacoche.length) suite[suite.length - 1] = this.sacoche.shift()!;
        this.majBaton(suite);
      } else if (c.id === 'rang' && c.cible !== undefined) {
        const suite = [...this.baguette.suite];
        const id = suite[c.cible];
        if (id && rangRune(id) < RANG_MAX) { suite[c.cible] = idRang(baseRune(id), rangRune(id) + 1); this.majBaton(suite); }
      }
    } else if (c.type === 'soin') {
      this.pv = this.pvMax;
    } else {
      this.butin.poussiere_songe = (this.butin.poussiere_songe ?? 0) + 3;
    }
  }


  // ─── Pause, victoire, réveil ────────────────────────────────────────
  private async mettreEnPause() {
    if (this.enPause || this.fini || performance.now() - this.finModale < 300) return;
    this.enPause = true;
    orchestre.etouffer(true);
    const quitter = await ctx.songeUi.pause(
      this.prof ? `La profondeur ${this.prof.p} attend. Si tu te réveilles, tu remontes avec tout ce que tu as ramassé et tes Échos (ceux de cette profondeur à 30 %).` : undefined);
    this.enPause = false;
    if (!quitter) orchestre.etouffer(false);
    this.finModale = performance.now();
    if (quitter) void this.finir();
  }

  private gagner() {
    if (this.prof) { const b = this.boss; this.gardienVaincu(b?.s.x ?? this.joueur.x, b?.s.y ?? this.joueur.y); return; }
    if (this.victoire) return;
    this.victoire = true;
    this.vie.terminer();
    this.charge = null;
    for (const e of this.eclats) e.img.destroy();
    this.eclats = [];
    ctx.songeUi.annonce(`${OMBRE[this.songe.boss].nom} se dissipe… Le songe se rallume !`);
    this.bruit('victoire');
    orchestre.victoire();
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
    orchestre.etouffer(true);
    await ctx.songeUi.resultat(res, bilan);
    await ctx.ui.fondu();
    this.scene.start('Monde', { depuis: null });
  }

  private majHud(force = false) {
    ctx.songeUi.maj({
      pv: this.pv, pvMax: this.pvMax, niveau: this.niveau, xp: this.xp, xpBesoin: this.xpPourNiveau(this.niveau),
      temps: this.tms / 1000, ombres: this.ombresDissipees, butin: this.butin,
      sacoche: this.sacoche.length, fusions: fusionsPossibles(this.runesTenues()).length,
      passifs: [...this.passifs.entries()].map(([id, n]) => ({ id, niveau: n })),
      boss: this.boss && !this.boss.mort ? this.boss.pv / this.boss.pvMax : null,
      egide: this.egide > 0 ? this.tms >= this.egide : null,
      nomBoss: this.prof ? (this.prof.gardien ? OMBRE[this.prof.gardien].nom : 'La brèche') : OMBRE[this.songe.boss].nom, tempsBoss: this.vie?.bossAppele ?? this.songe.tempsBoss,
      profondeur: this.prof?.p, alterations: this.prof?.alterations.map((id) => ALTERATION[id].nom), breche: !!this.breche,
      baton: { suite: this.baguette.suite, index: this.baguette.index, mana: this.baguette.mana, manaMax: this.baguette.manaMax(), alerte: this.baguette.alerte, sang: !!this.baguette.stats.sang },
      veille: this.veille, vitesse: this.accelere,
    }, force);
  }
}
