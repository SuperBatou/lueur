// Les mécaniques propres à la Toundra Givrée (lac gelé, braseros, pêche sous la glace)
// et au Rivage Englouti (sol de sable World of Solaria, marée, estran, ponton de pêche en mer).
// Appelé par Monde.create ; la glissade sur la glace est dans Monde.update.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { BRASERO, MOTS_GIVRE } from '../data/givre.ts';
import { MOTS_RIVAGE, niveauMaree } from '../data/rivage.ts';
import { EAUX, type EauId } from '../data/peche.ts';
import { RESSOURCE } from '../data/ressources.ts';
import type { Carte } from './carte.ts';
import { cleAutotile } from './autotile.ts';
import { TUILE, lueurDouce, type Interactif } from './commun.ts';

/** Ce que la scène du monde prête aux mécaniques des royaumes. */
export interface Hote {
  scene: Phaser.Scene;
  carte: Carte;
  bloquants: Phaser.GameObjects.Zone[];
  ajouter(it: Interactif): void;
  joueur(): Phaser.Physics.Arcade.Sprite;
  /** Gisements posés sur l'estran (Rivage) : on les cache à marée haute. */
  estran(): { sprite: Phaser.GameObjects.Image; it?: Interactif; alpha: () => number }[];
  occupe(): boolean;
  setOccupe(v: boolean): void;
}

/** Planches de l'autotile d'eau Solaria : 3 images de 25 colonnes côte à côte (1200 × 400). */
const indexEau = (cle: number, image: number) => Math.floor(cle / 25) * 75 + image * 25 + (cle % 25);

/** Aller pêcher dans une eau (le retour se fait à la même place). */
export async function allerPecher(h: Hote, eau: EauId) {
  const jeu = ctx.jeu;
  if (h.occupe()) return;
  if (!jeu.peutPecher(eau)) {
    ctx.ui.dialogue(EAUX[eau].pecheur.nom, eau === 'glace'
      ? 'Il te faut une canne à pêche pour le trou dans la glace. L’Établi du Foyer sait en faire une.'
      : 'Sans canne, moussaillon, tu ne remonteras que des regrets ! L’Établi du Foyer sait en faire une.');
    return;
  }
  h.setOccupe(true);
  const j = h.joueur();
  jeu.memoriserPosition(j.x, j.y);
  ctx.son('blup_1', 0.7);
  await ctx.ui.fondu();
  h.scene.scene.start('Peche', { eau });
}

// ─── Toundra Givrée ────────────────────────────────────────────────────
/** La glace du lac, sous la neige qui la borde (les tuiles « à plat » laissent voir la glace dans leurs coins). */
export function dessinerLac(scene: Phaser.Scene, carte: Carte) {
  const { l, h, glace } = carte;
  if (!glace) return;
  const map = scene.make.tilemap({ tileWidth: TUILE, tileHeight: TUILE, width: l, height: h });
  const ts = map.addTilesetImage('glace', 'toundra_glace', TUILE, TUILE, 0, 0)!;
  // La glace Sprout est vert d'eau : une teinte bleutée la rend plus froide.
  const couche = map.createBlankLayer('glace', ts)!.setDepth(-6).setTint(0xd2e9ff);
  const pres = (x: number, y: number) => {
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const nx = x + ox, ny = y + oy;
      if (nx >= 0 && ny >= 0 && nx < l && ny < h && glace[ny * l + nx]) return true;
    }
    return false;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    if (!pres(x, y)) continue;
    const v = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    couche.putTileAt(v % 8, x, y);
  }
}

