import type { MetierId, ModeleQuete, QuetePrincipale } from './types.ts';

// ─── Métiers : chaque action remplit une jauge de métier ───────────────
export const METIERS: Record<MetierId, { nom: string; icone: number; verbe: string }> = {
  cueillette: { nom: 'Cueillette', icone: 189, verbe: 'cueillir' },
  bucheronnage: { nom: 'Bûcheronnage', icone: 70, verbe: 'couper' },
  minage: { nom: 'Minage', icone: 69, verbe: 'miner' },
  peche: { nom: 'Pêche', icone: 256, verbe: 'pêcher' },
  artisanat: { nom: 'Artisanat', icone: 68, verbe: 'fabriquer' },
  arcanes: { nom: 'Arcanes', icone: 71, verbe: 'enchanter' },
};

export const NIVEAU_MAX = 50;
/** Expérience nécessaire pour passer du niveau n au niveau n + 1. */
export const xpPourNiveau = (n: number) => Math.floor(12 * Math.pow(n, 1.55));

// ─── Quêtes journalières ────────────────────────────────────────────────
// Trois par jour, tirées avec une graine = la date : la même journée donne les mêmes quêtes.
// Le jeu ne propose que des quêtes faisables avec ce que tu as déjà débloqué.
export const MODELES_JOURNALIERS: ModeleQuete[] = [
  { type: 'recolter', ressource: 'bois_chene', base: 12 },
  { type: 'recolter', ressource: 'pierre', base: 10 },
  { type: 'recolter', ressource: 'fibre', base: 12 },
  { type: 'recolter', ressource: 'pollen', base: 6 },
  { type: 'recolter', ressource: 'fraise', base: 8 },
  { type: 'recolter', ressource: 'pomme', base: 5 },
  { type: 'recolter', ressource: 'bois_cerisier', base: 10 },
  { type: 'recolter', ressource: 'petale', base: 12 },
  { type: 'recolter', ressource: 'miel', base: 4 },
  { type: 'recolter', ressource: 'champignon_rose', base: 6 },
  { type: 'fabriquer', recette: 'planche', base: 5 },
  { type: 'fabriquer', recette: 'corde', base: 4 },
  { type: 'fabriquer', recette: 'pierre_taillee', base: 4 },
  { type: 'fabriquer', recette: 'bougie', base: 3 },
  { type: 'fabriquer', recette: 'tisane_aube', base: 2 },
  { type: 'fabriquer', recette: 'teinture_rose', base: 2 },
  { type: 'fabriquer', recette: 'papier', base: 4 },
  { type: 'apaiser', base: 3 },
  { type: 'contribuer', base: 10 },
  { type: 'xp', metier: 'cueillette', base: 60 },
  { type: 'xp', metier: 'bucheronnage', base: 60 },
  { type: 'xp', metier: 'minage', base: 50 },
  { type: 'xp', metier: 'artisanat', base: 40 },
  { type: 'visiter', royaume: 'cerisiers' },
  { type: 'songe', base: 60 },
];

export const RECOMPENSE_QUETE = { eclat: 3 };
export const RECOMPENSE_TOUTES = { eclat: 5 }; // bonus quand les trois quêtes du jour sont faites

/** Paliers de la série « Flamme du Foyer » (jours consécutifs avec au moins une quête du jour terminée). */
export const PALIERS_SERIE: { jours: number; recompense: Record<string, number> }[] = [
  { jours: 3, recompense: { eclat: 5 } },
  { jours: 7, recompense: { eclat: 12, fragment_runique: 2 } },
  { jours: 14, recompense: { eclat: 20, fragment_runique: 3 } },
  { jours: 30, recompense: { eclat: 50, fragment_runique: 5 } },
];

