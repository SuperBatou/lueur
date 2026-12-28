// Les décors qui servent à quelque chose : ce que font les meubles posés, les décors des îles et ceux de Port-Fanal.
// Un objet tient la promesse de son dessin : on s'assied sur une chaise, on boit au puits, on lit une horloge.
// Règles : src/jeu/decors.ts. Effets à l'écran : src/monde/decors.ts. Fenêtres : src/ui/decors-ui.ts.
import type { MetierId } from './types.ts';

/** Ce que fait un meuble d'usage « objet » quand on le touche. */
export type GenreObjet =
  | 'autel' | 'alchimie' | 'chaudron' | 'table' | 'horloge' | 'poteau' | 'armoire'           // ouvrent une fenêtre
  | 'lutrin' | 'etabli' | 'livres' | 'trophee'                                                // ouvrent un panneau du menu
  | 'puits' | 'courrier' | 'banniere' | 'cristal' | 'linge' | 'jour';                         // agissent tout de suite

/** Un décor des îles qui répond quand on le touche. */
export type FonctionDecor = 'stele' | 'bougie' | 'toile' | 'cocon' | 'bonhomme' | 'chat_neige' | 'sapin_fete' | 'casier' | 'tonneau' | 'barque' | 'arbre_etoile';

// ─── L'autel de cristal : une faveur pour la prochaine nuit ────────────
export type EffetNuit = Partial<Record<'pv' | 'degats' | 'vitesse' | 'chance' | 'xp' | 'protection', number>>;
export type FaveurAutelId = 'force' | 'vigueur' | 'celerite' | 'carapace' | 'fortune' | 'clarte';
export interface FaveurAutel { id: FaveurAutelId; nom: string; effet: EffetNuit; texte: (n: number) => string; couleur: string; icone: string }
export const FAVEURS_AUTEL: FaveurAutel[] = [
  { id: 'force', nom: 'Force', effet: { degats: 10 }, texte: (n) => `+${10 * n} % de dégâts`, couleur: '#ff9a8a', icone: 'rune_braise' },
  { id: 'vigueur', nom: 'Vigueur', effet: { pv: 15 }, texte: (n) => `+${15 * n} PV`, couleur: '#ff8fb0', icone: 'coeur' },
  { id: 'celerite', nom: 'Célérité', effet: { vitesse: 6 }, texte: (n) => `+${6 * n} % de vitesse`, couleur: '#9fe8ff', icone: 'rune_dard' },
  { id: 'carapace', nom: 'Carapace', effet: { protection: 6 }, texte: (n) => `−${6 * n} % de dégâts reçus`, couleur: '#a8dcff', icone: 'rune_cristal' },
  { id: 'fortune', nom: 'Fortune', effet: { chance: 15 }, texte: (n) => `+${15 * n} % de butin`, couleur: '#ffe08a', icone: 'eclat' },
  { id: 'clarte', nom: 'Clarté', effet: { xp: 10 }, texte: (n) => `+${10 * n} % de lumière`, couleur: '#fff1a8', icone: 'rune_etincelle' },
];
/** Les deux offrandes : la grande compte double. */
export const OFFRANDES_AUTEL = {
  petite: { nom: 'Petite offrande', cout: { poussiere_songe: 30 } as Record<string, number>, force: 1 },
  grande: { nom: 'Grande offrande', cout: { poussiere_songe: 90, larme_ombre: 2 } as Record<string, number>, force: 2 },
};
export type TailleOffrande = keyof typeof OFFRANDES_AUTEL;
/** Le linge propre de la corde : pour la prochaine nuit, une fois par jour. */
export const LINGE: EffetNuit = { pv: 10, vitesse: 4 };
/** La Lanterne onirique allumée dans le Bourg veille sur chaque nuit. */
export const VEILLE_LANTERNE: EffetNuit = { protection: 5 };

// ─── La table d'alchimie et le chaudron ────────────────────────────────
/** Essences données pour une essence d'une autre sorte. */
export const TAUX_ALCHIMIE = 3;
/** Une tisane bue au chaudron, bien chaude : effet et souffle multipliés. */
export const FORCE_CHAUDRON = 1.5;

