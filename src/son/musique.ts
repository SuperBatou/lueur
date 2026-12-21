// La musique des Songes (et de Port-Fanal) : un petit orchestre synthétisé, joué en direct (rien à charger).
// Chaque salle a son thème (tempo, mode, grilles d'accords, instruments) ; la mélodie est composée
// à partir d'une graine, et l'arrangement suit la nuit : il s'étoffe quand les Ombres affluent,
// change de grille pour le boss, et finit sur une fanfare ou une complainte.
import {
  alea, ampli, bruit, distorsion, filtre, glisse, graineDe, hz, ondeOrgue, ondePulse, osc, panoramique, percu, reponseSalle, tenue,
  type Contexte,
} from './synthe.ts';

export type ThemeMusical = 'jardin' | 'crypte' | 'cristal' | 'nef' | 'puits' | 'ville';
type Voix = 'kalimba' | 'clavecin' | 'verre' | 'puce' | 'pluck' | 'nappe' | 'orgue' | 'chorale' | 'flute' | 'carre' | 'scie' | 'cloche';
type SonBasse = 'scie' | 'sous' | 'rugueuse';
type Basse = 'pulsee' | 'octaves' | 'galop' | 'syncope' | 'course';
type Batterie = 'disco' | 'rock' | 'cassee' | 'course';

interface Theme {
  tempo: number;
  tonique: number;       // note MIDI de la tonique
  mode: number[];        // les 7 degrés, en demi-tons
  sensible?: boolean;    // mineur harmonique : l'accord du Ve degré est majeur
  a: number[]; b: number[]; boss: number[]; // un accord par mesure (degré 0 à 6), 8 mesures
  basse: Basse; basseBoss: Basse; sonBasse: SonBasse;
  batterie: Batterie; clap?: boolean; toms?: boolean; shaker?: boolean;
  arpege: Voix; motif: number[]; pasArpege: 1 | 2; octaveArpege: number;
  nappe: Voix; septieme?: boolean;
  chant: Voix; octaveChant: number;
  pompe: number;         // creux de la « pompe » à chaque grosse caisse (0 à 1)
}

const DORIEN = [0, 2, 3, 5, 7, 9, 10], EOLIEN = [0, 2, 3, 5, 7, 8, 10], IONIEN = [0, 2, 4, 5, 7, 9, 11];

const THEMES: Record<ThemeMusical, Theme> = {
  // Jardin des songes : ré dorien, guilleret, kalimba et flûte sur un pied disco.
  jardin: {
    tempo: 118, tonique: 62, mode: DORIEN,
    a: [0, 6, 3, 0, 0, 6, 2, 3], b: [2, 3, 4, 0, 2, 3, 6, 6], boss: [0, 0, 6, 6, 2, 2, 3, 4],
    basse: 'pulsee', basseBoss: 'galop', sonBasse: 'scie', batterie: 'disco', shaker: true,
    arpege: 'kalimba', motif: [0, 2, 1, 3, 2, 4, 3, 1], pasArpege: 2, octaveArpege: 0,
    nappe: 'nappe', septieme: true, chant: 'flute', octaveChant: 0, pompe: 0.35,
  },
  // Crypte des brumes : la mineur harmonique, galop de clavecin et orgue, comme une chasse aux fantômes.
  crypte: {
    tempo: 128, tonique: 57, mode: EOLIEN, sensible: true,
    a: [0, 5, 3, 4, 0, 5, 4, 4], b: [3, 0, 4, 0, 5, 6, 4, 4], boss: [0, 0, 5, 4, 3, 3, 4, 4],
    basse: 'galop', basseBoss: 'course', sonBasse: 'scie', batterie: 'rock', toms: true,
    arpege: 'clavecin', motif: [0, 1, 2, 3, 2, 1, 2, 1], pasArpege: 1, octaveArpege: 0,
    nappe: 'orgue', chant: 'carre', octaveChant: 0, pompe: 0.3,
  },
  // Abîme de cristal : fa# mineur, cloches de verre et basse profonde sur un rythme cassé.
  cristal: {
    tempo: 122, tonique: 54, mode: EOLIEN,
    a: [0, 5, 2, 6, 0, 5, 6, 6], b: [5, 6, 4, 0, 5, 6, 2, 4], boss: [0, 0, 5, 5, 6, 6, 4, 4],
    basse: 'syncope', basseBoss: 'galop', sonBasse: 'sous', batterie: 'cassee', shaker: true,
    arpege: 'verre', motif: [0, 2, 1, 3, 2, 4, 3, 1], pasArpege: 2, octaveArpege: 12,
    nappe: 'nappe', septieme: true, chant: 'cloche', octaveChant: 12, pompe: 0.5,
  },
  // Nef des étoiles : fa majeur, épique, chœur et arpèges de console.
  nef: {
    tempo: 132, tonique: 53, mode: IONIEN,
    a: [0, 4, 5, 3, 0, 4, 3, 4], b: [5, 3, 0, 4, 5, 3, 4, 4], boss: [5, 5, 3, 3, 1, 1, 4, 4],
    basse: 'octaves', basseBoss: 'galop', sonBasse: 'scie', batterie: 'disco', clap: true, shaker: true,
    arpege: 'puce', motif: [0, 1, 2, 3, 2, 1, 2, 3], pasArpege: 1, octaveArpege: 12,
    nappe: 'chorale', chant: 'scie', octaveChant: 12, pompe: 0.45,
  },
  // Port-Fanal (v1.6) : si bémol majeur, posé et un peu jazz (septièmes), orgue doux, pluck et flûte sur un rythme cassé.
  // Calme tant que la ville dort (niveau 0) ; la Centrale rallumée lui rend sa caisse claire et son shaker (niveau 1).
  ville: {
    tempo: 100, tonique: 58, mode: IONIEN,
    a: [0, 5, 1, 4, 0, 5, 3, 4], b: [3, 2, 5, 1, 3, 4, 0, 0], boss: [0, 0, 5, 5, 3, 3, 4, 4],
    basse: 'syncope', basseBoss: 'pulsee', sonBasse: 'sous', batterie: 'cassee', shaker: true,
    arpege: 'pluck', motif: [0, 2, 1, 3, 2, 4, 3, 1], pasArpege: 2, octaveArpege: 12,
    nappe: 'orgue', septieme: true, chant: 'flute', octaveChant: 0, pompe: 0.2,
  },
  // Puits de l'Insomnie : do mineur harmonique, rapide et rugueux.
  puits: {
    tempo: 142, tonique: 60, mode: EOLIEN, sensible: true,
    a: [0, 5, 3, 4, 0, 5, 6, 4], b: [5, 6, 0, 0, 3, 4, 0, 4], boss: [0, 0, 5, 5, 3, 3, 4, 4],
    basse: 'galop', basseBoss: 'course', sonBasse: 'rugueuse', batterie: 'course', toms: true,
    arpege: 'pluck', motif: [0, 1, 2, 1, 3, 2, 1, 2], pasArpege: 1, octaveArpege: 0,
    nappe: 'orgue', chant: 'scie', octaveChant: 0, pompe: 0.4,
  },
};

