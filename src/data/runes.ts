// Le Bâton runique (v1.0, revu en v1.2) : on compose une suite de runes dans son bâton, comme une petite partition.
// Le bâton la joue en boucle pendant un songe : les runes de modification changent le sort qui les suit,
// les halos changent TOUS les sorts posés à leur droite, les multi-lancers tirent plusieurs sorts d'un coup,
// les déclencheurs, posés ENTRE deux sorts, font naître le second du premier (v1.8), et les runes passives agissent tant qu'elles sont dans le bâton.
// Chaque rune coûte du mana et ajoute du délai : un bâton trop chargé s'essouffle. Moteur : src/monde/baguette.ts.
// Rangs : trois runes pareilles se fondent en une rune du rang au-dessus, jusqu'au rang V (id « rune_x@2 »), dans l'atelier ou
// chez Barnabé. Au rang III puis V, une rune s'éveille : une copie, un rebond ou un sort de plus selon sa forme.

export type Element = 'lumiere' | 'givre' | 'braise' | 'foudre' | 'nature';
export type FormeSort = 'projectile' | 'onde' | 'chute' | 'zone' | 'chaine' | 'rayon' | 'orbite' | 'piege' | 'familier';
export type TypeRune = 'sort' | 'modif' | 'halo' | 'multi' | 'declencheur' | 'passif';
export type Declenchement = 'impact' | 'fin' | 'minuteur' | 'mort' | 'semeur';

export const NOM_ELEMENT: Record<Element, string> = { lumiere: 'Lumière', givre: 'Givre', braise: 'Braise', foudre: 'Foudre', nature: 'Nature' };
export const COULEUR_ELEMENT: Record<Element, number> = { lumiere: 0xffe08a, givre: 0x9fe0ff, braise: 0xff8a4a, foudre: 0xc9b0ff, nature: 0x9fe87a };

/** Ce qu'une rune de modification change au sort qui la suit (tout s'additionne, les « mult » se multiplient). */
export interface Mods {
  degats: number;       // dégâts en plus, par coup
  multDegats: number;   // multiplicateur de dégâts
  vitesse: number;      // multiplicateur de vitesse du projectile
  vie: number;          // multiplicateur de durée
  taille: number;       // multiplicateur de taille (rayon, zone)
  perce: number;        // Ombres traversées en plus
  rebonds: number;      // rebonds vers une autre Ombre (et sauts de foudre)
  eventail: number;     // copies en plus, en éventail
  anneau: number;       // copies en plus, tout autour
  chercheur: boolean;   // le projectile vire vers les Ombres
  fission: number;      // à la fin, se brise en autant d'éclats
  ralentit: number;     // ms de ralentissement par coup
  brulure: number;      // part des dégâts infligée en plus en 2 s de brûlure
  vampire: number;      // PV rendus par coup
  retour: boolean;      // revient vers le lapin (boomerang)
  orbite: boolean;      // tourne autour du lapin
  croissance: number;   // dégâts en plus par seconde de vol (1 = +100 %/s)
  critique: number;     // chances de coup double, en %
  chaos: boolean;       // part dans une direction au hasard
  recul: number;        // repousse les Ombres touchées
  echo: number;         // le sort est lancé une fois de plus (70 % des dégâts)
  catalyse: number;     // réactions élémentaires plus fortes (+100 % par point)
  prisme: boolean;      // l'élément change à chaque tir (et à chaque copie) : givre, braise, foudre, nature
  explosion: number;    // le sort éclate en fin de course (rayon en plus)
  miroir: boolean;      // une copie part aussi dans le dos
  spirale: number;      // le projectile tourne sur lui-même en avançant (radians par seconde)
  sang: number;         // PV payés à chaque tir
  surcharge: boolean;   // dégâts ×(1 + mana restant / mana max)
  // v1.8
  cascade: number;      // le sort enchaîné repart autant de fois de plus (à d'autres contacts)
  heritage: boolean;    // les éclats de fission portent aussi le sort enchaîné
  trainee: number;      // le projectile laisse des braises au sol (part de ses dégâts)
  gravite: number;      // attire les Ombres proches (px/s)
  mitose: number;       // à chaque contact, le projectile se dédouble, sur autant de générations
  execution: number;    // dégâts en plus sur une Ombre sous 40 % de ses PV (1 = +100 %)
  element?: Element;    // change l'élément du sort
}

export const MODS_VIDES: Mods = {
  degats: 0, multDegats: 1, vitesse: 1, vie: 1, taille: 1, perce: 0, rebonds: 0, eventail: 0, anneau: 0, chercheur: false, fission: 0,
  ralentit: 0, brulure: 0, vampire: 0, retour: false, orbite: false, croissance: 0, critique: 0, chaos: false, recul: 0, echo: 0,
  catalyse: 0, prisme: false, explosion: 0, miroir: false, spirale: 0, sang: 0, surcharge: false,
  cascade: 0, heritage: false, trainee: 0, gravite: 0, mitose: 0, execution: 0,
};

/** Combine deux jeux de modifications (le second s'ajoute au premier). */
export function fusionner(a: Mods, b: Partial<Mods>): Mods {
  return {
    degats: a.degats + (b.degats ?? 0), multDegats: a.multDegats * (b.multDegats ?? 1), vitesse: a.vitesse * (b.vitesse ?? 1),
    vie: a.vie * (b.vie ?? 1), taille: a.taille * (b.taille ?? 1), perce: a.perce + (b.perce ?? 0), rebonds: a.rebonds + (b.rebonds ?? 0),
    eventail: a.eventail + (b.eventail ?? 0), anneau: a.anneau + (b.anneau ?? 0), chercheur: a.chercheur || !!b.chercheur,
    fission: a.fission + (b.fission ?? 0), ralentit: a.ralentit + (b.ralentit ?? 0), brulure: a.brulure + (b.brulure ?? 0),
    vampire: a.vampire + (b.vampire ?? 0), retour: a.retour || !!b.retour, orbite: a.orbite || !!b.orbite,
    croissance: a.croissance + (b.croissance ?? 0), critique: a.critique + (b.critique ?? 0), chaos: a.chaos || !!b.chaos,
    recul: a.recul + (b.recul ?? 0), echo: a.echo + (b.echo ?? 0), element: b.element ?? a.element,
    catalyse: a.catalyse + (b.catalyse ?? 0), prisme: a.prisme || !!b.prisme,
    explosion: a.explosion + (b.explosion ?? 0), miroir: a.miroir || !!b.miroir, spirale: a.spirale + (b.spirale ?? 0),
    sang: a.sang + (b.sang ?? 0), surcharge: a.surcharge || !!b.surcharge,
    cascade: a.cascade + (b.cascade ?? 0), heritage: a.heritage || !!b.heritage, trainee: a.trainee + (b.trainee ?? 0),
    gravite: a.gravite + (b.gravite ?? 0), mitose: a.mitose + (b.mitose ?? 0), execution: a.execution + (b.execution ?? 0),
  };
}

// ─── Réactions élémentaires ──────────────────────────────────────────
// Un coup de givre, de braise, de foudre ou de nature laisse une marque de son élément sur l'Ombre (3 s).
// Un coup d'un AUTRE élément sur une Ombre marquée déclenche une réaction et efface la marque.
// La lumière ne marque pas et ne réagit pas. Les brûlures et les coups nés d'une réaction non plus.
export const DUREE_MARQUE = 3000;
export const ELEMENTS_PRISME: Element[] = ['givre', 'braise', 'foudre', 'nature'];
export type ReactionId = 'fonte' | 'surcharge' | 'embrasement' | 'supraconduction' | 'gel' | 'ronces';
export interface Reaction { id: ReactionId; nom: string; elements: [Element, Element]; desc: string; couleur: number }
export const REACTIONS: Reaction[] = [
  { id: 'fonte', nom: 'Fonte', elements: ['givre', 'braise'], couleur: 0xffd0a0, desc: 'Le coup qui réagit frappe ×2,5.' },
  { id: 'surcharge', nom: 'Surcharge', elements: ['braise', 'foudre'], couleur: 0xffa060, desc: 'Explosion autour de l’Ombre (70 % du coup) : elle brise les boucliers.' },
  { id: 'embrasement', nom: 'Embrasement', elements: ['braise', 'nature'], couleur: 0xff7040, desc: 'L’Ombre et ses deux voisines brûlent 3 s (100 % du coup en tout).' },
  { id: 'supraconduction', nom: 'Supraconduction', elements: ['givre', 'foudre'], couleur: 0xb8d0ff, desc: 'L’armure de l’Ombre ne compte plus pendant 4 s, et elle est sonnée un instant.' },
  { id: 'gel', nom: 'Gel', elements: ['givre', 'nature'], couleur: 0xc8f4ff, desc: 'L’Ombre est prise dans la glace 1,5 s (0,4 s pour un gardien).' },
  { id: 'ronces', nom: 'Ronces électriques', elements: ['foudre', 'nature'], couleur: 0xc0f080, desc: 'Des ronces chargées sautent sur trois Ombres proches (60 % du coup chacune).' },
];
export function reactionEntre(a: Element, b: Element): Reaction | null {
  if (a === b) return null;
  return REACTIONS.find((r) => r.elements.includes(a) && r.elements.includes(b)) ?? null;
}