/** Trou de pêche, braseros, glissade annoncée : tout ce qui se pose avant le joueur. */
export function creerToundra(h: Hote) {
  const { scene, carte } = h;
  const jeu = ctx.jeu;
  // Le trou dans la glace, au milieu du lac.
  if (carte.lac) {
    const x = carte.lac.trou.tx * TUILE + 8, y = carte.lac.trou.ty * TUILE + 8;
    const trou = scene.add.image(x, y, 'toundra_glace', 9).setScale(1.6).setDepth(-4);
    scene.tweens.add({ targets: trou, scaleX: 1.65, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const z = scene.add.zone(x, y, 18, 12);
    scene.physics.add.existing(z, true);
    h.bloquants.push(z);
    h.ajouter({
      x, y, rayon: 24,
      libelle: () => `E : pêcher sous la glace · R : carnet de ${EAUX.glace.pecheur.nom}`,
      agir: () => { void allerPecher(h, 'glace'); },
      ranger: () => ctx.ui.ouvrirPecheur('glace'),
    });
  }
  // Les braseros.
  (carte.braseros ?? []).forEach((b, n) => creerBrasero(h, n, b.tx, b.ty));
  if (!jeu.etat.royaumesVisites.includes('givre') || jeu.braserosAllumes() === 0) {
    scene.time.delayedCall(1600, () => ctx.ui.message(MOTS_GIVRE.glace));
  }
}

function creerBrasero(h: Hote, n: number, tx: number, ty: number) {
  const { scene } = h;
  const jeu = ctx.jeu;
  const x = tx * TUILE + 8, y = (ty + 1) * TUILE;
  // Un cercle de cendres, des bûches croisées ; une flamme et une lueur quand il brûle.
  // Cadre 3 : bûches grises et froides ; cadre 10 : bûches neuves sous la flamme.
  const buches = scene.add.image(x, y + 1, 'toundra_feu_camp', 3).setOrigin(0.5, 1).setDepth(y);
  let flamme: Phaser.GameObjects.Sprite | null = null;
  const allumer = (anime: boolean) => {
    buches.setFrame(10);
    flamme = scene.add.sprite(x, y - 6, 'feu', 0).setOrigin(0.5, 1).setDepth(y + 1).play('feu');
    lueurDouce(scene, x, y - 8, 0xffb35c, BRASERO.rayon / 2, y + 2);
    scene.add.particles(x, y - 12, 'icone:eclat', {
      lifespan: 1400, frequency: 380, speedY: { min: -22, max: -12 }, speedX: { min: -6, max: 6 },
      scale: { start: 0.09, end: 0.02 }, alpha: { start: 0.8, end: 0 }, tint: 0xffb35c,
    }).setDepth(y + 2);
    if (anime) {
      flamme.setScale(0.2);
      scene.tweens.add({ targets: flamme, scale: 1, duration: 500, ease: 'Back.easeOut' });
    }
  };
  if (jeu.braseroAllume(n)) allumer(false);
  const z = scene.add.zone(x, y - 4, 14, 8);
  scene.physics.add.existing(z, true);
  h.bloquants.push(z);
  const cout = Object.entries(BRASERO.cout).map(([id, q]) => `${q} ${RESSOURCE[id].nom.toLowerCase()}`).join(', ');
  h.ajouter({
    x, y: y - 4, rayon: 22,
    libelle: () => jeu.braseroAllume(n)
      ? `Brasero rallumé (${jeu.braserosAllumes()} / ${BRASERO.nombre})`
      : `E : rallumer le brasero (${cout})`,
    agir: () => {
      if (jeu.braseroAllume(n)) { ctx.ui.message('Une bonne chaleur te réchauffe les pattes.'); return; }
      const r = jeu.allumerBrasero(n);
      if (!r.ok) { ctx.ui.message(r.raison!); return; }
      ctx.son('flute_3', 0.7);
      allumer(true);
      const nb = jeu.braserosAllumes();
      if (r.tous) scene.time.delayedCall(700, () => ctx.ui.dialogue('Mira', MOTS_GIVRE.tous));
      else if (nb === 1) scene.time.delayedCall(700, () => ctx.ui.dialogue('Mira', MOTS_GIVRE.premier));
      else ctx.ui.message(`Brasero rallumé : ${nb} / ${BRASERO.nombre}.`);
    },
  });
  void flamme;
}

/** La neige de la Toundra tombe… vers le ciel. */
export function neigeALEnvers(scene: Phaser.Scene, largeur: number, hauteur: number, teinte: string) {
  scene.add.particles(0, 0, 'toundra_flocons', {
    frame: [0, 1, 2],
    emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, largeur, hauteur) } as Phaser.Types.GameObjects.Particles.EmitZoneData,
    lifespan: 8000, frequency: 45, quantity: 1,
    speedX: { min: -7, max: 7 }, speedY: { min: -14, max: -5 },
    scale: { min: 0.35, max: 0.7 },
    alpha: { onEmit: () => 0, onUpdate: (_p: Phaser.GameObjects.Particles.Particle, _k: string, v: number) => Math.sin(v * Math.PI) * 0.85 },
    rotate: { min: 0, max: 360 },
    tint: Phaser.Display.Color.HexStringToColor(teinte).color,
  }).setDepth(90001);
}

// ─── Rivage Englouti ───────────────────────────────────────────────────
export interface SolRivage {
  bord: Phaser.Tilemaps.TilemapLayer;
  /** Collision de l'estran, active à marée haute. */
  bordEstran: Phaser.Tilemaps.TilemapLayer;
  /** L'eau de la marée haute, posée sur l'estran (3 images animées). */
  maree: Phaser.Tilemaps.TilemapLayer[];
}

