import type { MetierId } from '../data/types.ts';
// Outils partagés par les deux façons de jouer un royaume : vue de dessus (Monde) et vue de côté (Galeries).
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { ROYAUME } from '../data/monde.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { OUTIL_DU_METIER, outilDe } from '../data/outils.ts';
import { METIERS } from '../data/quetes.ts';
import type { Gisement, Passage, RoyaumeId, SpriteDef } from '../data/types.ts';
import { COLONNES_HEROS, LARGEUR_HEROS, PALIERS_DESSINES, type HerosId } from '../data/heros.ts';

export const TUILE = 16;

const DIRECTIONS = ['bas', 'haut', 'gauche', 'droite'] as const;
const CLES_HEROS = DIRECTIONS.flatMap((d) => [
  `repos_${d}`, `marche_${d}`, `cueille_${d}`,
  ...Array.from({ length: PALIERS_DESSINES }, (_, p) => [`hache_p${p}_${d}`, `houe_p${p}_${d}`]).flat(),
]);

/** (Re)crée les animations du joueur pour le héros choisi : mêmes clés pour tous les héros. */
export function creerAnimsHeros(a: Phaser.Animations.AnimationManager, heros: HerosId) {
  for (const cle of CLES_HEROS) if (a.exists(cle)) a.remove(cle);
  DIRECTIONS.forEach((d, r) => {
    if (heros === 'lapin') {
      a.create({ key: `repos_${d}`, frames: a.generateFrameNumbers('joueur', { frames: [r * 4, r * 4 + 1] }), frameRate: 2, repeat: -1 });
      a.create({ key: `marche_${d}`, frames: a.generateFrameNumbers('joueur', { frames: [r * 4 + 2, r * 4 + 3] }), frameRate: 8, repeat: -1 });
      const houe = a.generateFrameNumbers('joueur_actions', { frames: [r * 2, r * 2 + 1] });
      const hache = a.generateFrameNumbers('joueur_actions', { frames: [8 + r * 2, 8 + r * 2 + 1] });
      a.create({ key: `cueille_${d}`, frames: houe, frameRate: 10, repeat: 0 });
      for (let p = 0; p < PALIERS_DESSINES; p++) {
        a.create({ key: `houe_p${p}_${d}`, frames: houe, frameRate: 10, repeat: 0 });
        a.create({ key: `hache_p${p}_${d}`, frames: hache, frameRate: 10, repeat: 0 });
      }
      return;
    }
    const cle = `heros_${heros}`;
    const cases = (bloc: number, [debut, n]: readonly [number, number]) =>
      a.generateFrameNumbers(cle, { start: (bloc * 4 + r) * LARGEUR_HEROS + debut, end: (bloc * 4 + r) * LARGEUR_HEROS + debut + n - 1 });
    a.create({ key: `repos_${d}`, frames: cases(0, COLONNES_HEROS.repos), frameRate: 6, repeat: -1 });
    a.create({ key: `marche_${d}`, frames: cases(0, COLONNES_HEROS.marche), frameRate: 10, repeat: -1 });
    a.create({ key: `cueille_${d}`, frames: cases(0, COLONNES_HEROS.cueille), frameRate: 20, repeat: 0 });
    for (let p = 0; p < PALIERS_DESSINES; p++) {
      a.create({ key: `hache_p${p}_${d}`, frames: cases(p, COLONNES_HEROS.hache), frameRate: 32, repeat: 0 });
      a.create({ key: `houe_p${p}_${d}`, frames: cases(p, COLONNES_HEROS.pioche), frameRate: 32, repeat: 0 });
    }
  });
}

/** Animation d'un geste de récolte, avec l'outil du bon palier dans les mains du héros. */
export function animGeste(geste: 'hache' | 'pioche' | 'cueille', dir: string): string {
  if (geste === 'cueille') return `cueille_${dir}`;
  const palier = Math.min(PALIERS_DESSINES - 1, ctx.jeu.palierOutil(geste === 'hache' ? 'bucheronnage' : 'minage'));
  return `${geste === 'hache' ? 'hache' : 'houe'}_p${palier}_${dir}`;
}

/** Après un changement de héros : on relance l'animation en cours de chaque joueur affiché. */
export function rafraichirHeros(game: Phaser.Game) {
  creerAnimsHeros(game.anims, ctx.jeu.etat.options.heros);
  for (const scene of game.scene.getScenes(true)) {
    const j = (scene as unknown as { joueur?: Phaser.GameObjects.Sprite }).joueur;
    const cle = j?.anims?.currentAnim?.key;
    if (j && cle) j.play(game.anims.exists(cle) ? cle : 'repos_bas');
  }
}

