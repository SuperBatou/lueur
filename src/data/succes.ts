// Succès et défis (v1.7) : ce qu'on compte, les paliers, les récompenses et les rangs de Gloire.
// - Une série de succès suit un compteur ; chaque palier atteint se réclame (matières + points de Gloire).
// - Les défis de la semaine sont tirés le lundi ; les défis sans fin recommencent toujours, un peu plus grands.
// - La Gloire monte de rang en rang : chaque rang donne un bonus pour toujours, certains un trophée à poser.
// Les compteurs sont calculés dans src/jeu/succes.ts (mesurer). Ici, rien que des données.
import { SECRETS } from './secrets.ts';
import { CREATURES, GISEMENTS, ROYAUMES } from './monde.ts';
import { METIERS } from './quetes.ts';
import { RESSOURCE } from './ressources.ts';
import { SONGES } from './songes.ts';
import type { EffetRelique } from './reliques.ts';
import type { MetierId, RoyaumeId } from './types.ts';

export type CategorieSucces = 'recolte' | 'matieres' | 'creatures' | 'metiers' | 'bourg' | 'songes' | 'ville' | 'exploits';
export const CATEGORIES_SUCCES: { id: CategorieSucces; nom: string; icone: string; desc: string }[] = [
  { id: 'recolte', nom: 'Récolte', icone: 'metier:cueillette', desc: 'Tout ce que tu ramasses, coupes, mines et pêches.' },
  { id: 'matieres', nom: 'Matières', icone: 'bois_chene', desc: 'Une série pour chaque matière récoltée à la main (les machines et les achats ne comptent pas).' },
  { id: 'creatures', nom: 'Créatures', icone: 'souffle', desc: 'Une série pour chaque créature à apaiser.' },
  { id: 'metiers', nom: 'Métiers', icone: 'profil', desc: 'Niveaux, expérience, talents et fabrication.' },
  { id: 'bourg', nom: 'Bourg', icone: 'chantier', desc: 'Chantiers, meubles, habitants, quêtes et collections.' },
  { id: 'songes', nom: 'Songes', icone: 'songes', desc: 'Ombres, boss, Veilles et Songe sans fond.' },
  { id: 'ville', nom: 'Port-Fanal', icone: 'sou', desc: 'Ateliers, Boutique et courrier.' },
  { id: 'exploits', nom: 'Exploits', icone: 'gloire', desc: 'Les plus rares. Certains demandent des mois, d’autres une nuit parfaite.' },
];

/** Thème de récompense : ce qu'un palier donne en plus des éclats. */
export type ThemeSucces = 'commun' | 'matiere' | 'songes' | 'ville';

export interface SerieSucces {
  id: string;
  categorie: CategorieSucces;
  nom: string;
  desc: string;              // « Récolter du bois », lu avec la jauge
  icone: string;
  compteur: string;          // voir mesurer() dans src/jeu/succes.ts
  paliers: number[];
  theme: ThemeSucces;
  unite?: string;
  /** Caché (« ??? ») tant que ce royaume n'a pas été visité. */
  royaume?: RoyaumeId;
  /** Exploit : la récompense de ce rang, au lieu de celle du numéro de palier. */
  valeur?: number;
}

const s = (categorie: CategorieSucces, id: string, nom: string, icone: string, desc: string, paliers: number[], plus: Partial<SerieSucces> = {}): SerieSucces =>
  ({ id, categorie, nom, icone, desc, paliers, compteur: id, theme: categorie === 'songes' ? 'songes' : categorie === 'ville' ? 'ville' : 'commun', ...plus });
/** Un exploit : une seule marche, `valeur` dit combien elle rapporte (comme le palier de ce numéro). */
const x = (id: string, nom: string, icone: string, desc: string, n: number, valeur: number, plus: Partial<SerieSucces> = {}) =>
  s('exploits', id, nom, icone, desc, [n], { valeur, ...plus });