/** Sable sec, sable mouillé de l'estran, eau animée à rive de sable, et la mer de la marée haute par-dessus. */
export function dessinerSolRivage(scene: Phaser.Scene, carte: Carte): SolRivage {
  const { l, h, terre } = carte;
  const estran = carte.estran ?? new Uint8Array(l * h);
  const dans = (x: number, y: number) => x >= 0 && y >= 0 && x < l && y < h;
  const estTerre = (x: number, y: number) => dans(x, y) && terre[y * l + x] === 1;
  const estEstran = (x: number, y: number) => dans(x, y) && estran[y * l + x] === 1;
  const ponton = new Set((carte.pontonMer ?? []).map((c) => c.ty * l + c.tx));
  // À marée basse, la mer commence au bord de l'estran ; à marée haute, au bord du sable sec.
  const eauBasse = (x: number, y: number) => !estTerre(x, y) && !estEstran(x, y);
  const eauHaute = (x: number, y: number) => !estTerre(x, y);
  const mouille = (x: number, y: number) => !estTerre(x, y);

  const large = scene.add.tileSprite(-320, -320, l * TUILE + 640, h * TUILE + 640, 'solaria_eau_large', 0).setOrigin(0).setDepth(-12);
  const map = scene.make.tilemap({ tileWidth: TUILE, tileHeight: TUILE, width: l, height: h });
  const tsEau = map.addTilesetImage('eau', 'solaria_eau_sable', TUILE, TUILE, 0, 0)!;
  const tsSable = map.addTilesetImage('sable', 'solaria_sable', TUILE, TUILE, 0, 0)!;
  const tsMouille = map.addTilesetImage('mouille', 'solaria_sable_mouille', TUILE, TUILE, 0, 0)!;
  const eaux = [0, 1, 2].map((n) => map.createBlankLayer(`eau${n}`, tsEau)!.setDepth(-11).setVisible(n === 0));
  const sable = map.createBlankLayer('sable', tsSable)!.setDepth(-9);
  const sableMouille = map.createBlankLayer('mouille', tsMouille)!.setDepth(-8);
  const maree = [0, 1, 2].map((n) => map.createBlankLayer(`maree${n}`, tsEau)!.setDepth(-7).setVisible(n === 0));
  const bord = map.createBlankLayer('bord', tsEau)!;
  const bordEstran = map.createBlankLayer('bordEstran', tsEau)!;

  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const k = y * l + x;
    const v = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    if (estTerre(x, y) || estEstran(x, y)) sable.putTileAt(v % 4, x, y);
    if (estEstran(x, y)) sableMouille.putTileAt(cleAutotile(mouille, x, y), x, y);
    if (eauBasse(x, y)) {
      const cle = cleAutotile(eauBasse, x, y);
      eaux.forEach((c, n) => c.putTileAt(indexEau(cle, n), x, y));
      if (!ponton.has(k)) bord.putTileAt(12, x, y);
    }
    // La mer haute couvre l'estran et le liseré de rive qui l'entoure à marée basse.
    let pres = estEstran(x, y);
    if (!pres && eauHaute(x, y)) for (let oy = -1; oy <= 1 && !pres; oy++) for (let ox = -1; ox <= 1; ox++) if (estEstran(x + ox, y + oy)) { pres = true; break; }
    if (pres && eauHaute(x, y)) {
      const cle = cleAutotile(eauHaute, x, y);
      maree.forEach((c, n) => c.putTileAt(indexEau(cle, n), x, y));
    }
    if (estEstran(x, y)) bordEstran.putTileAt(12, x, y);
  }
  bord.setCollision(12).setVisible(false);
  bordEstran.setCollision(12).setVisible(false);

  let image = 0;
  scene.time.addEvent({
    delay: 420, loop: true, callback: () => {
      image = (image + 1) % 3;
      eaux.forEach((c, n) => c.setVisible(n === image));
      maree.forEach((c, n) => c.setVisible(n === image));
      large.setFrame(image);
    },
  });
  return { bord, bordEstran, maree };
}

