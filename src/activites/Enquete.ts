// Forêt des Brumes : l'enquête. La nuit, une lanterne à deux flammes et des fantômes partout. La violette apaise les esprits et fait
// luire les empreintes ; la dorée révèle les arbres, les coffres, et repousse. Trois pistes mènent aux souvenirs du Grand Esprit :
// chacun donne un trésor, un pouvoir pour la nuit, et retire à l'Esprit l'un des siens. On peut l'appeler quand on veut, plus il
// lui reste de pouvoirs, plus il se débat et plus il donne.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { GISEMENT, ROYAUME } from '../data/monde.ts';
import type { Gisement } from '../data/types.ts';
import { TUILE, ajouterCadre, nomCadre } from '../monde/commun.ts';
import { jouerFx } from '../monde/fx.ts';
import { urlIcone } from '../ui/icones.ts';
import { entrees } from '../entrees.ts';
import { Ile } from './ile.ts';
import { don, page, vrai } from './page.ts';
import { Essai, auChoix, entier, hasard, melanger, morceau, nomTouche } from './socle.ts';

/** Les pouvoirs du Grand Esprit : chaque souvenir retrouvé lui en retire un. */
const POUVOIRS = [
  { id: 'vif', nom: 'Vif comme l’air', sans: 'Il ralentit', icone: 'essence_spectrale' },
  { id: 'doubles', nom: 'Deux reflets', sans: 'Ses reflets s’effacent', icone: 'soie_lune' },
  { id: 'souffle', nom: 'Souffle glacé', sans: 'Il ne soufflera plus ta lanterne', icone: 'champignon_brume' },
] as const;
/** Ce qu'un souvenir t'apprend, pour le reste de la nuit. */
const DONS: Record<string, { nom: string; desc: string; icone: string }> = {
  portee: { nom: 'Grande flamme', desc: 'La lanterne éclaire 25 % plus loin', icone: 'ambre_ancien' }, angle: { nom: 'Large faisceau', desc: 'Le faisceau s’ouvre de 30 %', icone: 'feuille_ambre' },
  voix: { nom: 'Voix douce', desc: 'Tu apaises les esprits 40 % plus vite', icone: 'essence_spectrale' }, mains: { nom: 'Mains agiles', desc: 'Tes récoltes donnent 50 % de plus', icone: 'bois_spectral' },
  huile: { nom: 'Huile de lune', desc: 'La lanterne brûle 25 % moins vite', icone: 'soie_lune' }, pas: { nom: 'Pas légers', desc: 'Tu marches 20 % plus vite', icone: 'soie' },
};
type Espece = 'egare' | 'porteur' | 'farceur';
/** Les fantômes de la nuit. Tous s'apaisent à la lumière violette. */
const ESPECES: Record<Espece, { teinte: number; calme: number; vitesse: number }> = {
  egare: { teinte: 0x9fd0ff, calme: 0.9, vitesse: 20 }, porteur: { teinte: 0x8ff5b0, calme: 1.3, vitesse: 34 }, farceur: { teinte: 0xff8a70, calme: 1.5, vitesse: 44 },
};
interface Fantome { e: Espece; x: number; y: number; a: number; lien: number; s: Phaser.GameObjects.Sprite; porte: { id: string; s: Phaser.GameObjects.Image } | null; repos: number }

export const ENQUETE = { huile: 100, or: 0.36, violet: 0.46, rendue: 42, goutte: 2.5, vol: 6, tenir: 11, change: 3.8, portee: 132, demiAngle: 0.54, fantomes: 11, bonus: 1.5 };
const LIEUX: Record<string, { nom: string; quoi: string; plus: string[]; tresor: [string, number][] }> = {
  bois: { nom: 'Le vieux bois', quoi: 'bois_spectral', plus: ['arbre_mort', 'vieil_arbre', 'tombe_runique'], tresor: [['bois_spectral', 8], ['pierre', 5], ['fragment_runique', 2]] },
  toiles: { nom: 'Les toiles', quoi: 'soie', plus: ['toile', 'cocon', 'cocon_lune', 'champignons_brume'], tresor: [['soie', 7], ['champignon_brume', 6], ['soie_lune', 2]] },
  erables: { nom: 'Les érables', quoi: 'ambre_ancien', plus: ['erable_ambre', 'jeune_erable', 'souche_ambre', 'buisson_ambre'], tresor: [['feuille_ambre', 9], ['ambre_ancien', 3], ['feuille_ambre', 7]] },
};
interface Objet { x: number; y: number; g: Gisement; pv: number; s: Phaser.GameObjects.Image; c: number; genre: 'or' | 'violet' | 'simple'; vu: number }
interface Pas { x: number; y: number; s: Phaser.GameObjects.Image; vu: number }
interface Souvenir { x: number; y: number; s: Phaser.GameObjects.Image; vu: number; pouvoir: number; pas: Pas[]; pris: boolean }

