// Les portes du Bourg : un portail par royaume (allure, particules, panneau) et la Pierre des songes qui change de forme.
// Images : public/assets/portes/, dessinées par tools/portes.py.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { MEUBLE } from '../data/meubles.ts';
import { ROYAUME } from '../data/monde.ts';
import { SONGE, SONGES, type SongeId } from '../data/songes.ts';
import type { RoyaumeId } from '../data/types.ts';
import { lueurDouce } from './commun.ts';
import { texturePetales } from './pixels.ts';

type Joueur = () => Phaser.GameObjects.Sprite | undefined; // le héros arrive après les portails
const teinte = (hex: string) => Phaser.Display.Color.HexStringToColor(hex).color;

interface Allure {
  cadre: number;
  haut: number;                 // hauteur du dessin au-dessus du sol, en pixels
  panneau: [string, string];    // le nom du royaume, sur deux lignes
  /** Ce qui flotte autour : des pétales, de la neige qui remonte, des bulles… */
  souffle: { couleurs: number[]; sens: 'monte' | 'tombe' | 'flotte'; petales?: boolean; taille: number; toutes: number };
}
const ETEINT = { cadre: 0, haut: 35 };
const ALLURES: Partial<Record<RoyaumeId, Allure>> = {
  bourg: { cadre: 1, haut: 43, panneau: ['Bourg', 'd’Aube'], souffle: { couleurs: [0xffe28a, 0xfff6d0], sens: 'monte', taille: 0.2, toutes: 420 } },
  cerisiers: { cadre: 2, haut: 53, panneau: ['Bois des', 'Cerisiers'], souffle: { couleurs: [0xffffff], sens: 'tombe', petales: true, taille: 1, toutes: 520 } },
  brumes: { cadre: 3, haut: 52, panneau: ['Forêt des', 'Brumes'], souffle: { couleurs: [0xd9c6ff, 0xffffff], sens: 'flotte', taille: 0.24, toutes: 480 } },
  mines: { cadre: 4, haut: 46, panneau: ['Mines', 'Profondes'], souffle: { couleurs: [0xffb35c, 0xff7a3c], sens: 'monte', taille: 0.16, toutes: 360 } },
  givre: { cadre: 5, haut: 52, panneau: ['Toundra', 'Givrée'], souffle: { couleurs: [0xffffff, 0xd4ecff], sens: 'monte', taille: 0.18, toutes: 260 } },
  rivage: { cadre: 6, haut: 52, panneau: ['Rivage', 'Englouti'], souffle: { couleurs: [0x9ffff0, 0xffffff], sens: 'monte', taille: 0.18, toutes: 420 } },
  astral: { cadre: 7, haut: 53, panneau: ['Plaine', 'Astrale'], souffle: { couleurs: [0xffe28a, 0xc79bff, 0xffffff], sens: 'flotte', taille: 0.24, toutes: 300 } },
};

/** Ce qui est haut s'efface quand le héros passe derrière, pour ne jamais le cacher. */
function estomperDerriere(scene: Phaser.Scene, img: Phaser.GameObjects.Image, x: number, bas: number, demi: number, haut: number, joueur: Joueur) {
  const maj = () => {
    const j = joueur();
    if (!j) return;
    const derriere = Math.abs(j.x - x) < demi && j.y < bas - 6 && j.y > bas - haut;
    img.setAlpha(Phaser.Math.Linear(img.alpha, derriere ? 0.4 : 1, 0.15));
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, maj);
  const oublier = () => scene.events.off(Phaser.Scenes.Events.UPDATE, maj);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, oublier);
  img.once(Phaser.GameObjects.Events.DESTROY, oublier);
}

/** Le panneau posé au pied d'un portail (on marche dessus) : où il mène, ou « ??? » tant que le joueur ne le sait pas. */
function panneau(scene: Phaser.Scene, x: number, haut: number, lignes: string[], couleur: number, ouvert: boolean) {
  const texte = scene.add.text(0, 0, lignes.join('\n'), {
    fontFamily: '"Pixelify Sans"', fontSize: '7px', color: ouvert ? '#fff4d6' : '#bdb6cc', align: 'center', lineSpacing: -1, resolution: 8,
  }).setOrigin(0.5);
  const l = Math.ceil(texte.width) + 8, h = Math.ceil(texte.height) + 3;
  const g = scene.add.graphics();
  g.fillStyle(0x1c1826, 0.8).fillRoundedRect(-l / 2, -h / 2, l, h, 3);
  g.lineStyle(1, couleur, 0.95).strokeRoundedRect(-l / 2, -h / 2, l, h, 3);
  scene.add.container(x, haut + h / 2, [g, texte]).setDepth(1);
}

