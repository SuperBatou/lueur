// Outils de récolte : quel outil pour quel métier, et les paliers (mains nues → pierre → cuivre → fer → or).
// Un gisement déclare « outil: n » ; il faut un outil de palier n ou plus pour le récolter.
// Chaque palier au-dessus du minimum retire un coup (une récolte demande toujours au moins un coup).
import { RESSOURCES } from './ressources.ts';
import type { MetierId, OutilId, Ressource } from './types.ts';

export const OUTIL_DU_METIER: Partial<Record<MetierId, OutilId>> = {
  bucheronnage: 'hache', minage: 'pioche', cueillette: 'faucille', peche: 'canne',
};

export const NOM_PALIER = ['mains nues', 'pierre', 'cuivre', 'fer', 'or'];

export const OUTILS: Ressource[] = RESSOURCES.filter((r) => r.outil);

/** L'outil d'un type et d'un palier précis (ex. pioche de palier 2 = pioche de cuivre). */
export function outilDe(type: OutilId, palier: number): Ressource | null {
  return OUTILS.find((r) => r.outil!.type === type && r.outil!.palier === palier) ?? null;
}
