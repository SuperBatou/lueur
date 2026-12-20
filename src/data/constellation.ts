// La Constellation : la grande carte du ciel des Songes. On y allume des étoiles avec la poussière de songe,
// de proche en proche à partir de l'Étoile du Bourg, au centre.
// Sept figures rayonnent autour du centre, reliées par des ponts d'étoiles. Le ciel a trois anneaux :
// le Ciel proche (dès la Lunette des songes), le Ciel du milieu (Lentille de lune) et le Ciel lointain (Miroir des étoiles).
// Les positions sont tirées d'une graine fixe : une même version du jeu donne toujours le même ciel.
// Les étoiles mineures donnent un petit bonus, les notables un gros, les étoiles-clés changent la façon de jouer
// (un grand avantage, un petit prix). Tout se rembourse gratuitement à la Lunette.
import { SORT, type SortId } from './songes.ts';

/** Ce qu'une étoile ajoute au profil de songe (pourcentages en points, sauf mention). */
export interface EffetEtoile {
  pv?: number;          // PV en plus
  pvPct?: number;       // % de PV max
  regen?: number;       // PV par seconde
  protection?: number;  // % de dégâts reçus en moins
  vitesse?: number;     // % de vitesse
  esquive?: number;     // % de chance d'éviter un coup
  degats?: number;      // % de dégâts de tous les sorts
  recharge?: number;    // % de recharge en moins
  critique?: number;    // % de chance de coup double
  zone?: number;        // % de taille des sorts de zone (onde, brume, étoiles, orbes)
  perce?: number;       // Ombres traversées en plus par les projectiles
  projectiles?: number; // projectiles en plus
  epines?: number;      // dégâts rendus à l'Ombre qui te touche
  aimant?: number;      // % de portée de ramassage
  xp?: number;          // % de lumière gagnée
  poussiere?: number;   // % de poussière rapportée
  chance?: number;      // % de chance de butin
  soin?: number;        // % de cœurs lâchés (−100 : plus aucun)
  choix?: number;       // choix en plus à chaque niveau
  relances?: number;    // relances par songe
  sortsMax?: number;    // emplacements de sort
  passifsMax?: number;  // emplacements de passif
  niveauDepart?: number; // niveaux offerts au réveil dans le songe
  sorts?: Partial<Record<SortId, number>>; // % de dégâts d'un sort précis
  egide?: boolean; secondeChance?: boolean; moisson?: boolean;
}

export type TypeEtoile = 'origine' | 'mineure' | 'notable' | 'cle';
export type Anneau = 0 | 1 | 2;

export interface Etoile {
  id: string;
  nom: string;
  type: TypeEtoile;
  figure: string;       // id de la figure, « seuil » pour le cercle central, « pont » pour les ponts
  anneau: Anneau;
  x: number; y: number; // position sur la carte du ciel (centre en 0, 0)
  effet: EffetEtoile;
}

export interface Figure {
  id: string;
  nom: string;
  desc: string;
  couleur: string;
  mineurs: EffetEtoile[];
  notables: { nom: string; effet: EffetEtoile }[];
  cle: { nom: string; effet: EffetEtoile };
  forme: { amplitude: number; phase: number; graine: number };
}

/** Les trois anneaux du ciel et l'objet qui permet de les voir (et d'y allumer des étoiles). */
export const ANNEAUX: { nom: string; rayon: number; objet: string | null }[] = [
  { nom: 'Ciel proche', rayon: 440, objet: null },
  { nom: 'Ciel du milieu', rayon: 710, objet: 'lentille_lune' },
  { nom: 'Ciel lointain', rayon: 99999, objet: 'miroir_etoiles' },
];

