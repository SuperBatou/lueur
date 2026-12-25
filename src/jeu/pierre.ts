// La Pierre des songes (v1.9) : une seule pierre au Bourg, qui grandit et change de forme quand on lui offre celles des autres songes.
import { MEUBLE, PIERRE_DES_SONGES, songeDeLaPierre } from '../data/meubles.ts';
import { RECETTES } from '../data/recettes.ts';
import { SONGES } from '../data/songes.ts';
import type { Etat } from './etat.ts';

/** L'éveil de la Pierre : 1 à sa pose, un de plus par songe offert (6 au plus). C'est aussi son cadre, à partir de 1. */
export const eveilDe = (etat: Etat) => 1 + etat.songes.pierres.length;

/** Le charme que les songes éveillés ajoutent à la Pierre : celui qu'avaient leurs pierres. */
export const charmeDesEveils = (etat: Etat) =>
  SONGES.reduce((n, s) => n + (etat.songes.pierres.includes(s.id) ? MEUBLE[s.pierre].charme : 0), 0);

/**
 * Avant la v1.9, chaque songe avait sa stèle posée. Elles rejoignent la Pierre des songes : aucun songe ne se referme,
 * leur charme reste compté, et les exemplaires en trop rendent leurs ingrédients.
 */
export function reunirLesPierres(etat: Etat) {
  const s = etat.songes, sac = etat.inventaire;
  const posees = etat.meubles.filter((m) => songeDeLaPierre(m.id));
  s.pierres = SONGES.map((x) => x.id).filter((id) => posees.some((m) => songeDeLaPierre(m.id) === id));
  etat.meubles = etat.meubles.filter((m) => !posees.includes(m));
  if (posees.length && !etat.meubles.some((m) => m.id === PIERRE_DES_SONGES)) {
    // Seules les autres stèles étaient posées : la Pierre prend la place de la première.
    const { tx, ty, lieu } = posees[0];
    etat.meubles.push({ id: PIERRE_DES_SONGES, tx, ty, ...(lieu ? { lieu } : {}) });
    if (sac[PIERRE_DES_SONGES]) sac[PIERRE_DES_SONGES]--;
  }
  for (const { pierre, id } of SONGES) {
    if (pierre === PIERRE_DES_SONGES) continue;
    const total = (sac[pierre] ?? 0) + posees.filter((m) => m.id === pierre).length;
    const garde = !s.pierres.includes(id) && sac[pierre] ? 1 : 0; // celle du sac attend d'être offerte
    const rendues = total - garde - (s.pierres.includes(id) ? 1 : 0);
    if (sac[pierre]) sac[pierre] = garde;
    const cout = RECETTES.find((r) => r.produit === pierre)?.entrees ?? {};
    if (rendues > 0) for (const [k, n] of Object.entries(cout)) sac[k] = (sac[k] ?? 0) + n * rendues;
  }
  if (s.pierres.length) s.reunies = true;
}

/** Ce que Mira en dit, une seule fois, à la première visite du Bourg. */
export const MOT_REUNION = 'Tes pierres des songes se sont cherchées toute la nuit, et ce matin elles n’en font plus qu’une ! Tous tes songes sont dedans : touche-la, puis choisis où dormir. Elle grandira encore à chaque pierre que tu lui offriras.';
