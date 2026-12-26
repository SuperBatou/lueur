// Rivage Englouti : l'expédition en barque. Une mer cachée sous la brume, une cale à ranger, et la nuit qui vient.
// On accoste où l'on veut : les îles ont des habitants, un marché, un phare, des coffres et des trésors enterrés (archipel.ts).
// Marée haute : on passe partout, on drague le sable. Marée basse : les hauts-fonds barrent la route, coraux et huîtres affleurent.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { GISEMENT, ROYAUME } from '../data/monde.ts';
import { RESSOURCE } from '../data/ressources.ts';
import type { Carte } from '../monde/carte.ts';
import { TUILE, ajouterCadre, nomCadre } from '../monde/commun.ts';
import { jouerFx } from '../monde/fx.ts';
import { dessinerSolRivage } from '../monde/royaumes.ts';
import { urlIcone } from '../ui/icones.ts';
import { entrees } from '../entrees.ts';
import { BARQUE_ATELIER, niveau, payer, solde } from './atelier.ts';
import { DECOR, THEMES, meubler, type IleMer, type Point } from './archipel.ts';
import { don, page } from './page.ts';
import { Essai, auChoix, entier, hasard, morceau, nomTouche } from './socle.ts';

interface Lieu { quoi: Point; x: number; y: number; s: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | null; fait: boolean; bulle?: Phaser.GameObjects.Text }
interface Banc { x: number; y: number; o: Phaser.GameObjects.GameObject[]; reste: number }
type Genre = 'bois' | 'algues' | 'epave' | 'doree' | 'corail' | 'huitres' | 'coquillages';
interface Chose { g: Genre; x: number; y: number; s: Phaser.GameObjects.Image; reste: number; vx: number; vy: number; ici: number }
interface Lot { id: string; n: number; forme: [number, number][]; x: number; y: number }

export const BARQUE = { l: 150, h: 112, duree: 420, maree: 80, vitesse: 104, pied: 92, coque: 5, corde: 100, vue: 8 };
const COTE = 5; // colonnes de la cale ; les rangées dépendent de l'amélioration
/** La place que prend chaque ressource : [formes en cases], quantité au plus par lot. */
const FORMES: Record<string, { cases: [number, number][]; pile: number }> = {
  bois_flotte: { cases: [[0, 0], [1, 0], [2, 0]], pile: 12 }, planche: { cases: [[0, 0], [1, 0], [0, 1], [1, 1]], pile: 8 }, algue: { cases: [[0, 0]], pile: 8 },
  sable: { cases: [[0, 0], [1, 0]], pile: 14 }, coquillage: { cases: [[0, 0]], pile: 6 }, perle: { cases: [[0, 0]], pile: 6 }, corail: { cases: [[0, 0], [0, 1], [1, 1]], pile: 6 },
  piece_ancienne: { cases: [[0, 0]], pile: 10 },
};
/** Les poissons : chance de mordre et prix. Ils prennent deux cases, trois pour les gros. */
const POISSONS: [string, number, number][] = [['truite', 10, 4], ['poisson_clown', 8, 5], ['etoile_mer', 8, 4], ['crabe', 6, 5], ['hippocampe', 5, 7], ['meduse', 5, 7], ['calmar', 4, 9], ['raie', 2, 16], ['requin', 1, 26]];
for (const [id, chance] of POISSONS) FORMES[id] = { cases: chance < 3 ? [[0, 0], [1, 0], [2, 0]] : [[0, 0], [1, 0]], pile: chance < 3 ? 1 : 3 };
/** Ce que paient les marchands, en sous. */
const PRIX: Record<string, number> = { bois_flotte: 1, planche: 4, algue: 1, sable: 1, coquillage: 2, perle: 12, corail: 5, piece_ancienne: 8, ...Object.fromEntries(POISSONS.map(([id, , p]) => [id, p])) };
const poisson = (id: string) => POISSONS.some((p) => p[0] === id);
/** Ce que chaque marchand paie moitié plus cher. */
const AIME: Record<string, { dit: string; test: (id: string) => boolean }> = {
  barnabe: { dit: 'Des perles, des pièces, de belles planches : ça, je le paie moitié plus.', test: (id) => ['perle', 'piece_ancienne', 'planche'].includes(id) },
  hortense: { dit: 'Le poisson frais et le corail, je les paie moitié plus. Le reste, au prix juste.', test: (id) => poisson(id) || id === 'corail' },
};
const FOND: Record<string, string> = { bois_flotte: '#b98a5a', planche: '#d0a468', algue: '#6fae7a', sable: '#e6cf94', coquillage: '#f0b9a8', perle: '#dfe6f7', corail: '#ee8896', piece_ancienne: '#e8bd4a' };
const VERBES: Record<Point, string> = { margot: 'Parler', barnabe: 'Vendre', hortense: 'Vendre', anselme: 'Parler', pipette: 'Parler', leo: 'Parler', feu: 'Réparer', tresor: 'Déterrer', coffre: 'Ouvrir', palmier: 'Couper', coquillage: 'Ramasser', bouteille: 'Lire' };
/** Ce que la conque sait chercher. */
const CONQUE: [string, Genre[]][] = [['bois_flotte', ['bois', 'epave']], ['planche', ['doree']], ['algue', ['algues']], ['corail', ['corail']], ['perle', ['huitres']], ['coquillage', ['coquillages', 'huitres']]];

const NOMS_HABITANTS: Record<string, [string, string]> = { margot: ['Margot', 'La charpentière'], barnabe: ['Barnabé', 'Le marchand'], hortense: ['Hortense', 'La marchande'], anselme: ['Anselme', 'Le gardien du phare'], pipette: ['Pipette', 'Une fillette'], leo: ['Léo', 'Le crieur'] };
/** Le nom d'un habitant de la mer, ou son métier si le joueur ne l'a pas encore rencontré. */
const nomDe = (id: string) => NOMS_HABITANTS[id][page.caisse.connu(id) ? 0 : 1];

export class Barque extends Essai {
  readonly activite = 'barque' as const;
  readonly musique = ROYAUME.rivage.musique;
  readonly gestes = { a: { nom: () => this.verbe }, b: { nom: 'Conque' }, c: { nom: 'Cale' } };
  /** Là où se trouve le joueur : à pied s'il a débarqué, sinon dans sa barque. */
  private get ou(): { x: number; y: number } { return this.pied ?? { x: this.x, y: this.y }; }
  private get coqueMax() { return BARQUE.coque + this.n.coque * 2; }
  private get duree() { return BARQUE.duree + this.n.lanterne * 25; }
  private relire() { this.n = Object.fromEntries(Object.keys(this.n).map((k) => [k, niveau(`mer_${k}`)])) as typeof this.n; this.H = COTE + this.n.cale; }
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
  private H = 5; private mur!: Uint8Array; private iles: IleMer[] = []; private lieux: Lieu[] = []; private bancs: Banc[] = [];
  private pied: { x: number; y: number; face: string } | null = null; private creuse = 0;
  private peche: { b: Banc; t: number; zone: number; large: number; ok: number; rate: number } | null = null;
  private demande: { id: string; n: number; faite: boolean } = { id: 'coquillage', n: 4, faite: false };
  private mouettes: { s: Phaser.GameObjects.Image; a: number; v: number }[] = []; private betes: { s: Phaser.GameObjects.Sprite; x: number; y: number; ox: number; oy: number; a: number; crabe: boolean }[] = [];
  private n = { voile: 0, cale: 0, coque: 0, corde: 0, lanterne: 0 };
  private main: Lot | null = null; private vise = 0;

