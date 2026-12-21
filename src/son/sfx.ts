// Bruitages des Songes : chaque sort, impact, réaction, Ombre et ramassage a son son.
// Tous sont synthétisés une fois au démarrage (OfflineAudioContext), découpés, mis au même niveau,
// puis joués à la demande avec un peu de hasard (hauteur, variante) et des garde-fous pour l'accéléré ×5.
import {
  alea, ampli, bruit, distorsion, filtre, glisse, ondePulse, osc, percu, tenue, type Contexte,
} from './synthe.ts';

type Recette = (c: Contexte, t: number, s: AudioNode, r: () => number) => void;

interface Bruitage {
  duree: number;          // secondes rendues
  niveau: number;         // volume relatif dans le mélange (0 à 1)
  variantes?: number;     // versions rendues avec un autre hasard
  ecart?: number;         // ms minimum entre deux lectures (temps réel : l'accéléré ne fait pas plus de bruit)
  voix?: number;          // lectures simultanées au plus
  priorite?: number;      // 2 et plus : passe même quand beaucoup de sons jouent
  hasard?: number;        // écart de hauteur aléatoire à chaque lecture (0,05 = ±5 %)
  recette: Recette;
}

// ─── Petits gestes de synthèse ────────────────────────────────────────
/** Une note qui glisse, en enveloppe percussive. */
function ping(c: Contexte, t: number, s: AudioNode, forme: OscillatorType, de: number, a: number, glissement: number, crete: number, d: number) {
  const g = ampli(c, 0, s);
  percu(g.gain, t, crete, 0.002, d);
  const o = osc(c, forme, de, t, Math.max(glissement, d * 7), g);
  if (de !== a) glisse(o.frequency, t, de, a, glissement);
}

/** Un souffle : du bruit dans un filtre qui balaie. */
function souffle(c: Contexte, t: number, s: AudioNode, type: BiquadFilterType, de: number, a: number, duree: number, q: number, crete: number, attaque: number, d: number) {
  const g = ampli(c, 0, s);
  percu(g.gain, t, crete, attaque, d);
  const f = filtre(c, type, de, q, g);
  if (de !== a) glisse(f.frequency, t, de, a, duree);
  bruit(c, t, Math.max(duree, attaque + d * 7), f);
}

/** Un coup sourd : un sinus qui chute, comme une grosse caisse. */
function coup(c: Contexte, t: number, s: AudioNode, de: number, a: number, crete: number, d: number) {
  const g = ampli(c, 0, s);
  percu(g.gain, t, crete, 0.002, d);
  const o = osc(c, 'sine', de, t, d * 7 + 0.05, g);
  glisse(o.frequency, t, de, a, Math.min(0.25, d * 1.5));
}

/** Une cloche FM : porteuse et modulante, l'éclat métallique s'éteint plus vite que la note. */
function cloche(c: Contexte, t: number, s: AudioNode, f: number, rapport: number, indice: number, crete: number, d: number, dIndice: number) {
  const g = ampli(c, 0, s);
  percu(g.gain, t, crete, 0.002, d);
  const p = osc(c, 'sine', f, t, d * 7 + 0.05, g);
  const m = ampli(c, 0, p.frequency);
  percu(m.gain, t, f * indice, 0.001, dIndice);
  osc(c, 'sine', f * rapport, t, d * 7 + 0.05, m);
}

/** Des grésillements : de minuscules rafales de bruit (crépitements, électricité, glace). */
function gresil(c: Contexte, t: number, s: AudioNode, n: number, etendue: number, freq: number, crete: number, r: () => number) {
  for (let k = 0; k < n; k++) {
    const tk = t + r() * etendue;
    const g = ampli(c, 0, s);
    percu(g.gain, tk, crete * (0.4 + r() * 0.6), 0.0008, 0.003 + r() * 0.01);
    bruit(c, tk, 0.07, filtre(c, 'bandpass', freq * (0.6 + r() * 0.9), 1.4, g));
  }
}

/** Un sifflement qui descend (étoile, comète, météore). */
function sifflet(c: Contexte, t: number, s: AudioNode, de: number, a: number, duree: number, crete: number) {
  const g = ampli(c, 0, s);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(crete, t + 0.04);
  g.gain.setValueAtTime(crete, t + duree * 0.75);
  g.gain.linearRampToValueAtTime(0, t + duree);
  const o = osc(c, 'sine', de, t, duree + 0.02, g);
  glisse(o.frequency, t, de, a, duree);
  osc(c, 'sine', 13, t, duree + 0.02, ampli(c, de * 0.015, o.frequency));
}

/** Un accord de cuivres qui s'ouvre (victoire sur un gardien, brèche). */
function cuivres(c: Contexte, t: number, s: AudioNode, notes: number[], crete: number, duree: number, ouverture: number) {
  notes.forEach((f, k) => {
    const g = ampli(c, 0, s);
    tenue(g.gain, t, crete, 0.02, 0.25, 0.6, duree, 0.12);
    const lp = filtre(c, 'lowpass', 400, 1.5, g);
    lp.frequency.setValueAtTime(400, t);
    lp.frequency.linearRampToValueAtTime(ouverture, t + 0.08);
    lp.frequency.setTargetAtTime(ouverture * 0.4, t + 0.1, 0.3);
    osc(c, 'sawtooth', f, t, duree + 0.6, lp, k % 2 ? 6 : -6);
    osc(c, 'sawtooth', f, t, duree + 0.6, lp, k % 2 ? -4 : 4);
  });
}

const impact = (bande: number, extra?: Recette): Recette => (c, t, s, r) => {
  souffle(c, t, s, 'bandpass', bande * (0.85 + r() * 0.3), bande, 0.04, 1.2, 0.7, 0.0008, 0.012);
  coup(c, t, s, 230, 90, 0.5, 0.025);
  extra?.(c, t, s, r);
};

// ─── Le catalogue ──────────────────────────────────────────────────────
const TIR = { niveau: 0.45, variantes: 3, ecart: 55, voix: 4, hasard: 0.05 };
const IMPACT = { duree: 0.16, niveau: 0.26, variantes: 2, ecart: 32, voix: 5, hasard: 0.08 };
const BOUM = { niveau: 0.62, variantes: 2, ecart: 70, voix: 3, hasard: 0.06, priorite: 2 };
const REACTION = { niveau: 0.55, ecart: 90, voix: 2, hasard: 0.04, priorite: 2 };