// ─── Les instruments ─────────────────────────────────────────────────
// Chaque note ne crée que ses oscillateurs, ses filtres et son enveloppe : le placement stéréo, la réverbération
// et l'écho sont faits une fois pour tout l'instrument (voir les « rôles » de la séance), pour ménager les téléphones.
type Jeu = (c: Contexte, out: AudioNode, t: number, note: number, duree: number, force: number) => void;

function envoi(c: Contexte, de: AudioNode, vers: AudioNode, q: number) {
  const g = c.createGain();
  g.gain.value = q;
  de.connect(g);
  g.connect(vers);
}

/** Vibrato qui arrive doucement (en cents), branché sur plusieurs oscillateurs. */
function vibrato(c: Contexte, t: number, duree: number, freq: number, cents: number, apres: number, cibles: OscillatorNode[]) {
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.setValueAtTime(0, t + apres);
  g.gain.linearRampToValueAtTime(cents, t + apres + 0.2);
  osc(c, 'sine', freq, t, duree, g);
  for (const o of cibles) g.connect(o.detune);
}

/** Niveau de chaque instrument dans le mélange (mesuré : une couche seule, en LUFS, puis ramenée à sa place
 *  par rapport à la batterie : basse −1 dB, chant −2, arpège −5, nappe −7). */
const NIVEAUX: Record<Voix, number> = {
  kalimba: 0.54, clavecin: 1.7, verre: 0.65, puce: 2.1, pluck: 1,
  nappe: 0.89, orgue: 1.06, chorale: 0.51, flute: 0.78, carre: 1.4, scie: 1.57, cloche: 0.74,
};
const NIVEAUX_BASSE: Record<SonBasse, number> = { scie: 0.6, sous: 0.44, rugueuse: 0.62 };

/** Part de chaque instrument envoyée à la réverbération et à l'écho. */
const ENVOIS: Record<Voix, [number, number]> = {
  kalimba: [0.3, 0.18], clavecin: [0.3, 0], verre: [0.45, 0.22], puce: [0.15, 0.28], pluck: [0.15, 0.2],
  nappe: [0.45, 0], orgue: [0.4, 0], chorale: [0.55, 0], flute: [0.3, 0.22], carre: [0.2, 0.3], scie: [0.3, 0.3], cloche: [0.45, 0.25],
};

const VOIX: Record<Voix, Jeu> = {
  kalimba: (c, out, t, n, _d, v) => {
    const f = hz(n);
    const g = ampli(c, 0, out);
    percu(g.gain, t, 0.5 * v, 0.002, 0.16);
    const p = osc(c, 'sine', f, t, 0.85, g);
    const m = ampli(c, 0, p.frequency);
    percu(m.gain, t, f * 1.5, 0.001, 0.015);
    osc(c, 'sine', f * 7, t, 0.1, m);
    const g2 = ampli(c, 0, out);
    percu(g2.gain, t, 0.12 * v, 0.002, 0.06);
    osc(c, 'sine', f * 2, t, 0.32, g2);
  },
  clavecin: (c, out, t, n, _d, v) => {
    const f = hz(n);
    const g = ampli(c, 0, out);
    percu(g.gain, t, 0.2 * v, 0.001, 0.11);
    const lp = filtre(c, 'lowpass', 6500, 0.7, filtre(c, 'highpass', 250, 0.7, g));
    lp.frequency.setValueAtTime(6500, t);
    lp.frequency.setTargetAtTime(1800, t, 0.12);
    osc(c, 'sawtooth', f, t, 0.56, lp);
    osc(c, 'square', f * 2, t, 0.56, ampli(c, 0.25, lp), 5);
  },
  verre: (c, out, t, n, _d, v) => {
    const f = hz(n);
    const g = ampli(c, 0.3 * v, out);
    for (const [k, a, d] of [[1, 1, 0.35], [2.756, 0.45, 0.12], [5.404, 0.22, 0.05]]) {
      const gk = ampli(c, 0, g);
      percu(gk.gain, t, a, 0.002, d);
      osc(c, 'sine', f * k, t, d * 5 + 0.03, gk);
    }
  },
  puce: (c, out, t, n, d, v) => {
    const f = hz(n);
    const g = ampli(c, 0, out);
    tenue(g.gain, t, 0.13 * v, 0.002, 0.05, 0.6, Math.max(0.03, d * 0.8), 0.015);
    osc(c, ondePulse(c, 0.25), f, t, d + 0.1, filtre(c, 'lowpass', 7000, 0.5, g));
  },
  pluck: (c, out, t, n, _d, v) => {
    const f = hz(n);
    const g = ampli(c, 0, out);
    percu(g.gain, t, 0.22 * v, 0.002, 0.09);
    const lp = filtre(c, 'lowpass', 4200, 4, g);
    lp.frequency.setValueAtTime(4200, t);
    lp.frequency.setTargetAtTime(450, t, 0.07);
    osc(c, 'sawtooth', f, t, 0.46, lp, -4);
    osc(c, 'sawtooth', f, t, 0.46, lp, 4);
  },
  // Nappes : une note par appel
  nappe: (c, out, t, n, d, v) => {
    const f = hz(n);
    const g = ampli(c, 0, out);
    tenue(g.gain, t, 0.06 * v, 0.35, 0.8, 0.85, d, 0.2);
    const lp = filtre(c, 'lowpass', 1300, 0.6, g);
    osc(c, 'sawtooth', f, t, d + 1.0, lp, -10);
    osc(c, 'sawtooth', f, t, d + 1.0, lp, 10);
  },
  orgue: (c, out, t, n, d, v) => {
    const f = hz(n);
    const trem = ampli(c, 1, out);
    osc(c, 'sine', 5.6, t, d + 0.6, ampli(c, 0.18, trem.gain));
    const g = ampli(c, 0, trem);
    tenue(g.gain, t, 0.07 * v, 0.04, 0.3, 0.9, d, 0.1);
    osc(c, ondeOrgue(c), f, t, d + 0.6, filtre(c, 'lowpass', 3500, 0.5, g));
  },
  chorale: (c, out, t, n, d, v) => {
    const f = hz(n);
    const g = ampli(c, 0, out);
    tenue(g.gain, t, 0.5 * v, 0.4, 0.8, 0.9, d, 0.25);
    const entree = c.createGain();
    for (const [fr, q, a] of [[730, 6, 1], [1090, 7, 0.6], [2440, 9, 0.3]]) entree.connect(filtre(c, 'bandpass', fr, q, ampli(c, a, g)));
    const oscs = [-8, 8].map((des) => osc(c, 'sawtooth', f, t, d + 1.2, entree, des));
    vibrato(c, t, d + 1.2, 5, 7, 0, oscs);
  },
  // Voix de chant
  flute: (c, out, t, n, d, v) => {
    const f = hz(n);
    const g = ampli(c, 0, out);
    tenue(g.gain, t, 0.2 * v, 0.03, 0.1, 0.8, d * 0.95, 0.06);
    const lp = filtre(c, 'lowpass', 3200, 0.5, g);
    const o1 = osc(c, 'triangle', f, t, d + 0.35, lp);
    const o2 = osc(c, 'sine', f * 2, t, d + 0.35, ampli(c, 0.2, lp));
    vibrato(c, t, d + 0.35, 5.5, 14, Math.min(0.15, d * 0.5), [o1, o2]);
    const gb = ampli(c, 0, out);
    tenue(gb.gain, t, 0.035 * v, 0.02, 0.05, 0.4, d * 0.9, 0.04);
    bruit(c, t, d + 0.25, filtre(c, 'bandpass', f * 2, 2, gb));
  },
  carre: (c, out, t, n, d, v) => {
    const f = hz(n);
    const g = ampli(c, 0, out);
    tenue(g.gain, t, 0.1 * v, 0.004, 0.1, 0.75, d * 0.95, 0.04);
    const o = osc(c, 'square', f, t, d + 0.25, filtre(c, 'lowpass', 3800, 0.6, g));
    vibrato(c, t, d + 0.25, 6, 10, Math.min(0.12, d * 0.5), [o]);
  },
  scie: (c, out, t, n, d, v) => {
    const f = hz(n);
    const g = ampli(c, 0, out);
    tenue(g.gain, t, 0.1 * v, 0.006, 0.12, 0.75, d * 0.95, 0.05);
    const lp = filtre(c, 'lowpass', 5000, 1.2, g);
    lp.frequency.setValueAtTime(5000, t);
    lp.frequency.setTargetAtTime(2200, t, 0.12);
    const oscs = [-7, 7].map((des) => osc(c, 'sawtooth', f, t, d + 0.3, lp, des));
    vibrato(c, t, d + 0.3, 5.8, 12, Math.min(0.15, d * 0.5), oscs);
  },
  cloche: (c, out, t, n, d, v) => {
    const f = hz(n);
    const g = ampli(c, 0, out);
    const dd = Math.max(0.35, d * 0.5);
    percu(g.gain, t, 0.3 * v, 0.002, dd);
    const p = osc(c, 'sine', f, t, dd * 5 + 0.05, g);
    const m = ampli(c, 0, p.frequency);
    percu(m.gain, t, f * 2.2, 0.001, 0.2);
    osc(c, 'sine', f * 3.5, t, 1.0, m);
    osc(c, 'sine', f * 2, t, 1.0, ampli(c, 0.15, g));
  },
};