// ─── Quête principale : le fil rouge raconté par Mira, l'esprit du Foyer ──
export const QUETES_PRINCIPALES: QuetePrincipale[] = [
  {
    id: 'premiers_pas', titre: 'Premiers pas',
    texte: 'Te voilà enfin, Allumeur. Je suis Mira, l’esprit du Foyer. La Lueur s’est éteinte un soir, sans un bruit, et personne n’a jamais su pourquoi. Depuis, le Bourg tombe en ruines… Commence par ramasser un peu de bois et de pierre : approche-toi d’un arbre ou d’un rocher et appuie sur E.',
    objectif: 'Récolter 3 bois de chêne et 3 pierres',
    condition: { type: 'posseder', objets: { bois_chene: 3, pierre: 3 } }, recompense: { eclat: 2 },
  },
  {
    id: 'deblayer', titre: 'Déblayer le Foyer',
    texte: 'Le Foyer, juste là, était le cœur du Bourg. Approche-toi de ses ruines et dépose-y 6 pierres et 6 bois pour le déblayer.',
    objectif: 'Terminer l’étape 1 du Foyer',
    condition: { type: 'chantier', chantier: 'foyer', etape: 1 }, recompense: { eclat: 3 },
  },
  {
    id: 'etabli', titre: 'L’établi',
    texte: 'L’établi est libre ! Ouvre ton carnet d’artisan (touche C) et fabrique deux planches.',
    objectif: 'Fabriquer 2 planches',
    condition: { type: 'fabrique', recette: 'planche', n: 2 }, recompense: { eclat: 2 },
  },
  {
    id: 'outils', titre: 'Des outils de pierre',
    texte: 'Les jeunes arbres et les décombres se ramassent à mains nues, mais les vieux chênes et les gros rochers résistent. À l’établi (touche C), fabrique une hache et une pioche de pierre. Plus tard, la Forge les changera en cuivre, puis en fer : chaque outil ouvre de nouveaux gisements, et frappe plus vite sur les anciens.',
    objectif: 'Avoir une hache et une pioche de pierre',
    condition: { type: 'posseder', objets: { hache_pierre: 1, pioche_pierre: 1 } }, recompense: { eclat: 3 },
  },
  {
    id: 'verger', titre: 'Le Verger oublié',
    texte: 'Quelque part dans le Bourg, un vieux verger dort derrière une clôture. Les ronces ont avalé son entrée. Fabrique une faucille de pierre à l’établi, trouve le verger et dégage le passage : on dit qu’un coffre y attend depuis l’extinction.',
    objectif: 'Ouvrir le Verger oublié',
    condition: { type: 'passage', passage: 'verger' }, recompense: { eclat: 3 },
  },
  {
    id: 'atre', titre: 'Rallumer l’âtre',
    texte: 'Avec des planches, des cordes et de la pierre taillée, on peut rallumer l’âtre. Il paraît qu’un portail dort sous la place…',
    objectif: 'Terminer l’étape 2 du Foyer',
    condition: { type: 'chantier', chantier: 'foyer', etape: 2 }, recompense: { eclat: 5 },
  },
  {
    id: 'meubles', titre: 'Un peu de douceur',
    texte: 'Le Bourg retrouve ses murs, mais il lui manque une âme. Fabrique un meuble à l’établi, ouvre ton sac et choisis « Poser dans le Bourg ». Un tabouret suffit pour commencer !',
    objectif: 'Poser un meuble dans le Bourg',
    condition: { type: 'meuble', n: 1 }, recompense: { eclat: 3 },
  },
  {
    id: 'maison', titre: 'Un toit pour toi',
    texte: 'Au sud de la place, une maison effondrée t’attend depuis longtemps. Relève-la : ce sera chez toi, à décorer comme tu veux. Plus elle est douillette, plus tu te sentiras bien.',
    objectif: 'Construire ta cabane',
    condition: { type: 'maison', niveau: 1 }, recompense: { eclat: 5 },
  },
  {
    id: 'etang', titre: 'L’étang envasé',
    texte: 'À l’ouest du Bourg, Papy Nénuphar, une vieille grenouille, regarde son étang plein de vase. Cure-le avec des fibres, des pierres et du chêne : il te montrera comment pêcher dans l’eau profonde.',
    objectif: 'Curer l’étang du Bourg',
    condition: { type: 'chantier', chantier: 'etang', etape: 1 }, recompense: { eclat: 4, corde: 2 },
  },
  {
    id: 'cerisiers', titre: 'Le Bois des Cerisiers',
    texte: 'Le portail s’est réveillé ! Marche dans le cercle de lumière au sud de la place pour rejoindre le Bois des Cerisiers.',
    objectif: 'Visiter le Bois des Cerisiers',
    condition: { type: 'visiter', royaume: 'cerisiers' }, recompense: { eclat: 2 },
  },
  {
    id: 'grenouilles', titre: 'Le chant des grenouilles',
    texte: 'Les créatures des royaumes sont inquiètes depuis l’extinction. Approche-toi d’une grenouille et appuie sur E pour l’apaiser avec ton souffle. Elle t’offrira de l’essence florale.',
    objectif: 'Apaiser 2 créatures',
    condition: { type: 'apaise', n: 2 }, recompense: { tisane_florale: 1 },
  },
  {
    id: 'herboristerie', titre: 'Le jardin des simples',
    texte: 'Avec le bois et les pétales des cerisiers, on peut relever l’Herboristerie, à l’est de la place.',
    objectif: 'Terminer l’étape 1 de l’Herboristerie',
    condition: { type: 'chantier', chantier: 'herboristerie', etape: 1 }, recompense: { eclat: 5 },
  },
  {
    id: 'scierie', titre: 'La roue de la Scierie',
    texte: 'La Scierie, à l’ouest, nous donnerait du papier. Il faudra du bois, de la pierre taillée et des cordes.',
    objectif: 'Terminer l’étape 1 de la Scierie',
    condition: { type: 'chantier', chantier: 'scierie', etape: 1 }, recompense: { eclat: 5 },
  },
  {
    id: 'echoppe', titre: 'La boutique de Noisette',
    texte: 'Noisette, l’écureuil du comptoir, a tout gardé : graines, outils, bibelots. Relève son comptoir près du port ! Elle t’achètera tes surplus et te vendra ce qui te manque.',
    objectif: 'Relever le comptoir de l’Échoppe',
    condition: { type: 'chantier', chantier: 'echoppe', etape: 1 }, recompense: { eclat: 8 },
  },
  {
    id: 'pierre_songes', titre: 'La Pierre des songes',
    texte: 'La nuit, j’entends le Bourg rêver… et ses rêves ont peur, comme si quelque chose les guettait au bord du sommeil. À l’Autel des portails, taille une Pierre des songes avec de la pierre taillée, un fragment runique et un peu d’essence florale, puis pose-la sur la place.',
    objectif: 'Poser la Pierre des songes dans le Bourg',
    condition: { type: 'meuble', meuble: 'pierre_songes', n: 1 }, recompense: { eclat: 3 },
  },
  {
    id: 'premier_songe', titre: 'Le premier songe',
    texte: 'Touche la Pierre et endors-toi. Dans les Songes, tes sorts partent tout seuls : déplace-toi, ramasse les fragments de lumière et tiens bon. Tu ne risques rien : au pire, tu te réveilles avec ce que tu as gagné. Et regarde bien les Ombres : elles boivent les rêves… Peut-être savent-elles où est partie la Lueur.',
    objectif: 'Terminer un songe',
    condition: { type: 'songe', n: 1 }, recompense: { poussiere_songe: 10 },
  },
  {
    id: 'runiste', titre: 'La runiste d’Outre-mer',
    texte: 'Une voyageuse est arrivée par le vieux chemin du sud, un sac plein de pierres gravées. Elle dit que les Songes sont remplis de runes, et que ton bâton pourrait en porter. Elle s’appelle Ysolde : va la voir près de la place.',
    objectif: 'Aider Ysolde à tailler ses premières pierres vierges',
    condition: { type: 'secondaire', quete: 'ysolde_rune' }, recompense: { eclat: 4, fragment_runique: 1 },
  },
  {
    id: 'bibliotheque', titre: 'Les rayonnages',
    texte: 'Les fragments runiques se cachent dans les décombres et les vieilles souches. Rapporte-en trois, avec des bougies, pour rouvrir la Bibliothèque.',
    objectif: 'Terminer l’étape 1 de la Bibliothèque',
    condition: { type: 'chantier', chantier: 'bibliotheque', etape: 1 }, recompense: { eclat: 5 },
  },
  {
    id: 'dormeur', titre: 'Le dormeur des rayonnages',
    texte: 'Allumeur ! Entre les rayonnages, quelqu’un dormait depuis la longue nuit… un humain, le premier que je revois. C’est Anselme, le gardien du Grand Phare. Il vient de se réveiller, tout engourdi. Va le voir devant sa maison, près de la Bibliothèque.',
    objectif: 'Réveiller Anselme avec une tisane d’aube',
    condition: { type: 'secondaire', quete: 'anselme_reveil' }, recompense: { eclat: 5 },
  },
  {
    id: 'cle_brumes', titre: 'Vers les Brumes',
    texte: 'Trois essences florales, deux bougies et un fragment runique : à l’Autel des portails, tu pourras forger la Clé des Brumes.',
    objectif: 'Fabriquer la Clé des Brumes',
    condition: { type: 'posseder', objets: { cle_brumes: 1 } }, recompense: { eclat: 5 },
  },
  {
    id: 'brumes', titre: 'La Forêt des Brumes',
    texte: 'La clé est prête ! Le portail juste à droite de celui des Cerisiers mène à la Forêt des Brumes. Là-bas, c’est l’automne pour toujours.',
    objectif: 'Visiter la Forêt des Brumes',
    condition: { type: 'visiter', royaume: 'brumes' }, recompense: { eclat: 3 },
  },
  {
    id: 'esprits', titre: 'Les esprits égarés',
    texte: 'Dans la brume flottent des esprits qui ont oublié leur nom. Ils n’ont rien de méchant, juste un peu de chagrin. Apaise-en trois avec ton souffle : ils te laisseront de l’essence spectrale.',
    objectif: 'Apaiser 3 esprits égarés',
    condition: { type: 'apaise', n: 3, creature: 'esprit_brumes' }, recompense: { tisane_florale: 1 },
  },
  {
    id: 'soie', titre: 'Le fil des Brumes',
    texte: 'Les toiles et les cocons des Brumes donnent une soie très solide. Rapporte-en six : l’Atelier de tissage, à l’ouest de la place, n’attend qu’elle.',
    objectif: 'Avoir 6 soies d’araignée',
    condition: { type: 'posseder', objets: { soie: 6 } }, recompense: { eclat: 3 },
  },
  {
    id: 'tissage', titre: 'Le métier à tisser',
    texte: 'Des planches, des cordes et ta soie : le vieux métier à tisser peut reprendre du service.',
    objectif: 'Terminer l’étape 1 de l’Atelier de tissage',
    condition: { type: 'chantier', chantier: 'tissage', etape: 1 }, recompense: { eclat: 5 },
  },
  {
    id: 'encre', titre: 'L’encre violette',
    texte: 'Les champignons brumeux, pressés avec une feuille d’ambre, donnent une encre violette. Prépares-en deux à l’Herboristerie : la Bibliothèque en aura besoin.',
    objectif: 'Fabriquer 2 encres',
    condition: { type: 'fabrique', recette: 'encre', n: 2 }, recompense: { eclat: 3 },
  },
  {
    id: 'grimoires', titre: 'Les grimoires',
    texte: 'Avec du papier, de l’encre et un peu d’essence spectrale, les grimoires de la Bibliothèque peuvent être réécrits. Les reliques se laisseront trouver plus facilement.',
    objectif: 'Terminer l’étape 2 de la Bibliothèque',
    condition: { type: 'chantier', chantier: 'bibliotheque', etape: 2 }, recompense: { eclat: 8 },
  },
  {
    id: 'cle_mines', titre: 'Vers les Mines',
    texte: 'Quatre bois spectraux, trois torches, trois essences spectrales et deux fragments runiques : la Clé des Mines s’assemble à l’Autel. Les Mines dorment encore un peu… mais la clé, elle, peut déjà t’attendre.',
    objectif: 'Fabriquer la Clé des Mines',
    condition: { type: 'posseder', objets: { cle_mines: 1 } }, recompense: { eclat: 5 },
  },
  {
    id: 'mines', titre: 'Les Mines Profondes',
    texte: 'Le portail des Mines s’ouvre sur des galeries qu’on voit de côté, comme une coupe dans la montagne. Là-bas : flèches ou Q/D pour courir, Espace pour sauter, haut et bas pour grimper aux échelles, E pour creuser. La mine change à chaque descente : les lanternes suivent la galerie principale, les boyaux sombres cachent les plus belles poches, et tout au fond un monte-charge te ramène au Bourg.',
    objectif: 'Visiter les Mines Profondes',
    condition: { type: 'visiter', royaume: 'mines' }, recompense: { eclat: 3 },
  },
  {
    id: 'chauves_souris', titre: 'Les veilleuses des galeries',
    texte: 'Des chauves-souris turquoise tournent dans les galeries depuis que les lanternes faiblissent. Apaise-en trois : leur essence tellurique garde la mémoire de la pierre.',
    objectif: 'Apaiser 3 chauves-souris des galeries',
    condition: { type: 'apaise', n: 3, creature: 'chauve_souris' }, recompense: { tisane_florale: 1 },
  },
  {
    id: 'charbon_cuivre', titre: 'Du charbon et du cuivre',
    texte: 'La Forge du Bourg est froide depuis l’extinction. Pour rallumer son foyer, il faut dix morceaux de charbon et six de minerai de cuivre. Ta pioche de pierre suffit pour ces filons tendres.',
    objectif: 'Avoir 10 charbons et 6 minerais de cuivre',
    condition: { type: 'posseder', objets: { charbon: 10, minerai_cuivre: 6 } }, recompense: { eclat: 4 },
  },
  {
    id: 'forge', titre: 'Le foyer de forge',
    texte: 'Avec de la pierre taillée, quelques planches, ton charbon et ton cuivre, la Forge peut reprendre vie, à l’est de la place.',
    objectif: 'Terminer l’étape 1 de la Forge',
    condition: { type: 'chantier', chantier: 'forge', etape: 1 }, recompense: { eclat: 6 },
  },
  {
    id: 'lingots', titre: 'Premiers lingots',
    texte: 'La Forge fond le minerai avec un peu de charbon, et si tu en manques, elle en fait avec du bois. Coule deux lingots de cuivre : ta pioche en aura besoin pour devenir plus dure.',
    objectif: 'Fabriquer 2 lingots de cuivre',
    condition: { type: 'fabrique', recette: 'lingot_cuivre', n: 2 }, recompense: { eclat: 4 },
  },
  {
    id: 'pioche_cuivre', titre: 'Une pioche de cuivre',
    texte: 'Le fer ne cède pas à la pierre. À la Forge, renforce ta pioche de pierre avec trois lingots de cuivre et une planche : elle deviendra une pioche de cuivre.',
    objectif: 'Avoir une pioche de cuivre',
    condition: { type: 'posseder', objets: { pioche_cuivre: 1 } }, recompense: { eclat: 4 },
  },
  {
    id: 'fer', titre: 'Le fer des profondeurs',
    texte: 'Avec ta nouvelle pioche, la porte au bas des Galeries hautes s’ouvrira : en dessous, les Veines rouillées regorgent de fer. Rapporte six minerais de fer, la Forge en fera des lingots.',
    objectif: 'Avoir 6 minerais de fer',
    condition: { type: 'posseder', objets: { minerai_fer: 6 } }, recompense: { eclat: 4 },
  },
  {
    id: 'lampe', titre: 'Une lampe pour les profondeurs',
    texte: 'Au bas des Veines rouillées, une porte ouvre sur les Grottes d’encre : un noir si complet qu’on n’y descend pas à tâtons. À la Forge, fabrique une lampe de mineur avec un lingot de fer, deux bougies et une corde. L’or, les géodes et le quartz t’attendent en bas.',
    objectif: 'Avoir une lampe de mineur',
    condition: { type: 'posseder', objets: { lampe_mineur: 1 } }, recompense: { eclat: 4 },
  },
  {
    id: 'cle_givre', titre: 'Vers la Toundra',
    texte: 'Trois essences telluriques, deux lingots de fer et deux fragments runiques : la Clé de Givre s’assemble à l’Autel. Elle ouvre le portail bleu du cercle, celui où le vent sent la neige.',
    objectif: 'Fabriquer la Clé de Givre',
    condition: { type: 'posseder', objets: { cle_givre: 1 } }, recompense: { eclat: 5 },
  },
  {
    id: 'toundra', titre: 'La Toundra Givrée',
    texte: 'Derrière le portail bleu, une toundra où la neige tombe vers le ciel. Les braseros de ses gardiens sont tous éteints depuis la longue nuit. Va voir de tes propres yeux, et salue Flocon s’il est encore là.',
    objectif: 'Entrer dans la Toundra Givrée',
    condition: { type: 'visiter', royaume: 'givre' }, recompense: { eclat: 4 },
  },
  {
    id: 'braseros', titre: 'Rallumer les braseros',
    texte: 'Cinq braseros veillaient sur la Toundra. Deux charbons et deux bûches de pin suffisent à en ranimer un. Rallumes-en trois : leur chaleur réveillera la mémoire du givre.',
    objectif: 'Rallumer 3 braseros',
    condition: { type: 'braseros', n: 3 }, recompense: { eclat: 5, essence_givre: 1 },
  },
  {
    id: 'cle_rivage', titre: 'Vers le Rivage',
    texte: 'Trois essences de givre, deux cristaux, quatre glaces pures et trois fragments runiques : la Clé du Rivage se forge à l’Autel. Au-delà, la marée cache un port plus ancien que le Bourg.',
    objectif: 'Fabriquer la Clé du Rivage',
    condition: { type: 'posseder', objets: { cle_rivage: 1 } }, recompense: { eclat: 5 },
  },
  {
    id: 'rivage', titre: 'Le Rivage Englouti',
    texte: 'Du sable blond, des palmiers… et une mer qui respire : toutes les quelques minutes, la marée se retire et découvre l’estran. Va voir ce qu’elle laisse derrière elle.',
    objectif: 'Entrer dans le Rivage Englouti',
    condition: { type: 'visiter', royaume: 'rivage' }, recompense: { eclat: 4 },
  },
  {
    id: 'coque', titre: 'Ce que la marée découvre',
    texte: 'Le Lumen, le dernier navire du port, s’est échoué sur le Rivage. Une hache de fer viendra à bout de son bois noyé : sa cale a peut-être gardé quelque chose.',
    objectif: 'Ouvrir la Coque du Lumen',
    condition: { type: 'passage', passage: 'coque' }, recompense: { eclat: 6 },
  },
  {
    id: 'port', titre: 'Le Port renaît',
    texte: 'Le Capitaine Bigorneau rêve de revoir des voiles au Bourg. Sur la côte sud, les pilotis du vieux port attendent : bâtis-y le ponton.',
    objectif: 'Restaurer le ponton du Port',
    condition: { type: 'chantier', chantier: 'port', etape: 1 }, recompense: { eclat: 6 },
  },
  {
    id: 'cle_astrale', titre: 'Vers la Plaine Astrale',
    texte: 'L’Observatoire restauré sait lire le ciel : trois essences marines, deux perles, un lingot d’or et un parchemin runique y donnent la Clé Astrale. La Plaine dort encore… mais la clé peut déjà t’attendre.',
    objectif: 'Fabriquer la Clé Astrale',
    condition: { type: 'posseder', objets: { cle_astrale: 1 } }, recompense: { eclat: 6 },
  },
  {
    id: 'plaine', titre: 'La Plaine Astrale',
    texte: 'Derrière le dernier portail, une plaine sous un ciel si proche qu’on entend les étoiles grésiller. Il paraît qu’elles tombent, parfois, et qu’on peut les ramasser encore tièdes. Va voir !',
    objectif: 'Entrer dans la Plaine Astrale',
    condition: { type: 'visiter', royaume: 'astral' }, recompense: { eclat: 6 },
  },
  {
    id: 'pierres', titre: 'Les pierres-étoiles',
    texte: 'Cinq pierres dressées veillent sur la Plaine. Autrefois, elles dessinaient une constellation dans le ciel. Deux quartz stellaires et deux spores lumineuses en rallument une : rallumes-en trois.',
    objectif: 'Rallumer 3 pierres-étoiles',
    condition: { type: 'pierres', n: 3 }, recompense: { eclat: 6, essence_astrale: 1 },
  },
  {
    id: 'feux_follets', titre: 'Les feux follets',
    texte: 'Les feux follets de la Plaine ont perdu leur chemin depuis que la Lueur s’est éteinte. Apaise-en trois : leur essence astrale est la dernière qui manque au cœur du Grand Phare.',
    objectif: 'Apaiser 3 feux follets',
    condition: { type: 'apaise', n: 3, creature: 'feu_follet' }, recompense: { eclat: 6 },
  },
  {
    id: 'phare_fondations', titre: 'Les fondations de lumière',
    texte: 'Au nord du Bourg, le Grand Phare n’est plus qu’un tas de pierres. Trente pierres taillées, dix mortiers, huit poutres et vingt éclats le remettront debout.',
    objectif: 'Bâtir les fondations du Grand Phare',
    condition: { type: 'chantier', chantier: 'phare', etape: 1 }, recompense: { eclat: 10 },
  },
  {
    id: 'phare_coeur', titre: 'Le cœur du phare',
    texte: 'Le phare se dresse, mais son cœur est froid. Il lui faut dix essences de chaque royaume : florale, spectrale, tellurique, de givre, marine et astrale. Tout ce que tu as apaisé en chemin.',
    objectif: 'Rendre son cœur au Grand Phare',
    condition: { type: 'chantier', chantier: 'phare', etape: 2 }, recompense: { eclat: 15 },
  },
  {
    id: 'lueur', titre: 'Rallumer la Lueur',
    texte: 'Le cœur bat. Il ne reste qu’à allumer la flamme : six vitraux, six lanternes, six gemmes taillées et cinquante éclats. Anselme est monté avec toi jusqu’au pied des marches. Après ça… la Lueur brillera de nouveau.',
    objectif: 'Rallumer la Lueur au sommet du phare',
    condition: { type: 'chantier', chantier: 'phare', etape: 3 }, recompense: { eclat: 30 },
  },
  {
    id: 'voiles', titre: 'Des voiles à l’horizon',
    texte: 'Regarde la mer ! Une voile, puis deux… Le phare a guidé un bateau à travers la nuit, la coque abîmée. Une des voyageuses, Élise, s’est installée dans une petite maison du Bourg : suis la petite flèche dorée au bord de l’écran, elle mène jusqu’à elle. Le Bourg n’avait pas vu d’humains depuis si longtemps.',
    objectif: 'Aider Élise à réparer son bateau',
    condition: { type: 'secondaire', quete: 'elise_arrivee' }, recompense: { eclat: 10 },
  },
  {
    id: 'terres_nouvelles', titre: 'Des terres nouvelles',
    texte: 'La Lueur a agrandi toutes les îles. Au fond des Mines, des veines de lueur ont jailli à chaque étage : il faut une pioche d’or sertie pour en tirer un cristal. Va voir !',
    objectif: 'Trouver un cristal de lueur',
    condition: { type: 'posseder', objets: { cristal_lueur: 1 } }, recompense: { eclat: 10 },
  },
  {
    id: 'outils_lueur', titre: 'Les outils de lueur',
    texte: 'Deux cristaux de lueur et un lingot d’or font un lingot de lueur à la Forge. Avec trois lingots, ta pioche d’or sertie devient une pioche de lueur : glace éternelle, grands météores… plus rien ne lui résiste.',
    objectif: 'Forger la pioche de lueur',
    condition: { type: 'posseder', objets: { pioche_lueur: 1 } }, recompense: { eclat: 12 },
  },
  {
    id: 'moulin_automates', titre: 'Le Moulin des automates',
    texte: 'Tu as vu le vieux moulin, à l’ouest du Bourg ? Avant la longue nuit, ses automates coupaient le bois et cassaient la pierre pour tout le monde. Des engrenages, des planches, deux lingots de lueur… et ils repartiront.',
    objectif: 'Remettre en marche le Moulin des automates',
    condition: { type: 'chantier', chantier: 'moulin', etape: 1 }, recompense: { eclat: 15 },
  },
  {
    id: 'couronne', titre: 'La couronne du phare',
    texte: 'Le phare brille, mais il n’a pas encore sa couronne. Lingots de lueur, planches dorées, verre éternel et tissu de lune : tout ce que les nouvelles terres savent donner.',
    objectif: 'Poser la couronne dorée du Grand Phare',
    condition: { type: 'chantier', chantier: 'phare', etape: 4 }, recompense: { eclat: 20 },
  },
  {
    id: 'lueur_eternelle', titre: 'La Lueur éternelle',
    texte: 'Un cœur d’aube, une lanterne marine, un sextant d’étoile… puis vingt cristaux de lueur. Quand la couronne sera finie, plus aucun vent ne pourra éteindre la Lueur. Mais Anselme, lui, regarde toujours vers la Pierre des songes…',
    objectif: 'Achever la couronne du Grand Phare',
    condition: { type: 'chantier', chantier: 'phare', etape: 6 }, recompense: { eclat: 50 },
  },
  {
    id: 'chaine_atelier', titre: 'La chaîne d’atelier',
    texte: 'Les automates ramassent, mais ils pourraient aussi façonner : une scie, une charbonnière, un tailleur, un cordier. Ton stock de planches et de pierres taillées montera tout seul pendant que tu explores.',
    objectif: 'Monter la chaîne d’atelier du moulin',
    condition: { type: 'chantier', chantier: 'moulin', etape: 3 }, recompense: { eclat: 25 },
  },
  {
    id: 'grande_halle', titre: 'La Grande Halle',
    texte: 'Le moulin produit plus qu’on ne peut ranger ! À l’est du Bourg, il y a la place pour une halle immense. Des centaines de planches et de pierres… c’est justement ce que tes automates savent faire.',
    objectif: 'Monter la charpente de la Grande Halle',
    condition: { type: 'chantier', chantier: 'halle', etape: 2 }, recompense: { eclat: 25 },
  },
  {
    id: 'bourg_lumiere', titre: 'Un Bourg de lumière',
    texte: 'Avec les matières des terres nouvelles, on peut faire des meubles qui brillent la nuit. Commence par un lampadaire de lueur, sur la place. Plus le Bourg a de charme, plus les automates sont gais… et rapides.',
    objectif: 'Poser un lampadaire de lueur dans le Bourg',
    condition: { type: 'meuble', meuble: 'lampadaire_lueur', n: 1 }, recompense: { eclat: 15 },
  },
  {
    id: 'la_fete', titre: 'La fête de la Lueur',
    texte: 'Tout le Bourg en parle : il faut une fête ! Un chapiteau, des kilomètres de corde, de la toile et des guirlandes. Après ça, il y aura une fête chaque jour sous le chapiteau.',
    objectif: 'Accrocher les guirlandes du Chapiteau des fêtes',
    condition: { type: 'chantier', chantier: 'chapiteau', etape: 3 }, recompense: { eclat: 40 },
  },
  {
    id: 'veille_gardien', titre: 'Le gardien ne dort pas',
    texte: 'Tout le monde a dansé sous le chapiteau… sauf Anselme. Il dit que la Lueur est revenue, mais que quelque chose boit encore nos rêves, tout au fond des Songes. Il a gardé la dernière page de son journal pour ce moment-là. Va l’écouter.',
    objectif: 'Rendre ses pages à Anselme et poser une pierre de l’insomnie',
    condition: { type: 'secondaire', quete: 'anselme_puits' }, recompense: { eclat: 20 },
  },
  {
    id: 'derniere_nuit', titre: 'La dernière nuit',
    texte: 'Le Puits de l’insomnie s’ouvre sous la pierre noire. L’Insomnie y boit les rêves de tout l’archipel : elle se cache derrière une armure épaisse et un bouclier qui se moque des petits coups. Prépare ton bâton runique comme jamais. Je t’attendrai au Foyer, avec une lanterne allumée.',
    objectif: 'Vaincre l’Insomnie au fond du Puits',
    condition: { type: 'victoire', songe: 'insomnie' }, recompense: { eclat: 50, poussiere_songe: 100 },
  },
  {
    id: 'aube', titre: 'L’aube du gardien',
    texte: 'Tu l’as fait, Allumeur. Cette nuit, tout l’archipel rêve : je les entends, même les grenouilles. Va voir Anselme. Après mille nuits blanches, il a bien mérité de dormir.',
    objectif: 'Aider Anselme à trouver le sommeil',
    condition: { type: 'secondaire', quete: 'anselme_sommeil' }, recompense: { eclat: 40, fragment_runique: 3 },
  },
];

