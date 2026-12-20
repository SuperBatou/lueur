// Maîtrise des métiers : chaque niveau gagné change vraiment la façon de jouer.
// Récolte (cueillette, bûcheronnage, minage, pêche) : récoltes doubles, coups en moins, trouvailles rares, repousse plus rapide.
// Artisanat : chance de fabriquer un exemplaire de plus (matériaux). Arcanes : souffle épargné, poussière de songe en plus.
import type { MetierId } from './types.ts';

export interface Maitrise {
  double: number;          // chance d'une récolte double (0 à 1)
  coupsEnMoins: number;    // coups retirés à chaque gisement (jamais moins d'un)
  rares: number;           // multiplicateur des trouvailles rares et des reliques
  repousse: number;        // multiplicateur du temps de repousse (plus petit = plus vite)
  fabrication: number;     // chance de fabriquer un lot de plus (matériaux seulement)
  souffleEpargne: number;  // souffle épargné pour apaiser une créature
  poussiere: number;       // bonus de poussière de songe (0,1 = +10 %)
}

const RECOLTE: MetierId[] = ['cueillette', 'bucheronnage', 'minage', 'peche'];

export function maitrise(metier: MetierId, niveau: number): Maitrise {
  const n = Math.max(1, niveau);
  const m: Maitrise = { double: 0, coupsEnMoins: 0, rares: 1, repousse: 1, fabrication: 0, souffleEpargne: 0, poussiere: 0 };
  if (RECOLTE.includes(metier)) {
    m.double = Math.min(0.3, n * 0.006);
    m.coupsEnMoins = n >= 35 ? 2 : n >= 15 ? 1 : 0;
    m.rares = 1 + Math.min(1, (n - 1) * 0.02);
    m.repousse = Math.max(0.6, 1 - (n - 1) * 0.008);
  } else if (metier === 'artisanat') {
    m.fabrication = Math.min(0.25, n * 0.005);
  } else if (metier === 'arcanes') {
    m.souffleEpargne = Math.floor(n / 10);
    m.poussiere = Math.min(0.5, n * 0.01);
  }
  return m;
}

const pc = (v: number) => `${Math.round(v * 100)} %`;

/** Ce que le niveau actuel apporte, et le prochain cap marquant. */
export function lignesMaitrise(metier: MetierId, niveau: number): { actifs: string[]; prochain: string | null } {
  const m = maitrise(metier, niveau);
  const actifs: string[] = [];
  let prochain: string | null = null;
  if (RECOLTE.includes(metier)) {
    actifs.push(`${pc(m.double)} de récolte double`);
    if (m.rares > 1) actifs.push(`trouvailles rares ×${m.rares.toFixed(2).replace('.', ',')}`);
    if (m.repousse < 1) actifs.push(`repousse ${pc(1 - m.repousse)} plus rapide`);
    if (m.coupsEnMoins) actifs.push(`${m.coupsEnMoins} coup${m.coupsEnMoins > 1 ? 's' : ''} de moins`);
    prochain = niveau < 15 ? 'niv. 15 : un coup de moins sur chaque gisement' : niveau < 35 ? 'niv. 35 : deux coups de moins' : null;
  } else if (metier === 'artisanat') {
    actifs.push(`${pc(m.fabrication)} de chance d’un lot en plus (matériaux)`);
    prochain = niveau < 50 ? 'chaque niveau : +0,5 % de lot en plus' : null;
  } else if (metier === 'arcanes') {
    actifs.push(`+${pc(m.poussiere)} de poussière de songe`);
    if (m.souffleEpargne) actifs.push(`apaiser coûte ${m.souffleEpargne} souffle de moins`);
    const cap = (Math.floor(niveau / 10) + 1) * 10;
    prochain = cap <= 50 ? `niv. ${cap} : 1 souffle épargné de plus` : null;
  }
  return { actifs, prochain };
}
