// Rivage Englouti : la marée. Elle suit l'horloge (elle continue quand tu n'es pas là) :
// basse, elle découvre l'estran (sable mouillé, huîtres, coquillages, barques échouées) ; haute, la mer le recouvre.

export const MAREE = {
  periode: 8 * 60 * 1000,   // un cycle complet : basse, montée, haute, descente
  basse: 0.44,              // part du cycle à marée basse
  montee: 0.06,             // part du cycle pour monter (puis autant pour descendre)
  largeurEstran: 3,         // cases d'estran autour de l'île (un peu plus par endroits)
};

/**
 * Niveau de la mer entre 0 (basse) et 1 (haute), et ce qui vient ensuite.
 * `minutesEnPlus` : la marée basse dure plus longtemps (reliques du Rivage), au détriment de la marée haute.
 */
export function niveauMaree(t = Date.now(), minutesEnPlus = 0): { niveau: number; phase: 'basse' | 'montee' | 'haute' | 'descente'; reste: number } {
  const { periode, montee } = MAREE;
  const extra = Math.min(0.32, (minutesEnPlus * 60000) / periode);
  const basse = MAREE.basse + extra;
  const p = (t % periode) / periode;
  const haute = 0.5 - montee - extra;
  if (p < basse) return { niveau: 0, phase: 'basse', reste: (basse - p) * periode };
  if (p < basse + montee) return { niveau: (p - basse) / montee, phase: 'montee', reste: (basse + montee - p) * periode };
  if (p < basse + montee + haute) return { niveau: 1, phase: 'haute', reste: (basse + montee + haute - p) * periode };
  return { niveau: 1 - (p - basse - montee - haute) / (1 - basse - montee - haute), phase: 'descente', reste: (1 - p) * periode };
}

export const MOTS_RIVAGE = {
  descend: 'La marée descend : l’estran se découvre !',
  monte: 'La marée monte… Regagne le sable sec.',
  ramene: 'Les vagues t’ont doucement ramené sur la plage.',
};
