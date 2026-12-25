// Forêt des Brumes : l'enquête. La nuit, une lanterne, et un esprit qui a oublié son nom. Chaque esprit laisse trois sortes
// d'indices sur six : les trois ensemble ne désignent qu'un seul nom. Bien nommé, il faut encore le garder dans la lumière.
// Les arbres spectraux n'existent que dans la lumière dorée, les champignons brumeux que dans la violette.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { GISEMENT, ROYAUME } from '../data/monde.ts';
import type { Gisement } from '../data/types.ts';
import { TUILE, ajouterCadre, nomCadre } from '../monde/commun.ts';
import { jouerFx } from '../monde/fx.ts';
import { urlIcone } from '../ui/icones.ts';
import { entrees } from '../entrees.ts';
import { Ile } from './ile.ts';
import { page } from './page.ts';
import { Essai, auChoix, entier, hasard, melanger, nomTouche } from './socle.ts';

type Mode = 'violet' | 'or' | 'calme' | 'fouille';
interface Signe { nom: string; mode: Mode; aide: string; icone: string }
/** Les six sortes d'indices, et comment on les trouve. */
const SIGNES: Signe[] = [
  { nom: 'Empreintes', mode: 'violet', aide: 'Éclaire le sol en violet.', icone: 'champignon_brume' },
  { nom: 'Runes', mode: 'violet', aide: 'Éclaire les vieilles pierres en violet.', icone: 'fragment_runique' },
  { nom: 'Fleurs fanées', mode: 'or', aide: 'Éclaire le sol en doré.', icone: 'petale' },
  { nom: 'Toile brillante', mode: 'or', aide: 'Éclaire les fils en doré.', icone: 'soie' },
  { nom: 'Murmure', mode: 'calme', aide: 'Quand ça frissonne, reste sans bouger.', icone: 'essence_spectrale' },
  { nom: 'Objet oublié', mode: 'fouille', aide: 'Fouille les tas de feuilles.', icone: 'feuille_ambre' },
];
const NOMS = ['Aldric', 'Brune', 'Célestin', 'Dorothée', 'Edmond', 'Fantine', 'Gaspard', 'Hermine', 'Isidore', 'Jacinthe', 'Kerrien', 'Léonie', 'Malo', 'Nérine', 'Octave', 'Prune', 'Quentin', 'Rosalie', 'Séraphin', 'Tiphaine'];
/** Le métier d'un esprit dit ce qu'il a caché. Il se déduit de ses indices, donc le connaître aide à démasquer un menteur. */
const METIERS: { nom: string; tresor: [string, number][] }[] = [
  { nom: 'Bûcheron', tresor: [['bois_spectral', 14]] }, { nom: 'Tisserand', tresor: [['soie', 12], ['soie_lune', 2]] }, { nom: 'Cueilleur', tresor: [['feuille_ambre', 16]] },
  { nom: 'Herboriste', tresor: [['champignon_brume', 12]] }, { nom: 'Graveur', tresor: [['pierre', 8], ['fragment_runique', 4]] }, { nom: 'Joaillier', tresor: [['ambre_ancien', 6], ['soie_lune', 1]] },
];
interface Esprit { nom: string; signes: number[]; metier: number }
/** Les vingt esprits : toutes les façons de prendre trois indices sur six. */
const ESPRITS: Esprit[] = [];
for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) for (let c = b + 1; c < 6; c++) ESPRITS.push({ nom: NOMS[ESPRITS.length], signes: [a, b, c], metier: (a + b + c) % 6 });

export const ENQUETE = { huile: 100, or: 0.36, violet: 0.52, rendue: 40, erreur: 18, frole: 7, tenir: 5, portee: 128, demiAngle: 0.52, menteur: 0.25, bonus: 1.5 };
const LIEUX: Record<string, { nom: string; quoi: string; plus: string[] }> = {
  bois: { nom: 'Le vieux bois', quoi: 'bois_spectral', plus: ['arbre_mort', 'vieil_arbre', 'tombe_runique'] },
  toiles: { nom: 'Les toiles', quoi: 'soie', plus: ['toile', 'cocon', 'cocon_lune', 'champignons_brume'] },
  erables: { nom: 'Les érables', quoi: 'ambre_ancien', plus: ['erable_ambre', 'jeune_erable', 'souche_ambre', 'buisson_ambre'] },
};
interface Objet { x: number; y: number; g: Gisement; pv: number; s: Phaser.GameObjects.Image; c: number; genre: 'or' | 'violet' | 'simple'; vu: number; indice: Indice | null }
interface Indice { x: number; y: number; t: number; s: Phaser.GameObjects.Image | null; pris: number; trouve: boolean }

