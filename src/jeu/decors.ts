// Les décors qui servent, côté règles et sans Phaser : usages du jour, bannières, puits, tables, autel, alchimie, courrier.
// Le Jeu en garde une instance (jeu.decors). Contenu : src/data/decors.ts. Effets à l'écran : src/monde/decors.ts.
import {
  BANNIERES, BANQUET, BONUS_BANNIERE, BOUGIES, CHALEUR, DECORS_UTILES, DISTRIBUTEURS, FAVEURS_AUTEL, FONTAINE, FORCE_CHAUDRON, LECTURE,
  LETTRES, LINGE, OBJETS_DU_JOUR, OFFRANDES_AUTEL, PUITS, REPAS, TAUX_ALCHIMIE, VEILLE_LANTERNE, VOEU_ETOILE,
  type EffetNuit, type FaveurAutelId, type FonctionDecor, type Lettre, type TailleOffrande,
} from '../data/decors.ts';
import { RESSOURCE, RESSOURCES } from '../data/ressources.ts';
import type { MetierId } from '../data/types.ts';
import type { EtatDecors, MeublePose } from './etat.ts';
import type { Jeu } from './jeu.ts';
import { jourLocal } from './outils.ts';

const MINUTE = 60_000;
const PLAFOND_INSPIRATION = 120 * MINUTE;
/** Ce qu'un geste a donné : `ok` s'il s'est passé quelque chose, `gain` pour ce qui s'envole. */
export interface Geste { ok: boolean; message: string; gain?: { id: string; n: number } }

const minuscule = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

export class Decors {
  private jeu: Jeu;
  constructor(jeu: Jeu) { this.jeu = jeu; }

  private get etat(): EtatDecors {
    const e = this.jeu.etat.decors;
    const auj = jourLocal();
    if (e.jour !== auj) { e.jour = auj; e.faits = {}; }
    return e;
  }
  /** Combien de fois cela a servi aujourd'hui. */
  fois(cle: string) { return this.etat.faits[cle] ?? 0; }
  private servir(cle: string) { this.etat.faits[cle] = this.fois(cle) + 1; }
  private pose(id: string) { return this.jeu.etat.meubles.some((m) => m.id === id && !m.eteint); }
  private rendreSouffle(n: number) {
    const avant = this.jeu.etat.souffle;
    this.jeu.etat.souffle = Math.max(avant, Math.min(this.jeu.souffleMax(), avant + n));
    return Math.floor(this.jeu.etat.souffle - avant);
  }
  private inspirer(minutes: number) { this.jeu.ajouterEffet('inspiration', minutes * MINUTE, PLAFOND_INSPIRATION); }
  /** La première matière déjà connue de la liste ; à défaut, la dernière si `sinon` n'est pas donné. */
  private don(liste: [string, number][], sinon?: [string, number]) {
    const [id, n] = liste.find(([r]) => this.jeu.etat.decouvert[r]) ?? sinon ?? liste[liste.length - 1];
    return { id, n };
  }

  // ─── Effets permanents tant que le décor est posé ───────────────────
  /** Une cheminée qui brûle : le souffle revient plus vite. */
  chaleur() { return this.pose('cheminee') ? CHALEUR : 1; }
  banniereHissee(): string | null {
    const b = this.etat.banniere;
    return b && this.pose(b) ? b : null;
  }
  bonusBanniere(metier: MetierId): number {
    const b = this.banniereHissee();
    if (!b) return 0;
    const { metiers } = BANNIERES[b];
    return metiers === 'tous' || metiers.includes(metier) ? BONUS_BANNIERE : 0;
  }
  hisser(id: string): Geste {
    const descend = this.banniereHissee() === id;
    this.etat.banniere = descend ? null : id;
    this.jeu.changer();
    return { ok: true, message: descend ? 'Tu redescends la bannière.' : `La bannière flotte : ${BANNIERES[id].texte}.` };
  }
  basculerLampe(m: MeublePose) {
    if (m.eteint) delete m.eteint; else m.eteint = true;
    this.jeu.changer();
  }

