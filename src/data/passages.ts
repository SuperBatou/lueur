// Passages d'exploration : des lieux fermés que les outils et les objets ouvrent.
// Chaque passage s'ouvre une fois pour toutes ; son coffre donne des éclats, quelques matières
// et une relique du royaume que tu n'as pas encore trouvée.
import type { Passage } from './types.ts';

export const PASSAGES: Passage[] = [
  {
    id: 'verger', nom: 'Le Verger oublié', royaume: 'bourg', forme: 'clairiere',
    obstacle: 'Ronces épaisses', verbe: 'couper les ronces', visuel: 'ronces', requis: { outil: 'faucille', palier: 1 },
    desc: 'Un vieux verger clos, mangé par les ronces depuis l’extinction. Ses pommiers donnent encore.',
    coffre: { eclats: 8, objets: { pomme: 4, corde: 3 }, sprite: 'coffre_chene' },
    contenu: ['pommier', 'pommier', 'pommier', 'fraisier', 'fraisier', 'fleur_aube', 'fleur_aube'],
  },
  {
    id: 'sanctuaire', nom: 'Le Sanctuaire des pétales', royaume: 'cerisiers', forme: 'clairiere',
    obstacle: 'Tronc abattu', verbe: 'débiter le tronc', visuel: 'tronc', requis: { outil: 'hache', palier: 2 },
    desc: 'Derrière un cerisier tombé, une clairière où les pétales ne touchent jamais le sol.',
    coffre: { eclats: 12, objets: { miel: 3, petale: 8 }, sprite: 'coffre_cerisier' },
    contenu: ['grand_cerisier', 'grand_cerisier', 'ruche', 'souche_runique', 'buisson_rose'],
  },
  {
    id: 'coeur_brume', nom: 'Le Cœur de la brume', royaume: 'brumes', forme: 'clairiere',
    obstacle: 'Brume épaisse', verbe: 'percer la brume', visuel: 'brume', requis: { objet: 'lanterne_esprits' },
    desc: 'Au centre de la forêt, une brume si dense qu’aucun pas ne la traverse sans lumière.',
    coffre: { eclats: 15, objets: { soie: 4, essence_spectrale: 2 }, sprite: 'coffre_bouleau' },
    contenu: ['vieil_arbre', 'vieil_arbre', 'tombe_runique', 'cocon', 'erable_ambre'],
  },
  {
    id: 'grotte_givre', nom: 'La Grotte de givre', royaume: 'givre', forme: 'clairiere',
    obstacle: 'Mur de glace', verbe: 'faire fondre la glace', visuel: 'glace', requis: { objet: 'brasero_portatif' },
    desc: 'Un creux de la Toundra fermé par un mur de glace bleue. Derrière, les cristaux poussent comme des fleurs.',
    coffre: { eclats: 18, objets: { cristal_givre: 3, essence_givre: 2 }, sprite: 'coffre_argent' },
    contenu: ['cristaux_givre', 'cristaux_givre', 'cristaux_givre', 'bloc_glace', 'pin_enneige', 'buisson_givre'],
  },
  {
    id: 'coque', nom: 'La Coque du Lumen', royaume: 'rivage', forme: 'clairiere',
    obstacle: 'Coque éventrée', verbe: 'dégager la coque', visuel: 'epave', requis: { outil: 'hache', palier: 3 },
    desc: 'Le Lumen, le dernier navire du port englouti, s’est échoué ici. Sa cale a gardé ce qu’il transportait.',
    coffre: { eclats: 18, objets: { perle: 2, bois_flotte: 4 }, sprite: 'coffre_chene' },
    contenu: ['palmier', 'palmier', 'dune', 'algues', 'algues'],
  },
  {
    id: 'profondeurs', nom: 'Les Profondeurs', royaume: 'mines', forme: 'obscurite',
    obstacle: 'Ténèbres', verbe: 'éclairer les profondeurs', visuel: 'noir', requis: { objet: 'lampe_mineur' },
    desc: 'Au onzième étage, les Grottes d’encre plongent dans un noir complet. L’or, les géodes et le quartz y dorment.',
    coffre: { eclats: 15, objets: { charbon: 6, gemme_brute: 1 }, sprite: 'coffre_argent' },
    etageMin: 10,
  },
];

export const PASSAGE: Record<string, Passage> = Object.fromEntries(PASSAGES.map((p) => [p.id, p]));

/** Le passage « obscurité » d'un royaume en vue de côté, s'il y en a un. */
export const obscuriteDe = (royaume: string) => PASSAGES.find((p) => p.royaume === royaume && p.forme === 'obscurite') ?? null;
