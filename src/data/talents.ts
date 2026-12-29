// Arbres de talents (v1.0) : chaque niveau de métier donne un point à dépenser dans l'arbre de ce métier.
// Les talents d'un palier s'ouvrent quand on a assez dépensé dans les paliers d'avant. On peut tout oublier
// contre quelques éclats pour essayer une autre façon de jouer.
// Aptitudes : elles montent toutes seules en pratiquant (marcher, apaiser, encaisser, lancer des sorts).
import type { MetierId } from './types.ts';

export interface Talent {
  id: string;
  metier: MetierId;
  nom: string;
  desc: string;          // effet par rang
  rangs: number;
  palier: 0 | 1 | 2 | 3;
  icone: number;         // planche Shikashi
}

/** Points dépensés dans un arbre pour ouvrir chaque palier. */
const SEUILS_PALIER = [0, 6, 16, 30];
/** Dernier palier des arbres plus petits, qui n'ont pas 30 points à offrir avant lui (check:eco le vérifie). */
const SEUIL_DERNIER_PALIER: Partial<Record<MetierId, number>> = { artisanat: 24, peche: 19 };
export const seuilPalier = (metier: MetierId, palier: number) =>
  (palier === 3 ? SEUIL_DERNIER_PALIER[metier] : undefined) ?? SEUILS_PALIER[palier];
/** Éclats demandés pour oublier les talents d'un métier. */
export const PRIX_OUBLI = 15;

const t = (metier: MetierId, palier: Talent['palier'], id: string, nom: string, rangs: number, icone: number, desc: string): Talent =>
  ({ id, metier, palier, nom, rangs, icone, desc });

export const TALENTS: Talent[] = [
  // Cueillette
  t('cueillette', 0, 'c_double', 'Mains vertes', 8, 189, '+2 % de récolte double'),
  t('cueillette', 0, 'c_vitesse', 'Doigts agiles', 6, 54, 'on cueille 6 % plus vite'),
  t('cueillette', 1, 'c_repousse', 'Saisons douces', 6, 191, 'les plantes repoussent 5 % plus vite'),
  t('cueillette', 1, 'c_souffle', 'Respiration des prés', 6, 336, '+3 de souffle maximum'),
  t('cueillette', 2, 'c_rare', 'Œil du botaniste', 8, 2, '+10 % de trouvailles rares en cueillette'),
  t('cueillette', 3, 'c_essaim', 'Ami des abeilles', 1, 249, 'chaque cueillette a 20 % de chances de donner du pollen ou du miel en plus'),
  // Bûcheronnage
  t('bucheronnage', 0, 'b_double', 'Bras de chêne', 8, 70, '+2 % de récolte double'),
  t('bucheronnage', 0, 'b_vitesse', 'Coup franc', 6, 161, 'on coupe 6 % plus vite'),
  t('bucheronnage', 1, 'b_force', 'Fendre d’un coup', 6, 59, '5 % de chances qu’un coup compte double'),
  t('bucheronnage', 1, 'b_repousse', 'Forestier', 6, 191, 'les arbres repoussent 5 % plus vite'),
  t('bucheronnage', 2, 'b_rare', 'Nid perché', 8, 2, '+10 % de trouvailles rares en bûcheronnage'),
  t('bucheronnage', 3, 'b_tempete', 'Tempête de bûches', 1, 57, 'un arbre sur dix donne trois fois plus'),
  // Minage
  t('minage', 0, 'm_double', 'Filon heureux', 8, 69, '+2 % de récolte double'),
  t('minage', 0, 'm_vitesse', 'Frappe nette', 6, 162, 'on mine 6 % plus vite'),
  t('minage', 1, 'm_force', 'Éclateur', 6, 59, '5 % de chances qu’un coup compte double'),
  t('minage', 1, 'm_repousse', 'Patience de la roche', 6, 38, 'les rochers se reforment 5 % plus vite, et les Mines cachent 3 % de filons en plus'),
  t('minage', 2, 'm_rare', 'Œil du géologue', 8, 206, '+10 % de gemmes et de trouvailles rares'),
  t('minage', 3, 'm_coeur', 'Cœur de filon', 1, 176, '15 % de chances qu’un filon ne s’épuise pas'),
  // Pêche
  t('peche', 0, 'p_double', 'Bonne pioche', 8, 256, '+2 % de prise double'),
  t('peche', 1, 'p_belles', 'Œil de pêcheur', 8, 2, '+8 % de chances de belles prises'),
  t('peche', 2, 'p_rare', 'Fonds marins', 6, 206, '+10 % de trouvailles rares à la pêche'),
  t('peche', 3, 'p_tresor', 'Trésors engloutis', 1, 191, 'chaque prise a 5 % de chances de remonter un éclat'),
  // Artisanat
  t('artisanat', 0, 'a_lot', 'Main sûre', 8, 68, '+2 % de chances d’un lot en plus (matériaux)'),
  t('artisanat', 0, 'a_xp', 'Apprenti studieux', 5, 216, '+6 % d’XP d’artisanat'),
  t('artisanat', 1, 'a_econome', 'Économe', 6, 160, '3 % de chances de ne pas consommer les ingrédients'),
  t('artisanat', 2, 'a_automates', 'Mécanicien', 8, 38, 'les automates du moulin produisent 5 % de plus'),
  t('artisanat', 3, 'a_or', 'Main d’or', 1, 191, 'les lots en plus marchent aussi pour les runes, les tisanes et les meubles'),
  // Arcanes
  t('arcanes', 0, 'r_voix', 'Voix douce', 5, 3, 'apaiser coûte 1 souffle de moins'),
  t('arcanes', 0, 'r_poussiere', 'Tamis des rêves', 6, 5, '+5 % de poussière de songe'),
  t('arcanes', 1, 'r_mana', 'Réserve de mana', 8, 289, 'bâton runique : +6 % de mana et de régénération'),
  t('arcanes', 1, 'r_rythme', 'Rythme', 6, 175, 'bâton runique : −4 % de délai et de recharge'),
  t('arcanes', 2, 'r_corps', 'Corps de rêve', 8, 6, '+6 PV dans les Songes'),
  t('arcanes', 3, 'r_resonance', 'Résonance', 1, 337, 'bâton runique : 12 % de chances qu’un tir parte deux fois'),
];

