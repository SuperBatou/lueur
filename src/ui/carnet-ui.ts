// Le carnet d'artisan (v1.9) : une grille rangée par usage, une fiche qui fabrique aussi les étapes intermédiaires,
// et « Ma liste », qui additionne tout ce qu'il reste à récolter. Calculs : src/jeu/fabrication.ts.
import { CHANTIER, CHANTIERS } from '../data/chantiers.ts';
import { ROYAUME } from '../data/monde.ts';
import { QUETE_SECONDAIRE } from '../data/pnj.ts';
import { METIERS } from '../data/quetes.ts';
import { RECETTE, RECETTES, STATIONS } from '../data/recettes.ts';
import { RESSOURCE } from '../data/ressources.ts';
import type { Categorie, QuetePrincipale, Recette } from '../data/types.ts';
import { combienDeFois, executer, lieuxDe, planBesoins, planRecette, preparer, recettesDe, type Plan } from '../jeu/fabrication.ts';
import type { Jeu } from '../jeu/jeu.ts';
import { entrees } from '../entrees.ts';
import { urlIcone } from './icones.ts';
import { indexObjets } from './provenance.ts';
import { geste, glyphe } from './touches.ts';

const echapper = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ic = (id: string, cls = '') => `<img class="ic ${cls}" src="${urlIcone(id)}" alt="">`;
const s = (n: number) => (n > 1 ? 's' : '');
/** Pour chercher sans se soucier des accents ni des majuscules. */
export const sansAccents = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

type Famille = 'materiaux' | 'outils' | 'meubles' | 'songes' | 'runes' | 'machines';
type Onglet = 'liste' | 'tout' | Famille;
type Filtre = 'tous' | 'prets' | 'jamais';
type Etat = 'pret' | 'manque' | 'niveau' | 'fait' | 'cache';

const FAMILLES: { id: Famille; nom: string; categories: Categorie[] }[] = [
  { id: 'materiaux', nom: 'Matériaux', categories: ['raffine', 'composant', 'mineral'] },
  { id: 'outils', nom: 'Outils et clés', categories: ['outil', 'equipement', 'cle', 'tisane'] },
  { id: 'meubles', nom: 'Meubles', categories: ['meuble'] },
  { id: 'songes', nom: 'Tenue des Songes', categories: ['arcane'] },
  { id: 'runes', nom: 'Runes', categories: ['rune'] },
  { id: 'machines', nom: 'Ateliers', categories: ['machine'] },
];
const familleDe = (id: string) => FAMILLES.find((f) => f.categories.includes(RESSOURCE[id].categorie))?.id ?? 'materiaux';

const SECTIONS: { etat: Etat; nom: string }[] = [
  { etat: 'pret', nom: 'Prêt à fabriquer' },
  { etat: 'manque', nom: 'Il manque des matières' },
  { etat: 'niveau', nom: 'Il faut progresser dans le métier' },
  { etat: 'fait', nom: 'Déjà à toi' },
  { etat: 'cache', nom: 'À découvrir' },
];

/** Un produit et ses recettes : le charbon a quatre recettes, mais une seule case dans le carnet. */
const PRODUITS = [...new Set(RECETTES.map((r) => r.produit))];

interface Projet { cle: string; icone: string; titre: string; sous: string; cout: Record<string, number>; recette?: Recette; fois?: number; chantier?: string; plan: Plan }

export interface HoteCarnet {
  redessiner(): void;
  toast(texte: string, icone?: string): void;
  ouvrir(): void;
}

/** Recettes et chantiers dans « Ma liste », au plus. */
const LISTE_MAX = 8;

export class CarnetUI {
  private onglet: Onglet = 'tout';
  private filtre: Filtre = 'tous';
  private recherche = '';
  /** L'objet dont la fiche est ouverte (fabriqué ou brut), et les fiches d'où l'on vient. */
  private choix: string | null = null;
  private retours: string[] = [];
  private fois = 1;
  /** La façon de faire choisie, pour les objets qui ont plusieurs recettes. */
  private facon: Record<string, string> = {};

  constructor(private jeu: Jeu, private son: (cle: string, v?: number) => void, private hote: HoteCarnet) {}

  // ─── Ce qu'on sait d'une recette ────────────────────────────────────
  /** On n'écrit le nom que de ce que la partie a déjà montré. */
  connu(id: string) { return !!this.jeu.etat.decouvert[id] || recettesDe(id).some((r) => this.jeu.recetteConnue(r)); }
  private nom(id: string) { return this.connu(id) ? RESSOURCE[id].nom : '???'; }
  private icone(id: string, cls = '') { return ic(id, `${cls} ${this.connu(id) ? '' : 'ombre'}`); }
  /** La recette à montrer pour un objet : celle qu'on a choisie, sinon la première qui passe, sinon la première connue. */
  recette(produit: string): Recette | null {
    const toutes = recettesDe(produit);
    const choisie = toutes.find((r) => r.id === this.facon[produit]);
    if (choisie || toutes.length < 2) return choisie ?? toutes[0] ?? null;
    return toutes.find((r) => combienDeFois(this.jeu, r, 1)) ?? toutes.find((r) => this.jeu.recetteConnue(r)) ?? toutes[0];
  }
  private fabriques(produit: string) { return recettesDe(produit).reduce((n, r) => n + (this.jeu.etat.stats.fabriques[r.id] ?? 0), 0); }
  private dejaFait(produit: string) { return this.fabriques(produit) > 0 || this.jeu.a(produit) > 0; }

