// Les panneaux de Port-Fanal (v1.6) : le tableau des Ateliers, une machine, une trémie, la Boutique (réserve à
// emboîter façon Backpack Hero, étals et prix façon Moonlighter, Gazette, agrandissements) et le Bazar.
// L'interface principale (src/ui/ui.ts) leur passe la main pour le rendu, les clics, la saisie des prix et la touche R.
import { CHANTIER } from '../data/chantiers.ts';
import {
  CLIENTS, FAMILLES, MEUBLES_RESERVE, MEUBLE_RESERVE, familleDe, formeDe, lotDe, vendable, type Famille, type TypeMeubleReserve,
} from '../data/boutique.ts';
import { RESSOURCE, RESSOURCES } from '../data/ressources.ts';
import { PIECE, PIECES, recettesDe, estMachine, TREMIE_MAX } from '../data/usine.ts';
import { casesForme, type Rot } from '../jeu/boutique.ts';
import type { Jeu } from '../jeu/jeu.ts';
import { urlIcone } from './icones.ts';
import { touche } from './touches.ts';
import { entrees } from '../entrees.ts';

export type PanneauVille = 'ateliers' | 'machine' | 'tremie' | 'boutique' | 'bazar';
export const PANNEAUX_VILLE: PanneauVille[] = ['ateliers', 'machine', 'tremie', 'boutique', 'bazar'];
export const estPanneauVille = (p: string): p is PanneauVille => (PANNEAUX_VILLE as string[]).includes(p);

const echapper = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ic = (id: string, cls = '') => `<img class="ic ${cls}" src="${urlIcone(id)}" alt="">`;
const barre = (frac: number, cls = '') => `<div class="barre ${cls}"><div style="width:${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%"></div></div>`;
const nomMin = (id: string) => (RESSOURCE[id]?.nom ?? id).toLowerCase();
const pct = (x: number) => `${Math.round(x * 100)} %`;
const STYLE_RESERVE = { soignee: 'Soignée', ordinaire: 'Ordinaire', bric: 'Bric-à-brac' } as const;

/** Ce que tient la main dans la réserve : un colis ou un meuble déjà posé, un colis à tirer du sac, un meuble acheté. */
type Main =
  | { genre: 'colis'; uid: number; id: string; rot: Rot; dx: number; dy: number }
  | { genre: 'meuble'; uid: number; type: TypeMeubleReserve; rot: Rot; dx: number; dy: number }
  | { genre: 'neuf'; id: string; rot: Rot; dx: 0; dy: 0 }
  | { genre: 'meuble_neuf'; type: TypeMeubleReserve; rot: Rot; dx: 0; dy: 0 };

export type OngletBoutique = 'reserve' | 'etals' | 'gazette' | 'ameliorer';

export class VilleUI {
  /** La machine ou la trémie regardée (en cases du quartier). */
  piece: { x: number; y: number } | null = null;
  onglet: OngletBoutique = 'reserve';
  private main: Main | null = null;
  private filtre: Famille | 'tout' = 'tout';
  private etalChoisi = -1;
  /** L'étal devant lequel on se tient dans la salle de vente (surligné dans l'onglet des étals). */
  private etalVu = -1;
  private message = '';
  /** Le dernier appui de pointeur sur une case de la réserve (le clic qui suit ne compte pas deux fois). */
  private appui: { x: number; y: number; t: number; pris: boolean } | null = null;

  constructor(
    private jeu: Jeu,
    private son: (cle: string, v?: number) => void,
    private rendre: () => void,
    private toast: (texte: string, icone?: string) => void,
    private panneau: () => string | null,
  ) {
    const racine = document.getElementById('panneau')!;
    racine.addEventListener('pointerdown', (e) => this.surAppui(e));
    racine.addEventListener('pointerup', (e) => this.surRelache(e));
    racine.addEventListener('pointerover', (e) => this.surSurvol(e));
    racine.addEventListener('contextmenu', (e) => {
      if (this.panneau() === 'boutique' && this.onglet === 'reserve' && this.main) { e.preventDefault(); e.stopPropagation(); this.tourner(); }
    }, true);
  }

  /** Le panneau se ferme : ce qu'on tenait est reposé (rien ne se perd). */
  fermer() { this.main = null; this.etalChoisi = -1; this.etalVu = -1; this.message = ''; }

  /** Depuis la salle de vente : la Boutique s'ouvre sur un onglet, et sur un étal (vide : on choisit tout de suite son colis). */
  ouvrirSur(onglet: OngletBoutique, etal?: number) {
    this.onglet = onglet;
    this.main = null;
    this.message = '';
    const b = this.jeu.ville.boutique();
    this.etalVu = etal ?? -1;
    this.etalChoisi = etal != null && b.etat.etals[etal] == null ? etal : -1;
  }

  // ─── Rendu ──────────────────────────────────────────────────────────
  rendrePanneau(p: PanneauVille): string {
    switch (p) {
      case 'ateliers': return this.panneauAteliers();
      case 'machine': return this.panneauMachine();
      case 'tremie': return this.panneauTremie();
      case 'boutique': return this.panneauBoutique();
      case 'bazar': return this.panneauBazar();
    }
  }

  /** Le bouton des travaux d'un bâtiment de la ville, tant qu'il en reste. */
  private travaux(id: string) {
    const c = CHANTIER[id];
    const n = this.jeu.chantier(id).etape;
    if (n >= c.etapes.length) return '';
    return `<p class="petit travaux">Travaux : « ${echapper(c.etapes[n].nom)} » (étape ${n + 1}/${c.etapes.length}) — ${echapper(c.etapes[n].recompense)}
      <button data-action="voir-chantier" data-id="${id}">Voir le chantier</button></p>`;
  }

