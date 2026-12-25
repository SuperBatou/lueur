// L'atelier du bâton (v1.2) : composer la suite de runes, par glisser-déposer ou par clics, avec un aperçu de ce
// qu'elle lance. Le même atelier sert dans le Bourg (réserve = runes du sac) et pendant une nuit (réserve = sacoche).
// Le modèle dit ce qu'on peut poser et comment ; l'atelier dessine et écoute (délégation sur une racine fixe).
import {
  COULEUR_ELEMENT, COULEUR_TYPE, NOM_ELEMENT, NOM_TYPE, NOM_TYPES, ORDRE_TYPES, CHIFFRE_RANG, RANG_MAX, rangRune, NOM_DECLENCHEMENT, decrireNoeud, lireTir, passifsDe, runeDe,
  type Noeud, type Rune, type StatsBaton, type TypeRune,
} from '../data/runes.ts';
import { RUNES_PAR_FUSION, fusionsPossibles, produitFusion } from '../data/runier.ts';
import { urlIcone } from './icones.ts';
import { entrees } from '../entrees.ts';
import { glyphe } from './touches.ts';

export interface ModeleAtelier {
  stats: StatsBaton;
  suite: (string | null)[];
  /** Runes qu'on peut poser, et combien. */
  reserve: { id: string; n: number }[];
  poser(id: string, k: number): void;
  retirer(k: number): void;
  echanger(a: number, b: number): void;
  vider(): void;
  /** Fondre trois runes pareilles : combien on en tient, ce que ça coûte (rien pendant une nuit) et si c'est possible. */
  fusions: { id: string; n: number; cout: Record<string, number>; ok: boolean; raison?: string }[];
  fondre(id: string): void;
  /** Multiplicateur de mana du lapin (Constellation, passifs) pour l'aperçu. */
  bonusMana: number;
  titreReserve: string;
  reserveVide: string;
}

export interface EtatAtelier { filtre: TypeRune | 'tout'; recherche: string; caseChoisie: number; runeVue: string | null; message: string }
export const etatAtelierNeuf = (): EtatAtelier => ({ filtre: 'tout', recherche: '', caseChoisie: -1, runeVue: null, message: '' });

const ic = (id: string) => `<img class="ic" src="${urlIcone(id)}" alt="" draggable="false">`;
const echapper = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const nombre = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace('.', ',');
const sansAccents = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const FORMES: Record<string, string> = {
  projectile: 'projectile', onde: 'onde autour du lancer', chute: 'chute sur l’Ombre visée', zone: 'brume au sol', chaine: 'arc qui saute d’Ombre en Ombre',
  rayon: 'rayon instantané', orbite: 'orbite autour de toi', piege: 'piège à tes pieds', familier: 'invocation',
};

/** Fiche d'une rune : ce qu'elle coûte, ce qu'elle fait. */
export function ficheRune(r: Rune, extra = '') {
  const lignes: string[] = [];
  lignes.push(`<span>${r.mana >= 0 ? `<b>${r.mana}</b> mana` : `rend <b>${-r.mana}</b> mana`}</span>`);
  if (r.delai) lignes.push(`<span>délai ${r.delai > 0 ? '+' : '−'}<b>${Math.abs(r.delai)}</b> ms</span>`);
  if (r.recharge) lignes.push(`<span>recharge ${r.recharge > 0 ? '+' : '−'}<b>${Math.abs(r.recharge)}</b> ms</span>`);
  if (r.sort) {
    const s = r.sort;
    lignes.push(`<span><b>${nombre(s.tir?.degats ?? s.degats)}</b> dégâts${s.copies ? ` ×${s.copies + 1}` : ''}</span>`);
    lignes.push(`<span style="color:#${COULEUR_ELEMENT[s.element].toString(16).padStart(6, '0')}">${NOM_ELEMENT[s.element]}</span>`);
    lignes.push(`<span>${FORMES[s.forme] ?? s.forme}</span>`);
  }
  if (r.tire) lignes.push(`<span>lance <b>${r.tire}</b> sorts ensemble</span>`);
  const etoiles = '★'.repeat(r.rarete) + '☆'.repeat(3 - r.rarete);
  return `<div class="at-fiche" style="--c:${COULEUR_TYPE[r.type]}">
    <div class="at-fiche-tete">${ic(r.id)}<div><b>${echapper(r.nom)}</b><small>${NOM_TYPE[r.type]} · <span class="rarete">${etoiles}</span>${r.rang && r.rang > 1 ? ` · rang ${CHIFFRE_RANG[r.rang]}` : ''}${r.exclusive ? ' · rareté de Barnabé' : ''}</small></div></div>
    <p>${echapper(r.desc)}</p><div class="at-chiffres">${lignes.join('')}</div>${extra}</div>`;
}