  private etat(r: Recette): { etat: Etat; texte: string; n: number } {
    const j = this.jeu;
    const e = j.etatRecette(r, true);
    if (!this.connu(r.produit)) return { etat: 'cache', texte: '', n: 0 };
    if (e.deja) return { etat: 'fait', texte: e.raison!, n: 0 };
    if (!j.recetteConnue(r)) return { etat: 'cache', texte: e.raison ?? '', n: 0 };
    if (!e.ok) return { etat: 'niveau', texte: e.raison!, n: 0 };
    const n = combienDeFois(j, r);
    if (n) return { etat: 'pret', texte: j.objetUnique(r.produit) ? 'prêt' : `prêt ×${n * r.quantite}`, n };
    const m = Object.keys(planRecette(j, r).manques);
    return { etat: 'manque', texte: m.length === 1 ? (this.connu(m[0]) ? `manque ${this.nom(m[0]).toLowerCase()}` : 'matière inconnue') : `manque ${m.length} matières`, n: 0 };
  }

  // ─── Ouvrir une fiche ───────────────────────────────────────────────
  /** Va à la fiche d'un objet, depuis n'importe quel panneau. `id` : une recette ou un objet. */
  aller(id: string) {
    const r = RECETTE[id];
    const produit = r?.produit ?? id;
    if (r && recettesDe(produit).length > 1) this.facon[produit] = r.id;
    this.retours = [];
    this.recherche = '';
    this.filtre = 'tous';
    if (this.onglet !== 'tout' && recettesDe(produit).length) this.onglet = familleDe(produit);
    this.montrer(produit);
    this.hote.ouvrir();
    requestAnimationFrame(() => document.querySelector('.tuile-r.choisie')?.scrollIntoView({ block: 'center' }));
  }
  /** Ouvre le carnet à une page (l'établi d'outilleur : les outils). */
  allerPage(onglet: Onglet) {
    this.onglet = onglet; this.filtre = 'tous'; this.recherche = ''; this.choix = null; this.retours = [];
    this.hote.ouvrir();
  }
  private montrer(id: string) { this.choix = id; this.fois = 1; }

  // ─── Fabriquer ──────────────────────────────────────────────────────
  /** Fabrique une recette `fois` fois, étapes intermédiaires comprises. */
  fabriquer(id: string, fois: number) {
    const j = this.jeu, r = RECETTE[id];
    const possible = Math.min(fois, combienDeFois(j, r));
    if (!possible) return;
    const plan = planRecette(j, r, possible);
    const avant = j.a(r.produit);
    executer(j, plan);
    const total = j.a(r.produit), recus = total - avant;
    const etapes = plan.etapes.filter((e) => e.recette !== r);
    const route = etapes.map((e) => `${e.fois * e.recette.quantite} ${RESSOURCE[e.recette.produit].nom.toLowerCase()}`).join(', ');
    this.hote.toast(`Fabriqué : ${RESSOURCE[r.produit].nom}${j.objetUnique(r.produit) ? '' : ` ×${recus} (tu en as ${total})`}${route ? `. En route : ${route}` : ''}`, r.produit);
    this.rayer(r, recus);
    this.hote.redessiner();
  }

  // ─── Ma liste ───────────────────────────────────────────────────────
  suivie(id: string) { return this.jeu.etat.recettesEpinglees.includes(id); }

