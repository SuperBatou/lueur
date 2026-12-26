// Le Songe sans fond : l'après-jeu des Songes, pensé comme un jeu incrémental.
// - Des profondeurs générées sans fin : salle, Ombres, altérations et gardiens changent à chaque descente,
//   et tout devient plus dur de façon exponentielle (PV ×1,16 par profondeur).
// - Les Échos gagnés en descendant achètent des améliorations sans plafond (coûts géométriques),
//   et élèvent les runes du bâton une par une.
// - L'Éveil (prestige) remet les Échos et les améliorations à zéro contre de la Lucidité, un multiplicateur permanent.
// - Le Puits murmure : il produit des Échos même quand on ne joue pas (12 h au plus).
import { aleatoire } from '../jeu/outils.ts';
import { RUNE, type Element } from './runes.ts';
import { OMBRE, SONGE, type Songe, type SongeId, type Vague } from './songes.ts';

export const SONGE_SANS_FOND: SongeId = 'sans_fond';
/** Un gardien toutes les cinq profondeurs ; ailleurs, une brèche s'ouvre quand le temps est écoulé. */
export const PALIER_GARDIEN = 5;
export const GARDIENS = ['grand_cauchemar', 'dormeur_pale', 'gardien_cristal', 'reine_ombres', 'insomnie'];
/** PV de base d'un gardien (multipliés par la profondeur), quel que soit son songe d'origine. */
export const PV_GARDIEN = 6000;
const THEMES: SongeId[] = ['jardin', 'brumes', 'abime', 'etoiles', 'insomnie'];
const ELEMENTS: Element[] = ['givre', 'braise', 'foudre', 'nature', 'lumiere'];

// ─── Altérations : ce qui change d'une profondeur à l'autre ──────────────
export type AlterationId = 'veloces' | 'carapaces' | 'boucliers' | 'nuee' | 'colosses' | 'fureur' | 'prisme_noir' | 'mana_tari'
  | 'sans_repit' | 'eclats_noirs' | 'scission' | 'majeures';
export interface Alteration { id: AlterationId; nom: string; desc: string; bonus: number }
export const ALTERATIONS: Alteration[] = [
  { id: 'veloces', nom: 'Ombres véloces', desc: 'Les Ombres vont 30 % plus vite.', bonus: 15 },
  { id: 'carapaces', nom: 'Carapaces', desc: 'Toutes les Ombres ont 3 d’armure de plus : les petits coups s’y brisent.', bonus: 20 },
  { id: 'boucliers', nom: 'Boucliers de nuit', desc: 'Chaque Ombre arrive avec 2 boucliers de plus : il faut des zones pour les briser.', bonus: 20 },
  { id: 'nuee', nom: 'Nuée', desc: '60 % d’Ombres en plus, un peu moins solides.', bonus: 20 },
  { id: 'colosses', nom: 'Colosses', desc: 'Ombres deux fois plus solides, mais un tiers de moins.', bonus: 20 },
  { id: 'fureur', nom: 'Rage', desc: 'Les Ombres frappent 40 % plus fort.', bonus: 20 },
  { id: 'prisme_noir', nom: 'Prisme noir', desc: 'Toutes les Ombres résistent à un élément.', bonus: 15 },
  { id: 'mana_tari', nom: 'Mana tari', desc: 'Ton bâton regagne son mana 35 % moins vite.', bonus: 15 },
  { id: 'sans_repit', nom: 'Sans répit', desc: 'Aucun cœur ne tombe, aucune régénération, et les sorts ne soignent plus.', bonus: 15 },
  { id: 'eclats_noirs', nom: 'Éclats noirs', desc: 'Une Ombre sur cinq lance des éclats.', bonus: 20 },
  { id: 'scission', nom: 'Scission', desc: 'Les Ombres ordinaires se scindent en deux en se dissipant.', bonus: 20 },
  { id: 'majeures', nom: 'Nuit des majeures', desc: 'Deux fois plus d’Ombres majeures.', bonus: 15 },
];
export const ALTERATION: Record<AlterationId, Alteration> = Object.fromEntries(ALTERATIONS.map((a) => [a.id, a])) as Record<AlterationId, Alteration>;

