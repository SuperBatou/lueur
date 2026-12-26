// Effets visuels des sorts (FX). Les planches sont préparées par tools/fx.py depuis assets-fx/ :
// celles de BDragon1727 ont une rangée par élément (ORDRE), celles du Super Pixel Effects Gigapack une seule couleur.
import Phaser from 'phaser';
import type { Element } from '../data/runes.ts';

export type TeinteFx = Element | 'blanc';
/** Ordre des rangées dans les planches à éléments (voir tools/fx.py). */
const ORDRE: TeinteFx[] = ['lumiere', 'givre', 'braise', 'foudre', 'nature', 'blanc'];

export type FxId = 'eclat' | 'scintille' | 'anneau' | 'explosion' | 'nova' | 'cristal' | 'vapeur' | 'griffes' | 'vrilles' | 'pointes' | 'breche'
  | 'foudre' | 'aura' | 'flamme';

interface DefFx { l: number; h: number; images: number; ips: number; elements: boolean }
const FX: Record<FxId, DefFx> = {
  eclat: { l: 64, h: 64, images: 9, ips: 26, elements: true },
  scintille: { l: 64, h: 64, images: 5, ips: 24, elements: true },
  anneau: { l: 64, h: 64, images: 12, ips: 34, elements: true },
  explosion: { l: 64, h: 64, images: 11, ips: 26, elements: true },
  nova: { l: 64, h: 64, images: 9, ips: 24, elements: true },
  cristal: { l: 64, h: 64, images: 11, ips: 24, elements: true },
  vapeur: { l: 64, h: 64, images: 15, ips: 20, elements: true },
  griffes: { l: 64, h: 64, images: 12, ips: 30, elements: true },
  vrilles: { l: 64, h: 64, images: 15, ips: 30, elements: true },
  pointes: { l: 64, h: 64, images: 9, ips: 26, elements: true },
  breche: { l: 64, h: 64, images: 18, ips: 14, elements: true },
  foudre: { l: 32, h: 32, images: 8, ips: 24, elements: false },
  aura: { l: 48, h: 48, images: 16, ips: 18, elements: false },
  flamme: { l: 40, h: 64, images: 5, ips: 12, elements: false },
};

/** Au-delà, les FX de moindre importance (impacts) ne naissent plus : la nuit reste fluide. */
const MAX_FX = 90;
/** Les grands effets (explosions, ondes) ont leur propre plafond ; ceux qui restent (boucle, garder) naissent toujours. */
const MAX_FX_IMPORTANTS = 120;
/** Plus il y a d'effets à l'écran, plus chacun est transparent : superposés, ils ne font plus une tache blanche. */
export const transparence = () => 1 - 0.6 * Math.min(1, actifs / MAX_FX);
let actifs = 0;

export function chargerFx(load: Phaser.Loader.LoaderPlugin, base: string) {
  for (const [id, d] of Object.entries(FX)) load.spritesheet(`fx_${id}`, `${base}fx/${id}.png`, { frameWidth: d.l, frameHeight: d.h });
}

function cleAnim(scene: Phaser.Scene, id: FxId, teinte: TeinteFx) {
  const d = FX[id];
  const rang = d.elements ? Math.max(0, ORDRE.indexOf(teinte)) : 0;
  const cle = `fx_${id}_${rang}`;
  if (!scene.anims.exists(cle)) {
    scene.anims.create({
      key: cle, frameRate: d.ips, repeat: 0,
      frames: scene.anims.generateFrameNumbers(`fx_${id}`, { start: rang * d.images, end: rang * d.images + d.images - 1 }),
    });
  }
  return cle;
}

/** Numéro d'image d'un FX pour une teinte (pour un sprite fixe, comme le cœur d'un projectile). */
export function imageFx(id: FxId, teinte: TeinteFx, k: number) {
  const d = FX[id];
  return (d.elements ? Math.max(0, ORDRE.indexOf(teinte)) : 0) * d.images + Math.min(k, d.images - 1);
}

export interface OptionsFx {
  teinte?: TeinteFx;
  /** Largeur affichée, en pixels du monde. */
  taille?: number;
  angle?: number;
  profondeur?: number;
  alpha?: number;
  /** Lumière additive (ADD) : plus éclatant sur le fond sombre des Songes. */
  ajout?: boolean;
  vitesse?: number;
  /** Rejoue en boucle (à détruire soi-même). */
  boucle?: boolean;
  /** Va et vient (avec boucle). */
  yoyo?: boolean;
  /** S'arrête sur la dernière image au lieu de disparaître (à détruire soi-même). */
  garder?: boolean;
  /** Un FX important naît même quand il y en a déjà beaucoup. */
  important?: boolean;
}

/** Joue un FX à (x, y). Renvoie null s'il y en a déjà trop (les importants ont plus de place). */
export function jouerFx(scene: Phaser.Scene, id: FxId, x: number, y: number, o: OptionsFx = {}): Phaser.GameObjects.Sprite | null {
  if (o.important ? !o.boucle && !o.garder && actifs >= MAX_FX_IMPORTANTS : actifs >= MAX_FX) return null;
  const d = FX[id];
  const s = scene.add.sprite(x, y, `fx_${id}`);
  const k = (o.taille ?? d.l) / d.l;
  s.setScale(k).setDepth(o.profondeur ?? 70500).setAlpha((o.alpha ?? 1) * (o.boucle || o.garder ? 1 : transparence()));
  if (o.angle !== undefined) s.setRotation(o.angle);
  if (o.ajout) s.setBlendMode(Phaser.BlendModes.ADD);
  actifs++;
  s.once(Phaser.GameObjects.Events.DESTROY, () => { actifs--; });
  const cle = cleAnim(scene, id, o.teinte ?? 'blanc');
  s.play({ key: cle, repeat: o.boucle ? -1 : 0, yoyo: !!o.yoyo, timeScale: o.vitesse ?? 1 });
  if (!o.boucle && !o.garder) s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
  return s;
}

/** Un FX qui suit une Ombre (brûlure, armure brisée…) tant que suivre() le veut. */
export class StatutsFx {
  private suivis = new Map<object, Phaser.GameObjects.Sprite>();
  constructor(private scene: Phaser.Scene, private id: FxId, private o: OptionsFx & { dy?: number }) {}

  maj(cibles: Iterable<{ cle: object; x: number; y: number; actif: boolean; taille?: number }>) {
    const vus = new Set<object>();
    for (const c of cibles) {
      if (!c.actif) continue;
      vus.add(c.cle);
      let s = this.suivis.get(c.cle);
      if (!s) {
        const n = jouerFx(this.scene, this.id, c.x, c.y, { ...this.o, boucle: true, taille: c.taille ?? this.o.taille });
        if (!n) continue;
        s = n;
        this.suivis.set(c.cle, s);
      }
      s.setPosition(c.x, c.y + (this.o.dy ?? 0)).setDepth(c.y + 8);
    }
    for (const [cle, s] of this.suivis) if (!vus.has(cle)) { s.destroy(); this.suivis.delete(cle); }
  }

  detruire() { for (const s of this.suivis.values()) s.destroy(); this.suivis.clear(); }
}
