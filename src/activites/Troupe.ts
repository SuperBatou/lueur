// Bois des Cerisiers : la troupe. On ne coupe rien soi-même : on lance des grenouilles, elles abattent, portent et défendent.
// Rose : coupe deux fois plus vite. Bleue : nage et repêche. Dorée : réveille les runes et les arbres éternels.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { GISEMENT, ROYAUME } from '../data/monde.ts';
import type { Gisement } from '../data/types.ts';
import { jouerFx } from '../monde/fx.ts';
import { TUILE, lueurDouce, nomCadre, ajouterCadre } from '../monde/commun.ts';
import { entrees } from '../entrees.ts';
import { Ile } from './ile.ts';
import { COULEURS, ORDRE, ameliorationsDe, niveau, type Amelioration, type Couleur } from './atelier.ts';
import { don, memoire, page, retenir, vrai } from './page.ts';
import { Essai, auChoix, entier, hasard, melanger, morceau, nomTouche } from './socle.ts';

type Etat = 'suit' | 'vole' | 'travaille' | 'porte' | 'attend' | 'sonnee' | 'dort' | 'sauvage' | 'avalee';
interface Grenouille { c: Couleur; etat: Etat; x: number; y: number; s: Phaser.GameObjects.Sprite; but: Cible | null; t: number; rang: number }
/** Ce sur quoi une grenouille peut agir : un gisement à abattre, puis le lot à porter. */
interface Cible {
  x: number; y: number; genre: 'gisement' | 'lot' | 'bete'; nom: string; pv: number; pvMax: number; besoin: number; eau: boolean; rune: boolean; feu?: boolean; ruche?: boolean;
  butin: [string, number][]; equipe: Set<Grenouille>; s: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text | null; g?: Gisement; c?: number; fini: boolean; bois: boolean;
}
interface Abeille { x: number; y: number; ox: number; oy: number; s: Phaser.GameObjects.Sprite; repos: number; ruche: Cible }

export const TROUPE = { duree: 300, tempete: 80, max: 60, depart: ['r', 'r', 'r', 'r', 'r', 'b', 'b', 'd'] as Couleur[], vitesse: 92, portage: 36, bonus: 1.5 };
/** Une bête à combattre : une grosse limace gourmande. Ce qu'elle avale ressort quand elle tombe. */
interface Limace { c: Cible; s: Phaser.GameObjects.Sprite; ox: number; oy: number; secoue: number; avalees: Grenouille[]; a: number }
const TEINTE = Object.fromEntries(ORDRE.map((c) => [c, COULEURS[c].teinte])) as Record<Couleur, [number, number, number]>;
const HEXA = Object.fromEntries(ORDRE.map((c) => [c, (TEINTE[c][0] << 16) | (TEINTE[c][1] << 8) | TEINTE[c][2]])) as Record<Couleur, number>;
/** Ce que vaut une grenouille, améliorations comprises. */
const force = (g: Grenouille) => 1 + niveau(`gr_${g.c}_force`) * 0.3;
const vite = (c: Couleur) => 1 + niveau(`gr_${c}_vite`) * 0.2;
const portage = (g: Grenouille) => (g.c === 'v' ? 3 + niveau('gr_v_spec') : 1);
const BESOIN: Record<string, number> = { cerisier: 3, grand_cerisier: 5, jeune_cerisier: 2, ruche: 3, ruche_royale: 4, cerisier_eternel: 6, souche_runique: 2 };

/** Jusqu'où la souris vise, en pixels du monde. */
const PORTEE_SOURIS = 190;

/** Combien de grenouilles une cible accepte : une seule fleur n'occupe pas toute la troupe. */
const places = (c: Cible) => (c.besoin === 1 ? 1 : c.genre === 'bete' ? 14 : c.genre === 'lot' ? c.besoin * 2 : c.besoin + 3);

export class Troupe extends Essai {
  readonly activite = 'troupe' as const;
  readonly musique = ROYAUME.cerisiers.musique;
  readonly gestes = { a: { nom: 'Lancer' }, b: { nom: 'Siffler' }, c: { nom: () => COULEURS[this.couleur].nom } };
  private ile!: Ile;
  private x = 0; private y = 0; private face = { x: 0, y: 1 };
  private panier = { x: 0, y: 0 };
  private heros!: Phaser.GameObjects.Sprite;
  private gs: Grenouille[] = [];
  private cibles: Cible[] = [];
  private abeilles: Abeille[] = [];
  private couleur: Couleur = 'r';
  private champPanier!: Int16Array; private champNage!: Int16Array; private champMoi!: Int16Array; private champMoiNage!: Int16Array;
  private prochainChamp = 0; private prochainLancer = 0;
  private siffle = 0; private rond!: Phaser.GameObjects.Graphics; private zone!: Phaser.GameObjects.Graphics;
  private vise: Cible | null = null;
  private pointe = { x: 0, y: 0 };
  private rapporte = 0; private apaise = 0; private ralenti = 0; private rappel = false;
  private mare = { x: 0, y: 0 }; private limaces: Limace[] = []; private groupes: { x: number; y: number; c: Couleur; o: Phaser.GameObjects.GameObject[]; gs: Grenouille[] }[] = []; private pastilles!: Phaser.GameObjects.Graphics;
  private images = {} as Record<Couleur, string>;
  private petales!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() { super('Troupe'); }

