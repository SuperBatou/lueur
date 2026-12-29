// Port-Fanal (v1.6), côté Phaser : le sol de la ville, ses bâtiments et leurs enseignes, les décors, les réverbères,
// le Lumen à quai, les passants, et le courrier de Cocotte (des colis à porter contre la montre).
// Le plan vient de src/monde/ville-carte.ts ; les Ateliers ont leur propre fichier (src/monde/ateliers.ts).
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { COURRIER, MOTS_COURRIER } from '../data/ville.ts';
import { ENSEIGNES_VILLE, OBJETS_VILLE, PASSANTS_VILLE, type NomVille } from '../data/ville-planche.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { AUTOTILE_PLEIN, cleAutotile } from './autotile.ts';
import { BULLE, TUILE, bulleFugace, lueurDouce, type Interactif } from './commun.ts';
import type { Carte } from './carte.ts';
import { decorVille } from './decors.ts';
import type { Hote } from './royaumes.ts';
import { SOL, type AdresseVille, type CarteVille } from './ville-carte.ts';

/** Planches d'autotile d'eau : 3 images de 25 colonnes côte à côte (1200 × 400). */
const indexEau = (cle: number, image: number) => Math.floor(cle / 25) * 75 + image * 25 + (cle % 25);
/** Colonnes de la planche des passants (16 px) : 4 par personnage. */
const COLONNES_PASSANTS = PASSANTS_VILLE.length * 4;
/** L'ordre des lignes des planches « Old » de World of Solaria : face, gauche, droite, dos (attente, puis les mêmes en marche). */
const SENS = ['bas', 'gauche', 'droite', 'haut'] as const;

/** Le cadre d'un sprite de la planche de la ville (créé une fois). */
export function cadreVille(scene: Phaser.Scene, nom: NomVille): string {
  const tex = scene.textures.get('ville_objets');
  const cle = `v:${nom}`;
  if (!tex.has(cle)) { const [x, y, l, h] = OBJETS_VILLE[nom]; tex.add(cle, 0, x, y, l, h); }
  return cle;
}

/** Les animations de la ville (passants, tanuki) : une fois par partie. */
export function creerAnimsVille(a: Phaser.Animations.AnimationManager) {
  PASSANTS_VILLE.forEach((_, k) => SENS.forEach((sens, r) => {
    const cadres = (ligne: number) => [0, 1, 2, 3].map((c) => ligne * COLONNES_PASSANTS + k * 4 + c);
    a.create({ key: `passant${k}_repos_${sens}`, frames: a.generateFrameNumbers('ville_passants', { frames: cadres(r) }), frameRate: 4, repeat: -1 });
    a.create({ key: `passant${k}_${sens}`, frames: a.generateFrameNumbers('ville_passants', { frames: cadres(r + 4) }), frameRate: 8, repeat: -1 });
  }));
  const t = PASSANTS_VILLE.length - 1;
  a.create({ key: 'tanuki_repos', frames: a.generateFrameNumbers('ville_passants', { frames: [0, 1, 2, 3].map((c) => t * 4 + c) }), frameRate: 4, repeat: -1 });
  // La marche vers la gauche (ligne 5) : les créatures regardent à gauche, Monde les retourne quand elles vont à droite.
  a.create({ key: 'tanuki_marche', frames: a.generateFrameNumbers('ville_passants', { frames: [0, 1, 2, 3].map((c) => 5 * COLONNES_PASSANTS + t * 4 + c) }), frameRate: 9, repeat: -1 });
}

