// Les Ateliers de Port-Fanal (v1.6) : une automatisation façon Factorio, en beaucoup plus simple.
// Dans le quartier des usines de la ville, on pose sur une grille des pièces fabriquées à l'Atelier mécanique :
// des foreuses sur les filons, des tapis roulants qu'on oriente, des machines qui transforment ce qui leur arrive
// (une recette choisie par machine), et des caisses d'expédition qui remplissent le stock des Ateliers.
// Pas d'électricité, pas de bras articulés : un tapis qui pointe vers une machine la nourrit, une machine pousse
// ce qu'elle fabrique sur la case devant elle. Tout tourne aussi quand on ne joue pas (src/jeu/usine.ts).

/** 0 : vers l'est, 1 : vers le sud, 2 : vers l'ouest, 3 : vers le nord. */
export type Dir = 0 | 1 | 2 | 3;
export const DX = [1, 0, -1, 0] as const;
export const DY = [0, 1, 0, -1] as const;
export const opposee = (d: Dir) => ((d + 2) % 4) as Dir;
export const aGauche = (d: Dir) => ((d + 3) % 4) as Dir;
export const aDroite = (d: Dir) => ((d + 1) % 4) as Dir;

export type TypeMachine = 'four' | 'presse' | 'trefileuse' | 'assembleuse';
export type TypePiece = 'tapis' | 'foreuse' | 'caisse' | 'repartiteur' | 'tremie' | TypeMachine;

export interface DefPiece {
  type: TypePiece;
  objet: string;          // ressource (catégorie « machine ») consommée à la pose, rendue quand on la retire
  nom: string;
  desc: string;
  bloque: boolean;        // le lapin ne passe pas à travers (les tapis se traversent)
}

export const PIECES: DefPiece[] = [
  { type: 'tapis', objet: 'tapis_roulant', nom: 'Tapis roulant', bloque: false,
    desc: 'Emporte ce qu’on pose dessus vers la case où il pointe. Deux tapis qui pointent vers le même se rejoignent.' },
  { type: 'foreuse', objet: 'foreuse', nom: 'Foreuse', bloque: true,
    desc: 'Posée sur un filon, elle en tire une matière toutes les 2 secondes et la pousse devant elle.' },
  { type: 'four', objet: 'four_usine', nom: 'Four', bloque: true,
    desc: 'Cuit l’argile en briques, le calcaire en chaux, le sable en verre, la ferraille en acier et les minerais en lingots.' },
  { type: 'presse', objet: 'presse', nom: 'Presse', bloque: true,
    desc: 'Écrase l’acier en tôles, en engrenages ou en ressorts.' },
  { type: 'trefileuse', objet: 'trefileuse', nom: 'Tréfileuse', bloque: true,
    desc: 'Étire un lingot de cuivre en fil.' },
  { type: 'assembleuse', objet: 'assembleuse', nom: 'Assembleuse', bloque: true,
    desc: 'Assemble plusieurs pièces : câbles, ampoules, mécanismes, moteurs, ciment, béton… et même des tapis.' },
  { type: 'caisse', objet: 'caisse_usine', nom: 'Caisse d’expédition', bloque: true,
    desc: 'Reçoit tout ce qu’on lui apporte et le range dans le stock des Ateliers, à ramasser au tableau des Ateliers.' },
  { type: 'repartiteur', objet: 'repartiteur', nom: 'Répartiteur', bloque: false,
    desc: 'Envoie ce qui lui arrive tour à tour devant, à gauche et à droite.' },
  { type: 'tremie', objet: 'tremie', nom: 'Trémie', bloque: true,
    desc: 'Charge-la depuis ton sac : elle pousse ce qu’elle contient sur la case devant elle, un objet à la fois. Pour le caoutchouc des hévéas, ou tout ce qui ne vient pas d’un filon.' },
];
export const PIECE: Record<TypePiece, DefPiece> = Object.fromEntries(PIECES.map((p) => [p.type, p])) as Record<TypePiece, DefPiece>;
export const PIECE_PAR_OBJET: Record<string, DefPiece> = Object.fromEntries(PIECES.map((p) => [p.objet, p]));
export const estMachine = (t: TypePiece): t is TypeMachine => t === 'four' || t === 'presse' || t === 'trefileuse' || t === 'assembleuse';

/** Cases par seconde sur un tapis (et dans un répartiteur). */
export const VITESSE_TAPIS = 2;
/** Secondes par matière tirée d'un filon. */
export const CADENCE_FOREUSE = 2;
/** Une machine garde au plus ce nombre de fois les entrées de sa recette, et ce nombre de produits finis. */
export const RESERVE_MACHINE = 2;
export const SORTIE_MAX = 4;
/** Chaque matière du stock des Ateliers plafonne ici (au-delà, les caisses refusent et les tapis s'arrêtent). */
export const STOCK_MAX = 2000;
/** Une trémie contient au plus ce nombre d'objets. */
export const TREMIE_MAX = 400;

