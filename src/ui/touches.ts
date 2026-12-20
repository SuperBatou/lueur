// Les aides à l'écran suivent ce que le joueur tient en main : touches du clavier, boutons de manette, ou rien (le tactile a ses boutons).
import { entrees, type Physique } from '../entrees.ts';

/** Les gestes qu'on nomme dans les textes d'aide. */
export type Geste = 'agir' | 'saut' | 'retour' | 'ranger' | 'elan' | 'atelier' | 'pause' | 'droit' | 'menu' | 'foyer' | 'vitesse';

const CLAVIER: Record<Geste, string> = {
  agir: 'E', saut: 'Espace', retour: 'Échap', ranger: 'R', elan: 'Maj', atelier: 'Tab', pause: 'Échap', droit: 'Clic droit', menu: 'Échap', foyer: 'H', vitesse: 'V',
};
const MANETTE: Record<Geste, Physique> = {
  agir: 'A', saut: 'A', retour: 'B', ranger: 'Y', elan: 'RB', atelier: 'Y', pause: 'START', droit: 'X', menu: 'START', foyer: 'SELECT', vitesse: 'X',
};

/** Le nom affiché d'un bouton, selon la famille de la manette (Xbox, PlayStation, Nintendo). */
const NOMS: Record<string, Partial<Record<Physique, string>>> = {
  xbox: { SELECT: '⧉', START: '☰' },
  playstation: { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', SELECT: 'Share', START: 'Options', L3: 'L3', R3: 'R3' },
  nintendo: { A: 'B', B: 'A', X: 'Y', Y: 'X', LB: 'L', RB: 'R', LT: 'ZL', RT: 'ZR', SELECT: '−', START: '+' },
};

export function nomBouton(p: Physique) {
  return NOMS[entrees.famille][p] ?? ({ HAUT: '↑', BAS: '↓', GAUCHE: '←', DROITE: '→' } as Partial<Record<Physique, string>>)[p] ?? p;
}

/** Un bouton de manette dessiné (la couleur suit la position : A vert, B rouge, X bleu, Y jaune). */
export function glyphe(p: Physique) {
  const rond = ['A', 'B', 'X', 'Y'].includes(p);
  return `<kbd class="pad ${rond ? `pad-${p.toLowerCase()}` : 'pad-long'}">${nomBouton(p)}</kbd>`;
}

/** La touche (ou le bouton) d'un geste, en HTML ; vide en tactile, où les boutons sont à l'écran. */
export function touche(g: Geste) {
  if (entrees.mode === 'manette') return glyphe((entrees.boutonDe(g) as Physique | null) ?? MANETTE[g]);
  if (entrees.mode === 'tactile') return '';
  if (g === 'droit') return CLAVIER[g];
  return `<kbd>${CLAVIER[g]}</kbd>`;
}

/** Comme `touche`, mais avec un texte de repli en tactile (« Appui long », « Retour »…). */
export function geste(g: Geste, tactile: string) {
  return entrees.mode === 'tactile' ? tactile : touche(g);
}

/**
 * Les invites du monde sont écrites pour le clavier (« E : couper — Chêne · R : déplacer ») :
 * on les traduit pour la manette, et en tactile on retire les touches (les boutons portent déjà le verbe).
 * `html` est déjà échappé.
 */
export function adapterInvite(html: string) {
  if (entrees.mode === 'clavier') return html.replace(/(^|· )([ER]) : /g, (_m, avant: string, t: string) => `${avant}<kbd>${t}</kbd> `);
  if (entrees.mode === 'manette') {
    return html
      .replace(/Clic ou E : /g, `${touche('agir')} `)
      .replace(/Clic droit ou Échap : /g, `${touche('retour')} `)
      .replace(/(^|· )E : /g, (_m, avant: string) => `${avant}${touche('agir')} `)
      .replace(/(^|· )R : /g, (_m, avant: string) => `${avant}${touche('ranger')} `);
  }
  const sans = html
    .replace(/Clic ou E : (poser|déplacer) ici/g, 'Touche une case pour viser, puis « Poser »')
    .replace(/ · Clic droit ou Échap : annuler/g, '')
    .replace(/Clic ou E : /g, '')
    .replace(/ · Clic droit ou Échap : /g, ' · ')
    .replace(/ · R : [^·]*/g, '')
    .replace(/(^|· )E : /g, '$1');
  return sans.charAt(0).toUpperCase() + sans.slice(1);
}

/** Le verbe d'une invite (« E : couper — Chêne » → « Couper ») pour le gros bouton tactile. */
export function verbeInvite(texte: string, touche: 'E' | 'R') {
  const m = texte.match(touche === 'E' ? /(?:^|· )(?:Clic ou )?E : ([^·—(]+)/ : /(?:^|· )R : ([^·—(]+)/);
  if (!m) return null;
  const mots = m[1].trim().split(/\s+/);
  let v = mots[0];
  // « t’asseoir », « parler à » : un mot suffit, deux au plus si le premier est très court.
  if (v.length <= 3 && mots[1]) v += ` ${mots[1]}`;
  return v.charAt(0).toUpperCase() + v.slice(1);
}

/**
 * Les textes de l'histoire parlent du clavier (« appuie sur E ») : on les dit autrement à la manette et au doigt.
 * `html` est déjà échappé.
 */
export function adapterTexte(html: string) {
  if (entrees.mode === 'clavier') return html;
  const m = entrees.mode === 'manette';
  return html
    .replace(/flèches ou Q\/D pour courir, Espace pour sauter, haut et bas pour grimper aux échelles, E pour creuser/g,
      m ? `le stick pour courir, ${glyphe('A')} pour sauter, haut et bas pour grimper aux échelles, ${glyphe('X')} pour creuser`
        : 'le joystick pour courir, « Sauter » pour sauter, haut et bas pour grimper aux échelles, le bouton d’action pour creuser')
    .replace(/appuie sur E\b/g, m ? `appuie sur ${glyphe('A')}` : 'touche le bouton d’action')
    .replace(/Élan \(Maj\)/g, m ? `Élan (${glyphe('RB')})` : 'Élan (bouton Élan)');
}