export class Enquete extends Essai {
  readonly activite = 'enquete' as const;
  readonly musique = ROYAUME.brumes.musique;
  readonly gestes = { a: { nom: 'Récolter' }, b: { nom: () => (this.violet ? 'Dorée' : 'Violette') }, c: { nom: 'Carnet' } };
  private ile!: Ile;
  private x = 0; private y = 0; private angle = Math.PI / 2; private face = { x: 0, y: 1 };
  private heros!: Phaser.GameObjects.Sprite;
  private nuit!: Phaser.GameObjects.Image; private toileNuit!: Phaser.Textures.CanvasTexture;
  private objets: Objet[] = []; private indices: Indice[] = [];
  private esprit!: Esprit; private menteur = false; private trouves = new Set<number>(); private metierSu = false; private erreurs = 0;
  private stele: { x: number; y: number; s: Phaser.GameObjects.Image; lu: number } | null = null;
  private fantome!: Phaser.GameObjects.Sprite;
  private fx = 0; private fy = 0;
  private phase: 'cherche' | 'approche' | 'tenir' = 'cherche';
  private lien = 0; private prochaine = 0; private finPhase = 0;
  private huile = 100; private violet = false; private noir = 0; private prochainCoup = 0;
  private nommes = 0; private suitSouris = 0; private debutPret = false;
  private jauge!: Phaser.GameObjects.Graphics;

  constructor() { super('Enquete'); }

  create() {
    this.preparer();
    this.zoomer(250);
    this.objets = []; this.indices = []; this.trouves = new Set(); this.huile = ENQUETE.huile; this.violet = false; this.noir = this.lien = this.nommes = this.erreurs = this.prochainCoup = this.suitSouris = 0; this.stele = null; this.phase = 'cherche'; this.debutPret = false;
    this.cameras.main.setBackgroundColor('#0b0a18');
    // Où enquêter : c'est ce qui permet de viser une ressource.
    const l = Object.entries(LIEUX).map(([id, q], n) => `<button data-e="${id}" ${n ? '' : 'data-premier'}><img src="${urlIcone(q.quoi)}" width="40" height="40" alt="" style="image-rendering:pixelated;display:block;margin:0 auto 4px">${q.nom}</button>`).join('');
    page.fenetre(`<div class="e-boite" style="--c:#8a6fd0"><h2>Où enquêter ?</h2><p>Chaque coin de la forêt est plus riche en une ressource.</p><p class="e-boutons">${l}</p></div>`, Object.fromEntries(Object.keys(LIEUX).map((id) => [id, () => { page.fermer(); entrees.capturerTout(); this.commencer(id); }])));
  }

  private commencer(lieu: string) {
    this.ile = new Ile(this, 'brumes', 'sol_brumes', true, 0x6a6f9a);
    const { carte } = this.ile;
    const dep = carte.portails[0];
    this.x = (dep.tx + 0.5) * TUILE; this.y = (dep.ty + 1) * TUILE;
    const plus = LIEUX[lieu].plus;
    for (const o of carte.objets) {
      // Le lieu choisi remplace une bonne part des autres gisements par les siens.
      const g = !plus.includes(o.gisement.id) && Math.random() < 0.45 ? GISEMENT[auChoix(plus)] : o.gisement;
      this.planter(g, o.tx, o.ty);
    }
    const cl = this.toileNuit = this.textures.exists('nuit_brumes') ? this.textures.get('nuit_brumes') as Phaser.Textures.CanvasTexture : this.textures.createCanvas('nuit_brumes', 480, 300)!;
    cl.getContext().imageSmoothingEnabled = true;
    this.nuit = this.add.image(0, 0, 'nuit_brumes').setDepth(100000);
    this.heros = this.add.sprite(this.x, this.y + 16, 'joueur', 0).setOrigin(0.5, 1).play('repos_bas');
    this.fantome = this.add.sprite(0, 0, 'fantome').setScale(1.7).setTint(0xcdb8ff).setAlpha(0).setDepth(100001).play('fantome');
    this.jauge = this.add.graphics().setDepth(100002);
    this.cameras.main.startFollow(this.heros, true, 0.14, 0.14, 0, 14);
    this.debutPret = true;
    this.nouvelEsprit();
  }

