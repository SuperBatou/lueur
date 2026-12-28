import { BATONS, BATON_DE_BASE, suiteVersEntreDeux } from '../data/runes.ts';
import type { NiveauxBaton } from '../data/batons.ts';
import type { HerosId } from '../data/heros.ts';
import type { MetierId, ModeleQuete, RoyaumeId, StationId } from '../data/types.ts';
import { EQUIPEMENTS, type Emplacement, type SongeId } from '../data/songes.ts';
import { ANCIENNES_ETOILES } from '../data/constellation.ts';
import { MEUBLE } from '../data/meubles.ts';
import { QUETES_PRINCIPALES } from '../data/quetes.ts';
import { usineVide, type EtatUsine } from './usine.ts';
import { boutiqueVide, type EtatBoutique } from './boutique.ts';
import { succesVide, type EtatSucces } from './succes.ts';
import { activitesVides, type MemoireActivites } from '../data/activites.ts';
import type { FaveurAutelId, TailleOffrande } from '../data/decors.ts';
import { reunirLesPierres } from './pierre.ts';

export const VERSION_SAUVEGARDE = 7;
export const CLE_SAUVEGARDE = 'lueur.sauvegarde';

export interface QueteJour {
  id: string;
  titre: string;
  modele: ModeleQuete;
  cible: number;
  progres: number;
  reclamee: boolean;
}

/** Une récompense venue de la vie réelle (app externe, minuteur, tâche…). Voir skill lueur-vie-reelle. */
export interface Offrande {
  id: string;                 // identifiant unique côté source : une offrande n'est comptée qu'une fois
  source: string;             // 'agenda', 'todo', 'sante', 'minuteur', 'manuel'…
  type: 'tache' | 'focus' | 'habitude' | 'sommeil' | 'sport' | 'agenda' | 'autre';
  titre?: string;             // libellé court, jamais de détail personnel sensible
  valeur?: number;            // ex. minutes de focus
  date?: string;              // AAAA-MM-JJ, par défaut aujourd'hui
}

/** Un meuble posé : case du coin haut-gauche de son emprise. `depuis` : début de la production en cours. */
export interface MeublePose {
  id: string; tx: number; ty: number; depuis?: number; lieu?: 'maison';
  eteint?: boolean;  // lampe ou cheminée éteinte
  servi?: string;    // dernier jour où il a servi (plante arrosée, tiroir fouillé)
} // sans lieu : dehors, dans le Bourg

/** Niveaux du réglage « Distance de la caméra » (Options) : multiplicateur du zoom automatique. */
export const NIVEAUX_ZOOM = [
  { valeur: 0.5, nom: 'Très loin' }, { valeur: 0.75, nom: 'Loin' }, { valeur: 1, nom: 'Normale' },
  { valeur: 1.25, nom: 'Proche' }, { valeur: 1.5, nom: 'Très proche' },
];

/** Quête secondaire : « active » une fois acceptée, « rendue » une fois la récompense reçue. `progres` sert aux objectifs à compteur. */
export interface EtatSecondaire { etat: 'active' | 'rendue'; progres: number; /** Quêtes qui reviennent : combien de fois on les a rendues. */ fois?: number; /** Compteurs de la ville : valeur au moment d'accepter. */ depart?: number }

/** Port-Fanal (v1.6) : ce qui n'est ni les Ateliers ni la Boutique. */
export interface EtatVille {
  fil: number;                                         // le fil de Port-Fanal : index dans QUETES_VILLE (src/data/quetes.ts)
  annonce: boolean;                                    // Mira a déjà parlé du Lumen (sauvegardes d'avant la v1.6)
  kit: boolean;                                        // Margot a donné de quoi démarrer les Ateliers
  bazar: { jour: string; achats: Record<string, number> }; // achats du jour au Bazar du Marché couvert
  courrier: { tournees: number; record: number; jour: string; duJour: number; sous: number }; // tournées de Cocotte
}
export const villeVide = (): EtatVille => ({ fil: 0, annonce: false, kit: false, bazar: { jour: '', achats: {} }, courrier: { tournees: 0, record: 0, jour: '', duJour: 0, sous: 0 } });