export interface SortRunique {
  forme: FormeSort;
  degats: number;
  element: Element;
  rayon: number;        // projectile : rayon de contact ; onde, zone, chute, piège : rayon de l'effet ; rayon : largeur
  vitesse?: number;     // projectile, orbite
  vie?: number;         // ms (projectile, zone, piège, orbite)
  perce?: number;
  rebonds?: number;     // rebonds de départ (foudre : sauts)
  explosion?: number;   // éclate à la fin (rayon)
  ralentit?: number;
  portee?: number;      // rayon de lune : longueur ; foudre : distance d'un saut
  recul?: number;
  brulure?: number;     // brûlure ou poison : part des dégâts infligée en plus en 2 s
  copies?: number;      // copies en éventail dès le départ
  attire?: number;      // brume ou projectile : attire les Ombres vers son cœur (px/s)
  chercheur?: boolean;  // projectile : vire tout seul vers les Ombres
  fixe?: boolean;       // familier : planté où il naît, au lieu de tourner autour du lapin
  zap?: { toutes: number; portee: number; degats: number }; // projectile : foudroie l'Ombre la plus proche
  tir?: { toutes: number; degats: number; vitesse: number }; // familier : tire vers les Ombres (avec les modifications du sort)
}

/** Ce qu'une rune passive donne tant qu'elle est dans le bâton. */
export interface EffetPassif { mana?: number; regen?: number; cadence?: number; degats?: number; pv?: number; critique?: number }

export interface Rune {
  id: string;            // aussi l'id de la ressource (catégorie « rune »)
  nom: string;
  desc: string;
  type: TypeRune;
  mana: number;          // négatif : rend du mana
  delai: number;         // ms ajoutées au délai entre deux tirs (négatif : plus rapide)
  recharge?: number;     // ms ajoutées à la recharge du bâton
  symbole: number;       // icône (planche Shikashi) dessinée sur la pierre
  rarete: 1 | 2 | 3;     // tirage des runes de songe
  sort?: SortRunique;
  mods?: Partial<Mods>;
  tire?: number;         // multi-lancer : nombre de sorts lancés ensemble
  declencheur?: Declenchement;
  passif?: EffetPassif;
  /** Vendue seulement par Barnabé, le marchand de runes (pas de recette). */
  exclusive?: boolean;
  /** Rang (1 à 3) et rune de base, pour les runes fondues. */
  rang?: number;
  base?: string;
}

