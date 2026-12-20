// Les Mines Profondes : trente étages en six paliers de cinq.
// En haut de chaque palier, une porte remonte au Bourg ; tout en bas, une porte scellée mène au palier suivant
// si l'on a ce qu'il faut (une meilleure pioche, une lampe…). En passant le portail des Mines, on choisit
// le palier où descendre parmi ceux déjà atteints. Chaque palier a sa roche, ses filons et son ambiance.
import type { OutilId } from './types.ts';

export const ETAGES_PAR_PALIER = 5;

export interface PalierMines {
  nom: string;
  desc: string;
  /** Ce qu'il faut pour franchir la porte qui y mène (null : rien, c'est l'entrée). Rien n'est consommé. */
  requis: { outil: OutilId; palier: number } | { objet: string } | null;
  roche: number;       // teinte des blocs de roche
  fond: string;        // couleur du vide derrière la montagne
  poussiere: number;   // teinte de la poussière qui flotte
  braises?: boolean;   // la poussière monte comme des braises (chaleur du fond)
  ombre: number;       // 0 à 1 : obscurité ambiante (la lampe du joueur perce autour de lui)
}

export const PALIERS_MINES: PalierMines[] = [
  {
    nom: 'Les Galeries hautes', desc: 'Roche tendre, grès, charbon et cuivre : là où tout mineur commence.',
    requis: null, roche: 0xffffff, fond: '#15141e', poussiere: 0xffd9a0, ombre: 0,
  },
  {
    nom: 'Les Veines rouillées', desc: 'La roche se teinte de rouille : le fer affleure à chaque étage.',
    requis: { outil: 'pioche', palier: 2 }, roche: 0xffd2b4, fond: '#1a1418', poussiere: 0xffc48f, ombre: 0.12,
  },
  {
    nom: 'Les Grottes d’encre', desc: 'Un noir complet, que seule une lampe perce. L’or, les géodes et le quartz y dorment.',
    requis: { objet: 'lampe_mineur' }, roche: 0xa3aad8, fond: '#0b0b15', poussiere: 0xbfd2ff, ombre: 0.4,
  },
  {
    nom: 'Les Salles d’argent', desc: 'Des voûtes qui scintillent : veines d’argent, roche dure et cristaux.',
    requis: { outil: 'pioche', palier: 3 }, roche: 0xd2deff, fond: '#0f121b', poussiere: 0xe8f0ff, ombre: 0.3,
  },
  {
    nom: 'La Forge enfouie', desc: 'La chaleur monte du fond de la montagne : obsidienne et pierres de braise.',
    requis: { outil: 'pioche', palier: 4 }, roche: 0xffa287, fond: '#1c0c0b', poussiere: 0xff9a4c, braises: true, ombre: 0.25,
  },
  {
    nom: 'Le Cœur de la montagne', desc: 'Tout au fond, le cristal pousse comme une forêt. Il faut une lumière qui ne s’éteint jamais.',
    requis: { objet: 'lanterne_cristal' }, roche: 0xd8c0ff, fond: '#120b1c', poussiere: 0xe2c9ff, ombre: 0.45,
  },
];

export const NB_ETAGES_MINES = PALIERS_MINES.length * ETAGES_PAR_PALIER;

/** Le palier où se trouve un étage (0 = le premier étage, tout en haut). */
export const palierDeLEtage = (etage: number) => Math.min(PALIERS_MINES.length - 1, Math.floor(etage / ETAGES_PAR_PALIER));

/** Premier et dernier étage d'un palier, numérotés pour le joueur (1 à 30). */
export const etagesDuPalier = (p: number) => [p * ETAGES_PAR_PALIER + 1, (p + 1) * ETAGES_PAR_PALIER] as const;

/** Le palier « riche » du jour (jamais le premier) : ses filons sont plus nombreux. Le Flair du prospecteur le révèle. */
export function palierRiche(jour: string): number {
  let h = 2166136261;
  for (let i = 0; i < jour.length; i++) h = Math.imul(h ^ jour.charCodeAt(i), 16777619) >>> 0;
  return 1 + (h % (PALIERS_MINES.length - 1));
}
