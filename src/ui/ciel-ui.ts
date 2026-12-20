// La carte du ciel : la Constellation en plein écran, en SVG par-dessus le jeu.
// On la fait glisser à la souris, on zoome à la molette, on survole une étoile pour lire son effet
// et on clique pour l'allumer. Données : src/data/constellation.ts ; règles : Jeu.etatEtoile / allumerEtoile.
import { ANNEAUX, ETOILE, ETOILES, FIGURE, FIGURES, LIENS, decrireEffet, type Etoile } from '../data/constellation.ts';
import { RESSOURCE } from '../data/ressources.ts';
import type { EtatEtoile, Jeu } from '../jeu/jeu.ts';
import { urlIcone } from './icones.ts';

const ic = (id: string) => `<img class="ic" src="${urlIcone(id)}" alt="">`;
const echapper = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const signe = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v.toFixed(1))} %`;
const NOM_TYPE = { origine: 'Le centre du ciel', mineure: 'Étoile', notable: 'Étoile notable', cle: 'Étoile-clé' } as const;
const RAYON = { origine: 20, mineure: 7, notable: 12, cle: 16 } as const;
const ETAT_TEXTE: Record<EtatEtoile, string> = {
  allumee: 'Allumée.',
  possible: 'Clique pour l’allumer.',
  trop_cher: 'Il te manque de quoi l’allumer.',
  loin: 'Allume d’abord une étoile voisine.',
  cache: 'Cet anneau du ciel est encore trop loin pour ta Lunette.',
};

/** Couleur d'une étoile : celle de sa figure, blanc doré pour le seuil, gris lavande pour les ponts. */
const couleur = (e: Etoile) => FIGURE[e.figure]?.couleur ?? (e.figure === 'pont' ? '#d8d0ff' : '#fff4d6');

export class CielUI {
  private racine: HTMLDivElement;
  private svg!: SVGSVGElement;
  private vue!: SVGGElement;
  private bulle!: HTMLDivElement;
  private ouvert = false;
  private cam = { x: 0, y: 0, k: 0.4 };
  private glisse: { x: number; y: number; cx: number; cy: number; bouge: boolean } | null = null;
  private survol: string | null = null;
  private pos = { x: 0, y: 0 };
  private clavier = (e: KeyboardEvent) => this.surTouche(e);

  constructor(private jeu: Jeu, private son: (cle: string, v?: number) => void) {
    this.racine = document.createElement('div');
    this.racine.id = 'ciel';
    this.racine.className = 'cache';
    document.body.append(this.racine);
    jeu.bus.on('change', () => { if (this.ouvert) this.majEtats(); });
  }

  estOuvert() { return this.ouvert; }

  ouvrir() {
    if (this.ouvert) return;
    this.ouvert = true;
    this.construire();
    this.racine.classList.remove('cache');
    const w = window.innerWidth, h = window.innerHeight;
    // On commence en voyant tout le ciel proche, centré sur le Bourg.
    this.cam = { x: 0, y: 0, k: Math.min(w - 320, h) / 1100 };
    this.appliquerCamera();
    window.addEventListener('keydown', this.clavier, true);
    this.son('flute_3', 0.5);
  }

  fermer() {
    if (!this.ouvert) return;
    this.ouvert = false;
    this.racine.classList.add('cache');
    this.racine.innerHTML = '';
    window.removeEventListener('keydown', this.clavier, true);
  }

  private surTouche(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); this.fermer(); }
    else if (e.key === '+' || e.key === '=') this.zoomer(1.25);
    else if (e.key === '-') this.zoomer(0.8);
  }

  // ─── Construction ───────────────────────────────────────────────────
  private construire() {
    const nebuleuses = FIGURES.map((f) => {
      const ids = ETOILES.filter((e) => e.figure === f.id);
      const cx = ids.reduce((s, e) => s + e.x, 0) / ids.length, cy = ids.reduce((s, e) => s + e.y, 0) / ids.length;
      const ang = Math.atan2(cy, cx);
      return `<radialGradient id="neb-${f.id}"><stop offset="0" stop-color="${f.couleur}" stop-opacity="0.32"/><stop offset="0.55" stop-color="${f.couleur}" stop-opacity="0.08"/><stop offset="1" stop-color="${f.couleur}" stop-opacity="0"/></radialGradient>
        <ellipse class="nebuleuse" cx="${cx}" cy="${cy}" rx="330" ry="250" transform="rotate(${ang * 180 / Math.PI} ${cx} ${cy})" fill="url(#neb-${f.id})"/>
        <text class="nom-figure" x="${Math.cos(ang) * 1090}" y="${Math.sin(ang) * 1090 + 8}" fill="${f.couleur}">${echapper(f.nom)}</text>`;
    }).join('');
    // Poussière d'étoiles du fond (toujours la même, tirée d'une suite fixe).
    let g = 7;
    const hasard = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
    const fond = Array.from({ length: 520 }, (_, i) => {
      const a = hasard() * Math.PI * 2, r = Math.sqrt(hasard()) * 1300;
      return `<circle class="poussiere${i % 9 === 0 ? ' scintille' : ''}" cx="${(Math.cos(a) * r).toFixed(0)}" cy="${(Math.sin(a) * r).toFixed(0)}" r="${(0.8 + hasard() * 1.8).toFixed(1)}" style="animation-delay:${(hasard() * 4).toFixed(2)}s" opacity="${(0.15 + hasard() * 0.5).toFixed(2)}"/>`;
    }).join('');
    const anneaux = ANNEAUX.slice(0, 2).map((a, i) => `<circle class="anneau" r="${a.rayon}" data-anneau="${i}"/>`).join('');
    const voiles = [1, 2].map((i) => {
      const r0 = ANNEAUX[i - 1].rayon, r1 = i === 1 ? ANNEAUX[1].rayon : 1150;
      return `<path class="voile" data-anneau="${i}" fill-rule="evenodd" d="M ${-r1} 0 A ${r1} ${r1} 0 1 0 ${r1} 0 A ${r1} ${r1} 0 1 0 ${-r1} 0 Z M ${-r0} 0 A ${r0} ${r0} 0 1 1 ${r0} 0 A ${r0} ${r0} 0 1 1 ${-r0} 0 Z"/>
        <text class="nom-anneau" data-anneau="${i}" x="0" y="${-(r0 + (r1 - r0) / 2)}">${echapper(ANNEAUX[i].nom)}</text>`;
    }).join('');
    const liens = LIENS.map(([a, b]) => {
      const A = ETOILE[a], B = ETOILE[b];
      return `<line class="lien" data-a="${a}" data-b="${b}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`;
    }).join('');
    const etoiles = ETOILES.map((e) => {
      const r = RAYON[e.type];
      const forme = e.type === 'cle'
        ? `<polygon class="corps" points="0,${-r * 1.5} ${r * 0.42},${-r * 0.42} ${r * 1.5},0 ${r * 0.42},${r * 0.42} 0,${r * 1.5} ${-r * 0.42},${r * 0.42} ${-r * 1.5},0 ${-r * 0.42},${-r * 0.42}"/>`
        : `<circle class="corps" r="${r}"/>`;
      const anneau = e.type === 'notable' || e.type === 'cle' || e.type === 'origine' ? `<circle class="cerne" r="${r + 6}"/>` : '';
      return `<g class="etoile ${e.type}" data-id="${e.id}" transform="translate(${e.x} ${e.y})" style="--c:${couleur(e)}">
        <circle class="halo" r="${r * 2.6}"/>${anneau}${forme}</g>`;
    }).join('');

    this.racine.innerHTML = `
      <svg class="carte" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="lueur-etoile" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4" result="flou"/><feMerge><feMergeNode in="flou"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <radialGradient id="halo-etoile"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
        </defs>
        <g class="vue">
          <g class="fond">${fond}</g>
          <g class="nebuleuses">${nebuleuses}</g>
          ${anneaux}
          <g class="liens">${liens}</g>
          <g class="etoiles">${etoiles}</g>
          <g class="voiles">${voiles}</g>
        </g>
      </svg>
      <aside class="ciel-cote"></aside>
      <div class="ciel-bulle cache"></div>
      <div class="ciel-commandes">
        <button data-c="plus" title="Rapprocher (+)">+</button><button data-c="moins" title="Éloigner (−)">−</button>
        <button data-c="centre" title="Revenir au Bourg">⌂</button><button data-c="fermer" class="fermer-ciel" title="Fermer (Échap)">✕</button>
      </div>`;
    this.svg = this.racine.querySelector('svg')!;
    this.vue = this.racine.querySelector('.vue')!;
    this.bulle = this.racine.querySelector('.ciel-bulle')!;
    this.brancher();
    this.majEtats();
  }

  private brancher() {
    const svg = this.svg;
    svg.addEventListener('pointerdown', (e) => {
      svg.setPointerCapture(e.pointerId);
      this.glisse = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, bouge: false };
    });
    svg.addEventListener('pointermove', (e) => {
      if (this.glisse) {
        const dx = e.clientX - this.glisse.x, dy = e.clientY - this.glisse.y;
        if (Math.hypot(dx, dy) > 4) this.glisse.bouge = true;
        if (this.glisse.bouge) {
          this.cam.x = this.glisse.cx + dx;
          this.cam.y = this.glisse.cy + dy;
          this.appliquerCamera();
          this.cacherBulle();
          return;
        }
      }
      const g = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest('.etoile') as SVGGElement | null;
      if (g) this.montrerBulle(g.dataset.id!, e.clientX, e.clientY);
      else this.cacherBulle();
    });
    svg.addEventListener('pointerup', (e) => {
      const g = this.glisse;
      this.glisse = null;
      if (g?.bouge) return;
      const cible = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest('.etoile') as SVGGElement | null;
      if (cible) this.cliquer(cible.dataset.id!, e.clientX, e.clientY);
    });
    svg.addEventListener('pointerleave', () => this.cacherBulle());
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomer(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
    }, { passive: false });
    this.racine.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      const c = b?.dataset.c;
      if (!c) return;
      if (c === 'plus') this.zoomer(1.25);
      else if (c === 'moins') this.zoomer(0.8);
      else if (c === 'centre') { this.cam.x = 0; this.cam.y = 0; this.appliquerCamera(); }
      else if (c === 'fermer') this.fermer();
      else if (c === 'eteindre') {
        if (window.confirm('Éteindre toutes les étoiles ? Tout ce qu’elles ont coûté te sera rendu.')) this.jeu.eteindreCiel();
      }
    });
  }

  private zoomer(f: number, sx = window.innerWidth / 2, sy = window.innerHeight / 2) {
    const r = this.svg.getBoundingClientRect();
    const ox = r.left + r.width / 2, oy = r.top + r.height / 2;
    const k = Math.min(2.6, Math.max(0.22, this.cam.k * f));
    const reel = k / this.cam.k;
    // Le point sous la souris reste sous la souris.
    this.cam.x = (this.cam.x - (sx - ox)) * reel + (sx - ox);
    this.cam.y = (this.cam.y - (sy - oy)) * reel + (sy - oy);
    this.cam.k = k;
    this.appliquerCamera();
  }

  private appliquerCamera() {
    const r = this.svg.getBoundingClientRect();
    this.vue.setAttribute('transform', `translate(${r.width / 2 + this.cam.x} ${r.height / 2 + this.cam.y}) scale(${this.cam.k})`);
  }

  // ─── États ──────────────────────────────────────────────────────────
  private majEtats() {
    const j = this.jeu;
    const etats: Record<string, EtatEtoile> = {};
    for (const e of ETOILES) etats[e.id] = j.etatEtoile(e.id);
    this.racine.querySelectorAll<SVGGElement>('.etoile').forEach((g) => {
      g.setAttribute('class', `etoile ${ETOILE[g.dataset.id!].type} ${etats[g.dataset.id!]}`);
    });
    this.racine.querySelectorAll<SVGLineElement>('.lien').forEach((l) => {
      const a = etats[l.dataset.a!], b = etats[l.dataset.b!];
      const etat = a === 'allumee' && b === 'allumee' ? 'allume' : (a === 'allumee' && b !== 'cache') || (b === 'allumee' && a !== 'cache') ? 'proche' : '';
      l.setAttribute('class', `lien ${etat}`);
    });
    this.racine.querySelectorAll<SVGElement>('.voile, .nom-anneau').forEach((v) => {
      v.classList.toggle('leve', j.anneauVisible(Number(v.dataset.anneau) as 0 | 1 | 2));
    });
    this.majCote();
    if (this.survol && !this.bulle.classList.contains('cache')) this.montrerBulle(this.survol, this.pos.x, this.pos.y);
  }

  private majCote() {
    const j = this.jeu;
    const s = j.etat.songes;
    const p = j.profilSonge();
    const allumees = s.constellation.length;
    const parFigure = FIGURES.map((f) => {
      const toutes = ETOILES.filter((e) => e.figure === f.id);
      const n = toutes.filter((e) => j.etoileAllumee(e.id)).length;
      return `<li style="--c:${f.couleur}"><b>${echapper(f.nom)}</b><span>${n} / ${toutes.length}</span><small>${echapper(f.desc)}</small></li>`;
    }).join('');
    const lignes = [
      ['PV', `${p.pv}`], ['Dégâts', signe(p.degats)], ['Recharge', signe(-p.recharge)], ['Vitesse', signe(p.vitesse)],
      ['Coups doubles', `${p.critique} %`], ['Esquive', `${p.esquive} %`], ['Protection', `${p.protection} %`], ['Zone', signe(p.zone)],
      ['Choix par niveau', `${p.choix}`], ['Relances', `${p.relances}`], ['Régénération', `${+p.regen.toFixed(2)}/s`], ['Lumière', signe(p.xp)],
    ].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
    const anneaux = ANNEAUX.map((a, i) => {
      const vu = j.anneauVisible(i as 0 | 1 | 2);
      return `<li class="${vu ? 'vu' : ''}"><b>${echapper(a.nom)}</b><small>${vu ? 'visible' : `il te faut : ${echapper(RESSOURCE[a.objet!].nom)}`}</small></li>`;
    }).join('');
    const remise = j.remiseCiel();
    this.racine.querySelector('.ciel-cote')!.innerHTML = `
      <h2>La Constellation</h2>
      <p class="petit">Allume les étoiles de proche en proche depuis le Bourg, au centre. Chaque étoile renforce le lapin dans tous les songes.</p>
      <div class="bourse">${ic('poussiere_songe')}<b>${j.a('poussiere_songe')}</b>${ic('larme_ombre')}<b>${j.a('larme_ombre')}</b>${ic('cristal_reve')}<b>${j.a('cristal_reve')}</b></div>
      <p class="compte"><b>${allumees}</b> étoile${allumees > 1 ? 's' : ''} allumée${allumees > 1 ? 's' : ''} sur ${ETOILES.length - 1}${remise ? ` · l’Observatoire t’offre −${remise * 100} % de poussière` : ''}</p>
      <h3>Le lapin dans les songes</h3><div class="profil-ciel">${lignes}</div>
      <h3>Les anneaux du ciel</h3><ul class="anneaux-ciel">${anneaux}</ul>
      <h3>Les figures</h3><ul class="figures">${parFigure}</ul>
      <button data-c="eteindre" class="eteindre" ${allumees ? '' : 'disabled'}>Éteindre le ciel (tout est rendu)</button>
      <p class="petit aide">Glisse pour te déplacer · molette pour zoomer · Échap pour fermer</p>`;
  }

  private cliquer(id: string, x: number, y: number) {
    const etat = this.jeu.etatEtoile(id);
    if (etat === 'possible') {
      this.jeu.allumerEtoile(id);
      const g = this.racine.querySelector(`.etoile[data-id="${id}"]`);
      g?.classList.add('eclot');
      this.montrerBulle(id, x, y);
    } else if (etat !== 'allumee') {
      this.son('bip_1', 0.3);
      this.montrerBulle(id, x, y);
    }
  }

  private montrerBulle(id: string, x: number, y: number) {
    this.survol = id;
    this.pos = { x, y };
    const e = ETOILE[id];
    const etat = this.jeu.etatEtoile(id);
    const prix = e.type === 'origine' || etat === 'allumee' ? ''
      : `<div class="prix">${Object.entries(this.jeu.prixEtoile(id)).map(([r, n]) => `<span class="${this.jeu.a(r) >= n ? '' : 'manque'}">${ic(r)}${n}</span>`).join('')}</div>`;
    const figure = FIGURE[e.figure]?.nom ?? (e.figure === 'pont' ? 'Entre deux figures' : 'Autour du Bourg');
    this.bulle.innerHTML = `<small>${NOM_TYPE[e.type]} · ${echapper(figure)} · ${echapper(ANNEAUX[e.anneau].nom)}</small>
      <b>${echapper(e.nom)}</b><p>${e.type === 'origine' ? 'Là où tout commence. Elle brille toujours.' : echapper(decrireEffet(e.effet))}</p>${prix}<em class="${etat}">${ETAT_TEXTE[etat]}</em>`;
    this.bulle.classList.remove('cache');
    const bw = this.bulle.offsetWidth, bh = this.bulle.offsetHeight;
    this.bulle.style.left = `${Math.min(window.innerWidth - bw - 300, x + 16)}px`;
    this.bulle.style.top = `${Math.min(window.innerHeight - bh - 8, y + 16)}px`;
  }

  private cacherBulle() {
    this.survol = null;
    this.bulle.classList.add('cache');
  }
}
