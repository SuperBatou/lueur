// Ce qui rend une nuit vivante : les objets de nuit (coffres), les faveurs des autels, les pactes, les événements et les lieux de la carte.
// Tout ce qui est ici ne vaut que pour la nuit en cours : on n'en rapporte rien au Bourg (l'équilibre permanent n'en dépend pas).
// La logique est dans src/monde/vie-songe.ts, l'affichage dans src/ui/nuit-ui.ts.
import type { SongeId } from './songes.ts';

// ─── Raretés et chance ───────────────────────────────────────────────────
export type Rarete = 0 | 1 | 2 | 3;
export const NOM_RARETE = ['Commun', 'Rare', 'Épique', 'Légendaire'];
export const COULEUR_RARETE = ['#d8d2ea', '#7fc4ff', '#d59bff', '#ffd36b'];

/** Tire une rareté. `chance` vaut 1 sans bonus : plus elle monte, plus le rare devient courant. */
export function tirerRarete(chance: number, mini: Rarete = 0, hasard = Math.random): Rarete {
  const c = Math.max(0.2, chance);
  const poids = [62, 27 * c, 9 * c ** 1.7, 2 * c ** 2.2].map((p, i) => (i < mini ? 0 : p));
  let v = hasard() * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 4; i++) { v -= poids[i]; if (v < 0) return i as Rarete; }
  return 3;
}

/** Un coffre offert contient 1, 3 ou 5 objets. */
export function tirerNombre(chance: number, hasard = Math.random): 1 | 3 | 5 {
  const v = hasard();
  const cinq = Math.min(0.2, 0.04 * chance), trois = Math.min(0.5, 0.2 * chance);
  return v < cinq ? 5 : v < cinq + trois ? 3 : 1;
}

// ─── Les objets de nuit ──────────────────────────────────────────────────
/** Ce qui s'ajoute au profil du songe (mêmes unités que ProfilSonge). `pv` et `pvPct` touchent les PV maximum. */
export interface EffetNuit {
  pv?: number; pvPct?: number; vitesse?: number; degats?: number; recharge?: number; regen?: number; protection?: number;
  projectiles?: number; aimant?: number; xp?: number; zone?: number; critique?: number; esquive?: number; chance?: number; soin?: number;
  mana?: number; perce?: number;
}
export type CleEffet = keyof EffetNuit;
export type ObjetNuitId = 'plume' | 'coeur_cousu' | 'piece_trouee' | 'aiguille' | 'fil_rouge' | 'grelot' | 'the_tiede' | 'trefle_papier'
  | 'bougie_noire' | 'miroir_poche' | 'sablier_fele' | 'bouillotte' | 'lanterne' | 'ressort'
  | 'oreiller' | 'dent_ogre' | 'coeur_glouton' | 'metronome' | 'bulle' | 'couronne' | 'cle_or' | 'lune_poche' | 'peluche' | 'de_truque';
export interface ObjetNuit { id: ObjetNuitId; nom: string; desc: string; rarete: Rarete; icone: number; effet?: EffetNuit; unique?: boolean }

