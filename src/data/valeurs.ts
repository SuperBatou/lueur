// Ce que vaut chaque matière à Port-Fanal, en sous (v1.6) : le prix que trouve « juste » un client ordinaire.
// Matières brutes : selon leur palier et leur catégorie. Objets fabriqués : la valeur de leurs ingrédients,
// plus le travail (×1,3, et un peu plus pour les recettes de haut niveau). Calculé une fois, sans table à tenir.
import { RECETTES } from './recettes.ts';
import { RESSOURCE } from './ressources.ts';
import { POISSONS_ETANG, POISSONS_GLACE, POISSONS_MER } from './peche.ts';
import { familleDe } from './boutique.ts';

const BRUT_PAR_PALIER = [0, 3, 8, 20, 50];
const PAR_CATEGORIE: Record<string, number> = { essence: 3, songe: 2.5, collection: 4, animal: 1.4, vegetal: 1, bois: 1, mineral: 1.1 };
const FORCEES: Record<string, number> = {
  eclat: 25, sou: 1,
  charbon: 3, // se ramasse surtout : son prix ne suit pas la recette du charbon de bois
  ferraille: 4, argile: 3, calcaire: 3, caoutchouc: 7, minerai_or: 16, minerai_argent: 10, cristal_lueur: 90,
  poussiere_songe: 2, larme_ombre: 30, cristal_reve: 120, eclat_runique: 60,
};
const POISSONS = new Map([...POISSONS_ETANG, ...POISSONS_GLACE, ...POISSONS_MER].map((p) => [p.id, p]));

const memo = new Map<string, number>();

export function valeurDe(id: string, pile: Set<string> = new Set()): number {
  const deja = memo.get(id);
  if (deja !== undefined) return deja;
  let v: number;
  if (FORCEES[id] !== undefined) v = FORCEES[id];
  else if (POISSONS.has(id)) {
    const p = POISSONS.get(id)!;
    v = Math.round((6 + p.valeur * 9 + (p.eclats ?? 0) * 12) * (p.rare ? 1.5 : 1));
  } else {
    const r = RESSOURCE[id];
    const recette = RECETTES.find((x) => x.produit === id);
    if (recette && !pile.has(id)) {
      pile.add(id);
      const cout = Object.entries(recette.entrees).reduce((s, [e, q]) => s + valeurDe(e, pile) * q, 0);
      pile.delete(id);
      v = Math.max(1, Math.round((cout / recette.quantite) * (1.3 + recette.niveau * 0.01)));
    } else {
      const precieux = familleDe(id) === 'precieux' ? 3 : 1;
      v = Math.round(BRUT_PAR_PALIER[r?.palier ?? 1] * (PAR_CATEGORIE[r?.categorie ?? ''] ?? 1.5) * precieux);
    }
  }
  memo.set(id, v);
  return v;
}