export const RUNES: Rune[] = [
  // ─── Sorts ─────────────────────────────────────────────────────────
  { id: 'rune_etincelle', nom: 'Étincelle', type: 'sort', mana: 4, delai: 40, symbole: 5, rarete: 1,
    desc: 'Une petite étincelle rapide. Pas chère : la base de tous les bâtons.',
    sort: { forme: 'projectile', degats: 7, element: 'lumiere', rayon: 4, vitesse: 270, vie: 900, perce: 1 } },
  { id: 'rune_dard', nom: 'Dard de givre', type: 'sort', mana: 6, delai: 60, symbole: 349, rarete: 1,
    desc: 'Un dard glacé très rapide qui ralentit l’Ombre touchée.',
    sort: { forme: 'projectile', degats: 6, element: 'givre', rayon: 4, vitesse: 330, vie: 800, perce: 1, ralentit: 700 } },
  { id: 'rune_braise', nom: 'Boule de braise', type: 'sort', mana: 12, delai: 160, symbole: 348, rarete: 1,
    desc: 'Lente et lourde : elle éclate en fin de course et met le feu autour d’elle.',
    sort: { forme: 'projectile', degats: 11, element: 'braise', rayon: 6, vitesse: 150, vie: 1000, perce: 1, explosion: 26 } },
  { id: 'rune_petale', nom: 'Pétale tranchant', type: 'sort', mana: 5, delai: 50, symbole: 193, rarete: 1,
    desc: 'Un pétale qui traverse trois Ombres d’affilée.',
    sort: { forme: 'projectile', degats: 7, element: 'nature', rayon: 5, vitesse: 220, vie: 1000, perce: 3 } },
  { id: 'rune_cristal', nom: 'Éclat de cristal', type: 'sort', mana: 7, delai: 70, symbole: 206, rarete: 1,
    desc: 'Il rebondit deux fois d’une Ombre à l’autre.',
    sort: { forme: 'projectile', degats: 8, element: 'lumiere', rayon: 5, vitesse: 210, vie: 1100, perce: 1, rebonds: 2 } },
  { id: 'rune_luciole', nom: 'Luciole', type: 'sort', mana: 6, delai: 60, symbole: 290, rarete: 1,
    desc: 'Lente mais têtue : elle cherche les Ombres toute seule pendant longtemps.',
    sort: { forme: 'projectile', degats: 6, element: 'nature', rayon: 4, vitesse: 120, vie: 3200, perce: 1, chercheur: true } },
  { id: 'rune_bulle', nom: 'Bulle de rêve', type: 'sort', mana: 5, delai: 80, symbole: 10, rarete: 1,
    desc: 'Une grosse bulle qui flotte lentement, repousse tout et ne s’arrête jamais. Parfaite devant un Semeur ou un Minuteur.',
    sort: { forme: 'projectile', degats: 3, element: 'givre', rayon: 10, vitesse: 60, vie: 2600, perce: 99, recul: 6 } },
  { id: 'rune_onde', nom: 'Onde de lueur', type: 'sort', mana: 14, delai: 240, symbole: 344, rarete: 1,
    desc: 'Une vague qui part de l’endroit où le sort est lancé et touche tout autour. Brise les boucliers.',
    sort: { forme: 'onde', degats: 10, element: 'lumiere', rayon: 46, recul: 10 } },
  { id: 'rune_etoile', nom: 'Étoile filante', type: 'sort', mana: 22, delai: 380, symbole: 336, rarete: 2,
    desc: 'Une étoile tombe sur l’Ombre visée et éclate en grand. Brise les boucliers.',
    sort: { forme: 'chute', degats: 26, element: 'lumiere', rayon: 26, recul: 6 } },
  { id: 'rune_brume', nom: 'Brume glacée', type: 'sort', mana: 16, delai: 260, symbole: 292, rarete: 2,
    desc: 'Pose une brume qui ralentit et blesse ce qui s’y trouve pendant 3 secondes.',
    sort: { forme: 'zone', degats: 5, element: 'givre', rayon: 30, vie: 3000, ralentit: 600 } },
  { id: 'rune_foudre', nom: 'Arc de foudre', type: 'sort', mana: 10, delai: 120, symbole: 8, rarete: 2,
    desc: 'Frappe tout de suite l’Ombre la plus proche puis saute sur quatre autres. Les rebonds ajoutent des sauts.',
    sort: { forme: 'chaine', degats: 9, element: 'foudre', rayon: 3, rebonds: 4, portee: 90 } },
  { id: 'rune_rayon', nom: 'Rayon de lune', type: 'sort', mana: 14, delai: 160, symbole: 346, rarete: 2,
    desc: 'Un trait de lumière instantané qui touche tout sur sa ligne.',
    sort: { forme: 'rayon', degats: 8, element: 'lumiere', rayon: 6, portee: 170 } },
  { id: 'rune_orbe', nom: 'Orbe gardien', type: 'sort', mana: 12, delai: 150, symbole: 289, rarete: 2,
    desc: 'Un orbe qui tourne autour de toi pendant 4 secondes et frappe tout ce qu’il croise.',
    sort: { forme: 'orbite', degats: 7, element: 'lumiere', rayon: 6, vitesse: 3, vie: 4000, perce: 99, recul: 8 } },
  { id: 'rune_ronce', nom: 'Ronce', type: 'sort', mana: 8, delai: 120, symbole: 49, rarete: 2,
    desc: 'Plante une ronce là où le sort est lancé : elle griffe les Ombres qui passent pendant 6 secondes.',
    sort: { forme: 'piege', degats: 12, element: 'nature', rayon: 12, vie: 6000 } },

  { id: 'rune_lame', nom: 'Lame de lune', type: 'sort', mana: 7, delai: 90, symbole: 85, rarete: 1,
    desc: 'Un large croissant de lune qui fend tout ce qui est devant toi, de très près.',
    sort: { forme: 'projectile', degats: 14, element: 'lumiere', rayon: 10, vitesse: 240, vie: 240, perce: 99 } },
  { id: 'rune_rafale', nom: 'Rafale d’aiguilles', type: 'sort', mana: 6, delai: 70, symbole: 282, rarete: 1,
    desc: 'Cinq aiguilles de givre en éventail. Faibles une à une, terribles avec une Puissance devant.',
    sort: { forme: 'projectile', degats: 3.5, element: 'givre', rayon: 3, vitesse: 300, vie: 600, perce: 1, copies: 4, ralentit: 200 } },
  { id: 'rune_spores', nom: 'Nuage de spores', type: 'sort', mana: 12, delai: 200, symbole: 192, rarete: 1,
    desc: 'Un nuage vert qui empoisonne ce qui le traverse pendant 4 secondes.',
    sort: { forme: 'zone', degats: 3, element: 'nature', rayon: 34, vie: 4000, brulure: 0.8 } },
  { id: 'rune_meteore', nom: 'Météore', type: 'sort', mana: 24, delai: 420, symbole: 105, rarete: 2,
    desc: 'Un rocher en feu tombe sur l’Ombre visée : grosse explosion, et tout brûle autour.',
    sort: { forme: 'chute', degats: 28, element: 'braise', rayon: 30, recul: 8, brulure: 0.5 } },
  { id: 'rune_comete', nom: 'Comète de givre', type: 'sort', mana: 20, delai: 360, symbole: 104, rarete: 2,
    desc: 'Une comète glacée tombe sur l’Ombre visée et fige tout autour.',
    sort: { forme: 'chute', degats: 22, element: 'givre', rayon: 36, recul: 4, ralentit: 1200 } },
  { id: 'rune_mine', nom: 'Mine runique', type: 'sort', mana: 10, delai: 140, symbole: 172, rarete: 2,
    desc: 'Pose une mine à tes pieds. La première Ombre qui marche dessus la fait sauter (9 secondes).',
    sort: { forme: 'piege', degats: 30, element: 'braise', rayon: 10, vie: 9000, explosion: 34 } },
  { id: 'rune_tourbillon', nom: 'Tourbillon', type: 'sort', mana: 18, delai: 300, symbole: 94, rarete: 3, exclusive: true,
    desc: 'Un tourbillon qui aspire les Ombres vers son cœur et les use. Parfait sous une Étoile filante.',
    sort: { forme: 'zone', degats: 4, element: 'lumiere', rayon: 46, vie: 2600, attire: 70 } },
  { id: 'rune_boule_orage', nom: 'Boule d’orage', type: 'sort', mana: 16, delai: 260, symbole: 292, rarete: 2, exclusive: true,
    desc: 'Une boule lente qui traverse tout et foudroie l’Ombre la plus proche trois fois par seconde.',
    sort: { forme: 'projectile', degats: 4, element: 'foudre', rayon: 7, vitesse: 70, vie: 2800, perce: 99, zap: { toutes: 320, portee: 80, degats: 7 } } },
  { id: 'rune_follet', nom: 'Feu follet', type: 'sort', mana: 20, delai: 300, symbole: 169, rarete: 3, exclusive: true,
    desc: 'Invoque un feu follet qui tourne autour de toi 7 secondes et tire sur les Ombres. Les modifications posées devant lui changent ses tirs.',
    sort: { forme: 'familier', degats: 0, element: 'lumiere', rayon: 6, vie: 7000, tir: { toutes: 650, degats: 6, vitesse: 260 } } },

  // v1.8 : les grands sorts.
  { id: 'rune_nuee', nom: 'Nuée de feuilles', type: 'sort', mana: 14, delai: 180, symbole: 191, rarete: 2,
    desc: 'Six feuilles qui s’éparpillent puis cherchent chacune une Ombre.',
    sort: { forme: 'projectile', degats: 4, element: 'nature', rayon: 4, vitesse: 170, vie: 2200, perce: 1, copies: 5, chercheur: true } },
  { id: 'rune_arbalete', nom: 'Arbalète fantôme', type: 'sort', mana: 18, delai: 280, symbole: 100, rarete: 2,
    desc: 'Plante une arbalète là où le sort est lancé. Elle tire toute seule pendant 6 secondes, avec les modifications posées devant elle.',
    sort: { forme: 'familier', degats: 0, element: 'foudre', rayon: 6, vie: 6000, fixe: true, tir: { toutes: 420, degats: 6, vitesse: 320 } } },
  { id: 'rune_pluie', nom: 'Pluie d’étoiles', type: 'sort', mana: 38, delai: 520, symbole: 328, rarete: 3,
    desc: 'Cinq étoiles tombent sur cinq Ombres différentes. Brise les boucliers.',
    sort: { forme: 'chute', degats: 16, element: 'lumiere', rayon: 24, copies: 4, recul: 4 } },
  { id: 'rune_trou_noir', nom: 'Trou noir', type: 'sort', mana: 34, delai: 520, symbole: 293, rarete: 3, exclusive: true,
    desc: 'Une boule de nuit très lente qui avale tout sur son passage, puis s’effondre dans une grande explosion.',
    sort: { forme: 'projectile', degats: 6, element: 'lumiere', rayon: 12, vitesse: 45, vie: 2600, perce: 99, explosion: 64, attire: 95, recul: 0 } },
  { id: 'rune_supernova', nom: 'Supernova', type: 'sort', mana: 70, delai: 900, symbole: 345, rarete: 3,
    desc: 'Tout l’écran, ou presque. Très chère, très lente, et il ne reste pas grand-chose après.',
    sort: { forme: 'onde', degats: 48, element: 'braise', rayon: 130, recul: 14, brulure: 0.5 } },

  // ─── Modifications : elles changent le sort qui les suit ────────────
  { id: 'rune_puissance', nom: 'Puissance', type: 'modif', mana: 6, delai: 80, symbole: 20, rarete: 1,
    desc: '+5 dégâts et ×1,2 sur le sort suivant.', mods: { degats: 5, multDegats: 1.2 } },
  { id: 'rune_hate', nom: 'Hâte', type: 'modif', mana: 2, delai: -80, symbole: 61, rarete: 1,
    desc: 'Le sort suivant file 60 % plus vite, et le bâton tire plus tôt.', mods: { vitesse: 1.6 } },
  { id: 'rune_percant', nom: 'Perçant', type: 'modif', mana: 4, delai: 20, symbole: 7, rarete: 1,
    desc: 'Le sort suivant traverse deux Ombres de plus.', mods: { perce: 2 } },
  { id: 'rune_rebond', nom: 'Rebond', type: 'modif', mana: 4, delai: 20, symbole: 36, rarete: 1,
    desc: 'Le sort suivant rebondit deux fois de plus vers une autre Ombre (la foudre saute deux fois de plus).', mods: { rebonds: 2 } },
  { id: 'rune_chercheur', nom: 'Œil chercheur', type: 'modif', mana: 5, delai: 30, symbole: 2, rarete: 1,
    desc: 'Le sort suivant vire tout seul vers les Ombres.', mods: { chercheur: true } },
  { id: 'rune_eventail', nom: 'Éventail', type: 'modif', mana: 7, delai: 60, symbole: 63, rarete: 1,
    desc: 'Le sort suivant part en trois exemplaires, en éventail (×0,8 dégâts chacun).', mods: { eventail: 2, multDegats: 0.8 } },
  { id: 'rune_couronne', nom: 'Couronne', type: 'modif', mana: 12, delai: 120, symbole: 57, rarete: 2,
    desc: 'Le sort suivant part dans six directions à la fois (×0,6 dégâts chacun).', mods: { anneau: 5, multDegats: 0.6 } },
  { id: 'rune_geant', nom: 'Géant', type: 'modif', mana: 8, delai: 150, symbole: 32, rarete: 1,
    desc: 'Le sort suivant est deux fois plus gros et frappe ×1,5, mais il est plus lent.', mods: { taille: 2, multDegats: 1.5, vitesse: 0.6 } },
  { id: 'rune_fission', nom: 'Fission', type: 'modif', mana: 8, delai: 60, symbole: 59, rarete: 2,
    desc: 'À la fin de sa course, le sort suivant se brise en trois éclats (40 % des dégâts).', mods: { fission: 3 } },
  { id: 'rune_givre', nom: 'Enchantement de givre', type: 'modif', mana: 4, delai: 20, symbole: 347, rarete: 1,
    desc: 'Le sort suivant devient de givre et ralentit ce qu’il touche.', mods: { element: 'givre', ralentit: 800 } },
  { id: 'rune_feu', nom: 'Enchantement de braise', type: 'modif', mana: 5, delai: 20, symbole: 66, rarete: 1,
    desc: 'Le sort suivant devient de braise et brûle : +60 % de ses dégâts en 2 secondes.', mods: { element: 'braise', brulure: 0.6 } },
  { id: 'rune_orage', nom: 'Enchantement d’orage', type: 'modif', mana: 5, delai: 20, symbole: 60, rarete: 2,
    desc: 'Le sort suivant devient de foudre et touche deux fois de plus en rebondissant.', mods: { element: 'foudre', rebonds: 1, critique: 10 } },
  { id: 'rune_seve', nom: 'Enchantement de sève', type: 'modif', mana: 4, delai: 20, symbole: 53, rarete: 1,
    desc: 'Le sort suivant devient de nature, et chaque coup te rend 0,3 PV.', mods: { element: 'nature', vampire: 0.3 } },
  { id: 'rune_prisme', nom: 'Prisme', type: 'modif', mana: 6, delai: 40, symbole: 176, rarete: 2,
    desc: 'Le sort suivant change d’élément à chaque tir et à chaque copie : givre, braise, foudre, nature. Il réagit avec lui-même.', mods: { prisme: true } },
  { id: 'rune_catalyse', nom: 'Catalyse', type: 'modif', mana: 9, delai: 60, symbole: 1, rarete: 3,
    desc: 'Les réactions élémentaires du sort suivant sont deux fois plus fortes (dégâts, durée, zone).', mods: { catalyse: 1 } },
  { id: 'rune_vampire', nom: 'Sang de lune', type: 'modif', mana: 7, delai: 40, symbole: 6, rarete: 2,
    desc: 'Chaque coup du sort suivant te rend 0,5 PV (×0,9 dégâts).', mods: { vampire: 0.5, multDegats: 0.9 } },
  { id: 'rune_retour', nom: 'Retour', type: 'modif', mana: 3, delai: 0, symbole: 37, rarete: 1,
    desc: 'Le sort suivant revient vers toi comme un boomerang (et vit plus longtemps).', mods: { retour: true, vie: 1.4 } },
  { id: 'rune_orbite', nom: 'Orbite', type: 'modif', mana: 4, delai: 0, symbole: 38, rarete: 2,
    desc: 'Le sort suivant tourne autour de toi au lieu de partir droit.', mods: { orbite: true, vie: 1.5 } },
  { id: 'rune_elan', nom: 'Élan', type: 'modif', mana: 4, delai: 20, symbole: 34, rarete: 2,
    desc: 'Plus le sort suivant vole longtemps, plus il frappe fort (+100 % par seconde).', mods: { croissance: 1 } },
  { id: 'rune_precision', nom: 'Œil du hibou', type: 'modif', mana: 5, delai: 30, symbole: 50, rarete: 1,
    desc: '+25 % de chances que le sort suivant frappe double.', mods: { critique: 25 } },
  { id: 'rune_chaos', nom: 'Chaos', type: 'modif', mana: 0, delai: -100, symbole: 0, rarete: 2,
    desc: 'Le sort suivant part n’importe où, mais frappe ×1,7.', mods: { chaos: true, multDegats: 1.7 } },
  { id: 'rune_sablier', nom: 'Sablier', type: 'modif', mana: 3, delai: 30, symbole: 175, rarete: 1,
    desc: 'Le sort suivant dure deux fois plus longtemps (projectiles, brumes, ronces, orbes).', mods: { vie: 2 } },
  { id: 'rune_recul', nom: 'Bourrasque', type: 'modif', mana: 2, delai: 0, symbole: 35, rarete: 1,
    desc: 'Le sort suivant repousse fort les Ombres touchées.', mods: { recul: 14 } },
  { id: 'rune_echo', nom: 'Écho', type: 'modif', mana: 10, delai: 100, symbole: 337, rarete: 3,
    desc: 'Le sort suivant est lancé une seconde fois, juste après (70 % des dégâts).', mods: { echo: 1 } },

  { id: 'rune_explosif', nom: 'Explosif', type: 'modif', mana: 7, delai: 60, symbole: 291, rarete: 2,
    desc: 'Le sort suivant éclate en fin de course (une explosion de plus, ×0,9 dégâts).', mods: { explosion: 22, multDegats: 0.9 } },
  { id: 'rune_venin', nom: 'Venin', type: 'modif', mana: 5, delai: 20, symbole: 146, rarete: 1,
    desc: 'Le sort suivant devient de nature et empoisonne : +100 % de ses dégâts en 2 secondes.', mods: { element: 'nature', brulure: 1 } },
  { id: 'rune_lourd', nom: 'Lourdeur', type: 'modif', mana: 10, delai: 160, symbole: 273, rarete: 1,
    desc: 'Le sort suivant frappe deux fois plus fort, mais va deux fois moins vite.', mods: { multDegats: 2, vitesse: 0.5, taille: 1.2 } },
  { id: 'rune_miroir', nom: 'Miroir', type: 'modif', mana: 6, delai: 40, symbole: 177, rarete: 2,
    desc: 'Le sort suivant part aussi dans ton dos.', mods: { miroir: true } },
  { id: 'rune_spirale', nom: 'Spirale', type: 'modif', mana: 3, delai: 10, symbole: 261, rarete: 1,
    desc: 'Le sort suivant avance en tournant en spirale, et vit plus longtemps.', mods: { spirale: 5, vie: 1.6 } },
  { id: 'rune_trop_plein', nom: 'Trop-plein', type: 'modif', mana: 8, delai: 40, symbole: 145, rarete: 2,
    desc: 'Plus ton bâton est plein de mana, plus le sort suivant frappe fort (jusqu’à ×2).', mods: { surcharge: true } },
  { id: 'rune_affute', nom: 'Fil affûté', type: 'modif', mana: 5, delai: 30, symbole: 81, rarete: 1,
    desc: '+3 dégâts et +35 % de chances que le sort suivant frappe double.', mods: { degats: 3, critique: 35 } },
  { id: 'rune_sang', nom: 'Pacte de sang', type: 'modif', mana: 0, delai: 20, symbole: 48, rarete: 3, exclusive: true,
    desc: 'Le sort suivant frappe ×2,2, mais chaque tir te coûte 2 PV.', mods: { multDegats: 2.2, sang: 2 } },

  // v1.8
  { id: 'rune_salve', nom: 'Mitraille', type: 'modif', mana: 14, delai: 140, symbole: 99, rarete: 2,
    desc: 'Le sort suivant est lancé quatre fois d’affilée (×0,55 dégâts, puis un peu moins).', mods: { echo: 3, multDegats: 0.55 } },
  { id: 'rune_titan', nom: 'Titan', type: 'modif', mana: 24, delai: 320, symbole: 93, rarete: 3,
    desc: 'Le sort suivant est trois fois plus gros et frappe ×2,5, mais il est lent et cher.', mods: { taille: 3, multDegats: 2.5, vitesse: 0.5 } },
  { id: 'rune_mitose', nom: 'Mitose', type: 'modif', mana: 14, delai: 90, symbole: 89, rarete: 3,
    desc: 'Le projectile suivant se dédouble à chaque Ombre touchée, et ses doubles aussi, sur deux générations (×0,7 dégâts à chaque fois).', mods: { mitose: 2 } },
  { id: 'rune_gravite', nom: 'Gravité', type: 'modif', mana: 8, delai: 50, symbole: 257, rarete: 2,
    desc: 'Le projectile suivant attire les Ombres vers lui en volant.', mods: { gravite: 60 } },
  { id: 'rune_trainee', nom: 'Traînée de braises', type: 'modif', mana: 9, delai: 50, symbole: 324, rarete: 2,
    desc: 'Le projectile suivant laisse des braises derrière lui, qui brûlent les Ombres pendant une seconde et demie.', mods: { trainee: 0.35 } },
  { id: 'rune_couperet', nom: 'Couperet', type: 'modif', mana: 6, delai: 30, symbole: 90, rarete: 2,
    desc: 'Le sort suivant frappe deux fois plus fort les Ombres à moins de 40 % de leurs PV.', mods: { execution: 1 } },
  { id: 'rune_cascade', nom: 'Cascade', type: 'modif', mana: 12, delai: 60, symbole: 178, rarete: 3,
    desc: 'Le sort enchaîné au sort suivant part trois fois de plus, à chaque nouvelle Ombre touchée. À poser devant un sort qui perce ou rebondit.', mods: { cascade: 3 } },
  { id: 'rune_heritage', nom: 'Héritage', type: 'modif', mana: 8, delai: 40, symbole: 186, rarete: 3,
    desc: 'Le sort suivant se brise en deux éclats de plus, et ses éclats de fission portent aussi le sort enchaîné.', mods: { heritage: true, fission: 2 } },

  // ─── Halos : ils changent TOUS les sorts posés à leur droite dans le bâton ───
  { id: 'rune_halo_force', nom: 'Halo de force', type: 'halo', mana: 10, delai: 80, symbole: 132, rarete: 2,
    desc: 'Tous les sorts à droite du halo frappent ×1,25.', mods: { multDegats: 1.25 } },
  { id: 'rune_halo_braise', nom: 'Halo de braise', type: 'halo', mana: 8, delai: 40, symbole: 235, rarete: 2,
    desc: 'Tous les sorts à droite du halo deviennent de braise et brûlent un peu (+30 %).', mods: { element: 'braise', brulure: 0.3 } },
  { id: 'rune_halo_givre', nom: 'Halo de givre', type: 'halo', mana: 8, delai: 40, symbole: 181, rarete: 2,
    desc: 'Tous les sorts à droite du halo deviennent de givre et ralentissent.', mods: { element: 'givre', ralentit: 400 } },
  { id: 'rune_halo_vent', nom: 'Halo du vent', type: 'halo', mana: 6, delai: -30, symbole: 34, rarete: 2,
    desc: 'Tous les sorts à droite du halo filent 40 % plus vite et traversent une Ombre de plus.', mods: { vitesse: 1.4, perce: 1 } },
  { id: 'rune_halo_lune', nom: 'Halo de lune', type: 'halo', mana: 12, delai: 60, symbole: 133, rarete: 3, exclusive: true,
    desc: 'Tous les sorts à droite du halo cherchent les Ombres tout seuls, avec +10 % de coups doubles.', mods: { chercheur: true, critique: 10 } },
  { id: 'rune_halo_double', nom: 'Halo jumeau', type: 'halo', mana: 22, delai: 140, symbole: 341, rarete: 3, exclusive: true,
    desc: 'Tous les sorts à droite du halo partent en un exemplaire de plus (×0,8 dégâts chacun).', mods: { eventail: 1, multDegats: 0.8 } },

  // ─── Multi-lancer ──────────────────────────────────────────────────
  { id: 'rune_double', nom: 'Double', type: 'multi', mana: 2, delai: 0, symbole: 338, rarete: 2, tire: 2,
    desc: 'Les deux sorts suivants partent ensemble.' },
  { id: 'rune_triple', nom: 'Triple', type: 'multi', mana: 4, delai: 60, symbole: 339, rarete: 3, tire: 3,
    desc: 'Les trois sorts suivants partent ensemble.' },
  { id: 'rune_quadruple', nom: 'Quadruple', type: 'multi', mana: 8, delai: 120, symbole: 340, rarete: 3, tire: 4,
    desc: 'Les quatre sorts suivants partent ensemble. Attention au mana !' },
  { id: 'rune_choeur', nom: 'Grand chœur', type: 'multi', mana: 16, delai: 260, symbole: 183, rarete: 3, exclusive: true, tire: 99,
    desc: 'Tous les sorts à sa droite partent ensemble, d’un seul coup. Il faut un énorme bâton pour le payer.' },

  // ─── Déclencheurs : posés ENTRE deux sorts, le second naît du premier (v1.8 ; avant, ils se posaient devant les deux) ───
  { id: 'rune_declencheur', nom: 'Déclencheur', type: 'declencheur', mana: 6, delai: 40, symbole: 62, rarete: 2, declencheur: 'impact',
    desc: 'À poser entre deux sorts : quand celui de gauche touche une Ombre, celui de droite part de cette Ombre.' },
  { id: 'rune_minuteur', nom: 'Minuteur', type: 'declencheur', mana: 5, delai: 40, symbole: 343, rarete: 2, declencheur: 'minuteur',
    desc: 'À poser entre deux sorts : une demi-seconde après le départ de celui de gauche (ou à sa fin), celui de droite part de là où il se trouve.' },
  { id: 'rune_testament', nom: 'Testament', type: 'declencheur', mana: 5, delai: 40, symbole: 9, rarete: 2, declencheur: 'fin',
    desc: 'À poser entre deux sorts : quand celui de gauche s’éteint, celui de droite prend sa place.' },
  { id: 'rune_dernier_souffle', nom: 'Dernier souffle', type: 'declencheur', mana: 9, delai: 60, symbole: 51, rarete: 3, declencheur: 'mort',
    desc: 'À poser entre deux sorts : chaque Ombre dissipée par celui de gauche lance celui de droite (six fois au plus). Les foules explosent.' },
  { id: 'rune_semeur', nom: 'Semeur', type: 'declencheur', mana: 12, delai: 80, symbole: 196, rarete: 3, declencheur: 'semeur',
    desc: 'À poser entre deux sorts : celui de gauche sème celui de droite tout le long de son chemin, trois fois par seconde (six au plus, ×0,6 dégâts).' },

  // ─── Runes du bâton ────────────────────────────────────────────────
  { id: 'rune_offrande', nom: 'Offrande de lumière', type: 'modif', mana: -30, delai: 220, symbole: 291, rarete: 2,
    desc: 'Rend 30 de mana au bâton, mais allonge le tir. Le sort suivant n’est pas changé.', mods: {} },
  { id: 'rune_eclair', nom: 'Vif-argent', type: 'modif', mana: 3, delai: -160, recharge: -120, symbole: 336, rarete: 3,
    desc: 'Le bâton tire beaucoup plus vite et se recharge plus tôt (le sort suivant n’est pas changé).', mods: {} },

  // ─── Runes passives : elles ne se lancent pas, elles agissent tant qu'elles sont dans le bâton ───
  { id: 'rune_source', nom: 'Source de mana', type: 'passif', mana: 0, delai: 0, symbole: 309, rarete: 1,
    desc: 'Tant qu’elle est dans le bâton : +40 de mana et +8 de mana par seconde.', passif: { mana: 40, regen: 8 } },
  { id: 'rune_vigueur', nom: 'Vigueur', type: 'passif', mana: 0, delai: 0, symbole: 16, rarete: 1,
    desc: 'Tant qu’elle est dans le bâton : +25 PV maximum.', passif: { pv: 25 } },
  { id: 'rune_trefle', nom: 'Trèfle runique', type: 'passif', mana: 0, delai: 0, symbole: 189, rarete: 1,
    desc: 'Tant qu’elle est dans le bâton : +12 % de chances que chaque sort frappe double.', passif: { critique: 12 } },
  { id: 'rune_cadence', nom: 'Cadence', type: 'passif', mana: 0, delai: 0, symbole: 179, rarete: 2,
    desc: 'Tant qu’elle est dans le bâton : le bâton tire 12 % plus vite.', passif: { cadence: 0.12 } },
  { id: 'rune_ampli', nom: 'Amplificateur', type: 'passif', mana: 0, delai: 0, symbole: 207, rarete: 2,
    desc: 'Tant qu’elle est dans le bâton : tous les sorts frappent 15 % plus fort.', passif: { degats: 0.15 } },
];