/** Ce qu'un nœud inflige à peu près en un lancer (sans réactions, explosions, brûlures ni rebonds). */
function degatsNoeud(n: Noeud): number {
  if (n.groupe) return n.groupe.reduce((t, g) => t + degatsNoeud({ ...g, mods: { ...g.mods, multDegats: g.mods.multDegats * n.mods.multDegats, degats: g.mods.degats + n.mods.degats } }), 0);
  const s = n.sort?.sort;
  if (!s) return 0;
  const m = n.mods;
  const copies = ((m.anneau || m.eventail) + 1 + (s.copies ?? 0)) * (1 + m.mitose * 0.7);
  const fois = (1 + m.echo * 0.7) * (m.miroir ? 2 : 1) * (1 + Math.min(100, m.critique) / 100);
  let d = (s.degats + m.degats) * m.multDegats * copies * fois;
  if (s.tir) d = (s.tir.degats + m.degats) * m.multDegats * (m.eventail + 1) ** 2 * ((s.vie ?? 7000) * m.vie / s.tir.toutes);
  d *= 1 + m.trainee;
  if (s.zap) d += s.zap.degats * m.multDegats * ((s.vie ?? 2800) * m.vie / s.zap.toutes) * 0.6;
  if (s.forme === 'zone') d *= ((s.vie ?? 3000) * m.vie) / 400 * 0.5;
  if (!n.charge) return d;
  // La suite de l'enchaînement : une fois par exemplaire, plus la Cascade ; chaque maillon frappe 25 % plus fort.
  const departs = n.charge.quand === 'semeur' ? (3 + m.cascade) * 0.6 : n.charge.quand === 'mort' ? 1 : 1 + m.cascade * 0.5;
  return d + degatsNoeud(n.charge.noeud) * 1.25 * departs * (s.forme === 'projectile' || s.forme === 'zone' ? copies : 1);
}