const BRUITAGES = {
  // Lancers de sorts
  tir_lumiere: { ...TIR, duree: 0.26, recette: (c, t, s, r) => {
    const f = 1500 * (0.94 + r() * 0.12);
    ping(c, t, s, 'triangle', f, f * 0.36, 0.1, 0.8, 0.035);
    ping(c, t, s, 'sine', f * 2.01, f * 0.8, 0.07, 0.3, 0.02);
    souffle(c, t, s, 'highpass', 6000, 9000, 0.05, 0.7, 0.25, 0.001, 0.008);
  } },
  tir_cristal: { ...TIR, duree: 0.34, recette: (c, t, s, r) => {
    const f = 2600 * (0.95 + r() * 0.1);
    cloche(c, t, s, f, 2.76, 0.9, 0.6, 0.05, 0.015);
    ping(c, t + 0.01, s, 'sine', f * 1.5, f * 1.5, 0.1, 0.25, 0.04);
    ping(c, t, s, 'triangle', 900, 420, 0.08, 0.4, 0.025);
  } },
  tir_lame: { ...TIR, duree: 0.34, recette: (c, t, s, r) => {
    souffle(c, t, s, 'bandpass', 2500, 9000, 0.12, 4, 0.7, 0.01, 0.035);
    cloche(c, t + 0.02, s, 1900 * (0.95 + r() * 0.1), 1.41, 1.4, 0.35, 0.06, 0.02);
  } },
  tir_givre: { ...TIR, duree: 0.3, recette: (c, t, s, r) => {
    const f = 2300 * (0.95 + r() * 0.1);
    cloche(c, t, s, f, 1.41, 1.2, 0.6, 0.05, 0.02);
    souffle(c, t, s, 'bandpass', 7000, 5000, 0.06, 2, 0.35, 0.001, 0.012);
    ping(c, t, s, 'sine', f * 0.5, f * 0.35, 0.1, 0.35, 0.03);
  } },
  tir_aiguilles: { ...TIR, duree: 0.24, recette: (c, t, s, r) => {
    for (let k = 0; k < 3; k++) {
      const f = 3000 * (0.9 + r() * 0.25);
      cloche(c, t + k * 0.035, s, f, 1.41, 0.8, 0.4 - k * 0.08, 0.022, 0.01);
    }
    souffle(c, t, s, 'highpass', 5000, 8000, 0.1, 0.7, 0.3, 0.002, 0.02);
  } },
  tir_bulle: { ...TIR, duree: 0.3, recette: (c, t, s, r) => {
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.8, 0.004, 0.05);
    const o = osc(c, 'sine', 260, t, 0.3, g);
    glisse(o.frequency, t, 260 * (0.9 + r() * 0.2), 950, 0.09);
    const g2 = ampli(c, 0, s);
    percu(g2.gain, t + 0.06, 0.4, 0.004, 0.035);
    const o2 = osc(c, 'sine', 420, t + 0.06, 0.24, g2);
    glisse(o2.frequency, t + 0.06, 420, 1400, 0.07);
  } },
  tir_braise: { ...TIR, duree: 0.45, recette: (c, t, s, r) => {
    const g = ampli(c, 0, s);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.7, t + 0.03);
    g.gain.setTargetAtTime(0, t + 0.05, 0.08);
    const f = filtre(c, 'lowpass', 300, 1.5, g);
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(2800, t + 0.05);
    f.frequency.exponentialRampToValueAtTime(600, t + 0.3);
    bruit(c, t, 0.45, f);
    coup(c, t, s, 140, 55, 0.6, 0.06);
    gresil(c, t + 0.02, s, 6, 0.25, 3000, 0.35, r);
  } },
  tir_nature: { ...TIR, duree: 0.22, recette: (c, t, s, r) => {
    souffle(c, t, s, 'bandpass', 1400, 6000, 0.08, 2.5, 0.8, 0.004, 0.03);
    ping(c, t, s, 'triangle', 650 * (0.9 + r() * 0.2), 900, 0.06, 0.35, 0.03);
  } },
  tir_luciole: { ...TIR, duree: 0.5, recette: (c, t, s, r) => {
    const f = 1700 * (0.95 + r() * 0.1);
    ping(c, t, s, 'sine', f, f, 0.4, 0.5, 0.07);
    ping(c, t + 0.035, s, 'sine', f * 1.5, f * 1.5, 0.35, 0.3, 0.06);
    souffle(c, t, s, 'highpass', 5000, 7000, 0.1, 0.7, 0.1, 0.01, 0.03);
  } },
  tir_foudre: { ...TIR, duree: 0.36, recette: (c, t, s, r) => {
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.6, 0.002, 0.06);
    const o = osc(c, 'sawtooth', 520, t, 0.36, filtre(c, 'bandpass', 1600, 1.2, g));
    glisse(o.frequency, t, 520, 140, 0.2);
    osc(c, 'square', 55 + r() * 20, t, 0.36, ampli(c, 120, o.frequency));
    gresil(c, t, s, 8, 0.18, 5000, 0.5, r);
  } },
  tir_onde: { ...TIR, variantes: 2, duree: 0.7, recette: (c, t, s) => {
    coup(c, t, s, 110, 40, 0.8, 0.12);
    const g = ampli(c, 0, s);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.04);
    g.gain.setTargetAtTime(0, t + 0.06, 0.12);
    const f = filtre(c, 'lowpass', 5000, 1, g);
    glisse(f.frequency, t, 5000, 300, 0.45);
    bruit(c, t, 0.7, f);
    ping(c, t, s, 'triangle', 420, 160, 0.4, 0.35, 0.1);
  } },
  tir_etoile: { ...TIR, variantes: 2, duree: 0.42, recette: (c, t, s, r) => {
    sifflet(c, t, s, 2600 * (0.95 + r() * 0.1), 800, 0.36, 0.5);
    souffle(c, t, s, 'highpass', 4000, 6000, 0.36, 0.7, 0.12, 0.05, 0.12);
  } },
  tir_meteore: { ...TIR, variantes: 2, duree: 0.42, recette: (c, t, s, r) => {
    const g = ampli(c, 0, s);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.7, t + 0.3);
    g.gain.linearRampToValueAtTime(0, t + 0.4);
    const f = filtre(c, 'lowpass', 300, 2, g);
    glisse(f.frequency, t, 300, 2400, 0.38);
    bruit(c, t, 0.42, f);
    sifflet(c, t, s, 420, 90, 0.38, 0.4);
    gresil(c, t + 0.1, s, 6, 0.28, 2500, 0.3, r);
  } },
  tir_comete: { ...TIR, variantes: 2, duree: 0.42, recette: (c, t, s, r) => {
    sifflet(c, t, s, 1800 * (0.95 + r() * 0.1), 600, 0.36, 0.45);
    cloche(c, t, s, 2800, 1.41, 0.8, 0.3, 0.05, 0.02);
    souffle(c, t, s, 'highpass', 3000, 7000, 0.36, 0.7, 0.15, 0.08, 0.1);
  } },
  tir_brume: { ...TIR, variantes: 2, duree: 0.9, recette: (c, t, s) => {
    const g = ampli(c, 0, s);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.06);
    g.gain.setTargetAtTime(0, t + 0.1, 0.18);
    const f = filtre(c, 'highpass', 2500, 0.7, g);
    glisse(f.frequency, t, 2500, 5500, 0.6);
    bruit(c, t, 0.9, f);
    cloche(c, t + 0.02, s, 3200, 1.41, 0.6, 0.15, 0.1, 0.05);
  } },
  tir_spores: { ...TIR, variantes: 2, duree: 0.6, recette: (c, t, s) => {
    souffle(c, t, s, 'bandpass', 700, 1500, 0.3, 1, 0.7, 0.015, 0.08);
    ping(c, t, s, 'sine', 300, 180, 0.2, 0.3, 0.05);
    souffle(c, t + 0.05, s, 'highpass', 3000, 4000, 0.4, 0.7, 0.15, 0.05, 0.1);
  } },
  tir_tourbillon: { ...TIR, variantes: 2, duree: 0.8, recette: (c, t, s, r) => {
    const g = ampli(c, 0, s);
    tenue(g.gain, t, 0.6, 0.08, 0.2, 0.8, 0.5, 0.08);
    const f = filtre(c, 'bandpass', 1500, 4, g);
    osc(c, 'sine', 8 + r() * 3, t, 0.8, ampli(c, 900, f.frequency));
    bruit(c, t, 0.8, f);
  } },
  tir_arc: { ...TIR, duree: 0.4, recette: (c, t, s, r) => {
    gresil(c, t, s, 14, 0.22, 4000, 0.8, r);
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.35, 0.003, 0.08);
    const o = osc(c, 'sawtooth', 90, t, 0.4, distorsion(c, 6, g));
    osc(c, 'square', 37, t, 0.4, ampli(c, 40, o.frequency));
    souffle(c, t, s, 'highpass', 3000, 3000, 0.2, 0.7, 0.4, 0.001, 0.03);
  } },
  tir_rayon: { ...TIR, duree: 0.4, recette: (c, t, s) => {
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.5, 0.004, 0.07);
    const f = filtre(c, 'lowpass', 6000, 3, g);
    glisse(f.frequency, t, 6000, 900, 0.3);
    const o1 = osc(c, 'sawtooth', 1100, t, 0.4, f);
    glisse(o1.frequency, t, 1100, 320, 0.28);
    const o2 = osc(c, 'square', 2216, t, 0.4, ampli(c, 0.5, f));
    glisse(o2.frequency, t, 2216, 640, 0.28);
    osc(c, 'sine', 35, t, 0.4, ampli(c, 30, o1.frequency));
  } },
  tir_orbe: { ...TIR, variantes: 2, duree: 0.45, recette: (c, t, s) => {
    const trem = ampli(c, 1, s);
    const g = ampli(c, 0, trem);
    percu(g.gain, t, 0.5, 0.02, 0.08);
    osc(c, 'sine', 18, t, 0.45, ampli(c, 0.35, trem.gain));
    const o = osc(c, 'triangle', 330, t, 0.45, g);
    glisse(o.frequency, t, 330, 660, 0.2);
    ping(c, t, s, 'sine', 1320, 1320, 0.3, 0.2, 0.06);
  } },
  tir_piege: { ...TIR, variantes: 2, duree: 0.32, recette: (c, t, s) => {
    souffle(c, t, s, 'bandpass', 2400, 2400, 0.02, 3, 0.9, 0.0005, 0.006);
    const g = ampli(c, 0, s);
    percu(g.gain, t + 0.01, 0.4, 0.01, 0.05);
    const o = osc(c, 'sawtooth', 130, t + 0.01, 0.3, filtre(c, 'bandpass', 900, 5, g));
    glisse(o.frequency, t + 0.01, 130, 85, 0.2);
    souffle(c, t + 0.02, s, 'bandpass', 3500, 5500, 0.15, 1.5, 0.3, 0.01, 0.04);
  } },
  tir_mine: { ...TIR, variantes: 2, duree: 0.3, recette: (c, t, s) => {
    cloche(c, t, s, 950, 2.7, 1.5, 0.6, 0.04, 0.01);
    const g = ampli(c, 0, s);
    g.gain.setValueAtTime(0, t + 0.06);
    g.gain.linearRampToValueAtTime(0.18, t + 0.065);
    g.gain.setValueAtTime(0.18, t + 0.11);
    g.gain.linearRampToValueAtTime(0, t + 0.12);
    osc(c, 'square', 1760, t + 0.06, 0.08, filtre(c, 'lowpass', 4000, 0.7, g));
  } },
  tir_familier: { ...TIR, duree: 0.3, recette: (c, t, s, r) => {
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.6, 0.005, 0.05);
    const o = osc(c, 'sine', 900, t, 0.3, g);
    const f0 = 900 * (0.92 + r() * 0.16);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.9, t + 0.05);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.4, t + 0.12);
    ping(c, t + 0.07, s, 'sine', 2100, 2500, 0.1, 0.25, 0.03);
  } },
  pouet: { duree: 0.5, niveau: 0.6, ecart: 120, voix: 2, hasard: 0.03, priorite: 2, recette: (c, t, s) => {
    const g = ampli(c, 0, s);
    tenue(g.gain, t, 0.7, 0.012, 0.1, 0.8, 0.34, 0.03);
    const f = filtre(c, 'bandpass', 900, 1.4, g);
    for (const [forme, desaccord, v] of [['sawtooth', 0, 1], ['square', 8, 0.45]] as const) {
      const o = osc(c, forme, 330, t, 0.48, ampli(c, v, f), desaccord);
      o.frequency.setValueAtTime(330, t + 0.13);
      o.frequency.exponentialRampToValueAtTime(440, t + 0.17);
      const lfo = ampli(c, 0, o.detune);
      lfo.gain.setValueAtTime(0, t + 0.2);
      lfo.gain.linearRampToValueAtTime(25, t + 0.32);
      osc(c, 'sine', 7, t, 0.48, lfo);
    }
  } },
  mana_vide: { duree: 0.35, niveau: 0.3, ecart: 700, voix: 1, recette: (c, t, s) => {
    souffle(c, t, s, 'lowpass', 1200, 300, 0.25, 1, 0.5, 0.005, 0.06);
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.3, 0.01, 0.06);
    const o = osc(c, 'sawtooth', 220, t, 0.35, filtre(c, 'lowpass', 800, 1, g));
    glisse(o.frequency, t, 220, 110, 0.25);
  } },
  recharge: { duree: 0.26, niveau: 0.22, ecart: 260, voix: 1, recette: (c, t, s) => {
    souffle(c, t, s, 'bandpass', 3000, 3000, 0.01, 3, 0.8, 0.0005, 0.004);
    souffle(c, t + 0.075, s, 'bandpass', 2200, 2200, 0.01, 3, 0.7, 0.0005, 0.004);
    const g = ampli(c, 0, s);
    percu(g.gain, t + 0.02, 0.25, 0.02, 0.04);
    const o = osc(c, 'triangle', 300, t + 0.02, 0.24, g);
    glisse(o.frequency, t + 0.02, 300, 760, 0.12);
  } },

  // Impacts (un par élément) et explosions
  impact_lumiere: { ...IMPACT, recette: impact(1800, (c, t, s) => ping(c, t, s, 'sine', 2600, 2600, 0.05, 0.25, 0.03)) },
  impact_givre: { ...IMPACT, recette: impact(3200, (c, t, s) => cloche(c, t, s, 3800, 1.41, 0.8, 0.25, 0.03, 0.01)) },
  impact_braise: { ...IMPACT, recette: impact(900, (c, t, s, r) => gresil(c, t, s, 3, 0.06, 2500, 0.4, r)) },
  impact_foudre: { ...IMPACT, recette: impact(2500, (c, t, s, r) => gresil(c, t, s, 5, 0.05, 6000, 0.5, r)) },
  impact_nature: { ...IMPACT, recette: impact(1100, (c, t, s) => ping(c, t, s, 'triangle', 500, 380, 0.04, 0.3, 0.025)) },
  boum: { ...BOUM, duree: 1.0, recette: (c, t, s, r) => {
    coup(c, t, s, 120, 32, 1, 0.16);
    const g = ampli(c, 0, s);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.9, t + 0.004);
    g.gain.setTargetAtTime(0, t + 0.01, 0.18);
    const lp = filtre(c, 'lowpass', 4000, 0.8, g);
    glisse(lp.frequency, t, 4000, 250, 0.6);
    bruit(c, t, 1.0, distorsion(c, 3, lp));
    gresil(c, t + 0.02, s, 8, 0.4, 2000, 0.25, r);
  } },
  boum_etoile: { ...BOUM, duree: 0.8, recette: (c, t, s, r) => {
    coup(c, t, s, 160, 50, 0.6, 0.1);
    souffle(c, t, s, 'lowpass', 3000, 300, 0.5, 0.7, 0.5, 0.003, 0.1);
    for (let k = 0; k < 7; k++) {
      const dt = 0.02 + r() * 0.4, f = 2000 + r() * 3000;
      ping(c, t + dt, s, 'sine', f, f, 0.2, 0.25 * (1 - dt), 0.04);
    }
  } },
  boum_givre: { ...BOUM, duree: 0.7, recette: (c, t, s, r) => {
    coup(c, t, s, 150, 60, 0.5, 0.06);
    for (let k = 0; k < 9; k++) cloche(c, t + r() * 0.12, s, 2500 + r() * 4500, 1.5 + r(), 1, 0.35, 0.05 + r() * 0.05, 0.01);
    souffle(c, t, s, 'highpass', 3000, 6000, 0.5, 0.7, 0.5, 0.001, 0.09);
  } },
  boum_orage: { ...BOUM, duree: 0.9, recette: (c, t, s, r) => {
    coup(c, t, s, 130, 40, 0.8, 0.12);
    gresil(c, t, s, 22, 0.45, 4500, 0.8, r);
    souffle(c, t, s, 'bandpass', 2000, 500, 0.5, 0.8, 0.5, 0.002, 0.1);
  } },
  boum_spores: { ...BOUM, duree: 0.8, recette: (c, t, s) => {
    coup(c, t, s, 120, 50, 0.7, 0.1);
    souffle(c, t, s, 'bandpass', 600, 1800, 0.5, 0.9, 0.8, 0.01, 0.12);
    souffle(c, t + 0.05, s, 'highpass', 2500, 4500, 0.5, 0.7, 0.25, 0.05, 0.12);
  } },

  // Réactions élémentaires
  reac_fonte: { ...REACTION, duree: 0.9, recette: (c, t, s) => {
    coup(c, t, s, 150, 70, 0.6, 0.05);
    const g = ampli(c, 0, s);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.6, t + 0.02);
    g.gain.setTargetAtTime(0, t + 0.03, 0.2);
    const f = filtre(c, 'highpass', 1800, 0.8, g);
    glisse(f.frequency, t, 1800, 4500, 0.6);
    bruit(c, t, 0.9, f);
  } },
  reac_surcharge: { ...REACTION, duree: 1.0, recette: (c, t, s, r) => {
    coup(c, t, s, 120, 30, 1, 0.15);
    souffle(c, t, s, 'lowpass', 3500, 300, 0.6, 0.9, 0.7, 0.003, 0.15);
    gresil(c, t, s, 24, 0.5, 5000, 0.8, r);
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.3, 0.002, 0.1);
    const o = osc(c, 'sawtooth', 600, t, 0.6, filtre(c, 'bandpass', 1800, 1, g));
    glisse(o.frequency, t, 600, 90, 0.4);
  } },
  reac_embrasement: { ...REACTION, duree: 1.0, recette: (c, t, s, r) => {
    const g = ampli(c, 0, s);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.8, t + 0.08);
    g.gain.setTargetAtTime(0, t + 0.15, 0.22);
    const f = filtre(c, 'lowpass', 300, 2, g);
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(3000, t + 0.12);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.8);
    bruit(c, t, 1.0, f);
    gresil(c, t, s, 14, 0.7, 2500, 0.45, r);
    coup(c, t, s, 90, 40, 0.5, 0.12);
  } },
  reac_supraconduction: { ...REACTION, duree: 0.75, recette: (c, t, s, r) => {
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.6, 0.002, 0.12);
    const p = osc(c, 'sine', 2600, t, 0.75, g);
    glisse(p.frequency, t, 2600, 1300, 0.5);
    osc(c, 'sine', 3640, t, 0.75, ampli(c, 1800, p.frequency));
    gresil(c, t, s, 10, 0.3, 6000, 0.5, r);
  } },
  reac_gel: { ...REACTION, duree: 0.85, recette: (c, t, s, r) => {
    gresil(c, t, s, 16, 0.25, 6500, 0.5, r);
    [1318.5, 1975.5, 2637].forEach((f, k) => ping(c, t + 0.05 + k * 0.04, s, 'sine', f, f, 0.6, 0.3, 0.12));
    souffle(c, t, s, 'highpass', 4000, 8000, 0.3, 0.7, 0.3, 0.001, 0.05);
  } },
  reac_ronces: { ...REACTION, duree: 0.55, recette: (c, t, s) => {
    souffle(c, t, s, 'bandpass', 800, 6000, 0.09, 3, 0.8, 0.01, 0.025);
    souffle(c, t + 0.08, s, 'highpass', 2500, 2500, 0.01, 0.7, 1, 0.0005, 0.004);
    souffle(c, t + 0.1, s, 'bandpass', 3000, 4500, 0.3, 1.2, 0.3, 0.02, 0.06);
  } },

  // Ombres
  critique: { duree: 0.35, niveau: 0.35, ecart: 70, voix: 2, recette: (c, t, s) => {
    ping(c, t, s, 'sine', 2093, 2093, 0.3, 0.6, 0.06);
    ping(c, t, s, 'sine', 3136, 3136, 0.3, 0.35, 0.05);
    ping(c, t + 0.03, s, 'triangle', 4186, 4186, 0.25, 0.2, 0.04);
    souffle(c, t, s, 'highpass', 7000, 7000, 0.03, 0.7, 0.3, 0.001, 0.006);
  } },
  bouclier: { duree: 0.4, niveau: 0.4, variantes: 2, ecart: 60, voix: 2, hasard: 0.04, recette: (c, t, s, r) => {
    cloche(c, t, s, 640 * (0.95 + r() * 0.1), 1.41, 2.5, 0.8, 0.07, 0.02);
    souffle(c, t, s, 'highpass', 5000, 5000, 0.02, 0.7, 0.4, 0.0005, 0.005);
  } },
  dissipe: { duree: 0.45, niveau: 0.3, variantes: 3, ecart: 38, voix: 5, hasard: 0.1, recette: (c, t, s, r) => {
    souffle(c, t, s, 'lowpass', 1800, 250, 0.3, 1, 0.6, 0.004, 0.06);
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.35, 0.01, 0.07);
    const f0 = 520 * (0.85 + r() * 0.3);
    const o = osc(c, 'triangle', f0, t, 0.45, g);
    glisse(o.frequency, t, f0, f0 * 0.4, 0.3);
    osc(c, 'sine', 11, t, 0.45, ampli(c, f0 * 0.04, o.frequency));
  } },
  dissipe_majeure: { duree: 1.3, niveau: 0.6, ecart: 200, voix: 2, priorite: 2, recette: (c, t, s) => {
    coup(c, t, s, 90, 35, 0.8, 0.2);
    souffle(c, t, s, 'lowpass', 2500, 150, 0.9, 1, 0.7, 0.01, 0.2);
    [0, 7].forEach((st) => {
      const g = ampli(c, 0, s);
      tenue(g.gain, t, 0.25, 0.05, 0.3, 0.6, 0.7, 0.15);
      const f = 330 * 2 ** (st / 12);
      const o = osc(c, 'sawtooth', f, t, 1.3, filtre(c, 'bandpass', 900, 3, g));
      glisse(o.frequency, t, f, f / 3, 0.9);
    });
    ping(c, t + 0.35, s, 'sine', 1568, 1568, 0.8, 0.25, 0.15);
    ping(c, t + 0.42, s, 'sine', 2349, 2349, 0.7, 0.18, 0.12);
  } },
  eclat_ombre: { duree: 0.2, niveau: 0.22, variantes: 2, ecart: 70, voix: 3, hasard: 0.1, recette: (c, t, s, r) => {
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.5, 0.003, 0.04);
    const o = osc(c, 'square', 260, t, 0.2, filtre(c, 'lowpass', 900, 2, g));
    glisse(o.frequency, t, 260 * (0.9 + r() * 0.2), 120, 0.12);
    souffle(c, t, s, 'bandpass', 600, 300, 0.08, 1, 0.4, 0.002, 0.02);
  } },
  salve_boss: { duree: 0.5, niveau: 0.5, ecart: 150, voix: 2, priorite: 2, recette: (c, t, s) => {
    coup(c, t, s, 130, 45, 0.7, 0.1);
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.6, 0.005, 0.1);
    const o = osc(c, 'sawtooth', 160, t, 0.5, filtre(c, 'lowpass', 1200, 3, distorsion(c, 4, g)));
    glisse(o.frequency, t, 160, 55, 0.35);
    souffle(c, t, s, 'bandpass', 1500, 400, 0.3, 1, 0.4, 0.005, 0.07);
  } },
  charge: { duree: 0.8, niveau: 0.55, ecart: 300, voix: 1, priorite: 2, recette: (c, t, s) => {
    const g = ampli(c, 0, s);
    tenue(g.gain, t, 0.8, 0.15, 0.2, 0.7, 0.3, 0.15);
    const f = filtre(c, 'bandpass', 300, 2, g);
    glisse(f.frequency, t, 250, 1400, 0.5);
    bruit(c, t, 0.8, f);
    const g2 = ampli(c, 0, s);
    tenue(g2.gain, t, 0.6, 0.05, 0.2, 0.7, 0.45, 0.1);
    const o = osc(c, 'sawtooth', 50, t, 0.8, filtre(c, 'lowpass', 400, 1, distorsion(c, 5, g2)));
    glisse(o.frequency, t, 50, 75, 0.5);
  } },
  majeure: { duree: 2.0, niveau: 0.6, ecart: 1000, voix: 1, priorite: 3, recette: (c, t, s) => {
    [0, 6, 12.1].forEach((st, k) => {
      const g = ampli(c, 0, s);
      tenue(g.gain, t, 0.3, 0.25, 0.5, 0.7, 1.1, 0.25);
      const f = filtre(c, 'lowpass', 300, 2, g);
      glisse(f.frequency, t, 250, 1100, 0.8);
      osc(c, 'sawtooth', 55 * 2 ** (st / 12), t, 2, f, (k - 1) * 8);
    });
    cloche(c, t, s, 110, 1.4, 3, 0.6, 0.35, 0.3);
    coup(c, t, s, 70, 30, 0.7, 0.3);
  } },
  boss_arrive: { duree: 2.6, niveau: 0.75, ecart: 2000, voix: 1, priorite: 3, recette: (c, t, s) => {
    coup(c, t, s, 80, 25, 1, 0.4);
    souffle(c, t, s, 'lowpass', 1500, 80, 1.5, 1, 0.6, 0.005, 0.35);
    [0, 1, 7, 12].forEach((st, k) => {
      const g = ampli(c, 0, s);
      tenue(g.gain, t + 0.05, 0.25, 0.2, 0.6, 0.8, 1.6, 0.35);
      const f = filtre(c, 'lowpass', 200, 3, distorsion(c, 3, g));
      glisse(f.frequency, t, 200, 1800, 1.2);
      osc(c, 'sawtooth', 82.4 * 2 ** (st / 12), t, 2.6, f, k % 2 ? 7 : -7);
    });
    cloche(c, t, s, 82.4, 1.4, 4, 0.5, 0.6, 0.5);
  } },

  // Le lapin
  aie: { duree: 0.3, niveau: 0.55, variantes: 2, ecart: 120, voix: 1, priorite: 3, hasard: 0.05, recette: (c, t, s) => {
    coup(c, t, s, 180, 60, 0.9, 0.05);
    souffle(c, t, s, 'bandpass', 900, 500, 0.12, 1.5, 0.6, 0.002, 0.03);
    const g = ampli(c, 0, s);
    percu(g.gain, t + 0.01, 0.35, 0.01, 0.06);
    const o = osc(c, 'sawtooth', 240, t + 0.01, 0.29, filtre(c, 'bandpass', 700, 4, g));
    glisse(o.frequency, t + 0.01, 240, 150, 0.18);
  } },
  elan: { duree: 0.3, niveau: 0.4, ecart: 120, voix: 1, priorite: 2, hasard: 0.06, recette: (c, t, s) => {
    const g = ampli(c, 0, s);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.8, t + 0.03);
    g.gain.setTargetAtTime(0, t + 0.06, 0.05);
    const f = filtre(c, 'bandpass', 600, 1.5, g);
    f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.07);
    f.frequency.exponentialRampToValueAtTime(1200, t + 0.22);
    bruit(c, t, 0.3, f);
  } },
  esquive: { duree: 0.26, niveau: 0.35, ecart: 120, voix: 1, priorite: 2, recette: (c, t, s) => {
    souffle(c, t, s, 'bandpass', 2000, 5000, 0.1, 1.5, 0.6, 0.01, 0.03);
    ping(c, t + 0.02, s, 'sine', 1200, 1800, 0.06, 0.3, 0.03);
  } },
  egide: { duree: 1.0, niveau: 0.5, ecart: 300, voix: 1, priorite: 3, recette: (c, t, s) => {
    cloche(c, t, s, 523, 2, 2, 0.7, 0.25, 0.08);
    cloche(c, t, s, 784, 3.5, 1, 0.4, 0.2, 0.05);
    souffle(c, t, s, 'highpass', 6000, 9000, 0.6, 0.7, 0.2, 0.01, 0.15);
  } },
  seconde_chance: { duree: 1.3, niveau: 0.6, ecart: 1000, voix: 1, priorite: 3, recette: (c, t, s) => {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => {
      ping(c, t + k * 0.06, s, 'sine', f, f, 1, 0.35, 0.2);
      ping(c, t + k * 0.06, s, 'triangle', f / 2, f / 2, 1, 0.2, 0.15);
    });
    souffle(c, t, s, 'bandpass', 300, 5000, 0.5, 1, 0.4, 0.3, 0.15);
  } },

  // Ramassage et progression
  xp: { duree: 0.15, niveau: 0.16, ecart: 22, voix: 4, hasard: 0, recette: (c, t, s) => {
    const g = ampli(c, 0, s);
    percu(g.gain, t, 0.7, 0.001, 0.03);
    osc(c, 'sine', 1568, t, 0.15, g);
    osc(c, 'sine', 3136, t, 0.15, ampli(c, 0.25, g));
  } },
  soin: { duree: 0.65, niveau: 0.4, ecart: 150, voix: 2, recette: (c, t, s) => {
    [1046.5, 1318.5, 1568].forEach((f, k) => ping(c, t + k * 0.05, s, 'sine', f, f, 0.5, 0.4, 0.12));
    souffle(c, t, s, 'highpass', 6000, 9000, 0.4, 0.7, 0.12, 0.05, 0.1);
  } },
  butin: { duree: 0.36, niveau: 0.32, ecart: 90, voix: 2, hasard: 0.03, recette: (c, t, s) => {
    cloche(c, t, s, 1318.5, 3.5, 0.6, 0.6, 0.06, 0.02);
    cloche(c, t + 0.06, s, 1760, 3.5, 0.6, 0.6, 0.07, 0.02);
  } },
  niveau: { duree: 1.15, niveau: 0.55, ecart: 400, voix: 1, priorite: 3, hasard: 0, recette: (c, t, s) => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => {
      const tk = t + k * 0.07;
      const g = ampli(c, 0, s);
      tenue(g.gain, tk, 0.4, 0.004, 0.1, 0.5, k === 3 ? 0.45 : 0.06, 0.12);
      osc(c, ondePulse(c, 0.25), f, tk, 1, filtre(c, 'lowpass', 5000, 0.7, g));
      osc(c, 'triangle', f / 2, tk, 1, ampli(c, 0.5, g));
    });
    [1046.5, 1318.5, 1568, 2093].forEach((f) => ping(c, t + 0.28, s, 'sine', f, f, 0.8, 0.12, 0.2));
  } },
  vitesse_plus: { duree: 0.2, niveau: 0.3, ecart: 80, voix: 1, priorite: 3, hasard: 0, recette: (c, t, s) => {
    ping(c, t, s, 'square', 660, 660, 0.05, 0.25, 0.02);
    ping(c, t + 0.06, s, 'square', 990, 990, 0.05, 0.25, 0.03);
  } },
  vitesse_moins: { duree: 0.2, niveau: 0.3, ecart: 80, voix: 1, priorite: 3, hasard: 0, recette: (c, t, s) => {
    ping(c, t, s, 'square', 990, 990, 0.05, 0.25, 0.02);
    ping(c, t + 0.06, s, 'square', 660, 660, 0.05, 0.25, 0.03);
  } },

  // Grands moments
  breche: { duree: 2.0, niveau: 0.55, ecart: 1500, voix: 1, priorite: 3, recette: (c, t, s, r) => {
    [0, 4, 7, 11, 14].forEach((st, k) => {
      const g = ampli(c, 0, s);
      tenue(g.gain, t + k * 0.06, 0.18, 0.5, 0.5, 0.8, 1.2, 0.3);
      const f = filtre(c, 'lowpass', 300, 1, g);
      glisse(f.frequency, t, 300, 3500, 1.0);
      osc(c, 'sawtooth', 293.66 * 2 ** (st / 12), t + k * 0.06, 1.9, f, k % 2 ? 6 : -6);
    });
    for (let k = 0; k < 6; k++) { const f = 1500 + r() * 2500; ping(c, t + 0.3 + r() * 0.9, s, 'sine', f, f, 0.5, 0.15, 0.12); }
    souffle(c, t, s, 'highpass', 2000, 6000, 1.0, 0.7, 0.3, 0.8, 0.15);
  } },
  descente: { duree: 1.3, niveau: 0.55, ecart: 1500, voix: 1, priorite: 3, recette: (c, t, s) => {
    const g = ampli(c, 0, s);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.7, t + 0.4);
    g.gain.setTargetAtTime(0, t + 0.5, 0.2);
    const f = filtre(c, 'lowpass', 5000, 1.5, g);
    glisse(f.frequency, t, 5000, 150, 1.1);
    bruit(c, t, 1.3, f);
    sifflet(c, t, s, 500, 60, 1.0, 0.4);
  } },
  gardien: { duree: 1.6, niveau: 0.6, ecart: 1500, voix: 1, priorite: 3, recette: (c, t, s) => {
    coup(c, t, s, 95, 55, 0.9, 0.25);
    cuivres(c, t, s, [261.6, 329.6, 392, 523.25], 0.2, 0.9, 3500);
    souffle(c, t, s, 'highpass', 4500, 4500, 1.4, 0.7, 0.3, 0.002, 0.35);
  } },
  victoire: { duree: 1.9, niveau: 0.55, ecart: 1500, voix: 1, priorite: 3, recette: (c, t, s) => {
    [2093, 1760, 1568, 1318.5, 1046.5, 1318.5, 1568, 2093].forEach((f, k) => cloche(c, t + k * 0.09, s, f, 3.5, 0.5, 0.35, 0.18, 0.04));
    souffle(c, t, s, 'highpass', 5000, 8000, 1.2, 0.7, 0.2, 0.2, 0.25);
  } },
  defaite: { duree: 1.7, niveau: 0.55, ecart: 1500, voix: 1, priorite: 3, recette: (c, t, s) => {
    coup(c, t, s, 110, 40, 0.8, 0.2);
    [392, 349.2, 311.1, 261.6].forEach((f, k) => {
      const g = ampli(c, 0, s);
      tenue(g.gain, t + k * 0.22, 0.3, 0.02, 0.2, 0.6, 0.2, 0.12);
      osc(c, 'triangle', f, t + k * 0.22, 0.8, filtre(c, 'lowpass', 1800, 0.7, g));
    });
  } },
  // La Boutique de Port-Fanal (v1.6) : la clochette de la porte et la caisse enregistreuse.
  clochette: { duree: 0.9, niveau: 0.3, ecart: 250, voix: 2, hasard: 0.02, recette: (c, t, s) => {
    cloche(c, t, s, 2637, 2.76, 1.4, 0.5, 0.2, 0.05);
    cloche(c, t + 0.11, s, 3136, 2.76, 1.2, 0.42, 0.18, 0.05);
    cloche(c, t + 0.24, s, 2637, 2.76, 1, 0.22, 0.16, 0.04);
  } },
  caisse: { duree: 0.75, niveau: 0.38, ecart: 120, voix: 2, hasard: 0.03, recette: (c, t, s) => {
    souffle(c, t, s, 'bandpass', 2600, 1700, 0.05, 2, 0.5, 0.001, 0.015);
    coup(c, t, s, 180, 80, 0.35, 0.03);
    cloche(c, t + 0.07, s, 2093, 3.01, 1.6, 0.5, 0.26, 0.04);
    cloche(c, t + 0.07, s, 4186, 2, 0.6, 0.16, 0.16, 0.03);
  } },
} satisfies Record<string, Bruitage>;

