// Port-Fanal (v1.6) : la ville de l'autre côté de la mer.
// On y va avec le Lumen, renfloué au Port du Bourg ; il fait la navette dans les deux sens, aussi souvent qu'on veut.
// La ville a sa monnaie (le sou), sa base (l'Entrepôt du quai), ses Ateliers (src/data/usine.ts), sa Boutique
// (src/data/boutique.ts), le Bazar du Marché couvert et le courrier de Cocotte (un jeu de livraisons contre la montre).
// Plan de la ville : src/monde/ville.ts. Moteur : src/jeu/ville.ts.

/** La traversée du Lumen : quelques secondes de mer, qu'on peut passer. */
export const TRAVERSEE = {
  duree: 3200, // ms
  aller: ['Le Lumen largue les amarres…', 'Cap au sud, vers les lumières de Port-Fanal.'],
  retour: ['Le Lumen quitte le quai de Port-Fanal…', 'Le phare du Bourg brille à l’horizon.'],
} as const;

/** Ce que Margot donne quand les Ateliers rouvrent : de quoi monter une première chaîne. */
export const KIT_ATELIERS: Record<string, number> = { foreuse: 2, tapis_roulant: 16, four_usine: 1, caisse_usine: 1, tremie: 1 };

// ─── Le Bazar du Marché couvert ─────────────────────────────────────────
export interface ArticleBazar {
  id: string;           // ressource vendue
  n: number;            // par lot
  prix: number;         // en sous, par lot
  parJour: number;      // lots par jour
  verrieres?: boolean;  // seulement avec les verrières du Marché couvert (étape 2)
}

/** Le Bazar vend contre des sous ce qu'on n'a pas toujours sous la main. */
export const BAZAR: ArticleBazar[] = [
  { id: 'charbon', n: 10, prix: 30, parJour: 5 },
  { id: 'sable', n: 10, prix: 25, parJour: 5 },
  { id: 'minerai_cuivre', n: 10, prix: 60, parJour: 3 },
  { id: 'minerai_fer', n: 10, prix: 90, parJour: 3 },
  { id: 'caoutchouc', n: 5, prix: 50, parJour: 3 },
  { id: 'etincelle', n: 2, prix: 120, parJour: 2 },
  { id: 'fragment_runique', n: 1, prix: 220, parJour: 1, verrieres: true },
  { id: 'poussiere_songe', n: 50, prix: 260, parJour: 1, verrieres: true },
  { id: 'eclat', n: 5, prix: 150, parJour: 3, verrieres: true },
];

// ─── Le courrier de Cocotte ─────────────────────────────────────────────
/** Une tournée : quelques colis à porter, chacun contre la montre, d'une porte de la ville à une autre. */
export const COURRIER = {
  colis: 3,                 // par tournée
  secondesBase: 12,         // temps de base pour un colis…
  secondesParCase: 0.42,    // … plus tant par case de distance (à vol d'oiseau)
  sousParColis: 10,
  bonusRapideMax: 10,       // sous en plus pour un colis livré très vite
  bonusTournee: 15,         // la tournée entière réussie
  tourneesPleines: 6,       // par jour, ensuite les récompenses sont divisées par deux
};

/** Les petits mots de Cocotte (et des destinataires). */
export const MOTS_COURRIER = {
  depart: ['Un colis pour {adresse} ! Cours, cours, cours !', 'Celui-là est pour {adresse}. Il est pressé, et moi aussi !', 'Direction {adresse}, et pas de détour par la boulangerie !'],
  livre: ['Livré ! Cot cot !', 'Pile à l’heure !', 'Merci bien, petit coursier !', 'Oh, c’est le paquet que j’attendais !'],
  rate: ['Trop tard… le destinataire est parti déjeuner.', 'Raté ! Ce colis repartira demain.'],
};
