// Les secrets (v1.7) : vingt et une surprises cachées un peu partout, sans quête ni flèche.
// Dix se trouvent en posant des meubles l'un contre l'autre (« montages »), les autres par un geste ou dans un recoin.
// Chaque secret a une énigme (visible dans le Codex dès que son royaume est visité) et un indice plus clair, que souffle
// la Théière bavarde. Les règles sont dans src/jeu/secrets.ts, ce qu'on voit dans le monde dans src/monde/secrets.ts.
import type { EffetRelique } from './reliques.ts';
import type { RoyaumeId } from './types.ts';

export interface Secret {
  id: string;
  nom: string;
  royaume: RoyaumeId;
  enigme: string;
  indice: string;
  /** Ce qu'on découvre, dit au moment où le secret s'ouvre. */
  recit: string;
  /** L'objet reçu (src/data/ressources.ts, `secret: true`). */
  recompense: string;
  /** Ce que la récompense fait, en une phrase (Codex). */
  effet: string;
  /** Effets permanents, comme ceux des reliques. */
  effets?: EffetRelique[];
  /** Meubles à poser l'un contre l'autre (en diagonale aussi), au même endroit. Ils restent en place. */
  montage?: string[];
  /** La récompense est une petite compagne qui suit le joueur ; on peut la laisser se reposer. */
  compagnon?: boolean;
}