export type IdBruitage = keyof typeof BRUITAGES;
const CATALOGUE: Record<IdBruitage, Bruitage> = BRUITAGES;

// ─── Le joueur de bruitages ────────────────────────────────────────────
const VOIX_MAX = 26;
const FREQ = 44100;
/** Niveau visé après la mise à niveau : la partie forte de chaque son sonne pareil (RMS). */
const RMS_CIBLE = 0.22;

interface Options { volume?: number; pan?: number; hauteur?: number }

class Bruiteur {
  private c: AudioContext | null = null;
  private bus: GainNode | null = null;
  private tampons = new Map<IdBruitage, AudioBuffer[]>();
  private derniers = new Map<IdBruitage, number>();
  private derniereVariante = new Map<IdBruitage, number>();
  private actifs = new Map<IdBruitage, number>();
  private total = 0;
  private preparation: Promise<void> | null = null;

  /** Branche les bruitages sur le contexte de Phaser et les fabrique (une fois). */
  preparer(c: AudioContext, destination: AudioNode, volume: number): Promise<void> {
    if (this.preparation) return this.preparation;
    this.c = c;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    comp.attack.value = 0.002;
    comp.release.value = 0.12;
    comp.connect(destination);
    this.bus = ampli(c, volume, comp);
    this.preparation = fabriquerTout().then((t) => { this.tampons = t; }).catch((e) => { console.warn('Bruitages des Songes indisponibles', e); });
    return this.preparation;
  }

