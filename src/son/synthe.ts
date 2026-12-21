// Briques de synthèse WebAudio, communes aux bruitages des Songes (rendus d'avance, hors ligne)
// et à leur musique (jouée en direct). Rien n'est chargé : tout le son des Songes est fabriqué ici.

export type Contexte = BaseAudioContext;

/** Fréquence d'une note MIDI (69 = la 440). */
export const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Petit générateur pseudo-aléatoire reproductible (mulberry32). */
export function alea(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Une graine à partir d'un texte (pour qu'un même songe garde la même mélodie). */
export function graineDe(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Une destination : un nœud, ou un paramètre à moduler (fréquence, gain…). */
export type Vers = AudioNode | AudioParam;
/** Branche `de` sur un nœud ou sur un paramètre. */
export function brancher(de: AudioNode, vers: Vers) {
  if (vers instanceof AudioNode) de.connect(vers); else de.connect(vers);
}

const BRUITS = new WeakMap<Contexte, AudioBuffer>();
/** Deux secondes de bruit blanc, une fois par contexte. */
export function tamponBruit(c: Contexte): AudioBuffer {
  let b = BRUITS.get(c);
  if (!b) {
    b = c.createBuffer(1, Math.round(c.sampleRate * 2), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    BRUITS.set(c, b);
  }
  return b;
}

/** Un bruit blanc de t à t + duree, branché sur `vers`. */
export function bruit(c: Contexte, t: number, duree: number, vers: Vers): AudioBufferSourceNode {
  const s = c.createBufferSource();
  s.buffer = tamponBruit(c);
  s.loop = true;
  brancher(s, vers);
  s.start(t, Math.random() * 1.5);
  s.stop(t + duree);
  return s;
}

/** Un oscillateur de t à t + duree (forme simple ou onde périodique), branché sur `vers`. */
export function osc(c: Contexte, forme: OscillatorType | PeriodicWave, freq: number, t: number, duree: number, vers: Vers, desaccord = 0): OscillatorNode {
  const o = c.createOscillator();
  if (forme instanceof PeriodicWave) o.setPeriodicWave(forme); else o.type = forme;
  // Une valeur fixe (et non un « événement ») : le navigateur garde alors son chemin rapide.
  // Pour faire glisser la note, appeler glisse() ou poser soi-même un setValueAtTime avant la rampe.
  o.frequency.value = freq;
  if (desaccord) o.detune.value = desaccord;
  brancher(o, vers);
  o.start(t);
  o.stop(t + duree);
  return o;
}

export function ampli(c: Contexte, valeur: number, vers: Vers): GainNode {
  const g = c.createGain();
  g.gain.value = valeur;
  brancher(g, vers);
  return g;
}

export function filtre(c: Contexte, type: BiquadFilterType, freq: number, q: number, vers: AudioNode): BiquadFilterNode {
  const f = c.createBiquadFilter();
  // Les réglages du filtre ne bougent qu'une fois par bloc de 128 échantillons (« k-rate ») :
  // les balayages restent doux, et le navigateur ne recalcule plus le filtre à chaque échantillon.
  try { f.frequency.automationRate = 'k-rate'; f.Q.automationRate = 'k-rate'; } catch { /* navigateur ancien */ }
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  f.connect(vers);
  return f;
}

/** Placement gauche-droite (−1 à 1) ; sans StereoPanner (vieux navigateurs), le son reste au centre. */
export function panoramique(c: Contexte, pan: number, vers: AudioNode): AudioNode {
  if (typeof c.createStereoPanner !== 'function') return vers;
  const p = c.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(vers);
  return p;
}

/** Enveloppe percussive : montée linéaire jusqu'à `crete` en `a` secondes, puis chute (constante de temps `d`). */
export function percu(p: AudioParam, t: number, crete: number, a: number, d: number) {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(crete, t + a);
  p.setTargetAtTime(0, t + a, d);
}

/** Enveloppe tenue : attaque `a`, chute vers `palier` (× crête), tenue jusqu'à t + `tenue`, puis relâche (constante `r`). */
export function tenue(p: AudioParam, t: number, crete: number, a: number, d: number, palier: number, duree: number, r: number) {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(crete, t + a);
  p.setTargetAtTime(crete * palier, t + a, d);
  p.setTargetAtTime(0, t + Math.max(a + 0.001, duree), r);
}

/** Glissement exponentiel d'une fréquence (les deux valeurs > 0). */
export function glisse(p: AudioParam, t: number, de: number, a: number, duree: number) {
  p.setValueAtTime(de, t);
  p.exponentialRampToValueAtTime(Math.max(1, a), t + duree);
}

const ONDES = new WeakMap<Contexte, Map<string, PeriodicWave>>();
function onde(c: Contexte, cle: string, fabriquer: () => [Float32Array, Float32Array]): PeriodicWave {
  let m = ONDES.get(c);
  if (!m) { m = new Map(); ONDES.set(c, m); }
  let w = m.get(cle);
  if (!w) { const [re, im] = fabriquer(); w = c.createPeriodicWave(re, im); m.set(cle, w); }
  return w;
}

/** Onde « pulse » (rapport cyclique 0 à 1), le son des vieilles consoles. */
export function ondePulse(c: Contexte, rapport: number): PeriodicWave {
  return onde(c, `pulse${rapport}`, () => {
    const n = 48, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * rapport);
    return [re, im];
  });
}

/** Onde d'orgue : des harmoniques comme des tirettes. */
export function ondeOrgue(c: Contexte): PeriodicWave {
  return onde(c, 'orgue', () => {
    const h = [0, 1, 0.75, 0.5, 0.42, 0.12, 0.3, 0, 0.22, 0, 0.08, 0, 0.1, 0, 0, 0, 0.05];
    return [new Float32Array(h.length), Float32Array.from(h)];
  });
}

const COURBES = new Map<number, Float32Array<ArrayBuffer>>();
/** Courbe de saturation douce (tanh) pour un WaveShaper. */
export function saturation(force: number): Float32Array<ArrayBuffer> {
  let k = COURBES.get(force);
  if (!k) {
    k = new Float32Array(1024);
    for (let i = 0; i < k.length; i++) { const x = (i / (k.length - 1)) * 2 - 1; k[i] = Math.tanh(x * force) / Math.tanh(force); }
    COURBES.set(force, k);
  }
  return k;
}

export function distorsion(c: Contexte, force: number, vers: AudioNode, surEchantillon: OverSampleType = '2x'): WaveShaperNode {
  const w = c.createWaveShaper();
  w.curve = saturation(force);
  w.oversample = surEchantillon;
  w.connect(vers);
  return w;
}

/** Réponse d'une salle : bruit stéréo qui s'éteint et s'assombrit, pour une réverbération (ConvolverNode). */
export function reponseSalle(c: Contexte, duree: number, sombre = 0.5, canaux = 2): AudioBuffer {
  const n = Math.round(c.sampleRate * duree);
  const b = c.createBuffer(canaux, n, c.sampleRate);
  for (let ch = 0; ch < canaux; ch++) {
    const d = b.getChannelData(ch);
    let lisse = 0;
    for (let i = 0; i < n; i++) {
      const x = i / n;
      // le filtre passe-bas se referme avec le temps : la queue est plus sourde que l'attaque
      const k = 0.9 - sombre * 0.85 * x;
      lisse = lisse + k * ((Math.random() * 2 - 1) - lisse);
      d[i] = lisse * (1 - x) ** 2.2 * (i < 60 ? i / 60 : 1);
    }
  }
  return b;
}
