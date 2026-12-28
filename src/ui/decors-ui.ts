// Les fenêtres des décors qui servent : autel de cristal, table d'alchimie, chaudron, tables, horloges, poteau et armoire.
// Elles s'ouvrent dans #panneau comme les autres (Échap, manette et tactile compris). Règles : src/jeu/decors.ts.
import '../decors.css';
import { BANQUET, FAVEURS_AUTEL, OFFRANDES_AUTEL, REPAS, TAUX_ALCHIMIE, type FaveurAutelId, type TailleOffrande } from '../data/decors.ts';
import { HEROS, type HerosId } from '../data/heros.ts';
import { MEUBLE } from '../data/meubles.ts';
import { ROYAUMES } from '../data/monde.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { niveauMaree } from '../data/rivage.ts';
import type { RoyaumeId } from '../data/types.ts';
import { asset } from '../assets.ts';
import type { Jeu } from '../jeu/jeu.ts';
import { urlIcone } from './icones.ts';

const echapper = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ic = (id: string, cls = '') => `<img class="ic ${cls}" src="${urlIcone(id)}" alt="">`;
const MINUTE = 60_000;
const duree = (ms: number) => {
  const min = Math.max(1, Math.ceil(ms / MINUTE));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
};

export type PanneauDecor = `decor:${string}`;
export const estPanneauDecor = (p: string): p is PanneauDecor => p.startsWith('decor:');

export interface HoteDecors {
  redessiner(): void;
  toast(texte: string, icone?: string): void;
  fermer(): void;
}

export class DecorsUI {
  private taille: TailleOffrande = 'petite';
  private source: string | null = null;

  constructor(private jeu: Jeu, private son: (cle: string, v?: number) => void, private hote: HoteDecors) {}

  rendre(p: PanneauDecor): string {
    const [, quoi, id] = p.split(':');
    switch (quoi) {
      case 'autel': return this.autel();
      case 'alchimie': return this.alchimie();
      case 'chaudron': return this.chaudron();
      case 'table': return this.table(id);
      case 'horloge': return this.horloge();
      case 'poteau': return this.poteau();
      default: return this.armoire();
    }
  }

  private cout(c: Record<string, number>) {
    return Object.entries(c).map(([id, n]) => `<span class="dc-cout ${this.jeu.a(id) >= n ? '' : 'manque'}">${ic(id)}${this.jeu.a(id)}/${n}</span>`).join('');
  }

  private autel() {
    const d = this.jeu.decors, o = OFFRANDES_AUTEL[this.taille], active = d.faveur();
    const riche = this.jeu.possede(o.cout);
    const tailles = (Object.keys(OFFRANDES_AUTEL) as TailleOffrande[]).map((t) =>
      `<button data-action="dc-taille" data-id="${t}" class="${t === this.taille ? 'actif' : ''}">${OFFRANDES_AUTEL[t].nom}</button>`).join('');
    const cartes = FAVEURS_AUTEL.map((f) => {
      const ici = active?.id === f.id && active.taille === this.taille;
      return `<button class="dc-carte ${ici ? 'choisie' : ''}" style="--c:${f.couleur}" data-action="dc-offrir" data-id="${f.id}" ${riche && !ici ? '' : 'disabled'}>${ic(f.icone)}<b>${f.nom}</b><span>${f.texte(o.force)}</span>${ici ? '<small>Accordée</small>' : ''}</button>`;
    }).join('');
    const mots = d.motsNuit();
    return `<h2>${ic('autel_cristal')} Autel de cristal</h2><div class="contenu">
      <p class="desc">Donne un peu de songe aux cristaux : ils bénissent ta prochaine nuit, jusqu’au réveil. Une seule faveur à la fois, la nouvelle remplace l’ancienne.</p>
      <div class="onglets">${tailles}</div><p class="dc-prix">Il faut ${this.cout(o.cout)}</p>
      <div class="dc-cartes">${cartes}</div>
      <h3>Ta prochaine nuit</h3>${mots.length ? `<ul class="dc-liste">${mots.map((m) => `<li>${echapper(m)}</li>`).join('')}</ul>` : '<p class="vide">Rien ne veille encore sur elle.</p>'}</div>`;
  }

