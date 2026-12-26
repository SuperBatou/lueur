// Les activités des îles (la luge, la troupe, l'enquête, la barque, les astres) : ce que la sauvegarde en garde.
export type ActiviteId = 'luge' | 'troupe' | 'enquete' | 'barque' | 'astres';

export interface MemoireActivites {
  records: Partial<Record<ActiviteId, number>>;
  troupe: string[];                    // les grenouilles ramenées de la dernière sortie (leurs couleurs)
  niveaux: Record<string, number>;     // améliorations : luge, grenouilles, barque
  couleurs: string[];                  // couleurs de grenouilles réveillées
  vues: ActiviteId[];                  // activités dont on a déjà lu les règles
  bourse: number;                      // sous gagnés en mer avant d'avoir vu Port-Fanal
}
export const activitesVides = (): MemoireActivites => ({ records: {}, troupe: [], niveaux: {}, couleurs: ['r', 'b', 'd'], vues: [], bourse: 0 });