export const RUNE: Record<string, Rune> = Object.fromEntries(RUNES.map((r) => [r.id, r]));

/** Couleur du cadre de l'icône, selon le type de rune. */
export const COULEUR_TYPE: Record<TypeRune, string> = { sort: '#e0a53c', modif: '#5aa0d8', halo: '#35c4b5', multi: '#6cc070', declencheur: '#d872c0', passif: '#b8a2ff' };
export const NOM_TYPE: Record<TypeRune, string> = { sort: 'Sort', modif: 'Modification', halo: 'Halo', multi: 'Multi-lancer', declencheur: 'Déclencheur', passif: 'Passive' };
export const NOM_TYPES: Record<TypeRune, string> = { sort: 'Sorts', modif: 'Modifications', halo: 'Halos', multi: 'Multi-lancers', declencheur: 'Déclencheurs', passif: 'Passives' };
export const ORDRE_TYPES: TypeRune[] = ['sort', 'modif', 'halo', 'multi', 'declencheur', 'passif'];

// ─── Rangs : trois runes pareilles se fondent en une rune plus forte ───
export const RANG_MAX = 5;
export const CHIFFRE_RANG = ['', 'I', 'II', 'III', 'IV', 'V'];
/** Dégâts d'un sort, effet d'une autre rune, mana et délai selon le rang (index 0 : rang I). */
export const FORCE_RANG = [1, 1.7, 2.8, 4.5, 7];
export const EFFET_RANG = [1, 1.5, 2, 2.6, 3.3];
const MANA_SORT_RANG = [1, 0.9, 0.8, 0.7, 0.6];
const MANA_RANG = [1, 0.8, 0.6, 0.45, 0.3];
const DELAI_RANG = [1, 0.8, 0.6, 0.45, 0.35];
/** Éveil : une rune gagne un cran au rang III, et un autre au rang V. */
export function eveilRang(rang: number) { return rang >= 5 ? 2 : rang >= 3 ? 1 : 0; }
export function baseRune(id: string) { return id.split('@')[0]; }
export function rangRune(id: string) { const r = Number(id.split('@')[1]); return r >= 2 ? Math.min(RANG_MAX, Math.floor(r)) : 1; }
export function idRang(base: string, rang: number) { return rang > 1 ? `${base}@${Math.min(RANG_MAX, rang)}` : base; }
/** Toutes les runes, rangs compris (pour les ressources et les icônes). */
export function tousLesIdsRunes() { return RUNES.flatMap((r) => Array.from({ length: RANG_MAX }, (_, k) => idRang(r.id, k + 1))); }

