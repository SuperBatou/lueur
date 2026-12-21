// La salle de vente de la Boutique de Port-Fanal (v1.6) : Moonlighter croisé avec Backpack Hero.
// On garnit les étals depuis la réserve (panneau : src/ui/ville-ui.ts), on ouvre au comptoir, et la journée se joue ici.
// Les clients entrent, regardent un étal, réagissent au prix (une bulle, et le carnet retient), achètent ou non, puis
// paient au comptoir : mieux vaut s'y tenir (pourboire). L'étal vidé se regarnit tout seul depuis la réserve, d'autant plus
// vite que le colis y est rangé près de la porte. Et un chapardeur file parfois avec un colis : touche-le avant la porte !
// Moteur sans Phaser : src/jeu/boutique.ts ; réglages : src/data/boutique.ts ; mobilier : tools/ville.py (salle_boutique).
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { entrees } from '../entrees.ts';
import { CLIENT, JOURNEE, REACTIONS, type DefClient, type Reaction, type TypeClient } from '../data/boutique.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { SALLE_BOUTIQUE, type NomSalle } from '../data/ville-planche.ts';
import type { AnalyseReserve, Boutique as MoteurBoutique } from '../jeu/boutique.ts';
import type { BilanJournee } from '../jeu/ville.ts';
import { bruitages } from '../son/sfx.ts';
import type { Carte } from './carte.ts';
import { BULLE, TUILE, suivreZoom, type Interactif } from './commun.ts';
import { dessinerInterieur } from './interieur.ts';

const VITESSE = 82;
/** La salle, murs et plafond compris (en tuiles) : parquet de x = 1 à 18 et de y = 3 à 12, porte en bas au milieu. */
const L = 20, H = 14;
const PORTE = { tx: 10, ty: 13 };
/** Les étals (tuile de la caisse présentoir) : deux rangées de quatre ; le client se tient sur la tuile du dessous. */
const ETALS: readonly [number, number][] = [[3, 7], [6, 7], [9, 7], [12, 7], [3, 10], [6, 10], [9, 10], [12, 10]];
/** Le comptoir (3 tuiles), la file des clients qui paient (la première case est devant la caisse) et la place du marchand. */
const COMPTOIR = { tx: 14, ty: 5, l: 3 };
const FILE: readonly [number, number][] = [[15, 6], [15, 7], [15, 8], [15, 9], [15, 10], [15, 11], [16, 11], [17, 11], [17, 10], [17, 9]];
const MARCHAND = { x: 15.5 * TUILE, y: 4.4 * TUILE };
/** Le mobilier : [planche, tuile gauche, tuile du bas, tuiles de large]. La réserve est la grande armoire du fond. */
const RESERVE: [NomSalle, number, number, number] = ['reserve', 2, 3, 2];
const DECOR: readonly [NomSalle, number, number, number][] = [
  ['plante1', 1, 3, 1], ['etagere_fioles', 5, 3, 2], ['horloge', 8, 3, 1], ['etagere_vaisselle', 10, 3, 2], ['plante4', 13, 3, 1],
  ['tiroirs', 16, 3, 2], ['tonneau', 18, 7, 1], ['tonneau_eau', 18, 8, 1], ['plante2', 1, 12, 1], ['plante3', 18, 12, 1],
];
/** Les passants de la ville (src/monde/ville.ts) qui jouent chaque sorte de client. */
const PERSOS: Record<TypeClient, number[]> = {
  badaud: [0, 2, 5, 12], chineur: [1, 6, 7], artisan: [11, 5], bourgeois: [10, 7], collectionneur: [8, 3], marin: [12, 0], voleur: [4],
};
const BULLE_REACTION: Record<Reaction, number> = { ravi: BULLE.coeur, content: BULLE.etoiles, hesitant: BULLE.points, fache: BULLE.exclamationRouge };
const COULEUR_REACTION: Record<Reaction, string> = { ravi: '#ffd1e8', content: '#fff4d6', hesitant: '#ffe08a', fache: '#ff9a8a' };
const VITESSE_CLIENT = 34;
const VITESSE_FUITE = 58;
const STYLE_PETIT = { fontFamily: '"Pixelify Sans"', fontSize: '6px', color: '#fff4d6', stroke: '#3a2a3a', strokeThickness: 2, resolution: 8 };

type Sens = 'bas' | 'droite' | 'gauche' | 'haut';
type Point = { x: number; y: number };
interface ClientSalle {
  def: DefClient;
  perso: number;
  s: Phaser.GameObjects.Sprite;
  etat: 'entre' | 'regarde' | 'flane' | 'va_payer' | 'attend' | 'sort' | 'fuit';
  chemin: Point[];
  sens: Sens;
  etal: number;
  regards: number;
  minuterie: number;
  uid: number | null;
  id: string | null;
  prix: number;
  reaction: Reaction | null;
  porte: Phaser.GameObjects.Image | null;
  bulle: Phaser.GameObjects.Image | null;
  vitesse: number;
}
interface EtalSalle {
  caisse: Phaser.GameObjects.Image;
  icone: Phaser.GameObjects.Image;
  prix: Phaser.GameObjects.Text;
  barre: Phaser.GameObjects.Rectangle;
  fond: Phaser.GameObjects.Rectangle;
  regarnir: { uid: number; reste: number; total: number } | null;
}

const centre = (tx: number, ty: number): Point => ({ x: tx * TUILE + 8, y: ty * TUILE + 12 });
const auHasard = <T>(t: readonly T[]) => t[Math.floor(Math.random() * t.length)];

/** Le cadre d'un meuble de la salle dans la planche ville/boutique.png (ajouté à la demande). */
function cadreSalle(scene: Phaser.Scene, nom: NomSalle): string {
  const tex = scene.textures.get('ville_boutique');
  const cle = `s:${nom}`;
  if (!tex.has(cle)) { const [x, y, l, h] = SALLE_BOUTIQUE[nom]; tex.add(cle, 0, x, y, l, h); }
  return cle;
}