export interface EtatSonges {
  equipe: Record<Emplacement, string | null>;
  constellation: string[];                   // étoiles allumées (src/data/constellation.ts), sans l'Étoile du Bourg
  depense: Record<string, number>;           // ce qu'ont coûté les étoiles allumées : rendu tel quel quand on éteint le ciel
  rangs: Record<string, number>;             // v1.8 : rang des étoiles mineures renforcées (2 ou 3 ; absent = 1)
  depenseVoies: Record<string, Record<string, number>>; // la part de « depense » de chaque Voie, rendue quand on la quitte
  acquises: string[];                        // étoiles allumées avant la v1.8, à l'ancien prix : elles se rallument gratuitement
  savoirs: Record<string, number>;           // pages de savoir -> date
  stats: { songes: number; ombres: number; victoires: number; majeures: number; meilleurTemps: number; meilleurNiveau: number };
  parSonge: Partial<Record<SongeId, RecordSonge>>;
  choisi: SongeId;                           // dernier songe choisi dans le panneau
  pierres: SongeId[];                        // v1.9 : songes éveillés dans la Pierre des songes, en plus du Jardin (src/jeu/pierre.ts)
  reunies?: boolean;                         // les anciennes stèles viennent d'être réunies : Mira doit encore le dire
  /** Bâton runique : la suite de runes composée dans le grimoire (null = emplacement vide). */
  runes: (string | null)[];
  /** v1.2 : la suite gardée pour chaque bâton (« branche » sans bâton), reprise quand on le rééquipe. */
  suites: Record<string, (string | null)[]>;
  /** v1.2 : suites enregistrées dans l'atelier (4 au plus). */
  presets: ({ nom: string; suite: (string | null)[] } | null)[];
  /** Veille choisie pour chaque songe (0 = normale, jusqu'à 10 : plus dur, plus de butin). */
  veille: Partial<Record<SongeId, number>>;
  /** v1.8 : niveaux d'amélioration de chaque bâton (« branche » sans bâton). */
  batons: Record<string, NiveauxBaton>;
  /** v1.8 : pages de chaque grimoire ; null = la page d'origine (la première) ou une page blanche. */
  pages: Record<string, (string | null)[]>;
  /** 2 : les déclencheurs se posent entre deux sorts (avant la v1.8, devant). */
  grammaire: number;
}

export interface RecordSonge { tentatives: number; victoires: number; meilleurTemps: number; meilleurNiveau: number; veilleMax?: number }

/** Une descente mémorable dans le Songe sans fond (les meilleures sont gardées). */
export interface DescenteAbysse { p: number; depart: number; temps: number; niveau: number; echos: number; date: number; eveil: number }
export interface EtatAbysse {
  echos: number;                       // à dépenser dans le Puits
  totalCycle: number;                  // gagnés depuis le dernier Éveil
  total: number;                       // gagnés depuis toujours
  lucidite: number;                    // gagnée par les Éveils
  eveils: number;
  niveaux: Record<string, number>;     // améliorations du Puits (remises à zéro par l'Éveil)
  runes: Record<string, number>;       // runes élevées (remises à zéro par l'Éveil)
  record: number;                      // profondeur la plus basse atteinte, depuis toujours
  recordCycle: number;                 // depuis le dernier Éveil
  depart: number;                      // profondeur de départ choisie
  murmure: number;                     // dernière récolte du Puits (ms)
  descentes: number;
  meilleures: DescenteAbysse[];
}

/** Accéléré des Songes : ×1, ×2 ou ×5 (pour les débuts de nuit trop faciles). */
export type VitesseSonge = 1 | 2 | 5;
export const VITESSES_SONGE: VitesseSonge[] = [1, 2, 5];