export class Enquete extends Essai {
  readonly activite = 'enquete' as const;
  readonly musique = ROYAUME.brumes.musique;
  readonly gestes = { a: { nom: 'Récolter' }, b: { nom: () => (this.violet ? 'Dorée' : 'Violette') }, c: { nom: 'Appeler', visible: () => this.phase === 'cherche' } };
  private ile!: Ile; private lieu = 'bois';
  private x = 0; private y = 0; private angle = Math.PI / 2; private face = { x: 0, y: 1 };
  private heros!: Phaser.GameObjects.Sprite;
  private nuit!: Phaser.GameObjects.Image; private toileNuit!: Phaser.Textures.CanvasTexture;
  private objets: Objet[] = []; private souvenirs: Souvenir[] = []; private fantomes: Fantome[] = [];
  private dons = new Set<string>();
  private grand!: Phaser.GameObjects.Sprite; private reflets: Phaser.GameObjects.Sprite[] = [];
  private fx = 0; private fy = 0; private couleurGrand: 'or' | 'violet' = 'violet'; private prochainChange = 0; private prochainSouffle = 0;
  private phase: 'cherche' | 'tenir' = 'cherche';
  private lien = 0; private rappel = 0;
  private huile = 100; private violet = true; private noir = 0; private prochainCoup = 0;
  private nommes = 0; private apaises = 0; private debutPret = false;
  private jauge!: Phaser.GameObjects.Graphics;

  constructor() { super('Enquete'); }

  create() {
    this.preparer();
    this.zoomer(250);
    this.objets = []; this.souvenirs = []; this.fantomes = []; this.dons = new Set(); this.huile = ENQUETE.huile; this.violet = true; this.noir = this.lien = this.nommes = this.apaises = this.prochainCoup = this.rappel = 0; this.phase = 'cherche'; this.debutPret = false;
    this.cameras.main.setBackgroundColor('#0b0a18');
    // Où enquêter : c'est ce qui permet de viser une ressource.
    const l = Object.entries(LIEUX).map(([id, q], n) => `<button data-e="${id}" ${n ? '' : 'data-premier'}><img src="${urlIcone(don(q.quoi))}" width="40" height="40" alt="" style="image-rendering:pixelated;display:block;margin:0 auto 4px">${q.nom}</button>`).join('');
    page.fenetre(`<div class="e-boite" style="--c:#8a6fd0"><h2>Où enquêter ?</h2><p>Chaque coin de la forêt est plus riche en une ressource.</p><p class="e-boutons">${l}</p></div>`, Object.fromEntries(Object.keys(LIEUX).map((id) => [id, () => { page.fermer(); entrees.capturerTout(); this.commencer(id); }])));
  }

  private commencer(lieu: string) {
    this.lieu = lieu;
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
    const spectre = () => this.add.sprite(0, 0, 'fantome').setAlpha(0).setDepth(100004).play('fantome');
    this.grand = spectre().setScale(2.6); this.reflets = [spectre().setScale(2.2), spectre().setScale(2.2)];
    this.jauge = this.add.graphics().setDepth(100006);
    this.cameras.main.startFollow(this.heros, true, 0.14, 0.14, 0, 14);
    this.debutPret = true;
    page.legende([['lien', 'Fantôme : apaise-le en violet'], ['mal', 'Rouge : il vole ton huile']]);
    this.nouvelleAffaire();
    for (let n = 0; n < ENQUETE.fantomes; n++) this.apparaitre(70 + n * 24);
  }