  basculerRecette(id: string, n = 1) {
    const e = this.jeu.etat;
    if (this.suivie(id)) this.oter(id);
    else {
      if (!this.placeLibre()) return;
      e.recettesEpinglees.push(id);
      if (n > 1) e.quantitesEpinglees[id] = n;
      this.hote.toast(`Ajouté à ta liste : ${RESSOURCE[RECETTE[id].produit].nom}.`, RECETTE[id].produit);
    }
    this.jeu.sauvegarder();
    this.hote.redessiner();
  }
  basculerChantier(id: string) {
    const l = this.jeu.etat.chantiersSuivis;
    const i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1);
    else {
      if (!this.placeLibre()) return;
      l.push(id);
      this.hote.toast(`Ajouté à ta liste : ${CHANTIER[id].nom}.`, 'chantier');
    }
    this.jeu.sauvegarder();
    this.hote.redessiner();
  }
  private placeLibre() {
    const e = this.jeu.etat;
    if (e.recettesEpinglees.length + e.chantiersSuivis.length < LISTE_MAX) return true;
    this.hote.toast(`Ta liste est pleine (${LISTE_MAX} au plus) : retire d’abord quelque chose.`, 'carnet');
    return false;
  }
  private oter(id: string) {
    const e = this.jeu.etat;
    e.recettesEpinglees = e.recettesEpinglees.filter((x) => x !== id);
    delete e.quantitesEpinglees[id];
  }
  /** Fabriqué : la liste compte ce qui est fait, et raye la ligne quand il y en a assez. */
  private rayer(r: Recette, recus: number) {
    const e = this.jeu.etat;
    if (!this.suivie(r.id)) return;
    const reste = (e.quantitesEpinglees[r.id] ?? 1) - recus;
    if (reste > 0) e.quantitesEpinglees[r.id] = reste;
    else { this.oter(r.id); this.hote.toast(`Rayé de ta liste : ${RESSOURCE[r.produit].nom}.`, 'carnet'); }
    this.jeu.sauvegarder();
  }

  /** Ce qu'il reste à déposer pour finir l'étape en cours d'un chantier ouvert. */
  private coutChantier(id: string): Record<string, number> | null {
    const j = this.jeu;
    if (!CHANTIER[id] || !j.chantierAccessible(CHANTIER[id]) || !j.etapeOuverte(id)) return null;
    const depot = j.chantier(id).depot;
    return Object.fromEntries(Object.entries(j.etapeCourante(id)!.cout).map(([x, n]) => [x, n - (depot[x] ?? 0)] as const).filter(([, n]) => n > 0));
  }
  private projetChantier(id: string): Projet | null {
    const cout = this.coutChantier(id);
    if (!cout) return null;
    return { cle: `chantier:${id}`, icone: 'chantier', titre: CHANTIER[id].nom, sous: this.jeu.etapeCourante(id)!.nom, cout, chantier: id, plan: planBesoins(this.jeu, cout) };
  }
  private projetRecette(id: string): Projet | null {
    const j = this.jeu, r = RECETTE[id];
    if (!r || j.etatRecette(r).deja) return null;
    const voulu = j.etat.quantitesEpinglees[id] ?? 1;
    const fois = Math.ceil(voulu / r.quantite);
    const plan = planRecette(j, r, fois);
    const bloque = j.etatRecette(r, true);
    if (!bloque.ok) plan.ok = false;
    return { cle: id, icone: r.produit, titre: RESSOURCE[r.produit].nom, sous: bloque.ok ? '' : bloque.raison ?? '', recette: r, fois, plan,
      cout: Object.fromEntries(Object.entries(r.entrees).map(([x, n]) => [x, n * fois])) };
  }
  /** Les objets que demande une étape de l'histoire, s'il y en a. */
  private projetHistoire(q: QuetePrincipale | null, cle: string): Projet | null {
    if (!q) return null;
    const j = this.jeu, c = q.condition;
    let cout: Record<string, number> | null = null;
    let recette: Recette | undefined, chantier: string | undefined;
    if (c.type === 'posseder') cout = Object.fromEntries(Object.entries(c.objets).filter(([id, n]) => j.aEu(id) < n && !j.portailDejaOuvert(id)));
    else if (c.type === 'chantier' && j.chantier(c.chantier).etape < c.etape) { cout = this.coutChantier(c.chantier); chantier = c.chantier; }
    else if (c.type === 'fabrique') { recette = RECETTE[c.recette]; }
    else if (c.type === 'meuble' && c.meuble) cout = { [c.meuble]: 1 };
    else if (c.type === 'secondaire' && j.etat.secondaires[c.quete]?.etat === 'active') {
      const o = QUETE_SECONDAIRE[c.quete].objectif;
      if (o.type === 'livrer') cout = o.objets;
    }
    if (recette && c.type === 'fabrique') {
      const fois = Math.max(1, c.n - (j.etat.stats.fabriques[c.recette] ?? 0));
      return { cle, icone: 'quete', titre: q.titre, sous: q.objectif, recette, fois, plan: planRecette(j, recette, fois), cout: Object.fromEntries(Object.entries(recette.entrees).map(([x, n]) => [x, n * fois])) };
    }
    if (!cout || !Object.keys(cout).length) return null;
    return { cle, icone: 'quete', titre: q.titre, sous: q.objectif, cout, chantier, plan: planBesoins(j, cout) };
  }
  private suivis(): Projet[] {
    const e = this.jeu.etat;
    return [...e.recettesEpinglees.map((id) => this.projetRecette(id)), ...e.chantiersSuivis.map((id) => this.projetChantier(id))].filter((p) => p !== null);
  }
  private projets(): Projet[] {
    const j = this.jeu, e = j.etat;
    const quetes = e.epinglees.map((id) => QUETE_SECONDAIRE[id]).filter((q) => q && e.secondaires[q.id]?.etat === 'active' && q.objectif.type === 'livrer' && !j.queteSecondaireFinie(q))
      .map((q): Projet => { const cout = q.objectif.type === 'livrer' ? q.objectif.objets : {}; return { cle: `quete:${q.id}`, icone: 'carnet', titre: q.titre, sous: q.rappel, cout, plan: planBesoins(j, cout) }; });
    const histoire = [this.projetHistoire(j.principale(), 'histoire'), j.filVilleOuvert() ? this.projetHistoire(j.queteVille(), 'ville') : null].filter((p) => p !== null);
    const suivis = this.suivis();
    // Un chantier de l'histoire qu'on suit aussi ne compte qu'une fois.
    return [...histoire.filter((h) => !h.chantier || !suivis.some((x) => x.chantier === h.chantier)), ...quetes, ...suivis];
  }

  /** Tout ce qu'il reste à trouver pour des projets : les matières partagées sont additionnées, le sac n'est compté qu'une fois. */
  private aTrouver(projets: Projet[]) {
    const m = planBesoins(this.jeu, ...projets.map((p) => p.cout));
    const ici = this.jeu.etat.royaume, ouverts = this.jeu.etat.royaumesOuverts;
    return Object.entries(m.manques).map(([id, n]) => {
      const lieux = lieuxDe(id);
      return { id, n, raison: m.raisons[id], ou: lieux.includes(ici) ? ici : lieux.find((x) => ouverts.includes(x)) ?? null };
    }).sort((a, b) => Number(b.ou === ici) - Number(a.ou === ici));
  }

  /** Combien d'éléments suivis sont prêts : la pastille du menu. */
  nbPrets() { return this.suivis().filter((p) => p.recette && p.plan.ok).length; }

  /** La carte du HUD : où en est la liste, et ce qu'il reste à récolter. */
  hud(): string {
    const suivis = this.suivis();
    if (!suivis.length) return '';
    const lignes = suivis.map((p) => `<li class="${p.plan.ok ? 'pret' : ''}">${ic(p.icone)}<span>${echapper(p.titre)}</span>${p.plan.ok ? `<b>${p.chantier ? 'à déposer' : 'prêt !'}</b>` : ''}</li>`).join('');
    const trouver = this.aTrouver(suivis);
    const ici = this.jeu.etat.royaume;
    const reste = trouver.slice(0, 6).map((x) => `<li class="${x.ou === ici ? '' : 'ailleurs'}">${this.icone(x.id)}<span>${echapper(this.nom(x.id))}</span><b>encore ${x.n}</b></li>`).join('');
    return `<div class="carte-hud liste-hud ${suivis.some((p) => p.plan.ok) ? 'pret' : ''}"><h4>${ic('carnet')} Ma liste</h4><ul>${lignes}</ul>
      ${reste ? `<h5>À récolter</h5><ul>${reste}</ul>${trouver.length > 6 ? `<small>et ${trouver.length - 6} autre${s(trouver.length - 6)}</small>` : ''}` : ''}</div>`;
  }

  // ─── Le panneau ─────────────────────────────────────────────────────
  rendre(): string {
    const j = this.jeu;
    const cherche = sansAccents(this.recherche.trim());
    const lignes = PRODUITS.map((id) => { const r = this.recette(id)!; return { id, r, famille: familleDe(id), ...this.etat(r) }; });
    // Les familles dont on ne connaît encore rien n'ont pas d'onglet.
    const familles = FAMILLES.filter((f) => lignes.some((l) => l.famille === f.id && l.etat !== 'cache'));
    if (this.onglet !== 'liste' && this.onglet !== 'tout' && !familles.some((f) => f.id === this.onglet)) this.onglet = 'tout';
    const projets = this.projets();
    const bouton = (id: Onglet, nom: string, n: number) => `<button data-action="onglet-carnet" data-id="${id}" class="${!cherche && this.onglet === id ? 'actif' : ''}">${nom}${n ? ` <small class="pastille">${n}</small>` : ''}</button>`;
    const prets = (f?: Famille) => lignes.filter((l) => l.etat === 'pret' && (!f || l.famille === f)).length;
    const onglets = bouton('liste', '★ Ma liste', projets.length) + bouton('tout', 'Tout', prets()) + familles.map((f) => bouton(f.id, f.nom, prets(f.id))).join('');

    const dansListe = this.onglet === 'liste' && !cherche;
    const vues = lignes.filter((l) => {
      if (cherche) {
        if (l.etat === 'cache') return false;
        return [l.id, ...Object.keys(l.r.entrees).filter((x) => this.connu(x))].some((x) => sansAccents(RESSOURCE[x].nom).includes(cherche));
      }
      return this.onglet === 'tout' || l.famille === this.onglet;
    });
    const filtrees = vues.filter((l) => this.filtre === 'tous' || (this.filtre === 'prets' ? l.etat === 'pret' : l.etat !== 'cache' && l.etat !== 'fait' && !this.dejaFait(l.id)));
    // En cherchant « lingot », les lingots passent avant tout ce qui en contient, et le premier ouvre sa fiche.
    if (cherche) {
      const nomme = (l: { id: string }) => sansAccents(RESSOURCE[l.id].nom).includes(cherche);
      filtrees.sort((a, b) => Number(nomme(b)) - Number(nomme(a)));
      if (!filtrees.some((l) => l.id === this.choix && nomme(l)) && filtrees[0] && !this.retours.length) this.montrer(filtrees[0].id);
    }
    if (!dansListe && (!this.choix || !RESSOURCE[this.choix])) this.choix = filtrees.find((l) => l.etat === 'pret')?.id ?? filtrees.find((l) => l.etat !== 'cache')?.id ?? null;

    const sections = SECTIONS.map(({ etat, nom }) => {
      const l = filtrees.filter((x) => x.etat === etat);
      if (!l.length) return '';
      if (etat === 'cache') return `<h3>${nom} <small>${l.length}</small></h3><p class="petit">${[...new Set(l.filter((x) => !j.etat.stations.includes(x.r.station)).map((x) => STATIONS[x.r.station].lieu))].slice(0, 3).map((x) => `Restaure ${echapper(x)}`).join(' · ') || 'Des pages de savoir t’attendent dans les Songes.'}</p>`;
      return `<h3>${nom} <small>${l.length}</small></h3><div class="grille-r">${l.map((x) => this.tuile(x.id, x.r, x.etat, x.texte)).join('')}</div>`;
    }).join('');
    const faits = vues.filter((l) => l.etat !== 'cache' && this.dejaFait(l.id)).length, connus = vues.filter((l) => l.etat !== 'cache').length;
    const filtres = ([['tous', 'Tout voir'], ['prets', 'Prêt maintenant'], ['jamais', '<i class="neuf"></i> Jamais fabriqué']] as const).map(([id, nom]) =>
      `<button data-action="carnet-filtre" data-id="${id}" class="${this.filtre === id ? 'actif' : ''}">${nom}</button>`).join('');
    const corps = dansListe ? this.pageListe(projets)
      : `<div class="filtres-r">${filtres}<small title="Recettes connues dont tu as déjà fabriqué ou trouvé l’objet">${faits} / ${connus} déjà obtenus</small></div>${sections || `<p class="vide">${cherche ? `Aucune recette connue ne contient « ${echapper(this.recherche.trim())} ».` : 'Rien ici pour l’instant.'}</p>`}`;
    return `<h2>${ic('carnet')} Carnet d’artisan <span class="recherche-carnet"><input type="search" data-action="recherche-carnet" placeholder="Chercher un objet, un ingrédient…" value="${echapper(this.recherche)}" autocomplete="off"></span></h2>
      <div class="onglets defilant">${onglets}</div>
      <div class="sac carnet"><div class="contenu">${corps}</div><aside class="fiche">${this.choix ? this.fiche(this.choix) : '<p class="vide">Choisis un objet pour voir sa recette.</p>'}</aside></div>`;
  }

  private tuile(id: string, r: Recette, etat: Etat, texte: string) {
    const a = this.jeu.a(id);
    const neuf = etat !== 'fait' && !this.dejaFait(id);
    return `<button class="tuile-r ${etat} ${this.choix === id ? 'choisie' : ''}" data-action="carnet-choisir" data-id="${id}" data-recette="${r.id}" title="${echapper(RESSOURCE[id].nom)}${neuf ? ' (jamais fabriqué)' : ''}">
      <span class="vignette">${ic(id)}${a && etat !== 'fait' ? `<b class="nb">${a}</b>` : ''}</span>
      <span class="texte"><b>${echapper(RESSOURCE[id].nom)}</b><small>${etat === 'fait' ? '✓ ' : ''}${echapper(texte)}</small></span>${neuf ? '<i class="neuf"></i>' : ''}${this.suivie(r.id) ? '<i class="etoile">★</i>' : ''}</button>`;
  }

  /** Un ingrédient : là, à fabriquer en route, ou à trouver. */
  private ligneIngredient(id: string, n: number) {
    const a = this.jeu.a(id);
    const plan = a >= n ? null : planBesoins(this.jeu, { [id]: n });
    const etat = !plan ? 'la' : plan.ok ? 'route' : 'manque';
    const mot = !plan ? '✓' : plan.ok ? 'fait en route' : recettesDe(id).some((r) => this.jeu.recetteConnue(r)) ? 'incomplet' : 'à trouver';
    const dedans = `${this.icone(id)}<span>${echapper(this.nom(id))}<small>${mot}</small></span><b>${Math.min(a, 9999)}/${n}</b>`;
    return this.connu(id) ? `<button class="ingr-r ${etat}" data-action="carnet-suivre-lien" data-id="${id}">${dedans}</button>` : `<div class="ingr-r ${etat}">${dedans}</div>`;
  }

  private ou(id: string) {
    if (!this.connu(id)) return 'pas encore découvert';
    const ouverts = this.jeu.etat.royaumesOuverts;
    const roy = lieuxDe(id).filter((x) => ouverts.includes(x)).map((x) => ROYAUME[x].nom);
    return roy.length ? roy.slice(0, 2).join(', ') : indexObjets().sources.get(id)?.find((x) => !x.startsWith('Fabriqué')) ?? '';
  }

  private fiche(id: string): string {
    const j = this.jeu, r = this.recette(id), res = RESSOURCE[id];
    const retour = this.retours.length ? `<button class="retour-r" data-action="carnet-retour">← ${echapper(this.nom(this.retours[this.retours.length - 1]))}</button>` : '';
    const poses = res.categorie === 'meuble' ? j.meublesPoses(id) : 0;
    const fab = this.fabriques(id);
    const tete = `${retour}<div class="fiche-tete">${this.icone(id, 'grande')}<div><h3>${echapper(this.nom(id))}</h3>
      <small>Tu en as <b>${j.a(id)}</b>${poses ? ` · ${poses} posé${s(poses)}` : ''}${r ? ` · ${fab ? `fabriqué ${fab} fois` : 'jamais fabriqué'}` : ''}</small></div></div>`;
    const sert = [...new Set(indexObjets().produits.get(id) ?? [])].filter((p) => this.connu(p));
    const usages = sert.length ? `<h4>Sert à fabriquer</h4><div class="mini-icones">${sert.map((p) => `<button data-action="carnet-suivre-lien" data-id="${p}" title="${echapper(RESSOURCE[p].nom)}">${ic(p)}</button>`).join('')}</div>` : '';
    const desc = `<p class="desc">${echapper(res.desc)}</p>`;
    if (!r || !this.connu(id) || !j.recetteConnue(r)) {
      const sources = (indexObjets().sources.get(id) ?? []).filter((x) => !x.startsWith('Fabriqué')).slice(0, 4);
      return `${tete}${desc}${r ? `<p class="petit alerte">${echapper(j.etatRecette(r, true).raison ?? '')}</p>` : ''}${sources.length ? `<h4>Où le trouver</h4><ul>${sources.map((x) => `<li>${echapper(x)}</li>`).join('')}</ul>` : ''}${usages}`;
    }

    const e = j.etatRecette(r, true);
    const unique = j.objetUnique(id);
    const max = combienDeFois(j, r);
    if (unique) this.fois = 1;
    const fois = this.fois;
    const plan = planRecette(j, r, fois);
    const facons = recettesDe(id).filter((x) => j.recetteConnue(x));
    const choixFacon = facons.length > 1 ? `<div class="facons">${facons.map((x) => `<button class="${x === r ? 'actif' : ''}" data-action="carnet-facon" data-id="${x.id}" title="${echapper(Object.entries(x.entrees).map(([k, n]) => `${n} ${this.nom(k)}`).join(', '))}">${Object.keys(x.entrees).map((k) => this.icone(k)).join('')}${combienDeFois(j, x, 1) ? '' : '<i>manque</i>'}</button>`).join('')}</div>` : '';
    const ingredients = e.deja ? '' : `<h4>Ingrédients${fois > 1 ? ` pour ${fois * r.quantite}` : ''}</h4>${choixFacon}${Object.entries(r.entrees).map(([x, n]) => this.ligneIngredient(x, n * fois)).join('')}`;
    const etapes = plan.etapes.filter((x) => x.recette !== r);
    const route = plan.ok && etapes.length ? `<p class="route-r">Le bouton fait d’abord : ${etapes.map((x) => `<span>${ic(x.recette.produit)}${x.fois * x.recette.quantite} ${echapper(RESSOURCE[x.recette.produit].nom.toLowerCase())}</span>`).join('')}</p>` : '';
    const manques = !e.deja && !plan.ok ? `<div class="manques-r"><h4>Il te manque</h4>${Object.entries(plan.manques).map(([x, n]) => `<div>${this.icone(x)}<span><b>${n}</b> ${echapper(this.nom(x))}<small>${echapper(plan.raisons[x] ?? this.ou(x))}</small></span></div>`).join('')}</div>` : '';
    const nombre = unique ? '' : `<div class="nombre-r"><button data-action="carnet-fois" data-id="${fois - 1}" ${fois > 1 ? '' : 'disabled'} title="Un de moins">−</button><b>${fois * r.quantite}</b><button data-action="carnet-fois" data-id="${fois + 1}" ${fois < 99 ? '' : 'disabled'} title="Un de plus">+</button>
      <button data-action="carnet-fois" data-id="5" class="${fois === 5 ? 'actif' : ''}">${5 * r.quantite}</button><button data-action="carnet-fois" data-id="${Math.max(1, max)}" ${max > 1 ? '' : 'disabled'}>Max ${max * r.quantite}</button></div>`;
    const agir = e.deja ? `<p class="petit fait-r">✓ ${echapper(e.raison ?? '')}</p>`
      : !e.ok ? `<p class="petit alerte">Il te faut : ${echapper(e.raison ?? '')}.</p>`
      : `${nombre}<button class="grand" data-action="fabriquer" data-id="${r.id}" data-n="${fois}" ${plan.ok ? '' : 'disabled'}>${plan.ok ? `Fabriquer${unique ? '' : ` ×${fois * r.quantite}`}` : 'Il manque des matières'}</button>`;
    const suivre = e.deja ? '' : `<button class="suivre-r ${this.suivie(r.id) ? 'actif' : ''}" data-action="carnet-suivre" data-id="${r.id}" data-n="${fois * r.quantite}">${this.suivie(r.id) ? '★ Dans ma liste (retirer)' : '☆ Ajouter à ma liste'}</button>`;
    return `${tete}<div class="agir-r">${agir}${suivre}</div>${route}${manques}${ingredients}${desc}<p class="petit">${echapper(STATIONS[r.station].nom)} · ${METIERS[r.metier].nom} niveau ${r.niveau}</p>${usages}`;
  }

  // ─── La page « Ma liste » ───────────────────────────────────────────
  private pageListe(projets: Projet[]) {
    const j = this.jeu;
    const trouver = this.aTrouver(projets);
    const groupes = new Map<string, typeof trouver>();
    for (const x of trouver) {
      const nom = x.ou ? ROYAUME[x.ou].nom + (x.ou === j.etat.royaume ? ' (tu y es)' : '') : 'Ailleurs';
      groupes.set(nom, [...(groupes.get(nom) ?? []), x]);
    }
    const recolte = [...groupes].map(([nom, l]) => `<div class="recolte-r"><h4>${echapper(nom)}</h4>${l.map((x) => {
      const dedans = `${this.icone(x.id)}<span>${echapper(this.nom(x.id))}${x.ou ? '' : `<small>${echapper(x.raison ?? this.ou(x.id))}</small>`}</span><b>encore ${x.n}</b>`;
      return this.connu(x.id) ? `<button data-action="carnet-suivre-lien" data-id="${x.id}">${dedans}</button>` : `<div>${dedans}</div>`;
    }).join('')}</div>`).join('');
    const cartes = projets.map((p) => this.carteProjet(p)).join('');
    const libres = CHANTIERS.filter((c) => !j.etat.chantiersSuivis.includes(c.id) && !projets.some((p) => p.chantier === c.id) && (!c.royaume || j.etat.royaumesVisites.includes(c.royaume)) && this.coutChantier(c.id));
    const chantiers = libres.length ? `<h3>Chantiers ouverts <small>touche pour les ajouter à ta liste</small></h3><div class="ajouts-r">${libres.map((c) => `<button data-action="carnet-chantier" data-id="${c.id}">+ ${echapper(c.nom)}</button>`).join('')}</div>` : '';
    return `${trouver.length ? `<h3>À récolter <small>pour tout ce qui suit, ton sac déjà compté</small></h3><div class="recoltes-r">${recolte}</div>` : projets.length ? '<p class="tout-la">Tu as de quoi tout faire !</p>' : ''}
      ${projets.length ? `<h3>Mes projets</h3>${cartes}` : `<p class="vide">Ta liste est vide. Ajoute une recette avec « ☆ Ajouter à ma liste », ou un chantier ci-dessous : le carnet fera le total des matières à récolter.</p>`}
      ${chantiers}<p class="astuce">${geste('droit', 'Appui long')} sur un objet du carnet : le fabriquer ou l’ajouter ici sans ouvrir sa fiche.${entrees.mode === 'manette' ? ` ${glyphe('LT')} ${glyphe('RT')} : changer d’onglet.` : ''}</p>`;
  }

  private carteProjet(p: Projet) {
    const j = this.jeu;
    const suivi = j.etat.recettesEpinglees.includes(p.cle) || p.cle.startsWith('chantier:');
    const ingr = Object.entries(p.cout).map(([id, n]) => {
      const a = j.a(id), ok = a >= n || planBesoins(j, { [id]: n }).ok;
      return `<span class="ingr ${a >= n ? '' : ok ? 'route' : 'manque'}" title="${echapper(this.nom(id))}">${this.icone(id)}${Math.min(a, 9999)}/${n}</span>`;
    }).join('');
    const tout = j.possede(p.cout);
    // Une partie peut déjà se préparer (des planches pour un chantier) même si le reste manque.
    const partie = !p.recette && !tout && !p.plan.ok && Object.entries(p.cout).some(([id, n]) => j.a(id) < n && planBesoins(j, { [id]: j.a(id) + 1 }).ok);
    const actions = p.recette
      ? `${p.plan.ok ? `<button data-action="fabriquer" data-id="${p.recette.id}" data-n="${p.fois}">Fabriquer</button>` : ''}`
      : `${!tout && (p.plan.ok || partie) ? `<button data-action="carnet-preparer" data-id="${p.cle}">${p.plan.ok ? 'Tout fabriquer' : 'Fabriquer ce que je peux'}</button>` : ''}${p.chantier ? `<button data-action="voir-chantier" data-id="${p.chantier}">${tout ? 'Déposer…' : 'Voir'}</button>` : ''}`;
    const voulu = p.recette && suivi ? j.etat.quantitesEpinglees[p.recette.id] ?? 1 : 0;
    const quantite = voulu && !j.objetUnique(p.recette!.produit) ? `<span class="nombre-r"><button data-action="liste-moins" data-id="${p.cle}" ${voulu > 1 ? '' : 'disabled'} title="Un de moins">−</button><b>${voulu}</b><button data-action="liste-plus" data-id="${p.cle}" title="Un de plus">+</button></span>` : '';
    const oter = suivi ? `<button class="oter-r" data-action="${p.chantier ? 'carnet-chantier' : 'carnet-suivre'}" data-id="${p.chantier ?? p.cle}" title="Retirer de ma liste">×</button>` : '';
    return `<div class="projet-r ${p.plan.ok ? 'pret' : ''}"><div class="titre-r">${ic(p.icone)}<span><b>${echapper(p.titre)}</b>${p.sous ? `<small>${echapper(p.sous)}</small>` : ''}</span>${quantite}${oter}</div>
      <div class="pied-r"><div class="ingrs">${ingr}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div></div>`;
  }

  // ─── Les gestes ─────────────────────────────────────────────────────
  /** Fabrique, pour une étape de chantier ou une commande, tout ce qui peut l'être. */
  preparerProjet(cle: string) {
    const p = this.projets().find((x) => x.cle === cle) ?? (cle.startsWith('chantier:') ? this.projetChantier(cle.slice(9)) : null);
    if (!p) return;
    const faits = Object.entries(preparer(this.jeu, p.cout)).map(([id, n]) => `${n} ${RESSOURCE[id].nom.toLowerCase()}`).join(', ');
    if (faits) this.hote.toast(`Fabriqué : ${faits}.`, 'carnet');
    this.hote.redessiner();
  }

  /** Les lignes d'aide d'un chantier : de quoi le préparer et le suivre, sous sa liste de matières. */
  piedChantier(id: string): string {
    const p = this.projetChantier(id);
    if (!p) return '';
    const j = this.jeu;
    const partie = !j.possede(p.cout) && Object.entries(p.cout).some(([x, n]) => j.a(x) < n && planBesoins(j, { [x]: j.a(x) + 1 }).ok);
    const m = Object.entries(p.plan.manques);
    return `${m.length ? `<p class="petit manque-chantier">À récolter : ${m.map(([x, n]) => `<span>${this.icone(x)}<b>${n}</b> ${echapper(this.nom(x).toLowerCase())}</span>`).join('')}</p>` : ''}
      <div class="actions-chantier">${partie ? `<button data-action="carnet-preparer" data-id="chantier:${id}">${p.plan.ok ? 'Fabriquer ce qui manque' : 'Fabriquer ce que je peux'}</button>` : ''}
      <button data-action="carnet-chantier" data-id="${id}">${j.etat.chantiersSuivis.includes(id) ? '★ Dans ma liste (retirer)' : '☆ Ajouter à ma liste'}</button></div>`;
  }

  clic(action: string, id: string, b: HTMLElement): boolean {
    const redessine = () => { this.son('bip_1', 0.3); this.hote.redessiner(); };
    const n = Number(b.dataset.n ?? 1);
    switch (action) {
      case 'onglet-carnet': this.onglet = id as Onglet; this.recherche = ''; if (id !== 'liste') { this.choix = null; this.retours = []; } redessine(); return true;
      case 'carnet-filtre': this.filtre = id as Filtre; redessine(); return true;
      case 'carnet-choisir': this.retours = []; this.montrer(id); redessine(); return true;
      case 'carnet-suivre-lien': if (this.choix && this.choix !== id) this.retours.push(this.choix); this.montrer(id); redessine(); return true;
      case 'carnet-retour': { const r = this.retours.pop(); if (r) this.montrer(r); redessine(); return true; }
      case 'carnet-facon': this.facon[RECETTE[id].produit] = id; redessine(); return true;
      case 'carnet-fois': this.fois = Math.max(1, Math.min(99, Number(id))); redessine(); return true;
      case 'fabriquer': this.fabriquer(id, n); return true;
      case 'aller-recette': this.aller(id); return true;
      case 'carnet-suivre': this.basculerRecette(id, n); this.son('bip_1', 0.3); return true;
      case 'carnet-chantier': this.basculerChantier(id); this.son('bip_1', 0.3); return true;
      case 'carnet-preparer': this.preparerProjet(id); return true;
      case 'liste-plus': case 'liste-moins': {
        const q = this.jeu.etat.quantitesEpinglees;
        q[id] = Math.max(1, Math.min(99, (q[id] ?? 1) + (action === 'liste-plus' ? 1 : -1)));
        this.jeu.sauvegarder(); redessine(); return true;
      }
    }
    return false;
  }

  saisie(el: HTMLInputElement): boolean {
    if (el.dataset.action !== 'recherche-carnet') return false;
    this.recherche = el.value;
    this.retours = [];
    this.filtre = 'tous';
    return true;
  }
}