export interface EtatSecrets {
  trouves: Record<string, number>;   // secret -> date
  indices: string[];                 // secrets dont l'indice clair est connu
  marques: Record<string, number>;   // compteurs et étapes (retours bredouilles, habits du bonhomme, couleur de la lanterne…)
  jours: Record<string, string>;     // meuble -> dernier jour où il a servi
  repos: string[];                   // compagnes laissées au repos
  annonce: boolean;                  // Mira a parlé des secrets
  maree: number;                     // avance donnée à la marée par la conque (ms)
  musique?: string;                  // air choisi sur la Boîte à musique
}
export const secretsVides = (): EtatSecrets => ({ trouves: {}, indices: [], marques: {}, jours: {}, repos: [], annonce: false, maree: 0 });

/** Les décors qui servent (src/data/decors.ts, src/jeu/decors.ts). */
export interface EtatDecors {
  jour: string;                        // le jour des compteurs ci-dessous
  faits: Record<string, number>;       // ce qui a déjà servi aujourd'hui (meuble, `royaume:n° du décor`…) et combien de fois
  puits: number;                       // prochaine gorgée d'eau fraîche (ms)
  banniere: string | null;             // la bannière hissée
  lettre: number;                      // rang de la dernière lettre reçue
  /** Ce qui attend la prochaine nuit : faveur de l'autel, linge propre. */
  nuit: { faveur?: { id: FaveurAutelId; taille: TailleOffrande }; linge?: boolean };
}
export const decorsVides = (): EtatDecors => ({ jour: '', faits: {}, puits: 0, banniere: null, lettre: -1, nuit: {} });

/** Ce qui s'affiche par-dessus le jeu. « auto » : discret et réduit au tactile, complet à l'ordinateur (src/ui/affichage.ts). */
export interface OptionsAffichage {
  notifications: 'auto' | 'discretes' | 'completes';
  notifsMasquees: string[];                                // familles de notifications coupées
  suiviQuetes: 'auto' | 'tout' | 'principale' | 'reduit';  // les cartes de droite
  jauges: 'auto' | 'tout' | 'reduit';                      // les jauges de gauche
}

/** La descente en cours dans les Mines : une mine neuve à chaque départ du Bourg, figée jusqu'à la remontée. */
export interface Descente {
  graine: number;
  riche: number;                      // palier aux filons abondants, le jour du départ
  etendu: boolean;                    // la Lueur était rallumée au départ
  bonus: number;                      // filons en plus (0.1 = +10 %)
  boucle: number;                     // galeries inexplorées franchies au-delà du trentième étage
  butin: Record<string, number>;      // ce qu'on a tiré de la roche depuis le départ
}

