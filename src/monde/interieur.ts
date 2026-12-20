// L'intérieur de ta maison (World of Solaria, Interiors) : plafond sombre autour, mur de deux tuiles, parquet,
// porte en bas au milieu. La pièce grandit avec le niveau de la maison ; murs et sols se choisissent dans le panneau.
import Phaser from 'phaser';
import type { Carte } from './carte.ts';
import { cleAutotile } from './autotile.ts';
import { TUILE } from './commun.ts';
import { DECORATION, NIVEAUX_MAISON } from '../data/maison.ts';

/** Plan de la pièce : mêmes champs qu'une carte, pour réutiliser la pose des meubles du Monde. */
export function carteInterieur(niveau: number): Carte & { porte: { tx: number; ty: number } } {
  const piece = NIVEAUX_MAISON[Math.max(1, Math.min(niveau, NIVEAUX_MAISON.length - 1))].piece;
  const l = piece.l + 2, h = piece.h + 2;
  const terre = new Uint8Array(l * h), tuiles = new Int16Array(l * h).fill(-1);
  // Rangée 0 : plafond ; rangées 1 et 2 : mur ; puis le parquet ; dernière rangée : plafond avec la porte.
  for (let y = 3; y < h - 1; y++) for (let x = 1; x < l - 1; x++) { terre[y * l + x] = 1; tuiles[y * l + x] = 0; }
  const porte = { tx: Math.floor(l / 2), ty: h - 1 };
  terre[porte.ty * l + porte.tx] = 1;
  return {
    l, h, terre, tuiles, objets: [], portails: [], chantiers: [], creatures: [], esprit: null, decors: [], clairieres: [], maisons: [],
    depart: { tx: porte.tx, ty: porte.ty - 1 }, porte,
  };
}

/** Dessine la pièce et renvoie le calque de collision (murs et plafond). */
export function dessinerInterieur(scene: Phaser.Scene, carte: Carte & { porte: { tx: number; ty: number } }, mur: string, sol: string) {
  const { l, h, terre } = carte;
  const map = scene.make.tilemap({ tileWidth: TUILE, tileHeight: TUILE, width: l, height: h });
  const tsSols = map.addTilesetImage('sols', 'solaria_int_sols', TUILE, TUILE, 0, 0)!;
  const tsMurs = map.addTilesetImage('murs', 'solaria_int_murs', TUILE, TUILE, 0, 0)!;
  const tsPlafond = map.addTilesetImage('plafond', 'solaria_int_plafond', TUILE, TUILE, 0, 0)!;
  const couche = (n: string, ts: Phaser.Tilemaps.Tileset, p: number) => map.createBlankLayer(n, ts)!.setDepth(p);
  const cSol = couche('sol', tsSols, -8), cMur = couche('mur', tsMurs, -7), cPlafond = couche('plafond', tsPlafond, 5000);
  const bord = map.createBlankLayer('bord', tsPlafond)!;
  const [sc, sr] = DECORATION[sol]?.tuile ?? [0, 5];
  const [mc, mr] = DECORATION[mur]?.tuile ?? [0, 3];
  const estMur = (x: number, y: number) => (y === 1 || y === 2) && x >= 1 && x < l - 1;
  const plafond = (x: number, y: number) => x < 0 || y < 0 || x >= l || y >= h || (!terre[y * l + x] && !estMur(x, y));
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    if (terre[y * l + x]) cSol.putTileAt(sr * 8 + sc, x, y);
    else if (estMur(x, y)) { cMur.putTileAt((mr + y - 1) * 16 + mc + ((x - 1) % 2), x, y); bord.putTileAt(0, x, y); }
    else { cPlafond.putTileAt(cleAutotile(plafond, x, y), x, y); bord.putTileAt(0, x, y); }
  }
  bord.setCollision(0).setVisible(false);
  // Le seuil : un paillasson et la lumière du dehors.
  const px = carte.porte.tx * TUILE + 8, py = carte.porte.ty * TUILE;
  scene.add.rectangle(px, py + 8, 16, 16, 0xf6e7b0, 0.9).setDepth(-6);
  scene.add.rectangle(px, py - 4, 20, 8, 0xb5563f, 0.9).setDepth(-5);
  scene.cameras.main.setBackgroundColor('#1b1522');
  return bord;
}
