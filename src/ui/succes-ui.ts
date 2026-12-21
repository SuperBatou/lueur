// Le panneau des succès et des défis (v1.7) : aperçu, défis, et une page par catégorie. Règles : src/jeu/succes.ts.
import {
  CATEGORIES_SUCCES, CONTRATS, GLOIRE_ETERNELLE, NB_PALIERS_SUCCES, RANGS_GLOIRE, RECOMPENSE_DEFI, RECOMPENSE_SEMAINE, SERIE, SERIES,
  nomRoyaume, recompenseContrat, recompensePalier, type CategorieSucces, type SerieSucces,
} from '../data/succes.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { fmt } from '../data/abysse.ts';
import { CHIFFRES, lundi } from '../jeu/succes.ts';
import type { Jeu } from '../jeu/jeu.ts';
import { urlIcone } from './icones.ts';

type Onglet = 'apercu' | 'defis' | CategorieSucces;
type Filtre = 'tous' | 'encours' | 'finis';

const echapper = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ic = (id: string, cls = '') => `<img class="ic ${cls}" src="${urlIcone(id)}" alt="">`;
const barre = (frac: number, cls = '') => `<div class="barre ${cls}"><div style="width:${Math.floor(Math.max(0, Math.min(1, frac)) * 100)}%"></div></div>`;
/** Nombres entiers jusqu'à dix millions, puis abrégés (les Échos montent très haut). */
const nb = (n: number) => (n < 10_000_000 ? Math.floor(n).toLocaleString('fr-FR') : fmt(n));

export class SuccesUI {
  onglet: Onglet = 'apercu';
  private filtre: Filtre = 'tous';

  constructor(private jeu: Jeu, private son: (cle: string, v?: number) => void, private redessiner: () => void, private toast: (texte: string, icone?: string) => void) {}

  /** Les clics du panneau. Renvoie true si l'action était pour lui. */
  clic(action: string, id: string): boolean {
    const s = this.jeu.succes;
    switch (action) {
      case 'onglet-succes': this.onglet = id as Onglet; this.son('bip_1', 0.3); this.redessiner(); return true;
      case 'filtre-succes': this.filtre = id as Filtre; this.son('bip_1', 0.3); this.redessiner(); return true;
      case 'succes-reclamer': if (s.reclamer(id)) this.son('handleCoins', 0.6); return true;
      case 'defi-reclamer': if (s.reclamerDefi(id)) this.son('handleCoins', 0.6); return true;
      case 'coffre-semaine': if (s.reclamerCoffre()) this.son('flute_1', 0.6); return true;
      case 'contrat-reclamer': if (s.reclamerContrat(id)) this.son('handleCoins', 0.6); return true;
      case 'succes-epingler': { const r = s.epingler(id); if (r.message) this.toast(r.message, 'gloire'); else this.son('bip_1', 0.3); return true; }
      case 'succes-tout': {
        const r = s.toutReclamer();
        if (!r.n) return true;
        this.son('handleCoins', 0.8);
        const liste = Object.entries(r.objets).map(([k, n]) => `${nb(n)} ${RESSOURCE[k].nom.toLowerCase()}`).join(', ');
        this.toast(`${r.n} récompense${r.n > 1 ? 's' : ''} : ${liste}, et ${nb(r.gloire)} de Gloire.`, 'gloire');
        return true;
      }
    }
    return false;
  }

  /** La carte du HUD : les succès suivis, avec leur jauge. */
  hud(): string {
    const s = this.jeu.succes;
    const lignes = s.etat.epingles.map((id) => SERIE[id]).filter(Boolean).map((serie) => {
      const g = s.jauge(serie);
      if (g.fini) return `<div class="suivi">${ic(serie.icone)}<span>${echapper(serie.nom)}</span><b>terminé</b></div>`;
      return `<div class="suivi ${s.peutReclamer(serie.id) ? 'pret' : ''}">${ic(serie.icone)}<span>${echapper(serie.nom)}</span><b>${nb(Math.min(g.valeur, g.cible))} / ${nb(g.cible)}</b>${barre(g.valeur / g.cible, 'or')}</div>`;
    }).join('');
    return lignes ? `<div class="carte-hud succes-hud"><h4>${ic('gloire')} Succès suivis</h4>${lignes}</div>` : '';
  }

