import type { Chantier, SpriteDef } from './types.ts';

// Les chantiers du Bourg d'Aube. Chaque étape terminée rallume une part de la Lueur du Bourg (la jauge principale).
// sprite : planche de bâtiments Sprout Lands (maison et hutte : 3 × 3 couleurs de toit de 64 px ; maison de pierre : 3 variantes de 96 × 80 px).

const MAISON = (frame: number) => ({ cle: 'maison', frame, l: 64, h: 64 });
const HUTTE = (frame: number) => ({ cle: 'hutte', frame, l: 64, h: 64 });
const PIERRE = (frame: number) => ({ cle: 'maison_pierre', frame, l: 96, h: 80 });
// Décors de restauration (planches Sprout Lands, en tuiles de 16 px).
const T = (cle: string, frame: number, largeur = 1, hauteur = 1): SpriteDef => ({ cle, frame, largeur, hauteur });
const BOUGIE = (n: number): SpriteDef => ({ cle: 'bougies', frame: -1, largeur: 1, hauteur: 1, px: [n * 16, 0, 16, 16] });
const FEU: SpriteDef = T('feu', 0);
const BUCHE = T('biome_bourg', 23), SOUCHE = T('biome_bourg', 22), PETITE_SOUCHE = T('biome_bourg', 21);
const FLEUR_JAUNE = T('biome_bourg', 24), FLEUR_BLEUE = T('biome_bourg', 32), FLEUR_ROSE = T('biome_bourg', 33), FLEURS_ROSES = T('biome_bourg', 34);
const TOURNESOL = T('biome_bourg', 26, 1, 2), BAIES = T('biome_bourg', 27), BUISSON = T('biome_bourg', 28), BUISSON_ROSE = T('biome_cerisiers', 44);
const MINERAI = (n: number) => T('rochers', 8 + n), CRISTAL = (n: number) => T('rochers', 12 + n), ROCHE = T('rochers', 0);
// World of Solaria (Jamie Brownhill) : bâtiments découpés au pixel près, décors en tuiles de 16 px.
const SOL = (cle: string, x: number, y: number, l: number, h: number) => ({ cle: `solaria_${cle}`, frame: -1, l, h, px: [x, y, l, h] as [number, number, number, number] });
const O1 = (c: number, r: number, l = 1, h = 1): SpriteDef => T('solaria_ext_obj1', r * 16 + c, l, h);
const O2 = (c: number, r: number, l = 1, h = 1): SpriteDef => T('solaria_ext_obj2', r * 16 + c, l, h);
const A1 = (c: number, r: number, l = 1, h = 1): SpriteDef => T('solaria_artisanat1', r * 16 + c, l, h);
const PILE = O1(5, 8, 1, 2), TRONC = O1(6, 8, 1, 2), BUCHE_S = O1(4, 9), SOUCHE_S = O1(6, 5), TONNEAU = O1(6, 11), FOIN = O1(6, 7), SEAU = O1(0, 9);
const LAMPADAIRE = O1(4, 2, 1, 2), JARDINIERE: SpriteDef = { cle: 'solaria_ext_obj2', frame: -1, largeur: 1, hauteur: 1, px: [224, 140, 16, 20] }, FLEURS_R = O2(8, 9), FLEURS_J = O2(9, 9), CHAMPIGNONS = O2(12, 9), LINGE = O1(8, 10, 3, 2);
const BANNIERE_OR = O2(7, 8, 1, 2), ROC = O2(11, 10), GROS_ROC = O2(12, 10, 2, 1), CRISTAL_S: SpriteDef = { cle: 'solaria_artisanat1', frame: -1, largeur: 1, hauteur: 1, px: [176, 219, 16, 21] }, CHAUDRON = T('solaria_artisanat2', 7 * 16 + 1);