export const SECRETS: Secret[] = [
  // ─── Les montages ───
  {
    id: 'epouvantail', nom: 'L’ami des moineaux', royaume: 'bourg', montage: ['poteau', 'botte_foin'],
    enigme: 'Un écriteau sans mots s’ennuie. Offre-lui un corps de paille, et il gardera ton jardin.',
    indice: 'Pose un Poteau indicateur contre une Botte de fibres.',
    recit: 'La paille grimpe le long du poteau, enfile une vieille veste… et te salue du chapeau.',
    recompense: 'epouvantail', effet: 'Posé dehors, tout ce qui se récolte au Bourg repousse deux fois plus vite.',
  },
  {
    id: 'theiere', nom: 'Le thé des commères', royaume: 'bourg', montage: ['chaudron', 'table', 'chaise'],
    enigme: 'De quoi chauffer, de quoi poser, de quoi s’asseoir : les langues se délient.',
    indice: 'Pose un Chaudron, une Table et une Chaise côte à côte.',
    recit: 'L’eau frémit toute seule. « Eh bien ! Enfin quelqu’un à qui parler ! » dit une voix en porcelaine.',
    recompense: 'theiere_bavarde', effet: 'Une fois par jour, elle te souffle un indice clair sur un secret que tu cherches encore.',
  },
  {
    id: 'bizz', nom: 'La gourmande', royaume: 'bourg', montage: ['ruche_jardin', 'tournesol', 'pot_fleurs'], compagnon: true,
    enigme: 'Elle a une maison. Il lui manque un grand soleil et un petit bouquet à sa porte.',
    indice: 'Pose une Ruche de jardin, un Tournesol et un Pot de fleurs côte à côte.',
    recit: 'Une abeille toute ronde sort de la ruche, goûte le tournesol, puis le bouquet… et décide de te suivre.',
    recompense: 'bizz', effet: 'Bizz te suit partout : +5 % de récolte double à la cueillette.',
    effets: [{ type: 'double', metier: 'cueillette', v: 0.05 }],
  },
  {
    id: 'horloge_13', nom: 'La treizième heure', royaume: 'bourg', montage: ['horloge', 'bougies', 'lutrin_arcanes'],
    enigme: 'Le temps, la flamme et le savoir, serrés l’un contre l’autre, comptent une heure de trop.',
    indice: 'Pose une Horloge, des Bougies et un Lutrin des arcanes côte à côte.',
    recit: 'Les bougies vacillent, une page se tourne, et l’horloge sonne treize coups.',
    recompense: 'horloge_13', effet: 'Une fois par jour, elle sonne treize heures : tout repousse d’un coup, dans tous les royaumes.',
  },
  {
    id: 'souris', nom: 'La locataire', royaume: 'bourg', montage: ['maison_poupee', 'lampe_champignon', 'tabouret'],
    enigme: 'Une toute petite maison, une lampe pour le soir, un siège pour les invités. Quelqu’un emménage.',
    indice: 'Dans ta maison, pose une Maison de poupée, une Lampe champignon et un Tabouret côte à côte.',
    recit: 'Une lumière s’allume derrière les minuscules carreaux. Un museau gris passe la porte : « C’est bien ici ? »',
    recompense: 'maison_souris', effet: 'Chaque jour, la souris te laisse un petit cadeau trouvé on ne sait où.',
  },
  {
    id: 'arc_en_ciel', nom: 'Trois couleurs, sept couleurs', royaume: 'bourg', montage: ['banniere_rouge', 'banniere_bleue', 'banniere_doree'],
    enigme: 'La rouge, la bleue et la dorée se croient rivales. Mets-les côte à côte, pour voir.',
    indice: 'Pose les bannières rouge, bleue et dorée côte à côte.',
    recit: 'Le vent mélange les trois étoffes, et toutes les couleurs du ciel en tombent.',
    recompense: 'banniere_arc', effet: 'Touche-la : elle tire un feu d’artifice.',
  },
  {
    id: 'souhaits', nom: 'Le puits qui écoute', royaume: 'bourg', montage: ['puits_pierre', 'cristal_mauve'],
    enigme: 'L’eau sait garder un vœu, si un cristal lui tient compagnie.',
    indice: 'Pose un Puits de pierre contre un Cristal mauve.',
    recit: 'Le cristal se penche au-dessus de l’eau, qui se met à briller. Un vœu ?',
    recompense: 'puits_souhaits', effet: 'Une fois par jour, jette 5 éclats et fais un vœu : le puits rend toujours quelque chose.',
  },
  {
    id: 'chat', nom: 'Le ronron', royaume: 'bourg', montage: ['cheminee', 'fauteuil', 'tapis_brode'],
    enigme: 'Du feu, un coussin et un tapis moelleux : il ne manque que celui qui dort dessus.',
    indice: 'Dans ta maison, pose une Cheminée, un Fauteuil et un Tapis brodé côte à côte.',
    recit: 'Une braise saute sur le tapis, s’étire, bâille, et se roule en boule. C’est un chat.',
    recompense: 'chat_braise', effet: 'Caresse-le une fois par jour : 15 minutes d’Inspiration (+50 % d’expérience).',
  },
  {
    id: 'haut_de_forme', nom: 'L’échange de chapeaux', royaume: 'bourg', montage: ['epouvantail', 'bonhomme_neige'],
    enigme: 'L’un craint le feu, l’autre craint le soleil. Présente-les : ils ont le même chapelier.',
    indice: 'Pose l’Épouvantail contre le Bonhomme de neige.',
    recit: 'Ils se saluent si poliment que leurs chapeaux tombent. Il y en a trois par terre. Trois ?',
    recompense: 'haut_de_forme', effet: 'Chapeau des Songes : un choix de plus à chaque niveau et +20 % de butin, mais −10 PV.',
  },
  {
    id: 'bal', nom: 'Le bal de minuit', royaume: 'bourg', montage: ['horloge_13', 'boite_musique', 'banniere_arc'],
    enigme: 'Quand l’heure de trop, l’air oublié et les sept couleurs se rencontrent, on danse.',
    indice: 'Pose l’Horloge de la treizième heure, la Boîte à musique et la Bannière arc-en-ciel côte à côte.',
    recit: 'Treize coups, trois notes, sept couleurs… et une boule à facettes descend du ciel au bout de son crochet.',
    recompense: 'boule_facettes', effet: 'Touche-la : les lumières dansent, et toi aussi.',
  },
  // ─── Les gestes et les recoins ───
  {
    id: 'echo', nom: 'L’écho du puits', royaume: 'bourg',
    enigme: 'Le vieux puits du Bourg répond à ceux qui insistent.',
    indice: 'Puise sept fois de suite au puits de la place du Bourg.',
    recit: '« D’accord, d’accord ! » dit le puits. Quelque chose remonte dans le seau, et répète tout ce que tu dis.',
    recompense: 'echo_bocal', effet: '+8 de souffle maximum.',
    effets: [{ type: 'souffle_max', v: 8 }],
  },
  {
    id: 'nid', nom: 'La poule reconnaissante', royaume: 'bourg',
    enigme: 'Une caresse, c’est poli. Sept à la même, c’est de l’amour.',
    indice: 'Caresse sept fois la même poule du Bourg.',
    recit: 'La poule rougit, tourne trois fois sur elle-même et te conduit à son trésor.',
    recompense: 'nid_dore', effet: 'Posé, il donne un éclat toutes les 8 heures (3 au plus).',
  },
  {
    id: 'ronde', nom: 'La ronde des fées', royaume: 'cerisiers',
    enigme: 'Huit petits chapeaux rouges en cercle, et personne au milieu. Entre, et ne bouge plus.',
    indice: 'Aux Cerisiers, trouve le cercle de champignons et reste immobile au centre cinq secondes.',
    recit: 'Les champignons s’allument un à un. De petits rires tournent autour de toi, puis un grelot tombe dans l’herbe.',
    recompense: 'grelot_fees', effet: 'Tu marches 5 % plus vite.',
    effets: [{ type: 'vitesse', v: 0.05 }],
  },
  {
    id: 'flammes', nom: 'Les quatre veilleuses', royaume: 'brumes',
    enigme: 'D’abord la nuit, puis le sang, ensuite la feuille, et l’or pour finir.',
    indice: 'Dans les Brumes, allume les quatre vasques dans l’ordre : la bleue, la rouge, la verte, la dorée.',
    recit: 'Les quatre flammes se penchent l’une vers l’autre et n’en font plus qu’une, qui change d’avis sans arrêt.',
    recompense: 'lanterne_cameleon', effet: 'Touche-la : elle change de couleur.',
  },
  {
    id: 'mur_creux', nom: 'Le mur creux', royaume: 'mines',
    enigme: 'Dans les premières galeries, un mur a une fêlure et sonne comme un tambour.',
    indice: 'Aux étages 1 à 5 des Mines, cherche un mur fissuré et frappe trois fois. Il n’est jamais deux fois au même endroit.',
    recit: 'La cloison s’effondre. Derrière, un tabouret, une tasse encore tiède, et une lampe qui n’a jamais cessé de brûler.',
    recompense: 'lampe_oubliee', effet: '+5 % de récolte double au minage.',
    effets: [{ type: 'double', metier: 'minage', v: 0.05 }],
  },
  {
    id: 'bonhomme', nom: 'Le bonhomme sans visage', royaume: 'givre',
    enigme: 'Il est rond, il est blanc, il ne voit rien et il a froid. Il faudrait l’habiller.',
    indice: 'Dans la Toundra, donne au bonhomme de neige 2 charbons, 2 bois de pin et 1 soie d’araignée.',
    recit: 'Il cligne de ses yeux tout neufs, remue ses bras de bois, puis t’offre son petit frère.',
    recompense: 'bonhomme_neige', effet: 'Posé, il fabrique une glace pure toutes les 3 heures (4 au plus).',
  },
  {
    id: 'tresor', nom: 'Le X de Barbe-d’Algue', royaume: 'rivage',
    enigme: 'Quand la mer s’en va, elle oublie parfois son courrier.',
    indice: 'Au Rivage, ramasse la bouteille sur l’estran à marée basse, puis creuse sur la croix rouge.',
    recit: 'Sous le sable, un coffret. Dans le coffret, une conque. Dans la conque, toute la mer.',
    recompense: 'conque_marees', effet: 'Au Rivage, souffle dedans depuis ton sac : la marée change aussitôt.',
  },
  {
    id: 'etoile', nom: 'L’étoile timide', royaume: 'astral', compagnon: true,
    enigme: 'Elle s’enfuit si tu la regardes. Tourne-lui le dos, et ne bouge plus.',
    indice: 'Dans la Plaine, approche la petite étoile, tourne-lui le dos et attends sans bouger.',
    recit: 'Quelque chose de tiède se pose sur ton épaule. Ne te retourne pas trop vite.',
    recompense: 'etoile_timide', effet: 'Elle te suit partout : +5 % de trouvailles rares.',
    effets: [{ type: 'rares', metier: 'tous', v: 0.05 }],
  },
  {
    id: 'porte', nom: 'La porte qui n’existe pas', royaume: 'ville',
    enigme: 'Quelqu’un a dessiné une porte sur un mur. Trois coups pressés, un silence… puis un dernier.',
    indice: 'À Port-Fanal, frappe à la porte dessinée à la craie sur l’immeuble des Orangers : trois coups rapides, deux secondes de silence, un coup.',
    recit: '« C’est toi ? Tu es en retard de vingt ans. Tiens, garde-la. » La porte se referme, et redevient de la craie.',
    recompense: 'boite_musique', effet: 'Posée, elle choisit la musique du Bourg.',
  },
  {
    id: 'pantoufles', nom: 'Le rêve en pyjama', royaume: 'bourg',
    enigme: 'Les Ombres respectent celui qui les bat sans chapeau, sans robe et sans bottes.',
    indice: 'Gagne un songe en ne portant rien d’autre que ton bâton.',
    recit: 'Au réveil, tu as encore des pantoufles aux pieds. Ce ne sont pas les tiennes.',
    recompense: 'pantoufles_songe', effet: 'Bottes des Songes : +15 % de vitesse et 5 % d’esquive.',
  },
  {
    id: 'bredouille', nom: 'Le roi des bredouilles', royaume: 'bourg',
    enigme: 'Trois retours de pêche les mains vides, coup sur coup : là, tu mérites quelque chose.',
    indice: 'Rentre de la pêche sans aucune prise trois fois de suite.',
    recit: 'Un pêcheur te tend un bocal vide, l’air ému. « Il est magnifique, hein ? » Tu dis oui.',
    recompense: 'bocal_invisible', effet: '+5 % de belles prises. Le poisson est dedans, promis.',
    effets: [{ type: 'belles', v: 0.05 }],
  },
];