/** L'aperçu d'un tour complet du bâton. */
export function apercuBaton(stats: StatsBaton, suite: (string | null)[], bonusMana = 1) {
  const p = passifsDe(suite);
  const manaMax = Math.round((stats.mana + p.mana) * bonusMana);
  const regen = (stats.regen + p.regen) * bonusMana;
  const cadence = 1 - p.cadence;
  const tirs: { noeuds: Noeud[]; mana: number }[] = [];
  let index = 0, mana = 0, temps = 0, degats = 0;
  const alertes: string[] = [];
  const aDesSorts = suite.some((id) => runeDe(id)?.type === 'sort');
  if (aDesSorts) {
    for (let k = 0; k < 16; k++) {
      const l = lireTir(suite, index, stats.lancer);
      if (!l.noeuds.length) break;
      mana += l.mana;
      temps += Math.max(35, (stats.delai + l.delai) * cadence);
      if (l.mana > manaMax && !stats.sang) alertes.push(`Un tir coûte ${l.mana} de mana : le bâton n’en a que ${manaMax}, il sera sauté.`);
      tirs.push({ noeuds: l.noeuds, mana: l.mana });
      degats += l.noeuds.reduce((t, n) => t + degatsNoeud(n), 0);
      index = l.index;
      if (stats.melangeTir) break;
      if (l.boucle) { temps += Math.max(0, (stats.recharge + l.recharge) * cadence); break; }
    }
  } else alertes.push('Aucune rune de sort : le bâton ne lancera rien.');
  const cycle = Math.max(0.05, temps / 1000);
  // Règles du bâton qui changent les comptes : branches, écho, tir dans le dos.
  degats *= stats.force ?? 1;
  degats *= (stats.fourche ? stats.fourche * 0.45 : 1) * (1 + (stats.echo ?? 0)) * (stats.dos ? 2 : 1) * (stats.farce ? 1 + 1 / stats.farce : 1);
  if (stats.melangeTir && tirs.length) alertes.push('Livre des hasards : chaque tir prend un sort au hasard. L’aperçu montre un tir possible.');
  if (stats.sang) alertes.push(`Livre de sang : un tour coûte environ ${Math.max(1, Math.round(mana * stats.sang))} PV.`);
  const manque = stats.sang ? 0 : mana - regen * cycle - (stats.farce ? mana / stats.farce : 0);
  if (manque > 0 && stats.manaParOmbre) alertes.push(`Sucre d’orge : il faut environ ${Math.ceil(manque / stats.manaParOmbre)} Ombres dissipées par tour pour suivre.`);
  else if (manque > 0) {
    const tours = Math.floor(manaMax / manque);
    alertes.push(`Le mana ne suit pas : environ ${tours} tour${tours > 1 ? 's' : ''} avant que le bâton ne s’essouffle.`);
  }
  // Runes qui ne touchent rien : modifications en fin de suite, halos sans sort à leur droite.
  const derniersSort = suite.map((id) => runeDe(id)?.type).lastIndexOf('sort');
  suite.forEach((id, k) => {
    const r = runeDe(id);
    if (!r) return;
    if (r.type === 'halo' && k > derniersSort) alertes.push(`Le ${r.nom} n’a aucun sort à sa droite : il ne change rien.`);
    if (r.type === 'declencheur') {
      // Le voisin de gauche, cases vides et passives ignorées, doit être un sort ; et il faut un sort à droite.
      const gauche = suite.slice(0, k).map((x) => runeDe(x)).filter((x) => x && x.type !== 'passif').at(-1);
      if (gauche?.type !== 'sort') alertes.push(`${r.nom} doit être juste après un sort : place-le entre les deux sorts à enchaîner.`);
      else if (k > derniersSort) alertes.push(`${r.nom} n’a aucun sort à sa droite : rien ne s’enchaîne.`);
      return;
    }
    if ((r.type === 'modif' || r.type === 'multi') && k > derniersSort && aDesSorts) alertes.push(`${r.nom} est après le dernier sort : elle s’accroche au premier sort du tour suivant.`);
  });
  return { tirs, mana, cycle, manaMax, regen, degats, dps: degats / cycle, alertes, passifs: p };
}

/** Un tir dessiné : l'icône du sort, ce qui le change en petit, et la suite après une flèche. */
function dessinerNoeud(n: Noeud): string {
  const corps = n.groupe ? `<span class="nd-groupe">${n.groupe.map((g) => dessinerNoeud(g)).join('')}</span>`
    : `<span class="nd-sort">${ic(n.sort!.id)}<small>${echapper(n.sort!.nom)}</small></span>`;
  if (!n.charge) return corps;
  return `<span class="nd-chaine">${corps}<i class="nd-fleche">${NOM_DECLENCHEMENT[n.charge.quand]} ➜</i>${dessinerNoeud(n.charge.noeud)}</span>`;
}

