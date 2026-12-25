// Améliorer les bâtons et réécrire les livres (v1.8). Chaque bâton (ou livre de sorts) a ses propres niveaux, payés en
// matières des Songes. Le grimoire équipé ajoute ses pages au bout du bâton : une page, c'est une case de plus et une rune
// offerte. On peut réécrire une page avec une rune du sac : elle y gagne un rang. Les nombres sont réglables ici.
import { RANG_MAX, baseRune, idRang, rangRune, type StatsBaton } from './runes.ts';

export type AmeliorationBaton = 'puissance' | 'mana' | 'cadence' | 'case' | 'eveil';
export type NiveauxBaton = Partial<Record<AmeliorationBaton, number>>;

export interface DefAmelioration {
  id: AmeliorationBaton;
  nom: string;
  icone: string;
  max: number;
  /** Ce que donne un niveau n (pour l'affichage). */
  effet: (n: number, st: StatsBaton) => string;
  cout: (n: number) => Record<string, number>;
}

const p = (base: number, facteur: number, n: number) => Math.round(base * Math.pow(facteur, n) / 5) * 5;

export const AMELIORATIONS_BATON: DefAmelioration[] = [
  { id: 'puissance', nom: 'Cœur plus vif', icone: 'rune_puissance', max: 10,
    effet: (n) => `+${n * 10} % de dégâts`,
    cout: (n) => ({ poussiere_songe: p(60, 1.5, n), ...(n >= 3 ? { eclat_runique: n - 2 } : {}) }) },
  { id: 'mana', nom: 'Bois gorgé de mana', icone: 'rune_source', max: 8,
    effet: (n, st) => (st.sang ? `−${n * 6} % de PV payés` : `+${n * 20} % de mana et de régénération`),
    cout: (n) => ({ poussiere_songe: p(50, 1.5, n), ...(n >= 4 ? { larme_ombre: n - 2 } : {}) }) },
  { id: 'cadence', nom: 'Poignée légère', icone: 'rune_cadence', max: 8,
    effet: (n) => `délai et recharge −${Math.round((1 - Math.pow(0.94, n)) * 100)} %`,
    cout: (n) => ({ poussiere_songe: p(80, 1.55, n), ...(n >= 3 ? { eclat_runique: n - 1 } : {}) }) },
  { id: 'case', nom: 'Case gravée', icone: 'rune_vierge', max: 4,
    effet: (n, st) => `+${n} ${st.livre ? 'page' : 'case'}${n > 1 ? 's' : ''}`,
    cout: (n) => ([{ poussiere_songe: 150, eclat_runique: 2 }, { poussiere_songe: 500, eclat_runique: 5 },
      { poussiere_songe: 1500, eclat_runique: 10, larme_ombre: 10 }, { poussiere_songe: 4000, eclat_runique: 18, cristal_reve: 2 }] as Record<string, number>[])[n] },
  { id: 'eveil', nom: 'Éveil', icone: 'rune_eclair', max: 1,
    effet: (_n, st) => (st.lancer >= 99 ? 'tourne ses pages 40 % plus vite' : 'lance un sort de plus à chaque tir'),
    cout: () => ({ poussiere_songe: 3000, eclat_runique: 20, cristal_reve: 3 }) },
];
export const AMELIORATION_BATON = Object.fromEntries(AMELIORATIONS_BATON.map((a) => [a.id, a])) as Record<AmeliorationBaton, DefAmelioration>;
/** L'Éveil demande un bâton déjà bien travaillé : autant de niveaux dans le reste. */
export const NIVEAUX_POUR_EVEIL = 12;
export function niveauxTravailles(n: NiveauxBaton) { return AMELIORATIONS_BATON.reduce((t, a) => t + (a.id === 'eveil' ? 0 : n[a.id] ?? 0), 0); }

/** Les caractéristiques d'un bâton, améliorations et pages du grimoire comprises. */
export function batonAmeliore(st: StatsBaton, n: NiveauxBaton, pages = 0): StatsBaton {
  const mana = 1 + 0.2 * (n.mana ?? 0), vite = Math.pow(0.94, n.cadence ?? 0), eveil = (n.eveil ?? 0) > 0;
  const pageEntiere = st.lancer >= 99;
  return {
    ...st,
    emplacements: st.emplacements + (n.case ?? 0) + pages,
    mana: Math.round(st.mana * mana), regen: Math.round(st.regen * mana * 10) / 10,
    delai: Math.round(st.delai * vite), recharge: Math.round(st.recharge * vite * (eveil && pageEntiere ? 0.6 : 1)),
    lancer: st.lancer + (eveil && !pageEntiere ? 1 : 0),
    force: 1 + 0.1 * (n.puissance ?? 0),
    ...(st.sang ? { sang: st.sang * (1 - 0.06 * (n.mana ?? 0)) } : {}),
  };
}

// ─── Pages des grimoires ─────────────────────────────────────────────
export const PAGES_MAX = 3;
/** Prix de la deuxième, puis de la troisième page. */
export const COUT_PAGE: Record<string, number>[] = [{ poussiere_songe: 400, eclat_runique: 4 }, { poussiere_songe: 1500, eclat_runique: 10, cristal_reve: 1 }];
/** Une rune écrite dans un grimoire y gagne un rang. */
export function runeEcrite(id: string) { return idRang(baseRune(id), Math.min(RANG_MAX, rangRune(id) + 1)); }
