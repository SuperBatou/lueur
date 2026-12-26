// Les activités des îles dans le jeu : l'habitant qui les propose, le départ, et le butin versé dans le vrai sac.
// Les scènes elles-mêmes sont dans src/activites/.
import '../activites/activites.css';
import type Phaser from 'phaser';
import { ACTIVITES, SCENES, type Activite } from '../activites/textes.ts';
import { memoire, page, retenir, type Caisse } from '../activites/page.ts';
import { asset } from '../assets.ts';
import { ctx } from '../contexte.ts';
import type { ActiviteId } from '../data/activites.ts';
import { GISEMENTS } from '../data/monde.ts';
import { PNJ, PNJS } from '../data/pnj.ts';
import { RESSOURCE } from '../data/ressources.ts';
import type { MetierId, RoyaumeId } from '../data/types.ts';
import { entrees } from '../entrees.ts';
import { urlIcone } from '../ui/icones.ts';
import type { Hote } from './royaumes.ts';

const jeu = () => ctx.jeu;
const activite = (id: ActiviteId) => ACTIVITES.find((a) => a.id === id)!;
/** « la grande descente » : pour l'invite devant l'habitant. */
export const nomActivite = (id: ActiviteId) => activite(id).nom.replace(/^L(?=[a’])/, 'l');
const hoteDe = (id: ActiviteId) => PNJS.find((p) => p.actif && p.activite === id);

// ─── Le vrai sac ──────────────────────────────────────────────────────
/** Les matières rares, et la matière simple que l'on reçoit tant qu'on ne sait pas encore les récolter à pied. */
const COUSINES: Record<string, string> = {
  petale_eternel: 'petale', gelee_royale: 'miel', ambre_ancien: 'feuille_ambre', soie_lune: 'soie', glace_eternelle: 'glace', resine_aurore: 'resine',
  corail: 'coquillage', piece_ancienne: 'coquillage', planche: 'bois_flotte', fer_meteorique: 'metal_stellaire', metal_stellaire: 'quartz_stellaire', poussiere_nebuleuse: 'spore_lumineuse',
};
const gisementsDe = (id: string) => GISEMENTS.filter((g) => [...g.butin, ...(g.rares ?? [])].some((b) => b.ressource === id));
const debloquee = (id: string) => !!jeu().etat.decouvert[id] || gisementsDe(id).some((g) => (!g.etendu || jeu().etendu()) && !jeu().outilManquant(g));
const don = (id: string): string => (!COUSINES[id] || debloquee(id) ? id : don(COUSINES[id]));

/** Tant que le joueur ne connaît pas Port-Fanal, les sous gagnés en mer restent dans une bourse à part. */
const villeConnue = () => jeu().etat.royaumesVisites.includes('ville');
const ROYAUME_DE: Record<ActiviteId, RoyaumeId> = { luge: 'givre', troupe: 'cerisiers', enquete: 'brumes', barque: 'rivage', astres: 'astral' };

const caisse: Caisse = {
  a: (id) => (id === 'sou' && !villeConnue() ? jeu().etat.activites.bourse : jeu().a(id)),
  retirer: (id, n) => { if (id === 'sou' && !villeConnue()) jeu().etat.activites.bourse -= n; else jeu().retirer(id, n); },
  verser: (butin, a) => {
    const j = jeu(), xp: Partial<Record<MetierId, number>> = {};
    let total = 0;
    for (const [id, n] of Object.entries(butin)) {
      if (n <= 0) continue;
      if (id === 'sou') { if (villeConnue()) j.ajouter('sou', n); else j.etat.activites.bourse += n; continue; }
      j.ajouter(id, n, 'recolte');
      total += n;
      const metier = gisementsDe(id)[0]?.metier ?? (a.id === 'barque' ? 'peche' : 'arcanes');
      xp[metier] = (xp[metier] ?? 0) + n;
    }
    for (const [m, n] of Object.entries(xp)) j.gagnerXp(m as MetierId, n);
    if (total) j.ajouterHarmonie(ROYAUME_DE[a.id], Math.min(6, total * 0.1));
  },
  retenir: () => {
    const { records, troupe, niveaux, couleurs, vues } = memoire;
    Object.assign(jeu().etat.activites, { records, troupe, niveaux, couleurs, vues });
    jeu().sauvegarder();
  },
  don,
  connu: (id) => jeu().etat.pnjRencontres.includes(id),
  apres: (a) => { const p = hoteDe(a.id); return p ? blocQuete(p.id) : ''; },
};

/** Relit la sauvegarde : elle a pu être remplacée (import, nouvelle partie) depuis la dernière sortie. */
function relire() {
  const e = jeu().etat.activites;
  if (villeConnue() && e.bourse > 0) { jeu().ajouter('sou', e.bourse); e.bourse = 0; }
  Object.assign(memoire, { records: e.records, troupe: e.troupe, niveaux: e.niveaux, couleurs: e.couleurs, vues: e.vues });
}

// ─── Départ et retour ─────────────────────────────────────────────────
/** À appeler une fois au lancement du jeu. */
export function brancherActivites(game: Phaser.Game) {
  page.caisse = caisse;
  for (const [id, classe] of [['e-hud', 'cache'], ['e-annonce', ''], ['e-ecran', 'cache']]) {
    const e = document.createElement('div');
    e.id = id; e.className = classe;
    document.getElementById('fondu')!.before(e);
  }
  page.arreter = () => { void revenir(game); };
  // Dans la fenêtre d'un habitant, E valide et Échap referme, comme dans ses dialogues.
  window.addEventListener('keydown', (e) => {
    const ferme = page.ouvert ? document.querySelector<HTMLElement>('#e-ecran [data-echap]') : null;
    if (!ferme) return;
    const valide = e.key.toLowerCase() === 'e';
    if (e.key !== 'Escape' && !valide) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    const ici = document.activeElement as HTMLElement | null;
    if (!valide) ferme.click(); else if (ici?.closest('#e-ecran')) ici.click();
  }, true);
}

