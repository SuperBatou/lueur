// Fabrique une icône 32 px par ressource depuis la planche Shikashi (32 px) ou la planche Retro (16 px agrandie ×2),
// recolorée si besoin.
// Les mêmes canvas servent à l'interface (data URL) et au monde Phaser (textures « icone:<id> »).
import { RESSOURCES } from '../data/ressources.ts';
import { METIERS } from '../data/quetes.ts';
import { ICONES_SORTS, PASSIFS } from '../data/songes.ts';
import { EVENEMENTS, FAVEURS, OBJETS_NUIT, PACTES } from '../data/nuit.ts';
import type { Recolor } from '../data/types.ts';
import { COULEUR_TYPE, runeDe } from '../data/runes.ts';
import { APTITUDES, TALENTS } from '../data/talents.ts';

const COLONNES = 16;
export const ICONES = new Map<string, { canvas: HTMLCanvasElement; url: string }>();

function hexVersRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** « Coloriser » : garde la luminosité de chaque pixel, prend la teinte de la couleur cible. */
function recolorer(ctx: CanvasRenderingContext2D, r: Recolor) {
  const img = ctx.getImageData(0, 0, 32, 32);
  const d = img.data;
  const [cr, cg, cb] = hexVersRgb(r.couleur);
  const lumCible = (0.299 * cr + 0.587 * cg + 0.114 * cb) / 255;
  const force = r.force ?? 0.85;
  for (let k = 0; k < d.length; k += 4) {
    if (d[k + 3] === 0) continue;
    const lum = (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]) / 255;
    if (lum < 0.13) continue; // on garde le contour sombre intact
    if (r.metal) {
      // Seule la lame (pixels gris) prend la couleur du métal : le manche en bois garde la sienne.
      const max = Math.max(d[k], d[k + 1], d[k + 2]), min = Math.min(d[k], d[k + 1], d[k + 2]);
      if (max > 0 && (max - min) / max > 0.28) continue;
    }
    const f = lum / Math.max(0.2, lumCible);
    const nr = Math.min(255, cr * f), ng = Math.min(255, cg * f), nb = Math.min(255, cb * f);
    d[k] = d[k] + (nr - d[k]) * force;
    d[k + 1] = d[k + 1] + (ng - d[k + 1]) * force;
    d[k + 2] = d[k + 2] + (nb - d[k + 2]) * force;
  }
  ctx.putImageData(img, 0, 0);
}

/** source : [planche, x, y, côté] de la case à copier dans un carré de 32 px. */
function decouper(source: [HTMLImageElement, number, number, number], recolor?: Recolor) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  const [planche, x, y, cote] = source;
  ctx.drawImage(planche, x, y, cote, cote, 0, 0, 32, 32);
  if (recolor) recolorer(ctx, recolor);
  return { canvas: c, url: c.toDataURL() };
}

/** Icône de rune : une pierre sombre cerclée de la couleur de son type, le symbole gravé au milieu. */
function iconeRune(planche: HTMLImageElement, id: string) {
  const r = runeDe(id)!;
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d')!;
  const couleur = COULEUR_TYPE[r.type];
  g.fillStyle = '#2b2340';
  g.strokeStyle = couleur;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(8, 2); g.lineTo(24, 2); g.lineTo(30, 8); g.lineTo(30, 24); g.lineTo(24, 30); g.lineTo(8, 30); g.lineTo(2, 24); g.lineTo(2, 8); g.closePath();
  g.fill(); g.stroke();
  g.globalAlpha = 0.25; g.fillStyle = couleur; g.fillRect(4, 4, 24, 3); g.globalAlpha = 1;
  g.imageSmoothingEnabled = true;
  g.drawImage(planche, (r.symbole % COLONNES) * 32, Math.floor(r.symbole / COLONNES) * 32, 32, 32, 5, 5, 22, 22);
  // Rang II à V : de petites étoiles dorées en bas à droite.
  for (let k = 0; k < (r.rang ?? 1) - 1; k++) {
    const x = 26 - k * 6.5, y = 26;
    g.fillStyle = '#1b1630'; g.fillRect(x - 3, y - 3, 7, 7);
    g.fillStyle = '#ffd34a'; g.fillRect(x - 2, y, 5, 1); g.fillRect(x, y - 2, 1, 5); g.fillRect(x - 1, y - 1, 3, 3);
  }
  return { canvas: c, url: c.toDataURL() };
}

async function charger(url: string) {
  const im = new Image();
  im.src = url;
  await im.decode();
  return im;
}