// ─── Le sol ─────────────────────────────────────────────────────────────
/** Dessine le sol de Port-Fanal et renvoie le calque invisible qui bloque l'eau et la lisière. */
export function dessinerSolVille(scene: Phaser.Scene, carte: Carte): Phaser.Tilemaps.TilemapLayer {
  const v = carte.ville!;
  const { l, h } = carte;
  const MER = 51;
  const sol = (x: number, y: number): number => (x >= 0 && y >= 0 && x < l && y < h ? v.sol[y * l + x] : y >= MER ? SOL.mer : SOL.herbe);
  const est = (s: number) => (x: number, y: number) => sol(x, y) === s;
  // Sous le ponton de planches, l'eau continue : il passe par-dessus.
  const ponton = (x: number, y: number) => x >= v.ponton.x0 && x <= v.ponton.x1 && y >= v.ponton.y0 && y <= v.ponton.y1;
  const mer = (x: number, y: number) => sol(x, y) === SOL.mer || ponton(x, y);

  // Au-delà de la carte : la campagne au nord, à l'est et à l'ouest ; la mer au sud.
  const pleinEau = (image: number) => indexEau(AUTOTILE_PLEIN, image);
  const merLarge = scene.add.tileSprite(-320, MER * TUILE, l * TUILE + 640, (h - MER) * TUILE + 320, 'ville_eau', pleinEau(0)).setOrigin(0).setDepth(-12);
  scene.add.tileSprite(-320, -320, l * TUILE + 640, MER * TUILE + 320, 'ville_herbe', AUTOTILE_PLEIN).setOrigin(0).setDepth(-12);

  const map = scene.make.tilemap({ tileWidth: TUILE, tileHeight: TUILE, width: l, height: h });
  const ts = (nom: string, cle: string) => map.addTilesetImage(nom, cle, TUILE, TUILE, 0, 0)!;
  const tsMer = ts('mer', 'ville_eau'), tsEtang = ts('etang', 'solaria_eau'), tsSol = ts('sol', 'ville_sol');
  const tsHerbe = ts('herbe', 'ville_herbe'), tsTrottoir = ts('trottoir', 'ville_trottoir'), tsAtelier = ts('atelier', 'ville_atelier');
  const tsTerre = ts('terre', 'solaria_chemin');
  const eaux = [0, 1, 2].map((n) => map.createBlankLayer(`mer${n}`, [tsMer, tsEtang])!.setDepth(-11).setVisible(n === 0));
  const base = map.createBlankLayer('bitume', tsSol)!.setDepth(-10);
  const place = map.createBlankLayer('place', tsSol)!.setDepth(-9);
  const terre = map.createBlankLayer('terre', tsTerre)!.setDepth(-8);
  const herbe = map.createBlankLayer('herbe', tsHerbe)!.setDepth(-7);
  const trottoir = map.createBlankLayer('trottoir', tsTrottoir)!.setDepth(-6);
  const atelier = map.createBlankLayer('atelier', tsAtelier)!.setDepth(-5);
  const dessus = map.createBlankLayer('dessus', tsSol)!.setDepth(-4);
  const bord = map.createBlankLayer('bord', tsSol)!;
  // Les tuiles d'un calque à plusieurs planches sont numérotées à la suite : l'étang commence après la mer.
  const decalEtang = tsEtang.firstgid;

  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const s = sol(x, y);
    const k = y * l + x;
    const hasard = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    if (mer(x, y)) eaux.forEach((c, n) => c.putTileAt(indexEau(cleAutotile(mer, x, y), n), x, y));
    else if (s === SOL.etang) eaux.forEach((c, n) => c.putTileAt(decalEtang + indexEau(cleAutotile(est(SOL.etang), x, y), n), x, y));
    if (s !== SOL.mer && s !== SOL.etang && !ponton(x, y)) base.putTileAt(hasard % 7 === 0 ? 1 : 0, x, y);
    if (s === SOL.place) place.putTileAt(hasard % 5 === 0 ? 7 : 6, x, y);
    if (s === SOL.terre) terre.putTileAt(cleAutotile(est(SOL.terre), x, y), x, y);
    // L'étang n'a pas d'herbe par-dessus (ses tuiles portent déjà la rive) : sinon il est invisible, et il bloque quand même.
    if (s === SOL.herbe) herbe.putTileAt(cleAutotile((a, b) => sol(a, b) === SOL.herbe || sol(a, b) === SOL.etang, x, y), x, y);
    if (s === SOL.trottoir) trottoir.putTileAt(cleAutotile(est(SOL.trottoir), x, y), x, y);
    if (s === SOL.atelier) atelier.putTileAt(cleAutotile(est(SOL.atelier), x, y), x, y);
    if (s === SOL.planches) dessus.putTileAt(8, x, y);
    else if (v.marques[k] >= 0) dessus.putTileAt(v.marques[k], x, y);
    if (v.bloque[k]) bord.putTileAt(1, x, y);
  }
  bord.setCollision(1).setVisible(false);

  let image = 0;
  scene.time.addEvent({
    delay: 420, loop: true, callback: () => {
      image = (image + 1) % 3;
      eaux.forEach((c, n) => c.setVisible(n === image));
      merLarge.setFrame(pleinEau(image));
    },
  });
  return bord;
}