/** Une profondeur générée : la salle et ses vagues (sous la forme d'un songe), ses altérations, son gardien. */
export interface Profondeur {
  p: number;
  songe: Songe;
  alterations: AlterationId[];
  resiste?: Element;
  gardien: string | null;
  duree: number;        // secondes avant la brèche (ou le gardien)
  bonusEchos: number;   // % d'Échos en plus grâce aux altérations
}

/** Les Ombres ordinaires de chaque songe (après le mélange des Ombres de Solaria). */
function ombresDuSonge(id: SongeId) {
  return [...new Set(SONGE[id].vagues.flatMap((v) => v.ombres))];
}

export function nbAlterations(p: number) { return Math.min(5, Math.floor((p + 1) / 3)); }

export function genererProfondeur(p: number, graine: number): Profondeur {
  const r = aleatoire((graine ^ Math.imul(p, 0x9e3779b1)) >>> 0);
  const themeId = r.choix(THEMES);
  const base = SONGE[themeId];
  const tier = Math.min(THEMES.length - 1, Math.floor((p - 1) / 3));
  // Les Ombres : surtout celles du songe le plus profond atteint, avec quelques autres.
  const recentes = ombresDuSonge(THEMES[tier]);
  const toutes = [...new Set(THEMES.slice(0, tier + 1).flatMap(ombresDuSonge))];
  const pool = new Set<string>();
  while (pool.size < Math.min(4, recentes.length)) pool.add(r.choix(recentes));
  while (pool.size < Math.min(7, toutes.length)) pool.add(r.choix(toutes));
  const ombres = [...pool];

  // Altérations, sans doublon.
  const alterations: AlterationId[] = [];
  const restantes = ALTERATIONS.map((a) => a.id);
  for (let k = 0; k < nbAlterations(p) && restantes.length; k++) alterations.push(restantes.splice(r.entre(0, restantes.length - 1), 1)[0]);
  const a = new Set(alterations);
  const resiste = a.has('prisme_noir') ? r.choix(ELEMENTS) : undefined;

  const duree = 75 + Math.min(45, p);
  const gardien = p % PALIER_GARDIEN === 0 ? GARDIENS[(p / PALIER_GARDIEN - 1) % GARDIENS.length] : null;
  const vagues: Vague[] = [];
  for (let k = 0; k < 4; k++) {
    vagues.push({
      de: Math.round(duree * k / 4), a: Math.round(duree * (k + 1) / 4),
      ombres: ombres.slice(0, Math.min(ombres.length, 3 + k)),
      cadence: Math.max(380, 1150 - 160 * k - 4 * p), lot: Math.min(9, 2 + k + Math.floor(p / 8)),
    });
  }
  vagues.push({ de: duree, a: 99999, ombres, cadence: Math.max(420, 900 - 4 * p), lot: Math.min(8, 3 + Math.floor(p / 8)) });
  const nbMajeures = Math.min(7, 1 + Math.floor(p / 4)) * (a.has('majeures') ? 2 : 1);
  const majeures = Array.from({ length: nbMajeures }, (_, i) => ({ t: Math.round(duree * (0.22 + 0.72 * i / Math.max(1, nbMajeures))), id: r.choix(['ogre', 'colosse']) }));

  const songe: Songe = {
    ...SONGE.sans_fond,
    nom: `Profondeur ${p}`,
    taille: { l: r.entre(58, 70), h: r.entre(40, 48) },
    pv: 3 * Math.pow(1.16, p - 1) * (a.has('colosses') ? 2 : 1) * (a.has('nuee') ? 0.8 : 1),
    degats: 1.8 * Math.pow(1.085, p - 1) * (a.has('fureur') ? 1.4 : 1),
    vitesse: (1 + Math.min(0.4, 0.01 * (p - 1))) * (a.has('veloces') ? 1.3 : 1),
    densite: (1.2 + Math.min(0.9, 0.035 * (p - 1))) * (a.has('nuee') ? 1.6 : 1) * (a.has('colosses') ? 0.67 : 1),
    butin: 3 + 0.12 * p,
    vagues, majeures,
    boss: gardien ?? 'insomnie',
    tempsBoss: duree,
    recompense: { cristal_reve: 1 + Math.floor(p / 20), larme_ombre: 3 + Math.floor(p / 10), eclat_runique: 2 + Math.floor(p / 10) },
    theme: { ...base.theme },
  };
  return { p, songe, alterations, resiste, gardien, duree, bonusEchos: alterations.reduce((s, id) => s + ALTERATION[id].bonus, 0) };
}

