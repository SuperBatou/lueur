// Autotiles « RPG Maker » précalculés par tools/solaria.py : 625 tuiles de 16 px (25 × 25) par planche.
// Chaque quart (8 px) d'une tuile prend l'un de cinq dessins selon ses voisins : coin extérieur, bord vertical,
// bord horizontal, coin intérieur ou plein. La clé d'une tuile vaut hg*125 + hd*25 + bg*5 + bd.

/** Index de la tuile (0 à 624) pour la case (x, y), `meme` disant si une case porte le même terrain. */
export function cleAutotile(meme: (x: number, y: number) => boolean, x: number, y: number): number {
  const q = (v: boolean, h: boolean, d: boolean) => (!v && !h ? 0 : !v ? 1 : !h ? 2 : !d ? 3 : 4);
  const n = meme(x, y - 1), s = meme(x, y + 1), o = meme(x - 1, y), e = meme(x + 1, y);
  return q(n, o, meme(x - 1, y - 1)) * 125 + q(n, e, meme(x + 1, y - 1)) * 25 + q(s, o, meme(x - 1, y + 1)) * 5 + q(s, e, meme(x + 1, y + 1));
}

/** La tuile pleine (aucun bord). */
export const AUTOTILE_PLEIN = 624;