  pret() { return this.tampons.size > 0; }

  regler(volume: number) {
    if (this.bus && this.c) this.bus.gain.setTargetAtTime(volume, this.c.currentTime, 0.05);
  }

  jouer(id: IdBruitage, o: Options = {}) {
    const c = this.c, bus = this.bus;
    if (!c || !bus || c.state !== 'running') return;
    const variantes = this.tampons.get(id);
    if (!variantes?.length) return;
    const b = CATALOGUE[id];
    const maintenant = performance.now();
    if (maintenant - (this.derniers.get(id) ?? -1e9) < (b.ecart ?? 30)) return;
    const actifs = this.actifs.get(id) ?? 0;
    if (actifs >= (b.voix ?? 4)) return;
    if (this.total >= VOIX_MAX && (b.priorite ?? 1) < 2) return;
    const volume = (o.volume ?? 1) * b.niveau * (1 - 0.3 * actifs / (b.voix ?? 4));
    if (volume <= 0.001) return;
    this.derniers.set(id, maintenant);
    // Jamais deux fois de suite la même variante.
    let v = Math.floor(Math.random() * variantes.length);
    if (variantes.length > 1 && v === this.derniereVariante.get(id)) v = (v + 1) % variantes.length;
    this.derniereVariante.set(id, v);
    try {
      const src = c.createBufferSource();
      src.buffer = variantes[v];
      const h = b.hasard ?? 0.05;
      src.playbackRate.value = 2 ** ((o.hauteur ?? 0) / 12) * (1 + (Math.random() * 2 - 1) * h);
      const g = c.createGain();
      g.gain.value = volume;
      src.connect(g);
      let sortie: AudioNode = g;
      if (o.pan && typeof c.createStereoPanner === 'function') {
        const p = c.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, o.pan));
        g.connect(p);
        sortie = p;
      }
      sortie.connect(bus);
      this.actifs.set(id, actifs + 1);
      this.total++;
      src.onended = () => {
        sortie.disconnect();
        if (sortie !== g) g.disconnect();
        this.actifs.set(id, Math.max(0, (this.actifs.get(id) ?? 1) - 1));
        this.total = Math.max(0, this.total - 1);
      };
      src.start();
    } catch { /* un son de moins, jamais une erreur de jeu */ }
  }
}