const RECOLTE: SerieSucces[] = [
  s('recolte', 'recoltes', 'Mains infatigables', 'faucille_pierre', 'Terminer des récoltes', [100, 500, 2_000, 10_000, 50_000, 200_000]),
  s('recolte', 'bois', 'Forêt sur le dos', 'bois_chene', 'Récolter du bois, de toutes les sortes', [100, 1_000, 5_000, 20_000, 100_000]),
  s('recolte', 'mineral', 'Mangeur de montagne', 'pierre', 'Extraire pierres, minerais et cristaux', [100, 1_000, 5_000, 20_000, 100_000]),
  s('recolte', 'vegetal', 'Herbier vivant', 'petale', 'Cueillir plantes, fruits et fleurs', [100, 1_000, 5_000, 20_000, 100_000]),
  s('recolte', 'animal', 'Ami des ruches', 'miel', 'Récolter miel, cire, soie et coquillages', [50, 250, 1_000, 5_000, 20_000]),
  s('recolte', 'prises', 'Bourriche pleine', 'gardon', 'Remonter des prises à la pêche', [20, 100, 500, 2_000, 10_000]),
  s('recolte', 'sorties', 'Patience du pêcheur', 'canne_bois', 'Partir à la pêche', [10, 50, 200, 1_000]),
  s('recolte', 'especes', 'Aquarium imaginaire', 'poisson_clown', 'Pêcher des espèces différentes, toutes eaux confondues', [5, 12, 20, 28, 34]),
  s('recolte', 'etoiles', 'Chasseur d’étoiles', 'quartz_stellaire', 'Ramasser des étoiles filantes tombées', [5, 25, 100, 500, 2_000], { royaume: 'astral' }),
  s('recolte', 'gemmes', 'Coffret à bijoux', 'grenat', 'Trouver des gemmes de collection dans la roche', [3, 10, 30, 100, 300], { royaume: 'mines' }),
  s('recolte', 'moulin', 'Le moulin ronronne', 'planche', 'Ramasser ce que fabriquent les automates du moulin', [500, 5_000, 25_000, 100_000, 500_000]),
];

// ─── Une série par matière récoltée à la main ─────────────────────────
/** Les matières rares (une par gisement, ou des îles étendues) ont des paliers plus doux. */
const RARES = new Set(['gemme_brute', 'cristal_givre', 'minerai_or', 'miel', 'cire', 'resine', 'obsidienne', 'pierre_braise', 'metal_stellaire', 'quartz_stellaire', 'spore_lumineuse', 'charbon',
  'bois_dore', 'petale_lueur', 'petale_eternel', 'gelee_royale', 'soie_lune', 'ambre_ancien', 'glace_eternelle', 'resine_aurore', 'corail', 'fer_meteorique', 'poussiere_nebuleuse', 'cristal_lueur']);
const royaumeDe = new Map<string, RoyaumeId>();
for (const g of GISEMENTS) for (const b of g.butin) if (RESSOURCE[b.ressource].categorie !== 'raffine' && !royaumeDe.has(b.ressource)) royaumeDe.set(b.ressource, g.royaume);
export const MATIERES_SUIVIES = [...royaumeDe.keys()];
const MATIERES: SerieSucces[] = MATIERES_SUIVIES.map((id) =>
  s('matieres', `recolte:${id}`, RESSOURCE[id].nom, id, 'En récolter', RARES.has(id) ? [25, 100, 500, 2_000, 10_000] : [50, 250, 1_000, 5_000, 25_000], { theme: 'matiere', royaume: royaumeDe.get(id) }));

const BETES: SerieSucces[] = [
  s('creatures', 'apaisees', 'Voix douce', 'souffle', 'Apaiser des créatures', [10, 100, 500, 2_000, 10_000]),
  ...CREATURES.map((c) => s('creatures', `apaise:${c.id}`, c.nom, c.essence, 'En apaiser', c.etendu ? [5, 25, 100, 500] : [10, 50, 250, 1_000], { royaume: c.royaume })),
];

