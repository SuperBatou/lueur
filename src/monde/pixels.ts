// Petites textures en pixel art dessinées par le jeu (aucune planche ne les a) :
// grappes de cristaux et stalagmites des Grottes, colonnes de marbre et d'or de la Nef.
import Phaser from 'phaser';

type RVB = [number, number, number];
const rvb = (c: number): RVB => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const melange = (a: RVB, b: RVB, t: number): RVB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const NOIR: RVB = [12, 8, 28], BLANC: RVB = [255, 255, 255];

/** Une texture dessinée pixel par pixel (une seule fois par clé). */
function dessiner(scene: Phaser.Scene, cle: string, l: number, h: number, peindre: (px: (x: number, y: number, c: RVB, a?: number) => void) => void) {
  if (scene.textures.exists(cle)) return cle;
  const tex = scene.textures.createCanvas(cle, l, h)!;
  const c = tex.getContext();
  const img = c.createImageData(l, h);
  const px = (x: number, y: number, couleur: RVB, a = 255) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= l || y >= h) return;
    const k = (y * l + x) * 4;
    img.data[k] = couleur[0]; img.data[k + 1] = couleur[1]; img.data[k + 2] = couleur[2]; img.data[k + 3] = a;
  };
  peindre(px);
  c.putImageData(img, 0, 0);
  tex.refresh();
  return cle;
}

/** Un hasard reproductible pour une texture. */
function graine(n: number) {
  let s = n >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/** Un éclat de cristal : un prisme à pointe, face gauche claire, face droite sombre, liseré foncé. */
function eclat(px: (x: number, y: number, c: RVB, a?: number) => void, cx: number, base: number, l: number, h: number, penche: number, c: RVB, ombre: number) {
  const fonce = melange(c, NOIR, 0.45 + ombre), moyen = melange(c, NOIR, ombre * 0.6), clair = melange(c, BLANC, 0.35 - ombre * 0.3), bord = melange(c, NOIR, 0.78);
  const pointe = Math.max(2, Math.round(l * 0.9));
  const demi = l / 2;
  for (let y = 0; y < h; y++) {
    const t = y / h;                          // 0 : pointe, 1 : base
    const largeur = y < pointe ? demi * (y + 1) / pointe : demi;
    const x0 = cx + penche * (1 - t) - largeur, x1 = cx + penche * (1 - t) + largeur;
    const yy = base - h + y;
    for (let x = Math.round(x0); x <= Math.round(x1); x++) {
      const bordure = x === Math.round(x0) || x === Math.round(x1) || y === 0;
      const milieu = cx + penche * (1 - t);
      let couleur = bordure ? bord : x < milieu - 0.5 ? clair : x <= milieu + 0.5 ? moyen : fonce;
      // Un reflet le long de l'arête gauche, et une bande plus claire au milieu de la face sombre.
      if (!bordure && x === Math.round(x0) + 1 && y > 1 && y < h - 2) couleur = melange(clair, BLANC, 0.55);
      px(x, yy, couleur);
    }
  }
}

/** Une grappe de cristaux qui pousse d'un socle de roche (l × h px). */
export function textureGrappe(scene: Phaser.Scene, couleur: number, taille: 1 | 2 | 3, n: number) {
  const l = [18, 28, 40][taille - 1], h = [22, 34, 52][taille - 1];
  return dessiner(scene, `grappe_${couleur.toString(16)}_${taille}_${n}`, l, h, (px) => {
    const r = graine(couleur ^ (taille * 7919) ^ (n * 104729));
    const c = rvb(couleur);
    const nb = 2 + taille + Math.floor(r() * 2);
    const eclats = Array.from({ length: nb }, (_, k) => {
      const centre = k === 0;
      const hh = Math.round((centre ? 0.85 : 0.4 + r() * 0.4) * (h - 4));
      return { cx: l / 2 + (centre ? 0 : (r() - 0.5) * (l - 8)), hh, ll: Math.max(3, Math.round(hh / (3 + r()))), penche: centre ? (r() - 0.5) * 2 : (r() - 0.5) * hh * 0.5, ombre: centre ? 0 : 0.15 + r() * 0.15 };
    });
    // Les plus grands derrière.
    eclats.sort((a, b) => b.hh - a.hh);
    for (const e of eclats) eclat(px, e.cx, h - 3, e.ll, e.hh, e.penche, c, e.ombre);
    // Le socle : quelques cailloux sombres.
    const roc: RVB = [52, 50, 78], rocClair: RVB = [84, 82, 116];
    for (let x = 2; x < l - 2; x++) {
      const hauteur = 1 + Math.round(r() * 2);
      for (let y = 0; y < hauteur; y++) px(x, h - 1 - y, y === hauteur - 1 ? rocClair : roc);
    }
  });
}

/** Une stalagmite de roche (l × h px). */
export function textureStalagmite(scene: Phaser.Scene, couleur: number, n: number) {
  const r0 = graine(couleur ^ (n * 7349));
  const h = 18 + Math.round(r0() * 14), l = 14;
  return dessiner(scene, `stalagmite_${couleur.toString(16)}_${n}`, l, h, (px) => {
    const c = rvb(couleur);
    eclat(px, l / 2, h, 9 + Math.round(r0() * 3), h - 1, (r0() - 0.5) * 3, c, 0.2);
    if (r0() < 0.7) eclat(px, l / 2 + (r0() < 0.5 ? -4 : 4), h, 5, Math.round(h * 0.45), 0, c, 0.35);
  });
}

/** Une colonne de marbre à chapiteau et socle d'or (14 × 44 px). */
export function textureColonne(scene: Phaser.Scene, marbre: number, or: number, brisee = false) {
  const l = 14, h = brisee ? 26 : 44;
  return dessiner(scene, `colonne_${marbre.toString(16)}_${or.toString(16)}_${brisee ? 'b' : 'p'}`, l, h, (px) => {
    const m = rvb(marbre), o = rvb(or);
    const mClair = melange(m, BLANC, 0.5), mFonce = melange(m, NOIR, 0.35), mBord = melange(m, NOIR, 0.65);
    const oClair = melange(o, BLANC, 0.4), oFonce = melange(o, NOIR, 0.4), oBord = melange(o, NOIR, 0.7);
    const r = graine(marbre ^ or);
    // Socle (4 px) et chapiteau (5 px), d'or.
    const bande = (y0: number, y1: number, x0: number, x1: number) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const bord = y === y0 || y === y1 || x === x0 || x === x1;
        px(x, y, bord ? oBord : y === y0 + 1 ? oClair : x > (x0 + x1) / 2 + 2 ? oFonce : o);
      }
    };
    bande(h - 5, h - 1, 0, l - 1);
    const haut = brisee ? 0 : 6;
    if (!brisee) { bande(0, 3, 0, l - 1); bande(3, 5, 1, l - 2); }
    // Le fût : cannelures verticales, ombre à droite.
    for (let y = haut; y < h - 5; y++) for (let x = 2; x <= l - 3; x++) {
      const bord = x === 2 || x === l - 3;
      let c = bord ? mBord : x <= 4 ? mClair : x >= l - 5 ? mFonce : m;
      if (!bord && (x === 6 || x === 9) && y % 7 !== 0) c = melange(c, NOIR, 0.12);
      px(x, y, c);
    }
    if (brisee) {
      // Une cassure en dents de scie en haut.
      for (let x = 2; x <= l - 3; x++) {
        const creux = Math.round(r() * 3);
        for (let y = 0; y < creux; y++) px(x, y, [0, 0, 0], 0);
        px(x, creux, mBord);
      }
    }
  });
}

