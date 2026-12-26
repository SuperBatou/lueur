// L'interface de la vie d'une nuit : petite carte, lunes, objets de nuit, suivi des événements, coffres, autels, pactes et marchand.
// Les fenêtres s'ouvrent dans #songe-modale, comme les autres fenêtres du songe : la manette sait déjà s'y promener.
import '../nuit.css';
import {
  COULEUR_RARETE, NOM_RARETE, OBJETS_NUIT, OBJET_NUIT, type Evenement, type Faveur, type ObjetNuitId, type Pacte, type Rarete,
} from '../data/nuit.ts';
import { urlIcone } from './icones.ts';
import { entrees } from '../entrees.ts';

export interface PointCarte { x: number; y: number; couleur: number; type: 'lieu' | 'but' | 'ennemi' }
/** Un article du marchand ; sans objet : un bol de lumière (tous les PV). */
export interface ArticleMarchand { objet: ObjetNuitId | null; prix: number; vendu: boolean }
export interface SuiviEvenement { icone: string; nom: string; but: string; reste: number; part: number; fait: string }

const ic = (id: string) => `<img class="ic" src="${urlIcone(id)}" alt="">`;
const nombre = (n: number) => String(n).replace('.', ',');

export class NuitUI {
  private racine = document.createElement('div');
  private bourse = document.createElement('div');
  private carte = document.createElement('canvas');
  private objets = document.createElement('div');
  private evenement = document.createElement('div');
  private annonces = document.createElement('div');
  private monde = { l: 1, h: 1 };
  private memo = { bourse: '', objets: '', evenement: '' };
  private clavier: ((e: KeyboardEvent) => void) | null = null;

  constructor(private son: (cle: string, v?: number) => void) {
    this.racine.id = 'nuit-ui';
    this.racine.className = 'cache';
    this.bourse.className = 'nuit-bourse';
    this.objets.className = 'nuit-objets';
    this.evenement.className = 'nuit-evenement cache';
    this.annonces.className = 'nuit-trouvailles';
    const cote = document.createElement('div');
    cote.className = 'nuit-cote';
    cote.append(this.bourse, this.carte, this.objets);
    this.racine.append(cote, this.evenement, this.annonces);
    document.querySelector('#songe-ui')!.after(this.racine);
  }

  montrer(largeur: number, hauteur: number) {
    this.monde = { l: largeur, h: hauteur };
    this.carte.width = 148;
    this.carte.height = Math.round(148 * hauteur / largeur);
    this.memo = { bourse: '', objets: '', evenement: '' };
    this.annonces.innerHTML = '';
    this.suivi(null);
    this.racine.classList.remove('cache');
  }
  cacher() { this.racine.classList.add('cache'); this.oublierClavier(); }

  maj(e: { joueur: { x: number; y: number }; points: PointCarte[]; lunes: number; prix: number; fureur: number; objets: [ObjetNuitId, number][] }) {
    const bourse = `${ic('nuit:lune')}<b>${e.lunes}</b><small class="${e.lunes >= e.prix ? 'assez' : ''}">coffre ${e.prix}</small>${e.fureur ? `<em title="La nuit s’endurcit quand tu la traverses trop facilement. Ses coffres aussi s’enrichissent.">Fureur ${e.fureur}</em>` : ''}`;
    if (bourse !== this.memo.bourse) this.bourse.innerHTML = this.memo.bourse = bourse;
    const objets = e.objets.map(([id, n]) => `<span title="${OBJET_NUIT[id].nom} : ${OBJET_NUIT[id].desc}" style="--r:${COULEUR_RARETE[OBJET_NUIT[id].rarete]}">${ic(`nuit:${id}`)}${n > 1 ? `<i>${n}</i>` : ''}</span>`).join('');
    if (objets !== this.memo.objets) this.objets.innerHTML = this.memo.objets = objets;
    const c = this.carte.getContext('2d')!;
    const { width: l, height: h } = this.carte;
    const X = (x: number) => x / this.monde.l * l, Y = (y: number) => y / this.monde.h * h;
    c.clearRect(0, 0, l, h);
    for (const type of ['lieu', 'ennemi', 'but'] as const) for (const p of e.points) {
      if (p.type !== type) continue;
      const r = type === 'but' ? 3.5 : 2.5;
      c.fillStyle = '#1b1630'; c.fillRect(X(p.x) - r - 1, Y(p.y) - r - 1, 2 * r + 2, 2 * r + 2);
      c.fillStyle = `#${p.couleur.toString(16).padStart(6, '0')}`; c.fillRect(X(p.x) - r, Y(p.y) - r, 2 * r, 2 * r);
    }
    c.fillStyle = '#1b1630'; c.beginPath(); c.arc(X(e.joueur.x), Y(e.joueur.y), 5, 0, 7); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(X(e.joueur.x), Y(e.joueur.y), 3.4, 0, 7); c.fill();
  }