export interface Etat {
  version: number;
  graine: number;
  creeLe: number;
  inventaire: Record<string, number>;
  decouvert: Record<string, number>;          // id -> date de découverte (Codex)
  metiers: Record<MetierId, { niveau: number; xp: number }>;
  chantiers: Record<string, { etape: number; depot: Record<string, number> }>; // etape = nb d'étapes terminées
  stations: StationId[];
  bonus: string[];
  royaumesOuverts: RoyaumeId[];
  royaumesVisites: RoyaumeId[];
  royaume: RoyaumeId;
  position: { x: number; y: number } | null;
  /** Mines Profondes : palier le plus profond atteint, et palier où l'on se trouve (src/data/mines.ts). */
  mines?: { atteint: number; actuel: number; descente?: Descente };
  harmonie: Partial<Record<RoyaumeId, number>>;
  harmoniePaliers: Record<string, true>;
  souffle: number;
  epuises: Record<string, number>;           // `${royaume}:${index}` -> horodatage de repousse
  coupsEnCours: Record<string, number>;
  repos: Record<string, number>;             // créatures : `${royaume}:${index}` -> fin du repos
  creaturesApaisees: Record<string, number>; // id de créature -> nombre de fois (Codex)
  stats: { recoltes: number; fabriques: Record<string, number>; apaisees: number; contributions: number };
  effets: { id: string; fin: number }[];      // tisanes, inspiration…
  principale: number;                        // index de la quête principale en cours
  passages: Record<string, number>;          // passages ouverts -> date d'ouverture
  coffres: Record<string, number>;           // coffres des passages déjà ouverts -> date
  journee: { date: string; quetes: QueteJour[]; bonusRecupere: boolean; avis?: boolean; /** Le Dé du destin a déjà servi aujourd'hui. */ relance?: boolean };
  meubles: MeublePose[];                     // meubles posés dans le Bourg d'Aube
  secondaires: Record<string, EtatSecondaire>; // quêtes secondaires acceptées (src/data/pnj.ts)
  epinglees: string[];                       // quêtes secondaires affichées dans le HUD (3 au plus)
  recettesEpinglees: string[];               // « Ma liste » (v1.9) : les recettes à fabriquer, dans l'ordre où on les a ajoutées
  quantitesEpinglees: Record<string, number>; // combien d'objets on en veut encore (1 par défaut)
  chantiersSuivis: string[];                 // « Ma liste » : les chantiers dont on veut finir l'étape en cours
  /** Arbres de talents : rang de chaque talent appris. */
  talents: Record<string, number>;
  /** Aptitudes : pratique cumulée (pixels marchés, souffle dépensé, dégâts encaissés, tirs du bâton). */
  aptitudes: Record<string, number>;
  pnjRencontres: string[];                   // habitants à qui l'on a parlé (Codex)
  banc: number;                              // le banc rend tout le souffle : prochain repos possible
  charmePalier: number;                      // plus haut palier de Charme déjà annoncé (-1 : aucun)
  songes: EtatSonges;
  serie: { jours: number; dernierJour: string | null; paliers: number[]; record: number };
  offrandes: { recues: Record<string, string>; parJour: Record<string, number>; journal: (Offrande & { recueLe: number; effet: string })[] };
  /** Ta maison : niveau (0 = ruine), papier peint et parquet choisis, décorations achetées. */
  maison: { niveau: number; mur: string; sol: string; decorations: string[] };
  /** Échoppe de Noisette, remise à zéro chaque jour. */
  echoppe: { jour: string; achats: Record<string, number>; rachat: number; trocs: string[]; vitrine: string[]; faits: string[] };
  /** Pêche à l'étang : améliorations du matériel, prises par espèce, récompenses du pêcheur déjà reçues. */
  /** Pêche : `recompenses` compte celles de Papy (étang) ; `paliers` celles des autres eaux (glace, mer). */
  peche: { ameliorations: Record<string, number>; prises: Record<string, number>; recompenses: number; sorties: number; paliers: Record<string, number> };
  braseros: number[];                        // Toundra : braseros rallumés (numéros sur la carte)
  pierres: number[];                         // Plaine Astrale : pierres-étoiles rallumées (numéros sur la carte)
  /** Plaine Astrale : étoiles filantes ramassées. Histoire : vrai une fois la Lueur rallumée (fin vue). */
  etoiles: number;
  fin: boolean;
  /** Moulin des automates : niveau de chaque machine, transformeurs en marche, stock (fractions comprises), dernière mise à jour. */
  automates: { niveaux: Record<string, number>; arretes: string[]; stock: Record<string, number>; maj: number };
  /** Le Songe sans fond (après-jeu incrémental), voir src/data/abysse.ts. */
  abysse: EtatAbysse;
  /** Chapiteau des fêtes : jour de la dernière fête. */
  fete: string;
  /** Bourg étendu : arbres, rochers et décors déplacés (`g12` gisement n° 12, `d40` décor n° 40) -> nouvelle case. */
  deplaces: Record<string, { tx: number; ty: number }>;
  /** « Bien reposé » (lit de la maison, confort 45) : une fois par jour. */
  repose: { jour: string; fin: number };
  /** Les secrets (v1.7, src/data/secrets.ts) : trouvés (date), énigmes éclaircies par la Théière, compteurs, usages du jour… */
  secrets: EtatSecrets;
  options: { musique: number; sons: number; zoom: number; heros: HerosId; vitesseSonge: VitesseSonge; flecheQuete: boolean; petales: boolean } & OptionsAffichage; // petales : pétales sous les pas (Le Chœur du Bois) ; flecheQuete : flèche vers l'habitant de la quête ; zoom : multiplicateur de la vue du jeu (0,5 à 1,5) ; vitesseSonge : accéléré des Songes
  /** Port-Fanal (v1.6) : la grille des Ateliers, la Boutique et sa réserve, le Bazar et le courrier. */
  usine: EtatUsine;
  boutique: EtatBoutique;
  ville: EtatVille;
  /** Succès, défis et Gloire (v1.7). */
  succes: EtatSucces;
  /** Les activités des îles : records, améliorations, troupe (src/data/activites.ts). */
  activites: MemoireActivites;
  /** Les décors qui servent : usages du jour, bannière hissée, faveurs de la prochaine nuit. */
  decors: EtatDecors;
}

