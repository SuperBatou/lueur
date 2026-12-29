import Phaser from 'phaser';
import { NIVEAU_ELAN, dureeRecharge } from '../data/talents.ts';
import { entrees } from '../entrees.ts';
import { glyphe } from '../ui/touches.ts';
import { SONGE, type SongeId } from '../data/songes.ts';
import { ctx } from '../contexte.ts';
import { LAC } from '../data/givre.ts';
import { creerPlaine, creerRivage, creerToundra, dessinerLac, dessinerSolRivage, gererMaree, neigeALEnvers, type Hote, type SolRivage } from './royaumes.ts';
import { CHANTIER } from '../data/chantiers.ts';
import { CREATURE, ROYAUME } from '../data/monde.ts';
import { PNJ, QUETE_SECONDAIRE } from '../data/pnj.ts';
import { PNJ_RUNIER } from '../data/runier.ts';
import { nomActivite, parlerActivite } from './activites.ts';
import { MEUBLE, PIERRE_DES_SONGES, plancheMeuble, songeDeLaPierre } from '../data/meubles.ts';
import { MOT_REUNION } from '../jeu/pierre.ts';
import { dessinerPortail, eveillerPierre, parerPierre } from './portes.ts';
import { RESSOURCE, RESSOURCES } from '../data/ressources.ts';
import { MOTS_FINALE, MOT_ETENDU } from '../data/astral.ts';
import type { MeublePose } from '../jeu/etat.ts';
import type { Gisement, RoyaumeId, SpriteDef } from '../data/types.ts';
import { genererCarte, type Carte, type ClairiereCarte, type ObjetCarte } from './carte.ts';
import { casesPonton, dessinerEtang, dessinerSolBourg } from './bourg.ts';
import { Amenagement, type Mobile } from './amenagement.ts';
import { carteInterieur, dessinerInterieur } from './interieur.ts';
import { NIVEAUX_MAISON } from '../data/maison.ts';
import { TRAVERSEE } from '../data/ville.ts';
import { orchestre } from '../son/musique.ts';
import { cadreVille, creerVille, dessinerSolVille, poserEnseignePx, type VilleVivante } from './ville.ts';
import { bloquerBatiment, nomVille, poserBatiment } from './planchers.ts';
import { agirObjet, basculerLampe, decorUtile, guetterCourrier, libelleCourrier, libelleObjet, majLampe, ouvrirCourrier, parerBanniere, seReposer } from './decors.ts';
import { agirMeubleSecret, animerMontage, caresser, celebrerSecrets, creerCachettes, creerCompagnes, fremir, parerMeuble, puiser } from './secrets.ts';
import { MOT_ANNONCE } from '../data/secrets.ts';
import { creerAteliers, type AteliersVivants } from './ateliers.ts';
import { PECHEUR, DIALOGUES_PECHEUR } from '../data/peche.ts';
import { texturePetales } from './pixels.ts';
import {
  BULLE, TUILE, ajouterCadre, bloqueParOutil, couperMusique, creerCoffre, ecouterNiveaux, envolerButin, envolerIcone, jouerMusique, libelleGisement, libellePassage, lueurDouce,
  bulleFugace, majBulleCreature, suivreZoom, nomCadre, refuserPassage, sceneDuRoyaume, textureHalo,
  type Interactif,
 animGeste } from './commun.ts';

const VITESSE = 82;


type Dir = 'bas' | 'haut' | 'gauche' | 'droite';

interface ObjetVivant {
  sprite: Phaser.GameObjects.Image;
  gisement: Gisement;
  cle: string;
  epuise: boolean;
  bx: number;
  by: number;
}

export class Monde extends Phaser.Scene {
  private carte!: Carte;
  private royaume!: RoyaumeId;
  private joueur!: Phaser.Physics.Arcade.Sprite;
  private dir: Dir = 'bas';
  private touches!: Record<string, Phaser.Input.Keyboard.Key>;
  private interactifs: Interactif[] = [];
  /** Où se tient chaque habitant sur cette carte (pour la flèche qui guide vers celui de la quête). */
  private positionsPnj = new Map<string, { x: number; y: number }>();
  private guide: Phaser.GameObjects.Graphics | null = null;
  private cible: Interactif | null = null;
  private objets: ObjetVivant[] = [];
  /** Rivage : gisements de l'estran (cachés à marée haute) et le sol de sable. */
  private surEstran: { sprite: Phaser.GameObjects.Image; it?: Interactif; alpha: () => number }[] = [];
  private solRivage: SolRivage | null = null;
  /** Toundra : la vitesse qu'on garde en glissant sur le lac gelé. */
  private elan = new Phaser.Math.Vector2();
  /** Effets des reliques (src/data/reliques.ts) : vitesse, glisse sur la glace, traces de pas, compagne. */
  private vitesse = VITESSE;
  private vitesseGlace = LAC.vitesse;
  private glisse = LAC.glisse;
  private traces: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private givre: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private prochaineTrace = 0;
  private perle: Phaser.GameObjects.Sprite | null = null;
  private occupe = false;
  private prochainCoup = 0;
  /** Élan (aptitude Course) : prochaine ruée possible, fin de la ruée en cours, direction. Pratique de la marche, en attente. */
  private ruee = { pret: 0, fin: 0, x: 0, y: 0 };
  private pasEnAttente = 0;
  private prochainPas = 0;
  private prochaineMemoire = 0;
  private actionDemandee = false;
  private depuis: RoyaumeId | null = null;
  private sortieMaison = false;
  private rangerDemande = false;
  /** Cases où l'on ne peut pas poser de meuble (bâtiments, portails, gisements, clairières…). */
  private occupees = new Set<number>();
  private meublesCorps!: Phaser.Physics.Arcade.StaticGroup;
  private meublesVivants = new Map<MeublePose, { objets: Phaser.GameObjects.GameObject[]; interactif: Interactif }>();
  /** Vrai dans ta maison : la pièce remplace l'île, les meubles posés sont ceux du dedans. */
  private interieur = false;
  private porte: { tx: number; ty: number } | null = null;
  private bordCalque: Phaser.Tilemaps.TilemapLayer | null = null;
  private placement: {
    id: string; fantome: Phaser.GameObjects.Image; cases: Phaser.GameObjects.Rectangle[];
    tx: number; ty: number; ok: boolean; souris: boolean; doigt?: { x: number; y: number } | null;
  } | null = null;
  /** Bourg étendu : un arbre, un rocher ou un décor qu'on est en train de déplacer. */
  private deplacement: {
    cle: string; largeur: number; fantome: Phaser.GameObjects.Image; cases: Phaser.GameObjects.Rectangle[];
    origine: Phaser.GameObjects.Image; liberees: number[]; tx: number; ty: number; ok: boolean; souris: boolean; doigt?: { x: number; y: number } | null;
  } | null = null;
  /** Bourg étendu : ce qu'on peut déplacer, et la vue du dessus de l'île quand elle est ouverte. */
  private mobiles: Mobile[] = [];
  private amenagement: Amenagement | null = null;
  /** Port-Fanal (v1.6) : la ville vivante (passants, courrier) ; au Bourg, le quai du Lumen une fois la cale bâtie. */
  private ville: VilleVivante | null = null;
  private ateliers: AteliersVivants | null = null;
  private quai: NonNullable<Carte['quaiLumen']> | null = null;

  constructor() {
    super('Monde');
  }

  init(data: { depuis?: RoyaumeId | 'maison'; interieur?: boolean }) {
    this.interieur = !!data?.interieur;
    this.sortieMaison = data?.depuis === 'maison';
    this.porte = null;
    this.depuis = data?.depuis && data.depuis !== 'maison' ? data.depuis : null;
    this.interactifs = [];
    this.positionsPnj.clear();
    this.guide = null;
    this.objets = [];
    this.cible = null;
    this.occupe = false;
    this.surEstran = [];
    this.solRivage = null;
    this.elan.set(0, 0);
    this.actionDemandee = false;
    this.rangerDemande = false;
    this.occupees = new Set();
    this.meublesVivants = new Map();
    this.placement = null;
    this.deplacement = null;
    this.mobiles = [];
    this.amenagement = null;
    this.ville = null;
    this.ateliers = null;
    this.quai = null;
  }