  private planter(g0: Gisement, tx: number, ty: number) {
    const g = GISEMENT[vrai(g0.id)];
    const x = (tx + 0.5) * TUILE, y = (ty + 1) * TUILE - 1, c = ty * this.ile.carte.l + tx;
    const genre = g.id === 'arbre_mort' || g.id === 'vieil_arbre' ? 'or' : g.id === 'champignons_brume' ? 'violet' : 'simple';
    if (g.bloque && genre === 'simple') this.ile.pris[c] = 1;
    this.objets.push({ x, y, g, pv: g.coups, s: this.poser(g.sprite, x, y), c, genre, vu: genre === 'simple' ? 1 : 0 });
  }

  // ─── Les pistes ─────────────────────────────────────────────────────
  private nouvelleAffaire() {
    for (const q of this.souvenirs) { q.s.destroy(); q.pas.forEach((p) => p.s.destroy()); }
    this.souvenirs = []; this.phase = 'cherche'; this.lien = 0;
    this.toile('pas_esprit', 12, 12, (c) => { c.fillStyle = '#e3c2ff'; for (const [x, y, l, h] of [[1, 4, 4, 6], [1, 1, 1, 2], [3, 0, 1, 3], [7, 7, 4, 4], [7, 4, 1, 2], [10, 4, 1, 2]]) c.fillRect(x, y, l, h); });
    const d = this.ile.champ(this.x, this.y), dirs: number[] = [];
    for (let k = 0; k < 3; k++) {
      let but: { x: number; y: number } | null = null;
      for (let n = 0; n < 900 && !but; n++) {
        const a = hasard(0, 6.283), r = hasard(170, 330), x = this.x + Math.cos(a) * r, y = this.y + Math.sin(a) * r, c = this.ile.case(x, y);
        if (c >= 0 && this.ile.libre(x, y) && d[c] > 9 && d[c] < 45 && (n > 600 || dirs.every((q) => Math.abs(Phaser.Math.Angle.Wrap(a - q)) > 1.2))) { but = { x, y }; dirs.push(a); }
      }
      if (!but) continue;
      // La piste va du souvenir jusqu'à toi, par un chemin praticable : elle commence donc sous tes pieds.
      const pas: Pas[] = [], p = { ...but };
      for (let n = 0; n < 1200 && Math.hypot(p.x - this.x, p.y - this.y) > 26; n++) {
        const v = this.ile.pente(d, p.x, p.y);
        if (!v) break;
        p.x += v.x * 2; p.y += v.y * 2;
        const l = pas[pas.length - 1] ?? but;
        if (Math.hypot(p.x - l.x, p.y - l.y) > 21) pas.push({ x: p.x, y: p.y, vu: 0, s: this.add.image(p.x, p.y, 'pas_esprit').setRotation(Math.atan2(-v.y, -v.x) + Math.PI / 2).setAlpha(0).setDepth(100001) });
      }
      this.souvenirs.push({ ...but, pouvoir: this.souvenirs.length, vu: 0, pris: false, pas, s: this.poser(morceau('coffre', 8, 6, 17, 15), but.x, but.y).setScale(1.25).setAlpha(0) });
    }
    page.annonce(this.nommes ? 'Un autre Grand Esprit rôde. Suis ses empreintes' : 'Éclaire en violet : les empreintes mènent aux souvenirs du Grand Esprit', 4600);
    ctx.son('boo_1', 0.5);
  }