  // ─── La prochaine nuit : autel, linge, lanterne ─────────────────────
  effetsNuit(): EffetNuit {
    const total: EffetNuit = {};
    const ajouter = (e: EffetNuit, fois = 1) => { for (const [k, v] of Object.entries(e) as [keyof EffetNuit, number][]) total[k] = (total[k] ?? 0) + v * fois; };
    const { faveur, linge } = this.etat.nuit;
    const f = faveur && FAVEURS_AUTEL.find((x) => x.id === faveur.id);
    if (f) ajouter(f.effet, OFFRANDES_AUTEL[faveur.taille].force);
    if (linge) ajouter(LINGE);
    if (this.pose('lanterne_onirique')) ajouter(VEILLE_LANTERNE);
    return total;
  }
  /** Ce qui veille sur la prochaine nuit, en clair (panneau des Songes, fenêtre de l'autel). */
  motsNuit(): string[] {
    const { faveur, linge } = this.etat.nuit;
    const f = faveur && FAVEURS_AUTEL.find((x) => x.id === faveur.id);
    return [
      f ? `Faveur de ${f.nom} (${f.texte(OFFRANDES_AUTEL[faveur.taille].force)})` : '',
      linge ? `Linge propre (+${LINGE.pv} PV, +${LINGE.vitesse} % de vitesse)` : '',
      this.pose('lanterne_onirique') ? `Lanterne onirique (−${VEILLE_LANTERNE.protection} % de dégâts reçus)` : '',
    ].filter(Boolean);
  }
  faveur() { return this.etat.nuit.faveur ?? null; }
  /** Une nouvelle offrande remplace la faveur en attente. */
  offrir(id: FaveurAutelId, taille: TailleOffrande): Geste {
    const f = FAVEURS_AUTEL.find((x) => x.id === id), o = OFFRANDES_AUTEL[taille];
    if (!f || !o) return { ok: false, message: '' };
    const deja = this.faveur();
    if (deja?.id === id && deja.taille === taille) return { ok: false, message: 'L’autel a déjà accordé cette faveur.' };
    if (!this.jeu.possede(o.cout)) return { ok: false, message: 'Il manque de quoi faire cette offrande.' };
    for (const [r, n] of Object.entries(o.cout)) this.jeu.retirer(r, n);
    this.etat.nuit.faveur = { id, taille };
    this.jeu.bus.emit('son', 'flute_3');
    this.jeu.changer();
    this.jeu.sauvegarder();
    return { ok: true, message: `Les cristaux chantent. Faveur de ${f.nom} pour ta prochaine nuit : ${f.texte(o.force)}.` };
  }
  decrocherLinge(): Geste {
    if (this.etat.nuit.linge) return { ok: false, message: 'Ta tenue propre est prête pour la prochaine nuit.' };
    if (this.fois('corde_linge')) return { ok: false, message: 'Le linge sèche encore. Reviens demain.' };
    this.servir('corde_linge');
    this.etat.nuit.linge = true;
    this.jeu.changer();
    return { ok: true, message: `Ça sent le vent et le savon : +${LINGE.pv} PV et +${LINGE.vitesse} % de vitesse pour ta prochaine nuit.` };
  }
  /** Au réveil, la faveur et le linge ont fait leur temps. */
  nuitFinie() { this.etat.nuit = {}; }

  // ─── Alchimie et chaudron ───────────────────────────────────────────
  /** Les essences connues des royaumes (l'étincelle de Port-Fanal n'en est pas une : elle fait tourner les Ateliers). */
  essences() { return RESSOURCES.filter((r) => r.categorie === 'essence' && r.royaume !== 'ville' && this.jeu.etat.decouvert[r.id]).map((r) => r.id); }
  transmuter(de: string, vers: string, fois = 1): Geste {
    const connues = this.essences();
    const n = Math.min(fois, Math.floor(this.jeu.a(de) / TAUX_ALCHIMIE));
    if (de === vers || !connues.includes(de) || !connues.includes(vers)) return { ok: false, message: '' };
    if (n < 1) return { ok: false, message: `Il faut ${TAUX_ALCHIMIE} × ${RESSOURCE[de].nom}.` };
    this.jeu.retirer(de, n * TAUX_ALCHIMIE);
    this.jeu.ajouter(vers, n);
    this.jeu.bus.emit('son', 'bing_1');
    return { ok: true, message: `${n * TAUX_ALCHIMIE} × ${minuscule(RESSOURCE[de].nom)} deviennent ${n} × ${minuscule(RESSOURCE[vers].nom)}.` };
  }
  tisanes() { return RESSOURCES.filter((r) => r.categorie === 'tisane' && this.jeu.a(r.id) > 0).map((r) => r.id); }
  boireAuChaudron(id: string) { this.jeu.boire(id, FORCE_CHAUDRON); }