  create() {
    this.preparer();
    this.zoomer(300);
    this.gs = []; this.cibles = []; this.abeilles = []; this.limaces = []; this.groupes = []; this.couleur = 'r'; this.rapporte = this.apaise = this.ralenti = this.siffle = this.prochainChamp = this.prochainLancer = 0; this.rappel = false; this.vise = null;
    this.preparerGrenouilles();
    this.ile = new Ile(this, 'cerisiers', 'sol_cerisiers', true);
    const { carte } = this.ile;
    const dep = carte.portails[0];
    this.panier = { x: (dep.tx + 0.5) * TUILE, y: dep.ty * TUILE };
    this.x = this.panier.x; this.y = this.panier.y + 30;
    this.dessinerPanier();
    this.mare = { x: this.panier.x - 84, y: this.panier.y + 6 };
    this.dessinerMare();
    for (const o of carte.objets) if (Math.hypot((o.tx + 0.5) * TUILE - this.mare.x, ((o.ty + 1) * TUILE - this.mare.y) * 1.3) > 52) this.planter(o.gisement, o.tx, o.ty);
    this.trouvaillesEau();
    this.refaireChamps();
    this.rond = this.add.graphics().setDepth(-100);
    this.zone = this.add.graphics().setDepth(90000);
    this.heros = this.add.sprite(this.x, this.y + 16, 'joueur', 0).setOrigin(0.5, 1).play('repos_bas');
    const equipe = (memoire.troupe.length >= 5 ? memoire.troupe : TROUPE.depart) as Couleur[];
    equipe.filter((c) => memoire.couleurs.includes(c)).forEach((c) => this.naitre(c, this.x + hasard(-26, 26), this.y + hasard(8, 30), 'suit'));
    this.sauvages();
    this.ronces();
    this.betes();
    this.pastilles = this.add.graphics().setDepth(69000);
    clavierCouleurs(this, (c) => this.choisir(c));
    this.petales = this.add.particles(0, 0, this.toile('petale_vent', 5, 4, (c) => { c.fillStyle = '#ff9fc8'; c.fillRect(0, 1, 5, 2); c.fillRect(1, 0, 3, 4); }), {
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(-420, -260, 840, 460) } as Phaser.Types.GameObjects.Particles.EmitZoneData, lifespan: 3200, frequency: 220,
      speedX: { min: 25, max: 70 }, speedY: { min: 10, max: 35 }, rotate: { min: 0, max: 360 }, alpha: { start: 0.9, end: 0 } }).setDepth(80000);
    const cam = this.cameras.main.setBounds(-120, -120, this.ile.largeur + 240, this.ile.hauteur + 240);
    cam.startFollow(this.heros, true, 0.15, 0.15, 0, 14);
    page.annonce('Lance tes grenouilles sur un arbre. À gauche du panier, la mare les améliore', 4200);
    page.legende([['lien', 'Cercle clair : à recruter'], ['mal', 'Limace : à combattre']]);
  }

  private preparerGrenouilles() {
    const src = this.textures.get('grenouille').getSourceImage() as HTMLImageElement;
    for (const c of ORDRE) {
      const cle = `grenouille_${c}`;
      if (this.textures.exists(cle)) { this.images[c] = this.textures.getBase64(cle, 28); continue; }
      const k = document.createElement('canvas');
      k.width = src.width; k.height = src.height;
      const g = k.getContext('2d')!;
      g.drawImage(src, 0, 0);
      const im = g.getImageData(0, 0, k.width, k.height), d = im.data, t = TEINTE[c];
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.max(d[i], d[i + 1], d[i + 2]) / 255; // on garde les ombres, on change la couleur
        if (v < 0.3) continue;
        for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, t[j] * (0.35 + v * 0.75) + Math.max(0, v - 0.85) * 160);
      }
      g.putImageData(im, 0, 0);
      this.textures.addSpriteSheet(cle, k as unknown as HTMLImageElement, { frameWidth: 16, frameHeight: 16 });
      this.anims.create({ key: `${cle}_repos`, frames: this.anims.generateFrameNumbers(cle, { start: 28, end: 41 }), frameRate: 8, repeat: -1 });
      this.anims.create({ key: `${cle}_saut`, frames: this.anims.generateFrameNumbers(cle, { start: 42, end: 50 }), frameRate: 20, repeat: -1 });
      this.images[c] = this.textures.getBase64(cle, 28);
    }
  }

  private dessinerPanier() {
    this.toile('panier', 40, 30, (c) => {
      const r = (f: string, x: number, y: number, l: number, h: number) => { c.fillStyle = f; c.fillRect(x, y, l, h); };
      r('#4a2c22', 4, 8, 32, 20); r('#4a2c22', 2, 6, 36, 8); r('#d99a56', 4, 8, 32, 4); r('#8a4f30', 6, 9, 28, 2);
      for (let y = 0; y < 3; y++) for (let x = 0; x < 7; x++) r((x + y) % 2 ? '#c07d43' : '#e3ab68', 6 + x * 4, 14 + y * 4, 4, 4);
      r('#ff9fc8', 17, 16, 6, 5); r('#fff', 19, 17, 2, 2);
    });
    const { x, y } = this.panier;
    this.add.image(x, y + 6, 'panier').setOrigin(0.5, 1).setDepth(y);
    lueurDouce(this, x, y - 10, 0xffd9a0, 46, y - 1);
  }

  private planter(g0: Gisement, tx: number, ty: number) {
    const g = GISEMENT[vrai(g0.id)];
    const x = (tx + 0.5) * TUILE, y = (ty + 1) * TUILE - 1;
    const c = ty * this.ile.carte.l + tx;
    if (g.bloque) this.ile.pris[c] = 1;
    const s = this.poser(g.sprite, x, y);
    const butin = g.butin.map((b) => [b.ressource, Math.max(1, Math.round(entier(b.min, b.max) * TROUPE.bonus))] as [string, number]);
    if (g.id === 'souche_runique' || (g.id === 'cerisier_eternel' && niveau('gr_d_spec'))) butin.push(['fragment_runique', (g.id === 'souche_runique' ? entier(1, 2) : 0) + niveau('gr_d_spec')]);
    if (g.id === 'ruche' && niveau('gr_m_spec')) for (const b of butin) b[1] += niveau('gr_m_spec');
    const cible: Cible = { x, y, genre: 'gisement', nom: g.nom, pv: g.coups * 3, pvMax: g.coups * 3, besoin: BESOIN[g.id] ?? 1, eau: false, rune: g.id === 'souche_runique' || g.id === 'cerisier_eternel', butin, equipe: new Set(), s, label: null, g, c, ruche: g.id === 'ruche' || g.id === 'ruche_royale', fini: false, bois: g.metier === 'bucheronnage' };
    this.cibles.push(cible);
    if (g.id === 'ruche' || g.id === 'ruche_royale') for (let k = 0; k < 2; k++) this.abeilles.push({ x: x + hasard(-14, 14), y: y - 20, ox: x, oy: y - 14, s: this.add.sprite(x, y - 20, 'abeille').play('abeille'), repos: 0, ruche: cible });
  }

  /** Des trouvailles flottent près des rives : seules les bleues vont les chercher. */
  private trouvaillesEau() {
    const { l, h, terre } = this.ile.carte;
    const cand: number[] = [];
    for (let y = 3; y < h - 3; y++) for (let x = 3; x < l - 3; x++) {
      if (terre[y * l + x] || terre[y * l + x - 1] || terre[y * l + x + 1] || terre[(y - 1) * l + x]) continue;
      for (let o = 2; o < 5; o++) if (terre[y * l + Math.min(l - 1, x + o)] || terre[y * l + Math.max(0, x - o)] || terre[Math.max(0, y - o) * l + x]) { cand.push(y * l + x); break; }
    }
    for (const c of melanger(cand).slice(0, 9)) {
      const b = auChoix<[string, number][]>([[['petale', entier(5, 8)]], [['miel', entier(3, 4)]], [['fragment_runique', 2]], [['bois_cerisier', entier(5, 7)]], [['champignon_rose', entier(4, 6)]]]);
      for (const q of b) q[1] = Math.round(q[1] * (1 + niveau('gr_b_spec') * 0.4));
      const lot = this.creerLot((c % l + 0.5) * TUILE, (Math.floor(c / l) + 0.6) * TUILE, b, 2, 'Trouvaille à l’eau', true);
      this.tweens.add({ targets: lot.s, angle: { from: -8, to: 8 }, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private creerLot(x: number, y: number, butin: [string, number][], besoin: number, nom: string, eau = false): Cible {
    const s = this.add.image(x, y, `icone:${don(butin[0][0])}`).setOrigin(0.5, 0.8).setScale(besoin >= 5 ? 1.15 : besoin >= 3 ? 0.95 : besoin === 2 ? 0.8 : 0.6).setDepth(y);
    const label = this.add.text(x, y - 24, '', { fontFamily: 'Pixelify Sans', fontSize: '10px', color: '#fff6dc', stroke: '#2a1f2e', strokeThickness: 3 }).setOrigin(0.5).setResolution(8).setDepth(70000);
    const lot: Cible = { x, y, genre: 'lot', nom, pv: 1, pvMax: 1, besoin, eau, rune: false, butin, equipe: new Set(), s, label, fini: false, bois: false };
    this.cibles.push(lot);
    return lot;
  }

  private naitre(c: Couleur, x: number, y: number, etat: Etat) {
    const s = this.add.sprite(x, y, `grenouille_${c}`, 28).setOrigin(0.5, 0.85).play(`grenouille_${c}_repos`);
    const g: Grenouille = { c, etat, x, y, s, but: null, t: 0, rang: this.gs.length };
    this.gs.push(g);
    return g;
  }

  private dessinerMare() {
    this.toile('mare', 92, 58, (c) => {
      const e = (f: string, m: number) => { c.fillStyle = f; c.beginPath(); c.ellipse(46, 30, 44 - m, 26 - m * 0.7, 0, 0, 7); c.fill(); };
      e('#5b4632', 0); e('#c9a873', 2); e('#2f7fa8', 6); e('#4aa7c9', 10); e('#73c7dc', 19);
      const n = (x: number, y: number, t: number) => { c.fillStyle = '#2f7a4a'; c.beginPath(); c.ellipse(x, y, t, t * 0.6, 0, 0.5, 6.1); c.lineTo(x, y); c.fill(); c.fillStyle = '#5bb56a'; c.beginPath(); c.ellipse(x - 1, y - 1, t - 2, t * 0.6 - 1.5, 0, 0.5, 6.1); c.lineTo(x, y); c.fill(); };
      n(26, 26, 9); n(60, 38, 10); n(66, 20, 7); c.fillStyle = '#ff9fc8'; c.fillRect(63, 16, 6, 4); c.fillStyle = '#fff'; c.fillRect(65, 15, 2, 3);
      for (const x of [8, 12, 80, 85]) { c.fillStyle = '#3f8a4c'; c.fillRect(x, 4 + (x % 5), 2, 20); c.fillStyle = '#7a4a2c'; c.fillRect(x - 1, 2 + (x % 5), 4, 7); }
    });
    const { x, y } = this.mare;
    this.add.image(x, y, 'mare').setDepth(-200);
    ([['r', -20, -4], ['b', 14, 8], ['d', 20, -9]] as [Couleur, number, number][]).forEach(([c, a, b]) => this.add.sprite(x + a, y + b, `grenouille_${c}`).play(`grenouille_${c}_repos`).setDepth(-199));
    this.add.text(x, y - 38, 'La mare', { fontFamily: 'Pixelify Sans', fontSize: '11px', color: '#fff6dc', stroke: '#2a1f2e', strokeThickness: 3 }).setOrigin(0.5).setResolution(8).setDepth(70000);
    for (let b = -1; b <= 1; b++) for (let a = -2; a <= 2; a++) { const c = this.ile.case(x + a * 16, y + b * 14); if (c >= 0 && Math.hypot(a / 2.4, b / 1.4) < 1) this.ile.pris[c] = 1; }
  }

  /** La mare : faire éclore, débloquer une couleur, améliorer chacune. Le temps s'arrête pendant qu'on y est. */
  private ouvrirMare() {
    this.scene.pause();
    ctx.son('blup_2', 0.6);
    const membres = () => this.gs.filter((g) => g.etat !== 'sauvage').length;
    const eclore = (c: Couleur): Amelioration => ({ id: `eclore_${c}`, nom: `Faire éclore une ${COULEURS[c].une}`, icone: 'petale', image: this.images[c], max: 1, effet: () => `Troupe : ${membres()}/${TROUPE.max}`, cout: () => (membres() >= TROUPE.max ? [['petale', 9999]] : COULEURS[c].oeuf), achat: () => { this.naitre(c, this.mare.x + hasard(-20, 20), this.mare.y + 34, 'suit'); } });
    page.atelier({
      titre: 'La mare aux grenouilles', intro: 'Chaque couleur a son talent. Agrandis la troupe, réveille de nouvelles couleurs et rends-les plus fortes. Tout reste acquis d’une sortie à l’autre.', partir: 'Repartir',
      groupes: () => ORDRE.map((c) => {
        const k = COULEURS[c], teinte = `rgb(${k.teinte.join()})`;
        if (!memoire.couleurs.includes(c)) return { titre: `${k.nom}, encore endormies`, note: k.role, couleur: teinte, lignes: [{ id: `ouvrir_${c}`, nom: `Réveiller les ${k.nom.toLowerCase()}`, icone: 'essence_florale', image: this.images[c], max: 1, effet: () => 'Deux grenouilles te rejoignent tout de suite', cout: () => k.cle!, achat: () => { memoire.couleurs.push(c); retenir(); for (let n = 0; n < 2; n++) this.naitre(c, this.mare.x + hasard(-20, 20), this.mare.y + 34, 'suit'); ctx.son('flute_3', 0.7); } }] };
        return { titre: k.nom, note: k.role, couleur: teinte, lignes: [eclore(c), ...ameliorationsDe(c)] };
      }),
      fini: () => { this.scene.resume(); page.butin(this.butin); },
    });
  }

  /** Des grenouilles sauvages attendent, par trois, sur un tapis de fleurs : un cercle clair, une pancarte, et une flèche au bord de l'écran. */
  private sauvages() {
    const { l, h } = this.ile.carte;
    const lieux: { x: number; y: number }[] = [];
    for (let n = 0; n < 900 && lieux.length < 8; n++) {
      const x = hasard(3, l - 3) * TUILE, y = hasard(3, h - 3) * TUILE, d = this.champPanier[this.ile.case(x, y)];
      if (!this.ile.libre(x, y) || d < (lieux.length ? 12 : 8) || (!lieux.length && d > 14) || lieux.some((p) => Math.hypot(p.x - x, p.y - y) < 150) || Math.hypot(this.mare.x - x, this.mare.y - y) < 80) continue;
      lieux.push({ x, y });
    }
    this.toile('nid', 76, 50, (c) => {
      c.fillStyle = 'rgba(143,245,210,.35)'; c.beginPath(); c.ellipse(38, 25, 34, 21, 0, 0, 7); c.fill();
      for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283, x = Math.round(38 + Math.cos(a) * 33), y = Math.round(25 + Math.sin(a) * 20); c.fillStyle = '#2f8a5c'; c.fillRect(x - 3, y, 6, 3); c.fillStyle = k % 2 ? '#ffffff' : '#ffe28a'; c.fillRect(x - 2, y - 3, 5, 5); c.fillStyle = '#ff9f43'; c.fillRect(x, y - 1, 1, 1); }
    });
    lieux.forEach((p, n) => {
      const c = memoire.couleurs[n % memoire.couleurs.length] as Couleur, gs = [0, 1, 2].map((k) => this.naitre(c, p.x + (k - 1) * 15, p.y + (k % 2) * 9 - 2, 'sauvage'));
      gs.forEach((g) => { g.s.setScale(1.3).setTint(0xdfe6ea); g.x += 0.01; });
      const t = this.add.text(p.x, p.y - 34, `À recruter : 3 ${COULEURS[c].nom.toLowerCase()}`, { fontFamily: 'Pixelify Sans', fontSize: '11px', color: '#2a1f2e', backgroundColor: '#c9ffe9', padding: { x: 5, y: 2 } }).setOrigin(0.5).setResolution(8).setDepth(69500);
      this.tweens.add({ targets: t, y: t.y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.groupes.push({ ...p, c, gs, o: [this.add.image(p.x, p.y + 2, 'nid').setDepth(-150), t, lueurDouce(this, p.x, p.y, 0x8ff5d2, 44, -160)] });
    });
  }

  private endroit(loin: number, ecart: number) {
    const { l, h } = this.ile.carte;
    for (let n = 0; n < 500; n++) {
      const x = hasard(3, l - 3) * TUILE, y = hasard(3, h - 3) * TUILE;
      if (this.ile.libre(x, y) && this.ile.libre(x - 16, y) && this.ile.libre(x + 16, y) && this.champPanier[this.ile.case(x, y)] >= loin && this.groupes.every((g) => Math.hypot(g.x - x, g.y - y) > ecart)) return { x, y };
    }
    return null;
  }
  /** Des ronces gardent un coffre : seules les braises en viennent à bout. */
  private ronces() {
    this.toile('ronces', 48, 38, (c) => {
      const p = (f: string, x: number, y: number, l: number, h: number) => { c.fillStyle = f; c.fillRect(x, y, l, h); };
      for (let k = 0; k < 60; k++) { const a = k * 2.4, d = Math.sqrt(k / 60) * 20, x = Math.round(24 + Math.cos(a) * d), y = Math.round(21 + Math.sin(a) * d * 0.7); p(k % 3 ? '#4a2340' : '#6b2f52', x - 4, y - 1, 9, 3); p('#8f3f63', x - 1, y - 4, 2, 7); if (k % 4 === 0) p('#e8505b', x + 2, y - 3, 3, 3); }
    });
    for (let n = 0; n < 6; n++) {
      const p = this.endroit(8, 60);
      if (!p) continue;
      const coffre = this.poser(morceau('coffre', 8, 6, 17, 15), p.x, p.y + 1), s = this.add.image(p.x, p.y + 9, 'ronces').setOrigin(0.5, 1).setDepth(p.y + 4).setAlpha(0.95);
      s.once('destroy', () => coffre.destroy());
      const butin = auChoix<[string, number][]>([[['petale_eternel', entier(2, 4)], ['petale', 8]], [['gelee_royale', entier(3, 5)], ['miel', 4]], [['fragment_runique', entier(3, 5)], ['bois_cerisier', 8]]]);
      this.cibles.push({ x: p.x, y: p.y, genre: 'gisement', nom: 'Coffre pris dans les ronces', pv: 16, pvMax: 16, besoin: 4, eau: false, rune: false, feu: true, butin, equipe: new Set(), s, label: null, c: this.ile.case(p.x, p.y), fini: false, bois: false });
    }
  }
  private betes() {
    for (let n = 0; n < 4; n++) {
      const p = this.endroit(20, 110);
      if (!p) continue;
      const s = this.add.sprite(p.x, p.y, 'limace').setOrigin(0.5, 1).setScale(2).play('limace');
      const c: Cible = { x: p.x, y: p.y, genre: 'bete', nom: 'Limace gourmande', pv: 42, pvMax: 42, besoin: 6, eau: false, rune: false, butin: [['essence_florale', 5], ['gelee_royale', entier(2, 3)], ['petale_eternel', entier(1, 2)], ['miel', 3]], equipe: new Set(), s, label: null, fini: false, bois: false };
      this.cibles.push(c);
      this.limaces.push({ c, s, ox: p.x, oy: p.y, secoue: 0, avalees: [], a: hasard(0, 6) });
    }
  }
  private ramper(b: Limace, dt: number) {
    const c = b.c;
    if (c.fini) return;
    const proie = [...this.gs.filter((g) => g.etat !== 'sauvage' && g.etat !== 'dort' && g.etat !== 'avalee' && g.etat !== 'vole'), null].map((g) => ({ g, x: g ? g.x : this.x, y: g ? g.y : this.y })).map((p) => ({ ...p, d: Math.hypot(p.x - c.x, p.y - c.y) })).sort((p, q) => p.d - q.d)[0];
    const chasse = proie.d < 85 && Math.hypot(b.ox - c.x, b.oy - c.y) < 130;
    b.a += dt * 0.4;
    const tx = chasse ? proie.x : b.ox + Math.cos(b.a) * 36, ty = chasse ? proie.y : b.oy + Math.sin(b.a) * 24, dx = tx - c.x, dy = ty - c.y, l = Math.hypot(dx, dy) || 1;
    if (l > 10) { const p = { x: c.x, y: c.y }, v = (chasse ? 24 : 12) * (c.equipe.size > 5 ? 0.4 : 1); this.ile.glisser(p, dx / l * v * dt, dy / l * v * dt); c.x = p.x; c.y = p.y; }
    b.s.setPosition(c.x, c.y + 6).setDepth(c.y).setFlipX(dx > 0);
    b.secoue += dt * (c.equipe.size || proie.d < 26 ? 1 : 0.2);
    if (b.secoue > 3.6) b.s.setTint(0xffc0a0); // elle rougit juste avant de se secouer : c'est le moment de siffler
    if (b.secoue < 4.4) return;
    b.secoue = 0; b.s.clearTint();
    this.cameras.main.shake(140, 0.004); ctx.son('blup_1', 0.8);
    jouerFx(this, 'anneau', c.x, c.y - 10, { teinte: 'blanc', taille: 90 });
    const pres = this.gs.filter((g) => ['travaille', 'attend', 'suit', 'porte'].includes(g.etat) && Math.hypot(g.x - c.x, g.y - c.y) < 40);
    melanger(pres).forEach((g, k) => {
      this.lacher(g);
      if (k < 2) { g.etat = 'avalee'; g.s.setVisible(false); b.avalees.push(g); return; }
      const a = Math.atan2(g.y - c.y, g.x - c.x); g.x += Math.cos(a) * 26; g.y += Math.sin(a) * 20; g.etat = 'attend'; g.t = -0.6;
    });
    if (pres.length) this.mot(`${Math.min(2, pres.length)} avalées !`, c.x, c.y - 44, '#ff9a8a', 12);
    if (Math.hypot(this.x - c.x, this.y - c.y) < 34) this.ralenti = this.temps + 1.2;
  }
  private vaincre(c: Cible) {
    const b = this.limaces.find((q) => q.c === c)!;
    c.fini = true;
    for (const g of [...c.equipe]) { g.but = null; g.etat = 'attend'; g.t = 0; }
    c.equipe.clear();
    for (const g of b.avalees) { g.etat = 'suit'; g.x = c.x + hasard(-14, 14); g.y = c.y + hasard(0, 10); g.s.setVisible(true); }
    jouerFx(this, 'nova', c.x, c.y - 10, { teinte: 'nature', taille: 110 });
    ctx.son('flute_4', 0.8);
    page.annonce(b.avalees.length ? `Limace vaincue, ${b.avalees.length} grenouilles libérées` : 'Limace vaincue !');
    b.s.destroy();
    this.limaces.splice(this.limaces.indexOf(b), 1);
    const lot = this.creerLot(c.x, c.y, c.butin, 6, 'Trésor de la limace');
    lot.s.setScale(1.5);
  }

  private refaireChamps() {
    this.champPanier = this.ile.champ(this.panier.x, this.panier.y + 12);
    this.champNage = this.ile.champ(this.panier.x, this.panier.y + 12, true);
  }

  // ─── Une image ──────────────────────────────────────────────────────
  update(_t: number, ms: number) {
    if (this.fini || page.ouvert) return;
    const dt = Math.min(0.04, ms / 1000);
    this.temps += dt;
    const d = this.dir(), m = Math.hypot(d.x, d.y);
    const v = TROUPE.vitesse * (this.temps < this.ralenti ? 0.45 : 1);
    if (m > 0.1) { this.face = { x: d.x / m, y: d.y / m }; const p = { x: this.x, y: this.y }; this.ile.glisser(p, d.x * v * dt, d.y * v * dt); this.x = p.x; this.y = p.y; }
    // À l'arrêt, il regarde là où la souris vise.
    const f = m > 0.1 || !this.souris() ? this.face : { x: this.pointe.x - this.x, y: this.pointe.y - this.y };
    const sens = Math.abs(f.x) > Math.abs(f.y) ? (f.x < 0 ? 'gauche' : 'droite') : f.y < 0 ? 'haut' : 'bas';
    this.heros.setPosition(this.x, this.y + 16).setDepth(this.y).play(`${m > 0.1 ? 'marche' : 'repos'}_${sens}`, true);
    if (this.temps > this.prochainChamp) { this.prochainChamp = this.temps + 0.35; this.champMoi = this.ile.champ(this.x, this.y); this.champMoiNage = this.ile.champ(this.x, this.y, true); }
    if (this.vient('c')) this.changerCouleur();
    if (this.vient('b')) this.siffler();
    const mare = Math.hypot(this.x - this.mare.x, (this.y - this.mare.y) * 1.3) < 64;
    if (this.vient('a') && mare) { this.ouvrirMare(); return; }
    this.viser();
    const souris = this.input.activePointer;
    if (!mare && (this.tient('a') || (souris.isDown && entrees.mode !== 'tactile')) && this.temps > this.prochainLancer) { this.prochainLancer = this.temps + 0.17; this.lancer(); }
    this.apaiser(dt, m > 0.1);
    for (const g of this.gs) this.vivre(g, dt);
    for (const c of this.cibles) this.travailler(c, dt);
    this.cibles = this.cibles.filter((c) => !c.fini);
    for (const b of [...this.limaces]) this.ramper(b, dt);
    for (const a of this.abeilles) this.voler(a, dt);
    this.abeilles = this.abeilles.filter((a) => { if (!a.ruche.fini) return true; a.s.destroy(); return false; });
    this.tempeter();
    this.afficher(dt);
  }

  private suiveuses(c?: Couleur) { return this.gs.filter((g) => g.etat === 'suit' && (!c || g.c === c)); }
  private choisir(c: Couleur) { if (this.gs.some((g) => g.c === c && g.etat !== 'sauvage')) { this.couleur = c; ctx.son('bip_1', 0.4); } }
  private changerCouleur() {
    for (let k = 1; k <= ORDRE.length; k++) { const c = ORDRE[(ORDRE.indexOf(this.couleur) + k) % ORDRE.length]; if (this.gs.some((g) => g.c === c && g.etat !== 'sauvage')) { this.couleur = c; break; } }
    ctx.son('bip_1', 0.4);
  }
  private siffler() {
    this.siffle = 0.7;
    ctx.son('flute_1', 0.6);
    for (const g of this.gs) if (g.etat !== 'sauvage' && g.etat !== 'dort' && g.etat !== 'sonnee' && g.etat !== 'avalee' && g.etat !== 'vole' && Math.hypot(g.x - this.x, g.y - this.y) < 170) { this.lacher(g); g.etat = 'suit'; }
  }
  private lacher(g: Grenouille) { g.but?.equipe.delete(g); g.but = null; }

  private convient(c: Cible, coul: Couleur) { return !(c.eau && coul !== 'b') && !(c.rune && coul !== 'd') && !(c.feu && coul !== 'f'); }
  private viser() {
    const p = this.souris();
    // Souris : l'anneau se pose sous elle, ou au bout de la portée dans sa direction quand elle est plus loin.
    let but = { x: this.x + this.face.x * 80, y: this.y + this.face.y * 80 };
    if (p) { const dx = p.x - this.x, dy = p.y - this.y, l = Math.hypot(dx, dy) || 1, r = Math.min(PORTEE_SOURIS, l); but = { x: this.x + dx / l * r, y: this.y + dy / l * r }; }
    let mieux: Cible | null = null, score = 1e9;
    for (const c of this.cibles) {
      if (c.fini || c.equipe.size >= places(c)) continue;
      const dx = c.x - this.x, dy = c.y - 6 - this.y, dist = Math.hypot(dx, dy);
      let s: number;
      if (p) { if (dist > PORTEE_SOURIS) continue; s = Math.hypot(c.x - but.x, c.y - 10 - but.y); if (s > 30) continue; }
      else { if (dist > 125) continue; const cos = (dx * this.face.x + dy * this.face.y) / (dist || 1); if (cos < 0.5) continue; s = dist * (2.2 - cos * 1.2); }
      if (!this.convient(c, this.couleur)) s += 60;
      if (s < score) { score = s; mieux = c; }
    }
    this.vise = mieux;
    this.pointe = mieux ? { x: mieux.x, y: mieux.y } : but;
  }

  private lancer() {
    if (this.vise && !this.convient(this.vise, this.couleur)) { this.mot(this.vise.eau ? 'Seules les bleues nagent' : this.vise.feu ? 'Il faut des braises : va à la mare' : 'Seules les dorées éveillent les runes', this.vise.x, this.vise.y - 34, '#ffd0c4'); this.prochainLancer = this.temps + 0.7; return; }
    const l = this.suiveuses(this.couleur).sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y));
    const g = l[0];
    if (!g || Math.hypot(g.x - this.x, g.y - this.y) > 95) { if (!l.length && this.suiveuses().length) this.changerVersPresente(); return; }
    const cible = this.vise;
    const fin = { x: this.pointe.x + hasard(-7, 7), y: this.pointe.y + hasard(-3, 5) };
    if (!cible && !(g.c === 'b' || this.ile.libre(fin.x, fin.y))) return;
    g.etat = 'vole'; g.t = 0;
    if (cible) { g.but = cible; cible.equipe.add(g); }
    const x0 = this.x, y0 = this.y - 10;
    ctx.son('squick_1', 0.22);
    g.s.play(`grenouille_${g.c}_saut`);
    this.tweens.addCounter({ from: 0, to: 1, duration: 380, onUpdate: (tw) => {
      const k = tw.getValue()!;
      g.x = x0 + (fin.x - x0) * k; g.y = y0 + (fin.y - y0) * k;
      g.s.setPosition(g.x, g.y - Math.sin(k * Math.PI) * 38).setDepth(60000).setAngle(k * 360);
    }, onComplete: () => { g.s.setAngle(0); if (g.etat !== 'vole') return; g.etat = g.but && !g.but.fini ? (g.but.genre === 'lot' ? 'porte' : 'travaille') : 'attend'; if (g.but?.fini) g.but = null; } });
  }
  private changerVersPresente() { const g = this.suiveuses()[0]; if (g) this.couleur = g.c; }

  private apaiser(dt: number, bouge: boolean) {
    const pres = this.gs.filter((g) => g.etat === 'sauvage' && Math.hypot(g.x - this.x, g.y - this.y) < 44);
    if (!pres.length || bouge) { this.apaise = Math.max(0, this.apaise - dt * 2); return; }
    this.apaise += dt / 1.3;
    if (this.apaise < 1) return;
    this.apaise = 0;
    let rejoint = 0;
    for (const g of pres) if (this.gs.filter((q) => q.etat !== 'sauvage').length < TROUPE.max) { g.etat = 'suit'; g.s.setScale(1).clearTint(); rejoint++; jouerFx(this, 'scintille', g.x, g.y - 6, { teinte: 'nature', taille: 30 }); }
    // Troupe au complet : elles laissent leur essence et repartent dans les herbes.
    const parties = pres.filter((g) => g.etat === 'sauvage');
    this.gs = this.gs.filter((g) => !parties.includes(g));
    for (const g of parties) this.tweens.add({ targets: g.s, alpha: 0, y: g.y - 14, duration: 500, onComplete: () => g.s.destroy() });
    ctx.son('flute_2', 0.6);
    this.gagner('essence_florale', 2, pres[0].x, pres[0].y - 10);
    for (const q of this.groupes.filter((q) => q.gs.some((g) => pres.includes(g)))) q.o.forEach((o) => o.destroy());
    this.groupes = this.groupes.filter((q) => !q.gs.some((g) => pres.includes(g)));
    if (rejoint) this.mot(`+${rejoint} ${COULEURS[pres[0].c].nom} !`, this.x, this.y - 34, '#c9ffe9', 15);
    page.annonce(rejoint ? `${rejoint} ${COULEURS[pres[0].c].nom.toLowerCase()} rejoignent la troupe` : 'La troupe est au complet, elles te laissent leur essence');
  }

  private vivre(g: Grenouille, dt: number) {
    g.t += dt;
    let vx = 0, vy = 0;
    if (g.etat === 'vole' || g.etat === 'dort' || g.etat === 'avalee') return;
    if (g.etat === 'sonnee') { if (g.t > 4) { g.etat = 'attend'; g.s.setAngle(0).clearTint(); } return; }
    if (g.etat === 'suit') {
      const a = g.rang * 2.4, r = 14 + Math.sqrt(g.rang) * 6;
      const dx = this.x - this.face.x * 16 + Math.cos(a) * r - g.x, dy = this.y - this.face.y * 14 + Math.sin(a) * r * 0.7 - g.y, dist = Math.hypot(this.x - g.x, this.y - g.y);
      if (dist > 60) { const p = this.ile.pente(g.c === 'b' ? this.champMoiNage : this.champMoi, g.x, g.y); if (p) { vx = p.x * 125 * vite(g.c); vy = p.y * 125 * vite(g.c); } else if (g.c !== 'b') { vx = dx / dist * 60; vy = dy / dist * 60; } }
      else { const l = Math.hypot(dx, dy); if (l > 5) { vx = dx / l * Math.min(105, l * 5); vy = dy / l * Math.min(105, l * 5); } }
      const p = { x: g.x, y: g.y };
      if (g.c === 'b') { p.x += vx * dt; p.y += vy * dt; } else this.ile.glisser(p, vx * dt, vy * dt, (x, y) => this.ile.terre(x, y));
      g.x = p.x; g.y = p.y;
    } else if (g.etat === 'attend') {
      // Sans ordre, une grenouille s'occupe toute seule de ce qui traîne à côté d'elle.
      if (g.t > 0.5) {
        g.t = 0;
        const c = this.cibles.filter((q) => !q.fini && this.convient(q, g.c) && q.equipe.size < places(q) && Math.hypot(q.x - g.x, q.y - g.y) < 72)
          .sort((a, b) => (a.genre === 'lot' ? -40 : 0) - (b.genre === 'lot' ? -40 : 0) + Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y))[0];
        if (c) { g.but = c; c.equipe.add(g); g.etat = c.genre === 'lot' ? 'porte' : 'travaille'; }
      }
    } else if (g.but && !g.but.fini && (g.etat === 'travaille' || g.etat === 'porte')) {
      const n = [...g.but.equipe].indexOf(g), tot = g.but.equipe.size, a = (n / tot) * Math.PI * 2 + 0.4, r = g.but.genre === 'lot' ? 9 : g.but.genre === 'bete' ? 15 : 13;
      const dx = g.but.x + Math.cos(a) * r - g.x, dy = g.but.y + Math.sin(a) * r * 0.6 + 2 - g.y, l = Math.hypot(dx, dy);
      if (l > 2) { const k = Math.min(l * 9, 110); vx = dx / l * k; vy = dy / l * k; g.x += vx * dt; g.y += vy * dt; }
    } else if (g.etat === 'travaille' || g.etat === 'porte') { g.but = null; g.etat = 'attend'; g.t = 0; }
    const bouge = Math.hypot(vx, vy) > 14;
    const nage = !this.ile.terre(g.x, g.y);
    g.s.setPosition(g.x, g.y + (nage ? 3 : 0) - (g.etat === 'travaille' ? Math.abs(Math.sin(this.temps * 11 + g.rang)) * 6 : 0)).setDepth(g.y + 1).setAlpha(nage ? 0.8 : 1);
    if (Math.abs(vx) > 8) g.s.setFlipX(vx < 0);
    g.s.play(`grenouille_${g.c}_${bouge || g.etat === 'travaille' ? 'saut' : 'repos'}`, true);
  }

  private travailler(c: Cible, dt: number) {
    if (c.fini) return;
    const la = [...c.equipe].filter((g) => (g.etat === 'travaille' || g.etat === 'porte') && Math.hypot(g.x - c.x, g.y - c.y) < 26);
    if (c.genre !== 'lot') {
      if (!la.length) return;
      const brule = 3 + niveau('gr_f_spec');
      const coups = la.reduce((s, g) => s + force(g) * (g.c === 'r' && c.bois ? 2 + niveau('gr_r_spec') * 0.5 : g.c === 'f' && (c.feu || c.genre === 'bete') ? brule * (c.feu ? 0.5 : 1) : 1), 0);
      const avant = Math.floor(c.pv);
      c.pv -= coups * dt * 1.15;
      if (Math.floor(c.pv) !== avant) { this.tweens.add({ targets: c.s, angle: { from: auChoix([-3, 3]), to: 0 }, duration: 120 }); if (Math.random() < 0.4) ctx.son(c.bois ? 'chop' : 'cloth1', 0.16); }
      if (c.pv > 0) return;
      if (c.genre === 'bete') { this.vaincre(c); return; }
      c.fini = true;
      jouerFx(this, 'eclat', c.x, c.y - 12, { teinte: 'nature', taille: 50 });
      c.s.destroy();
      if (c.g?.epuise) { ajouterCadre(this, c.g.epuise); this.add.image(c.x, c.y, c.g.epuise.cle, nomCadre(c.g.epuise)).setOrigin(0.5, 1).setDepth(c.y - 5); }
      this.ile.pris[c.c!] = 0;
      this.refaireChamps();
      const lot = this.creerLot(c.x, c.y + 2, c.butin, c.besoin, c.nom);
      for (const g of c.equipe) { g.but = lot; lot.equipe.add(g); if (g.etat === 'travaille') g.etat = 'porte'; }
      c.equipe.clear();
      return;
    }
    const vrai = la.reduce((s, g) => s + portage(g), 0);
    c.label!.setText(vrai || Math.hypot(c.x - this.x, c.y - this.y) < 90 ? `${vrai}/${c.besoin}` : '').setPosition(c.x, c.y - 22).setColor(vrai >= c.besoin ? '#c9f59a' : '#fff6dc');
    if (vrai < c.besoin) return;
    const dx = this.panier.x - c.x, dy = this.panier.y - c.y;
    if (Math.hypot(dx, dy) < 22) { this.deposer(c); return; }
    const p = Math.hypot(dx, dy) < 40 ? { x: dx / Math.hypot(dx, dy), y: dy / Math.hypot(dx, dy) } : this.ile.pente(c.eau ? this.champNage : this.champPanier, c.x, c.y);
    if (!p) return;
    const v = TROUPE.portage * (la.reduce((s, g) => s + vite(g.c), 0) / la.length) * Math.min(2, 0.7 + 0.3 * vrai / c.besoin + (vrai - c.besoin) * 0.12);
    c.x += p.x * v * dt; c.y += p.y * v * dt;
    c.s.setPosition(c.x, c.y - 7 - Math.abs(Math.sin(this.temps * 9)) * 2).setDepth(c.y + 2);
  }

  private deposer(c: Cible) {
    c.fini = true;
    c.butin.forEach(([id, n], k) => { this.gagner(id, n, this.panier.x, this.panier.y - 20, k); this.rapporte += n; });
    ctx.son('handleCoins', 0.4);
    jouerFx(this, 'scintille', this.panier.x, this.panier.y - 14, { teinte: 'lumiere', taille: 50 });
    c.s.destroy(); c.label?.destroy();
    // Les porteuses repartent vers toi : pas besoin de revenir les chercher.
    for (const g of c.equipe) { g.but = null; if (g.etat === 'porte') g.etat = 'suit'; }
    c.equipe.clear();
  }

  private voler(a: Abeille, dt: number) {
    a.repos -= dt;
    const menace = Math.hypot(this.x - a.ox, this.y - a.oy) < 95;
    const calme = [...a.ruche.equipe].some((g) => g.c === 'm');
    const proies = calme ? [] : this.gs.filter((g) => g.c !== 'm' && (g.etat === 'travaille' || g.etat === 'porte') && g.but === a.ruche);
    let tx = a.ox + Math.cos(this.temps * 2 + a.ox) * 20, ty = a.oy + Math.sin(this.temps * 3 + a.oy) * 12, v = 45;
    const p = calme ? undefined : menace ? { x: this.x, y: this.y } : proies[0]; // toi d'abord : c'est toi qui fais diversion
    if (p && a.repos <= 0) {
      tx = p.x; ty = p.y - 6; v = 70;
      if (Math.hypot(tx - a.x, ty - a.y) < 8) {
        a.repos = 3;
        ctx.son('bip_1', 0.3);
        if (menace) { this.ralenti = this.temps + 1.4; this.mot('Aïe !', this.x, this.y - 26, '#ffd86b'); }
        else { const g = proies[0]; this.lacher(g); g.etat = 'sonnee'; g.t = 0; g.s.setAngle(180); this.mot('Piquée', g.x, g.y - 12, '#ffd86b'); }
      }
    }
    const dx = tx - a.x, dy = ty - a.y, l = Math.hypot(dx, dy) || 1;
    a.x += dx / l * Math.min(v, l * 6) * dt; a.y += dy / l * Math.min(v, l * 6) * dt;
    a.s.setPosition(a.x, a.y).setDepth(a.y + 40).setFlipX(dx < 0);
  }

  private rayon() {
    const reste = TROUPE.duree - this.temps;
    if (reste > TROUPE.tempete) return Infinity;
    return 80 + Math.max(0, reste / TROUPE.tempete) * 620;
  }
  private tempeter() {
    const r = this.rayon();
    this.zone.clear();
    if (r === Infinity) return;
    if (!this.rappel) { this.rappel = true; page.annonce('La tempête de pétales ! Ramène tout le monde au panier', 4200); ctx.son('flute_4', 0.7); this.petales.setFrequency(25); }
    this.zone.lineStyle(500, 0xf28bb8, 0.42).strokeCircle(this.panier.x, this.panier.y, r + 250).lineStyle(3, 0xfff0f6, 0.9).strokeCircle(this.panier.x, this.panier.y, r);
    for (const g of this.gs) if (g.etat !== 'dort' && g.etat !== 'sauvage' && g.etat !== 'vole' && Math.hypot(g.x - this.panier.x, g.y - this.panier.y) > r) { this.lacher(g); g.etat = 'dort'; g.s.setAngle(0).anims.stop(); g.s.setTint(0x9a86b0); this.mot('Zzz', g.x, g.y - 12, '#e6d6ff'); }
    if (Math.hypot(this.x - this.panier.x, this.y - this.panier.y) > r) this.ralenti = this.temps + 0.2;
    if (this.temps >= TROUPE.duree) this.bilan('La tempête est passée');
  }
  protected quitter() { this.scene.resume(); this.bilan('Tu rentres'); }
  private bilan(titre: string) {
    const troupe = this.gs.filter((g) => g.etat !== 'sauvage'), dort = troupe.filter((g) => g.etat === 'dort').length;
    memoire.troupe = troupe.map((g) => g.c); retenir();
    this.finir(titre, dort ? `${dort} grenouilles se sont endormies dehors. Elles seront au panier pour la prochaine sortie.` : 'Toute la troupe est là.', [['Troupe', String(troupe.length)], ['Objets rapportés', String(this.rapporte)]], this.rapporte);
  }

  private afficher(dt: number) {
    const g = this.rond.clear();
    if (this.siffle > 0) { this.siffle -= dt; g.lineStyle(3, 0xfff6dc, this.siffle).strokeCircle(this.x, this.y, 170 * (1 - this.siffle / 0.7)); }
    if (this.apaise > 0) { g.lineStyle(2, 0xffffff, 0.4).strokeCircle(this.x, this.y, 44).lineStyle(3, 0x9be86a, 1).beginPath().arc(this.x, this.y, 44, -Math.PI / 2, -Math.PI / 2 + this.apaise * Math.PI * 2).strokePath(); }
    const coul = HEXA[this.couleur];
    const v = this.vise;
    g.lineStyle(2, coul, 0.95).strokeEllipse(this.pointe.x, this.pointe.y - 2, v ? 34 : 18, v ? 18 : 10);
    if (!v) g.fillStyle(coul, 0.4).fillEllipse(this.pointe.x, this.pointe.y - 2, 18, 10);
    this.petales.setPosition(this.x, this.y);
    const t = nomTouche('a');
    const ideal = !v ? '' : v.eau ? 'bleues seulement' : v.rune ? 'dorées seulement' : v.feu ? 'braises seulement' : v.genre === 'bete' ? 'les braises font très mal' : v.ruche ? 'attention aux abeilles' : v.bois ? 'les roses coupent plus vite' : '';
    const cible = v ? `${v.nom}${v.genre === 'bete' ? '' : `, il en faut ${v.besoin}`}${ideal ? ` (${ideal})` : ''}` : null;
    const sauvage = this.gs.some((q) => q.etat === 'sauvage' && Math.hypot(q.x - this.x, q.y - this.y) < 60);
    const mare = Math.hypot(this.x - this.mare.x, (this.y - this.mare.y) * 1.3) < 64;
    ctx.ui.invite(mare ? `${t ? `[${t}] ` : ''}Entrer dans la mare : débloquer, améliorer, faire éclore` : sauvage ? 'Reste sans bouger près d’elles pour les apaiser' : cible ? `${t ? `[${t}] ` : ''}${cible}` : null);
    const troupe = this.gs.filter((q) => q.etat !== 'sauvage');
    page.bas(ORDRE.filter((c) => memoire.couleurs.includes(c)).map((c, n) => `<button data-c="${c}" class="${c === this.couleur ? 'ici' : ''}" style="--t:rgb(${TEINTE[c].join()})"><img src="${this.images[c]}" alt=""><b>${this.suiveuses(c).length}<small>/${troupe.filter((q) => q.c === c).length}</small></b><span>${COULEURS[c].nom}</span><em>${COULEURS[c].court}</em>${entrees.mode === 'clavier' ? `<kbd>${n + 1}</kbd>` : ''}</button>`).join(''), 'couleurs');
    page.but(`<span>Troupe ${troupe.length}/${TROUPE.max}</span><span>${this.rapporte} rapportés</span>`);
    this.signaler();
    const reste = TROUPE.duree - this.temps;
    page.jauges([reste > TROUPE.tempete ? { nom: 'Avant la tempête', v: (reste - TROUPE.tempete) / (TROUPE.duree - TROUPE.tempete), classe: 'rose' } : { nom: 'La tempête se referme', v: reste / TROUPE.tempete, classe: 'rouge' }]);
  }

  /** Ce qui aide à lire l'île : inactives, limaces, et la direction des recrues les plus proches. */
  private signaler() {
    const g = this.pastilles.clear(), z = this.cameras.main.worldView;
    for (const q of this.gs) if (q.etat === 'attend' && q.t >= 0) g.fillStyle(0x2a1f2e, 1).fillCircle(q.x, q.y - 17, 4.5).fillStyle(HEXA[q.c], 1).fillCircle(q.x, q.y - 17, 3).fillStyle(0xffffff, 1).fillRect(q.x - 0.5, q.y - 19, 1.2, 2.6);
    for (const b of this.limaces) { const w = 38, k = b.c.pv / b.c.pvMax; this.cercler(this.rond, b.c.x, b.c.y + 2, 24, 'mal', 0.5); g.fillStyle(0x2a1f2e, 1).fillRect(b.c.x - w / 2 - 1, b.c.y - 48, w + 2, 6).fillStyle(0xe8505b, 1).fillRect(b.c.x - w / 2, b.c.y - 47, w * k, 4); }
    const p = [...this.groupes].sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0];
    if (!p || z.contains(p.x, p.y)) return;
    const a = Math.atan2(p.y - this.y, p.x - this.x), r = Math.min((z.width / 2 - 26) / Math.max(0.01, Math.abs(Math.cos(a))), (z.height / 2 - 52) / Math.max(0.01, Math.abs(Math.sin(a)))), x = z.centerX + Math.cos(a) * r, y = z.centerY + Math.sin(a) * r;
    g.fillStyle(0x2a1f2e, 0.85).fillCircle(x, y, 13).lineStyle(2, 0x8ff5d2, 1).strokeCircle(x, y, 13).fillStyle(HEXA[p.c], 1).fillEllipse(x, y + 1, 12, 9).fillCircle(x - 4, y - 4, 3).fillCircle(x + 4, y - 4, 3).fillStyle(0x2a1f2e, 1).fillCircle(x - 4, y - 4, 1.2).fillCircle(x + 4, y - 4, 1.2);
    g.fillStyle(0x8ff5d2, 1).fillTriangle(x + Math.cos(a) * 22, y + Math.sin(a) * 22, x + Math.cos(a + 0.45) * 15, y + Math.sin(a + 0.45) * 15, x + Math.cos(a - 0.45) * 15, y + Math.sin(a - 0.45) * 15);
  }
}

/** Les chiffres du clavier et les cartes du bas choisissent une couleur. */
function clavierCouleurs(scene: Phaser.Scene, choisir: (c: Couleur) => void) {
  const touche = (e: KeyboardEvent) => { const m = /^(?:Digit|Numpad)([1-6])$/.exec(e.code); const c = m && ORDRE.filter((q) => memoire.couleurs.includes(q))[Number(m[1]) - 1]; if (c) choisir(c); };
  const carte = (e: Event) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-c]'); if (b) { e.stopPropagation(); choisir(b.dataset.c as Couleur); } };
  scene.input.keyboard!.on('keydown', touche);
  document.addEventListener('pointerdown', carte, true);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { scene.input.keyboard!.off('keydown', touche); document.removeEventListener('pointerdown', carte, true); });
}
