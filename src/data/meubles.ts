// Meubles : on les fabrique, ils vont dans le sac, puis on les pose dans le Bourg d'Aube.
// Chaque meuble est aussi une ressource (catégorie « meuble ») : même id, recette dans recettes.ts.
// `cadre` = case de 48 px dans public/assets/sprout/meubles.png (même ordre que MEUBLES dans tools/importer-assets.py).

import type { SongeId } from './songes.ts';
export type UsageMeuble =
  | { type: 'repos'; lit?: boolean }                                                          // souffle au maximum, une fois par heure
  | { type: 'production'; ressource: string; heures: number; max: number }   // produit tout seul, à ramasser
  | { type: 'avis' }                                                           // change une quête du jour, une fois par jour
  | { type: 'songes'; songe: SongeId }                                        // porte d'un songe
  | { type: 'ciel' }                                                           // ouvre la carte du ciel (Constellation)
  | { type: 'secret'; verbe: string };                                         // récompense d'un secret (src/jeu/secrets.ts, src/monde/secrets.ts)

export interface Meuble {
  id: string;
  cadre: number;
  pieds: { l: number; h: number }; // emprise au sol, en tuiles (le bas du sprite)
  traversable?: boolean;           // tapis : on marche dessus
  charme: number;                  // compte pour la jauge de Charme (3 exemplaires au plus par meuble)
  lueur?: string;                  // halo doux autour du meuble
  usage?: UsageMeuble;
  /** Où on peut le poser : dans la maison seulement, dehors seulement, ou partout (par défaut). */
  ou?: 'dedans' | 'dehors';
}

