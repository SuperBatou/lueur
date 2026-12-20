// Héros jouables. Le lapin reste le héros par défaut ; on change dans les Options, à tout moment.
// Le même héros sert partout : vue de dessus, Mines en vue de côté et Songes.
// Planches des héros World of Solaria : cases de 48 px composées par tools/solaria.py (composer_heros).

export type HerosId = 'lapin' | 'charlie' | 'zoe' | 'odderf';

export interface Heros { id: HerosId; nom: string; desc: string; portrait: string }

export const HEROS: Heros[] = [
  { id: 'lapin', nom: 'Le lapin', desc: 'Le petit lapin du Bourg, le premier à revenir.', portrait: 'assets/heros/lapin_portrait.png' },
  { id: 'charlie', nom: 'Charlie', desc: 'Une mèche rebelle et des bretelles bleues. Toujours partant.', portrait: 'assets/heros/charlie_portrait.png' },
  { id: 'zoe', nom: 'Zoé', desc: 'Des lunettes rondes, une cape rouge et mille questions.', portrait: 'assets/heros/zoe_portrait.png' },
  { id: 'odderf', nom: 'Odderf', desc: 'Une grenouille voyageuse au grand sourire.', portrait: 'assets/heros/odderf_portrait.png' },
];
export const HEROS_PAR_ID: Record<HerosId, Heros> = Object.fromEntries(HEROS.map((h) => [h.id, h])) as Record<HerosId, Heros>;

/** Colonnes de la planche composée (début, nombre de cases), dans l'ordre de HEROS_ANIMS de tools/solaria.py. */
export const COLONNES_HEROS = { repos: [0, 6], marche: [6, 6], cueille: [12, 6], hache: [18, 10], pioche: [28, 10] } as const;
export const LARGEUR_HEROS = 38;
/** Paliers d'outil dessinés : 0 mains nues, 1 pierre, 2 cuivre, 3 fer, 4 or (un bloc de 4 rangées chacun). */
export const PALIERS_DESSINES = 5;