  private recompense(r: { objets: Record<string, number>; gloire: number }) {
    return `<span class="gains">${Object.entries(r.objets).map(([id, n]) => `<span title="${echapper(RESSOURCE[id].nom)}">${ic(id)}${nb(n)}</span>`).join('')}<span title="Points de Gloire">${ic('gloire')}${r.gloire}</span></span>`;
  }

  private carte(serie: SerieSucces): string {
    const s = this.jeu.succes;
    if (!s.visible(serie)) return `<div class="succes cache-succes">${ic(serie.icone, 'ombre')}<div class="corps"><b>???</b><small>À découvrir : ${echapper(nomRoyaume(serie.royaume!))}</small></div></div>`;
    const g = s.jauge(serie);
    const pret = s.peutReclamer(serie.id);
    const epingle = s.etat.epingles.includes(serie.id);
    const reclames = s.reclame(serie.id), atteints = s.atteint(serie.id);
    const medailles = serie.paliers.length > 1
      ? `<span class="medailles">${serie.paliers.map((p, k) => `<i class="${k < reclames ? 'fait' : k < atteints ? 'pret' : ''}" title="${CHIFFRES[k + 1]} : ${nb(p)}"></i>`).join('')}</span>` : '';
    const unite = serie.unite ? ` ${serie.unite}` : '';
    const jauge = g.fini
      ? `<div class="jauge-succes">${barre(1, 'or')}<b>${nb(g.valeur)}${unite}</b></div>`
      : `<div class="jauge-succes">${barre(g.valeur / g.cible, pret ? 'or' : 'vert')}<b>${nb(g.valeur)} / ${nb(g.cible)}${unite}</b></div>`;
    const bas = g.fini ? '<span class="fini">✓ Terminé</span>'
      : `${this.recompense(recompensePalier(serie, g.palier))}${pret ? `<button class="reclamer" data-action="succes-reclamer" data-id="${serie.id}">Réclamer</button>`
        : `<button class="${epingle ? 'actif' : ''}" data-action="succes-epingler" data-id="${serie.id}" title="${epingle ? 'Retirer de l’écran de jeu' : 'Garder la jauge à l’écran pendant que tu joues'}">${epingle ? 'Suivi ✓' : 'Suivre'}</button>`}`;
    return `<div class="succes ${pret ? 'pret' : ''} ${g.fini ? 'fini' : ''}">${ic(serie.icone)}<div class="corps">
      <div class="titre"><b>${echapper(serie.nom)}${serie.paliers.length > 1 && !g.fini ? ` ${CHIFFRES[g.palier]}` : ''}</b>${medailles}</div>
      <small>${echapper(serie.desc)}</small>${jauge}<div class="bas">${bas}</div></div></div>`;
  }

  private avance(serie: SerieSucces) { const g = this.jeu.succes.jauge(serie); return g.fini ? -1 : Math.min(1, g.valeur / g.cible); }

  private liste(series: SerieSucces[]) {
    const s = this.jeu.succes;
    const ordre = (k: SerieSucces) => (s.peutReclamer(k.id) ? 0 : !s.visible(k) ? 3 : s.jauge(k).fini ? 2 : 1);
    return series.map((k, i) => ({ k, i, o: ordre(k) })).sort((a, b) => a.o - b.o || a.i - b.i).map((x) => this.carte(x.k)).join('');
  }

  private comptePaliers(series: SerieSucces[]) {
    const s = this.jeu.succes;
    return { faits: series.reduce((n, k) => n + s.reclame(k.id), 0), total: series.reduce((n, k) => n + k.paliers.length, 0), prets: series.reduce((n, k) => n + s.atteint(k.id) - s.reclame(k.id), 0) };
  }

  rendre(): string {
    const s = this.jeu.succes;
    const prets = s.aReclamer();
    const pretsDefis = prets - this.comptePaliers(SERIES).prets;
    const pastille = (n: number) => (n ? ` <small class="pastille">${n}</small>` : '');
    const onglet = (id: Onglet, nom: string, icone: string, n: number) =>
      `<button data-action="onglet-succes" data-id="${id}" class="${this.onglet === id ? 'actif' : ''}">${ic(icone)} ${nom}${pastille(n)}</button>`;
    const onglets = onglet('apercu', 'Gloire', 'gloire', 0) + onglet('defis', 'Défis', 'serie', pretsDefis)
      + CATEGORIES_SUCCES.map((c) => onglet(c.id, c.nom, c.icone, this.comptePaliers(SERIES.filter((k) => k.categorie === c.id)).prets)).join('');
    const corps = this.onglet === 'apercu' ? this.apercu() : this.onglet === 'defis' ? this.defis() : this.categorie(this.onglet);
    return `<h2>${ic('gloire')} Succès et défis ${prets ? `<button class="tout" data-action="succes-tout">Tout réclamer (${prets})</button>` : ''}</h2>
      <div class="onglets defilant onglets-succes">${onglets}</div><div class="contenu">${corps}</div>`;
  }