/** Rend chaque bruitage dans son propre petit contexte hors ligne (le navigateur ne traite ainsi que ses nœuds),
 *  puis le met à niveau et coupe le silence de la fin. */
async function fabriquerTout(): Promise<Map<IdBruitage, AudioBuffer[]>> {
  const Hors = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const travaux: { id: IdBruitage; v: number }[] = [];
  for (const id of Object.keys(CATALOGUE) as IdBruitage[]) for (let v = 0; v < (CATALOGUE[id].variantes ?? 1); v++) travaux.push({ id, v });
  const res = new Map<IdBruitage, AudioBuffer[]>();
  const rendre = async ({ id, v }: { id: IdBruitage; v: number }) => {
    const b = CATALOGUE[id];
    const n = Math.ceil(b.duree * FREQ);
    const c = new Hors(1, n, FREQ);
    const porte = c.createGain();
    porte.gain.setValueAtTime(1, 0);
    porte.gain.setValueAtTime(1, b.duree - 0.012);
    porte.gain.linearRampToValueAtTime(0, b.duree);
    porte.connect(c.destination);
    b.recette(c, 0, porte, alea(0x5eed + graine(id) * 31 + v * 7919));
    const rendu = await c.startRendering();
    const tampon = miseANiveau(c, rendu.getChannelData(0));
    if (!tampon) return;
    const liste = res.get(id) ?? [];
    liste[v] = tampon;
    res.set(id, liste);
  };
  // Par petits paquets : quelques rendus à la fois, sans bloquer le jeu.
  for (let i = 0; i < travaux.length; i += 6) await Promise.all(travaux.slice(i, i + 6).map(rendre));
  for (const [id, liste] of res) res.set(id, liste.filter(Boolean));
  return res;
}