  // ─── Les tables ─────────────────────────────────────────────────────
  mets() { return Object.keys(REPAS).filter((id) => this.jeu.a(id) > 0); }
  manger(id: string): Geste {
    const j = this.jeu;
    if (!REPAS[id] || j.a(id) < 1) return { ok: false, message: '' };
    if (j.etat.souffle >= j.souffleMax()) return { ok: false, message: 'Tu n’as plus faim : ton souffle est au maximum.' };
    j.retirer(id, 1);
    const n = this.rendreSouffle(REPAS[id]);
    j.bus.emit('son', 'blup_1');
    return { ok: true, message: `Miam ! +${n} de souffle.` };
  }
  /** Ce que mangerait un banquet : les mets qu'on a en assez grand nombre, les plus fournis d'abord. */
  menuBanquet() { return this.mets().filter((id) => this.jeu.a(id) >= BANQUET.parMets).sort((a, b) => this.jeu.a(b) - this.jeu.a(a)).slice(0, BANQUET.mets); }
  banquetDonne() { return this.fois('banquet') > 0; }
  banqueter(table: string): Geste {
    const minutes = BANQUET.minutes[table], menu = this.menuBanquet();
    if (!minutes) return { ok: false, message: '' };
    if (this.banquetDonne()) return { ok: false, message: 'Tout le monde a trop mangé. Reviens demain.' };
    if (menu.length < BANQUET.mets) return { ok: false, message: `Il faut ${BANQUET.mets} mets différents, ${BANQUET.parMets} de chaque.` };
    for (const id of menu) this.jeu.retirer(id, BANQUET.parMets);
    this.servir('banquet');
    this.rendreSouffle(1e4);
    this.inspirer(minutes);
    this.jeu.bus.emit('son', 'flute_1');
    this.jeu.changer();
    return { ok: true, message: `Tout le Bourg a mangé, sauf Mira, qui a surveillé le feu. Inspiration pendant ${minutes} minutes !` };
  }

  // ─── Boire, lire, fouiller, arroser ─────────────────────────────────
  /** Quand le puits se remplit (ms). */
  etatPuits() { return this.etat.puits; }
  boirePuits(): Geste {
    const j = this.jeu, reste = this.etat.puits - Date.now();
    if (j.etat.souffle >= j.souffleMax()) return { ok: false, message: 'L’eau est claire et bien fraîche. Tu n’as pas soif.' };
    if (reste > 0) return { ok: false, message: `Le seau remonte vide. L’eau revient dans ${Math.ceil(reste / MINUTE)} min.` };
    this.etat.puits = Date.now() + PUITS.minutes * MINUTE;
    const n = this.rendreSouffle(PUITS.souffle);
    j.changer();
    return { ok: true, message: `Une longue gorgée d’eau fraîche : +${n} de souffle.` };
  }
  /** Première lecture du jour au lutrin ou à l'étagère (null : déjà faite). */
  lire(ou: 'lutrin' | 'livres' | 'cristal'): string | null {
    if (this.fois(ou)) return null;
    this.servir(ou);
    if (ou === 'livres') { this.inspirer(LECTURE.minutesLivres); this.jeu.changer(); return `Une bonne page pour commencer : Inspiration pendant ${LECTURE.minutesLivres} minutes.`; }
    this.jeu.gagnerXp('arcanes', ou === 'lutrin' ? LECTURE.xpLutrin : LECTURE.xpCristal);
    return ou === 'lutrin' ? 'Le grimoire tourne sa page du jour : un peu d’XP d’arcanes.' : 'La note résonne jusque dans ton bâton : un peu d’XP d’arcanes.';
  }
  /** Ce meuble peut-il encore donner quelque chose aujourd'hui ? */
  sertEncore(m: MeublePose) {
    const o = OBJETS_DU_JOUR[m.id];
    return !!o && m.servi !== jourLocal() && this.fois(m.id) < o.max;
  }
  seServir(m: MeublePose): Geste {
    const o = OBJETS_DU_JOUR[m.id];
    if (!o) return { ok: false, message: '' };
    if (!this.sertEncore(m)) {
      const mot = m.servi !== jourLocal() && o.plante ? 'Celle-ci se contente de te regarder : trois récoltes par jour et par sorte de plante.' : o.deja[Math.floor(Math.random() * o.deja.length)];
      return { ok: false, message: mot };
    }
    m.servi = jourLocal();
    this.servir(m.id);
    const gain = this.don(o.dons);
    this.jeu.ajouter(gain.id, gain.n);
    return { ok: true, message: o.fait, gain };
  }