  private categorie(id: CategorieSucces) {
    const c = CATEGORIES_SUCCES.find((k) => k.id === id)!;
    const series = SERIES.filter((k) => k.categorie === id);
    const n = this.comptePaliers(series);
    const s = this.jeu.succes;
    const vues = series.filter((k) => this.filtre === 'tous' || (this.filtre === 'finis') === s.jauge(k).fini);
    const filtres = ([['tous', 'Tous'], ['encours', 'En cours'], ['finis', 'Terminés']] as [Filtre, string][])
      .map(([f, nom]) => `<button data-action="filtre-succes" data-id="${f}" class="${this.filtre === f ? 'actif' : ''}">${nom}</button>`).join('');
    return `<div class="tete-succes"><div><p class="petit">${echapper(c.desc)}</p>${barre(n.faits / n.total, 'or')}<small>${n.faits} / ${n.total} paliers réclamés</small></div><div class="filtres">${filtres}</div></div>
      <div class="liste-succes">${this.liste(vues) || '<p class="vide">Rien ici pour l’instant.</p>'}</div>`;
  }

  private apercu() {
    const s = this.jeu.succes;
    const n = this.comptePaliers(SERIES);
    const r = s.rang(), g = s.etat.gloire;
    const suivant = RANGS_GLOIRE[r];
    const bas = r ? RANGS_GLOIRE[r - 1].seuil : 0;
    const eternelle = s.gloireEternelle();
    const frac = suivant ? (g - bas) / (suivant.seuil - bas) : ((g - bas) % GLOIRE_ETERNELLE) / GLOIRE_ETERNELLE;
    const prochain = suivant ? `Prochain rang : <b>${suivant.nom}</b> à ${nb(suivant.seuil)} — ${suivant.texte}${suivant.trophee ? `, et ${ic(suivant.trophee)} ${RESSOURCE[suivant.trophee].nom.toLowerCase()} à poser` : ''}`
      : `Gloire éternelle : +${eternelle} % d’expérience, et +1 % de plus tous les ${nb(GLOIRE_ETERNELLE)} points, sans fin`;
    const proches = SERIES.filter((k) => s.visible(k) && !s.peutReclamer(k.id) && this.avance(k) > 0).sort((a, b) => this.avance(b) - this.avance(a)).slice(0, 6);
    const prets = SERIES.filter((k) => s.peutReclamer(k.id)).slice(0, 8);
    const rangs = RANGS_GLOIRE.map((x, k) => `<div class="rang ${k < r ? 'fait' : k === r ? 'encours' : ''}">${ic(x.trophee ?? 'gloire', k < r ? '' : 'ombre')}<div><b>${x.nom}</b> <small>${nb(x.seuil)}</small><br><small>${x.texte}${x.trophee ? ` · ${RESSOURCE[x.trophee].nom}` : ''}</small></div></div>`).join('');
    return `<section class="gloire"><div class="ecusson">${ic('gloire')}</div><div><h3>${r ? RANGS_GLOIRE[r - 1].nom : 'Encore sans rang'} <small>rang ${r} / ${RANGS_GLOIRE.length}</small></h3>
      <div class="jauge-succes">${barre(frac, 'or')}<b>${nb(g)}${suivant ? ` / ${nb(suivant.seuil)}` : ''}</b></div><p class="petit">${prochain}</p>
      <p class="petit">${nb(n.faits)} / ${nb(NB_PALIERS_SUCCES)} paliers réclamés. Chaque récompense donne aussi des points de Gloire ; chaque rang donne un bonus pour toujours.</p></div></section>
      ${prets.length ? `<h3>À réclamer</h3><div class="liste-succes">${prets.map((k) => this.carte(k)).join('')}</div>` : ''}
      ${proches.length ? `<h3>Presque</h3><div class="liste-succes">${proches.map((k) => this.carte(k)).join('')}</div>` : ''}
      <h3>Rangs de Gloire</h3><div class="rangs">${rangs}</div>`;
  }