/** Le ponton de pêche en mer (planches), et les bancs de poissons qui nagent autour de l'île. */
export function creerRivage(h: Hote, poserPlanche: (x: number, y: number) => void) {
  const { scene, carte } = h;
  const cases = carte.pontonMer ?? [];
  for (const c of cases) {
    const x = c.tx * TUILE + 8, y = c.ty * TUILE + 8;
    poserPlanche(x, y);
    scene.add.rectangle(x - 6, y + 8, 2, 5, 0x5a4330).setDepth(-3.5);
    scene.add.rectangle(x + 6, y + 8, 2, 5, 0x5a4330).setDepth(-3.5);
  }
  const bout = cases[cases.length - 1];
  if (bout) {
    const x = bout.tx * TUILE + 8, y = bout.ty * TUILE + 8;
    // Un bout de ponton qu'on ne dépasse pas.
    const z = scene.add.zone(x, y + 10, 16, 4);
    scene.physics.add.existing(z, true);
    h.bloquants.push(z);
    h.ajouter({
      x, y: y + 4, rayon: 18,
      libelle: () => `E : pêcher en mer · R : carnet du ${EAUX.mer.pecheur.nom}`,
      agir: () => { void allerPecher(h, 'mer'); },
      ranger: () => ctx.ui.ouvrirPecheur('mer'),
    });
  }
  // Des bancs de poissons dans l'eau claire, autour de l'île.
  const { l, terre } = carte;
  const estran = carte.estran;
  const eaux: [number, number][] = [];
  for (let k = 0; k < terre.length; k++) {
    const x = k % l, y = Math.floor(k / l);
    if (terre[k] || estran?.[k] || x < 2 || y < 2 || x >= l - 2 || y >= carte.h - 2) continue;
    let pres = false;
    for (let oy = -4; oy <= 4 && !pres; oy++) for (let ox = -4; ox <= 4; ox++) if (terre[(y + oy) * l + x + ox]) { pres = true; break; }
    if (pres) eaux.push([x, y]);
  }
  for (let n = 0; n < 9 && eaux.length; n++) {
    const [x, y] = eaux[Math.floor(Math.random() * eaux.length)];
    const cle = n % 3 ? 'ocean_petits' : 'ocean_moyens';
    const s = scene.add.sprite(x * TUILE, y * TUILE, cle, 0).setDepth(-6.5).setAlpha(0.55).play(`${cle}_nage`);
    s.anims.setProgress(Math.random());
    const aller = () => {
      if (!s.active) return;
      const dx = (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 30);
      s.setFlipX(dx < 0);
      scene.tweens.add({ targets: s, x: s.x + dx, y: s.y + (Math.random() - 0.5) * 12, duration: 2600 + Math.random() * 2000, ease: 'Sine.easeInOut', onComplete: aller });
    };
    aller();
  }
}

/** La marée : la mer recouvre l'estran puis se retire, au rythme de l'horloge. */
export function gererMaree(h: Hote, sol: SolRivage) {
  const { scene, carte } = h;
  const joueur = h.joueur();
  const collision = scene.physics.add.collider(joueur, sol.bordEstran);
  let phase: string | null = null;
  const rayons = new Map<Interactif, number>();
  const maj = (premiere = false) => {
    const m = niveauMaree(Date.now(), ctx.jeu.bonusRelique('maree'));
    for (const c of sol.maree) c.setAlpha(m.niveau);
    for (const o of h.estran()) {
      o.sprite.setAlpha(Math.max(0, 1 - m.niveau * 1.4) * o.alpha());
      if (o.it) {
        if (!rayons.has(o.it)) rayons.set(o.it, o.it.rayon);
        o.it.rayon = m.niveau > 0.3 ? 0 : rayons.get(o.it)!;
      }
    }
    const haute = m.niveau >= 0.5;
    if (haute && !collision.active) ramenerSurLaPlage(h);
    collision.active = haute;
    const minutes = Math.max(1, Math.round(m.reste / 60000));
    ctx.ui.bandeau(m.phase === 'basse' ? `Marée basse · la mer remonte dans ${minutes} min`
      : m.phase === 'haute' ? `Marée haute · l’estran se découvre dans ${minutes} min`
      : m.phase === 'montee' ? 'La marée monte…' : 'La marée descend…');
    if (!premiere && m.phase !== phase) {
      if (m.phase === 'descente') ctx.ui.message(MOTS_RIVAGE.descend);
      if (m.phase === 'montee') ctx.ui.message(MOTS_RIVAGE.monte);
    }
    phase = m.phase;
  };
  maj(true);
  scene.time.addEvent({ delay: 400, loop: true, callback: () => maj() });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => ctx.ui.bandeau(null));
  void carte;
}

/** Si la mer recouvre la case du joueur, il regagne doucement le sable sec le plus proche. */
function ramenerSurLaPlage(h: Hote) {
  const { carte } = h;
  const j = h.joueur();
  const { l, terre } = carte;
  const tx = Math.floor(j.x / TUILE), ty = Math.floor((j.y + 3) / TUILE);
  if (!carte.estran?.[ty * l + tx]) return;
  let meilleur: [number, number] | null = null, dMin = Infinity;
  for (let y = ty - 8; y <= ty + 8; y++) for (let x = tx - 8; x <= tx + 8; x++) {
    if (x < 0 || y < 0 || x >= l || y >= carte.h || !terre[y * l + x]) continue;
    const d = Math.hypot(x - tx, y - ty);
    if (d < dMin) { dMin = d; meilleur = [x, y]; }
  }
  if (!meilleur) return;
  const [bx, by] = meilleur;
  h.setOccupe(true);
  h.scene.tweens.add({
    targets: j, x: bx * TUILE + 8, y: by * TUILE + 6, duration: 700, ease: 'Sine.easeInOut',
    onComplete: () => { h.setOccupe(false); ctx.ui.message(MOTS_RIVAGE.ramene); },
  });
}