  private alchimie() {
    const j = this.jeu, essences = j.decors.essences();
    if (essences.length < 2) return `<h2>${ic('table_alchimie')} Table d’alchimie</h2><div class="contenu"><p class="vide">Il faut connaître au moins deux essences pour transmuter. Apaise des créatures dans d’autres royaumes.</p></div>`;
    if (!this.source || !essences.includes(this.source)) this.source = [...essences].sort((a, b) => j.a(b) - j.a(a))[0];
    const de = this.source, max = Math.floor(j.a(de) / TAUX_ALCHIMIE);
    const sources = essences.map((id) => `<button class="case palier-2 ${id === de ? 'choisie' : ''}" data-action="dc-source" data-id="${id}" title="${echapper(RESSOURCE[id].nom)}">${ic(id)}<b class="nb">${j.a(id)}</b></button>`).join('');
    const cibles = essences.filter((id) => id !== de).map((id) => `<div class="dc-ligne">${ic(id)}<span><b>${echapper(RESSOURCE[id].nom)}</b><small>Tu en as ${j.a(id)}</small></span>
      <button data-action="dc-transmuter" data-id="${id}" data-n="1" ${max ? '' : 'disabled'}>${TAUX_ALCHIMIE} pour 1</button>
      <button data-action="dc-transmuter" data-id="${id}" data-n="${max}" ${max > 1 ? '' : 'disabled'}>${max > 1 ? `Tout : +${max}` : 'Tout'}</button></div>`).join('');
    return `<h2>${ic('table_alchimie')} Table d’alchimie</h2><div class="contenu">
      <p class="desc">${TAUX_ALCHIMIE} essences d’une sorte en deviennent une autre.</p>
      <h3>Ce que tu verses</h3><div class="dc-rang">${sources}</div>
      <h3>Changer ${echapper(RESSOURCE[de].nom.toLowerCase())} en…</h3>${cibles}</div>`;
  }

  private chaudron() {
    const j = this.jeu, tisanes = j.decors.tisanes();
    const lignes = tisanes.map((id) => `<div class="dc-ligne">${ic(id)}<span><b>${echapper(RESSOURCE[id].nom)}</b><small>${echapper(RESSOURCE[id].desc)}</small></span><i>×${j.a(id)}</i>
      <button data-action="dc-infuser" data-id="${id}">Boire chaude</button></div>`).join('');
    return `<h2>${ic('chaudron')} Chaudron</h2><div class="contenu">
      <p class="desc">Une tisane bien chaude agit moitié plus fort, ou moitié plus longtemps.</p>
      ${lignes || '<p class="vide">Tu n’as pas de tisane. L’Herboristerie apprend à en préparer, et une étagère aux fioles en donne toute seule.</p>'}</div>`;
  }

  private table(id: string) {
    const j = this.jeu, d = j.decors, mets = d.mets(), plein = j.etat.souffle >= j.souffleMax();
    const lignes = mets.map((m) => `<div class="dc-ligne">${ic(m)}<span><b>${echapper(RESSOURCE[m].nom)}</b><small>+${REPAS[m]} de souffle</small></span><i>×${j.a(m)}</i>
      <button data-action="dc-manger" data-id="${m}" ${plein ? 'disabled' : ''}>Manger</button></div>`).join('');
    const minutes = BANQUET.minutes[id];
    let banquet = '';
    if (minutes) {
      const menu = d.menuBanquet(), donne = d.banquetDonne(), pret = menu.length >= BANQUET.mets;
      banquet = `<h3>Le banquet</h3><p class="petit">Une fois par jour, invite tout le Bourg : ${BANQUET.mets} mets différents, ${BANQUET.parMets} de chaque. Ton souffle revient en entier, et tu gagnes ${minutes} minutes d’Inspiration.</p>
        <p>${menu.map((m) => `<span class="dc-cout">${ic(m)}${BANQUET.parMets}</span>`).join('')}</p>
        <button class="grand" data-action="dc-banquet" data-id="${id}" ${pret && !donne ? '' : 'disabled'}>${donne ? 'Déjà donné aujourd’hui' : pret ? 'Donner le banquet' : `${menu.length} mets sur ${BANQUET.mets}`}</button>`;
    }
    return `<h2>${ic(id)} ${echapper(RESSOURCE[id].nom)}</h2><div class="contenu">
      <p class="desc">Souffle : <b>${Math.floor(j.etat.souffle)} / ${j.souffleMax()}</b></p>
      ${lignes || '<p class="vide">Rien à manger dans ton sac. Les fruits et le miel font très bien l’affaire.</p>'}${banquet}</div>`;
  }

