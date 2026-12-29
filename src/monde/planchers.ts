// Ce qui bloque autour des bâtiments, et à Port-Fanal leurs planchers. Leurs sprites montrent, à plat, des terrasses de planches vues du dessus :
// dessinées comme un mur, elles recouvraient le joueur qui passait à côté (il avait l'air de marcher sous le sol).
// - L'Entrepôt a une vraie terrasse : on marche dessus. Son sprite est découpé en trois : le plancher (sous tout le monde),
//   les murs, puis l'auvent et ses poteaux (devant qui se tient sous le porche).
// - Les autres (escaliers, pontons à rambarde, porches étroits) bloquent sur toute leur largeur : on en fait le tour.
import Phaser from 'phaser';
import { OBJETS_VILLE, type NomVille } from '../data/ville-planche.ts';

/** Un rectangle [x, y, l, h] en pixels, dans le sprite du bâtiment. */
type Rect = readonly [number, number, number, number];

interface Terrasse {
  sol: Rect[];
  murs: Rect;
  /** Le pied des murs : plus bas, on est devant eux. */
  piedMurs: number;
  devant: Rect[];
  /** Le pied des poteaux de l'auvent. */
  piedDevant: number;
  bloque: Rect[];
}

const TERRASSES: Partial<Record<NomVille, Terrasse>> = {
  entrepot: {
    sol: [[0, 51, 16, 80], [160, 51, 32, 80], [16, 115, 144, 16]],
    murs: [16, 0, 144, 115], piedMurs: 115,
    devant: [[16, 78, 144, 21], ...[18, 58, 82, 122, 154].map((x): Rect => [x, 99, 4, 28])], piedDevant: 127,
    bloque: [[14, 72, 148, 43]],
  },
};

/** Les côtés d'un bâtiment qui montent plus haut que ses murs du bas : escalier extérieur, ponton sur pilotis. */
const COTES: Partial<Record<NomVille, Rect[]>> = {
  hotel: [[0, 50, 18, 69]],
  maison_rouge: [[62, 57, 18, 67]],
  cafe: [[0, 51, 18, 85]],
  capitainerie: [[0, 27, 80, 84]],
};

/** Le nom d'un sprite de la planche de la ville, reconnu à son rectangle. */
export function nomVille(px: readonly number[]): NomVille | undefined {
  return (Object.keys(OBJETS_VILLE) as NomVille[]).find((n) => OBJETS_VILLE[n].every((c, k) => c === px[k]));
}

/** Pose un bâtiment de la ville, le pied au milieu en (x, bas), en autant d'images qu'il faut pour marcher sur sa terrasse.
 * `coupe` : hauteur cachée en haut du sprite (un chantier qui se relève). */
export function poserBatiment(scene: Phaser.Scene, nom: NomVille, cadre: string, x: number, bas: number, coupe = 0): Phaser.GameObjects.Image[] {
  const [, , l, h] = OBJETS_VILLE[nom];
  const morceau = ([rx, ry, rl, rh]: Rect, profondeur: number) => {
    const y0 = Math.max(ry, coupe);
    return scene.add.image(x, bas, 'ville_objets', cadre).setOrigin(0.5, 1).setDepth(profondeur)
      .setCrop(rx, y0, rl, Math.max(0, ry + rh - y0)).setVisible(ry + rh > y0);
  };
  const t = TERRASSES[nom];
  if (!t) return [morceau([0, 0, l, h], bas)];
  const haut = bas - h;
  return [
    ...t.sol.map((r) => morceau(r, -3)),
    morceau(t.murs, haut + t.piedMurs),
    ...t.devant.map((r) => morceau(r, haut + t.piedDevant)),
  ];
}

/** Ce qui bloque le passage. `hm` : la hauteur des murs du bas, pour un bâtiment sans terrasse. */
export function bloquerBatiment(scene: Phaser.Scene, nom: NomVille, x: number, bas: number, hm: number, bloquants: Phaser.GameObjects.Zone[]) {
  const [, , l, h] = OBJETS_VILLE[nom];
  const rects = TERRASSES[nom]?.bloque ?? [[0, h - hm - 2, l, hm] as const, ...(COTES[nom] ?? [])];
  for (const [rx, ry, rl, rh] of rects) {
    const z = scene.add.zone(x - l / 2 + rx + rl / 2, bas - h + ry + rh / 2, rl, rh);
    scene.physics.add.existing(z, true);
    bloquants.push(z);
  }
}

/** Hors de la ville : les murs d'une façade, de leur premier à leur dernier pixel plein près du sol, là où les ombres et le
 * débord du toit ne comptent pas. Un bloc plus étroit que les murs laissait marcher sous leurs bords. */
export function bloquerFacade(scene: Phaser.Scene, img: Phaser.GameObjects.Image, x: number, bas: number, hm: number, bloquants: Phaser.GameObjects.Zone[], pied = 0) {
  const [g, d] = largeurMurs(img.frame, pied);
  const z = scene.add.zone(x - img.frame.cutWidth / 2 + (g + d) / 2, bas - hm / 2 - 2, d - g, hm);
  scene.physics.add.existing(z, true);
  bloquants.push(z);
}

const murs = new Map<string, [number, number]>();
function largeurMurs(f: Phaser.Textures.Frame, pied: number): [number, number] {
  const cle = `${f.texture.key}:${f.name}`;
  const connu = murs.get(cle);
  if (connu) return connu;
  const l = f.cutWidth, h = 16; // assez haut pour les ailes en retrait (la Scierie)
  const toile = document.createElement('canvas');
  toile.width = l; toile.height = h;
  const c = toile.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY + f.cutHeight - pied - 22, l, h, 0, 0, l, h);
  const px = c.getImageData(0, 0, l, h).data;
  let g = l, d = 0;
  for (let k = 3; k < px.length; k += 4) if (px[k] > 250) { const x = (k >> 2) % l; g = Math.min(g, x); d = Math.max(d, x + 1); }
  const r: [number, number] = d > g ? [g, d] : [0, l];
  murs.set(cle, r);
  return r;
}