export const OBJETS_NUIT: ObjetNuit[] = [
  { id: 'plume', nom: 'Plume de rêve', desc: '+6 % de vitesse', rarete: 0, icone: 282, effet: { vitesse: 6 } },
  { id: 'coeur_cousu', nom: 'Cœur recousu', desc: '+12 PV maximum', rarete: 0, icone: 16, effet: { pv: 12 } },
  { id: 'piece_trouee', nom: 'Bourse trouée', desc: '+20 % de lunes ramassées', rarete: 0, icone: 198 },
  { id: 'aiguille', nom: 'Aiguille d’argent', desc: '+7 % de dégâts', rarete: 0, icone: 83, effet: { degats: 7 } },
  { id: 'fil_rouge', nom: 'Pelote rouge', desc: '+4 % de coups doubles', rarete: 0, icone: 278, effet: { critique: 4 } },
  { id: 'grelot', nom: 'Collier à grelots', desc: '+25 % de portée de ramassage', rarete: 0, icone: 134, effet: { aimant: 25 } },
  { id: 'the_tiede', nom: 'Thé tiède', desc: '+0,4 PV par seconde', rarete: 0, icone: 254, effet: { regen: 0.4 } },
  { id: 'trefle_papier', nom: 'Trèfle de papier', desc: '+12 % de chance : coffres plus riches', rarete: 0, icone: 189, effet: { chance: 12 } },

  { id: 'bougie_noire', nom: 'Bougie noire', desc: '12 % des Ombres dissipées explosent', rarete: 1, icone: 171 },
  { id: 'miroir_poche', nom: 'Miroir de poche', desc: '+7 % d’esquive', rarete: 1, icone: 177, effet: { esquive: 7 } },
  { id: 'sablier_fele', nom: 'Sablier fêlé', desc: 'À chaque niveau, les Ombres proches gèlent 2 s de plus', rarete: 1, icone: 175 },
  { id: 'bouillotte', nom: 'Piment du soir', desc: 'Sous la moitié de tes PV : +25 % de dégâts', rarete: 1, icone: 235 },
  { id: 'lanterne', nom: 'Lanterne d’orage', desc: 'Foudroie une Ombre proche toutes les 4 s (une de plus par lanterne)', rarete: 1, icone: 169 },
  { id: 'ressort', nom: 'Coup de tonnerre', desc: 'Quand tu es touché, une onde frappe et repousse les Ombres', rarete: 1, icone: 8 },

  { id: 'oreiller', nom: 'Œuf de tempête', desc: 'Toutes les 40 Ombres dissipées, une grande onde part de toi', rarete: 2, icone: 246 },
  { id: 'dent_ogre', nom: 'Dent d’ogre', desc: '+35 % de dégâts aux champions, aux Ombres majeures et aux boss', rarete: 2, icone: 281 },
  { id: 'coeur_glouton', nom: 'Bonbon glouton', desc: 'Toutes les 15 Ombres dissipées, tu regagnes 2 PV', rarete: 2, icone: 252 },
  { id: 'metronome', nom: 'Lyre pressée', desc: 'Le bâton tire 12 % plus vite', rarete: 2, icone: 179, effet: { recharge: 12 } },
  { id: 'bulle', nom: 'Bulle d’égide', desc: 'Un bouclier absorbe un coup, puis revient après 20 s', rarete: 2, icone: 289, unique: true },

  { id: 'couronne', nom: 'Soleil de minuit', desc: '+35 % de dégâts et +15 % de zone', rarete: 3, icone: 344, effet: { degats: 35, zone: 15 } },
  { id: 'cle_or', nom: 'Trousseau du rêveur', desc: 'Un coffre payant sur quatre s’ouvre sans rien coûter', rarete: 3, icone: 186 },
  { id: 'lune_poche', nom: 'Lune de poche', desc: 'Toutes les 10 s, une lune s’écrase au milieu des Ombres', rarete: 3, icone: 346 },
  { id: 'peluche', nom: 'Peluche fidèle', desc: 'Te relève une fois de plus avec la moitié de tes PV', rarete: 3, icone: 6 },
  { id: 'de_truque', nom: 'Dés truqués', desc: 'Une chance sur trois de doubler chaque objet d’un coffre', rarete: 3, icone: 221 },
];
export const OBJET_NUIT = Object.fromEntries(OBJETS_NUIT.map((o) => [o.id, o])) as Record<ObjetNuitId, ObjetNuit>;

/** Un objet au hasard. Un objet unique déjà possédé ne ressort pas. */
export function tirerObjet(chance: number, possede: (id: ObjetNuitId) => boolean, mini: Rarete = 0, hasard = Math.random): ObjetNuitId {
  const r = tirerRarete(chance, mini, hasard);
  const liste = OBJETS_NUIT.filter((o) => o.rarete === r && !(o.unique && possede(o.id)));
  return liste[Math.floor(hasard() * liste.length)].id;
}

// ─── Les lunes (la monnaie de la nuit) ───────────────────────────────────
export const LUNES = { chanceParOmbre: 0.28, champion: 5, majeure: 12 };
/** Prix du prochain coffre : chaque coffre payé rend le suivant plus cher. */
export const prixCoffre = (payes: number, facteur = 1) => Math.round(12 * 1.3 ** payes * facteur);
export const PRIX_MARCHAND = [0.9, 1.4, 2.3, 4]; // × le prix du prochain coffre, par rareté

