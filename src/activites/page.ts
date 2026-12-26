// Les fenêtres et les jauges des activités (HTML, comme l'interface du jeu).
// C'est src/monde/activites.ts qui branche la sauvegarde ici (`page.caisse`).
import { RESSOURCE } from '../data/ressources.ts';
import { entrees, type Navigation } from '../entrees.ts';
import { ctx } from '../contexte.ts';
import { urlIcone } from '../ui/icones.ts';
import { ameliorer, coutDe, niveau, payable, solde, type Groupe } from './atelier.ts';
import { ACTIVITES, APERCUS, type Activite } from './textes.ts';
import { activitesVides, type ActiviteId, type MemoireActivites } from '../data/activites.ts';
import type { Jauge } from './socle.ts';

/** Ce que les activités gardent d'une sortie à l'autre : records, améliorations, troupe. */
export const memoire: MemoireActivites = activitesVides();

/** Où va le butin et d'où viennent les paiements : le sac du joueur. */
export interface Caisse {
  a(id: string): number;
  retirer(id: string, n: number): void;
  verser(butin: Record<string, number>, a: Activite): void;
  /** Écrit la mémoire des activités. */
  retenir(): void;
  /** La ressource que l'on reçoit vraiment : une matière pas encore débloquée est remplacée par sa cousine simple. */
  don(id: string): string;
  /** Ce personnage, le joueur l'a-t-il déjà rencontré ? Sinon on ne dit pas son nom. */
  connu(pnj: string): boolean;
  /** Sous le résultat : où en est la quête en cours. */
  apres(a: Activite): string;
}
export const retenir = () => page.caisse.retenir();
export const don = (id: string) => page.caisse.don(id);
/** Les gisements des royaumes étendus, leur matière rare et leur cousin de tous les jours. */
const RARES: Record<string, [string, string]> = {
  cerisier_eternel: ['petale_eternel', 'grand_cerisier'], ruche_royale: ['gelee_royale', 'ruche'], cocon_lune: ['soie_lune', 'cocon'], souche_ambre: ['ambre_ancien', 'buisson_ambre'],
  glacier: ['glace_eternelle', 'bloc_glace'], pin_aurore: ['resine_aurore', 'pin_enneige'], recif_corail: ['corail', 'coquillages'], epave_doree: ['piece_ancienne', 'epave'], grand_meteore: ['fer_meteorique', 'meteorite'],
};
/** Le gisement à montrer : tant que sa matière rare n'est pas débloquée, c'est son cousin que l'on voit. */
export const vrai = (gisement: string) => { const r = RARES[gisement]; return r && don(r[0]) !== r[0] ? r[1] : gisement; };

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const nom = (id: string) => (id === 'sou' ? 'Sous' : RESSOURCE[id]?.nom ?? id);
const lots = (b: Record<string, number>) => Object.entries(b).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1])
  .map(([id, n]) => `<span class="lot" title="${nom(id)}"><img src="${urlIcone(id)}" alt="">${n}<em>${nom(id)}</em></span>`).join('');

export interface Resultat { titre: string; texte: string; butin: Record<string, number>; chiffres: [string, string][]; record?: number }

class Page {
  /** Donné par src/monde/activites.ts : ferme l'activité et rend l'île. */
  arreter: () => void = () => {};
  caisse!: Caisse;
  ouvert = false; // une fenêtre de la page est devant le jeu
  /** Dans le jeu, la navigation à la manette appartient à l'interface : on la lui rend en fermant une fenêtre. */
  private navigationAvant: Navigation | null = null;
  /** Le butin de la sortie en cours : on peut déjà le dépenser. */
  course: Record<string, number> = {};
  private courante: Activite | null = null;
  private dernierHud = '';
  private minuteur = 0;

  constructor() {
    // Les fenêtres se parcourent aux flèches et à la manette : le bouton le plus proche dans la direction demandée.
    document.addEventListener('keydown', (e) => {
      const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
      if (!this.ouvert || !d) return;
      e.preventDefault();
      this.deplacer(d[0], d[1]);
    });
  }
  private repos = 0;
  private readonly navigation: Navigation = {
    active: () => this.ouvert,
    bouton: (b) => {
      if (b === 'A') (document.activeElement as HTMLElement | null)?.click();
      else if (b === 'B' || b === 'START') ($('#e-ecran').querySelector('[data-e=non]') as HTMLElement | null)?.click();
    },
    maj: (dt) => {
      const d = this.ouvert ? entrees.directionTenue() : null;
      this.repos -= dt;
      if (!d) { this.repos = 0; return; }
      if (this.repos > 0) return;
      this.repos = 220;
      this.deplacer(d === 'gauche' ? -1 : d === 'droite' ? 1 : 0, d === 'haut' ? -1 : d === 'bas' ? 1 : 0);
    },
  };
  private deplacer(dx: number, dy: number) {
    const l = [...$('#e-ecran').querySelectorAll<HTMLElement>('button')], ici = document.activeElement as HTMLElement;
    if (!l.includes(ici)) { l[0]?.focus(); return; }
    const c = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const o = c(ici);
    let mieux: HTMLElement | null = null, score = 1e9;
    for (const e of l) {
      const p = c(e), av = (p.x - o.x) * dx + (p.y - o.y) * dy, cote = Math.abs((p.x - o.x) * dy) + Math.abs((p.y - o.y) * dx);
      if (e !== ici && av > 4 && av + cote * 2.5 < score) { score = av + cote * 2.5; mieux = e; }
    }
    mieux?.focus();
  }

