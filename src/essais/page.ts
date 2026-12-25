// La page d'essai : le choix de l'activité, les commandes, les jauges et le résultat (HTML, comme l'interface du jeu).
import { RESSOURCE } from '../data/ressources.ts';
import { HEROS } from '../data/heros.ts';
import { entrees } from '../entrees.ts';
import { urlIcone } from '../ui/icones.ts';
import { pleinEcran, pleinEcranPossible } from '../ui/tactile.ts';
import { ACTIVITES, APERCUS, type Activite } from './activites.ts';
import type { ActiviteId, Jauge } from './socle.ts';

const CLE = 'lueur.essais'; // jamais la clé de la vraie sauvegarde (« lueur.sauvegarde »)
interface Memoire { butin: Record<string, number>; records: Partial<Record<ActiviteId, number>>; heros: string; troupe: string[] }
export const memoire: Memoire = { butin: {}, records: {}, heros: 'lapin', troupe: [] };
try { Object.assign(memoire, JSON.parse(localStorage.getItem(CLE) ?? '{}')); } catch { /* une mémoire illisible : on repart de zéro */ }
export const retenir = () => { try { localStorage.setItem(CLE, JSON.stringify(memoire)); } catch { /* rien à garder */ } };

const $ = (s: string) => document.querySelector(s) as HTMLElement;
const nom = (id: string) => RESSOURCE[id]?.nom ?? id;
const lots = (b: Record<string, number>) => Object.entries(b).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1])
  .map(([id, n]) => `<span class="lot" title="${nom(id)}"><img src="${urlIcone(id)}" alt="">${n}<em>${nom(id)}</em></span>`).join('');

export interface Resultat { titre: string; texte: string; butin: Record<string, number>; chiffres: [string, string][]; record?: number }