// ─── Les autels : une faveur au choix ────────────────────────────────────
export interface Faveur { cle: CleEffet; nom: string; base: number; unite: string; icone: number }
export const FAVEURS: Faveur[] = [
  { cle: 'vitesse', nom: 'Pas léger', base: 4, unite: '% de vitesse', icone: 130 },
  { cle: 'pv', nom: 'Grand souffle', base: 10, unite: 'PV maximum', icone: 17 },
  { cle: 'degats', nom: 'Main sûre', base: 6, unite: '% de dégâts', icone: 95 },
  { cle: 'critique', nom: 'Œil vif', base: 3, unite: '% de coups doubles', icone: 168 },
  { cle: 'zone', nom: 'Grand geste', base: 6, unite: '% de zone', icone: 57 },
  { cle: 'aimant', nom: 'Doigts collants', base: 18, unite: '% de ramassage', icone: 133 },
  { cle: 'regen', nom: 'Bon sommeil', base: 0.25, unite: 'PV par seconde', icone: 7 },
  { cle: 'recharge', nom: 'Cadence', base: 3, unite: '% de recharge en moins', icone: 38 },
  { cle: 'mana', nom: 'Eau de source', base: 8, unite: '% de mana', icone: 145 },
  { cle: 'chance', nom: 'Bonne étoile', base: 8, unite: '% de chance', icone: 5 },
  { cle: 'xp', nom: 'Bonne mémoire', base: 6, unite: '% de lumière gagnée', icone: 19 },
  { cle: 'protection', nom: 'Couette épaisse', base: 2.5, unite: '% de dégâts en moins', icone: 97 },
];
export const FORCE_FAVEUR = [1, 1.6, 2.4, 4];

// ─── Les pactes : un grand don, un vrai prix ─────────────────────────────
/** Ce qu'un pacte change à la nuit, en plus du profil. Multiplicateurs ajoutés (0,2 = +20 %). */
export interface RegleNuit { ombrePv: number; ombreDegats: number; densite: number; lunes: number; prix: number }
export interface Pacte { id: string; nom: string; don: string; prix: string; icone: number; effet?: EffetNuit; regle?: Partial<RegleNuit>; lunes?: number; legendaire?: boolean }
export const PACTES: Pacte[] = [
  { id: 'faim', nom: 'La faim des Ombres', don: '+30 % de dégâts', prix: 'Les Ombres ont 20 % de PV en plus', icone: 4, effet: { degats: 30 }, regle: { ombrePv: 0.2 } },
  { id: 'verre', nom: 'Peau de verre', don: '+18 % de coups doubles', prix: '−25 % de PV maximum', icone: 58, effet: { critique: 18, pvPct: -25 } },
  { id: 'nuit_noire', nom: 'Nuit plus noire', don: '+60 % de lunes et +20 % de lumière', prix: '40 % d’Ombres en plus', icone: 293, effet: { xp: 20 }, regle: { densite: 0.4, lunes: 0.6 } },
  { id: 'avide', nom: 'La main avide', don: 'Un objet légendaire, tout de suite', prix: 'Les Ombres frappent 30 % plus fort', icone: 205, regle: { ombreDegats: 0.3 }, legendaire: true },
  { id: 'lourd', nom: 'Sommeil de plomb', don: '+60 PV et +0,6 PV par seconde', prix: '−12 % de vitesse', icone: 119, effet: { pv: 60, regen: 0.6, vitesse: -12 } },
  { id: 'dette', nom: 'La dette', don: '+90 lunes, tout de suite', prix: 'Les coffres coûtent 30 % de plus', icone: 203, lunes: 90, regle: { prix: 0.3 } },
  { id: 'fievre', nom: 'La fièvre', don: 'Le bâton tire 20 % plus vite', prix: 'Plus aucun cœur ne tombe des Ombres', icone: 9, effet: { recharge: 20, soin: -1000 } },
];