/** Renforce des modifications : les bonus montent, les malus baissent. */
function renforcer(m: Partial<Mods>, f: number, eveil: number): Partial<Mods> {
  const x: Partial<Mods> = { ...m };
  const plus = (v: number | undefined) => (v === undefined ? undefined : v * f);
  const mult = (v: number | undefined) => (v === undefined || v === 1 ? v : v > 1 ? 1 + (v - 1) * f : 1 - (1 - v) / f);
  x.degats = plus(m.degats); x.ralentit = plus(m.ralentit); x.brulure = plus(m.brulure); x.vampire = plus(m.vampire);
  x.croissance = plus(m.croissance); x.critique = plus(m.critique); x.recul = plus(m.recul); x.catalyse = plus(m.catalyse);
  x.explosion = plus(m.explosion); x.trainee = plus(m.trainee); x.gravite = plus(m.gravite); x.execution = plus(m.execution);
  if (m.cascade !== undefined) x.cascade = Math.round(m.cascade * f);
  if (m.perce !== undefined) x.perce = Math.round(m.perce * f);
  if (m.rebonds !== undefined) x.rebonds = Math.round(m.rebonds * f);
  x.multDegats = mult(m.multDegats); x.vitesse = mult(m.vitesse); x.vie = mult(m.vie); x.taille = mult(m.taille);
  // Éveil : ce qui se compte en copies gagne un exemplaire au rang III, un autre au rang V.
  for (const k of ['eventail', 'anneau', 'fission', 'echo', 'mitose'] as const) if (m[k]) x[k] = m[k]! + eveil;
  for (const k of Object.keys(x) as (keyof Mods)[]) if (x[k] === undefined) delete x[k];
  return x;
}

