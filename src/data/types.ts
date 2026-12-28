// Types du contenu de Lueur. Tout le contenu du jeu est décrit par des données :
// ajouter une ressource, une recette ou un royaume ne demande pas de toucher au moteur.
// Règles de cohérence : voir .agents/skills/lueur-economie/SKILL.md, vérifiées par `npm run check:eco`.

import type { FonctionDecor } from './decors.ts';

export type MetierId = 'cueillette' | 'bucheronnage' | 'minage' | 'peche' | 'artisanat' | 'arcanes';

export type RoyaumeId = 'bourg' | 'cerisiers' | 'brumes' | 'mines' | 'givre' | 'rivage' | 'astral' | 'ville';

/** Outils de récolte : un par métier de récolte (les arcanes se pratiquent à mains nues). */
export type OutilId = 'hache' | 'pioche' | 'faucille' | 'canne';

export type StationId = 'etabli' | 'autel' | 'scierie' | 'herboristerie' | 'bibliotheque' | 'forge' | 'tissage' | 'observatoire' | 'fonderie' | 'atelier';

export type Categorie =
  | 'bois' | 'mineral' | 'vegetal' | 'animal' | 'essence' // matières brutes (palier 1)
  | 'raffine' | 'composant' | 'tisane' | 'cle' | 'outil' // objets fabriqués (paliers 2-3)
  | 'equipement'                                         // lumières qui ouvrent les passages
  | 'meuble'                                             // à poser dans le Bourg (src/data/meubles.ts)
  | 'arcane'                                             // bâtons, tenues et grimoires des Songes (src/data/songes.ts)
  | 'songe'                                              // matières rapportées des Songes
  | 'rune'                                               // runes du bâton runique (src/data/runes.ts)
  | 'machine'                                            // pièces des Ateliers de Port-Fanal (src/data/usine.ts)
  | 'relique' | 'collection' | 'monnaie';               // à collectionner

/** Recoloration d'une icône (comme « coloriser » dans un logiciel de dessin). */
export interface Recolor {
  couleur: string; // couleur cible, ex. '#f0a0b8'
  force?: number;  // 0..1, 0.85 par défaut
  metal?: boolean; // ne recolore que les pixels gris (la lame d'un outil), pas le manche en bois
}

export interface Ressource {
  id: string;
  nom: string;
  desc: string;
  icone: number;          // index dans public/assets/icones/objets.png (grille 16 × 27 de 32 px)
  recolor?: Recolor;
  retro?: [number, number]; // [ligne, colonne] dans public/assets/icones/retro.png (32 × 32 cases de 16 px), prioritaire sur « icone »
  categorie: Categorie;
  palier: 1 | 2 | 3 | 4;
  royaume?: RoyaumeId;    // royaume d'origine pour les matières brutes et les reliques
  outil?: { type: OutilId; palier: 1 | 2 | 3 | 4 | 5 }; // outil de récolte : 1 pierre, 2 cuivre, 3 fer, 4 or, 5 lueur
  meuble?: number;        // case dans public/assets/icones/meubles.png (l'icône est le meuble lui-même) ; 100+ : Aube, 300+ : secrets/icones.png
  ocean?: [number, number]; // [ligne, colonne] dans public/assets/ocean/poissons.png (10 × 5 cases de 16 px), prioritaire
  secret?: boolean;         // récompense d'un secret (src/data/secrets.ts) : ni vendable, ni annoncée dans le Codex avant d'être trouvée
  ville?: number;           // case dans public/assets/icones/ville.png (16 colonnes de cases de 32 px, v1.6), prioritaire
}

export interface Recette {
  id: string;
  produit: string;        // id de ressource
  quantite: number;
  entrees: Record<string, number>;
  station: StationId;
  metier: 'artisanat' | 'arcanes';
  niveau: number;         // niveau de métier requis
  xp: number;
  savoir?: string;        // page de savoir des Songes à connaître d'abord (src/data/songes.ts)
  nom?: string;           // nom affiché dans le carnet, quand il diffère de celui du produit
}

export interface Butin {
  ressource: string;
  min: number;
  max: number;
}

export interface ButinRare {
  ressource: string;
  chance: number;         // 0..1 par récolte terminée
}

/**
 * Un morceau de planche. Par défaut : `frame` en tuiles de 16 px et taille en tuiles.
 * `px` [x, y, l, h] donne un rectangle exact en pixels pour les sprites qui ne suivent pas la grille ;
 * largeur et hauteur servent alors seulement à l'emprise sur la carte.
 */