/** Les fusions : trois runes pareilles, un bouton. */
function htmlFusions(m: ModeleAtelier) {
  if (!m.fusions.length) return `<div class="at-fusions vide"><b>Fusion</b><small>${RUNES_PAR_FUSION} runes pareilles se fondent ici en une seule, bien plus forte (jusqu’au rang V). Il t’en faut encore d’identiques.</small></div>`;
  const lignes = m.fusions.map((f) => {
    const produit = runeDe(produitFusion(f.id))!;
    const cout = Object.entries(f.cout).map(([id, n]) => `<span class="at-cout">${ic(id)}${n}</span>`).join('');
    return `<button class="at-fusion ${f.ok ? 'ok' : ''}" data-at="fondre" data-id="${f.id}" ${f.ok ? '' : 'disabled'} title="${echapper(f.ok ? `Fondre en ${produit.nom} : ${produit.desc}` : f.raison ?? '')}">
      ${ic(f.id)}<b>${Math.min(f.n, 99)}/${RUNES_PAR_FUSION}</b><i>➜</i>${ic(produit.id)}<span>${echapper(produit.nom)}<small>${f.ok ? 'Fondre' : echapper(f.raison ?? '')}</small></span>${cout}</button>`;
  }).join('');
  return `<div class="at-fusions"><b>Fusion</b><small>${RUNES_PAR_FUSION} runes pareilles en font une plus forte. Celles du bâton comptent aussi.</small><div class="at-fusions-liste">${lignes}</div></div>`;
}

