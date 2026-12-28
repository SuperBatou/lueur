// Les secrets (v1.7), côté Phaser : les cachettes des royaumes, ce que font les récompenses posées, et les compagnes.
// Les règles sont dans src/jeu/secrets.ts, les places dans src/monde/cachettes.ts, les textes dans src/data/secrets.ts.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { COULEURS_LANTERNE, HABITS_BONHOMME, VEILLEUSES } from '../data/secrets.ts';
import { RESSOURCE } from '../data/ressources.ts';
import type { RoyaumeId } from '../data/types.ts';
import { aleatoire, hacher } from '../jeu/outils.ts';
import type { MeublePose } from '../jeu/etat.ts';
import { BULLE, TUILE, bulleFugace, envolerIcone, jouerMusique, lueurDouce, type Interactif } from './commun.ts';
import { cachettes, murCreux } from './cachettes.ts';
import type { PlanGaleries } from './plan-galeries.ts';
import type { Hote } from './royaumes.ts';

/** Cases de 32 px de public/assets/secrets/decor.png (tools/secrets.py), posées en bas au milieu. */
const DECOR = { bonhomme: 0, bouteille: 1, croix: 2, champignon: 3, champignonAllume: 4, mur: 5, trou: 6, porte: 7, porteOuverte: 8, vasque: 9, etoile: 10 } as const;
const ARC_EN_CIEL = [0xff7a7a, 0xffb35c, 0xffe06a, 0x7fe08a, 0x6fc8ff, 0xb79cff, 0xff9fe0];

/** Appelle `f` à chaque image jusqu'à la fin de la scène (ou l'arrêt renvoyé). */
function chaqueImage(scene: Phaser.Scene, f: (temps: number, delta: number) => void) {
  const arreter = () => { scene.events.off(Phaser.Scenes.Events.UPDATE, f); };
  scene.events.on(Phaser.Scenes.Events.UPDATE, f);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, arreter);
  return arreter;
}

/** Une gerbe d'étincelles, une seule fois. */
export function gerbe(scene: Phaser.Scene, x: number, y: number, teintes: number[] = [0xffe9a8, 0xffffff, 0xffc4e4], n = 26, force = 70) {
  const p = scene.add.particles(x, y, 'icone:eclat', {
    lifespan: { min: 500, max: 1100 }, speed: { min: force * 0.3, max: force }, scale: { start: 0.24, end: 0 }, alpha: { start: 1, end: 0 },
    gravityY: 30, tint: teintes, blendMode: Phaser.BlendModes.ADD, emitting: false,
  }).setDepth(100002);
  p.explode(n);
  scene.time.delayedCall(1300, () => p.destroy());
}

/** Chaque découverte fait jaillir des étincelles autour du joueur. */
export function celebrerSecrets(scene: Phaser.Scene, joueur: () => { x: number; y: number }) {
  const arreter = ctx.jeu.bus.on('secret', () => { gerbe(scene, joueur().x, joueur().y - 8); bulleFugace(scene, joueur(), BULLE.etoiles, -22); });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, arreter);
}

const centreMeuble = (m: MeublePose) => ({ x: m.tx * TUILE + 8, y: m.ty * TUILE });
/** Les pièces d'un montage réuni étincellent toutes ensemble. */
export function animerMontage(scene: Phaser.Scene, pieces: MeublePose[]) {
  for (const m of pieces) { const c = centreMeuble(m); gerbe(scene, c.x, c.y, ARC_EN_CIEL, 18, 55); }
}
/** Un montage commencé : l'air frémit autour du meuble qu'on vient de poser. */
export function fremir(scene: Phaser.Scene, m: MeublePose) {
  const c = centreMeuble(m);
  gerbe(scene, c.x, c.y, [0xc79bff, 0xffffff], 9, 26);
  ctx.son('flute_2', 0.35);
  ctx.ui.message('L’air frémit autour de ces deux objets… Il manque quelque chose à côté.');
}