/** Échos d'une profondeur franchie, avant les multiplicateurs (améliorations, Lucidité). */
export function echosProfondeur(p: number, bonusPct = 0) {
  return Math.round(4 * Math.pow(1.17, p - 1) * (1 + bonusPct / 100));
}

// ─── Le grand saut : une brèche plonge d'autant plus loin que le lapin est fort ───
/** La Fureur mesure sa puissance (PV des Ombres ×1,12 par point, contre ×1,16 par profondeur) : à `parPoint` profondeur par point,
 *  on arrive un peu avant l'endroit où les Ombres lui tiennent tête. `max` : profondeurs d'un coup, au plus. */
export const SAUT = { parPoint: 0.25, max: 10 };
/** Où mène la brèche : une profondeur plus bas, ou bien plus. Un grand saut s'arrête sur le dernier gardien à portée. */
export function arriveeBreche(p: number, fureur: number) {
  const loin = p + Math.min(SAUT.max, 1 + Math.floor(fureur * SAUT.parPoint));
  const gardien = Math.floor(loin / PALIER_GARDIEN) * PALIER_GARDIEN;
  return gardien > p ? gardien : loin;
}
/** Échos gagnés en allant de `p` à `arrivee` : toutes les profondeurs traversées comptent en entier. */
export function echosDescente(p: number, arrivee: number, bonusPct = 0) {
  let n = 0;
  for (let k = p; k < arrivee; k++) n += echosProfondeur(k, bonusPct);
  return n;
}
/** Le butin des profondeurs sautées (celle qu'on quitte a déjà donné le sien). */
export function butinSaute(p: number, arrivee: number): Record<string, number> {
  let n = 0;
  for (let k = p + 1; k < arrivee; k++) n += 2 + Math.floor(k / 10);
  return n ? { larme_ombre: n, eclat_runique: n, poussiere_songe: 10 * n } : {};
}