export const FIGURES: Figure[] = [
  {
    id: 'lievre', nom: 'Le Lièvre', couleur: '#9fe8ff', forme: { amplitude: 70, phase: 0.4, graine: 11 },
    desc: 'Vitesse, esquive et longues foulées.',
    mineurs: [{ vitesse: 3 }, { esquive: 2 }, { vitesse: 3 }, { aimant: 8 }, { esquive: 2 }, { recharge: 2 }],
    notables: [
      { nom: 'Pattes de velours', effet: { vitesse: 8, esquive: 3 } },
      { nom: 'Bond de printemps', effet: { vitesse: 6, aimant: 20 } },
      { nom: 'Oreilles aux aguets', effet: { esquive: 6, protection: 3 } },
      { nom: 'Course de minuit', effet: { vitesse: 10, recharge: 4 } },
      { nom: 'Terrier sûr', effet: { pv: 15, esquive: 4 } },
    ],
    cle: { nom: 'Lièvre de lune', effet: { vitesse: 30, esquive: 12, pvPct: -25 } },
  },
  {
    id: 'lanterne', nom: 'La Lanterne', couleur: '#ffe08a', forme: { amplitude: 90, phase: 2.1, graine: 23 },
    desc: 'Lumière, ramassage, poussière et chance.',
    mineurs: [{ aimant: 10 }, { xp: 4 }, { poussiere: 4 }, { chance: 5 }, { xp: 4 }, { aimant: 10 }],
    notables: [
      { nom: 'Mèche longue', effet: { aimant: 35, xp: 6 } },
      { nom: 'Lueur gourmande', effet: { poussiere: 12, chance: 8 } },
      { nom: 'Moisson des songes', effet: { moisson: true, chance: 5 } },
      { nom: 'Verre clair', effet: { xp: 12 } },
      { nom: 'Flamme heureuse', effet: { chance: 15, soin: 25 } },
    ],
    cle: { nom: 'Tout ce qui brille', effet: { xp: 35, poussiere: 25, aimant: -40 } },
  },
  {
    id: 'chouette', nom: 'La Chouette', couleur: '#c9b6ff', forme: { amplitude: 60, phase: 4.0, graine: 37 },
    desc: 'Patience, savoir et choix à chaque niveau.',
    mineurs: [{ recharge: 2 }, { xp: 3 }, { recharge: 2 }, { degats: 2 }, { recharge: 2 }, { xp: 3 }],
    notables: [
      { nom: 'Œil de nuit', effet: { recharge: 6, xp: 5 } },
      { nom: 'Plume savante', effet: { relances: 1 } },
      { nom: 'Hibou patient', effet: { niveauDepart: 1 } },
      { nom: 'Grand savoir', effet: { choix: 1 } },
      { nom: 'Vol silencieux', effet: { recharge: 5, vitesse: 4 } },
    ],
    cle: { nom: 'Sagesse de la Chouette', effet: { choix: 1, relances: 2, sortsMax: -1 } },
  },
  {
    id: 'baleine', nom: 'La Baleine', couleur: '#6fb4ff', forme: { amplitude: 100, phase: 1.2, graine: 41 },
    desc: 'Souffle, santé et protection.',
    mineurs: [{ pv: 8 }, { regen: 0.15 }, { pvPct: 3 }, { pv: 8 }, { protection: 2 }, { regen: 0.15 }],
    notables: [
      { nom: 'Souffle profond', effet: { pv: 25, regen: 0.3 } },
      { nom: 'Bulle d’égide', effet: { egide: true, protection: 2 } },
      { nom: 'Chant des marées', effet: { regen: 0.6 } },
      { nom: 'Ventre de baleine', effet: { pvPct: 12 } },
      { nom: 'Écume', effet: { protection: 6, pvPct: 6 } },
    ],
    cle: { nom: 'Chant des abysses', effet: { pvPct: 50, regen: 1, vitesse: -15 } },
  },
  {
    id: 'cerf', nom: 'Le Cerf', couleur: '#9fd8a0', forme: { amplitude: 80, phase: 3.3, graine: 53 },
    desc: 'Ramures, épines et sorts plus larges.',
    mineurs: [{ protection: 2 }, { epines: 4 }, { zone: 3 }, { pv: 6 }, { epines: 4 }, { protection: 2 }],
    notables: [
      { nom: 'Bois de chêne', effet: { epines: 15, protection: 3 } },
      { nom: 'Pas de mousse', effet: { zone: 8, vitesse: 3 } },
      { nom: 'Renouveau', effet: { secondeChance: true } },
      { nom: 'Écorce', effet: { protection: 8 } },
      { nom: 'Brame', effet: { epines: 20, zone: 5 } },
    ],
    cle: { nom: 'Ramure', effet: { epines: 60, protection: 10, recharge: -12 } },
  },
  {
    id: 'renard', nom: 'Le Renard', couleur: '#ff9f6b', forme: { amplitude: 75, phase: 5.2, graine: 67 },
    desc: 'Coups doubles, projectiles et ruse.',
    mineurs: [{ critique: 2 }, { degats: 3 }, { critique: 2 }, { degats: 3 }, { critique: 2 }, { vitesse: 2 }],
    notables: [
      { nom: 'Croc vif', effet: { critique: 6, degats: 4 } },
      { nom: 'Queue de flamme', effet: { perce: 1 } },
      { nom: 'Ruse', effet: { critique: 5, esquive: 4 } },
      { nom: 'Meute de feux', effet: { projectiles: 1 } },
      { nom: 'Œil d’ambre', effet: { critique: 8 } },
    ],
    cle: { nom: 'Ruse du Renard', effet: { critique: 25, perce: 1, pvPct: -15 } },
  },
  {
    id: 'couronne', nom: 'La Couronne', couleur: '#ffb3d9', forme: { amplitude: 85, phase: 0.9, graine: 79 },
    desc: 'Puissance pure et maîtrise des sorts.',
    mineurs: [
      { degats: 3 }, { sorts: { etincelle: 12 } }, { zone: 3 }, { sorts: { onde: 12 } }, { degats: 3 }, { sorts: { orbes: 12 } },
      { sorts: { petales: 12 } }, { sorts: { brume: 12 } }, { degats: 3 }, { sorts: { cristaux: 12 } }, { sorts: { lucioles: 12 } }, { sorts: { etoile: 12 } },
    ],
    notables: [
      { nom: 'Diadème', effet: { degats: 10 } },
      { nom: 'Joyau d’onde', effet: { zone: 12 } },
      { nom: 'Sceptre', effet: { degats: 6, recharge: 4 } },
      { nom: 'Cœur de la Couronne', effet: { passifsMax: 1 } },
      { nom: 'Gemme royale', effet: { degats: 8, zone: 6 } },
    ],
    cle: { nom: 'Couronne du veilleur', effet: { degats: 30, zone: 20, soin: -100 } },
  },
];
export const FIGURE: Record<string, Figure> = Object.fromEntries(FIGURES.map((f) => [f.id, f]));