  // ─── La boîte aux lettres ───────────────────────────────────────────
  courrier() { return !this.fois('courrier'); }
  ouvrirCourrier(): { lettre: Lettre; gain: { id: string; n: number } } | null {
    if (!this.courrier()) return null;
    const e = this.etat;
    // Les lettres se suivent dans l'ordre ; on saute celles des habitants qu'on n'a pas encore rencontrés.
    for (let k = 1; k <= LETTRES.length; k++) {
      const rang = (e.lettre + k) % LETTRES.length, lettre = LETTRES[rang];
      if (lettre.de !== 'mira' && !this.jeu.etat.pnjRencontres.includes(lettre.de)) continue;
      e.lettre = rang;
      this.servir('courrier');
      const gain = this.don(lettre.don, ['eclat', 2]);
      this.jeu.ajouter(gain.id, gain.n);
      return { lettre, gain };
    }
    return null;
  }

  // ─── Les décors des îles (`cle` : royaume et numéro sur la carte) ───
  bougiesAllumees() { return this.fois('bougies'); }
  toucher(fonction: FonctionDecor, cle: string, graine: number): Geste {
    const d = DECORS_UTILES[fonction];
    const mot = d.mots[graine % Math.max(1, d.mots.length)] ?? '';
    if (fonction === 'arbre_etoile') {
      if (this.fois('voeu')) return { ok: false, message: 'Un vœu par jour : l’étoile y travaille encore.' };
      this.servir('voeu');
      this.inspirer(VOEU_ETOILE);
      this.jeu.changer();
      return { ok: true, message: mot };
    }
    if (this.fois(cle)) return { ok: false, message: fonction === 'stele' || fonction === 'bonhomme' || fonction === 'chat_neige' ? mot : 'Plus rien aujourd’hui.' };
    this.servir(cle);
    if (fonction === 'stele') { this.jeu.gagnerXp('arcanes', LECTURE.xpStele); return { ok: true, message: mot }; }
    if (fonction === 'bougie') {
      this.servir('bougies');
      const n = this.bougiesAllumees();
      this.jeu.changer();
      if (n !== BOUGIES.n) return { ok: true, message: n < BOUGIES.n ? `Une petite flamme de plus dans la brume (${n}/${BOUGIES.n}).` : '' };
      const [id, q] = BOUGIES.don;
      this.jeu.ajouter(id, q);
      return { ok: true, message: `${n} flammes veillent dans la brume. Un esprit passe, et laisse un merci.`, gain: { id, n: q } };
    }
    if (!d.dons) return { ok: true, message: mot };
    const [id, n] = d.dons;
    this.jeu.ajouter(id, n, 'recolte');
    return { ok: true, message: mot, gain: { id, n } };
  }

  // ─── Port-Fanal ─────────────────────────────────────────────────────
  acheterDistributeur(quoi: keyof typeof DISTRIBUTEURS): Geste {
    const d = DISTRIBUTEURS[quoi], j = this.jeu;
    if (j.a('sou') < d.prix) return { ok: false, message: `La machine clignote : il faut ${d.prix} sous.` };
    if (!d.minutes && j.etat.souffle >= j.souffleMax()) return { ok: false, message: 'Tu n’as pas faim : ton souffle est au maximum.' };
    j.retirer('sou', d.prix);
    const n = this.rendreSouffle(d.souffle);
    if (d.minutes) this.inspirer(d.minutes);
    j.changer();
    return { ok: true, message: `Clonk ! Voilà ${d.nom}.${n ? ` +${n} de souffle.` : ''}${d.minutes ? ` Inspiration pendant ${d.minutes} minutes.` : ''}` };
  }
  jeterUnSou(): Geste {
    const j = this.jeu;
    if (this.fois('fontaine')) return { ok: false, message: 'Un sou par jour suffit : le puits n’est pas une tirelire.' };
    if (j.a('sou') < FONTAINE.prix) return { ok: false, message: 'Il te faudrait un sou à jeter dans l’eau.' };
    this.servir('fontaine');
    j.retirer('sou', FONTAINE.prix);
    if (Math.random() < FONTAINE.chanceSous) {
      j.ajouter('sou', FONTAINE.sous);
      return { ok: true, message: 'Plouf ! Le puits te rend la monnaie, et largement.', gain: { id: 'sou', n: FONTAINE.sous } };
    }
    this.inspirer(FONTAINE.minutes);
    j.changer();
    return { ok: true, message: `Plouf ! Tu te sens d’humeur à réussir : Inspiration pendant ${FONTAINE.minutes} minutes.` };
  }
  fouillerPoubelle(cle: string): Geste {
    if (this.fois(cle)) return { ok: false, message: 'Tu as déjà tout trié ici.' };
    this.servir(cle);
    const gain = { id: 'ferraille', n: 2 };
    this.jeu.ajouter(gain.id, gain.n, 'recolte');
    return { ok: true, message: 'Un peu de métal bon à refondre. La ville te remercie.', gain };
  }
}