// ─── Le Puits des échos : améliorations sans plafond ─────────────────────
export type AmeliorationId = 'force' | 'vie' | 'mana' | 'hate' | 'moisson' | 'butin' | 'savoir' | 'ancre' | 'murmure';
export interface Amelioration {
  id: AmeliorationId; nom: string; icone: string;
  base: number; facteur: number; max?: number;
  effet: (n: number) => string;
}
export const AMELIORATIONS: Amelioration[] = [
  { id: 'force', nom: 'Écho de force', icone: 'rune_puissance', base: 10, facteur: 1.3, effet: (n) => `dégâts ×${fmt(Math.pow(1.12, n))}` },
  { id: 'vie', nom: 'Écho de vie', icone: 'coeur', base: 10, facteur: 1.3, effet: (n) => `PV ×${fmt(Math.pow(1.1, n))}` },
  { id: 'mana', nom: 'Écho de mana', icone: 'rune_vierge', base: 14, facteur: 1.32, effet: (n) => `mana et régénération ×${fmt(Math.pow(1.08, n))}` },
  { id: 'hate', nom: 'Écho de hâte', icone: 'rune_hate', base: 30, facteur: 1.45, max: 15, effet: (n) => `délai et recharge du bâton −${Math.round((1 - Math.pow(0.96, n)) * 100)} %` },
  { id: 'moisson', nom: 'Écho de moisson', icone: 'poussiere_songe', base: 25, facteur: 1.38, effet: (n) => `Échos ×${fmt(Math.pow(1.15, n))}` },
  { id: 'butin', nom: 'Écho du butin', icone: 'larme_ombre', base: 20, facteur: 1.35, max: 25, effet: (n) => `poussière, larmes et éclats runiques ×${fmt(Math.pow(1.2, n))}` },
  { id: 'savoir', nom: 'Écho du savoir', icone: 'codex', base: 40, facteur: 1.7, max: 15, effet: (n) => `+${n} niveau${n > 1 ? 'x' : ''} au départ` },
  { id: 'ancre', nom: 'Ancre de profondeur', icone: 'cristal_reve', base: 60, facteur: 2.2, max: 40, effet: (n) => `partir jusqu’à la profondeur ${1 + 5 * n}` },
  { id: 'murmure', nom: 'Murmure du puits', icone: 'eclat_runique', base: 50, facteur: 1.5, effet: (n) => `production du Puits ×${fmt(Math.pow(1.25, n))}` },
];
export const AMELIORATION: Record<AmeliorationId, Amelioration> = Object.fromEntries(AMELIORATIONS.map((a) => [a.id, a])) as Record<AmeliorationId, Amelioration>;
export const coutAmelioration = (a: Amelioration, n: number) => Math.round(a.base * Math.pow(a.facteur, n));

// ─── Runes élevées : chaque rune monte sans fin ──────────────────────────
/** Une rune de sort élevée frappe ×1,15 par niveau ; les autres coûtent 5 % de mana en moins (jusqu'à −65 %). */
export const forceRune = (niveau: number) => Math.pow(1.15, niveau);
export const coutManaRune = (niveau: number) => Math.max(0.35, Math.pow(0.95, niveau));
export function coutElevation(id: string, niveau: number) {
  const rarete = RUNE[id]?.rarete ?? 1;
  return Math.round(12 * Math.pow(1.33, niveau) * (1 + 0.5 * (rarete - 1)));
}

// ─── Lucidité (Éveil) ────────────────────────────────────────────────────
export const PROFONDEUR_EVEIL = 15;
export const luciditeGagnee = (recordCycle: number) => recordCycle < PROFONDEUR_EVEIL ? 0 : Math.floor(Math.pow(recordCycle / 8, 1.8));
export const lucidite = {
  degats: (l: number) => Math.pow(1.05, l),
  pv: (l: number) => Math.pow(1.03, l),
  echos: (l: number) => Math.pow(1.06, l),
};

// ─── Le Puits murmure (production pendant l'absence) ──────────────────────
export const HEURES_PUITS = 12;
export function productionPuitsParHeure(recordCycle: number, multEchos: number, murmure: number) {
  if (recordCycle < 3) return 0;
  return echosProfondeur(Math.max(1, Math.floor(recordCycle * 0.5))) * 3 * multEchos * Math.pow(1.25, murmure);
}

/** Les grands nombres des incrémentaux : 1 234 · 12,3 k · 4,56 M · 7,8 Md · puis 1,2e15. */
export function fmt(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  const a = Math.abs(n);
  const v = (x: number, d: number) => x.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  if (a < 10) return v(n, 2);
  if (a < 10000) return v(Math.round(n), 0);
  const unites: [number, string][] = [[1e12, ' T'], [1e9, ' Md'], [1e6, ' M'], [1e3, ' k']];
  if (a >= 1e15) return n.toExponential(2).replace('.', ',').replace('e+', 'e');
  for (const [u, s] of unites) if (a >= u) return v(n / u, n / u < 100 ? 2 : 1) + s;
  return v(n, 0);
}

/** Nom d'un gardien pour la profondeur p (null si pas de gardien). */
export const nomGardien = (p: number) => p % PALIER_GARDIEN === 0 ? OMBRE[GARDIENS[(p / PALIER_GARDIEN - 1) % GARDIENS.length]].nom : null;
