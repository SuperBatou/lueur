// Petits outils partagés : bus d'événements, aléatoire avec graine, dates locales.

type Ecouteur = (donnee?: any) => void;

export class Bus {
  private ecouteurs = new Map<string, Set<Ecouteur>>();
  on(evt: string, f: Ecouteur) {
    if (!this.ecouteurs.has(evt)) this.ecouteurs.set(evt, new Set());
    this.ecouteurs.get(evt)!.add(f);
    return () => this.off(evt, f);
  }
  off(evt: string, f: Ecouteur) {
    this.ecouteurs.get(evt)?.delete(f);
  }
  emit(evt: string, donnee?: any) {
    this.ecouteurs.get(evt)?.forEach((f) => f(donnee));
  }
}

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function aleatoire(graine: number) {
  let a = graine >>> 0;
  const suivant = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    suivant,
    entre: (min: number, max: number) => min + Math.floor(suivant() * (max - min + 1)),
    choix: <T>(liste: T[]): T => liste[Math.floor(suivant() * liste.length)],
    pondere: <T>(liste: T[], poids: (x: T) => number): T => {
      const total = liste.reduce((s, x) => s + poids(x), 0);
      let r = suivant() * total;
      for (const x of liste) {
        r -= poids(x);
        if (r <= 0) return x;
      }
      return liste[liste.length - 1];
    },
  };
}

export function hacher(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Date locale au format AAAA-MM-JJ (la journée du joueur, pas l'heure UTC). */
export function jourLocal(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function joursEntre(a: string, b: string): number {
  const ta = new Date(a + 'T12:00:00').getTime();
  const tb = new Date(b + 'T12:00:00').getTime();
  return Math.round((tb - ta) / 86400000);
}