const BASSES: Record<SonBasse, Jeu> = {
  scie: (c, out, t, n, d, v) => {
    const f = hz(n), g = ampli(c, 0, out);
    tenue(g.gain, t, 0.3 * v, 0.003, 0.08, 0.7, d * 0.92, 0.02);
    const lp = filtre(c, 'lowpass', 400, 4, g);
    lp.frequency.setValueAtTime(500 + 2000 * v, t);
    lp.frequency.setTargetAtTime(400, t + 0.005, 0.07);
    osc(c, 'sawtooth', f, t, d + 0.12, lp, -5);
    osc(c, 'sawtooth', f, t, d + 0.12, lp, 5);
  },
  sous: (c, out, t, n, d, v) => {
    const f = hz(n), g = ampli(c, 0, out);
    tenue(g.gain, t, 0.5 * v, 0.004, 0.1, 0.8, d * 0.9, 0.03);
    const lp = filtre(c, 'lowpass', 900, 0.7, g);
    osc(c, 'sine', f, t, d + 0.15, lp);
    osc(c, 'triangle', f, t, d + 0.15, ampli(c, 0.35, lp));
    osc(c, 'sine', f * 2, t, d + 0.15, ampli(c, 0.12, lp));
  },
  rugueuse: (c, out, t, n, d, v) => {
    const f = hz(n), g = ampli(c, 0, out);
    tenue(g.gain, t, 0.24 * v, 0.003, 0.08, 0.75, d * 0.92, 0.02);
    const lp = filtre(c, 'lowpass', 1400, 1.5, g);
    lp.frequency.setValueAtTime(600 + 2000 * v, t);
    lp.frequency.setTargetAtTime(700, t, 0.08);
    const dist = distorsion(c, 3.5, lp, 'none');
    osc(c, 'sawtooth', f, t, d + 0.12, dist, -6);
    osc(c, 'sawtooth', f, t, d + 0.12, dist, 6);
  },
};