/** Le tapis étoilé de la Nef (tuile de 16 px) et son galon d'or (16 × 4 px). */
export function texturesTapis(scene: Phaser.Scene) {
  dessiner(scene, 'tapis_etoile', 16, 16, (px) => {
    const fond: RVB = [34, 28, 88], fond2: RVB = [40, 33, 100], or: RVB = [226, 186, 92], or2: RVB = [255, 238, 176], bleu: RVB = [140, 132, 222];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, ((x >> 3) + (y >> 3)) % 2 ? fond : fond2);
    const etoile = (cx: number, cy: number) => { px(cx, cy, or2); px(cx - 1, cy, or); px(cx + 1, cy, or); px(cx, cy - 1, or); px(cx, cy + 1, or); };
    etoile(4, 4); etoile(12, 12);
    px(12, 3, bleu); px(3, 12, bleu); px(8, 8, or);
  });
  dessiner(scene, 'tapis_bord', 16, 4, (px) => {
    const or: RVB = [214, 168, 72], clair: RVB = [255, 226, 140], fonce: RVB = [120, 84, 36];
    for (let x = 0; x < 16; x++) { px(x, 0, fonce); px(x, 1, clair); px(x, 2, or); px(x, 3, fonce); }
    px(4, 2, clair); px(12, 2, clair);
  });
}

/** Une pierre plate de pas japonais (11 à 15 × 7 à 9 px), un peu irrégulière. */
export function texturePierrePlate(scene: Phaser.Scene, n: number) {
  const r = graine(n * 2654435761);
  const l = 11 + Math.floor(r() * 5), h = 7 + Math.floor(r() * 3);
  return dessiner(scene, `pierre_plate_${n}`, l, h, (px) => {
    const base: RVB = [176, 180, 198], clair: RVB = [214, 218, 232], ombre: RVB = [128, 130, 156], bord: RVB = [72, 72, 100];
    const cx = (l - 1) / 2, cy = (h - 1) / 2, rx = l / 2, ry = h / 2;
    const dedans = (x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 0.92 + (((x * 7 + y * 13 + n) % 5) - 2) * 0.03;
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      if (!dedans(x, y)) continue;
      const bordure = !dedans(x - 1, y) || !dedans(x + 1, y) || !dedans(x, y - 1) || !dedans(x, y + 1);
      const c = bordure ? bord : (x - cx) + (y - cy) * 1.4 < -2.5 ? clair : (x - cx) + (y - cy) * 1.4 > 2 ? ombre : base;
      px(x, y, c);
    }
    if (r() < 0.5) px(Math.round(cx + 1), Math.round(cy), ombre);
  });
}

/** Trois petits pétales de cerisier de 5 × 5 px, sans contour (images 0 à 2 de la texture). */
export function texturePetales(scene: Phaser.Scene) {
  const cle = 'petales_pas';
  if (scene.textures.exists(cle)) return cle;
  const teintes: Record<string, RVB> = { a: [255, 226, 238], b: [255, 184, 212], c: [240, 142, 184] };
  const dessins = [
    ['.a.b.', 'aabbb', 'abbbc', '.bbc.', '..c..'],
    ['.....', '.aab.', 'abbbc', '.bcc.', '.....'],
    ['.....', '..ab.', '.abc.', '.bc..', '.....'],
  ];
  dessiner(scene, cle, 15, 5, (px) => {
    dessins.forEach((d, n) => d.forEach((ligne, y) => [...ligne].forEach((t, x) => { if (teintes[t]) px(n * 5 + x, y, teintes[t]); })));
  });
  const tex = scene.textures.get(cle);
  dessins.forEach((_, n) => tex.add(n, 0, n * 5, 0, 5, 5));
  return cle;
}