async function partir(h: Hote, id: ActiviteId) {
  if (h.occupe()) return;
  h.setOccupe(true);
  const j = h.joueur(), scene = h.scene.scene;
  jeu().memoriserPosition(j.x, j.y);
  ctx.son('cloth1', 0.7);
  await ctx.ui.fondu();
  document.body.classList.add('en-activite');
  scene.get(SCENES[id]).events.once('create', () => ctx.ui.apparition());
  scene.start(SCENES[id]);
}

async function revenir(game: Phaser.Game) {
  await ctx.ui.fondu();
  for (const id of ['e-hud', 'e-annonce']) { const e = document.getElementById(id)!; e.innerHTML = ''; e.className = id === 'e-hud' ? 'cache' : ''; }
  document.body.classList.remove('en-activite');
  const s = Object.values(SCENES).find((c) => game.scene.isActive(c) || game.scene.isPaused(c));
  if (s) game.scene.getScene(s).scene.start('Monde', { depuis: null });
}

// ─── Chez l'habitant ──────────────────────────────────────────────────
function portrait(id: string) {
  const v = PNJ[id].visuel!, [tx, ty, taille] = v.tete ?? [0, 0, Math.max(v.l, v.h)];
  const k = 64 / taille, cols = v.feuille[0] / v.l, f = v.repos[0];
  return `<span class="e-portrait" style="background: #f6e7c8 url('${asset(`assets/${v.chemin ?? `sprout/${v.cle}.png`}`)}') ${-((f % cols) * v.l + tx) * k}px ${-(Math.floor(f / cols) * v.h + ty) * k}px / ${v.feuille[0] * k}px ${v.feuille[1] * k}px no-repeat"></span>`;
}

/** La quête de récolte en cours chez cet habitant : l'objectif, une barre et ce qu'on y gagne. */
function blocQuete(pnj: string) {
  const q = jeu().queteActive(pnj);
  if (!q) return '';
  const p = jeu().progresSecondaire(q), fini = p.fait >= p.total;
  const gain = Object.entries(q.recompense).map(([id, n]) => `<span class="lot" title="${RESSOURCE[id].nom}"><img src="${urlIcone(id)}" alt="${RESSOURCE[id].nom}">${n}</span>`).join('');
  return `<div class="e-quete ${fini ? 'prete' : ''}"><b>${q.titre}</b><span>${fini ? `C’est fait ! Va voir ${PNJ[pnj].nom} pour ta récompense.` : q.rappel}</span>
    <i class="barre"><i style="width:${Math.round((p.fait / p.total) * 100)}%"></i></i><small>${p.fait} / ${p.total}</small><span class="gain">Récompense ${gain}</span></div>`;
}

/** Parler à l'habitant d'une activité : sa quête de récolte, et le départ. `accepter` : on lui en demande une autre. */
export function parlerActivite(h: Hote, pnj: string, accepter = false) {
  const p = PNJ[pnj], a = activite(p.activite!), j = jeu();
  relire();
  const bavarder = () => p.bavardages[Math.floor(Math.random() * p.bavardages.length)];
  const enCours = j.etatPnj(pnj) === 'en_cours';
  // Ses demandes de tous les jours ne se prennent que si on le veut.
  if (!accepter && !j.queteActive(pnj) && j.queteProposee(pnj)?.repetable) { ouvrirGuichet(h, pnj, a, bavarder()); return; }
  const r = j.parlerPnj(pnj);
  // Quête en cours : le rappel est déjà sous son nom, il a autre chose à raconter.
  ouvrirGuichet(h, pnj, a, enCours ? bavarder() : r.texte);
}

function ouvrirGuichet(h: Hote, pnj: string, a: Activite, texte: string) {
  const p = PNJ[pnj], j = jeu();
  j.bus.emit('son', 'bip_1');
  const encore = !j.queteActive(pnj) && !!j.queteProposee(pnj);
  const record = memoire.records[a.id];
  const retour = () => ouvrirGuichet(h, pnj, a, texte);
  const jouer = () => { if (!memoire.vues.includes(a.id)) { memoire.vues.push(a.id); retenir(); } void partir(h, a.id); };
  page.ecran(`<div class="e-boite e-guichet" style="--c:${a.couleur}">
    <header>${portrait(pnj)}<div><h2>${p.nom}</h2><small>${p.espece}</small></div></header>
    <p>${texte}</p>${blocQuete(pnj)}
    <p class="e-propose"><b>${a.nom}</b> ${a.pitch}${record ? ` <em>Ton record : ${record} ${a.unite}.</em>` : ''}</p>
    <p class="e-boutons">${encore ? '<button data-e="quete" data-premier class="fort">Une autre récolte ?</button>' : ''}<button data-e="partir" ${encore ? '' : 'data-premier class="fort"'}>${a.partir}</button>
    <button data-e="regles">Comment jouer</button><button data-e="non" data-echap>À bientôt</button></p></div>`, 'voile', {
    quete: () => parlerActivite(h, pnj, true),
    partir: () => { if (memoire.vues.includes(a.id)) { page.fermer(); jouer(); } else page.presenter(a, jouer, retour); },
    regles: () => page.presenter(a, jouer, retour),
    non: () => { page.fermer(); entrees.capturerTout(); },
  });
}