  private horloge() {
    const j = this.jeu, e = j.etat, d = j.decors, t = new Date();
    const minuit = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1).getTime() - t.getTime();
    const lignes: [string, string, string, boolean?][] = [['eclat', 'Nouvelles quêtes du jour', `dans ${duree(minuit)}`]];
    if (e.royaumesVisites.includes('rivage')) {
      const m = niveauMaree(Date.now() + e.secrets.maree, j.bonusRelique('maree'));
      const mots = { basse: ['Marée basse', 'remonte dans'], montee: ['La mer monte', 'haute dans'], haute: ['Marée haute', 'redescend dans'], descente: ['La mer descend', 'basse dans'] }[m.phase];
      lignes.push(['coquillage', mots[0], `${mots[1]} ${duree(m.reste)}`]);
    }
    const attente = (icone: string, nom: string, fin: number) => lignes.push([icone, nom, fin > Date.now() ? `dans ${duree(fin - Date.now())}` : 'prêt', fin <= Date.now()]);
    attente('banc', 'S’asseoir pour souffler', e.banc);
    attente('puits_pierre', 'L’eau fraîche du puits', d.etatPuits());
    if (d.courrier()) lignes.push(['boite_lettres', 'Le courrier du jour', 'une lettre t’attend', true]);
    // Une ligne par sorte de meuble : ce qui est prêt s'additionne, sinon le premier à venir.
    const sortes = new Map<string, { n: number; reste: number }>();
    e.meubles.forEach((m, k) => {
      if (MEUBLE[m.id]?.usage?.type !== 'production') return;
      const s = sortes.get(m.id) ?? { n: 0, reste: Infinity };
      s.n += j.produitPret(k);
      s.reste = Math.min(s.reste, j.prochaineProduction(k));
      sortes.set(m.id, s);
    });
    for (const [id, s] of sortes) lignes.push([id, RESSOURCE[id].nom, s.n ? `${s.n} à ramasser` : `dans ${duree(s.reste)}`, s.n > 0]);
    const plantes = e.meubles.filter((m) => d.sertEncore(m)).length;
    if (plantes) lignes.push(['pot_fleurs', 'À arroser ou à fouiller', `${plantes} meuble${plantes > 1 ? 's' : ''}`, true]);
    return `<h2>${ic('horloge')} ${String(t.getHours()).padStart(2, '0')} h ${String(t.getMinutes()).padStart(2, '0')}</h2><div class="contenu">
      <p class="desc">Tic, tac. L’horloge sait tout ce qui se prépare.</p>
      ${lignes.map(([icone, nom, quand, pret]) => `<div class="dc-ligne">${ic(icone)}<span><b>${echapper(nom)}</b></span><i class="${pret ? 'pret' : ''}">${echapper(quand)}</i></div>`).join('')}</div>`;
  }

  private poteau() {
    const j = this.jeu;
    const routes = ROYAUMES.filter((r) => r.id !== 'bourg' && r.jouable && j.etat.royaumesOuverts.includes(r.id) && (r.id !== 'ville' || j.ville.lumenPret()));
    return `<h2>${ic('poteau')} Poteau indicateur</h2><div class="contenu">
      <p class="desc">L’écriteau change de mots selon qui le lit. Où veux-tu aller ?</p>
      ${routes.map((r) => `<button class="dc-route" style="--c:${r.couleur}" data-action="dc-route" data-id="${r.id}">${ic(r.essence)}<b>${echapper(r.nom)}</b><small>${r.id === 'ville' ? 'Par le Lumen' : 'Par son portail'}</small></button>`).join('')
        || '<p class="vide">L’écriteau est encore blanc. Rallume un premier portail, et une route y apparaîtra.</p>'}</div>`;
  }

  private armoire() {
    const o = this.jeu.etat.options;
    return `<h2>${ic('armoire')} Armoire</h2><div class="contenu">
      <h3>Qui sors-tu de l’armoire ?</h3>
      <div class="choix-heros">${HEROS.map((h) => `<button data-action="dc-heros" data-id="${h.id}" class="${o.heros === h.id ? 'actif' : ''}" title="${h.desc}"><img src="${asset(h.portrait)}" alt=""><span>${h.nom}</span></button>`).join('')}</div>
      <h3>Tenue des Songes</h3><p class="petit">Chapeau, robe, bottes, amulette et grimoire se choisissent dans le panneau des Songes.</p>
      <button class="grand" data-action="dc-tenue">Choisir ma tenue</button></div>`;
  }

  /** Un clic dans une de ces fenêtres. Renvoie false si l'action n'est pas d'ici. */
  clic(action: string, id: string, b: HTMLElement, ouvrir: (p: string) => void): boolean {
    if (!action.startsWith('dc-')) return false;
    const j = this.jeu, d = j.decors;
    const dire = (r: { ok: boolean; message: string }, icone?: string) => { if (r.message) this.hote.toast(r.message, icone); if (!r.ok) this.son('boo_1', 0.3); };
    switch (action) {
      case 'dc-taille': this.taille = id as TailleOffrande; this.son('bip_1', 0.3); break;
      case 'dc-offrir': dire(d.offrir(id as FaveurAutelId, this.taille), 'autel_cristal'); break;
      case 'dc-source': this.source = id; this.son('bip_1', 0.3); break;
      case 'dc-transmuter': if (this.source) dire(d.transmuter(this.source, id, Number(b.dataset.n ?? 1)), id); break;
      case 'dc-infuser': d.boireAuChaudron(id); break;
      case 'dc-manger': dire(d.manger(id), id); break;
      case 'dc-banquet': dire(d.banqueter(id), id); break;
      case 'dc-route': this.hote.fermer(); j.bus.emit('route', id as RoyaumeId); return true;
      case 'dc-heros': j.etat.options.heros = id as HerosId; j.sauvegarder(); j.bus.emit('heros'); this.son('cloth1', 0.5); break;
      case 'dc-tenue': ouvrir('songes'); return true;
    }
    this.hote.redessiner();
    return true;
  }
}