  /** Les empreintes luisent à la lumière violette et restent visibles ; au bout, le coffre n'existe que dans la dorée. */
  private pister(dt: number) {
    for (const q of this.souvenirs) {
      if (q.pris) continue;
      for (const p of q.pas) {
        if (this.violet && this.eclaire(p.x, p.y)) p.vu = Math.min(1, p.vu + dt * 4); else if (p.vu > 0.45) p.vu = Math.max(0.45, p.vu - dt * 0.5); else p.vu = Math.max(0, p.vu - dt);
        p.s.setAlpha(p.vu);
      }
      q.vu = Phaser.Math.Clamp(q.vu + (!this.violet && this.eclaire(q.x, q.y - 6) ? 4 : -1.6) * dt, 0, 1);
      q.s.setAlpha(q.vu);
    }
  }
  private coffre() { return this.souvenirs.find((q) => !q.pris && q.vu > 0.4 && Math.hypot(q.x - this.x, q.y - 4 - this.y) < 34); }
  private ouvrir(q: Souvenir) {
    q.pris = true;
    q.pas.forEach((p) => this.tweens.add({ targets: p.s, alpha: 0, duration: 500 }));
    ajouterCadre(this, morceau('coffre', 137, 0, 17, 21)); q.s.setTexture('coffre', nomCadre(morceau('coffre', 137, 0, 17, 21))).setAlpha(1);
    ctx.son('metalLatch', 0.7); ctx.son('flute_3', 0.6);
    jouerFx(this, 'nova', q.x, q.y - 8, { teinte: 'lumiere', taille: 90, profondeur: 100003 });
    const [id, n] = LIEUX[this.lieu].tresor[q.pouvoir];
    this.gagner(id, n, q.x, q.y - 10); this.gagner('essence_spectrale', 1, q.x, q.y - 10, 1);
    this.huile = Math.min(100, this.huile + 10);
    const reste = melanger(Object.keys(DONS).filter((d) => !this.dons.has(d))).slice(0, 3);
    this.scene.pause();
    const p = POUVOIRS[q.pouvoir];
    page.fenetre(`<div class="e-boite" style="--c:#8a6fd0"><h2>Un souvenir retrouvé</h2><p>Le Grand Esprit perd un pouvoir : <b>${p.nom}</b>. ${p.sans}.</p>${reste.length ? '<p>Le souvenir t’apprend une chose, pour toute la nuit. Laquelle ?</p>' : ''}<div class="e-dons">${reste.map((d, k) => `<button data-e="${d}" ${k ? '' : 'data-premier'}><img src="${urlIcone(don(DONS[d].icone))}" alt=""><b>${DONS[d].nom}</b><small>${DONS[d].desc}</small></button>`).join('') || '<button data-e="rien" data-premier>Continuer</button>'}</div></div>`,
      Object.fromEntries([...reste, 'rien'].map((d) => [d, () => { if (d !== 'rien') this.dons.add(d); page.fermer(); entrees.capturerTout(); this.scene.resume(); page.annonce(this.souvenirs.every((s) => s.pris) ? 'Il n’a plus aucun pouvoir. Appelle-le !' : `${p.sans}. Suis une autre piste, ou appelle-le`, 3200); }])));
  }