  suivi(e: SuiviEvenement | null) {
    this.evenement.classList.toggle('cache', !e);
    if (!e) { this.memo.evenement = ''; return; }
    const html = `${ic(e.icone)}<div>${e.fait ? `<em>${e.fait}</em>` : ''}<b>${e.nom}</b><small>${e.but}</small><div class="jauge"><div style="width:${Math.max(0, Math.min(100, e.part * 100)).toFixed(0)}%"></div></div></div><strong>${Math.max(0, Math.ceil(e.reste))} s</strong>`;
    if (html !== this.memo.evenement) this.evenement.innerHTML = this.memo.evenement = html;
  }

  /** Un événement commence : son nom traverse l'écran. */
  banniere(e: Evenement) {
    const el = document.createElement('div');
    el.className = 'nuit-banniere';
    el.innerHTML = `${ic(`evenement:${e.id}`)}<div><b>${e.nom}</b><span>${e.but}</span></div>`;
    this.racine.append(el);
    setTimeout(() => el.remove(), 2600);
  }

  /** Un coffre payé : ses objets passent sur le côté, sans arrêter la nuit. */
  trouvaille(ids: ObjetNuitId[]) {
    for (const id of ids) {
      const o = OBJET_NUIT[id];
      const el = document.createElement('div');
      el.className = `nuit-trouvaille r${o.rarete}`;
      el.style.setProperty('--r', COULEUR_RARETE[o.rarete]);
      el.innerHTML = `${ic(`nuit:${id}`)}<div><b>${o.nom}</b><small>${NOM_RARETE[o.rarete]}</small><span>${o.desc}</span></div>`;
      this.annonces.append(el);
      setTimeout(() => el.remove(), 4200);
    }
    while (this.annonces.children.length > 4) this.annonces.firstElementChild!.remove();
  }