export const MEUBLES: Meuble[] = [
  { id: 'tabouret', cadre: 0, pieds: { l: 1, h: 1 }, charme: 1 },
  { id: 'chaise', cadre: 1, pieds: { l: 1, h: 1 }, charme: 2 },
  { id: 'fauteuil_cerisier', cadre: 2, pieds: { l: 1, h: 1 }, charme: 3 },
  { id: 'table', cadre: 3, pieds: { l: 1, h: 1 }, charme: 3 },
  { id: 'table_cerisier', cadre: 4, pieds: { l: 1, h: 1 }, charme: 4 },
  { id: 'commode', cadre: 5, pieds: { l: 1, h: 1 }, charme: 4 },
  { id: 'banc', cadre: 6, pieds: { l: 2, h: 1 }, charme: 3, usage: { type: 'repos' } },
  { id: 'lit', cadre: 7, pieds: { l: 1, h: 2 }, charme: 6 },
  { id: 'tapis', cadre: 8, pieds: { l: 2, h: 1 }, traversable: true, charme: 4 },
  { id: 'tournesol', cadre: 9, pieds: { l: 1, h: 1 }, charme: 3 },
  { id: 'pot_fleurs', cadre: 10, pieds: { l: 1, h: 1 }, charme: 2 },
  { id: 'lampe_champignon', cadre: 11, pieds: { l: 1, h: 1 }, charme: 3, lueur: '#ffb3d1' },
  { id: 'lampe_brumes', cadre: 12, pieds: { l: 1, h: 1 }, charme: 3, lueur: '#a8e6ff' },
  { id: 'horloge', cadre: 13, pieds: { l: 1, h: 1 }, charme: 5 },
  { id: 'bougies', cadre: 14, pieds: { l: 1, h: 1 }, charme: 2, lueur: '#ffd27a' },
  { id: 'ruche_jardin', cadre: 15, pieds: { l: 2, h: 1 }, charme: 2, usage: { type: 'production', ressource: 'miel', heures: 3, max: 3 } },
  { id: 'panneau_avis', cadre: 16, pieds: { l: 1, h: 1 }, charme: 1, usage: { type: 'avis' } },
  { id: 'pierre_songes', cadre: 400, pieds: { l: 1, h: 1 }, charme: 2, lueur: '#b49cff', usage: { type: 'songes', songe: 'jardin' } },
  { id: 'pierre_brumes', cadre: 401, pieds: { l: 1, h: 1 }, charme: 3, lueur: '#9fe0c0', usage: { type: 'songes', songe: 'brumes' } },
  { id: 'pierre_abime', cadre: 402, pieds: { l: 1, h: 1 }, charme: 3, lueur: '#8fc8ff', usage: { type: 'songes', songe: 'abime' } },
  { id: 'pierre_etoiles', cadre: 403, pieds: { l: 1, h: 1 }, charme: 4, lueur: '#ffd36b', usage: { type: 'songes', songe: 'etoiles' } },
  { id: 'lunette_songes', cadre: 22, pieds: { l: 1, h: 1 }, charme: 3, lueur: '#c9d8ff', usage: { type: 'ciel' } },
  { id: 'lanterne_onirique', cadre: 18, pieds: { l: 1, h: 1 }, charme: 8, lueur: '#d3b8ff' },
  // World of Solaria (v0.5)
  { id: 'lampadaire', cadre: 23, pieds: { l: 1, h: 1 }, charme: 3, lueur: '#ffe9a8', ou: 'dehors' },
  { id: 'banc_parc', cadre: 24, pieds: { l: 2, h: 1 }, charme: 3, usage: { type: 'repos' }, ou: 'dehors' },
  { id: 'tonneau', cadre: 25, pieds: { l: 1, h: 1 }, charme: 1 },
  { id: 'botte_foin', cadre: 26, pieds: { l: 1, h: 1 }, charme: 1, ou: 'dehors' },
  { id: 'jardiniere', cadre: 27, pieds: { l: 1, h: 1 }, charme: 2 },
  { id: 'boite_lettres', cadre: 28, pieds: { l: 1, h: 1 }, charme: 2, ou: 'dehors' },
  { id: 'poteau', cadre: 29, pieds: { l: 1, h: 1 }, charme: 1, ou: 'dehors' },
  { id: 'banniere_rouge', cadre: 30, pieds: { l: 1, h: 1 }, charme: 3 },
  { id: 'banniere_bleue', cadre: 31, pieds: { l: 1, h: 1 }, charme: 3 },
  { id: 'banniere_doree', cadre: 32, pieds: { l: 1, h: 1 }, charme: 4 },
  { id: 'puits_pierre', cadre: 33, pieds: { l: 2, h: 1 }, charme: 5, ou: 'dehors' },
  { id: 'puits_couvert', cadre: 34, pieds: { l: 3, h: 1 }, charme: 7, ou: 'dehors' },
  { id: 'chaudron', cadre: 35, pieds: { l: 1, h: 1 }, charme: 2 },
  { id: 'etagere_potions', cadre: 36, pieds: { l: 2, h: 1 }, charme: 4 },
  { id: 'etagere_fioles', cadre: 37, pieds: { l: 1, h: 1 }, charme: 3 },
  { id: 'table_alchimie', cadre: 38, pieds: { l: 2, h: 1 }, charme: 4 },
  { id: 'lutrin_arcanes', cadre: 39, pieds: { l: 2, h: 1 }, charme: 6, lueur: '#ff9fb0' },
  { id: 'autel_cristal', cadre: 40, pieds: { l: 2, h: 1 }, charme: 7, lueur: '#c9a8ff' },
  { id: 'cristal_mauve', cadre: 41, pieds: { l: 1, h: 1 }, charme: 2, lueur: '#c9a8ff' },
  { id: 'etabli_outils', cadre: 42, pieds: { l: 2, h: 1 }, charme: 3 },
  { id: 'corde_linge', cadre: 43, pieds: { l: 3, h: 1 }, charme: 2, ou: 'dehors' },
  { id: 'lit_douillet', cadre: 44, pieds: { l: 1, h: 2 }, charme: 5, usage: { type: 'repos', lit: true }, ou: 'dedans' },
  { id: 'lit_double', cadre: 45, pieds: { l: 2, h: 2 }, charme: 8, usage: { type: 'repos', lit: true }, ou: 'dedans' },
  { id: 'canape', cadre: 46, pieds: { l: 2, h: 1 }, charme: 5, usage: { type: 'repos' }, ou: 'dedans' },
  { id: 'fauteuil', cadre: 47, pieds: { l: 1, h: 1 }, charme: 3, ou: 'dedans' },
  { id: 'armoire', cadre: 48, pieds: { l: 1, h: 1 }, charme: 3, ou: 'dedans' },
  { id: 'commode_peinte', cadre: 49, pieds: { l: 1, h: 1 }, charme: 3, ou: 'dedans' },
  { id: 'etagere_garnie', cadre: 50, pieds: { l: 1, h: 1 }, charme: 4, ou: 'dedans' },
  { id: 'grande_table', cadre: 51, pieds: { l: 2, h: 1 }, charme: 4 },
  { id: 'horloge_comtoise', cadre: 52, pieds: { l: 1, h: 1 }, charme: 5, ou: 'dedans' },
  { id: 'plante_verte', cadre: 53, pieds: { l: 1, h: 1 }, charme: 2 },
  { id: 'grande_plante', cadre: 54, pieds: { l: 1, h: 1 }, charme: 3 },
  { id: 'fougere', cadre: 55, pieds: { l: 1, h: 1 }, charme: 2 },
  { id: 'maison_poupee', cadre: 56, pieds: { l: 1, h: 1 }, charme: 4, ou: 'dedans' },
  { id: 'tapis_brode', cadre: 57, pieds: { l: 3, h: 2 }, charme: 5, traversable: true, ou: 'dedans' },
  { id: 'tapis_azur', cadre: 58, pieds: { l: 3, h: 2 }, charme: 5, traversable: true, ou: 'dedans' },
  { id: 'cheminee', cadre: 59, pieds: { l: 2, h: 1 }, charme: 8, lueur: '#ffb070', ou: 'dedans' },
  // Meubles de l'Aube (v0.9, après la fin) : cadre 100 et plus = public/assets/etendu/meubles.png (tools/etendu.py)
  { id: 'lampadaire_lueur', cadre: 100, pieds: { l: 1, h: 1 }, charme: 7, lueur: '#9ff0ff', ou: 'dehors' },
  { id: 'banc_dore', cadre: 101, pieds: { l: 2, h: 1 }, charme: 7, usage: { type: 'repos' }, ou: 'dehors' },
  { id: 'grande_table_doree', cadre: 102, pieds: { l: 2, h: 1 }, charme: 8 },
  { id: 'fauteuil_lune', cadre: 103, pieds: { l: 1, h: 1 }, charme: 7, ou: 'dedans' },
  { id: 'lit_lune', cadre: 104, pieds: { l: 2, h: 2 }, charme: 12, usage: { type: 'repos', lit: true }, ou: 'dedans' },
  { id: 'tapis_aurore', cadre: 105, pieds: { l: 3, h: 2 }, charme: 9, traversable: true, lueur: '#8ff5d2' },
  { id: 'ruche_doree', cadre: 106, pieds: { l: 2, h: 1 }, charme: 6, lueur: '#ffd34d', usage: { type: 'production', ressource: 'gelee_royale', heures: 6, max: 2 }, ou: 'dehors' },
  { id: 'jardiniere_eternelle', cadre: 107, pieds: { l: 1, h: 1 }, charme: 6, usage: { type: 'production', ressource: 'petale_eternel', heures: 4, max: 3 } },
  { id: 'lampe_lueur', cadre: 108, pieds: { l: 1, h: 1 }, charme: 8, lueur: '#9ff0ff' },
  { id: 'horloge_etoilee', cadre: 109, pieds: { l: 1, h: 1 }, charme: 9, lueur: '#7d8cff', ou: 'dedans' },
  { id: 'banniere_lueur', cadre: 110, pieds: { l: 1, h: 1 }, charme: 7, lueur: '#9ff0ff' },
  { id: 'puits_corail', cadre: 111, pieds: { l: 3, h: 1 }, charme: 12, ou: 'dehors' },
  { id: 'pierre_insomnie', cadre: 404, pieds: { l: 1, h: 1 }, charme: 4, lueur: '#9a6bff', usage: { type: 'songes', songe: 'insomnie' } },
  { id: 'pierre_sans_fond', cadre: 405, pieds: { l: 1, h: 1 }, charme: 5, lueur: '#5fd0ff', usage: { type: 'songes', songe: 'sans_fond' } },
  // Les secrets (v1.7) : cadre 300 et plus = public/assets/secrets/meubles.png (tools/secrets.py)
  { id: 'epouvantail', cadre: 300, pieds: { l: 1, h: 1 }, charme: 5, usage: { type: 'secret', verbe: 'saluer l’épouvantail' }, ou: 'dehors' },
  { id: 'theiere_bavarde', cadre: 301, pieds: { l: 1, h: 1 }, charme: 5, usage: { type: 'secret', verbe: 'écouter la théière' } },
  { id: 'horloge_13', cadre: 302, pieds: { l: 1, h: 1 }, charme: 7, lueur: '#b49cff', usage: { type: 'secret', verbe: 'sonner treize heures' } },
  { id: 'maison_souris', cadre: 303, pieds: { l: 2, h: 1 }, charme: 6, usage: { type: 'secret', verbe: 'toquer chez la souris' } },
  { id: 'banniere_arc', cadre: 304, pieds: { l: 1, h: 1 }, charme: 6, usage: { type: 'secret', verbe: 'tirer un feu d’artifice' } },
  { id: 'puits_souhaits', cadre: 305, pieds: { l: 2, h: 1 }, charme: 8, lueur: '#9ff0ff', usage: { type: 'secret', verbe: 'faire un vœu' }, ou: 'dehors' },
  { id: 'chat_braise', cadre: 306, pieds: { l: 1, h: 1 }, charme: 6, lueur: '#ffb070', usage: { type: 'secret', verbe: 'caresser le chat' } },
  { id: 'boule_facettes', cadre: 307, pieds: { l: 2, h: 1 }, charme: 10, lueur: '#d3b8ff', usage: { type: 'secret', verbe: 'lancer le bal' } },
  { id: 'nid_dore', cadre: 308, pieds: { l: 2, h: 1 }, charme: 6, lueur: '#ffd34d', usage: { type: 'production', ressource: 'eclat', heures: 8, max: 3 } },
  { id: 'lanterne_cameleon', cadre: 309, pieds: { l: 1, h: 1 }, charme: 6, usage: { type: 'secret', verbe: 'changer de couleur' } },
  { id: 'bonhomme_neige', cadre: 310, pieds: { l: 1, h: 1 }, charme: 6, usage: { type: 'production', ressource: 'glace', heures: 3, max: 4 } },
  { id: 'boite_musique', cadre: 311, pieds: { l: 1, h: 1 }, charme: 6, usage: { type: 'secret', verbe: 'changer d’air' } },
  { id: 'bocal_invisible', cadre: 312, pieds: { l: 1, h: 1 }, charme: 4, usage: { type: 'secret', verbe: 'regarder le poisson' } },
  { id: 'statue_doree', cadre: 313, pieds: { l: 2, h: 1 }, charme: 25, lueur: '#ffd34d', usage: { type: 'secret', verbe: 'admirer ta statue' } },
  // Trophées de Gloire (v1.7), donnés par les succès : cadre 200 et plus = public/assets/succes/trophees.png (tools/trophees.py)
  { id: 'trophee_bronze', cadre: 200, pieds: { l: 1, h: 1 }, charme: 6 },
  { id: 'trophee_argent', cadre: 201, pieds: { l: 1, h: 1 }, charme: 10 },
  { id: 'trophee_or', cadre: 202, pieds: { l: 1, h: 1 }, charme: 15, lueur: '#ffd86a' },
  { id: 'trophee_cristal', cadre: 203, pieds: { l: 1, h: 1 }, charme: 20, lueur: '#a8dcff' },
  { id: 'trophee_lueur', cadre: 204, pieds: { l: 1, h: 1 }, charme: 30, lueur: '#fff0a8' },
];