// ─── Le Bourg : le puits et les poules ─────────────────────────────────
const REPONSES_PUITS = [
  'L’eau du puits est fraîche et claire. Le Bourg revit.', '« … revit. » Tiens, il y a de l’écho.', '« Tiens, il y a de l’écho », dit l’écho.',
  '« Tu n’as rien d’autre à faire ? » demande l’écho.', '« Bon. J’ai compris. »', '« Encore UN seau et je sors. »',
];
let seaux = 0, dernierSeau = 0;
export function puiser(scene: Phaser.Scene, puits: Phaser.GameObjects.Image) {
  const maintenant = Date.now();
  seaux = maintenant - dernierSeau > 20000 ? 1 : seaux + 1;
  dernierSeau = maintenant;
  ctx.son('blup_2', 0.6);
  const connu = ctx.jeu.secrets.trouve('echo');
  if (!connu && seaux >= 7) { gerbe(scene, puits.x, puits.y - 16, [0x9ff0ff, 0xffffff]); ctx.jeu.secrets.trouver('echo'); return; }
  bulleFugace(scene, puits, connu || seaux < 2 ? BULLE.coeur : BULLE.points, -puits.height - 2);
  // Le puits de la place désaltère, comme ceux qu'on pose.
  const gorgee = ctx.jeu.decors.boirePuits();
  ctx.ui.message(gorgee.ok ? gorgee.message : REPONSES_PUITS[connu ? 0 : seaux - 1]);
}

export function caresser(scene: Phaser.Scene, bete: Phaser.GameObjects.Sprite, espece: string) {
  bulleFugace(scene, bete, BULLE.coeur, -16);
  ctx.son('blup_1', 0.4);
  if (!espece.startsWith('poule') || ctx.jeu.secrets.trouve('nid')) return;
  const n = (bete.getData('caresses') ?? 0) + 1;
  bete.setData('caresses', n);
  if (n === 3) ctx.ui.message('La poule te regarde avec intérêt.');
  if (n === 5) ctx.ui.message('La poule glousse. Elle n’est pas loin de t’adopter.');
  if (n >= 7) { gerbe(scene, bete.x, bete.y - 6); ctx.jeu.secrets.trouver('nid'); }
}