const NIVEAUX = [5, 10, 20, 30, 40, 50];
const MAITRES: SerieSucces[] = [
  ...(Object.keys(METIERS) as MetierId[]).map((m) => s('metiers', `niveau:${m}`, METIERS[m].nom, `metier:${m}`, 'Monter ce métier en niveau', NIVEAUX)),
  s('metiers', 'niveaux', 'Touche-à-tout', 'profil', 'Cumuler des niveaux dans tous les métiers', [20, 60, 120, 200, 300]),
  s('metiers', 'xp', 'Une vie d’Allumeur', 'inspiration', 'Gagner de l’expérience, tous métiers réunis', [1_000, 10_000, 50_000, 250_000, 1_000_000, 5_000_000], { unite: 'XP' }),
  s('metiers', 'talents', 'Mille talents', 'codex', 'Apprendre des rangs de talent', [10, 40, 90, 150, 190]),
  s('metiers', 'fabrications', 'L’établi ne refroidit jamais', 'carnet', 'Fabriquer des objets', [50, 250, 1_000, 5_000, 25_000]),
  s('metiers', 'recettes', 'Encyclopédie de l’artisan', 'papier', 'Réussir des recettes différentes', [20, 60, 120, 180, 240]),
  s('metiers', 'marche', 'Semelles usées', 'metier:cueillette', 'Marcher à travers les royaumes', [5, 25, 100, 500, 2_000], { unite: 'km', icone: 'aptitude:course' }),
];

const VILLAGE: SerieSucces[] = [
  s('bourg', 'etapes', 'Bâtisseur', 'chantier', 'Terminer des étapes de chantier', [5, 12, 22, 32, 43]),
  s('bourg', 'contributions', 'Porteur de pierres', 'pierre_taillee', 'Déposer des objets dans les chantiers', [100, 500, 1_500, 3_000]),
  s('bourg', 'eclats', 'Pluie d’éclats', 'eclat', 'Gagner des éclats de Lueur (hors succès)', [50, 250, 1_000, 5_000, 25_000]),
  s('bourg', 'secondaires', 'Le cœur sur la main', 'carnet', 'Rendre des quêtes aux habitants', [3, 10, 20, 35, 50]),
  s('bourg', 'quetes_jour', 'Un jour après l’autre', 'serie', 'Réclamer des quêtes du jour', [5, 30, 100, 365, 1_000]),
  s('bourg', 'flamme', 'Flamme du Foyer', 'serie', 'Garder la flamme allumée (jours d’affilée, ton record)', [3, 7, 30, 100, 365], { unite: 'jours' }),
  s('bourg', 'charme', 'Le plus joli des Bourgs', 'coeur', 'Faire monter le Charme du Bourg', [10, 60, 180, 300, 450]),
  s('bourg', 'confort', 'Comme à la maison', 'lit_douillet', 'Faire monter le Confort de ta maison', [10, 45, 100, 180]),
  s('bourg', 'meubles', 'Décorateur', 'meuble', 'Poser des meubles', [5, 25, 60, 120]),
  s('bourg', 'codex', 'Le grand Codex', 'codex', 'Découvrir des objets', [50, 150, 250, 350, 450]),
  s('bourg', 'reliques', 'Conservateur du musée', 'rel_miroir', 'Trouver des reliques', [1, 8, 16, 24, 32]),
  s('bourg', 'secrets', 'Fouineur de l’archipel', 'codex', 'Percer des secrets (leurs énigmes sont dans le Codex)', [1, 5, 10, 15, SECRETS.length]),
  s('bourg', 'rencontres', 'Tout le monde te connaît', 'quete', 'Rencontrer des habitants', [3, 6, 9, 12]),
  s('bourg', 'harmonie', 'Accord parfait', 'souffle', 'Cumuler de l’Harmonie dans tous les royaumes', [100, 250, 500, 700], { unite: '%' }),
  s('bourg', 'offrandes', 'La vraie vie aussi', 'offrande', 'Recevoir des Offrandes de la vie réelle', [5, 25, 100, 365]),
];