class Page {
  /** Donné par main.ts : lance une scène, ou revient au choix. */
  lancer: (id: ActiviteId) => void = () => {};
  arreter: () => void = () => {};
  changerHeros: (id: string) => void = () => {};
  ouvert = true; // une fenêtre de la page est devant le jeu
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
    let repos = 0;
    entrees.navigation = {
      active: () => this.ouvert,
      bouton: (b) => {
                if (b === 'A') (document.activeElement as HTMLElement | null)?.click();
        else if (b === 'B' || b === 'START') ($('#e-ecran').querySelector('[data-e=non]') as HTMLElement | null)?.click();
      },
      maj: (dt) => {
        const d = this.ouvert ? entrees.directionTenue() : null;
        repos -= dt;
        if (!d) { repos = 0; return; }
        if (repos > 0) return;
        repos = 220;
        this.deplacer(d === 'gauche' ? -1 : d === 'droite' ? 1 : 0, d === 'haut' ? -1 : d === 'bas' ? 1 : 0);
      },
    };
  }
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
  private ecran(html: string, classe: string, actions: Record<string, () => void>) {
    const e = $('#e-ecran');
    this.ouvert = true;
    e.className = classe;
    e.innerHTML = html;
    e.querySelectorAll<HTMLElement>('[data-e]').forEach((b) => b.addEventListener('click', () => actions[b.dataset.e!]?.()));
    if (entrees.mode !== 'tactile') (e.querySelector('[data-premier]') as HTMLElement | null)?.focus();
  }
  fermer() { this.ouvert = false; const e = $('#e-ecran'); e.className = 'cache'; e.innerHTML = ''; (document.activeElement as HTMLElement | null)?.blur(); }

  accueil() {
    this.courante = null;
    $('#e-hud').className = 'cache';
    const cartes = ACTIVITES.map((a, n) => `<button class="e-carte" data-e="${a.id}" ${n ? '' : 'data-premier'} style="--c:${a.couleur}">
      <span class="vignette"><img src="${APERCUS[a.id]}" alt=""></span><small>${a.ile}</small><b>${a.nom}</b><span>${a.pitch}</span>
      ${memoire.records[a.id] ? `<i>Record : ${memoire.records[a.id]} ${a.unite}</i>` : ''}</button>`).join('');
    const total = lots(memoire.butin);
    this.ecran(`<div class="e-accueil"><header><h1>Cinq gameplays à essayer</h1><p>Une activité par île. Ta partie n’est pas touchée : ici, le butin va dans un panier à part, et tu as déjà tous les outils.</p></header>
      <div class="e-cartes">${cartes}</div>
      <footer><div class="e-heros">${HEROS.map((h) => `<button data-e="h:${h.id}" class="${memoire.heros === h.id ? 'actif' : ''}" title="${h.nom}"><img src="${h.portrait}" alt="${h.nom}"></button>`).join('')}</div>
      <div class="e-panier">${total ? `<b>Rapporté en tout</b>${total}` : '<b>Ton panier d’essai est vide.</b>'}</div></footer></div>`, 'accueil-essais',
    Object.fromEntries([...ACTIVITES.map((a) => [a.id, () => this.presenter(a)]), ...HEROS.map((h) => [`h:${h.id}`, () => { memoire.heros = h.id; retenir(); this.changerHeros(h.id); this.accueil(); }])]));
  }

  private commandes(a: Activite) {
    const tactile = entrees.mode === 'tactile', manette = entrees.mode === 'manette';
    const t = { dir: tactile ? 'Joystick' : manette ? 'Stick' : 'Flèches ou ZQSD', a: tactile ? '' : manette ? 'A' : 'E ou Espace', b: tactile ? '' : manette ? 'X' : 'R ou Maj', c: tactile ? '' : manette ? 'Y' : 'C' };
    return `<ul class="e-touches">${a.commandes.map(([g, quoi, bouton]) => `<li><kbd>${t[g] || bouton || ''}</kbd> ${quoi}</li>`).join('')}</ul>`;
  }

  private presenter(a: Activite) {
    if (entrees.mode === 'tactile' && pleinEcranPossible()) pleinEcran();
    this.ecran(`<div class="e-boite" style="--c:${a.couleur}"><small>${a.ile}</small><h2>${a.nom}</h2><p>${a.but}</p>${this.commandes(a)}
      <div class="e-recolte"><b>À récolter</b>${a.ressources.map((r) => `<span class="lot"><img src="${urlIcone(r)}" alt=""><em>${nom(r)}</em></span>`).join('')}</div>
      <p class="e-boutons"><button data-e="ok" data-premier class="fort">Jouer</button><button data-e="non">Retour</button></p></div>`, 'voile',
    { ok: () => { this.fermer(); this.lancer(a.id); }, non: () => this.accueil() });
  }

  commencer(id: ActiviteId) {
    this.courante = ACTIVITES.find((a) => a.id === id)!;
    this.dernierHud = '';
    this.fermer();
    $('#e-hud').className = '';
    $('#e-hud').innerHTML = `<div class="e-jauges"></div><div class="e-sac"></div><div class="e-but"></div>`;
  }

  jauges(l: Jauge[]) {
    const h = l.map((j) => `<label><span>${j.nom}</span><i class="barre ${j.classe ?? ''}"><i style="width:${Math.round(Math.max(0, Math.min(1, j.v)) * 100)}%"></i></i></label>`).join('');
    if (h !== this.dernierHud) { this.dernierHud = h; const e = $('#e-hud .e-jauges'); if (e) e.innerHTML = h; }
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
    for (const [id, n] of Object.entries(r.butin)) memoire.butin[id] = (memoire.butin[id] ?? 0) + n;
    const battu = r.record !== undefined && r.record > (memoire.records[a.id] ?? 0);
    if (battu) memoire.records[a.id] = r.record;
    retenir();
    this.ecran(`<div class="e-boite" style="--c:${a.couleur}"><small>${a.nom}</small><h2>${r.titre}</h2><p>${r.texte}</p>
      ${battu ? `<p class="e-record">Nouveau record : ${r.record} ${a.unite}</p>` : ''}
      <div class="e-recolte grand">${lots(r.butin) || '<em>Le sac est vide, cette fois.</em>'}</div>
      <p class="e-chiffres">${r.chiffres.map(([n, v]) => `<span>${n} <b>${v}</b></span>`).join('')}</p>
      <p class="e-boutons"><button data-e="ok" data-premier class="fort">Recommencer</button><button data-e="non">Choisir une autre activité</button></p></div>`, 'voile',
    { ok: () => { this.fermer(); rejouer(); }, non: () => { this.arreter(); this.accueil(); } });
  }
  invite(t: string | null) {
    const e = $('#invite');
    e.classList.toggle('visible', !!t);
    if (t && e.textContent !== t) e.textContent = t;
  }
}
export const page = new Page();