/** Ce que le joueur peut viser et activer avec E. */
export interface Interactif {
  x: number;
  y: number;
  rayon: number;
  libelle: () => string | null;
  agir: () => void;
  ranger?: () => void; // meuble posé : touche R pour le remettre dans le sac
  repeter?: boolean; // l'action se répète si on garde la touche enfoncée (récolte)
  metier?: MetierId;  // récolte : le métier (sa cadence dépend des talents)
}

/** Scène qui joue un royaume, selon sa vue. Un royaume pas encore jouable renvoie au Bourg. */
export function sceneDuRoyaume(id: RoyaumeId): 'Monde' | 'Galeries' {
  const r = ROYAUME[id];
  return r?.jouable && r.vue === 'cote' ? 'Galeries' : 'Monde';
}

// ─── Cadres de sprites (objets découpés dans une planche) ─────────────────
export function nomCadre(s: SpriteDef) {
  return s.px ? `px:${s.px.join(',')}` : `${s.frame}:${s.largeur}x${s.hauteur}`;
}

export function ajouterCadre(scene: Phaser.Scene, s: SpriteDef) {
  const tex = scene.textures.get(s.cle);
  const nom = nomCadre(s);
  if (tex.has(nom)) return;
  if (s.px) { tex.add(nom, 0, s.px[0], s.px[1], s.px[2], s.px[3]); return; }
  const colonnes = Math.floor(tex.getSourceImage().width / TUILE);
  tex.add(nom, 0, (s.frame % colonnes) * TUILE, Math.floor(s.frame / colonnes) * TUILE, s.largeur * TUILE, s.hauteur * TUILE);
}

// ─── Butin qui s'envole ───────────────────────────────────────────────
/** L'icône d'un objet gagné s'élève puis s'efface ; à partir de deux, un petit chiffre dit combien (« +3 »). */
export function envolerIcone(scene: Phaser.Scene, id: string, x: number, y: number, rang: number, n = 1) {
  const ic = scene.add.image(0, 0, `icone:${id}`).setScale(0.5);
  const envol = scene.add.container(x, y, [ic]).setDepth(100000);
  if (n > 1) {
    envol.add(scene.add.text(7, 1, `+${n}`, {
      fontFamily: 'Pixelify Sans', fontSize: '9px', color: '#fff6dc', stroke: '#2a1f2e', strokeThickness: 3,
    }).setOrigin(0, 0.5).setResolution(8));
  }
  // Chaque objet monte d'une ligne de plus que le précédent : les chiffres ne se chevauchent pas.
  const delai = rang * 120;
  scene.tweens.add({ targets: envol, y: y - 18 - rang * 13, delay: delai, duration: 900, ease: 'Cubic.easeOut' });
  // Avec un chiffre, on laisse le temps de le lire avant de l'effacer.
  scene.tweens.add({
    targets: envol, alpha: { from: 1, to: 0 }, delay: delai + (n > 1 ? 700 : 300), duration: 600,
    onComplete: () => envol.destroy(),
  });
  ctx.son(RESSOURCE[id]?.categorie === 'relique' ? 'flute_1' : 'blup_1', 0.4);
}

/** Tout ce qu'une récolte ou un coffre vient de donner : une icône par objet, avec sa quantité. */
export function envolerButin(scene: Phaser.Scene, butin: { id: string; n: number }[], x: number, y: number) {
  const totaux = new Map<string, number>();
  for (const b of butin) totaux.set(b.id, (totaux.get(b.id) ?? 0) + b.n);
  [...totaux].forEach(([id, n], rang) => envolerIcone(scene, id, x, y, rang, n));
}

// ─── Musique (fondu enchaîné, même d'une scène à l'autre) ──────────────
/**
 * Règle le zoom de la caméra principale : `base` est le zoom entier calculé pour la taille de l'écran,
 * multiplié par l'option du joueur et arrondi au demi (les pixels restent presque nets). L'interface HTML ne change pas.
 * Suit les redimensionnements et les changements d'option jusqu'à la fin de la scène.
 */
export function suivreZoom(scene: Phaser.Scene, base: () => number) {
  const cam = scene.cameras.main;
  const ajuster = () => {
    const m = ctx.jeu.etat.options.zoom ?? 1;
    cam.setZoom(Math.max(1, Math.round(base() * m * 2) / 2));
  };
  ajuster();
  scene.scale.on(Phaser.Scale.Events.RESIZE, ajuster);
  ctx.jeu.bus.on('options', ajuster);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, ajuster);
    ctx.jeu.bus.off('options', ajuster);
  });
}

