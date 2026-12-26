// Les améliorations des activités à essayer : ce qu'elles font, ce qu'elles coûtent. Payées avec le sac du joueur.
import { don, memoire, page, retenir } from './page.ts';

export interface Amelioration { id: string; nom: string; icone: string; max: number; effet: (n: number) => string; cout: (n: number) => [string, number][];
  /** Un achat sans niveau (faire éclore, débloquer) : ce qu'il fait une fois payé. */
  achat?: () => void;
  /** Une image à la place de l'icône de ressource. */
  image?: string }
export interface Groupe { titre?: string; note?: string; couleur?: string; lignes: Amelioration[] }

export const niveau = (id: string) => memoire.niveaux[id] ?? 0;
/** Ce que l'on possède : le sac, plus ce que la sortie en cours a déjà rapporté. */
export const solde = (id: string, course: Record<string, number>) => page.caisse.a(id) + (course[id] ?? 0);
export const payable = (cout: [string, number][], course: Record<string, number>) => cout.every(([id, n]) => solde(id, course) >= n);
/** Le coût d'un niveau, sans les matières pas encore débloquées (leur cousine simple les remplace). */
export function coutDe(a: Amelioration, n: number): [string, number][] {
  const m = new Map<string, number>();
  for (const [id, q] of a.cout(n)) m.set(don(id), (m.get(don(id)) ?? 0) + q);
  return [...m];
}
/** On paie avec le sac d'abord, puis avec le butin de la sortie en cours. */
export function payer(cout: [string, number][], course: Record<string, number>) {
  if (!payable(cout, course)) return false;
  for (const [id, n] of cout) {
    const sac = Math.min(n, page.caisse.a(id));
    if (sac) page.caisse.retirer(id, sac);
    if (n > sac) course[id] -= n - sac;
  }
  page.butin(course);
  retenir();
  return true;
}
export function ameliorer(a: Amelioration, course: Record<string, number>) {
  if (a.achat) { if (!payer(coutDe(a, 0), course)) return false; a.achat(); return true; }
  const n = niveau(a.id);
  if (n >= a.max || !payer(coutDe(a, n), course)) return false;
  memoire.niveaux[a.id] = n + 1;
  retenir();
  return true;
}

export const LUGE_ATELIER: Amelioration[] = [
  { id: 'luge_patins', nom: 'Patins', icone: 'glace_eternelle', max: 4, effet: (n) => `Maniabilité +${n * 20} %, et moins de dérapage sur la glace`, cout: (n) => [['bois_pin', 20 + n * 20], ['glace', 6 + n * 10]] },
  { id: 'luge_cire', nom: 'Cire de résine', icone: 'resine', max: 4, effet: (n) => `Vitesse +${n * 10} %`, cout: (n) => [['resine', 10 + n * 10], ['baie_givre', 4 + n * 8]] },
  { id: 'luge_caisse', nom: 'Grand traîneau', icone: 'bois_pin', max: 4, effet: (n) => `Porte ${40 + n * 25} prises entre deux feux`, cout: (n) => [['bois_pin', 30 + n * 30], ['resine', 5 + n * 6]] },
  { id: 'luge_vue', nom: 'Longue-vue', icone: 'cristal_givre', max: 3, effet: (n) => (n ? `Vue ${['', '15', '35', '60'][n]} % plus large` : 'Vue de base'), cout: (n) => [['cristal_givre', 3 + n * 5], ['bois_pin', 15 + n * 20]] },
  { id: 'luge_couverture', nom: 'Couverture', icone: 'baie_givre', max: 4, effet: (n) => `Le froid mord ${n * 12} % moins vite`, cout: (n) => [['baie_givre', 8 + n * 10], ['resine', 6 + n * 6]] },
  { id: 'luge_hache', nom: 'Long manche', icone: 'resine_aurore', max: 3, effet: (n) => `Hache et pioche portent ${n * 20} % plus loin`, cout: (n) => [['bois_pin', 25 + n * 25], ['resine_aurore', 1 + n * 3]] },
  { id: 'luge_pare', nom: 'Pare-chocs', icone: 'glace', max: 3, effet: (n) => `Un rocher coûte ${n * 25} % de chaleur en moins`, cout: (n) => [['glace', 12 + n * 14], ['bois_pin', 20 + n * 20]] },
];