const NUITS: SerieSucces[] = [
  s('songes', 'songes', 'Dormeur régulier', 'songes', 'Traverser des songes', [1, 10, 50, 200, 1_000]),
  s('songes', 'ombres', 'Tueur d’Ombres', 'larme_ombre', 'Dissiper des Ombres', [250, 2_500, 25_000, 100_000, 500_000, 1_000_000]),
  s('songes', 'ombres_nuit', 'Une nuit de folie', 'sort:etoile', 'Dissiper des Ombres en un seul songe', [100, 400, 800, 1_500, 3_000]),
  s('songes', 'majeures', 'Chasseur de colosses', 'eclat_runique', 'Dissiper des Ombres majeures', [5, 50, 250, 1_000, 5_000]),
  ...SONGES.filter((k) => k.id !== 'sans_fond').map((k) => s('songes', `boss:${k.id}`, k.nom, k.pierre, 'Vaincre son boss', [1, 5, 20, 50, 100])),
  s('songes', 'veilles', 'Sans fermer l’œil', 'pierre_insomnie', 'Cumuler les Veilles vaincues, tous songes réunis', [3, 10, 20, 35, 50]),
  s('songes', 'poussiere', 'Marchand de sable', 'poussiere_songe', 'Gagner de la poussière de songe (hors succès)', [250, 2_500, 10_000, 50_000, 250_000]),
  s('songes', 'constellation', 'Allumeur d’étoiles', 'lunette_songes', 'Allumer des étoiles de la Constellation', [5, 25, 75, 140, 204, 280]),
  s('songes', 'tirs', 'Bâton brûlant', 'aptitude:concentration', 'Lancer des sorts', [500, 5_000, 50_000, 250_000, 1_000_000]),
  s('songes', 'encaisse', 'Dur à cuire', 'aptitude:vitalite', 'Encaisser des dégâts', [250, 2_500, 15_000, 75_000, 300_000]),
  s('songes', 'runes', 'Graveur de runes', 'rune_etincelle', 'Posséder ou avoir eu des runes différentes', [5, 20, 40, 60, 90]),
  s('songes', 'fusions', 'Trois en une', 'rune_puissance', 'Fondre des runes, à l’atelier ou chez Barnabé', [1, 10, 50, 200]),
  s('songes', 'profondeur', 'Toujours plus bas', 'pierre_sans_fond', 'Atteindre une profondeur dans le Songe sans fond', [5, 15, 30, 50, 100, 200]),
  s('songes', 'echos', 'La voix du Puits', 'cristal_reve', 'Gagner des Échos', [1_000, 100_000, 10_000_000, 1_000_000_000, 1_000_000_000_000]),
  s('songes', 'lucidite', 'Les yeux grands ouverts', 'inspiration', 'Gagner de la Lucidité par les Éveils', [3, 25, 100, 300, 1_000]),
];

const CITE: SerieSucces[] = [
  s('ville', 'sous', 'La fortune de Port-Fanal', 'sou', 'Gagner des sous (hors succès)', [500, 5_000, 50_000, 250_000, 1_000_000, 5_000_000], { unite: 'sous' }),
  s('ville', 'ventes', 'Bon commerce', 'boite_lettres', 'Vendre des colis à la Boutique', [10, 100, 500, 2_500, 10_000]),
  s('ville', 'record_jour', 'Journée en or', 'eclat', 'Encaisser des sous en une seule journée de vente', [200, 1_000, 3_000, 8_000, 20_000], { unite: 'sous' }),
  s('ville', 'journees', 'Ouvert tous les jours', 'horloge', 'Tenir des journées de vente', [3, 20, 75, 250]),
  s('ville', 'usine', 'Révolution industrielle', 'engrenage', 'Produire des objets aux Ateliers', [250, 2_500, 25_000, 250_000, 1_000_000]),
  s('ville', 'usine:moteur', 'Ça ronronne', 'moteur', 'Assembler des moteurs aux Ateliers', [5, 50, 500, 2_500, 10_000]),
  s('ville', 'usine:beton', 'Ville nouvelle', 'beton', 'Couler du béton aux Ateliers', [100, 1_000, 10_000, 50_000]),
  s('ville', 'usine:ampoule', 'Que la lumière soit', 'ampoule', 'Fabriquer des ampoules aux Ateliers', [50, 500, 5_000, 25_000]),
  s('ville', 'tournees', 'Facteur de choc', 'page_journal_1', 'Réussir des tournées de courrier', [3, 20, 75, 300]),
  s('ville', 'etapes_ville', 'La ville rallumée', 'lanterne', 'Terminer des chantiers à Port-Fanal', [2, 6, 10, 14]),
];