/** L'onglet « Bâton » : la suite, l'aperçu, la fiche et la réserve. */
export function htmlAtelier(m: ModeleAtelier, ui: EtatAtelier, entete = '') {
  const st = m.stats;
  const a = apercuBaton(st, m.suite, m.bonusMana);
  const cases = m.suite.map((id, k) => {
    const r = runeDe(id);
    return `<button class="at-case ${r ? '' : 'vide'} ${k === ui.caseChoisie ? 'choisie' : ''}" data-at-case="${k}" draggable="${r ? 'true' : 'false'}"
      style="${r ? `--c:${COULEUR_TYPE[r.type]}` : ''}" title="${r ? echapper(`${r.nom} (${NOM_TYPE[r.type]}) : ${r.desc}`) : 'Case vide : dépose une rune ici'}">
      <i class="num">${k + 1}</i>${r ? ic(r.id) : ''}</button>`;
  }).join('');
  const total = m.reserve.reduce((t, x) => t + x.n, 0);
  const q = sansAccents(ui.recherche.trim());
  const liste = m.reserve
    .map((x) => ({ ...x, r: runeDe(x.id)! }))
    .filter((x) => x.r && (ui.filtre === 'tout' || x.r.type === ui.filtre) && (!q || sansAccents(`${x.r.nom} ${x.r.desc}`).includes(q)))
    .sort((x, y) => ORDRE_TYPES.indexOf(x.r.type) - ORDRE_TYPES.indexOf(y.r.type) || x.r.nom.localeCompare(y.r.nom));
  const filtres = (['tout', ...ORDRE_TYPES] as const).map((f) => {
    const n = f === 'tout' ? total : m.reserve.filter((x) => runeDe(x.id)?.type === f).reduce((t, x) => t + x.n, 0);
    return `<button class="${ui.filtre === f ? 'actif' : ''}" data-at-filtre="${f}" style="${f === 'tout' ? '' : `--c:${COULEUR_TYPE[f]}`}">${f === 'tout' ? 'Toutes' : NOM_TYPES[f]} <small>${n}</small></button>`;
  }).join('');
  const tuiles = liste.map((x) => `<button class="at-rune ${ui.runeVue === x.id ? 'vue' : ''}" data-at-rune="${x.id}" draggable="true" style="--c:${COULEUR_TYPE[x.r.type]}"
    title="${echapper(`${x.r.nom} (${NOM_TYPE[x.r.type]}, ${x.r.mana} mana) : ${x.r.desc}`)}">${ic(x.id)}<small>${x.n}</small></button>`).join('');
  // Fiche : la rune de la case choisie, sinon celle qu'on regarde dans la réserve.
  const idCase = ui.caseChoisie >= 0 ? m.suite[ui.caseChoisie] : null;
  const vue = idCase ?? ui.runeVue;
  const rv = runeDe(vue);
  const dansReserve = !!vue && m.reserve.some((x) => x.id === vue && x.n > 0);
  const boutons = idCase
    ? `<div class="at-boutons"><button data-at="retirer" data-k="${ui.caseChoisie}">Retirer du bâton</button><small>Clique une autre case pour échanger.</small></div>`
    : rv && dansReserve
    ? `<div class="at-boutons"><button class="grand" data-at="poser" data-id="${rv.id}">Poser dans le bâton</button><small>Ou glisse-la dans une case.</small></div>` : '';
  const fiche = rv ? ficheRune(rv, boutons)
    : `<div class="at-fiche vide"><p><b>Comment ça marche</b></p><p>Le bâton lit ses runes de gauche à droite et les lance en boucle.</p>
      <ul><li><b style="color:${COULEUR_TYPE.modif}">Modification</b> : change le sort juste après elle.</li>
      <li><b style="color:${COULEUR_TYPE.halo}">Halo</b> : change tous les sorts à sa droite.</li>
      <li><b style="color:${COULEUR_TYPE.multi}">Multi-lancer</b> : les sorts suivants partent ensemble.</li>
      <li><b style="color:${COULEUR_TYPE.declencheur}">Déclencheur</b> : entre deux sorts, celui de droite naît de celui de gauche.</li>
      <li><b style="color:${COULEUR_TYPE.passif}">Passive</b> : agit tant qu’elle est dans le bâton, sans se lancer.</li></ul>
      <p class="petit">${entrees.mode === 'manette' ? `Choisis une case puis une rune (${glyphe('A')}), ou une rune puis une case. ${glyphe('X')} sur une case : la vider. ${glyphe('LT')} ${glyphe('RT')} : changer de famille de runes.`
        : entrees.mode === 'tactile' ? 'Touche une case puis une rune, ou une rune puis une case. Appui long sur une case : la vider.'
        : 'Glisse une rune dans une case, ou clique une case puis une rune. Clic droit sur une case : la vider.'}</p></div>`;
  const tirs = a.tirs.map((t) => `<li><div class="nd-tir" title="${echapper(t.noeuds.map(decrireNoeud).join(' + '))}">${t.noeuds.map(dessinerNoeud).join('<b>+</b>')}</div><small>${t.mana} mana</small></li>`).join('');
  const p = a.passifs;
  const passifs = [p.mana ? `+${Math.round(p.mana)} mana` : '', p.regen ? `+${nombre(p.regen)} mana/s` : '', p.cadence ? `tir ${Math.round(p.cadence * 100)} % plus vite` : '',
    p.degats ? `+${Math.round(p.degats * 100)} % dégâts` : '', p.pv ? `+${Math.round(p.pv)} PV` : '', p.critique ? `+${Math.round(p.critique)} % coups doubles` : ''].filter(Boolean);
  return `<div class="atelier">
    ${entete}
    <div class="at-stats"><span><b>${st.nom}</b></span><span><b>${m.suite.length}</b> ${st.livre ? 'pages' : 'cases'}</span>${st.sang ? '<span>paie en <b>PV</b></span>' : `<span><b>${a.manaMax}</b> mana</span><span><b>${nombre(a.regen)}</b> mana/s</span>`}
      <span>tir toutes les <b>${st.delai}</b> ms</span><span>recharge <b>${st.recharge}</b> ms</span>${st.lancer >= 99 ? '<span><b>toute la page</b> par tir</span>' : st.lancer > 1 ? `<span><b>${st.lancer}</b> sorts par tir</span>` : ''}${st.melange ? '<span><b>mélange</b> ses runes</span>' : ''}</div>
    ${st.regle ? `<p class="at-regle">${st.livre ? 'Livre de sorts' : 'Règle du bâton'} : ${echapper(st.regle)}</p>` : ''}
    <div class="at-corps">
      <div class="at-gauche">
        <div class="at-suite" data-at-zone="suite">${cases}</div>
        ${htmlFusions(m)}
        ${ui.message ? `<p class="at-message">${echapper(ui.message)}</p>` : ''}
        <div class="at-reserve" data-at-zone="reserve">
          <div class="at-reserve-tete"><b>${echapper(m.titreReserve)}</b><input type="search" data-at-recherche placeholder="Chercher une rune…" value="${echapper(ui.recherche)}">
            ${m.suite.some(Boolean) ? '<button data-at="vider">Vider le bâton</button>' : ''}</div>
          <div class="at-filtres">${filtres}</div>
          <div class="at-tuiles">${tuiles || `<p class="vide">${echapper(total ? 'Aucune rune ne correspond.' : m.reserveVide)}</p>`}</div>
        </div>
      </div>
      <div class="at-droite">
        ${fiche}
        <div class="at-apercu" title="Les dégâts/s sont une estimation avant bonus, réactions, explosions et brûlures : de quoi comparer deux suites.">
          <div class="at-resume"><span>Un tour : <b>${a.tirs.length}</b> tir${a.tirs.length > 1 ? 's' : ''} en <b>${nombre(a.cycle, 2)} s</b></span><span><b>${a.mana}</b> mana</span><span>≈ <b>${Math.round(a.dps)}</b> dégâts/s</span></div>
          ${passifs.length ? `<p class="at-passifs">Passives : ${passifs.join(' · ')}</p>` : ''}
          ${a.alertes.length ? `<ul class="at-alertes">${a.alertes.slice(0, 4).map((x) => `<li>${echapper(x)}</li>`).join('')}</ul>` : ''}
          ${tirs ? `<ol class="at-tirs">${tirs}</ol>` : ''}
        </div>
      </div>
    </div>
  </div>`;
}