  private panneauAteliers() {
    const j = this.jeu;
    const v = j.ville;
    if (!v.ateliersOuverts()) return `<h2>${ic('tapis_roulant')} Les Ateliers</h2><div class="contenu"><p class="vide">La grille est encore fermée.</p>${this.travaux('ateliers')}</div>`;
    v.majUsine();
    const u = j.etat.usine;
    const stock = Object.entries(u.stock).filter(([, n]) => n >= 1).map(([id, n]) =>
      `<div class="case" title="${echapper(RESSOURCE[id]?.nom ?? id)}">${ic(id)}<b class="nb">${Math.floor(n)}</b></div>`).join('');
    const poses = v.comptePieces();
    const pieces = PIECES.map((p) => {
      const n = j.a(p.objet);
      return `<div class="ligne-boutique">${ic(p.objet)}<span><b>${echapper(p.nom)}</b> <small>${echapper(p.desc)}</small></span>
        <span class="petit">${poses[p.type] ?? 0} posé${(poses[p.type] ?? 0) > 1 ? 's' : ''} · ${n} dans le sac</span>
        <button data-action="v-construire" data-id="${p.objet}" ${n ? '' : 'disabled'}>Poser</button></div>`;
    }).join('');
    const produit = Object.entries(u.produit).sort((a, b) => b[1] - a[1]).map(([id, n]) => `<span class="produit">${ic(id)}<b>${Math.floor(n)}</b></span>`).join('');
    const pannes = v.machinesEnPanne();
    return `<h2>${ic('tapis_roulant')} Les Ateliers de Port-Fanal</h2><div class="contenu">
      <p class="desc">Pose des foreuses sur les filons, relie-les par des tapis roulants à des machines, et termine la chaîne dans une caisse d’expédition :
      tout ce qui y arrive file au stock, même quand tu n’es pas là (jusqu’à ${j.etat.bonus.includes('usine_nuit') ? 24 : 12} h). Les pièces se fabriquent à l’Atelier mécanique de l’Entrepôt.</p>
      ${pannes ? `<p class="alerte">⚠ ${pannes} machine${pannes > 1 ? 's' : ''} à l’arrêt : rien ne peut sortir devant elle${pannes > 1 ? 's' : ''}.</p>` : ''}
      <h3>Le stock</h3><div class="grille">${stock || '<p class="vide">Vide pour l’instant.</p>'}</div>
      <button class="grand" data-action="v-ramasser" ${stock ? '' : 'disabled'}>Tout ramasser</button>
      <h3>Construire <small>Touches 1 à 9 pour changer de pièce, R pour tourner, clic droit pour retirer</small></h3>
      <button class="grand" data-action="v-construire">Entrer en construction</button>
      ${pieces}
      <h3>Déjà produit</h3><div class="produits">${produit || '<span class="vide">Rien encore.</span>'}</div>
      ${this.travaux('ateliers')}</div>`;
  }

  private pieceVue() {
    const p = this.piece;
    return p ? this.jeu.ville.usine().piece(p.x, p.y) : null;
  }

  private panneauMachine() {
    const j = this.jeu;
    const p = this.pieceVue();
    if (!p || !estMachine(p.t)) return `<h2>Machine</h2><div class="contenu"><p class="vide">Cette machine n’est plus là.</p></div>`;
    const e = j.ville.usine().etatMachine(p);
    const ligne = (r: Record<string, number>) => Object.entries(r).map(([id, n]) => `${ic(id)}<b>${n}</b>`).join(' ');
    const recettes = recettesDe(p.t).map((r) => {
      const choisie = r.id === p.r;
      return `<div class="ligne-boutique ${choisie ? 'choisie' : ''}">${ic(Object.keys(r.sortie)[0])}<span><b>${echapper(RESSOURCE[Object.keys(r.sortie)[0]].nom)}</b>
        <small>${ligne(r.entrees)} → ${ligne(r.sortie)} · ${r.duree} s</small></span><span></span>
        <button data-action="v-recette" data-id="${r.id}" ${choisie ? 'disabled' : ''}>${choisie ? 'En cours' : 'Choisir'}</button></div>`;
    }).join('');
    return `<h2>${ic(PIECE[p.t].objet)} ${echapper(PIECE[p.t].nom)}</h2><div class="contenu">
      <p class="desc">${echapper(PIECE[p.t].desc)} Elle pousse ce qu’elle fabrique sur la case où pointe sa flèche orange.</p>
      <div class="etat-machine"><span>En réserve : ${ligne(e.entrees) || '<i>rien</i>'}</span><span>Prêt à sortir : ${ligne(e.produits) || '<i>rien</i>'}</span>
      ${barre(e.progres, 'or')}</div>
      ${e.bloquee ? '<p class="alerte">⚠ Plus rien ne sort : mets un tapis ou une caisse devant sa flèche.</p>' : ''}
      <h3>Recette</h3>${recettes}
      <p><button data-action="v-tourner-piece">⟳ Tourner la sortie</button> <button data-action="v-retirer-piece">Ranger la machine dans le sac</button></p></div>`;
  }