/** Dessine un portail au sol (x, y). Éteint, il reste une arche nue : ni sa forme ni sa couleur ne disent où il mène. */
export function dessinerPortail(scene: Phaser.Scene, vers: RoyaumeId, x: number, y: number, ouvert: boolean, connu: boolean, joueur: Joueur) {
  const a = ALLURES[vers];
  const { cadre, haut } = ouvert && a ? a : ETEINT;
  const couleur = teinte(ROYAUME[vers].couleur);
  scene.add.ellipse(x, y + 1, 40, 9, 0x3b2a24, 0.2).setDepth(y - 30);
  const img = scene.add.image(x, y + 4, 'portails', cadre).setOrigin(0.5, 1).setDepth(y);
  panneau(scene, x, y + 6, connu ? a?.panneau ?? [ROYAUME[vers].nom] : ['???'], ouvert ? couleur : 0x5d5770, ouvert);
  estomperDerriere(scene, img, x, y, 24, haut, joueur);
  if (!ouvert || !a) return;
  lueurDouce(scene, x, y - 16, couleur, 30, y - 1);
  const s = a.souffle;
  const haute = s.sens === 'tombe';
  scene.add.particles(x, haute ? y - haut + 12 : y - 14, s.petales ? texturePetales(scene) : 'icone:eclat', {
    ...(s.petales ? { frame: [0, 1, 2], rotate: [0, 90, 180, 270] } : { tint: s.couleurs }),
    x: { min: -18, max: 18 }, y: { min: haute ? -4 : -12, max: haute ? 4 : 12 },
    speedX: { min: -5, max: 5 }, speedY: s.sens === 'monte' ? { min: -16, max: -6 } : haute ? { min: 8, max: 16 } : { min: -4, max: 4 },
    lifespan: haute ? 2800 : 1700, frequency: s.toutes,
    scale: s.petales ? 1 : { start: s.taille, end: 0 }, alpha: { start: 1, end: 0, ease: 'Quad.easeIn' },
  }).setDepth(y + 1);
}

// ─── La Pierre des songes ─────────────────────────────────────────────
/** Largeur du pied de la Pierre à chaque éveil : on bute dessus, pas sur ses ailes. */
const PIEDS = [14, 22, 28, 28, 28, 22];
const HAUTS = [22, 36, 48, 60, 61, 62];

const couleurSonge = (s: SongeId) => teinte(MEUBLE[SONGE[s].pierre].lueur ?? '#b49cff');

/** Ce que la Pierre ajoute à son image : une lumière qui grandit, des éclats aux couleurs des songes éveillés. */
export function parerPierre(scene: Phaser.Scene, img: Phaser.GameObjects.Image, x: number, y: number, joueur: Joueur): { objets: Phaser.GameObjects.GameObject[]; pied: number } {
  const eveil = ctx.jeu.eveilPierre();
  const songes: SongeId[] = [SONGES[0].id, ...ctx.jeu.etat.songes.pierres];
  const haut = HAUTS[eveil - 1];
  const eclats = scene.add.particles(x, y - haut / 2, 'icone:eclat', {
    tint: songes.map(couleurSonge), x: { min: -8 - eveil * 2, max: 8 + eveil * 2 }, y: { min: -haut / 3, max: haut / 3 },
    speedY: { min: -14, max: -5 }, speedX: { min: -3, max: 3 }, lifespan: 1600, frequency: 900 - eveil * 110,
    scale: { start: 0.14 + eveil * 0.02, end: 0 }, alpha: { start: 0.95, end: 0 },
  }).setDepth(y + 1);
  estomperDerriere(scene, img, x, y, 20, haut, joueur);
  return { objets: [lueurDouce(scene, x, y - haut / 2, couleurSonge(songes[songes.length - 1]), 16 + eveil * 5), eclats], pied: PIEDS[eveil - 1] };
}

/** La Pierre boit une autre pierre : elle tremble, blanchit, puis `changer` la redessine sous sa nouvelle forme. */
export function eveillerPierre(scene: Phaser.Scene, songe: SongeId, img: Phaser.GameObjects.Image, joueur: Phaser.GameObjects.Sprite, changer: () => Phaser.GameObjects.Image | null) {
  const couleur = couleurSonge(songe);
  const { x, y } = img;
  const offrande = scene.add.image(joueur.x, joueur.y - 18, `icone:${SONGE[songe].pierre}`).setScale(0.6).setDepth(99990);
  ctx.son('flute_3', 0.6);
  scene.tweens.add({ targets: offrande, y: joueur.y - 34, duration: 450, ease: 'Back.easeOut' });
  scene.tweens.add({
    targets: offrande, x, y: y - 14, scale: 0.15, delay: 550, duration: 450, ease: 'Quad.easeIn',
    onComplete: () => {
      offrande.destroy();
      if (img.active) scene.tweens.add({ targets: img, x: { from: x - 1, to: x + 1 }, duration: 45, yoyo: true, repeat: 8 });
      scene.time.delayedCall(850, () => {
        const neuve = changer();
        ctx.son('flute_4', 0.8);
        scene.cameras.main.shake(260, 0.004);
        const onde = scene.add.circle(x, y - 14, 6).setStrokeStyle(2, couleur, 1).setDepth(99989);
        scene.tweens.add({ targets: onde, scale: 9, alpha: 0, duration: 750, ease: 'Quad.easeOut', onComplete: () => onde.destroy() });
        const gerbe = scene.add.particles(x, y - 20, 'icone:eclat', {
          tint: [couleur, 0xffffff], speed: { min: 30, max: 95 }, lifespan: 900, scale: { start: 0.35, end: 0 }, emitting: false,
        }).setDepth(99990);
        gerbe.explode(34);
        scene.time.delayedCall(1200, () => gerbe.destroy());
        if (neuve) {
          neuve.setScale(0.5, 0.3);
          scene.tweens.add({ targets: neuve, scaleX: 1, scaleY: 1, duration: 600, ease: 'Back.easeOut' });
        }
      });
    },
  });
}