let musiqueCourante: Phaser.Sound.BaseSound | null = null;
let cleMusique = '';

export function jouerMusique(scene: Phaser.Scene, cle: string) {
  const volume = ctx.jeu.etat.options.musique;
  if (cleMusique === cle && musiqueCourante?.isPlaying) {
    // Même morceau : on s'assure seulement qu'un fondu interrompu par un changement de scène reprend.
    scene.tweens.add({ targets: musiqueCourante, volume, duration: 800 });
    return;
  }
  const ancienne = musiqueCourante;
  if (ancienne) scene.tweens.add({ targets: ancienne, volume: 0, duration: 800, onComplete: () => ancienne.destroy() });
  cleMusique = cle;
  musiqueCourante = scene.sound.add(cle, { loop: true, volume: 0 });
  musiqueCourante.play();
  scene.tweens.add({ targets: musiqueCourante, volume, duration: 1500 });
}

/** Éteint en fondu la musique en cours (les Songes jouent leur propre orchestre). */
export function couperMusique(scene: Phaser.Scene, duree = 900) {
  const ancienne = musiqueCourante;
  musiqueCourante = null;
  cleMusique = '';
  if (ancienne) scene.tweens.add({ targets: ancienne, volume: 0, duration: duree, onComplete: () => ancienne.destroy() });
}

/** Halo doux additif (lanternes, torches, porte…) : un dégradé radial teinté. */
export const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** « une hache », « un brasero portatif » : les outils sont féminins, quelques objets demandés ne le sont pas. */
const MASCULINS = new Set(['brasero', 'marteau', 'filet', 'bâton', 'grappin', 'flambeau', 'fanal', 'charme']);
export const unDe = (nom: string) => `${MASCULINS.has(minuscule(nom).split(' ')[0]) ? 'un' : 'une'} ${minuscule(nom)}`;

/** Invite d'un gisement : verbe et coups, temps de repousse, ou l'outil qui manque. */
export function libelleGisement(g: Gisement, cle: string): string | null {
  const jeu = ctx.jeu;
  if (jeu.estEpuise(cle)) return g.royaume === 'mines' ? null : `${g.nom} — repousse dans ${Math.ceil((jeu.etat.epuises[cle] - Date.now()) / 1000)} s`;
  const manque = jeu.outilManquant(g);
  if (manque) return `${g.nom} — il te faut ${unDe(manque.nom)}`;
  const fait = jeu.etat.coupsEnCours[cle] ?? 0;
  const total = jeu.coupsNecessaires(g);
  return `E : ${METIERS[g.metier].verbe} — ${g.nom}${total > 1 ? ` (${fait}/${total})` : ''}`;
}

let derniereAlerteOutil = 0;
/** Vrai si l'outil du sac ne suffit pas ; prévient le joueur au plus une fois par seconde (E peut rester enfoncée). */
export function bloqueParOutil(g: Gisement): boolean {
  const jeu = ctx.jeu;
  const manque = jeu.outilManquant(g);
  if (!manque) return false;
  if (Date.now() - derniereAlerteOutil > 1200) {
    derniereAlerteOutil = Date.now();
    const actuel = outilDe(OUTIL_DU_METIER[g.metier]!, jeu.palierOutil(g.metier));
    ctx.ui.message(actuel
      ? `Ta ${minuscule(actuel.nom)} ne suffit pas ici : il te faut ${unDe(manque.nom)}.`
      : `Impossible à mains nues : il te faut ${unDe(manque.nom)}.`);
    ctx.son('boo_1', 0.4);
  }
  return true;
}

// ─── Passages d'exploration ────────────────────────────────────────────
/** Invite devant un passage fermé : l'action, ou ce qu'il manque. */
export function libellePassage(p: Passage): string {
  const manque = ctx.jeu.manqueAuPassage(p);
  return manque ? `${p.obstacle} — il te faut ${unDe(manque.nom)}` : `E : ${p.verbe}`;
}

/** Message doux quand on essaie d'ouvrir un passage sans l'outil ou l'objet (au plus une fois par seconde). */
export function refuserPassage(p: Passage) {
  const manque = ctx.jeu.manqueAuPassage(p);
  if (!manque || Date.now() - derniereAlerteOutil < 1200) return;
  derniereAlerteOutil = Date.now();
  ctx.ui.message(`${p.obstacle} : il te faut ${unDe(manque.nom)}.`);
  ctx.son('boo_1', 0.4);
}