// ─── Le fil de Port-Fanal (v1.6) : une seconde histoire, à côté de la principale ──
// Elle s'ouvre dès que les voiles d'Élise sont arrivées (quête « voiles ») : pas besoin d'avoir fini l'histoire
// du Bourg pour rebâtir le Port, renflouer le Lumen et rallumer la ville. Le HUD la montre sous la quête principale.
export const DEBUT_FIL_VILLE = 'voiles';
export const QUETES_VILLE: QuetePrincipale[] = [
  {
    id: 'cale_radoub', titre: 'Le Lumen',
    texte: 'Le Capitaine Bigorneau a remonté le sentier jusqu’au Foyer, casquette à la main. Sur le sable du Rivage dort le Lumen, la vieille navette qui reliait le Bourg à Port-Fanal avant la longue nuit. Sa quille est saine, jure-t-il. Avec une cale de radoub au Port, on pourrait le remorquer à la grande marée… et le réparer.',
    objectif: 'Bâtir la cale de radoub (chantier du Port, étape 3)',
    condition: { type: 'chantier', chantier: 'port', etape: 3 }, recompense: { eclat: 20 },
  },
  {
    id: 'lumen', titre: 'Le Lumen renfloué',
    texte: 'L’épave est sur la cale, au bout de la jetée du Port ! Il lui faut des planches, de la toile pour la voile, du baume pour calfater et des lanternes pour la nuit. Une fois à flot, le Lumen fera la navette aussi souvent que tu voudras : un aller, un retour, et encore un aller.',
    objectif: 'Renflouer le Lumen (chantier du Port, étape 4)',
    condition: { type: 'chantier', chantier: 'port', etape: 4 }, recompense: { eclat: 25 },
  },
  {
    id: 'port_fanal', titre: 'Cap sur Port-Fanal',
    texte: 'Le Lumen t’attend au bout de la jetée, sous le Port. De l’autre côté de la mer, il y a Port-Fanal, la ville d’où venait la famille d’Élise : des rues pavées, des usines, des réverbères éteints depuis la longue nuit. Va voir. Et reviens quand tu veux : le Lumen ne s’échouera plus.',
    objectif: 'Embarquer sur le Lumen, au bout de la jetée du Port',
    condition: { type: 'visiter', royaume: 'ville' }, recompense: { eclat: 10, sou: 50 },
  },
  {
    id: 'base_quai', titre: 'Une base sur le quai',
    texte: 'Port-Fanal ! Des rues droites, des immeubles, et personne… à part les tanukis sur les toits. Sur le quai, à gauche de la jetée, un grand entrepôt de briques attend qu’on le déblaie : ce sera ta base ici. De la ferraille de la Casse, des planches et des pierres taillées du Bourg, et sa Fonderie se rallumera.',
    objectif: 'Déblayer l’Entrepôt du quai',
    condition: { type: 'chantier', chantier: 'entrepot', etape: 1 }, recompense: { eclat: 15, sou: 100 },
  },
  {
    id: 'atelier_meca', titre: 'L’atelier mécanique',
    texte: 'La Fonderie cuit l’argile des berges en briques, le calcaire des quais en chaux, et la ferraille en acier (avec un peu de charbon). Avec ça, l’Entrepôt peut accueillir un atelier mécanique : engrenages, câbles, moteurs… et toutes les pièces des Ateliers de la ville.',
    objectif: 'Monter l’atelier mécanique de l’Entrepôt',
    condition: { type: 'chantier', chantier: 'entrepot', etape: 2 }, recompense: { eclat: 20, sou: 150 },
  },
  {
    id: 'ateliers_rouverts', titre: 'Le quartier des Ateliers',
    texte: 'Margot, la mécanicienne de la maison bleue, n’en dort plus : derrière la grille du quartier des Ateliers, à l’est, des filons attendent des foreuses depuis la longue nuit. Rouvre le Bureau des Ateliers, et elle t’offrira de quoi monter ta première chaîne.',
    objectif: 'Rouvrir le Bureau des Ateliers',
    condition: { type: 'chantier', chantier: 'ateliers', etape: 1 }, recompense: { eclat: 25, sou: 200 },
  },
  {
    id: 'premiere_chaine', titre: 'Une première chaîne',
    texte: 'Une foreuse sur la glaisière, des tapis jusqu’au four, un tapis du four jusqu’à une caisse de quai… et laisse faire. Devant le Bureau, E ouvre le plan des Ateliers : choisis une pièce, tourne-la, pose-la. Tout tourne même quand tu es au Bourg.',
    objectif: 'Faire arriver 20 briques dans une caisse des Ateliers',
    condition: { type: 'usine', ressource: 'brique', n: 20 }, recompense: { eclat: 20, tapis_roulant: 6 },
  },
  {
    id: 'boutique_ouverte', titre: 'La boutique de la Grand-Place',
    texte: 'Sur la Grand-Place, la vieille boutique a gardé sa vitrine. Hortense, qui la tenait autrefois, rêve de la voir rouverte. Tout ce que tu fabriques ou trouves pourra s’y vendre contre des sous, et les sous font tourner la ville.',
    objectif: 'Rouvrir la vitrine de la Boutique',
    condition: { type: 'chantier', chantier: 'boutique', etape: 1 }, recompense: { eclat: 20, sou: 100 },
  },
  {
    id: 'premieres_ventes', titre: 'Le sens du commerce',
    texte: 'Range tes colis dans la réserve comme dans un sac bien fait : ce qui se touche se met en valeur. Garnis les étals, fixe tes prix, puis ouvre la porte. Et regarde bien les clients : ravis, tu vends trop bas ; fâchés, trop haut.',
    objectif: 'Vendre 10 colis à la Boutique',
    condition: { type: 'ventes', n: 10 }, recompense: { eclat: 20, sou: 150 },
  },
  {
    id: 'marche_couvert', titre: 'Le Marché couvert',
    texte: 'Les marchands n’attendent qu’un toit pour revenir. Une charpente de fer sur le Marché couvert, et le Bazar rouvrira : charbon, sable, minerais et curiosités, contre des sous. Et ses clients passeront par ta Boutique.',
    objectif: 'Monter la charpente du Marché couvert',
    condition: { type: 'chantier', chantier: 'marche', etape: 1 }, recompense: { eclat: 25, sou: 200 },
  },
  {
    id: 'ville_rallumee', titre: 'Rallumer Port-Fanal',
    texte: 'Il reste la Centrale, au nord-est. Des turbines, des kilomètres de câbles, des centaines d’ampoules : tout ce que tes Ateliers savent faire. Quand elle tournera, les réverbères de Port-Fanal se rallumeront, et la Lueur aura traversé la mer.',
    objectif: 'Rallumer Port-Fanal (la Centrale, étape 3)',
    condition: { type: 'chantier', chantier: 'centrale', etape: 3 }, recompense: { eclat: 80, fragment_runique: 3, sou: 1000 },
  },
];