// ─── Les tables : manger, et recevoir ──────────────────────────────────
/** Ce qui se mange, et le souffle rendu. */
export const REPAS: Record<string, number> = {
  fraise: 4, pomme: 6, champignon_rose: 6, baie_givre: 7, miel: 10, gelee_royale: 30,
};
/** Un banquet : plusieurs mets différents, une fois par jour, sur une grande table. */
export const BANQUET = { mets: 3, parMets: 3, minutes: { grande_table: 20, grande_table_doree: 40 } as Record<string, number> };

// ─── Les puits ─────────────────────────────────────────────────────────
export const PUITS = { souffle: 20, minutes: 10 };

// ─── Les bannières : une seule flotte à la fois ────────────────────────
export const BONUS_BANNIERE = 0.1;
export const BANNIERES: Record<string, { metiers: MetierId[] | 'tous'; texte: string }> = {
  banniere_rouge: { metiers: ['bucheronnage', 'minage'], texte: '+10 % d’XP de bûcheronnage et de minage' },
  banniere_bleue: { metiers: ['cueillette', 'peche'], texte: '+10 % d’XP de cueillette et de pêche' },
  banniere_doree: { metiers: ['artisanat', 'arcanes'], texte: '+10 % d’XP d’artisanat et d’arcanes' },
  banniere_lueur: { metiers: 'tous', texte: '+10 % d’XP dans tous les métiers' },
};

/** Une cheminée qui brûle : le souffle revient un peu plus vite. */
export const CHALEUR = 1.2;

// ─── Ce qui sert une fois par jour ─────────────────────────────────────
export interface ObjetDuJour {
  /** La première matière que la partie connaît déjà est donnée (sinon la dernière). */
  dons: [string, number][];
  max: number;          // exemplaires servis par jour, pour un même meuble
  fait: string;         // ce qu'on lit en se servant
  deja: string[];       // ce qu'on lit ensuite
  plante?: boolean;     // on l'arrose
}
const DEJA_ARROSE = ['La terre est encore humide. À demain !'];
export const OBJETS_DU_JOUR: Record<string, ObjetDuJour> = {
  tournesol: { dons: [['pollen', 3]], max: 3, plante: true, fait: 'Le tournesol s’ébroue et te couvre de pollen.', deja: DEJA_ARROSE },
  pot_fleurs: { dons: [['petale', 2], ['pollen', 2]], max: 3, plante: true, fait: 'La fleur se redresse et laisse tomber un petit merci.', deja: DEJA_ARROSE },
  jardiniere: { dons: [['petale', 3], ['pollen', 2]], max: 3, plante: true, fait: 'Les coquelicots s’ouvrent tous en même temps.', deja: DEJA_ARROSE },
  plante_verte: { dons: [['pomme', 2]], max: 3, plante: true, fait: 'Surprise : c’était un pommier nain.', deja: DEJA_ARROSE },
  grande_plante: { dons: [['resine', 2], ['fibre', 4]], max: 3, plante: true, fait: 'Une longue feuille se détache. Elle avait fait son temps.', deja: DEJA_ARROSE },
  fougere: { dons: [['feuille_ambre', 1], ['fibre', 3]], max: 3, plante: true, fait: 'La fougère déroule une crosse, l’air satisfait.', deja: DEJA_ARROSE },
  tonneau: { dons: [['pomme', 3]], max: 1, fait: 'Au fond du tonneau, des pommes bien fraîches.', deja: ['Plus une pomme. Le tonneau se remplit la nuit, ne demande pas comment.'] },
  botte_foin: { dons: [['fibre', 6]], max: 1, fait: 'Tu plonges la main dans les fibres. Pas d’aiguille, mais de quoi tresser.', deja: ['Toujours pas d’aiguille.'] },
  commode: { dons: [['eclat', 1]], max: 1, fait: 'Un éclat oublié au fond d’un tiroir !', deja: ['Des chaussettes dépareillées. Rien d’autre aujourd’hui.'] },
  commode_peinte: { dons: [['miel', 2], ['fraise', 3]], max: 1, fait: 'Quelqu’un a rangé des douceurs derrière la belle vaisselle.', deja: ['La belle vaisselle. On n’y touche pas.'] },
  maison_poupee: {
    dons: [['eclat', 1]], max: 1, fait: 'Un tout petit loyer t’attend sur le tout petit paillasson.',
    deja: ['Par la fenêtre, tu vois une maison de poupée encore plus petite.', 'Une lumière vient de s’éteindre à l’étage.', 'Quelqu’un a déplacé les meubles. Ce n’est pas toi.'],
  },
};
/** Première lecture du jour. */
export const LECTURE = { xpLutrin: 25, minutesLivres: 10, xpCristal: 10, xpStele: 12 };