const EXPLOITS: SerieSucces[] = [
  x('ex_fin', 'La Lueur rallumée', 'lanterne_marine', 'Finir l’histoire du Grand Phare', 1, 4),
  x('ex_metier50', 'Grand maître', 'gloire', 'Atteindre le niveau 50 dans un métier', 1, 5),
  x('ex_metiers50', 'Maître de tout', 'gloire', 'Atteindre le niveau 50 dans les six métiers', 6, 7),
  x('ex_stock', 'Le grenier déborde', 'tonneau', 'Avoir 1 000 exemplaires de la même matière dans le sac', 1_000, 4),
  x('ex_greniers', 'Dix greniers pleins', 'tonneau', 'Avoir au moins 500 exemplaires de dix matières différentes à la fois', 10, 6),
  x('ex_eclats', 'Dragon sur son tas d’or', 'eclat', 'Posséder 1 000 éclats en même temps', 1_000, 5),
  x('ex_sous', 'Magnat', 'sou', 'Posséder 100 000 sous en même temps', 100_000, 6, { theme: 'ville', royaume: 'ville' }),
  x('ex_vente', 'La vente du siècle', 'sou', 'Vendre un seul colis 2 000 sous', 2_000, 5, { theme: 'ville', royaume: 'ville' }),
  x('ex_reliques', 'Collection complète', 'rel_soleil', 'Réunir les 32 reliques', 32, 6),
  x('ex_poissons', 'Plus rien dans l’eau', 'poisson_lueur', 'Pêcher toutes les espèces des trois eaux', 34, 6),
  x('ex_pages', 'Le journal du gardien', 'page_journal_7', 'Retrouver les sept pages du journal d’Anselme', 7, 4),
  x('ex_automates', 'Rien ne s’arrête', 'planche', 'Pousser six automates du moulin au niveau maximum', 6, 5),
  x('ex_intact', 'Insaisissable', 'sort:orbes', 'Rester 180 secondes sans être touché dans un songe', 180, 4, { theme: 'songes' }),
  x('ex_intact_long', 'Fantôme parmi les Ombres', 'sort:orbes', 'Rester 420 secondes sans être touché dans un songe', 420, 6, { theme: 'songes' }),
  x('ex_un_sort', 'Un seul sort suffit', 'rune_etincelle', 'Vaincre un boss sans jamais porter plus d’une rune de sort', 1, 5, { theme: 'songes' }),
  x('ex_cinq_boss', 'Le tour des songes', 'horloge_etoilee', 'Vaincre les boss de cinq songes différents', 5, 5, { theme: 'songes' }),
  x('ex_veille10', 'La plus longue veille', 'pierre_insomnie', 'Vaincre un songe en Veille 10', 10, 6, { theme: 'songes' }),
  x('ex_veilles10', 'Celui qui ne dort plus', 'pierre_insomnie', 'Vaincre les cinq songes en Veille 10', 5, 8, { theme: 'songes' }),
  x('ex_rang3', 'Rune parfaite', 'rune_puissance', 'Posséder dix runes différentes de rang III', 10, 6, { theme: 'songes' }),
  x('ex_hebdo', 'Rendez-vous du lundi', 'quete', 'Finir tous les défis de la semaine, dix semaines', 10, 6),
  x('ex_contrat', 'Sans fin', 'gloire', 'Porter un défi sans fin au rang 20', 20, 7),
  x('ex_cent', 'Cent médailles', 'gloire', 'Réclamer 100 paliers de succès', 100, 5),
  x('ex_trois_cents', 'Trois cents médailles', 'gloire', 'Réclamer 300 paliers de succès', 300, 8),
];

export const SERIES: SerieSucces[] = [...RECOLTE, ...MATIERES, ...BETES, ...MAITRES, ...VILLAGE, ...NUITS, ...CITE, ...EXPLOITS];
export const SERIE: Record<string, SerieSucces> = Object.fromEntries(SERIES.map((k) => [k.id, k]));
export const NB_PALIERS_SUCCES = SERIES.reduce((n, k) => n + k.paliers.length, 0);