export const TALENT: Record<string, Talent> = Object.fromEntries(TALENTS.map((x) => [x.id, x]));

// ─── Aptitudes : elles montent avec la pratique ───────────────────────
export type AptitudeId = 'course' | 'souffle' | 'vitalite' | 'concentration';
export interface Aptitude { id: AptitudeId; nom: string; pratique: string; base: number; max: number; icone: number; effets: (n: number) => string[] }

export const APTITUDES: Aptitude[] = [
  { id: 'course', nom: 'Course', pratique: 'marcher et courir', base: 2400, max: 20, icone: 61,
    effets: (n) => [`+${(n * 1.5).toFixed(1).replace('.0', '')} % de vitesse`, n >= 5 ? `Élan (Maj) : une ruée, toutes les ${(dureeRecharge(n) / 1000).toFixed(1)} s` : 'niv. 5 : l’Élan, une ruée sur Maj'] },
  { id: 'souffle', nom: 'Souffle', pratique: 'apaiser des créatures', base: 40, max: 20, icone: 336,
    effets: (n) => [`+${n} de souffle maximum`] },
  { id: 'vitalite', nom: 'Vitalité', pratique: 'encaisser des coups dans les Songes', base: 60, max: 20, icone: 6,
    effets: (n) => [`+${n * 3} PV dans les Songes`] },
  { id: 'concentration', nom: 'Concentration', pratique: 'lancer des sorts avec le bâton runique', base: 50, max: 20, icone: 289,
    effets: (n) => [`bâton runique : +${n * 3} % de mana et de régénération`] },
];
export const APTITUDE: Record<AptitudeId, Aptitude> = Object.fromEntries(APTITUDES.map((a) => [a.id, a])) as Record<AptitudeId, Aptitude>;

/** Pratique cumulée nécessaire pour atteindre le niveau n d'une aptitude. */
export const pratiquePourNiveau = (a: Aptitude, n: number) => Math.round(a.base * Math.pow(n, 1.6));
/** Niveau de Course où l'Élan s'ouvre, et sa recharge. */
export const NIVEAU_ELAN = 5;
export function dureeRecharge(course: number) { return Math.max(900, 2600 - (course - NIVEAU_ELAN) * 110); }
