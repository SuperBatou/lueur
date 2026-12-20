// La pêche : l'étang du Bourg (chantier « etang »), le trou dans la glace de la Toundra et le ponton du Rivage.
// L'hameçon descend tout seul ; on le guide à gauche et à droite pour éviter les poissons. S'il en touche un
// (ou au bout de la ligne), il remonte : chaque poisson touché pendant la remontée est pris, jusqu'à la capacité du moulinet.
// Plus on descend, plus les trouvailles sont rares. Le matériel (canne, ligne, moulinet, plomb, appât) sert partout.
import type { RoyaumeId } from './types.ts';

export type EauId = 'etang' | 'glace' | 'mer';

export const PECHEUR = { nom: 'Papy Nénuphar', espece: 'vieille grenouille pêcheuse' } as const;

/** Profondeur atteinte selon la canne (palier de l'outil) avant les améliorations de ligne. */
export const LIGNE_PAR_CANNE = [0, 30, 45, 60, 75] as const;
export const PROFONDEUR_MAX = 100;

export interface PoissonEtang {
  id: string;            // ressource (catégorie « collection »)
  min: number; max: number; // bande de profondeur, en mètres
  poids: number;         // fréquence dans sa bande
  vitesse: number;       // nage, en pixels par seconde
  echelle: number;       // taille à l'écran
  valeur: number;        // rachat à l'Échoppe (éclats)
  xp: number;            // XP de pêche
  rare?: boolean;        // compte comme belle prise (appât, confort)
  eclats?: number;       // ce que contient la trouvaille (coffret)
}

export const POISSONS_ETANG: PoissonEtang[] = [
  { id: 'gardon', min: 0, max: 30, poids: 10, vitesse: 34, echelle: 0.5, valeur: 1, xp: 3 },
  { id: 'ablette', min: 0, max: 22, poids: 8, vitesse: 52, echelle: 0.42, valeur: 1, xp: 3 },
  { id: 'vieille_botte', min: 6, max: 45, poids: 3, vitesse: 8, echelle: 0.5, valeur: 0, xp: 2 },
  { id: 'perche', min: 14, max: 45, poids: 7, vitesse: 40, echelle: 0.52, valeur: 2, xp: 5 },
  { id: 'tanche', min: 22, max: 55, poids: 6, vitesse: 22, echelle: 0.56, valeur: 2, xp: 6 },
  { id: 'anguille_vase', min: 30, max: 65, poids: 5, vitesse: 46, echelle: 0.6, valeur: 3, xp: 7 },
  { id: 'carpe', min: 35, max: 70, poids: 5, vitesse: 26, echelle: 0.66, valeur: 4, xp: 9 },
  { id: 'brochet', min: 48, max: 85, poids: 4, vitesse: 58, echelle: 0.7, valeur: 6, xp: 12, rare: true },
  { id: 'tortue_nenuphar', min: 52, max: 90, poids: 2, vitesse: 16, echelle: 0.6, valeur: 0, xp: 14, rare: true },
  { id: 'ammonite', min: 60, max: 100, poids: 2, vitesse: 0, echelle: 0.5, valeur: 8, xp: 12, rare: true },
  { id: 'coffret_englouti', min: 68, max: 100, poids: 1.5, vitesse: 0, echelle: 0.5, valeur: 0, xp: 10, rare: true, eclats: 6 },
  { id: 'carpe_lune', min: 80, max: 100, poids: 1, vitesse: 30, echelle: 0.72, valeur: 14, xp: 20, rare: true },
  { id: 'poisson_lueur', min: 90, max: 100, poids: 0.6, vitesse: 64, echelle: 0.5, valeur: 20, xp: 26, rare: true },
];

/** Sous la glace de la Toundra : peu d'espèces, toutes belles. */
export const POISSONS_GLACE: PoissonEtang[] = [
  { id: 'eperlan', min: 0, max: 35, poids: 10, vitesse: 50, echelle: 0.45, valeur: 1, xp: 4 },
  { id: 'crevette_givre', min: 0, max: 42, poids: 8, vitesse: 28, echelle: 0.42, valeur: 1, xp: 4 },
  { id: 'omble', min: 20, max: 68, poids: 6, vitesse: 42, echelle: 0.52, valeur: 3, xp: 8 },
  { id: 'triton_givre', min: 40, max: 88, poids: 4, vitesse: 18, echelle: 0.5, valeur: 5, xp: 11, rare: true },
  { id: 'coffre_gele', min: 58, max: 100, poids: 1.4, vitesse: 0, echelle: 0.5, valeur: 0, xp: 10, rare: true, eclats: 8 },
  { id: 'poisson_cristal', min: 72, max: 100, poids: 1.1, vitesse: 60, echelle: 0.5, valeur: 16, xp: 22, rare: true },
];