export function etatInitial(): Etat {
  return {
    version: VERSION_SAUVEGARDE,
    graine: Math.floor(Math.random() * 1e9),
    creeLe: Date.now(),
    inventaire: {},
    decouvert: {},
    metiers: {
      cueillette: { niveau: 1, xp: 0 }, bucheronnage: { niveau: 1, xp: 0 }, minage: { niveau: 1, xp: 0 },
      peche: { niveau: 1, xp: 0 }, artisanat: { niveau: 1, xp: 0 }, arcanes: { niveau: 1, xp: 0 },
    },
    chantiers: {},
    stations: [],
    bonus: [],
    royaumesOuverts: ['bourg'],
    royaumesVisites: ['bourg'],
    royaume: 'bourg',
    position: null,
    harmonie: {},
    harmoniePaliers: {},
    souffle: 40,
    epuises: {},
    coupsEnCours: {},
    repos: {},
    creaturesApaisees: {},
    stats: { recoltes: 0, fabriques: {}, apaisees: 0, contributions: 0 },
    effets: [],
    principale: 0,
    passages: {},
    coffres: {},
    journee: { date: '', quetes: [], bonusRecupere: false },
    meubles: [],
    secondaires: {},
    epinglees: [],
    recettesEpinglees: [],
    quantitesEpinglees: {},
    chantiersSuivis: [],
    talents: {},
    aptitudes: {},
    pnjRencontres: [],
    banc: 0,
    charmePalier: -1,
    songes: {
      equipe: { baton: null, chapeau: null, tenue: null, bottes: null, amulette: null, grimoire: null },
      constellation: [],
      depense: {}, rangs: {}, depenseVoies: {}, acquises: [],
      savoirs: {},
      runes: [], suites: {}, presets: [null, null, null, null], veille: {}, batons: {}, pages: {}, grammaire: 2,
      stats: { songes: 0, ombres: 0, victoires: 0, majeures: 0, meilleurTemps: 0, meilleurNiveau: 0 },
      parSonge: {},
      choisi: 'jardin',
      pierres: [],
    },
    serie: { jours: 0, dernierJour: null, paliers: [], record: 0 },
    offrandes: { recues: {}, parJour: {}, journal: [] },
    maison: { niveau: 0, mur: 'mur_bois', sol: 'sol_chene', decorations: ['mur_bois', 'sol_chene'] },
    echoppe: { jour: '', achats: {}, rachat: 0, trocs: [], vitrine: [], faits: [] },
    peche: { ameliorations: {}, prises: {}, recompenses: 0, sorties: 0, paliers: {} },
    braseros: [],
    pierres: [],
    etoiles: 0,
    fin: false,
    automates: { niveaux: {}, arretes: [], stock: {}, maj: 0 },
    abysse: { echos: 0, totalCycle: 0, total: 0, lucidite: 0, eveils: 0, niveaux: {}, runes: {}, record: 0, recordCycle: 0, depart: 1, murmure: 0, descentes: 0, meilleures: [] },
    fete: '',
    deplaces: {},
    repose: { jour: '', fin: 0 },
    secrets: secretsVides(),
    options: { musique: 0.4, sons: 0.7, zoom: 1, heros: 'lapin', vitesseSonge: 1, flecheQuete: true, petales: true, notifications: 'auto', notifsMasquees: [], suiviQuetes: 'auto', jauges: 'auto' },
    usine: usineVide(),
    boutique: boutiqueVide(),
    ville: villeVide(),
    succes: succesVide(),
    activites: activitesVides(),
    decors: decorsVides(),
  };
}