// ─── Enseignes ──────────────────────────────────────────────────────────
/** Le mot français d'une enseigne effacée, écrit par-dessus le sprite posé en (x, bas) (milieu, pied, en pixels). */
export function poserEnseigne(scene: Phaser.Scene, nom: NomVille, x: number, bas: number, allume = false) {
  const e = ENSEIGNES_VILLE[nom];
  if (!e) return;
  const [, , l, h] = OBJETS_VILLE[nom];
  const t = scene.add.text(x - l / 2 + e.x, bas - h + e.y, e.mot, {
    fontFamily: '"Pixelify Sans"', fontSize: '8px', color: e.clair ? '#fff6dc' : '#3b2a24', resolution: 8,
  }).setOrigin(0.5).setDepth(bas + 1);
  if (t.width > e.l - 2) t.setScale((e.l - 2) / t.width);
  if (allume) { t.setColor(e.clair ? '#fff2b0' : '#5a2a10'); lueurDouce(scene, t.x, t.y, 0xffd98a, 16, bas + 2); }
  return t;
}

/** L'enseigne d'un sprite de la planche reconnu à son rectangle (chantiers et maisons de la ville). */
export function poserEnseignePx(scene: Phaser.Scene, px: readonly number[], x: number, bas: number, allume = false) {
  const nom = (Object.keys(OBJETS_VILLE) as NomVille[]).find((n) => OBJETS_VILLE[n].every((c, k) => c === px[k]));
  return nom ? poserEnseigne(scene, nom, x, bas, allume) : undefined;
}

// ─── La ville ───────────────────────────────────────────────────────────
export interface RappelsVille {
  /** Le Lumen largue les amarres pour le Bourg. */
  rentrer(): void;
}

/** Ce que la scène appelle à chaque image tant qu'on est en ville. */
export interface VilleVivante {
  maj(temps: number, delta: number): void;
}