const SEUIL: EffetEtoile[] = [{ pv: 6 }, { degats: 3 }, { vitesse: 3 }, { aimant: 10 }, { recharge: 2 }, { xp: 4 }, { protection: 2 }];
const COROLLE: EffetEtoile[] = [{ pv: 10, regen: 0.1 }, { degats: 5 }, { vitesse: 4, aimant: 10 }, { xp: 6 }, { recharge: 4 }, { critique: 3 }, { protection: 3, pv: 5 }];
const PONTS: EffetEtoile[] = [{ pv: 5 }, { degats: 2 }, { xp: 3 }, { vitesse: 2 }, { aimant: 8 }, { recharge: 2 }, { protection: 2 }, { critique: 2 }];
const NOMS_MINEURS = ['Lueur', 'Scintille', 'Poussière d’étoile', 'Petite étoile', 'Étoile pâle', 'Clarté', 'Étincelle'];

/** « Le Lièvre » → « du Lièvre », « La Lanterne » → « de la Lanterne ». */
const deLa = (nom: string) => nom.replace(/^Le /, 'du ').replace(/^La /, 'de la ').replace(/^L’/, 'de l’');

// ─── Génération du ciel ────────────────────────────────────────────────
function graine(n: number) {
  let s = n >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const R0 = 240;          // rayon où commencent les figures
const LONGUEUR = 700;    // longueur d'une figure vers l'extérieur
const anneauDe = (x: number, y: number): Anneau => {
  const r = Math.hypot(x, y);
  return r < ANNEAUX[0].rayon ? 0 : r < ANNEAUX[1].rayon ? 1 : 2;
};

function construire() {
  const etoiles: Etoile[] = [];
  const liens: [string, string][] = [];
  const ajouter = (e: Omit<Etoile, 'anneau'>) => {
    const x = Math.round(e.x), y = Math.round(e.y);
    etoiles.push({ ...e, x, y, anneau: e.type === 'origine' ? 0 : anneauDe(x, y) });
    return e.id;
  };
  const lier = (a: string, b: string) => liens.push([a, b]);

  ajouter({ id: 'origine', nom: 'Étoile du Bourg', type: 'origine', figure: 'seuil', x: 0, y: 0, effet: {} });
  const n = FIGURES.length;
  const angle = (i: number) => -Math.PI / 2 + i * Math.PI * 2 / n;

  // Le cercle du seuil : une étoile vers chaque figure, reliées entre elles et au centre.
  const seuil: string[] = [];
  FIGURES.forEach((_, i) => {
    const a = angle(i);
    seuil.push(ajouter({ id: `seuil_${i}`, nom: 'Étoile du seuil', type: 'mineure', figure: 'seuil', x: Math.cos(a) * 125, y: Math.sin(a) * 125, effet: SEUIL[i % SEUIL.length] }));
    lier('origine', `seuil_${i}`);
  });
  seuil.forEach((id, i) => lier(id, seuil[(i + 1) % n]));
  // La corolle : entre deux figures, un pétale de trois étoiles qui va d'une étoile du seuil à la suivante.
  const pas = Math.PI * 2 / n;
  FIGURES.forEach((_, i) => {
    const a = angle(i);
    let prec = seuil[i];
    [[0.3, 235], [0.5, 310], [0.7, 235]].forEach(([t, r], s) => {
      const id = ajouter({ id: `corolle_${i}_${s}`, nom: s === 1 ? 'Cœur de pétale' : 'Pétale', type: 'mineure', figure: 'seuil',
        x: Math.cos(a + pas * t) * r, y: Math.sin(a + pas * t) * r, effet: s === 1 ? COROLLE[i % COROLLE.length] : SEUIL[(i + s + 3) % SEUIL.length] });
      lier(prec, id);
      prec = id;
    });
    lier(prec, seuil[(i + 1) % n]);
  });

  // Les figures.
  const bouts: { droite: string; gauche: string; tete: [string, string] }[] = [];
  FIGURES.forEach((f, i) => {
    const a = angle(i);
    const dir = { x: Math.cos(a), y: Math.sin(a) }, perp = { x: -Math.sin(a), y: Math.cos(a) };
    const alea = graine(f.forme.graine);
    const monde = (u: number, v: number) => ({ x: dir.x * (R0 + u) + perp.x * v, y: dir.y * (R0 + u) + perp.y * v });
    let mineur = 0, notable = 0, k = 0;
    const etoile = (u: number, v: number, type: TypeEtoile) => {
      const id = `${f.id}_${k++}`;
      const p = monde(u, v);
      const nom = type === 'cle' ? f.cle.nom : type === 'notable' ? (f.notables[notable] ?? f.notables[f.notables.length - 1]).nom
        : `${NOMS_MINEURS[(k + i) % NOMS_MINEURS.length]} ${deLa(f.nom)}`;
      const effet = type === 'cle' ? f.cle.effet : type === 'notable' ? (f.notables[notable++] ?? f.notables[0]).effet : f.mineurs[mineur++ % f.mineurs.length];
      return ajouter({ id, nom, type, figure: f.id, x: p.x, y: p.y, effet });
    };
    // Colonne vertébrale : 9 étoiles qui ondulent vers l'extérieur.
    const largeur = (u: number) => (R0 + u) * 0.3;
    const colonne: { id: string; u: number; v: number }[] = [];
    for (let s = 0; s < 9; s++) {
      const u = s * (LONGUEUR / 8);
      const v = Math.max(-largeur(u) * 0.5, Math.min(largeur(u) * 0.5, f.forme.amplitude * Math.sin(s * 0.9 + f.forme.phase) * (s / 8) + (alea() - 0.5) * 16));
      const type: TypeEtoile = s === 8 ? 'cle' : s === 4 ? 'notable' : 'mineure';
      colonne.push({ id: etoile(u, v, type), u, v });
      if (s > 0) lier(colonne[s - 1].id, colonne[s].id);
    }
    lier(seuil[i], colonne[0].id);
    // Un bourgeon près du centre : la première notable, facile à atteindre.
    const b = colonne[1];
    const bourgeon = etoile(b.u + 40, b.v + (f.forme.phase > 3 ? -1 : 1) * 62, 'notable');
    lier(b.id, bourgeon);
    // Une branche vers chaque voisine, et une boucle qui revient sur la colonne.
    const branche = (depart: number, cote: -1 | 1, pas: number, longueur: number) => {
      const o = colonne[depart];
      let prec = o.id;
      const ids: string[] = [];
      for (let s = 1; s <= longueur; s++) {
        const u = o.u + s * pas * 0.62;
        const v = o.v + cote * Math.min(largeur(u) * 0.95, s * pas * 0.78 + (alea() - 0.5) * 14);
        const id = etoile(u, v, s === longueur ? 'notable' : 'mineure');
        lier(prec, id);
        ids.push(id);
        prec = id;
      }
      return ids;
    };
    const gauche = branche(2, -1, 78, 3);
    const droite = branche(4, 1, 82, 3);
    const boucle = branche(5, -1, 70, 2);
    lier(boucle[boucle.length - 1], colonne[7].id);
    // La tête : deux étoiles de part et d'autre de l'étoile-clé.
    const c7 = colonne[7], c8 = colonne[8];
    const tg = etoile(c8.u - 30, c8.v - 74, 'mineure');
    const td = etoile(c8.u - 30, c8.v + 74, 'mineure');
    lier(c7.id, tg); lier(c7.id, td); lier(tg, c8.id); lier(td, c8.id);
    bouts.push({ droite: droite[droite.length - 1], gauche: gauche[gauche.length - 1], tete: [tg, td] });
  });

  // Les ponts entre figures voisines : un pont du milieu (bout de branche à bout de branche) et un arc lointain (tête à tête).
  let p = 0;
  const pont = (de: string, a: string, nb: number, courbe: number) => {
    const A = etoiles.find((e) => e.id === de)!, B = etoiles.find((e) => e.id === a)!;
    const ra = Math.hypot(A.x, A.y), rb = Math.hypot(B.x, B.y);
    let aa = Math.atan2(A.y, A.x), ab = Math.atan2(B.y, B.x);
    if (ab < aa) ab += Math.PI * 2;
    let prec = de;
    for (let s = 1; s <= nb; s++) {
      const t = s / (nb + 1);
      const r = ra + (rb - ra) * t + courbe * Math.sin(t * Math.PI);
      const ang = aa + (ab - aa) * t;
      const id = ajouter({ id: `pont_${p}`, nom: 'Étoile vagabonde', type: 'mineure', figure: 'pont', x: Math.cos(ang) * r, y: Math.sin(ang) * r, effet: PONTS[p % PONTS.length] });
      p++;
      lier(prec, id);
      prec = id;
    }
    lier(prec, a);
  };
  bouts.forEach((b, i) => {
    const suivant = bouts[(i + 1) % n];
    pont(b.droite, suivant.gauche, 2, 20);
    pont(b.tete[1], suivant.tete[0], 3, 60);
  });
  return { etoiles, liens };
}

const CIEL = construire();
export const ETOILES: Etoile[] = CIEL.etoiles;
export const LIENS: [string, string][] = CIEL.liens;
export const ETOILE: Record<string, Etoile> = Object.fromEntries(ETOILES.map((e) => [e.id, e]));
export const VOISINS: Record<string, string[]> = {};
for (const [a, b] of LIENS) {
  (VOISINS[a] ??= []).push(b);
  (VOISINS[b] ??= []).push(a);
}

/** Prix d'une étoile : il monte avec l'anneau et avec le nombre d'étoiles déjà allumées. */
export function coutEtoile(e: Etoile, allumees: number): Record<string, number> {
  if (e.type === 'origine') return {};
  const base = e.type === 'cle' ? 24 : e.type === 'notable' ? 10 : 4;
  const cout: Record<string, number> = { poussiere_songe: Math.round(base * (1 + 0.5 * e.anneau) * (1 + allumees / 28)) };
  if (e.type === 'notable') cout.larme_ombre = 1 + e.anneau;
  if (e.type === 'cle') cout.cristal_reve = 1;
  return cout;
}

/** Texte court d'un effet, pour les infobulles. */
export function decrireEffet(f: EffetEtoile): string {
  const parts: string[] = [];
  const signe = (v: number) => (v > 0 ? `+${v}` : `−${Math.abs(v)}`);
  const pct = (v: number, txt: string) => parts.push(`${signe(v)} % ${txt}`);
  if (f.pv) parts.push(`${signe(f.pv)} PV`);
  if (f.pvPct) pct(f.pvPct, 'de PV max');
  if (f.regen) parts.push(`${signe(f.regen)} PV par seconde`);
  if (f.protection) pct(f.protection, 'de protection');
  if (f.vitesse) pct(f.vitesse, 'de vitesse');
  if (f.esquive) pct(f.esquive, 'd’esquive');
  if (f.degats) pct(f.degats, 'de dégâts');
  if (f.recharge) parts.push(`${f.recharge > 0 ? '−' : '+'}${Math.abs(f.recharge)} % de recharge`);
  if (f.critique) pct(f.critique, 'de coups doubles');
  if (f.zone) pct(f.zone, 'de taille des sorts de zone');
  if (f.perce) parts.push(`${signe(f.perce)} Ombre traversée par projectile`);
  if (f.projectiles) parts.push(`${signe(f.projectiles)} projectile`);
  if (f.epines) parts.push(`${signe(f.epines)} dégâts d’épines`);
  if (f.aimant) pct(f.aimant, 'de portée de ramassage');
  if (f.xp) pct(f.xp, 'de lumière');
  if (f.poussiere) pct(f.poussiere, 'de poussière rapportée');
  if (f.chance) pct(f.chance, 'de chance de butin');
  if (f.soin === -100) parts.push('plus aucun cœur ne tombe');
  else if (f.soin) pct(f.soin, 'de cœurs');
  if (f.choix) parts.push(`${signe(f.choix)} choix à chaque niveau`);
  if (f.relances) parts.push(`${signe(f.relances)} relance par songe`);
  if (f.sortsMax) parts.push(`${signe(f.sortsMax)} emplacement de sort`);
  if (f.passifsMax) parts.push(`${signe(f.passifsMax)} emplacement de passif`);
  if (f.niveauDepart) parts.push(`commence le songe avec ${f.niveauDepart} niveau d’avance`);
  for (const [s, v] of Object.entries(f.sorts ?? {})) pct(v!, `de dégâts : ${SORT[s as SortId].nom}`);
  if (f.egide) parts.push('un bouclier arrête un coup toutes les 20 s');
  if (f.secondeChance) parts.push('la première chute te relève avec la moitié de tes PV');
  if (f.moisson) parts.push('les Ombres majeures lâchent une essence de royaume');
  return parts.join(' · ');
}

/** Les quinze étoiles de l'ancienne Constellation (v0.4) et leur prix, pour rembourser les sauvegardes. */
export const ANCIENNES_ETOILES: Record<string, number> = {
  vigueur1: 5, vigueur2: 12, regen: 20, egide: 35, seconde_chance: 60,
  puissance1: 5, celerite: 12, puissance2: 20, multiplication: 40, clairvoyance: 60,
  aimant: 5, recolte_onirique: 12, relance: 20, moisson: 35, reveur_lucide: 60,
};
