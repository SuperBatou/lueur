import type { Recette, StationId } from './types.ts';

const r = (
  id: string, produit: string, quantite: number, entrees: Record<string, number>,
  station: StationId, niveau: number, xp: number, metier: 'artisanat' | 'arcanes' = 'artisanat', savoir?: string,
): Recette => ({ id, produit, quantite, entrees, station, metier, niveau, xp, ...(savoir ? { savoir } : {}) });

export const RECETTES: Recette[] = [
  // Établi (Foyer, étape 1) : transformer les matières du Bourg
  r('planche', 'planche', 1, { bois_chene: 2 }, 'etabli', 1, 4),
  r('corde', 'corde', 1, { fibre: 3 }, 'etabli', 1, 4),
  r('pierre_taillee', 'pierre_taillee', 1, { pierre: 2 }, 'etabli', 1, 4),
  r('tisane_aube', 'tisane_aube', 1, { pomme: 1, pollen: 2 }, 'etabli', 2, 6),
  r('bougie', 'bougie', 2, { cire: 1, fibre: 1 }, 'etabli', 2, 5),
  r('torche', 'torche', 2, { planche: 1, cire: 1 }, 'etabli', 3, 6),
  // Outils de pierre (palier 1) : ouvrent les grands arbres, les rochers et la roche tendre des Mines
  r('hache_pierre', 'hache_pierre', 1, { planche: 2, pierre: 2, corde: 1 }, 'etabli', 1, 6),
  r('pioche_pierre', 'pioche_pierre', 1, { planche: 2, pierre: 3, corde: 1 }, 'etabli', 1, 6),
  r('faucille_pierre', 'faucille_pierre', 1, { planche: 1, pierre: 2, corde: 1 }, 'etabli', 1, 5),
  r('canne_bois', 'canne_bois', 1, { planche: 2, corde: 3 }, 'etabli', 2, 6),

  // Autel des portails (Foyer, étape 2) : chaque clé demande l'essence du royaume précédent
  r('cle_brumes', 'cle_brumes', 1, { essence_florale: 3, bougie: 2, fragment_runique: 1 }, 'autel', 2, 20, 'arcanes'),
  r('lanterne_esprits', 'lanterne_esprits', 1, { papier: 2, bougie: 1, essence_spectrale: 2 }, 'autel', 3, 14, 'arcanes'),
  r('cle_mines', 'cle_mines', 1, { essence_spectrale: 3, torche: 3, bois_spectral: 4, fragment_runique: 2 }, 'autel', 4, 30, 'arcanes'),
  r('cle_givre', 'cle_givre', 1, { essence_tellurique: 3, lingot_fer: 2, fragment_runique: 2 }, 'autel', 6, 40, 'arcanes'),
  r('cle_rivage', 'cle_rivage', 1, { essence_givre: 3, cristal_givre: 2, glace: 4, fragment_runique: 3 }, 'autel', 8, 50, 'arcanes'),

  // Scierie
  r('papier', 'papier', 2, { fibre: 2, bois_cerisier: 1 }, 'scierie', 3, 6),
  r('poutre', 'poutre', 1, { planche: 2, lingot_fer: 1 }, 'scierie', 6, 10),

  // Herboristerie
  r('tisane_florale', 'tisane_florale', 1, { miel: 1, petale: 2 }, 'herboristerie', 3, 6),
  r('teinture_rose', 'teinture_rose', 1, { petale: 3, fraise: 2 }, 'herboristerie', 4, 7),
  r('encre', 'encre', 1, { champignon_brume: 2, feuille_ambre: 1 }, 'herboristerie', 5, 8),
  r('tisane_givre', 'tisane_givre', 1, { baie_givre: 3, miel: 1 }, 'herboristerie', 7, 8),
  r('baume_marin', 'baume_marin', 1, { algue: 3, resine: 1, cire: 1 }, 'herboristerie', 8, 10),

  // Bibliothèque des Arcanes
  r('parchemin_runique', 'parchemin_runique', 1, { papier: 1, encre: 1, fragment_runique: 1 }, 'bibliotheque', 5, 15, 'arcanes'),

  // Forge
  r('lingot_cuivre', 'lingot_cuivre', 1, { minerai_cuivre: 2, charbon: 1 }, 'forge', 4, 8),
  r('lingot_fer', 'lingot_fer', 1, { minerai_fer: 2, charbon: 1 }, 'forge', 5, 8),
  r('lingot_fer_braise', 'lingot_fer', 3, { minerai_fer: 5, pierre_braise: 1 }, 'forge', 9, 16),
  r('lingot_argent', 'lingot_argent', 1, { minerai_argent: 2, charbon: 1 }, 'forge', 7, 12),
  r('lingot_or', 'lingot_or', 1, { minerai_or: 2, charbon: 1 }, 'forge', 8, 12),
  // Amélioration des outils : la Forge renforce l'outil du palier précédent (il est repris dans le nouveau)
  r('hache_cuivre', 'hache_cuivre', 1, { hache_pierre: 1, lingot_cuivre: 2, planche: 1 }, 'forge', 4, 12),
  r('pioche_cuivre', 'pioche_cuivre', 1, { pioche_pierre: 1, lingot_cuivre: 3, planche: 1 }, 'forge', 4, 12),
  r('faucille_cuivre', 'faucille_cuivre', 1, { faucille_pierre: 1, lingot_cuivre: 1, corde: 1 }, 'forge', 4, 10),
  r('hache_fer', 'hache_fer', 1, { hache_cuivre: 1, lingot_fer: 2, planche: 1 }, 'forge', 6, 16),
  r('pioche_fer', 'pioche_fer', 1, { pioche_cuivre: 1, lingot_fer: 3, planche: 1 }, 'forge', 6, 16),
  r('lampe_mineur', 'lampe_mineur', 1, { lingot_fer: 1, bougie: 2, corde: 1 }, 'forge', 5, 12),
  r('lanterne_cristal', 'lanterne_cristal', 1, { quartz: 3, lingot_argent: 2, obsidienne: 2, pierre_braise: 1 }, 'forge', 10, 30),
  r('brasero_portatif', 'brasero_portatif', 1, { lingot_fer: 2, charbon: 4, bois_pin: 2 }, 'forge', 6, 16),
  r('pioche_or', 'pioche_or', 1, { pioche_fer: 1, lingot_or: 2, gemme_taillee: 1 }, 'forge', 9, 24),
  r('verre', 'verre', 1, { sable: 2, charbon: 1 }, 'forge', 6, 8),
  r('verre_quartz', 'verre', 3, { quartz: 1, charbon: 1 }, 'forge', 7, 10),
  r('mortier', 'mortier', 2, { coquillage: 2, sable: 2 }, 'forge', 7, 8),
  r('gemme_taillee', 'gemme_taillee', 1, { gemme_brute: 1, charbon: 1 }, 'forge', 9, 14),
  r('lanterne', 'lanterne', 1, { verre: 1, lingot_fer: 1, bougie: 1 }, 'forge', 8, 14),
  r('vitrail', 'vitrail', 1, { verre: 2, teinture_rose: 1, lingot_cuivre: 1 }, 'forge', 9, 16),

  // Atelier de tissage
  r('fil_soie', 'fil_soie', 1, { soie: 2 }, 'tissage', 5, 6),
  r('tissu', 'tissu', 1, { fil_soie: 2, teinture_rose: 1 }, 'tissage', 6, 9),
  r('canne_soie', 'canne_soie', 1, { canne_bois: 1, fil_soie: 3, lingot_cuivre: 1 }, 'tissage', 6, 12),

  // Observatoire
  r('cle_astrale', 'cle_astrale', 1, { essence_marine: 3, perle: 2, lingot_or: 1, parchemin_runique: 1 }, 'observatoire', 10, 60, 'arcanes'),
  // Meubles à poser dans le Bourg
  r('tabouret', 'tabouret', 1, { planche: 2 }, 'etabli', 1, 3),
  r('chaise', 'chaise', 1, { planche: 3 }, 'etabli', 2, 4),
  r('table', 'table', 1, { planche: 4, corde: 1 }, 'etabli', 2, 5),
  r('banc', 'banc', 1, { planche: 4, pierre_taillee: 2 }, 'etabli', 2, 6),
  r('pot_fleurs', 'pot_fleurs', 1, { pierre_taillee: 1, pollen: 2 }, 'etabli', 2, 4),
  r('tournesol', 'tournesol', 1, { pollen: 4, fibre: 2 }, 'herboristerie', 3, 5),
  r('ruche_jardin', 'ruche_jardin', 1, { planche: 4, cire: 2, petale: 4 }, 'etabli', 3, 8),
  r('panneau_avis', 'panneau_avis', 1, { planche: 3, papier: 2 }, 'scierie', 3, 6),
  r('fauteuil_cerisier', 'fauteuil_cerisier', 1, { bois_cerisier: 4, fibre: 2 }, 'scierie', 3, 6),
  r('table_cerisier', 'table_cerisier', 1, { bois_cerisier: 5 }, 'scierie', 4, 7),
  r('lampe_champignon', 'lampe_champignon', 1, { champignon_rose: 2, bougie: 1 }, 'herboristerie', 3, 6),
  r('lampe_brumes', 'lampe_brumes', 1, { champignon_brume: 2, essence_spectrale: 1 }, 'herboristerie', 5, 7),
  r('bougies', 'bougies', 1, { bougie: 2, pierre_taillee: 1 }, 'etabli', 3, 4),
  r('commode', 'commode', 1, { planche: 4, lingot_cuivre: 1 }, 'scierie', 5, 8),
  r('horloge', 'horloge', 1, { lingot_cuivre: 2, planche: 2 }, 'forge', 5, 9),
  r('lit', 'lit', 1, { planche: 6, tissu: 2 }, 'tissage', 6, 12),
  r('tapis', 'tapis', 1, { fil_soie: 3, teinture_rose: 1 }, 'tissage', 5, 9),
  r('pierre_songes', 'pierre_songes', 1, { pierre_taillee: 3, fragment_runique: 1, essence_florale: 1 }, 'autel', 2, 10, 'arcanes'),
  r('lunette_songes', 'lunette_songes', 1, { verre: 2, lingot_cuivre: 2, planche: 2, poussiere_songe: 10 }, 'forge', 5, 14, 'artisanat', 'eveil'),
  r('lentille_lune', 'lentille_lune', 1, { verre: 3, larme_ombre: 3, poussiere_songe: 30 }, 'autel', 4, 16, 'arcanes', 'larme'),
  r('miroir_etoiles', 'miroir_etoiles', 1, { lingot_or: 2, gemme_taillee: 1, cristal_reve: 2, larme_ombre: 4 }, 'autel', 7, 30, 'arcanes', 'dormeur'),
  r('pierre_brumes', 'pierre_brumes', 1, { pierre_taillee: 4, bois_spectral: 4, essence_spectrale: 3, larme_ombre: 2 }, 'autel', 5, 20, 'arcanes', 'grand_cauchemar'),
  r('pierre_abime', 'pierre_abime', 1, { pierre_taillee: 4, essence_tellurique: 3, gemme_taillee: 1, larme_ombre: 3, cristal_reve: 1 }, 'autel', 6, 26, 'arcanes', 'dormeur'),
  r('pierre_etoiles', 'pierre_etoiles', 1, { pierre_taillee: 4, lingot_or: 2, essence_florale: 2, essence_spectrale: 2, essence_tellurique: 2, cristal_reve: 2, larme_ombre: 4 }, 'autel', 7, 34, 'arcanes', 'gardien'),
  r('lanterne_onirique', 'lanterne_onirique', 1, { cristal_reve: 1, bougie: 2, lingot_cuivre: 1 }, 'autel', 6, 16, 'arcanes', 'quatre_sorts'),
  // Meubles World of Solaria
  r('lampadaire', 'lampadaire', 1, { lingot_fer: 1, verre: 1, bougie: 1 }, 'forge', 4, 8),
  r('banc_parc', 'banc_parc', 1, { planche: 5, lingot_cuivre: 1 }, 'scierie', 3, 7),
  r('tonneau', 'tonneau', 1, { planche: 3, lingot_cuivre: 1 }, 'scierie', 3, 5),
  r('botte_foin', 'botte_foin', 1, { fibre: 8, corde: 1 }, 'etabli', 1, 3),
  r('poteau', 'poteau', 1, { planche: 2 }, 'etabli', 1, 2),
  r('puits_pierre', 'puits_pierre', 1, { pierre_taillee: 8, corde: 2, planche: 2 }, 'etabli', 4, 10),
  r('puits_couvert', 'puits_couvert', 1, { pierre_taillee: 10, planche: 6, corde: 3 }, 'scierie', 6, 14),
  r('chaudron', 'chaudron', 1, { lingot_fer: 2, charbon: 2 }, 'forge', 4, 8),
  r('etagere_potions', 'etagere_potions', 1, { planche: 4, verre: 2, essence_florale: 1 }, 'herboristerie', 5, 9),
  r('etagere_fioles', 'etagere_fioles', 1, { planche: 2, verre: 1 }, 'herboristerie', 4, 6),
  r('table_alchimie', 'table_alchimie', 1, { planche: 4, verre: 2, essence_spectrale: 1 }, 'herboristerie', 6, 11),
  r('lutrin_arcanes', 'lutrin_arcanes', 1, { pierre_taillee: 4, parchemin_runique: 1, essence_florale: 1 }, 'bibliotheque', 5, 14, 'arcanes'),
  r('autel_cristal', 'autel_cristal', 1, { pierre_taillee: 4, gemme_taillee: 1, cristal_reve: 1 }, 'autel', 6, 16, 'arcanes'),
  r('cristal_mauve', 'cristal_mauve', 1, { pierre_taillee: 1, poussiere_songe: 6, essence_spectrale: 1 }, 'autel', 4, 8, 'arcanes'),
  r('etabli_outils', 'etabli_outils', 1, { planche: 4, lingot_cuivre: 2 }, 'forge', 3, 7),
  r('corde_linge', 'corde_linge', 1, { corde: 3, planche: 2, tissu: 1 }, 'tissage', 5, 7),
  r('lit_douillet', 'lit_douillet', 1, { planche: 4, tissu: 2 }, 'tissage', 5, 10),
  r('armoire', 'armoire', 1, { planche: 6, lingot_cuivre: 1 }, 'scierie', 4, 9),
  r('cheminee', 'cheminee', 1, { pierre_taillee: 10, lingot_fer: 2, charbon: 4 }, 'forge', 6, 14),
  // Équipement des arcanes, pour les Songes
  r('baton_novice', 'baton_novice', 1, { planche: 2, fragment_runique: 1 }, 'autel', 2, 8, 'arcanes'),
  r('cape_voyageur', 'cape_voyageur', 1, { fibre: 6, corde: 2 }, 'etabli', 2, 6),
  r('grimoire_orbes', 'grimoire_orbes', 1, { papier: 2, essence_florale: 1, poussiere_songe: 10 }, 'autel', 3, 12, 'arcanes', 'eveil'),
  r('baton_cerisier', 'baton_cerisier', 1, { bois_cerisier: 4, essence_florale: 2, poussiere_songe: 15 }, 'autel', 3, 14, 'arcanes'),
  r('grimoire_petales', 'grimoire_petales', 1, { papier: 2, petale: 6, poussiere_songe: 20 }, 'autel', 4, 14, 'arcanes'),
  r('robe_petales', 'robe_petales', 1, { petale: 8, fil_soie: 2, poussiere_songe: 20 }, 'tissage', 5, 14, 'artisanat', 'tenir'),
  r('baton_spectral', 'baton_spectral', 1, { bois_spectral: 4, essence_spectrale: 3, larme_ombre: 2 }, 'autel', 5, 18, 'arcanes', 'larme'),
  r('grimoire_brumes', 'grimoire_brumes', 1, { papier: 2, essence_spectrale: 2, poussiere_songe: 25 }, 'bibliotheque', 5, 16, 'arcanes'),
  r('grimoire_lucioles', 'grimoire_lucioles', 1, { encre: 1, pollen: 4, poussiere_songe: 30 }, 'bibliotheque', 5, 16, 'arcanes', 'sans_egratignure'),
  r('manteau_brume', 'manteau_brume', 1, { tissu: 2, essence_spectrale: 2, larme_ombre: 2 }, 'tissage', 6, 18, 'artisanat', 'cinq_cents'),
  r('grimoire_cristaux', 'grimoire_cristaux', 1, { parchemin_runique: 1, gemme_brute: 1, larme_ombre: 2 }, 'bibliotheque', 6, 20, 'arcanes', 'niveau_quinze'),
  r('grimoire_etoiles', 'grimoire_etoiles', 1, { parchemin_runique: 2, cristal_reve: 1, larme_ombre: 2 }, 'bibliotheque', 7, 24, 'arcanes', 'grand_cauchemar'),
  r('baton_cristal', 'baton_cristal', 1, { lingot_fer: 2, gemme_taillee: 1, larme_ombre: 3, cristal_reve: 1 }, 'autel', 7, 26, 'arcanes', 'grand_cauchemar'),
  r('habit_etoile', 'habit_etoile', 1, { tissu: 3, cristal_reve: 1, larme_ombre: 3 }, 'tissage', 7, 24, 'artisanat', 'deux_mille'),

  // ─── Royaumes étendus (après la fin de l'histoire) ───
  r('lingot_lueur', 'lingot_lueur', 1, { cristal_lueur: 2, lingot_or: 1 }, 'forge', 12, 30),
  r('hache_lueur', 'hache_lueur', 1, { hache_fer: 1, lingot_lueur: 2, planche: 2 }, 'forge', 12, 40),
  r('pioche_lueur', 'pioche_lueur', 1, { pioche_or: 1, lingot_lueur: 3, gemme_taillee: 1 }, 'forge', 13, 45),
  r('faucille_lueur', 'faucille_lueur', 1, { faucille_cuivre: 1, lingot_lueur: 1, corde: 2 }, 'forge', 12, 35),
  r('planche_doree', 'planche_doree', 2, { bois_dore: 3 }, 'scierie', 12, 18),
  r('tissu_lune', 'tissu_lune', 1, { soie_lune: 3 }, 'tissage', 12, 20),
  r('verre_eternel', 'verre_eternel', 2, { glace_eternelle: 1, sable: 2 }, 'forge', 13, 22),
  r('coeur_aube', 'coeur_aube', 1, { petale_lueur: 3, petale_eternel: 2, gelee_royale: 1, resine_aurore: 2, ambre_ancien: 2 }, 'autel', 14, 60, 'arcanes'),
  r('lanterne_marine', 'lanterne_marine', 1, { corail: 3, perle: 1, verre_eternel: 1, lanterne: 1 }, 'forge', 14, 50),
  r('sextant_etoile', 'sextant_etoile', 1, { fer_meteorique: 3, lingot_lueur: 1, poussiere_nebuleuse: 2, verre_eternel: 1 }, 'observatoire', 14, 60, 'arcanes'),
  // Tisanes et meubles de l'Aube (v0.9) : beaucoup de matières du moulin, un peu des terres nouvelles
  r('tisane_royale', 'tisane_royale', 1, { gelee_royale: 1, miel: 2, petale_lueur: 1 }, 'herboristerie', 12, 16),
  r('tisane_nebuleuse', 'tisane_nebuleuse', 1, { poussiere_nebuleuse: 2, baie_givre: 3, miel: 1 }, 'herboristerie', 13, 18),
  r('lampadaire_lueur', 'lampadaire_lueur', 1, { lingot_lueur: 1, verre_eternel: 1, planche: 20 }, 'forge', 12, 24),
  r('banc_dore', 'banc_dore', 1, { planche_doree: 4, planche: 30, lingot_fer: 2 }, 'scierie', 12, 22),
  r('grande_table_doree', 'grande_table_doree', 1, { planche_doree: 6, planche: 40 }, 'scierie', 12, 24),
  r('fauteuil_lune', 'fauteuil_lune', 1, { planche_doree: 2, tissu_lune: 2, corde: 20 }, 'tissage', 12, 24),
  r('lit_lune', 'lit_lune', 1, { planche_doree: 6, tissu_lune: 4, tissu: 10 }, 'tissage', 13, 36),
  r('tapis_aurore', 'tapis_aurore', 1, { tissu_lune: 3, resine_aurore: 4, fibre: 60 }, 'tissage', 13, 30),
  r('ruche_doree', 'ruche_doree', 1, { planche: 40, gelee_royale: 3, cire: 10, lingot_or: 1 }, 'scierie', 13, 32),
  r('jardiniere_eternelle', 'jardiniere_eternelle', 1, { pierre_taillee: 40, petale_eternel: 5, ambre_ancien: 1 }, 'herboristerie', 13, 32),
  r('lampe_lueur', 'lampe_lueur', 1, { cristal_lueur: 3, pierre_taillee: 30 }, 'autel', 12, 26, 'arcanes'),
  r('horloge_etoilee', 'horloge_etoilee', 1, { fer_meteorique: 2, verre_eternel: 1, planche_doree: 2, lingot_cuivre: 6 }, 'observatoire', 13, 34, 'arcanes'),
  r('banniere_lueur', 'banniere_lueur', 1, { tissu_lune: 2, corde: 40, petale_lueur: 4 }, 'tissage', 12, 22),
  r('puits_corail', 'puits_corail', 1, { corail: 8, pierre_taillee: 120, corde: 30, piece_ancienne: 2 }, 'etabli', 12, 40),
];

export const RECETTE: Record<string, Recette> = Object.fromEntries(RECETTES.map((x) => [x.id, x]));

export const STATIONS: Record<StationId, { nom: string; lieu: string }> = {
  etabli: { nom: 'Établi', lieu: 'le Foyer' },
  autel: { nom: 'Autel des portails', lieu: 'le Foyer' },
  scierie: { nom: 'Scierie', lieu: 'la Scierie' },
  herboristerie: { nom: 'Herboristerie', lieu: 'l’Herboristerie' },
  bibliotheque: { nom: 'Bibliothèque', lieu: 'la Bibliothèque des Arcanes' },
  forge: { nom: 'Forge', lieu: 'la Forge' },
  tissage: { nom: 'Métier à tisser', lieu: 'l’Atelier de tissage' },
  observatoire: { nom: 'Observatoire', lieu: 'l’Observatoire' },
};