/** Ce que l'éveil (rang III, puis V) donne à un sort, selon sa forme. */
function eveilSort(s: SortRunique, n: number): { mods: Partial<Mods>; texte: string } {
  const de = (k: number, un: string, plusieurs = `${un}s`) => `${k} ${k > 1 ? plusieurs : un} de plus`;
  switch (s.forme) {
    case 'onde': return { mods: { echo: n }, texte: de(n, 'vague') };
    case 'chaine': return { mods: { rebonds: 3 * n }, texte: de(3 * n, 'saut') };
    case 'rayon': return { mods: { eventail: 2 * n }, texte: de(2 * n, 'rayon') };
    case 'zone': return { mods: { eventail: n, taille: 1 + 0.2 * n }, texte: `${de(n, 'nuage')}, et plus grand` };
    case 'chute': return { mods: { eventail: n }, texte: `${de(n, 'chute')}, sur une autre Ombre` };
    case 'orbite': return { mods: { eventail: n }, texte: de(n, 'orbe') };
    case 'piege': return { mods: { eventail: n }, texte: de(n, 'piège') };
    case 'familier': return { mods: { eventail: n }, texte: `${de(n, 'invocation')}, et autant de tirs en plus` };
    default: return { mods: { eventail: n }, texte: de(n, 'projectile') };
  }
}

const virgule = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
const CACHE_RANGS = new Map<string, Rune>();
/** La rune d'un id, rang compris (« rune_etincelle@2 » : Étincelle II). null si l'id est inconnu. */
export function runeDe(id: string | null | undefined): Rune | null {
  if (!id) return null;
  const b = RUNE[baseRune(id)];
  if (!b) return null;
  const rang = rangRune(id);
  if (rang === 1) return b;
  const deja = CACHE_RANGS.get(id);
  if (deja) return deja;
  const k = rang - 1, f = EFFET_RANG[k], force = FORCE_RANG[k], eveil = eveilRang(rang);
  const r: Rune = { ...b, id: idRang(b.id, rang), base: b.id, rang, nom: `${b.nom} ${CHIFFRE_RANG[rang]}` };
  r.mana = b.mana >= 0 ? Math.round(b.mana * (b.type === 'sort' ? MANA_SORT_RANG : MANA_RANG)[k]) : Math.round(b.mana * f);
  r.delai = b.delai > 0 ? Math.round(b.delai * DELAI_RANG[k]) : Math.round(b.delai * (1 + 0.25 * k));
  if (b.recharge) r.recharge = b.recharge > 0 ? Math.round(b.recharge * DELAI_RANG[k]) : Math.round(b.recharge * (1 + 0.25 * k));
  let plus = '';
  if (b.sort) {
    const fois = (v: number) => Math.round(v * force * 10) / 10;
    r.sort = { ...b.sort, degats: fois(b.sort.degats) };
    if (b.sort.tir) r.sort.tir = { ...b.sort.tir, degats: fois(b.sort.tir.degats) };
    if (b.sort.zap) r.sort.zap = { ...b.sort.zap, degats: fois(b.sort.zap.degats) };
    if (eveil) { const e = eveilSort(b.sort, eveil); r.mods = e.mods; plus = ` Éveillée : ${e.texte}.`; }
  } else if (b.mods) r.mods = renforcer(b.mods, f, eveil);
  if (b.tire && b.tire < 99 && eveil) { r.tire = b.tire + eveil; plus = ` Éveillée : ${r.tire} sorts partent ensemble.`; }
  if (b.passif) r.passif = Object.fromEntries(Object.entries(b.passif).map(([c, v]) => [c, Math.round(v * f * 1000) / 1000])) as EffetPassif;
  const gain = b.type === 'sort' ? `dégâts ×${virgule(force)}, ` : b.mods && Object.keys(b.mods).length || b.passif ? `effet ×${virgule(f)}, ` : '';
  r.desc = `${b.desc} Rang ${CHIFFRE_RANG[rang]} : ${gain}moins de mana et de délai.${plus}`;
  CACHE_RANGS.set(id, r);
  return r;
}