/** Charge la sauvegarde et la met à niveau si besoin (une migration par version). */
/** L'ordre des quêtes de Mira en v6 (avant les habitants humains), pour reprendre au bon endroit. */
const IDS_PRINCIPALES_V6 = ['premiers_pas', 'deblayer', 'etabli', 'outils', 'verger', 'atre', 'meubles', 'maison', 'etang', 'cerisiers', 'grenouilles', 'herboristerie', 'scierie', 'echoppe', 'pierre_songes', 'premier_songe', 'bibliotheque', 'cle_brumes', 'brumes', 'esprits', 'soie', 'tissage', 'encre', 'grimoires', 'cle_mines', 'mines', 'chauves_souris', 'charbon_cuivre', 'forge', 'lingots', 'pioche_cuivre', 'fer', 'lampe', 'cle_givre', 'toundra', 'braseros', 'cle_rivage', 'rivage', 'coque', 'port', 'cle_astrale', 'plaine', 'pierres', 'feux_follets', 'phare_fondations', 'phare_coeur', 'lueur', 'terres_nouvelles', 'outils_lueur', 'moulin_automates', 'couronne', 'lueur_eternelle', 'chaine_atelier', 'grande_halle', 'bourg_lumiere', 'la_fete'];

export function chargerEtat(): Etat | null {
  try {
    const brut = localStorage.getItem(CLE_SAUVEGARDE);
    if (!brut) return null;
    const lu = JSON.parse(brut) as Partial<Etat>;
    // v2 : outils de récolte. Une partie qui avait déjà l'établi reçoit hache, pioche et faucille de pierre.
    if ((lu.version ?? 1) < 2) {
      if (lu.stations?.includes('etabli') && lu.inventaire) {
        for (const id of ['hache_pierre', 'pioche_pierre', 'faucille_pierre']) {
          if (!lu.inventaire[id]) lu.inventaire[id] = 1;
        }
      }
      // La quête « outils » est arrivée en 4e position, « pioche_cuivre » et « fer » juste avant « cle_givre ».
      const p = lu.principale ?? 0;
      lu.principale = p <= 2 ? p : p <= 21 ? p + 1 : p === 22 ? 23 : p + 3;
    }
    // v3 : passages d'exploration. « verger » arrive en 5e position, « lampe » juste avant « cle_givre ».
    if ((lu.version ?? 1) < 3) {
      const p = lu.principale ?? 0;
      lu.principale = p <= 3 ? p : p <= 24 ? p + 1 : p + 2;
    }
    // v4 : meubles et Songes. « meubles » arrive en 7e position, « pierre_songes » et « premier_songe » après « scierie ».
    if ((lu.version ?? 1) < 4) {
      const p = lu.principale ?? 0;
      lu.principale = p <= 5 ? p : p <= 9 ? p + 1 : p + 3;
    }
    // v5 : la grande Constellation remplace l'arbre de 15 nœuds. La poussière dépensée est rendue, le ciel repart du Bourg.
    // Les songes déjà joués comptent pour le Jardin endormi, le seul qui existait.
    if ((lu.version ?? 1) < 5 && lu.songes) {
      const rendu = (lu.songes.constellation ?? []).reduce((n, id) => n + (ANCIENNES_ETOILES[id] ?? 0), 0);
      if (rendu && lu.inventaire) lu.inventaire.poussiere_songe = (lu.inventaire.poussiere_songe ?? 0) + rendu;
      lu.songes.constellation = [];
      const st = lu.songes.stats;
      if (st?.songes) lu.songes.parSonge = { jardin: { tentatives: st.songes, victoires: st.victoires, meilleurTemps: st.meilleurTemps, meilleurNiveau: st.meilleurNiveau } };
      (lu as Partial<Etat> & { rendu?: number }).rendu = rendu;
    }
    // v6 : maison, Échoppe et étang. « maison » et « etang » arrivent après « meubles », « echoppe » après « scierie ».
    if ((lu.version ?? 1) < 6) {
      const p = lu.principale ?? 0;
      lu.principale = p <= 6 ? p : p <= 10 ? p + 2 : p + 3;
    }
    // v7 : les habitants humains. De nouvelles quêtes de Mira s'insèrent dans l'histoire : on reprend juste après
    // la dernière quête terminée, pour que celles qui viennent d'arriver se proposent tout de suite.
    if ((lu.version ?? 1) < 7) {
      const p = Math.min(lu.principale ?? 0, IDS_PRINCIPALES_V6.length);
      if (p > 0) lu.principale = QUETES_PRINCIPALES.findIndex((q) => q.id === IDS_PRINCIPALES_V6[p - 1]) + 1;
    }
    // v1.8 : le ciel s'agrandit et ses prix changent. Les étoiles déjà allumées restent acquises pour toujours.
    if (lu.songes && !lu.songes.acquises) {
      lu.songes.acquises = [...(lu.songes.constellation ?? [])];
      lu.songes.depense = {};
    }
    // Les champs ajoutés plus tard reprennent leur valeur par défaut.
    const etat = { ...etatInitial(), ...lu, version: VERSION_SAUVEGARDE } as Etat;
    etat.options = { ...etatInitial().options, ...etat.options };
    if (!VITESSES_SONGE.includes(etat.options.vitesseSonge)) etat.options.vitesseSonge = 1;
    const grammaire = etat.songes?.grammaire ?? 1;
    etat.songes = { ...etatInitial().songes, ...etat.songes };
    if (grammaire < 2) majGrammaire(etat.songes);
    if (lu.songes && !lu.songes.pierres) reunirLesPierres(etat);
    etat.maison = { ...etatInitial().maison, ...etat.maison };
    etat.peche = { ...etatInitial().peche, ...etat.peche };
    etat.automates = { ...etatInitial().automates, ...etat.automates };
    etat.abysse = { ...etatInitial().abysse, ...etat.abysse };
    etat.secrets = { ...secretsVides(), ...etat.secrets };
    etat.usine = { ...usineVide(), ...etat.usine };
    etat.boutique = { ...boutiqueVide(), ...etat.boutique, stats: { ...boutiqueVide().stats, ...etat.boutique?.stats } };
    etat.succes = { ...succesVide(), ...etat.succes };
    etat.activites = { ...activitesVides(), ...etat.activites };
    etat.decors = { ...decorsVides(), ...etat.decors };
    // Un meuble posé avant de savoir produire (les étagères à fioles) commence maintenant.
    for (const m of etat.meubles) if (!m.depuis && MEUBLE[m.id]?.usage?.type === 'production') m.depuis = Date.now();
    const v = villeVide();
    etat.ville = { ...v, ...etat.ville, bazar: { ...v.bazar, ...etat.ville?.bazar }, courrier: { ...v.courrier, ...etat.ville?.courrier } };
    return etat;
  } catch {
    return null;
  }
}