/** Le plan de la salle, au format des cartes (pour dessinerInterieur). */
function carteSalle(): Carte & { porte: { tx: number; ty: number } } {
  const terre = new Uint8Array(L * H), tuiles = new Int16Array(L * H).fill(-1);
  for (let y = 3; y < H - 1; y++) for (let x = 1; x < L - 1; x++) { terre[y * L + x] = 1; tuiles[y * L + x] = 0; }
  terre[PORTE.ty * L + PORTE.tx] = 1;
  return {
    l: L, h: H, terre, tuiles, objets: [], portails: [], chantiers: [], creatures: [], esprit: null, decors: [], clairieres: [], maisons: [],
    depart: { tx: PORTE.tx, ty: PORTE.ty - 1 }, porte: { ...PORTE },
  };
}

/** Une aide, la première fois qu'on entre (jusqu'à la première journée). */
let aideVue = false;

export class Boutique extends Phaser.Scene {
  private joueur!: Phaser.Physics.Arcade.Sprite;
  private dir: Sens = 'haut';
  private touches!: Record<string, Phaser.Input.Keyboard.Key>;
  private actionDemandee = false;
  private interactifs: Interactif[] = [];
  private cible: Interactif | null = null;
  private libre = new Uint8Array(L * H);
  private etals: EtalSalle[] = [];
  private clients: ClientSalle[] = [];
  private file: ClientSalle[] = [];
  private centree: boolean | null = null;
  private prochainPas = 0;
  private enseigne!: Phaser.GameObjects.Text;
  // La journée de vente.
  private ouverte = false;
  private t = 0;
  private duree: number = JOURNEE.duree;
  private arrivees: number[] = [];
  private bilan: BilanJournee = Boutique.bilanVide();
  private reactions: Record<Reaction, number> = { ravi: 0, content: 0, hesitant: 0, fache: 0 };
  private confirmerFermeture = 0;
  private avisPorte = 0;
  private avisVide = false;
  private sortie = false;
  private analyseCache: AnalyseReserve | null = null;

  constructor() { super('Boutique'); }

  private static bilanVide(): BilanJournee {
    return { ventes: 0, recette: 0, pourboires: 0, voleurs: 0, attrapes: 0, clients: 0, meilleure: null };
  }

  init() {
    this.interactifs = []; this.etals = []; this.clients = []; this.file = []; this.cible = null;
    this.ouverte = false; this.t = 0; this.arrivees = []; this.bilan = Boutique.bilanVide();
    this.reactions = { ravi: 0, content: 0, hesitant: 0, fache: 0 };
    this.centree = null; this.sortie = false; this.analyseCache = null; this.confirmerFermeture = 0; this.dir = 'haut';
  }

  private get b(): MoteurBoutique { return ctx.jeu.ville.boutique(); }
  private analyse(): AnalyseReserve { return (this.analyseCache ??= this.b.analyser()); }