  constructor() { super('Barque'); }

  create() {
    this.preparer();
    this.zoomer(330);
    this.choses = []; this.lots = []; this.tortues = []; this.prise = null; this.echo = null; this.main = null;
    this.derniere = this.cible = -1; this.lache = this.abri = this.prochainSon = this.rapporte = this.pleine = this.sableT = this.vx = this.vy = 0; this.relire(); this.coque = this.coqueMax; this.pied = null; this.peche = null; this.creuse = 0; this.lieux = []; this.bancs = []; this.iles = []; this.mouettes = []; this.betes = [];
    this.demande = auChoix([{ id: 'coquillage', n: 5, faite: false }, { id: don('corail'), n: 3, faite: false }, { id: 'perle', n: 1, faite: false }, { id: 'etoile_mer', n: 1, faite: false }]); this.vent = hasard(0, 7);
    this.verbe = 'Grappin';
    this.creerMer();
    this.dessiner();
    this.peupler();
    this.vivifier();
    this.x = this.port.x; this.y = this.port.y + 26; this.cap = Math.PI / 2;
    this.ombre = this.add.ellipse(0, 0, 40, 26, 0x123a56, 0.25).setDepth(10);
    this.bateau = this.poser(DECOR.bateauBas, 0, 0).setOrigin(0.5, 0.6).setDepth(5000);
    this.heros = this.add.sprite(0, 0, 'joueur', 0).setDepth(5001).play('repos_bas');
    this.corde = this.add.graphics().setDepth(4999);
    this.voile = this.add.rectangle(0, 0, 10, 10, 0x1a1c4a).setDepth(70000).setAlpha(0);
    this.cameras.main.setBounds(0, 0, BARQUE.l * TUILE, BARQUE.h * TUILE).startFollow(this.bateau, true, 0.1, 0.1);
    this.creerMini();
    this.reveler();
    page.annonce('Accoste les îles, vends ta pêche, et reviens au ponton avant la nuit', 4200);
    page.legende([['bon', 'Cerclé d’or : à prendre'], ['lien', 'Bulles : on y pêche'], ['mal', 'Récifs à marée basse : ralentis']]);
  }