// ─── La boîte aux lettres ──────────────────────────────────────────────
/** Une lettre par jour, d'un habitant déjà rencontré. `don` : la première matière déjà connue, sinon des éclats. */
export interface Lettre { de: string; texte: string; don: [string, number][] }
export const LETTRES: Lettre[] = [
  { de: 'mira', texte: 'Je sais, j’habite à trente pas. Mais recevoir du courrier, ça rallume quelque chose, non ?', don: [['eclat', 2]] },
  { de: 'mira', texte: 'La Flamme a dessiné ton visage dans la fumée ce matin. C’était assez ressemblant, sauf les oreilles.', don: [['pollen', 5]] },
  { de: 'pipette', texte: 'J’ai trouvé un caillou qui te ressemble ! Je le garde. Mais je t’envoie les autres.', don: [['pierre', 8]] },
  { de: 'pipette', texte: 'Règle numéro un de ma collection : un trésor en double, ça se partage.', don: [['gemme_brute', 1], ['pierre', 6]] },
  { de: 'marguerite', texte: 'Meuh… sieurs dames, j’ai trop brouté, il m’en reste. C’est pour toi.', don: [['fibre', 8]] },
  { de: 'marguerite', texte: 'Ta maison devient jolie. Il manque des fleurs. Il manque toujours des fleurs.', don: [['petale', 5], ['pollen', 4]] },
  { de: 'anselme', texte: 'Du haut du phare, je t’ai vu courir. Pense à t’asseoir, de temps en temps. La mer n’ira nulle part.', don: [['eclat', 3]] },
  { de: 'ysolde', texte: 'J’ai relu mes notes sur ton bâton. Elles sont pleines de points d’exclamation. Voici de quoi continuer.', don: [['fragment_runique', 2]] },
  { de: 'elise', texte: 'J’ai recopié ma carte trois fois. À chaque fois, l’archipel a bougé. Garde le papier qui reste !', don: [['papier', 3]] },
  { de: 'barnabe', texte: 'Un client satisfait est un client qui revient. Un cadeau, donc, tout à fait désintéressé.', don: [['fragment_runique', 1]] },
  { de: 'flocon', texte: 'Ici il neige vers le haut, alors j’ai mis la lettre à l’envers. J’espère que tu la lis bien.', don: [['glace', 4]] },
  { de: 'bigorneau', texte: 'Moussaillon ! La marée a rapporté ceci sur mon paillasson. J’en ai déjà plein les poches.', don: [['coquillage', 5]] },
  { de: 'cocotte', texte: 'Celle-ci n’a pas d’expéditeur. C’est moi ! Je voulais voir si ta boîte fermait bien.', don: [['sou', 15]] },
  { de: 'margot', texte: 'J’ai trié mes caisses. Si tu entends un moteur hoqueter, c’est qu’il lui manquait ces pièces.', don: [['ferraille', 5]] },
  { de: 'hortense', texte: 'De mon temps, on remerciait ses bons voisins. Mon temps, c’est aussi aujourd’hui.', don: [['sou', 12]] },
  { de: 'leo', texte: 'EXCLUSIF ! Un Allumeur reçoit du courrier ! Je t’envoie la une, et le papier qui va avec.', don: [['papier', 3]] },
  { de: 'coassin', texte: 'Croâ. Traduction : la troupe te salue, et le deuxième rang chante toujours faux.', don: [['petale', 6]] },
  { de: 'brumaille', texte: 'J’ai voulu t’écrire à l’encre invisible, mais je ne retrouvais plus la lettre.', don: [['champignon_brume', 5]] },
  { de: 'tilda', texte: 'Piste parfaite ce matin ! J’ai fauché quelques branches au passage. Bon, un sapin.', don: [['bois_pin', 6]] },
  { de: 'malo', texte: 'La mer était d’huile, j’ai ramené du bois plutôt que du poisson. Ça flotte pareil.', don: [['bois_flotte', 5]] },
  { de: 'selene', texte: 'Une étoile a cligné deux fois. En langage d’étoile, c’est bonjour. Je transmets.', don: [['spore_lumineuse', 3]] },
];