/**
 * Les gestes de l'atelier, écoutés une fois sur une racine qui ne change pas (le panneau, la modale).
 * `modele()` est relu à chaque geste : le modèle peut changer entre deux rendus.
 */
export class GestesAtelier {
  private glisse: { rune?: string; case?: number } | null = null;

  constructor(racine: HTMLElement, private modele: () => ModeleAtelier | null, private ui: () => EtatAtelier, private rendre: () => void) {
    racine.addEventListener('click', (e) => this.clic(e));
    racine.addEventListener('dblclick', (e) => this.double(e));
    racine.addEventListener('contextmenu', (e) => this.droit(e));
    racine.addEventListener('dragstart', (e) => this.debutGlisse(e));
    racine.addEventListener('dragover', (e) => this.survol(e));
    racine.addEventListener('dragleave', (e) => (e.target as HTMLElement).closest?.('.at-case')?.classList.remove('survol'));
    racine.addEventListener('drop', (e) => this.depot(e));
    racine.addEventListener('dragend', () => { this.glisse = null; racine.querySelectorAll('.survol').forEach((x) => x.classList.remove('survol')); });
    racine.addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement;
      if (!el.matches?.('[data-at-recherche]') || !this.modele()) return;
      this.ui().recherche = el.value;
      const pos = el.selectionStart;
      this.rendre();
      const nouveau = racine.querySelector<HTMLInputElement>('[data-at-recherche]');
      if (nouveau) { nouveau.focus(); if (pos !== null) nouveau.setSelectionRange(pos, pos); }
    });
  }

  private dire(texte: string) { this.ui().message = texte; }

  private poserLibre(m: ModeleAtelier, id: string) {
    const k = this.ui().caseChoisie >= 0 && !m.suite[this.ui().caseChoisie] ? this.ui().caseChoisie : m.suite.indexOf(null);
    if (k < 0) { this.dire('Le bâton est plein : glisse la rune sur une case pour la remplacer.'); return; }
    m.poser(id, k);
    this.ui().caseChoisie = -1;
    this.dire('');
  }

  private clic(e: MouseEvent) {
    const m = this.modele();
    if (!m) return;
    const el = e.target as HTMLElement;
    const ui = this.ui();
    const f = el.closest<HTMLElement>('[data-at-filtre]');
    if (f) { ui.filtre = f.dataset.atFiltre as EtatAtelier['filtre']; this.rendre(); return; }
    const c = el.closest<HTMLElement>('[data-at-case]');
    if (c) {
      const k = Number(c.dataset.atCase);
      if (ui.caseChoisie === k) ui.caseChoisie = -1;
      else if (ui.caseChoisie >= 0) { m.echanger(ui.caseChoisie, k); ui.caseChoisie = -1; }
      else if (ui.runeVue && !m.suite[k] && m.reserve.some((x) => x.id === ui.runeVue && x.n > 0)) { m.poser(ui.runeVue, k); }
      else ui.caseChoisie = k;
      this.dire('');
      this.rendre();
      return;
    }
    const r = el.closest<HTMLElement>('[data-at-rune]');
    if (r) {
      const id = r.dataset.atRune!;
      if (ui.caseChoisie >= 0) { m.poser(id, ui.caseChoisie); ui.caseChoisie = -1; ui.runeVue = id; }
      else ui.runeVue = ui.runeVue === id ? null : id;
      this.dire('');
      this.rendre();
      return;
    }
    const b = el.closest<HTMLElement>('[data-at]');
    if (!b) return;
    if (b.dataset.at === 'fondre') {
      const produit = produitFusion(b.dataset.id!);
      m.fondre(b.dataset.id!);
      ui.caseChoisie = -1;
      ui.runeVue = produit;
      this.dire(`Fusion ! ${runeDe(produit)?.nom ?? ''}`);
    } else if (b.dataset.at === 'poser') this.poserLibre(m, b.dataset.id!);
    else if (b.dataset.at === 'retirer') { m.retirer(Number(b.dataset.k)); ui.caseChoisie = -1; }
    else if (b.dataset.at === 'vider') { m.vider(); ui.caseChoisie = -1; }
    else return;
    this.rendre();
  }

  private double(e: MouseEvent) {
    const m = this.modele();
    const r = (e.target as HTMLElement).closest<HTMLElement>('[data-at-rune]');
    if (!m || !r) return;
    this.poserLibre(m, r.dataset.atRune!);
    this.rendre();
  }

  private droit(e: MouseEvent) {
    const m = this.modele();
    const c = (e.target as HTMLElement).closest<HTMLElement>('[data-at-case]');
    if (!m || !c) return;
    e.preventDefault();
    m.retirer(Number(c.dataset.atCase));
    this.ui().caseChoisie = -1;
    this.rendre();
  }

  private debutGlisse(e: DragEvent) {
    const el = e.target as HTMLElement;
    const r = el.closest?.<HTMLElement>('[data-at-rune]');
    const c = el.closest?.<HTMLElement>('[data-at-case]');
    if (r) this.glisse = { rune: r.dataset.atRune };
    else if (c) this.glisse = { case: Number(c.dataset.atCase) };
    else return;
    e.dataTransfer?.setData('text/plain', 'rune');
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }

  private survol(e: DragEvent) {
    if (!this.glisse) return;
    const el = e.target as HTMLElement;
    const c = el.closest?.('.at-case');
    const zone = el.closest?.('[data-at-zone="reserve"]');
    if (c || (zone && this.glisse.case !== undefined)) {
      e.preventDefault();
      el.ownerDocument.querySelectorAll('.at-case.survol').forEach((x) => x !== c && x.classList.remove('survol'));
      c?.classList.add('survol');
    }
  }

  private depot(e: DragEvent) {
    const m = this.modele();
    const g = this.glisse;
    this.glisse = null;
    if (!m || !g) return;
    e.preventDefault();
    const el = e.target as HTMLElement;
    const c = el.closest<HTMLElement>('[data-at-case]');
    if (c) {
      const k = Number(c.dataset.atCase);
      if (g.rune) m.poser(g.rune, k);
      else if (g.case !== undefined && g.case !== k) m.echanger(g.case, k);
    } else if (el.closest('[data-at-zone="reserve"]') && g.case !== undefined) m.retirer(g.case);
    this.ui().caseChoisie = -1;
    this.dire('');
    this.rendre();
  }
}