  /** Une fenêtre propre à une activité (carnet, cale) : la scène l'ouvre, se met en pause et la referme. */
  fenetre(html: string, actions: Record<string, () => void>) { this.ecran(html, 'voile', actions); }
  ecran(html: string, classe: string, actions: Record<string, () => void>) {
    const e = $('#e-ecran');
    this.ouvert = true;
    if (entrees.navigation !== this.navigation) { this.navigationAvant = entrees.navigation; entrees.navigation = this.navigation; }
    e.className = classe;
    e.innerHTML = html;
    e.querySelectorAll<HTMLElement>('[data-e]').forEach((b) => b.addEventListener('click', () => actions[b.dataset.e!]?.()));
    if (entrees.mode !== 'tactile') (e.querySelector('[data-premier]') as HTMLElement | null)?.focus();
  }
  fermer() { this.ouvert = false; if (this.navigationAvant) { entrees.navigation = this.navigationAvant; this.navigationAvant = null; } const e = $('#e-ecran'); e.className = 'cache'; e.innerHTML = ''; (document.activeElement as HTMLElement | null)?.blur(); }

  private commandes(a: Activite) {
    const tactile = entrees.mode === 'tactile', manette = entrees.mode === 'manette';
    const t = { dir: tactile ? 'Joystick' : manette ? 'Stick' : 'Flèches ou ZQSD', a: tactile ? '' : manette ? 'A' : 'E ou Espace', b: tactile ? '' : manette ? 'X' : 'R ou Maj', c: tactile ? '' : manette ? 'Y' : 'C' };
    return `<ul class="e-touches">${a.commandes.map(([g, quoi, bouton]) => `<li><kbd>${t[g] || bouton || ''}</kbd> ${quoi}</li>`).join('')}</ul>`;
  }

  /** Les règles d'une activité, avant de partir. */
  presenter(a: Activite, jouer: () => void, retour: () => void) {
    this.ecran(`<div class="e-boite" style="--c:${a.couleur}"><small>${a.ile}</small><h2>${a.nom}</h2><img class="e-apercu" src="${APERCUS[a.id]}" alt=""><p>${a.but}</p>${this.commandes(a)}
      <div class="e-recolte"><b>À récolter</b>${[...new Set(a.ressources.map(don))].map((r) => `<span class="lot"><img src="${urlIcone(r)}" alt=""><em>${nom(r)}</em></span>`).join('')}</div>
      ${a.legende ? `<div class="e-regles">${a.legende.map(([c, t]) => `<span class="${c}">${t}</span>`).join('')}</div>` : ''}
      <p class="e-boutons collant"><button data-e="ok" data-premier class="fort">Jouer</button><button data-e="non" data-echap>Retour</button></p></div>`, 'voile',
    { ok: () => { this.fermer(); jouer(); }, non: retour });
  }

  commencer(id: ActiviteId, course: Record<string, number>) {
    this.course = course;
    this.courante = ACTIVITES.find((a) => a.id === id)!;
    this.dernierHud = '';
    this.fermer();
    $('#e-hud').className = '';
    $('#e-hud').innerHTML = `<div class="e-gauche"><div class="e-jauges"></div><div class="e-legende"></div></div><div class="e-bas"></div><div class="e-sac"></div><div class="e-but"></div>`;
  }

  jauges(l: Jauge[]) {
    const h = l.map((j) => `<label><span>${j.nom}</span><i class="barre ${j.classe ?? ''}"><i style="width:${Math.round(Math.max(0, Math.min(1, j.v)) * 100)}%"></i></i></label>`).join('');
    if (h !== this.dernierHud) { this.dernierHud = h; const e = $('#e-hud .e-jauges'); if (e) e.innerHTML = h; }
  }
  /** Le code des couleurs, toujours visible : ce qui se prend, ce qui fait perdre. */
  legende(l: ['bon' | 'mal' | 'lien' | 'vif' | 'etoile', string][]) { const e = $('#e-hud .e-legende'); if (e) e.innerHTML = l.map(([c, t]) => `<span class="${c}">${t}</span>`).join(''); }
  /** Un bandeau au bas (ou au milieu) de l'écran, propre à l'activité. */
  bas(html: string, classe = '') { const e = $('#e-hud .e-bas'); if (!e) return; const c = `e-bas ${classe}`; if (e.className !== c) e.className = c; if (e.dataset.h !== html) { e.dataset.h = html; e.innerHTML = html; } }