// ─── La batterie : synthétisée une fois, puis jouée comme des échantillons ───
type Fut = 'kick' | 'caisse' | 'clap' | 'ferme' | 'ouvert' | 'shaker' | 'crash' | 'tom';
type Frappe = (c: Contexte, out: AudioNode, t: number) => void;
const FUTS: Record<Fut, { duree: number; variantes: number; frappe: Frappe }> = {
  kick: { duree: 0.6, variantes: 1, frappe: (c, out, t) => {
    const g = ampli(c, 0, out);
    percu(g.gain, t, 0.85, 0.002, 0.1);
    const o = osc(c, 'sine', 170, t, 0.6, g);
    glisse(o.frequency, t, 170, 56, 0.08);
    const gk = ampli(c, 0, out);
    percu(gk.gain, t, 0.3, 0.001, 0.02);
    osc(c, 'triangle', 190, t, 0.15, gk);
    const gc = ampli(c, 0, out);
    percu(gc.gain, t, 0.22, 0.0005, 0.004);
    bruit(c, t, 0.03, filtre(c, 'highpass', 2500, 0.7, gc));
  } },
  caisse: { duree: 0.35, variantes: 2, frappe: (c, out, t) => {
    const g = ampli(c, 0, out);
    percu(g.gain, t, 0.42, 0.001, 0.05);
    bruit(c, t, 0.35, filtre(c, 'highpass', 900, 0.7, g));
    const gt = ampli(c, 0, out);
    percu(gt.gain, t, 0.38, 0.001, 0.035);
    const o = osc(c, 'triangle', 190, t, 0.25, gt);
    glisse(o.frequency, t, 190, 150, 0.05);
  } },
  clap: { duree: 0.45, variantes: 2, frappe: (c, out, t) => {
    const g = ampli(c, 0, out);
    g.gain.setValueAtTime(0, t);
    for (const dt of [0, 0.011, 0.022]) {
      g.gain.setValueAtTime(0.5, t + dt);
      g.gain.setTargetAtTime(0, t + dt + 0.0005, 0.003);
    }
    g.gain.setValueAtTime(0.5, t + 0.033);
    g.gain.setTargetAtTime(0, t + 0.0335, 0.06);
    bruit(c, t, 0.45, filtre(c, 'bandpass', 1150, 1.1, g));
  } },
  ferme: { duree: 0.08, variantes: 3, frappe: (c, out, t) => {
    const g = ampli(c, 0, out);
    percu(g.gain, t, 0.32, 0.0008, 0.012);
    bruit(c, t, 0.08, filtre(c, 'highpass', 7200, 0.8, g));
  } },
  ouvert: { duree: 0.45, variantes: 2, frappe: (c, out, t) => {
    const g = ampli(c, 0, out);
    percu(g.gain, t, 0.28, 0.0008, 0.075);
    bruit(c, t, 0.45, filtre(c, 'highpass', 7200, 0.8, g));
  } },
  shaker: { duree: 0.12, variantes: 3, frappe: (c, out, t) => {
    const g = ampli(c, 0, out);
    percu(g.gain, t, 0.16, 0.012, 0.02);
    bruit(c, t, 0.12, filtre(c, 'bandpass', 5500, 1.5, g));
  } },
  crash: { duree: 2.6, variantes: 1, frappe: (c, out, t) => {
    const g = ampli(c, 0, out);
    percu(g.gain, t, 0.24, 0.002, 0.5);
    bruit(c, t, 2.6, filtre(c, 'highpass', 4500, 0.7, g));
    const g2 = ampli(c, 0, out);
    percu(g2.gain, t, 0.12, 0.002, 0.25);
    bruit(c, t, 1.5, filtre(c, 'bandpass', 9000, 1, g2));
  } },
  // Un tom en ré (50) : les autres hauteurs le rejouent plus vite ou plus lentement.
  tom: { duree: 0.6, variantes: 1, frappe: (c, out, t) => {
    const f = hz(50), g = ampli(c, 0, out);
    percu(g.gain, t, 0.55, 0.001, 0.11);
    const o = osc(c, 'sine', f * 1.6, t, 0.6, g);
    glisse(o.frequency, t, f * 1.6, f, 0.07);
  } },
};

let kit: Map<Fut, AudioBuffer[]> | null = null;
let kitPromesse: Promise<void> | null = null;
/** Synthétise la batterie une fois (hors ligne) : chaque coup devient un échantillon. */
export function preparerBatterie(): Promise<void> {
  if (kitPromesse) return kitPromesse;
  kitPromesse = (async () => {
    const freq = 44100;
    const places: { fut: Fut; debut: number; duree: number }[] = [];
    let curseur = 0.02;
    for (const fut of Object.keys(FUTS) as Fut[]) {
      for (let v = 0; v < FUTS[fut].variantes; v++) { places.push({ fut, debut: curseur, duree: FUTS[fut].duree }); curseur += FUTS[fut].duree + 0.05; }
    }
    const c = new OfflineAudioContext(1, Math.ceil((curseur + 0.05) * freq), freq);
    for (const p of places) {
      const porte = c.createGain();
      porte.gain.setValueAtTime(0, 0);
      porte.gain.setValueAtTime(1, p.debut);
      porte.gain.setValueAtTime(1, p.debut + p.duree - 0.01);
      porte.gain.linearRampToValueAtTime(0, p.debut + p.duree);
      porte.connect(c.destination);
      FUTS[p.fut].frappe(c, porte, p.debut);
    }
    const rendu = (await c.startRendering()).getChannelData(0);
    const m = new Map<Fut, AudioBuffer[]>();
    for (const p of places) {
      const d = Math.floor(p.debut * freq), n = Math.floor(p.duree * freq);
      const b = c.createBuffer(1, n, freq);
      b.copyToChannel(rendu.slice(d, d + n), 0);
      m.set(p.fut, [...(m.get(p.fut) ?? []), b]);
    }
    kit = m;
  })().catch((e) => { console.warn('Batterie des Songes', e); });
  return kitPromesse;
}

/** Une montée de bruit avant le retour du refrain (jouée en direct : sa durée suit le tempo). */
function montee(c: Contexte, out: AudioNode, t: number, duree: number) {
  const g = ampli(c, 0, out);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.22, t + duree);
  g.gain.setTargetAtTime(0, t + duree, 0.02);
  const f = filtre(c, 'bandpass', 400, 2.5, g);
  f.frequency.setValueAtTime(400, t);
  f.frequency.exponentialRampToValueAtTime(7000, t + duree);
  bruit(c, t, duree + 0.1, f);
}

