// Interface en HTML par-dessus le canvas : HUD, panneaux, dialogues, notifications.
import { PRIX_FINAL, SECRETS } from '../data/secrets.ts';
import { lignesMaitrise } from '../data/maitrise.ts';
import { DECORATION, MURS, NIVEAUX_MAISON, PALIERS_CONFORT, SOLS } from '../data/maison.ts';
import { AMELIORATIONS, EAUX, type AmeliorationId, type EauId } from '../data/peche.ts';
import { ECHOPPE } from '../data/echoppe.ts';
import { HEROS, HEROS_PAR_ID, type HerosId } from '../data/heros.ts';
import type { Interface } from '../contexte.ts';
import { CHANTIER, CHANTIERS } from '../data/chantiers.ts';
import { CREATURES, GISEMENT, GISEMENTS, RELIQUES, ROYAUME, ROYAUMES } from '../data/monde.ts';
import { CHARME_MAX_EXEMPLAIRES, MEUBLE, MEUBLES, PALIERS_CHARME } from '../data/meubles.ts';
import { EPINGLES_MAX, PNJ, PNJS, QUETE_SECONDAIRE, QUETES_SECONDAIRES } from '../data/pnj.ts';
import { EMPLACEMENTS, EQUIPEMENTS, NOM_EMPLACEMENT, OMBRE, SAVOIR, SAVOIRS, SONGE, SONGES, type SongeId } from '../data/songes.ts';
import * as ABYSSE from '../data/abysse.ts';
import { NB_ETOILES_LIBRES } from '../data/constellation.ts';
import { CielUI } from './ciel-ui.ts';
import { METIERS, PALIERS_SERIE, QUETES_PRINCIPALES, xpPourNiveau } from '../data/quetes.ts';
import { RECETTE, RECETTES, STATIONS } from '../data/recettes.ts';
import { RESSOURCE, RESSOURCES } from '../data/ressources.ts';
import type { Categorie, MetierId, QuetePrincipale, StationId } from '../data/types.ts';
import { NIVEAUX_ZOOM, type Offrande } from '../jeu/etat.ts';
import { OBJETS_UNIQUES, OFFRANDES_RECOMPENSEES_PAR_JOUR, type Jeu } from '../jeu/jeu.ts';
import { jourLocal } from '../jeu/outils.ts';
import { OUTIL_DU_METIER, outilDe } from '../data/outils.ts';
import { PASSAGES } from '../data/passages.ts';
import { PALIERS_MINES, etagesDuPalier, palierRiche } from '../data/mines.ts';
import { EFFET_RELIQUE, ENSEMBLE } from '../data/reliques.ts';
import { urlIcone } from './icones.ts';
import { AUTOMATES } from '../data/automates.ts';
import { CHIFFRE_RANG, COULEUR_ELEMENT, COULEUR_TYPE, RANG_MAX, NOM_ELEMENT, NOM_TYPE, NOM_TYPES, ORDRE_TYPES, REACTIONS, RUNE, RUNES, baseRune, runeDe, type TypeRune } from '../data/runes.ts';
import { GestesAtelier, etatAtelierNeuf, ficheRune, htmlAtelier, type ModeleAtelier } from './atelier.ts';
import { AMELIORATIONS_BATON, niveauxTravailles, runeEcrite, type AmeliorationBaton } from '../data/batons.ts';
import { PNJ_RUNIER, REMISE_ETAL, RUNES_PAR_FUSION, coutFusion, produitFusion, rachatRune } from '../data/runier.ts';
import { APTITUDES, PRIX_OUBLI, SEUILS_PALIER, TALENTS, pratiquePourNiveau } from '../data/talents.ts';
import { entrees } from '../entrees.ts';
import { NavigationManette } from './navigation.ts';
import { Tactile, pleinEcran, pleinEcranPossible, type PreferenceTactile } from './tactile.ts';
import { FAMILLES_NOTIFS, PileDiscrete, familleNotif } from './affichage.ts';
import { adapterInvite, adapterTexte, geste, glyphe, nomBouton, touche } from './touches.ts';
import { SuccesUI } from './succes-ui.ts';
import { VilleUI, estPanneauVille, type OngletBoutique, type PanneauVille } from './ville-ui.ts';
import { OBJETS_VILLE } from '../data/ville-planche.ts';
import { asset } from '../assets.ts';

type Panneau = 'sac' | 'carnet' | 'quetes' | 'succes' | 'codex' | 'profil' | 'songes' | 'atelier' | 'runier' | 'abysse' | 'offrandes' | 'options' | 'echoppe' | 'maison' | 'pecheur' | 'mines' | 'moulin' | `chantier:${string}`
  | PanneauVille;
type FiltreSac = 'tout' | 'matieres' | 'fabrique' | 'outils' | 'meubles' | 'arcanes' | 'collections';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const echapper = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ic = (id: string, cls = '') => `<img class="ic ${cls}" src="${urlIcone(id)}" alt="">`;
const barre = (frac: number, cls = '') => `<div class="barre ${cls}"><div style="width:${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%"></div></div>`;
const pct = (f: number) => `${Math.floor(f * 100)} %`;

const ORDRE_CATEGORIES: [Categorie, string][] = [
  ['outil', 'Outils'], ['equipement', 'Équipement'], ['bois', 'Bois'], ['mineral', 'Minéraux'], ['vegetal', 'Végétaux'], ['animal', 'Produits animaux'], ['essence', 'Essences'],
  ['raffine', 'Objets raffinés'], ['composant', 'Composants'], ['machine', 'Pièces des Ateliers'], ['tisane', 'Tisanes'], ['cle', 'Clés de portail'],
  ['collection', 'Collections'], ['relique', 'Reliques'], ['monnaie', 'Monnaie'],
];

const FILTRES_SAC: { id: FiltreSac; nom: string; categories: Categorie[] }[] = [
  { id: 'tout', nom: 'Tout', categories: [] },
  { id: 'matieres', nom: 'Matières', categories: ['bois', 'mineral', 'vegetal', 'animal', 'essence', 'songe'] },
  { id: 'fabrique', nom: 'Fabriqué', categories: ['raffine', 'composant', 'tisane', 'cle', 'machine'] },
  { id: 'outils', nom: 'Outils', categories: ['outil', 'equipement'] },
  { id: 'meubles', nom: 'Meubles', categories: ['meuble'] },
  { id: 'arcanes', nom: 'Arcanes', categories: ['arcane', 'rune'] },
  { id: 'collections', nom: 'Collections', categories: ['collection', 'relique'] },
];
const NOM_CATEGORIE: Record<Categorie, string> = {
  bois: 'Bois', mineral: 'Minéral', vegetal: 'Végétal', animal: 'Produit animal', essence: 'Essence', raffine: 'Objet raffiné',
  composant: 'Composant', tisane: 'Tisane', cle: 'Clé de portail', outil: 'Outil', equipement: 'Équipement', meuble: 'Meuble',
  arcane: 'Équipement des Songes', songe: 'Matière des Songes', relique: 'Relique', collection: 'Collection', monnaie: 'Monnaie', rune: 'Rune du bâton', machine: 'Pièce des Ateliers',
};

/** D'où vient chaque objet et à quoi il sert : calculé une fois depuis les données. */
let index: { sources: Map<string, string[]>; usages: Map<string, string[]>; produits: Map<string, string[]> } | null = null;
function indexObjets() {
  if (index) return index;
  const sources = new Map<string, string[]>(), usages = new Map<string, string[]>(), produits = new Map<string, string[]>();
  const ajout = (m: Map<string, string[]>, id: string, v: string) => { const l = m.get(id) ?? []; if (!l.includes(v)) l.push(v); m.set(id, l); };
  for (const g of GISEMENTS) {
    for (const b of g.butin) ajout(sources, b.ressource, `${g.nom} · ${ROYAUME[g.royaume].nom}`);
    for (const b of g.rares ?? []) ajout(sources, b.ressource, `${g.nom} (rare) · ${ROYAUME[g.royaume].nom}`);
  }
  for (const c of CREATURES) ajout(sources, c.essence, `Apaiser : ${c.nom} · ${ROYAUME[c.royaume].nom}`);
  for (const r of RELIQUES) ajout(sources, r.id, `Rare : ${GISEMENT[r.source]?.nom ?? r.source} · ${ROYAUME[r.royaume].nom}`);
  for (const r of RECETTES) {
    ajout(sources, r.produit, `Fabriqué : ${STATIONS[r.station].nom}`);
    for (const e of Object.keys(r.entrees)) ajout(produits, e, r.produit);
  }
  for (const m of MEUBLES) if (m.usage?.type === 'production') ajout(sources, m.usage.ressource, `${RESSOURCE[m.id].nom} (à poser dans le Bourg)`);
  for (const p of PASSAGES) {
    for (const id of Object.keys(p.coffre.objets)) ajout(sources, id, `Coffre : ${p.nom}`);
    if ('objet' in p.requis) ajout(usages, p.requis.objet, `Ouvre : ${p.nom}`);
  }
  for (const r of RESSOURCES) if (r.categorie === 'songe') ajout(sources, r.id, 'Les Songes (Pierre des songes)');
  for (const c of CHANTIERS) for (const e of c.etapes) for (const id of Object.keys(e.cout)) ajout(usages, id, `Chantier : ${c.nom}`);
  for (const roy of ROYAUMES) if (roy.ouverture?.type === 'objet') ajout(usages, roy.ouverture.objet, `Ouvre le portail : ${roy.nom}`);
  ajout(usages, 'poussiere_songe', 'La Constellation des Songes');
  for (const s of SECRETS) { ajout(sources, s.recompense, `Secret : ${s.nom}`); ajout(usages, s.recompense, s.effet); }
  ajout(sources, PRIX_FINAL.objet, 'Tous les secrets de l’archipel');
  index = { sources, usages, produits };
  return index;
}

/** Recettes épinglées dans le HUD, au plus. */
const RECETTES_EPINGLEES_MAX = 3;
/** Pour chercher sans se soucier des accents ni des majuscules. */
const sansAccents = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const MENU: { id: Panneau; nom: string; touche: string; icone: string }[] = [
  { id: 'sac', nom: 'Sac', touche: 'I', icone: 'sac' },
  { id: 'carnet', nom: 'Artisanat', touche: 'C', icone: 'carnet' },
  { id: 'quetes', nom: 'Quêtes', touche: 'J', icone: 'quete' },
  { id: 'succes', nom: 'Succès', touche: 'G', icone: 'gloire' },
  { id: 'codex', nom: 'Codex', touche: 'K', icone: 'codex' },
  { id: 'profil', nom: 'Métiers', touche: 'P', icone: 'profil' },
  { id: 'songes', nom: 'Songes', touche: 'N', icone: 'songes' },
  { id: 'atelier', nom: 'Bâton', touche: 'B', icone: 'rune_etincelle' },
  { id: 'offrandes', nom: 'Offrandes', touche: 'O', icone: 'offrande' },
  { id: 'options', nom: 'Options', touche: 'Échap', icone: 'options' },
];

export class UI implements Interface {
  private panneau: Panneau | null = null;
  private ongletCodex: 'secrets' | 'ressources' | 'reliques' | 'creatures' | 'habitants' | 'lieux' | 'savoirs' | 'royaumes' = 'ressources';
  private filtreSac: FiltreSac = 'tout';
  private selectionSac: string | null = null;
  private presPierre: SongeId | null = null;  // pierre touchée : on peut partir d'ici
  private ciel: CielUI;
  private carnetFaisable = false;
  private ongletCarnet: string | null = null;
  private rechercheCarnet = '';
  /** Recette mise en avant un instant (après « Aller à la recette »). */
  private surligne: string | null = null;
  /** L'Éveil demande un second clic. */
  private confirmeEveil = false;
  /** Atelier du bâton (v1.2) : onglet, état de l'atelier (case choisie, filtre…), rune regardée dans le catalogue. */
  private ongletAtelier: 'baton' | 'ameliorer' | 'graver' | 'runes' = 'baton';
  private uiAtelier = etatAtelierNeuf();
  private graverFaisable = false;
  private runeCatalogue: string | null = null;
  private ongletRunier: 'acheter' | 'revendre' | 'fondre' = 'acheter';
  private ongletProfil: 'apercu' | 'aptitudes' | MetierId = 'apercu';
  private ongletEchoppe: 'comptoir' | 'troc' | 'vitrine' = 'comptoir';
  private dialogueOuvert = false;
  /** Dialogues arrivés pendant qu'un autre était ouvert : ils s'enchaînent. */
  private fileDialogues: [string, string, string | undefined, string | undefined][] = [];
  private rafraichissementPrevu = false;
  private dernierRendu: Panneau | null = null;
  /** v1.4 : commandes tactiles, navigation à la manette, et le dernier panneau du menu (Start le rouvre). */
  readonly tactile: Tactile;
  private navigation: NavigationManette;
  private dernierMenu: Panneau = 'sac';
  private inviteBrute: string | null = null;
  private inviteRendue = '';
  /** Les actions sans retour (tout recommencer, oublier des talents) demandent un second appui dans les 4 secondes. */
  private aConfirmer: { cle: string; fin: number } | null = null;
  /** v1.6 : les panneaux de Port-Fanal (Ateliers, machines, Boutique, Bazar). */
  private villeUI: VilleUI;
  /** v1.7 : les succès et les défis. */
  private succesUI: SuccesUI;
  /** Les notifications une par une (au tactile, ou selon les Options). */
  private pileDiscrete = new PileDiscrete($('#toasts'));
  private hudRendu = { gauche: '', droite: '' };