// ─── Récompenses ──────────────────────────────────────────────────────
const table = (t: number[], k: number) => t[Math.min(k, t.length) - 1] ?? 0;
/** Ce que rapporte le palier `k` (1 = le premier) d'une série. Les séries de matières, très nombreuses, donnent moitié moins. */
export function recompensePalier(serie: SerieSucces, k: number): { objets: Record<string, number>; gloire: number } {
  const v = serie.valeur ?? k;
  const petit = serie.theme === 'matiere';
  const objets: Record<string, number> = { eclat: petit ? table([1, 2, 5, 12, 30], v) : table([3, 6, 12, 25, 50, 80, 120, 200], v) };
  const ajoute = (id: string, n: number) => { if (n > 0) objets[id] = n; };
  if (serie.theme === 'songes') {
    ajoute('poussiere_songe', table([15, 40, 100, 250, 600, 1200, 2000, 4000], v));
    ajoute('eclat_runique', table([0, 0, 1, 3, 6, 10, 15, 25], v));
    ajoute('cristal_reve', table([0, 0, 0, 1, 2, 4, 6, 10], v));
  } else if (serie.theme === 'ville') {
    ajoute('sou', table([40, 120, 400, 1200, 4000, 10000, 20000, 40000], v));
    ajoute('etincelle', table([0, 1, 3, 6, 12, 20, 30, 50], v));
  } else {
    ajoute('fragment_runique', petit ? table([0, 0, 1, 2, 4], v) : table([0, 1, 2, 3, 5, 8, 12, 20], v));
  }
  return { objets, gloire: petit ? table([3, 6, 12, 25, 60], v) : table([5, 10, 20, 40, 80, 150, 250, 400], v) };
}

// ─── Rangs de Gloire ──────────────────────────────────────────────────
export interface RangGloire { seuil: number; nom: string; texte: string; effets: EffetRelique[]; trophee?: string }
/** Chaque rang garde les bonus des précédents. Mêmes effets que les reliques (Jeu.bonusRelique les additionne). */
export const RANGS_GLOIRE: RangGloire[] = [
  { seuil: 50, nom: 'Brindille', texte: '+5 de souffle maximum', effets: [{ type: 'souffle_max', v: 5 }] },
  { seuil: 200, nom: 'Flammèche', texte: '+3 % d’expérience dans tous les métiers', effets: [{ type: 'xp', metier: 'tous', v: 0.03 }], trophee: 'trophee_bronze' },
  { seuil: 450, nom: 'Veilleur', texte: 'Tu marches 3 % plus vite', effets: [{ type: 'vitesse', v: 0.03 }] },
  { seuil: 800, nom: 'Lanternier', texte: '+3 % de récolte double partout', effets: [{ type: 'double', metier: 'tous', v: 0.03 }] },
  { seuil: 1_300, nom: 'Porte-flamme', texte: '+1 éclat par quête du jour', effets: [{ type: 'quetes', v: 1 }], trophee: 'trophee_argent' },
  { seuil: 2_000, nom: 'Gardien des feux', texte: 'Tout repousse 5 % plus vite', effets: [{ type: 'repousse', v: 0.05 }] },
  { seuil: 3_000, nom: 'Grand Allumeur', texte: '+10 % de trouvailles rares partout', effets: [{ type: 'rares', metier: 'tous', v: 0.1 }], trophee: 'trophee_or' },
  { seuil: 4_200, nom: 'Maître des braises', texte: '+10 de souffle maximum, +5 % d’expérience', effets: [{ type: 'souffle_max', v: 10 }, { type: 'xp', metier: 'tous', v: 0.05 }] },
  { seuil: 5_600, nom: 'Phare vivant', texte: 'Les Ateliers tournent 10 % plus vite, les clients acceptent des prix 5 % plus hauts', effets: [{ type: 'usine', v: 0.1 }, { type: 'boutique', v: 0.05 }], trophee: 'trophee_cristal' },
  { seuil: 7_200, nom: 'Astre du soir', texte: '+4 % de récolte double, tout repousse 5 % plus vite', effets: [{ type: 'double', metier: 'tous', v: 0.04 }, { type: 'repousse', v: 0.05 }] },
  { seuil: 9_000, nom: 'Légende', texte: 'Tu marches 5 % plus vite, +10 % de trouvailles rares', effets: [{ type: 'vitesse', v: 0.05 }, { type: 'rares', metier: 'tous', v: 0.1 }] },
  { seuil: 11_000, nom: 'Lueur incarnée', texte: '+10 % d’expérience, +5 % de récolte double, +1 éclat par quête du jour',
    effets: [{ type: 'xp', metier: 'tous', v: 0.1 }, { type: 'double', metier: 'tous', v: 0.05 }, { type: 'quetes', v: 1 }], trophee: 'trophee_lueur' },
];
/** Après le dernier rang : +1 % d'expérience tous les tant de points, sans fin. */
export const GLOIRE_ETERNELLE = 500;

