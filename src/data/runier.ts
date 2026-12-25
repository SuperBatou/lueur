// Barnabé, le marchand de runes (v1.2). Il vend des runes (dont cinq qu'on ne sait pas graver), il en rachète,
// et il fond trois runes pareilles en une seule, d'un rang plus haut (de II à V).
// Ce qu'il vend : ses raretés, toujours, et un étal du jour tiré parmi les runes dont on connaît la recette.
import { RANG_MAX, RUNES, baseRune, idRang, rangRune, runeDe } from './runes.ts';

export const PNJ_RUNIER = 'barnabe';
export const ETAL_TAILLE = 6;
/** L'étal du jour est moins cher. */
export const REMISE_ETAL = 0.2;

/** Prix d'une rune neuve (rang I). */
export function prixRune(id: string, remise = 0): Record<string, number> {
  const r = runeDe(baseRune(id));
  if (!r) return {};
  const p: Record<string, number> = r.rarete === 1 ? { poussiere_songe: 40 } : r.rarete === 2 ? { poussiere_songe: 90, eclat_runique: 1 } : { poussiere_songe: 180, eclat_runique: 3 };
  if (r.exclusive) { p.poussiere_songe = Math.round(p.poussiere_songe * 1.5); p.larme_ombre = 2; }
  if (remise) p.poussiere_songe = Math.round(p.poussiere_songe * (1 - remise));
  return p;
}

/** Ce que Barnabé donne pour une rune (une rune de rang II en vaut trois). */
export function rachatRune(id: string): Record<string, number> {
  const r = runeDe(id);
  if (!r) return {};
  const fois = Math.pow(3, rangRune(id) - 1);
  const p = prixRune(id);
  const res: Record<string, number> = { poussiere_songe: Math.round(p.poussiere_songe * 0.35) * fois };
  if (p.eclat_runique && rangRune(id) > 1) res.eclat_runique = Math.ceil(p.eclat_runique * fois / 3);
  return res;
}

/** Fondre trois runes de rang r en une de rang r + 1 : ce qu'il faut en plus des trois runes. */
export function coutFusion(id: string): Record<string, number> | null {
  const rang = rangRune(id);
  if (rang >= RANG_MAX || !runeDe(id)) return null;
  return [
    { poussiere_songe: 20, eclat_runique: 1 }, { poussiere_songe: 60, eclat_runique: 3 },
    { poussiere_songe: 200, eclat_runique: 6 }, { poussiere_songe: 600, eclat_runique: 12, cristal_reve: 1 },
  ][rang - 1];
}
export const RUNES_PAR_FUSION = 3;
/** Les runes d'une liste qu'on peut fondre tout de suite : trois pareilles, pas encore au plus haut rang. */
export function fusionsPossibles(runes: string[]): string[] {
  const n = new Map<string, number>();
  for (const id of runes) n.set(id, (n.get(id) ?? 0) + 1);
  return [...n].filter(([id, x]) => x >= RUNES_PAR_FUSION && rangRune(id) < RANG_MAX).map(([id]) => id);
}
export function produitFusion(id: string) { return idRang(baseRune(id), rangRune(id) + 1); }

/** Les raretés de Barnabé : les runes qu'on ne sait pas graver. */
export const RARETES = RUNES.filter((r) => r.exclusive).map((r) => r.id);

/** Petit hachage stable d'une chaîne (pour l'étal du jour). */
function hacher(t: string) {
  let h = 2166136261;
  for (let k = 0; k < t.length; k++) { h ^= t.charCodeAt(k); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** L'étal du jour : six runes tirées parmi celles qu'on sait graver, les mêmes toute la journée. */
export function etalDuJour(jour: string, connues: string[]): string[] {
  const liste = [...connues].sort();
  let h = hacher(`etal:${jour}`);
  for (let k = liste.length - 1; k > 0; k--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (k + 1);
    [liste[k], liste[j]] = [liste[j], liste[k]];
  }
  return liste.slice(0, ETAL_TAILLE);
}