/** v1.8 : les déclencheurs passent entre leurs deux sorts, et la rune du grimoire équipé entre dans le bâton. */
function majGrammaire(s: EtatSonges) {
  s.runes = suiteVersEntreDeux(s.runes ?? []);
  s.suites = Object.fromEntries(Object.entries(s.suites ?? {}).map(([id, suite]) => [id, suiteVersEntreDeux(suite)]));
  s.presets = s.presets.map((x) => (x ? { ...x, suite: suiteVersEntreDeux(x.suite) } : null));
  const offerte = s.equipe.grimoire ? EQUIPEMENTS[s.equipe.grimoire]?.rune : null;
  if (offerte) {
    // La page s'ajoute au bout du bâton : sa rune y est déjà, comme elle arrivait au début de chaque nuit.
    const cases = (BATONS[s.equipe.baton ?? ''] ?? BATON_DE_BASE).emplacements;
    const suite = Array.from({ length: cases }, (_, k) => s.runes[k] ?? null);
    const libre = suite.indexOf(null);
    if (libre >= 0) suite[libre] = offerte; else suite.push(offerte);
    s.runes = suite;
  }
  s.grammaire = 2;
}

export function sauverEtat(etat: Etat) {
  localStorage.setItem(CLE_SAUVEGARDE, JSON.stringify(etat));
}