  // ─── La mer ─────────────────────────────────────────────────────────
  private creerMer() {
    const { l, h } = BARQUE, terre = new Uint8Array(l * h), estran = new Uint8Array(l * h);
    const cx = Math.floor(l / 2), cy = Math.floor(h / 2);
    const iles: [number, number, number][] = [[cx, cy - 6, 8.5]];
    for (let n = 0; n < 4000 && iles.length < THEMES.length; n++) { const r = n > 2500 ? 5 : hasard(6, 8.5), x = hasard(14, l - 14), y = hasard(14, h - 13); if (iles.every(([a, b, c]) => Math.hypot(a - x, b - y) > c + r + 8)) iles.push([x, y, r]); }
    // Le marché et le phare tombent près du port : la première sortie les croise vite.
    const autres = iles.slice(1).sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    this.iles = [iles[0], ...autres].map(([x, y, r], k) => ({ x: (x + 0.5) * TUILE, y: (y + 0.5) * TUILE, r, theme: THEMES[k] }));
    const hauts: [number, number, number][] = [];
    for (let n = 0; n < 600 && hauts.length < 9; n++) { const r = hasard(2.4, 4), x = hasard(8, l - 8), y = hasard(8, h - 8); if (iles.every(([a, b, c]) => Math.hypot(a - x, b - y) > c + r + 5) && hauts.every(([a, b, c]) => Math.hypot(a - x, b - y) > c + r + 6)) hauts.push([x, y, r]); }
    const bosse = (x: number, y: number, p: [number, number, number]) => { const a = Math.atan2(y - p[1], x - p[0]); return Math.hypot(x - p[0], (y - p[1]) * 1.15) - p[2] * (1 + 0.13 * Math.sin(a * 3 + p[0]) + 0.08 * Math.sin(a * 5 + p[1])); };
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
    this.terre = terre; this.estran = estran; this.mur = new Uint8Array(l * h);
    this.maree = dessinerSolRivage(this, { l, h, terre, estran, pontonMer } as unknown as Carte).maree;
    this.toile('planche_ponton', 16, 16, (c) => { c.fillStyle = '#5a3a2a'; c.fillRect(0, 0, 16, 16); for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#b57f4d' : '#c99159'; c.fillRect(1, k * 4, 14, 3); } });
    for (const p of pontonMer) this.add.image((p.tx + 0.5) * TUILE, (p.ty + 0.5) * TUILE, 'planche_ponton').setDepth(20);
    this.brume = this.textures.exists('brume_mer') ? this.textures.get('brume_mer') as Phaser.Textures.CanvasTexture : this.textures.createCanvas('brume_mer', l * 4, h * 4)!;
    const c = this.brume.getContext();
    c.setTransform(4, 0, 0, 4, 0, 0);
    c.globalCompositeOperation = 'copy'; c.fillStyle = 'rgba(205,220,232,.97)'; c.fillRect(0, 0, l, h); c.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 500; k++) { c.fillStyle = `rgba(${auChoix(['232,240,246', '176,198,216'])},.25)`; c.beginPath(); c.arc(hasard(0, l), hasard(0, h), hasard(2, 6), 0, 7); c.fill(); }
    this.brume.refresh();
    this.add.image(0, 0, 'brume_mer').setOrigin(0).setScale(TUILE / 4).setDepth(60000);
  }

  private dessiner() {
    this.toile('mouette', 18, 9, (c) => { c.fillStyle = '#2a3a55'; for (const [x, y, w] of [[0, 2, 4], [4, 3, 3], [7, 4, 4], [11, 3, 3], [14, 2, 4]]) c.fillRect(x, y - 1, w, 4); c.fillStyle = '#ffffff'; for (const [x, y, w] of [[1, 2, 3], [4, 3, 3], [7, 4, 4], [11, 3, 3], [14, 2, 3]]) c.fillRect(x, y, w, 2); c.fillStyle = '#ffb84a'; c.fillRect(8, 7, 2, 2); });
    this.toile('vague', 22, 5, (c) => { c.fillStyle = 'rgba(255,255,255,.75)'; for (const [x, y, w] of [[0, 2, 4], [4, 1, 5], [9, 0, 5], [14, 1, 4], [18, 2, 4]]) c.fillRect(x, y, w, 1); });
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
          : g === 'epave' ? this.poser(morceau('ville_objets', 366, 574, 52, 25), x, y + 8) : this.gisement(({ doree: 'epave_doree', corail: 'recif_corail', huitres: 'huitres', coquillages: 'coquillages' } as Record<string, string>)[g], x, y + 8);
        s.setDepth(100 + y);
        this.choses.push({ g, x, y, s, reste, vx: g === 'bois' ? hasard(-6, 6) : 0, vy: g === 'bois' ? hasard(-6, 6) : 0, ici: hasard(0, 6) });
        k++;
      }
    };
    mettre('doree', 'mer', 8, 3, 90); mettre('epave', 'mer', 11, 2, 70); mettre('corail', 'estran', 30, 1); mettre('huitres', 'estran', 24, 1); mettre('coquillages', 'estran', 22, 1); mettre('bois', 'mer', 46, 1);
    // Les algues poussent en champs, à traverser.
    for (let n = 0; n < 13; n++) {
      const x = hasard(80, BARQUE.l * TUILE - 80), y = hasard(80, BARQUE.h * TUILE - 80);
      for (let k = 0; k < 9; k++) { const a = x + hasard(-55, 55), b = y + hasard(-40, 40); if (this.sorte(a, b) === 'mer') this.choses.push({ g: 'algues', x: a, y: b, s: this.add.image(a, b, 'algue_mer').setAlpha(0.8).setDepth(50), reste: 1, vx: 0, vy: 0, ici: hasard(0, 6) }); }
    }
    for (let n = 0; n < 5; n++) { let x = 0, y = 0; do { x = hasard(60, BARQUE.l * TUILE - 60); y = hasard(60, BARQUE.h * TUILE - 60); } while (this.sorte(x, y) !== 'mer'); this.tortues.push({ x, y, a: hasard(0, 7), s: this.add.sprite(x, y, 'ocean_poissons', 8).setScale(1.4).setDepth(60), lien: 0, fait: false }); }
  }

  // ─── Les îles et leurs habitants ────────────────────────────────────
  private vivifier() {
    const HAB: Partial<Record<Point, string>> = { margot: ' : la barque', barnabe: ' : achète', hortense: ' : achète', anselme: '', pipette: '', leo: '' };
    for (const ile of this.iles) {
      const plan = meubler(ile, (x, y) => this.sorte(ile.x + x, ile.y + y) === 'terre');
      for (const d of plan.decors) {
        const x = ile.x + d.x, y = ile.y + d.y;
        this.poser(d.s, x, y).setDepth(100 + y);
        if (d.mur) for (let b = y - d.mur[1]; b <= y; b += 8) for (let a = x - d.mur[0] / 2 + 4; a <= x + d.mur[0] / 2 - 4; a += 8) this.mur[Math.floor(b / TUILE) * BARQUE.l + Math.floor(a / TUILE)] = 1;
      }
      for (const q of plan.points) {
        const x = ile.x + q.x, y = ile.y + q.y, nom = q.quoi in HAB ? nomDe(q.quoi) + HAB[q.quoi] : undefined;
        const s = nom ? this.add.sprite(x, y + 12, `pnj_${q.quoi}`).setOrigin(0.5, 0.72).play(`pnj_${q.quoi}`)
          : q.quoi === 'palmier' ? this.poser(auChoix([DECOR.palmier, DECOR.palmier2]), x, y) : q.quoi === 'coquillage' ? this.gisement('coquillages', x, y) : q.quoi === 'coffre' ? this.poser(DECOR.coffre, x, y)
            : q.quoi === 'tresor' ? this.poser(DECOR.croix, x, y) : q.quoi === 'bouteille' ? this.add.image(x, y - 4, 'icone:bouteille_mer').setScale(0.55) : this.add.image(x, y, 'toundra_feu_camp', 10).setOrigin(0.5, 1).setScale(1.2);
        s.setDepth(100 + y + (nom ? 6 : 0));
        if (q.quoi === 'feu') this.add.sprite(x, y - 6, 'feu').setOrigin(0.5, 1).setScale(1.3).setDepth(101 + y).play('feu');
        const bulle = nom ? this.add.text(x, y - 13, nom, { fontFamily: 'Pixelify Sans', fontSize: '8px', color: '#2a1f2e', backgroundColor: '#fff6dc', padding: { x: 3, y: 1 } }).setOrigin(0.5).setResolution(8).setDepth(59000) : undefined;
        this.lieux.push({ quoi: q.quoi, x, y, s, fait: false, bulle });
      }
      for (const b of plan.betes) this.betes.push({ s: this.add.sprite(0, 0, `bete_${b.cle}`, 4), x: ile.x + b.x, y: ile.y + b.y, ox: ile.x + b.x, oy: ile.y + b.y, a: hasard(0, 6), crabe: false });
      // Des crabes courent sur chaque plage : on les attrape en leur marchant dessus.
      for (let k = 0; k < 2; k++) for (let e = 0; e < 60; e++) { const a = hasard(0, 6.283), x = ile.x + Math.cos(a) * ile.r * 17, y = ile.y + Math.sin(a) * ile.r * 15; if (this.sorte(x, y) !== 'terre' && this.sorte(x, y) !== 'estran') continue; this.betes.push({ s: this.add.sprite(x, y, 'ocean_poissons', 12), x, y, ox: x, oy: y, a, crabe: true }); break; }
    }
    // Les bancs de poissons : des bulles et des ombres, surtout près des îles.
    for (let n = 0, e = 0; n < 16 && e < 4000; e++) {
      const i = auChoix(this.iles), a = hasard(0, 6.283), d = (i.r + hasard(5, 11)) * TUILE, x = i.x + Math.cos(a) * d, y = i.y + Math.sin(a) * d;
      if (this.sorte(x, y) !== 'mer' || [[30, 0], [-30, 0], [0, 30], [0, -30]].some(([p, q]) => this.sorte(x + p, y + q) !== 'mer') || this.bancs.some((b) => Math.hypot(b.x - x, b.y - y) < 110)) continue;
      const o = [0, 1, 2].map((k) => this.add.sprite(x + hasard(-14, 14), y + hasard(-9, 9), k ? 'ocean_petits' : 'ocean_moyens').play({ key: k ? 'ocean_petits_nage' : 'ocean_moyens_nage', startFrame: k * 4 }).setDepth(45).setAlpha(0.8).setTint(0x1d4d80));
      this.bancs.push({ x, y, o, reste: 3 }); n++;
    }
    for (let k = 0; k < 9; k++) { const i = auChoix(this.iles); this.mouettes.push({ s: this.add.image(i.x + hasard(-90, 90), i.y + hasard(-90, 90), 'mouette').setDepth(59500), a: hasard(0, 6), v: hasard(26, 44) }); }
  }

  private fondable(x: number, y: number) { const k = Math.floor(y / TUILE) * BARQUE.l + Math.floor(x / TUILE); return this.sorte(x, y) !== 'mer' && (this.terre[k] === 1 || this.estran[k] === 1) && !this.mur[k]; }
  /** La rive la plus proche de la barque où l'on peut poser le pied. */
  private rive() {
    for (let r = 14; r <= 40; r += 6) for (let k = 0; k < 16; k++) { const a = this.cap + k * 0.3927, x = this.x + Math.cos(a) * r, y = this.y + Math.sin(a) * r; if (this.fondable(x, y)) return { x: x + Math.cos(a) * 5, y: y + Math.sin(a) * 5 }; }
    return null;
  }
  private debarquer(p: { x: number; y: number }) {
    this.pied = { x: p.x, y: p.y, face: 'bas' }; this.vx = this.vy = 0;
    ctx.son('cloth1', 0.6);
    this.cameras.main.startFollow(this.heros, true, 0.12, 0.12);
  }
  private marcher(dt: number, haute: boolean) {
    const p = this.pied!, d = this.dir(), m = Math.hypot(d.x, d.y), v = BARQUE.pied * (this.sorte(p.x, p.y) === 'estran' && haute ? 0.6 : 1);
    if (m > 0.1) {
      const nx = p.x + d.x * v * dt, ny = p.y + d.y * v * dt, ici = this.fondable(p.x, p.y);
      if (!ici || this.fondable(nx + Math.sign(d.x) * 4, p.y)) p.x = nx;
      if (!ici || this.fondable(p.x, ny + Math.sign(d.y) * 3)) p.y = ny;
      p.face = Math.abs(d.x) > Math.abs(d.y) ? (d.x < 0 ? 'gauche' : 'droite') : d.y < 0 ? 'haut' : 'bas';
    }
    this.heros.setPosition(p.x, p.y + 16).setOrigin(0.5, 1).setDepth(106 + p.y).play(`${m > 0.1 ? 'marche' : 'repos'}_${p.face}`, true);
    const presBarque = Math.hypot(p.x - this.x, p.y - this.y) < 34, l = this.lieuProche(), appui = this.vient('a');
    this.verbe = l ? VERBES[l.quoi] : presBarque ? 'Embarquer' : 'Creuser';
    if (appui) {
      if (l) { this.interagir(l); return; }
      if (presBarque) { this.embarquerSoi(); return; }
    }
    // Sans rien d'autre à portée, on creuse le sable.
    if (!l && !presBarque && this.tient('a') && m < 0.1) { this.creuse += dt; if (this.creuse > 0.8) { this.creuse = 0; this.embarquer('sable', entier(3, 4), p.x, p.y); ctx.son('dropLeather', 0.4); jouerFx(this, 'vapeur', p.x, p.y + 6, { teinte: 'braise', taille: 30, alpha: 0.6 }); } } else this.creuse = 0;
    const c = this.choses.find((q) => (q.g === 'corail' || q.g === 'huitres' || q.g === 'coquillages') && Math.hypot(q.x - p.x, q.y - p.y) < 20);
    if (c && !haute && this.temps > this.lache) { this.lache = this.temps + 0.35; this.remonter(c); }
  }
  private embarquerSoi() { this.pied = null; this.heros.setOrigin(0.5, 0.5).setDepth(5001); ctx.son('creak1', 0.4); this.cameras.main.startFollow(this.bateau, true, 0.1, 0.1); }
  private lieuProche() {
    const p = this.pied!;
    return this.lieux.filter((l) => !l.fait && Math.hypot(l.x - p.x, l.y + 2 - p.y) < (l.bulle ? 34 : 24)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] ?? null;
  }

  private interagir(l: Lieu) {
    let rang = 0;
    const e = (id: string, n: number) => this.embarquer(id, n, l.x, l.y - 10 - 13 * rang++);
    const parti = () => { l.fait = true; if (l.s) this.tweens.add({ targets: l.s, alpha: 0, y: l.s.y - 10, duration: 260 }); };
    if (l.quoi === 'palmier') { if (!e('bois_flotte', entier(2, 4))) return; l.fait = true; ctx.son('chop', 0.6); l.s!.setTint(0xb8c9a0).setAlpha(0.75); jouerFx(this, 'eclat', l.x, l.y - 16, { teinte: 'nature', taille: 44 }); }
    else if (l.quoi === 'coquillage') { if (e('coquillage', entier(2, 3))) { if (Math.random() < 0.15) e('perle', 1); parti(); } }
    else if (l.quoi === 'bouteille') { parti(); this.annoncerTresor('Un message dans la bouteille : une croix sur une carte'); }
    else if (l.quoi === 'coffre' || l.quoi === 'tresor') {
      l.fait = true; ctx.son('metalLatch', 0.7); ctx.son('handleCoins', 0.6);
      l.s!.destroy(); this.poser(DECOR.coffreOuvert, l.x, l.y).setDepth(100 + l.y);
      jouerFx(this, 'nova', l.x, l.y - 8, { teinte: 'lumiere', taille: 70 });
      if (l.quoi === 'tresor') { e('piece_ancienne', entier(4, 6)); e('perle', entier(1, 2)); this.gagner('sou', entier(20, 30), l.x, l.y - 10, 2); page.annonce('Un trésor enterré !'); }
      else { e(auChoix(['planche', 'piece_ancienne']), entier(2, 3)); this.gagner('sou', entier(6, 12), l.x, l.y - 10, 1); }
    } else if (l.quoi === 'feu') { this.coque = this.coqueMax; ctx.son('flute_3', 0.6); page.annonce('Tu te réchauffes au feu et tu répares la coque'); }
    else this.parler(l);
  }
  private annoncerTresor(t: string) {
    const p = this.ou, x = this.lieux.filter((q) => q.quoi === 'tresor' && !q.fait).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!x) { page.annonce('Le message est effacé. Il reste quelques sous au fond'); this.gagner('sou', 8, p.x, p.y); return; }
    this.echo = { x: x.x, y: x.y, t: this.temps + 60, id: 'piece_ancienne' };
    page.annonce(`${t}. Suis la flèche`, 3400);
    this.eclaircir(x.x, x.y, 5);
  }

  private fermer = () => { page.fermer(); entrees.capturerTout(); this.scene.resume(); this.majCale(); };
  private dire(nom: string, texte: string, boutons = '', actions: Record<string, () => void> = {}) {
    this.scene.pause();
    page.fenetre(`<div class="e-boite" style="--c:#2f9fb0"><h2>${nom}</h2><p>${texte}</p><p class="e-boutons">${boutons}<button data-e="non" ${boutons ? '' : 'data-premier class="fort"'}>À bientôt</button></p></div>`, { non: this.fermer, ...actions });
  }
  private enCale(id: string) { return this.lots.filter((l) => l.id === id).reduce((s, l) => s + l.n, 0); }
  private retirer(id: string, n: number) { for (const l of [...this.lots]) { if (l.id !== id || !n) continue; const q = Math.min(n, l.n); l.n -= q; n -= q; if (!l.n) this.lots.splice(this.lots.indexOf(l), 1); } }
  private parler(l: Lieu) {
    ctx.son('bookFlip1', 0.5);
    if (l.quoi === 'margot') {
      this.scene.pause();
      page.atelier({ titre: nomDe('margot') === 'Margot' ? 'Le chantier de Margot' : 'Le chantier naval', intro: 'On renforce ici ta barque contre des sous et des matériaux déjà rapportés au ponton. Vends ta cale aux marchands pour gagner des sous.', groupes: [{ lignes: BARQUE_ATELIER }], partir: 'Reprendre la mer', fini: () => { const c = this.coqueMax; this.relire(); this.coque += this.coqueMax - c; this.scene.resume(); this.majCale(); } });
    } else if (l.quoi === 'barnabe' || l.quoi === 'hortense') this.vendre(l.quoi);
    else if (l.quoi === 'anselme') {
      if (l.bulle!.getData('vu')) { this.dire(nomDe('anselme'), 'Du haut du phare, tu as déjà vu tout ce qu’il y avait à voir. Bon vent !'); return; }
      this.dire(nomDe('anselme'), 'Cent douze marches, et toute la mer à tes pieds. Tu montes jeter un œil ?', '<button data-e="oui" class="fort" data-premier>Monter au phare</button>', { oui: () => { l.bulle!.setData('vu', true); this.eclaircir(l.x, l.y, 46); this.fermer(); ctx.son('flute_4', 0.7); page.annonce('Du haut du phare, la brume se lève'); } });
    } else if (l.quoi === 'leo') {
      if (l.bulle!.getData('vu')) { this.dire(nomDe('leo'), 'Plus de nouvelles fraîches pour aujourd’hui ! Reviens demain.'); return; }
      this.dire(nomDe('leo'), 'Demandez la Gazette ! On dit qu’un trésor dort sous une croix, pas loin. Pour dix sous, je te montre où.', '<button data-e="oui" class="fort" data-premier>Payer 10 sous</button>', { oui: () => {
        if (payer([['sou', 10]], this.butin)) { l.bulle!.setData('vu', true); this.fermer(); this.annoncerTresor(`${nomDe('leo')} pointe le large`); } else { this.fermer(); page.annonce('Il te manque des sous. Vends un peu de ta cale'); }
      } });
    } else {
      const q = this.demande, nom = RESSOURCE[q.id].nom, ai = this.enCale(q.id);
      if (q.faite) { this.dire(nomDe('pipette'), 'Mon cabinet de curiosités n’a jamais été aussi beau. Merci !'); return; }
      this.dire(nomDe('pipette'), `Pour ma collection, il me faudrait <b>${q.n} × ${nom}</b>. Tu en as ${ai} dans ta cale.`, ai >= q.n ? '<button data-e="oui" class="fort" data-premier>Donner</button>' : '', { oui: () => { this.retirer(q.id, q.n); q.faite = true; this.fermer(); this.gagner('sou', 35, l.x, l.y - 20); this.gagner('essence_marine', 3, l.x, l.y - 20, 1); page.annonce(`${nomDe('pipette')} saute de joie : 35 sous et trois essences`); ctx.son('flute_3', 0.7); } });
    }
  }
  private vendre(qui: 'barnabe' | 'hortense') {
    const m = AIME[qui], ids = [...new Set(this.lots.map((l) => l.id))], prix = (id: string) => Math.round((PRIX[id] ?? 1) * (m.test(id) ? 1.5 : 1)), total = ids.reduce((s, id) => s + prix(id) * this.enCale(id), 0);
    if (!page.ouvert) this.scene.pause();
    const vente = (l: string[]) => { let s = 0; for (const id of l) { const n = this.enCale(id); s += n * prix(id); this.retirer(id, n); } this.butin.sou = (this.butin.sou ?? 0) + s; ctx.son('handleCoins', 0.8); this.vendre(qui); };
    page.fenetre(`<div class="e-boite" style="--c:#2f9fb0"><h2>${nomDe(qui)}</h2><p>${m.dit}</p><p class="e-bourse"><img src="${urlIcone('sou')}" alt=""> Tu as <b>${solde('sou', this.butin)}</b> sous.</p>
      <div class="e-ventes">${ids.map((id, k) => `<button data-e="v:${id}" ${k ? '' : 'data-premier'} class="${m.test(id) ? 'aime' : ''}"><img src="${urlIcone(id)}" alt=""><span><b>${RESSOURCE[id].nom} ×${this.enCale(id)}</b><small>${prix(id)} sou${prix(id) > 1 ? 's' : ''} pièce</small></span><em>+${prix(id) * this.enCale(id)}</em></button>`).join('') || '<p>Ta cale est vide. Reviens avec quelque chose à vendre.</p>'}</div>
      <p class="e-boutons">${ids.length ? `<button data-e="tout">Tout vendre, +${total}</button>` : ''}<button data-e="non" class="fort" ${ids.length ? '' : 'data-premier'}>Au revoir</button></p></div>`,
    { non: this.fermer, tout: () => vente(ids), ...Object.fromEntries(ids.map((id) => [`v:${id}`, () => vente([id])])) });
  }

  // ─── La pêche ───────────────────────────────────────────────────────
  private pecher(dt: number) {
    const p = this.peche!;
    p.t += dt * (1.25 + p.ok * 0.3);
    if (Math.hypot(p.b.x - this.x, p.b.y - this.y) > 74) { this.peche = null; return; }
    if (!this.vient('a')) return;
    const k = 0.5 + 0.5 * Math.sin(p.t * 2.6);
    if (Math.abs(k - p.zone) < p.large / 2) {
      p.ok++; ctx.son('bing_1', 0.6);
      if (p.ok < 3) { p.zone = hasard(0.15, 0.85); p.large *= 0.8; return; }
      this.peche = null;
      let r = Math.random() * POISSONS.reduce((s, q) => s + q[1], 0);
      const id = POISSONS.find((q) => (r -= q[1]) <= 0)![0];
      if (!this.embarquer(id, 1, this.x, this.y - 24)) return;
      ctx.son('blup_2', 0.8); ctx.son('flute_2', 0.5);
      const ic = this.add.image(this.x, this.y - 30, `icone:${id}`).setDepth(59000).setScale(1.3); this.tweens.add({ targets: ic, y: ic.y - 22, alpha: { from: 1, to: 0 }, delay: 500, duration: 700, onComplete: () => ic.destroy() });
      if (--p.b.reste <= 0) { p.b.o.forEach((o) => o.destroy()); this.bancs.splice(this.bancs.indexOf(p.b), 1); }
    } else { p.rate++; ctx.son('bip_1', 0.5); if (p.rate >= 2) { this.peche = null; this.lache = this.temps + 0.6; this.mot('Il s’est décroché', this.x, this.y - 30, '#ffb0a0', 11); } }
  }

  // ─── Une image ──────────────────────────────────────────────────────
  update(_t: number, ms: number) {
    if (this.fini || page.ouvert) return;
    const dt = Math.min(0.04, ms / 1000);
    this.temps += dt;
    const haute = this.niveau() > 0.45;
    if (!this.pied) this.naviguer(dt, haute);
    if (this.vient('c')) { this.ouvrirCale(); return; }
    if (this.vient('b')) this.sonner();
    if (this.pied) { this.marcher(dt, haute); if (page.ouvert) return; } else if (this.peche) this.pecher(dt); else this.agir(dt, haute);
    this.vivre(dt, haute);
    this.reveler();
    if (this.coque <= 0) { this.naufrage('La coque a cédé'); return; }
    if (this.temps >= this.duree) { if (this.auPort()) { if (this.lots.length) this.decharger(); this.bilan('La nuit tombe', 'Tu es rentré à temps, tout est à terre.'); } else this.naufrage('La nuit est tombée'); return; }
    this.afficher(dt, haute);
  }

  private auPort() { return Math.hypot(this.x - this.port.x, this.y - this.port.y) < 62; }
  private naviguer(dt: number, haute: boolean) {
    const d = this.dir(), m = Math.hypot(d.x, d.y);
    this.vent += Math.sin(this.temps * 0.13) * 0.05 * dt;
    if (m > 0.1) {
      const v = Math.atan2(d.y, d.x);
      this.cap = Phaser.Math.Angle.RotateTo(this.cap, v, 3.4 * dt);
      const vent = 1 + 0.28 * Math.cos(Phaser.Math.Angle.Wrap(this.cap - this.vent));
      const algues = this.choses.some((c) => c.g === 'algues' && Math.hypot(c.x - this.x, c.y - this.y) < 20) ? 0.7 : 1;
      const vit = BARQUE.vitesse * (1 + this.n.voile * 0.12) * (this.peche ? 0.2 : 1) * vent * m * algues * (this.prise ? 0.35 : 1);
      this.vx += (Math.cos(this.cap) * vit - this.vx) * Math.min(1, 2.4 * dt); this.vy += (Math.sin(this.cap) * vit - this.vy) * Math.min(1, 2.4 * dt);
    } else { this.vx *= 1 - 1.1 * dt; this.vy *= 1 - 1.1 * dt; }
    const bloque = (x: number, y: number) => { const s = this.sorte(x, y); return s === 'terre' || (s === 'estran' && !haute); };
    const coince = bloque(this.x, this.y);
    const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt, r = 9;
    const heurte = !coince && (bloque(nx + Math.sign(this.vx) * r, this.y) || bloque(this.x, ny + Math.sign(this.vy) * r));
    if (heurte) {
      const recif = [[Math.sign(this.vx) * r, 0], [0, Math.sign(this.vy) * r]].some(([a, b]) => this.sorte(nx + a, ny + b) === 'estran');
      if (recif && Math.hypot(this.vx, this.vy) > 84 && this.temps > this.abri) this.choc('La coque racle !');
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
      if (tient) { p.k += dt / (dur * 1.5); p.tension += (46 + 26 * Math.sin(this.temps * 3.1 + p.c.ici) + (p.c.g === 'doree' ? 16 : 0)) * (1 - this.n.corde * 0.18) * dt; } else p.tension -= 85 * dt;
      p.tension = Math.max(0, p.tension);
      if (p.tension >= BARQUE.corde) { this.prise = null; this.lache = this.temps + 1.6; ctx.son('creak1', 0.7); this.mot('La corde lâche !', this.x, this.y - 30, '#ff9a8a', 12); return; }
      if (Math.hypot(p.c.x - this.x, p.c.y - this.y) > 130) { this.prise = null; return; }
      if (p.k >= 1) { this.prise = null; this.remonter(p.c); }
      return;
    }
    const c = this.choses.filter((q) => this.possible(q, haute)).sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0];
    const pres = this.bancs.find((b) => Math.hypot(b.x - this.x, b.y - this.y) < 48), banc = pres && (!c || Math.hypot(c.x - this.x, c.y - this.y) > Math.hypot(pres.x - this.x, pres.y - this.y)) ? pres : null, port = !c && !banc && this.auPort() && this.lots.length > 0, rive = c || banc || port ? null : this.rive();
    this.verbe = c ? (c.g === 'bois' || c.g === 'epave' || c.g === 'doree' ? 'Grappin' : 'Cueillir') : banc ? 'Pêcher' : port ? 'Décharger' : rive ? 'Accoster' : 'Grappin';
    const appui = this.vient('a');
    if (appui && banc) { this.peche = { b: banc, t: hasard(0, 3), zone: hasard(0.2, 0.8), large: 0.34, ok: 0, rate: 0 }; ctx.son('blup_1', 0.6); return; }
    if (appui && port) { this.decharger(); return; }
    if (appui && rive) { this.debarquer(rive); return; }
    if (!tient || this.temps < this.lache || !c || banc) return;
    if (c.g === 'epave' || c.g === 'doree') { this.prise = { c, k: 0, tension: 0 }; ctx.son('metalLatch', 0.6); return; }
    this.lache = this.temps + 0.45; this.remonter(c);
  }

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
    this.tweens.add({ targets: c.s, x: (this.ou).x, y: (this.ou).y, scale: 0.2, alpha: 0, duration: 320, onComplete: () => c.s.destroy() });
    this.choses.splice(this.choses.indexOf(c), 1);
  }

  /** Range un lot tout seul : d'abord sur une pile du même genre, sinon à la première place qui convient. */
  private embarquer(id: string, n: number, x: number, y: number): boolean {
    id = don(id);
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
      for (let y = 0; y < this.H; y++) for (let x = 0; x < COTE; x++) if (this.tient25(forme, x, y)) { const l: Lot = { id, n, forme, x, y }; this.lots.push(l); return l; }
      forme = tourner(forme);
    }
    return null;
  }
  private tient25(f: [number, number][], x: number, y: number) { return f.every(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < COTE && y + b < this.H && !this.lotEn(x + a, y + b)); }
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
    this.coque = this.coqueMax;
    ctx.son('handleCoins', 0.7);
    page.annonce(`${cases} cases déchargées, coque réparée`);
    this.majCale();
  }

  // ─── La cale ────────────────────────────────────────────────────────
  private ouvrirCale() { this.main = null; this.vise = 0; this.scene.pause(); ctx.son('dropLeather', 0.5); this.dessinerCale(); }
  private dessinerCale() {
    const main = this.main;
    const cases = Array.from({ length: COTE * this.H }, (_, k) => {
      const l = this.lotEn(k % COTE, Math.floor(k / COTE)), tete = l && l.y * COTE + l.x + l.forme[0][1] * COTE + l.forme[0][0] === k;
      return `<button class="case" data-e="k${k}" ${k === this.vise ? 'data-premier' : ''} style="${l ? `background:${FOND[l.id]}` : ''}" aria-label="${l ? RESSOURCE[l.id].nom : 'vide'}">${l ? `<img src="${urlIcone(l.id)}" alt="" style="opacity:${tete ? 1 : 0.35}">${tete ? `<span>${l.n}</span>` : ''}` : ''}</button>`;
    }).join('');
    const pile = main ? `<b>${RESSOURCE[main.id].nom} ×${main.n}</b><br>Choisis où le poser.` : 'Touche un lot pour le prendre, puis la case où le poser.';
    page.fenetre(`<div class="e-boite" style="--c:#2f9fb0"><h2>La cale</h2><div class="e-cale"><div class="grille" style="grid-template-columns:repeat(${COTE},auto)">${cases}</div>
      <div><p>${pile}</p><p class="e-boutons">${main ? '<button data-e="tourne">Tourner</button><button data-e="jette">Jeter à l’eau</button>' : ''}<button data-e="non" class="fort">${main ? 'Reposer et fermer' : 'Reprendre la mer'}</button></p></div></div></div>`, {
      non: () => { if (main) this.reposer(main); this.main = null; this.majCale(); page.fermer(); entrees.capturerTout(); this.scene.resume(); },
      tourne: () => { if (this.main) this.main = { ...this.main, forme: tourner(this.main.forme) }; this.dessinerCale(); },
      jette: () => { this.main = null; ctx.son('blup_1', 0.6); this.majCale(); this.dessinerCale(); },
      ...Object.fromEntries(Array.from({ length: COTE * this.H }, (_, k) => [`k${k}`, () => this.toucherCase(k)])),
    });
    // La place que prendrait le lot tenu, sous le curseur.
    const boutons = [...document.querySelectorAll<HTMLElement>('.e-cale .case')];
    const montrer = (k: number) => {
      this.vise = k;
      boutons.forEach((b) => b.classList.remove('ok', 'non'));
      if (!main) return;
      const x = k % COTE, y = Math.floor(k / COTE), ok = this.tient25(main.forme, x, y);
      for (const [a, b] of main.forme) if (x + a < COTE && y + b < this.H) boutons[(y + b) * COTE + x + a].classList.add(ok ? 'ok' : 'non');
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
    for (const m of this.mouettes) { m.a += Math.sin(this.temps * 0.5 + m.v) * 0.7 * dt; m.s.x += Math.cos(m.a) * m.v * dt; m.s.y += Math.sin(m.a) * m.v * dt; m.s.setScale(1, 0.7 + 0.3 * Math.sin(this.temps * 7 + m.v)); if (m.s.x < 0 || m.s.y < 0 || m.s.x > BARQUE.l * TUILE || m.s.y > BARQUE.h * TUILE) m.a += Math.PI; }
    for (const b of [...this.betes]) {
      const p = this.pied, dp = p ? Math.hypot(b.x - p.x, b.y - p.y) : 999, fuit = b.crabe && dp < 44, saute = Math.sin(this.temps * 1.1 + b.ox) > 0.35 || fuit;
      if (saute) {
        b.a += Math.sin(this.temps * 2 + b.oy) * 2 * dt;
        if (Math.hypot(b.x - b.ox, b.y - b.oy) > 46) b.a = Math.atan2(b.oy - b.y, b.ox - b.x);
        const a = fuit ? Math.atan2(b.y - p!.y, b.x - p!.x) : b.a, v = fuit ? 62 : 16, nx = b.x + Math.cos(a) * v * dt, ny = b.y + Math.sin(a) * v * dt;
        if (this.fondable(nx, ny)) { b.x = nx; b.y = ny; } else b.a += 2;
        b.s.setFlipX(!b.crabe && Math.cos(a) < 0);
      }
      if (!b.crabe) b.s.setFrame(8 + (saute ? Math.floor(this.temps * 7) % 4 : 0));
      b.s.setPosition(b.x, b.y - (saute ? Math.abs(Math.sin(this.temps * 9)) * 2 : 0)).setDepth(104 + b.y);
      if (b.crabe && dp < 13 && this.embarquer('crabe', 1, b.x, b.y)) { ctx.son('blup_2', 0.5); b.s.destroy(); this.betes.splice(this.betes.indexOf(b), 1); }
    }
    if (Math.random() < 0.12) { const v = this.cameras.main.worldView, x = hasard(v.x, v.right), y = hasard(v.y, v.bottom); if (this.sorte(x, y) === 'mer') { const o = this.add.image(x, y, 'vague').setDepth(30).setAlpha(0); this.tweens.add({ targets: o, alpha: { from: 0, to: 0.8 }, x: x + 10, duration: 900, yoyo: true, onComplete: () => o.destroy() }); } }
    for (const b of this.bancs) if (Math.random() < 0.04) { const o = this.add.circle(b.x + hasard(-16, 16), b.y + hasard(-9, 9), 1.8, 0xffffff, 0.9).setDepth(46); this.tweens.add({ targets: o, y: o.y - 9, scale: 1.8, alpha: 0, duration: 800, onComplete: () => o.destroy() }); }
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
    const connus = CONQUE.filter(([id]) => don(id) === id);
    this.cible = (this.cible + 1) % connus.length;
    const [id, genres] = connus[this.cible];
    ctx.son('flute_1', 0.7);
    const c = this.choses.filter((q) => genres.includes(q.g)).sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0];
    if (!c) { page.annonce(`Plus de ${RESSOURCE[id].nom.toLowerCase()} dans ces eaux`); return; }
    this.echo = { x: c.x, y: c.y, t: this.temps, id };
    page.annonce(`La conque répond : ${RESSOURCE[id].nom.toLowerCase()}`);
  }

  private reveler() {
    const p = this.ou, tx = Math.floor(p.x / TUILE), ty = Math.floor(p.y / TUILE), k = ty * BARQUE.l + tx;
    if (k === this.derniere) return;
    this.derniere = k;
    this.eclaircir(p.x, p.y, BARQUE.vue * 2 * (1 + this.n.lanterne * 0.18));
  }
  private eclaircir(x: number, y: number, R: number) {
    const tx = x / TUILE, ty = y / TUILE, c = this.brume.getContext();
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
    c.drawImage(this.brume.getSourceImage() as HTMLCanvasElement, 0, 0, BARQUE.l, BARQUE.h);
    c.fillStyle = '#c0563f'; c.fillRect(this.port.x / TUILE - 1.5, this.port.y / TUILE - 1.5, 4, 4);
    const moi = this.ou; c.fillStyle = '#2a1f2e'; c.fillRect(moi.x / TUILE - 2, moi.y / TUILE - 2, 5, 5); c.fillStyle = '#fff'; c.fillRect(moi.x / TUILE - 1, moi.y / TUILE - 1, 3, 3);
  }

  protected quitter() { this.scene.resume(); if (this.auPort()) { if (this.lots.length) this.decharger(); this.bilan('Retour au ponton', 'Tout est à terre.'); } else this.naufrage('Tu rentres à la rame'); }
  private naufrage(titre: string) {
    let perdu = 0;
    for (const l of this.lots) { const g = Math.floor(l.n / 2); perdu += l.n - g; if (g) this.butin[l.id] = (this.butin[l.id] ?? 0) + g; }
    this.bilan(titre, perdu ? `Tu n’étais pas au ponton : ${perdu} prises de la cale sont perdues.` : 'La cale était vide, rien n’est perdu.');
  }
  private bilan(t: string, x: string) { this.finir(t, x, [['Cases rapportées', String(this.rapporte)]], this.rapporte); }

  private afficher(dt: number, haute: boolean) {
    const n = this.niveau(), roulis = Math.sin(this.temps * 2.2) * 1.2;
    this.maree.forEach((m) => m.setAlpha(Phaser.Math.Clamp((n - 0.25) / 0.4, 0, 0.86)));
    const bx = Math.cos(this.cap), by = Math.sin(this.cap), vueB = Math.abs(bx) > 0.72 ? DECOR.bateauCote : by < 0 ? DECOR.bateauHaut : DECOR.bateauBas;
    ajouterCadre(this, vueB);
    this.bateau.setTexture(vueB.cle, nomCadre(vueB)).setOrigin(0.5, 0.6).setFlipX(vueB === DECOR.bateauCote && bx > 0).setPosition(this.x, this.y + roulis).setAngle(vueB === DECOR.bateauCote ? 0 : bx * 14).setAlpha(this.temps < this.abri && Math.floor(this.temps * 12) % 2 ? 0.5 : 1);
    this.ombre.setPosition(this.x + 2, this.y + 5);
    const cx = Math.cos(this.cap), cy = Math.sin(this.cap), sens = Math.abs(cx) > 0.7 ? (cx < 0 ? 'gauche' : 'droite') : cy < 0 ? 'haut' : 'bas';
    if (!this.pied) this.heros.setPosition(this.x + (vueB === DECOR.bateauCote ? cx * 2 : 0), this.y - 7 + roulis).play(`repos_${sens}`, true);
    if (!this.pied && Math.hypot(this.vx, this.vy) > 30 && Math.random() < 0.3) { const e = this.add.ellipse(this.x - cx * 18 + hasard(-4, 4), this.y - cy * 18 + hasard(-4, 4), 5, 3, 0xffffff, 0.7).setDepth(40); this.tweens.add({ targets: e, scale: 3, alpha: 0, duration: 900, onComplete: () => e.destroy() }); }
    const g = this.corde.clear();
    if (this.prise) {
      const p = this.prise, t = p.tension / BARQUE.corde, coul = t > 0.75 ? 0xff5a4a : t > 0.45 ? 0xffc14a : 0x9be86a;
      g.lineStyle(2, coul, 1).lineBetween(this.x + cx * 14, this.y + cy * 14, p.c.x, p.c.y);
      g.fillStyle(0x2a1f2e, 0.85).fillRect(this.x - 25, this.y - 38, 50, 13).fillStyle(coul, 1).fillRect(this.x - 23, this.y - 36, 46 * Math.min(1, t), 4).fillStyle(0xfff6dc, 1).fillRect(this.x - 23, this.y - 30, 46 * Math.min(1, p.k), 3);
    }
    if (this.peche) {
      const p = this.peche, x = this.x - 34, y = this.y - 44, k = 0.5 + 0.5 * Math.sin(p.t * 2.6);
      g.lineStyle(1, 0xffffff, 0.8).lineBetween(this.x, this.y - 14, p.b.x, p.b.y);
      g.fillStyle(0x2a1f2e, 0.92).fillRoundedRect(x - 4, y - 5, 76, 20, 4).fillStyle(0x4f7fb0, 1).fillRect(x, y, 68, 7).fillStyle(0x7fe06a, 1).fillRect(x + 68 * Math.max(0, p.zone - p.large / 2), y, 68 * Math.min(1, p.large), 7).fillStyle(0xffffff, 1).fillRect(x + 68 * k - 1.5, y - 3, 3, 13);
      for (let q = 0; q < 3; q++) g.fillStyle(q < p.ok ? 0xffd24a : 0x6a5a6e, 1).fillCircle(x + 26 + q * 8, y + 11, 2.4);
    }
    // Tout ce qui se prend est cerclé d'or dès qu'on approche.
    const moi = this.ou;
    for (const c of this.choses) if (c.g !== 'algues' && Math.hypot(c.x - moi.x, c.y - moi.y) < 170 && (!haute || !['corail', 'huitres', 'coquillages'].includes(c.g))) this.cercler(g, c.x, c.y + 3, c.g === 'doree' ? 27 : c.g === 'epave' ? 25 : 14, 'bon', 0.5);
    for (const l of this.lieux) if (!l.fait && !l.bulle && Math.hypot(l.x - moi.x, l.y - moi.y) < 150) this.cercler(g, l.x, l.y - (l.quoi === 'palmier' ? 1 : 5), l.quoi === 'palmier' ? 11 : 13, 'bon', 0.45);
    for (const b of this.bancs) if (Math.hypot(b.x - moi.x, b.y - moi.y) < 200) g.lineStyle(2, 0x8ff5d2, 0.6 + 0.3 * Math.sin(this.temps * 3)).strokeEllipse(b.x, b.y, 54, 30);
    for (const t of this.tortues) if (t.lien > 0.02) g.lineStyle(3, 0x8ff5d2, 1).beginPath().arc(t.x, t.y, 17, -1.57, -1.57 + t.lien * 6.28).strokePath();
    if (this.echo && this.temps - this.echo.t < 9) {
      const dx = this.echo.x - moi.x, dy = this.echo.y - moi.y, l = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), r = Math.min(l, 52 + Math.sin(this.temps * 6) * 3), px = moi.x + Math.cos(a) * r, py = moi.y + Math.sin(a) * r;
      g.fillStyle(0xfff6dc, 1).fillTriangle(px + Math.cos(a) * 9, py + Math.sin(a) * 9, px + Math.cos(a + 2.4) * 7, py + Math.sin(a + 2.4) * 7, px + Math.cos(a - 2.4) * 7, py + Math.sin(a - 2.4) * 7);
      if (l < 60) this.echo = null;
    }
    const nuit = Phaser.Math.Clamp((this.temps - this.duree + 80) / 80, 0, 1), cam = this.cameras.main.worldView;
    this.voile.setPosition(cam.centerX, cam.centerY).setSize(cam.width + 20, cam.height + 20).setDisplaySize(cam.width + 20, cam.height + 20).setAlpha(nuit * 0.5);
    if (nuit > 0 && nuit - dt / 80 <= 0) page.annonce('Le soir tombe. Pense à rentrer au ponton', 3600);
    const places = this.lots.reduce((s, l) => s + l.forme.length, 0), t = nomTouche('a');
    const but: Partial<Record<string, string>> = { Grappin: 'Lancer le grappin (garde appuyé)', Cueillir: 'Cueillir', Accoster: 'Accoster et descendre', 'Décharger': 'Décharger la cale au ponton', 'Pêcher': 'Pêcher ici', Embarquer: 'Remonter dans la barque', Creuser: 'Creuser le sable (garde appuyé)' };
    const ici = this.pied ? this.lieuProche() : null, pres = !!this.pied || this.verbe !== 'Grappin' || this.choses.some((c) => this.possible(c, haute));
    ctx.ui.invite(this.peche ? `${t ? `[${t}] ` : ''}Ferre quand le trait blanc est dans le vert, trois fois` : this.prise ? 'Garde appuyé pour tirer, relâche avant que la corde soit rouge' : pres ? `${t ? `[${t}] ` : ''}${ici ? VERBES[ici.quoi] : but[this.verbe]}` : null);
    page.jauges([{ nom: 'Avant la nuit', v: 1 - this.temps / this.duree, classe: this.temps > this.duree - 80 ? 'rouge' : 'or' }, { nom: 'Coque', v: this.coque / this.coqueMax, classe: this.coque < 3 ? 'rouge' : '' }, { nom: haute ? 'Marée haute' : 'Marée basse : récifs à nu', v: Math.round(n * 20) / 20, classe: 'bleu' }]);
    const fleche = `<span title="Vent" style="display:inline-block;transform:rotate(${Math.round(this.vent * 57.3)}deg)">➤</span>`;
    page.but(`<span>Vent ${fleche}</span><span><img src="${urlIcone('sou')}" alt="sous"> ${solde('sou', this.butin)}</span><span>Cale ${places}/${COTE * this.H}</span>${this.rapporte ? `<span class="multi">${this.rapporte} rapportées</span>` : ''}`);
  }
}

/** Un quart de tour, ramené contre le bord. */
function tourner(f: [number, number][]): [number, number][] {
  const r = f.map(([x, y]) => [-y, x] as [number, number]), mx = Math.min(...r.map((p) => p[0])), my = Math.min(...r.map((p) => p[1]));
  return r.map(([x, y]) => [x - mx, y - my] as [number, number]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