  private planter(g: Gisement, tx: number, ty: number) {
    const x = (tx + 0.5) * TUILE, y = (ty + 1) * TUILE - 1, c = ty * this.ile.carte.l + tx;
    const genre = g.id === 'arbre_mort' || g.id === 'vieil_arbre' ? 'or' : g.id === 'champignons_brume' ? 'violet' : 'simple';
    if (g.bloque && genre === 'simple') this.ile.pris[c] = 1;
    this.objets.push({ x, y, g, pv: g.coups, s: this.poser(g.sprite, x, y), c, genre, vu: genre === 'simple' ? 1 : 0, indice: null });
  }

  // ─── Une nouvelle affaire ───────────────────────────────────────────
  private nouvelEsprit() {
    for (const i of this.indices) i.s?.destroy();
    for (const o of this.objets) o.indice = null;
    this.stele?.s.destroy();
    this.indices = []; this.trouves = new Set(); this.metierSu = false; this.erreurs = 0; this.lien = 0;
    this.phase = 'cherche'; this.prochaine = this.temps + 26;
    this.fantome.setAlpha(0);
    this.esprit = auChoix(ESPRITS);
    this.menteur = this.nommes > 0 && Math.random() < ENQUETE.menteur; // jamais le premier : on apprend d'abord
    const signes = [...this.esprit.signes];
    if (this.menteur) signes.push(auChoix([0, 1, 2, 3, 4, 5].filter((s) => !signes.includes(s))));
    const pris: { x: number; y: number }[] = [];
    const loin = (p: { x: number; y: number }) => pris.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 90);
    const lieu = (min: number, max: number) => {
      for (let n = 0; n < 600; n++) {
        const a = hasard(0, Math.PI * 2), r = hasard(min, max), p = { x: this.x + Math.cos(a) * r, y: this.y + Math.sin(a) * r };
        if (this.ile.libre(p.x, p.y) && this.ile.libre(p.x, p.y + 10) && (n > 400 || loin(p))) { pris.push(p); return p; }
      }
      return { x: this.x + 30, y: this.y };
    };
    for (const t of signes) for (let k = 0; k < 2; k++) { // deux exemplaires de chaque : on n'est jamais bloqué par un seul endroit
      if (SIGNES[t].mode === 'fouille') {
        const tas = melanger(this.objets.filter((o) => o.g.id === 'buisson_ambre' && !o.indice && Math.hypot(o.x - this.x, o.y - this.y) < 460))[0];
        if (tas) { const i: Indice = { x: tas.x, y: tas.y, t, s: null, pris: 0, trouve: false }; tas.indice = i; this.indices.push(i); continue; }
      }
      const p = lieu(90, k ? 460 : 260);
      this.indices.push({ ...p, t, s: SIGNES[t].mode === 'fouille' ? this.poser(GISEMENT.buisson_ambre.sprite, p.x, p.y) : SIGNES[t].mode === 'calme' ? null : this.add.image(p.x, p.y, this.dessinSigne(t)).setAlpha(0).setDepth(t === 0 ? -100 : p.y), pris: 0, trouve: false });
    }
    const p = lieu(120, 300);
    this.stele = { ...p, s: this.poser(GISEMENT.tombe_runique.sprite, p.x, p.y).setTint(0xd8c8ff).setScale(1.3), lu: 0 };
    page.annonce(this.nommes ? 'Un autre esprit rôde' : 'Un esprit a perdu son nom. Cherche ses traces', 3600);
    ctx.son('boo_1', 0.5);
  }

  private dessinSigne(t: number) {
    return this.toile(`signe_${t}`, 26, 26, (c) => {
      const p = (f: string, l: [number, number, number, number][]) => { c.fillStyle = f; for (const [x, y, w, h] of l) c.fillRect(x, y, w, h); };
      if (t === 0) p('#d7b8ff', [[4, 18, 4, 6], [5, 16, 2, 1], [13, 11, 4, 6], [14, 9, 2, 1], [6, 4, 4, 6], [7, 2, 2, 1], [18, 1, 4, 5]]);
      else if (t === 1) { p('#5d5878', [[5, 4, 16, 20], [7, 2, 12, 2]]); p('#7a7499', [[6, 5, 13, 17]]); p('#e2c4ff', [[12, 6, 2, 13], [8, 8, 4, 2], [14, 11, 4, 2], [9, 16, 3, 2]]); }
      else if (t === 2) for (const [x, y] of [[5, 6], [15, 4], [10, 14], [18, 15]]) { p('#7a4b52', [[x, y, 5, 5]]); p('#e39aa6', [[x + 1, y - 1, 3, 2], [x - 1, y + 1, 2, 3], [x + 4, y + 1, 2, 3]]); p('#4b3a2c', [[x + 2, y + 5, 1, 4]]); }
      else { c.strokeStyle = '#ffe9a8'; for (const r of [4, 8, 12]) { c.beginPath(); for (let k = 0; k <= 8; k++) { const a = k * Math.PI / 4; c.lineTo(13 + Math.cos(a) * r, 13 + Math.sin(a) * r); } c.stroke(); } for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; c.beginPath(); c.moveTo(13 - Math.cos(a) * 12, 13 - Math.sin(a) * 12); c.lineTo(13 + Math.cos(a) * 12, 13 + Math.sin(a) * 12); c.stroke(); } }
    });
  }

  // ─── Une image ──────────────────────────────────────────────────────
  update(_t: number, ms: number) {
    if (this.fini || !this.debutPret || page.ouvert) return;
    const dt = Math.min(0.04, ms / 1000);
    this.temps += dt;
    const d = this.dir(), m = Math.hypot(d.x, d.y);
    if (m > 0.1) { this.face = { x: d.x / m, y: d.y / m }; const p = { x: this.x, y: this.y }; this.ile.glisser(p, d.x * 84 * dt, d.y * 84 * dt, (x, y) => this.passe(x, y)); this.x = p.x; this.y = p.y; }
    // La lanterne suit la souris si on s'en sert, sinon la marche.
    const p = this.input.activePointer, souris = entrees.mode === 'clavier' && p.moveTime > 0 && this.time.now - p.moveTime < 4000;
    const v = souris ? Math.atan2(p.worldY - this.y, p.worldX - this.x) : entrees.mode === 'manette' && Math.hypot(entrees.axeDroit.x, entrees.axeDroit.y) > 0.3 ? Math.atan2(entrees.axeDroit.y, entrees.axeDroit.x) : Math.atan2(this.face.y, this.face.x);
    this.angle = Phaser.Math.Angle.RotateTo(this.angle, v, 9 * dt);
    const sens = Math.abs(Math.cos(this.angle)) > 0.7 ? (Math.cos(this.angle) < 0 ? 'gauche' : 'droite') : Math.sin(this.angle) < 0 ? 'haut' : 'bas';
    this.heros.setPosition(this.x, this.y + 16).setDepth(this.y).play(`${m > 0.1 ? 'marche' : 'repos'}_${sens}`, true);
    if (this.vient('b')) { this.violet = !this.violet; ctx.son('metalClick', 0.4); }
    if (this.vient('c')) { this.carnet(); return; }
    this.huile -= (this.violet ? ENQUETE.violet : ENQUETE.or) * dt;
    this.noir = Math.max(0, this.noir - dt);
    if (this.huile <= 0) { this.terminer('La lanterne s’éteint', 'Lune te guide jusqu’à la sortie.'); return; }
    for (const o of this.objets) {
      if (o.genre === 'simple') continue;
      const l = this.eclaire(o.x, o.y - 6) && (o.genre === 'violet') === this.violet;
      o.vu = Phaser.Math.Clamp(o.vu + (l ? 5 : -2.2) * dt, 0, 1);
      o.s.setAlpha(o.genre === 'or' ? 0.16 + o.vu * 0.84 : o.vu);
    }
    this.vient('a');
    if (this.tient('a') && this.temps > this.prochainCoup) this.recolter();
    const f = this.chercher(dt, m > 0.1);
    this.hanter(dt);
    this.dessinerNuit();
    this.afficher(f);
  }

  private eclaire(x: number, y: number) {
    if (this.noir > 0) return false;
    const dx = x - this.x, dy = y - this.y, r = Math.hypot(dx, dy);
    return r < 24 || (r < ENQUETE.portee && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - this.angle)) < ENQUETE.demiAngle);
  }
  /** Un arbre spectral ne barre la route que s'il est éclairé : dans le noir, on le traverse. */
  private passe(x: number, y: number) {
    if (!this.ile.libre(x, y)) return false;
    const c = this.ile.case(x, y);
    return !this.objets.some((o) => o.c === c && o.genre === 'or' && o.vu > 0.6);
  }

  private aPortee() {
    let mieux: Objet | null = null, s = 1e9;
    for (const o of this.objets) {
      const r = Math.hypot(o.x - this.x, o.y - 5 - this.y);
      if (r > 32 || o.vu < 0.5 || !this.eclaire(o.x, o.y - 5)) continue;
      if (r < s) { s = r; mieux = o; }
    }
    return mieux;
  }
  private recolter() {
    this.prochainCoup = this.temps + 0.34;
    const o = this.aPortee();
    if (!o) return;
    const bois = o.g.metier === 'bucheronnage', roche = o.g.metier === 'minage' || o.g.metier === 'arcanes';
    ctx.son(bois ? 'chop' : roche ? 'metalClick' : 'cloth1', 0.5);
    jouerFx(this, 'eclat', o.x, o.y - 12, { teinte: this.violet ? 'foudre' : 'lumiere', taille: 38 });
    this.tweens.add({ targets: o.s, angle: { from: auChoix([-6, 6]), to: 0 }, duration: 160 });
    if (--o.pv > 0) return;
    o.g.butin.forEach((b, k) => this.gagner(b.ressource, Math.round(entier(b.min, b.max) * ENQUETE.bonus), o.x, o.y - 14, k));
    for (const r of o.g.rares ?? []) if (Math.random() < r.chance) this.gagner(r.ressource, 1, o.x, o.y - 14, 2);
    if (o.indice) this.trouver(o.indice);
    this.ile.pris[o.c] = 0;
    o.s.destroy();
    if (o.g.epuise) { ajouterCadre(this, o.g.epuise); this.add.image(o.x, o.y, o.g.epuise.cle, nomCadre(o.g.epuise)).setOrigin(0.5, 1).setDepth(o.y - 5); }
    this.objets.splice(this.objets.indexOf(o), 1);
  }

  /** Les indices : on les révèle avec la bonne lumière, l'immobilité ou une fouille. Rend la force du frisson (0 à 1). */
  private chercher(dt: number, bouge: boolean) {
    let pres = 1e9;
    for (const i of this.indices) {
      if (i.trouve || this.trouves.has(i.t)) { i.s?.setAlpha(i.trouve ? 1 : 0.0); continue; }
      const r = Math.hypot(i.x - this.x, i.y - this.y), mode = SIGNES[i.t].mode;
      pres = Math.min(pres, r);
      let ok = false;
      if (mode === 'calme') ok = r < 46 && !bouge;
      else if (mode === 'fouille') { if (!i.s) continue; ok = r < 26 && this.tient('a'); }
      else ok = (mode === 'violet') === this.violet && this.eclaire(i.x, i.y);
      i.pris = Phaser.Math.Clamp(i.pris + (ok ? dt / 1.1 : -dt * 0.7), 0, 1);
      if (mode === 'violet' || mode === 'or') i.s!.setAlpha(i.pris);
      if (i.pris >= 1) this.trouver(i);
    }
    const st = this.stele;
    if (st && !this.metierSu) {
      st.lu = Phaser.Math.Clamp(st.lu + (this.eclaire(st.x, st.y - 6) && Math.hypot(st.x - this.x, st.y - this.y) < 40 ? dt : -dt), 0, 1.2);
      if (st.lu >= 1.2) { this.metierSu = true; this.mot(`« ${METIERS[this.esprit.metier].nom} »`, st.x, st.y - 24, '#e6d6ff', 12); page.annonce(`L’épitaphe dit : ${METIERS[this.esprit.metier].nom.toLowerCase()}`); ctx.son('bookFlip1', 0.6); }
    }
    return Phaser.Math.Clamp(1 - (pres - 30) / 260, 0, 1);
  }
  private trouver(i: Indice) {
    if (i.trouve || this.trouves.has(i.t)) return;
    i.trouve = true;
    this.trouves.add(i.t);
    ctx.son('flute_2', 0.6);
    jouerFx(this, 'scintille', i.x, i.y - 6, { teinte: 'foudre', taille: 52, profondeur: 100001 });
    const n = this.trouves.size;
    page.annonce(n >= 3 ? `${SIGNES[i.t].nom} ! Ouvre le carnet et donne-lui son nom` : `Indice ${n} : ${SIGNES[i.t].nom.toLowerCase()}`, 3000);
  }

  // ─── Le carnet ──────────────────────────────────────────────────────
  private possible(e: Esprit) {
    const t = [...this.trouves], communs = t.filter((s) => e.signes.includes(s)).length;
    // Un menteur laisse un faux indice : dès qu'on en a quatre, l'un d'eux est de trop.
    return (t.length > 3 ? communs === 3 : communs === t.length) && (!this.metierSu || METIERS[e.metier] === METIERS[this.esprit.metier]);
  }
  private carnet() {
    const t = this.trouves;
    ctx.son('bookOpen', 0.6);
    const indices = SIGNES.map((s, n) => `<span class="${t.has(n) ? 'vu' : ''}" title="${s.aide}"><img src="${urlIcone(s.icone)}" alt="">${s.nom}</span>`).join('');
    const liste = ESPRITS.map((e, n) => ({ e, n, ok: this.possible(e) })).sort((a, b) => Number(b.ok) - Number(a.ok));
    const noms = liste.map(({ e, n, ok }, k) => `<button data-e="n${n}" class="${ok ? '' : 'exclu'}" ${k ? '' : 'data-premier'}><b>${e.nom}</b><small>${METIERS[e.metier].nom}</small><span class="signes">${e.signes.map((s) => `<span class="signe ${t.has(s) ? 'vu' : ''}" title="${SIGNES[s].nom}"><img src="${urlIcone(SIGNES[s].icone)}" alt="${SIGNES[s].nom}"></span>`).join('')}</span></button>`).join('');
    const manque = SIGNES.filter((_, n) => !t.has(n)).map((s) => `<b>${s.nom}</b> : ${s.aide}`).join(' ');
    const conseil = t.size > 3 ? 'Quatre indices : cet esprit ment, l’un d’eux est faux. L’épitaphe de la stèle donne son métier.' : t.size === 3 ? 'Trois indices : son nom est là, sauf s’il ment et qu’il en laisse un quatrième.' : manque;
    this.scene.pause();
    const fermer = () => { page.fermer(); entrees.capturerTout(); this.scene.resume(); };
    page.fenetre(`<div class="e-boite e-carnet" style="--c:#8a6fd0"><h2>Le carnet des noms</h2><div class="e-indices">${indices}</div><p>${this.metierSu ? `Métier : <b>${METIERS[this.esprit.metier].nom}</b>. ` : ''}${conseil}</p><div class="noms">${noms}</div><p class="e-boutons" style="margin-top:12px !important"><button data-e="non">Refermer</button></p></div>`,
      { non: fermer, ...Object.fromEntries(ESPRITS.map((e, n) => [`n${n}`, () => { fermer(); this.nommer(e); }])) });
  }
  private nommer(e: Esprit) {
    if (this.phase === 'tenir') return;
    if (e === this.esprit) {
      this.phase = 'tenir'; this.lien = 0.25;
      this.fx = this.x + Math.cos(this.angle) * 80; this.fy = this.y + Math.sin(this.angle) * 80;
      ctx.son('flute_4', 0.7);
      page.annonce(`« ${e.nom} ! » Garde-le dans ta lumière`, 3000);
      return;
    }
    this.erreurs++; this.huile -= ENQUETE.erreur; this.noir = 2.6;
    ctx.son('boo_1', 0.8);
    this.cameras.main.shake(300, 0.008);
    if (this.erreurs >= 3) { page.annonce('Vexé, l’esprit s’en va'); this.nouvelEsprit(); } else page.annonce(`Ce n’est pas ${e.nom}. L’esprit souffle ta lanterne`, 2800);
  }

  // ─── L'esprit ───────────────────────────────────────────────────────
  private hanter(dt: number) {
    const s = this.fantome;
    const vers = (tx: number, ty: number, v: number) => { const dx = tx - this.fx, dy = ty - this.fy, l = Math.hypot(dx, dy) || 1; this.fx += dx / l * v * dt; this.fy += dy / l * v * dt; };
    const dist = () => Math.hypot(this.fx - this.x, this.fy - this.y);
    if (this.phase === 'cherche') {
      s.setAlpha(Math.max(0, s.alpha - dt * 2));
      if (this.temps < this.prochaine) return;
      const a = this.angle + Math.PI + hasard(-0.8, 0.8);
      this.fx = this.x + Math.cos(a) * 150; this.fy = this.y + Math.sin(a) * 150;
      this.phase = 'approche'; this.finPhase = this.temps + 11;
      ctx.son('boo_1', 0.6);
      page.annonce('Il approche ! Repousse-le avec ta lumière');
    } else if (this.phase === 'approche') {
      const vu = this.eclaire(this.fx, this.fy);
      vers(this.x, this.y, vu ? -70 : 46 + this.nommes * 4);
      s.setAlpha(Math.min(0.9, s.alpha + dt * 1.5)).setTint(vu ? 0xffffff : 0xb79bff);
      this.lien = vu ? this.lien + dt : this.lien;
      if (dist() < 14) { this.huile -= ENQUETE.frole; this.noir = 0.8; ctx.son('boo_1', 0.8); this.cameras.main.shake(200, 0.007); this.mot('Brrr !', this.x, this.y - 28, '#d7c6ff', 12); }
      if (dist() < 14 || this.lien > 1.6 || this.temps > this.finPhase) { this.phase = 'cherche'; this.lien = 0; this.prochaine = this.temps + hasard(24, 34); }
    } else {
      // Bien nommé, il se débat : il file par à-coups autour de toi.
      const t = this.temps * (1.1 + this.nommes * 0.12), r = 62 + Math.sin(t * 1.7) * 26, a = t * 1.15 + Math.sin(t * 2.3) * 1.1;
      vers(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r, 112);
      const vu = this.eclaire(this.fx, this.fy);
      this.lien += (vu ? 1 / ENQUETE.tenir : -0.09) * dt;
      s.setAlpha(0.95).setTint(vu ? 0xfff2c0 : 0xa98cf0);
      if (vu && Math.random() < 0.06) this.add.particles(this.fx, this.fy, 'halo_doux', { lifespan: 500, speed: 30, scale: { start: 0.08, end: 0 }, tint: 0xffe9a8, stopAfter: 4 }).setDepth(100001);
      if (this.lien >= 1) this.liberer();
      else if (this.lien <= 0) { this.phase = 'cherche'; this.lien = 0; this.prochaine = this.temps + 24; page.annonce('Il t’a échappé. Redis son nom quand tu es prêt'); }
    }
    s.setPosition(this.fx, this.fy + Math.sin(this.temps * 4) * 3).setFlipX(this.fx > this.x);
  }
  private liberer() {
    this.nommes++;
    ctx.son('flute_3', 0.8);
    jouerFx(this, 'nova', this.fx, this.fy, { teinte: 'lumiere', taille: 120, profondeur: 100001 });
    METIERS[this.esprit.metier].tresor.forEach(([id, n], k) => this.gagner(id, n, this.fx, this.fy, k));
    this.gagner('essence_spectrale', this.menteur ? 6 : 4, this.fx, this.fy, 3);
    this.huile = Math.min(ENQUETE.huile, this.huile + Math.max(12, ENQUETE.rendue - 4 * (this.nommes - 1))); // de moins en moins : une nuit finit toujours
    this.mot(`Merci… dit ${this.esprit.nom}`, this.fx, this.fy - 26, '#fff2c0', 13);
    this.nouvelEsprit();
  }
  protected quitter() { this.scene.resume(); this.terminer('Tu rentres', 'La forêt garde ses autres secrets.'); }
  private terminer(t: string, x: string) { this.finir(t, x, [['Esprits nommés', String(this.nommes)]], this.nommes); }

  // ─── Dessin de la nuit ──────────────────────────────────────────────
  private dessinerNuit() {
    const cam = this.cameras.main, L = 480, H = 300, vue = cam.worldView;
    const ex = (vue.width + 8) / L, ey = (vue.height + 8) / H, c = this.toileNuit.getContext();
    this.nuit.setPosition(vue.centerX, vue.centerY).setDisplaySize(vue.width + 8, vue.height + 8);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'copy';
    c.fillStyle = 'rgba(9,8,24,.93)'; c.fillRect(0, 0, L, H);
    c.setTransform(1 / ex, 0, 0, 1 / ey, -(vue.x - 4) / ex, -(vue.y - 4) / ey);
    const x = this.x, y = this.y - 4;
    if (this.noir <= 0) {
      const R = ENQUETE.portee * (0.97 + Math.sin(this.temps * 13) * 0.015);
      c.globalCompositeOperation = 'destination-out';
      for (const [da, f] of [[1.22, 0.45], [1, 0.85]] as const) {
        const g = c.createRadialGradient(x, y, 8, x, y, R * 1.12);
        g.addColorStop(0, `rgba(0,0,0,${f})`); g.addColorStop(0.7, `rgba(0,0,0,${f * 0.85})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.arc(x, y, R * 1.12, this.angle - ENQUETE.demiAngle * da, this.angle + ENQUETE.demiAngle * da); c.fill();
      }
      const g = c.createRadialGradient(x, y, 4, x, y, 44);
      g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 44, 0, 7); c.fill();
      c.globalCompositeOperation = 'source-over';
      const t = c.createRadialGradient(x, y, 4, x, y, R), k = this.violet ? '150,90,255' : '255,190,90';
      t.addColorStop(0, `rgba(${k},${this.violet ? 0.42 : 0.24})`); t.addColorStop(1, `rgba(${k},0)`);
      c.fillStyle = t; c.beginPath(); c.moveTo(x, y); c.arc(x, y, R, this.angle - ENQUETE.demiAngle, this.angle + ENQUETE.demiAngle); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    this.toileNuit.refresh();
  }

  private afficher(frisson: number) {
    const o = this.aPortee(), t = nomTouche('a'), tc = nomTouche('c');
    const fouille = this.indices.find((i) => i.s && !i.trouve && SIGNES[i.t].mode === 'fouille' && Math.hypot(i.x - this.x, i.y - this.y) < 26);
    ctx.ui.invite(this.phase === 'tenir' ? 'Garde l’esprit dans ta lumière' : o ? `${t ? `[${t}] ` : ''}${o.g.nom}` : fouille ? `${t ? `[${t}] ` : ''}Fouiller (garde appuyé)` : this.trouves.size >= 3 ? `${tc ? `[${tc}] ` : ''}Donner un nom à l’esprit` : null);
    const g = this.jauge.clear();
    const arc = (x: number, y: number, k: number, coul: number) => g.lineStyle(4, 0x1b1530, 0.8).strokeCircle(x, y, 17).lineStyle(3, coul, 1).beginPath().arc(x, y, 17, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).strokePath();
    if (this.phase === 'tenir') arc(this.fx, this.fy, this.lien, 0xffe28a);
    for (const i of this.indices) if (!i.trouve && i.pris > 0.02) { if (SIGNES[i.t].mode === 'calme') arc(this.x, this.y - 4, i.pris, 0xc9a8ff); else arc(i.x, i.y - 4, i.pris, 0xc9a8ff); }
    if (this.stele && !this.metierSu && this.stele.lu > 0.05) arc(this.stele.x, this.stele.y - 8, this.stele.lu / 1.2, 0xe6d6ff);
    page.jauges([{ nom: 'Huile de la lanterne', v: this.huile / 100, classe: this.huile < 25 ? 'rouge' : 'or' }, { nom: frisson > 0.8 ? 'Frisson : tout près' : 'Frisson', v: frisson, classe: 'violet' }]);
    page.but(`${SIGNES.map((s, n) => (this.trouves.has(n) ? `<img src="${urlIcone(s.icone)}" alt="${s.nom}" title="${s.nom}">` : '')).join('')}<span>${this.trouves.size}/3 indices</span>${this.nommes ? `<span class="multi">${this.nommes} nommé${this.nommes > 1 ? 's' : ''}</span>` : ''}`);
  }
}