// ─── Les champions : des Ombres ordinaires avec un trait ─────────────────
export type ChampionId = 'geant' | 'veloce' | 'explosif' | 'blinde';
export interface Champion { id: ChampionId; nom: string; teinte: number; pv: number; vitesse: number; echelle: number; bouclier?: number }
export const CHAMPIONS: Champion[] = [
  { id: 'geant', nom: 'géant', teinte: 0xffb46b, pv: 9, vitesse: 0.8, echelle: 1.7 },
  { id: 'veloce', nom: 'véloce', teinte: 0x8fffd0, pv: 5, vitesse: 1.55, echelle: 1.25 },
  { id: 'explosif', nom: 'explosif', teinte: 0xff7070, pv: 6, vitesse: 1.1, echelle: 1.35 },
  { id: 'blinde', nom: 'blindé', teinte: 0x9fb8ff, pv: 5, vitesse: 0.95, echelle: 1.4, bouclier: 8 },
];

// ─── La Fureur : la nuit répond à la force du joueur ─────────────────────
/** Quand les Ombres fondent en moins de `vite` secondes, la Fureur monte ; quand elles tiennent plus de `lent`, elle retombe.
 *  Chaque point : PV des Ombres × `pv`, dégâts et nombre un peu plus hauts, mais lunes et chance aussi. */
export const FUREUR = { debut: 45, toutes: 4000, vite: 6, lent: 13, pv: 1.12, degats: 0.04, densite: 0.03, lunes: 0.03, chance: 0.02 };
/** La Fureur dans le Songe sans fond : elle commence plus tôt, mesure combien de temps une Ombre tient une fois à l'écran
 *  (`vite` et `lent`, en secondes) et suit le lapin d'une profondeur à l'autre. Au-delà de `calme` Ombres vivantes elle ne monte plus ; sous la part `pvBas` de ses PV,
 *  ou sous `pvFoule` avec plus de `trop` Ombres, elle retombe de `baisse`.
 *  `parProfondeur` : points rendus pour chaque profondeur sautée (elle durcit déjà les Ombres).
 *  `densiteMax` : Ombres en plus, au plus (l'écran reste lisible) ; `gardien` : part de la Fureur qui durcit un gardien. */
export const FUREUR_SANS_FOND = { debut: 8, vite: 0.7, lent: 6, calme: 90, trop: 130, pvBas: 0.4, pvFoule: 0.7, baisse: 3, densiteMax: 0.3, gardien: 0.5, parProfondeur: 1,
  /** Un lapin que rien n'a touché depuis `intact` secondes fait aussi monter la Fureur, d'un point à la fois,
   *  tant que les Ombres tiennent moins de `intactVite` secondes et sans dépasser `intactPlus` + la profondeur. Et la Fureur ne retombe à cause des PV que si le lapin prend encore des coups. */
  intact: 15, intactVite: 2.5, intactPlus: 3 };
/** Songe sans fond : la portée ne dépend pas du zoom choisi. Demi-largeur et demi-hauteur, en pixels du jeu, autour du lapin. */
export const PORTEE_SANS_FOND = { x: 330, y: 190 };
/** L'acharnement : ce que la Fureur du Songe sans fond donne aux Ombres pour qu'elles atteignent enfin le lapin.
 *  `tenace` : part du recul et du gel perdue par point (au plus `tenaceMax`) ; `gel` : gel le plus long d'affilée, en ms, puis `repit` ms par point sans pouvoir geler ;
 *  `vitesse` : par point, au plus `vitesseMax` ; `soin` : les soins du lapin sont divisés par 1 + `soin` × Fureur. */
export const ACHARNEMENT = { tenace: 0.03, tenaceMax: 0.85, gel: 2000, gelMin: 300, repit: 120, repitMax: 3500, vitesse: 0.015, vitesseMax: 0.6, soin: 0.04 };
export const tenacite = (fureur: number) => Math.min(ACHARNEMENT.tenaceMax, ACHARNEMENT.tenace * fureur);
export const gelMax = (fureur: number) => Math.max(ACHARNEMENT.gelMin, ACHARNEMENT.gel * (1 - tenacite(fureur)));