export function creerVille(hote: Hote, rappels: RappelsVille): VilleVivante {
  const { scene } = hote;
  const carte = hote.carte;
  const v = carte.ville!;
  const jeu = ctx.jeu;
  const allumee = jeu.etat.bonus.includes('ville_allumee');
  const bloquer = (x: number, y: number, l: number, h: number) => {
    const z = scene.add.zone(x, y, l, h);
    scene.physics.add.existing(z, true);
    hote.bloquants.push(z);
  };

  // Les bâtiments (ni chantiers, ni maisons d'habitants), avec leur enseigne en français.
  for (const b of v.batiments) {
    const [, , l, h] = OBJETS_VILLE[b.nom];
    const x = b.cx * TUILE, y = b.bas * TUILE;
    scene.add.image(x, y, 'ville_objets', cadreVille(scene, b.nom)).setOrigin(0.5, 1).setDepth(y);
    poserEnseigne(scene, b.nom, x, y, allumee);
    const large = b.nom === 'phare' ? 52 : l - 12;
    const hm = b.nom === 'phare' ? 30 : Math.min(40, Math.round(h * 0.38));
    bloquer(x, y - hm / 2 - 2, large, hm);
    if (b.nom === 'phare' && allumee) lueurDouce(scene, x, y - h + 40, 0xfff0b0, 40, y + 1);
  }
  // Les enseignes des maisons d'habitants (la Poste de Cocotte, le Café de Léo).
  for (const m of carte.maisons) if (m.vue.cle === 'ville_objets') poserEnseignePx(scene, m.vue.px, m.x0 * TUILE + m.l * TUILE / 2, (m.y0 + m.h) * TUILE, allumee);

  // Les décors : réverbères (allumés avec la Centrale), bancs, fontaine, caisses, bateaux qui tanguent…
  v.decors.forEach((d, k) => {
    const nom: NomVille = d.lampe && allumee ? 'lampadaire_allume' : d.nom;
    const [, , l] = OBJETS_VILLE[nom];
    const x = d.tx * TUILE + TUILE / 2, y = (d.ty + 1) * TUILE;
    const img = scene.add.image(x, y, 'ville_objets', cadreVille(scene, nom)).setOrigin(0.5, 1).setDepth(y);
    if (d.bloque) bloquer(x, y - 4, Math.max(6, Math.min(l - 4, 44)), 7);
    if (d.flotte) {
      img.setDepth(y - 40);
      scene.tweens.add({ targets: img, y: y + 1.5, angle: { from: -1.5, to: 1.5 }, duration: 1500 + Math.random() * 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    if (d.lampe && allumee) lueurDouce(scene, x, y - 26, 0xffe08a, 22, y + 1);
    // Distributeurs, bancs, fontaine, pompe… : ce qu'on s'attend à pouvoir utiliser (src/monde/decors.ts).
    const it = d.flotte ? null : decorVille(scene, d.nom, img, `ville:${k}`, k, hote.joueur);
    if (it) hote.ajouter(it);
  });

  // Le Lumen à quai, au bout du ponton : il ramène au Bourg, aussi souvent qu'on veut.
  const lx = v.lumen.cx * TUILE, ly = v.lumen.bas * TUILE;
  const lumen = scene.add.image(lx, ly, 'ville_objets', cadreVille(scene, 'lumen')).setOrigin(0.5, 1).setDepth(ly);
  scene.tweens.add({ targets: lumen, y: ly + 1.5, angle: { from: -1, to: 1 }, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  lueurDouce(scene, lx + 10, ly - 30, 0xffe9a8, 14, ly + 1);
  hote.ajouter({
    x: lx, y: (v.ponton.y1 + 1) * TUILE - 2, rayon: 26,
    libelle: () => 'E : Rentrer au Bourg d’Aube avec le Lumen',
    agir: () => rappels.rentrer(),
  });

  // Les passants : ils vont et viennent sur les trottoirs (on les traverse, ils s'écartent).
  const passants = v.passants.map((p) => {
    const [x0, y0] = p.chemin[0];
    const s = scene.add.sprite(x0 * TUILE + 8, y0 * TUILE + 12, 'ville_passants', 0).setOrigin(0.5, 1).play(`passant${p.perso}_repos_bas`);
    return { s, p, etape: 1, sens: 1, pause: Math.random() * 3000 };
  });

  // Le sac postal de Cocotte, devant la Poste.
  const sx = v.sacPostal.tx * TUILE + 8, sy = (v.sacPostal.ty + 1) * TUILE;
  scene.add.image(sx, sy, 'ville_objets', cadreVille(scene, 'caisses')).setOrigin(0.5, 1).setDepth(sy);
  bloquer(sx, sy - 4, 28, 7);
  const courrier = new Courrier(hote, v);
  hote.ajouter({
    x: sx, y: sy + 4, rayon: 22,
    libelle: () => (courrier.enCours() ? 'Une tournée est en cours : livre tes colis !' : `E : Sac postal — une tournée pour Cocotte (${COURRIER.colis} colis contre la montre)`),
    agir: () => { if (!courrier.enCours()) courrier.commencer(); },
  });

  return {
    maj(temps: number, delta: number) {
      for (const a of passants) majPassant(a, delta);
      courrier.maj(temps);
    },
  };
}

/** Un passant avance vers l'étape suivante de son chemin, s'arrête parfois, et repart dans l'autre sens au bout. */
function majPassant(a: { s: Phaser.GameObjects.Sprite; p: CarteVille['passants'][number]; etape: number; sens: number; pause: number }, delta: number) {
  const { s, p } = a;
  if (a.pause > 0) { a.pause -= delta; s.setDepth(s.y); return; }
  const [tx, ty] = p.chemin[a.etape];
  const cx = tx * TUILE + 8, cy = ty * TUILE + 12;
  const dx = cx - s.x, dy = cy - s.y;
  const d = Math.hypot(dx, dy);
  const pas = 22 * delta / 1000;
  if (d <= pas) {
    s.setPosition(cx, cy);
    if (p.boucle) a.etape = (a.etape + 1) % p.chemin.length;
    else {
      if (a.etape + a.sens < 0 || a.etape + a.sens >= p.chemin.length) a.sens = -a.sens;
      a.etape += a.sens;
    }
    if (Math.random() < 0.5) {
      a.pause = 1200 + Math.random() * 3500;
      const sens = s.anims.currentAnim?.key.split('_').pop() ?? 'bas';
      s.play(`passant${p.perso}_repos_${sens}`, true);
    }
  } else {
    s.setPosition(s.x + (dx / d) * pas, s.y + (dy / d) * pas);
    const sens = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'droite' : 'gauche') : dy > 0 ? 'bas' : 'haut';
    s.play(`passant${p.perso}_${sens}`, true);
  }
  s.setDepth(s.y);
}

// ─── Le courrier de Cocotte ─────────────────────────────────────────────
/** Une tournée : COURRIER.colis colis, chacun pour une porte, chacun contre la montre. */
class Courrier {
  private hote: Hote;
  private v: CarteVille;
  private colis: AdresseVille[] = [];
  private k = 0;
  private fin = 0;
  private delai = 0;
  private rapidites: number[] = [];
  private porte: Interactif | null = null;
  private fleche: Phaser.GameObjects.Image | null = null;
  private marque: Phaser.GameObjects.Image | null = null;
  private colisJoueur: Phaser.GameObjects.Image | null = null;

  constructor(hote: Hote, v: CarteVille) {
    this.hote = hote;
    this.v = v;
    hote.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { if (this.enCours()) ctx.ui.bandeau(null); });
  }

  enCours() { return this.colis.length > 0; }

  commencer() {
    const j = this.hote.joueur();
    // Des portes différentes, ni trop près les unes des autres ni de la Poste.
    const melange = [...this.v.adresses].sort(() => Math.random() - 0.5);
    const choix: AdresseVille[] = [];
    let ici = { tx: j.x / TUILE, ty: j.y / TUILE };
    for (const a of melange) {
      if (choix.length >= COURRIER.colis) break;
      if (Math.abs(a.tx - ici.tx) + Math.abs(a.ty - ici.ty) < 10) continue;
      choix.push(a);
      ici = a;
    }
    while (choix.length < COURRIER.colis) choix.push(melange[choix.length]);
    this.colis = choix;
    this.k = -1;
    this.rapidites = [];
    ctx.son('handleCoins', 0.4);
    this.colisJoueur = this.hote.scene.add.image(j.x, j.y - 18, 'icone:papier').setScale(0.4).setDepth(100000);
    this.suivant({ tx: j.x / TUILE, ty: j.y / TUILE });
  }

  private suivant(depuis: { tx: number; ty: number }) {
    this.k++;
    this.nettoyerPorte();
    if (this.k >= this.colis.length) { this.terminer(true); return; }
    const a = this.colis[this.k];
    const distance = Math.abs(a.tx - depuis.tx) + Math.abs(a.ty - depuis.ty);
    this.delai = ctx.jeu.ville.delaiColis(distance);
    this.fin = performance.now() + this.delai * 1000;
    ctx.ui.dialogue('Cocotte', MOTS_COURRIER.depart[Math.floor(Math.random() * MOTS_COURRIER.depart.length)].replace('{adresse}', a.nom));
    const scene = this.hote.scene;
    const x = a.tx * TUILE + 8, y = a.ty * TUILE + 10;
    this.marque = scene.add.image(x, y - 22, 'bulles', BULLE.exclamationRouge).setOrigin(0.5, 1).setDepth(100000);
    scene.tweens.add({ targets: this.marque, y: y - 27, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.fleche = scene.add.image(0, 0, 'bulles', BULLE.exclamationRouge).setDepth(100002).setScale(0.9).setVisible(false);
    this.porte = {
      x, y, rayon: 22,
      libelle: () => `E : Livrer le colis — ${a.nom}`,
      agir: () => {
        const reste = Math.max(0, (this.fin - performance.now()) / 1000);
        this.rapidites.push(reste / this.delai);
        ctx.son('bing_1', 0.5);
        bulleFugace(scene, this.hote.joueur(), BULLE.coeur, -22);
        ctx.ui.message(MOTS_COURRIER.livre[Math.floor(Math.random() * MOTS_COURRIER.livre.length)]);
        this.suivant(a);
      },
    };
    this.hote.ajouter(this.porte);
  }

  private nettoyerPorte() {
    if (this.porte) this.hote.retirer(this.porte);
    this.porte = null;
    this.marque?.destroy(); this.marque = null;
    this.fleche?.destroy(); this.fleche = null;
  }

  private terminer(reussie: boolean) {
    this.nettoyerPorte();
    this.colisJoueur?.destroy(); this.colisJoueur = null;
    ctx.ui.bandeau(null);
    const livres = this.rapidites.length;
    this.colis = [];
    const sous = ctx.jeu.ville.finirTournee(this.rapidites, reussie);
    const gain = sous > 0 ? ` +${sous} ${RESSOURCE.sou.nom.toLowerCase()}${sous > 1 ? 's' : ''}.` : '';
    if (reussie) ctx.ui.dialogue('Cocotte', `Tournée bouclée : ${livres} colis sur ${livres} ! Cot cot !${gain}`);
    else ctx.ui.dialogue('Cocotte', `${MOTS_COURRIER.rate[Math.floor(Math.random() * MOTS_COURRIER.rate.length)]} ${livres} colis livré${livres > 1 ? 's' : ''}.${gain}`);
  }

  maj(_temps: number) {
    if (!this.enCours() || this.k < 0 || this.k >= this.colis.length) return;
    const reste = (this.fin - performance.now()) / 1000;
    const a = this.colis[this.k];
    if (reste <= 0) { ctx.son('boo_1', 0.5); this.terminer(false); return; }
    // Le temps qui reste, en haut de l'écran.
    const sec = Math.ceil(reste);
    ctx.ui.bandeau(`✉ Colis ${this.k + 1}/${this.colis.length} pour ${a.nom} — ${sec} s`);
    const j = this.hote.joueur();
    this.colisJoueur?.setPosition(j.x, j.y - 20);
    // Une flèche au bord de l'écran quand la porte est hors de vue.
    const cam = this.hote.scene.cameras.main;
    const vue = cam.worldView;
    const x = a.tx * TUILE + 8, y = a.ty * TUILE;
    const f = this.fleche;
    if (!f) return;
    if (vue.contains(x, y)) { f.setVisible(false); return; }
    const cx = vue.centerX, cy = vue.centerY;
    const ang = Math.atan2(y - cy, x - cx);
    const rx = vue.width / 2 - 12, ry = vue.height / 2 - 12;
    const k = Math.min(rx / Math.max(0.001, Math.abs(Math.cos(ang))), ry / Math.max(0.001, Math.abs(Math.sin(ang))));
    f.setVisible(true).setPosition(cx + Math.cos(ang) * k, cy + Math.sin(ang) * k).setAlpha(reste < 5 && Math.floor(reste * 4) % 2 ? 0.4 : 1);
  }
}