  private panneauTremie() {
    const j = this.jeu;
    const p = this.pieceVue();
    if (!p || p.t !== 'tremie') return `<h2>Trémie</h2><div class="contenu"><p class="vide">Cette trémie n’est plus là.</p></div>`;
    const dedans = Object.entries(p.s ?? {}).filter(([, n]) => n > 0);
    const total = dedans.reduce((s, [, n]) => s + n, 0);
    const charge = dedans.map(([id, n]) => `<div class="case">${ic(id)}<b class="nb">${n}</b></div>`).join('');
    // Ce que le sac peut y verser : les matières (pas l'argent, les outils, ni les pièces des Ateliers).
    const possibles = RESSOURCES.filter((r) => j.a(r.id) > 0 && ['bois', 'mineral', 'vegetal', 'animal', 'raffine', 'composant'].includes(r.categorie));
    const liste = possibles.map((r) => `<div class="ligne-boutique">${ic(r.id)}<span><b>${echapper(r.nom)}</b></span><span class="petit">${j.a(r.id)} dans le sac</span>
      <span class="boutons"><button data-action="v-charger" data-id="${r.id}" data-n="10">+10</button><button data-action="v-charger" data-id="${r.id}" data-n="999999">Tout</button></span></div>`).join('');
    return `<h2>${ic('tremie')} Trémie</h2><div class="contenu">
      <p class="desc">${echapper(PIECE.tremie.desc)}</p>
      <h3>Dedans <small>${total} / ${TREMIE_MAX}</small></h3><div class="grille">${charge || '<p class="vide">Vide.</p>'}</div>
      <p><button data-action="v-vider-tremie" ${total ? '' : 'disabled'}>Reprendre dans le sac</button> <button data-action="v-tourner-piece">⟳ Tourner la sortie</button></p>
      <h3>Charger depuis le sac</h3>${liste || '<p class="vide">Rien à y verser.</p>'}</div>`;
  }

  // ─── La Boutique ────────────────────────────────────────────────────
  private panneauBoutique() {
    const j = this.jeu;
    const v = j.ville;
    if (!v.boutiqueOuverte()) return `<h2>${ic('sou')} La Boutique</h2><div class="contenu"><p class="vide">La vitrine est encore poussiéreuse.</p>${this.travaux('boutique')}</div>`;
    const b = v.boutique();
    const onglets = ([['reserve', 'La réserve'], ['etals', 'Étals et prix'], ['gazette', 'La Gazette'], ['ameliorer', 'Agrandir']] as const)
      .map(([id, nom]) => `<button data-action="v-onglet" data-id="${id}" class="${this.onglet === id ? 'actif' : ''}">${nom}</button>`).join('');
    const garnis = b.etat.etals.filter((u) => u != null).length;
    const entete = `<p class="petit">${ic('sou')} <b>${j.a('sou')}</b> sous · ${garnis}/${b.etat.etals.length} étals garnis · renommée ${b.etat.renommee}
      ${this.message ? ` · <b class="message">${echapper(this.message)}</b>` : ''}</p>`;
    const corps = this.onglet === 'reserve' ? this.ongletReserve() : this.onglet === 'etals' ? this.ongletEtals() : this.onglet === 'gazette' ? this.ongletGazette() : this.ongletAmeliorer();
    return `<h2>${ic('sou')} Ta Boutique de la Grand-Place</h2><div class="onglets">${onglets}</div>${entete}<div class="contenu boutique">${corps}</div>`;
  }

  /** Cases de la main posée en (x, y) (case visée moins le décalage de prise). */
  private casesMain(m: Main, x: number, y: number): [number, number][] {
    const forme = m.genre === 'colis' || m.genre === 'neuf' ? formeDe(m.id) : MEUBLE_RESERVE[m.type].forme;
    return casesForme(forme, m.rot).map(([a, c]) => [a + x - m.dx, c + y - m.dy] as [number, number]);
  }

