// Royaumes en vue de côté (Mines Profondes) : on court, on saute, on grimpe aux échelles et on creuse les filons.
// Graphismes : pack HUGE de s4m_ur4i (tuiles de 8 px). Le héros reste le lapin du Bourg (Sprout Lands), vu de profil.
// Les règles (récolte, apaisement, quêtes) restent celles du jeu.
import Phaser from 'phaser';
import { entrees } from '../entrees.ts';
import { ctx } from '../contexte.ts';
import { CREATURE, ROYAUME } from '../data/monde.ts';
import { obscuriteDe } from '../data/passages.ts';
import { ETAGES_PAR_PALIER, NB_ETAGES_MINES, PALIERS_MINES, etagesDuPalier, type PalierMines } from '../data/mines.ts';
import type { Gisement, RoyaumeId, SpriteDef } from '../data/types.ts';
import {
  BULLE, TUILE, ajouterCadre, bloqueParOutil, creerCoffre, ecouterNiveaux, envolerButin, envolerIcone, jouerMusique, lueurDouce, libelleGisement, libellePassage,
  majBulleCreature, nomCadre, sceneDuRoyaume, suivreZoom, unDe,
  type Interactif,
 animGeste } from './commun.ts';
import { celebrerSecrets, creerCompagnes, creerMurCreux } from './secrets.ts';
import { genererGaleries, trancheDe, type PlanGaleries as Plan } from './plan-galeries.ts';

const VITESSE = 78;
const SAUT = 238;
const GRAVITE = 720;
const VITESSE_ECHELLE = 58;
const ELAN_PERDU = 90;    // ms pendant lesquelles on peut encore sauter après avoir quitté le bord
const SAUT_AVANCE = 120;  // ms : un saut demandé juste avant de toucher le sol part à l'atterrissage


// Tuiles de 8 px du tileset S4M (`public/assets/s4m/tuiles.png`, 30 colonnes, marge 2, espacement 4).
type Bloc = [number, number, number, number]; // haut-gauche, haut-droite, bas-gauche, bas-droite
const BLOCS_DESSUS: { bloc: Bloc; poids: number }[] = [
  { bloc: [60, 61, 90, 91], poids: 3 },     // roche orangée éclairée
  { bloc: [120, 121, 150, 151], poids: 1.5 }, // roche rouille
  { bloc: [62, 63, 365, 366], poids: 2 },   // dalle orangée sur pierre sombre
];
const BLOCS_COTE: { bloc: Bloc; poids: number }[] = [
  { bloc: [390, 391, 420, 421], poids: 3 }, // pierre violette
  { bloc: [330, 331, 360, 361], poids: 2 }, // pierre violette sombre
  { bloc: [424, 425, 394, 395], poids: 2 }, // deux dalles
  { bloc: [392, 393, 422, 423], poids: 1 }, // quatre petits blocs
];
const MUR_DU_FOND = [70, 71, 72, 73, 74];
const PORTE: SpriteDef = { cle: 's4m_objets', frame: -1, largeur: 1, hauteur: 2, px: [81, 89, 14, 23] };

interface ObjetVivant { sprite: Phaser.GameObjects.Image; gisement: Gisement; cle: string; epuise: boolean; bx: number; by: number; eclat?: Phaser.GameObjects.Particles.ParticleEmitter }

export class Galeries extends Phaser.Scene {
  private plan!: Plan;
  private royaume!: RoyaumeId;
  private joueur!: Phaser.Physics.Arcade.Sprite;
  private touches!: Record<string, Phaser.Input.Keyboard.Key>;
  private interactifs: Interactif[] = [];
  private cible: Interactif | null = null;
  private objets: ObjetVivant[] = [];
  private occupe = false;
  private grimpe = false;
  private versGauche = false;
  private prochainCoup = 0;
  private prochainPas = 0;
  private prochaineMemoire = 0;
  private actionDemandee = false;
  private sautDemande = false;
  /** Indulgences de jeu de plateforme : dernier instant au sol, saut en attente, traversée d'une planche. */
  private dernierSol = 0;
  private sautAttendu = 0;
  private traverseJusqua = 0;
  private planches = new Set<number>();
  private collision!: Phaser.Tilemaps.TilemapLayer;
  private noir: Phaser.GameObjects.Rectangle | null = null;
  private profondeurAffichee = -1;
  private depuis: RoyaumeId | null = null;
  /** Palier des Mines affiché (src/data/mines.ts) et son ambiance. */
  private palier = 0;
  private ambiance!: PalierMines;
  private etageAffiche = -1;
  private vitesse = VITESSE;

  constructor() {
    super('Galeries');
  }

  init(data: { depuis?: RoyaumeId | null }) {
    this.depuis = data?.depuis ?? null;
    this.interactifs = [];
    this.objets = [];
    this.cible = null;
    this.occupe = false;
    this.grimpe = false;
    this.etageAffiche = -1;
    this.actionDemandee = false;
    this.sautDemande = false;
    this.dernierSol = this.sautAttendu = this.traverseJusqua = 0;
    this.profondeurAffichee = -1;
    this.noir = null;
  }