/** En mer, depuis le ponton du Rivage : la plus grande collection. */
export const POISSONS_MER: PoissonEtang[] = [
  { id: 'truite', min: 0, max: 30, poids: 10, vitesse: 40, echelle: 0.5, valeur: 1, xp: 3 },
  { id: 'poisson_soleil', min: 0, max: 35, poids: 8, vitesse: 30, echelle: 0.5, valeur: 1, xp: 3 },
  { id: 'etoile_mer', min: 4, max: 40, poids: 5, vitesse: 6, echelle: 0.45, valeur: 2, xp: 4 },
  { id: 'crabe', min: 8, max: 45, poids: 6, vitesse: 14, echelle: 0.5, valeur: 2, xp: 5 },
  { id: 'poisson_clown', min: 10, max: 50, poids: 7, vitesse: 46, echelle: 0.45, valeur: 2, xp: 5 },
  { id: 'bouteille_mer', min: 15, max: 70, poids: 2, vitesse: 4, echelle: 0.45, valeur: 0, xp: 6, rare: true, eclats: 5 },
  { id: 'hippocampe', min: 20, max: 60, poids: 4, vitesse: 18, echelle: 0.45, valeur: 4, xp: 8 },
  { id: 'anguille', min: 25, max: 70, poids: 5, vitesse: 50, echelle: 0.58, valeur: 3, xp: 7 },
  { id: 'meduse', min: 30, max: 75, poids: 5, vitesse: 12, echelle: 0.52, valeur: 3, xp: 7 },
  { id: 'calmar', min: 40, max: 80, poids: 4, vitesse: 44, echelle: 0.52, valeur: 5, xp: 10 },
  { id: 'pieuvre', min: 50, max: 90, poids: 3, vitesse: 26, echelle: 0.58, valeur: 6, xp: 12, rare: true },
  { id: 'raie', min: 55, max: 95, poids: 2.5, vitesse: 34, echelle: 0.66, valeur: 8, xp: 14, rare: true },
  { id: 'requin', min: 70, max: 100, poids: 1.5, vitesse: 66, echelle: 0.7, valeur: 12, xp: 18, rare: true },
  { id: 'coffre_epave', min: 72, max: 100, poids: 1.2, vitesse: 0, echelle: 0.5, valeur: 0, xp: 10, rare: true, eclats: 10 },
  { id: 'baudroie', min: 85, max: 100, poids: 0.7, vitesse: 30, echelle: 0.58, valeur: 20, xp: 26, rare: true },
];

export interface RecompensePeche { especes: number; objets: Record<string, number>; mot: string }

/** Récompenses de Papy Nénuphar selon le nombre d'espèces trouvées. */
export const RECOMPENSES_PECHEUR: RecompensePeche[] = [
  { especes: 3, objets: { eclat: 10 }, mot: 'Trois espèces ! Tu as l’œil, petit. Tiens, pour ton prochain appât.' },
  { especes: 6, objets: { eclat: 15, tonneau: 1 }, mot: 'Six ! Garde ce tonneau pour tes prises, il a connu de grandes pêches.' },
  { especes: 9, objets: { eclat: 30, fragment_runique: 3 }, mot: 'Neuf espèces… Même moi, je n’en avais pas vu autant à ton âge.' },
  { especes: 13, objets: { eclat: 60, gemme_taillee: 2 }, mot: 'Toutes ! Le poisson-lueur lui-même… L’étang t’a adopté. Je suis fier de toi.' },
];

/** Une eau où l'on pêche : ses poissons, celui qui tient son carnet, ses couleurs dans la scène de pêche. */
export interface Eau {
  id: EauId;
  nom: string;                 // « l'étang du Bourg »
  collection: string;          // titre de la collection dans le carnet
  royaume: RoyaumeId;
  pecheur: { nom: string; espece: string };
  poissons: PoissonEtang[];
  recompenses: RecompensePeche[];
  /** Scène de pêche : dégradé de l'eau, berge, ponton (ou rebord de glace), fond, plantes, bulles, ciel. */
  couleurs: { haut: number; bas: number; berge: number; ponton: number; pilotis: number; fond: number; fondClair: number; plantes: number; bulles: number; ciel: string };
}