// ─── Défis de la semaine ──────────────────────────────────────────────
export const DEFIS_PAR_SEMAINE = 5;
export const RECOMPENSE_DEFI = { objets: { eclat: 15, fragment_runique: 1 } as Record<string, number>, gloire: 25 };
export const RECOMPENSE_SEMAINE = { objets: { eclat: 60, fragment_runique: 5 } as Record<string, number>, gloire: 75 };
export interface ModeleDefi {
  id: string; nom: string; icone: string; desc: string; compteur: string; base: number;
  /** Ce qu'il faut avoir ouvert pour que le défi soit proposé. */
  si?: 'songes' | 'ateliers' | 'boutique' | 'courrier' | 'peche' | 'mines' | 'cerisiers';
  /** La cible ne grandit pas avec les métiers. */
  fixe?: boolean;
}
export const DEFIS_SEMAINE: ModeleDefi[] = [
  { id: 'h_bois', nom: 'Semaine du bûcheron', icone: 'metier:bucheronnage', desc: 'Récolter du bois', compteur: 'bois', base: 300 },
  { id: 'h_mineral', nom: 'Semaine du mineur', icone: 'metier:minage', desc: 'Extraire pierres, minerais et cristaux', compteur: 'mineral', base: 250 },
  { id: 'h_vegetal', nom: 'Semaine du jardinier', icone: 'metier:cueillette', desc: 'Cueillir plantes, fruits et fleurs', compteur: 'vegetal', base: 250 },
  { id: 'h_recoltes', nom: 'Pas une minute à perdre', icone: 'faucille_pierre', desc: 'Terminer des récoltes', compteur: 'recoltes', base: 350 },
  { id: 'h_apaisees', nom: 'Tournée des bêtes', icone: 'souffle', desc: 'Apaiser des créatures', compteur: 'apaisees', base: 40, si: 'cerisiers' },
  { id: 'h_fabrique', nom: 'Établi en feu', icone: 'carnet', desc: 'Fabriquer des objets', compteur: 'fabrications', base: 80 },
  { id: 'h_xp', nom: 'Soif d’apprendre', icone: 'inspiration', desc: 'Gagner de l’expérience, tous métiers réunis', compteur: 'xp', base: 1_500 },
  { id: 'h_quetes', nom: 'Fidèle au poste', icone: 'serie', desc: 'Réclamer des quêtes du jour', compteur: 'quetes_jour', base: 10, fixe: true },
  { id: 'h_marche', nom: 'Grande randonnée', icone: 'aptitude:course', desc: 'Marcher à travers les royaumes (en km)', compteur: 'marche', base: 8, fixe: true },
  { id: 'h_peche', nom: 'Marché aux poissons', icone: 'metier:peche', desc: 'Remonter des prises à la pêche', compteur: 'prises', base: 40, si: 'peche' },
  { id: 'h_ombres', nom: 'Grand ménage de nuit', icone: 'larme_ombre', desc: 'Dissiper des Ombres', compteur: 'ombres', base: 1_000, si: 'songes' },
  { id: 'h_majeures', nom: 'Gros gibier', icone: 'eclat_runique', desc: 'Dissiper des Ombres majeures', compteur: 'majeures', base: 12, si: 'songes' },
  { id: 'h_poussiere', nom: 'Sable plein les poches', icone: 'poussiere_songe', desc: 'Gagner de la poussière de songe', compteur: 'poussiere', base: 400, si: 'songes' },
  { id: 'h_usine', nom: 'Cadence infernale', icone: 'engrenage', desc: 'Produire des objets aux Ateliers', compteur: 'usine', base: 2_000, si: 'ateliers' },
  { id: 'h_sous', nom: 'Tiroir-caisse', icone: 'sou', desc: 'Gagner des sous', compteur: 'sous', base: 1_500, si: 'boutique' },
  { id: 'h_ventes', nom: 'Soldes de la semaine', icone: 'boite_lettres', desc: 'Vendre des colis à la Boutique', compteur: 'ventes', base: 40, si: 'boutique' },
  { id: 'h_courrier', nom: 'Neige, pluie ou vent', icone: 'page_journal_1', desc: 'Réussir des tournées de courrier', compteur: 'tournees', base: 6, si: 'courrier', fixe: true },
];