  private defis() {
    const s = this.jeu.succes;
    const w = s.etat.semaine;
    const fin = new Date(`${lundi()}T00:00:00`);
    fin.setDate(fin.getDate() + 7);
    const heures = Math.max(1, Math.ceil((fin.getTime() - Date.now()) / 3_600_000));
    const reste = heures >= 48 ? `${Math.floor(heures / 24)} jours` : `${heures} h`;
    const semaine = w.defis.map((d) => {
      const { modele, fait } = s.progresDefi(d);
      if (!modele) return '';
      const pret = !d.reclame && fait >= d.cible;
      return `<div class="succes ${pret ? 'pret' : ''} ${d.reclame ? 'fini' : ''}">${ic(modele.icone)}<div class="corps"><div class="titre"><b>${echapper(modele.nom)}</b></div><small>${echapper(modele.desc)}</small>
        <div class="jauge-succes">${barre(d.reclame ? 1 : fait / d.cible, pret || d.reclame ? 'or' : 'bleu')}<b>${nb(d.reclame ? d.cible : fait)} / ${nb(d.cible)}</b></div>
        <div class="bas">${d.reclame ? '<span class="fini">✓ Relevé</span>' : `${this.recompense(RECOMPENSE_DEFI)}${pret ? `<button class="reclamer" data-action="defi-reclamer" data-id="${d.id}">Réclamer</button>` : ''}`}</div></div></div>`;
    }).join('');
    const releves = w.defis.filter((d) => d.reclame).length;
    const coffre = `<div class="succes large ${s.coffrePret() ? 'pret' : ''} ${w.coffre ? 'fini' : ''}">${ic('coffret_englouti')}<div class="corps"><div class="titre"><b>Le grand coffre de la semaine</b></div>
      <small>Relève tous les défis avant lundi.</small><div class="jauge-succes">${barre(releves / Math.max(1, w.defis.length), 'or')}<b>${releves} / ${w.defis.length}</b></div>
      <div class="bas">${w.coffre ? '<span class="fini">✓ Ouvert</span>' : `${this.recompense(RECOMPENSE_SEMAINE)}${s.coffrePret() ? '<button class="reclamer" data-action="coffre-semaine">Ouvrir</button>' : ''}`}</div></div></div>`;
    const contrats = CONTRATS.map((c) => {
      const p = s.progresContrat(c.id);
      if (!p) return `<div class="succes cache-succes">${ic(c.icone, 'ombre')}<div class="corps"><b>???</b><small>${{ songes: 'S’ouvre avec ta première Pierre des songes', ateliers: 'S’ouvre avec les Ateliers de Port-Fanal', boutique: 'S’ouvre avec la Boutique de Port-Fanal', peche: 'S’ouvre avec l’étang et une canne à pêche', cerisiers: 'S’ouvre au Bois des Cerisiers', courrier: '', mines: '' }[c.si!] ?? ''}</small></div></div>`;
      const pret = p.fait >= p.cible;
      return `<div class="succes ${pret ? 'pret' : ''}">${ic(c.icone)}<div class="corps"><div class="titre"><b>${echapper(c.nom)}</b><span class="rang-contrat">rang ${p.rang + 1}</span></div><small>${echapper(c.desc)}</small>
        <div class="jauge-succes">${barre(p.fait / p.cible, pret ? 'or' : 'rose')}<b>${nb(p.fait)} / ${nb(p.cible)}</b></div>
        <div class="bas">${this.recompense(recompenseContrat(c, p.rang))}${pret ? `<button class="reclamer" data-action="contrat-reclamer" data-id="${c.id}">Réclamer</button>` : ''}</div></div></div>`;
    }).join('');
    return `<h3>Défis de la semaine <small>encore ${reste}</small></h3>
      <p class="petit">Cinq défis tirés chaque lundi. Seul ce que tu fais dans la semaine compte.</p><div class="liste-succes">${semaine}${coffre}</div>
      <h3>Défis sans fin</h3><p class="petit">Chaque rang en ouvre un autre, 30 % plus grand et mieux payé. Ce que tu fais en trop est gardé, et tous les cinq rangs cachent un petit trésor.</p>
      <div class="liste-succes">${contrats}</div>`;
  }
}