  // ─── Une image ──────────────────────────────────────────────────────
  private get portee() { return ENQUETE.portee * (this.dons.has('portee') ? 1.25 : 1); }
  private get demi() { return ENQUETE.demiAngle * (this.dons.has('angle') ? 1.3 : 1); }
  update(_t: number, ms: number) {
    if (this.fini || !this.debutPret || page.ouvert) return;
    const dt = Math.min(0.04, ms / 1000);
    this.temps += dt;
    const d = this.dir(), m = Math.hypot(d.x, d.y), v0 = 84 * (this.dons.has('pas') ? 1.2 : 1);
    if (m > 0.1) { this.face = { x: d.x / m, y: d.y / m }; const p = { x: this.x, y: this.y }; this.ile.glisser(p, d.x * v0 * dt, d.y * v0 * dt, (x, y) => this.passe(x, y)); this.x = p.x; this.y = p.y; }
    // La lanterne suit la souris si on s'en sert, sinon la marche.
    const p = this.input.activePointer, souris = entrees.mode === 'clavier' && p.moveTime > 0 && this.time.now - p.moveTime < 4000;
    const v = souris ? Math.atan2(p.worldY - this.y, p.worldX - this.x) : entrees.mode === 'manette' && Math.hypot(entrees.axeDroit.x, entrees.axeDroit.y) > 0.3 ? Math.atan2(entrees.axeDroit.y, entrees.axeDroit.x) : Math.atan2(this.face.y, this.face.x);
    this.angle = Phaser.Math.Angle.RotateTo(this.angle, v, 9 * dt);
    const sens = Math.abs(Math.cos(this.angle)) > 0.7 ? (Math.cos(this.angle) < 0 ? 'gauche' : 'droite') : Math.sin(this.angle) < 0 ? 'haut' : 'bas';
    this.heros.setPosition(this.x, this.y + 16).setDepth(this.y).play(`${m > 0.1 ? 'marche' : 'repos'}_${sens}`, true);
    if (this.vient('b')) { this.violet = !this.violet; ctx.son('metalClick', 0.4); }
    if (this.vient('c')) this.appeler();
    this.huile -= (this.violet ? ENQUETE.violet : ENQUETE.or) * (this.dons.has('huile') ? 0.75 : 1) * dt;
    this.noir = Math.max(0, this.noir - dt);
    if (this.huile <= 0) { this.terminer('La lanterne s’éteint', 'Tu retrouves la sortie à tâtons.'); return; }
    for (const o of this.objets) {
      if (o.genre === 'simple') continue;
      const l = this.eclaire(o.x, o.y - 6) && (o.genre === 'violet') === this.violet;
      o.vu = Phaser.Math.Clamp(o.vu + (l ? 5 : -2.2) * dt, 0, 1);
      o.s.setAlpha(o.genre === 'or' ? 0.16 + o.vu * 0.84 : o.vu);
    }
    this.pister(dt);
    if (this.vient('a')) { const q = this.coffre(); if (q) { this.ouvrir(q); return; } }
    if (this.tient('a') && this.temps > this.prochainCoup) this.recolter();
    for (const f of [...this.fantomes]) this.flotter(f, dt);
    if (this.phase === 'tenir') this.lutter(dt);
    this.dessinerNuit();
    this.afficher();
  }

