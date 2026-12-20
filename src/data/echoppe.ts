// L'Échoppe de Noisette (chantier « echoppe ») : chaque étape restaurée ouvre un comptoir.
//  1. Achat et vente de matières (éclats) · 2. Troc du jour · 3. Vitrine des meubles et des décors de maison.
// Règle de cohérence : on n'achète une matière que si l'on sait déjà la récolter (royaume ouvert et outil suffisant).

export const ECHOPPE = {
  nom: 'L’Échoppe de Noisette',
  marchande: 'Noisette',
  /** Éclats que Noisette peut te verser chaque jour en rachetant tes surplus. */
  bourseJour: 30,
  /** Trocs proposés chaque jour (un de plus avec le palier de confort « Une maison accueillante »). */
  trocsJour: 3,
  /** Meubles en vitrine chaque jour. */
  vitrineJour: 6,
} as const;

/** Lots en vente : `lot` unités pour `prix` éclats, `stock` lots par jour. */
export interface Achat { ressource: string; lot: number; prix: number; stock: number }
export const ACHATS: Achat[] = [
  { ressource: 'bois_chene', lot: 5, prix: 2, stock: 4 },
  { ressource: 'pierre', lot: 5, prix: 2, stock: 4 },
  { ressource: 'fibre', lot: 6, prix: 1, stock: 4 },
  { ressource: 'pollen', lot: 4, prix: 2, stock: 3 },
  { ressource: 'pomme', lot: 3, prix: 2, stock: 2 },
  { ressource: 'fraise', lot: 4, prix: 2, stock: 2 },
  { ressource: 'bois_cerisier', lot: 4, prix: 3, stock: 3 },
  { ressource: 'petale', lot: 4, prix: 3, stock: 3 },
  { ressource: 'champignon_rose', lot: 3, prix: 3, stock: 2 },
  { ressource: 'cire', lot: 2, prix: 3, stock: 2 },
  { ressource: 'bois_spectral', lot: 3, prix: 4, stock: 3 },
  { ressource: 'champignon_brume', lot: 3, prix: 4, stock: 2 },
  { ressource: 'feuille_ambre', lot: 3, prix: 4, stock: 2 },
  { ressource: 'soie', lot: 2, prix: 4, stock: 2 },
  { ressource: 'charbon', lot: 4, prix: 4, stock: 3 },
  { ressource: 'minerai_cuivre', lot: 3, prix: 5, stock: 3 },
  { ressource: 'minerai_fer', lot: 2, prix: 6, stock: 2 },
  { ressource: 'minerai_or', lot: 1, prix: 8, stock: 1 },
];

/** Prix de rachat d'une unité (en éclats, arrondi au lot) : les matières brutes valent peu, les trouvailles davantage. */
export const RACHAT_PAR_CATEGORIE: Record<string, number> = {
  bois: 0.2, mineral: 0.25, vegetal: 0.2, animal: 0.3, raffine: 0.6, composant: 1,
};

/** Trocs possibles ; trois sont tirés chaque jour parmi ceux dont tu connais déjà tout. */
export interface Troc { id: string; donne: Record<string, number>; recoit: Record<string, number> }
export const TROCS: Troc[] = [
  { id: 'chene_cerisier', donne: { bois_chene: 10 }, recoit: { bois_cerisier: 3 } },
  { id: 'pierre_charbon', donne: { pierre: 10 }, recoit: { charbon: 3 } },
  { id: 'fibre_corde', donne: { fibre: 12 }, recoit: { corde: 3 } },
  { id: 'pomme_miel', donne: { pomme: 6 }, recoit: { miel: 2 } },
  { id: 'fraise_cire', donne: { fraise: 8 }, recoit: { cire: 2 } },
  { id: 'petale_essence', donne: { petale: 8 }, recoit: { essence_florale: 1 } },
  { id: 'champignon_essence', donne: { champignon_brume: 6 }, recoit: { essence_spectrale: 1 } },
  { id: 'spectral_planche', donne: { bois_spectral: 4 }, recoit: { planche: 6 } },
  { id: 'soie_fil', donne: { soie: 4 }, recoit: { fil_soie: 3 } },
  { id: 'cuivre_lingot', donne: { minerai_cuivre: 6, charbon: 2 }, recoit: { lingot_cuivre: 3 } },
  { id: 'gardon_eclat', donne: { gardon: 4 }, recoit: { eclat: 3 } },
  { id: 'carpe_runique', donne: { carpe: 2 }, recoit: { fragment_runique: 2 } },
  { id: 'botte_cuivre', donne: { vieille_botte: 1 }, recoit: { lingot_cuivre: 1 } },
  { id: 'ammonite_gemme', donne: { ammonite: 1 }, recoit: { gemme_brute: 2 } },
  { id: 'obsidienne_gemme', donne: { obsidienne: 3 }, recoit: { gemme_brute: 2 } },
  { id: 'ambre_tisane', donne: { feuille_ambre: 5 }, recoit: { essence_spectrale: 1 } },
];

/** Vitrine : meubles et décors de maison vendus par Noisette (en éclats). Six sont tirés chaque jour. */
export interface ArticleVitrine { id: string; prix: number; type: 'meuble' | 'mur' | 'sol' }
export const VITRINE: ArticleVitrine[] = [
  { id: 'jardiniere', prix: 6, type: 'meuble' },
  { id: 'boite_lettres', prix: 8, type: 'meuble' },
  { id: 'banniere_rouge', prix: 10, type: 'meuble' },
  { id: 'banniere_bleue', prix: 10, type: 'meuble' },
  { id: 'banniere_doree', prix: 16, type: 'meuble' },
  { id: 'lit_double', prix: 24, type: 'meuble' },
  { id: 'canape', prix: 18, type: 'meuble' },
  { id: 'fauteuil', prix: 10, type: 'meuble' },
  { id: 'commode_peinte', prix: 12, type: 'meuble' },
  { id: 'etagere_garnie', prix: 14, type: 'meuble' },
  { id: 'grande_table', prix: 12, type: 'meuble' },
  { id: 'horloge_comtoise', prix: 20, type: 'meuble' },
  { id: 'plante_verte', prix: 6, type: 'meuble' },
  { id: 'grande_plante', prix: 8, type: 'meuble' },
  { id: 'fougere', prix: 6, type: 'meuble' },
  { id: 'maison_poupee', prix: 22, type: 'meuble' },
  { id: 'tapis_brode', prix: 16, type: 'meuble' },
  { id: 'tapis_azur', prix: 16, type: 'meuble' },
  { id: 'mur_brique', prix: 12, type: 'mur' },
  { id: 'mur_rouge', prix: 10, type: 'mur' },
  { id: 'mur_bleu', prix: 10, type: 'mur' },
  { id: 'mur_blanc', prix: 8, type: 'mur' },
  { id: 'mur_vert', prix: 10, type: 'mur' },
  { id: 'mur_pierre', prix: 14, type: 'mur' },
  { id: 'sol_gris', prix: 8, type: 'sol' },
  { id: 'sol_rouge', prix: 10, type: 'sol' },
  { id: 'sol_bleu', prix: 10, type: 'sol' },
  { id: 'sol_dalles', prix: 12, type: 'sol' },
  { id: 'sol_carreaux', prix: 12, type: 'sol' },
];
