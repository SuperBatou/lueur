// Bourg d'Aube en World of Solaria : sol d'herbe, eau animée en autotile, chemins de terre et place pavée.
// Les autres royaumes gardent leur sol Sprout Lands (voir Monde.create).
import Phaser from 'phaser';
import type { Carte } from './carte.ts';
import { cleAutotile } from './autotile.ts';
import { TUILE } from './commun.ts';

/** Planches de l'autotile d'eau : 3 images de 25 colonnes côte à côte (1200 × 400). */
const indexEau = (cle: number, image: number) => Math.floor(cle / 25) * 75 + image * 25 + (cle % 25);

/** Dessine le sol du Bourg et renvoie le calque invisible qui bloque l'eau. */
export function dessinerSolBourg(scene: Phaser.Scene, carte: Carte, solSprout: string): Phaser.Tilemaps.TilemapLayer {
  const { l, h, terre } = carte;
  const chemins = carte.chemins ?? new Uint8Array(l * h);
  const estTerre = (x: number, y: number) => x >= 0 && y >= 0 && x < l && y < h && terre[y * l + x] === 1;
  const estEau = (x: number, y: number) => !estTerre(x, y);
  const chemin = (x: number, y: number) => x >= 0 && y >= 0 && x < l && y < h && chemins[y * l + x] >= 1;
  const dalle = (x: number, y: number) => x >= 0 && y >= 0 && x < l && y < h && chemins[y * l + x] === 2;

  // Le large : une eau pleine qui ondule, au-delà de la carte.
  const large = scene.add.tileSprite(-320, -320, l * TUILE + 640, h * TUILE + 640, 'solaria_eau_large', 0).setOrigin(0).setDepth(-12);

  const map = scene.make.tilemap({ tileWidth: TUILE, tileHeight: TUILE, width: l, height: h });
  const tsEau = map.addTilesetImage('eau', 'solaria_eau', TUILE, TUILE, 0, 0)!;
  const tsHerbe = map.addTilesetImage('herbe', 'solaria_herbe', TUILE, TUILE, 0, 0)!;
  const tsChemin = map.addTilesetImage('chemin', 'solaria_chemin', TUILE, TUILE, 0, 0)!;
  const tsDalles = map.addTilesetImage('dalles', 'solaria_dalles', TUILE, TUILE, 0, 0)!;
  const tsBord = map.addTilesetImage('bord', solSprout, TUILE, TUILE, 0, 0)!;
  const eaux = [0, 1, 2].map((n) => map.createBlankLayer(`eau${n}`, tsEau)!.setDepth(-11).setVisible(n === 0));
  const herbe = map.createBlankLayer('herbe', tsHerbe)!.setDepth(-8);
  const terreBattue = map.createBlankLayer('chemin', tsChemin)!.setDepth(-7);
  const place = map.createBlankLayer('dalles', tsDalles)!.setDepth(-6);
  const bord = map.createBlankLayer('bord', tsBord)!;

  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    if (estEau(x, y)) {
      const cle = cleAutotile(estEau, x, y);
      eaux.forEach((c, n) => c.putTileAt(indexEau(cle, n), x, y));
      bord.putTileAt(12, x, y);
      continue;
    }
    // Herbe : surtout la variante unie, parfois une touffe ou des fleurettes (tirage fixe par case).
    const v = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    herbe.putTileAt(v % 11 === 0 ? 1 : v % 13 === 0 ? 2 : 0, x, y);
    if (chemin(x, y)) terreBattue.putTileAt(cleAutotile(chemin, x, y), x, y);
    if (dalle(x, y)) place.putTileAt(cleAutotile(dalle, x, y), x, y);
  }
  bord.setCollision(12).setVisible(false);

  let image = 0;
  scene.time.addEvent({
    delay: 420, loop: true, callback: () => {
      image = (image + 1) % 3;
      eaux.forEach((c, n) => c.setVisible(n === image));
      large.setFrame(image);
    },
  });
  return bord;
}

/** L'étang du Bourg : vase brune tant qu'il n'est pas curé, roseaux sur la rive, ponton de planches à la 2e étape. */
export function dessinerEtang(scene: Phaser.Scene, carte: Carte, etape: number) {
  const e = carte.etang;
  if (!e) return;
  const cx = e.cx * TUILE, cy = e.cy * TUILE;
  if (etape < 1) {
    scene.add.ellipse(cx, cy, e.rx * 2 * TUILE + 8, e.ry * 2 * TUILE + 8, 0x5d4a2c, 0.72).setDepth(-5);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      scene.add.ellipse(cx + Math.cos(a) * e.rx * TUILE * 0.55, cy + Math.sin(a) * e.ry * TUILE * 0.5, 10 + (k % 3) * 4, 4, 0x3f3220, 0.6).setDepth(-5);
    }
  } else {
    // Quelques nénuphars et des reflets.
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.4;
      const n = scene.add.ellipse(cx + Math.cos(a) * e.rx * TUILE * 0.6, cy + Math.sin(a) * e.ry * TUILE * 0.55, 9, 6, 0x5f9b45).setDepth(-5);
      if (k % 2) scene.add.circle(n.x + 2, n.y - 1, 1.5, 0xf2a7c3).setDepth(-5);
      scene.tweens.add({ targets: n, y: n.y + 1, duration: 1600 + k * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }
}

/** Cases du ponton (de la rive vers le milieu de l'étang), franchissables une fois construit. */
export function casesPonton(carte: Carte): { tx: number; ty: number }[] {
  const e = carte.etang;
  if (!e) return [];
  return [1, 2, 3].map((n) => ({ tx: e.rive.tx, ty: e.rive.ty - n }));
}