// ─── Les événements ──────────────────────────────────────────────────────
export type EvenementId = 'voleur' | 'etoiles' | 'ruee' | 'veilleuse' | 'eclipse' | 'chasse' | 'marchand';
export interface Evenement { id: EvenementId; nom: string; but: string; duree: number; icone: number }
export const EVENEMENTS: Evenement[] = [
  { id: 'voleur', nom: 'Le voleur de rêves', but: 'Rattrape-le avant qu’il ne s’enfuie', duree: 30, icone: 72 },
  { id: 'etoiles', nom: 'Pluie d’étoiles', but: 'Évite les cercles : les étoiles écrasent aussi les Ombres', duree: 18, icone: 336 },
  { id: 'ruee', nom: 'La ruée', but: 'Dissipe les Ombres qui déferlent', duree: 32, icone: 52 },
  { id: 'veilleuse', nom: 'La veilleuse éteinte', but: 'Reste dans son cercle pour la rallumer', duree: 50, icone: 170 },
  { id: 'eclipse', nom: 'Éclipse', but: 'On n’y voit rien, mais lumière et lunes comptent double', duree: 25, icone: 346 },
  { id: 'chasse', nom: 'Avis de recherche', but: 'Dissipe les trois champions', duree: 60, icone: 50 },
  { id: 'marchand', nom: 'Le marchand de sable', but: 'Va le voir avant qu’il ne reparte', duree: 45, icone: 250 },
];
export const EVENEMENT = Object.fromEntries(EVENEMENTS.map((e) => [e.id, e])) as Record<EvenementId, Evenement>;
export const RYTHME_EVENEMENTS = { premier: 35, pause: [32, 48] as [number, number] };

// ─── Les lieux posés sur la carte ────────────────────────────────────────
export type LieuId = 'coffre' | 'cadeau' | 'autel' | 'defi' | 'pacte' | 'fontaine' | 'portail' | 'cloche' | 'veilleuse' | 'marchand';
/** `duree` : secondes à rester dans le cercle ; `rayon` : son rayon en px ; `couleur` : le cercle et le point sur la carte. */
export interface Lieu { id: LieuId; nom: string; duree: number; rayon: number; couleur: number }
export const LIEUX: Record<LieuId, Lieu> = {
  coffre: { id: 'coffre', nom: 'Coffre', duree: 0.5, rayon: 20, couleur: 0xe8b45a },
  cadeau: { id: 'cadeau', nom: 'Coffre offert', duree: 0.1, rayon: 18, couleur: 0xffe95a },
  autel: { id: 'autel', nom: 'Autel', duree: 3.5, rayon: 40, couleur: 0x8fe3ff },
  defi: { id: 'defi', nom: 'Stèle de défi', duree: 1.5, rayon: 30, couleur: 0xff6b6b },
  pacte: { id: 'pacte', nom: 'Miroir des pactes', duree: 1.5, rayon: 28, couleur: 0xc77bff },
  fontaine: { id: 'fontaine', nom: 'Fontaine', duree: 1.5, rayon: 28, couleur: 0x7fffb0 },
  portail: { id: 'portail', nom: 'Passage', duree: 0.6, rayon: 16, couleur: 0x5f8cff },
  cloche: { id: 'cloche', nom: 'Cloche de l’aube', duree: 3, rayon: 30, couleur: 0xffffff },
  veilleuse: { id: 'veilleuse', nom: 'Veilleuse', duree: 9, rayon: 52, couleur: 0xffc46b },
  marchand: { id: 'marchand', nom: 'Marchand de sable', duree: 0.7, rayon: 26, couleur: 0xffa8e0 },
};
/** Combien de lieux au début d'une nuit. Le Songe sans fond a des salles plus petites, traversées en deux minutes. */
export const PLAN_NUIT: Partial<Record<LieuId, number>> & { caisses: number } = { coffre: 9, autel: 4, defi: 2, pacte: 2, fontaine: 2, portail: 2, cloche: 1, caisses: 26 };
export const PLAN_PROFONDEUR: Partial<Record<LieuId, number>> & { caisses: number } = { coffre: 4, autel: 1, defi: 1, pacte: 1, fontaine: 1, caisses: 12 };
export const planDe = (id: SongeId) => (id === 'sans_fond' ? PLAN_PROFONDEUR : PLAN_NUIT);
/** La cloche ne sonne qu'après cette part de la nuit ; le boss appelé en avance laisse une récompense plus grosse. */
export const CLOCHE = { part: 0.6, bonus: 1.5 };

export type ContenuCaisse = 'lunes' | 'coeur' | 'aimant' | 'bombe' | 'gel';
export const CONTENU_CAISSE: [ContenuCaisse, number][] = [['lunes', 60], ['coeur', 14], ['aimant', 10], ['bombe', 9], ['gel', 7]];