  private ongletReserve() {
    const j = this.jeu;
    const b = j.ville.boutique();
    const { l, h } = b.dimensions();
    const a = b.analyser();
    const porte = b.porte();
    // Qui occupe chaque case.
    const occ = new Map<string, { cle: string; couleur: string; icone?: string; nb?: number; bonus?: number; titre: string; souleve: boolean }>();
    for (const c of b.etat.colis) {
      const an = a.colis.get(c.uid);
      const cases = b.casesColis(c);
      const ancre = [...cases].sort((p, q) => p[1] - q[1] || p[0] - q[0])[0];
      const titre = `${RESSOURCE[c.id].nom} × ${c.n} (${FAMILLES[familleDe(c.id)].nom})${an?.raisons.length ? ` — ${an.raisons.join(', ')}` : ''} — ${an?.temps ?? '?'} s pour regarnir un étal`;
      const souleve = (this.main?.genre === 'colis' && this.main.uid === c.uid) || b.enMain.has(c.uid);
      for (const [x, y] of cases) occ.set(`${x},${y}`, {
        cle: `c${c.uid}`, couleur: FAMILLES[familleDe(c.id)].couleur, titre: b.enMain.has(c.uid) ? `${titre} — un client l’a dans les mains` : titre, souleve,
        ...(x === ancre[0] && y === ancre[1] ? { icone: c.id, nb: c.n, bonus: an?.bonus } : {}),
      });
    }
    for (const m of b.etat.meubles) {
      const def = MEUBLE_RESERVE[m.type];
      const cases = b.casesMeuble(m);
      const souleve = this.main?.genre === 'meuble' && this.main.uid === m.uid;
      cases.forEach(([x, y], k) => occ.set(`${x},${y}`, { cle: `m${m.uid}`, couleur: def.couleur, titre: `${def.nom} — ${def.desc}`, souleve, ...(k === 0 ? { icone: `meuble:${m.type}` } : {}) }));
    }
    const montres = new Set(b.etat.etals.filter((u): u is number => u != null));
    let cases = '';
    for (let y = 0; y < h; y++) {
      cases += `<div class="porte-reserve ${y === porte.y ? 'ici' : ''}" style="grid-row:${y + 1}" title="${y === porte.y ? 'La porte de la boutique : plus un colis en est près, plus vite il regarnit un étal.' : ''}">${y === porte.y ? '🚪' : ''}</div>`;
      for (let x = 0; x < l; x++) {
        const o = occ.get(`${x},${y}`);
        const bord = (dx: number, dy: number) => occ.get(`${x + dx},${y + dy}`)?.cle !== o?.cle;
        const bords = o ? `${bord(0, -1) ? ' bt' : ''}${bord(1, 0) ? ' br' : ''}${bord(0, 1) ? ' bb' : ''}${bord(-1, 0) ? ' bl' : ''}` : '';
        const contenu = o?.icone
          ? (o.icone.startsWith('meuble:') ? `<span class="meuble-reserve">${echapper(MEUBLE_RESERVE[o.icone.slice(7) as TypeMeubleReserve].nom.split(' ')[0])}</span>`
            : `${ic(o.icone)}<b class="nb">${o.nb}</b>${o.bonus && o.bonus > 1.001 ? `<i class="bonus">+${Math.round((o.bonus - 1) * 100)}%</i>` : ''}${montres.has(Number(o.cle.slice(1))) ? '<i class="sur-etal" title="Sur un étal">★</i>' : ''}`)
          : '';
        cases += `<button class="cr${o ? ' plein' : ''}${bords}${o?.souleve ? ' souleve' : ''}" style="grid-row:${y + 1};grid-column:${x + 2};${o ? `--fam:${o.couleur}` : ''}"
          data-action="v-case" data-id="${x},${y}" title="${echapper(o?.titre ?? 'Case libre')}">${contenu}</button>`;
      }
    }
    const grille = `<div class="reserve" style="--l:${l};--h:${h}">${cases}</div>`;
    // La main : ce qu'on tient, et quoi en faire.
    const m = this.main;
    // L'aide suit ce que le joueur tient en main : clavier et souris, manette, ou doigt.
    const prendre = entrees.mode === 'manette' ? `${touche('agir')} sur un colis pour le prendre, puis sur une case pour le poser ; ⟳ Tourner le fait pivoter.`
      : entrees.mode === 'tactile' ? 'Touche un colis pour le prendre, puis une case pour le poser ; ⟳ Tourner le fait pivoter.'
        : 'Clique un colis pour le prendre, puis une case pour le poser (ou glisse-le). R ou clic droit : tourner.';
    let main = `<p class="petit aide-reserve">${prendre} Les colis d’une même famille qui se touchent forment un rayon (+10 %), deux familles qui vont ensemble un accord (+10 %).</p>`;
    if (m) {
      const nom = m.genre === 'colis' || m.genre === 'neuf' ? `${RESSOURCE[m.id].nom}${m.genre === 'neuf' ? ` × ${Math.min(lotDe(m.id), j.a(m.id))}` : ''}` : MEUBLE_RESERVE[m.type].nom;
      main = `<div class="main-reserve">${m.genre === 'colis' || m.genre === 'neuf' ? ic(m.id) : ''}<span>Tu tiens <b>${echapper(nom)}</b> — choisis une case.</span>
        <button data-action="v-tourner">⟳ Tourner${entrees.mode === 'clavier' ? ' (R)' : ''}</button>
        ${m.genre === 'neuf' ? '<button data-action="v-auto">Ranger où ça rentre</button>' : ''}
        ${m.genre === 'colis' ? '<button data-action="v-rendre">Rendre au sac</button>' : ''}
        ${m.genre === 'meuble' ? '<button data-action="v-rendre">Retirer de la réserve</button>' : ''}
        <button data-action="v-lacher">Reposer</button></div>`;
    }
    // Le sac : ce qui peut se vendre, par famille.
    const vendables = RESSOURCES.filter((r) => vendable(r.id) && j.a(r.id) > 0);
    const familles = [...new Set(vendables.map((r) => familleDe(r.id)))];
    const filtres = ['tout', ...familles].map((f) => `<button data-action="v-filtre" data-id="${f}" class="${this.filtre === f ? 'actif' : ''}">${f === 'tout' ? 'Tout' : FAMILLES[f as Famille].nom}</button>`).join('');
    const sac = vendables.filter((r) => this.filtre === 'tout' || familleDe(r.id) === this.filtre).map((r) => {
      const forme = casesForme(formeDe(r.id), 0);
      const fl = Math.max(...forme.map(([x]) => x)) + 1, fh = Math.max(...forme.map(([, y]) => y)) + 1;
      const mini = `<span class="mini-forme" style="--fl:${fl};--fh:${fh};--fam:${FAMILLES[familleDe(r.id)].couleur}">${forme.map(([x, y]) => `<i style="grid-column:${x + 1};grid-row:${y + 1}"></i>`).join('')}</span>`;
      const choisi = m?.genre === 'neuf' && m.id === r.id;
      return `<button class="objet-sac ${choisi ? 'choisi' : ''}" data-action="v-prendre" data-id="${r.id}" title="${echapper(`${r.nom} : colis de ${lotDe(r.id)} — ${FAMILLES[familleDe(r.id)].nom}`)}">${ic(r.id)}<b>${j.a(r.id)}</b>${mini}</button>`;
    }).join('');
    const libres = MEUBLES_RESERVE.filter((d) => b.meublesLibres(d.type) > 0).map((d) =>
      `<button class="objet-sac meuble" data-action="v-prendre-meuble" data-id="${d.type}" title="${echapper(d.desc)}"><span>${echapper(d.nom)}</span><b>${b.meublesLibres(d.type)}</b></button>`).join('');
    // Ce que dit le rangement.
    const total = Object.values(a.poids).reduce((s, p) => s + p, 0);
    const clients = CLIENTS.map((c) => `<div class="client"><span>${echapper(c.nom)}</span>${barre(a.poids[c.type] / total, c.type === 'voleur' ? 'rouge' : 'or')}<b>${pct(a.poids[c.type] / total)}</b></div>`).join('');
    return `<div class="colonnes-reserve"><div>${grille}${main}
        <p class="petit">Réserve ${l} × ${h} · ${a.occupees} cases prises, ${a.libres} libres · rangement <b>${STYLE_RESERVE[a.style]}</b> (${pct(a.ordre)} des colis rangés en rayon)</p></div>
      <div class="cote-reserve"><h3>Ton sac <small>clique pour prendre un colis</small></h3><div class="onglets petits">${filtres}</div><div class="sac-reserve">${sac || '<p class="vide">Rien à vendre dans ton sac.</p>'}</div>
        ${libres ? `<h3>Meubles de réserve</h3><div class="sac-reserve">${libres}</div>` : ''}
        <h3>Qui entrera <small>selon ton rangement</small></h3><div class="clients">${clients}</div></div></div>`;
  }