export interface RecetteUsine {
  id: string;
  machine: TypeMachine;
  entrees: Record<string, number>;
  sortie: Record<string, number>;
  duree: number;          // secondes
}

/** Les recettes des machines : toujours un peu plus généreuses qu'à la main, et sans combustible. */
export const RECETTES_USINE: RecetteUsine[] = [
  // Four
  { id: 'u_brique', machine: 'four', entrees: { argile: 1 }, sortie: { brique: 1 }, duree: 3 },
  { id: 'u_chaux', machine: 'four', entrees: { calcaire: 1 }, sortie: { chaux: 1 }, duree: 3 },
  { id: 'u_verre', machine: 'four', entrees: { sable: 2 }, sortie: { verre: 1 }, duree: 3 },
  { id: 'u_acier', machine: 'four', entrees: { ferraille: 2, charbon: 1 }, sortie: { acier: 1 }, duree: 4 },
  { id: 'u_lingot_cuivre', machine: 'four', entrees: { minerai_cuivre: 1 }, sortie: { lingot_cuivre: 1 }, duree: 3 },
  { id: 'u_lingot_fer', machine: 'four', entrees: { minerai_fer: 1 }, sortie: { lingot_fer: 1 }, duree: 3 },
  // Presse
  { id: 'u_tole', machine: 'presse', entrees: { acier: 1 }, sortie: { tole: 1 }, duree: 2 },
  { id: 'u_engrenage', machine: 'presse', entrees: { acier: 1 }, sortie: { engrenage: 2 }, duree: 2 },
  { id: 'u_ressort', machine: 'presse', entrees: { acier: 1 }, sortie: { ressort: 2 }, duree: 2 },
  // Tréfileuse
  { id: 'u_fil_cuivre', machine: 'trefileuse', entrees: { lingot_cuivre: 1 }, sortie: { fil_cuivre: 2 }, duree: 2 },
  // Assembleuse
  { id: 'u_cable', machine: 'assembleuse', entrees: { fil_cuivre: 2, caoutchouc: 1 }, sortie: { cable: 1 }, duree: 3 },
  { id: 'u_ampoule', machine: 'assembleuse', entrees: { verre: 1, fil_cuivre: 1 }, sortie: { ampoule: 1 }, duree: 3 },
  { id: 'u_mecanisme', machine: 'assembleuse', entrees: { engrenage: 2, ressort: 1 }, sortie: { mecanisme: 1 }, duree: 4 },
  { id: 'u_moteur', machine: 'assembleuse', entrees: { mecanisme: 2, tole: 2, cable: 2 }, sortie: { moteur: 1 }, duree: 8 },
  { id: 'u_ciment', machine: 'assembleuse', entrees: { chaux: 1, argile: 1, sable: 1 }, sortie: { ciment: 2 }, duree: 3 },
  { id: 'u_beton', machine: 'assembleuse', entrees: { ciment: 1, sable: 2 }, sortie: { beton: 2 }, duree: 3 },
  { id: 'u_tapis', machine: 'assembleuse', entrees: { caoutchouc: 1, acier: 1 }, sortie: { tapis_roulant: 2 }, duree: 4 },
];
export const RECETTE_USINE: Record<string, RecetteUsine> = Object.fromEntries(RECETTES_USINE.map((r) => [r.id, r]));
export const recettesDe = (m: TypeMachine) => RECETTES_USINE.filter((r) => r.machine === m);

/** Les filons du quartier des usines : ce qu'une foreuse en tire. */
export const FILONS_USINE: { ressource: string; nom: string; taches: number; taille: [number, number] }[] = [
  { ressource: 'argile', nom: 'Glaisière', taches: 2, taille: [3, 3] },
  { ressource: 'ferraille', nom: 'Crassier de ferraille', taches: 2, taille: [3, 2] },
  { ressource: 'calcaire', nom: 'Banc de calcaire', taches: 1, taille: [3, 3] },
  { ressource: 'sable', nom: 'Tas de sable', taches: 1, taille: [3, 2] },
  { ressource: 'charbon', nom: 'Terril de charbon', taches: 1, taille: [3, 3] },
  { ressource: 'minerai_cuivre', nom: 'Veine de cuivre', taches: 1, taille: [2, 2] },
  { ressource: 'minerai_fer', nom: 'Veine de fer', taches: 1, taille: [2, 2] },
];

/** Le quartier des usines : une grille de cases de 16 px dans la carte de la ville (coin haut-gauche en cases). */
export const QUARTIER_USINES = { x: 55, y: 25, l: 26, h: 11 };

/** Au-delà de ces minutes d'absence, on ne simule plus pas à pas : on prolonge le débit mesuré. */
export const MINUTES_SIMULEES = 10;
/** Une absence ne compte pas au-delà de ces heures (24 avec le Grand tableau des Ateliers). */
export const HEURES_MAX_USINE = 12;
export const HEURES_MAX_USINE_NUIT = 24;
/** Les Grands rails : les Ateliers tournent plus vite. */
export const BONUS_RAILS = 0.25;