export const EAUX: Record<EauId, Eau> = {
  etang: {
    id: 'etang', nom: 'l’étang du Bourg', collection: 'Collection de l’étang', royaume: 'bourg', pecheur: PECHEUR,
    poissons: POISSONS_ETANG, recompenses: RECOMPENSES_PECHEUR,
    couleurs: { haut: 0x5fb6c9, bas: 0x0f2340, berge: 0x7cb342, ponton: 0x8d6e4a, pilotis: 0x6b4f33, fond: 0x2c2418, fondClair: 0x4a3d2a, plantes: 0x2f6b3a, bulles: 0xd8f3ff, ciel: '#9bd4c3' },
  },
  glace: {
    id: 'glace', nom: 'le lac gelé de la Toundra', collection: 'Sous la glace', royaume: 'givre',
    pecheur: { nom: 'Flocon', espece: 'lièvre des neiges, gardien des braseros' },
    poissons: POISSONS_GLACE,
    recompenses: [
      { especes: 2, objets: { eclat: 8 }, mot: 'Deux espèces déjà ! Le lac te fait confiance.' },
      { especes: 4, objets: { eclat: 16, cristal_givre: 2 }, mot: 'Quatre ! Prends ces cristaux, ils viennent du fond du lac.' },
      { especes: 6, objets: { eclat: 35, essence_givre: 3 }, mot: 'Toutes, même le poisson-cristal… Le lac n’a plus de secret pour toi.' },
    ],
    couleurs: { haut: 0x9fd3e6, bas: 0x0b1a33, berge: 0xf4f9fc, ponton: 0xf4f9fc, pilotis: 0x9cc3dc, fond: 0x2a3442, fondClair: 0x3d4a5c, plantes: 0x7fb3c9, bulles: 0xffffff, ciel: '#a9c6dc' },
  },
  mer: {
    id: 'mer', nom: 'la mer du Rivage', collection: 'Le carnet du Capitaine', royaume: 'rivage',
    pecheur: { nom: 'Capitaine Bigorneau', espece: 'crabe, ancien capitaine du port' },
    poissons: POISSONS_MER,
    recompenses: [
      { especes: 4, objets: { eclat: 12 }, mot: 'Quatre espèces au carnet ! Tu as le pied marin, moussaillon.' },
      { especes: 8, objets: { eclat: 20, perle: 2 }, mot: 'Huit ! Ces perles viennent de mon trésor personnel. Chut.' },
      { especes: 12, objets: { eclat: 40, fragment_runique: 3 }, mot: 'Douze espèces… Le carnet n’a jamais été aussi beau.' },
      { especes: 15, objets: { eclat: 80, gemme_taillee: 2 }, mot: 'Toutes, même la baudroie-lanterne ! Tu es capitaine, maintenant. Pour de vrai.' },
    ],
    couleurs: { haut: 0x3fb4c9, bas: 0x06183a, berge: 0xe8c98a, ponton: 0x8d6e4a, pilotis: 0x6b4f33, fond: 0xd9b97a, fondClair: 0xc9a66a, plantes: 0x2f8a5a, bulles: 0xd8f3ff, ciel: '#bfe6f0' },
  },
};

/** Tous les poissons, avec l'eau où ils vivent. */
export const POISSON_PECHE: Record<string, PoissonEtang & { eau: EauId }> = Object.fromEntries(
  Object.values(EAUX).flatMap((e) => e.poissons.map((p) => [p.id, { ...p, eau: e.id }])),
);
/** Poissons de l'étang seulement (améliorations de Papy, validateur). */
export const POISSON_ETANG: Record<string, PoissonEtang> = Object.fromEntries(POISSONS_ETANG.map((p) => [p.id, p]));

/** Améliorations du matériel, chez Papy Nénuphar. Elles servent dans toutes les eaux. */
export type AmeliorationId = 'ligne' | 'moulinet' | 'plomb' | 'appat';
export interface Amelioration { id: AmeliorationId; nom: string; effet: (n: number) => string; couts: Record<string, number>[] }
export const AMELIORATIONS: Amelioration[] = [
  {
    id: 'ligne', nom: 'Ligne plus longue', effet: (n) => `+${n * 10} m de profondeur`,
    couts: [{ eclat: 8, gardon: 3 }, { eclat: 15, perche: 2, corde: 2 }, { eclat: 25, carpe: 2, fil_soie: 2 }, { eclat: 40, brochet: 1, fil_soie: 4 }],
  },
  {
    id: 'moulinet', nom: 'Moulinet', effet: (n) => `${2 + n} prises par remontée`,
    couts: [{ eclat: 10, lingot_cuivre: 1 }, { eclat: 20, lingot_cuivre: 2, tanche: 2 }, { eclat: 30, lingot_fer: 2, anguille_vase: 2 }, { eclat: 50, lingot_or: 1, carpe: 3 }],
  },
  {
    id: 'plomb', nom: 'Plomb', effet: (n) => n ? `ignore ${n} poisson${n > 1 ? 's' : ''} à la descente, descend plus vite` : 'aucun',
    couts: [{ eclat: 10, pierre_taillee: 4 }, { eclat: 25, lingot_fer: 2 }],
  },
  {
    id: 'appat', nom: 'Appât', effet: (n) => n ? `belles prises ×${(1 + n * 0.25).toFixed(2).replace('.', ',')}` : 'aucun',
    couts: [{ eclat: 6, fraise: 6, pollen: 4 }, { eclat: 14, miel: 2, champignon_rose: 3 }, { eclat: 30, essence_florale: 2, feuille_ambre: 4 }],
  },
];

export const DIALOGUES_PECHEUR = {
  ferme: 'Croâ… L’étang est tout envasé. Si quelqu’un le curait, je pourrais y relancer ma ligne.',
  sansCanne: 'Il te faut une canne à pêche, petit. L’Établi du Foyer sait en faire une.',
  accueil: 'L’eau est claire, les poissons sont revenus ! Lance ta ligne depuis le ponton : plus tu descends, plus c’est rare.',
};