  private ongletEtals() {
    const j = this.jeu;
    const b = j.ville.boutique();
    const montres = new Set(b.etat.etals.filter((u): u is number => u != null));
    const lignes = b.etat.etals.map((uid, k) => {
      const c = uid != null ? b.etat.colis.find((x) => x.uid === uid) : null;
      const vu = this.etalVu === k ? ' vu' : '';
      if (!c) {
        return `<div class="etal vide-etal${vu}"><span class="num">${k + 1}</span><span class="vide">Étal vide</span>
          <button data-action="v-choisir-etal" data-id="${k}" class="${this.etalChoisi === k ? 'actif' : ''}">${this.etalChoisi === k ? 'Choisis un colis ci-dessous' : 'Garnir'}</button></div>`;
      }
      return `<div class="etal${vu}"><span class="num">${k + 1}</span>${ic(c.id)}<span><b>${echapper(RESSOURCE[c.id].nom)}</b> × ${c.n}<small>${this.indice(c.id)}</small></span>
        ${this.champPrix(c.id, c.n)}
        <span class="boutons"><button data-action="v-choisir-etal" data-id="${k}">Changer</button><button data-action="v-vider-etal" data-id="${k}">Vider</button></span></div>`;
    }).join('');
    const choix = this.etalChoisi >= 0 ? b.etat.colis.filter((c) => !montres.has(c.uid) && !b.enMain.has(c.uid)).map((c) =>
      `<button class="objet-sac" data-action="v-montrer" data-id="${c.uid}" title="${echapper(RESSOURCE[c.id].nom)}">${ic(c.id)}<b>${c.n}</b></button>`).join('') : '';
    return `<p class="desc">Chaque étal montre un colis de la réserve. Le client paie le prix à l’unité × le nombre du colis. Regarde sa tête : ravi, c’était trop bon marché ; fâché, trop cher. Ton carnet retient ce que tu apprends.</p>
      <div class="etals">${lignes}</div>
      ${this.etalChoisi >= 0 ? `<h3>Colis de la réserve pour l’étal ${this.etalChoisi + 1}</h3><div class="sac-reserve">${choix || '<p class="vide">Tous tes colis sont déjà sur un étal : range-en d’autres dans la réserve.</p>'}</div>` : ''}
      <p class="petit">Le jour venu, ouvre la boutique au comptoir. Quand un colis part, le suivant de la même matière arrive de la réserve : d’autant plus vite qu’il est rangé près de la porte (une lampe aide).</p>`;
  }

  /** Ce que le carnet sait du prix d'une matière (à l'unité, pour un client ordinaire). */
  private indice(id: string) {
    const b = this.jeu.ville.boutique();
    const k = b.etat.carnet[id];
    const pop = b.popularite(id);
    const tendance = b.etat.mode === id ? ' · ★ à la mode aujourd’hui' : pop > 1.08 ? ' · ↑ recherché' : pop < 0.92 ? ' · ↓ boudé' : '';
    if (!k) return `Carnet : pas encore d’avis${tendance}`;
    const parts: string[] = [];
    if (k.ravi) parts.push(`ravi ≤ ${k.ravi}`);
    if (k.content) parts.push(`juste ${k.content[0]}–${k.content[1]}`);
    if (k.hesitant) parts.push(`hésite ${k.hesitant[0]}–${k.hesitant[1]}`);
    if (k.fache && Number.isFinite(k.fache)) parts.push(`fâché ≥ ${k.fache}`);
    return `Carnet : ${parts.join(' · ')}${tendance}`;
  }