export const SECRET: Record<string, Secret> = Object.fromEntries(SECRETS.map((s) => [s.id, s]));

/** Tous les secrets trouvés : la statue de ton héros, en or, et de quoi fêter ça. */
export const PRIX_FINAL = { objet: 'statue_doree', eclats: 100, xp: 300 };

/** Le bonhomme sans visage de la Toundra : ce qu'on lui donne, dans l'ordre. */
export const HABITS_BONHOMME: { cle: string; ressource: string; n: number; mot: string }[] = [
  { cle: 'yeux', ressource: 'charbon', n: 2, mot: 'Deux yeux noirs ! Il regarde partout à la fois.' },
  { cle: 'bras', ressource: 'bois_pin', n: 2, mot: 'Deux bras de pin ! Il essaie tout de suite de te faire signe.' },
  { cle: 'echarpe', ressource: 'soie', n: 1, mot: 'Une écharpe ! Il ne tremble plus.' },
];

/** Les veilleuses des Brumes, dans l'ordre de l'énigme. */
export const VEILLEUSES: { nom: string; couleur: number }[] = [
  { nom: 'bleue', couleur: 0x6f9bff }, { nom: 'rouge', couleur: 0xff5a5a }, { nom: 'verte', couleur: 0x6fe08a }, { nom: 'dorée', couleur: 0xffd34d },
];

/** Les couleurs de la Lanterne caméléon. */
export const COULEURS_LANTERNE = [0xffb35c, 0xff6fa8, 0x6f9bff, 0x6fe08a, 0xc79bff, 0xfff6d8];
/** Les airs de la Boîte à musique (musiques du jeu). */
export const AIRS = ['calme1', 'calme2', 'calme3', 'calme4', 'calme5', 'calme6'];
/** Le prix d'un vœu, en éclats. */
export const PRIX_VOEU = 5;

/** Ce que dit la Théière quand elle n'a plus rien à apprendre. */
export const BAVARDAGES_THEIERE = [
  'Tu as tout trouvé ! Je n’ai plus que des ragots.',
  'La souris du salon ? Elle triche aux dames. Tu ne le tiens pas de moi.',
  'L’épouvantail est amoureux d’un poteau. C’est compliqué.',
  'On dit que le puits du Bourg dort la bouche ouverte.',
];

export const MOT_ANNONCE = 'Tu sais, le Bourg et les royaumes gardent des secrets que même moi, je n’ai pas tous percés. Certains objets s’animent quand on les pose l’un contre l’autre ; d’autres surprises attendent un geste, ou un recoin. J’ai noté des énigmes dans ton Codex, à la page « Secrets ».';