/** Ce que donnent les runes passives d'une suite. */
export function passifsDe(suite: (string | null)[]): Required<EffetPassif> {
  const t = { mana: 0, regen: 0, cadence: 0, degats: 0, pv: 0, critique: 0 };
  for (const id of suite) {
    const p = runeDe(id)?.passif;
    if (!p) continue;
    for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += p[k] ?? 0;
  }
  t.cadence = Math.min(0.6, t.cadence);
  return t;
}

/** Les caractéristiques d'un bâton runique. Sans bâton équipé, on a la Branche de rêve. */
export interface StatsBaton {
  nom: string;
  emplacements: number;
  mana: number;
  regen: number;        // mana par seconde
  delai: number;        // ms entre deux tirs
  recharge: number;     // ms quand la suite recommence
  lancer: number;       // sorts lancés par tir (avant multi-lancer)
  melange?: boolean;    // l'ordre des runes est tiré au hasard à chaque recharge
  // v1.3 : les bâtons rigolos et les livres de sorts ont chacun une règle à eux.
  livre?: boolean;      // un livre de sorts (dans la main, à la place d'un bâton)
  regle?: string;       // la règle, en une phrase (atelier, fiche)
  soinTour?: number;    // PV rendus à chaque fin de tour
  fourche?: number;     // chaque tir part en autant de branches (dégâts partagés)
  farce?: number;       // un tir sur N est gratuit et part deux fois
  viseMarche?: boolean; // tire là où l'on marche, sans viser
  manaParOmbre?: number; // mana rendu par Ombre dissipée
  prisme?: boolean;     // tous les sorts changent d'élément à chaque tir
  dos?: boolean;        // chaque tir part aussi derrière soi
  melangeTir?: boolean; // rebat les runes avant chaque tir (pas de recharge)
  echo?: number;        // chaque tir se relance un peu plus tard, à cette force
  sang?: number;        // pas de mana : chaque tir coûte (mana × sang) PV
  force?: number;       // v1.8 : multiplicateur de dégâts des améliorations (src/data/batons.ts)
}
export const BATON_DE_BASE: StatsBaton = { nom: 'Branche de rêve', emplacements: 3, mana: 60, regen: 22, delai: 300, recharge: 700, lancer: 1 };
export const BATONS: Record<string, StatsBaton> = {
  baton_novice: { nom: 'Bâton du novice', emplacements: 4, mana: 80, regen: 26, delai: 260, recharge: 600, lancer: 1 },
  baton_cerisier: { nom: 'Bâton de cerisier', emplacements: 5, mana: 110, regen: 32, delai: 230, recharge: 520, lancer: 1 },
  baton_colibri: { nom: 'Baguette du colibri', emplacements: 4, mana: 90, regen: 48, delai: 70, recharge: 260, lancer: 1 },
  baton_spectral: { nom: 'Bâton spectral', emplacements: 6, mana: 150, regen: 38, delai: 200, recharge: 480, lancer: 1 },
  baton_cristal: { nom: 'Bâton de cristal', emplacements: 8, mana: 200, regen: 50, delai: 170, recharge: 420, lancer: 1 },
  baton_fou: { nom: 'Bâton du rêveur fou', emplacements: 12, mana: 140, regen: 44, delai: 110, recharge: 900, lancer: 1, melange: true },
  baton_jumeau: { nom: 'Bâton jumeau', emplacements: 7, mana: 180, regen: 46, delai: 220, recharge: 520, lancer: 2 },
  baton_lueur: { nom: 'Bâton de lueur', emplacements: 10, mana: 320, regen: 70, delai: 140, recharge: 360, lancer: 2 },
  // v1.3 : bâtons rigolos.
  baton_pain: { nom: 'Baguette de pain', emplacements: 5, mana: 100, regen: 30, delai: 240, recharge: 560, lancer: 1, soinTour: 3,
    regle: 'Croustillante : chaque tour complet te rend 3 PV.' },
  baton_fourche: { nom: 'Fourche du jardinier', emplacements: 5, mana: 130, regen: 36, delai: 260, recharge: 600, lancer: 1, fourche: 3,
    regle: 'Chaque tir part en trois branches, chacune à 45 % des dégâts.' },
  baton_flute: { nom: 'Flûte du farceur', emplacements: 6, mana: 140, regen: 38, delai: 210, recharge: 520, lancer: 1, farce: 5,
    regle: 'Un tir sur cinq est gratuit et part deux fois. Pouet.' },
  baton_houlette: { nom: 'Houlette du berger', emplacements: 7, mana: 170, regen: 44, delai: 190, recharge: 460, lancer: 1, viseMarche: true,
    regle: 'Ne vise pas : elle tire là où tu marches. +60 % de dégâts pour la peine.' },
  baton_sucre: { nom: 'Sucre d’orge', emplacements: 7, mana: 320, regen: 6, delai: 170, recharge: 420, lancer: 1, manaParOmbre: 7,
    regle: 'Le mana remonte à peine tout seul, mais chaque Ombre dissipée en rend 7.' },
  baton_arc_en_ciel: { nom: 'Baguette arc-en-ciel', emplacements: 6, mana: 150, regen: 40, delai: 200, recharge: 500, lancer: 1, prisme: true,
    regle: 'Tous ses sorts changent d’élément à chaque tir : les réactions pleuvent.' },
  baton_plumeau: { nom: 'Plumeau', emplacements: 6, mana: 160, regen: 42, delai: 220, recharge: 520, lancer: 1, dos: true,
    regle: 'Chaque tir part aussi derrière toi, pour épousseter.' },
  // v1.3 : livres de sorts, une autre façon de lire les runes.
  livre_rafales: { nom: 'Livre des rafales', emplacements: 6, mana: 280, regen: 46, delai: 60, recharge: 2400, lancer: 99, livre: true,
    regle: 'Lit toute sa page d’un coup, puis tourne la page lentement.' },
  livre_hasard: { nom: 'Livre des hasards', emplacements: 8, mana: 160, regen: 44, delai: 230, recharge: 0, lancer: 1, melangeTir: true, livre: true,
    regle: 'Rebat ses pages avant chaque tir : chaque sort tombe au hasard, avec ce qui le précède. Jamais de recharge.' },
  livre_echos: { nom: 'Livre des échos', emplacements: 6, mana: 200, regen: 30, delai: 260, recharge: 560, lancer: 1, echo: 0.6, livre: true,
    regle: 'Chaque tir se relance 0,35 s plus tard à 60 %, mais le mana remonte lentement.' },
  livre_sang: { nom: 'Livre de sang', emplacements: 7, mana: 0, regen: 0, delai: 200, recharge: 480, lancer: 1, sang: 0.12, livre: true,
    regle: 'Pas de mana : chaque tir coûte des PV (12 % de son prix en mana). +80 % de dégâts et +40 PV.' },
};

/** Runes de songe ramassées pendant une nuit : au plus tant d'emplacements en plus. */
export const EMPLACEMENTS_SONGE_MAX = 4;

/** Une suite de runes lue par le bâton : un sort et ce qui le change, ou un groupe lancé ensemble. */
export interface Noeud {
  sort?: Rune;
  groupe?: Noeud[];
  mods: Mods;
  charge?: { quand: Declenchement; noeud: Noeud };
}

export interface Lecture { noeuds: Noeud[]; mana: number; delai: number; recharge: number; index: number; boucle: boolean; lues: number }

/**
 * Lit les runes à partir de `index`, comme le bâton le fait pour un tir. Sans effet de bord : la scène et l'aperçu
 * du grimoire s'en servent tous les deux. `boucle` : la suite est arrivée au bout (le bâton se recharge).
 */