// ─── Les décors des îles ───────────────────────────────────────────────
/** Le verbe de l'invite, ce qu'on trouve (une fois par jour et par décor) et les petites phrases. */
export interface DecorUtile { verbe: string; dons?: [string, number]; mots: string[]; rayon?: number }
export const DECORS_UTILES: Record<FonctionDecor, DecorUtile> = {
  stele: {
    verbe: 'lire la stèle', mots: [
      '« Ici repose la patience de Barthélemy. Elle était petite. »', '« Passant, marche doucement : les racines dorment. »',
      '« Elle comptait les étoiles. Il en manque une. »', '« Je vous l’avais dit, que cette toux n’était rien. »',
      '« À notre lanterne, qui a tenu plus longtemps que nous. »', '« Ne pas déranger. Vraiment. »',
      '« Il chantait faux, mais la brume l’écoutait. »', '« Cette stèle est provisoire. » La date est effacée depuis deux siècles.',
    ],
  },
  bougie: { verbe: 'allumer la bougie', mots: [] },
  toile: { verbe: 'récolter la toile', dons: ['soie', 2], mots: ['Tu enroules la toile avec précaution. Sa propriétaire en refera une cette nuit.'] },
  cocon: { verbe: 'ouvrir le cocon', dons: ['soie', 3], mots: ['Le cocon était vide. Enfin, plein de soie, mais vide de quelqu’un.'] },
  bonhomme: {
    verbe: 'saluer le bonhomme de neige', dons: ['glace', 2], mots: [
      'Il te tend une main. Elle te reste dans la main.', 'Il ne répond pas, mais il a l’air content.',
      'Il sent un peu la carotte.', 'Tu lui remets une boule en place. Il te laisse la monnaie en glaçons.',
    ],
  },
  chat_neige: { verbe: 'caresser le chat de neige', dons: ['baie_givre', 2], mots: ['Il ronronne sans bruit. Il fallait tendre l’oreille.', 'Sous sa patte gelée, il gardait des baies.', 'Il te regarde comme si tu étais en retard.'] },
  sapin_fete: { verbe: 'secouer le sapin', dons: ['eclat', 1], mots: ['Une boule tombe, rebondit, et devient un éclat.'] },
  casier: { verbe: 'fouiller le casier', dons: ['coquillage', 3], mots: ['Le casier n’a rien pêché, sauf des coquillages.'] },
  tonneau: { verbe: 'ouvrir le tonneau', dons: ['algue', 4], mots: ['Le tonneau est plein d’algues. Quelqu’un comptait revenir.'] },
  barque: { verbe: 'fouiller la barque', dons: ['bois_flotte', 3], rayon: 22, mots: ['Sous le banc, un peu de bois sec et le bruit de la mer.'] },
  arbre_etoile: { verbe: 'faire un vœu', rayon: 24, mots: ['L’étoile de la cime cligne : le vœu est bien reçu. Inspiration pendant 10 minutes !'] },
};
/** Allumer plusieurs bougies le même jour attire les esprits. */
export const BOUGIES = { n: 5, don: ['essence_spectrale', 2] as [string, number] };
export const VOEU_ETOILE = 10; // minutes d'Inspiration, une fois par jour

// ─── Port-Fanal ────────────────────────────────────────────────────────
export const DISTRIBUTEURS = {
  distributeur: { nom: 'une limonade à la fraise', prix: 10, minutes: 10, souffle: 15 },
  distributeur_vert: { nom: 'un sandwich du port', prix: 5, minutes: 0, souffle: 40 },
};
/** Le puits de la Grand-Place (sprite « fontaine ») : un sou à l'eau, une fois par jour. */
export const FONTAINE = { prix: 1, minutes: 15, chanceSous: 0.35, sous: 20 };
export const AFFICHES = [
  '« Ce soir, le Grand Orchestre des Tanukis ! » Quelqu’un a ajouté au crayon : « Prévoir des bouchons. »',
  '« Perdu : un parapluie rouge. Trouvé : un parapluie bleu. Échange possible. »',
  '« Concours de la plus belle vitrine. Premier prix : l’admiration générale. »',
  '« Le phare fait visiter ses 212 marches. La visite dure le temps qu’il faut pour respirer. »',
  '« Cours de natation pour crabes débutants. En ligne droite. »',
];
export const PLAN_VILLE = 'Au centre, la Grand-Place et ses vitrines. À l’est, les Ateliers. À l’ouest, le Jardin des Plantes et son étang. Au nord-ouest, la Casse. Au sud, l’Entrepôt, le quai et le Lumen.';