/** Modèle de l'atelier pendant une nuit : le bâton et la sacoche. */
export function modeleNuit(stats: StatsBaton, suite: (string | null)[], sacoche: string[], bonusMana: number): ModeleAtelier {
  const compter = () => {
    const n = new Map<string, number>();
    for (const id of sacoche) n.set(id, (n.get(id) ?? 0) + 1);
    return [...n.entries()].map(([id, x]) => ({ id, n: x }));
  };
  /** Toutes les runes tenues en deux exemplaires ou plus ; trois suffisent, et c'est gratuit. */
  const fusions = (): ModeleAtelier['fusions'] => {
    const tenues = [...suite, ...sacoche].filter((id): id is string => !!id);
    const pretes = new Set(fusionsPossibles(tenues));
    return [...new Set(tenues)].map((id) => ({ id, n: tenues.filter((x) => x === id).length, cout: {}, ok: pretes.has(id), raison: 'Encore une pareille' }))
      .filter((f) => f.n >= 2 && rangRune(f.id) < RANG_MAX).sort((a, b) => b.n - a.n);
  };
  const majTout = () => { m.reserve = compter(); m.fusions = fusions(); };
  const m: ModeleAtelier = {
    stats, suite, reserve: compter(), fusions: fusions(), bonusMana,
    fondre(id) {
      if (!m.fusions.some((f) => f.id === id && f.ok)) return;
      const produit = produitFusion(id);
      let reste = RUNES_PAR_FUSION;
      // La sacoche d'abord ; la rune fondue prend la place de la première qui quitte le bâton.
      for (let k = sacoche.length - 1; k >= 0 && reste > 0; k--) if (sacoche[k] === id) { sacoche.splice(k, 1); reste--; }
      let posee = false;
      for (let k = 0; k < suite.length && reste > 0; k++) if (suite[k] === id) { suite[k] = posee ? null : produit; posee = true; reste--; }
      if (!posee) {
        const libre = suite.indexOf(null);
        if (libre >= 0) suite[libre] = produit; else sacoche.push(produit);
      }
      majTout();
    },
    titreReserve: 'Ta sacoche (runes de cette nuit)',
    reserveVide: 'Ta sacoche est vide. Les runes de songe gagnées aux niveaux arrivent ici quand le bâton est plein, et ce que tu retires du bâton y attend.',
    poser(id, k) {
      const i = sacoche.indexOf(id);
      if (i < 0 || k < 0 || k >= suite.length) return;
      sacoche.splice(i, 1);
      if (suite[k]) sacoche.push(suite[k]!);
      suite[k] = id;
      majTout();
    },
    retirer(k) { if (suite[k]) { sacoche.push(suite[k]!); suite[k] = null; majTout(); } },
    echanger(a, b) { if (a >= 0 && b >= 0 && a < suite.length && b < suite.length) [suite[a], suite[b]] = [suite[b], suite[a]]; },
    vider() { for (let k = 0; k < suite.length; k++) if (suite[k]) { sacoche.push(suite[k]!); suite[k] = null; } majTout(); },
  };
  return m;
}