export async function preparerIcones(urlPlanche: string, urlRetro: string, urlMeubles: string, urlOcean: string, urlMeublesAube: string, urlVille: string, urlTrophees: string, urlSecrets: string, urlPierres: string, urlEveils: string) {
  const [shikashi, retro, meubles, ocean, aube, ville, trophees, secrets, pierres, eveils] = await Promise.all([
    charger(urlPlanche), charger(urlRetro), charger(urlMeubles), charger(urlOcean), charger(urlMeublesAube), charger(urlVille), charger(urlTrophees), charger(urlSecrets), charger(urlPierres), charger(urlEveils),
  ]);
  const S = (index: number): [HTMLImageElement, number, number, number] =>
    [shikashi, (index % COLONNES) * 32, Math.floor(index / COLONNES) * 32, 32];
  for (const r of RESSOURCES) {
    if (r.categorie === 'rune' && runeDe(r.id)) { ICONES.set(r.id, iconeRune(shikashi, r.id)); continue; }
    // Port-Fanal (v1.6) : sa planche passe avant tout le reste, sans recoloriage (les icônes sont déjà dans leur couleur).
    if (r.ville !== undefined) { ICONES.set(r.id, decouper([ville, (r.ville % COLONNES) * 32, Math.floor(r.ville / COLONNES) * 32, 32])); continue; }
    const source: [HTMLImageElement, number, number, number] = r.meuble !== undefined ? (r.meuble >= 400 ? [pierres, (r.meuble - 400) * 32, 0, 32] : r.meuble >= 300 ? [secrets, (r.meuble - 300) * 32, 0, 32] : r.meuble >= 200 ? [trophees, (r.meuble - 200) * 32, 0, 32] : r.meuble >= 100 ? [aube, (r.meuble - 100) * 32, 0, 32] : [meubles, r.meuble * 32, 0, 32])
      : r.ocean ? [ocean, r.ocean[1] * 16, r.ocean[0] * 16, 16]
      : r.retro ? [retro, r.retro[1] * 16, r.retro[0] * 16, 16] : S(r.icone);
    ICONES.set(r.id, decouper(source, r.recolor));
  }
  for (const [id, m] of Object.entries(METIERS)) ICONES.set(`metier:${id}`, decouper(S(m.icone)));
  for (const x of TALENTS) ICONES.set(`talent:${x.id}`, decouper(S(x.icone)));
  for (const a of APTITUDES) ICONES.set(`aptitude:${a.id}`, decouper(S(a.icone)));
  ICONES.set('souffle', decouper(S(336)));
  ICONES.set('portail', decouper(S(62)));
  ICONES.set('serie', decouper(S(66)));
  ICONES.set('quete', decouper(S(218)));
  ICONES.set('codex', decouper(S(216)));
  ICONES.set('sac', decouper(S(160)));
  ICONES.set('offrande', decouper(S(204)));
  ICONES.set('chantier', decouper(S(164)));
  ICONES.set('carnet', decouper(S(68)));
  ICONES.set('profil', decouper(S(20)));
  ICONES.set('gloire', decouper([retro, 11 * 16, 15 * 16, 16]));
  ICONES.set('coeur', decouper(S(6)));
  ICONES.set('inspiration', decouper(S(63)));
  ICONES.set('options', decouper(S(38)));
  ICONES.set('songes', decouper(S(212)));
  for (let n = 1; n <= 6; n++) ICONES.set(`pierre_eveil:${n}`, decouper([eveils, (n - 1) * 32, 0, 32]));
  ICONES.set('meuble', decouper([meubles, 3 * 32, 0, 32]));
  for (const s of ICONES_SORTS) ICONES.set(`sort:${s.id}`, decouper(S(s.icone), s.couleur ? { couleur: s.couleur, force: 0.7 } : undefined));
  ICONES.set('nuit:lune', decouper(S(346)));
  for (const o of OBJETS_NUIT) ICONES.set(`nuit:${o.id}`, decouper(S(o.icone)));
  for (const f of FAVEURS) ICONES.set(`faveur:${f.cle}`, decouper(S(f.icone)));
  for (const p of PACTES) ICONES.set(`pacte:${p.id}`, decouper(S(p.icone)));
  for (const e of EVENEMENTS) ICONES.set(`evenement:${e.id}`, decouper(S(e.icone)));
  for (const p of PASSIFS) ICONES.set(`passif:${p.id}`, decouper(S(p.icone)));
}

export function urlIcone(id: string) {
  return ICONES.get(id)?.url ?? ICONES.get('eclat')?.url ?? '';
}