  private champPrix(id: string, n: number) {
    const b = this.jeu.ville.boutique();
    const p = b.prixDe(id);
    return `<span class="prix"><button data-action="v-prix" data-id="${id}" data-n="0.9" title="−10 %">−−</button><button data-action="v-prix" data-id="${id}" data-n="-1" title="−1">−</button>
      <input type="number" min="1" max="99999" value="${p}" data-action="v-saisie-prix" data-id="${id}" aria-label="Prix à l’unité">
      <button data-action="v-prix" data-id="${id}" data-n="1" title="+1">+</button><button data-action="v-prix" data-id="${id}" data-n="1.1" title="+10 %">++</button>
      <small>= ${p * n} ${ic('sou')}</small></span>`;
  }

  private ongletGazette() {
    const j = this.jeu;
    const b = j.ville.boutique();
    const s = b.etat.stats;
    const mode = b.etat.mode;
    const pops = Object.entries(b.etat.popularite).filter(([id]) => RESSOURCE[id]).sort((x, y) => y[1] - x[1]);
    const haut = pops.slice(0, 4).filter(([, p]) => p > 1.02).map(([id, p]) => `<span class="produit">${ic(id)}<b>${Math.round(p * 100)} %</b></span>`).join('');
    const bas = pops.slice(-4).filter(([, p]) => p < 0.98).reverse().map(([id, p]) => `<span class="produit">${ic(id)}<b>${Math.round(p * 100)} %</b></span>`).join('');
    const a = b.analyser();
    const meilleure = s.meilleure ? `${RESSOURCE[s.meilleure.id]?.nom ?? s.meilleure.id} (${s.meilleure.total} sous)` : '—';
    return `<div class="gazette"><h3>📰 La Gazette de Port-Fanal <small>par Léo, crieur</small></h3>
      ${mode ? `<p class="une">« Tout Port-Fanal ne parle que de ça : <b>${echapper(nomMin(mode))}</b> ! » ${ic(mode)} <small>(les clients en donnent jusqu’à 50 % de plus aujourd’hui)</small></p>` : '<p class="une">Pas de mode aujourd’hui : la ville dort encore.</p>'}
      <p><b>Ça se vend bien :</b> ${haut || '<i>rien de spécial</i>'}</p>
      <p><b>Ça ne fait plus envie :</b> ${bas || '<i>rien de spécial</i>'} <small>(chaque vente lasse un peu ; l’envie revient jour après jour)</small></p>
      <p><b>Aujourd’hui :</b> environ ${j.ville.clientsJournee()} clients attendus, rangement ${STYLE_RESERVE[a.style].toLowerCase()}.</p>
      <h3>Tes comptes</h3><p class="petit">${s.journees} journée${s.journees > 1 ? 's' : ''} · ${s.ventes} colis vendus · ${s.recette} sous de ventes · ${s.pourboires} de pourboires · record ${s.recordJour} sous en un jour · meilleure vente : ${echapper(meilleure)} · ${s.voleurs} chapardeur${s.voleurs > 1 ? 's' : ''} filé${s.voleurs > 1 ? 's' : ''}</p></div>`;
  }

  private ongletAmeliorer() {
    const j = this.jeu;
    const v = j.ville;
    const b = v.boutique();
    const t = v.prochaineTaille();
    const { l, h } = b.dimensions();
    const agrandir = t
      ? `<div class="ligne-boutique">${ic('planche')}<span><b>Pousser les murs</b> <small>${l} × ${h} → ${t.l} × ${t.h} cases</small></span><span>${ic('sou')}<b class="${j.a('sou') >= t.prix ? '' : 'manque'}">${t.prix}</b></span>
        <button data-action="v-agrandir" ${j.a('sou') >= t.prix ? '' : 'disabled'}>Agrandir</button></div>`
      : '<p class="petit">La réserve a atteint sa plus grande taille.</p>';
    const meubles = MEUBLES_RESERVE.map((m) => `<div class="ligne-boutique"><span class="pastille-meuble" style="background:${m.couleur}"></span><span><b>${echapper(m.nom)}</b> <small>${echapper(m.desc)} (${b.etat.achetes[m.type] ?? 0} achetés)</small></span>
      <span>${ic('sou')}<b class="${j.a('sou') >= m.prix ? '' : 'manque'}">${m.prix}</b></span><button data-action="v-meuble" data-id="${m.type}" ${j.a('sou') >= m.prix ? '' : 'disabled'}>Acheter</button></div>`).join('');
    return `<h3>La réserve</h3>${agrandir}<h3>Meubles de réserve <small>ils se posent dans la grille comme des colis</small></h3>${meubles}${this.travaux('boutique')}`;
  }

  private panneauBazar() {
    const j = this.jeu;
    const v = j.ville;
    if (!v.bazarOuvert()) return `<h2>Le Bazar</h2><div class="contenu"><p class="vide">Les marchands attendent leur halle.</p>${this.travaux('marche')}</div>`;
    const lignes = v.articlesBazar().map((a) => {
      const ok = a.restants > 0 && j.a('sou') >= a.prix;
      return `<div class="ligne-boutique">${ic(a.id)}<span><b>${echapper(RESSOURCE[a.id].nom)}</b> × ${a.n} <small>${echapper(RESSOURCE[a.id].desc)}</small></span>
        <span>${ic('sou')}<b class="${j.a('sou') >= a.prix ? '' : 'manque'}">${a.prix}</b> <small>(${a.restants} aujourd’hui)</small></span>
        <button data-action="v-bazar" data-id="${a.id}" ${ok ? '' : 'disabled'}>Acheter</button></div>`;
    }).join('');
    return `<h2>${ic('sou')} Le Bazar du Marché couvert</h2><div class="contenu">
      <p class="desc">Les marchands de Port-Fanal sont revenus. Leurs étals changent un peu chaque jour. Tu as ${ic('sou')} <b>${j.a('sou')}</b> sous.</p>${lignes}${this.travaux('marche')}</div>`;
  }