  constructor(private jeu: Jeu, private son: (cle: string, v?: number) => void) {
    this.ciel = new CielUI(jeu, son);
    $('#menu').innerHTML = MENU.map((m) => `<button data-panneau="${m.id}" title="${m.nom} (${m.touche})">${ic(m.icone)}<span>${m.nom}</span><kbd>${m.touche}</kbd></button>`).join('');
    $('#menu').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (b?.dataset.panneau) this.basculer(b.dataset.panneau as Panneau);
    });
    $('#panneau').addEventListener('click', (e) => this.surClic(e));
    $('#panneau').addEventListener('input', (e) => this.surSaisie(e));
    $('#panneau').addEventListener('contextmenu', (e) => this.surClicDroit(e));
    document.addEventListener('pointerdown', (e) => { if (!(e.target as HTMLElement).closest('#menu-contextuel')) this.fermerMenuContextuel(); });
    $('#panneau').addEventListener('change', (e) => this.surFichier(e));
    // L'atelier du bâton écoute ses propres gestes (glisser-déposer, clics sur les cases et les runes).
    new GestesAtelier($('#panneau'), () => (this.panneau === 'atelier' && this.ongletAtelier === 'baton' ? this.modeleBourg() : null),
      () => this.uiAtelier, () => { this.son('bip_1', 0.25); this.rendrePanneau(); });
    $('#dialogue').addEventListener('click', () => this.fermerDialogue());
    this.villeUI = new VilleUI(jeu, son, () => this.rendrePanneau(), (t, i) => this.toast(t, i, 'info'), () => this.panneau);
    this.succesUI = new SuccesUI(jeu, son, () => this.rendrePanneau(), (t, i) => this.toast(t, i, 'rare'));
    window.addEventListener('keydown', (e) => this.surTouche(e));
    for (const id of ['#hud-gauche', '#hud-droite']) $(id).addEventListener('click', (e) => this.surClicHud(e));
    // La manette dans les panneaux, et les commandes tactiles (cachées dès qu'une fenêtre s'ouvre).
    this.navigation = new NavigationManette(this, this.ciel);
    entrees.navigation = this.navigation;
    this.tactile = new Tactile(() => this.panneauOuvert() || this.fenetreOuverte(), () => this.menu());
    entrees.quandChange((quoi) => {
      if (quoi !== 'mode') return;
      $('#menu').dataset.lb = nomBouton('LB');
      $('#menu').dataset.rb = nomBouton('RB');
      this.inviteRendue = '';
      this.invite(this.inviteBrute);
      this.rendreHud();
      if (this.panneau) this.rendrePanneau();
    });
    // Le menu tactile se referme dès qu'on touche ailleurs.
    document.addEventListener('pointerdown', (e) => {
      const el = e.target as HTMLElement;
      if (document.body.classList.contains('menu-tactile') && !el.closest('#menu, [data-tactile="menu"]')) document.body.classList.remove('menu-tactile');
    }, true);
    jeu.bus.on('change', () => this.prevoirRafraichissement());
    jeu.bus.on('toast', (t) => this.toast(t.texte, t.icone, t.type));
    jeu.bus.on('dialogue', (d) => setTimeout(() => this.dialogue(d.titre, d.texte, undefined, d.icone), 900));
    jeu.bus.on('son', (cle: string) => this.son(cle, 0.6));
    this.rafraichir();
  }

  // ─── Interface (appelée par le monde) ───────────────────────────────
  invite(texte: string | null) {
    this.inviteBrute = texte;
    entrees.invite = texte ?? '';
    const el = $('#invite');
    const html = texte ? adapterInvite(echapper(texte)) : '';
    if (html !== this.inviteRendue) { this.inviteRendue = html; el.innerHTML = html; }
    el.classList.toggle('visible', !!texte);
  }
  /** Une fenêtre hors des panneaux (accueil, fin, choix d'un songe) : les commandes tactiles se cachent. */
  private fenetreOuverte() {
    return !$('#accueil').classList.contains('cache') || !!document.getElementById('finale')
      || !document.getElementById('songe-modale')?.classList.contains('cache');
  }
  /** Start (manette) ou ☰ (tactile) : le menu des panneaux. */
  menu() {
    if (entrees.mode === 'tactile' || (this.tactile.actif() && entrees.mode !== 'manette')) {
      document.body.classList.toggle('menu-tactile');
      this.son('bip_1', 0.3);
      return;
    }
    if (this.panneau) this.fermer(); else this.ouvrir(this.dernierMenu);
  }
  /** LB/RB à la manette : le panneau voisin dans le menu. */
  panneauVoisin(sens: 1 | -1) {
    const ids = MENU.map((m) => m.id);
    const i = ids.indexOf(this.panneau as Panneau);
    if (i < 0) return;
    this.ouvrir(ids[(i + sens + ids.length) % ids.length]);
  }
  /** Premier appui : on demande confirmation ; second appui dans les 4 secondes : c'est oui. */
  private confirme(cle: string) {
    if (this.aConfirmer?.cle === cle && Date.now() < this.aConfirmer.fin) { this.aConfirmer = null; return true; }
    this.aConfirmer = { cle, fin: Date.now() + 4000 };
    this.son('bip_1', 0.4);
    this.rendrePanneau();
    setTimeout(() => { if (this.aConfirmer?.cle === cle && Date.now() >= this.aConfirmer.fin) { this.aConfirmer = null; this.rendrePanneau(); } }, 4100);
    return false;
  }
  private enConfirmation(cle: string) { return this.aConfirmer?.cle === cle && Date.now() < this.aConfirmer.fin; }
  panneauOuvert() { return !!this.panneau || this.dialogueOuvert || this.ciel.estOuvert(); }
  ouvrirChantier(id: string) { this.ouvrir(`chantier:${id}`); }
  ouvrirEchoppe() { this.ouvrir('echoppe'); }
  ouvrirMoulin() { this.jeu.majAutomates(); this.ouvrir('moulin'); }
  /** Port-Fanal (v1.6) : le tableau des Ateliers, une machine ou une trémie (en cases du quartier), la Boutique, le Bazar. */
  ouvrirVille(p: PanneauVille, o?: { x: number; y: number } | { onglet: OngletBoutique; etal?: number }) {
    if (p === 'machine' || p === 'tremie') this.villeUI.piece = o && 'x' in o ? o : null;
    if (p === 'boutique' && o && 'onglet' in o) this.villeUI.ouvrirSur(o.onglet, o.etal);
    this.ouvrir(p);
  }
  /** La traversée du Lumen : l'écran s'assombrit, deux lignes passent, un petit bateau file sur les vagues. */
  /** Le Lumen traverse l'écran proue devant : vers la droite à l'aller (sprite retourné), vers la gauche au retour. */
  async traversee(lignes: readonly string[], duree: number, retour = false) {
    this.fermer();
    await this.fondu();
    document.getElementById('traversee')?.remove();
    const el = document.createElement('div');
    el.id = 'traversee';
    if (retour) el.classList.add('retour');
    el.innerHTML = `<div class="mer"><div class="bateau"></div></div>${lignes.map((l, k) => `<p style="animation-delay:${0.25 + k * 1.1}s">${echapper(l)}</p>`).join('')}`;
    el.style.setProperty('--duree', `${duree}ms`);
    // Le Lumen est pris dans la planche des objets de la ville, là où tools/ville.py l'a rangé.
    const [lx, ly, ll, lh] = OBJETS_VILLE.lumen;
    const bateau = el.querySelector<HTMLElement>('.bateau')!;
    Object.assign(bateau.style, { backgroundPosition: `-${lx}px -${ly}px`, width: `${ll}px`, height: `${lh}px` });
    document.body.appendChild(el);
    this.son('flute_2', 0.5);
    await new Promise<void>((r) => setTimeout(r, duree));
  }
  ouvrirMaison() { this.ouvrir('maison'); }
  ouvrirRunier() { this.ouvrir('runier'); }
  private eauPeche: EauId = 'etang';
  ouvrirPecheur(eau: EauId = 'etang') { this.eauPeche = eau; this.ouvrir('pecheur'); }
  /** Ligne d'état discrète en haut de l'écran (marée du Rivage…). */
  bandeau(texte: string | null) {
    let el = document.getElementById('bandeau');
    if (!el) { el = document.createElement('div'); el.id = 'bandeau'; document.body.appendChild(el); }
    if (el.textContent !== (texte ?? '')) el.textContent = texte ?? '';
    el.classList.toggle('visible', !!texte);
  }
  ouvrirPanneau(p: string) { this.ouvrir(p as Panneau); }
  /** Panneau des Songes ; `songe` : la pierre que le lapin vient de toucher (on peut partir d'ici). */
  ouvrirSonges(songe: SongeId | null) {
    if (songe) this.jeu.etat.songes.choisi = songe;
    this.presPierre = songe;
    this.ouvrir('songes');
  }
  /** La carte du ciel, en plein écran. */
  ouvrirCiel() { this.fermer(); this.ciel.ouvrir(); }
  message(texte: string) { this.toast(texte, undefined, 'info'); }

  /** Boîte de dialogue ; `pnj` remplace le portrait de Mira par celui d'un habitant. */
  dialogue(titre: string, texte: string, pnj?: string, icone?: string) {
    if (this.dialogueOuvert) { this.fileDialogues.push([titre, texte, pnj, icone]); return; }
    this.dialogueOuvert = true;
    const v = pnj ? PNJ[pnj]?.visuel : undefined;
    let style = '';
    if (v) {
      // `tete` : le carré du cadre où se tient le personnage (les héros humains ne remplissent pas leur case de 48 px).
      const [tx, ty, taille] = v.tete ?? [0, 0, Math.max(v.l, v.h)];
      const k = 64 / taille, cols = v.feuille[0] / v.l, f = v.repos[0];
      style = ` style="background: #f6e7c8 url('${asset(`assets/${v.chemin ?? `sprout/${v.cle}.png`}`)}') ${-((f % cols) * v.l + tx) * k}px ${-(Math.floor(f / cols) * v.h + ty) * k}px / ${v.feuille[0] * k}px ${v.feuille[1] * k}px no-repeat"`;
    }
    $('#dialogue').innerHTML = `<div class="portrait${icone ? ' objet' : ''}"${style}>${icone ? ic(icone) : ''}</div><div><h3>${echapper(titre)}</h3><p>${adapterTexte(echapper(texte))}</p><small>${entrees.mode === 'manette' ? `${glyphe('A')} pour continuer` : entrees.mode === 'tactile' ? 'Touche pour continuer' : 'Clique ou appuie sur Entrée pour continuer'}</small></div>`;
    $('#dialogue').classList.remove('cache');
    this.son('bip_1', 0.5);
  }

  private fermerDialogue() {
    this.dialogueOuvert = false;
    $('#dialogue').classList.add('cache');
    const suivant = this.fileDialogues.shift();
    if (suivant) setTimeout(() => this.dialogue(...suivant), 180);
    else if (this.apresDialogues) { const f = this.apresDialogues; this.apresDialogues = null; f(); }
  }

  private apresDialogues: (() => void) | null = null;
  /** Appelle `f` quand plus aucun dialogue n'est ouvert ni en attente. */
  quandDialoguesFinis(f: () => void) {
    if (!this.dialogueOuvert && !this.fileDialogues.length) f();
    else this.apresDialogues = f;
  }

  /** L'écran de fin de l'histoire principale : un titre, quelques chiffres de l'aventure, et on continue. */
  finale(chiffres: [string, string][], surFin: () => void) {
    const el = document.createElement('div');
    el.id = 'finale';
    el.innerHTML = `<div class="contenu"><h1>La Lueur brille de nouveau</h1>
      <p>Le Grand Phare veille sur le Bourg d’Aube et sur les sept royaumes. Merci, Allumeur.</p>
      <dl>${chiffres.map(([k, v]) => `<div><dt>${echapper(k)}</dt><dd>${echapper(v)}</dd></div>`).join('')}</dl>
      <p class="suite">L’histoire est finie, mais le monde continue : il reste des étoiles à allumer, des reliques à trouver et des songes à traverser.</p>
      <button>Continuer l’aventure</button></div>`;
    document.body.appendChild(el);
    this.son('flute_1', 0.8);
    el.querySelector('button')!.addEventListener('click', () => {
      el.classList.add('sortie');
      setTimeout(() => { el.remove(); surFin(); }, 600);
    });
  }

  fondu() {
    $('#fondu').classList.add('noir');
    return new Promise<void>((r) => setTimeout(r, 450));
  }
  apparition() {
    $('#fondu').classList.remove('noir');
    const t = document.getElementById('traversee');
    if (t) { t.classList.add('sortie'); setTimeout(() => t.remove(), 500); }
  }

  // ─── Panneaux ───────────────────────────────────────────────────────
  private basculer(p: Panneau) {
    if (this.panneau === p) this.fermer();
    else this.ouvrir(p);
  }

  private ouvrir(p: Panneau) {
    if (MENU.some((m) => m.id === p)) this.dernierMenu = p;
    if (p !== this.panneau) this.navigation.oublier();
    document.body.classList.remove('menu-tactile');
    this.panneau = p;
    $('#panneau').classList.remove('cache');
    this.son('bookFlip1', 0.5);
    this.rendrePanneau();
    document.querySelectorAll('#menu button').forEach((b) => b.classList.toggle('actif', (b as HTMLElement).dataset.panneau === p));
  }

  private fermer() {
    if (this.panneau && estPanneauVille(this.panneau)) this.villeUI.fermer();
    this.panneau = null;
    this.presPierre = null;
    $('#panneau').classList.add('cache');
    document.querySelectorAll('#menu button').forEach((b) => b.classList.remove('actif'));
  }

  private surTouche(e: KeyboardEvent) {
    if (!$('#accueil').classList.contains('cache')) return;
    if (document.body.classList.contains('en-songe') || this.ciel.estOuvert()) return;
    // Dans un champ de texte, les touches servent à écrire ; sur un curseur ou une case, Échap ferme quand même le panneau.
    const cible = e.target as HTMLElement;
    const champ = cible.tagName === 'TEXTAREA' || (cible.tagName === 'INPUT' && !['range', 'checkbox'].includes((cible as HTMLInputElement).type));
    if (champ || ((cible.tagName === 'INPUT') && e.key !== 'Escape')) return;
    if (this.dialogueOuvert && (e.key === 'Enter' || e.key === 'e' || e.key === 'E' || e.key === ' ' || e.key === 'Escape')) {
      e.preventDefault();
      this.fermerDialogue();
      return;
    }
    if (e.key === 'Escape' && document.getElementById('menu-contextuel')) { this.fermerMenuContextuel(); return; }
    if (this.panneau && this.villeUI.touche(e)) return;
    const k = e.key.toLowerCase();
    const raccourcis: Record<string, Panneau> = { i: 'sac', c: 'carnet', j: 'quetes', g: 'succes', k: 'codex', p: 'profil', n: 'songes', b: 'atelier', o: 'offrandes' };
    if (raccourcis[k]) this.basculer(raccourcis[k]);
    else if (e.key === 'Escape') {
      if (this.panneau) this.fermer();
      // Pendant la pêche, Échap sert à rentrer : la scène s'en occupe.
      else if (!document.body.classList.contains('placement') && !document.body.classList.contains('en-peche')) this.ouvrir('options');
    }
  }

  private prevoirRafraichissement() {
    if (this.rafraichissementPrevu) return;
    this.rafraichissementPrevu = true;
    requestAnimationFrame(() => {
      this.rafraichissementPrevu = false;
      this.rafraichir();
    });
  }

  rafraichir() {
    this.rendreHud();
    const saisie = document.activeElement as HTMLElement | null;
    const enSaisie = saisie?.tagName === 'INPUT' && (saisie as HTMLInputElement).type !== 'range' && $('#panneau').contains(saisie);
    if (this.panneau && !enSaisie) this.rendrePanneau();
  }

  // ─── HUD ────────────────────────────────────────────────────────────
  private rendreHud() {
    const j = this.jeu;
    const e = j.etat;
    const roy = ROYAUME[e.royaume];
    const effets = e.effets.filter((x) => x.fin > Date.now()).map((x) => {
      const min = Math.ceil((x.fin - Date.now()) / 60000);
      const nom = x.id === 'inspiration' ? 'Inspiration (+50 % XP)' : RESSOURCE[x.id]?.nom ?? x.id;
      return `<span class="effet" title="${echapper(nom)}">${ic(x.id === 'inspiration' ? 'inspiration' : x.id)}${min} min</span>`;
    }).join('');
    // À Port-Fanal, la jauge est celle de la ville (ses chantiers à elle) et les sous s'affichent.
    const enVille = e.royaume === 'ville';
    const avecSous = enVille || j.a('sou') > 0;
    const jaugeLueur = enVille
      ? `<div class="jauge" title="Chaque étape de chantier terminée à Port-Fanal rallume la ville">
        <label>${ic('eclat')} <span class="hud-long">Lueur de Port-Fanal</span><span class="hud-court">Lueur de la ville</span> <b>${pct(j.lueurVille())}</b></label>${barre(j.lueurVille(), 'or')}
      </div>`
      : `<div class="jauge" title="Chaque étape de chantier terminée rallume la Lueur du Bourg">
        <label>${ic('eclat')} Lueur du Bourg <b>${pct(j.lueur())}</b></label>${barre(j.lueur(), 'or')}
      </div>`;
    const reduites = this.jaugesReduites();
    const replier = this.tactile.actif() || this.jeu.etat.options.jauges !== 'auto'; // en haut : plus bas, le joystick prendrait l'appui
    const gauche = reduites ? `
      <button class="hud-mini jauges-mini" data-hud="jauges-tout" style="--c:${roy.couleur}" title="Afficher les jauges">
        <span>${ic('eclat')}<b>${j.a('eclat')}</b></span><span>${ic('souffle')}<b>${Math.floor(e.souffle)}</b></span>${avecSous ? `<span>${ic('sou')}<b>${j.a('sou')}</b></span>` : ''}${effets}<i>▾</i></button>` : `
      <${replier ? 'button data-hud="jauges-reduit" title="Réduire les jauges"' : 'div'} class="royaume" style="--c:${roy.couleur}">${echapper(roy.nom)}${replier ? ' <i>▴</i></button>' : '</div>'}
      ${jaugeLueur}
      <div class="jauge" title="Le souffle sert à apaiser les créatures. Il se régénère tout seul.">
        <label>${ic('souffle')} Souffle <b>${Math.floor(e.souffle)} / ${j.souffleMax()}</b></label>${barre(e.souffle / j.souffleMax(), 'bleu')}
      </div>
      <div class="ligne${avecSous ? ' deux' : ''}">${ic('eclat')} <b>${j.a('eclat')}</b> <span class="hud-mot">éclats</span>${avecSous ? ` · ${ic('sou')} <b>${j.a('sou')}</b> <span class="hud-mot">sous</span>` : ''} ${effets}</div>`;
    if (gauche !== this.hudRendu.gauche) { this.hudRendu.gauche = gauche; $('#hud-gauche').innerHTML = gauche; }

    const q = j.principale();
    const p = j.progresPrincipale();
    // Le fil de Port-Fanal, une seconde histoire, a sa propre carte (sous celle de Mira).
    const qv = j.filVilleOuvert() && !j.filVilleFini() ? j.queteVille() : null;
    const pv = j.progresVille();
    const carteVille = qv ? `<div class="carte-hud ville"><h4>${ic('sou')} ${echapper(qv.titre)}</h4><p>${echapper(qv.objectif)}</p>${this.detailHabitant(qv.condition) || barre(pv.fait / pv.total, 'or')}</div>` : '';
    const quetes = e.journee.quetes.map((x) => `
      <li class="${x.reclamee ? 'fait' : x.progres >= x.cible ? 'pret' : ''}">
        <span>${x.reclamee ? '✓' : x.progres >= x.cible ? '!' : '•'}</span>${echapper(x.titre)} <b>${x.progres}/${x.cible}</b></li>`).join('');
    const epinglees = e.epinglees.map((id) => QUETE_SECONDAIRE[id]).filter((x) => x && e.secondaires[x.id]?.etat === 'active').map((sq) => {
      const pr = j.progresSecondaire(sq);
      const fini = pr.fait >= pr.total;
      const nom = PNJ[sq.pnj]?.nom ?? '';
      return `<div class="carte-hud secondaire ${fini ? 'pret' : ''}"><h4>${ic('carnet')} ${echapper(sq.titre)}</h4>
        <p>${fini ? `C’est prêt : va voir ${echapper(nom)} !` : echapper(sq.rappel)}</p><div class="ligne-sec">${barre(pr.fait / pr.total, 'rose')}<b class="compte">${pr.fait}/${pr.total}</b></div></div>`;
    }).join('');
    const recettes = e.recettesEpinglees.map((id) => RECETTE[id]).filter(Boolean).map((r) => {
      const ok = j.etatRecette(r).ok;
      const lignes = Object.entries(r.entrees).map(([id, n]) => {
        const a = j.a(id);
        return `<li class="${a >= n ? 'fait-ingr' : ''}">${ic(id, e.decouvert[id] ? '' : 'ombre')}<span>${e.decouvert[id] ? echapper(RESSOURCE[id].nom) : '???'}</span><b>${Math.min(a, 9999)}/${n}</b></li>`;
      }).join('');
      return `<div class="carte-hud recette-hud ${ok ? 'pret' : ''}"><h4>${ic(r.produit)} <span>${echapper(r.nom ?? RESSOURCE[r.produit].nom)}${this.dejaEnSac(r.produit)}</span>${ok ? ' <small>prête !</small>' : ''}</h4><ul>${lignes}</ul></div>`;
    }).join('');
    const suivi = this.suiviQuetes();
    const commandes = this.tactile.actif() || suivi !== 'tout';
    // Réduit, on ne garde que la quête principale (à défaut, celle de Port-Fanal) ; le reste est compté sous un bouton.
    const succesSuivis = this.succesUI.hud();
    const carteJour = `<div class="carte-hud"><h4>${ic('serie')} Quêtes du jour <span class="flamme" title="Flamme du Foyer : jours d’affilée">${e.serie.jours} j</span></h4><ul>${quetes}</ul></div>`;
    const chevron = commandes ? '<i class="chevron">▴</i>' : '';
    const pli = commandes ? ' pliable" data-hud="reduit' : '';
    const carteMira = q ? `<div class="carte-hud${pli}"><h4>${ic('quete')} ${echapper(q.titre)}${chevron}</h4><p>${echapper(q.objectif)}</p>${this.detailHabitant(q.condition) || barre(p.fait / p.total, 'vert')}</div>` : '';
    const principale = carteMira || carteVille;
    const autres = `${carteMira ? carteVille : ''}${epinglees}${recettes}${succesSuivis}${carteJour}`;
    const nbAutres = autres.split('class="carte-hud').length - 1;
    const prets = autres.split(/class="(?:carte-hud [\w -]*|suivi )?pret"/).length - 1;
    const marque = prets ? ` <b class="prets" title="Prêt à rendre ou à réclamer">${prets} !</b>` : '';
    const suite = suivi === 'tout'
      ? '<button class="hud-mini" data-hud="principale">Moins <i>▴</i></button>'
      : `<button class="hud-mini" data-hud="tout">${nbAutres} autre${nbAutres > 1 ? 's' : ''}${marque} <i>▾</i></button>`;
    const compte = q ? p : qv ? pv : null;
    const droite = !commandes ? `${principale}${autres}`
      : suivi === 'reduit' ? `<button class="hud-mini" data-hud="${principale ? 'principale' : 'tout'}" title="Afficher la quête">${ic('quete')}<b>${compte ? `${compte.fait}/${compte.total}` : 'Quêtes'}</b>${marque} <i>▾</i></button>`
        : `${principale}${suite}${suivi === 'tout' ? autres : ''}`;
    if (droite !== this.hudRendu.droite) { this.hudRendu.droite = droite; $('#hud-droite').innerHTML = droite; }
    $('#hud-droite').classList.toggle('deplie', commandes && suivi === 'tout');
    // La pastille du menu : combien de récompenses de succès et de défis attendent.
    const bouton = document.querySelector('#menu [data-panneau="succes"]');
    const n = j.succes.aReclamer();
    let pastille = bouton?.querySelector<HTMLElement>('.pastille-menu');
    if (bouton && n && !pastille) { pastille = document.createElement('b'); pastille.className = 'pastille-menu'; bouton.appendChild(pastille); }
    if (pastille) { if (n) pastille.textContent = n > 99 ? '99+' : `${n}`; else pastille.remove(); }
  }

  /** « auto » : au tactile, la quête principale seule et les jauges sur une ligne ; à l'ordinateur, tout. */
  private suiviQuetes() {
    const o = this.jeu.etat.options.suiviQuetes;
    return o === 'auto' ? (this.tactile.actif() ? 'principale' : 'tout') : o;
  }
  private jaugesReduites() {
    const o = this.jeu.etat.options.jauges;
    return o === 'auto' ? this.tactile.actif() : o === 'reduit';
  }
  private notifsDiscretes() {
    const o = this.jeu.etat.options.notifications;
    return o === 'auto' ? this.tactile.actif() : o === 'discretes';
  }
  /** Replier ou déplier le HUD d'un appui ; le choix est gardé dans les Options. */
  private surClicHud(e: Event) {
    const quoi = (e.target as HTMLElement).closest<HTMLElement>('[data-hud]')?.dataset.hud;
    if (!quoi) return;
    const o = this.jeu.etat.options;
    if (quoi === 'jauges-tout' || quoi === 'jauges-reduit') o.jauges = quoi === 'jauges-tout' ? 'tout' : 'reduit';
    else o.suiviQuetes = quoi as typeof o.suiviQuetes;
    this.jeu.sauvegarder();
    this.son('bip_1', 0.3);
    this.rendreHud();
  }

  private toast(texte: string, icone?: string, type = 'info') {
    // Une famille coupée se tait, sauf la réponse à un achat ou une récompense prise dans un panneau ouvert.
    const famille = familleNotif(type);
    if (famille && this.jeu.etat.options.notifsMasquees.includes(famille) && !(this.panneau && type === 'rare')) return;
    if (this.tactile.actif()) texte = texte.replace(/ \(touche [A-Z]\)/g, '');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `${icone ? ic(icone) : ''}<span>${echapper(texte)}</span>`;
    const pile = $('#toasts');
    const discret = this.notifsDiscretes();
    pile.classList.toggle('discret', discret);
    if (discret) { this.pileDiscrete.ajouter(el, type === 'info'); return; }
    pile.prepend(el);
    while (pile.children.length > 5) pile.lastElementChild!.remove();
    setTimeout(() => el.classList.add('part'), 4800);
    setTimeout(() => el.remove(), 5400);
  }

  // ─── Rendu des panneaux ─────────────────────────────────────────────
  private rendrePanneau() {
    const p = this.panneau;
    if (!p) return;
    let html = '';
    if (p === 'sac') html = this.panneauSac();
    else if (p === 'carnet') html = this.panneauCarnet();
    else if (p === 'quetes') html = this.panneauQuetes();
    else if (p === 'succes') html = this.succesUI.rendre();
    else if (p === 'codex') html = this.panneauCodex();
    else if (p === 'profil') html = this.panneauProfil();
    else if (p === 'songes') html = this.panneauSonges();
    else if (p === 'atelier') html = this.panneauAtelier();
    else if (p === 'runier') html = this.panneauRunier();
    else if (p === 'abysse') html = this.panneauAbysse();
    else if (p === 'offrandes') html = this.panneauOffrandes();
    else if (p === 'options') html = this.panneauOptions();
    else if (p === 'echoppe') html = this.panneauEchoppe();
    else if (p === 'maison') html = this.panneauMaison();
    else if (p === 'pecheur') html = this.panneauPecheur();
    else if (p === 'mines') html = this.panneauMines();
    else if (p === 'moulin') html = this.panneauMoulin();
    else if (p.startsWith('chantier:')) html = this.panneauChantier(p.slice(9));
    else if (estPanneauVille(p)) html = this.villeUI.rendrePanneau(p);
    const el = $('#panneau');
    el.classList.toggle('large', p === 'atelier' || p === 'runier' || p === 'boutique' || p === 'succes');
    // On garde le défilement quand le même panneau se redessine, pas d'un panneau à l'autre.
    const defil = this.dernierRendu === p ? el.querySelector('.contenu')?.scrollTop ?? 0 : 0;
    this.dernierRendu = p;
    el.innerHTML = `<button class="fermer" data-action="fermer" title="Fermer (Échap)">×</button>${html}`;
    const contenu = el.querySelector('.contenu');
    if (contenu) contenu.scrollTop = defil;
  }

  private emplacement(id: string, n: number, extra = '') {
    const r = RESSOURCE[id];
    return `<div class="case palier-${r.palier}" title="${echapper(`${r.nom} — ${r.desc}`)}" ${extra}>${ic(id)}<b class="nb">${n}</b></div>`;
  }

  private panneauSac() {
    const j = this.jeu;
    const inv = j.etat.inventaire;
    const ordre = new Map(ORDRE_CATEGORIES.map(([c], k) => [c, k]));
    ordre.set('meuble', 0.5); ordre.set('arcane', 1.5); ordre.set('songe', 6.5);
    const presents = RESSOURCES.filter((r) => (inv[r.id] ?? 0) > 0 && r.categorie !== 'monnaie')
      .sort((a, b) => (ordre.get(a.categorie) ?? 99) - (ordre.get(b.categorie) ?? 99) || a.palier - b.palier || a.nom.localeCompare(b.nom));
    const dans = (f: (typeof FILTRES_SAC)[number]) => presents.filter((r) => !f.categories.length || f.categories.includes(r.categorie));
    const filtre = FILTRES_SAC.find((f) => f.id === this.filtreSac)!;
    const liste = dans(filtre);
    if (!this.selectionSac || !liste.some((r) => r.id === this.selectionSac)) this.selectionSac = liste[0]?.id ?? null;
    const onglets = FILTRES_SAC.map((f) => {
      const n = dans(f).length;
      return `<button data-action="filtre-sac" data-id="${f.id}" class="${f.id === this.filtreSac ? 'actif' : ''}" ${n || f.id === 'tout' ? '' : 'disabled'}>${f.nom} <small>${n}</small></button>`;
    }).join('');
    const cases = liste.map((r) => `<button class="case palier-${r.palier} ${r.id === this.selectionSac ? 'choisie' : ''}" data-action="choisir" data-id="${r.id}" title="${echapper(r.nom)}">${ic(r.id)}<b class="nb">${inv[r.id]}</b>${this.equipeQuelquePart(r.id) ? '<i class="pastille" title="Équipé">✦</i>' : ''}</button>`).join('');
    const charme = this.filtreSac === 'meubles' ? this.blocCharme() : '';
    const vide = presents.length ? '<p class="vide">Rien dans cette poche.</p>' : `<p class="vide">Ton sac est vide. Approche-toi d’un arbre ou d’un rocher et ${entrees.mode === 'tactile' ? 'touche le bouton d’action' : `appuie sur ${touche('agir')}`}.</p>`;
    return `<h2>${ic('sac')} Sac <span class="entete-sac">${ic('eclat')}<b>${j.a('eclat')}</b> éclats</span></h2>
      <div class="onglets defilant">${onglets}</div>
      <div class="sac"><div class="contenu">${charme}${liste.length ? `<div class="grille-sac">${cases}</div>` : vide}</div>
      <aside class="fiche">${this.selectionSac ? this.ficheObjet(this.selectionSac) : ''}</aside></div>`;
  }

  private equipeQuelquePart(id: string) {
    return Object.values(this.jeu.etat.songes.equipe).includes(id);
  }

  private blocCharme() {
    const j = this.jeu;
    const c = j.charme();
    const p = j.palierCharme();
    const suivant = PALIERS_CHARME[p + 1];
    return `<div class="charme"><label>${ic('coeur')} Charme du Bourg <b>${c}${suivant ? ` / ${suivant.seuil}` : ''}</b></label>
      ${barre(suivant ? c / suivant.seuil : 1, 'rose')}
      <small>${p >= 0 ? `« ${PALIERS_CHARME[p].nom} » : ${PALIERS_CHARME.slice(0, p + 1).map((x) => x.bonus).join(' · ')}` : 'Pose des meubles dans le Bourg pour l’embellir.'}${suivant ? ` — Prochain : ${suivant.bonus}` : ''}</small></div>`;
  }

  /** Fiche détaillée de l'objet choisi dans le sac : description, origine, usages, action. */
  private ficheObjet(id: string) {
    const j = this.jeu;
    const r = RESSOURCE[id];
    const idx = indexObjets();
    const sources = (idx.sources.get(id) ?? []).slice(0, 4);
    const produits = idx.produits.get(id) ?? [];
    const usages = idx.usages.get(id) ?? [];
    let action = '';
    let extra = '';
    const m = MEUBLE[id];
    if (m) {
      const poses = j.etat.meubles.filter((x) => x.id === id).length;
      const usage = m.usage?.type === 'repos' ? 'Utile : rend tout le souffle, une fois par heure.'
        : m.usage?.type === 'avis' ? 'Utile : change une quête du jour, une fois par jour.'
        : m.usage?.type === 'songes' ? 'Utile : la porte des Songes.'
        : m.usage?.type === 'production' ? `Utile : produit ${RESSOURCE[m.usage.ressource].nom.toLowerCase()} toutes les ${m.usage.heures} h.`
        : m.usage?.type === 'secret' ? 'Trouvaille secrète.' : 'Décoration.';
      extra = `<p class="petit">${echapper(usage)} Charme +${m.charme} (${CHARME_MAX_EXEMPLAIRES} exemplaires comptent au plus). Déjà posés : ${poses}.</p>`;
      action = j.etat.royaume === 'bourg'
        ? `<button class="grand" data-action="poser" data-id="${id}">Poser ici</button><small class="aide">${entrees.mode === 'manette' ? `Ensuite : ${glyphe('A')} pour poser devant toi, ${glyphe('B')} pour annuler. Près d’un meuble posé, ${glyphe('Y')} le range.`
          : entrees.mode === 'tactile' ? 'Ensuite : touche une case pour viser, puis « Poser » (ou touche-la encore). « Annuler » pour renoncer. Près d’un meuble posé, « Ranger » le range.'
          : 'Ensuite : clic ou E pour poser, clic droit ou Échap pour annuler. Près d’un meuble posé, R le range.'}</small>`
        : '<p class="petit">Rentre au Bourg d’Aube pour le poser.</p>';
    } else if (r.categorie === 'tisane') {
      action = `<button class="grand" data-action="boire" data-id="${id}">Boire</button>`;
    } else if (id === 'conque_marees') {
      action = j.etat.royaume === 'rivage' ? `<button class="grand" data-action="conque">Souffler dedans</button>` : '<p class="petit">Elle ne s’entend qu’au Rivage Englouti.</p>';
    } else if (SECRETS.some((s) => s.compagnon && s.recompense === id)) {
      action = this.boutonCompagne(SECRETS.find((s) => s.recompense === id)!.id);
    } else if (EQUIPEMENTS[id]) {
      const e = EQUIPEMENTS[id];
      const porte = j.etat.songes.equipe[e.emplacement] === id;
      extra = `<p class="petit">${NOM_EMPLACEMENT[e.emplacement]} des Songes${e.rune ? ` · ajoute une case au bâton, avec la rune « ${runeDe(e.rune)?.nom ?? ''} » (page à réécrire dans l’Atelier du bâton)` : ''}.</p>`;
      action = `<button class="grand" data-action="equiper" data-id="${id}">${porte ? 'Retirer' : 'Équiper'}</button>`;
    }
    const liste = (titre: string, l: string[]) => l.length ? `<h4>${titre}</h4><ul>${l.map((x) => `<li>${echapper(x)}</li>`).join('')}</ul>` : '';
    const sert = produits.length ? `<h4>Sert à fabriquer</h4><div class="mini-icones">${produits.slice(0, 12).map((p) => `<span title="${echapper(j.etat.decouvert[p] ? RESSOURCE[p].nom : '???')}">${ic(p, j.etat.decouvert[p] ? '' : 'ombre')}</span>`).join('')}${produits.length > 12 ? `<small>+${produits.length - 12}</small>` : ''}</div>` : '';
    return `<div class="fiche-tete">${ic(id, 'grande')}<div><h3>${echapper(r.nom)}</h3><span class="etiquette palier-${r.palier}">${NOM_CATEGORIE[r.categorie]} · palier ${r.palier}</span></div></div>
      <p class="quantite">Dans ton sac : <b>${j.a(id)}</b></p>
      <p class="desc">${echapper(r.desc)}</p>${extra}${action}
      ${liste('Où le trouver', sources)}${sert}${liste('Sert aussi', usages.slice(0, 4))}`;
  }

  /** « tu en as 12 », sous le nom d'un objet à fabriquer (inutile pour un outil ou un équipement, qu'on n'a qu'une fois). */
  private dejaEnSac(id: string) {
    return OBJETS_UNIQUES.has(RESSOURCE[id].categorie) ? '' : `<small class="possede">tu en as ${this.jeu.a(id)}</small>`;
  }

  private ingredient(id: string, besoin: number) {
    const a = this.jeu.a(id);
    const connu = !!this.jeu.etat.decouvert[id];
    const r = a < besoin ? this.recetteConnue(id) : null;
    const nom = connu ? RESSOURCE[id].nom : '???';
    return r
      ? `<span class="ingr manque lien" data-action="aller-recette" data-id="${r.id}" title="${echapper(nom)} : clic pour aller à sa recette">${ic(id, connu ? '' : 'ombre')}${Math.min(a, 999)}/${besoin}</span>`
      : `<span class="ingr ${a >= besoin ? '' : 'manque'}" title="${echapper(nom)}">${ic(id, connu ? '' : 'ombre')}${Math.min(a, 999)}/${besoin}</span>`;
  }

  /** Une recette connue (atelier restauré, savoir appris) qui fabrique cet objet. */
  private recetteConnue(id: string) {
    const j = this.jeu;
    return RECETTES.find((r) => r.produit === id && j.etat.stations.includes(r.station) && (!r.savoir || j.etat.songes.savoirs[r.savoir])) ?? null;
  }

  private recetteVisible(r: (typeof RECETTES)[number]) {
    const j = this.jeu;
    return (j.etat.stations.includes(r.station) && (!r.savoir || j.etat.songes.savoirs[r.savoir])) || !!j.etat.decouvert[r.produit];
  }

  /** Va à une recette dans le carnet : bon onglet, recherche vidée, ligne mise en avant. */
  private allerRecette(id: string) {
    const r = RECETTE[id];
    if (!r) return;
    this.rechercheCarnet = '';
    this.carnetFaisable = false;
    this.ongletCarnet = this.jeu.etat.stations.includes(r.station) ? r.station : 'avenir';
    this.surligne = id;
    if (this.panneau !== 'carnet') this.ouvrir('carnet'); else this.rendrePanneau();
    requestAnimationFrame(() => document.getElementById(`recette-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    setTimeout(() => { if (this.surligne === id) { this.surligne = null; if (this.panneau === 'carnet') this.rendrePanneau(); } }, 2500);
  }

  basculerEpingleRecette(id: string) {
    const l = this.jeu.etat.recettesEpinglees;
    const i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1);
    else {
      if (l.length >= RECETTES_EPINGLEES_MAX) l.shift();
      l.push(id);
      this.toast(`Épinglée : ${RECETTE[id].nom ?? RESSOURCE[RECETTE[id].produit].nom}. ${this.suiviQuetes() === 'tout' ? 'Ses ingrédients restent affichés à l’écran' : 'Ses ingrédients sont avec les autres quêtes, à droite de l’écran'}.`, RECETTE[id].produit);
    }
    this.jeu.sauvegarder();
    this.rafraichir();
  }

  private surClicDroit(e: MouseEvent) {
    const ligne = (e.target as HTMLElement).closest<HTMLElement>('.recette[data-recette]');
    if (!ligne) return;
    e.preventDefault();
    const r = RECETTE[ligne.dataset.recette!];
    if (!r) return;
    const j = this.jeu;
    const etat = j.etatRecette(r);
    const prod = RESSOURCE[r.produit];
    const connu = this.recetteVisible(r);
    const epinglee = j.etat.recettesEpinglees.includes(r.id);
    const items: string[] = [];
    if (etat.ok) {
      items.push(`<button data-menu="fabriquer" data-id="${r.id}" data-n="1">${ic(r.produit)} Fabriquer</button>`);
      if (!OBJETS_UNIQUES.has(prod.categorie)) items.push(`<button data-menu="fabriquer" data-id="${r.id}" data-n="5">${ic(r.produit)} Fabriquer ×5</button>`);
    }
    if (connu && !etat.deja) items.push(`<button data-menu="epingler" data-id="${r.id}">${ic('quete')} ${epinglee ? 'Retirer l’épingle' : 'Épingler à l’écran'}</button>`);
    const manquants = Object.entries(r.entrees).filter(([id, n]) => j.a(id) < n);
    if (manquants.length) items.push('<hr>');
    for (const [id, n] of manquants) {
      const nom = j.etat.decouvert[id] ? RESSOURCE[id].nom : '???';
      const rc = this.recetteConnue(id);
      const manque = n - j.a(id);
      if (rc) items.push(`<button data-menu="aller" data-id="${rc.id}">${ic(id)} Fabriquer ${echapper(nom)} <small>il en manque ${manque}</small></button>`);
      else {
        const ou = indexObjets().sources.get(id)?.[0];
        items.push(`<div class="info">${ic(id, j.etat.decouvert[id] ? '' : 'ombre')} ${echapper(nom)} <small>il en manque ${manque}${ou && j.etat.decouvert[id] ? ` · ${echapper(ou)}` : ''}</small></div>`);
      }
    }
    if (!items.length) return;
    this.fermerMenuContextuel();
    const menu = document.createElement('div');
    menu.id = 'menu-contextuel';
    menu.innerHTML = `<h5>${connu ? `${echapper(r.nom ?? prod.nom)}${this.dejaEnSac(r.produit)}` : '???'}</h5>${items.join('')}`;
    document.body.appendChild(menu);
    const l = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = `${Math.min(e.clientX, innerWidth - l - 8)}px`;
    menu.style.top = `${Math.min(e.clientY, innerHeight - h - 8)}px`;
    menu.addEventListener('click', (ev) => {
      const b = (ev.target as HTMLElement).closest<HTMLElement>('button[data-menu]');
      if (!b) return;
      const id = b.dataset.id!;
      this.fermerMenuContextuel();
      if (b.dataset.menu === 'fabriquer') this.fabriquer(id, Number(b.dataset.n ?? 1));
      else if (b.dataset.menu === 'epingler') this.basculerEpingleRecette(id);
      else if (b.dataset.menu === 'aller') this.allerRecette(id);
    });
    this.son('bip_1', 0.3);
  }

  private fabriquer(id: string, fois: number) {
    const produit = RECETTE[id].produit;
    const avant = this.jeu.a(produit);
    if (!this.jeu.fabriquer(id, fois)) return;
    // Le nombre d'objets reçus, pas de fabrications : une recette peut en donner plusieurs d'un coup.
    const total = this.jeu.a(produit);
    const unique = OBJETS_UNIQUES.has(RESSOURCE[produit].categorie);
    this.toast(`Fabriqué : ${RESSOURCE[produit].nom}${unique ? '' : ` ×${total - avant} (tu en as ${total})`}`, produit, 'info');
  }

  private fermerMenuContextuel() { document.getElementById('menu-contextuel')?.remove(); }

  private panneauCarnet() {
    const j = this.jeu;
    const parStation = new Map<StationId, typeof RECETTES>();
    for (const r of RECETTES) {
      if (!parStation.has(r.station)) parStation.set(r.station, []);
      parStation.get(r.station)!.push(r);
    }
    const stations = [...parStation.keys()];
    const ouvertes = stations.filter((st) => j.etat.stations.includes(st));
    const faisables = (st: string) => parStation.get(st as never)!.filter((r) => j.etatRecette(r).ok).length;
    if (!this.ongletCarnet || (this.ongletCarnet !== 'avenir' && !ouvertes.includes(this.ongletCarnet as never))) {
      this.ongletCarnet = ouvertes.find((st) => faisables(st)) ?? ouvertes[0] ?? 'avenir';
    }
    const fermees = stations.filter((st) => !j.etat.stations.includes(st));
    const cherche = sansAccents(this.rechercheCarnet.trim());
    const onglets = ouvertes.map((st) => {
      const n = faisables(st);
      return `<button data-action="onglet-carnet" data-id="${st}" class="${!cherche && this.ongletCarnet === st ? 'actif' : ''}">${echapper(STATIONS[st].nom)}${n ? ` <small class="pastille">${n}</small>` : ''}</button>`;
    }).join('') + (fermees.length ? `<button data-action="onglet-carnet" data-id="avenir" class="${!cherche && this.ongletCarnet === 'avenir' ? 'actif' : ''}">À restaurer <small>${fermees.length}</small></button>` : '');
    const montrees = cherche ? stations : this.ongletCarnet === 'avenir' ? fermees : [this.ongletCarnet as (typeof stations)[number]];
    // Recherche : le nom de l'objet fabriqué ou d'un de ses ingrédients (seulement ce qui est déjà connu).
    const trouve = (r: (typeof RECETTES)[number]) => {
      if (!cherche) return true;
      const noms = [this.recetteVisible(r) ? r.nom ?? RESSOURCE[r.produit].nom : '', ...Object.keys(r.entrees).filter((id) => j.etat.decouvert[id]).map((id) => RESSOURCE[id].nom)];
      return noms.some((n) => n && sansAccents(n).includes(cherche));
    };
    let compte = 0;
    const blocs = [...parStation.entries()].filter(([st]) => montrees.includes(st)).map(([st, toutes]) => {
      const construite = j.etat.stations.includes(st);
      const recettes = toutes.filter(trouve);
      if (!recettes.length) return '';
      if (this.carnetFaisable && !recettes.some((r) => j.etatRecette(r).ok)) return '';
      const lignes = recettes.map((r) => {
        const etat = j.etatRecette(r);
        if (this.carnetFaisable && !etat.ok) return '';
        compte++;
        const prod = RESSOURCE[r.produit];
        const connu = this.recetteVisible(r);
        const epinglee = j.etat.recettesEpinglees.includes(r.id);
        return `<div class="recette ${etat.ok ? 'ok' : ''} ${etat.deja ? 'deja' : ''} ${this.surligne === r.id ? 'surligne' : ''}" id="recette-${r.id}" data-recette="${r.id}" title="Clic droit : plus d’options">
          <div class="produit" title="${echapper(prod.desc)}">${ic(r.produit, connu ? '' : 'ombre')}<span>${connu ? echapper(r.nom ?? prod.nom) : '???'}${r.quantite > 1 ? ` ×${r.quantite}` : ''}${connu ? this.dejaEnSac(r.produit) : ''}</span>${epinglee ? '<button class="epingle actif" data-action="epingler-recette" data-id="' + r.id + '" title="Épinglée à l’écran (clic pour retirer)">◆</button>' : ''}</div>
          <div class="ingrs">${Object.entries(r.entrees).map(([id, n]) => this.ingredient(id, n)).join('')}</div>
          <div class="actions">${etat.ok
            ? `<button data-action="fabriquer" data-id="${r.id}" data-n="1">Fabriquer</button>${OBJETS_UNIQUES.has(prod.categorie) ? '' : `<button data-action="fabriquer" data-id="${r.id}" data-n="5">×5</button>`}`
            : etat.deja ? `<small class="deja">✓ ${echapper(etat.raison ?? '')}</small>` : `<small>${echapper(etat.raison ?? '')}</small>`}</div>
        </div>`;
      }).join('');
      return `<section class="station ${construite ? '' : 'verrou'}"><h3>${echapper(STATIONS[st].nom)} <small>${construite ? '' : `— restaure ${echapper(STATIONS[st].lieu)}`}</small></h3>${lignes}</section>`;
    }).join('');
    const vide = cherche ? `Aucune recette connue ne contient « ${echapper(this.rechercheCarnet.trim())} ».` : 'Rien à fabriquer ici pour l’instant : il manque des ingrédients.';
    return `<h2>${ic('carnet')} Carnet d’artisan</h2>
      <div class="recherche-carnet"><input type="search" data-action="recherche-carnet" placeholder="Rechercher une recette ou un ingrédient…" value="${echapper(this.rechercheCarnet)}" autocomplete="off">${cherche ? `<small>${compte} recette${compte > 1 ? 's' : ''}</small>` : ''}</div>
      <div class="onglets defilant">${onglets}</div>
      <label class="bascule"><input type="checkbox" data-action="carnet-faisable" ${this.carnetFaisable ? 'checked' : ''}> Seulement ce que je peux fabriquer maintenant</label>
      <p class="astuce">${geste('droit', 'Appui long')} sur une recette : l’épingler à l’écran, ou aller fabriquer un ingrédient qui manque. ${entrees.mode === 'tactile' ? 'Touche' : 'Clic sur'} un ingrédient rouge souligné : sa recette.${entrees.mode === 'manette' ? ` ${glyphe('LT')} ${glyphe('RT')} : changer d’atelier.` : ''}</p>
      <div class="contenu">${blocs || `<p class="vide">${vide}</p>`}</div>`;
  }

  private panneauChantier(id: string) {
    const j = this.jeu;
    const c = CHANTIER[id];
    const etat = j.chantier(id);
    const total = c.etapes.length;
    const points = c.etapes.map((et, i) => `<span class="${i < etat.etape ? 'fait' : i === etat.etape ? 'encours' : ''}" title="${echapper(et.nom)}">${i + 1}</span>`).join('');
    let corps: string;
    if (!j.chantierAccessible(c)) {
      const pr = c.prerequis!;
      const quoi = pr.type === 'chantier' ? `Termine d’abord l’étape ${pr.etape} : ${CHANTIER[pr.chantier].nom}.`
        : pr.type === 'royaume' ? `Ouvre d’abord : ${ROYAUME[pr.royaume].nom}.`
        : pr.type === 'principale' ? `Suis d’abord l’histoire : « ${QUETES_PRINCIPALES.find((q) => q.id === pr.quete)?.titre ?? pr.quete} ».`
        : pr.type === 'victoire' ? 'Il faut d’abord vaincre le gardien d’un songe.' : `Il faut : ${RESSOURCE[pr.objet].nom}.`;
      corps = `<p class="vide">${echapper(quoi)}</p>`;
    } else if (etat.etape >= total) {
      corps = `<p class="vide">Ce bâtiment est entièrement restauré. Merci, Allumeur !</p>`;
    } else {
      const et = c.etapes[etat.etape];
      const lignes = Object.entries(et.cout).map(([res, n]) => {
        const depose = etat.depot[res] ?? 0;
        return `<div class="cout ${depose >= n ? 'fait' : ''}">${ic(res)}<span>${echapper(RESSOURCE[res].nom)}</span>${barre(depose / n, 'or')}<b>${depose}/${n}</b><small>sac : ${j.a(res)}</small></div>`;
      }).join('');
      const peutDeposer = Object.entries(et.cout).some(([res, n]) => (etat.depot[res] ?? 0) < n && j.a(res) > 0);
      corps = `<h3>Étape ${etat.etape + 1} : ${echapper(et.nom)}</h3>${lignes}
        <p class="recompense">${ic('eclat')} ${echapper(et.recompense)}</p>
        <button class="grand" data-action="deposer" data-id="${id}" ${peutDeposer ? '' : 'disabled'}>Déposer ce que j’ai</button>`;
    }
    return `<h2>${ic('chantier')} ${echapper(c.nom)}</h2><div class="contenu"><p class="desc">${echapper(c.desc)}</p><div class="etapes">${points}</div>${corps}
      <p class="petit">Lueur du Bourg : ${pct(j.lueur())} (${j.etapesFaites()} étapes restaurées)</p></div>`;
  }

  /**
   * Quête principale qui passe par un habitant (« Aider Élise… ») : on montre ce qu'il demande,
   * avec la même liste de matières que pour une recette épinglée, plutôt qu'une barre 0/1.
   */
  private detailHabitant(c: QuetePrincipale['condition']): string {
    const h = this.detailHabitantBrut(c);
    return h && `<div class="recette-hud detail-habitant">${h}</div>`;
  }

  private detailHabitantBrut(c: QuetePrincipale['condition']): string {
    if (c.type !== 'secondaire') return '';
    const j = this.jeu;
    const e = j.etat;
    const sq = QUETE_SECONDAIRE[c.quete];
    if (!sq) return '';
    const nom = echapper(PNJ[sq.pnj]?.nom ?? '');
    const etat = e.secondaires[sq.id]?.etat;
    if (etat !== 'active') return `<ul><li>${ic('carnet')}<span>Va parler à ${nom}</span></li></ul>`;
    if (j.queteSecondaireFinie(sq)) return `<ul><li class="fait-ingr">${ic('carnet')}<span>C’est prêt : va voir ${nom} !</span></li></ul>`;
    const o = sq.objectif;
    if (o.type !== 'livrer') {
      const pr = j.progresSecondaire(sq);
      return `<p>${echapper(sq.rappel)}</p>${barre(pr.fait / pr.total, 'vert')}`;
    }
    const lignes = Object.entries(o.objets).map(([id, n]) => {
      const a = j.a(id);
      return `<li class="${a >= n ? 'fait-ingr' : ''}">${ic(id, e.decouvert[id] ? '' : 'ombre')}<span>${e.decouvert[id] ? echapper(RESSOURCE[id].nom) : '???'}</span><b>${Math.min(a, 9999)}/${n}</b></li>`;
    }).join('');
    return `<ul>${lignes}</ul>`;
  }

  private panneauQuetes() {
    const j = this.jeu;
    const e = j.etat;
    const q = j.principale();
    const p = j.progresPrincipale();
    const principale = q ? `<section class="principale"><h3>${ic('quete')} ${echapper(q.titre)}</h3><p class="mira">« ${adapterTexte(echapper(q.texte))} »</p>
      <p><b>${echapper(q.objectif)}</b></p>${this.detailHabitant(q.condition) || `${barre(p.fait / p.total, 'vert')}<small>${p.fait}/${p.total}</small>`}</section>`
      : '<section class="principale"><p>Tu as terminé toutes les quêtes de cette version !</p></section>';
    const qv = j.filVilleOuvert() ? j.queteVille() : null;
    const pv = j.progresVille();
    const ville = qv ? `<section class="principale ville"><h3>${ic('sou')} Port-Fanal : ${echapper(qv.titre)}</h3><p class="mira">« ${adapterTexte(echapper(qv.texte))} »</p>
      <p><b>${echapper(qv.objectif)}</b></p>${this.detailHabitant(qv.condition) || `${barre(pv.fait / pv.total, 'or')}<small>${pv.fait}/${pv.total}</small>`}</section>`
      : j.filVilleOuvert() && j.filVilleFini() ? '<section class="principale ville"><p>Port-Fanal brille de nouveau : son histoire est finie, ses Ateliers et sa Boutique continuent.</p></section>' : '';
    // Récompense d'une quête du jour (le Collier des Cerisiers ajoute un éclat) ; le Dé du destin en relance une par jour.
    const gain = 3 + j.bonusRelique('quetes');
    const de = j.peutRelancer();
    const jour = e.journee.quetes.map((x) => `<div class="quete-jour ${x.reclamee ? 'fait' : ''}">
      <span>${echapper(x.titre)}</span>${barre(x.progres / x.cible, 'or')}<b>${x.progres}/${x.cible}</b>
      ${x.reclamee ? '<em>Réclamée</em>' : x.progres >= x.cible ? `<button data-action="reclamer" data-id="${x.id}">Réclamer (+${gain} ${ic('eclat')})</button>` : `<em>+${gain} éclats</em>`}
      ${de && !x.reclamee && x.progres < x.cible ? `<button class="relancer" data-action="relancer-quete" data-id="${x.id}" title="Le Fil du destin : une fois par jour, échange cette quête contre une autre">${ic('rel_de')} Relancer</button>` : ''}
    </div>`).join('');
    const prochain = PALIERS_SERIE.find((x) => x.jours > e.serie.jours);
    const actives = j.quetesActives();
    const secondaires = actives.map((sq) => {
      const pr = j.progresSecondaire(sq);
      const fini = pr.fait >= pr.total;
      const epinglee = e.epinglees.includes(sq.id);
      const nom = PNJ[sq.pnj]?.nom ?? '';
      return `<div class="quete-sec ${fini ? 'pret' : ''}">
        <div class="titre-sec"><b>${echapper(sq.titre)}</b> <small>${echapper(nom)}</small></div>
        <p>${fini ? `C’est prêt : va voir ${echapper(nom)} pour la rendre.` : echapper(sq.rappel)}</p>
        <div class="ligne-sec">${barre(pr.fait / pr.total, 'rose')}<b class="compte">${pr.fait}/${pr.total}</b>
        <button data-action="epingler" data-id="${sq.id}" class="${epinglee ? 'actif' : ''}" title="${epinglee ? 'Retirer du HUD' : 'Afficher dans le HUD'}">${epinglee ? '📌 Désépingler' : 'Épingler'}</button></div>
      </div>`;
    }).join('');
    const attendent = PNJS.filter((x) => j.pnjPresent(x.id) && j.queteProposee(x.id)).map((x) => echapper(x.nom));
    const rendues = QUETES_SECONDAIRES.filter((x) => e.secondaires[x.id]?.etat === 'rendue').length;
    const blocSec = `<section><h3>${ic('carnet')} Quêtes secondaires <small>${rendues} / ${QUETES_SECONDAIRES.length} rendues · ${e.epinglees.length} / ${EPINGLES_MAX} épinglées</small></h3>
      ${secondaires || '<p class="petit">Aucune quête en cours. Parle aux habitants du Bourg : une bulle « ! » au-dessus de leur tête veut dire qu’ils ont besoin de toi.</p>'}
      ${attendent.length ? `<p class="petit">${attendent.join(' et ')} ${attendent.length > 1 ? 'ont' : 'a'} quelque chose à te demander.</p>` : ''}
      <p class="petit">Les quêtes épinglées s’affichent à droite de l’écran (${EPINGLES_MAX} au plus).</p></section>`;
    return `<h2>${ic('quete')} Quêtes</h2><div class="contenu">${principale}${ville}${blocSec}
      <section><h3>${ic('serie')} Quêtes du jour <small>${jourLocal()}</small></h3>${jour}
      <p class="petit">${e.journee.bonusRecupere ? 'Coffre du jour récupéré ✓' : 'Termine les trois pour un coffre bonus de 5 éclats.'}</p></section>
      <section><h3>Flamme du Foyer : ${e.serie.jours} jour${e.serie.jours > 1 ? 's' : ''}</h3>
      <p class="petit">Réclame au moins une quête par jour pour garder la flamme. Un jour oublié est pardonné, deux l’éteignent. Record : ${e.serie.record} jours.</p>
      ${prochain ? `${barre(e.serie.jours / prochain.jours, 'rouge')}<p class="petit">Prochain palier : ${prochain.jours} jours</p>` : ''}</section></div>`;
  }

  /** Laisser une compagne se reposer, ou la rappeler. */
  private boutonCompagne(id: string) {
    return `<button data-action="compagne" data-id="${id}">${this.jeu.secrets.compagneActive(id) ? 'La laisser se reposer' : 'L’appeler'}</button>`;
  }

  /** Codex : les énigmes des royaumes visités, et ce que chaque secret trouvé a donné. */
  private ongletSecrets() {
    const j = this.jeu;
    const n = j.secrets.nombre();
    const corps = ROYAUMES.map((roy) => {
      const liste = SECRETS.filter((s) => s.royaume === roy.id);
      if (!liste.length) return '';
      const vus = liste.filter((s) => j.secrets.trouve(s.id)).length;
      const visite = j.etat.royaumesVisites.includes(roy.id);
      const fiches = liste.map((s) => {
        if (j.secrets.trouve(s.id)) return `<div class="relique-codex">${ic(s.recompense)}<div><b>${echapper(s.nom)}</b><small>${echapper(RESSOURCE[s.recompense].nom)} : ${echapper(s.effet)}</small>${s.montage ? `<small>Montage : ${echapper(s.montage.map((m) => RESSOURCE[m].nom).join(' + '))}</small>` : ''}${s.compagnon ? this.boutonCompagne(s.id) : ''}</div></div>`;
        const clair = j.etat.secrets.indices.includes(s.id) ? `<small class="indice">La Théière : ${echapper(s.indice)}</small>` : '';
        return `<div class="relique-codex secret-cache">${ic(s.recompense, 'ombre')}<div><b>???${s.montage ? ' <small class="pieces">objets à poser côte à côte : ' + s.montage.length + '</small>' : ''}</b><small>${visite ? `« ${echapper(s.enigme)} »` : 'Visite ce royaume pour lire son énigme.'}</small>${clair}</div></div>`;
      }).join('');
      return `<h3 style="color:${roy.couleur}">${echapper(roy.nom)} <small>${vus}/${liste.length}</small></h3><div class="reliques-codex secrets-codex">${fiches}</div>`;
    }).join('');
    const fini = n >= SECRETS.length;
    return `<p>${n} / ${SECRETS.length} secrets percés</p>${barre(n / SECRETS.length, 'or')}
      <p class="petit">Certains objets s’animent quand on les pose l’un contre l’autre, au Bourg ou chez toi : si l’air frémit, il manque encore une pièce. D’autres secrets attendent un geste, ou un recoin.</p>${corps}
      <div class="ensemble ${fini ? 'actif' : ''}"><b>${fini ? '✦' : '◇'} Tous les secrets</b><small>${fini ? 'Le Bourg t’a offert une statue en or à ton image.' : 'Perce-les tous : le Bourg te prépare une surprise à ta taille.'}</small></div>`;
  }

  private panneauCodex() {
    const j = this.jeu;
    const d = j.etat.decouvert;
    const onglets = (['ressources', 'reliques', 'secrets', 'creatures', 'habitants', 'lieux', 'savoirs', 'royaumes'] as const).map((o) =>
      `<button data-action="onglet" data-id="${o}" class="${this.ongletCodex === o ? 'actif' : ''}">${{ ressources: 'Ressources', reliques: 'Reliques', secrets: 'Secrets', creatures: 'Créatures', habitants: 'Habitants', lieux: 'Lieux secrets', savoirs: 'Savoirs', royaumes: 'Royaumes' }[o]}</button>`).join('');
    let corps = '';
    if (this.ongletCodex === 'ressources') {
      const liste = RESSOURCES.filter((r) => r.categorie !== 'relique' && (!r.secret || d[r.id])); // un secret ne s’annonce pas
      const vus = liste.filter((r) => d[r.id]).length;
      corps = `<p>${vus} / ${liste.length} découvertes</p>${barre(vus / liste.length, 'vert')}
        <div class="grille">${liste.map((r) => d[r.id]
          ? `<div class="case" title="${echapper(`${r.nom} — ${r.desc}`)}">${ic(r.id)}</div>`
          : `<div class="case inconnu" title="???">${ic(r.id, 'ombre')}</div>`).join('')}</div>`;
    } else if (this.ongletCodex === 'reliques') {
      const vus = RELIQUES.filter((r) => d[r.id]).length;
      corps = `<p>${vus} / ${RELIQUES.length} reliques</p>${barre(vus / RELIQUES.length, 'or')}` + ROYAUMES.map((roy) => {
        const rels = RELIQUES.filter((r) => r.royaume === roy.id);
        // Chaque relique trouvée donne son effet ; les quatre réunies éveillent le pouvoir de la collection.
        const trouvees = rels.filter((r) => d[r.id]).length;
        const ens = ENSEMBLE[roy.id];
        const complet = !!ens && trouvees === rels.length && rels.length > 0;
        const liste = rels.map((r) => d[r.id]
          ? `<div class="relique-codex">${ic(r.id)}<div><b>${echapper(RESSOURCE[r.id].nom)}</b><small>${echapper(EFFET_RELIQUE[r.id]?.texte ?? '')}</small></div></div>`
          : `<div class="relique-codex inconnu">${ic(r.id, 'ombre')}<div><b>???</b><small>Une relique se cache quelque part dans ce royaume…</small></div></div>`).join('');
        const pouvoir = ens ? `<div class="ensemble ${complet ? 'actif' : ''}"><b>${complet ? '✦' : '◇'} ${echapper(ens.nom)}</b><small>${complet ? echapper(ens.texte) : `Réunis les ${rels.length} reliques pour éveiller ce pouvoir.`}</small></div>` : '';
        return `<h3 style="color:${roy.couleur}">${echapper(roy.nom)} <small>${trouvees}/${rels.length}</small></h3><div class="reliques-codex">${liste}</div>${pouvoir}`;
      }).join('');
    } else if (this.ongletCodex === 'secrets') {
      corps = this.ongletSecrets();
    } else if (this.ongletCodex === 'creatures') {
      corps = CREATURES.filter((c) => !c.etendu || j.etendu()).map((c) => {
        const n = j.etat.creaturesApaisees[c.id] ?? 0;
        return `<div class="ligne-codex ${n ? '' : 'inconnu'}">${ic(c.essence, n ? '' : 'ombre')}<span>${n ? echapper(c.nom) : '???'}</span><small>${echapper(ROYAUME[c.royaume].nom)}</small><b>${n ? `apaisée ${n} fois` : ''}</b></div>`;
      }).join('');
    } else if (this.ongletCodex === 'habitants') {
      const vus = j.etat.pnjRencontres.filter((id) => PNJ[id]).length;
      corps = `<p>${vus} / ${PNJS.length} habitants rencontrés</p>${barre(vus / PNJS.length, 'rose')}` + PNJS.map((x) => {
        const roy = ROYAUME[x.royaume];
        const vu = j.etat.pnjRencontres.includes(x.id);
        const sesQuetes = QUETES_SECONDAIRES.filter((q) => q.pnj === x.id);
        const faites = sesQuetes.filter((q) => j.etat.secondaires[q.id]?.etat === 'rendue').length;
        const indice = !x.actif ? 'Quelqu’un vit dans ce royaume. Tu le rencontreras plus tard.'
          : j.pnjPresent(x.id) ? 'Quelqu’un t’attend près de sa maisonnette, dans le Bourg.' : 'Une maisonnette attend son habitant : la suite de l’histoire le fera venir.';
        return `<div class="royaume-codex ${vu ? '' : 'inconnu'}" style="--c:${roy.couleur}"><h3>${vu ? `${echapper(x.nom)} <small>${echapper(x.espece)}</small>` : '???'}</h3>
          <p>${echapper(vu ? x.desc : indice)}</p><small>${echapper(roy.nom)}${vu && sesQuetes.length ? ` · quêtes rendues : ${faites} / ${sesQuetes.length}` : ''}</small></div>`;
      }).join('');
    } else if (this.ongletCodex === 'lieux') {
      const ouverts = PASSAGES.filter((p) => j.passageOuvert(p.id)).length;
      corps = `<p>${ouverts} / ${PASSAGES.length} lieux secrets</p>${barre(ouverts / PASSAGES.length, 'or')}` + PASSAGES.map((p) => {
        const roy = ROYAUME[p.royaume];
        const ouvert = j.passageOuvert(p.id);
        const visite = j.etat.royaumesVisites.includes(p.royaume);
        const etat = !ouvert ? '' : j.coffreOuvert(p.id) ? 'Coffre ouvert' : 'Un coffre t’attend encore';
        return `<div class="royaume-codex ${ouvert ? '' : 'inconnu'}" style="--c:${roy.couleur}"><h3>${ouvert ? echapper(p.nom) : '???'} ${ouvert ? '' : '🔒'}</h3>
          <p>${ouvert ? echapper(p.desc) : visite ? `Un passage barré t’attend dans ce royaume : ${echapper(p.obstacle.toLowerCase())}.` : 'Un lieu fermé se cache dans ce royaume.'}</p><small>${echapper(roy.nom)}${etat ? ` · ${etat}` : ''}</small></div>`;
      }).join('');
    } else if (this.ongletCodex === 'savoirs') {
      const connus = SAVOIRS.filter((s) => j.etat.songes.savoirs[s.id]).length;
      corps = `<p>${connus} / ${SAVOIRS.length} pages de savoir, gagnées dans les Songes</p>${barre(connus / SAVOIRS.length, 'bleu')}` + SAVOIRS.map((s) => {
        const su = !!j.etat.songes.savoirs[s.id];
        return `<div class="royaume-codex ${su ? '' : 'inconnu'}" style="--c:#9d7bff"><h3>${su ? echapper(s.titre) : '???'}</h3><p>${echapper(su ? s.texte : `Pour l’apprendre : ${s.indice}`)}</p></div>`;
      }).join('');
    } else {
      corps = ROYAUMES.map((roy) => {
        const ouvert = j.etat.royaumesOuverts.includes(roy.id);
        const h = j.etat.harmonie[roy.id] ?? 0;
        return `<div class="royaume-codex ${ouvert ? '' : 'inconnu'}" style="--c:${roy.couleur}"><h3>${echapper(roy.nom)} ${ouvert ? '' : '🔒'}</h3>
          <p>${echapper(roy.desc)}</p>${ouvert ? `<label>Harmonie ${Math.floor(h)} %</label>${barre(h / 100, 'rose')}` : ''}${roy.jouable ? '' : '<small>Arrive dans une prochaine version</small>'}</div>`;
      }).join('');
    }
    return `<h2>${ic('codex')} Codex</h2><div class="onglets">${onglets}</div><div class="contenu">${corps}</div>`;
  }

  private panneauProfil() {
    const j = this.jeu;
    const e = j.etat;
    const libres = (m: MetierId) => j.pointsLibres(m);
    const onglets = [
      `<button data-action="onglet-profil" data-id="apercu" class="${this.ongletProfil === 'apercu' ? 'actif' : ''}">Aperçu</button>`,
      ...(Object.keys(METIERS) as MetierId[]).map((m) => `<button data-action="onglet-profil" data-id="${m}" class="${this.ongletProfil === m ? 'actif' : ''}">${ic(`metier:${m}`)} ${METIERS[m].nom}${libres(m) ? ` <small class="pastille">${libres(m)}</small>` : ''}</button>`),
      `<button data-action="onglet-profil" data-id="aptitudes" class="${this.ongletProfil === 'aptitudes' ? 'actif' : ''}">Aptitudes</button>`,
    ].join('');
    const tete = `<h2>${ic('profil')} Métiers et progression</h2><div class="onglets defilant">${onglets}</div>`;
    if (this.ongletProfil === 'aptitudes') return tete + `<div class="contenu">${this.blocAptitudes()}</div>`;
    if (this.ongletProfil !== 'apercu') return tete + `<div class="contenu">${this.blocTalents(this.ongletProfil)}</div>`;
    return tete + this.apercuProfil();
  }

  private blocTalents(m: MetierId) {
    const j = this.jeu;
    const depenses = j.pointsDepenses(m);
    const paliers = [0, 1, 2, 3].map((p) => {
      const ouvert = depenses >= SEUILS_PALIER[p];
      const talents = TALENTS.filter((x) => x.metier === m && x.palier === p).map((x) => {
        const rang = j.talent(x.id);
        const peut = j.peutApprendre(x.id);
        return `<div class="talent ${rang ? 'appris' : ''} ${rang >= x.rangs ? 'max' : ''}">${ic(`talent:${x.id}`)}
          <div><b>${echapper(x.nom)}</b> <small>${rang} / ${x.rangs}</small><br><small>${echapper(x.desc)}${x.rangs > 1 ? ' (par rang)' : ''}</small></div>
          <button data-action="talent" data-id="${x.id}" ${peut ? '' : 'disabled'} title="Dépenser un point">+</button></div>`;
      }).join('');
      return `<section class="palier-talents ${ouvert ? '' : 'verrou'}"><h4>Palier ${p + 1} ${ouvert ? '' : `<small>— dépense ${SEUILS_PALIER[p]} points dans cet arbre pour l’ouvrir (${depenses} / ${SEUILS_PALIER[p]})</small>`}</h4><div class="talents">${talents}</div></section>`;
    }).join('');
    const niveau = j.etat.metiers[m].niveau;
    return `<p class="desc">Chaque niveau de ${METIERS[m].nom.toLowerCase()} donne un point de talent. Points libres : <b>${j.pointsLibres(m)}</b> · dépensés : ${depenses} · niveau ${niveau}.</p>
      ${paliers}
      ${depenses ? `<button data-action="oublier-talents" data-id="${m}" class="${this.enConfirmation(`oublier:${m}`) ? 'confirmer' : ''}" ${j.a('eclat') >= PRIX_OUBLI ? '' : 'disabled'}>${this.enConfirmation(`oublier:${m}`) ? `Sûr ? Appuie encore : les points reviennent, à replacer (${PRIX_OUBLI} éclats)` : `Tout oublier et replacer (${PRIX_OUBLI} éclats)`}</button>` : ''}`;
  }

  private blocAptitudes() {
    const j = this.jeu;
    const lignes = APTITUDES.map((a) => {
      const n = j.niveauAptitude(a.id);
      const p = j.etat.aptitudes[a.id] ?? 0;
      const bas = pratiquePourNiveau(a, n), haut = pratiquePourNiveau(a, n + 1);
      const avance = n >= a.max ? 1 : (p - bas) / Math.max(1, haut - bas);
      return `<div class="metier">${ic(`aptitude:${a.id}`)}<div><label>${a.nom} <b>niv. ${n}${n >= a.max ? ' (max)' : ''}</b></label>${barre(avance, 'bleu')}
        <small>Monte en pratiquant : ${echapper(a.pratique)}.</small><small class="maitrise">${a.effets(n).map((x) => adapterTexte(echapper(x))).join(' · ')}</small></div></div>`;
    }).join('');
    return `<p class="desc">Les aptitudes montent toutes seules, à force de pratique. Pas de points à dépenser : il suffit de vivre.</p><div class="metiers">${lignes}</div>`;
  }

  private apercuProfil() {
    const j = this.jeu;
    const e = j.etat;
    const metiers = (Object.keys(METIERS) as MetierId[]).map((m) => {
      const s = e.metiers[m];
      const besoin = xpPourNiveau(s.niveau);
      const type = OUTIL_DU_METIER[m];
      const outil = type ? outilDe(type, j.palierOutil(m)) : null;
      const outilTxt = type ? ` · ${outil ? outil.nom : 'mains nues'}` : '';
      const mt = lignesMaitrise(m, s.niveau);
      const libres = j.pointsLibres(m);
      const effets = `<small class="maitrise">${mt.actifs.map(echapper).join(' · ')}${mt.prochain ? `<br><i>Prochain cap — ${echapper(mt.prochain)}</i>` : ''}${libres ? `<br><b>${libres} point${libres > 1 ? 's' : ''} de talent à dépenser</b>` : ''}</small>`;
      return `<div class="metier">${ic(`metier:${m}`)}<div><label>${METIERS[m].nom} <b>niv. ${s.niveau}</b></label>${barre(s.xp / besoin, 'vert')}<small>${s.xp} / ${besoin} XP${outilTxt}</small>${effets}</div></div>`;
    }).join('');
    const fab = Object.values(e.stats.fabriques).reduce((a, b) => a + b, 0);
    return `<div class="contenu"><div class="metiers">${metiers}</div>
      <h3>Ton parcours</h3><div class="stats">
        <div><b>${pct(j.lueur())}</b>Lueur du Bourg</div><div><b>${e.stats.recoltes}</b>récoltes</div>
        <div><b>${fab}</b>fabrications</div><div><b>${e.stats.apaisees}</b>créatures apaisées</div>
        <div><b>${e.stats.contributions}</b>objets déposés</div><div><b>${e.serie.record}</b>jours de flamme (record)</div>
        <div><b>${j.charme()}</b>charme du Bourg</div><div><b>${e.meubles.length}</b>meubles posés</div><div><b>${e.songes.stats.songes}</b>songes</div><div><b>${e.songes.stats.ombres}</b>Ombres dissipées</div>
        <div><b>${Object.keys(e.decouvert).length}</b>entrées du Codex</div><div><b>${PASSAGES.filter((p) => j.passageOuvert(p.id)).length} / ${PASSAGES.length}</b>lieux secrets</div><div><b>${e.royaumesOuverts.length} / ${ROYAUMES.length}</b>royaumes ouverts</div>
      </div></div>`;
  }

  // ─── L'Échoppe de Noisette ──────────────────────────────────────────
  private panneauEchoppe() {
    const j = this.jeu;
    const etape = j.chantier('echoppe').etape;
    const total = CHANTIER.echoppe.etapes.length;
    const comptoirs = [
      { id: 'comptoir', nom: 'Comptoir', ouvert: j.echoppeOuverte('echoppe_achat') },
      { id: 'troc', nom: 'Troc', ouvert: j.echoppeOuverte('echoppe_troc') },
      { id: 'vitrine', nom: 'Vitrine', ouvert: j.echoppeOuverte('echoppe_vitrine') },
    ];
    if (!comptoirs.find((c) => c.id === this.ongletEchoppe)?.ouvert) this.ongletEchoppe = 'comptoir';
    const onglets = comptoirs.map((c) => `<button data-action="onglet-echoppe" data-id="${c.id}" class="${this.ongletEchoppe === c.id ? 'actif' : ''}" ${c.ouvert ? '' : 'disabled'}>${c.nom}</button>`).join('');
    const eclats = j.a('eclat');
    let corps = '';
    if (this.ongletEchoppe === 'comptoir') {
      const achats = j.achatsDuJour().map((a) => {
        const r = RESSOURCE[a.ressource];
        const ok = a.reste > 0 && eclats >= a.prix;
        return `<div class="ligne-boutique">${ic(a.ressource)}<span>${a.lot} × ${echapper(r.nom)}</span><small>${a.reste > 0 ? `${a.reste} lot${a.reste > 1 ? 's' : ''} aujourd’hui` : 'épuisé'}</small>
          <button data-action="acheter" data-id="${a.ressource}" ${ok ? '' : 'disabled'}>${ic('eclat')} ${a.prix}</button></div>`;
      }).join('') || '<p class="vide">Noisette ne vend que ce que tu sais déjà récolter. Explore et forge de meilleurs outils !</p>';
      const bourse = j.bourseRestante();
      const aVendre = RESSOURCES.filter((r) => j.a(r.id) > 0 && j.prixRachat(r.id) > 0 && !OBJETS_UNIQUES.has(r.categorie))
        .sort((a, b) => j.prixRachat(b.id) - j.prixRachat(a.id) || a.nom.localeCompare(b.nom));
      const ventes = aVendre.map((r) => {
        const prix = j.prixRachat(r.id);
        const lot = prix >= 1 ? 1 : Math.round(1 / prix);
        const txt = prix >= 1 ? `${prix} éclat${prix > 1 ? 's' : ''} pièce` : `1 éclat les ${lot}`;
        return `<div class="ligne-boutique">${ic(r.id)}<span>${echapper(r.nom)} <b>${j.a(r.id)}</b></span><small>${txt}</small>
          <button data-action="vendre" data-id="${r.id}" data-n="${lot * 5}" ${bourse > 0 && j.a(r.id) >= lot ? '' : 'disabled'}>Vendre ${lot * 5 > j.a(r.id) ? 'tout' : lot * 5}</button></div>`;
      }).join('') || '<p class="vide">Rien que Noisette puisse racheter dans ton sac.</p>';
      corps = `<h3>Noisette vend</h3>${achats}
        <h3>Noisette rachète <small>— il lui reste ${bourse} éclat${bourse > 1 ? 's' : ''} aujourd’hui (sur ${ECHOPPE.bourseJour})</small></h3>${ventes}`;
    } else if (this.ongletEchoppe === 'troc') {
      const trocs = j.trocsDuJour().map((x) => {
        const ok = !x.fait && j.possede(x.donne);
        const liste = (o: Record<string, number>) => Object.entries(o).map(([id, n]) => `${ic(id)}<b>${n}</b>`).join(' ');
        return `<div class="ligne-boutique troc ${x.fait ? 'fait' : ''}"><span class="echange">${liste(x.donne)} <i>→</i> ${liste(x.recoit)}</span>
          <button data-action="troquer" data-id="${x.id}" ${ok ? '' : 'disabled'}>${x.fait ? 'Fait ✓' : 'Troquer'}</button></div>`;
      }).join('') || '<p class="vide">Aucun troc possible pour l’instant : Noisette ne propose que des matières que tu connais.</p>';
      corps = `<p class="petit">Chaque jour, de nouveaux trocs. Une maison accueillante (confort 25) en ajoute un.</p>${trocs}`;
    } else {
      const articles = j.vitrineDuJour().map((v) => {
        const nom = v.type === 'meuble' ? RESSOURCE[v.id].nom : DECORATION[v.id]?.nom ?? v.id;
        const image = v.type === 'meuble' ? ic(v.id) : this.apercuDeco(v.id);
        const genre = v.type === 'meuble' ? `Charme ${MEUBLE[v.id]?.charme ?? 0}` : v.type === 'mur' ? 'Papier peint' : 'Parquet';
        const fini = v.vendu || v.deja;
        return `<div class="ligne-boutique">${image}<span>${echapper(nom)}</span><small>${genre}</small>
          <button data-action="vitrine" data-id="${v.id}" ${!fini && eclats >= v.prix ? '' : 'disabled'}>${fini ? 'Acheté ✓' : `${ic('eclat')} ${v.prix}`}</button></div>`;
      }).join('');
      corps = `<p class="petit">La vitrine change chaque jour : meubles, papiers peints et parquets pour ta maison.</p>${articles}`;
    }
    const chantier = etape < total
      ? `<p class="petit">Prochaine étape de la boutique : « ${echapper(CHANTIER.echoppe.etapes[etape].nom)} ». <button data-action="voir-chantier" data-id="echoppe">Voir le chantier</button></p>` : '';
    return `<h2>${ic('eclat')} ${echapper(ECHOPPE.nom)} <span class="entete-sac">${ic('eclat')}<b>${eclats}</b> éclats</span></h2>
      <div class="onglets">${onglets}</div><div class="contenu boutique">${chantier}${corps}</div>`;
  }

  /** Petit aperçu d'un papier peint ou d'un parquet (tuile Solaria agrandie). */
  private apercuDeco(id: string) {
    const d = DECORATION[id];
    if (!d) return '';
    const mur = id.startsWith('mur_');
    const [c, r] = d.tuile;
    const img = mur ? 'int_murs.png' : 'int_sols.png';
    const taille = mur ? '512px 480px' : '256px 512px';
    return `<span class="apercu-deco" style="background-image:url(${asset(`assets/solaria/${img}`)});background-size:${taille};background-position:-${c * 32}px -${r * 32}px"></span>`;
  }

  // ─── Ta maison ──────────────────────────────────────────────────────
  private panneauMaison() {
    const j = this.jeu;
    const m = j.etat.maison;
    const actuel = NIVEAUX_MAISON[m.niveau];
    const suivant = j.prochainNiveauMaison();
    let agrandir = '<p class="vide">Ta maison est la plus belle du Bourg !</p>';
    if (suivant) {
      const e = j.etatAgrandissement();
      const couts = Object.entries(suivant.cout).map(([id, n]) => `<div class="cout ${j.a(id) >= n ? 'fait' : ''}">${ic(id)}<span>${echapper(RESSOURCE[id].nom)}</span>${barre(Math.min(1, j.a(id) / n), 'or')}<b>${Math.min(j.a(id), n)}/${n}</b></div>`).join('');
      agrandir = `<h3>${m.niveau === 0 ? 'Relever' : 'Agrandir'} : ${echapper(suivant.nom)}</h3><p class="desc">${echapper(suivant.desc)} <small>(pièce de ${suivant.piece.l - 2} × ${suivant.piece.h - 3} cases)</small></p>${couts}
        <button class="grand" data-action="agrandir" ${e.ok ? '' : 'disabled'}>${m.niveau === 0 ? 'Construire la cabane' : 'Agrandir la maison'}</button>${e.ok ? '' : `<small>${echapper(e.raison ?? '')}</small>`}`;
    }
    const c = j.confort();
    const p = j.palierConfort();
    const prochainSeuil = PALIERS_CONFORT.find((x) => x.seuil > c)?.seuil ?? PALIERS_CONFORT[PALIERS_CONFORT.length - 1].seuil;
    const paliers = PALIERS_CONFORT.map((x, i) => `<li class="${i <= p ? 'fait' : ''}"><b>${x.seuil}</b> ${echapper(x.nom)} — ${echapper(x.bonus)}</li>`).join('');
    const choix = (liste: typeof MURS, actif: string) => liste.map((d) => {
      const a = m.decorations.includes(d.id);
      return `<button class="choix-deco ${actif === d.id ? 'actif' : ''}" data-action="deco" data-id="${d.id}" ${a ? '' : 'disabled'} title="${echapper(a ? d.nom : `${d.nom} — à la vitrine de l’Échoppe`)}">${this.apercuDeco(d.id)}<small>${echapper(a ? d.nom : '???')}</small></button>`;
    }).join('');
    const deco = m.niveau >= 1 ? `<h3>Papier peint</h3><div class="decos">${choix(MURS, m.mur)}</div><h3>Parquet</h3><div class="decos">${choix(SOLS, m.sol)}</div>` : '';
    return `<h2>${ic('planche')} Ta maison — ${echapper(actuel.nom)}</h2><div class="contenu">
      <h3>Confort <small>${c} / ${prochainSeuil}</small></h3>${barre(Math.min(1, c / prochainSeuil), 'or')}
      <p class="petit">Le confort vient du charme des meubles posés chez toi (trois exemplaires au plus par meuble).</p><ul class="paliers">${paliers}</ul>
      ${agrandir}${deco}</div>`;
  }

  // ─── Papy Nénuphar, le pêcheur ──────────────────────────────────────
  /** Le choix du palier des Mines : au portail du Bourg, ou à la porte du haut d'un palier. */
  private panneauMines() {
    const j = this.jeu;
    const atteint = j.palierAtteint();
    const dedans = j.etat.royaume === 'mines';
    const ici = dedans ? j.palierActuel() : -1;
    // Le Flair du prospecteur révèle le palier aux filons abondants du jour.
    const riche = j.pouvoir('flair') ? palierRiche(jourLocal()) : -1;
    const lignes = PALIERS_MINES.map((p, k) => {
      const [a, b] = etagesDuPalier(k);
      const connu = k <= atteint + 1;
      const manque = k > atteint ? j.manqueAuPalier(k) : null;
      const action = k === ici ? '<span class="ici">Tu es ici</span>'
        : k <= atteint ? `<button data-action="descendre-palier" data-id="${k}">${dedans && k < ici ? 'Remonter' : 'Descendre'}</button>`
        : k === atteint + 1 ? `<span class="verrou">${manque ? `Porte scellée : ${echapper(manque.nom)}` : 'Trouve la porte au bas du palier d’avant'}</span>`
        : '<span class="verrou">Plus bas encore…</span>';
      const teinte = `#${p.roche.toString(16).padStart(6, '0')}`;
      return `<div class="palier-mine${k <= atteint ? '' : ' ferme'}${k === riche ? ' riche' : ''}" style="--teinte: ${teinte}">
        <div class="etages"><b>${a}–${b}</b><small>étages</small></div>
        <div class="texte"><b>${connu ? echapper(p.nom) : '???'}</b>${k === riche && k <= atteint ? ' <em>★ filons abondants aujourd’hui</em>' : ''}<p class="petit">${connu ? echapper(p.desc) : 'Personne n’est descendu si bas depuis longtemps.'}</p></div>
        ${action}</div>`;
    }).join('');
    const remonter = dedans ? '<button class="grand" data-action="remonter-bourg">Remonter au Bourg d’Aube</button>' : '';
    return `<h2>${ic('metier:minage')} Les Mines Profondes</h2><div class="contenu mines">
      <p class="petit">Trente étages en six paliers. Chaque palier atteint devient un point de départ ; tout en bas de chacun, une porte scellée mène plus profond.</p>
      ${remonter}<div class="paliers-mines">${lignes}</div></div>`;
  }

  private panneauMoulin() {
    const j = this.jeu;
    const au = j.etat.automates;
    const plafonds = j.plafondsMoulin();
    const stock = Object.entries(plafonds).map(([id, max]) => {
      const n = Math.floor((au.stock[id] ?? 0) + 1e-6);
      return `<div class="cout ${n >= Math.floor(max) ? 'fait' : ''}">${ic(id)}<span>${echapper(RESSOURCE[id].nom)}</span>${barre((au.stock[id] ?? 0) / max, 'or')}<b>${n}/${Math.floor(max)}</b></div>`;
    }).join('');
    const peutRamasser = Object.values(au.stock).some((q) => q >= 1 - 1e-6);
    const machines = AUTOMATES.map((a) => {
      const ouverte = j.chantier('moulin').etape >= a.etape;
      if (!ouverte) return `<div class="ligne-boutique materiel"><span><b>???</b> <small>Arrive avec l’étape ${a.etape} du moulin : « ${echapper(CHANTIER.moulin.etapes[a.etape - 1].nom)} »</small></span><span></span><span></span></div>`;
      const n = j.niveauAutomate(a.id);
      const prod = Object.entries(j.productionAutomate(a)).map(([id, q]) => `${ic(id)}<b>${Math.round(q * 10) / 10}</b>`).join(' ');
      const entree = a.transforme ? ` <small>(prend ${Object.entries(a.transforme.entree).map(([id, q]) => `${q} ${RESSOURCE[id].nom.toLowerCase()}`).join(', ')} du stock)</small>` : '';
      const cout = j.coutAmeliorationAutomate(a.id);
      const coutHtml = cout ? Object.entries(cout).map(([id, q]) => `${ic(id)}<b class="${j.a(id) >= q ? '' : 'manque'}">${q}</b>`).join(' ') : '';
      const marche = a.transforme ? `<button data-action="basculer-automate" data-id="${a.id}">${j.automateEnMarche(a.id) ? 'Arrêter' : 'Remettre en marche'}</button>` : '';
      return `<div class="ligne-boutique materiel"><span><b>${ic(a.icone)} ${echapper(a.nom)}</b> <small>niv. ${n}/5 — ${echapper(a.desc)}</small><small>Par heure : ${prod}${entree}</small>${marche}</span>
        <span class="cout-ligne">${coutHtml}</span>
        <button data-action="ameliorer-automate" data-id="${a.id}" ${cout && j.possede(cout) ? '' : 'disabled'}>${cout ? 'Améliorer' : 'Max'}</button></div>`;
    }).join('');
    const etape = j.chantier('moulin').etape;
    const suite = etape < CHANTIER.moulin.etapes.length
      ? `<p class="petit">Prochaine étape du moulin : « ${echapper(CHANTIER.moulin.etapes[etape].nom)} ». <button data-action="voir-chantier" data-id="moulin">Voir le chantier</button></p>` : '';
    const halle = j.etat.bonus.includes('halle_stock') ? '' : '<p class="petit">La Grande Halle doublera la place dans le stock.</p>';
    return `<h2>${ic('planche')} Le Moulin des automates</h2><div class="contenu">
      <p class="desc">Les automates travaillent même quand tu n’es pas là. Le stock se remplit jusqu’à ${j.etat.bonus.includes('halle_stock') ? 24 : 12} h de production, puis les machines attendent que tu passes.</p>
      <h3>Le stock</h3>${stock || '<p class="vide">Rien pour l’instant.</p>'}
      <button class="grand" data-action="ramasser-automates" ${peutRamasser ? '' : 'disabled'}>Tout ramasser</button>${halle}
      <h3>Les machines</h3>${machines}${suite}</div>`;
  }

  private panneauPecheur() {
    const j = this.jeu;
    const eau = EAUX[this.eauPeche];
    const etang = eau.id === 'etang';
    const prises = j.etat.peche.prises;
    const especes = j.especesPechees(eau.id);
    const collection = eau.poissons.map((f) => {
      const n = prises[f.id] ?? 0;
      const r = RESSOURCE[f.id];
      return `<div class="case ${n ? '' : 'inconnu'}" title="${echapper(n ? `${r.nom} — ${r.desc} (${f.min}–${f.max} m)` : `??? — entre ${f.min} et ${f.max} m`)}">${ic(f.id, n ? '' : 'ombre')}${n ? `<b class="nb">${n}</b>` : ''}</div>`;
    }).join('');
    const rec = j.recompensePecheur(eau.id);
    const prochaine = rec
      ? `<div class="ligne-boutique troc"><span>${rec.especes} espèces : ${Object.entries(rec.objets).map(([id, n]) => `${ic(id)}<b>${n}</b>`).join(' ')}</span>
        <button data-action="reclamer-pecheur" ${rec.prete ? '' : 'disabled'}>${rec.prete ? 'Recevoir' : `${especes} / ${rec.especes}`}</button></div>`
      : `<p class="vide">Tu as reçu toutes les récompenses de ${echapper(eau.pecheur.nom)}. Quelle fierté !</p>`;
    const ameliorations = AMELIORATIONS.map((a) => {
      const n = j.amelioration(a.id);
      const e = j.etatAmelioration(a.id);
      const cout = e.cout ? Object.entries(e.cout).map(([id, q]) => `${ic(id)}<b class="${j.a(id) >= q ? '' : 'manque'}">${q}</b>`).join(' ') : '';
      return `<div class="ligne-boutique materiel"><span><b>${echapper(a.nom)}</b> <small>niv. ${n}/${a.couts.length} — ${echapper(a.effet(n))}</small></span><span class="cout-ligne">${cout}</span>
        <button data-action="ameliorer-peche" data-id="${a.id}" ${e.ok ? '' : 'disabled'}>${e.cout ? 'Améliorer' : 'Max'}</button></div>`;
    }).join('');
    const etapes = CHANTIER.etang.etapes.length;
    const ponton = etang && j.chantier('etang').etape < etapes ? `<p class="petit">Le ponton n’est pas encore construit : +10 m de ligne une fois fait. <button data-action="voir-chantier" data-id="etang">Voir le chantier</button></p>` : '';
    const mot = etang ? '« Plus ton hameçon descend, plus l’étang te montre ses trésors. Évite les petits poissons à la descente, et ramasse tout à la remontée ! »'
      : eau.id === 'glace' ? '« Sous la glace, l’eau est noire et calme. Les plus beaux poissons dorment tout au fond : descends doucement. »'
      : '« La mer est profonde, moussaillon. Chaque espèce que tu remontes, je la note dans mon carnet. »';
    const materiel = etang ? `<h3>Le matériel</h3>${ameliorations}`
      : `<p class="petit">Ta canne et le matériel de Papy Nénuphar (ligne, moulinet, plomb, appât) servent ici aussi : on les améliore à l’étang du Bourg.</p>`;
    return `<h2>${ic('canne_bois')} ${echapper(eau.pecheur.nom)} <small>${echapper(eau.nom)}</small></h2><div class="contenu">
      <p class="desc">${mot}</p>
      <div class="stats"><div><b>${j.profondeurMax()} m</b>profondeur</div><div><b>${j.capacitePeche()}</b>prises par remontée</div><div><b>×${j.chanceBelles().toFixed(2).replace('.', ',')}</b>belles prises</div><div><b>${j.etat.peche.sorties}</b>sorties</div></div>
      ${ponton}
      <h3>${echapper(eau.collection)} <small>${especes} / ${eau.poissons.length}</small></h3><div class="grille-sac collection-peche">${collection}</div>
      <h3>Récompense suivante <small>${j.paliersPeche(eau.id)} / ${eau.recompenses.length}</small></h3>${prochaine}
      ${materiel}</div>`;
  }

  // ─── Les Songes ─────────────────────────────────────────────────────
  private panneauSonges() {
    const j = this.jeu;
    const e = j.etat;
    const st = e.songes.stats;
    const ouverts = j.songesOuverts();
    const intro = `<p class="desc">La nuit, les rêves du Bourg se peuplent d’Ombres. Touche une Pierre des songes pour y entrer : ton bâton runique tire tout seul,
      tu gagnes une rune ou un renfort à chaque niveau, et tu rapportes de la poussière de songe, des larmes d’ombre et des savoirs. Tu ne perds jamais rien.</p>`;
    if (!ouverts.length && !j.a('pierre_songes')) {
      return `<h2>${ic('songes')} Les Songes</h2><div class="contenu">${intro}
        <p class="vide">Fabrique une Pierre des songes à l’Autel des portails (pierre taillée ×3, fragment runique, essence florale), puis pose-la dans le Bourg.</p></div>`;
    }
    const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const art = (nom: string) => nom.replace(/^(Le|La|Les) /, (m) => m.toLowerCase());
    const choisi = SONGE[e.songes.choisi] ?? SONGES[0];
    const cartes = SONGES.map((s, i) => {
      const ouvert = ouverts.includes(s.id);
      const recette = RECETTES.find((r) => r.produit === s.pierre);
      const connue = !recette?.savoir || !!e.songes.savoirs[recette.savoir];
      const etat = ouvert ? '<span class="etat-songe ok">Pierre posée dans le Bourg</span>'
        : j.a(s.pierre) ? `<span class="etat-songe">${echapper(RESSOURCE[s.pierre].nom)} dans ton sac : pose-la</span>`
        : connue ? `<span class="etat-songe">Fabrique la ${echapper(RESSOURCE[s.pierre].nom)} à l’Autel</span>`
        : `<span class="etat-songe">Vaincs ${echapper(art(OMBRE[SONGES[i - 1]?.boss ?? s.boss].nom))} pour trouver la pierre</span>`;
      const rec = e.songes.parSonge[s.id];
      const sansFond = s.id === ABYSSE.SONGE_SANS_FOND;
      const record = sansFond
        ? (e.abysse.record ? `<small>Record : profondeur ${e.abysse.record} · ${e.abysse.descentes} descente${e.abysse.descentes > 1 ? 's' : ''}</small>` : '<small>Jamais visité</small>')
        : rec ? `<small>${rec.victoires} victoire${rec.victoires > 1 ? 's' : ''} · ${rec.tentatives} nuit${rec.tentatives > 1 ? 's' : ''} · record ${mmss(rec.meilleurTemps)}</small>` : '<small>Jamais visité</small>';
      return `<button class="carte-songe ${s.id === choisi.id ? 'choisi' : ''} ${ouvert ? '' : 'ferme'}" data-action="choisir-songe" data-id="${s.id}" title="${echapper(s.accroche)}">
        <b>${echapper(s.nom)}</b><span class="etoiles-diff">${'★'.repeat(s.difficulte)}${'☆'.repeat(Math.max(0, 5 - s.difficulte))}</span>
        <small>${echapper(s.accroche)}</small><small>${sansFond ? `Profondeurs sans fin · un gardien toutes les ${ABYSSE.PALIER_GARDIEN} · des Échos à chaque descente` : `Boss : ${echapper(OMBRE[s.boss].nom)} à ${mmss(s.tempsBoss)} · butin ×${s.butin}`}</small>${record}${etat}</button>`;
    }).join('');
    const prof = j.profilSonge();
    const emplacements = EMPLACEMENTS.map((emp) => {
      const porte = j.equipe(emp);
      const possedes = Object.entries(EQUIPEMENTS).filter(([id, x]) => x.emplacement === emp && j.a(id) > 0).map(([id]) => id);
      const choix = possedes.map((id) => `<button class="case ${id === porte ? 'choisie' : ''}" data-action="equiper" data-id="${id}" title="${echapper(`${RESSOURCE[id].nom} — ${RESSOURCE[id].desc}`)}">${ic(id)}</button>`).join('');
      return `<div class="emplacement-songe"><label>${NOM_EMPLACEMENT[emp]}</label><b>${porte ? echapper(RESSOURCE[porte].nom) : '—'}</b>
        <div class="choix">${choix || '<small>Rien à équiper : fabrique-en un dans le Carnet.</small>'}</div></div>`;
    }).join('');
    const nb = (v: number) => String(Math.round(Math.abs(v) * 10) / 10).replace('.', ',');
    const signe = (v: number) => (v >= 0 ? `+${nb(v)}` : `−${nb(v)}`);
    const extras = [prof.protection ? `−${nb(prof.protection)} % de dégâts reçus` : '', prof.esquive ? `${nb(prof.esquive)} % d’esquive` : '', prof.critique ? `${nb(prof.critique)} % de coups doubles` : '',
      prof.epines ? `${nb(prof.epines)} dégâts rendus` : '', prof.regen ? `${String(Math.round(prof.regen * 10) / 10).replace('.', ',')} PV/s` : '', prof.mana ? `${signe(prof.mana)} % de mana` : '',
      prof.zone ? `${signe(prof.zone)} % de zone` : '', prof.xp ? `${signe(prof.xp)} % de lumière` : '', prof.aimant ? `${signe(prof.aimant)} % de ramassage` : '',
      prof.chance ? `${signe(prof.chance)} % de butin` : '', prof.choix > 3 ? `${prof.choix} choix par niveau` : '', prof.relances ? `${prof.relances} relance${prof.relances > 1 ? 's' : ''}` : '',
      prof.secondeChance ? 'seconde chance' : '',
      ...Object.entries(prof.elements).filter(([, v]) => v).map(([el, v]) => `${signe(v!)} % ${NOM_ELEMENT[el as keyof typeof NOM_ELEMENT].toLowerCase()}`)].filter(Boolean);
    const resume = `<div class="stats petites"><div><b>${prof.pv}</b>PV</div><div><b>${signe(prof.degats)} %</b>dégâts</div><div><b>${signe(-prof.recharge)} %</b>recharge</div><div><b>${signe(prof.vitesse)} %</b>vitesse</div></div>
      ${extras.length ? `<p class="petit">Et aussi : ${extras.map(echapper).join(' · ')}</p>` : ''}
      ${this.resumeBaton(prof.runesDepart)}`;
    const partir = this.presPierre
      ? (ouverts.includes(choisi.id)
        ? `<button class="grand" data-action="entrer-songe">Entrer dans ${echapper(art(choisi.nom))}</button>`
        : `<p class="petit">Pour entrer dans ${echapper(art(choisi.nom))}, pose d’abord sa ${echapper(RESSOURCE[choisi.pierre].nom)} dans le Bourg.</p>`)
      : `<p class="petit">${ouverts.length ? 'Touche une de tes Pierres des songes, dans le Bourg, pour partir.' : 'Pose ta Pierre des songes dans le Bourg (Sac → Meubles).'}</p>`;
    const allumees = e.songes.constellation.length, voies = j.voiesSuivies();
    const ciel = j.lunettePosee()
      ? `<div class="resume-ciel"><span><b>${allumees}</b> étoiles allumées${voies.length ? ` · ${voies.map((v) => echapper(v.nom)).join(', ')}` : ` sur ${NB_ETOILES_LIBRES}`}</span><span>${ic('poussiere_songe')} ${j.a('poussiere_songe')}</span><button data-action="ouvrir-ciel">Regarder le ciel</button></div>`
      : `<p class="petit">La Constellation se lit à la Lunette des songes. ${e.songes.savoirs.eveil ? 'Fabrique-la à la Forge (verre, cuivre, planches, poussière de songe), puis pose-la dans le Bourg.' : `Termine un premier songe : le savoir « ${echapper(SAVOIR.eveil.titre)} » t’apprendra à la fabriquer.`}</p>`;
    return `<h2>${ic('songes')} Les Songes</h2><div class="contenu songes">
      ${intro}
      <h3>Les songes</h3><div class="songes-liste">${cartes}</div>${choisi.id === ABYSSE.SONGE_SANS_FOND ? this.blocSansFond() : this.blocVeille(choisi.id)}${partir}
      <h3>Équipement des arcanes</h3><div class="emplacements">${emplacements}</div>${resume}
      <h3>La Constellation</h3>${ciel}
      <h3>Tes nuits</h3><div class="stats"><div><b>${st.songes}</b>songes</div><div><b>${st.victoires}</b>boss vaincus</div>
        <div><b>${mmss(st.meilleurTemps)}</b>plus longue nuit</div><div><b>${st.meilleurNiveau}</b>meilleur niveau</div><div><b>${st.ombres}</b>Ombres dissipées</div>
        <div><b>${Object.keys(e.songes.savoirs).length} / ${SAVOIRS.length}</b>savoirs (Codex)</div></div></div>`;
  }

  /** Le Songe sans fond, dans le panneau des Songes : départ, Échos, et le Puits. */
  private blocSansFond() {
    const j = this.jeu, ab = j.etat.abysse;
    const departs = j.departsAbysse();
    const choix = departs.map((p) => `<button class="${p === j.departAbysse() ? 'choisi' : ''}" data-action="depart-abysse" data-id="${p}">${p}</button>`).join('');
    const attente = j.echosDuPuits();
    return `<div class="veille-songe sans-fond"><b>Départ : profondeur ${j.departAbysse()}</b>${departs.length > 1 ? `<span class="departs">${choix}</span>` : ''}
      <small>${ic('eclat_runique')} ${ABYSSE.fmt(ab.echos)} Échos · record ${ab.record || '—'}${ab.lucidite ? ` · Lucidité ${ab.lucidite}` : ''}${attente > 0 ? ` · le Puits t’attend avec ${ABYSSE.fmt(attente)} Échos` : ''}</small>
      <button data-action="ouvrir-puits">Le Puits des échos</button></div>`;
  }

  /** Le Puits des échos : améliorations sans plafond, runes élevées, Éveil, production pendant l'absence, records. */
  private panneauAbysse() {
    const j = this.jeu, ab = j.etat.abysse;
    const f = ABYSSE.fmt;
    const b = j.bonusAbysse();
    const lignes = ABYSSE.AMELIORATIONS.map((a) => {
      const n = j.niveauAbysse(a.id);
      const cout = j.coutAbysse(a.id);
      const max = a.max !== undefined ? `/${a.max}` : '';
      const suite = cout === null ? '' : ` → ${a.effet(n + 1)}`;
      return `<div class="ligne-boutique materiel"><span><b>${ic(a.icone)} ${echapper(a.nom)}</b> <small>niv. ${n}${max} — ${echapper(a.effet(n))}${echapper(suite)}</small></span>
        <span class="cout-ligne">${cout === null ? '<small>au plafond</small>' : `${ic('eclat_runique')}<b class="${ab.echos >= cout ? '' : 'manque'}">${f(cout)}</b>`}</span>
        <span class="boutons"><button data-action="acheter-abysse" data-id="${a.id}" ${cout !== null && ab.echos >= cout ? '' : 'disabled'}>+1</button><button data-action="acheter-abysse" data-id="${a.id}" data-tout="1" ${cout !== null && ab.echos >= cout ? '' : 'disabled'}>Max</button></span></div>`;
    }).join('');
    const runes = RUNES.filter((r) => j.a(r.id) > 0).map((r) => {
      const n = j.niveauRuneAbysse(r.id);
      const cout = j.coutRuneAbysse(r.id);
      const effet = r.type === 'sort' ? `dégâts ×${f(ABYSSE.forceRune(n))}` : `mana ×${f(ABYSSE.coutManaRune(n))}`;
      return `<div class="ligne-boutique materiel"><span><b>${ic(r.id)} ${echapper(r.nom)}</b> <small>niv. ${n} — ${effet}</small></span>
        <span class="cout-ligne">${ic('eclat_runique')}<b class="${ab.echos >= cout ? '' : 'manque'}">${f(cout)}</b></span>
        <span class="boutons"><button data-action="elever-rune" data-id="${r.id}" ${ab.echos >= cout ? '' : 'disabled'}>+1</button><button data-action="elever-rune" data-id="${r.id}" data-tout="1" ${ab.echos >= cout ? '' : 'disabled'}>Max</button></span></div>`;
    }).join('');
    const prod = j.productionPuits();
    const attente = j.echosDuPuits();
    const gainEveil = ABYSSE.luciditeGagnee(ab.recordCycle);
    const eveil = gainEveil > 0
      ? `<p>Ton record de ce cycle est la profondeur <b>${ab.recordCycle}</b> : un Éveil maintenant donnerait <b>+${gainEveil} Lucidité</b> (${ab.lucidite + gainEveil} en tout : dégâts ×${f(ABYSSE.lucidite.degats(ab.lucidite + gainEveil))}, PV ×${f(ABYSSE.lucidite.pv(ab.lucidite + gainEveil))}, Échos ×${f(ABYSSE.lucidite.echos(ab.lucidite + gainEveil))}).</p>
        <button class="${this.confirmeEveil ? 'danger' : ''}" data-action="eveil">${this.confirmeEveil ? 'Confirmer l’Éveil (Échos, Puits et runes élevées repartent de zéro)' : 'S’éveiller'}</button>`
      : `<p class="petit">L’Éveil s’ouvre quand tu atteins la profondeur ${ABYSSE.PROFONDEUR_EVEIL} dans un même cycle (record du cycle : ${ab.recordCycle || '—'}).</p>`;
    const descentes = ab.meilleures.length
      ? `<table class="records"><tr><th>Profondeur</th><th>Départ</th><th>Temps</th><th>Niveau</th><th>Échos</th><th>Cycle</th></tr>${ab.meilleures.map((d) => `<tr><td><b>${d.p}</b></td><td>${d.depart}</td><td>${Math.floor(d.temps / 60)}:${String(d.temps % 60).padStart(2, '0')}</td><td>${d.niveau}</td><td>${f(d.echos)}</td><td>${d.eveil + 1}</td></tr>`).join('')}</table>`
      : '<p class="vide">Aucune descente pour l’instant.</p>';
    return `<h2>${ic('eclat_runique')} Le Puits des échos</h2><div class="contenu abysse">
      <p class="desc">Sous le Puits de l’insomnie, le Songe sans fond descend sans fin. Chaque profondeur est générée à nouveau, plus dure que la précédente, avec ses altérations ; un gardien veille toutes les ${ABYSSE.PALIER_GARDIEN} profondeurs. Chaque brèche franchie rapporte des Échos, que tu changes ici en puissance, sans plafond. Les Échos ne résonnent que dans le Songe sans fond.</p>
      <div class="stats"><div><b>${f(ab.echos)}</b>Échos</div><div><b>${ab.record || '—'}</b>record</div><div><b>${ab.recordCycle || '—'}</b>record du cycle</div>
        <div><b>${ab.lucidite}</b>Lucidité</div><div><b>×${f(b.degats)}</b>dégâts</div><div><b>×${f(b.pv)}</b>PV</div><div><b>×${f(b.echos)}</b>Échos</div><div><b>${f(ab.total)}</b>Échos depuis toujours</div></div>
      <h3>Le Puits murmure</h3>
      <p class="petit">${prod > 0 ? `Même quand tu ne joues pas, le Puits garde <b>${f(prod)} Échos par heure</b> (selon ton record du cycle), jusqu’à ${ABYSSE.HEURES_PUITS} h.` : 'Descends jusqu’à la profondeur 3 pour que le Puits se mette à murmurer.'}</p>
      <button class="grand" data-action="recolter-puits" ${attente > 0 ? '' : 'disabled'}>Récolter ${attente > 0 ? `${f(attente)} Échos` : ''}</button>
      <h3>Profondeur de départ</h3>
      <p class="petit">L’Ancre de profondeur te laisse partir plus bas, de 5 en 5, jusqu’à ton record du cycle moins 4. Tu sautes les premiers Échos, mais tu vas plus loin.</p>
      <div class="departs">${j.departsAbysse().map((p) => `<button class="${p === j.departAbysse() ? 'choisi' : ''}" data-action="depart-abysse" data-id="${p}">Profondeur ${p}</button>`).join('')}</div>
      <h3>Améliorations</h3>${lignes}
      <h3>Runes élevées</h3>
      <p class="petit">Une rune de sort élevée frappe ×1,15 plus fort par niveau. Les autres runes coûtent 5 % de mana en moins par niveau (jusqu’à −65 %). Tu peux élever les runes que tu possèdes.</p>
      ${runes || '<p class="vide">Fabrique des runes pour les élever.</p>'}
      <h3>L’Éveil</h3>
      <p class="petit">L’Éveil remet à zéro tes Échos, le Puits, tes runes élevées et le record du cycle. En échange, tu gagnes de la Lucidité pour toujours : chaque point donne dégâts ×1,05, PV ×1,03 et Échos ×1,06, et ils se multiplient entre eux. Plus tu descends avant de t’éveiller, plus tu en gagnes.</p>
      ${eveil}
      <h3>Tes plus belles descentes</h3>${descentes}
      <button data-action="retour-songes">Retour aux Songes</button></div>`;
  }

  /** Veille du songe choisi : plus dur, plus de butin. */
  private blocVeille(id: SongeId) {
    const j = this.jeu;
    const max = j.veilleMaxPermise(id);
    if (max <= 0) return '<p class="petit">Vaincs le boss de ce songe pour ouvrir ses Veilles : des nuits plus dures, plus riches en éclats runiques.</p>';
    const v = j.veilleSonge(id);
    return `<div class="veille-songe"><b>Veille ${v}</b><button data-action="veille" data-id="${id}" data-n="${v - 1}" ${v <= 0 ? 'disabled' : ''}>−</button>
      <button data-action="veille" data-id="${id}" data-n="${v + 1}" ${v >= max ? 'disabled' : ''}>+</button>
      <small>${v ? `Ombres +${v * 25} % de PV, +${v * 15} % de dégâts, plus nombreuses${v >= 2 ? ', mieux armées' : ''} · éclats runiques en plus` : 'Nuit normale'} · jusqu’à ${max}</small></div>`;
  }

  /** Dans le panneau des Songes : le bâton en un coup d'œil, et la porte de l'atelier. */
  private resumeBaton(depart: string[]) {
    const j = this.jeu;
    const st = j.statsBaton();
    const cases = j.suiteRunes().map((id) => {
      const r = runeDe(id);
      return `<span class="at-case mini ${r ? '' : 'vide'}" style="${r ? `--c:${COULEUR_TYPE[r.type]}` : ''}" title="${r ? echapper(r.nom) : 'Case vide'}">${r ? ic(r.id) : ''}</span>`;
    }).join('');
    const offertes = depart.length ? `<p class="petit">Offertes au début de chaque nuit, en plus : ${depart.map((id) => echapper(runeDe(id)?.nom ?? id)).join(', ')}.</p>` : '';
    return `<div class="resume-baton"><div class="nom"><b>${echapper(st.nom)}</b><small>${st.emplacements} ${st.livre ? 'pages' : 'cases'} · ${st.sang ? 'paie en PV' : `${st.mana} mana · ${st.regen} mana/s`}</small></div>
      <div class="at-suite mini">${cases}</div><button class="grand" data-action="ouvrir-atelier">Atelier du bâton <kbd>B</kbd></button></div>${offertes}`;
  }

  /** L'atelier dans le Bourg : la réserve, ce sont les runes du sac qui ne sont pas déjà dans le bâton. */
  private modeleBourg(): ModeleAtelier {
    const j = this.jeu;
    return {
      stats: j.statsBaton(),
      suite: j.suiteRunes(),
      bonusMana: 1 + j.profilSonge().mana / 100,
      reserve: j.reservePosable(),
      fusions: j.reserveRunes().filter((x) => x.n >= 2 && coutFusion(x.id)).map((x) => {
        const f = j.peutFondre(x.id);
        return { id: x.id, n: x.n, cout: f.cout ?? {}, ok: f.ok, raison: f.raison };
      }).sort((a, b) => Number(b.ok) - Number(a.ok) || b.n - a.n),
      fondre: (id) => { j.fondreRunes(id); },
      titreReserve: 'Ta réserve de runes',
      reserveVide: 'Aucune rune libre. Grave-en dans l’onglet « Graver des runes », ou achète-en à Barnabé, le marchand de runes.',
      poser: (id, k) => { j.placerRune(id, k); },
      retirer: (k) => j.retirerRune(k),
      echanger: (a, b) => j.echangerRunes(a, b),
      vider: () => j.viderBaton(),
    };
  }

  /** Les runes qui se gravent (et la pierre vierge, d'abord). */
  private recettesRunes() {
    return RECETTES.filter((r) => r.produit === 'rune_vierge' || RESSOURCE[r.produit]?.categorie === 'rune');
  }

  /** L'Atelier du bâton : composer, graver, et tout savoir des runes. */
  private panneauAtelier() {
    const j = this.jeu;
    const gravables = this.recettesRunes().filter((r) => j.etatRecette(r).ok).length;
    const possedees = RUNES.filter((r) => j.etatRune(r.id).possedees > 0).length;
    const onglets = ([['baton', 'Le bâton'], ['ameliorer', 'Améliorer'], ['graver', 'Graver des runes'], ['runes', 'Toutes les runes']] as const).map(([id, nom]) =>
      `<button data-action="onglet-atelier" data-id="${id}" class="${this.ongletAtelier === id ? 'actif' : ''}">${nom}${id === 'graver' && gravables ? ` <small class="pastille">${gravables}</small>` : ''}${id === 'runes' ? ` <small>${possedees}/${RUNES.length}</small>` : ''}</button>`).join('');
    const corps = this.ongletAtelier === 'ameliorer' ? this.ongletAmeliorer() : this.ongletAtelier === 'graver' ? this.ongletGraver() : this.ongletAtelier === 'runes' ? this.ongletRunes() : this.ongletBaton();
    return `<h2>${ic('rune_etincelle')} Atelier du bâton</h2><div class="onglets">${onglets}</div><div class="contenu atelier-bourg">${corps}</div>`;
  }

  private ongletBaton() {
    const j = this.jeu;
    const porte = j.equipe('baton');
    const batons = [null, ...j.batonsPossedes()].map((id) => {
      const st = j.statsDuBaton(id);
      const quoi = st.sang ? 'paie en PV' : `${st.mana} mana, ${st.regen} mana/s`;
      return `<button class="at-choix-baton ${id === porte ? 'actif' : ''}" data-action="choisir-baton" data-id="${id ?? ''}"
        title="${echapper(`${st.nom} : ${st.emplacements} ${st.livre ? 'pages' : 'cases'}, ${quoi}, tir toutes les ${st.delai} ms, recharge ${st.recharge} ms${st.lancer > 1 && st.lancer < 99 ? `, ${st.lancer} sorts par tir` : ''}${st.melange ? ', mélange ses runes' : ''}${st.regle ? `. ${st.regle}` : ''}`)}">
        ${ic(id ?? 'rune_etincelle')}</button>`;
    }).join('');
    const stPorte = j.statsBaton();
    const presets = [0, 1, 2, 3].map((k) => {
      const p = j.etat.songes.presets[k] ?? null;
      const mini = p ? p.suite.filter((id): id is string => !!id).slice(0, 10).map((id) => ic(id)).join('') : '';
      return `<div class="at-preset ${p ? '' : 'vide'}"><b>${p ? echapper(p.nom) : `Suite ${k + 1}`}</b><span class="at-mini">${mini || '<small>vide</small>'}</span>
        <span class="at-preset-boutons">${p ? `<button data-action="charger-suite" data-id="${k}" title="Remet cette suite dans le bâton, avec les runes que tu as encore">Charger</button>` : ''}
        <button data-action="enregistrer-suite" data-id="${k}" title="Garde la suite actuelle du bâton ici">${p ? 'Remplacer' : 'Enregistrer'}</button></span></div>`;
    }).join('');
    const entete = `<div class="at-entete"><div class="at-batons"><label>Bâton ou livre : <b>${echapper(stPorte.nom)}</b> <small>(chacun garde sa suite)</small></label><div>${batons}</div></div>
      <div class="at-presets"><label>Suites enregistrées</label><div>${presets}</div></div></div>`;
    return htmlAtelier(this.modeleBourg(), this.uiAtelier, entete + this.blocLivre());
  }

  /** Le grimoire équipé, dans l'atelier : ses pages, qu'on réécrit avec une rune du sac. */
  private blocLivre() {
    const j = this.jeu;
    const id = j.equipe('grimoire');
    const possedes = Object.entries(EQUIPEMENTS).filter(([x, e]) => e.emplacement === 'grimoire' && j.a(x) > 0).map(([x]) => x);
    if (!possedes.length) return '';
    const livres = possedes.map((x) => `<button class="at-choix-baton ${x === id ? 'actif' : ''}" data-action="equiper" data-id="${x}" title="${echapper(RESSOURCE[x].nom)}">${ic(x)}</button>`).join('');
    if (!id) return `<div class="at-livre"><label>Livre : <b>aucun</b></label><div class="at-livre-corps"><div>${livres}</div><small>Un livre équipé ajoute une case au bâton, et la rune écrite dessus.</small></div></div>`;
    const ecrites = j.etat.songes.pages[id] ?? [null];
    const vue = this.uiAtelier.caseChoisie < 0 ? this.uiAtelier.runeVue : null;
    const aEcrire = vue && runeDe(vue) && j.runesLibres(vue) > 0 ? vue : null;
    const pages = j.pagesGrimoire().map((r, k) => `<span class="at-page"><i>Page ${k + 1}</i>${r ? `${ic(r)}<b>${echapper(runeDe(r)!.nom)}</b>` : '<b>blanche</b>'}
      ${aEcrire ? `<button data-action="ecrire-page" data-n="${k}" data-id="${aEcrire}" title="La rune entre dans le livre et y gagne un rang. Tu peux la reprendre quand tu veux.">Écrire ${echapper(runeDe(runeEcrite(aEcrire))!.nom)}</button>` : ''}
      ${ecrites[k] ? `<button data-action="ecrire-page" data-n="${k}" data-id="">Reprendre la rune</button>` : ''}</span>`).join('');
    const cout = j.coutPage();
    const plus = cout ? `<span class="at-page"><button data-action="ajouter-page" ${j.possede(cout) ? '' : 'disabled'}>Ajouter une page</button>${Object.entries(cout).map(([x, n]) => this.ingredient(x, n)).join('')}</span>` : '';
    return `<div class="at-livre"><label>Livre : <b>${echapper(RESSOURCE[id].nom)}</b> <small>Chaque page ajoute une case au bâton et offre sa rune : range-la où tu veux.</small></label>
      <div class="at-livre-corps"><div>${livres}</div>${pages}${plus}</div>
      ${aEcrire ? '' : '<small>Pour réécrire une page, clique une rune de ta réserve. Dans un livre, une rune gagne un rang.</small>'}</div>`;
  }

  /** Améliorer le bâton qu'on tient : dégâts, mana, cadence, cases, puis l'Éveil. */
  private ongletAmeliorer() {
    const j = this.jeu, st = j.statsBaton(), niveaux = j.niveauxBaton();
    const lignes = AMELIORATIONS_BATON.map((a) => {
      const e = j.etatAmeliorationBaton(a.id);
      const points = `<span class="pips">${'<i class="on"></i>'.repeat(e.niveau)}${'<i></i>'.repeat(a.max - e.niveau)}</span>`;
      return `<div class="recette at-amelio ${e.ok ? 'ok' : ''}"><div class="produit">${ic(a.icone)}<span>${a.nom}${points}<small>${e.niveau ? `Maintenant : ${a.effet(e.niveau, st)}` : 'Pas encore travaillé'}</small></span></div>
        <div class="ingrs">${e.cout ? `<b>${a.effet(e.niveau + 1, st)}</b>${Object.entries(e.cout).map(([id, n]) => this.ingredient(id, n)).join('')}` : ''}</div>
        <div class="actions">${e.ok ? `<button class="grand" data-action="ameliorer-baton" data-id="${a.id}">Améliorer</button>` : `<small>${echapper(e.raison ?? '')}</small>`}</div></div>`;
    }).join('');
    return `<p class="desc">Tu travailles <b>${echapper(st.nom)}</b> (${niveauxTravailles(niveaux)} niveaux). Chaque bâton et chaque livre de sorts garde ses propres améliorations : pour en travailler un autre, prends-le dans l’onglet « Le bâton ».</p>
      <div class="stats petites"><div><b>${st.emplacements}</b>${st.livre ? 'pages' : 'cases'}</div><div><b>${st.sang ? 'PV' : st.mana}</b>mana</div><div><b>${st.delai} ms</b>entre deux tirs</div><div><b>×${String(Math.round((st.force ?? 1) * 100) / 100).replace('.', ',')}</b>dégâts</div></div>${lignes}`;
  }

  private ongletGraver() {
    const j = this.jeu;
    const groupes = new Map<string, typeof RECETTES>();
    for (const r of this.recettesRunes()) {
      const t = r.produit === 'rune_vierge' ? 'vierge' : runeDe(r.produit)?.type ?? 'sort';
      if (!groupes.has(t)) groupes.set(t, []);
      groupes.get(t)!.push(r);
    }
    const blocs = (['vierge', ...ORDRE_TYPES] as const).map((t) => {
      const liste = (groupes.get(t) ?? []).filter((r) => !this.graverFaisable || j.etatRecette(r).ok)
        .sort((a, b) => a.niveau - b.niveau || RESSOURCE[a.produit].nom.localeCompare(RESSOURCE[b.produit].nom));
      if (!liste.length) return '';
      const lignes = liste.map((r) => {
        const etat = j.etatRecette(r);
        const rune = runeDe(r.produit);
        const prod = RESSOURCE[r.produit];
        const infos = rune ? `${NOM_TYPE[rune.type]} · ${rune.mana >= 0 ? `${rune.mana} mana` : `rend ${-rune.mana} mana`} · ${'★'.repeat(rune.rarete)}` : 'la base de toutes les runes';
        return `<div class="recette at-gravure ${etat.ok ? 'ok' : ''} ${this.surligne === r.id ? 'surligne' : ''}" id="recette-${r.id}" style="${rune ? `--c:${COULEUR_TYPE[rune.type]}` : ''}">
          <div class="produit" title="${echapper(prod.desc)}">${ic(r.produit)}<span>${echapper(rune?.nom ?? prod.nom)}${r.quantite > 1 ? ` ×${r.quantite}` : ''}<small>${infos} · tu en as ${j.a(r.produit)}</small></span></div>
          <div class="ingrs">${Object.entries(r.entrees).map(([id, n]) => this.ingredient(id, n)).join('')}</div>
          <div class="actions">${etat.ok
            ? `<button data-action="fabriquer" data-id="${r.id}" data-n="1">Graver</button><button data-action="fabriquer" data-id="${r.id}" data-n="5">×5</button>`
            : `<small>${echapper(etat.raison ?? '')}</small>`}</div></div>`;
      }).join('');
      const titre = t === 'vierge' ? 'Pierres runiques vierges' : NOM_TYPES[t as TypeRune];
      return `<section class="station"><h3 style="${t === 'vierge' ? '' : `color:${COULEUR_TYPE[t as TypeRune]}`}">${titre}</h3>${lignes}</section>`;
    }).join('');
    return `<p class="astuce">Chaque rune se grave sur une pierre runique vierge, à l’Autel des portails ou à la Bibliothèque. Les plus rares demandent des éclats runiques (Ombres majeures, gardiens des songes). Un ingrédient rouge souligné : clique pour aller à sa recette.</p>
      <label class="bascule"><input type="checkbox" data-action="graver-faisable" ${this.graverFaisable ? 'checked' : ''}> Seulement ce que je peux graver maintenant</label>
      ${blocs || '<p class="vide">Rien à graver pour l’instant : il manque des ingrédients.</p>'}`;
  }

  /** Toutes les runes du jeu : possédées, gravables, ou à débloquer (et comment). */
  private ongletRunes() {
    const j = this.jeu;
    const etats = new Map(RUNES.map((r) => [r.id, j.etatRune(r.id)]));
    const possedees = RUNES.filter((r) => etats.get(r.id)!.possedees > 0).length;
    const gravables = RUNES.filter((r) => etats.get(r.id)!.ok).length;
    const groupes = ORDRE_TYPES.map((t) => {
      const tuiles = RUNES.filter((r) => r.type === t).map((r) => {
        const e = etats.get(r.id)!;
        const cls = e.possedees ? 'possedee' : e.ok ? 'gravable' : 'verrou';
        const rang = Math.max(1, j.rangMaxRune(r.id));
        return `<button class="at-rune cat ${cls} ${this.runeCatalogue === r.id ? 'vue' : ''}" data-action="voir-rune" data-id="${r.id}" style="--c:${COULEUR_TYPE[r.type]}"
          title="${echapper(`${r.nom} : ${e.possedees ? `tu en as ${e.possedees}` : e.raison}`)}">${ic(rang > 1 ? `${r.id}@${rang}` : r.id)}${e.possedees ? `<small>${e.possedees}</small>` : e.ok ? '<i class="marque">✓</i>' : ''}</button>`;
      }).join('');
      return `<div class="at-groupe"><h4 style="color:${COULEUR_TYPE[t]}">${NOM_TYPES[t]}</h4><div class="at-tuiles">${tuiles}</div></div>`;
    }).join('');
    const vue = this.runeCatalogue ? RUNE[this.runeCatalogue] : null;
    let fiche = `<div class="at-fiche vide"><p><b>Toutes les runes</b></p><p>Clique une rune pour voir ce qu’elle fait et comment l’obtenir.</p>
      <ul><li><b class="possedee">Couleur vive</b> : tu l’as (le chiffre dit combien).</li><li><b>✓</b> : tu peux la graver maintenant.</li><li><b>Grisée</b> : à débloquer (atelier à restaurer, niveau d’Arcanes, savoir des Songes, ingrédients, ou Barnabé).</li></ul></div>`;
    if (vue) {
      const e = etats.get(vue.id)!;
      const rangs = e.rangs.map((n, k) => (n ? `${n} au rang ${CHIFFRE_RANG[k + 1]}` : '')).filter(Boolean).join(', ');
      const rc = e.recette;
      const obtenir = rc
        ? `<h4>Graver</h4><p class="petit">${echapper(STATIONS[rc.station].nom)} · ${METIERS[rc.metier].nom} niveau ${rc.niveau}</p>
          <div class="ingrs">${Object.entries(rc.entrees).map(([id, n]) => this.ingredient(id, n)).join('')}</div>
          ${e.ok ? `<button data-action="fabriquer" data-id="${rc.id}" data-n="1">Graver</button>` : `<p class="petit alerte">${echapper(e.raison)}</p>`}`
        : `<h4>Obtenir</h4><p class="petit">${echapper(e.raison)}</p>`;
      const r2 = runeDe(`${vue.id}@2`);
      const rangsTxt = r2 ? `<p class="petit">Rangs : ${RUNES_PAR_FUSION} runes pareilles se fondent en une du rang au-dessus (onglet « Le bâton », ou chez Barnabé), jusqu’au rang ${CHIFFRE_RANG[RANG_MAX]}. Aux rangs III et V, elle s’éveille : ${echapper((runeDe(`${vue.id}@3`)?.desc.match(/Éveillée : (.*)$/)?.[1] ?? 'un effet bien plus fort').replace(/\.$/, ''))}.</p>` : '';
      fiche = ficheRune(vue, `<p class="petit">${e.possedees ? `Tu en as : ${rangs}.` : 'Tu n’en as aucune.'}</p>${obtenir}${rangsTxt}`);
    }
    return `<div class="at-catalogue-tete"><span><b>${possedees}</b> / ${RUNES.length} runes possédées</span><span><b>${gravables}</b> à graver maintenant</span>
        <span class="legende"><i class="l-possedee"></i> possédée <i class="l-gravable"></i> gravable <i class="l-verrou"></i> à débloquer</span></div>
      <div class="at-catalogue"><div class="at-groupes">${groupes}</div>${fiche}</div>
      <details class="reactions"><summary>Réactions élémentaires</summary>
        <p class="petit">Un coup de givre, de braise, de foudre ou de nature laisse une marque de sa couleur sur l’Ombre pendant 3 s. Un coup d’un autre élément la fait réagir. La lumière ne réagit pas.</p>
        ${REACTIONS.map((r) => `<div class="reaction"><b>${r.elements.map((el) => `<i style="color:#${COULEUR_ELEMENT[el].toString(16).padStart(6, '0')}">${NOM_ELEMENT[el]}</i>`).join(' + ')} : ${echapper(r.nom)}</b><span>${echapper(r.desc)}</span></div>`).join('')}
      </details>`;
  }

  /** Barnabé, le marchand de runes : acheter, revendre, fondre trois runes en une plus forte. */
  private panneauRunier() {
    const j = this.jeu;
    const prix = (p: Record<string, number>) => Object.entries(p).map(([id, n]) => this.ingredient(id, n)).join('');
    const gain = (p: Record<string, number>) => Object.entries(p).map(([id, n]) => `<span class="ingr">${ic(id)}+${n}</span>`).join('');
    const nomRune = (id: string) => { const r = runeDe(id)!; return `${echapper(r.nom)}<small>${NOM_TYPE[r.type]} · ${'★'.repeat(r.rarete)}${r.rang && r.rang > 1 ? ` · rang ${CHIFFRE_RANG[r.rang]}` : ''}</small>`; };
    const ligne = (id: string, milieu: string, action: string, ok: boolean) => {
      const r = runeDe(id)!;
      return `<div class="recette at-offre ${ok ? 'ok' : ''}" style="--c:${COULEUR_TYPE[r.type]}"><div class="produit" title="${echapper(r.desc)}">${ic(id)}<span>${nomRune(id)}</span></div>
        <div class="ingrs">${milieu}</div><div class="actions">${action}</div></div>`;
    };
    let corps = '';
    if (this.ongletRunier === 'acheter') {
      const offres = j.etalRunier();
      const achat = (o: (typeof offres)[number]) => {
        const ok = j.possede(o.prix);
        return ligne(o.id, prix(o.prix), `<button data-action="acheter-rune" data-id="${o.id}" ${ok ? '' : 'disabled'}>Acheter</button><small>tu en as ${j.etatRune(baseRune(o.id)).possedees}</small>`, ok);
      };
      const etal = offres.filter((o) => !o.rarete);
      corps = `<h3>Ses raretés</h3><p class="petit">Des runes qu’on ne grave nulle part. Toujours là, jamais en solde.</p>${offres.filter((o) => o.rarete).map(achat).join('')}
        <h3>L’étal du jour <small>−${Math.round(REMISE_ETAL * 100)} %, change chaque jour</small></h3>
        ${etal.length ? etal.map(achat).join('') : '<p class="vide">Barnabé ne vend en solde que des runes que tu sais déjà graver. Restaure l’Autel des portails et monte en Arcanes.</p>'}`;
    } else if (this.ongletRunier === 'revendre') {
      const libres = j.reserveRunes().filter((x) => x.libres > 0);
      corps = `<p class="petit">Barnabé rachète les runes qui ne sont pas dans ton bâton, pour un tiers environ de leur valeur.</p>
        ${libres.length ? libres.map((x) => ligne(x.id, gain(rachatRune(x.id)), `<button data-action="vendre-rune" data-id="${x.id}">Vendre 1</button><small>${x.libres} libre${x.libres > 1 ? 's' : ''}</small>`, true)).join('')
          : '<p class="vide">Aucune rune libre à revendre : celles de ton bâton restent à toi.</p>'}`;
    } else {
      const candidats = j.reserveRunes().filter((x) => x.n > 0 && coutFusion(x.id)).sort((a, b) => b.n - a.n || runeDe(a.id)!.nom.localeCompare(runeDe(b.id)!.nom));
      corps = `<p class="petit">Donne ${RUNES_PAR_FUSION} runes pareilles et quelques éclats : elles se fondent en une rune du rang au-dessus, jusqu’au rang V. Un sort de rang II frappe ×1,7, un rang V ×7. Tu peux aussi le faire toi-même, dans l’Atelier du bâton (B).</p>
        ${candidats.length ? candidats.map((x) => {
          const p = j.peutFondre(x.id);
          const produit = produitFusion(x.id);
          const milieu = `<span class="ingr ${x.n >= RUNES_PAR_FUSION ? '' : 'manque'}">${ic(x.id)}${Math.min(x.n, 99)}/${RUNES_PAR_FUSION}</span>${prix(coutFusion(x.id)!)}<span class="fleche">→</span>${ic(produit)}<b>${echapper(runeDe(produit)!.nom)}</b>`;
          return ligne(x.id, milieu, p.ok ? `<button data-action="fondre-rune" data-id="${x.id}">Fondre</button>` : `<small>${echapper(p.raison ?? '')}</small>`, p.ok);
        }).join('') : '<p class="vide">Tu n’as pas encore de rune à fondre.</p>'}`;
    }
    const onglets = ([['acheter', 'Acheter'], ['revendre', 'Revendre'], ['fondre', 'Fondre']] as const).map(([id, nom]) =>
      `<button data-action="onglet-runier" data-id="${id}" class="${this.ongletRunier === id ? 'actif' : ''}">${nom}</button>`).join('');
    return `<h2>${ic('rune_etoile')} ${echapper(PNJ[PNJ_RUNIER]?.nom ?? 'Barnabé')}, marchand de runes</h2>
      <p class="desc">« Des runes, des runes ! Trois pareilles et je t’en fonds une plus belle. Celles qui dorment dans ton sac, je les reprends. »</p>
      <div class="onglets">${onglets}</div><div class="contenu runier">${corps}
      <p class="petit">${ic('poussiere_songe')} ${j.a('poussiere_songe')} poussière de songe · ${ic('eclat_runique')} ${j.a('eclat_runique')} éclats runiques · ${ic('larme_ombre')} ${j.a('larme_ombre')} larmes d’ombre · <button data-action="ouvrir-atelier">Atelier du bâton</button></p></div>`;
  }

  private panneauOffrandes() {
    const e = this.jeu.etat;
    const auj = e.offrandes.parJour[jourLocal()] ?? 0;
    const journal = e.offrandes.journal.slice(0, 12).map((o) => `<li><b>${echapper(o.titre || o.type)}</b> <small>${echapper(o.source)} · ${o.date}</small><br><em>${echapper(o.effet)}</em></li>`).join('');
    return `<h2>${ic('offrande')} Offrandes</h2><div class="contenu">
      <p class="desc">Ce que tu accomplis dans ta vraie vie nourrit le Bourg. Chaque offrande donne de l’<b>Inspiration</b> (+50 % d’XP pendant 10 min), du souffle et un éclat. Jamais de pénalité si tu n’en fais pas.</p>
      <p>Aujourd’hui : <b>${auj}</b> / ${OFFRANDES_RECOMPENSEES_PAR_JOUR} offrandes récompensées</p>${barre(auj / OFFRANDES_RECOMPENSEES_PAR_JOUR, 'rose')}
      <h3>Offrir à la main</h3>
      <div class="offrir">
        <input id="offrande-titre" maxlength="60" placeholder="Ce que tu as fait (facultatif)">
        <button data-action="offrir" data-id="tache">J’ai fini une tâche</button>
        <button data-action="offrir" data-id="focus">J’ai fait une session de concentration</button>
        <button data-action="offrir" data-id="habitude">J’ai tenu une habitude</button>
        <button data-action="offrir" data-id="sport">J’ai bougé</button>
      </div>
      <h3>Depuis une autre application</h3>
      <p class="petit">Importe un fichier JSON d’offrandes (un objet ou une liste) produit par ton agenda, ta liste de tâches ou un script. Format : <code>{"id":"todo-1234","source":"todo","type":"tache","titre":"Rapport envoyé"}</code>. Chaque <code>id</code> n’est compté qu’une fois.</p>
      <label class="fichier">Importer un fichier…<input type="file" id="offrande-fichier" accept=".json,application/json"></label>
      <h3>Journal</h3><ul class="journal">${journal || '<li class="vide">Aucune offrande pour l’instant.</li>'}</ul></div>`;
  }

  private panneauOptions() {
    const o = this.jeu.etat.options;
    const choix = (cle: string, actuel: string, valeurs: [string, string][]) =>
      valeurs.map(([id, nom]) => `<button data-action="affichage" data-cle="${cle}" data-id="${id}" class="${actuel === id ? 'actif' : ''}">${nom}</button>`).join('');
    return `<h2>${ic('options')} Options</h2><div class="contenu">
      <label class="option">Musique <input type="range" min="0" max="1" step="0.05" value="${o.musique}" data-option="musique"></label>
      <label class="option">Sons <input type="range" min="0" max="1" step="0.05" value="${o.sons}" data-option="sons"></label>
      <label class="option">Distance de la caméra <input type="range" min="0" max="${NIVEAUX_ZOOM.length - 1}" step="1" value="${Math.max(0, NIVEAUX_ZOOM.findIndex((n) => n.valeur === (o.zoom ?? 1)))}" data-option="zoom"><b class="valeur-zoom">${NIVEAUX_ZOOM.find((n) => n.valeur === (o.zoom ?? 1))?.nom ?? 'Normale'}</b></label>
      <p class="petit">Éloigne ou rapproche la vue du jeu (dans le Bourg, les royaumes, les Mines et les Songes). L’interface garde sa taille.</p>
      <h3>Affichage</h3>
      <div class="choix-tactile">Notifications :${choix('notifications', o.notifications, [['auto', 'Auto'], ['discretes', 'Discrètes'], ['completes', 'Complètes']])}</div>
      <p class="petit">Discrètes : une seule à la fois, petite, en haut de l’écran. Auto : discrètes sur téléphone et tablette, complètes à l’ordinateur.</p>
      <div class="choix-tactile">Me prévenir pour :${FAMILLES_NOTIFS.map((f) => { const oui = !o.notifsMasquees.includes(f.id); return `<button data-action="famille-notif" data-id="${f.id}" class="${oui ? 'actif' : ''}" aria-pressed="${oui}">${oui ? '✓' : '✗'} ${f.nom}</button>`; }).join('')}</div>
      <p class="petit">Touche une famille pour la couper. Tout reste noté dans le Codex, les Quêtes et les Succès, et les réponses à tes gestes s’affichent toujours.</p>
      <div class="choix-tactile">Quêtes à l’écran :${choix('suiviQuetes', o.suiviQuetes, [['auto', 'Auto'], ['tout', 'Toutes'], ['principale', 'Principale seule'], ['reduit', 'Réduites']])}</div>
      <div class="choix-tactile">Jauges à l’écran :${choix('jauges', o.jauges, [['auto', 'Auto'], ['tout', 'Complètes'], ['reduit', 'Réduites']])}</div>
      <p class="petit">Auto : réduit sur téléphone et tablette, complet à l’ordinateur. Pendant le jeu, touche une carte réduite pour l’ouvrir ou la refermer.</p>
      <h3>Aide</h3>
      <div class="choix-tactile">Flèche vers l’habitant de la quête :${[true, false].map((x) => `<button data-action="fleche-quete" data-id="${x ? 'oui' : 'non'}" class="${(o.flecheQuete !== false) === x ? 'actif' : ''}">${x ? 'Affichée' : 'Masquée'}</button>`).join('')}</div>
      <p class="petit">Quand ta quête te demande d’aller voir quelqu’un, une petite flèche au bord de l’écran montre où il se trouve.</p>
      <h3>Ton personnage</h3>
      <div class="choix-heros">${HEROS.map((h) => `<button data-action="heros" data-id="${h.id}" class="${o.heros === h.id ? 'actif' : ''}" title="${h.desc}"><img src="${asset(h.portrait)}" alt=""><span>${h.nom}</span></button>`).join('')}</div>
      <p class="petit">${HEROS_PAR_ID[o.heros ?? 'lapin'].desc} Le même héros t’accompagne partout : Bourg, royaumes, Mines et Songes.</p>
      ${this.jeu.pouvoir('fleurs') ? `<div class="choix-tactile">Pétales sous tes pas :${[true, false].map((x) => `<button data-action="petales" data-id="${x ? 'oui' : 'non'}" class="${(o.petales !== false) === x ? 'actif' : ''}">${x ? 'Affichés' : 'Masqués'}</button>`).join('')}</div>
      <p class="petit">Le pouvoir « Le Chœur du Bois » les fait naître quand tu marches. Même masqués, tout ce qui se cueille repousse deux fois plus vite.</p>` : ''}
      <h3>Commandes</h3>
      <div class="commandes">
        <div><b>Clavier et souris</b><p class="petit">Se déplacer : ZQSD, WASD ou flèches · Agir : E ou Espace (garde la touche pour récolter en continu) · Ranger, déplacer : R · Après le phare, aménager l’île (vue du dessus) : M · Élan : Maj · Foyer : H · Sac I · Artisanat C · Quêtes J · Succès G · Codex K · Métiers P · Songes N · Bâton B · Offrandes O · Fermer Échap · Dans les Mines : Espace saute · Dans un songe : Tab ouvre l’atelier, V accélère (×1, ×2, ×5), Échap met en pause.</p></div>
        <div><b>Manette</b><p class="petit">Stick gauche ou croix : se déplacer · ${glyphe('A')} agir (garde-le pour récolter) · ${glyphe('B')} annuler, revenir · ${glyphe('Y')} ranger, déplacer · ${glyphe('RB')} élan · ${glyphe('START')} menu (rouvre le dernier panneau) · ${glyphe('SELECT')} Foyer · ${glyphe('LB')} aménager l’île (après le phare) · Dans les panneaux : croix pour choisir, ${glyphe('A')} valider, ${glyphe('X')} comme un clic droit, ${glyphe('LB')} ${glyphe('RB')} panneau voisin, ${glyphe('LT')} ${glyphe('RT')} onglet voisin, stick droit pour défiler · Dans les Mines : ${glyphe('A')} saute, ${glyphe('X')} agit · Dans un songe : ${glyphe('A')} élan, ${glyphe('Y')} atelier, ${glyphe('X')} accéléré, ${glyphe('START')} pause.</p></div>
        <div><b>Tactile</b><p class="petit">Pose le pouce gauche n’importe où dans le bas à gauche : un joystick apparaît. Le gros bouton à droite agit (il dit quoi : Couper, Parler…). ☰ ouvre le menu. Dans les panneaux, l’appui long fait le clic droit. Dans un songe, le bouton à côté de l’horloge accélère la nuit.</p>
          <div class="choix-tactile">Commandes tactiles :${(['auto', 'oui', 'non'] as PreferenceTactile[]).map((x) => `<button data-action="tactile" data-id="${x}" class="${this.tactile.preference === x ? 'actif' : ''}">${{ auto: 'Auto', oui: 'Toujours', non: 'Jamais' }[x]}</button>`).join('')}
          ${pleinEcranPossible() ? '<button data-action="plein-ecran">Plein écran</button>' : ''}</div></div>
      </div>
      <h3>Sauvegarde</h3>
      <p class="petit">Le jeu se sauvegarde tout seul dans ce navigateur.</p>
      <button data-action="exporter">Exporter ma sauvegarde</button>
      <label class="fichier">Importer une sauvegarde…<input type="file" id="sauvegarde-fichier" accept=".json,application/json"></label>
      <button data-action="recommencer" class="danger ${this.enConfirmation('recommencer') ? 'confirmer' : ''}">${this.enConfirmation('recommencer') ? 'Sûr ? Appuie encore : tout est effacé (exporte d’abord ta sauvegarde)' : 'Recommencer de zéro'}</button>
      <h3>Crédits</h3>
      <p class="petit">Graphismes : World of Solaria par Jamie Brownhill, Sprout Lands par Cup Nooble, HUGE pixelart asset pack par s4m_ur4i (Mines), HAS Creature Pack et HAS Overworld par Aleksandr Makarov (élémentaires, sable) · Icônes : Shikashi’s Fantasy Icons Pack, RPG Items - Retro Pack par Blodyavenger, Ultimate RPG Icon Pack par Penzilla, Time Fantasy Icons par finalbossblues · Bulles : RPG Asset Pack 2 par cottoncandynapalm · Interface de la pêche : Paper UI System par Humble Pixel · Songes : 16x16 DungeonTileset II par 0x72 (CC0) · Musique : JRPG Pack #4 [Calm] par Juhani Junkala (CC0) · Sons : Kenney (CC0), Cup Nooble · Police : Pixelify Sans (OFL) · Moteur : Phaser 4. Détails dans docs/CREDITS.md.</p></div>`;
  }

  // ─── Actions ────────────────────────────────────────────────────────
  private surClic(e: Event) {
    const b = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null;
    if (!b) return;
    const j = this.jeu;
    const id = b.dataset.id ?? '';
    if (this.villeUI.clic(b.dataset.action ?? '', id, b)) return;
    if (this.succesUI.clic(b.dataset.action ?? '', id)) return;
    switch (b.dataset.action) {
      case 'fermer': this.fermer(); break;
      case 'onglet-carnet': this.ongletCarnet = id; this.rechercheCarnet = ''; this.rendrePanneau(); this.son('bip_1', 0.3); break;
      case 'onglet-echoppe': this.ongletEchoppe = id as typeof this.ongletEchoppe; this.rendrePanneau(); this.son('bip_1', 0.3); break;
      case 'acheter': this.toast(j.acheter(id).message, id, 'info'); break;
      case 'vendre': this.toast(j.vendre(id, Number(b.dataset.n ?? 1)).message, 'eclat', 'info'); break;
      case 'troquer': this.toast(j.troquer(id).message, undefined, 'info'); break;
      case 'vitrine': this.toast(j.acheterVitrine(id).message, undefined, 'info'); break;
      case 'voir-chantier': this.ouvrirChantier(id); break;
      case 'agrandir': if (j.agrandirMaison()) this.rendrePanneau(); break;
      case 'deco': j.choisirDecoration(id); this.rendrePanneau(); break;
      case 'ramasser-automates': {
        const pris = j.ramasserAutomates();
        const texte = Object.entries(pris).map(([r, n]) => `${n} ${RESSOURCE[r].nom.toLowerCase()}`).join(', ');
        this.toast(texte ? `Tu ramasses : ${texte}.` : 'Le stock est vide.', 'planche', 'info');
        break;
      }
      case 'ameliorer-automate': this.toast(j.ameliorerAutomate(id).message, 'planche', 'info'); break;
      case 'basculer-automate': j.basculerAutomate(id); break;
      case 'ameliorer-peche': if (j.ameliorer(id as AmeliorationId)) this.toast('Papy Nénuphar règle ton matériel. Croâ !', 'canne_bois', 'info'); break;
      case 'reclamer-pecheur': { const mot = j.reclamerPecheur(this.eauPeche); if (mot) this.dialogue(EAUX[this.eauPeche].pecheur.nom, mot); break; }
      case 'fleche-quete': j.etat.options.flecheQuete = id === 'oui'; j.sauvegarder(); this.son('bip_1', 0.4); this.rendrePanneau(); break;
      case 'affichage': {
        const o = j.etat.options;
        if (b.dataset.cle === 'notifications') { o.notifications = id as typeof o.notifications; this.pileDiscrete.vider(); }
        else if (b.dataset.cle === 'suiviQuetes') o.suiviQuetes = id as typeof o.suiviQuetes;
        else o.jauges = id as typeof o.jauges;
        j.sauvegarder(); this.son('bip_1', 0.4); this.rafraichir();
        break;
      }
      case 'famille-notif': {
        const o = j.etat.options;
        o.notifsMasquees = o.notifsMasquees.includes(id) ? o.notifsMasquees.filter((x) => x !== id) : [...o.notifsMasquees, id];
        this.pileDiscrete.vider();
        j.sauvegarder(); this.son('bip_1', 0.4); this.rendrePanneau();
        break;
      }
      case 'petales': j.etat.options.petales = id === 'oui'; j.sauvegarder(); this.son('bip_1', 0.4); this.rendrePanneau(); break;
      case 'heros': j.etat.options.heros = id as HerosId; j.sauvegarder(); j.bus.emit('heros'); this.son('bip_1', 0.4); this.rendrePanneau(); break;
      case 'boire': j.boire(id); break;
      case 'fabriquer': this.fabriquer(id, Number(b.dataset.n ?? 1)); break;
      case 'aller-recette': this.allerRecette(id); break;
      case 'onglet-profil': this.ongletProfil = id as typeof this.ongletProfil; this.rendrePanneau(); this.son('bip_1', 0.3); break;
      case 'talent': j.apprendreTalent(id); break;
      case 'oublier-talents': if (this.confirme(`oublier:${id}`)) j.oublierTalents(id as MetierId); break;
      case 'ouvrir-atelier': this.ouvrir('atelier'); break;
      case 'onglet-atelier': this.ongletAtelier = id as typeof this.ongletAtelier; this.uiAtelier.message = ''; this.rendrePanneau(); this.son('bip_1', 0.3); break;
      case 'onglet-runier': this.ongletRunier = id as typeof this.ongletRunier; this.rendrePanneau(); this.son('bip_1', 0.3); break;
      case 'choisir-baton': {
        const porte = j.equipe('baton');
        if (!id) { if (porte) j.equiper(porte); }
        else if (id !== porte) j.equiper(id);
        this.uiAtelier.caseChoisie = -1;
        break;
      }
      case 'charger-suite': j.chargerSuite(Number(id)); this.uiAtelier.caseChoisie = -1; this.son('bip_1', 0.3); break;
      case 'enregistrer-suite': j.enregistrerSuite(Number(id)); break;
      case 'voir-rune': this.runeCatalogue = this.runeCatalogue === id ? null : id; this.rendrePanneau(); this.son('bip_1', 0.25); break;
      case 'graver-faisable': this.graverFaisable = (b as HTMLInputElement).checked; this.rendrePanneau(); break;
      case 'acheter-rune': j.acheterRune(id); break;
      case 'vendre-rune': j.vendreRune(id); break;
      case 'fondre-rune': j.fondreRunes(id); break;
      case 'ameliorer-baton': j.ameliorerBaton(id as AmeliorationBaton); break;
      case 'ecrire-page': j.ecrirePage(Number(b.dataset.n), id || null); this.uiAtelier.runeVue = null; break;
      case 'ajouter-page': j.ajouterPage(); break;
      case 'veille': j.choisirVeille(id as SongeId, Number(b.dataset.n)); break;
      case 'epingler-recette': this.basculerEpingleRecette(id); break;
      case 'deposer': {
        const n = j.contribuer(id);
        if (n) this.toast(`${n} objet${n > 1 ? 's' : ''} déposé${n > 1 ? 's' : ''} au chantier.`, 'chantier', 'info');
        break;
      }
      case 'reclamer': j.reclamerQuete(id); break;
      case 'relancer-quete': j.relancerQuete(id); this.son('bip_1', 0.4); break;
      case 'onglet': this.ongletCodex = id as typeof this.ongletCodex; this.rendrePanneau(); break;
      case 'filtre-sac': this.filtreSac = id as FiltreSac; this.selectionSac = null; this.rendrePanneau(); this.son('bip_1', 0.3); break;
      case 'choisir': this.selectionSac = id; this.rendrePanneau(); this.son('bip_1', 0.3); break;
      case 'poser': this.fermer(); j.bus.emit('placer', id); break;
      case 'equiper': j.equiper(id); break;
      case 'conque': this.fermer(); this.message(j.secrets.soufflerConque()); break;
      case 'compagne': j.secrets.basculerCompagne(id); this.son('blup_1', 0.4); this.rendrePanneau(); break;
      case 'epingler': { const r = j.epingler(id); if (r.message) this.toast(r.message, undefined, 'info'); break; }
      case 'choisir-songe': j.etat.songes.choisi = id as SongeId; this.son('bip_1', 0.3); this.rendrePanneau(); break;
      case 'ouvrir-ciel': this.ouvrirCiel(); break;
      case 'ouvrir-puits': this.confirmeEveil = false; this.ouvrir('abysse'); break;
      case 'retour-songes': this.ouvrir('songes'); break;
      case 'depart-abysse': j.choisirDepartAbysse(Number(id)); this.son('bip_1', 0.3); this.rendrePanneau(); break;
      case 'acheter-abysse': j.acheterAbysse(id as ABYSSE.AmeliorationId, b.dataset.tout === '1'); this.rendrePanneau(); break;
      case 'elever-rune': j.eleverRune(id, b.dataset.tout === '1'); this.rendrePanneau(); break;
      case 'recolter-puits': j.recolterPuits(); this.rendrePanneau(); break;
      case 'eveil':
        if (!this.confirmeEveil) { this.confirmeEveil = true; this.rendrePanneau(); break; }
        this.confirmeEveil = false;
        j.eveiller();
        this.rendrePanneau();
        break;
      case 'carnet-faisable': this.carnetFaisable = (b as HTMLInputElement).checked; this.rendrePanneau(); break;
      case 'entrer-songe': { const s = j.etat.songes.choisi; this.fermer(); j.bus.emit('songe:entrer', s); break; }
      case 'descendre-palier': this.fermer(); j.bus.emit('mines:descendre', Number(id)); break;
      case 'remonter-bourg': this.fermer(); j.bus.emit('mines:remonter'); break;
      case 'offrir': {
        const titre = ($('#offrande-titre') as HTMLInputElement)?.value.trim();
        j.recevoirOffrande({ id: `manuel-${Date.now()}`, source: 'manuel', type: id as Offrande['type'], titre: titre || undefined });
        break;
      }
      case 'exporter': {
        const blob = new Blob([JSON.stringify(j.etat, null, 1)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `lueur-sauvegarde-${jourLocal()}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        break;
      }
      case 'recommencer':
        if (this.confirme('recommencer')) {
          j.recommencer();
          location.reload();
        }
        break;
      case 'tactile': this.tactile.choisir(id as PreferenceTactile); this.rendrePanneau(); break;
      case 'plein-ecran': pleinEcran(); break;
    }
  }

  private surSaisie(e: Event) {
    const el = e.target as HTMLInputElement;
    if (this.villeUI.saisie(el)) return;
    if (el.dataset.action === 'recherche-carnet') {
      this.rechercheCarnet = el.value;
      const pos = el.selectionStart ?? el.value.length;
      this.rendrePanneau();
      const nouveau = document.querySelector<HTMLInputElement>('#panneau [data-action="recherche-carnet"]');
      if (nouveau) { nouveau.focus(); nouveau.setSelectionRange(pos, pos); }
      return;
    }
    const opt = el.dataset.option as 'musique' | 'sons' | 'zoom' | undefined;
    if (!opt) return;
    if (opt === 'zoom') {
      const niveau = NIVEAUX_ZOOM[Number(el.value)] ?? NIVEAUX_ZOOM[2];
      this.jeu.etat.options.zoom = niveau.valeur;
      const etiquette = el.parentElement?.querySelector('.valeur-zoom');
      if (etiquette) etiquette.textContent = niveau.nom;
    } else this.jeu.etat.options[opt] = Number(el.value);
    this.jeu.bus.emit('options');
    this.jeu.sauvegarder();
  }

  private async surFichier(e: Event) {
    const el = e.target as HTMLInputElement;
    const f = el.files?.[0];
    if (!f) return;
    const texte = await f.text();
    let donnees: unknown;
    try { donnees = JSON.parse(texte); } catch { this.toast('Ce fichier n’est pas un JSON valide.', undefined, 'info'); return; }
    if (el.id === 'offrande-fichier') {
      const liste = Array.isArray(donnees) ? donnees : [donnees];
      let ok = 0;
      for (const o of liste) if (this.jeu.recevoirOffrande(o as Offrande).ok) ok++;
      this.toast(`${ok} offrande${ok > 1 ? 's' : ''} importée${ok > 1 ? 's' : ''} sur ${liste.length}.`, 'offrande', 'offrande');
    } else if (el.id === 'sauvegarde-fichier') {
      if (confirm('Remplacer ta partie actuelle par cette sauvegarde ?')) {
        this.jeu.importerSauvegarde(texte);
      }
    }
    el.value = '';
  }
}
