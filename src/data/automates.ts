// Le Moulin des automates (v0.9, après la fin de l'histoire) : des machines qui récoltent et transforment
// les matières du Bourg toutes seules, même quand on ne joue pas. On ramasse leur stock au moulin.
// Chaque automate s'améliore (5 niveaux) ; la Grande Halle double la capacité et accélère tout.

export interface Automate {
  id: string;
  nom: string;
  desc: string;
  icone: string;                                   // ressource dont l'icône représente la machine
  etape: number;                                   // étape du Moulin qui l'ajoute
  /** Récolteur : ce qu'il produit par heure au niveau 1. */
  produit?: Record<string, number>;
  /** Transformeur : prend dans le stock du moulin ce que les récolteurs y ont mis. */
  transforme?: { entree: Record<string, number>; sortie: Record<string, number>; parHeure: number };
}

export const AUTOMATES: Automate[] = [
  { id: 'bucheron', nom: 'Bûcheron mécanique', desc: 'Il abat les jeunes chênes qui repoussent derrière le moulin.', icone: 'bois_chene', etape: 1, produit: { bois_chene: 16 } },
  { id: 'carrier', nom: 'Carrier à vapeur', desc: 'Il casse les rochers de la falaise, sans jamais se fatiguer.', icone: 'pierre', etape: 1, produit: { pierre: 10 } },
  { id: 'cueilleur', nom: 'Cueilleur à ressorts', desc: 'Herbes, fleurs, fraises et pommes : il ramasse tout ce qui pousse au ras du sol.', icone: 'fibre', etape: 2, produit: { fibre: 10, pollen: 3, fraise: 3, pomme: 2 } },
  { id: 'scieur', nom: 'Scie du moulin', desc: 'Deux bûches de chêne du stock, une planche.', icone: 'planche', etape: 3, transforme: { entree: { bois_chene: 2 }, sortie: { planche: 1 }, parHeure: 4 } },
  { id: 'charbonniere', nom: 'Charbonnière', desc: 'Trois bûches de chêne du stock, deux charbons.', icone: 'charbon', etape: 3, transforme: { entree: { bois_chene: 3 }, sortie: { charbon: 2 }, parHeure: 2 } },
  { id: 'tailleur', nom: 'Tailleur de pierre', desc: 'Deux pierres du stock, une pierre taillée.', icone: 'pierre_taillee', etape: 3, transforme: { entree: { pierre: 2 }, sortie: { pierre_taillee: 1 }, parHeure: 4 } },
  { id: 'cordier', nom: 'Cordier', desc: 'Trois fibres du stock, une corde.', icone: 'corde', etape: 3, transforme: { entree: { fibre: 3 }, sortie: { corde: 1 }, parHeure: 3 } },
];

export const AUTOMATE: Record<string, Automate> = Object.fromEntries(AUTOMATES.map((a) => [a.id, a]));

/** Multiplicateur de cadence par niveau (niveau 1 à 5). */
export const CADENCE = [1, 1.6, 2.4, 3.5, 5];

/** Ce qu'il faut pour passer au niveau suivant (index 0 : du niveau 1 au niveau 2). */
export const COUT_AMELIORATION: Record<string, number>[] = [
  { planche: 20, lingot_fer: 4 },
  { planche: 40, lingot_or: 4, lingot_lueur: 1 },
  { planche_doree: 10, lingot_lueur: 3 },
  { planche_doree: 20, lingot_lueur: 6, coeur_aube: 1 },
];

/** Le stock du moulin garde au plus ces heures de production (deux fois plus avec la Grande Halle). */
export const HEURES_DE_STOCK = 12;
/** Au-delà, on ne rattrape pas le temps passé (une absence de plusieurs semaines ne compte pas plus). */
export const HEURES_MAX_RATTRAPAGE = 48;

/** Le Chapiteau des fêtes : une fête par jour, une fois le chapiteau monté. */
export const FETE = { inspirationMinutes: 30, eclats: 10 };