/** Texture et cadre d'un meuble : les cadres 100 et plus sont dans la planche des meubles de l'Aube, 200 et plus parmi les trophées de Gloire, 300 et plus dans celle des secrets, 400 et plus sont les éveils de la Pierre des songes. */
export function plancheMeuble(cadre: number): { cle: string; cadre: number } {
  if (cadre >= 400) return { cle: 'pierre_songes', cadre: cadre - 400 };
  if (cadre >= 300) return { cle: 'secrets_meubles', cadre: cadre - 300 };
  if (cadre >= 200) return { cle: 'trophees', cadre: cadre - 200 };
  return cadre >= 100 ? { cle: 'etendu_meubles', cadre: cadre - 100 } : { cle: 'meubles', cadre };
}

export const MEUBLE: Record<string, Meuble> = Object.fromEntries(MEUBLES.map((m) => [m.id, m]));

/** La Pierre des songes : la seule qu'on pose. Les pierres des autres songes s'y offrent, et elle change de forme (src/jeu/pierre.ts). */
export const PIERRE_DES_SONGES = 'pierre_songes';
/** Le songe qu'une pierre éveille dans la Pierre des songes (null : ce n'est pas une pierre à offrir). */
export function songeDeLaPierre(id: string): SongeId | null {
  const u = MEUBLE[id]?.usage;
  return id !== PIERRE_DES_SONGES && u?.type === 'songes' ? u.songe : null;
}

/** Exemplaires d'un même meuble qui comptent pour le Charme : au-delà, il décore sans compter. */
export const CHARME_MAX_EXEMPLAIRES = 3;

/** Paliers de la jauge de Charme du Bourg. Chaque palier donne un bonus permanent tant qu'il est atteint. */
export const PALIERS_CHARME = [
  { seuil: 10, nom: 'Le Bourg s’égaye', bonus: '+5 de souffle maximum' },
  { seuil: 30, nom: 'Un Bourg accueillant', bonus: '+10 % d’XP dans tous les métiers' },
  { seuil: 60, nom: 'Un Bourg chaleureux', bonus: '+1 éclat par quête du jour réclamée' },
  { seuil: 100, nom: 'Le plus joli des Bourgs', bonus: '+20 % de poussière de songe' },
  { seuil: 180, nom: 'Un Bourg de lumière', bonus: 'les automates du moulin travaillent 25 % plus vite' },
] as const;