  /** Un atelier : des améliorations à payer avec le panier, une légende en images si besoin, puis on part. */
  atelier(o: { titre: string; intro: string; groupes: Groupe[] | (() => Groupe[]); avant?: string; boutons?: string; actions?: Record<string, () => void>; partir: string; fini: () => void }, focus = '') {
    const c = this.course, a = this.courante!;
    const l0 = typeof o.groupes === 'function' ? o.groupes() : o.groupes;
    const refaire = (id: string) => this.atelier(o, id);
    const carte = (l: Groupe['lignes'][number]) => {
      const n = l.achat ? 0 : niveau(l.id), max = !l.achat && n >= l.max, cout = max ? [] : coutDe(l, n), ok = !max && payable(cout, c);
      return `<button class="e-amelio ${ok ? 'ok' : ''} ${max ? 'max' : ''}" data-e="a:${l.id}" ${max ? 'aria-disabled="true"' : ''}><img src="${l.image ?? urlIcone(don(l.icone))}" alt=""><span><b>${l.nom}</b>${l.achat ? '' : `<span class="points">${Array.from({ length: l.max }, (_, k) => `<i class="${k < n ? 'plein' : ''}"></i>`).join('')}</span>`}
        <small>${max ? `${l.effet(n)}. Au maximum` : l.achat ? l.effet(0) : l.effet(n + 1)}</small>${max ? '' : `<span class="prix">${cout.map(([id, q]) => `<span class="${solde(id, c) >= q ? '' : 'manque'}"><img src="${urlIcone(id)}" alt="${nom(id)}" title="${nom(id)}">${Math.max(0, solde(id, c))}/${q}</span>`).join('')}</span>`}</span></button>`;
    };
    const groupes = l0.map((g) => `<section ${g.couleur ? `style="--g:${g.couleur}" class="colore"` : ''}>${g.titre ? `<h3>${g.titre}</h3>` : ''}${g.note ? `<p>${g.note}</p>` : ''}<div class="e-amelios">${g.lignes.map(carte).join('')}</div></section>`).join('');
    const defile = $('#e-ecran .e-atelier')?.scrollTop ?? 0;
    this.ecran(`<div class="e-boite e-atelier" style="--c:${a.couleur}"><h2>${o.titre}</h2><p>${o.intro}</p>${o.avant ?? ''}${groupes}<p class="e-boutons collant"><button data-e="non" class="fort" ${focus ? '' : 'data-premier'}>${o.partir}</button>${o.boutons ?? ''}</p></div>`, 'voile', {
      non: () => { this.fermer(); entrees.capturerTout(); o.fini(); }, ...o.actions,
      ...Object.fromEntries(l0.flatMap((g) => g.lignes).map((l) => [`a:${l.id}`, () => { if (ameliorer(l, c)) ctx.son('bing_1', 0.6); else ctx.son('bip_1', 0.4); refaire(l.id); }])),
    });
    $('#e-ecran .e-atelier').scrollTop = defile;
    if (focus) ($(`#e-ecran [data-e="a:${focus}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
  }
  but(html: string) { const e = $('#e-hud .e-but'); if (e && e.innerHTML !== html) e.innerHTML = html; }
  butin(b: Record<string, number>) { const e = $('#e-hud .e-sac'); if (e) e.innerHTML = lots(b); }

  annonce(texte: string, ms = 2200) {
    const e = $('#e-annonce');
    e.textContent = texte;
    e.classList.add('vu');
    clearTimeout(this.minuteur);
    this.minuteur = window.setTimeout(() => e.classList.remove('vu'), ms);
  }

  pause(reprendre: () => void, quitter: () => void) {
    const a = this.courante!;
    this.ecran(`<div class="e-boite" style="--c:${a.couleur}"><h2>Pause</h2><p>${a.but}</p>${this.commandes(a)}
      <p class="e-boutons"><button data-e="ok" data-premier class="fort">Reprendre</button><button data-e="non">Rentrer avec le butin</button></p></div>`, 'voile',
    { ok: () => { this.fermer(); reprendre(); }, non: () => { this.fermer(); quitter(); } });
  }

  resultat(r: Resultat, rejouer: () => void) {
    const a = this.courante!;
    const battu = r.record !== undefined && r.record > (memoire.records[a.id] ?? 0);
    if (battu) memoire.records[a.id] = r.record;
    this.caisse.verser(r.butin, a);
    retenir();
    this.ecran(`<div class="e-boite" style="--c:${a.couleur}"><small>${a.nom}</small><h2>${r.titre}</h2><p>${r.texte}</p>
      ${battu ? `<p class="e-record">Nouveau record : ${r.record} ${a.unite}</p>` : ''}
      <div class="e-recolte grand">${lots(r.butin) || '<em>Le sac est vide, cette fois.</em>'}</div>
      <p class="e-chiffres">${r.chiffres.map(([n, v]) => `<span>${n} <b>${v}</b></span>`).join('')}</p>
      ${this.caisse.apres(a)}
      <p class="e-boutons"><button data-e="ok" data-premier class="fort">Recommencer</button><button data-e="non">Rentrer sur l’île</button></p></div>`, 'voile',
    { ok: () => { this.fermer(); rejouer(); }, non: () => { this.fermer(); this.arreter(); } });
  }
}
export const page = new Page();