  create() {
    const jeu = ctx.jeu;
    this.royaume = jeu.etat.royaume;
    if (!ROYAUME[this.royaume].jouable) { jeu.visiter('bourg'); this.royaume = 'bourg'; }
    if (sceneDuRoyaume(this.royaume) !== 'Monde') { this.scene.start(sceneDuRoyaume(this.royaume), { depuis: this.depuis }); return; }
    if (this.interieur && (this.royaume !== 'bourg' || jeu.etat.maison.niveau < 1)) this.interieur = false;
    const def = ROYAUME[this.royaume];
    let bord: Phaser.Tilemaps.TilemapLayer;
    if (this.interieur) {
      const piece = carteInterieur(jeu.etat.maison.niveau);
      this.carte = piece;
      this.porte = piece.porte;
      bord = dessinerInterieur(this, piece, jeu.etat.maison.mur, jeu.etat.maison.sol);
    } else {
      this.carte = genererCarte(this.royaume, jeu.etat.graine, jeu.etendu());
      // Bourg étendu : arbres, rochers et décors que tu as déplacés.
      if (this.royaume === 'bourg' && jeu.etendu()) {
        for (const o of this.carte.objets) { const d = jeu.etat.deplaces[`g${o.index}`]; if (d) { o.tx = d.tx; o.ty = d.ty; } }
        this.carte.decors.forEach((o, k) => { const d = jeu.etat.deplaces[`d${k}`]; if (d) { o.tx = d.tx; o.ty = d.ty; } });
      }
      // v1.6 : dès que la cale de radoub est bâtie, un chemin descend du Port jusqu'à la jetée du Lumen.
      if (this.royaume === 'bourg' && jeu.ville.lumenAuPort()) this.degagerQuaiLumen();
      if (this.royaume === 'bourg') { bord = dessinerSolBourg(this, this.carte, def.sol); if (this.quai) this.poserJeteeLumen(bord); }
      else if (this.royaume === 'ville') bord = dessinerSolVille(this, this.carte);
      else if (this.royaume === 'rivage') { this.solRivage = dessinerSolRivage(this, this.carte); bord = this.solRivage.bord; }
      else { bord = this.solSprout(def.sol); dessinerLac(this, this.carte); }
    }
    this.bordCalque = bord;
    const { l, h } = this.carte;
    const largeur = l * TUILE, hauteur = h * TUILE;

    this.creerCadres();
    const bloquants: Phaser.GameObjects.Zone[] = [];

    // Gisements, puis clairières closes des passages (avec leurs propres gisements).
    for (const o of this.carte.objets) this.creerGisement(o, bloquants);
    for (const c of this.carte.clairieres) this.creerClairiere(c, bloquants);

    // Décors (ambiance, sans interaction).
    const deplacable = this.royaume === 'bourg' && !this.interieur && jeu.peutDeplacer();
    this.carte.decors.forEach((d, k) => {
      if (this.surQuai(d.tx, d.ty)) return; // le chemin du Lumen passe là (l'index reste celui de l'aménagement)
      const x = d.tx * TUILE + TUILE / 2, y = (d.ty + 1) * TUILE;
      const img = this.add.image(x, y, d.decor.sprite.cle, nomCadre(d.decor.sprite)).setOrigin(0.5, 1).setDepth(y);
      if (deplacable) this.mobiles.push({ cle: `d${k}`, image: img, pos: d, largeur: d.decor.sprite.largeur >= 2 ? 3 : 1 });
      const ranger = () => this.commencerDeplacement(`d${k}`, d.decor.sprite, img, d.tx, d.ty);
      // Certains décors font quelque chose (src/data/decors.ts) : stèles, bougies, bonshommes de neige, barques…
      const utile = d.decor.fonction && !this.interieur
        ? decorUtile(this, d.decor.fonction, img, `${this.royaume}:${k}`, (it) => { this.interactifs = this.interactifs.filter((i) => i !== it); if (deplacable) deplacer(); }) : null;
      const deplacer = () => this.interactifs.push({ x, y: y - 4, rayon: 10, libelle: () => 'R : déplacer', agir: () => {}, ranger });
      if (utile) this.interactifs.push(deplacable ? { ...utile, libelle: () => `${utile.libelle()} · R : déplacer`, ranger } : utile);
      else if (deplacable) deplacer();
    });

    // Chantiers du Bourg.
    for (const c of this.carte.chantiers) this.creerChantier(c.id, c.tx, c.ty, bloquants);

    // Portails.
    for (const p of this.carte.portails) this.creerPortail(p.vers, p.tx, p.ty);

    // Mira, l'esprit du Foyer.
    if (this.carte.esprit) this.creerEsprit(this.carte.esprit.tx, this.carte.esprit.ty, bloquants);

    // Bourg : la place, l'étang, ta maison (les animaux viennent après les meubles, pour éviter leurs cases).
    if (this.royaume === 'bourg' && !this.interieur) {
      this.creerPlace(bloquants);
      this.creerEtang(bloquants);
      this.creerMaisonJoueur(bloquants);
    }
    if (this.interieur) this.creerSeuil();

    // Habitants et leurs maisonnettes.
    for (const m of this.carte.maisons) this.creerMaison(m, bloquants);
    // Toundra (braseros, trou dans la glace) et Rivage (ponton, poissons).
    const hote = this.hote(bloquants);
    if (this.royaume === 'givre' && !this.interieur) creerToundra(hote);
    if (this.royaume === 'astral' && !this.interieur) creerPlaine(hote);
    if (this.royaume === 'rivage' && !this.interieur) creerRivage(hote, (x, y) => {
      ajouterCadre(this, PROPS_SOLARIA.planches);
      this.add.image(x, y, PROPS_SOLARIA.planches.cle, nomCadre(PROPS_SOLARIA.planches)).setDepth(-3);
    });
    // Port-Fanal : bâtiments, réverbères, passants, le Lumen à quai et le courrier de Cocotte.
    if (this.royaume === 'ville') this.ville = creerVille(hote, { rentrer: () => this.prendreLeLumen('bourg') });
    // Les Ateliers : la grille du quartier des usines, ses pièces et le mode construction.
    if (this.royaume === 'ville' && jeu.ville.ateliersOuverts()) this.ateliers = creerAteliers(hote);

    // Créatures.
    for (const c of this.carte.creatures) this.creerCreature(c.id, c.tx, c.ty, c.index);

    // Joueur.
    let px = this.carte.depart.tx * TUILE + 8, py = this.carte.depart.ty * TUILE + 8;
    const retour = this.depuis && this.carte.portails.find((p) => p.vers === this.depuis);
    const mj = this.carte.maisonJoueur;
    if (this.interieur) { /* au seuil */ }
    else if (retour) { px = retour.tx * TUILE + 8; py = (retour.ty + 2) * TUILE; }
    else if (this.sortieMaison && mj) { px = mj.tx * TUILE; py = (mj.ty + 1) * TUILE + 6; }
    else if (this.depuis === 'ville' && this.quai) { px = this.quai.x1 * TUILE; py = (this.quai.y1 - 1) * TUILE + 8; }
    // Une maisonnette arrivée avec une mise à jour a pu prendre la place où l'on dormait.
    else if (jeu.etat.position && !this.carte.maisons.some((m) => { const t = jeu.etat.position!; return t.x > m.x0 * TUILE && t.x < (m.x0 + m.l) * TUILE && t.y > m.y0 * TUILE && t.y < (m.y0 + m.h) * TUILE; })) { px = jeu.etat.position.x; py = jeu.etat.position.y; }
    this.joueur = this.physics.add.sprite(px, py, 'joueur', 0);
    this.joueur.setOrigin(0.5, 0.65);
    (this.joueur.body as Phaser.Physics.Arcade.Body).setSize(9, 5).setOffset(19.5, 29);
    this.joueur.play('repos_bas');
    this.physics.add.collider(this.joueur, bord);
    this.physics.add.collider(this.joueur, bloquants);
    if (this.ateliers) this.physics.add.collider(this.joueur, this.ateliers.corps);
    // Les secrets : la cachette du royaume, les compagnes, et les étincelles de chaque découverte.
    if (!this.interieur) creerCachettes(hote, this.royaume);
    creerCompagnes(this, () => this.joueur);
    celebrerSecrets(this, () => this.joueur);
    if (this.solRivage) gererMaree(hote, this.solRivage);
    // Meubles posés dans le Bourg (collisions ajoutées au fil des poses).
    this.meublesCorps = this.physics.add.staticGroup();
    this.physics.add.collider(this.joueur, this.meublesCorps);
    if (this.royaume === 'bourg') {
      this.marquerOccupees();
      // Un meuble sur une case devenue occupée (la carte du Bourg a changé) revient dans le sac.
      const deplaces: string[] = [];
      for (const m of [...jeu.etat.meubles]) {
        if (!!m.lieu !== this.interieur) continue;
        const pieds = MEUBLE[m.id]?.pieds;
        let libre = !!pieds;
        if (pieds) for (let dy = 0; dy < pieds.h && libre; dy++) for (let dx = 0; dx < pieds.l && libre; dx++) libre = this.caseLibre(m.tx + dx, m.ty + dy, m);
        if (libre) this.creerMeuble(m);
        else { jeu.rangerMeuble(jeu.etat.meubles.indexOf(m)); deplaces.push(RESSOURCE[m.id]?.nom ?? m.id); }
      }
      if (deplaces.length) {
        const mot = this.interieur
          ? `Ça ne passait plus devant la porte ! J’ai rangé dans ton sac : ${deplaces.join(', ')}.`
          : `Le Bourg a changé de visage ! J’ai rangé dans ton sac ce qui gênait les travaux : ${deplaces.join(', ')}.`;
        this.time.delayedCall(1500, () => ctx.ui.dialogue('Mira', mot));
      }
      if (jeu.etat.songes.reunies) {
        delete jeu.etat.songes.reunies;
        this.time.delayedCall(2000, () => ctx.ui.dialogue('Mira', MOT_REUNION));
      }
      if (!this.interieur) this.creerAnimaux();
      // Des meubles déjà côte à côte (avant la v1.7, ou depuis la pose) : le secret s'ouvre au retour.
      this.time.delayedCall(1500, () => jeu.secrets.verifierMontages().forEach((p) => animerMontage(this, p.filter((m) => !!m.lieu === this.interieur))));
      if (!jeu.etat.secrets.annonce && jeu.principaleFaite('meubles')) {
        jeu.etat.secrets.annonce = true;
        this.time.delayedCall(2600, () => ctx.ui.dialogue('Mira', MOT_ANNONCE));
      }
    }
    this.physics.world.setBounds(0, 0, largeur, hauteur);
    this.joueur.setCollideWorldBounds(true);

    // Caméra : zoom entier pour des pixels nets.
    const cam = this.cameras.main;
    if (this.interieur) cam.setBounds(-240, -200, largeur + 480, hauteur + 400);
    else cam.setBounds(-64, -64, largeur + 128, hauteur + 128);
    if (!this.interieur) cam.setBackgroundColor(this.royaume === 'astral' ? '#1b1838' : '#9bd4c3');
    suivreZoom(this, () => Math.max(2, Math.floor(Math.min(this.scale.width / 420, this.scale.height / 260))));
    // Le zoom d'abord, puis la caméra se pose d'un coup sur le lapin : sinon, à chaque redessin du Bourg
    // (un arbre déplacé, un chantier fini), elle repartait d'un cadrage calculé au zoom 1 et glissait de côté.
    cam.startFollow(this.joueur, true, 0.15, 0.15);
    cam.centerOn(this.joueur.x, this.joueur.y);

    if (def.ambiance && !this.interieur) this.creerAmbiance(def.ambiance, largeur, hauteur);
    if (def.ambiance?.neige && !this.interieur) neigeALEnvers(this, largeur, hauteur, def.ambiance.neige);

    this.preparerPouvoirs(largeur);
    const k = this.input.keyboard!;
    this.touches = k.addKeys('Z,Q,S,D,W,A,UP,DOWN,LEFT,RIGHT,E,SPACE,R,H,M,SHIFT', false) as Record<string, Phaser.Input.Keyboard.Key>;
    // Un appui très bref peut tomber entre deux images : on retient l'événement lui-même.
    const demander = () => { this.actionDemandee = true; };
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'E', demander);
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'SPACE', demander);
    const ranger = () => { this.rangerDemande = true; };
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'R', ranger);
    const annuler = () => {
      if (this.ateliers?.enConstruction()) { if (!ctx.ui.panneauOuvert()) this.ateliers.terminer(); return; }
      if (this.amenagement) { if (!ctx.ui.panneauOuvert()) this.amenagement.retour(); return; }
      this.finirPlacement(); this.finirDeplacement(true);
    };
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', annuler);
    const versLeFoyer = () => { if (!this.amenagement) this.retourAuFoyer(); };
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'H', versLeFoyer);
    // Après le phare : la vue du dessus de l'île, pour tout réaménager au glisser-déposer.
    const amenageable = this.royaume === 'bourg' && !this.interieur && jeu.peutDeplacer();
    const amenager = () => {
      if (this.amenagement) { if (!ctx.ui.panneauOuvert()) this.amenagement.terminer(); }
      else this.ouvrirAmenagement();
    };
    k.on(Phaser.Input.Keyboard.Events.KEY_DOWN + 'M', amenager);
    if (amenageable) this.boutonAmenager(amenager);
    // La manette et le tactile (v1.4) : les mêmes gestes que le clavier.
    const enMain = () => !!(this.placement || this.deplacement || this.ateliers?.enConstruction());
    const enConstruction = () => !!this.ateliers?.enConstruction();
    const retirer = [
      entrees.definir([
        { action: 'agir', manette: ['A', 'X'], tactile: { libelle: () => (enMain() ? 'Poser' : 'Agir'), principal: true } },
        { action: 'annuler', manette: ['B'], tactile: { libelle: 'Annuler', visible: enMain } },
        { action: 'ranger', manette: ['Y'], tactile: { libelle: () => (enConstruction() ? 'Tourner' : 'Autre'), visible: () => enConstruction() || (!enMain() && !!this.cible?.ranger) } },
        { action: 'elan', manette: ['RB', 'RT'], tactile: { libelle: 'Élan', visible: () => !enMain() && jeu.niveauAptitude('course') >= NIVEAU_ELAN } },
        { action: 'foyer', manette: ['SELECT'], tactile: { libelle: 'Foyer', icone: '⌂', haut: true, visible: () => jeu.pouvoir('retour') } },
        ...(amenageable ? [{ action: 'amenager', manette: ['LB' as const], tactile: { libelle: 'Aménager l’île', icone: '✥', haut: true, visible: () => !enMain() } }] : []),
        { action: 'menu', manette: ['START'], tactile: { libelle: 'Menu', icone: '☰', haut: true } },
        // Port-Fanal : en construction aux Ateliers, LB et RB changent de pièce.
        ...(this.royaume === 'ville' ? [{ action: 'outil_precedent', manette: ['LB' as const] }, { action: 'outil_suivant', manette: ['RB' as const] }] : []),
      ]),
      entrees.sur('agir', demander), entrees.sur('ranger', ranger), entrees.sur('annuler', annuler),
      entrees.sur('foyer', versLeFoyer), entrees.sur('menu', () => ctx.ui.menu()),
      entrees.sur('amenager', amenager),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      retirer.forEach((f) => f());
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'H', versLeFoyer);
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'M', amenager);
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'E', demander);
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'SPACE', demander);
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'R', ranger);
      k.off(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ESC', annuler);
      this.finirPlacement();
    });
    // Pose d'un meuble : la souris (ou la case devant le lapin) choisit l'endroit.
    // La souris vise un point de l'écran (la vue suit le lapin) ; le doigt, lui, vise une case du monde.
    const viser = (p: Phaser.Input.Pointer, v: { souris: boolean; doigt?: { x: number; y: number } | null }) => {
      v.souris = true;
      if (p.wasTouch) { const w = p.positionToCamera(this.cameras.main) as Phaser.Math.Vector2; v.doigt = { x: w.x, y: w.y }; }
      else v.doigt = null;
    };
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => {
      if (p.wasTouch && !p.isDown) return;
      if (this.placement) viser(p, this.placement);
      if (this.deplacement) viser(p, this.deplacement);
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      // Au doigt, pas de survol : un premier appui vise la case, un second sur la même case confirme.
      const viseDeja = (v: { souris: boolean; tx: number; ty: number; doigt?: { x: number; y: number } | null }, maj: () => void) => {
        const avant = v.souris ? `${v.tx},${v.ty}` : '';
        viser(p, v);
        maj();
        return !p.wasTouch || avant === `${v.tx},${v.ty}`;
      };
      if (this.deplacement) {
        if (p.rightButtonDown()) this.finirDeplacement(true);
        else if (viseDeja(this.deplacement, () => this.majDeplacement())) this.confirmerDeplacement();
        return;
      }
      if (!this.placement) return;
      if (p.rightButtonDown()) this.finirPlacement();
      else if (viseDeja(this.placement, () => this.majPlacement())) this.confirmerPlacement();
    });
    this.input.mouse?.disableContextMenu();
    const surPlacer = (id: string) => this.commencerPlacement(id);
    jeu.bus.on('placer', surPlacer);
    const surSonge = (songe: SongeId) => this.entrerSonge(songe);
    jeu.bus.on('songe:entrer', surSonge);
    const surMines = (p: number) => this.entrerMines(p);
    jeu.bus.on('mines:descendre', surMines);
    // Le poteau indicateur : la route choisie mène droit au royaume (le Lumen pour Port-Fanal).
    const surRoute = (vers: RoyaumeId) => { if (this.occupe) return; if (vers === 'ville') this.prendreLeLumen('ville'); else void this.voyager(vers); };
    jeu.bus.on('route', surRoute);
    const surConstruire = (outil?: string) => {
      if (this.ateliers) this.ateliers.construire(outil);
      else ctx.ui.message('Va au quartier des Ateliers de Port-Fanal pour poser tes pièces.');
    };
    jeu.bus.on('ateliers:construire', surConstruire);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      jeu.bus.off('placer', surPlacer); jeu.bus.off('songe:entrer', surSonge); jeu.bus.off('mines:descendre', surMines);
      jeu.bus.off('route', surRoute);
      jeu.bus.off('ateliers:construire', surConstruire);
    });

    // Repousse des gisements (vérifiée chaque seconde).
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.verifierRepousses() });

    // Rafraîchir les chantiers quand une étape se termine.
    // Une étape de chantier, ou la maison change (agrandie, nouveau papier peint) : on redessine.
    const redessiner = () => {
      if (!this.interieur) jeu.memoriserPosition(this.joueur.x, this.joueur.y);
      this.scene.restart({ depuis: null, interieur: this.interieur });
    };
    jeu.bus.on('etape', redessiner);
    jeu.bus.on('maison', redessiner);
    // Une collection de reliques complète : son pouvoir prend effet tout de suite (compagne, traces, vitesse…).
    jeu.bus.on('ensemble', redessiner);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { jeu.bus.off('etape', redessiner); jeu.bus.off('maison', redessiner); jeu.bus.off('ensemble', redessiner); });

    ecouterNiveaux(this, () => this.joueur);
    if (this.royaume === 'ville' && !this.interieur) this.musiqueVille();
    else { if (orchestre.enCours()) orchestre.arreter(1); jouerMusique(this, this.musiqueDuLieu()); }
    if (this.interieur) this.time.delayedCall(400, () => ctx.ui.message('Chez toi. Pose tes meubles depuis le sac ; le paillasson ouvre les plans de la maison.'));
    ctx.ui.apparition();
    // Une quête principale déjà remplie (par exemple avant une mise à jour) se valide dès le chargement.
    this.time.delayedCall(600, () => ctx.jeu.verifierQuetes());
    // Le Grand Phare vient d'être rallumé : la fin de l'histoire, une seule fois.
    if (this.royaume === 'bourg' && !this.interieur && jeu.histoireFinie() && !jeu.etat.fin) this.jouerFinale();
    // Messages laissés par une mise à niveau de la sauvegarde.
    const messages = jeu.aAnnoncer.splice(0);
    if (messages.length) this.time.delayedCall(1200, () => ctx.ui.dialogue('Mira', messages.join(' ')));
  }

  /** La musique du royaume, ou l'air choisi sur la Boîte à musique posée au Bourg. */
  private musiqueDuLieu() { return (this.royaume === 'bourg' && ctx.jeu.secrets.air()) || ROYAUME[this.royaume].musique; }

  /** Sol Sprout Lands (autotile) sur l'eau animée, pour les royaumes qui ne sont pas le Bourg. */
  private solSprout(cle: string) {
    const { l, h } = this.carte;
    const eau = this.add.tileSprite(-160, -160, l * TUILE + 320, h * TUILE + 320, 'eau', 0).setOrigin(0).setDepth(-10);
    if (this.royaume === 'givre') eau.setTint(0xcfe6f5);
    if (this.royaume === 'astral') eau.setTint(0x3b3474); // une mer de nuit sous le ciel trop proche
    let frameEau = 0;
    this.time.addEvent({ delay: 380, loop: true, callback: () => { frameEau = (frameEau + 1) % 4; eau.setFrame(frameEau); } });
    const map = this.make.tilemap({ tileWidth: TUILE, tileHeight: TUILE, width: l, height: h });
    const ts = map.addTilesetImage('sol', cle, TUILE, TUILE, 0, 0)!;
    const sol = map.createBlankLayer('sol', ts)!.setDepth(-5);
    const bord = map.createBlankLayer('bord', ts)!;
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      const t = this.carte.tuiles[y * l + x];
      if (t >= 0) sol.putTileAt(t, x, y);
      else if (t === -1) bord.putTileAt(12, x, y);
    }
    bord.setCollision(12).setVisible(false);
    return bord;
  }

  // ─── Cadres de sprites (objets de plusieurs tuiles dans une planche) ────────
  private creerCadres() {
    for (const o of [...this.carte.objets, ...this.carte.clairieres.flatMap((c) => c.objets)]) {
      ajouterCadre(this, o.gisement.sprite);
      if (o.gisement.epuise) ajouterCadre(this, o.gisement.epuise);
    }
    for (const d of this.carte.decors) ajouterCadre(this, d.decor.sprite);
    for (const c of this.carte.chantiers) for (const d of CHANTIER[c.id].decors ?? []) if (!d.anim) ajouterCadre(this, d.sprite);
    ajouterCadre(this, { cle: 'biome_bourg', frame: 23, largeur: 1, hauteur: 1 });
    for (const f of [0, 2, 6]) ajouterCadre(this, { cle: 'rochers', frame: f, largeur: 1, hauteur: 1 });
    for (const s of Object.values(PROPS_SOLARIA)) ajouterCadre(this, s);
    for (const c of this.carte.chantiers) { const s = CHANTIER[c.id].sprite; if (s.px) ajouterCadre(this, cadreBatiment(s)); }
    for (const m of this.carte.maisons) ajouterCadre(this, cadreVue(m.vue));
    for (const n of NIVEAUX_MAISON) ajouterCadre(this, cadreVue(n.vue));
  }

  /** Brume qui dérive et lueurs flottantes (Forêt des Brumes…). */
  private creerAmbiance(a: { brume?: string; lucioles?: string; neige?: string }, largeur: number, hauteur: number) {
    if (a.brume) {
      if (!this.textures.exists('brume')) {
        // Texture de brume douce et raccordable, dessinée une fois.
        const n = 256;
        const tex = this.textures.createCanvas('brume', n, n)!;
        const c = tex.getContext();
        const r = (s: number) => { const v = Math.sin(s * 127.1) * 43758.5453; return v - Math.floor(v); };
        for (let k = 0; k < 26; k++) {
          const x = r(k + 1) * n, y = r(k + 50) * n, rad = 30 + r(k + 99) * 60;
          for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
            const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
            g.addColorStop(0, 'rgba(255,255,255,0.32)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            c.fillStyle = g;
            c.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
          }
        }
        tex.refresh();
      }
      const teinte = Phaser.Display.Color.HexStringToColor(a.brume).color;
      const couches = [
        { vx: 0.006, vy: 0.002, alpha: 0.32, echelle: 1 },
        { vx: -0.004, vy: 0.003, alpha: 0.2, echelle: 1.7 },
      ].map((c) => {
        const ts = this.add.tileSprite(-100, -100, largeur + 200, hauteur + 200, 'brume').setOrigin(0).setDepth(90000)
          .setTint(teinte).setAlpha(c.alpha).setTileScale(c.echelle);
        return { ts, ...c };
      });
      this.events.on(Phaser.Scenes.Events.UPDATE, (_t: number, dt: number) => {
        for (const c of couches) { c.ts.tilePositionX += c.vx * dt; c.ts.tilePositionY += c.vy * dt; }
      });
    }
    if (a.lucioles) {
      this.add.particles(0, 0, 'icone:eclat', {
        emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, largeur, hauteur) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
        lifespan: 6000, frequency: 120, quantity: 1,
        speedX: { min: -6, max: 6 }, speedY: { min: -8, max: -2 },
        scale: { start: 0.16, end: 0.04 },
        alpha: { onEmit: () => 0, onUpdate: (_p: Phaser.GameObjects.Particles.Particle, _k: string, v: number) => Math.sin(v * Math.PI) * 0.9 },
        tint: Phaser.Display.Color.HexStringToColor(a.lucioles).color,
      }).setDepth(90001);
    }
  }

  private creerGisement(o: ObjetCarte, bloquants: Phaser.GameObjects.Zone[]) {
    const jeu = ctx.jeu;
    const g = o.gisement;
    const cle = `${this.royaume}:${o.index}`;
    const bx = o.tx * TUILE + TUILE / 2, by = (o.ty + 1) * TUILE;
    const epuise = jeu.estEpuise(cle);
    const sprite = this.add.image(bx, by, (epuise && g.epuise ? g.epuise : g.sprite).cle, nomCadre(epuise && g.epuise ? g.epuise : g.sprite)).setOrigin(0.5, 1).setDepth(by);
    if (epuise && !g.epuise) sprite.setAlpha(0.25);
    const vivant: ObjetVivant = { sprite, gisement: g, cle, epuise, bx, by };
    this.objets.push(vivant);
    if (g.bloque) {
      const z = this.add.zone(bx, by - 4, Math.min(14, g.sprite.largeur * 10), 7);
      this.physics.add.existing(z, true);
      bloquants.push(z);
    }
    if (g.id === 'ruche') this.ajouterAbeilles(bx, by - 18);
    const deplacable = this.royaume === 'bourg' && !this.interieur && jeu.peutDeplacer();
    if (deplacable) this.mobiles.push({ cle: `g${o.index}`, image: sprite, pos: o, largeur: g.sprite.largeur >= 2 ? 3 : 1 });
    const it: Interactif = {
      x: bx, y: by - 4, rayon: 14 + g.sprite.largeur * 4, repeter: true, metier: g.metier,
      libelle: () => { const l = libelleGisement(g, cle); return deplacable ? `${l ?? g.nom} · R : déplacer` : l; },
      agir: () => this.recolter(vivant),
      ...(deplacable ? { ranger: () => this.commencerDeplacement(`g${o.index}`, g.sprite, sprite, o.tx, o.ty) } : {}),
    };
    this.interactifs.push(it);
    if (g.estran) this.surEstran.push({ sprite, it, alpha: () => (jeu.estEpuise(cle) && !g.epuise ? 0.25 : 1) });
  }
  /** Ce que la scène prête aux mécaniques de la Toundra et du Rivage (src/monde/royaumes.ts). */
  private hote(bloquants: Phaser.GameObjects.Zone[]): Hote {
    return {
      scene: this, carte: this.carte, bloquants,
      ajouter: (it) => this.interactifs.push(it),
      retirer: (it) => { this.interactifs = this.interactifs.filter((i) => i !== it); },
      joueur: () => this.joueur,
      estran: () => this.surEstran,
      occupe: () => this.occupe,
      setOccupe: (v) => { this.occupe = v; },
    };
  }

  // ─── Clairières closes (passages d'exploration) ─────────────────────
  /** Clôture Sprout autour de l'enclos, obstacle dans l'entrée, coffre au fond. */
  private creerClairiere(c: ClairiereCarte, bloquants: Phaser.GameObjects.Zone[]) {
    const jeu = ctx.jeu;
    const p = c.passage;
    textureHalo(this);
    const teinte = p.visuel === 'brume' ? 0xa79fc0 : p.visuel === 'tronc' ? 0xffe2ea : p.visuel === 'glace' ? 0xcfe6ff : p.visuel === 'epave' ? 0xe8c98a : 0xffffff;
    const estPorte = (x: number, y: number) => y === c.porte.ty && (x === c.porte.tx || x === c.porte.tx + 1);
    const cloture = (x: number, y: number) => x >= c.x0 && y >= c.y0 && x < c.x0 + c.l && y < c.y0 + c.h
      && (x === c.x0 || y === c.y0 || x === c.x0 + c.l - 1 || y === c.y0 + c.h - 1) && !estPorte(x, y);
    // Image de clôture selon les voisins : haut 1, droite 2, bas 4, gauche 8 (planche Sprout 4 × 4).
    const IMAGE = [12, 8, 13, 9, 0, 4, 1, 5, 15, 11, 14, 10, 3, 7, 2, 6];
    for (let y = c.y0; y < c.y0 + c.h; y++) for (let x = c.x0; x < c.x0 + c.l; x++) {
      if (!cloture(x, y)) continue;
      const n = (cloture(x, y - 1) ? 1 : 0) | (cloture(x + 1, y) ? 2 : 0) | (cloture(x, y + 1) ? 4 : 0) | (cloture(x - 1, y) ? 8 : 0);
      const by = (y + 1) * TUILE;
      this.add.image(x * TUILE + 8, by, 'clotures', IMAGE[n]).setOrigin(0.5, 1).setDepth(by).setTint(teinte);
      const z = this.add.zone(x * TUILE + 8, y * TUILE + 11, TUILE, 10);
      this.physics.add.existing(z, true);
      bloquants.push(z);
    }
    for (const o of c.objets) this.creerGisement(o, bloquants);

    // Le coffre, visible à travers la clôture : il donne envie d'entrer.
    const cx = (c.coffre.tx + 1) * TUILE, cy = (c.coffre.ty + 1) * TUILE;
    this.interactifs.push(creerCoffre(this, p, cx, cy, cy));
    const zc = this.add.zone(cx, cy - 5, 14, 8);
    this.physics.add.existing(zc, true);
    bloquants.push(zc);

    // Brume : elle cache tout l'enclos jusqu'à ce qu'une lumière la perce.
    const voile: Phaser.GameObjects.Image[] = [];
    if (p.visuel === 'brume' && !jeu.passageOuvert(p.id)) {
      for (let y = c.y0 - 1; y <= c.y0 + c.h; y += 2) for (let x = c.x0 - 1; x <= c.x0 + c.l; x += 2) {
        const nuage = this.add.image(x * TUILE + 8, y * TUILE + 8, 'halo_doux').setTint(0xd9cff2).setAlpha(0.95)
          .setDisplaySize(64, 64).setDepth(95000);
        this.tweens.add({ targets: nuage, x: nuage.x + 6, duration: 2500 + Math.random() * 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        voile.push(nuage);
      }
    }
    if (jeu.passageOuvert(p.id)) return;

    // L'obstacle dans l'entrée (deux cases).
    const gx = (c.porte.tx + 1) * TUILE, gy = (c.porte.ty + 1) * TUILE;
    let obstacle: Phaser.GameObjects.Image;
    if (p.visuel === 'ronces') {
      // Le grand buisson seul : sans le bout de bûche à sa droite (planche Sprout Lands).
      const s: SpriteDef = { cle: 'arbres', frame: -1, largeur: 2, hauteur: 1, px: [160, 31, 24, 17] };
      ajouterCadre(this, s);
      obstacle = this.add.image(gx, gy + 1, s.cle, nomCadre(s)).setOrigin(0.5, 1).setDepth(gy).setTint(0x8fa66b).setScale(1.2, 1.1);
    } else if (p.visuel === 'tronc') {
      const s: SpriteDef = { cle: 'arbres', frame: -1, largeur: 2, hauteur: 2, px: [112, 109, 28, 19] };
      ajouterCadre(this, s);
      obstacle = this.add.image(gx, gy + 1, s.cle, nomCadre(s)).setOrigin(0.5, 1).setDepth(gy).setScale(1.15);
    } else if (p.visuel === 'glace') {
      obstacle = this.add.image(gx, gy + 1, 'toundra_roches', 0).setOrigin(0.5, 1).setDepth(gy).setScale(2.1, 1.8).setTint(0xdff3ff);
      lueurDouce(this, gx, gy - 10, 0xbfe8ff, 22, gy + 1);
    } else if (p.visuel === 'epave') {
      const s = EPAVE_PASSAGE;
      ajouterCadre(this, s);
      obstacle = this.add.image(gx, gy + 2, s.cle, nomCadre(s)).setOrigin(0.5, 1).setDepth(gy).setScale(0.9);
    } else {
      obstacle = this.add.image(gx, gy - 8, 'halo_doux').setTint(0xcfc2f2).setAlpha(0.95).setDisplaySize(52, 44).setDepth(gy);
      this.tweens.add({ targets: obstacle, scaleX: obstacle.scaleX * 1.08, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const barriere = this.add.zone(gx, c.porte.ty * TUILE + 11, TUILE * 2, 10);
    this.physics.add.existing(barriere, true);
    bloquants.push(barriere);

    const porte: Interactif = {
      x: gx, y: gy - 4, rayon: 26,
      libelle: () => libellePassage(p),
      agir: () => {
        if (!jeu.ouvrirPassage(p.id)) { refuserPassage(p); return; }
        ctx.son(p.visuel === 'tronc' || p.visuel === 'epave' ? 'chop' : p.visuel === 'ronces' ? 'cloth1' : 'flute_4', 0.7);
        if (p.visuel !== 'brume' && p.visuel !== 'glace') this.joueur.play(animGeste(p.visuel === 'tronc' || p.visuel === 'epave' ? 'hache' : 'cueille', this.dir), true);
        (barriere.body as Phaser.Physics.Arcade.StaticBody).enable = false;
        this.tweens.add({ targets: obstacle, alpha: 0, scaleX: obstacle.scaleX * 1.3, scaleY: obstacle.scaleY * 0.6, duration: 600, onComplete: () => obstacle.destroy() });
        for (const n of voile) this.tweens.add({ targets: n, alpha: 0, duration: 1600 + Math.random() * 800, onComplete: () => n.destroy() });
        lueurDouce(this, gx, gy - 8, 0xfff2b0, 30, gy + 1);
        this.interactifs = this.interactifs.filter((i) => i !== porte);
        this.cible = null;
      },
    };
    this.interactifs.push(porte);
  }

  // ─── Récolte ────────────────────────────────────────────────────────
  private recolter(o: ObjetVivant) {
    const jeu = ctx.jeu;
    if (jeu.estEpuise(o.cle)) return;
    const g = o.gisement;
    if (bloqueParOutil(g)) return;
    const anim = g.metier === 'bucheronnage' ? 'hache' : g.metier === 'minage' ? 'pioche' : g.metier === 'cueillette' ? 'cueille' : null;
    this.occupe = true;
    if (anim) this.joueur.play(animGeste(anim, this.dir), true);
    this.time.delayedCall(anim ? 170 : 60, () => {
      const res = jeu.frapper(o.cle, g);
      ctx.son(g.metier === 'bucheronnage' ? 'chop' : g.metier === 'minage' ? 'metalLatch' : 'cloth1', 0.6);
      this.tweens.add({ targets: o.sprite, x: o.bx + 1.5, duration: 45, yoyo: true, repeat: 1, onComplete: () => o.sprite.setX(o.bx) });
      if (res.termine) {
        envolerButin(this, res.butin, o.bx, o.by - 12);
        this.epuiser(o);
      }
      this.time.delayedCall(anim ? 140 : 80, () => { this.occupe = false; });
    });
  }

  private epuiser(o: ObjetVivant) {
    o.epuise = true;
    const g = o.gisement;
    if (g.epuise) o.sprite.setTexture(g.epuise.cle, nomCadre(g.epuise));
    else this.tweens.add({ targets: o.sprite, alpha: 0.25, duration: 300 });
  }

  private verifierRepousses() {
    for (const o of this.objets) {
      if (o.epuise && !ctx.jeu.estEpuise(o.cle)) {
        o.epuise = false;
        o.sprite.setTexture(o.gisement.sprite.cle, nomCadre(o.gisement.sprite));
        o.sprite.setAlpha(0);
        this.tweens.add({ targets: o.sprite, alpha: 1, duration: 600 });
      }
    }
  }

  // ─── Chantiers ──────────────────────────────────────────────────────
  private creerChantier(id: string, tx: number, ty: number, bloquants: Phaser.GameObjects.Zone[]) {
    const c = CHANTIER[id];
    const jeu = ctx.jeu;
    const etape = jeu.chantier(id).etape;
    const total = c.etapes.length;
    const fini = etape >= (c.acheve ?? total);
    const x = tx * TUILE + 8, y = ty * TUILE;
    const accessible = jeu.chantierAccessible(c);
    if (c.forme === 'etang') return; // dessiné par creerEtang
    if (id === 'phare' && fini && c.sprite.h) this.feuDuPhare(x, y - c.sprite.h + 44, etape >= total ? 2 : 1);
    // Les ailes du moulin tournent dès que les engrenages sont posés.
    if (id === 'moulin' && etape >= 1) {
      const ailes = this.add.image(x, y - 104, 'etendu_ailes').setOrigin(64 / 120, 64 / 127).setDepth(y + 1);
      this.tweens.add({ targets: ailes, angle: 360, duration: 7000 - 1500 * Math.min(2, etape - 1), repeat: -1 });
    }

    // Le bâtiment se relève étape par étape : on ne montre que le bas des murs, puis de plus en plus haut.
    // À Port-Fanal, un bâtiment à terrasse est fait de plusieurs images : on marche sur son plancher (src/monde/planchers.ts).
    const ville = c.sprite.px && c.sprite.cle === 'ville_objets' ? nomVille(c.sprite.px) : undefined;
    const coupe = fini ? 0 : Math.round(c.sprite.h * (1 - (0.42 + 0.58 * (etape / (c.acheve ?? total)))));
    const bat = ville ? poserBatiment(this, ville, nomCadre(cadreBatiment(c.sprite)), x, y, coupe) : [c.sprite.px
      ? this.add.image(x, y, c.sprite.cle, nomCadre(cadreBatiment(c.sprite))).setOrigin(0.5, 1 - (c.sprite.pied ?? 0) / c.sprite.h).setDepth(y)
      : this.add.image(x, y, c.sprite.cle, c.sprite.frame).setOrigin(0.5, 1).setDepth(y)];
    if (!fini) {
      const acheve = c.acheve ?? total;
      if (!ville) bat[0].setCrop(0, coupe, c.sprite.l, c.sprite.h - coupe);
      const gris = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.ValueToColor(accessible ? 0x9a96a8 : 0x6f6b7c), Phaser.Display.Color.ValueToColor(0xffffff), acheve, etape);
      for (const b of bat) b.setTint(Phaser.Display.Color.GetColor(gris.r, gris.g, gris.b));
      // Gravats devant la ruine, puis matériaux du chantier pendant les travaux.
      const gravats = etape === 0 ? [-26, -8, 10, 28] : [-30, 26];
      const debris = [PROPS_SOLARIA.debris1, PROPS_SOLARIA.debris2, PROPS_SOLARIA.debris3];
      gravats.forEach((dx, n) => {
        if (n === 3 && c.sprite.l < 90) return;
        const s = debris[n % 3];
        this.add.image(x + dx, y + 3 - (n % 2) * 3, s.cle, nomCadre(s)).setOrigin(0.5, 1).setDepth(y + 2);
      });
      if (etape > 0) this.add.image(x - c.sprite.l / 2 + 6, y + 4, PROPS_SOLARIA.pile.cle, nomCadre(PROPS_SOLARIA.pile)).setOrigin(0.5, 1).setDepth(y + 4);
    }
    // Décors qui apparaissent avec les étapes (feu de l'âtre, fleurs, piles de bois…).
    for (const d of c.decors ?? []) {
      if (etape < d.etape) continue;
      const img = d.anim
        ? this.add.sprite(x + d.dx, y + d.dy, d.sprite.cle).play(d.anim)
        : this.add.image(x + d.dx, y + d.dy, d.sprite.cle, nomCadre(d.sprite));
      img.setOrigin(0.5, 1).setDepth(y + d.dy);
    }
    // Le nom du bâtiment au-dessus de ce qui est debout, avec son état.
    const hb = c.sprite.h - (c.sprite.pied ?? 0); // hauteur des murs, sans le perron
    const haut = y - hb * (fini ? 1 : 0.42 + 0.58 * (etape / total)) - 3;
    const largeurEtiquette = this.etiquetteBatiment(x, haut, c.nom, etape, total, accessible);
    if (fini) {
      this.lueurDouce(x, y - hb / 2, 0xffe9a8);
      // Les enseignes de la ville, en français, une fois le bâtiment debout (et lumineuses quand la Centrale tourne).
      if (c.royaume === 'ville' && c.sprite.px) poserEnseignePx(this, c.sprite.px, x, y, jeu.etat.bonus.includes('ville_allumee'));
    } else if (accessible) {
      // « ! » au bout de l'étiquette quand le sac contient tout ce qu'il faut pour finir l'étape.
      const marque = this.add.image(x + largeurEtiquette / 2 + 6, haut + 1, 'bulles', BULLE.exclamationRouge).setOrigin(0.5, 1).setDepth(90001).setVisible(false);
      this.tweens.add({ targets: marque, y: haut - 3, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const majMarque = () => marque.setVisible(jeu.etapeFinissable(id));
      this.time.addEvent({ delay: 1000, loop: true, callback: majMarque });
      majMarque();
    }

    // Les murs bloquent ; le toit, au-dessus, passe devant le joueur grâce à la profondeur.
    const hm = c.sprite.px ? Math.min(44, Math.round(hb * 0.38)) : 18;
    if (ville) bloquerBatiment(this, ville, x, y, hm, bloquants);
    else {
      const z = this.add.zone(x, y - hm / 2 - 2, c.sprite.l - 14, hm);
      this.physics.add.existing(z, true);
      bloquants.push(z);
    }
    this.interactifs.push({
      x, y: y + 4, rayon: Math.min(40, c.sprite.l / 2 + 4),
      libelle: () => {
        if (!jeu.chantierAccessible(c)) return `${c.nom} — pas encore accessible`;
        const n = jeu.chantier(id).etape;
        if (id === 'echoppe' && n >= 1) return n >= total ? 'E : Entrer à l’Échoppe de Noisette' : `E : Échoppe de Noisette (chantier ${n + 1}/${total} dans la boutique)`;
        if (id === 'moulin' && n >= 1) return 'E : Moulin des automates (ramasser, améliorer)';
        if (id === 'chapiteau' && n >= total) return jeu.feteDisponible() ? 'E : faire la fête !' : 'Chapiteau des fêtes (prochaine fête demain)';
        // Port-Fanal : une fois rouverts, les bâtiments de la ville ont leur propre panneau (les travaux suivants y sont aussi).
        if (id === 'boutique' && n >= 1) return 'E : Entrer dans ta Boutique';
        if (id === 'ateliers' && n >= 1) return 'E : Les Ateliers (stock, pièces, construire)';
        if (id === 'marche' && n >= 1) return 'E : Le Bazar du Marché couvert';
        if (id === 'entrepot' && n >= total) return 'E : Te reposer sur le banc de la mezzanine';
        return n >= total ? `E : ${c.nom} (restauré)` : `E : Chantier — ${c.nom} (étape ${n + 1}/${total})`;
      },
      agir: () => {
        const n = jeu.chantier(id).etape;
        if (id === 'echoppe' && n >= 1) ctx.ui.ouvrirEchoppe();
        else if (id === 'moulin' && n >= 1) ctx.ui.ouvrirMoulin();
        else if (id === 'boutique' && n >= 1) this.entrerBoutique();
        else if (id === 'ateliers' && n >= 1) ctx.ui.ouvrirVille('ateliers');
        else if (id === 'marche' && n >= 1) ctx.ui.ouvrirVille('bazar');
        else if (id === 'entrepot' && n >= total) {
          const r = jeu.seReposer();
          ctx.ui.message(r.message);
          if (r.ok) bulleFugace(this, this.joueur, BULLE.sommeil, -22);
        }
        else if (id === 'chapiteau' && n >= total) {
          const r = jeu.faireLaFete();
          ctx.ui.message(r.message);
          if (r.ok) this.cameras.main.flash(400, 255, 220, 160);
        } else ctx.ui.ouvrirChantier(id);
      },
    });
  }

  /** Le nom d'un habitant, en petit au-dessus de sa tête. */
  private nomPnj(x: number, haut: number, nom: string) {
    this.add.text(x, haut, nom, {
      fontFamily: '"Pixelify Sans"', fontSize: '7px', color: '#fff4d6', stroke: '#3a2a3a', strokeThickness: 2, resolution: 8,
    }).setOrigin(0.5, 1).setDepth(99999);
  }

  /** L'habitant que la quête principale demande d'aller voir, s'il se tient sur cette carte. */
  private cibleQuete(): { x: number; y: number } | null {
    const c = ctx.jeu.principale()?.condition;
    if (c?.type !== 'secondaire') return null;
    const q = QUETE_SECONDAIRE[c.quete];
    return (q && this.positionsPnj.get(q.pnj)) ?? null;
  }

  /** Une flèche dorée au bord de l'écran, tournée vers l'habitant de la quête quand il est hors de vue. */
  private majGuide() {
    const cible = this.amenagement || !ctx.jeu.etat.options.flecheQuete ? null : this.cibleQuete();
    const vue = this.cameras.main.worldView;
    if (!cible || vue.contains(cible.x, cible.y)) { this.guide?.setVisible(false); return; }
    if (!this.guide) {
      this.guide = this.add.graphics().setDepth(200000).setAlpha(0.8);
      this.guide.fillStyle(0x3a2a3a, 0.8).fillTriangle(6, 0, -4, -4.5, -4, 4.5);
      this.guide.fillStyle(0xffd27a, 1).fillTriangle(4.5, 0, -2.5, -3, -2.5, 3);
    }
    // Au bord de ce que voit la caméra (en pixels du monde), en restant à l'écart du HUD et de la barre du bas.
    const cx = vue.centerX, cy = vue.centerY, z = this.cameras.main.zoom;
    const a = Math.atan2(cible.y - cy, cible.x - cx);
    const w = vue.width / 2 - 60 / z, h = vue.height / 2 - 110 / z;
    const t = Math.min(w / Math.abs(Math.cos(a) || 1e-6), h / Math.abs(Math.sin(a) || 1e-6));
    const pouls = 1 + 0.06 * Math.sin(this.time.now / 260);
    this.guide.setVisible(true).setPosition(cx + Math.cos(a) * t, cy + Math.sin(a) * t).setRotation(a).setScale(pouls);
  }

  /**
   * Étiquette d'un bâtiment : son nom dans un cartouche, et un rond d'état à gauche.
   * Coche verte : restauré. Rond doré qui se remplit : en travaux (étapes faites / total). Cadenas : pas encore accessible.
   * Renvoie la largeur du cartouche.
   */
  private etiquetteBatiment(x: number, bas: number, nom: string, etape: number, total: number, accessible: boolean): number {
    const fini = etape >= total;
    const style = { fontFamily: '"Pixelify Sans"', fontSize: '7px', color: fini ? '#fff4d6' : accessible ? '#f1e6cc' : '#bdb6cc', resolution: 8 };
    const texte = this.add.text(0, 0, nom, style).setOrigin(0, 0.5);
    const compte = !fini && accessible ? this.add.text(0, 0, `${etape}/${total}`, { ...style, color: '#ffd27a' }).setOrigin(0, 0.5) : null;
    const h = 11, rond = 4;
    const l = 3 + rond * 2 + 3 + Math.ceil(texte.width) + (compte ? 3 + Math.ceil(compte.width) : 0) + 4;
    const g = this.add.graphics();
    g.fillStyle(0x1c1826, fini ? 0.78 : 0.68).fillRoundedRect(-l / 2, -h / 2, l, h, 4);
    g.lineStyle(1, fini ? 0xe9c46a : accessible ? 0x8d7a5c : 0x5d5770, 0.9).strokeRoundedRect(-l / 2, -h / 2, l, h, 4);
    const cx = -l / 2 + 3 + rond, cy = 0;
    if (fini) {
      g.fillStyle(0x58b86a, 1).fillCircle(cx, cy, rond);
      g.lineStyle(1.2, 0xffffff, 1).beginPath().moveTo(cx - 2, cy).lineTo(cx - 0.5, cy + 1.6).lineTo(cx + 2.2, cy - 1.8).strokePath();
    } else if (accessible) {
      g.fillStyle(0x3a3346, 1).fillCircle(cx, cy, rond);
      if (etape > 0) g.fillStyle(0xe8a33d, 1).slice(cx, cy, rond, Phaser.Math.DegToRad(-90), Phaser.Math.DegToRad(-90 + 360 * (etape / total)), false).fillPath();
      g.lineStyle(1, 0xe8a33d, 1).strokeCircle(cx, cy, rond);
    } else {
      g.fillStyle(0x6f6982, 1).fillCircle(cx, cy, rond);
      g.fillStyle(0xd9d4e3, 1).fillRect(cx - 1.8, cy - 0.5, 3.6, 2.6);
      g.lineStyle(0.9, 0xd9d4e3, 1).beginPath().arc(cx, cy - 0.6, 1.3, Math.PI, 0, false).strokePath();
    }
    texte.setPosition(cx + rond + 3, 0.5);
    compte?.setPosition(texte.x + Math.ceil(texte.width) + 3, 0.5);
    const boite = this.add.container(x, bas - h / 2, [g, texte, ...(compte ? [compte] : [])]).setDepth(90000).setAlpha(0.94);
    // Discrète quand on passe juste dessous, pour ne pas cacher le joueur.
    const estomper = () => {
      const j = this.joueur;
      if (!j || !boite.active) return;
      const proche = Math.abs(j.x - x) < l / 2 + 6 && Math.abs(j.y - boite.y) < 14;
      boite.setAlpha(proche ? 0.35 : 0.94);
    };
    this.events.on(Phaser.Scenes.Events.UPDATE, estomper);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.UPDATE, estomper));
    return l;
  }

  private lueurDouce(x: number, y: number, couleur: number) {
    const halo = this.add.circle(x, y, 26, couleur, 0.12).setDepth(y - 1).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: halo, scale: 1.15, alpha: 0.2, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ─── Portails ───────────────────────────────────────────────────────
  private creerPortail(vers: RoyaumeId, tx: number, ty: number) {
    const jeu = ctx.jeu;
    const def = ROYAUME[vers];
    const x = tx * TUILE + 8, y = ty * TUILE + 12;
    const ouvert = jeu.etat.royaumesOuverts.includes(vers);
    dessinerPortail(this, vers, x, y, ouvert, vers === 'bourg' || jeu.portailConnu(vers), () => this.joueur);
    this.interactifs.push({
      x, y: y - 4, rayon: 16,
      libelle: () => {
        if (vers === 'bourg') return 'E : Rentrer au Bourg d’Aube';
        return jeu.etat.royaumesOuverts.includes(vers) ? `E : Portail — ${def.nom}` : jeu.portailConnu(vers) ? `E : Portail éteint — ${def.nom}` : 'E : Portail éteint';
      },
      agir: () => this.voyager(vers),
    });
  }

  private async voyager(vers: RoyaumeId) {
    const jeu = ctx.jeu;
    // De Port-Fanal, on rentre toujours avec le Lumen (le retour au Foyer aussi).
    if (this.royaume === 'ville' && vers === 'bourg') { this.prendreLeLumen('bourg'); return; }
    const res = vers === 'bourg' ? { ok: true, message: '' } : jeu.ouvrirPortail(vers);
    if (!res.ok) { ctx.ui.message(res.message); ctx.son('boo_1', 0.5); return; }
    // Les Mines : dès qu'un deuxième palier est atteint, on choisit où descendre.
    if (vers === 'mines' && jeu.palierAtteint() > 0) { ctx.ui.ouvrirPanneau('mines'); return; }
    if (vers === 'mines') jeu.choisirPalier(0);
    this.occupe = true;
    ctx.son('flute_3', 0.7);
    await ctx.ui.fondu();
    const depuis = this.royaume;
    jeu.visiter(vers);
    this.scene.start(sceneDuRoyaume(vers), { depuis });
  }

  // ─── Pouvoirs des reliques ──────────────────────────────────────────
  private preparerPouvoirs(largeur: number) {
    const jeu = ctx.jeu;
    const dehors = !this.interieur;
    this.vitesse = VITESSE * (1 + jeu.bonusRelique('vitesse')) * (1 + 0.015 * jeu.niveauAptitude('course'));
    // Les Patins d'argent : sur la glace, on file plus vite et on tourne sans glisser.
    const patins = jeu.pouvoir('patins');
    this.vitesseGlace = LAC.vitesse * (patins ? 1.4 : 1) * (1 + jeu.bonusRelique('vitesse'));
    this.glisse = patins ? 0.25 : Math.min(0.25, LAC.glisse * (1 + jeu.bonusRelique('glisse')));
    this.traces = null; this.givre = null; this.perle = null;
    if (patins && this.carte.glace && dehors) {
      this.givre = this.add.particles(0, 0, 'icone:eclat', {
        lifespan: 900, speed: { min: 0, max: 6 }, scale: { start: 0.14, end: 0 }, alpha: { start: 0.9, end: 0 },
        tint: [0xe8f7ff, 0xbfe6ff], blendMode: Phaser.BlendModes.ADD, emitting: false,
      }).setDepth(2);
    }
    // Le Chœur du Bois : des pétales naissent sous chacun de tes pas.
    if (jeu.pouvoir('fleurs') && dehors) {
      this.traces = this.add.particles(0, 0, texturePetales(this), {
        frame: [0, 1, 2], lifespan: 2600, speed: { min: 2, max: 8 }, rotate: [0, 90, 180, 270], // quarts de tour : les pixels restent nets
        alpha: { start: 1, end: 0, ease: 'Quad.easeIn' }, gravityY: 2, emitting: false,
      }).setDepth(1);
    }
    // L'Amie des marées : Perle, la petite tortue, te suit partout dehors.
    if (jeu.pouvoir('tortue') && dehors) {
      this.perle = this.add.sprite(this.joueur.x - 14, this.joueur.y + 4, 'ocean_poissons', 8).setOrigin(0.5, 0.8).setScale(0.85);
      this.tweens.add({ targets: this.perle, angle: { from: -7, to: 7 }, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.perle.setData('nom', 'Perle');
    }
    // Le Ciel retrouvé : des étoiles filantes passent au-dessus du Bourg.
    if (jeu.pouvoir('ciel') && this.royaume === 'bourg' && dehors) {
      const filante = () => {
        const vue = this.cameras.main.worldView;
        const x = vue.x + Math.random() * vue.width * 0.7, y = vue.y + Math.random() * vue.height * 0.35;
        const trait = this.add.rectangle(x, y, 18, 1, 0xfff6d0, 1).setAngle(26).setBlendMode(Phaser.BlendModes.ADD).setDepth(99990);
        const tete = this.add.image(x, y, 'icone:eclat').setScale(0.22).setTint(0xfff2b0).setBlendMode(Phaser.BlendModes.ADD).setDepth(99991);
        this.tweens.add({ targets: [trait, tete], x: x + 110, y: y + 54, alpha: 0, duration: 900, ease: 'Quad.easeIn', onComplete: () => { trait.destroy(); tete.destroy(); } });
        this.time.delayedCall(7000 + Math.random() * 9000, filante);
      };
      this.time.delayedCall(2500, filante);
    }
    void largeur;
  }

  private majPouvoirs(temps: number, delta: number, surGlace: boolean, enMarche: boolean) {
    const j = this.joueur;
    if (enMarche && temps > this.prochaineTrace) {
      if (this.traces && !surGlace && ctx.jeu.etat.options.petales) { this.traces.emitParticleAt(j.x + (Math.random() - 0.5) * 6, j.y + 6, 1); this.prochaineTrace = temps + 160; }
      if (this.givre && surGlace) { this.givre.emitParticleAt(j.x + (Math.random() - 0.5) * 4, j.y + 6, 2); this.prochaineTrace = temps + 50; }
    }
    if (this.perle) {
      // Perle se tient derrière le lapin, à petits pas, et regarde dans sa direction.
      const derriere = this.dir === 'gauche' ? 14 : this.dir === 'droite' ? -14 : 0;
      const dessus = this.dir === 'haut' ? 12 : this.dir === 'bas' ? -10 : 4;
      const cx = j.x + derriere, cy = j.y + 6 + dessus;
      const k = Math.min(1, delta / 1000 * 5);
      const dx = cx - this.perle.x, dy = cy - this.perle.y;
      if (Math.hypot(dx, dy) > 60) this.perle.setPosition(cx, cy);
      else this.perle.setPosition(this.perle.x + dx * k, this.perle.y + dy * k);
      if (Math.abs(dx) > 1) this.perle.setFlipX(dx < 0);
      this.perle.setDepth(this.perle.y + 2);
    }
  }

  /** Le Trousseau du gardien : H ramène devant le Foyer (dans le Bourg) ou au Bourg (ailleurs). */
  private async retourAuFoyer() {
    const jeu = ctx.jeu;
    if (!jeu.pouvoir('retour') || this.occupe || ctx.ui.panneauOuvert() || this.placement) return;
    if (this.royaume !== 'bourg') { this.voyager('bourg'); return; }
    const foyer = this.carte.chantiers.find((c) => c.id === 'foyer');
    if (!foyer) return;
    this.occupe = true;
    ctx.son('flute_3', 0.7);
    await ctx.ui.fondu();
    jeu.memoriserPosition(foyer.tx * TUILE + 8, foyer.ty * TUILE + 14);
    this.scene.restart({ depuis: null, interieur: false });
  }

  // ─── Le Lumen et Port-Fanal (v1.6) ──────────────────────────────────
  /** Vrai sur le chemin du quai (deux colonnes et leurs bords, du Port jusqu'au bout de la jetée). */
  private surQuai(tx: number, ty: number, large = 0) {
    const q = this.quai;
    return !!q && tx + large >= q.x0 - 1 && tx - large <= q.x1 + 1 && ty >= q.y0 && ty <= q.y1;
  }

  /** Sous le Port, un chemin de terre jusqu'à l'eau : ce qui y poussait est dégagé. */
  private degagerQuaiLumen() {
    const q = this.carte.quaiLumen;
    const chemins = this.carte.chemins;
    if (!q || !chemins) return;
    this.quai = q;
    const l = this.carte.l;
    for (let y = q.y0; y < q.mer; y++) for (let x = q.x0; x <= q.x1; x++) chemins[y * l + x] = Math.max(chemins[y * l + x], 1);
    this.carte.objets = this.carte.objets.filter((o) => !this.surQuai(o.tx, o.ty, o.gisement.sprite.largeur >= 2 ? 1 : 0));
  }

  /** La jetée de planches au-dessus de l'eau, et au bout : l'épave à la cale, puis le Lumen réparé. */
  private poserJeteeLumen(bord: Phaser.Tilemaps.TilemapLayer) {
    const q = this.quai!;
    const jeu = ctx.jeu;
    const planche = PROPS_SOLARIA.planches;
    ajouterCadre(this, planche);
    for (let y = q.mer; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++) {
      bord.removeTileAt(x, y);
      this.add.image(x * TUILE + 8, y * TUILE + 8, planche.cle, nomCadre(planche)).setDepth(-3);
    }
    // Des pieux de part et d'autre, tous les deux rangs.
    for (let y = q.mer; y <= q.y1; y += 2) for (const x of [q.x0 * TUILE + 1, (q.x1 + 1) * TUILE - 1]) {
      this.add.rectangle(x, y * TUILE + 10, 3, 9, 0x5b3b26).setDepth(-2);
      this.add.rectangle(x, y * TUILE + 6, 3, 2, 0x8a5f3c).setDepth(-2);
    }
    const x = q.bx * TUILE, y = q.by * TUILE, bout = (q.y1 + 1) * TUILE - 2;
    if (!jeu.ville.lumenPret()) {
      // L'épave attend à la cale : on lui apporte les matériaux du dernier chantier du Port.
      this.add.image(x, y, 'ville_objets', cadreVille(this, 'lumen_epave')).setOrigin(0.5, 1).setDepth(y);
      this.interactifs.push({ x: q.x1 * TUILE, y: bout, rayon: 26, libelle: () => 'E : L’épave du Lumen (chantier du Port)', agir: () => ctx.ui.ouvrirChantier('port') });
      return;
    }
    const lumen = this.add.image(x, y, 'ville_objets', cadreVille(this, 'lumen')).setOrigin(0.5, 1).setDepth(y);
    this.tweens.add({ targets: lumen, y: y + 1.5, angle: { from: -1, to: 1 }, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    lueurDouce(this, x + 10, y - 30, 0xffe9a8, 14, y + 1);
    this.interactifs.push({ x: q.x1 * TUILE, y: bout, rayon: 26, libelle: () => 'E : Embarquer sur le Lumen pour Port-Fanal', agir: () => this.prendreLeLumen('ville') });
  }

  /** Le Lumen fait la navette entre le Bourg et Port-Fanal, dans les deux sens, aussi souvent qu'on veut. */
  private async prendreLeLumen(vers: 'ville' | 'bourg') {
    const jeu = ctx.jeu;
    if (this.occupe || ctx.ui.panneauOuvert() || this.placement || this.deplacement || this.amenagement) return;
    if (vers === 'ville') {
      const r = jeu.ouvrirPortail('ville');
      if (!r.ok) { ctx.ui.message(r.message); ctx.son('boo_1', 0.5); return; }
    }
    this.occupe = true;
    (this.joueur.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.joueur.play(`repos_${this.dir}`, true);
    ctx.son('flute_3', 0.7);
    await ctx.ui.traversee(vers === 'ville' ? TRAVERSEE.aller : TRAVERSEE.retour, TRAVERSEE.duree, vers === 'bourg');
    const depuis = this.royaume;
    jeu.visiter(vers);
    this.scene.start('Monde', { depuis });
  }

  /** La Boutique a son intérieur : la journée de vente s'y joue (src/monde/Boutique.ts). */
  private async entrerBoutique() {
    if (this.occupe) return;
    this.occupe = true;
    (this.joueur.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    ctx.son('creak1', 0.6);
    ctx.jeu.memoriserPosition(this.joueur.x, this.joueur.y + 6);
    await ctx.ui.fondu();
    this.scene.start('Boutique');
  }

  /** Port-Fanal joue son propre air, synthétisé en direct (plus vif une fois la Centrale rallumée). */
  private musiqueVille() {
    const sm = this.sound;
    if (!(sm instanceof Phaser.Sound.WebAudioSoundManager)) { jouerMusique(this, 'calme2'); return; }
    const vif = ctx.jeu.etat.bonus.includes('ville_allumee') ? 1 : 0;
    if (orchestre.enCours() === 'ville') { orchestre.intensite(vif); return; }
    couperMusique(this);
    orchestre.jouer(sm.context, sm.destination, 'ville', { volume: ctx.jeu.etat.options.musique, niveauMin: vif });
  }

  /** Descendre au palier choisi dans le panneau des Mines. */
  private async entrerMines(p: number) {
    const jeu = ctx.jeu;
    if (this.occupe || !jeu.choisirPalier(p)) return;
    this.occupe = true;
    ctx.son('flute_3', 0.7);
    await ctx.ui.fondu();
    const depuis = this.royaume;
    jeu.visiter('mines');
    this.scene.start(sceneDuRoyaume('mines'), { depuis });
  }

  // ─── Esprit et créatures ────────────────────────────────────────────
  // ─── Le Grand Phare rallumé, et la fin de l'histoire ─────────────────
  private lanternePhare: { x: number; y: number } | null = null;

  /** La Lueur au sommet du phare : un grand halo qui respire et un faisceau qui tourne. */
  private feuDuPhare(x: number, y: number, portee = 1) {
    this.lanternePhare = { x, y };
    textureHalo(this);
    const halo = this.add.image(x, y, 'halo_doux').setTint(0xffe9a8).setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(140, 140).setAlpha(0.55).setDepth(100000);
    this.tweens.add({ targets: halo, alpha: 0.85, scale: halo.scale * 1.15, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const faisceau = this.add.graphics({ x, y }).setBlendMode(Phaser.BlendModes.ADD).setDepth(100000);
    const L = 420 * portee, E = 38 * portee;
    faisceau.fillStyle(0xfff3c4, 0.16).fillTriangle(0, 0, L, -E, L, E);
    faisceau.fillStyle(0xfff3c4, 0.16).fillTriangle(0, 0, -L, -E, -L, E);
    this.tweens.add({ targets: faisceau, angle: 360, duration: 9000, repeat: -1 });
    this.add.particles(x, y, 'icone:eclat', {
      lifespan: 2200, frequency: 260, speed: { min: 8, max: 26 }, scale: { start: 0.12, end: 0 },
      alpha: { start: 0.9, end: 0 }, tint: [0xffe9a8, 0xc79bff, 0xffffff], blendMode: Phaser.BlendModes.ADD,
    }).setDepth(100001);
  }

  /** Première visite du Bourg après avoir rallumé la Lueur : la caméra monte au phare, Mira parle, puis l'écran de fin. */
  private jouerFinale() {
    const jeu = ctx.jeu;
    const l = this.lanternePhare;
    if (!l) return;
    this.occupe = true;
    const cam = this.cameras.main;
    this.time.delayedCall(900, () => {
      cam.stopFollow();
      cam.pan(l.x, l.y + 40, 2200, 'Sine.easeInOut');
      this.time.delayedCall(2400, () => {
        cam.flash(900, 255, 240, 200);
        ctx.son('flute_1', 0.8);
        for (const [titre, texte] of MOTS_FINALE) ctx.ui.dialogue(titre, texte);
        ctx.ui.quandDialoguesFinis(() => {
          const e = jeu.etat;
          const codex = RESSOURCES.filter((r) => e.decouvert[r.id]).length;
          ctx.ui.finale([
            ['Bâtiments restaurés', `${jeu.etapesFaites()} étapes`],
            ['Royaumes ouverts', `${e.royaumesOuverts.length}`],
            ['Créatures apaisées', `${e.stats.apaisees}`],
            ['Codex', `${codex} / ${RESSOURCES.length}`],
            ['Étoiles ramassées', `${e.etoiles ?? 0}`],
            ['Objets fabriqués', `${Object.values(e.stats.fabriques).reduce((a, b) => a + b, 0)}`],
          ], () => {
            // New Game+ : la Lueur agrandit toutes les îles. On redessine le Bourg dans sa grande version.
            jeu.marquerFin();
            jeu.aAnnoncer.push(MOT_ETENDU);
            void ctx.ui.fondu().then(() => this.scene.restart({ depuis: null, interieur: false }));
          });
        });
      });
    });
  }

  private creerEsprit(tx: number, ty: number, bloquants: Phaser.GameObjects.Zone[]) {
    const x = tx * TUILE + 8, y = ty * TUILE + 8;
    const mira = this.add.sprite(x, y, 'fantome').play('fantome').setDepth(y + 8);
    // On ne traverse pas Mira : un petit corps à ses pieds, comme pour les habitants.
    const corps = this.add.zone(x, y + 4, 12, 8);
    this.physics.add.existing(corps, true);
    bloquants.push(corps);
    this.tweens.add({ targets: mira, y: y - 3, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.nomPnj(x, y - 14, 'Mira');
    this.lueurDouce(x, y, 0xcfe8ff);
    this.interactifs.push({
      x, y: y + 6, rayon: 18,
      libelle: () => 'E : Parler à Mira',
      agir: () => {
        const q = ctx.jeu.principale();
        if (q) ctx.ui.dialogue(q.titre, q.texte);
        else ctx.ui.dialogue('Mira', 'Le Bourg renaît grâce à toi. Reviens chaque jour : la Flamme du Foyer compte sur toi.');
      },
    });
  }

  /** Maisonnette d'un habitant (toujours là), et l'habitant devant sa porte une fois arrivé. */
  private creerMaison(m: Carte['maisons'][number], bloquants: Phaser.GameObjects.Zone[]) {
    const jeu = ctx.jeu;
    const p = PNJ[m.pnj];
    const hx = m.x0 * TUILE, hy = m.y0 * TUILE;
    const bas = hy + m.h * TUILE, milieu = hx + m.l * TUILE / 2;
    this.add.image(milieu, bas, m.vue.cle, nomCadre(cadreVue(m.vue))).setOrigin(0.5, 1 - (m.vue.pied ?? 0) / m.vue.px[3]).setDepth(bas);
    const hm = Math.min(40, Math.round(m.vue.px[3] * 0.38));
    const ville = m.vue.cle === 'ville_objets' ? nomVille(m.vue.px) : undefined;
    if (ville) bloquerBatiment(this, ville, milieu, bas, hm, bloquants);
    else {
      const z = this.add.zone(milieu, bas - hm / 2 - 2, m.vue.px[2] - 12, hm);
      this.physics.add.existing(z, true);
      bloquants.push(z);
    }
    if (!p.visuel) return;
    if (jeu.pnjPresent(p.id)) { this.creerHabitant(m, bloquants); return; }
    // Pas encore là : il arrive dès que sa condition est remplie, sans recharger la carte.
    const guetter = () => {
      if (!jeu.pnjPresent(p.id)) return;
      jeu.bus.off('change', guetter);
      this.creerHabitant(m, bloquants, true);
      const ou = this.royaume === 'ville' ? 'à Port-Fanal ! Va lui dire bonjour devant chez lui.' : 'au Bourg ! Va lui dire bonjour près de sa maisonnette.';
      jeu.bus.emit('toast', { texte: `${p.nom} s’installe ${ou}`, icone: 'carnet', type: 'rare' });
    };
    jeu.bus.on('change', guetter);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => jeu.bus.off('change', guetter));
  }

  private creerHabitant(m: Carte['maisons'][number], bloquants: Phaser.GameObjects.Zone[], tardif = false) {
    const jeu = ctx.jeu;
    const p = PNJ[m.pnj];
    if (!p.visuel) return;
    const hx = m.x0 * TUILE;
    // Devant la porte, un peu à côté du seuil.
    const k = p.visuel.echelle ?? 1;
    const x = hx + m.l * TUILE / 2 + 18, y = (m.ty + 1) * TUILE + 4;
    const s = this.add.sprite(x, y, p.visuel.cle, p.visuel.repos[0]).setOrigin(0.5, 1).setScale(k).play(`pnj_${p.id}`).setDepth(y);
    s.anims.setProgress(Math.random());
    // Le corps monte jusqu'au mur de la maisonnette : on ne se glisse plus entre l'habitant et sa maison.
    const mur = (m.y0 + m.h) * TUILE - 2;
    const corps = this.add.zone(x, (mur + y) / 2, Math.min(24, p.visuel.l * k - 6), y - mur);
    this.physics.add.existing(corps, true);
    bloquants.push(corps);
    // Arrivé en cours de partie : le collisionneur du joueur est déjà créé, on en ajoute un.
    if (tardif) this.physics.add.collider(this.joueur, corps);
    const tete = y - p.visuel.h * k * 0.7;
    this.nomPnj(x, tete, p.nom);
    this.positionsPnj.set(p.id, { x, y: y - 12 });
    const bulle = this.add.image(x, tete - 9, 'bulles', BULLE.exclamation).setOrigin(0.5, 1).setDepth(100000).setVisible(false);
    this.tweens.add({ targets: bulle, y: bulle.y - 2, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const majBulle = () => {
      const etat = jeu.etatPnj(p.id);
      bulle.setVisible(etat !== 'rien');
      if (etat !== 'rien') bulle.setFrame(etat === 'nouvelle' ? BULLE.exclamation : etat === 'prete' ? BULLE.etoiles : BULLE.points);
    };
    majBulle();
    jeu.bus.on('change', majBulle);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => jeu.bus.off('change', majBulle));
    this.interactifs.push({
      x, y: y - 4, rayon: 22,
      libelle: () => {
        const etat = jeu.etatPnj(p.id);
        if (p.activite && etat !== 'prete') return `E : parler à ${p.nom} (${etat === 'nouvelle' ? 'une demande pour toi' : nomActivite(p.activite)})`;
        if (p.id === PNJ_RUNIER && etat === 'rien') return `E : les runes de ${p.nom} (acheter, revendre, fondre)`;
        return etat === 'prete' ? `E : rendre la quête à ${p.nom}` : etat === 'nouvelle' ? `E : parler à ${p.nom} (une demande pour toi)` : `E : parler à ${p.nom}`;
      },
      agir: () => {
        s.setFlipX(this.joueur.x < s.x !== (p.visuel!.l > 16));
        // Le marchand de runes : son étal, sauf s'il a une quête à confier ou à reprendre.
        if (p.id === PNJ_RUNIER && jeu.etatPnj(p.id) === 'rien') { ctx.ui.ouvrirRunier(); return; }
        if (p.activite) { parlerActivite(this.hote(bloquants), p.id); return; }
        const r = jeu.parlerPnj(p.id);
        ctx.ui.dialogue(r.titre, r.texte, p.id);
      },
    });
  }

  private creerCreature(id: string, tx: number, ty: number, index: number) {
    const c = CREATURE[id];
    const v = c.visuel;
    const jeu = ctx.jeu;
    const cle = `${this.royaume}:c${index}`;
    // `base` porte la position au sol ; le sprite y ajoute un flottement pour les esprits.
    const base = { x: tx * TUILE + 8, y: ty * TUILE + 8 };
    const phase = Math.random() * 10;
    const s = this.add.sprite(base.x, base.y, v.cle, 0).play(v.repos);
    if (v.teinte) s.setTint(Phaser.Display.Color.HexStringToColor(v.teinte).color);
    if (v.alpha) s.setAlpha(v.alpha);
    const halo = v.flotte && v.teinte
      ? this.add.circle(base.x, base.y, 9, Phaser.Display.Color.HexStringToColor(v.teinte).color, 0.18).setBlendMode(Phaser.BlendModes.ADD)
      : null;
    const bulle = this.add.image(s.x, s.y, 'bulles', BULLE.coeur).setOrigin(0.5, 1).setScale(0.8).setVisible(false);
    const suivre = (temps: number) => {
      const flotte = v.flotte ? Math.sin(temps / 520 + phase) * 2.5 - 4 : 0;
      s.setPosition(base.x, base.y + flotte).setDepth(base.y + 6);
      halo?.setPosition(s.x, s.y).setDepth(s.depth - 1);
      bulle.setPosition(s.x, s.y - 7).setDepth(s.depth + 1);
      if (this.joueur) majBulleCreature(bulle, jeu.enRepos(cle), Phaser.Math.Distance.Between(this.joueur.x, this.joueur.y, s.x, s.y));
    };
    this.events.on(Phaser.Scenes.Events.UPDATE, (temps: number) => suivre(temps));

    const promener = () => {
      if (!s.active) return;
      const angle = Math.random() * Math.PI * 2, dist = (v.distance ?? 30) * (0.4 + Math.random() * 0.6);
      const nx = base.x + Math.cos(angle) * dist, ny = base.y + Math.sin(angle) * dist;
      const ttx = Math.floor(nx / TUILE), tty = Math.floor(ny / TUILE);
      const libre = this.carte.terre[tty * this.carte.l + ttx] === 1
        && !this.objets.some((o) => o.gisement.bloque && Math.abs(o.bx - nx) < 12 && Math.abs(o.by - 4 - ny) < 10);
      if (libre) {
        // Les planches regardent vers la gauche, sauf celles des esprits qui regardent à droite.
        s.setFlipX(v.flotte || v.droite ? nx < base.x : nx > base.x);
        if (v.deplacement) s.play(v.deplacement);
        this.tweens.add({
          targets: base, x: nx, y: ny, duration: v.flotte ? 2200 : 520, ease: 'Sine.easeInOut',
          onComplete: () => { if (v.deplacement) s.play(v.repos); },
        });
      }
      this.time.delayedCall((v.flotte ? 2600 : 1800) + Math.random() * 3000, promener);
    };
    this.time.delayedCall(Math.random() * 2000, promener);
    const it: Interactif = {
      x: base.x, y: base.y, rayon: 14,
      libelle: () => jeu.enRepos(cle) ? `${c.nom} — apaisé·e` : `E : Apaiser — ${c.nom} (${c.souffle} souffle)`,
      agir: () => {
        const r = jeu.apaiser(cle, c);
        if (!r.ok) { ctx.ui.message(r.raison!); return; }
        ctx.son('flute_2', 0.6);
        envolerIcone(this, c.essence, s.x, s.y - 8, 0, c.quantite);
        this.tweens.add({ targets: s, scaleY: 0.8, duration: 120, yoyo: true, repeat: 2 });
      },
    };
    this.interactifs.push(it);
    // L'interactif suit la créature.
    this.events.on(Phaser.Scenes.Events.UPDATE, () => { it.x = base.x; it.y = base.y; });
  }

  private ajouterAbeilles(x: number, y: number) {
    const abeilles: Phaser.GameObjects.Sprite[] = [];
    for (let n = 0; n < 3; n++) {
      const b = this.add.sprite(x, y, 'abeille').play('abeille').setDepth(y + 40).setScale(0.8);
      const r = 10 + n * 5, v = 2600 + n * 700;
      const tw = this.tweens.addCounter({
        from: 0, to: Math.PI * 2, duration: v, repeat: -1,
        onUpdate: (tw) => { const a = tw.getValue()! + n * 2; b.setPosition(x + Math.cos(a) * r, y + Math.sin(a * 2) * 5 - 4); b.setFlipX(Math.sin(a) > 0); },
      });
      b.once(Phaser.GameObjects.Events.DESTROY, () => tw.remove());
      abeilles.push(b);
    }
    return abeilles;
  }

  // ─── Meubles du Bourg ───────────────────────────────────────────────
  private caseIndex(tx: number, ty: number) { return ty * this.carte.l + tx; }

  /** Cases réservées : bâtiments et leur seuil, portails, Mira, clairières, gisements et décors. */
  private marquerOccupees(sauf?: { tx: number; ty: number }) {
    const c = this.carte;
    const marquer = (x0: number, y0: number, x1: number, y1: number) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.occupees.add(this.caseIndex(x, y));
    };
    for (const ch of c.chantiers) {
      const s = CHANTIER[ch.id].sprite;
      const demi = Math.ceil(s.l / TUILE / 2), haut = Math.ceil(s.h / TUILE);
      marquer(ch.tx - demi, ch.ty - haut, ch.tx + demi, ch.ty + 1);
    }
    for (const p of c.portails) marquer(p.tx - 1, p.ty - 1, p.tx + 1, p.ty + 2);
    if (c.esprit) marquer(c.esprit.tx - 1, c.esprit.ty - 1, c.esprit.tx + 1, c.esprit.ty + 1);
    for (const m of c.maisons) marquer(m.x0, m.y0, m.x0 + m.l - 1, m.y0 + m.h + 1);
    if (c.place) marquer(c.place.x0, c.place.y0, c.place.x1, c.place.y1);
    if (c.maisonJoueur) {
      const v = NIVEAUX_MAISON[NIVEAUX_MAISON.length - 1].vue.px;
      const demi = Math.ceil(v[2] / TUILE / 2);
      marquer(c.maisonJoueur.tx - demi, c.maisonJoueur.ty - Math.ceil(v[3] / TUILE), c.maisonJoueur.tx + demi, c.maisonJoueur.ty + 1);
    }
    if (c.etang) for (const k of casesPonton(c)) marquer(k.tx - 1, k.ty, k.tx + 2, k.ty + 2);
    for (const cl of c.clairieres) marquer(cl.x0 - 1, cl.y0 - 1, cl.x0 + cl.l, cl.y0 + cl.h + 1);
    for (const o of c.objets) {
      if (o === sauf) continue;
      const large = o.gisement.sprite.largeur >= 2 ? 1 : 0;
      marquer(o.tx - large, o.ty, o.tx + large, o.ty);
    }
    for (const d of c.decors) if (d !== sauf) marquer(d.tx, d.ty, d.tx, d.ty);
    if (this.quai) marquer(this.quai.x0 - 1, this.quai.y0, this.quai.x1 + 1, this.quai.mer - 1);
  }

  // ─── Aménager l'île : la vue du dessus (src/monde/amenagement.ts) ───
  /** Le bouton à l'écran (clavier, souris, manette ; au tactile, c'est le bouton ✥ du haut) : ouvre, puis referme la vue. */
  private boutonAmenager(basculer: () => void) {
    const bouton = document.createElement('button');
    bouton.id = 'bouton-amenager';
    const rendre = () => {
      const ouvert = !!this.amenagement;
      const t = entrees.mode === 'manette' ? glyphe('LB') : '<kbd>M</kbd>';
      const html = `<span class="icone">${ouvert ? '✓' : '✥'}</span> ${ouvert ? 'Terminer l’aménagement' : 'Aménager l’île'} ${t}`;
      if (bouton.innerHTML !== html) bouton.innerHTML = html;
    };
    rendre();
    bouton.addEventListener('click', () => { basculer(); rendre(); });
    document.querySelector('#ui')!.append(bouton);
    const minuteur = this.time.addEvent({ delay: 250, loop: true, callback: rendre });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { bouton.remove(); minuteur.remove(); });
    // Une fois : Mira montre le nouveau mode à ceux qui ne connaissaient que le déplacement un par un (R).
    if (!localStorage.getItem('lueur.astuce-amenager')) {
      localStorage.setItem('lueur.astuce-amenager', '1');
      this.time.delayedCall(2500, () => {
        const geste = entrees.mode === 'manette' ? 'LB' : entrees.mode === 'tactile' ? 'le bouton ✥ en haut' : 'M (ou le bouton en bas à gauche)';
        ctx.ui.dialogue('Mira', `Maintenant que le phare brille, tu peux réaménager tout le Bourg ! Appuie sur ${geste} : tu verras l’île d’en haut, et tu pourras glisser les arbres, les rochers et les fleurs où tu veux.`);
      });
    }
  }

  private ouvrirAmenagement() {
    const jeu = ctx.jeu;
    if (this.amenagement || this.placement || this.deplacement || this.occupe || this.interieur) return;
    if (this.royaume !== 'bourg' || !jeu.peutDeplacer() || !this.mobiles.length || ctx.ui.panneauOuvert()) return;
    (this.joueur.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.elan.set(0, 0);
    this.joueur.play(`repos_${this.dir}`, true);
    this.cible = null;
    this.amenagement = new Amenagement({
      scene: this, carte: this.carte, mobiles: this.mobiles, touches: this.touches,
      recalculer: (sauf) => { this.occupees = new Set(); this.marquerOccupees(sauf); },
      caseLibre: (tx, ty) => this.caseLibre(tx, ty),
      caseJoueur: () => ({ tx: Math.floor(this.joueur.x / TUILE), ty: Math.floor(this.joueur.y / TUILE) }),
      fin: (bouge) => {
        this.amenagement = null;
        if (bouge) ctx.ui.message(bouge > 1 ? `${bouge} éléments ont changé de place.` : 'Un élément a changé de place.');
        // On redessine le Bourg : collisions, cases prises, profondeurs et caméra repartent du nouveau plan.
        jeu.memoriserPosition(this.joueur.x, this.joueur.y);
        this.scene.restart({ depuis: null, interieur: false });
      },
    });
  }

  private caseLibre(tx: number, ty: number, sauf?: MeublePose): boolean {
    const c = this.carte;
    if (tx < 1 || ty < 1 || tx >= c.l - 1 || ty >= c.h - 1) return false;
    const k = this.caseIndex(tx, ty);
    if (!c.terre[k] || c.tuiles[k] < 0 || this.occupees.has(k)) return false;
    if (this.porte && tx === this.porte.tx && ty >= this.porte.ty - 1) return false;
    for (const m of ctx.jeu.etat.meubles) {
      if (m === sauf || !!m.lieu !== this.interieur) continue;
      const p = MEUBLE[m.id].pieds;
      if (tx >= m.tx && tx < m.tx + p.l && ty >= m.ty && ty < m.ty + p.h) return false;
    }
    return true;
  }

  /** La planche et le cadre d'un meuble ; la Pierre des songes prend la forme de son éveil. */
  private imageMeuble(id: string) {
    const pl = plancheMeuble(MEUBLE[id].cadre);
    return id === PIERRE_DES_SONGES ? { ...pl, cadre: ctx.jeu.eveilPierre() - 1 } : pl;
  }

  private creerMeuble(m: MeublePose) {
    const jeu = ctx.jeu;
    const def = MEUBLE[m.id];
    if (!def) return;
    const x = (m.tx + def.pieds.l / 2) * TUILE, y = (m.ty + def.pieds.h) * TUILE;
    const objets: Phaser.GameObjects.GameObject[] = [];
    const pl = this.imageMeuble(m.id);
    const img = this.add.image(x, y, pl.cle, pl.cadre).setOrigin(0.5, 1).setDepth(def.traversable ? -4 : y);
    objets.push(img);
    const pierre = m.id === PIERRE_DES_SONGES ? parerPierre(this, img, x, y, () => this.joueur) : null;
    if (pierre) objets.push(...pierre.objets);
    const halo = !pierre && def.lueur ? lueurDouce(this, x, y - 8, Phaser.Display.Color.HexStringToColor(def.lueur).color, 18) : null;
    if (halo) objets.push(halo);
    if (!def.traversable) {
      const z = this.add.zone(x, y - def.pieds.h * 6, pierre?.pied ?? def.pieds.l * TUILE - 4, def.pieds.h * TUILE - 6);
      this.meublesCorps.add(z);
      objets.push(z);
    }
    objets.push(...parerMeuble(this, m, img, x, y));
    if (m.id === 'ruche_jardin') objets.push(...this.ajouterAbeilles(x, y - 18));
    const nom = RESSOURCE[m.id]?.nom ?? m.id;
    const index = () => jeu.etat.meubles.indexOf(m);
    const u = def.usage;
    if (u?.type === 'lampe') majLampe(m, img, halo);
    if (u?.type === 'objet' && u.genre === 'courrier') objets.push(guetterCourrier(this, img));
    if (u?.type === 'objet' && u.genre === 'banniere') objets.push(...parerBanniere(this, m, img));
    const interactif: Interactif = {
      x, y: y - 4, rayon: 12 + def.pieds.l * 4 + (pierre ? pierre.pied / 4 : 0),
      libelle: () => {
        const r = `R : ranger`;
        if (!u) return `${nom} · ${r}`;
        if (u.type === 'lampe') return `E : ${m.eteint ? 'allumer' : 'éteindre'} · ${r}`;
        if (u.type === 'objet') return `${libelleObjet(m, u.genre, u.verbe)} · ${r}`;
        if (u.type === 'repos') return u.lit ? `E : faire une sieste · ${r}` : `E : t’asseoir · ${r}`;
        if (u.type === 'avis') return `E : lire le panneau des avis · ${r}`;
        if (u.type === 'songes') {
          const offre = jeu.pierresAOffrir()[0];
          return offre ? `E : offrir ${RESSOURCE[offre.pierre].nom.replace(/^Pierre/, 'la Pierre')} · ${r}` : `E : toucher la Pierre des songes · ${r}`;
        }
        if (u.type === 'ciel') return `E : regarder dans la Lunette · ${r}`;
        if (u.type === 'secret') return `E : ${u.verbe} · ${r}`;
        const n = jeu.produitPret(index());
        const produit = RESSOURCE[u.ressource].nom.toLowerCase();
        if (n) return `E : ramasser ${n} × ${produit} · ${r}`;
        return `${nom} : ${produit} dans ${Math.ceil(jeu.prochaineProduction(index()) / 60000)} min · ${r}`;
      },
      agir: () => {
        if (!u) return; // un tapis : on marche dessus, c'est déjà beaucoup
        if (u.type === 'repos') seReposer(this, this.joueur, u.lit);
        else if (u.type === 'lampe') basculerLampe(this, m, img, halo);
        else if (u.type === 'objet') agirObjet(this, m, u.genre, img);
        else if (u.type === 'avis') {
          ctx.ui.message(jeu.changerQueteDuJour().message);
        } else if (u.type === 'songes') {
          if (jeu.pierresAOffrir().length) { this.offrirPierre(img); return; }
          // Une seule pierre pour tous les songes : elle rouvre sur le dernier choisi.
          const choisi = jeu.etat.songes.choisi;
          ctx.ui.ouvrirSonges(jeu.songesOuverts().includes(choisi) ? choisi : u.songe);
        } else if (u.type === 'ciel') {
          ctx.ui.ouvrirCiel();
        } else if (u.type === 'secret') {
          agirMeubleSecret(this, m.id, img, this.joueur);
        } else {
          const n = jeu.recolterMeuble(index());
          if (n) envolerIcone(this, u.ressource, x, y - 16, 0, n);
        }
      },
      ranger: () => {
        jeu.rangerMeuble(index());
        this.retirerMeuble(m);
        if (m.id === 'boite_musique') jouerMusique(this, this.musiqueDuLieu());
        ctx.ui.message(`${nom} rangé dans ton sac.`);
      },
    };
    this.interactifs.push(interactif);
    this.meublesVivants.set(m, { objets, interactif });
  }

  /** La Pierre des songes boit une pierre du sac et change de forme sous nos yeux. */
  private offrirPierre(img: Phaser.GameObjects.Image) {
    const songe = ctx.jeu.offrirPierre();
    if (!songe) return;
    this.occupe = true;
    (this.joueur.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    eveillerPierre(this, songe, img, this.joueur, () => {
      let neuve: Phaser.GameObjects.Image | null = null;
      for (const m of [...this.meublesVivants.keys()].filter((k) => k.id === PIERRE_DES_SONGES)) {
        const ici = this.meublesVivants.get(m)!.objets[0] === img;
        this.retirerMeuble(m);
        this.creerMeuble(m);
        if (ici) neuve = this.meublesVivants.get(m)!.objets[0] as Phaser.GameObjects.Image;
      }
      this.occupe = false;
      ctx.ui.message(`Ta Pierre des songes change de forme ! Un nouveau songe s’ouvre : ${SONGE[songe].nom}.`);
      return neuve;
    });
  }

  private retirerMeuble(m: MeublePose) {
    const v = this.meublesVivants.get(m);
    if (!v) return;
    for (const o of v.objets) o.destroy();
    this.interactifs = this.interactifs.filter((i) => i !== v.interactif);
    this.meublesVivants.delete(m);
  }

  private commencerPlacement(id: string) {
    const def = MEUBLE[id];
    if (!def || this.royaume !== 'bourg') return;
    if (def.ou === 'dedans' && !this.interieur) { ctx.ui.message(`${RESSOURCE[id]?.nom ?? id} va dans ta maison : entre chez toi pour le poser.`); return; }
    if (def.ou === 'dehors' && this.interieur) { ctx.ui.message(`${RESSOURCE[id]?.nom ?? id} se pose dehors, dans le Bourg.`); return; }
    if (songeDeLaPierre(id)) { ctx.ui.message(`${RESSOURCE[id]?.nom ?? id} ne se pose pas : touche ta Pierre des songes pour la lui offrir.`); return; }
    this.finirPlacement();
    const pl = this.imageMeuble(id);
    const fantome = this.add.image(0, 0, pl.cle, pl.cadre).setOrigin(0.5, 1).setAlpha(0.75).setDepth(99000);
    const cases: Phaser.GameObjects.Rectangle[] = [];
    for (let k = 0; k < def.pieds.l * def.pieds.h; k++) cases.push(this.add.rectangle(0, 0, TUILE - 2, TUILE - 2, 0x8fc46a, 0.35).setOrigin(0).setDepth(98999).setStrokeStyle(1, 0xffffff, 0.8));
    this.placement = { id, fantome, cases, tx: 0, ty: 0, ok: false, souris: false };
    document.body.classList.add('placement');
    this.majPlacement();
  }

  /** Le point du monde sous la souris (la vue bouge avec le lapin : on le recalcule à chaque image). */
  private pointVise() {
    const souris = this.input.mousePointer ?? this.input.activePointer;
    return souris.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
  }

  private majPlacement() {
    const pl = this.placement;
    if (!pl) return;
    const def = MEUBLE[pl.id];
    let tx: number, ty: number;
    if (pl.souris) {
      const p = pl.doigt ?? this.pointVise();
      tx = Math.floor(p.x / TUILE - (def.pieds.l - 1) / 2);
      ty = Math.floor(p.y / TUILE - (def.pieds.h - 1));
    } else {
      const avant = { bas: [0, 2], haut: [0, -2], gauche: [-2, 0], droite: [2, 0] }[this.dir];
      tx = Math.floor(this.joueur.x / TUILE) + avant[0];
      ty = Math.floor(this.joueur.y / TUILE) + avant[1];
    }
    const joueurX = Math.floor(this.joueur.x / TUILE), joueurY = Math.floor(this.joueur.y / TUILE);
    let ok = true;
    let k = 0;
    for (let dy = 0; dy < def.pieds.h; dy++) for (let dx = 0; dx < def.pieds.l; dx++) {
      const cx = tx + dx, cy = ty + dy;
      const libre = this.caseLibre(cx, cy) && !(cx === joueurX && cy === joueurY);
      ok &&= libre;
      pl.cases[k++].setPosition(cx * TUILE + 1, cy * TUILE + 1).setFillStyle(libre ? 0x8fc46a : 0xf07a5a, 0.4);
    }
    pl.tx = tx; pl.ty = ty; pl.ok = ok;
    pl.fantome.setPosition((tx + def.pieds.l / 2) * TUILE, (ty + def.pieds.h) * TUILE).setTint(ok ? 0xffffff : 0xff8f8f);
  }

  private confirmerPlacement() {
    const pl = this.placement;
    if (!pl) return;
    if (!pl.ok) { ctx.son('boo_1', 0.4); ctx.ui.message(this.interieur ? 'Pas ici : choisis une case de parquet libre.' : 'Pas ici : choisis une case d’herbe libre.'); return; }
    const jeu = ctx.jeu;
    if (!jeu.poserMeuble(pl.id, pl.tx, pl.ty, this.interieur ? 'maison' : undefined)) { this.finirPlacement(); return; }
    const pose = jeu.etat.meubles[jeu.etat.meubles.length - 1];
    this.creerMeuble(pose);
    if (pose.id === 'boite_musique') jouerMusique(this, this.musiqueDuLieu());
    // Deux objets faits l'un pour l'autre se touchent : un secret s'ouvre, ou l'air frémit s'il manque une pièce.
    const montages = jeu.secrets.verifierMontages();
    montages.forEach((p) => animerMontage(this, p));
    if (!montages.length && jeu.secrets.fremit(pose)) fremir(this, pose);
    const encore = jeu.a(pl.id) > 0 && !montages.length;
    const id = pl.id;
    this.finirPlacement();
    if (encore) this.commencerPlacement(id);
  }

  private finirPlacement() {
    const pl = this.placement;
    if (!pl) return;
    pl.fantome.destroy();
    for (const c of pl.cases) c.destroy();
    this.placement = null;
    document.body.classList.remove('placement');
    ctx.ui.invite(null);
  }

  // ─── Déplacer arbres, rochers et décors (Bourg étendu) ──────────────
  private commencerDeplacement(cle: string, sprite: SpriteDef, origine: Phaser.GameObjects.Image, tx: number, ty: number) {
    if (this.deplacement || this.placement) return;
    const largeur = sprite.largeur >= 2 ? 3 : 1;
    // Ses propres cases se libèrent le temps du déplacement.
    const liberees: number[] = [];
    for (let dx = -(largeur >> 1); dx <= largeur >> 1; dx++) {
      const k = this.caseIndex(tx + dx, ty);
      if (this.occupees.delete(k)) liberees.push(k);
    }
    origine.setAlpha(0.3);
    const fantome = this.add.image(0, 0, sprite.cle, nomCadre(sprite)).setOrigin(0.5, 1).setAlpha(0.8).setDepth(99000);
    const cases: Phaser.GameObjects.Rectangle[] = [];
    for (let k = 0; k < largeur; k++) cases.push(this.add.rectangle(0, 0, TUILE - 2, TUILE - 2, 0x8fc46a, 0.35).setOrigin(0).setDepth(98999).setStrokeStyle(1, 0xffffff, 0.8));
    this.deplacement = { cle, largeur, fantome, cases, origine, liberees, tx, ty, ok: false, souris: false };
    document.body.classList.add('placement');
    ctx.son('cloth1', 0.5);
    this.majDeplacement();
  }

  private majDeplacement() {
    const d = this.deplacement;
    if (!d) return;
    let tx: number, ty: number;
    if (d.souris) {
      const p = d.doigt ?? this.pointVise();
      tx = Math.floor(p.x / TUILE);
      ty = Math.floor(p.y / TUILE);
    } else {
      const avant = { bas: [0, 2], haut: [0, -2], gauche: [-2, 0], droite: [2, 0] }[this.dir];
      tx = Math.floor(this.joueur.x / TUILE) + avant[0];
      ty = Math.floor(this.joueur.y / TUILE) + avant[1];
    }
    const jx = Math.floor(this.joueur.x / TUILE), jy = Math.floor(this.joueur.y / TUILE);
    let ok = true;
    d.cases.forEach((c, k) => {
      const cx = tx - (d.largeur >> 1) + k;
      const libre = this.caseLibre(cx, ty) && !(cx === jx && ty === jy);
      ok &&= libre;
      c.setPosition(cx * TUILE + 1, ty * TUILE + 1).setFillStyle(libre ? 0x8fc46a : 0xf07a5a, 0.4);
    });
    d.tx = tx; d.ty = ty; d.ok = ok;
    d.fantome.setPosition(tx * TUILE + TUILE / 2, (ty + 1) * TUILE).setTint(ok ? 0xffffff : 0xff8f8f);
  }

  private confirmerDeplacement() {
    const d = this.deplacement;
    if (!d) return;
    if (!d.ok) { ctx.son('boo_1', 0.4); ctx.ui.message('Pas ici : choisis une case d’herbe libre.'); return; }
    const jeu = ctx.jeu;
    jeu.deplacer(d.cle, d.tx, d.ty);
    this.finirDeplacement(false);
    // On redessine le Bourg : collisions, cases prises et profondeur suivent le nouvel emplacement.
    jeu.memoriserPosition(this.joueur.x, this.joueur.y);
    this.scene.restart({ depuis: null, interieur: false });
  }

  private finirDeplacement(annule: boolean) {
    const d = this.deplacement;
    if (!d) return;
    d.fantome.destroy();
    for (const c of d.cases) c.destroy();
    if (annule) { d.origine.setAlpha(1); for (const k of d.liberees) this.occupees.add(k); }
    this.deplacement = null;
    document.body.classList.remove('placement');
    ctx.ui.invite(null);
  }

  private async entrerSonge(songe: SongeId) {
    if (this.occupe) return;
    this.occupe = true;
    ctx.jeu.memoriserPosition(this.joueur.x, this.joueur.y);
    ctx.son('flute_1', 0.7);
    await ctx.ui.fondu();
    this.scene.start('Songe', { songe });
  }

  // ─── Boucle ─────────────────────────────────────────────────────────
  update(temps: number, delta = 16.7) {
    const jeu = ctx.jeu;
    this.majGuide();
    const t = this.touches;
    const corps = this.joueur.body as Phaser.Physics.Arcade.Body;
    const bloque = ctx.ui.panneauOuvert();
    if (this.amenagement) {
      // La vue du dessus : le lapin attend, la caméra et le curseur sont à l'aménagement.
      corps.setVelocity(0, 0);
      this.actionDemandee = false; this.rangerDemande = false;
      this.amenagement.maj(delta);
      return;
    }
    let vx = 0, vy = 0;
    if (!bloque && !this.occupe) {
      if (t.LEFT.isDown || t.Q.isDown || t.A.isDown) vx -= 1;
      if (t.RIGHT.isDown || t.D.isDown) vx += 1;
      if (t.UP.isDown || t.Z.isDown || t.W.isDown) vy -= 1;
      if (t.DOWN.isDown || t.S.isDown) vy += 1;
      // Stick, croix ou joystick tactile : un stick à demi penché fait marcher moins vite.
      const a = entrees.axe();
      vx += a.x; vy += a.y;
    }
    const force = Math.min(1, Math.hypot(vx, vy) * 1.15);
    const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(this.vitesse * force);
    const glace = this.carte.glace;
    const surGlace = !!glace && !this.occupe && !!glace[Math.floor((this.joueur.y + 3) / TUILE) * this.carte.l + Math.floor(this.joueur.x / TUILE)];
    if (surGlace) {
      // Sur la glace, on garde son élan : la direction voulue ne reprend la main que peu à peu.
      const voulu = v.clone().scale(this.vitesseGlace / this.vitesse);
      const f = 1 - Math.pow(1 - this.glisse, Math.min(delta, 50) / 16.7); // même glisse à 60 ou 144 images/s
      this.elan.x += (voulu.x - this.elan.x) * f;
      this.elan.y += (voulu.y - this.elan.y) * f;
      if (corps.blocked.left || corps.blocked.right) this.elan.x = 0;
      if (corps.blocked.up || corps.blocked.down) this.elan.y = 0;
      if (this.elan.length() < 4 && !vx && !vy) this.elan.set(0, 0);
      corps.setVelocity(this.elan.x, this.elan.y);
    } else {
      this.elan.copy(v);
      corps.setVelocity(v.x, v.y);
    }
    // L'Élan : une ruée sur Maj, quand la Course a atteint le niveau 5.
    const course = jeu.niveauAptitude('course');
    if (!bloque && !this.occupe && course >= NIVEAU_ELAN && !this.ateliers?.enConstruction() && (t.SHIFT.isDown || entrees.tenu('elan')) && temps >= this.ruee.pret && (vx || vy)) {
      const d = new Phaser.Math.Vector2(vx, vy).normalize();
      this.ruee = { pret: temps + dureeRecharge(course), fin: temps + 170, x: d.x, y: d.y };
      ctx.son('cloth1', 0.35);
    }
    if (temps < this.ruee.fin) {
      corps.setVelocity(this.ruee.x * this.vitesse * 3.2, this.ruee.y * this.vitesse * 3.2);
      this.joueur.setAlpha(0.7);
    } else if (this.joueur.alpha < 1 && !this.deplacement) this.joueur.setAlpha(1);
    // La marche fait monter la Course (on compte la distance, on l'envoie de temps en temps).
    if (vx || vy) {
      this.pasEnAttente += Math.hypot(corps.velocity.x, corps.velocity.y) * Math.min(delta, 50) / 1000;
      if (this.pasEnAttente > 400) { jeu.pratiquer('course', Math.round(this.pasEnAttente)); this.pasEnAttente = 0; }
    }
    if (vx || vy) {
      this.dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'gauche' : 'droite') : (vy < 0 ? 'haut' : 'bas');
      if (!this.occupe) this.joueur.play(`marche_${this.dir}`, true);
      if (temps > this.prochainPas) {
        this.prochainPas = temps + 330;
        ctx.son(`footstep0${Math.floor(Math.random() * 4)}`, 0.18);
      }
    } else if (!this.occupe) {
      this.joueur.play(`repos_${this.dir}`, true);
    }
    this.joueur.setDepth(this.joueur.y + 4);
    this.majPouvoirs(temps, delta, surGlace, !!(vx || vy));
    if (this.deplacement) {
      this.majDeplacement();
      if (this.actionDemandee) { this.actionDemandee = false; this.confirmerDeplacement(); }
      this.rangerDemande = false;
      ctx.ui.invite(bloque ? null : this.deplacement?.ok ? 'Clic ou E : déplacer ici · Clic droit ou Échap : annuler' : 'Pas ici : la case est prise · Clic droit ou Échap : annuler');
      return;
    }
    if (this.placement) {
      this.majPlacement();
      if (this.actionDemandee) { this.actionDemandee = false; this.confirmerPlacement(); }
      this.rangerDemande = false;
      ctx.ui.invite(bloque ? null : this.placement?.ok ? 'Clic ou E : poser ici · Clic droit ou Échap : annuler' : 'Pas ici : la case est prise · Clic droit ou Échap : annuler');
      return;
    }

    // Les Ateliers tournent sous nos yeux ; en construction, E pose et R tourne (la souris est gérée par src/monde/ateliers.ts).
    this.ateliers?.maj(temps);
    if (this.ateliers?.enConstruction()) {
      if (this.actionDemandee) { this.actionDemandee = false; if (!bloque) this.ateliers.agir(); }
      if (this.rangerDemande) { this.rangerDemande = false; if (!bloque) this.ateliers.tourner(); }
      this.ville?.maj(temps, delta);
      return;
    }
    // Cible la plus proche, un peu devant le joueur.
    const avant = { bas: [0, 8], haut: [0, -8], gauche: [-8, 0], droite: [8, 0] }[this.dir];
    const px = this.joueur.x + avant[0], py = this.joueur.y + 3 + avant[1];
    let meilleur: Interactif | null = null, dMin = Infinity;
    for (const it of this.interactifs) {
      const d = Phaser.Math.Distance.Between(px, py, it.x, it.y);
      if (d < it.rayon && d < dMin) { dMin = d; meilleur = it; }
    }
    this.cible = meilleur;
    ctx.ui.invite(bloque ? null : meilleur?.libelle() ?? null);

    const action = t.E.isDown || t.SPACE.isDown || entrees.tenu('agir');
    const justeAppuye = this.actionDemandee;
    this.actionDemandee = false;
    if (!bloque && this.cible && !this.occupe && (justeAppuye || (action && this.cible.repeter && temps > this.prochainCoup))) {
      this.prochainCoup = temps + 420 * jeu.cadenceRecolte(this.cible.metier);
      this.cible.agir();
    }
    if (this.rangerDemande) {
      this.rangerDemande = false;
      if (!bloque && !this.occupe && this.cible?.ranger) this.cible.ranger();
    }

    this.ville?.maj(temps, delta);
    if (this.interieur) {
      // Sortie par la porte, en bas de la pièce.
      if (this.porte && this.joueur.y > this.porte.ty * TUILE + 10 && !this.occupe) this.sortirDeChezToi();
      return;
    }
    if (temps > this.prochaineMemoire) {
      this.prochaineMemoire = temps + 3000;
      jeu.memoriserPosition(this.joueur.x, this.joueur.y);
    }
  }

  // ─── Bourg : place, étang, ta maison, animaux ───────────────────────
  /** Puits, tableau des quêtes, lampadaires et bancs autour de la place pavée. */
  private creerPlace(bloquants: Phaser.GameObjects.Zone[]) {
    const pl = this.carte.place;
    if (!pl) return;
    const jeu = ctx.jeu;
    const poser = (s: SpriteDef, tx: number, ty: number) => {
      const x = (tx + s.largeur / 2) * TUILE, y = (ty + 1) * TUILE;
      const img = this.add.image(x, y, s.cle, nomCadre(s)).setOrigin(0.5, 1).setDepth(y);
      const z = this.add.zone(x, y - 5, s.largeur * TUILE - 4, 9);
      this.physics.add.existing(z, true);
      bloquants.push(z);
      return img;
    };
    const cx = Math.round((pl.x0 + pl.x1) / 2);
    const puits = poser(PROPS_SOLARIA.puits, pl.x0 + 1, pl.y1 - 2);
    this.interactifs.push({
      x: puits.x, y: puits.y + 2, rayon: 22, libelle: () => 'E : boire au puits du Bourg',
      agir: () => puiser(this, puits),
    });
    const avis = poser(PROPS_SOLARIA.panneau, pl.x1 - 2, pl.y1 - 1);
    this.interactifs.push({
      x: avis.x, y: avis.y + 2, rayon: 20, libelle: () => 'E : Tableau des quêtes',
      agir: () => ctx.ui.ouvrirPanneau('quetes'),
    });
    for (const [tx, ty] of [[pl.x0 + 1, pl.y0 + 1], [pl.x1 - 1, pl.y0 + 1], [pl.x0 + 1, pl.y1], [pl.x1 - 1, pl.y1]]) {
      const lampe = poser(PROPS_SOLARIA.lampadaire, tx, ty);
      if (jeu.chantier('foyer').etape >= 2) lueurDouce(this, lampe.x, lampe.y - 26, 0xffd98a, 16, lampe.y + 1);
    }
    for (const dx of [-3, 2]) {
      const banc = poser(PROPS_SOLARIA.banc, cx + dx, pl.y0 + 1);
      this.interactifs.push({
        x: banc.x, y: banc.y + 2, rayon: 16, libelle: () => 'E : t’asseoir sur le banc',
        agir: () => seReposer(this, this.joueur),
      });
    }
  }

  /** L'étang : chantier dessiné à part, Papy Nénuphar sur la rive, ponton à la 2e étape. */
  private creerEtang(bloquants: Phaser.GameObjects.Zone[]) {
    const e = this.carte.etang;
    if (!e) return;
    const jeu = ctx.jeu;
    const c = CHANTIER.etang;
    const etape = jeu.chantier('etang').etape;
    dessinerEtang(this, this.carte, etape);
    this.etiquetteBatiment(e.cx * TUILE + 8, (e.cy - e.ry) * TUILE - 2, c.nom, etape, c.etapes.length, jeu.chantierAccessible(c));
    const rx = e.rive.tx * TUILE + 8, ry = e.rive.ty * TUILE + 4;
    // Le ponton : des planches au-dessus de l'eau, sur lesquelles on marche.
    let bout = { x: rx, y: ry };
    if (etape >= 2) {
      for (const k of casesPonton(this.carte)) {
        const x = k.tx * TUILE + 8, y = k.ty * TUILE + 8;
        this.add.image(x, y, PROPS_SOLARIA.planches.cle, nomCadre(PROPS_SOLARIA.planches)).setDepth(-4);
        this.carte.terre[k.ty * this.carte.l + k.tx] = 1;
        this.bordCalque?.removeTileAt(k.tx, k.ty);
        bout = { x, y };
      }
    }
    // Papy Nénuphar, la vieille grenouille, à côté de la rive.
    const papy = this.add.sprite(rx + 24, ry + 6, CREATURE.grenouille.visuel.cle, 0).setOrigin(0.5, 1).setDepth(ry + 6).play(CREATURE.grenouille.visuel.repos);
    papy.setTint(0xcfe0a0);
    const corps = this.add.zone(papy.x, papy.y - 3, 12, 6);
    this.physics.add.existing(corps, true);
    bloquants.push(corps);
    this.nomPnj(papy.x, papy.y - 16, PECHEUR.nom);
    const bulle = this.add.image(papy.x, papy.y - 25, 'bulles', BULLE.exclamation).setOrigin(0.5, 1).setDepth(100000).setVisible(false);
    const majBulle = () => bulle.setVisible(!!jeu.recompensePecheur()?.prete);
    majBulle();
    jeu.bus.on('change', majBulle);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => jeu.bus.off('change', majBulle));
    this.interactifs.push({
      x: papy.x, y: papy.y, rayon: 18,
      libelle: () => `E : parler à ${PECHEUR.nom}`,
      agir: () => {
        if (jeu.chantier('etang').etape < 1) { ctx.ui.dialogue(PECHEUR.nom, DIALOGUES_PECHEUR.ferme); return; }
        ctx.ui.ouvrirPecheur();
      },
    });
    // La pêche, depuis la rive (ou le bout du ponton).
    this.interactifs.push({
      x: bout.x, y: bout.y, rayon: 16,
      libelle: () => {
        const n = jeu.chantier('etang').etape;
        if (n < 1) return `E : Chantier — ${c.nom} (étape 1/${c.etapes.length})`;
        if (!jeu.palierOutil('peche')) return 'Il te faut une canne à pêche (Établi)';
        return 'E : Pêcher dans l’étang';
      },
      agir: () => {
        if (jeu.chantier('etang').etape < 1) { ctx.ui.ouvrirChantier('etang'); return; }
        if (!jeu.palierOutil('peche')) { ctx.ui.dialogue(PECHEUR.nom, DIALOGUES_PECHEUR.sansCanne); return; }
        this.allerPecher();
      },
    });
  }

  private async allerPecher() {
    if (this.occupe) return;
    this.occupe = true;
    ctx.jeu.memoriserPosition(this.joueur.x, this.joueur.y);
    ctx.son('blup_1', 0.7);
    await ctx.ui.fondu();
    this.scene.start('Peche');
  }

  /** Ta maison : une ruine au début, puis la cabane, la maisonnette… On y entre par la porte. */
  private creerMaisonJoueur(bloquants: Phaser.GameObjects.Zone[]) {
    const mj = this.carte.maisonJoueur;
    if (!mj) return;
    const jeu = ctx.jeu;
    const niveau = jeu.etat.maison.niveau;
    const vue = NIVEAUX_MAISON[Math.max(1, niveau)].vue;
    const x = mj.tx * TUILE, y = mj.ty * TUILE;
    const img = this.add.image(x, y, vue.cle, nomCadre(cadreVue(vue))).setOrigin(0.5, 1 - (vue.pied ?? 0) / vue.px[3]).setDepth(y);
    if (niveau === 0) {
      const coupe = Math.round(vue.px[3] * 0.55);
      img.setCrop(0, coupe, vue.px[2], vue.px[3] - coupe).setTint(0x9a96a8);
      for (const [dx, s] of [[-20, PROPS_SOLARIA.debris1], [6, PROPS_SOLARIA.debris2], [24, PROPS_SOLARIA.debris3]] as const) {
        this.add.image(x + dx, y + 3, s.cle, nomCadre(s)).setOrigin(0.5, 1).setDepth(y + 2);
      }
    } else {
      // Une boîte aux lettres : la maison est habitée.
      const b = PROPS_SOLARIA.boite;
      const boite = this.add.image(x - vue.px[2] / 2 - 6, y + 2, b.cle, nomCadre(b)).setOrigin(0.5, 1).setDepth(y + 2);
      guetterCourrier(this, boite);
      this.interactifs.push({ x: boite.x, y: boite.y, rayon: 16, libelle: libelleCourrier, agir: () => ouvrirCourrier(this, boite) });
    }
    const hm = Math.min(40, Math.round(vue.px[3] * 0.38));
    const z = this.add.zone(x, y - hm / 2 - 2, vue.px[2] - 12, hm);
    this.physics.add.existing(z, true);
    bloquants.push(z);
    // Un « ! » quand on peut agrandir.
    const haut = y - (niveau === 0 ? vue.px[3] * 0.45 : vue.px[3]) - 2;
    const marque = this.add.image(x, haut, 'bulles', BULLE.exclamationRouge).setOrigin(0.5, 1).setDepth(90000).setVisible(false);
    this.tweens.add({ targets: marque, y: haut - 3, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const maj = () => marque.setVisible(jeu.etatAgrandissement().ok);
    this.time.addEvent({ delay: 1000, loop: true, callback: maj });
    maj();
    this.interactifs.push({
      x, y: y + 4, rayon: 22,
      libelle: () => jeu.etat.maison.niveau < 1 ? 'E : Ta maison en ruine — la relever' : 'E : Entrer chez toi',
      agir: () => (jeu.etat.maison.niveau < 1 ? ctx.ui.ouvrirMaison() : this.entrerChezToi()),
    });
  }

  private async entrerChezToi() {
    if (this.occupe) return;
    this.occupe = true;
    ctx.jeu.memoriserPosition(this.joueur.x, this.joueur.y);
    ctx.son('cloth1', 0.6);
    await ctx.ui.fondu();
    this.scene.restart({ interieur: true });
  }

  private async sortirDeChezToi() {
    this.occupe = true;
    ctx.son('cloth1', 0.6);
    await ctx.ui.fondu();
    this.scene.restart({ depuis: 'maison' });
  }

  /** Le paillasson : ouvre les plans de la maison. */
  private creerSeuil() {
    const p = this.porte;
    if (!p) return;
    this.interactifs.push({
      x: p.tx * TUILE + 8, y: (p.ty - 1) * TUILE + 8, rayon: 14,
      libelle: () => 'E : Plans de la maison (agrandir, murs, sols) · Descends pour sortir',
      agir: () => ctx.ui.ouvrirMaison(),
    });
  }

  /** Les animaux reviennent avec la restauration : poules au Foyer, lapins à l'herboristerie, vaches et cochons plus tard. */
  private creerAnimaux() {
    const jeu = ctx.jeu;
    const c = this.carte;
    const groupes: { cle: string; n: number; condition: boolean }[] = [
      { cle: 'poule_blanche', n: 2, condition: jeu.chantier('foyer').etape >= 1 },
      { cle: 'poule_rousse', n: 2, condition: jeu.chantier('foyer').etape >= 2 },
      { cle: 'coq', n: 1, condition: jeu.chantier('foyer').etape >= 3 },
      { cle: 'lapin_blanc', n: 2, condition: jeu.chantier('herboristerie').etape >= 1 },
      { cle: 'lapin_brun', n: 1, condition: jeu.chantier('herboristerie').etape >= 2 },
      { cle: 'cochon', n: 1, condition: jeu.chantier('scierie').etape >= 2 },
      { cle: 'vache', n: 1, condition: jeu.chantier('forge').etape >= 1 },
    ];
    const rnd = Phaser.Math.RND;
    for (const g of groupes) {
      if (!g.condition || !this.textures.exists(`animal_${g.cle}`)) continue;
      for (let k = 0; k < g.n; k++) {
        let tx = 0, ty = 0, trouve = false;
        for (let essai = 0; essai < 80 && !trouve; essai++) {
          tx = Math.round(c.l / 2 + rnd.between(-22, 22)); ty = Math.round(c.h / 2 + rnd.between(-14, 16));
          trouve = this.caseLibre(tx, ty) && this.caseLibre(tx + 1, ty);
        }
        if (!trouve) continue;
        const s = this.add.sprite(tx * TUILE + 8, ty * TUILE + 12, `animal_${g.cle}`, 4).setOrigin(0.5, 0.75).setDepth(ty * TUILE + 12);
        s.play(`${g.cle}_bas`);
        s.anims.pause();
        const it: Interactif = {
          x: s.x, y: s.y, rayon: 14, libelle: () => 'E : caresser',
          agir: () => caresser(this, s, g.cle),
        };
        this.interactifs.push(it);
        const flaner = () => {
          if (!s.active) return;
          const d = rnd.pick(['bas', 'haut', 'gauche', 'droite'] as const);
          const pas = rnd.between(1, 3) * TUILE;
          const [ox, oy] = { bas: [0, pas], haut: [0, -pas], gauche: [-pas, 0], droite: [pas, 0] }[d];
          const nx = s.x + ox, ny = s.y + oy;
          s.play(`${g.cle}_${d}`);
          if (this.caseLibre(Math.floor(nx / TUILE), Math.floor(ny / TUILE))) {
            this.tweens.add({
              targets: s, x: nx, y: ny, duration: pas * 45,
              onUpdate: () => { s.setDepth(s.y); it.x = s.x; it.y = s.y; },
              onComplete: () => { s.anims.pause(); this.time.delayedCall(rnd.between(1200, 4200), flaner); },
            });
          } else { s.anims.pause(); this.time.delayedCall(rnd.between(800, 2400), flaner); }
        };
        this.time.delayedCall(rnd.between(300, 3000), flaner);
      }
    }
  }
}

/** Décors Solaria fixes du Bourg (Ext_Obj_01 / Ext_Obj_02 / Ext_A5), en tuiles de 16 px. */
const T16 = (cle: string, c: number, r: number, l = 1, h = 1): SpriteDef =>
  ({ cle, frame: -1, largeur: l, hauteur: h, px: [c * 16, r * 16, l * 16, h * 16] });
/** La barque échouée qui ferme la Coque du Lumen (planche de plage World of Solaria). */
const EPAVE_PASSAGE: SpriteDef = { cle: 'solaria_plage_obj1', frame: -1, largeur: 3, hauteur: 2, px: [192, 192, 48, 32] };
const PROPS_SOLARIA = {
  puits: T16('solaria_ext_obj1', 14, 0, 2, 2),
  panneau: T16('solaria_ext_obj1', 8, 0, 2, 2),
  lampadaire: T16('solaria_ext_obj1', 4, 2, 1, 2),
  banc: T16('solaria_ext_obj1', 0, 4, 2, 1),
  boite: T16('solaria_ext_obj1', 0, 12, 1, 2),
  debris1: T16('solaria_ext_obj1', 7, 3),
  debris2: T16('solaria_ext_obj1', 7, 4),
  debris3: T16('solaria_ext_obj2', 10, 10),
  pile: T16('solaria_ext_obj1', 5, 8, 1, 2),
  planches: T16('solaria_ext_a5', 0, 6),
};

/** Cadre d'un bâtiment découpé au pixel près. */
function cadreBatiment(s: { cle: string; l: number; h: number; px?: [number, number, number, number] }): SpriteDef {
  return { cle: s.cle, frame: -1, largeur: Math.ceil(s.l / 16), hauteur: Math.ceil(s.h / 16), px: s.px };
}
function cadreVue(v: { cle: string; px: [number, number, number, number] }): SpriteDef {
  return { cle: v.cle, frame: -1, largeur: Math.ceil(v.px[2] / 16), hauteur: Math.ceil(v.px[3] / 16), px: v.px };
}