// ─── Défis sans fin ───────────────────────────────────────────────────
/** Chaque rang fini rouvre le suivant, CROISSANCE fois plus grand ; ce qu'on a fait en trop est gardé. */
export const CROISSANCE_CONTRAT = 1.3;
export const CONTRATS: ModeleDefi[] = [
  { id: 'c_bois', nom: 'La grande réserve de bois', icone: 'bois_chene', desc: 'Récolter du bois', compteur: 'bois', base: 150 },
  { id: 'c_mineral', nom: 'Le filon sans fond', icone: 'pierre', desc: 'Extraire pierres, minerais et cristaux', compteur: 'mineral', base: 150 },
  { id: 'c_vegetal', nom: 'La prairie infinie', icone: 'petale', desc: 'Cueillir plantes, fruits et fleurs', compteur: 'vegetal', base: 150 },
  { id: 'c_apaisees', nom: 'La berceuse', icone: 'souffle', desc: 'Apaiser des créatures', compteur: 'apaisees', base: 20, si: 'cerisiers' },
  { id: 'c_peche', nom: 'Le filet percé', icone: 'gardon', desc: 'Remonter des prises à la pêche', compteur: 'prises', base: 25, si: 'peche' },
  { id: 'c_fabrique', nom: 'La commande éternelle', icone: 'carnet', desc: 'Fabriquer des objets', compteur: 'fabrications', base: 40 },
  { id: 'c_ombres', nom: 'La nuit sans aube', icone: 'larme_ombre', desc: 'Dissiper des Ombres', compteur: 'ombres', base: 500, si: 'songes' },
  { id: 'c_usine', nom: 'La chaîne qui ne dort pas', icone: 'engrenage', desc: 'Produire des objets aux Ateliers', compteur: 'usine', base: 1_000, si: 'ateliers' },
  { id: 'c_sous', nom: 'Le coffre sans fond', icone: 'sou', desc: 'Gagner des sous', compteur: 'sous', base: 800, si: 'boutique' },
];
export const CONTRAT: Record<string, ModeleDefi> = Object.fromEntries(CONTRATS.map((c) => [c.id, c]));

/** Un nombre rond : 1 234 devient 1 200, 687 devient 700. */
export function arrondir(n: number): number {
  if (n < 20) return Math.max(1, Math.round(n));
  const e = Math.floor(Math.log10(n)), m = n / Math.pow(10, e);
  const p = Math.max(1, Math.pow(10, e - 1) * (m < 2.5 ? 1 : m < 5 ? 2.5 : 5));
  return Math.round(Math.round(n / p) * p);
}
export const cibleContrat = (c: ModeleDefi, rang: number) => arrondir(c.base * Math.pow(CROISSANCE_CONTRAT, rang));
/** Récompense du rang `rang` (0 = le premier) ; tous les cinq rangs, un petit trésor. */
export function recompenseContrat(c: ModeleDefi, rang: number): { objets: Record<string, number>; gloire: number } {
  const objets: Record<string, number> = { eclat: 4 + 2 * rang };
  const tresor = (rang + 1) % 5 === 0 ? (rang + 1) / 5 : 0;
  if (c.si === 'songes') { objets.poussiere_songe = 25 * (rang + 1); if (tresor) objets.cristal_reve = tresor; }
  else if (c.si === 'ateliers' || c.si === 'boutique') { objets.sou = 60 * (rang + 1); if (tresor) objets.etincelle = 4 * tresor; }
  else if (tresor) objets.fragment_runique = 3 * tresor;
  return { objets, gloire: 5 + rang };
}

/** Succès épinglés dans le HUD, au plus. */
export const SUCCES_EPINGLES_MAX = 3;
/** Le nom d'un royaume, pour les séries encore cachées. */
export const nomRoyaume = (id: RoyaumeId) => ROYAUMES.find((r) => r.id === id)?.nom ?? id;