  // ─── Les fenêtres ───────────────────────────────────────────────────
  private get modale() { return document.getElementById('songe-modale')!; }
  private oublierClavier() { if (this.clavier) window.removeEventListener('keydown', this.clavier); this.clavier = null; }
  /** Ouvre une fenêtre ; `agir` reçoit la valeur du bouton (data-v) ou de la touche, et rend true pour fermer. */
  private fenetre(html: () => string, touches: Record<string, string>, agir: (v: string, rendre: () => void) => boolean): Promise<void> {
    const m = this.modale;
    const rendre = () => { m.innerHTML = html(); };
    rendre();
    m.classList.remove('cache');
    return new Promise((fini) => {
      const jouer = (v: string) => {
        if (!agir(v, rendre)) return;
        this.oublierClavier();
        m.onclick = null;
        m.classList.add('cache');
        fini();
      };
      m.onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-v]'); if (b) jouer(b.dataset.v!); };
      this.oublierClavier();
      this.clavier = (e) => { if (e.repeat || touches[e.key] === undefined) return; e.preventDefault(); jouer(touches[e.key]); };
      window.addEventListener('keydown', this.clavier);
    });
  }

  private carteObjet(id: ObjetNuitId, cls = '') {
    const o = OBJET_NUIT[id];
    return `<div class="nuit-objet ${cls} r${o.rarete}" style="--r:${COULEUR_RARETE[o.rarete]}">${ic(`nuit:${id}`)}<small>${NOM_RARETE[o.rarete]}</small><b>${o.nom}</b><span>${o.desc}</span></div>`;
  }

  /** Un coffre offert : les objets défilent, puis s'arrêtent un par un. */
  async coffre(ids: ObjetNuitId[], vitesse: number) {
    let montres = 0;
    const suite = () => { montres++; rendre(); this.son('bing_1', 0.5); };
    const rendre = () => { this.modale.innerHTML = html(); };
    const roue = () => ic(`nuit:${OBJETS_NUIT[Math.floor(Math.random() * OBJETS_NUIT.length)].id}`);
    const html = () => {
      const fini = montres >= ids.length;
      return `<div class="songe-boite nuit-coffre ${ids.length >= 3 ? 'gros' : ''} ${fini ? 'fini' : ''}"><h2>${!fini ? 'Un coffre offert…' : ids.length >= 5 ? 'Le gros lot !' : ids.length >= 3 ? 'Quelle chance !' : 'Un coffre offert !'}</h2>
        <div class="nuit-lots">${ids.map((id, k) => (k < montres ? this.carteObjet(id, k === montres - 1 ? 'neuf' : '') : `<div class="nuit-objet roue">${roue()}<small>?</small></div>`)).join('')}</div>
        <div class="actions"><button class="grand" data-v="ok">${fini ? 'Continuer' : 'Ouvrir vite'} ${entrees.mode === 'clavier' ? '<kbd>Entrée</kbd>' : ''}</button></div></div>`;
    };
    const pas = 1 / Math.min(2, vitesse);
    const defile = setInterval(() => { for (const im of this.modale.querySelectorAll('.nuit-objet.roue')) im.innerHTML = `${roue()}<small>?</small>`; }, 80);
    const minuteurs = ids.map((_, k) => setTimeout(suite, (750 + k * 330) * pas));
    await this.fenetre(html, { Enter: 'ok', ' ': 'ok' }, () => {
      if (montres >= ids.length) return true;
      minuteurs.forEach(clearTimeout);
      montres = ids.length;
      rendre();
      this.son('bing_1', 0.6);
      return false;
    });
    clearInterval(defile);
    minuteurs.forEach(clearTimeout);
  }

  /** L'autel : une faveur parmi trois. */
  async faveur(choix: (Faveur & { rarete: Rarete; valeur: number })[]) {
    let r = 0;
    await this.fenetre(() => `<div class="songe-boite"><h2>L’autel s’éveille</h2><p>Choisis une faveur pour la nuit.</p><div class="cartes">${choix.map((f, i) =>
      `<button class="carte-choix faveur" data-v="${i}" style="--r:${COULEUR_RARETE[f.rarete]}"><kbd>${i + 1}</kbd>${ic(`faveur:${f.cle}`)}<small>${NOM_RARETE[f.rarete]}</small><b>${f.nom}</b><span>+${nombre(f.valeur)} ${f.unite}</span></button>`).join('')}</div></div>`,
    { 1: '0', 2: '1', 3: '2' }, (v) => { r = Number(v); this.son('bookFlip1', 0.4); return true; });
    return r;
  }

  /** Le miroir des pactes : un don et son prix, ou rien (null). */
  async pacte(choix: Pacte[]) {
    let r: number | null = null;
    await this.fenetre(() => `<div class="songe-boite"><h2>Le miroir des pactes</h2><p>Il donne beaucoup, et il reprend. Le pacte tient jusqu’au réveil.</p><div class="cartes">${choix.map((p, i) =>
      `<button class="carte-choix pacte" data-v="${i}"><kbd>${i + 1}</kbd>${ic(`pacte:${p.id}`)}<b>${p.nom}</b><span class="don">${p.don}</span><span class="prix">${p.prix}</span></button>`).join('')}</div>
      <div class="actions"><button data-v="non">Refuser ${entrees.mode === 'clavier' ? '<kbd>Échap</kbd>' : ''}</button></div></div>`,
    { 1: '0', 2: '1', Escape: 'non' }, (v) => { r = v === 'non' ? null : Number(v); this.son('bookFlip1', 0.4); return true; });
    return r;
  }

  async marchand(articles: ArticleMarchand[], lunes: () => number, acheter: (a: ArticleMarchand) => boolean) {
    await this.fenetre(() => `<div class="songe-boite nuit-marchand"><h2>Le marchand de sable</h2><p>« Tout doit disparaître avant l’aube. » Tu as <b>${Math.floor(lunes())}</b> ${ic('nuit:lune')}</p><div class="cartes">${articles.map((a, i) => {
      const o = a.objet ? OBJET_NUIT[a.objet] : null;
      return `<button class="carte-choix faveur" data-v="${i}" ${a.vendu || lunes() < a.prix ? 'disabled' : ''} style="--r:${o ? COULEUR_RARETE[o.rarete] : '#ff9ab0'}"><kbd>${i + 1}</kbd>${ic(o ? `nuit:${o.id}` : 'coeur')}<small>${o ? NOM_RARETE[o.rarete] : 'Soin'}</small><b>${o ? o.nom : 'Bol de lumière'}</b><span>${o ? o.desc : 'Tous tes PV reviennent'}</span><em>${a.vendu ? 'Vendu' : `${a.prix} lunes`}</em></button>`;
    }).join('')}</div><div class="actions"><button class="grand" data-v="fin">Repartir ${entrees.mode === 'clavier' ? '<kbd>Échap</kbd>' : ''}</button></div></div>`,
    { 1: '0', 2: '1', 3: '2', 4: '3', Escape: 'fin', Enter: 'fin' }, (v, rendre) => {
      if (v === 'fin') return true;
      const a = articles[Number(v)];
      if (a && acheter(a)) rendre();
      return false;
    });
  }
}