  create() {
    const jeu = ctx.jeu;
    jeu.ville.preparerBoutique();
    const carte = carteSalle();
    const bord = dessinerInterieur(this, carte, 'mur_brique', 'sol_chene');
    for (let k = 0; k < L * H; k++) this.libre[k] = carte.terre[k];
    const corps = this.physics.add.staticGroup();
    const meuble = (nom: NomSalle, tx: number, ty: number, l: number) => {
      const x = (tx + l / 2) * TUILE, bas = (ty + 1) * TUILE;
      const img = this.add.image(x, bas, 'ville_boutique', cadreSalle(this, nom)).setOrigin(0.5, 1).setDepth(bas);
      corps.add(this.add.zone(x, bas - 7, l * TUILE - 2, 12));
      for (let k = 0; k < l; k++) this.libre[ty * L + tx + k] = 0;
      return img;
    };
    // Le tapis de l'entrée, le décor, l'armoire de la réserve et le comptoir (une pile de sous dessus).
    this.add.image(PORTE.tx * TUILE + 8, PORTE.ty * TUILE - 2, 'ville_boutique', cadreSalle(this, 'tapis')).setOrigin(0.5, 1).setDepth(-5);
    for (const [nom, tx, ty, l] of DECOR) meuble(nom, tx, ty, l);
    const [rn, rx, ry, rl] = RESERVE;
    const armoire = meuble(rn, rx, ry, rl);
    this.add.text(armoire.x, armoire.y - armoire.height - 1, 'Réserve', STYLE_PETIT).setOrigin(0.5, 1).setDepth(99990);
    meuble('comptoir', COMPTOIR.tx, COMPTOIR.ty, COMPTOIR.l);
    this.add.image(COMPTOIR.tx * TUILE + 9, (COMPTOIR.ty + 1) * TUILE - 13, 'icone:sou').setScale(0.38).setDepth((COMPTOIR.ty + 1) * TUILE + 1);
    this.enseigne = this.add.text(PORTE.tx * TUILE + 8, PORTE.ty * TUILE + 9, '', { ...STYLE_PETIT, fontSize: '7px' }).setOrigin(0.5).setDepth(5001);
    this.creerEtals(corps);

    // Le marchand : le héros, entré par la porte.
    const p = centre(PORTE.tx, PORTE.ty - 1);
    this.joueur = this.physics.add.sprite(p.x, p.y - 4, 'joueur', 0);
    this.joueur.setOrigin(0.5, 0.65);
    (this.joueur.body as Phaser.Physics.Arcade.Body).setSize(9, 5).setOffset(19.5, 29);
    this.joueur.play('repos_haut');
    this.physics.add.collider(this.joueur, bord);
    this.physics.add.collider(this.joueur, corps);
    this.physics.world.setBounds(0, 0, L * TUILE, H * TUILE + 16);

    // Les interactifs : la réserve, les étals, le comptoir.
    this.interactifs.push({
      x: armoire.x, y: armoire.y + 4, rayon: 20,
      libelle: () => 'E : La réserve (ranger tes colis, la forme compte)',
      agir: () => { ctx.son('creak1', 0.5); ctx.ui.ouvrirVille('boutique', { onglet: 'reserve' }); },
    });
    this.etals.forEach((_, k) => {
      const [tx, ty] = ETALS[k];
      this.interactifs.push({ x: tx * TUILE + 8, y: (ty + 1) * TUILE + 2, rayon: 14, libelle: () => this.libelleEtal(k), agir: () => ctx.ui.ouvrirVille('boutique', { onglet: 'etals', etal: k }) });
    });
    this.interactifs.push({
      x: (COMPTOIR.tx + COMPTOIR.l / 2) * TUILE, y: (COMPTOIR.ty + 0.5) * TUILE, rayon: 26,
      libelle: () => this.libelleComptoir(),
      agir: () => this.agirComptoir(),
    });

    // Caméra : toute la salle à l'écran quand elle y tient, sinon elle suit le marchand.
    this.cameras.main.setBackgroundColor('#1b1522');
    suivreZoom(this, () => Math.max(2, Math.floor(Math.min(this.scale.width / 420, this.scale.height / 260))));
    this.cadrer();

    // Clavier, manette, tactile.
    const k = this.input.keyboard!;
    this.touches = k.addKeys('Z,Q,S,D,W,A,UP,DOWN,LEFT,RIGHT,E,SPACE', false) as Record<string, Phaser.Input.Keyboard.Key>;
    const demander = () => { this.actionDemandee = true; };
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'E', demander);
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'SPACE', demander);
    const retirer = [
      entrees.definir([
        { action: 'agir', manette: ['A', 'X'], tactile: { libelle: 'Agir', principal: true } },
        { action: 'menu', manette: ['START'], tactile: { libelle: 'Menu', icone: '☰', haut: true } },
      ]),
      entrees.sur('agir', demander), entrees.sur('menu', () => ctx.ui.menu()),
      // La réserve ou les étals ont changé (panneau) : on refait l'analyse et on redessine les étals.
      jeu.bus.on('change', () => { this.analyseCache = null; this.majEtals(); }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      retirer.forEach((f) => f());
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'E', demander);
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'SPACE', demander);
      // Une journée interrompue (page fermée, scène quittée) : on garde ce qui a été vendu, les colis tenus reviennent à la réserve.
      if (this.ouverte) { this.ouverte = false; jeu.ville.cloturerJournee(this.bilan); }
      this.b.enMain.clear();
      ctx.ui.bandeau(null);
      ctx.ui.invite(null);
    });

    this.majEtals();
    this.majBandeau();
    bruitages.jouer('clochette');
    ctx.ui.apparition();
    if (!aideVue && jeu.etat.boutique.stats.journees === 0) {
      aideVue = true;
      this.time.delayedCall(500, () => ctx.ui.dialogue('Hortense', 'Voilà ta boutique ! À gauche, l’armoire de la réserve : range-y tes colis, la forme compte et le rangement aussi. Au milieu, les étals : un colis et un prix sur chacun. Puis ouvre au comptoir, à droite, et restes-y : on paie mieux un marchand qui est là. Et garde un œil sur la porte…', 'hortense'));
    }
  }

  // ─── Les étals ──────────────────────────────────────────────────────
  private creerEtals(corps: Phaser.Physics.Arcade.StaticGroup) {
    const n = this.b.etat.etals.length;
    for (let k = 0; k < n && k < ETALS.length; k++) {
      const [tx, ty] = ETALS[k];
      const x = tx * TUILE + 8, bas = (ty + 1) * TUILE;
      const caisse = this.add.image(x, bas, 'ville_boutique', cadreSalle(this, k % 2 ? 'etal_bleu' : 'etal_rouge')).setOrigin(0.5, 1).setDepth(bas);
      corps.add(this.add.zone(x, bas - 6, 14, 10));
      this.libre[ty * L + tx] = 0;
      const icone = this.add.image(x, bas - 15, 'icone:sou').setScale(0.45).setDepth(bas + 1).setVisible(false);
      this.tweens.add({ targets: icone, y: bas - 16, duration: 1100 + k * 70, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const prix = this.add.text(x, bas - 23, '', { ...STYLE_PETIT, color: '#ffe08a' }).setOrigin(0.5, 1).setDepth(99990);
      const fond = this.add.rectangle(x, bas - 17, 14, 3, 0x2b2346).setDepth(bas + 1).setVisible(false);
      const barre = this.add.rectangle(x - 7, bas - 17, 0, 3, 0x9be37a).setOrigin(0, 0.5).setDepth(bas + 2).setVisible(false);
      this.etals.push({ caisse, icone, prix, barre, fond, regarnir: null });
    }
  }

  private colisEtal(k: number) {
    const uid = this.b.etat.etals[k];
    return uid != null ? this.b.etat.colis.find((c) => c.uid === uid) ?? null : null;
  }

  private majEtals() { this.etals.forEach((_, k) => this.majEtal(k)); }

  private majEtal(k: number) {
    const e = this.etals[k];
    if (!e) return;
    const c = this.colisEtal(k);
    if (c && e.regarnir) e.regarnir = null; // garni à la main pendant qu'on allait chercher
    e.icone.setVisible(!!c);
    if (c) e.icone.setTexture(`icone:${c.id}`);
    e.prix.setText(c ? `${this.b.prixDe(c.id) * c.n} s` : '');
    e.fond.setVisible(!c && !!e.regarnir);
    e.barre.setVisible(!c && !!e.regarnir);
  }

  /** L'étal s'est vidé : on va chercher dans la réserve le prochain colis de la même matière. */
  private regarnir(k: number, id: string) {
    const e = this.etals[k];
    const promis = new Set(this.etals.map((x) => x.regarnir?.uid).filter((u): u is number => u != null));
    const a = this.analyse();
    const c = this.b.prochainColis(id, a, promis);
    if (!c) { e.regarnir = null; this.majEtal(k); return; }
    const temps = a.colis.get(c.uid)?.temps ?? 3;
    e.regarnir = { uid: c.uid, reste: temps, total: temps };
    this.majEtal(k);
  }

  private majRegarnis(dt: number) {
    this.etals.forEach((e, k) => {
      const r = e.regarnir;
      if (!r) return;
      r.reste -= dt;
      e.barre.width = 14 * Math.min(1, 1 - r.reste / r.total);
      if (r.reste > 0) return;
      e.regarnir = null;
      const b = this.b;
      if (this.colisEtal(k) == null && b.montrer(k, r.uid)) {
        ctx.son('dropLeather', 0.35);
        this.bouffee(e.caisse.x, e.caisse.y - 14);
        ctx.jeu.marquer();
      }
      this.majEtal(k);
    });
  }

  private libelleEtal(k: number) {
    const c = this.colisEtal(k);
    if (c) return `E : Étal ${k + 1} : ${c.n} × ${RESSOURCE[c.id]?.nom ?? c.id}, ${this.b.prixDe(c.id)} sous l’unité (changer)`;
    const r = this.etals[k].regarnir;
    if (r) return `Étal ${k + 1} : on va chercher ${RESSOURCE[this.b.etat.colis.find((x) => x.uid === r.uid)?.id ?? '']?.nom.toLowerCase() ?? 'un colis'} dans la réserve…`;
    return `E : Garnir l’étal ${k + 1}`;
  }

  // ─── Le comptoir et la journée ──────────────────────────────────────
  private libelleComptoir() {
    if (this.ouverte) {
      if (this.t >= this.duree) return 'On sert les derniers clients…';
      if (this.time.now < this.confirmerFermeture) return 'E : Oui, fermer la boutique plus tôt';
      return this.auComptoir() ? 'Au comptoir : les clients paient ici, avec un pourboire · E : fermer plus tôt' : 'E : Fermer la boutique plus tôt';
    }
    const garnis = this.b.etat.etals.filter((u) => u != null).length;
    if (!garnis) return 'Garnis d’abord un étal (E devant un étal, ou la réserve)';
    return `E : Ouvrir la boutique (environ ${ctx.jeu.ville.clientsJournee()} clients)`;
  }

  private agirComptoir() {
    if (this.ouverte) {
      if (this.t >= this.duree) return;
      if (this.time.now < this.confirmerFermeture) { this.fermerPlusTot(); return; }
      this.confirmerFermeture = this.time.now + 3000;
      ctx.son('bip_1', 0.3);
      return;
    }
    if (!this.b.etat.etals.some((u) => u != null)) {
      ctx.son('boo_1', 0.3);
      ctx.ui.message('Pose d’abord un colis sur un étal : approche-toi d’un étal et appuie sur E.');
      return;
    }
    this.ouvrir();
  }

  private ouvrir() {
    const v = ctx.jeu.ville;
    this.analyseCache = null;
    this.ouverte = true;
    this.t = 0;
    this.duree = v.dureeJournee();
    this.bilan = Boutique.bilanVide();
    this.reactions = { ravi: 0, content: 0, hesitant: 0, fache: 0 };
    this.avisVide = false;
    // Les arrivées s'étalent sur les 85 premiers centièmes de la journée.
    const n = v.clientsJournee();
    const fenetre = this.duree * 0.85 - 2;
    this.arrivees = Array.from({ length: n }, (_, k) => 2 + (k + 0.15 + Math.random() * 0.7) * fenetre / n);
    bruitages.jouer('clochette');
    ctx.son('metalLatch', 0.5);
    ctx.ui.message(`La boutique ouvre ! Environ ${n} clients aujourd’hui. Reste au comptoir pour encaisser.`);
    this.majBandeau();
  }

  /** Plus personne n'entre ; ceux qui sont là finissent leurs achats. */
  private fermerPlusTot() {
    this.t = Math.max(this.t, this.duree);
    this.arrivees = [];
    for (const c of this.clients) if (c.etat === 'entre' || c.etat === 'regarde' || c.etat === 'flane') this.partir(c);
    ctx.son('metalLatch', 0.5);
    this.majBandeau();
  }

  private finirJournee() {
    this.ouverte = false;
    const v = ctx.jeu.ville;
    v.cloturerJournee(this.bilan);
    const b = this.bilan;
    const total = b.recette + b.pourboires;
    const vues = this.reactions.ravi + this.reactions.content + this.reactions.hesitant + this.reactions.fache;
    let conseil: string;
    if (!b.ventes) conseil = vues && this.reactions.fache >= vues / 2 ? 'Que des grimaces : tes prix font peur. Baisse-les, et regarde bien les têtes.' : 'Pas une vente… Garnis tous tes étals, et range ta réserve : un bel ordre attire du monde.';
    else if (vues && this.reactions.ravi > vues / 2) conseil = 'Ils repartaient tous ravis : tu brades ! Monte un peu tes prix, ton carnet t’aidera.';
    else if (vues && this.reactions.fache + this.reactions.hesitant > vues / 2) conseil = 'Beaucoup d’hésitations : un rien moins cher, et tu vendrais davantage.';
    else conseil = 'Belle journée, de beaux prix. La Gazette annonce chaque matin ce qui est à la mode.';
    if (b.voleurs) conseil += ' Et garde un œil sur la porte : une réserve en désordre attire les chapardeurs.';
    const meilleure = b.meilleure ? ` Meilleure vente : ${RESSOURCE[b.meilleure.id]?.nom ?? b.meilleure.id} (${b.meilleure.total} sous).` : '';
    const voleurs = b.voleurs ? ` ${b.voleurs} chapardeur${b.voleurs > 1 ? 's' : ''} t’${b.voleurs > 1 ? 'ont' : 'a'} filé entre les doigts.` : '';
    const attrapes = b.attrapes ? ` ${b.attrapes} attrapé${b.attrapes > 1 ? 's' : ''} !` : '';
    ctx.ui.dialogue('La journée est finie',
      `${b.ventes} colis vendu${b.ventes > 1 ? 's' : ''} sur ${b.clients} client${b.clients > 1 ? 's' : ''} : ${b.recette} sous, et ${b.pourboires} de pourboires (${total} en tout).${meilleure}${voleurs}${attrapes} ${conseil}`,
      'hortense');
    bruitages.jouer('clochette');
    this.majBandeau();
  }

  private majBandeau() {
    if (!this.ouverte) {
      this.enseigne.setText('FERMÉ').setColor('#ff9a8a');
      ctx.ui.bandeau('Boutique fermée · garnis tes étals, puis ouvre au comptoir');
      return;
    }
    this.enseigne.setText('OUVERT').setColor('#9be37a');
    const s = Math.max(0, Math.ceil(this.duree - this.t));
    const gains = `${this.bilan.ventes} vente${this.bilan.ventes > 1 ? 's' : ''} · ${this.bilan.recette + this.bilan.pourboires} sous`;
    ctx.ui.bandeau(this.t >= this.duree ? `Fermeture : on sert les derniers clients · ${gains}` : `Boutique ouverte · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ${gains}`);
  }

  private auComptoir() { return Phaser.Math.Distance.Between(this.joueur.x, this.joueur.y, MARCHAND.x, MARCHAND.y) < 22; }

  // ─── Les clients ────────────────────────────────────────────────────
  private faireEntrer() {
    const b = this.b;
    let def = b.tirerClient(this.analyse(), Math.random);
    if (def.type === 'voleur' && ctx.jeu.ville.voleursBannis()) def = CLIENT.badaud;
    const perso = auHasard(PERSOS[def.type]);
    const p = centre(PORTE.tx, PORTE.ty);
    const s = this.add.sprite(p.x, p.y, 'ville_passants', 0).setOrigin(0.5, 1).setDepth(p.y).play(`passant${perso}_haut`);
    const c: ClientSalle = {
      def, perso, s, etat: 'entre', chemin: [], sens: 'haut', etal: -1, regards: 0, minuterie: 0,
      uid: null, id: null, prix: 0, reaction: null, porte: null, bulle: null, vitesse: VITESSE_CLIENT * (0.9 + Math.random() * 0.25),
    };
    this.clients.push(c);
    this.bilan.clients++;
    bruitages.jouer('clochette');
    if (!this.allerVersUnEtal(c)) this.flaner(c);
  }

  /** Le client choisit un étal garni (plutôt un que personne ne regarde) et s'y rend. */
  private allerVersUnEtal(c: ClientSalle, sauf = -1): boolean {
    const regardes = new Set(this.clients.filter((x) => x !== c && (x.etat === 'entre' || x.etat === 'regarde')).map((x) => x.etal));
    let k: number | null = null;
    for (let essai = 0; essai < 4; essai++) {
      const e = this.b.choisirEtal(c.def, Math.random);
      if (e == null) break;
      if (e === sauf) continue;
      k = e;
      if (!regardes.has(e)) break;
    }
    if (k == null) return false;
    const [tx, ty] = ETALS[k];
    c.etal = k;
    c.regards++;
    c.etat = 'entre';
    c.chemin = this.chemin(c.s, tx, ty + 1);
    return true;
  }

  /** Rien pour lui (un collectionneur sans merveilles) : il fait un petit tour et repart. */
  private flaner(c: ClientSalle) {
    c.etat = 'flane';
    c.etal = -1;
    const tx = 4 + Math.floor(Math.random() * 9), ty = Math.random() < 0.5 ? 8 : 11;
    c.chemin = this.chemin(c.s, tx, ty);
  }

  private partir(c: ClientSalle, bulle?: number) {
    if (bulle != null) this.bulle(c, bulle);
    this.lacher(c);
    c.etat = 'sort';
    this.file = this.file.filter((x) => x !== c);
    c.chemin = [...this.chemin(c.s, PORTE.tx, PORTE.ty), { x: PORTE.tx * TUILE + 8, y: (PORTE.ty + 1) * TUILE + 10 }];
  }

  /** Le colis qu'il tenait sans l'avoir payé retourne à la réserve. */
  private lacher(c: ClientSalle) {
    if (c.uid != null) this.b.enMain.delete(c.uid);
    c.uid = null;
    c.porte?.destroy();
    c.porte = null;
  }

  private retirerClient(c: ClientSalle) {
    this.lacher(c);
    c.bulle?.destroy();
    c.s.destroy();
    this.clients = this.clients.filter((x) => x !== c);
    this.file = this.file.filter((x) => x !== c);
  }

  private majClient(c: ClientSalle, dt: number) {
    if (c.bulle) c.bulle.setPosition(c.s.x, c.s.y - 16);
    if (c.porte) c.porte.setPosition(c.s.x, c.s.y - 19).setDepth(c.s.depth + 1);
    switch (c.etat) {
      case 'entre':
        if (this.avancer(c, dt)) { c.etat = 'regarde'; c.minuterie = 1.1 + Math.random() * 1.1; this.tourner(c, 'haut'); this.bulle(c, BULLE.points); }
        return;
      case 'regarde':
        c.minuterie -= dt;
        if (c.minuterie <= 0) this.decider(c);
        return;
      case 'flane':
        if (this.avancer(c, dt)) { this.partir(c, BULLE.points); this.texte(c.s.x, c.s.y - 22, 'Rien pour moi…', '#fff4d6'); }
        return;
      case 'va_payer':
        if (this.avancer(c, dt)) { c.etat = 'attend'; c.minuterie = 0; this.tourner(c, 'haut'); }
        return;
      case 'attend': {
        if (this.file[0] !== c || c.chemin.length) { this.avancer(c, dt); return; }
        c.minuterie += dt;
        const servi = this.auComptoir() ? c.minuterie >= 0.5 : c.minuterie >= JOURNEE.attenteComptoir;
        if (servi) this.payer(c);
        return;
      }
      case 'sort':
        if (this.avancer(c, dt)) this.retirerClient(c);
        return;
      case 'fuit': {
        if (Phaser.Math.Distance.Between(this.joueur.x, this.joueur.y + 3, c.s.x, c.s.y - 3) < 12) { this.attraper(c); return; }
        if (c.minuterie > 0) { c.minuterie -= dt; return; }
        if (this.avancer(c, dt)) this.semer(c);
      }
    }
  }

  /** Devant l'étal : le prix lui plaît-il ? */
  private decider(c: ClientSalle) {
    const b = this.b;
    const colis = this.colisEtal(c.etal);
    if (!colis) {
      // L'étal s'est vidé pendant qu'il regardait.
      if (c.regards < 3 && this.allerVersUnEtal(c, c.etal)) return;
      this.partir(c, BULLE.points);
      return;
    }
    if (c.def.type === 'voleur') { this.chaparder(c, colis.uid, colis.id); return; }
    const a = this.analyse();
    const prix = b.prixDe(colis.id);
    const tolere: DefClient = { ...c.def, tolerance: c.def.tolerance * ctx.jeu.ville.toleranceBoutique() };
    const reaction = b.reaction(colis, prix, tolere, a);
    const r = REACTIONS.find((x) => x.reaction === reaction)!;
    // Le carnet retient ce qu'en penserait un client ordinaire de ta boutique (reliques comprises).
    b.noter(colis, prix, reaction, c.def, a);
    const achete = Math.random() < r.achat;
    b.apresReaction(colis.id, reaction, achete);
    this.reactions[reaction]++;
    c.reaction = reaction;
    this.bulle(c, BULLE_REACTION[reaction]);
    this.texte(c.s.x, c.s.y - 24, r.nom, COULEUR_REACTION[reaction]);
    if (reaction === 'ravi') ctx.son('bing_1', 0.3);
    if (reaction === 'fache') ctx.son('boo_1', 0.25);
    ctx.jeu.marquer();
    if (!achete) {
      if (c.regards < 2 && Math.random() < 0.4 && this.allerVersUnEtal(c, c.etal)) return;
      this.partir(c);
      return;
    }
    // Il prend le colis : l'étal se vide (et se regarnit depuis la réserve), il file payer.
    const k = c.etal;
    b.montrer(k, null);
    b.enMain.add(colis.uid);
    c.uid = colis.uid; c.id = colis.id; c.prix = prix;
    c.porte = this.add.image(c.s.x, c.s.y - 19, `icone:${colis.id}`).setScale(0.38).setDepth(c.s.depth + 1);
    this.regarnir(k, colis.id);
    this.majEtal(k);
    c.etat = 'va_payer';
    this.file.push(c);
    this.placerFile();
  }

  /** Chacun à sa place dans la file du comptoir (elle avance quand le premier a payé). */
  private placerFile() {
    this.file.forEach((c, k) => {
      const [tx, ty] = FILE[Math.min(k, FILE.length - 1)];
      const but = centre(tx, ty);
      const fin = c.chemin[c.chemin.length - 1] ?? { x: c.s.x, y: c.s.y };
      if (Math.abs(fin.x - but.x) > 1 || Math.abs(fin.y - but.y) > 1) c.chemin = this.chemin(c.s, tx, ty);
    });
  }

  private payer(c: ClientSalle) {
    const v = ctx.jeu.ville;
    const uid = c.uid;
    c.porte?.destroy();
    c.porte = null;
    c.uid = null;
    const vente = uid != null ? this.b.vendreColis(uid, c.prix) : null;
    this.file = this.file.filter((x) => x !== c);
    if (!vente) {
      // Le colis n'est plus là (rendu au sac pendant la journée) : il repart les mains vides.
      if (uid != null) this.b.enMain.delete(uid);
      this.texte(c.s.x, c.s.y - 24, 'Il n’est plus là ?', '#ffe08a');
      this.partir(c, BULLE.points);
      this.placerFile();
      return;
    }
    const auComptoir = this.auComptoir();
    let pourboire = 0;
    if (c.reaction === 'ravi' && Math.random() < c.def.pourboire) pourboire += Math.max(1, Math.round(vente.total * 0.1));
    if (auComptoir) pourboire += Math.round(vente.total * JOURNEE.bonusComptoir);
    v.encaisser(vente.total, pourboire);
    const b = this.bilan;
    b.ventes++;
    b.recette += vente.total;
    b.pourboires += pourboire;
    if (!b.meilleure || vente.total > b.meilleure.total) b.meilleure = { id: vente.id, total: vente.total };
    bruitages.jouer('caisse');
    ctx.son('handleCoins', 0.45);
    this.texte(MARCHAND.x, MARCHAND.y + 6, `+${vente.total}${pourboire ? ` (+${pourboire})` : ''}`, '#ffe08a', 8);
    this.partir(c, pourboire ? BULLE.coeur : undefined);
    this.placerFile();
    this.majBandeau();
  }

  // ─── Le chapardeur ──────────────────────────────────────────────────
  private chaparder(c: ClientSalle, uid: number, id: string) {
    const b = this.b;
    const k = c.etal;
    b.montrer(k, null);
    b.enMain.add(uid);
    c.uid = uid; c.id = id;
    c.porte = this.add.image(c.s.x, c.s.y - 19, `icone:${id}`).setScale(0.38).setDepth(c.s.depth + 1);
    this.regarnir(k, id);
    this.majEtal(k);
    c.etat = 'fuit';
    c.minuterie = 0.7; // il jette un œil autour de lui avant de filer
    c.vitesse = VITESSE_FUITE;
    c.chemin = [...this.chemin(c.s, PORTE.tx, PORTE.ty), { x: PORTE.tx * TUILE + 8, y: (PORTE.ty + 1) * TUILE + 10 }];
    this.bulle(c, BULLE.exclamationRouge);
    this.texte(c.s.x, c.s.y - 24, 'Au voleur !', '#ff9a8a', 8);
    ctx.son('squick_1', 0.6);
    const lot = b.etat.colis.find((x) => x.uid === uid);
    ctx.ui.message(`Un chapardeur file avec ${lot ? `${lot.n} × ` : ''}${RESSOURCE[id]?.nom ?? id} : touche-le avant la porte !`);
  }

  private attraper(c: ClientSalle) {
    const uid = c.uid;
    const k = c.etal;
    this.lacher(c);
    // Le colis revient sur son étal s'il est resté vide, sinon dans la réserve.
    if (uid != null && this.colisEtal(k) == null && !this.etals[k]?.regarnir) this.b.montrer(k, uid);
    this.majEtal(k);
    this.bilan.attrapes++;
    this.texte(c.s.x, c.s.y - 24, 'Attrapé !', '#9be37a', 8);
    ctx.son('flute_1', 0.5);
    c.vitesse = VITESSE_FUITE * 1.3;
    this.partir(c, BULLE.exclamation);
    ctx.jeu.marquer();
  }

  /** Il a passé la porte : le colis est perdu. */
  private semer(c: ClientSalle) {
    const uid = c.uid;
    const lot = this.b.etat.colis.find((x) => x.uid === uid);
    c.uid = null;
    if (uid != null && lot && ctx.jeu.ville.perdreColis(uid)) {
      this.bilan.voleurs++;
      ctx.ui.message(`Le chapardeur s’est enfui avec ${lot.n} × ${RESSOURCE[lot.id]?.nom ?? lot.id}…`);
      ctx.son('boo_1', 0.4);
    }
    this.retirerClient(c);
  }

  // ─── Petits outils ──────────────────────────────────────────────────
  /** Le chemin le plus court (cases libres, 4 directions) jusqu'à une tuile ; rendu en points de passage. */
  private chemin(de: Point, tx: number, ty: number): Point[] {
    const depart = this.caseLibrePres(Math.floor(de.x / TUILE), Math.floor((de.y - 4) / TUILE));
    const but = ty * L + tx;
    const venu = new Int32Array(L * H).fill(-1);
    venu[depart] = depart;
    const file = [depart];
    for (let i = 0; i < file.length && venu[but] < 0; i++) {
      const u = file[i];
      const ux = u % L, uy = Math.floor(u / L);
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        const x = ux + dx, y = uy + dy;
        if (x < 0 || y < 0 || x >= L || y >= H) continue;
        const w = y * L + x;
        if (venu[w] >= 0 || (!this.libre[w] && w !== but)) continue;
        venu[w] = u;
        file.push(w);
      }
    }
    if (venu[but] < 0) return [centre(tx, ty)];
    const cases: number[] = [];
    for (let u = but; u !== depart; u = venu[u]) cases.push(u);
    cases.reverse();
    // On ne garde que les coins (et l'arrivée).
    const points: Point[] = [];
    cases.forEach((u, k) => {
      const suivant = cases[k + 1], precedent = k ? cases[k - 1] : depart;
      if (suivant == null || suivant - u !== u - precedent) points.push(centre(u % L, Math.floor(u / L)));
    });
    return points;
  }

  private caseLibrePres(tx: number, ty: number): number {
    const x = Phaser.Math.Clamp(tx, 0, L - 1), y = Phaser.Math.Clamp(ty, 0, H - 1);
    if (this.libre[y * L + x]) return y * L + x;
    for (let r = 1; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const a = x + dx, b = y + dy;
      if (a >= 0 && b >= 0 && a < L && b < H && this.libre[b * L + a]) return b * L + a;
    }
    return PORTE.ty * L + PORTE.tx;
  }

  /** Avance le long du chemin ; vrai une fois arrivé. */
  private avancer(c: ClientSalle, dt: number): boolean {
    const p = c.chemin[0];
    if (!p) { c.s.play(`passant${c.perso}_repos_${c.sens}`, true); return true; }
    const dx = p.x - c.s.x, dy = p.y - c.s.y, d = Math.hypot(dx, dy);
    const pas = c.vitesse * dt;
    if (d <= pas) {
      c.s.setPosition(p.x, p.y);
      c.chemin.shift();
      if (!c.chemin.length) { c.s.play(`passant${c.perso}_repos_${c.sens}`, true); c.s.setDepth(c.s.y); return true; }
      return false;
    }
    c.s.x += (dx / d) * pas;
    c.s.y += (dy / d) * pas;
    c.sens = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'gauche' : 'droite') : (dy < 0 ? 'haut' : 'bas');
    c.s.play(`passant${c.perso}_${c.sens}`, true);
    c.s.setDepth(c.s.y);
    return false;
  }

  private tourner(c: ClientSalle, sens: Sens) { c.sens = sens; c.s.play(`passant${c.perso}_repos_${sens}`, true); }

  /** Une bulle au-dessus du client (elle remplace la précédente et s'efface seule). */
  private bulle(c: ClientSalle, cadre: number) {
    c.bulle?.destroy();
    const b = this.add.image(c.s.x, c.s.y - 16, 'bulles', cadre).setOrigin(0.5, 1).setDepth(100001).setScale(0);
    c.bulle = b;
    this.tweens.add({ targets: b, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: b, alpha: 0, delay: 1500, duration: 300, onComplete: () => { if (c.bulle === b) c.bulle = null; b.destroy(); } });
  }

  private texte(x: number, y: number, mot: string, couleur: string, taille = 7) {
    const t = this.add.text(x, y, mot, { ...STYLE_PETIT, fontSize: `${taille}px`, color: couleur }).setOrigin(0.5, 1).setDepth(100002);
    this.tweens.add({ targets: t, y: y - 12, alpha: { from: 1, to: 0 }, delay: 500, duration: 900, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
  }

  /** Une bouffée d'étincelles (un étal regarni). */
  private bouffee(x: number, y: number) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const p = this.add.rectangle(x, y, 2, 2, 0xfff1a8).setDepth(100000);
      this.tweens.add({ targets: p, x: x + Math.cos(a) * 9, y: y + Math.sin(a) * 6 - 4, alpha: 0, duration: 450, onComplete: () => p.destroy() });
    }
  }

  /** Toute la salle à l'écran quand elle y tient ; sinon la vue suit le marchand. */
  private cadrer() {
    const cam = this.cameras.main;
    const tient = cam.width / cam.zoom >= L * TUILE && cam.height / cam.zoom >= H * TUILE;
    if (tient !== this.centree) {
      this.centree = tient;
      if (tient) { cam.stopFollow(); cam.removeBounds(); }
      else { cam.setBounds(-160, -120, L * TUILE + 320, H * TUILE + 240); cam.startFollow(this.joueur, true, 0.15, 0.15); }
    }
    if (tient) cam.centerOn(L * TUILE / 2, H * TUILE / 2);
  }

  private async sortir() {
    if (this.sortie) return;
    this.sortie = true;
    (this.joueur.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    bruitages.jouer('clochette');
    await ctx.ui.fondu();
    this.scene.start('Monde', { depuis: null });
  }

  // ─── Boucle ─────────────────────────────────────────────────────────
  update(temps: number, delta = 16.7) {
    const jeu = ctx.jeu;
    this.cadrer();
    const t = this.touches;
    const corps = this.joueur.body as Phaser.Physics.Arcade.Body;
    const bloque = ctx.ui.panneauOuvert() || this.sortie;
    let vx = 0, vy = 0;
    if (!bloque) {
      if (t.LEFT.isDown || t.Q.isDown || t.A.isDown) vx -= 1;
      if (t.RIGHT.isDown || t.D.isDown) vx += 1;
      if (t.UP.isDown || t.Z.isDown || t.W.isDown) vy -= 1;
      if (t.DOWN.isDown || t.S.isDown) vy += 1;
      const a = entrees.axe();
      vx += a.x; vy += a.y;
    }
    const vitesse = VITESSE * (1 + jeu.bonusRelique('vitesse')) * (1 + 0.015 * jeu.niveauAptitude('course'));
    const force = Math.min(1, Math.hypot(vx, vy) * 1.15);
    const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(vitesse * force);
    corps.setVelocity(v.x, v.y);
    if (vx || vy) {
      this.dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'gauche' : 'droite') : (vy < 0 ? 'haut' : 'bas');
      this.joueur.play(`marche_${this.dir}`, true);
      if (temps > this.prochainPas) { this.prochainPas = temps + 330; ctx.son(`footstep0${Math.floor(Math.random() * 4)}`, 0.18); }
    } else this.joueur.play(`repos_${this.dir}`, true);
    this.joueur.setDepth(this.joueur.y + 4);

    // La porte : on sort quand la boutique est fermée ; ouverte, on reste servir.
    if (!this.sortie && this.joueur.y > PORTE.ty * TUILE + 10) {
      if (this.ouverte) {
        this.joueur.y = PORTE.ty * TUILE + 2;
        corps.setVelocity(0, 0);
        if (temps > this.avisPorte) { this.avisPorte = temps + 3000; ctx.ui.message('La boutique est ouverte : finis la journée, ou ferme plus tôt au comptoir.'); }
      } else void this.sortir();
    }

    // La cible la plus proche, un peu devant le marchand.
    const avant = { bas: [0, 8], haut: [0, -8], gauche: [-8, 0], droite: [8, 0] }[this.dir];
    const px = this.joueur.x + avant[0], py = this.joueur.y + 3 + avant[1];
    let meilleur: Interactif | null = null, dMin = Infinity;
    for (const it of this.interactifs) {
      const d = Phaser.Math.Distance.Between(px, py, it.x, it.y);
      if (d < it.rayon && d < dMin) { dMin = d; meilleur = it; }
    }
    this.cible = meilleur;
    ctx.ui.invite(bloque ? null : meilleur?.libelle() ?? null);
    if (this.actionDemandee) {
      this.actionDemandee = false;
      if (!bloque && this.cible) this.cible.agir();
    }

    // La journée avance (pas pendant qu'un panneau ou un dialogue est ouvert).
    if (!this.ouverte || bloque) return;
    const dt = Math.min(delta, 100) / 1000;
    const avantT = Math.ceil(this.duree - this.t);
    this.t += dt;
    while (this.arrivees.length && this.arrivees[0] <= this.t && this.t < this.duree) { this.arrivees.shift(); this.faireEntrer(); }
    for (const c of [...this.clients]) this.majClient(c, dt);
    this.majRegarnis(dt);
    if (!this.avisVide && this.t < this.duree && this.b.etat.etals.every((u) => u == null) && this.etals.every((e) => !e.regarnir)) {
      this.avisVide = true;
      ctx.ui.message('Tes étals sont vides : regarnis-les depuis la réserve, ou ferme plus tôt au comptoir.');
    }
    if (Math.ceil(this.duree - this.t) !== avantT) this.majBandeau();
    if (this.t >= this.duree && !this.clients.length) this.finirJournee();
  }
}
