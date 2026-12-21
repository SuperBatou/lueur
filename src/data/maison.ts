// Ta maison, dans le Bourg : on l'agrandit niveau par niveau, puis on la décore (meubles, murs, sols).
// Le Confort (somme du charme des meubles posés dedans, 3 exemplaires au plus par meuble) donne des bonus permanents.
import type { Condition } from './types.ts';
import { OBJETS_VILLE, type NomVille } from './ville-planche.ts';

/** Bâtiment vu de dehors : planche Solaria et rectangle en pixels. */
/** `pied` : pixels du bas de l'image (perron, marches) qui dépassent devant la ligne des murs. */
export interface VueMaison { cle: string; px: [number, number, number, number]; pied?: number }

export interface NiveauMaison {
  niveau: number;
  nom: string;
  desc: string;
  /** Pièce intérieure, en tuiles (murs compris). */
  piece: { l: number; h: number };
  cout: Record<string, number>;
  prerequis: Condition | null;
  vue: VueMaison;
}

/** Position de la maison dans le Bourg (pied de la façade, en tuiles depuis le centre). */
export const POSITION_MAISON = { x: 11, y: 17 };

export const NIVEAUX_MAISON: NiveauMaison[] = [
  {
    niveau: 0, nom: 'Une maison en ruine', desc: 'Quatre murs effondrés au sud de la place. Mira dit qu’elle t’attendait.',
    piece: { l: 0, h: 0 }, cout: {}, prerequis: null, vue: { cle: 'solaria_maisons2', px: [152, 19, 64, 93] },
  },
  {
    niveau: 1, nom: 'La cabane', desc: 'Un toit, une porte et un coin pour dormir.',
    piece: { l: 9, h: 7 }, cout: { planche: 8, pierre_taillee: 4, corde: 2 },
    prerequis: { type: 'chantier', chantier: 'foyer', etape: 1 }, vue: { cle: 'solaria_maisons2', px: [152, 19, 64, 93] },
  },
  {
    niveau: 2, nom: 'La maisonnette', desc: 'Deux fenêtres et assez de place pour recevoir un ami.',
    piece: { l: 11, h: 8 }, cout: { planche: 16, pierre_taillee: 8, corde: 4, eclat: 20 },
    prerequis: { type: 'chantier', chantier: 'scierie', etape: 1 }, vue: { cle: 'solaria_maisons5', px: [16, 136, 80, 110] },
  },
  {
    niveau: 3, nom: 'La maison', desc: 'Des murs de briques, de grandes vitres et une vraie cheminée possible.',
    piece: { l: 13, h: 9 }, cout: { planche: 24, lingot_cuivre: 4, verre: 4, tissu: 3, eclat: 50 },
    prerequis: { type: 'chantier', chantier: 'forge', etape: 1 }, vue: { cle: 'solaria_maisons3', px: [16, 133, 80, 113] },
  },
  {
    niveau: 4, nom: 'La grande maison', desc: 'Une terrasse, un grand salon : la plus belle maison du Bourg.',
    piece: { l: 16, h: 10 }, cout: { planche: 36, lingot_fer: 6, verre: 8, tissu: 6, gemme_taillee: 1, eclat: 100 },
    prerequis: { type: 'chantier', chantier: 'bibliotheque', etape: 1 }, vue: { cle: 'solaria_maisons4', px: [0, 12, 128, 106] },
  },
];

/** Murs (face de mur de Int_A4 : colonne et ligne de la tuile haute-gauche, bloc 2 × 2). */
export interface Decoration { id: string; nom: string; tuile: [number, number] }
export const MURS: Decoration[] = [
  { id: 'mur_bois', nom: 'Lambris de chêne', tuile: [0, 3] },
  { id: 'mur_brique', nom: 'Briques chaudes', tuile: [14, 3] },
  { id: 'mur_rouge', nom: 'Papier rouge', tuile: [4, 3] },
  { id: 'mur_bleu', nom: 'Papier bleu', tuile: [6, 3] },
  { id: 'mur_blanc', nom: 'Chaux blanche', tuile: [8, 3] },
  { id: 'mur_vert', nom: 'Papier vert', tuile: [10, 3] },
  { id: 'mur_pierre', nom: 'Pierres grises', tuile: [2, 3] },
];
/** Sols (tuile de Int_A5 : colonne, ligne). */
export const SOLS: Decoration[] = [
  { id: 'sol_chene', nom: 'Parquet de chêne', tuile: [0, 5] },
  { id: 'sol_gris', nom: 'Parquet gris', tuile: [0, 6] },
  { id: 'sol_rouge', nom: 'Parquet rouge', tuile: [4, 6] },
  { id: 'sol_bleu', nom: 'Parquet bleu', tuile: [4, 7] },
  { id: 'sol_dalles', nom: 'Dalles de pierre', tuile: [6, 0] },
  { id: 'sol_carreaux', nom: 'Carreaux clairs', tuile: [2, 0] },
];
export const DECORATION: Record<string, Decoration> = Object.fromEntries([...MURS, ...SOLS].map((d) => [d.id, d]));

/** Paliers de Confort de la maison. */
export const PALIERS_CONFORT = [
  { seuil: 10, nom: 'Un nid douillet', bonus: 'Le souffle revient 25 % plus vite' },
  { seuil: 25, nom: 'Une maison accueillante', bonus: 'Un troc de plus chaque jour à l’Échoppe' },
  { seuil: 45, nom: 'Un vrai foyer', bonus: 'Dormir dans ton lit : « Bien reposé », +10 % d’XP pendant une heure (une fois par jour)' },
  { seuil: 70, nom: 'La maison de rêve', bonus: '+10 % de chance de belle prise à l’étang' },
] as const;

/** Maisons des habitants (le champ `maison` d'un habitant choisit l'une d'elles, modulo leur nombre). */
export const VUES_HABITANTS: VueMaison[] = [
  { cle: 'solaria_maisons2', px: [152, 147, 64, 93] },
  { cle: 'solaria_maisons5', px: [16, 8, 80, 110] },
  { cle: 'solaria_maisons3', px: [144, 6, 80, 112] },
  { cle: 'solaria_maisons2_w', px: [152, 145, 64, 99], pied: 4 }, // 3 : maison au toit enneigé (Toundra)
  { cle: 'solaria_plage1', px: [16, 160, 47, 64] },      // 4 : cabine de plage (Rivage)
  { cle: 'solaria_maisons6', px: [16, 10, 80, 118] },
  { cle: 'solaria_maisons1', px: [144, 9, 80, 103] },
  { cle: 'solaria_maisons1', px: [144, 137, 80, 103] },
  { cle: 'solaria_maisons6', px: [144, 144, 80, 86] },
  { cle: 'solaria_maisons2', px: [0, 135, 112, 105] },
  // Port-Fanal (v1.6) : 10 maison bleue (Margot), 11 maison rouge (Hortense), 12 la Poste (Cocotte), 13 le Café (Léo).
  ...(['maison_bleue', 'maison_rouge', 'poste', 'cafe'] as NomVille[]).map((n) => ({ cle: 'ville_objets', px: [...OBJETS_VILLE[n]] as [number, number, number, number] })),
];