  // ─── Les gestes ─────────────────────────────────────────────────────
  /** Renvoie vrai si l'action venait d'un panneau de la ville. */
  clic(action: string, id: string, el: HTMLElement): boolean {
    const j = this.jeu;
    const v = j.ville;
    switch (action) {
      case 'v-ramasser': {
        const pris = v.ramasserStock();
        const texte = Object.entries(pris).map(([r, n]) => `${n} ${nomMin(r)}`).join(', ');
        this.toast(texte ? `Tu ramasses : ${texte}.` : 'Le stock est vide.', 'tapis_roulant');
        this.rendre();
        return true;
      }
      case 'v-construire': this.fermerEtConstruire(id || undefined); return true;
      case 'v-recette': if (this.piece) v.choisirRecette(this.piece.x, this.piece.y, id); this.son('bip_1', 0.3); this.rendre(); return true;
      case 'v-tourner-piece': if (this.piece) v.tournerPiece(this.piece.x, this.piece.y); this.rendre(); return true;
      case 'v-retirer-piece': if (this.piece) { v.retirerPiece(this.piece.x, this.piece.y); this.piece = null; this.fermerPanneau(); } return true;
      case 'v-charger': {
        if (!this.piece) return true;
        const n = v.chargerTremie(this.piece.x, this.piece.y, id, Number(el.dataset.n ?? 10));
        if (!n) this.toast('La trémie est pleine.', 'tremie');
        this.rendre();
        return true;
      }
      case 'v-vider-tremie': {
        if (!this.piece) return true;
        const rendu = v.usine().viderTremie(this.piece.x, this.piece.y);
        for (const [r, n] of Object.entries(rendu)) j.ajouter(r, n);
        j.changer();
        return true;
      }
      case 'v-onglet': this.onglet = id as typeof this.onglet; this.main = null; this.etalChoisi = -1; this.message = ''; this.son('bip_1', 0.3); this.rendre(); return true;
      case 'v-filtre': this.filtre = id as Famille | 'tout'; this.rendre(); return true;
      case 'v-prendre': this.main = { genre: 'neuf', id, rot: 0, dx: 0, dy: 0 }; this.message = ''; this.son('bip_1', 0.25); this.rendre(); return true;
      case 'v-prendre-meuble': this.main = { genre: 'meuble_neuf', type: id as TypeMeubleReserve, rot: 0, dx: 0, dy: 0 }; this.son('bip_1', 0.25); this.rendre(); return true;
      case 'v-tourner': this.tourner(); return true;
      case 'v-lacher': this.main = null; this.rendre(); return true;
      case 'v-auto': {
        const m = this.main;
        if (m?.genre !== 'neuf') return true;
        const r = v.creerColis(m.id);
        this.message = r.ok ? '' : r.raison ?? '';
        if (r.ok && j.a(m.id) <= 0) this.main = null;
        this.rendre();
        return true;
      }
      case 'v-rendre': {
        const m = this.main;
        if (m?.genre === 'colis') v.rendreColis(m.uid);
        if (m?.genre === 'meuble') { v.boutique().retirerMeuble(m.uid); j.changer(); }
        this.main = null;
        this.son('dropLeather', 0.4);
        this.rendre();
        return true;
      }
      case 'v-case': {
        // Le clavier et la manette « cliquent » sans pointeur ; le pointeur, lui, a déjà agi à l'appui.
        if (this.appui && performance.now() - this.appui.t < 600) return true;
        const [x, y] = id.split(',').map(Number);
        this.toucherCase(x, y);
        return true;
      }
      case 'v-choisir-etal': this.etalChoisi = this.etalChoisi === Number(id) ? -1 : Number(id); this.son('bip_1', 0.25); this.rendre(); return true;
      case 'v-montrer': {
        const b = v.boutique();
        if (this.etalChoisi >= 0) b.montrer(this.etalChoisi, Number(id));
        this.etalChoisi = -1;
        this.son('dropLeather', 0.35);
        j.changer();
        return true;
      }
      case 'v-vider-etal': v.boutique().montrer(Number(id), null); j.changer(); return true;
      case 'v-prix': {
        const b = v.boutique();
        const k = Number(el.dataset.n ?? 1);
        const p = b.prixDe(id);
        b.fixerPrix(id, Math.abs(k) === 1 ? p + k : Math.round(p * k) === p ? p + (k > 1 ? 1 : -1) : p * k);
        this.son('bip_1', 0.2);
        j.changer();
        return true;
      }
      case 'v-agrandir': { const r = v.agrandirReserve(); this.toast(r.message, 'planche'); this.rendre(); return true; }
      case 'v-meuble': { const r = v.acheterMeubleReserve(id as TypeMeubleReserve); this.toast(r.message, 'sou'); this.rendre(); return true; }
      case 'v-bazar': { const r = v.acheterBazar(id); this.toast(r.message, r.ok ? id : 'sou'); this.rendre(); return true; }
    }
    return false;
  }