export function lireTir(suite: (string | null)[], index: number, lancer: number, coutMana?: (id: string) => number): Lecture {
  const n = suite.length;
  let i = index, boucle = false, lues = 0, tours = 0;
  const lecture: Lecture = { noeuds: [], mana: 0, delai: 0, recharge: 0, index, boucle: false, lues: 0 };
  // Halos : chaque sort reçoit les halos posés à sa gauche dans le bâton.
  const halos: Mods[] = [];
  let cumul = { ...MODS_VIDES };
  for (let k = 0; k < n; k++) {
    halos.push(cumul);
    const h = runeDe(suite[k]);
    if (h?.type === 'halo') cumul = fusionner(cumul, h.mods ?? {});
  }
  let position = 0;
  const suivante = (): Rune | null => {
    while (tours < 2) {
      if (i >= n) { i = 0; boucle = true; tours++; if (tours >= 2) return null; }
      position = i;
      const id = suite[i++];
      lues++;
      if (lues > n * 2 + 4) return null;
      const r = runeDe(id);
      if (r && r.type !== 'passif') return r;
    }
    return null;
  };
  const payer = (r: Rune) => {
    lecture.mana += coutMana ? r.mana * coutMana(r.base ?? r.id) : r.mana;
    lecture.delai += r.delai;
    lecture.recharge += r.recharge ?? 0;
  };
  const muette = (id: string | null) => { const r = runeDe(id); return !r || r.type === 'passif'; };
  /** Un déclencheur juste après ce nœud (cases vides et passives ignorées) : il porte ce qui vient ensuite. */
  const enchainer = (n: Noeud, profondeur: number) => {
    let k = i;
    while (k < suite.length && muette(suite[k])) k++;
    const d = runeDe(suite[k]);
    if (k >= suite.length || d?.type !== 'declencheur' || profondeur > 16) return;
    if (!suite.slice(k + 1).some((id) => runeDe(id)?.type === 'sort')) return;
    lues += k + 1 - i;
    i = k + 1;
    payer(d);
    const charge = lire(profondeur + 1);
    if (charge) porter(n, { quand: d.declencheur ?? 'impact', noeud: charge });
  };
  /** `laisser` : dernier sort d'un groupe ; le déclencheur qui le suit est pour tout le groupe. */
  const lire = (profondeur: number, laisser = false): Noeud | null => {
    let mods = { ...MODS_VIDES };
    for (;;) {
      const r = suivante();
      if (!r) return null;
      // Un déclencheur sans sort à sa gauche ne fait rien (l'atelier le dit).
      if (r.type === 'declencheur') continue;
      payer(r);
      if (r.type === 'modif') { mods = fusionner(mods, r.mods ?? {}); continue; }
      if (r.type === 'halo') continue;
      let noeud: Noeud;
      if (r.type === 'sort') noeud = { sort: r, mods: fusionner(fusionner(halos[position], r.mods ?? {}), mods) };
      else {
        const groupe: Noeud[] = [], tire = r.tire ?? 2;
        for (let k = 0; k < tire; k++) {
          // Grand chœur : jusqu'au bout du bâton, sans repartir au début.
          if (tire >= 99 && k > 0 && !suite.slice(i).some((id) => runeDe(id)?.type === 'sort')) break;
          const dernier = tire < 99 && k === tire - 1;
          const x = lire(profondeur + 1, dernier);
          if (x) groupe.push(x);
        }
        if (!groupe.length) return null;
        noeud = { groupe, mods };
      }
      if (!laisser) enchainer(noeud, profondeur);
      return noeud;
    }
  };
  for (let k = 0; k < Math.max(1, lancer); k++) {
    if (boucle && k > 0) break;
    const x = lire(0);
    if (x) lecture.noeuds.push(x);
    else break;
  }
  lecture.mana = Math.round(lecture.mana);
  // Après ce tir, il ne reste que des cases vides ou des passives : le bâton a fini son tour, il recharge.
  if (i < n && suite.slice(i).every((id) => muette(id) || runeDe(id)!.type === 'declencheur')) i = n;
  lecture.index = i >= n ? 0 : i;
  lecture.boucle = boucle || i >= n;
  lecture.lues = lues;
  return lecture;
}

/** Un groupe qui porte une charge : chaque sort du groupe la porte, sauf ceux qui en ont déjà une. */
function porter(n: Noeud, charge: { quand: Declenchement; noeud: Noeud }) {
  if (n.groupe) for (const x of n.groupe) porter(x, charge);
  else n.charge ??= charge;
}

/**
 * Avant la v1.8, un déclencheur se posait devant les deux sorts (Testament, A, B). Il se pose maintenant entre eux
 * (A, Testament, B). Remet une vieille suite dans le nouvel ordre : les mêmes runes, les mêmes effets, les cases vides en place.
 */
export function suiteVersEntreDeux(suite: (string | null)[]): (string | null)[] {
  const places = suite.map((id, k) => ({ id, k })).filter((x) => { const r = runeDe(x.id); return r && r.type !== 'passif'; });
  const jetons = places.map((x) => x.id!);
  let i = 0;
  const aUnSort = (l: string[]) => l.some((id) => runeDe(id)?.type === 'sort');
  const unite = (): string[] => {
    const avant: string[] = [];
    while (i < jetons.length) {
      const id = jetons[i++], r = runeDe(id)!;
      if (r.type === 'modif' || r.type === 'halo') { avant.push(id); continue; }
      if (r.type === 'sort') return [...avant, id];
      if (r.type === 'multi') { const l = [...avant, id]; for (let k = 0; k < (r.tire ?? 2) && i < jetons.length; k++) l.push(...unite()); return l; }
      const porteur = unite(), charge = unite();
      return aUnSort(porteur) && aUnSort(charge) ? [...avant, ...porteur, id, ...charge] : [...avant, id, ...porteur, ...charge];
    }
    return avant;
  };
  const ordre: string[] = [];
  while (i < jetons.length) ordre.push(...unite());
  const res = [...suite];
  places.forEach((x, k) => { res[x.k] = ordre[k]; });
  return res;
}

/** Ce que veut dire un déclencheur, en deux mots (aperçu). */
export const NOM_DECLENCHEMENT: Record<Declenchement, string> = {
  impact: 'au contact', fin: 'à la fin', minuteur: 'après 0,5 s', mort: 'à chaque Ombre dissipée', semeur: 'en chemin',
};

/** Description courte d'un nœud, pour l'aperçu du grimoire. */
export function decrireNoeud(n: Noeud): string {
  if (n.groupe) return `[${n.groupe.map(decrireNoeud).join(' + ')}]`;
  const m = n.mods;
  const bouts: string[] = [];
  if (m.multDegats !== 1 || m.degats) bouts.push(`dégâts ×${(m.multDegats).toFixed(2).replace(/\.?0+$/, '')}${m.degats ? ` +${m.degats}` : ''}`);
  if (m.eventail) bouts.push(`×${m.eventail + 1} en éventail`);
  if (m.anneau) bouts.push(`×${m.anneau + 1} en couronne`);
  if (m.perce) bouts.push(`perce +${m.perce}`);
  if (m.rebonds) bouts.push(`rebonds +${m.rebonds}`);
  if (m.chercheur) bouts.push('chercheur');
  if (m.fission) bouts.push(`fission ${m.fission}`);
  if (m.retour) bouts.push('retour');
  if (m.orbite) bouts.push('orbite');
  if (m.element) bouts.push(NOM_ELEMENT[m.element].toLowerCase());
  if (m.echo) bouts.push(`écho ×${m.echo}`);
  if (m.chaos) bouts.push('chaos');
  if (m.explosion) bouts.push('explose');
  if (m.miroir) bouts.push('miroir');
  if (m.spirale) bouts.push('spirale');
  if (m.surcharge) bouts.push('trop-plein');
  if (m.sang) bouts.push(`−${m.sang} PV`);
  if (m.cascade) bouts.push(`cascade +${m.cascade}`);
  if (m.heritage) bouts.push('héritage');
  if (m.trainee) bouts.push('traînée');
  if (m.gravite) bouts.push('attire');
  if (m.mitose) bouts.push(`mitose ${m.mitose}`);
  if (m.execution) bouts.push('couperet');
  if (m.brulure) bouts.push(`brûle +${Math.round(m.brulure * 100)} %`);
  if (m.critique) bouts.push(`double ${Math.round(m.critique)} %`);
  const nom = n.sort!.nom + (bouts.length ? ` (${bouts.join(', ')})` : '');
  if (!n.charge) return nom;
  return `${nom} → ${NOM_DECLENCHEMENT[n.charge.quand]} : ${decrireNoeud(n.charge.noeud)}`;
}