// ─── Les récompenses posées ────────────────────────────────────────────
/** Ce qu'un meuble secret ajoute à son image (le héros sur son socle, la lumière de la lanterne, le chat qui respire). */
export function parerMeuble(scene: Phaser.Scene, m: MeublePose, img: Phaser.GameObjects.Image, x: number, y: number): Phaser.GameObjects.GameObject[] {
  if (m.id === 'statue_doree') {
    const cadre = scene.anims.get('repos_bas')?.frames[0];
    if (!cadre) return [];
    // Les pieds du héros (34 px sous le haut de sa case de 48) se posent sur le socle.
    return [scene.add.image(x, y - 14, cadre.textureKey, cadre.textureFrame).setOrigin(0.5, 34 / 48).setDepth(y + 0.5).setTint(0xffd34d)];
  }
  if (m.id === 'lanterne_cameleon') {
    const halo = lueurDouce(scene, x, y - 12, COULEURS_LANTERNE[ctx.jeu.secrets.marque('lanterne')], 26, y + 1);
    img.setData('halo', halo);
    return [halo];
  }
  if (m.id === 'chat_braise') scene.tweens.add({ targets: img, scaleY: 1.06, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return [];
}

/** Touche E sur une récompense posée. */
export function agirMeubleSecret(scene: Phaser.Scene, id: string, img: Phaser.GameObjects.Image, joueur: Phaser.GameObjects.Sprite) {
  const r = ctx.jeu.secrets.utiliser(id);
  if (r.message) ctx.ui.message(r.message);
  if (!r.ok) { ctx.son('boo_1', 0.35); return; }
  const x = img.x, y = img.y;
  if (r.gain) envolerIcone(scene, r.gain.id, x, y - 18, 0, r.gain.n);
  switch (id) {
    case 'horloge_13':
      for (let k = 0; k < 13; k++) scene.time.delayedCall(k * 130, () => ctx.son('metalClick', 0.5));
      scene.cameras.main.flash(500, 180, 156, 255);
      gerbe(scene, x, y - 24, [0xb49cff, 0xffffff], 30, 90);
      break;
    case 'banniere_arc': feuDArtifice(scene, x, y - 60); break;
    case 'boule_facettes': bal(scene, img, joueur); break;
    case 'lanterne_cameleon': {
      const c = COULEURS_LANTERNE[ctx.jeu.secrets.marque('lanterne')];
      (img.getData('halo') as Phaser.GameObjects.Image | undefined)?.setTint(c);
      gerbe(scene, x, y - 12, [c], 10, 30);
      ctx.son('bip_1', 0.4);
      break;
    }
    case 'boite_musique': jouerMusique(scene, ctx.jeu.secrets.air()!); bulleFugace(scene, img, BULLE.coeur, -26); break;
    case 'chat_braise': bulleFugace(scene, img, BULLE.coeur, -img.height / 2 + 2); ctx.son('squick_1', 0.35); break;
    case 'puits_souhaits': gerbe(scene, x, y - 14, [0x9ff0ff, 0xffffff]); ctx.son('blup_2', 0.6); break;
    default: bulleFugace(scene, img, BULLE.coeur, -30); ctx.son('blup_1', 0.5);
  }
}

function feuDArtifice(scene: Phaser.Scene, x: number, y: number) {
  for (let k = 0; k < 9; k++) scene.time.delayedCall(k * 260, () => {
    const c = ARC_EN_CIEL[k % ARC_EN_CIEL.length];
    gerbe(scene, x + (Math.random() - 0.5) * 130, y + (Math.random() - 0.5) * 60, [c, 0xffffff], 34, 95);
    ctx.son('metalLatch', 0.3);
  });
}

/** Le bal : des taches de couleur tournent autour de la boule pendant vingt secondes, et le héros se dandine. */
function bal(scene: Phaser.Scene, boule: Phaser.GameObjects.Image, joueur: Phaser.GameObjects.Sprite) {
  const taches = boule.getData('bal') as Phaser.GameObjects.Image[] | undefined;
  if (taches) return;
  const lumieres = Array.from({ length: 16 }, (_, k) => lueurDouce(scene, boule.x, boule.y, ARC_EN_CIEL[k % ARC_EN_CIEL.length], 15, 100000).setAlpha(0.6));
  boule.setData('bal', lumieres);
  ctx.son('flute_1', 0.6);
  const danse = scene.tweens.add({ targets: joueur, angle: { from: -9, to: 9 }, duration: 230, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const debut = scene.time.now;
  const cx = boule.x, cy = boule.y;
  const fin = () => {
    arreter();
    danse.remove();
    joueur.setAngle(0);
    lumieres.forEach((l) => l.destroy());
    if (boule.active) boule.setData('bal', undefined);
  };
  const arreter = chaqueImage(scene, () => {
    const t = (scene.time.now - debut) / 1000;
    if (t > 20 || !boule.active) { fin(); return; }
    lumieres.forEach((l, k) => {
      const a = t * (k % 2 ? 0.9 : -0.7) + (k * Math.PI) / 8, r = 34 + (k % 4) * 22 + Math.sin(t * 2 + k) * 8;
      l.setPosition(cx + Math.cos(a) * r, cy - 6 + Math.sin(a) * r * 0.62);
    });
  });
}

// ─── Les compagnes : Bizz et l'étoile timide ───────────────────────────
export function creerCompagnes(scene: Phaser.Scene, joueur: () => { x: number; y: number }) {
  let suite: { s: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image; dx: number; dy: number; phase: number }[] = [];
  const refaire = () => {
    suite.forEach((c) => c.s.destroy());
    suite = [];
    const j = joueur();
    if (ctx.jeu.secrets.compagneActive('bizz')) suite.push({ s: scene.add.sprite(j.x, j.y, 'abeille').play('abeille'), dx: 15, dy: -15, phase: 0 });
    if (ctx.jeu.secrets.compagneActive('etoile')) suite.push({ s: scene.add.image(j.x, j.y, 'secrets_decor', DECOR.etoile).setOrigin(0.5, 0.75).setScale(0.65), dx: -14, dy: -19, phase: 2 });
  };
  refaire();
  const arreter = ctx.jeu.bus.on('compagnes', refaire);
  const arreterSecret = ctx.jeu.bus.on('secret', refaire);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { arreter(); arreterSecret(); suite = []; });
  chaqueImage(scene, (temps, delta) => {
    const j = joueur();
    for (const c of suite) {
      const x = j.x + c.dx + Math.cos(temps / 700 + c.phase) * 5, y = j.y + c.dy + Math.sin(temps / 430 + c.phase) * 3;
      const loin = Math.hypot(x - c.s.x, y - c.s.y) > 120;
      const k = loin ? 1 : Math.min(1, (delta / 1000) * 4);
      if (Math.abs(x - c.s.x) > 2) c.s.setFlipX(x > c.s.x);
      c.s.setPosition(c.s.x + (x - c.s.x) * k, c.s.y + (y - c.s.y) * k).setDepth(j.y + 40);
    }
  });
}

// ─── Les cachettes des royaumes (vue de dessus) ────────────────────────
export function creerCachettes(h: Hote, royaume: RoyaumeId) {
  const c = cachettes(h.carte, royaume, ctx.jeu.etat.graine);
  const milieu = (k: { tx: number; ty: number }) => ({ x: k.tx * TUILE + 8, y: (k.ty + 1) * TUILE });
  if (c.ronde) { const p = milieu(c.ronde); creerRonde(h, p.x, p.y - 8); }
  if (c.veilleuses) { const p = milieu(c.veilleuses); creerVeilleuses(h, p.x, p.y); }
  if (c.bonhomme) { const p = milieu(c.bonhomme); creerBonhomme(h, p.x, p.y); }
  if (c.bouteille && c.croix) creerTresor(h, milieu(c.bouteille), milieu(c.croix));
  if (c.etoile && !ctx.jeu.secrets.trouve('etoile')) { const p = milieu(c.etoile); creerEtoile(h, p.x, p.y - 8); }
  if (c.porte) creerPorte(h, c.porte.x, c.porte.y);
}

const poserDecor = (scene: Phaser.Scene, x: number, y: number, cadre: number) => scene.add.image(x, y, 'secrets_decor', cadre).setOrigin(0.5, 1).setDepth(y);
function bloquer(h: Hote, x: number, y: number, l: number, haut: number) {
  const z = h.scene.add.zone(x, y, l, haut);
  h.scene.physics.add.existing(z, true);
  h.bloquants.push(z);
}
const immobile = (j: Phaser.Physics.Arcade.Sprite) => (j.body as Phaser.Physics.Arcade.Body).velocity.length() < 3;

/** Cerisiers : huit champignons en cercle ; rester immobile au milieu les allume un à un. */
function creerRonde(h: Hote, x: number, y: number) {
  const { scene } = h;
  const jeu = ctx.jeu;
  const ronde = Array.from({ length: 8 }, (_, k) => {
    const a = (k * Math.PI) / 4 - Math.PI / 2;
    return poserDecor(scene, x + Math.cos(a) * 28, y + 5 + Math.sin(a) * 23, DECOR.champignon);
  });
  let allumes = 0, tenu = 0;
  const allumer = (n: number) => { ronde.forEach((s, k) => s.setFrame(k < n ? DECOR.champignonAllume : DECOR.champignon)); allumes = n; };
  if (jeu.secrets.trouve('ronde')) { allumer(8); lueurDouce(scene, x, y, 0xffb3d9, 40, y - 30); return; }
  const arreter = chaqueImage(scene, (_t, delta) => {
    const j = h.joueur();
    const dedans = Math.hypot(j.x - x, (j.y + 4 - y) * 1.2) < 15 && immobile(j) && !h.occupe();
    tenu = dedans ? tenu + Math.min(delta, 100) : 0;
    const n = Math.min(8, Math.floor((tenu / 5000) * 8));
    if (n !== allumes) {
      if (n > allumes) { ctx.son('bing_1', 0.25); gerbe(scene, ronde[n - 1].x, ronde[n - 1].y - 6, [0xffb3d9, 0xffffff], 6, 24); }
      allumer(n);
    }
    if (tenu < 5000) return;
    arreter();
    lueurDouce(scene, x, y, 0xffb3d9, 40, y - 30);
    jeu.secrets.trouver('ronde');
  });
}

/** Brumes : quatre vasques à allumer dans l'ordre de l'énigme (leur place dans la rangée change d'une partie à l'autre). */
function creerVeilleuses(h: Hote, cx: number, y: number) {
  const { scene } = h;
  const jeu = ctx.jeu;
  const rng = aleatoire(hacher(`${jeu.etat.graine}:veilleuses`));
  const rangee = VEILLEUSES.map((_, k) => k);
  for (let k = 3; k > 0; k--) { const j = Math.floor(rng.suivant() * (k + 1)); [rangee[k], rangee[j]] = [rangee[j], rangee[k]]; }
  let suite: number[] = [];
  const flammes: Phaser.GameObjects.GameObject[][] = [[], [], [], []];
  const places: { x: number; y: number }[] = [];
  const allumer = (k: number) => {
    const p = places[k], c = VEILLEUSES[k].couleur;
    flammes[k] = [
      scene.add.sprite(p.x, p.y - 12, 'feu', 0).setOrigin(0.5, 1).setDepth(p.y + 1).setTint(c).setTintMode(Phaser.TintModes.FILL).play('feu'),
      lueurDouce(scene, p.x, p.y - 18, c, 30, p.y + 2),
    ];
  };
  const eteindre = () => { flammes.forEach((f) => f.forEach((o) => o.destroy())); suite = []; };
  rangee.forEach((k, rang) => {
    const x = cx + (rang - 1.5) * 32;
    places[k] = { x, y };
    poserDecor(scene, x, y, DECOR.vasque);
    lueurDouce(scene, x, y - 13, VEILLEUSES[k].couleur, 9, y + 1); // une braise dit la couleur de la vasque éteinte
    bloquer(h, x, y - 5, 12, 8);
    const nom = VEILLEUSES[k].nom;
    h.ajouter({
      x, y: y - 2, rayon: 17,
      libelle: () => (jeu.secrets.trouve('flammes') || suite.includes(k) ? `La veilleuse ${nom} brûle` : `E : allumer la veilleuse ${nom}`),
      agir: () => {
        if (jeu.secrets.trouve('flammes') || suite.includes(k)) return;
        allumer(k);
        suite.push(k);
        ctx.son('flute_2', 0.5);
        if (suite.length < 4) return;
        if (suite.every((v, n) => v === n)) { places.forEach((p, n) => gerbe(scene, p.x, p.y - 16, [VEILLEUSES[n].couleur])); jeu.secrets.trouver('flammes'); return; }
        scene.time.delayedCall(500, () => { eteindre(); ctx.son('boo_1', 0.5); ctx.ui.message('Un souffle passe, et tout s’éteint. Ce n’était pas le bon ordre.'); });
      },
    });
  });
  if (jeu.secrets.trouve('flammes')) places.forEach((_, k) => allumer(k));
}

/** Toundra : un bonhomme de neige sans visage, à habiller. */
function creerBonhomme(h: Hote, x: number, y: number) {
  const { scene } = h;
  const jeu = ctx.jeu;
  const corps = poserDecor(scene, x, y, DECOR.bonhomme);
  bloquer(h, x, y - 5, 16, 9);
  const g = scene.add.graphics({ x: x - 16, y: y - 32 }).setDepth(y + 0.5);
  const dessiner = () => {
    g.clear();
    if (jeu.secrets.marque('bonhomme_bras')) g.lineStyle(1.5, 0x7a4e36).lineBetween(9, 17, 2, 12).lineBetween(23, 17, 30, 12).lineBetween(4, 14, 2, 16).lineBetween(28, 14, 30, 16);
    if (jeu.secrets.marque('bonhomme_echarpe')) g.fillStyle(0xd6485e).fillRect(9, 12, 14, 3).fillRect(18, 14, 3, 7);
    if (jeu.secrets.marque('bonhomme_yeux')) g.fillStyle(0x2a2030).fillRect(12, 7, 2, 2).fillRect(17, 7, 2, 2).fillStyle(0xf08a3c).fillRect(15, 9, 2, 1);
  };
  dessiner();
  h.ajouter({
    x, y: y - 2, rayon: 22,
    libelle: () => {
      const p = jeu.secrets.prochainHabit();
      return p ? `E : lui donner ${p.n} × ${RESSOURCE[p.ressource].nom} (tu en as ${jeu.a(p.ressource)}) · ${HABITS_BONHOMME.indexOf(p)}/${HABITS_BONHOMME.length}` : 'E : lui serrer la branche';
    },
    agir: () => {
      const r = jeu.secrets.habiller();
      ctx.ui.message(r.message);
      if (r.ok) {
        dessiner();
        gerbe(scene, x, y - 16, [0xffffff, 0xbfe6ff], 14, 40);
        ctx.son('cloth1', 0.6);
        scene.tweens.add({ targets: [corps, g], x: '+=1.5', duration: 60, yoyo: true, repeat: 2 });
      } else if (!jeu.secrets.prochainHabit()) { bulleFugace(scene, corps, BULLE.coeur, -32); ctx.son('blup_1', 0.5); }
      if (!jeu.secrets.prochainHabit()) jeu.secrets.trouver('bonhomme');
    },
  });
}

/** Rivage : une bouteille sur l'estran donne la carte ; la croix rouge attend sur le sable sec. */
function creerTresor(h: Hote, b: { x: number; y: number }, c: { x: number; y: number }) {
  const { scene } = h;
  const jeu = ctx.jeu;
  if (jeu.secrets.trouve('tresor')) return;
  const creerCroix = () => {
    const croix = poserDecor(scene, c.x, c.y - 2, DECOR.croix).setDepth(-3);
    let coups = 0;
    const it: Interactif = {
      x: c.x, y: c.y - 7, rayon: 18, libelle: () => `E : creuser (${coups}/3)`,
      agir: () => {
        coups++;
        ctx.son('dropLeather', 0.6);
        gerbe(scene, c.x, c.y - 6, [0xe8c98a, 0xc9a566], 12, 45);
        croix.setAlpha(1 - coups * 0.25);
        if (coups < 3) return;
        croix.destroy();
        h.retirer(it);
        scene.add.ellipse(c.x, c.y - 6, 18, 9, 0x8a6238, 0.7).setDepth(-3);
        jeu.secrets.trouver('tresor');
      },
    };
    h.ajouter(it);
  };
  if (jeu.secrets.marque('carte')) { creerCroix(); return; }
  const bouteille = poserDecor(scene, b.x, b.y - 2, DECOR.bouteille);
  const it: Interactif = {
    x: b.x, y: b.y - 6, rayon: 20, libelle: () => 'E : déboucher la bouteille',
    agir: () => {
      jeu.secrets.marquer('carte');
      h.retirer(it);
      h.estran().splice(h.estran().findIndex((o) => o.it === it), 1);
      bouteille.destroy();
      ctx.son('bookOpen', 0.6);
      const p = h.carte.portails[0];
      const dx = Math.round(c.x / TUILE - p.tx - 0.5), dy = Math.round((c.y - 8) / TUILE - p.ty - 0.5);
      const pas = [dx && `${Math.abs(dx)} pas vers ${dx > 0 ? 'l’est' : 'l’ouest'}`, dy && `${Math.abs(dy)} pas vers ${dy > 0 ? 'le sud' : 'le nord'}`].filter(Boolean).join(', puis ');
      ctx.ui.dialogue('Un message à moitié effacé', `« À qui trouvera ceci. Du portail, marche ${pas}. Creuse là où c’est rouge. Ne dis rien aux mouettes. Signé : Barbe-d’Algue. »`);
      creerCroix();
    },
  };
  h.ajouter(it);
  h.estran().push({ sprite: bouteille, it, alpha: () => 1 }); // la mer la cache à marée haute
}

/** Plaine Astrale : elle fuit quand on la regarde, et vient quand on lui tourne le dos sans bouger. */
function creerEtoile(h: Hote, x: number, y: number) {
  const { scene, carte } = h;
  const s = scene.add.image(x, y, 'secrets_decor', DECOR.etoile).setOrigin(0.5, 0.75);
  const halo = lueurDouce(scene, x, y, 0xffe9a8, 22, y - 1);
  const terre = (px: number, py: number) => !!carte.terre[Math.floor(py / TUILE) * carte.l + Math.floor(px / TUILE)];
  const VERS: Record<string, [number, number]> = { bas: [0, 1], haut: [0, -1], gauche: [-1, 0], droite: [1, 0] };
  let calme = 0, prevenu = 0;
  const arreter = chaqueImage(scene, (temps, delta) => {
    const j = h.joueur();
    const dt = Math.min(delta, 50) / 1000;
    const dx = s.x - j.x, dy = s.y - j.y, d = Math.hypot(dx, dy) || 1;
    const dir = VERS[j.anims.currentAnim?.key.split('_').pop() ?? 'bas'] ?? VERS.bas;
    const regard = (dx * dir[0] + dy * dir[1]) / d; // 1 : on la regarde en face, −1 : on lui tourne le dos
    calme = immobile(j) && !ctx.ui.panneauOuvert() ? calme + dt : 0;
    let vx = 0, vy = 0;
    if (d < 120 && calme > 0.7 && regard < -0.15) { vx = (-dx / d) * 34; vy = (-dy / d) * 34; }
    else if (d < 100 && (regard > 0.2 || !calme)) {
      const v = 100 * (1.2 - d / 100);
      vx = (dx / d) * v; vy = (dy / d) * v;
      if (temps > prevenu) { prevenu = temps + 9000; bulleFugace(scene, s, BULLE.exclamation, -16); ctx.son('squick_1', 0.3); }
    }
    // Au bord de l'île, elle longe la rive au lieu de s'envoler.
    if (terre(s.x + vx * dt * 6, s.y)) s.x += vx * dt; else s.y += Math.sign(vy || 1) * Math.abs(vx) * dt * (terre(s.x, s.y + Math.sign(vy || 1) * 8) ? 1 : 0);
    if (terre(s.x, s.y + vy * dt * 6)) s.y += vy * dt;
    s.setDepth(s.y + 2).setAngle(Math.sin(temps / 300) * 8);
    halo.setPosition(s.x, s.y - 4);
    if (d > 15 || regard > -0.15 || calme < 0.7) return;
    arreter();
    s.destroy(); halo.destroy();
    ctx.jeu.secrets.trouver('etoile');
  });
}

/** Port-Fanal : une porte dessinée à la craie. Trois coups pressés, un silence, un coup. */
function creerPorte(h: Hote, x: number, y: number) {
  const { scene } = h;
  const jeu = ctx.jeu;
  const porte = poserDecor(scene, x, y, DECOR.porte).setDepth(y + 8);
  let coups: number[] = [];
  h.ajouter({
    x, y: y + 9, rayon: 16,
    libelle: () => (jeu.secrets.trouve('porte') ? 'Une porte dessinée à la craie' : 'E : frapper à la porte dessinée'),
    agir: () => {
      if (jeu.secrets.trouve('porte')) { ctx.ui.message('De la craie, rien que de la craie.'); return; }
      const t = scene.time.now;
      coups = [...coups, t].slice(-4);
      ctx.son('metalLatch', 0.7);
      const toc = scene.add.text(x + (Math.random() - 0.5) * 14, y - 24, 'toc', { fontFamily: 'Pixelify Sans', fontSize: '9px', color: '#fff6dc', stroke: '#2a1f2e', strokeThickness: 3 })
        .setOrigin(0.5).setResolution(8).setDepth(100001);
      scene.tweens.add({ targets: toc, y: y - 38, alpha: 0, duration: 800, onComplete: () => toc.destroy() });
      if (coups.length < 4) return;
      const [a, b, c] = [coups[1] - coups[0], coups[2] - coups[1], coups[3] - coups[2]];
      if (a > 800 || b > 800 || c < 1300 || c > 5000) return;
      porte.setFrame(DECOR.porteOuverte);
      const lueur = lueurDouce(scene, x, y - 12, 0xffe9a8, 34, y + 9);
      scene.time.delayedCall(4000, () => { porte.setFrame(DECOR.porte); lueur.destroy(); });
      jeu.secrets.trouver('porte');
    },
  });
}

/** Mines, premier palier : un mur fissuré qui sonne creux. */
export function creerMurCreux(scene: Phaser.Scene, plan: PlanGaleries, ajouter: (it: Interactif) => void) {
  const jeu = ctx.jeu;
  const c = murCreux(plan, jeu.descente().graine);
  if (!c) return;
  const x = c.tx * TUILE + 8, y = (c.ty + 1) * TUILE;
  let coups = 0;
  const mur = scene.add.image(x, y, 'secrets_decor', jeu.secrets.trouve('mur_creux') ? DECOR.trou : DECOR.mur).setOrigin(0.5, 1).setDepth(-2.5);
  ajouter({
    x, y: y - 10, rayon: 16,
    libelle: () => (jeu.secrets.trouve('mur_creux') ? 'La cachette du mineur oublié' : 'E : frapper le mur fissuré'),
    agir: () => {
      if (jeu.secrets.trouve('mur_creux')) { ctx.ui.message('Le tabouret est encore tiède.'); return; }
      coups++;
      ctx.son('metalLatch', 0.7);
      gerbe(scene, x, y - 12, [0xb08a78, 0x7a5a5a], 10, 45);
      scene.tweens.add({ targets: mur, x: x + 1.5, duration: 45, yoyo: true, repeat: 1, onComplete: () => mur.setX(x) });
      if (coups === 1) ctx.ui.message('Boum. Ça sonne creux !');
      if (coups < 3) return;
      mur.setFrame(DECOR.trou);
      lueurDouce(scene, x, y - 8, 0xffc27a, 24, -2);
      jeu.secrets.trouver('mur_creux');
    },
  });
}