export const CHANTIERS: Chantier[] = [
  {
    id: 'foyer', nom: 'Le Foyer', sprite: SOL('maisons1', 16, 21, 80, 97), position: { x: 0, y: -4 }, prerequis: null,
    decors: [{ etape: 1, sprite: PILE, dx: -50, dy: 2 }, { etape: 2, sprite: FEU, dx: 24, dy: 8, anim: 'feu' }, { etape: 3, sprite: JARDINIERE, dx: 50, dy: 2 }, { etape: 3, sprite: LAMPADAIRE, dx: -36, dy: 10 }],
    desc: 'La première maison du Bourg. Son âtre allumé, tout le reste peut renaître.',
    etapes: [
      { nom: 'Déblayer les gravats', cout: { pierre: 6, bois_chene: 6 }, recompense: 'Débloque l’Établi.', debloque: { stations: ['etabli'] } },
      { nom: 'Rallumer l’âtre', cout: { planche: 4, corde: 2, pierre_taillee: 3 }, recompense: 'Débloque l’Autel des portails et ouvre le Bois des Cerisiers.', debloque: { stations: ['autel'], royaumes: ['cerisiers'] } },
      { nom: 'Un toit de chaume', cout: { planche: 8, corde: 4, fibre: 10, eclat: 5 }, recompense: 'Souffle maximum +10.', debloque: { bonus: ['souffle_max'] } },
    ],
  },
  {
    id: 'scierie', nom: 'La Scierie', sprite: SOL('maisons2', 0, 7, 112, 105), position: { x: -12, y: -5 }, prerequis: { type: 'chantier', chantier: 'foyer', etape: 2 },
    decors: [{ etape: 1, sprite: BUCHE_S, dx: -66, dy: 2 }, { etape: 1, sprite: SOUCHE_S, dx: 64, dy: 2 }, { etape: 2, sprite: PILE, dx: -60, dy: 10 }, { etape: 3, sprite: TRONC, dx: 68, dy: 8 }],
    desc: 'Sa roue tournait avec le vent. Elle transforme le bois en papier et en charpente.',
    etapes: [
      { nom: 'Remonter la roue', cout: { bois_chene: 10, pierre_taillee: 4, corde: 3 }, recompense: 'Débloque la Scierie (papier, poutres).', debloque: { stations: ['scierie'] } },
      { nom: 'Affûter la lame', cout: { planche: 10, bois_cerisier: 6, eclat: 5 }, recompense: '+1 bois à chaque arbre abattu.', debloque: { bonus: ['bois_plus'] } },
      { nom: 'La grande charpente', cout: { poutre: 4, planche: 12, eclat: 10 }, recompense: '+10 % d’expérience en bûcheronnage.', debloque: { bonus: ['xp_bucheronnage'] } },
    ],
  },
  {
    id: 'herboristerie', nom: 'L’Herboristerie', sprite: SOL('maisons6', 144, 32, 80, 86), position: { x: 12, y: -5 }, prerequis: { type: 'chantier', chantier: 'foyer', etape: 2 },
    decors: [{ etape: 1, sprite: FLEURS_R, dx: -48, dy: 2 }, { etape: 1, sprite: FLEURS_J, dx: 48, dy: 2 }, { etape: 2, sprite: JARDINIERE, dx: -44, dy: 8 }, { etape: 2, sprite: CHAUDRON, dx: 46, dy: 8 }, { etape: 3, sprite: CHAMPIGNONS, dx: -30, dy: 12 }],
    desc: 'Le jardin des simples. On y prépare tisanes, teintures et encres.',
    etapes: [
      { nom: 'Planter le jardin', cout: { bois_cerisier: 8, petale: 10, pierre_taillee: 4 }, recompense: 'Débloque l’Herboristerie (tisanes, teintures).', debloque: { stations: ['herboristerie'] } },
      { nom: 'Les étagères', cout: { miel: 5, champignon_rose: 6, bougie: 4, eclat: 5 }, recompense: '10 % de chances de cueillette double.', debloque: { bonus: ['cueillette_double'] } },
      { nom: 'L’alambic', cout: { verre: 4, lingot_cuivre: 2, essence_florale: 5, eclat: 10 }, recompense: 'Les tisanes durent deux fois plus longtemps.', debloque: { bonus: ['tisanes_longues'] } },
    ],
  },
  {
    id: 'bibliotheque', nom: 'La Bibliothèque des Arcanes', sprite: { ...SOL('bibliotheque', 0, 17, 112, 143), pied: 32 }, position: { x: -14, y: 6 }, prerequis: { type: 'chantier', chantier: 'foyer', etape: 2 },
    decors: [{ etape: 1, sprite: LAMPADAIRE, dx: -64, dy: 2 }, { etape: 2, sprite: LAMPADAIRE, dx: 64, dy: 2 }, { etape: 3, sprite: BANNIERE_OR, dx: -44, dy: 10 }, { etape: 3, sprite: CRISTAL_S, dx: 44, dy: 10 }],
    desc: 'Le savoir des anciens Allumeurs, dispersé par le vent. Il faut tout recopier.',
    etapes: [
      { nom: 'Remettre les rayonnages', cout: { planche: 12, pierre_taillee: 8, bougie: 6, fragment_runique: 3 }, recompense: 'Débloque la Bibliothèque (parchemins runiques).', debloque: { stations: ['bibliotheque'] } },
      { nom: 'Les grimoires', cout: { papier: 10, encre: 5, essence_spectrale: 4, eclat: 8 }, recompense: 'Les reliques sont deux fois plus faciles à trouver.', debloque: { bonus: ['reliques'] } },
      { nom: 'Le dôme', cout: { vitrail: 3, poutre: 4, eclat: 15 }, recompense: '+10 % d’expérience en arcanes.', debloque: { bonus: ['xp_arcanes'] } },
    ],
  },
  {
    id: 'forge', nom: 'La Forge', sprite: SOL('forge', 0, 18, 128, 110), position: { x: 15, y: 6 }, prerequis: { type: 'chantier', chantier: 'scierie', etape: 1 },
    decors: [{ etape: 1, sprite: TONNEAU, dx: -72, dy: 2 }, { etape: 2, sprite: FEU, dx: 52, dy: 8, anim: 'feu' }, { etape: 3, sprite: TONNEAU, dx: 72, dy: 2 }],
    desc: 'Froide depuis l’extinction. Il lui faut du charbon et du fer des Mines Profondes.',
    etapes: [
      { nom: 'Rallumer le foyer de forge', cout: { pierre_taillee: 12, charbon: 10, minerai_cuivre: 6, planche: 6 }, recompense: 'Débloque la Forge (lingots, verre, lanternes).', debloque: { stations: ['forge'] } },
      { nom: 'L’enclume', cout: { lingot_fer: 6, lingot_cuivre: 4, eclat: 8 }, recompense: '10 % de chances de minage double.', debloque: { bonus: ['minage_double'] } },
      { nom: 'La cheminée', cout: { pierre_taillee: 20, poutre: 4, gemme_taillee: 2, eclat: 12 }, recompense: '+10 % d’expérience en minage.', debloque: { bonus: ['xp_minage'] } },
    ],
  },
  {
    id: 'tissage', nom: 'L’Atelier de tissage', sprite: SOL('maisons3', 16, 5, 80, 113), position: { x: -22, y: 0 }, prerequis: { type: 'chantier', chantier: 'foyer', etape: 2 },
    decors: [{ etape: 1, sprite: FOIN, dx: -48, dy: 2 }, { etape: 2, sprite: LINGE, dx: 68, dy: 2 }],
    desc: 'Des métiers à tisser poussiéreux attendent la soie des Brumes.',
    etapes: [
      { nom: 'Le métier à tisser', cout: { planche: 10, corde: 6, soie: 6 }, recompense: 'Débloque le métier à tisser (fil, tissu).', debloque: { stations: ['tissage'] } },
      { nom: 'Les tentures', cout: { tissu: 6, teinture_rose: 4, eclat: 8 }, recompense: 'Le souffle se régénère plus vite.', debloque: { bonus: ['souffle_regen'] } },
    ],
  },
  {
    id: 'echoppe', nom: 'L’Échoppe de Noisette', sprite: SOL('maisons4', 144, 5, 96, 113), position: { x: -13, y: 18 }, prerequis: { type: 'chantier', chantier: 'scierie', etape: 1 },
    decors: [{ etape: 1, sprite: TONNEAU, dx: -56, dy: 2 }, { etape: 2, sprite: FOIN, dx: 56, dy: 2 }, { etape: 3, sprite: JARDINIERE, dx: -40, dy: 10 }],
    desc: 'Noisette, l’écureuil qui a tout gardé, voudrait rouvrir sa boutique. Chaque étage remis en état ouvre un comptoir.',
    etapes: [
      { nom: 'Relever le comptoir', cout: { planche: 10, pierre_taillee: 6, corde: 3 }, recompense: 'Noisette vend et rachète des matières contre des éclats.', debloque: { bonus: ['echoppe_achat'] } },
      { nom: 'Les étagères du troc', cout: { planche: 14, lingot_cuivre: 3, fibre: 10 }, recompense: 'Trois trocs chaque jour : une matière contre une autre.', debloque: { bonus: ['echoppe_troc'] } },
      { nom: 'La vitrine', cout: { verre: 4, planche: 10, tissu: 2, eclat: 10 }, recompense: 'La vitrine des meubles, des papiers peints et des parquets.', debloque: { bonus: ['echoppe_vitrine'] } },
    ],
  },
  {
    id: 'etang', nom: 'L’Étang du Bourg', forme: 'etang', sprite: { cle: 'solaria_ext_a5', frame: -1, l: 176, h: 128 }, position: { x: -28, y: 16 }, prerequis: { type: 'chantier', chantier: 'foyer', etape: 2 },
    desc: 'Un étang envasé, plein de roseaux et de vieilles choses. Papy Nénuphar, la grenouille pêcheuse, rêve de le voir clair.',
    etapes: [
      { nom: 'Curer l’étang', cout: { fibre: 12, pierre: 10, bois_chene: 6 }, recompense: 'L’eau redevient claire : la pêche est ouverte.', debloque: { bonus: ['etang'] } },
      { nom: 'Un ponton de bois', cout: { planche: 10, corde: 4, lingot_cuivre: 2 }, recompense: 'Le ponton mène à l’eau profonde : +10 m de ligne.', debloque: { bonus: ['ponton'] } },
    ],
  },
  {
    id: 'port', nom: 'Le Port', sprite: SOL('maisons4', 0, 12, 128, 106), position: { x: 0, y: 19 }, prerequis: { type: 'royaume', royaume: 'rivage' },
    decors: [{ etape: 1, sprite: TONNEAU, dx: -72, dy: 2 }, { etape: 2, sprite: SEAU, dx: 72, dy: 2 }],
    desc: 'Un ponton pour pêcher, et un abri pour les bateaux qui reviendront peut-être.',
    etapes: [
      { nom: 'Le ponton', cout: { planche: 12, bois_flotte: 10, baume_marin: 4, mortier: 6, corde: 8 }, recompense: '10 % de chances de prise double, en mer comme aux huîtres.', debloque: { bonus: ['peche_double'] } },
      { nom: 'Le feu de pêche', cout: { lanterne: 2, tissu: 4, truite: 3, anguille: 2, eclat: 10 }, recompense: '+10 % d’expérience en pêche.', debloque: { bonus: ['xp_peche'] } },
    ],
  },
  {
    id: 'observatoire', nom: 'L’Observatoire', sprite: SOL('maisons5', 160, 130, 64, 110), position: { x: 22, y: 0 }, prerequis: { type: 'chantier', chantier: 'forge', etape: 1 },
    decors: [{ etape: 1, sprite: CRISTAL_S, dx: -40, dy: 2 }, { etape: 2, sprite: LAMPADAIRE, dx: 40, dy: 2 }],
    desc: 'D’ici, les anciens regardaient la Plaine Astrale. Il faut une coupole et une lunette.',
    etapes: [
      { nom: 'La coupole', cout: { lanterne: 2, lingot_or: 2, gemme_taillee: 2, cristal_givre: 3, planche: 10 }, recompense: 'Débloque l’Observatoire (Clé Astrale).', debloque: { stations: ['observatoire'] } },
      { nom: 'La grande lunette', cout: { quartz_stellaire: 8, metal_stellaire: 6, spore_lumineuse: 6, eclat: 15 }, recompense: 'Les reliques apparaissent sur la carte.', debloque: { bonus: ['carte_reliques'] } },
    ],
  },
  {
    id: 'phare', nom: 'Le Grand Phare de la Lueur', sprite: SOL('plage3', 0, 5, 112, 241), position: { x: 0, y: -14 }, prerequis: { type: 'chantier', chantier: 'observatoire', etape: 1 },
    decors: [{ etape: 1, sprite: ROC, dx: -64, dy: 2 }, { etape: 2, sprite: GROS_ROC, dx: 64, dy: 2 }, { etape: 3, sprite: FEU, dx: -46, dy: 8, anim: 'feu' }],
    desc: 'Là où brûlait la Lueur. Le rallumer demande un peu de chaque royaume ; le couronner, ce que la Lueur a fait naître.',
    acheve: 3,
    etapes: [
      { nom: 'Les fondations de lumière', cout: { pierre_taillee: 30, mortier: 10, poutre: 8, eclat: 20 }, recompense: 'Le phare se dresse à nouveau.' },
      { nom: 'Le cœur du phare', cout: { essence_florale: 10, essence_spectrale: 10, essence_tellurique: 10, essence_givre: 10, essence_marine: 10, essence_astrale: 10 }, recompense: 'Le cœur bat de nouveau.' },
      { nom: 'Rallumer la Lueur', cout: { vitrail: 6, lanterne: 6, gemme_taillee: 6, eclat: 50 }, recompense: 'La Lueur brille sur tous les royaumes.' },
      // La Couronne (royaumes étendus) : des matières qui n'existent que dans les grandes cartes.
      { nom: 'La couronne dorée', cout: { lingot_lueur: 8, planche_doree: 12, verre_eternel: 6, tissu_lune: 4 }, recompense: '+10 % d’XP dans tous les métiers.', debloque: { bonus: ['couronne_xp'] } },
      { nom: 'Les lentilles d’aube', cout: { coeur_aube: 3, lanterne_marine: 3, sextant_etoile: 2, eclat: 80 }, recompense: '10 % de chances de récolte double partout.', debloque: { bonus: ['couronne_double'] } },
      { nom: 'La Lueur éternelle', cout: { cristal_lueur: 20, gemme_taillee: 10, essence_astrale: 10, eclat: 150 }, recompense: 'Souffle +20, et le faisceau du phare porte deux fois plus loin.', debloque: { bonus: ['couronne_souffle'] } },
    ],
  },
  // ─── Le Bourg étendu (après la fin de l'histoire) : des bâtiments qui demandent beaucoup, beaucoup de matières ───
  {
    id: 'moulin', nom: 'Le Moulin des automates', sprite: { ...SOL('moulin', 42, 16, 60, 166), pied: 6 }, position: { x: -36, y: -4 }, etendu: true,
    prerequis: { type: 'chantier', chantier: 'phare', etape: 3 },
    decors: [{ etape: 1, sprite: TONNEAU, dx: -40, dy: 2 }, { etape: 2, sprite: PILE, dx: 42, dy: 4 }, { etape: 3, sprite: FOIN, dx: -44, dy: 10 }],
    desc: 'Un vieux moulin au bord des falaises. Remis en marche, il fait tourner des automates qui récoltent et façonnent les matières du Bourg à ta place.',
    etapes: [
      { nom: 'Les engrenages', cout: { planche: 60, pierre_taillee: 40, lingot_fer: 12, lingot_lueur: 2 }, recompense: 'Le bûcheron mécanique et le carrier à vapeur se mettent au travail.' },
      { nom: 'Les courroies', cout: { planche: 120, corde: 60, lingot_cuivre: 25, lingot_lueur: 4 }, recompense: 'Le cueilleur à ressorts rejoint l’équipe.' },
      { nom: 'La chaîne d’atelier', cout: { pierre_taillee: 150, planche: 150, lingot_or: 12, lingot_lueur: 8 }, recompense: 'Scie, tailleur et cordier transforment le stock tout seuls.' },
    ],
  },
  {
    id: 'halle', nom: 'La Grande Halle', sprite: SOL('maisons6', 16, 10, 80, 118), position: { x: 36, y: -4 }, etendu: true,
    prerequis: { type: 'chantier', chantier: 'moulin', etape: 1 },
    decors: [{ etape: 1, sprite: TONNEAU, dx: -52, dy: 2 }, { etape: 2, sprite: FOIN, dx: 52, dy: 2 }, { etape: 3, sprite: SEAU, dx: -46, dy: 10 }],
    desc: 'Une halle immense pour tout ce que les automates produisent. Il faut des centaines de planches et de pierres pour la relever.',
    etapes: [
      { nom: 'Les fondations', cout: { pierre_taillee: 200, planche: 150, mortier: 30 }, recompense: 'Le stock du moulin tient deux fois plus longtemps.', debloque: { bonus: ['halle_stock'] } },
      { nom: 'La charpente', cout: { planche: 400, poutre: 60, corde: 150, lingot_fer: 40 }, recompense: 'Les automates travaillent 25 % plus vite.', debloque: { bonus: ['halle_vitesse'] } },
      { nom: 'Les grandes portes', cout: { planche_doree: 40, pierre_taillee: 400, lingot_lueur: 10, vitrail: 10 }, recompense: 'Noisette rachète deux fois plus par jour.', debloque: { bonus: ['halle_bourse'] } },
    ],
  },
  {
    id: 'chapiteau', nom: 'Le Chapiteau des fêtes', sprite: SOL('ext_obj1', 176, 104, 46, 56), position: { x: 34, y: 16 }, etendu: true,
    prerequis: { type: 'chantier', chantier: 'moulin', etape: 1 },
    decors: [{ etape: 1, sprite: LAMPADAIRE, dx: -36, dy: 2 }, { etape: 2, sprite: LAMPADAIRE, dx: 36, dy: 2 }, { etape: 3, sprite: BANNIERE_OR, dx: -30, dy: 10 }],
    desc: 'Tout le Bourg rêve d’une fête pour célébrer la Lueur. Il faut des kilomètres de tissu, de corde et de guirlandes.',
    etapes: [
      { nom: 'Les mâts', cout: { poutre: 40, corde: 200, planche: 200 }, recompense: 'Le chapiteau se dresse.' },
      { nom: 'La toile', cout: { tissu: 80, teinture_rose: 30, fil_soie: 60, tissu_lune: 10 }, recompense: 'La toile claque au vent.' },
      { nom: 'Les guirlandes', cout: { lanterne: 30, bougie: 200, petale_lueur: 40, eclat: 120 }, recompense: 'Une fête par jour : 30 min d’inspiration, tout le souffle et 10 éclats.', debloque: { bonus: ['fete'] } },
    ],
  },
];

export const CHANTIER: Record<string, Chantier> = Object.fromEntries(CHANTIERS.map((c) => [c.id, c]));

export const NB_ETAPES_TOTAL = CHANTIERS.reduce((n, c) => n + c.etapes.length, 0);