const BATTERIES: Record<Batterie, { kick: string; kick2: string; caisse: string; ferme: [string, string, string]; ouvert: string; ouvertDes: number }> = {
  disco: { kick: 'x...x...x...x...', kick2: 'x...x...x...x...', caisse: '....x.......x...', ferme: ['x...x...x...x...', 'x.x.x.x.x.x.x.x.', 'xoxoxoxoxoxoxoxo'], ouvert: '..x...x...x...x.', ouvertDes: 0 },
  rock: { kick: 'x.......x.x.....', kick2: 'x.....x.x.x...x.', caisse: '....x.......x...', ferme: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.', 'xoxoxoxoxoxoxoxo'], ouvert: '..............x.', ouvertDes: 1 },
  cassee: { kick: 'x.....x...x.....', kick2: 'x.....x.x.x...o.', caisse: '....x.......x..o', ferme: ['x.x.x.x.x.x.x.x.', 'x.xox.x.x.xox.x.', 'xoxoxoxoxoxoxoxo'], ouvert: '......x.......x.', ouvertDes: 1 },
  course: { kick: 'x...x...x...x...', kick2: 'x...x...x...x.x.', caisse: '....x.......x...', ferme: ['x.x.x.x.x.x.x.x.', 'xoxoxoxoxoxoxoxo', 'xxxxxxxxxxxxxxxx'], ouvert: '..x...x...x...x.', ouvertDes: 1 },
};
const force = (ch: string) => (ch === 'x' ? 1 : ch === 'o' ? 0.55 : 0);

/** Les basses : [pas, durée en pas, note] — r racine, o octave, q quinte, a approche de l'accord suivant. */
const MOTIFS_BASSE: Record<Basse, [number, number, 'r' | 'o' | 'q' | 'a'][]> = {
  pulsee: [[0, 2, 'r'], [2, 2, 'r'], [4, 2, 'r'], [6, 2, 'r'], [8, 2, 'r'], [10, 2, 'r'], [12, 2, 'q'], [14, 2, 'a']],
  octaves: [[0, 2, 'r'], [2, 2, 'o'], [4, 2, 'r'], [6, 2, 'o'], [8, 2, 'r'], [10, 2, 'o'], [12, 2, 'r'], [14, 2, 'o']],
  galop: [[0, 2, 'r'], [2, 1, 'r'], [3, 1, 'r'], [4, 2, 'r'], [6, 1, 'r'], [7, 1, 'r'], [8, 2, 'r'], [10, 1, 'r'], [11, 1, 'r'], [12, 2, 'q'], [14, 1, 'o'], [15, 1, 'a']],
  syncope: [[0, 3, 'r'], [3, 3, 'r'], [6, 2, 'o'], [8, 3, 'r'], [11, 3, 'q'], [14, 2, 'a']],
  course: Array.from({ length: 16 }, (_, k) => [k, 1, k % 4 === 2 ? 'o' : k === 15 ? 'a' : 'r'] as [number, number, 'r' | 'o' | 'q' | 'a']),
};

// ─── La mélodie ──────────────────────────────────────────────────────
interface NoteChant { pas: number; duree: number; degre: number }
/** Cellules rythmiques d'une demi-mesure (8 pas) : [début, durée]. */
const CELLULES: [number, number][][] = [
  [[0, 4], [4, 4]],
  [[0, 2], [2, 2], [4, 4]],
  [[0, 3], [3, 3], [6, 2]],
  [[0, 6], [6, 2]],
  [[0, 2], [2, 2], [4, 2], [6, 2]],
  [[2, 2], [4, 4]],
  [[0, 1], [1, 1], [2, 2], [4, 4]],
  [[0, 2], [2, 4], [6, 2]],
];
const FINS: [number, number][][] = [[[0, 8]], [[0, 4], [4, 4]], [[0, 6]], [[0, 3], [3, 5]]];
const PAS_MELODIE = [-1, 1, -1, 1, -2, 2, 2, -2, 3, -3, 0, 4];
const BAS = 2, HAUT = 11, CENTRE = 7;

const estTon = (accord: number, d: number, tons = [0, 2, 4]) => tons.includes((((d - accord) % 7) + 7) % 7);
function procheTon(accord: number, d: number, tons?: number[]): number {
  let meilleur = d, ecart = 99;
  for (let x = d - 4; x <= d + 4; x++) {
    if (!estTon(accord, x, tons) || x < BAS - 1 || x > HAUT + 1) continue;
    const e = Math.abs(x - d) + (x === d ? -0.5 : 0);
    if (e < ecart) { ecart = e; meilleur = x; }
  }
  return meilleur;
}

function motif(r: () => number, vif: boolean) {
  const pool = vif ? CELLULES : CELLULES.filter((_, i) => i !== 4 && i !== 6);
  const cellule = () => pool[Math.floor(r() * pool.length)];
  const cellules = [cellule(), cellule(), cellule(), FINS[Math.floor(r() * FINS.length)]];
  const n = cellules.reduce((s, c) => s + c.length, 0);
  const ecarts: number[] = [];
  for (let i = 0; i < n; i++) {
    let e = PAS_MELODIE[Math.floor(r() * PAS_MELODIE.length)];
    // Une arche : ça monte au début du motif, ça redescend à la fin.
    if (i < n / 2 && e < 0 && r() < 0.5) e = -e;
    if (i >= n / 2 && e > 0 && r() < 0.5) e = -e;
    ecarts.push(i === 0 ? 0 : e);
  }
  return { cellules, ecarts };
}

/** Une mélodie de 8 mesures : motif, motif, variation, cadence. Les temps forts tombent sur les notes de l'accord. */
function composer(grille: number[], r: () => number, vif: boolean): NoteChant[] {
  const A = motif(r, vif), B = motif(r, vif);
  const nb = (m: { cellules: [number, number][][] }, k: number) => m.cellules.slice(0, k).reduce((s, c) => s + c.length, 0);
  const plans = [
    A, A,
    { cellules: [A.cellules[0], A.cellules[1], B.cellules[2], B.cellules[3]], ecarts: [...A.ecarts.slice(0, nb(A, 2)), ...B.ecarts.slice(nb(B, 2))] },
    { cellules: [A.cellules[0], [[0, 8]] as [number, number][], [], []], ecarts: [...A.ecarts.slice(0, nb(A, 1)), 0] },
  ];
  const notes: NoteChant[] = [];
  let d = CENTRE;
  plans.forEach((pl, ip) => {
    let i = 0;
    pl.cellules.forEach((cel, h) => {
      const mesure = ip * 2 + (h >> 1);
      const accord = grille[mesure];
      for (const [debut, duree] of cel) {
        if (i === 0) d = procheTon(accord, ip === 0 ? CENTRE : d);
        else d += pl.ecarts[i] ?? 0;
        if (d > HAUT) d = 2 * HAUT - d;
        if (d < BAS) d = 2 * BAS - d;
        if (debut % 4 === 0) d = procheTon(accord, d);
        if (ip === 3 && h === 1) d = procheTon(accord, d, [0]); // on finit sur la racine
        notes.push({ pas: mesure * 16 + (h & 1) * 8 + debut, duree, degre: d });
        i++;
      }
    });
  });
  return notes;
}

// ─── La séance : une musique qui joue ─────────────────────────────────
type Section = 'a' | 'a2' | 'b' | 'pont' | 'boss' | 'boss2';
interface Phrase { section: Section; grille: number[]; chant: NoteChant[] | null; crash: boolean }
/** Un instrument dans le mélange : trois entrées (gauche, centre, droite), ses envois faits une fois pour toutes. */
interface Role { g: AudioNode; c: AudioNode; d: AudioNode }

const AVANCE = 0.3;     // s planifiées d'avance
const TIC = 40;         // ms entre deux planifications
/** Volume de la musique des Songes pour un réglage « Musique » à 1 (calé sur les anciennes musiques). */
const NIVEAU_MUSIQUE = 0.4;

interface OptionsSeance { volume: number; profondeur?: number; graine?: string; niveauMin?: number; sans?: string[] /* essais : couches coupées */ }

export class Seance {
  private maitre: GainNode;
  private sourdine: GainNode;
  private etouffoir: BiquadFilterNode;
  private pompe: GainNode;
  private envoiRev: GainNode;
  private echo: DelayNode;
  private arpege: Role;
  private nappe: Role;
  private chant: Role;
  private basse: AudioNode;
  private batterie: Role;     // sèche : grosse caisse, charleston (à droite), shaker (à gauche)
  private batterieRev: AudioNode; // caisse claire, clap, toms, cymbale : un peu de réverbération
  private th: Theme;
  private tempo: number;
  private transpo: number;
  private pas = 0;
  private mesure = 0;
  private prochain = 0;
  private phrase: Phrase;
  private nPhrases = 0;
  private niveau = 0;
  private niveauMin: number;
  private bossDemande = false;
  private enBoss = false;
  private fin: 'victoire' | 'defaite' | null = null;
  private arrete = false;
  private minuteur: ReturnType<typeof setInterval> | null = null;
  private chants: Record<'a' | 'b' | 'boss', NoteChant[]>;
  private sans: Set<string>;

  constructor(private c: BaseAudioContext, destination: AudioNode, theme: ThemeMusical, o: OptionsSeance) {
    const th = THEMES[theme];
    this.th = th;
    const p = o.profondeur ?? 0;
    // Le Songe sans fond accélère et change de tonalité au fil des gardiens.
    this.tempo = th.tempo + Math.min(14, Math.floor(p / 3));
    this.transpo = p ? [0, 2, -1, 3, 1][Math.floor(p / 5) % 5] : 0;
    this.niveauMin = o.niveauMin ?? (p >= 10 ? 1 : 0);
    this.niveau = this.niveauMin;
    this.sans = new Set(o.sans ?? []);
    const r = alea(graineDe(o.graine ?? theme));
    this.chants = { a: composer(th.a, r, false), b: composer(th.b, r, true), boss: composer(th.boss, r, true) };

    // Le mélange : compression douce puis limiteur, un filtre pour étouffer la musique pendant les menus.
    this.maitre = ampli(c, 0, destination);
    const limiteur = c.createDynamicsCompressor();
    limiteur.threshold.value = -3; limiteur.knee.value = 0; limiteur.ratio.value = 20; limiteur.attack.value = 0.001; limiteur.release.value = 0.08;
    limiteur.connect(this.maitre);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.2;
    comp.connect(limiteur);
    this.sourdine = ampli(c, 1, comp);
    const presence = filtre(c, 'peaking', 2200, 0.8, this.sourdine);
    presence.gain.value = 3;
    const etagere = filtre(c, 'lowshelf', 100, 0.7, presence);
    etagere.gain.value = -5;
    this.etouffoir = filtre(c, 'lowpass', 20000, 0.5, filtre(c, 'highpass', 32, 0.7, etagere));
    const mix = ampli(c, 1, this.etouffoir);
    // « Pompe » : la basse, les nappes et les arpèges s'effacent un instant à chaque grosse caisse.
    this.pompe = ampli(c, 1, mix);
    // Réverbération mono (moins coûteuse), élargie par un léger retard à droite.
    this.envoiRev = c.createGain();
    this.envoiRev.channelCount = 1;
    this.envoiRev.channelCountMode = 'explicit';
    if (!this.sans.has('rev')) {
      const rev = c.createConvolver();
      rev.buffer = reponseSalle(c, 1.3, 0.6, 1);
      this.envoiRev.connect(rev);
      const retourRev = ampli(c, 0.5, panoramique(c, -0.6, mix));
      rev.connect(retourRev);
      const decale = c.createDelay(0.1);
      decale.delayTime.value = 0.017;
      rev.connect(decale);
      decale.connect(ampli(c, 0.5, panoramique(c, 0.6, mix)));
    }
    this.echo = c.createDelay(1.5);
    this.echo.delayTime.value = 3 * 60 / this.tempo / 4;
    this.echo.connect(filtre(c, 'lowpass', 2600, 0.5, ampli(c, 0.32, this.echo)));
    this.echo.connect(ampli(c, 0.3, mix));
    this.arpege = this.role(th.arpege, this.pompe);
    this.nappe = this.role(th.nappe, this.pompe);
    this.chant = this.role(th.chant, mix);
    this.basse = ampli(c, NIVEAUX_BASSE[th.sonBasse], this.pompe);
    this.batterie = { g: panoramique(c, -0.25, mix), c: ampli(c, 1, mix), d: panoramique(c, 0.22, mix) };
    this.batterieRev = ampli(c, 1, mix);
    envoi(c, this.batterieRev, this.envoiRev, 0.28);

    this.maitre.gain.setValueAtTime(0, c.currentTime);
    this.maitre.gain.linearRampToValueAtTime(o.volume * NIVEAU_MUSIQUE, c.currentTime + 1.2);
    this.phrase = this.nouvellePhrase();
    this.prochain = c.currentTime + 0.08;
  }

  private role(voix: Voix, vers: AudioNode): Role {
    const c = this.c, somme = ampli(c, NIVEAUX[voix], vers);
    const [rev, echo] = ENVOIS[voix];
    if (rev) envoi(c, somme, this.envoiRev, rev);
    if (echo) envoi(c, somme, this.echo, echo);
    return { g: panoramique(c, -0.35, somme), c: somme, d: panoramique(c, 0.35, somme) };
  }

  /** En direct : planifie en avance à intervalles réguliers. */
  demarrer() {
    this.planifier();
    this.minuteur = setInterval(() => this.planifier(), TIC);
  }

  /** Planifie les notes jusqu'à `jusqua` (secondes du contexte). */
  planifier(jusqua = this.c.currentTime + AVANCE) {
    if (this.arrete) return;
    const maintenant = this.c.currentTime;
    // En retard (onglet en arrière-plan, gros à-coup) : on saute ce qui est passé plutôt que de tout jouer d'un coup.
    while (this.prochain < maintenant - 0.05 && !this.arrete) { this.prochain += this.dureePas(); this.avancer(); }
    while (this.prochain < jusqua && !this.arrete) {
      try { this.jouerPas(this.prochain); } catch (e) { console.warn('Musique des Songes', e); }
      this.prochain += this.dureePas();
      this.avancer();
    }
  }

  intensite(n: number) { this.niveau = Math.max(this.niveauMin, Math.min(2, n)); }
  boss() { this.bossDemande = true; }
  victoire() { if (!this.fin) this.fin = 'victoire'; }
  defaite() { if (!this.fin) this.fin = 'defaite'; }

  etouffer(oui: boolean) {
    const t = this.c.currentTime;
    this.etouffoir.frequency.setTargetAtTime(oui ? 900 : 20000, t, oui ? 0.08 : 0.2);
    this.sourdine.gain.setTargetAtTime(oui ? 0.7 : 1, t, 0.1);
  }

  regler(volume: number) { this.maitre.gain.setTargetAtTime(volume * NIVEAU_MUSIQUE, this.c.currentTime, 0.1); }

  arreter(fondu = 1) {
    this.arrete = true;
    if (this.minuteur) clearInterval(this.minuteur);
    this.minuteur = null;
    const t = this.c.currentTime;
    this.maitre.gain.cancelScheduledValues(t);
    this.maitre.gain.setValueAtTime(this.maitre.gain.value, t);
    this.maitre.gain.linearRampToValueAtTime(0, t + fondu);
    setTimeout(() => { try { this.maitre.disconnect(); } catch { /* déjà débranché */ } }, fondu * 1000 + 400);
  }

  private dureePas() { return 60 / this.tempo / 4; }

  private avancer() {
    this.pas++;
    if (this.pas < 16) return;
    this.pas = 0;
    this.mesure++;
    if (this.bossDemande && !this.enBoss) {
      // Le boss arrive : on change de grille dès la mesure suivante, un peu plus vite.
      this.enBoss = true;
      this.tempo += 6;
      this.mesure = 0;
      this.phrase = this.nouvellePhrase();
      return;
    }
    if (this.mesure >= 8) { this.mesure = 0; this.phrase = this.nouvellePhrase(); }
  }

  private nouvellePhrase(): Phrase {
    const n = this.nPhrases++;
    const th = this.th;
    if (this.enBoss) {
      const section = n % 2 ? 'boss2' : 'boss';
      return { section, grille: th.boss, chant: this.chants.boss, crash: true };
    }
    const cycle: Section[] = ['a', 'b', 'a2', 'b', 'pont'];
    let section = n === 0 ? 'a' : cycle[n % cycle.length];
    if (section === 'pont' && this.niveau >= 2) section = 'a2'; // pas de pause quand ça chauffe
    const grille = section === 'b' ? th.b : th.a;
    const chant = section === 'pont' ? null : section === 'b' ? this.chants.b
      : section === 'a2' ? (this.niveau >= 1 ? this.chants.a : null) : (this.niveau >= 2 ? this.chants.a : null);
    return { section, grille, chant, crash: n > 0 };
  }

  /** Note MIDI d'un degré (0 = tonique), en tenant compte de la sensible sur l'accord du Ve degré. */
  private note(d: number, accord: number) {
    const k = ((d % 7) + 7) % 7, o = Math.floor(d / 7);
    let s = 12 * o + this.th.mode[k];
    if (this.th.sensible && (((accord % 7) + 7) % 7) === 4 && k === 6) s += 1;
    return this.th.tonique + this.transpo + s;
  }

  private pomper(t: number) {
    const g = this.pompe.gain;
    g.setTargetAtTime(1 - this.th.pompe, t, 0.004);
    g.setTargetAtTime(1, t + 0.03, 0.09);
  }

  /** Un coup de batterie : l'échantillon s'il est prêt, sinon la synthèse en direct. */
  private frappe(fut: Fut, t: number, v: number, out: AudioNode, vitesse = 1) {
    const c = this.c, g = ampli(c, v, out);
    const variantes = kit?.get(fut);
    if (!variantes?.length) { FUTS[fut].frappe(c, g, t); return; }
    const src = c.createBufferSource();
    src.buffer = variantes[Math.floor(Math.random() * variantes.length)];
    if (vitesse !== 1) src.playbackRate.value = vitesse;
    src.connect(g);
    src.start(t);
  }

  private cote(r: Role, pan: number) { return pan < -0.1 ? r.g : pan > 0.1 ? r.d : r.c; }

  private jouerPas(t: number) {
    const c = this.c, th = this.th, ph = this.phrase, sans = this.sans;
    const p = this.pas, m = this.mesure, sp = this.dureePas();
    if (this.fin && p % 4 === 0) { this.finale(t); return; }
    const accord = ph.grille[m];
    const pont = ph.section === 'pont';
    const boss = this.enBoss;
    const niv = boss ? 2 : this.niveau;
    const calme = pont && m < 4;            // le creux du pont : ni grosse caisse ni basse
    const remplissage = !pont && m === 7 && p >= 12 && niv >= 1;
    const roulement = pont && m === 7;

    // Batterie
    if (!sans.has('batterie')) {
      const bat = BATTERIES[th.batterie], sec = this.batterie, rev = this.batterieRev;
      if (p === 0 && m === 0 && ph.crash) this.frappe('crash', t, boss ? 1 : 0.8, rev);
      if (!calme && !(remplissage && p > 12)) {
        const k = force((niv >= 2 ? bat.kick2 : bat.kick)[p]);
        if (k) { this.frappe('kick', t, k, sec.c); this.pomper(t); }
      }
      if (remplissage) {
        if (th.toms) this.frappe('tom', t, 0.7 + (p - 12) * 0.1, rev, 2 ** (([52, 50, 47, 43][p - 12] + this.transpo - 50) / 12));
        else this.frappe('caisse', t, 0.45 + (p - 12) * 0.17, rev);
      } else if (roulement) {
        if (p % 2 === 0 || p >= 8) this.frappe('caisse', t, 0.25 + 0.7 * p / 15, rev);
        if (p === 0) montee(c, rev, t, 16 * sp);
      } else if (!calme && (niv >= 1 || pont)) {
        const s = force(bat.caisse[p]);
        if (s) {
          this.frappe(th.clap ? 'clap' : 'caisse', t, s, rev);
          if (boss && th.clap) this.frappe('caisse', t, s * 0.6, rev);
        }
      }
      if (!remplissage) {
        const ouvert = (niv >= bat.ouvertDes || th.batterie === 'disco') && !calme ? force(bat.ouvert[p]) : 0;
        if (ouvert) this.frappe('ouvert', t, ouvert, sec.d);
        else {
          const h = force(bat.ferme[calme ? 0 : niv][p]);
          if (h) this.frappe('ferme', t, h * (calme ? 0.6 : 1), sec.d);
        }
        if (th.shaker && niv >= 1 && !calme) this.frappe('shaker', t, p % 2 ? 1 : 0.5, sec.g);
      }
    }

    // Nappe : l'accord, à chaque mesure
    if (p === 0 && !sans.has('nappe')) {
      const tons = th.septieme && !boss ? [0, 2, 4, 6] : [0, 2, 4];
      tons.forEach((ton, k) => {
        let n = this.note(accord + ton, accord);
        while (n > th.tonique + this.transpo + 7) n -= 12;
        while (n < th.tonique + this.transpo - 5) n += 12;
        VOIX[th.nappe](c, this.cote(this.nappe, [-1, 1, 0, -1][k]), t, n, 16 * sp * 0.98, ton === 6 ? 0.6 : 1);
      });
    }

    // Basse
    if (!calme && !sans.has('basse')) {
      const suivant = ph.grille[(m + 1) % 8];
      for (const [pas, duree, quoi] of MOTIFS_BASSE[boss ? th.basseBoss : th.basse]) {
        if (pas !== p) continue;
        let racine = this.note(accord, accord);
        while (racine > 47) racine -= 12;
        while (racine < 35) racine += 12;
        let n = racine;
        if (quoi === 'o') n = racine + 12;
        else if (quoi === 'q') n = racine + ((((this.note(accord + 4, accord) - this.note(accord, accord)) % 12) + 12) % 12);
        else if (quoi === 'a') {
          let cible = this.note(suivant, suivant);
          while (cible > racine + 6) cible -= 12;
          while (cible < racine - 6) cible += 12;
          const dessous = this.note(suivant - 1, suivant) - this.note(suivant, suivant);
          n = cible === racine ? racine + 12 : cible + dessous;
        }
        BASSES[th.sonBasse](c, this.basse, t, n, duree * sp, p % 4 === 0 ? 1 : 0.8);
      }
    }

    // Arpège
    if (p % th.pasArpege === 0 && !(roulement && p >= 8) && !sans.has('arpege')) {
      const k = (p / th.pasArpege) % th.motif.length;
      const idx = th.motif[ph.section === 'b' ? th.motif.length - 1 - k : k]; // à l'envers dans les couplets B
      const racine = accord >= 4 ? accord - 7 : accord;
      const n = this.note(racine + [0, 2, 4, 7, 9, 11, 14][idx], accord) + th.octaveArpege;
      VOIX[th.arpege](c, this.cote(this.arpege, k % 2 ? 1 : -1), t, n, th.pasArpege * sp * 0.9, (p % 4 === 0 ? 1 : 0.72) * (calme ? 0.8 : 1));
    }

    // Chant
    if (ph.chant && !sans.has('chant')) {
      const ici = m * 16 + p;
      for (const nc of ph.chant) {
        if (nc.pas !== ici) continue;
        const n = this.note(nc.degre, accord) + th.octaveChant;
        const duree = nc.duree * sp * 0.92;
        VOIX[th.chant](c, this.chant.c, t, n, duree, p % 4 === 0 ? 1 : 0.85);
        if (niv >= 2 || ph.section === 'boss2') VOIX[th.chant](c, this.chant.d, t, n - 12, duree, 0.45);
      }
    }
  }

  /** Fanfare (tierce picarde si le thème est mineur) ou complainte, puis silence. */
  private finale(t: number) {
    const c = this.c, th = this.th, sp = this.dureePas();
    this.arrete = true;
    if (this.minuteur) clearInterval(this.minuteur);
    this.minuteur = null;
    const ton = th.tonique + this.transpo;
    if (this.fin === 'victoire') {
      const tierce = th.mode[2] === 3 ? 4 : th.mode[2];
      this.frappe('crash', t, 1, this.batterieRev);
      this.frappe('kick', t, 1, this.batterie.c);
      [0, tierce, 7, 12].forEach((st, k) => VOIX[th.chant](c, this.chant.c, t + k * sp * 2, ton + th.octaveChant + st, sp * (k === 3 ? 14 : 2) * 0.95, 1));
      [0, tierce, 7].forEach((st, k) => VOIX[th.nappe](c, this.cote(this.nappe, [-1, 1, 0][k]), t, ton + st, sp * 16, 1));
      let basse = ton;
      while (basse > 47) basse -= 12;
      BASSES[th.sonBasse](c, this.basse, t, basse, sp * 16, 1);
      this.frappe('kick', t + sp * 8, 0.8, this.batterie.c);
      this.frappe('crash', t + sp * 8, 0.6, this.batterieRev);
      this.maitre.gain.setTargetAtTime(0, t + sp * 18, 0.5);
    } else {
      this.etouffoir.frequency.setTargetAtTime(700, t, 0.5);
      [4, 3, 2, 0].forEach((d, k) => VOIX[th.chant](c, this.chant.c, t + k * sp * 4, this.note(d, 0) + th.octaveChant - 12, sp * 4 * 0.95, 0.9));
      [0, 2, 4].forEach((d, k) => VOIX[th.nappe](c, this.cote(this.nappe, [-1, 1, 0][k]), t, this.note(d, 0) - 12, sp * 16, 0.8));
      this.maitre.gain.setTargetAtTime(0, t + sp * 14, 0.6);
    }
  }
}

// ─── Le chef d'orchestre ───────────────────────────────────────────────
class Orchestre {
  private seance: Seance | null = null;
  private theme: ThemeMusical | null = null;

  /** Le thème qui joue (null : rien). */
  enCours() { return this.theme; }

  /** Lance la musique d'une salle (fondu enchaîné avec la précédente). */
  jouer(c: AudioContext, destination: AudioNode, theme: ThemeMusical, o: OptionsSeance) {
    this.arreter(0.8);
    void preparerBatterie();
    try {
      this.seance = new Seance(c, destination, theme, o);
      this.seance.demarrer();
      this.theme = theme;
    } catch (e) {
      console.warn('Musique des Songes indisponible', e);
      this.seance = null;
    }
  }
  intensite(n: number) { this.seance?.intensite(n); }
  boss() { this.seance?.boss(); }
  victoire() { this.seance?.victoire(); }
  defaite() { this.seance?.defaite(); }
  etouffer(oui: boolean) { this.seance?.etouffer(oui); }
  regler(volume: number) { this.seance?.regler(volume); }
  arreter(fondu = 1) {
    this.seance?.arreter(fondu);
    this.seance = null;
    this.theme = null;
  }
}

export const orchestre = new Orchestre();

/** Pour les essais : rend `secondes` de musique hors ligne, avec des changements d'intensité ([seconde, niveau | 'boss' | 'victoire']).
 *  La planification avance par petits bouts (suspend/resume), comme en direct : le coût mesuré est réaliste. */
export async function rendreMusique(theme: ThemeMusical, secondes: number, etapes: [number, number | 'boss' | 'victoire' | 'defaite'][] = [], o: Partial<OptionsSeance> = {}) {
  await preparerBatterie();
  const freq = 44100, bout = 0.25;
  const c = new OfflineAudioContext(2, Math.ceil(secondes * freq), freq);
  const s = new Seance(c, c.destination, theme, { volume: 1, ...o });
  const reste = [...etapes].sort((x, y) => x[0] - y[0]);
  s.planifier(AVANCE);
  for (let t = bout; t < secondes; t += bout) {
    void c.suspend(t).then(() => {
      while (reste.length && reste[0][0] <= t) {
        const quoi = reste.shift()![1];
        if (quoi === 'boss') s.boss(); else if (quoi === 'victoire') s.victoire(); else if (quoi === 'defaite') s.defaite(); else s.intensite(quoi);
      }
      s.planifier(t + AVANCE);
      void c.resume();
    });
  }
  return c.startRendering();
}