  private eclaire(x: number, y: number) {
    if (this.noir > 0) return false;
    const dx = x - this.x, dy = y - this.y, r = Math.hypot(dx, dy);
    return r < 24 || (r < this.portee && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - this.angle)) < this.demi);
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
    o.g.butin.forEach((b, k) => this.gagner(b.ressource, Math.round(entier(b.min, b.max) * ENQUETE.bonus * (this.dons.has('mains') ? 1.5 : 1)), o.x, o.y - 14, k));
    for (const r of o.g.rares ?? []) if (Math.random() < r.chance) this.gagner(r.ressource, 1, o.x, o.y - 14, 2);
    this.ile.pris[o.c] = 0;
    o.s.destroy();
    if (o.g.epuise) { ajouterCadre(this, o.g.epuise); this.add.image(o.x, o.y, o.g.epuise.cle, nomCadre(o.g.epuise)).setOrigin(0.5, 1).setDepth(o.y - 5); }
    this.objets.splice(this.objets.indexOf(o), 1);
  }

  // ─── Les fantômes de la nuit ────────────────────────────────────────
  private apparaitre(loin = 230) {
    const e = auChoix<Espece>(['egare', 'egare', 'egare', 'porteur', 'porteur', 'farceur']), a = hasard(0, 6.283), r = loin + hasard(0, 70);
    const x = Phaser.Math.Clamp(this.x + Math.cos(a) * r, 20, this.ile.largeur - 20), y = Phaser.Math.Clamp(this.y + Math.sin(a) * r, 20, this.ile.hauteur - 20);
    const s = this.add.sprite(x, y, 'fantome').setAlpha(0).setScale(e === 'egare' ? 1.25 : 1.45).setTint(ESPECES[e].teinte).setDepth(100002).play({ key: 'fantome', startFrame: entier(0, 9) });
    const id = e === 'porteur' ? auChoix([LIEUX[this.lieu].quoi, 'bois_spectral', 'soie', 'champignon_brume', 'feuille_ambre']) : '';
    this.fantomes.push({ e, x, y, a: hasard(0, 6), lien: 0, s, porte: id ? { id, s: this.add.image(x, y, `icone:${don(id)}`).setScale(0.5).setDepth(100003) } : null, repos: 0 });
  }
  private flotter(f: Fantome, dt: number) {
    const k = ESPECES[f.e], dx = this.x - f.x, dy = this.y - f.y, l = Math.hypot(dx, dy) || 1, vu = this.eclaire(f.x, f.y);
    f.a += Math.sin(this.temps * 0.7 + f.x * 0.02) * 1.6 * dt; f.repos -= dt;
    let vx = Math.cos(f.a) * k.vitesse * 0.6, vy = Math.sin(f.a) * k.vitesse * 0.6;
    if (vu && this.violet) {
      // La violette les retient et les apaise.
      vx *= 0.25; vy *= 0.25;
      f.lien += dt / k.calme * (this.dons.has('voix') ? 1.4 : 1);
      if (f.lien >= 1) { this.apaiserFantome(f); return; }
    } else {
      f.lien = Math.max(0, f.lien - dt * 0.35);
      if (vu) { vx = -dx / l * 75; vy = -dy / l * 75; } // la dorée les fait fuir
      else if (f.e === 'farceur' && f.repos <= 0 && l < 210) { vx = dx / l * k.vitesse; vy = dy / l * k.vitesse; }
      else if (f.e === 'porteur' && l < 70) { vx = -dx / l * k.vitesse; vy = -dy / l * k.vitesse; }
      else if (l > 260) { vx = dx / l * 40; vy = dy / l * 40; } // la forêt n'est jamais vide autour de toi
    }
    f.x += vx * dt; f.y += vy * dt;
    if (f.e === 'farceur' && f.repos <= 0 && l < 13) { f.repos = 6; f.a = hasard(0, 6); this.huile -= ENQUETE.vol; ctx.son('boo_1', 0.6); this.cameras.main.shake(140, 0.005); this.mot('Il boit ton huile !', this.x, this.y - 28, '#ff9a8a', 12); }
    const y = f.y + Math.sin(this.temps * 3 + f.a) * 3;
    f.s.setPosition(f.x, y).setFlipX(vx > 0).setAlpha(Math.min(vu ? 0.95 : 0.5, f.s.alpha + dt));
    f.porte?.s.setPosition(f.x, y + 9).setAlpha(f.s.alpha);
  }
  private apaiserFantome(f: Fantome) {
    this.fantomes.splice(this.fantomes.indexOf(f), 1);
    this.apaises++;
    ctx.son(auChoix(['flute_1', 'flute_2']), 0.5);
    jouerFx(this, 'scintille', f.x, f.y, { teinte: 'foudre', taille: 56, profondeur: 100003 });
    this.gagner('essence_spectrale', f.e === 'farceur' ? 2 : 1, f.x, f.y);
    if (f.porte) { this.gagner(f.porte.id, Math.round(entier(3, 5) * (this.dons.has('mains') ? 1.5 : 1)), f.x, f.y, 1); f.porte.s.destroy(); }
    this.huile = Math.min(100, this.huile + ENQUETE.goutte);
    this.tweens.add({ targets: f.s, y: f.y - 40, alpha: 0, duration: 700, onComplete: () => f.s.destroy() });
    this.time.delayedCall(2500, () => { if (!this.fini) this.apparaitre(); });
  }

  // ─── Le Grand Esprit ────────────────────────────────────────────────
  private a(p: (typeof POUVOIRS)[number]['id']) { const k = POUVOIRS.findIndex((q) => q.id === p); return this.souvenirs.some((q) => q.pouvoir === k && !q.pris); }
  private appeler() {
    if (this.phase === 'tenir') return;
    if (this.temps < this.rappel) { page.annonce('Il se cache encore. Attends un peu'); return; }
    this.phase = 'tenir'; this.lien = 0.22; this.couleurGrand = 'violet'; this.prochainChange = this.temps + ENQUETE.change; this.prochainSouffle = this.temps + 5;
    this.fx = this.x + Math.cos(this.angle) * 90; this.fy = this.y + Math.sin(this.angle) * 90;
    ctx.son('flute_4', 0.8); this.cameras.main.shake(260, 0.006);
    page.annonce('Le Grand Esprit ! Éclaire-le avec la flamme de sa couleur', 3400);
  }
  private lutter(dt: number) {
    const vif = this.a('vif'), t = this.temps * (vif ? 1.75 : 1), r = 66 + Math.sin(t * 1.7) * 24, a = t * 0.95 + Math.sin(t * 1.9) * 0.9;
    const place = (k: number) => ({ x: this.x + Math.cos(a + k * 2.09) * r, y: this.y + Math.sin(a + k * 2.09) * r * 0.85 });
    const p = place(0), dx = p.x - this.fx, dy = p.y - this.fy, l = Math.hypot(dx, dy) || 1, v = Math.min(vif ? 150 : 92, l * 6);
    this.fx += dx / l * v * dt; this.fy += dy / l * v * dt;
    if (this.temps > this.prochainChange) { this.prochainChange = this.temps + ENQUETE.change * hasard(0.85, 1.25); this.couleurGrand = this.couleurGrand === 'or' ? 'violet' : 'or'; ctx.son('bing_1', 0.6); jouerFx(this, 'anneau', this.fx, this.fy, { teinte: this.couleurGrand === 'or' ? 'lumiere' : 'foudre', taille: 90, profondeur: 100005 }); }
    if (this.a('souffle') && this.temps > this.prochainSouffle) { this.prochainSouffle = this.temps + 6.5; this.noir = 1.3; ctx.son('boo_1', 0.7); this.mot('Fouuuh !', this.fx, this.fy - 34, '#cfe6ff', 13); }
    const vu = this.eclaire(this.fx, this.fy), juste = (this.couleurGrand === 'violet') === this.violet;
    this.lien += (vu && juste ? (this.dons.has('voix') ? 1.25 : 1) / ENQUETE.tenir : vu ? -0.015 : -0.05) * dt;
    const c = this.couleurGrand === 'or' ? 0xffc94a : 0xb06bff;
    this.grand.setPosition(this.fx, this.fy + Math.sin(this.temps * 4) * 4).setAlpha(0.95).setTint(c).setFlipX(this.fx > this.x);
    this.reflets.forEach((s, k) => { const q = place(k + 1); s.setPosition(q.x, q.y + Math.sin(this.temps * 4 + k) * 4).setAlpha(this.a('doubles') ? 0.6 : 0).setTint(c); });
    if (this.lien >= 1) this.liberer();
    else if (this.lien <= 0) { this.congedier(); this.rappel = this.temps + 9; page.annonce('Il t’a échappé. Trouve un souvenir pour l’affaiblir, puis rappelle-le', 3600); }
  }
  private congedier() { this.phase = 'cherche'; this.lien = 0; for (const s of [this.grand, ...this.reflets]) this.tweens.add({ targets: s, alpha: 0, duration: 400 }); }
  private liberer() {
    const force = this.souvenirs.filter((q) => !q.pris).length;
    this.nommes++;
    ctx.son('flute_3', 0.8);
    jouerFx(this, 'nova', this.fx, this.fy, { teinte: 'lumiere', taille: 150, profondeur: 100005 });
    LIEUX[this.lieu].tresor.forEach(([id, n], k) => this.gagner(id, n + force * Math.ceil(n / 2), this.fx, this.fy, k));
    this.gagner('essence_spectrale', 5 + force * 4, this.fx, this.fy, 3);
    this.huile = Math.min(ENQUETE.huile, this.huile + Math.max(14, ENQUETE.rendue - 6 * (this.nommes - 1))); // de moins en moins : une nuit finit toujours
    this.congedier();
    this.mot(force ? `Apaisé avec ${force} pouvoir${force > 1 ? 's' : ''} : trésor grossi !` : 'Il s’endort enfin', this.fx, this.fy - 30, '#fff2c0', 13);
    this.nouvelleAffaire();
  }
  protected quitter() { this.scene.resume(); this.terminer('Tu rentres', 'La forêt garde ses autres secrets.'); }
  private terminer(t: string, x: string) { this.finir(t, x, [['Grands Esprits', String(this.nommes)], ['Fantômes apaisés', String(this.apaises)]], this.apaises + this.nommes * 5); }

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
      const R = this.portee * (0.97 + Math.sin(this.temps * 13) * 0.015);
      c.globalCompositeOperation = 'destination-out';
      for (const [da, f] of [[1.22, 0.45], [1, 0.85]] as const) {
        const g = c.createRadialGradient(x, y, 8, x, y, R * 1.12);
        g.addColorStop(0, `rgba(0,0,0,${f})`); g.addColorStop(0.7, `rgba(0,0,0,${f * 0.85})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.arc(x, y, R * 1.12, this.angle - this.demi * da, this.angle + this.demi * da); c.fill();
      }
      const g = c.createRadialGradient(x, y, 4, x, y, 44);
      g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 44, 0, 7); c.fill();
      c.globalCompositeOperation = 'source-over';
      const t = c.createRadialGradient(x, y, 4, x, y, R), k = this.violet ? '128,30,255' : '255,190,90';
      t.addColorStop(0, `rgba(${k},${this.violet ? 0.74 : 0.24})`); if (this.violet) t.addColorStop(0.75, `rgba(${k},.5)`);
      t.addColorStop(1, `rgba(${k},0)`);
      c.fillStyle = t; c.beginPath(); c.moveTo(x, y); c.arc(x, y, R, this.angle - this.demi, this.angle + this.demi); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    this.toileNuit.refresh();
  }

  private afficher() {
    const o = this.aPortee(), q = this.coffre(), t = nomTouche('a'), tb = nomTouche('b'), tc = nomTouche('c'), tt = (k: string) => (k ? `[${k}] ` : '');
    // Au bout d'une piste, en violet, on rappelle que le coffre se cache de l'autre flamme.
    const bout = this.violet && this.souvenirs.some((s) => !s.pris && Math.hypot(s.x - this.x, s.y - this.y) < 52);
    const juste = (this.couleurGrand === 'violet') === this.violet;
    ctx.ui.invite(this.phase === 'tenir' ? (juste ? 'Garde-le dans ta lumière' : `${tt(tb)}Change de flamme : il est ${this.couleurGrand === 'or' ? 'doré' : 'violet'}`) : q ? `${tt(t)}Ouvrir le souvenir` : bout ? `La piste s’arrête ici. ${tt(tb)}Essaie la flamme dorée` : o ? `${tt(t)}${o.g.nom}` : null);
    const g = this.jauge.clear();
    const arc = (x: number, y: number, k: number, coul: number, r = 17) => g.lineStyle(4, 0x1b1530, 0.8).strokeCircle(x, y, r).lineStyle(3, coul, 1).beginPath().arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).strokePath();
    if (this.phase === 'tenir') arc(this.fx, this.fy, this.lien, juste ? 0x9be86a : 0xff6a5a, 32);
    for (const f of this.fantomes) { if (f.lien > 0.03) arc(f.x, f.y, f.lien, 0xc77dff); else if (f.e === 'farceur' && Math.hypot(f.x - this.x, f.y - this.y) < 170) this.cercler(g, f.x, f.y + 12, 9, 'mal', 0.5); }
    page.jauges([{ nom: 'Huile de la lanterne', v: this.huile / 100, classe: this.huile < 25 ? 'rouge' : 'or' }]);
    page.but(`<span>${this.apaises} apaisé${this.apaises > 1 ? 's' : ''}</span>${this.nommes ? `<span class="multi">${this.nommes} Grand${this.nommes > 1 ? 's' : ''} Esprit${this.nommes > 1 ? 's' : ''}</span>` : ''}`);
    page.bas(`<div class="flammes"><span class="or ${this.violet ? '' : 'ici'}">Dorée : arbres, coffres</span><span class="vi ${this.violet ? 'ici' : ''}">Violette : empreintes, fantômes</span></div><div class="esprit"><b>Grand Esprit</b>${POUVOIRS.map((p, k) => { const perdu = this.souvenirs.some((s) => s.pouvoir === k && s.pris); return `<span class="${perdu ? 'perdu' : ''}"><img src="${urlIcone(don(p.icone))}" alt="">${p.nom}</span>`; }).join('')}<em>${this.phase === 'tenir' ? 'Il est là !' : `${tt(tc)}${entrees.mode === 'tactile' ? 'Appeler' : 'L’appeler'}`}</em></div>`, 'affaire');
  }
}