/** Coffre (planche Sprout de 5 images de 32 px) : s'ouvre, puis son contenu s'envole. */
export function creerCoffre(scene: Phaser.Scene, p: Passage, x: number, y: number, profondeur: number): Interactif {
  const jeu = ctx.jeu;
  const ouvert = jeu.coffreOuvert(p.id);
  const img = scene.add.sprite(x, y, p.coffre.sprite, ouvert ? 4 : 0).setOrigin(0.5, 1).setDepth(profondeur);
  const eclat = ouvert ? null : lueurDouce(scene, x, y - 8, 0xffe08a, 20, profondeur - 1);
  return {
    x, y: y - 6, rayon: 18,
    libelle: () => !jeu.passageOuvert(p.id) ? `Un coffre, derrière : ${minuscule(p.obstacle)}`
      : jeu.coffreOuvert(p.id) ? 'Coffre vide' : 'E : ouvrir le coffre',
    agir: () => {
      if (!jeu.passageOuvert(p.id) || jeu.coffreOuvert(p.id)) return;
      const butin = jeu.ouvrirCoffre(p.id);
      ctx.son('creak1', 0.7);
      let f = 0;
      scene.time.addEvent({ delay: 90, repeat: 3, callback: () => img.setFrame(++f) });
      scene.time.delayedCall(380, () => {
        ctx.son('handleCoins', 0.6);
        envolerButin(scene, butin, x, y - 14);
        eclat?.destroy();
      });
    },
  };
}

/** Cadres de la planche « bulles » (RPG Asset Pack 2). */
export const BULLE = { coeur: 0, points: 1, etoiles: 2, sommeil: 3, exclamation: 4, exclamationRouge: 5 } as const;

/**
 * Bulle d'une créature : un cœur quand elle est apaisée, « … » quand l'Allumeur s'approche
 * d'une créature encore agitée (elle attend quelque chose), rien sinon. À appeler à chaque image.
 */
export function majBulleCreature(bulle: Phaser.GameObjects.Image, calme: boolean, distanceJoueur: number) {
  const proche = !calme && distanceJoueur < 44;
  bulle.setVisible(calme || proche);
  if (bulle.visible) bulle.setFrame(calme ? BULLE.coeur : BULLE.points);
}

/** Bulle qui surgit au-dessus d'une cible, la suit un moment puis s'efface. */
export function bulleFugace(scene: Phaser.Scene, cible: { x: number; y: number }, cadre: number, dy = -10) {
  const b = scene.add.image(cible.x, cible.y + dy, 'bulles', cadre).setOrigin(0.5, 1).setDepth(100001).setScale(0);
  const suivre = () => b.setPosition(cible.x, cible.y + dy);
  scene.events.on(Phaser.Scenes.Events.UPDATE, suivre);
  scene.tweens.add({ targets: b, scale: 1, duration: 200, ease: 'Back.easeOut' });
  scene.tweens.add({
    targets: b, alpha: 0, delay: 1700, duration: 350,
    onComplete: () => { scene.events.off(Phaser.Scenes.Events.UPDATE, suivre); b.destroy(); },
  });
}

/** Étoiles au-dessus du héros quand un métier gagne un niveau (écoute retirée à la fermeture de la scène). */
export function ecouterNiveaux(scene: Phaser.Scene, joueur: () => { x: number; y: number }) {
  const arreter = ctx.jeu.bus.on('niveau', () => bulleFugace(scene, joueur(), BULLE.etoiles));
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, arreter);
}

/** Texture « halo_doux » : un disque blanc aux bords fondus (lueurs, nuages de brume). */
export function textureHalo(scene: Phaser.Scene) {
  if (!scene.textures.exists('halo_doux')) {
    const n = 64;
    const tex = scene.textures.createCanvas('halo_doux', n, n)!;
    const c = tex.getContext();
    const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, n, n);
    tex.refresh();
  }
}

export function lueurDouce(scene: Phaser.Scene, x: number, y: number, couleur: number, rayon = 26, profondeur?: number) {
  textureHalo(scene);
  const img = scene.add.image(x, y, 'halo_doux').setTint(couleur).setBlendMode(Phaser.BlendModes.ADD)
    .setDisplaySize(rayon * 2, rayon * 2).setAlpha(0.35).setDepth(profondeur ?? y - 1);
  scene.tweens.add({ targets: img, alpha: 0.5, duration: 1400 + Math.random() * 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return img;
}