  /** La saisie d'un prix (au clavier) : on l'enregistre sans redessiner le champ. */
  saisie(el: HTMLInputElement): boolean {
    if (el.dataset.action !== 'v-saisie-prix') return false;
    const n = Math.round(Number(el.value));
    if (Number.isFinite(n) && n >= 1) { this.jeu.ville.boutique().fixerPrix(el.dataset.id ?? '', n); this.jeu.marquer(); }
    return true;
  }

  /** R : tourner ce qu'on tient dans la réserve. */
  touche(e: KeyboardEvent): boolean {
    if (this.panneau() !== 'boutique' || this.onglet !== 'reserve' || !this.main) return false;
    if (e.key.toLowerCase() !== 'r') return false;
    e.preventDefault();
    this.tourner();
    return true;
  }

  private tourner() {
    const m = this.main;
    if (!m) return;
    m.rot = ((m.rot + 1) % 4) as Rot;
    m.dx = 0; m.dy = 0;
    this.son('creak1', 0.25);
    this.rendre();
  }

  /** Prendre ce qui est sur la case, ou y poser ce qu'on tient. */
  private toucherCase(x: number, y: number) {
    const j = this.jeu;
    const v = j.ville;
    const b = v.boutique();
    const m = this.main;
    if (!m) {
      const c = b.etat.colis.find((k) => b.casesColis(k).some(([a, d]) => a === x && d === y));
      if (c && b.enMain.has(c.uid)) { this.message = 'Un client a ce colis dans les mains.'; this.son('boo_1', 0.25); this.rendre(); return false; }
      if (c) { this.main = { genre: 'colis', uid: c.uid, id: c.id, rot: c.rot, dx: x - c.x, dy: y - c.y }; this.son('bip_1', 0.25); this.message = ''; this.rendre(); return true; }
      const mb = b.etat.meubles.find((k) => b.casesMeuble(k).some(([a, d]) => a === x && d === y));
      if (mb) { this.main = { genre: 'meuble', uid: mb.uid, type: mb.type, rot: mb.rot, dx: x - mb.x, dy: y - mb.y }; this.son('bip_1', 0.25); this.rendre(); return true; }
      return false;
    }
    const px = x - m.dx, py = y - m.dy;
    let ok = false;
    if (m.genre === 'colis') ok = b.deplacerColis(m.uid, px, py, m.rot);
    else if (m.genre === 'meuble') ok = b.deplacerMeuble(m.uid, px, py, m.rot);
    else if (m.genre === 'meuble_neuf') ok = b.poserMeuble(m.type, px, py, m.rot);
    else {
      const r = v.creerColis(m.id, { x: px, y: py, rot: m.rot });
      ok = r.ok;
      if (!ok) this.message = r.raison ?? '';
    }
    if (ok) {
      this.son('dropLeather', 0.4);
      this.message = '';
      // On garde en main la même matière tant qu'il en reste (pour en ranger plusieurs d'affilée).
      if (m.genre === 'neuf' && j.a(m.id) > 0) this.main = { ...m };
      else this.main = null;
      j.changer();
    } else {
      if (!this.message) this.message = 'Ça ne rentre pas là.';
      this.son('boo_1', 0.25);
      this.rendre();
    }
    return ok;
  }

  private caseSous(e: PointerEvent): { x: number; y: number } | null {
    const el = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('[data-action="v-case"]') as HTMLElement | null;
    if (!el) return null;
    const [x, y] = (el.dataset.id ?? '').split(',').map(Number);
    return { x, y };
  }

  private surAppui(e: PointerEvent) {
    if (this.panneau() !== 'boutique' || this.onglet !== 'reserve' || e.button !== 0) return;
    const c = this.caseSous(e);
    if (!c) return;
    const avait = !!this.main;
    const ok = this.toucherCase(c.x, c.y);
    this.appui = { ...c, t: performance.now(), pris: !avait && !!ok && !!this.main };
  }

  private surRelache(e: PointerEvent) {
    if (this.panneau() !== 'boutique' || this.onglet !== 'reserve' || e.button !== 0) return;
    const a = this.appui;
    if (!a || !a.pris || !this.main) return;
    const c = this.caseSous(e);
    // Glisser-déposer : relâché ailleurs que là où on l'a pris.
    if (c && (c.x !== a.x || c.y !== a.y)) { this.toucherCase(c.x, c.y); this.appui = { ...c, t: performance.now(), pris: false }; }
  }

  /** Survol d'une case avec quelque chose en main : on montre où ça tomberait. */
  private surSurvol(e: PointerEvent) {
    if (this.panneau() !== 'boutique' || this.onglet !== 'reserve' || !this.main) return;
    const c = this.caseSous(e);
    const racine = document.getElementById('panneau')!;
    racine.querySelectorAll('.cr.apercu').forEach((x) => x.classList.remove('apercu', 'ok', 'ko'));
    if (!c) return;
    const b = this.jeu.ville.boutique();
    const m = this.main;
    const cases = this.casesMain(m, c.x, c.y);
    const sauf = m.genre === 'colis' ? `c${m.uid}` : m.genre === 'meuble' ? `m${m.uid}` : undefined;
    const ok = b.peutPlacer(cases, sauf);
    for (const [x, y] of cases) racine.querySelector(`[data-action="v-case"][data-id="${x},${y}"]`)?.classList.add('apercu', ok ? 'ok' : 'ko');
  }

  private fermerPanneau() { document.querySelector<HTMLElement>('#panneau [data-action="fermer"]')?.click(); }
  private fermerEtConstruire(outil?: string) {
    this.fermerPanneau();
    this.jeu.bus.emit('ateliers:construire', outil);
  }
}