export type Couleur = 'r' | 'b' | 'd' | 'v' | 'm' | 'f';
export const COULEURS: Record<Couleur, { nom: string; une: string; teinte: [number, number, number]; role: string; court: string; spec: string; specEffet: (n: number) => string; oeuf: [string, number][]; cle?: [string, number][]; paye: string }> = {
  r: { nom: 'Roses', une: 'rose', teinte: [255, 130, 185], court: 'Coupent', role: 'Elles coupent les arbres deux fois plus vite.', spec: 'Dents de castor', specEffet: (n) => `Coupent ${2 + n * 0.5} fois plus vite`, oeuf: [['petale', 10]], paye: 'bois_cerisier' },
  b: { nom: 'Bleues', une: 'bleue', teinte: [95, 165, 255], court: 'Nagent', role: 'Elles nagent et repêchent les trouvailles.', spec: 'Palmes', specEffet: (n) => `Trouvailles à l’eau +${n * 40} %`, oeuf: [['petale', 12]], paye: 'champignon_rose' },
  d: { nom: 'Dorées', une: 'dorée', teinte: [255, 210, 70], court: 'Runes', role: 'Elles réveillent les souches runiques et les cerisiers éternels.', spec: 'Vieille magie', specEffet: (n) => `Runes et éternels : +${n} fragment${n > 1 ? 's' : ''}`, oeuf: [['petale', 12], ['fibre', 4]], paye: 'fibre' },
  v: { nom: 'Vertes', une: 'verte', teinte: [110, 205, 90], court: 'Costaudes', role: 'Une seule porte autant que plusieurs. Parfaites pour les gros lots.', spec: 'Gros bras', specEffet: (n) => `Une verte porte comme ${3 + n}`, oeuf: [['petale', 14], ['champignon_rose', 4]], cle: [['bois_cerisier', 40], ['champignon_rose', 15]], paye: 'champignon_rose' },
  m: { nom: 'Mauves', une: 'mauve', teinte: [180, 115, 245], court: 'Abeilles', role: 'Les abeilles ne les piquent jamais, et se calment près d’elles.', spec: 'Amies des ruches', specEffet: (n) => `Ruches : +${n} miel et +${n} cire`, oeuf: [['petale', 14], ['miel', 1]], cle: [['petale', 40], ['fibre', 20]], paye: 'petale' },
  f: { nom: 'Braises', une: 'braise', teinte: [255, 110, 55], court: 'Feu', role: 'Elles brûlent les ronces qui gardent des coffres, et font très mal aux limaces.', spec: 'Flamme vive', specEffet: (n) => `Limaces et ronces : ×${3 + n}`, oeuf: [['petale', 16], ['miel', 1]], cle: [['miel', 8], ['essence_florale', 8]], paye: 'miel' },
};
export const ORDRE: Couleur[] = ['r', 'b', 'd', 'v', 'm', 'f'];
/** Les trois améliorations d'une couleur : vitesse, force et spécialité. */
export const ameliorationsDe = (c: Couleur): Amelioration[] => {
  const k = COULEURS[c];
  return [
    { id: `gr_${c}_vite`, nom: 'Vitesse', icone: 'fibre', max: 3, effet: (n) => `Marchent et portent ${n * 20} % plus vite`, cout: (n) => [['fibre', 10 + n * 12], [k.paye === 'fibre' ? 'petale' : k.paye, 6 + n * 8]] },
    { id: `gr_${c}_force`, nom: 'Puissance', icone: 'bois_cerisier', max: 3, effet: (n) => `Travaillent et se battent ${n * 30} % plus fort`, cout: (n) => [['bois_cerisier', 12 + n * 15], ['petale', 8 + n * 10]] },
    { id: `gr_${c}_spec`, nom: k.spec, icone: 'essence_florale', max: 3, effet: k.specEffet, cout: (n) => [['essence_florale', 2 + n * 2], [k.paye, 8 + n * 10]] },
  ];
};

export const BARQUE_ATELIER: Amelioration[] = [
  { id: 'mer_voile', nom: 'Grande voile', icone: 'planche', max: 4, effet: (n) => `Vitesse +${n * 12} %`, cout: (n) => [['sou', 15 + n * 20], ['planche', 2 + n * 3]] },
  { id: 'mer_cale', nom: 'Cale plus profonde', icone: 'bois_flotte', max: 3, effet: (n) => `${25 + n * 5} cases de rangement`, cout: (n) => [['sou', 20 + n * 25], ['bois_flotte', 15 + n * 15]] },
  { id: 'mer_coque', nom: 'Coque doublée', icone: 'corail', max: 3, effet: (n) => `Encaisse ${5 + n * 2} chocs`, cout: (n) => [['sou', 12 + n * 18], ['bois_flotte', 10 + n * 10]] },
  { id: 'mer_corde', nom: 'Corde tressée', icone: 'algue', max: 3, effet: (n) => `La corde chauffe ${n * 18} % moins vite`, cout: (n) => [['sou', 10 + n * 15], ['algue', 12 + n * 12]] },
  { id: 'mer_lanterne', nom: 'Fanal de proue', icone: 'perle', max: 3, effet: (n) => `Voit ${n * 18} % plus loin dans la brume, et la nuit tombe ${n * 25} s plus tard`, cout: (n) => [['sou', 15 + n * 20], ['perle', 1 + n]] },
];