export interface SpriteDef { cle: string; frame: number; largeur: number; hauteur: number; px?: [number, number, number, number] }

/** Un élément récoltable du monde : arbre, rocher, buisson, ruche… */
export interface Gisement {
  id: string;
  nom: string;
  royaume: RoyaumeId;
  sprite: SpriteDef;
  epuise?: SpriteDef;     // apparence une fois récolté
  metier: MetierId;
  coups: number;          // nombre d'actions avant récolte
  xp: number;
  butin: Butin[];
  rares?: ButinRare[];
  repousse: number;       // secondes avant réapparition
  densite: number;        // poids de génération dans le royaume
  bloque?: boolean;       // le joueur ne peut pas le traverser (vue de dessus)
  outil?: number;         // palier d'outil requis (0 ou absent = mains nues) ; l'outil dépend du métier
  etageMin?: number;      // vue de côté : n'apparaît qu'à partir de cet étage (0 = le plus haut)
  etageMax?: number;      // vue de côté : n'apparaît plus sous cet étage
  estran?: boolean;       // Rivage : posé sur l'estran, visible et récoltable seulement à marée basse
  etendu?: boolean;       // n'apparaît que dans la version étendue du royaume (après la fin de l'histoire)
}

export interface Creature {
  id: string;
  nom: string;
  royaume: RoyaumeId;
  essence: string;        // ressource donnée quand on l'apaise
  quantite: number;
  souffle: number;        // coût en souffle pour l'apaiser
  repos: number;          // secondes avant de pouvoir l'apaiser à nouveau
  nombre: number;         // combien en apparaissent
  etendu?: boolean;       // n'apparaît que dans les royaumes étendus (après la fin de l'histoire)
  visuel: {
    cle: string;          // planche de la créature
    repos: string;        // animation au repos
    deplacement?: string; // animation pendant un déplacement (sinon : glisse)
    teinte?: string;      // couleur appliquée au sprite
    alpha?: number;
    flotte?: boolean;     // flotte doucement au lieu de sauter
    distance?: number;    // longueur d'un déplacement en pixels
    droite?: boolean;     // la planche regarde vers la droite (sinon vers la gauche)
  };
}

/** Un élément de décor, sans interaction, semé sur la carte d'un royaume. */
export interface Decor {
  royaume: RoyaumeId;
  sprite: SpriteDef;
  densite: number;
  anim?: string;
  /** Vue de côté : posé au sol, suspendu au plafond ou accroché au mur du fond. */
  place?: 'sol' | 'plafond' | 'mur' | 'rive';
  /** Vue de dessus : nombre d'exemplaires posés ensemble (touffes, bouquets). */
  groupe?: number;
  /** N'apparaît que dans la version étendue du royaume. */
  etendu?: boolean;
  /** Ce qu'il fait quand on le touche (src/data/decors.ts) ; sans fonction, il ne fait que décorer. */
  fonction?: FonctionDecor;
}

export type Condition =
  | { type: 'chantier'; chantier: string; etape: number }
  | { type: 'objet'; objet: string }        // l'objet est consommé quand on ouvre le portail
  | { type: 'royaume'; royaume: RoyaumeId } // royaume déjà ouvert
  | { type: 'principale'; quete: string }   // la quête principale `quete` est terminée
  | { type: 'victoire'; songe: string };    // le boss de ce songe a été vaincu au moins une fois

export interface Royaume {
  id: RoyaumeId;
  nom: string;
  desc: string;
  sol: string;            // clé de texture du sol (même gabarit pour tous les sols Sprout)
  musique: string;
  essence: string;
  couleur: string;        // couleur d'ambiance de l'interface
  ouverture: Condition | null; // null : ouvert dès le début
  jouable: boolean;       // false : prévu dans le contenu mais pas encore construit en v0.1
  taille: { l: number; h: number }; // en tuiles
  /** Une fois la Lueur rallumée : l'île (ou les galeries) en plus grand, avec ses gisements et décors « étendus ». */
  etendu: { taille: { l: number; h: number } };
  /** Manière de jouer le royaume : île vue de dessus, ou galeries en vue de côté (plateformes, échelles). */
  vue: 'dessus' | 'cote';
  /** Ambiance propre au royaume : brume qui dérive, lueurs flottantes. */
  ambiance?: { brume?: string; lucioles?: string; neige?: string; etoiles?: string };
}

export interface EtapeChantier {
  nom: string;
  cout: Record<string, number>;
  /** L'étape ne s'ouvre qu'une fois cette condition remplie (ex. la fin de l'histoire pour le grand quai du Port). */
  condition?: Condition;
  recompense: string;     // texte affiché
  debloque?: { stations?: StationId[]; royaumes?: RoyaumeId[]; bonus?: string[] };
}