  /** Appelle `f` à chaque image, jusqu'à la fin de la scène. */
  private aChaqueImage(f: (temps: number) => void) {
    this.events.on(Phaser.Scenes.Events.UPDATE, f);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.UPDATE, f));
  }

  create() {
    const jeu = ctx.jeu;
    this.royaume = jeu.etat.royaume;
    if (sceneDuRoyaume(this.royaume) !== 'Galeries') { this.scene.start('Monde', { depuis: this.depuis }); return; }
    const def = ROYAUME[this.royaume];
    this.palier = this.royaume === 'mines' ? jeu.palierActuel() : 0;
    this.ambiance = PALIERS_MINES[this.palier];
    this.vitesse = VITESSE * (1 + jeu.bonusRelique('vitesse'));
    const descente = jeu.descente();
    this.plan = genererGaleries(this.royaume, descente.graine, this.palier, { riche: descente.riche === this.palier, etendu: descente.etendu, bonus: descente.bonus });
    this.planches = new Set(this.plan.trappes.map((t) => t.ty * this.plan.l + t.tx));
    const { l, h } = this.plan;
    const largeur = l * TUILE, hauteur = h * TUILE;

    this.dessinerRoche();
    const collision = this.collision = this.creerCollision();
    const trappes = this.creerTrappes();
    this.dessinerEchelles();
    this.creerDecors();
    this.creerGisements();
    this.creerPorte();
    this.creerPorteDuBas();
    this.creerMonteCharge();
    this.creerEboulis();
    this.creerTresors();
    this.creerCoffreDesProfondeurs();
    this.creerNumerosDEtage();
    for (const c of this.plan.creatures) this.creerChauveSouris(c);

    // Joueur : au pied de la porte en arrivant, sinon là où on s'était arrêté.
    const e = this.plan.entree;
    let px = e.tx * TUILE + 22, py = (e.ty + 1) * TUILE - 8;
    const pos = jeu.etat.position;
    if (!this.depuis && pos && this.estVide(pos.x, pos.y)) { px = pos.x; py = pos.y; }
    // Le même lapin que dans le Bourg : ses images de profil pour courir, de dos pour grimper.
    this.joueur = this.physics.add.sprite(px, py, 'joueur', 0);
    const corps = this.joueur.body as Phaser.Physics.Arcade.Body;
    corps.setSize(10, 14).setOffset(19, 18).setGravityY(GRAVITE).setMaxVelocityY(320);
    this.joueur.play('repos_droite');
    this.physics.add.collider(this.joueur, collision);
    this.physics.add.collider(this.joueur, trappes, undefined, (_j, t) => {
      const z = (t as Phaser.GameObjects.Zone).body as Phaser.Physics.Arcade.StaticBody;
      return !this.grimpe && this.time.now >= this.traverseJusqua && corps.velocity.y >= 0 && corps.bottom <= z.top + 4;
    });
    this.physics.world.setBounds(0, 0, largeur, hauteur);
    this.joueur.setCollideWorldBounds(true);
    // Plus on descend, plus il fait noir ; la lampe du joueur éclaire autour de lui.
    const a = this.ambiance;
    this.noir = this.add.rectangle(-200, -240, largeur + 400, hauteur + 560, 0x05040b, a.ombre).setOrigin(0).setDepth(35);
    const halo = lueurDouce(this, px, py, 0xffc27a, 44 + Math.round(a.ombre * 50), 40);
    this.aChaqueImage(() => halo.setPosition(this.joueur.x, this.joueur.y));

    const cam = this.cameras.main;
    // Marges sombres autour de la montagne : le joueur reste au centre, loin de l'interface.
    cam.setBounds(-160, -200, largeur + 320, hauteur + 300);
    cam.setBackgroundColor(a.fond);
    cam.startFollow(this.joueur, true, 0.15, 0.15);
    suivreZoom(this, () => Math.max(3, Math.floor(Math.min(this.scale.width / 300, this.scale.height / 190))));

    // Poussière qui flotte dans les galeries (des braises qui montent, dans la Forge enfouie).
    this.add.particles(0, 0, 'icone:eclat', {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, largeur, hauteur) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
      lifespan: 7000, frequency: a.braises ? 55 : 90, speedX: { min: -3, max: 3 }, speedY: a.braises ? { min: -16, max: -5 } : { min: -4, max: 2 },
      scale: a.braises ? { start: 0.1, end: 0.02 } : { start: 0.07, end: 0.02 }, tint: a.poussiere,
      alpha: { onEmit: () => 0, onUpdate: (_p: Phaser.GameObjects.Particles.Particle, _k: string, v: number) => Math.sin(v * Math.PI) * 0.5 },
    }).setDepth(60);

    const k = this.input.keyboard!;
    this.touches = k.addKeys('Z,Q,S,D,W,A,UP,DOWN,LEFT,RIGHT,E,SPACE,H', false) as Record<string, Phaser.Input.Keyboard.Key>;
    // Un appui très bref peut tomber entre deux images : on retient l'événement lui-même.
    const agir = () => { this.actionDemandee = true; };
    const sauter = () => { this.sautDemande = true; };
    const evE = Phaser.Input.Keyboard.Events.KEY_DOWN + 'E';
    const evSauts = ['SPACE', 'UP', 'Z', 'W'].map((t) => Phaser.Input.Keyboard.Events.KEY_DOWN + t);
    // Le Trousseau du gardien (collection complète du Bourg) : H ramène au Bourg d'où qu'on soit.
    const evH = Phaser.Input.Keyboard.Events.KEY_DOWN + 'H';
    const retour = () => { if (jeu.pouvoir('retour') && !this.occupe && !ctx.ui.panneauOuvert()) this.voyager('bourg'); };
    k.on(evE, agir);
    k.on(evH, retour);
    for (const ev of evSauts) k.on(ev, sauter);
    // Manette et tactile (v1.4) : A saute (comme dans un jeu de plateformes), X agit.
    const retirer = [
      entrees.definir([
        { action: 'saut', manette: ['A'], tactile: { libelle: 'Sauter', icone: '⤒', principal: true } },
        { action: 'agir', manette: ['X'], tactile: { libelle: 'Agir' } },
        { action: 'foyer', manette: ['SELECT'], tactile: { libelle: 'Bourg', icone: '⌂', haut: true, visible: () => jeu.pouvoir('retour') } },
        { action: 'menu', manette: ['START'], tactile: { libelle: 'Menu', icone: '☰', haut: true } },
      ]),
      entrees.sur('saut', sauter), entrees.sur('agir', agir), entrees.sur('foyer', retour), entrees.sur('menu', () => ctx.ui.menu()),
    ];
    // Le panneau des Mines (porte du haut) : changer de palier ou remonter.
    const surPalier = (p: number) => this.changerDePalier(p);
    const surRemonter = () => this.voyager('bourg');
    jeu.bus.on('mines:descendre', surPalier);
    jeu.bus.on('mines:remonter', surRemonter);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      retirer.forEach((f) => f());
      k.off(evE, agir);
      k.off(evH, retour);
      for (const ev of evSauts) k.off(ev, sauter);
      jeu.bus.off('mines:descendre', surPalier);
      jeu.bus.off('mines:remonter', surRemonter);
      ctx.ui.bandeau(null);
    });

    // Les secrets : le mur creux du premier palier, les compagnes, les étincelles des découvertes.
    if (this.royaume === 'mines' && this.palier === 0) creerMurCreux(this, this.plan, (it) => this.interactifs.push(it));
    creerCompagnes(this, () => this.joueur);
    celebrerSecrets(this, () => this.joueur);

    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.verifierRepousses() });
    ecouterNiveaux(this, () => this.joueur);
    jouerMusique(this, def.musique);
    ctx.ui.apparition();
    // Une quête principale déjà remplie (par exemple avant une mise à jour) se valide dès le chargement.
    this.time.delayedCall(600, () => ctx.jeu.verifierQuetes());
  }

  // ─── Décor de roche ─────────────────────────────────────────────────
  private estRoche(tx: number, ty: number) {
    const { l, h, roche } = this.plan;
    return tx < 0 || ty < 0 || tx >= l || ty >= h || roche[ty * l + tx] === 1;
  }

  private estVide(x: number, y: number) {
    const tx = Math.floor(x / TUILE), ty = Math.floor(y / TUILE);
    return tx > 0 && ty > 0 && tx < this.plan.l - 1 && ty < this.plan.h - 1 && !this.estRoche(tx, ty);
  }

  /** Les blocs S4M ne bordent que les galeries ; la roche profonde reste dans l'ombre. */
  private dessinerRoche() {
    const { l, h } = this.plan;
    const map = this.make.tilemap({ tileWidth: 8, tileHeight: 8, width: l * 2, height: h * 2 });
    const ts = map.addTilesetImage('s4m', 's4m_tuiles', 8, 8, 2, 4)!;
    const fond = map.createBlankLayer('fond', ts)!.setDepth(-20).setAlpha(0.55);
    const roc = map.createBlankLayer('roche', ts)!.setDepth(-10);
    // Tirage reproductible par case, pour que la roche ne change pas d'une visite à l'autre.
    const hasard = (x: number, y: number, n: number) => {
      let s = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
      s = Math.imul(s ^ (s >>> 13), 1274126177) >>> 0;
      return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
    };
    const tirer = (liste: { bloc: Bloc; poids: number }[], r: number) => {
      let t = r * liste.reduce((s, b) => s + b.poids, 0);
      for (const b of liste) { t -= b.poids; if (t <= 0) return b.bloc; }
      return liste[0].bloc;
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      if (!this.estRoche(x, y)) {
        // Mur du fond : quelques pierres sombres derrière les galeries.
        if (hasard(x, y, 1) < 0.35) fond.putTileAt(MUR_DU_FOND[Math.floor(hasard(x, y, 2) * MUR_DU_FOND.length)], x * 2 + (hasard(x, y, 3) < 0.5 ? 0 : 1), y * 2 + (hasard(x, y, 4) < 0.5 ? 0 : 1));
        continue;
      }
      let bord = false;
      for (let dy = -1; dy <= 1 && !bord; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !this.estRoche(x + dx, y + dy)) { bord = true; break; }
      if (!bord) continue;
      const dessus = !this.estRoche(x, y - 1);
      const b = tirer(dessus ? BLOCS_DESSUS : BLOCS_COTE, hasard(x, y, 0));
      roc.putTileAt(b[0], x * 2, y * 2); roc.putTileAt(b[1], x * 2 + 1, y * 2);
      roc.putTileAt(b[2], x * 2, y * 2 + 1); roc.putTileAt(b[3], x * 2 + 1, y * 2 + 1);
    }
    // Chaque palier a la couleur de sa roche (rouille, encre, argent, braise, cristal).
    if (this.ambiance.roche !== 0xffffff) { roc.setTint(this.ambiance.roche); fond.setTint(this.ambiance.roche); }
  }

  /** Calque invisible de collision, en cases de 16 px. */
  private creerCollision() {
    const { l, h } = this.plan;
    const map = this.make.tilemap({ tileWidth: TUILE, tileHeight: TUILE, width: l, height: h });
    const ts = map.addTilesetImage('sol', 'sol_bourg', TUILE, TUILE, 0, 0)!;
    const couche = map.createBlankLayer('collision', ts)!;
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) if (this.estRoche(x, y)) couche.putTileAt(12, x, y);
    couche.setCollision(12).setVisible(false);
    return couche;
  }

  /** Planches au sommet des puits : on marche dessus, on les traverse en grimpant. */
  private creerTrappes() {
    const zones: Phaser.GameObjects.Zone[] = [];
    for (const t of this.plan.trappes) {
      const x = t.tx * TUILE, y = t.ty * TUILE;
      this.add.image(x + 8, y + 4, 's4m_planche').setDepth(-3);
      const z = this.add.zone(x + 8, y + 2, TUILE, 4);
      this.physics.add.existing(z, true);
      zones.push(z);
    }
    return zones;
  }

  private dessinerEchelles() {
    const { l } = this.plan;
    for (const c of this.plan.echelles) {
      const x = (c % l) * TUILE + 8, y = Math.floor(c / l) * TUILE;
      this.add.image(x, y + 4, 's4m_echelle').setDepth(-4);
      this.add.image(x, y + 12, 's4m_echelle').setDepth(-4);
    }
  }

  private cadreTuile(i: number) {
    const tex = this.textures.get('s4m_tuiles');
    const nom = `t${i}`;
    if (!tex.has(nom)) tex.add(nom, 0, 2 + (i % 30) * 12, 2 + Math.floor(i / 30) * 12, 8, 8);
    return nom;
  }

  // ─── Décors, porte, gisements ───────────────────────────────────────
  private creerDecors() {
    for (const d of this.plan.decors) {
      const s = d.decor.sprite;
      ajouterCadre(this, s);
      const x = d.tx * TUILE + 8;
      const place = d.decor.place ?? 'sol';
      if (place === 'plafond') {
        const img = this.add.image(x, d.ty * TUILE, s.cle, nomCadre(s)).setOrigin(0.5, 0).setDepth(-2);
        lueurDouce(this, x, d.ty * TUILE + img.height - 3, 0xffb35c, 22, -3);
        this.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 1800 + Math.random() * 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      } else if (place === 'mur') {
        this.add.image(x, d.ty * TUILE + 8, s.cle, nomCadre(s)).setDepth(-3);
        lueurDouce(this, x, d.ty * TUILE + 6, 0xff9a3c, 18, -3);
      } else {
        this.add.image(x, (d.ty + 1) * TUILE, s.cle, nomCadre(s)).setOrigin(0.5, 1).setDepth(-2);
      }
    }
  }

  private creerPorte() {
    const e = this.plan.entree;
    ajouterCadre(this, PORTE);
    const x = e.tx * TUILE + 8, y = (e.ty + 1) * TUILE;
    const couleur = Phaser.Display.Color.HexStringToColor(ROYAUME.bourg.couleur).color;
    this.add.rectangle(x, y - 11, 10, 20, couleur, 0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(-3);
    this.add.image(x, y, PORTE.cle, nomCadre(PORTE)).setOrigin(0.5, 1).setDepth(-2);
    lueurDouce(this, x, y - 12, 0xffe9a8, 26, -3);
    // Une fois un deuxième palier atteint, la porte ouvre le choix : remonter au Bourg ou changer de palier.
    const choix = () => this.royaume === 'mines' && ctx.jeu.palierAtteint() > 0;
    this.interactifs.push({
      x, y: y - 10, rayon: 16,
      libelle: () => choix() ? 'E : Remonter, ou changer de palier' : 'E : Remonter au Bourg d’Aube',
      agir: () => { if (choix()) ctx.ui.ouvrirPanneau('mines'); else this.voyager('bourg'); },
    });
  }

  /** La porte scellée au bas du palier : elle s'ouvre avec la pioche ou la lumière du palier suivant. */
  private creerPorteDuBas() {
    const s = this.plan.sortie;
    const suivant = this.palier + 1;
    const jeu = ctx.jeu;
    const x = s.tx * TUILE + 8, y = (s.ty + 1) * TUILE;
    // Sous le trentième étage, il n'y a plus de palier : la porte donne sur une galerie que personne n'a creusée.
    const dernier = !PALIERS_MINES[suivant];
    const ouverte = () => dernier || !jeu.manqueAuPalier(suivant);
    const lueur = this.add.rectangle(x, y - 11, 10, 20, (PALIERS_MINES[suivant] ?? this.ambiance).roche, 0.45).setBlendMode(Phaser.BlendModes.ADD).setDepth(-3);
    this.add.image(x, y, PORTE.cle, nomCadre(PORTE)).setOrigin(0.5, 1).setDepth(-2).setTint(0xc9b8a8);
    const chaine = this.add.text(x, y - 21, '🔒', { fontSize: '8px' }).setOrigin(0.5).setDepth(-1).setResolution(4);
    const maj = () => { const o = ouverte(); lueur.setVisible(o); chaine.setVisible(!o); };
    maj();
    this.time.addEvent({ delay: 1000, loop: true, callback: maj });
    this.tweens.add({ targets: lueur, alpha: 0.2, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (dernier) {
      this.interactifs.push({
        x, y: y - 10, rayon: 16,
        libelle: () => 'E : Descendre encore — une galerie inexplorée, plus riche',
        agir: () => { jeu.descendreEncore(); this.allerAuPalier(); },
      });
      return;
    }
    const [a, b] = etagesDuPalier(suivant);
    this.interactifs.push({
      x, y: y - 10, rayon: 16,
      libelle: () => {
        const manque = jeu.manqueAuPalier(suivant);
        return manque ? `Porte scellée — il te faut ${unDe(manque.nom)}` : `E : Descendre — ${PALIERS_MINES[suivant].nom} (étages ${a} à ${b})`;
      },
      agir: () => {
        const r = jeu.descendrePalier(suivant);
        if (!r.ok) {
          if (r.manque) ctx.ui.message(`Porte scellée : il te faut ${unDe(r.manque.nom)}.`);
          ctx.son('boo_1', 0.4);
          return;
        }
        this.allerAuPalier();
      },
    });
  }

  /** Le monte-charge du fond : on remonte au Bourg d'une traite, le sac plein. */
  private creerMonteCharge() {
    const m = this.plan.monteCharge;
    const x = m.tx * TUILE + 8, y = (m.ty + 1) * TUILE, haut = m.haut * TUILE;
    const cordes = this.add.graphics().setDepth(-4);
    const nacelle = this.add.container(x, y).setDepth(-2);
    nacelle.add([
      ...[-16, 0, 16].map((dx) => this.add.image(dx, -2, 's4m_planche')),
      this.add.rectangle(-21, -15, 2, 26, 0x6b3f2a), this.add.rectangle(21, -15, 2, 26, 0x6b3f2a),
      this.add.rectangle(0, -29, 46, 3, 0x8a5636),
    ]);
    const lampe = lueurDouce(this, x, y - 24, 0xffd98a, 30, -3);
    const tendre = () => {
      cordes.clear().lineStyle(1, 0xd9b98a, 0.8);
      for (const dx of [-14, 14]) cordes.lineBetween(x + dx, haut, x + dx, nacelle.y - 30);
      lampe.setY(nacelle.y - 24);
    };
    tendre();
    this.interactifs.push({
      x, y: y - 10, rayon: 20,
      libelle: () => 'E : Prendre le monte-charge jusqu’au Bourg',
      agir: () => {
        this.occupe = true;
        const corps = this.joueur.body as Phaser.Physics.Arcade.Body;
        corps.enable = false;
        const pieds = this.joueur.y - nacelle.y;
        this.joueur.setX(x).play('repos_bas', true);
        ctx.son('metalLatch', 0.7);
        this.tweens.add({
          targets: nacelle, y: y - 6 * TUILE, duration: 1500, ease: 'Sine.easeIn',
          onUpdate: () => { this.joueur.setY(nacelle.y + pieds - 4); tendre(); },
        });
        this.time.delayedCall(900, () => this.voyager('bourg'));
      },
    });
  }

  /** Des éboulis bouchent quelques boyaux : trois coups de pioche, et l'on voit ce qu'ils cachaient. */
  private creerEboulis() {
    const jeu = ctx.jeu;
    this.plan.eboulis.forEach((e, k) => {
      const cle = `${this.royaume}:p${this.palier}:e${k}`;
      if (jeu.estEpuise(cle)) return;
      const x = e.tx * TUILE, y = (e.ty + 1) * TUILE;
      const cases = [e.ty, e.ty - 1];
      for (const ty of cases) this.collision.putTileAt(12, e.tx, ty);
      this.collision.setCollision(12);
      const tas = this.add.container(x, y).setDepth(-1);
      for (const [n] of cases.entries()) for (const [q, i] of [120, 121, 150, 151].entries()) {
        tas.add(this.add.image((q % 2) * 8 + 4, -16 * (n + 1) + Math.floor(q / 2) * 8 + 4, 's4m_tuiles', this.cadreTuile(i)).setAngle(((q * 3 + n) % 4) * 90 + 8 - ((q + n) % 3) * 8));
      }
      const it: Interactif = {
        x: x + 8, y: y - 8, rayon: 22, repeter: true, metier: 'minage',
        libelle: () => `E : Dégager l’éboulis (${jeu.etat.coupsEnCours[cle] ?? 0}/3)`,
        agir: () => {
          this.occupe = true;
          this.versGauche = x + 8 < this.joueur.x;
          this.joueur.play(animGeste('pioche', this.versGauche ? 'gauche' : 'droite'), true);
          this.time.delayedCall(170, () => {
            const r = jeu.degagerEboulis(cle);
            ctx.son('metalLatch', 0.6);
            this.eclats(x + 8, y - 14, r.termine ? 14 : 5);
            this.tweens.add({ targets: tas, x: x + 1.5, duration: 45, yoyo: true, repeat: 1 });
            if (r.termine) {
              for (const ty of cases) this.collision.removeTileAt(e.tx, ty);
              this.interactifs.splice(this.interactifs.indexOf(it), 1);
              tas.destroy();
              envolerButin(this, r.butin, x + 8, y - 14);
              ctx.son('creak1', 0.5);
            }
            this.time.delayedCall(150, () => { this.occupe = false; });
          });
        },
      };
      this.interactifs.push(it);
    });
  }

  /** Les petits coffres de la descente, au fond des boyaux. */
  private creerTresors() {
    const jeu = ctx.jeu;
    this.plan.tresors.forEach((t, k) => {
      const cle = `${this.royaume}:p${this.palier}:t${k}`;
      const x = t.tx * TUILE + 8, y = (t.ty + 1) * TUILE;
      const img = this.add.sprite(x, y, 'coffre_chene', jeu.estEpuise(cle) ? 4 : 0).setOrigin(0.5, 1).setDepth(-1);
      if (jeu.estEpuise(cle)) return;
      const eclat = lueurDouce(this, x, y - 8, 0xffe08a, 20, -2);
      this.interactifs.push({
        x, y: y - 6, rayon: 18,
        libelle: () => (jeu.estEpuise(cle) ? null : 'E : Ouvrir le coffre'),
        agir: () => {
          const butin = jeu.ouvrirTresor(cle, this.palier);
          if (!butin.length) return;
          ctx.son('creak1', 0.7);
          let f = 0;
          this.time.addEvent({ delay: 90, repeat: 3, callback: () => img.setFrame(++f) });
          this.time.delayedCall(380, () => { ctx.son('handleCoins', 0.6); envolerButin(this, butin, x, y - 14); eclat.destroy(); });
        },
      });
    });
  }

  private eclats(x: number, y: number, n: number) {
    this.add.particles(x, y, 's4m_tuiles', {
      frame: this.cadreTuile(392), speed: { min: 20, max: 50 }, angle: { min: 200, max: 340 }, gravityY: 300,
      lifespan: 500, scale: { start: 0.35, end: 0.1 }, quantity: n, emitting: false,
    }).setDepth(30).explode(n);
  }

  /** Changer de palier depuis le panneau des Mines (un palier déjà atteint). */
  private changerDePalier(p: number) {
    if (this.occupe || !ctx.jeu.choisirPalier(p)) return;
    this.allerAuPalier();
  }

  private async allerAuPalier() {
    this.occupe = true;
    ctx.son('flute_3', 0.7);
    await ctx.ui.fondu();
    this.scene.restart({ depuis: this.royaume });
  }

  /** Un numéro d'étage gravé au début de chaque étage, et le nom du palier dans le bandeau. */
  private creerNumerosDEtage() {
    if (this.royaume !== 'mines') return;
    this.plan.etages.forEach((e, k) => {
      this.add.text(e.tx * TUILE + 8, (e.ty - 1) * TUILE - 4, `${this.numeroEtage(k)}`, {
        fontFamily: 'Pixelify Sans', fontSize: '8px', color: '#f3e2c0', stroke: '#2a1f2e', strokeThickness: 2,
      }).setOrigin(0.5).setResolution(8).setDepth(-1).setAlpha(0.8);
    });
  }

  private numeroEtage(k: number) {
    return this.plan.premier + k + 1 + this.bouclesIci() * ETAGES_PAR_PALIER;
  }

  /** Les galeries inexplorées continuent sous le trentième étage : seul le dernier palier les compte. */
  private bouclesIci() {
    return this.palier === PALIERS_MINES.length - 1 ? ctx.jeu.descente().boucle : 0;
  }

  /** Le bandeau dit où l'on est et jusqu'où l'on est descendu ; l'ombre s'épaissit avec la profondeur. */
  private majProfondeur() {
    const ty = Math.floor(this.joueur.y / TUILE), part = Phaser.Math.Clamp(ty / this.plan.h, 0, 1);
    this.noir?.setAlpha(this.ambiance.ombre + 0.14 * part);
    if (this.royaume !== 'mines') return;
    const k = trancheDe(ty);
    // De cinq en cinq mètres : le chiffre ne tremble pas à chaque saut.
    const metres = Math.round(((this.palier + this.bouclesIci()) * this.plan.h + ty) / 5) * 5;
    if (k === this.etageAffiche && metres === this.profondeurAffichee) return;
    this.etageAffiche = k;
    this.profondeurAffichee = metres;
    const n = this.numeroEtage(k);
    ctx.ui.bandeau(`${this.ambiance.nom} · étage ${n}${n > NB_ETAGES_MINES ? '' : ` sur ${NB_ETAGES_MINES}`} · −${metres} m`);
  }

  private creerGisements() {
    const jeu = ctx.jeu;
    for (const o of this.plan.objets) {
      const g = o.gisement;
      ajouterCadre(this, g.sprite);
      if (g.epuise) ajouterCadre(this, g.epuise);
      const cle = `${this.royaume}:p${this.palier}:${o.index}`;
      const bx = o.tx * TUILE + 8, by = (o.ty + 1) * TUILE;
      const epuise = jeu.estEpuise(cle);
      const sprite = this.add.image(bx, by, (epuise && g.epuise ? g.epuise : g.sprite).cle, nomCadre(epuise && g.epuise ? g.epuise : g.sprite)).setOrigin(0.5, 1).setDepth(-1);
      if (epuise && !g.epuise) sprite.setAlpha(0.25);
      const vivant: ObjetVivant = { sprite, gisement: g, cle, epuise, bx, by };
      // Le Flair du prospecteur (collection complète des Mines) : les filons gorgés de gemmes du jour scintillent.
      if (g.rares?.length && jeu.filonGorge(cle)) {
        vivant.eclat = this.add.particles(bx, by - 8, 'icone:eclat', {
          x: { min: -6, max: 6 }, y: { min: -6, max: 4 }, lifespan: 700, frequency: 650, quantity: 1,
          speed: { min: 1, max: 4 }, scale: { start: 0.16, end: 0 }, tint: 0xfff3a0, blendMode: Phaser.BlendModes.ADD,
          emitting: !epuise,
        }).setDepth(30);
      }
      this.objets.push(vivant);
      this.interactifs.push({
        x: bx, y: by - 8, rayon: 15, repeter: true, metier: g.metier,
        libelle: () => libelleGisement(g, cle),
        agir: () => this.recolter(vivant),
      });
    }
  }

  private recolter(o: ObjetVivant) {
    const jeu = ctx.jeu;
    if (jeu.estEpuise(o.cle)) return;
    const g = o.gisement;
    if (bloqueParOutil(g)) return;
    this.occupe = true;
    this.versGauche = o.bx < this.joueur.x;
    const dir = this.versGauche ? 'gauche' : 'droite';
    this.joueur.play(g.metier === 'minage' ? animGeste('pioche', dir) : g.metier === 'bucheronnage' ? animGeste('hache', dir) : g.metier === 'cueillette' ? animGeste('cueille', dir) : `repos_${dir}`, true);
    this.time.delayedCall(170, () => {
      const res = jeu.frapper(o.cle, g);
      ctx.son(g.metier === 'minage' ? 'metalLatch' : 'cloth1', 0.6);
      this.tweens.add({ targets: o.sprite, x: o.bx + 1.5, duration: 45, yoyo: true, repeat: 1, onComplete: () => o.sprite.setX(o.bx) });
      // Éclats de roche.
      this.eclats(o.bx, o.by - 8, 4);
      if (res.termine) {
        envolerButin(this, res.butin, o.bx, o.by - 14);
        o.epuise = true;
        o.eclat?.stop();
        if (g.epuise) o.sprite.setTexture(g.epuise.cle, nomCadre(g.epuise));
        else this.tweens.add({ targets: o.sprite, alpha: 0.25, duration: 300 });
      }
      this.time.delayedCall(150, () => { this.occupe = false; });
    });
  }

  // ─── Coffre des Grottes d'encre (passage « profondeurs ») ───────────
  private creerCoffreDesProfondeurs() {
    const nuit = obscuriteDe(this.royaume);
    const c = this.plan.coffre;
    // Un coffre déjà vidé ne revient pas encombrer les descentes suivantes.
    if (nuit && c && !ctx.jeu.coffreOuvert(nuit.id)) this.interactifs.push(creerCoffre(this, nuit, c.tx * TUILE + 8, (c.ty + 1) * TUILE, -1));
  }

  private verifierRepousses() {
    for (const o of this.objets) {
      if (o.epuise && !ctx.jeu.estEpuise(o.cle)) {
        o.epuise = false;
        o.eclat?.start();
        o.sprite.setTexture(o.gisement.sprite.cle, nomCadre(o.gisement.sprite)).setAlpha(0);
        this.tweens.add({ targets: o.sprite, alpha: 1, duration: 600 });
      }
    }
  }

  // ─── Chauves-souris ─────────────────────────────────────────────────
  private creerChauveSouris({ id, tx, ty, x0, x1, index }: Plan['creatures'][number]) {
    const c = CREATURE[id];
    const v = c.visuel;
    const jeu = ctx.jeu;
    const cle = `${this.royaume}:p${this.palier}:c${index}`;
    const base = { x: tx * TUILE + 8, y: ty * TUILE + 8 };
    const phase = Math.random() * 10;
    const s = this.add.sprite(base.x, base.y, v.cle, 24).setOrigin(0.5, 0.78).play(v.repos).setDepth(20);
    const bulle = this.add.image(s.x, s.y, 'bulles', BULLE.coeur).setOrigin(0.5, 1).setScale(0.8).setVisible(false).setDepth(21);
    this.aChaqueImage((temps) => {
      const calme = jeu.enRepos(cle);
      s.setPosition(base.x, base.y + Math.sin(temps / (calme ? 700 : 300) + phase) * (calme ? 1.5 : 3));
      bulle.setPosition(s.x, s.y - 3);
      majBulleCreature(bulle, calme, Phaser.Math.Distance.Between(this.joueur.x, this.joueur.y, s.x, s.y));
    });
    const promener = () => {
      if (!s.active) return;
      const calme = jeu.enRepos(cle);
      const dist = (v.distance ?? 48) * (0.4 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1);
      const nx = Phaser.Math.Clamp(base.x + dist, x0 * TUILE + 8, x1 * TUILE + 8);
      s.setFlipX(nx < base.x);
      this.tweens.add({ targets: base, x: nx, duration: calme ? 3200 : 1700, ease: 'Sine.easeInOut' });
      this.time.delayedCall((calme ? 4200 : 2300) + Math.random() * 2500, promener);
    };
    this.time.delayedCall(Math.random() * 1500, promener);
    const it: Interactif = {
      x: base.x, y: base.y, rayon: 24,
      libelle: () => jeu.enRepos(cle) ? `${c.nom} — apaisée` : `E : Apaiser — ${c.nom} (${c.souffle} souffle)`,
      agir: () => {
        const r = jeu.apaiser(cle, c);
        if (!r.ok) { ctx.ui.message(r.raison!); return; }
        ctx.son('flute_2', 0.6);
        envolerIcone(this, c.essence, s.x, s.y - 8, 0, c.quantite);
        this.tweens.add({ targets: s, scale: 1.25, duration: 140, yoyo: true, repeat: 1 });
      },
    };
    this.interactifs.push(it);
    this.aChaqueImage(() => { it.x = base.x; it.y = base.y; });
  }

  // ─── Voyage ─────────────────────────────────────────────────────────
  private async voyager(vers: RoyaumeId) {
    const jeu = ctx.jeu;
    this.occupe = true;
    ctx.son('flute_3', 0.7);
    await ctx.ui.fondu();
    const depuis = this.royaume;
    jeu.visiter(vers);
    this.scene.start(sceneDuRoyaume(vers), { depuis });
  }

  // ─── Boucle ─────────────────────────────────────────────────────────
  private surEchelle(x: number, y: number) {
    const tx = Math.floor(x / TUILE), ty = Math.floor(y / TUILE);
    return this.plan.echelles.has(ty * this.plan.l + tx);
  }

  update(temps: number) {
    const jeu = ctx.jeu;
    const t = this.touches;
    const corps = this.joueur.body as Phaser.Physics.Arcade.Body;
    const bloque = ctx.ui.panneauOuvert();
    const libre = !bloque && !this.occupe;
    const a = entrees.axe();
    const gauche = libre && (t.LEFT.isDown || t.Q.isDown || t.A.isDown || a.x < -0.35);
    const droite = libre && (t.RIGHT.isDown || t.D.isDown || a.x > 0.35);
    const haut = libre && (t.UP.isDown || t.Z.isDown || t.W.isDown || a.y < -0.5);
    const bas = libre && (t.DOWN.isDown || t.S.isDown || a.y > 0.5);
    const saut = this.sautDemande && libre;
    this.sautDemande = false;
    const auSol = corps.blocked.down || corps.touching.down;
    if (auSol) this.dernierSol = temps;
    if (saut) this.sautAttendu = temps + SAUT_AVANCE;

    // Échelles : on s'y accroche en montant ou en descendant, on les quitte en sautant ou de côté.
    const cx = corps.center.x, cy = corps.center.y;
    const echelleIci = this.surEchelle(cx, cy);
    const echelleDessous = this.surEchelle(cx, corps.bottom + 3);
    if (!this.grimpe && ((haut && echelleIci) || (bas && (echelleDessous || (echelleIci && !auSol))))) {
      this.grimpe = true;
      corps.setAllowGravity(false);
      this.joueur.setX(Math.floor(cx / TUILE) * TUILE + 8);
    }
    // Bas, sur une planche sans échelle : on se laisse tomber à travers.
    const planche = [corps.left + 1, corps.right - 1].some((px) => this.planches.has(Math.floor((corps.bottom + 2) / TUILE) * this.plan.l + Math.floor(px / TUILE)));
    if (bas && auSol && !this.grimpe && planche) this.traverseJusqua = this.time.now + 180;
    if (this.grimpe) {
      this.sautAttendu = 0;
      // En bas du puits, on lâche l'échelle quand les pieds touchent la roche (la planche du haut, elle, se traverse).
      const piedsSurRoche = this.estRoche(Math.floor(cx / TUILE), Math.floor((corps.bottom + 1) / TUILE));
      // Contre la roche, on ne lâche pas : « haut » et le côté tenus ensemble montent jusqu'au rebord.
      const degage = (sens: number) => [corps.top + 1, corps.bottom - 1].every((py) => !this.estRoche(Math.floor(cx / TUILE) + sens, Math.floor(py / TUILE)));
      const sortir = (!echelleIci && !echelleDessous) || (gauche && degage(-1)) || (droite && degage(1)) || (bas && piedsSurRoche) || (saut && !haut);
      if (sortir) {
        this.grimpe = false;
        corps.setAllowGravity(true);
        if (saut) corps.setVelocityY(-SAUT * 0.7);
      } else {
        corps.setVelocity(0, haut ? -VITESSE_ECHELLE : bas ? VITESSE_ECHELLE : 0);
        this.joueur.play('marche_haut', true);
        if (haut || bas) this.joueur.anims.resume(); else this.joueur.anims.pause();
      }
    }

    if (!this.grimpe) {
      const vx = (droite ? 1 : 0) - (gauche ? 1 : 0);
      corps.setVelocityX(vx * this.vitesse);
      if (vx) this.versGauche = vx < 0;
      const dir = this.versGauche ? 'gauche' : 'droite';
      const peutSauter = auSol || (temps - this.dernierSol < ELAN_PERDU && corps.velocity.y >= 0);
      if (libre && temps < this.sautAttendu && peutSauter && !(haut && echelleIci)) { this.sautAttendu = 0; this.dernierSol = 0; corps.setVelocityY(-SAUT); ctx.son('blup_2', 0.25); }
      if (!this.occupe) {
        if (!auSol || vx) this.joueur.play(`marche_${dir}`, true);
        else this.joueur.play(`repos_${dir}`, true);
      }
      if (vx && auSol && temps > this.prochainPas) {
        this.prochainPas = temps + 300;
        ctx.son(`footstep0${Math.floor(Math.random() * 4)}`, 0.15);
      }
    }
    this.joueur.setDepth(10);
    this.majProfondeur();

    // Cible la plus proche, un peu devant le joueur.
    const px = this.joueur.x + (this.versGauche ? -5 : 5), py = this.joueur.y;
    let meilleur: Interactif | null = null, dMin = Infinity;
    for (const it of this.interactifs) {
      const d = Phaser.Math.Distance.Between(px, py, it.x, it.y);
      if (d < it.rayon && d < dMin && it.libelle() !== null) { dMin = d; meilleur = it; }
    }
    this.cible = meilleur;
    ctx.ui.invite(bloque ? null : meilleur?.libelle() ?? null);

    const justeAppuye = this.actionDemandee;
    this.actionDemandee = false;
    if (!bloque && this.cible && !this.occupe && !this.grimpe && (justeAppuye || ((t.E.isDown || entrees.tenu('agir')) && this.cible.repeter && temps > this.prochainCoup))) {
      this.prochainCoup = temps + 420 * ctx.jeu.cadenceRecolte(this.cible.metier);
      this.cible.agir();
    }

    if (temps > this.prochaineMemoire) {
      this.prochaineMemoire = temps + 3000;
      if (auSol && !this.grimpe) jeu.memoriserPosition(this.joueur.x, this.joueur.y);
    }
  }
}