function graine(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 33 + id.charCodeAt(i)) >>> 0;
  return h;
}

/** La partie forte du son (au-dessus de 5 % de sa crête) est ramenée au même niveau (RMS), sans dépasser 0,95. */
function miseANiveau(c: BaseAudioContext, morceau: Float32Array): AudioBuffer | null {
  let n = morceau.length, crete = 0;
  for (let i = 0; i < n; i++) crete = Math.max(crete, Math.abs(morceau[i]));
  if (crete < 1e-5) return null;
  let somme = 0, compte = 0;
  for (let i = 0; i < n; i++) { const x = Math.abs(morceau[i]); if (x > crete * 0.05) { somme += x * x; compte++; } }
  const rms = Math.sqrt(somme / Math.max(1, compte));
  const gain = Math.min(0.95 / crete, RMS_CIBLE / Math.max(1e-6, rms));
  while (n > 64 && Math.abs(morceau[n - 1]) < crete * 0.002) n--;
  const b = c.createBuffer(1, n, FREQ);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = morceau[i] * gain;
  return b;
}

export const bruitages = new Bruiteur();

/** Le bruitage d'un sort lancé : par rune, sinon par élément. */
const TIR_RUNE: Record<string, IdBruitage> = {
  rune_etincelle: 'tir_lumiere', rune_dard: 'tir_givre', rune_braise: 'tir_braise', rune_petale: 'tir_nature', rune_cristal: 'tir_cristal',
  rune_luciole: 'tir_luciole', rune_bulle: 'tir_bulle', rune_onde: 'tir_onde', rune_etoile: 'tir_etoile', rune_brume: 'tir_brume',
  rune_foudre: 'tir_arc', rune_rayon: 'tir_rayon', rune_orbe: 'tir_orbe', rune_ronce: 'tir_piege', rune_lame: 'tir_lame',
  rune_rafale: 'tir_aiguilles', rune_spores: 'tir_spores', rune_meteore: 'tir_meteore', rune_comete: 'tir_comete', rune_mine: 'tir_mine',
  rune_tourbillon: 'tir_tourbillon', rune_boule_orage: 'tir_foudre', rune_follet: 'tir_familier',
};
const TIR_ELEMENT = { lumiere: 'tir_lumiere', givre: 'tir_givre', braise: 'tir_braise', foudre: 'tir_foudre', nature: 'tir_nature' } as const;

export function bruitageTir(rune: string, element: keyof typeof TIR_ELEMENT, elementDuSort: string, projectile: boolean): IdBruitage {
  // Un projectile changé d'élément (prisme, runes d'élément) prend le son de son nouvel élément.
  if (projectile && element !== elementDuSort) return TIR_ELEMENT[element];
  return TIR_RUNE[rune] ?? TIR_ELEMENT[element];
}

export const BOUM_ELEMENT = { braise: 'boum', givre: 'boum_givre', lumiere: 'boum_etoile', foudre: 'boum_orage', nature: 'boum_spores' } as const satisfies Record<string, IdBruitage>;
export const IMPACT_ELEMENT = {
  lumiere: 'impact_lumiere', givre: 'impact_givre', braise: 'impact_braise', foudre: 'impact_foudre', nature: 'impact_nature',
} as const satisfies Record<string, IdBruitage>;

/** Pour les essais : la liste des bruitages et leurs tampons. */
export const catalogueBruitages = () => Object.keys(CATALOGUE) as IdBruitage[];
export const tamponsDe = (id: IdBruitage) => (bruitages as unknown as { tampons: Map<IdBruitage, AudioBuffer[]> }).tampons.get(id) ?? [];