export interface Chantier {
  id: string;
  nom: string;
  desc: string;
  sprite: { cle: string; frame: number; l: number; h: number; px?: [number, number, number, number]; pied?: number }; // planche de bâtiments (frame) ou rectangle en pixels ; `pied` = perron qui dépasse sous la ligne des murs
  /** Chantier qui n'est pas un bâtiment (l'étang) : dessiné à part. */
  forme?: 'etang';
  position: { x: number; y: number }; // en tuiles, relative au centre du Bourg
  prerequis: Condition | null;
  etapes: EtapeChantier[];
  /** Décors qui apparaissent autour du bâtiment à partir d'une étape (décalage en pixels depuis le pied du bâtiment). */
  decors?: { etape: number; sprite: SpriteDef; dx: number; dy: number; anim?: string }[];
  /** Étapes après lesquelles le bâtiment est entier à l'écran (les suivantes l'embellissent). Par défaut : toutes. */
  acheve?: number;
  /** Bâtiment qui n'existe que dans le Bourg étendu (après la fin de l'histoire). */
  etendu?: boolean;
  /** Royaume où se trouve le chantier (le Bourg par défaut ; Port-Fanal depuis la v1.6). Sa position est relative au centre de ce royaume. */
  royaume?: RoyaumeId;
}

export interface Relique {
  id: string;             // aussi id de ressource (catégorie 'relique')
  royaume: RoyaumeId;
  source: string;         // id de gisement où on peut la trouver
  chance: number;
}

export type ModeleQuete =
  | { type: 'recolter'; ressource: string; base: number }
  | { type: 'fabriquer'; recette: string; base: number }
  | { type: 'apaiser'; base: number }
  | { type: 'contribuer'; base: number }
  | { type: 'xp'; metier: MetierId; base: number }
  | { type: 'visiter'; royaume: RoyaumeId }
  | { type: 'songe'; base: number };     // Ombres à dissiper dans les Songes

export interface QuetePrincipale {
  id: string;
  titre: string;
  texte: string;          // ce que dit Mira, l'esprit du Foyer
  objectif: string;       // résumé court pour le HUD
  condition:
    | { type: 'posseder'; objets: Record<string, number> }
    | { type: 'chantier'; chantier: string; etape: number }
    | { type: 'fabrique'; recette: string; n: number }
    | { type: 'visiter'; royaume: RoyaumeId }
    | { type: 'apaise'; n: number; creature?: string }
    | { type: 'passage'; passage: string }
    | { type: 'meuble'; meuble?: string; n: number }  // meubles posés dans le Bourg (un meuble précis, ou n'importe lesquels)
    | { type: 'songe'; n: number }                     // songes terminés
    | { type: 'maison'; niveau: number }               // ta maison, construite ou agrandie
    | { type: 'braseros'; n: number }                  // braseros rallumés dans la Toundra
    | { type: 'pierres'; n: number }                   // pierres-étoiles rallumées dans la Plaine Astrale
    | { type: 'secondaire'; quete: string }            // quête d'un habitant rendue (l'histoire passe par lui)
    | { type: 'victoire'; songe: string }              // boss d'un songe vaincu
    | { type: 'usine'; ressource: string; n: number }  // Port-Fanal : produits arrivés dans les caisses des Ateliers
    | { type: 'ventes'; n: number };                   // Port-Fanal : colis vendus à la Boutique
  recompense: Record<string, number>;
}

/**
 * Un passage fermé que l'exploration ouvre : une clairière close (vue de dessus) dont un obstacle barre l'entrée,
 * ou des étages plongés dans le noir (vue de côté). Un outil assez solide ou un objet précis l'ouvre pour toujours.
 */
export interface Passage {
  id: string;
  nom: string;            // le lieu révélé
  royaume: RoyaumeId;
  forme: 'clairiere' | 'obscurite';
  obstacle: string;       // ce qui barre le chemin
  verbe: string;          // l'action qui l'ouvre (« couper les ronces »)
  visuel: 'ronces' | 'tronc' | 'brume' | 'noir' | 'glace' | 'epave';
  requis: { outil: OutilId; palier: number } | { objet: string };
  desc: string;           // texte du Codex
  coffre: { eclats: number; objets: Record<string, number>; sprite: string }; // + une relique du royaume pas encore trouvée
  contenu?: string[];     // clairière : gisements plantés à l'intérieur
  etageMin?: number;      // obscurité : premier étage dans le noir (0 = le plus haut)
}
