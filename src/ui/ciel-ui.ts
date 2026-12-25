// La carte du ciel : la Constellation en plein écran, en SVG par-dessus le jeu.
// On la fait glisser à la souris, on zoome à la molette, on survole une étoile pour lire son effet
// et on clique pour l'allumer. Données : src/data/constellation.ts ; règles : Jeu.etatEtoile / allumerEtoile.
import {
  ANNEAUX, ETOILE, ETOILES, FIGURE, FIGURES, LIENS, NB_ETOILES_LIBRES, PETITES_FIGURES, VOIE, VOIES, decrireEffet, effetAuRang, rangMax,
  type Anneau, type Etoile,
} from '../data/constellation.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { SONGES_POUR_VOIE, type EtatEtoile, type Jeu } from '../jeu/jeu.ts';
import { entrees, type Physique } from '../entrees.ts';
import { urlIcone } from './icones.ts';
import { touche, glyphe } from './touches.ts';

const ic = (id: string) => `<img class="ic" src="${urlIcone(id)}" alt="">`;
const echapper = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const nombre = (v: number) => String(+v.toFixed(1)).replace('.', ',');
const signe = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${nombre(Math.abs(v))} %`;
const CHIFFRE = ['', 'I', 'II', 'III'];
const NOM_TYPE = { origine: 'Le centre du ciel', mineure: 'Étoile', notable: 'Étoile notable', cle: 'Étoile-clé' } as const;
const RAYON = { origine: 20, mineure: 7, notable: 12, cle: 16 } as const;
const ETAT_TEXTE: Record<EtatEtoile, string> = {
  allumee: 'Allumée.',
  possible: 'Clique pour l’allumer.',
  trop_cher: 'Il te manque de quoi l’allumer.',
  loin: 'Allume d’abord une étoile voisine.',
  cache: 'Cet anneau du ciel est encore trop loin pour ta Lunette.',
  verrou: 'Tu suis déjà toutes les Voies que tu peux. Quittes-en une (ⓘ, « Les Voies ») pour prendre celle-ci.',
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
  /** Manette : l'étoile sous le viseur, au centre de la carte. */
  private visee: string | null = null;
  /** « Éteindre le ciel » demande une confirmation (un second appui dans les 4 secondes). */
  private confirmeEteindre = 0;
  /** Même chose pour quitter une Voie : laquelle, et jusqu'à quand. */
  private confirmeVoie = { id: '', fin: 0 };

  constructor(private jeu: Jeu, private son: (cle: string, v?: number) => void) {
    this.racine = document.createElement('div');
    this.racine.id = 'ciel';
    this.racine.className = 'cache';
    document.body.append(this.racine);
    jeu.bus.on('change', () => { if (this.ouvert) this.majEtats(); });
    entrees.quandChange((quoi) => { if (quoi === 'mode' && this.ouvert) this.majCote(); });
  }

  estOuvert() { return this.ouvert; }

  ouvrir() {
    if (this.ouvert) return;
    this.ouvert = true;
    this.construire();
    this.racine.classList.remove('cache');
    const w = window.innerWidth, h = window.innerHeight;
    // On commence en voyant tout le ciel proche, centré sur le Bourg.
    this.cam = { x: 0, y: 0, k: Math.min(w > 900 ? w - 320 : w, h) / 1100 };
    this.visee = null;
    this.confirmeEteindre = 0;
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
    const nebuleuses = [...FIGURES, ...PETITES_FIGURES, ...VOIES].map((f) => {
      const ids = ETOILES.filter((e) => e.figure === f.id);
      const cx = ids.reduce((s, e) => s + e.x, 0) / ids.length, cy = ids.reduce((s, e) => s + e.y, 0) / ids.length;
      const ang = Math.atan2(cy, cx);
      const profonde = ids[0].anneau === 3;
      const [rx, ry, rNom] = profonde ? [330, 190, f.id in VOIE ? 1690 : 1720] : [330, 250, 1095];
      // Sur les côtés, le nom s'écrit vers l'extérieur, sans recouvrir la clé.
      const cote = profonde && Math.abs(Math.cos(ang)) > 0.45 ? (Math.cos(ang) > 0 ? ' a-droite' : ' a-gauche') : '';
      // Un anneau encore caché ne dit pas le nom de ses figures.
      const nom = profonde && !this.jeu.anneauVisible(3) ? '' : f.nom.replace(/^La Voie /, 'Voie ');
      return `<radialGradient id="neb-${f.id}"><stop offset="0" stop-color="${f.couleur}" stop-opacity="0.32"/><stop offset="0.55" stop-color="${f.couleur}" stop-opacity="0.08"/><stop offset="1" stop-color="${f.couleur}" stop-opacity="0"/></radialGradient>
        <ellipse class="nebuleuse" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${ang * 180 / Math.PI} ${cx} ${cy})" fill="url(#neb-${f.id})"/>
        <text class="nom-figure${profonde ? ' petit' : ''}${cote}" x="${Math.cos(ang) * rNom}" y="${Math.sin(ang) * rNom + (profonde && !cote ? (Math.sin(ang) > 0 ? 34 : -14) : 8)}" fill="${f.couleur}">${echapper(nom)}</text>`;
    }).join('');
    // Poussière d'étoiles du fond (toujours la même, tirée d'une suite fixe).
    let g = 7;
    const hasard = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
    const fond = Array.from({ length: 1000 }, (_, i) => {
      const a = hasard() * Math.PI * 2, r = Math.sqrt(hasard()) * 1950;
      return `<circle class="poussiere${i % 9 === 0 ? ' scintille' : ''}" cx="${(Math.cos(a) * r).toFixed(0)}" cy="${(Math.sin(a) * r).toFixed(0)}" r="${(0.8 + hasard() * 1.8).toFixed(1)}" style="animation-delay:${(hasard() * 4).toFixed(2)}s" opacity="${(0.15 + hasard() * 0.5).toFixed(2)}"/>`;
    }).join('');
    const anneaux = ANNEAUX.slice(0, 3).map((a, i) => `<circle class="anneau" r="${a.rayon}" data-anneau="${i}"/>`).join('');
    const voiles = [1, 2, 3].map((i) => {
      const r0 = ANNEAUX[i - 1].rayon, r1 = i === 3 ? 1850 : ANNEAUX[i].rayon;
      return `<path class="voile" data-anneau="${i}" fill-rule="evenodd" d="M ${-r1} 0 A ${r1} ${r1} 0 1 0 ${r1} 0 A ${r1} ${r1} 0 1 0 ${-r1} 0 Z M ${-r0} 0 A ${r0} ${r0} 0 1 1 ${r0} 0 A ${r0} ${r0} 0 1 1 ${-r0} 0 Z"/>
        <text class="nom-anneau" data-anneau="${i}" x="0" y="${-(r0 + (r1 - r0) / 2)}">${echapper(ANNEAUX[i].nom)}</text>`;
    }).join('');
    const liens = LIENS.map(([a, b]) => {
      const A = ETOILE[a], B = ETOILE[b];
      // Le navigateur n'affiche pas le halo d'un trait tout droit : la feuille de style le lui retire.
      const droit = Math.min(Math.abs(A.x - B.x), Math.abs(A.y - B.y)) < 2 ? ' data-droit' : '';
      return `<line class="lien"${droit} data-a="${a}" data-b="${b}" x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/>`;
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
        <button data-c="centre" title="Revenir au Bourg">⌂</button><button data-c="infos" class="infos-ciel" title="La Constellation : ton profil, les anneaux, les figures">ⓘ</button><button data-c="fermer" class="fermer-ciel" title="Fermer (Échap)">✕</button>
      </div>
      <div class="viseur-ciel"></div>`;
    this.svg = this.racine.querySelector('svg')!;
    this.vue = this.racine.querySelector('.vue')!;
    this.bulle = this.racine.querySelector('.ciel-bulle')!;
    this.brancher();
    this.majEtats();
  }

  private brancher() {
    const svg = this.svg;
    // Doigts posés sur la carte : un seul la fait glisser, deux la pincent pour zoomer.
    const doigts = new Map<number, { x: number; y: number }>();
    let pince: number | null = null;
    let pincee = false;
    svg.addEventListener('pointerdown', (e) => {
      svg.setPointerCapture(e.pointerId);
      doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (doigts.size === 2) {
        const [a, b] = [...doigts.values()];
        pince = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        pincee = true;
        this.glisse = null;
        this.cacherBulle();
        return;
      }
      if (doigts.size === 1) pincee = false;
      this.glisse = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, bouge: false };
    });
    svg.addEventListener('pointermove', (e) => {
      if (doigts.has(e.pointerId)) doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pince !== null && doigts.size >= 2) {
        const [a, b] = [...doigts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        this.zoomer(d / pince, (a.x + b.x) / 2, (a.y + b.y) / 2);
        pince = d;
        return;
      }
      if (this.glisse) {
        const dx = e.clientX - this.glisse.x, dy = e.clientY - this.glisse.y;
        if (Math.hypot(dx, dy) > (e.pointerType === 'mouse' ? 4 : 10)) this.glisse.bouge = true;
        if (this.glisse.bouge) {
          this.cam.x = this.glisse.cx + dx;
          this.cam.y = this.glisse.cy + dy;
          this.appliquerCamera();
          this.cacherBulle();
          return;
        }
      }
      if (e.pointerType !== 'mouse') return;
      const g = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest('.etoile') as SVGGElement | null;
      if (g) this.montrerBulle(g.dataset.id!, e.clientX, e.clientY);
      else this.cacherBulle();
    });
    const lever = (e: PointerEvent) => {
      doigts.delete(e.pointerId);
      if (doigts.size < 2) pince = null;
      const g = this.glisse;
      this.glisse = null;
      if (e.type === 'pointercancel' || g?.bouge || pincee) { if (!doigts.size) pincee = false; return; }
      const cible = (document.elementFromPoint(e.clientX, e.clientY) as Element | null)?.closest('.etoile') as SVGGElement | null;
      if (!cible) { if (e.pointerType !== 'mouse') this.cacherBulle(); return; }
      const id = cible.dataset.id!;
      // Au doigt, pas de survol : un premier appui montre l'étoile, un second l'allume.
      if (e.pointerType !== 'mouse' && this.survol !== id && (this.jeu.etatEtoile(id) === 'possible' || this.jeu.etatRenfort(id))) { this.montrerBulle(id, e.clientX, e.clientY); return; }
      this.cliquer(id, e.clientX, e.clientY);
    };
    svg.addEventListener('pointerup', lever);
    svg.addEventListener('pointercancel', lever);
    svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') this.cacherBulle(); });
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
      else if (c === 'infos') { this.cacherBulle(); this.racine.querySelector('.ciel-cote')?.classList.toggle('ouverte'); }
      else if (c === 'eteindre') this.eteindre();
      else if (c === 'quitter') this.quitterVoie(b.dataset.voie!);
      else if (c === 'voir') this.montrerFigure(b.dataset.figure!);
    });
  }

  /** Éteindre tout le ciel : un premier appui demande confirmation, un second (dans les 4 s) éteint. */
  private eteindre() {
    if (!this.jeu.etat.songes.constellation.length) return;
    if (Date.now() < this.confirmeEteindre) {
      this.confirmeEteindre = 0;
      this.jeu.eteindreCiel();
      this.son('boo_1', 0.4);
    } else {
      this.confirmeEteindre = Date.now() + 4000;
      this.son('bip_1', 0.4);
      setTimeout(() => { if (this.ouvert) this.majCote(); }, 4100);
    }
    this.majCote();
  }

  /** Quitter une Voie : là aussi, un second appui confirme. */
  private quitterVoie(id: string) {
    if (this.confirmeVoie.id === id && Date.now() < this.confirmeVoie.fin) {
      this.confirmeVoie = { id: '', fin: 0 };
      this.jeu.quitterVoie(id);
    } else {
      this.confirmeVoie = { id, fin: Date.now() + 4000 };
      this.son('bip_1', 0.4);
      setTimeout(() => { if (this.ouvert) this.majCote(); }, 4100);
    }
    this.majCote();
  }

  /** Amène la carte sur une figure. */
  private montrerFigure(id: string) {
    const ids = ETOILES.filter((e) => e.figure === id);
    this.cam.k = Math.max(this.cam.k, 0.8);
    this.cam.x = -ids.reduce((s, e) => s + e.x, 0) / ids.length * this.cam.k;
    this.cam.y = -ids.reduce((s, e) => s + e.y, 0) / ids.length * this.cam.k;
    this.racine.querySelector('.ciel-cote')?.classList.remove('ouverte');
    this.cacherBulle();
    this.appliquerCamera();
  }

  // ─── La manette : le stick gauche promène la carte sous un viseur ───
  manette(dt: number, g: { x: number; y: number }, d: { x: number; y: number }) {
    if (!this.ouvert) return;
    const vitesse = 0.75 * dt;
    let bouge = false;
    if (g.x || g.y) { this.cam.x -= g.x * vitesse; this.cam.y -= g.y * vitesse; bouge = true; }
    if (Math.abs(d.y) > 0.1) { this.zoomer(1 - d.y * dt * 0.0022); bouge = true; }
    const centre = this.centreCarte();
    // L'étoile la plus proche du viseur (à l'écran) ; sans mouvement, la carte s'y aimante doucement.
    let meilleur: string | null = null, dMin = 46;
    for (const e of ETOILES) {
      if (this.jeu.etatEtoile(e.id) === 'cache') continue;
      const sx = centre.x + this.cam.x + e.x * this.cam.k, sy = centre.y + this.cam.y + e.y * this.cam.k;
      const dd = Math.hypot(sx - centre.x, sy - centre.y);
      if (dd < dMin) { dMin = dd; meilleur = e.id; }
    }
    if (meilleur && !bouge) {
      const e = ETOILE[meilleur];
      const f = Math.min(1, dt * 0.012);
      this.cam.x += (-e.x * this.cam.k - this.cam.x) * f;
      this.cam.y += (-e.y * this.cam.k - this.cam.y) * f;
      bouge = true;
    }
    if (bouge) this.appliquerCamera();
    if (meilleur !== this.visee) {
      this.racine.querySelector('.etoile.visee')?.classList.remove('visee');
      this.visee = meilleur;
      if (meilleur) {
        this.racine.querySelector(`.etoile[data-id="${meilleur}"]`)?.classList.add('visee');
        this.montrerBulle(meilleur, centre.x + 24, centre.y + 24);
      } else this.cacherBulle();
    }
  }

  boutonManette(p: Physique) {
    const centre = this.centreCarte();
    if (p === 'A' && this.visee) this.cliquer(this.visee, centre.x + 24, centre.y + 24);
    else if (p === 'B' || p === 'START') this.fermer();
    else if (p === 'LB' || p === 'LT') this.zoomer(0.8);
    else if (p === 'RB' || p === 'RT') this.zoomer(1.25);
    else if (p === 'X' || p === 'L3' || p === 'R3') { this.cam.x = 0; this.cam.y = 0; this.appliquerCamera(); }
    else if (p === 'Y') this.eteindre();
    else if (p === 'SELECT') this.racine.querySelector('.ciel-cote')?.classList.toggle('ouverte');
  }

  /** Le centre de la carte à l'écran (là où se tient le viseur). */
  private centreCarte() {
    const r = this.svg.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  private zoomer(f: number, sx = window.innerWidth / 2, sy = window.innerHeight / 2) {
    const r = this.svg.getBoundingClientRect();
    const ox = r.left + r.width / 2, oy = r.top + r.height / 2;
    const k = Math.min(2.6, Math.max(0.12, this.cam.k * f));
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
      g.setAttribute('class', `etoile ${ETOILE[g.dataset.id!].type} ${etats[g.dataset.id!]} rang${j.rangEtoile(g.dataset.id!)} ${j.etatRenfort(g.dataset.id!) === 'possible' ? 'renfort' : ''}`);
    });
    this.racine.querySelectorAll<SVGLineElement>('.lien').forEach((l) => {
      const a = etats[l.dataset.a!], b = etats[l.dataset.b!];
      const etat = a === 'allumee' && b === 'allumee' ? 'allume' : (a === 'allumee' && b !== 'cache') || (b === 'allumee' && a !== 'cache') ? 'proche' : '';
      l.setAttribute('class', `lien ${etat}`);
    });
    this.racine.querySelectorAll<SVGElement>('.voile, .nom-anneau').forEach((v) => {
      v.classList.toggle('leve', j.anneauVisible(Number(v.dataset.anneau) as Anneau));
    });
    this.majCote();
    if (this.survol && !this.bulle.classList.contains('cache')) this.montrerBulle(this.survol, this.pos.x, this.pos.y);
  }

  private majCote() {
    const j = this.jeu;
    const s = j.etat.songes;
    const p = j.profilSonge();
    const allumees = s.constellation.length;
    const libres = s.constellation.filter((id) => !ETOILE[id]?.voie).length;
    const profond = j.anneauVisible(3);
    const parFigure = [...FIGURES, ...(profond ? PETITES_FIGURES : [])].map((f) => {
      const toutes = ETOILES.filter((e) => e.figure === f.id);
      const n = toutes.filter((e) => j.etoileAllumee(e.id)).length;
      return `<li style="--c:${f.couleur}"><button data-c="voir" data-figure="${f.id}" title="Voir sur la carte">${echapper(f.nom)}</button><span>${n} / ${toutes.length}</span><small>${echapper(f.desc)}</small></li>`;
    }).join('');
    const lignes = [
      ['PV', `${p.pv}`], ['Dégâts', signe(p.degats)], ['Recharge', signe(-p.recharge)], ['Vitesse', signe(p.vitesse)],
      ['Coups doubles', `${nombre(p.critique)} %`], ['Esquive', `${nombre(p.esquive)} %`], ['Protection', `${nombre(p.protection)} %`], ['Zone', signe(p.zone)],
      ['Choix par niveau', `${p.choix}`], ['Relances', `${p.relances}`], ['Régénération', `${nombre(p.regen)}/s`], ['Lumière', signe(p.xp)],
    ].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
    const anneaux = ANNEAUX.map((a, i) => {
      const vu = j.anneauVisible(i as Anneau);
      return `<li class="${vu ? 'vu' : ''}"><b>${echapper(a.nom)}</b><small>${vu ? 'visible' : `il te faut : ${echapper(RESSOURCE[a.objet!].nom)}`}</small></li>`;
    }).join('');
    const remise = j.remiseCiel();
    this.racine.querySelector('.ciel-cote')!.innerHTML = `
      <h2>La Constellation</h2>
      <p class="petit">Allume les étoiles de proche en proche depuis le Bourg, au centre. Chaque étoile renforce le lapin dans tous les songes. Clique encore sur une petite étoile allumée pour la renforcer, jusqu’au rang III.</p>
      <div class="bourse">${ic('poussiere_songe')}<b>${j.a('poussiere_songe')}</b>${ic('larme_ombre')}<b>${j.a('larme_ombre')}</b>${ic('cristal_reve')}<b>${j.a('cristal_reve')}</b></div>
      <p class="compte"><b>${allumees}</b> étoile${allumees > 1 ? 's' : ''} allumée${allumees > 1 ? 's' : ''}${s.constellation.length > libres ? `, dont ${s.constellation.length - libres} dans tes Voies` : ` sur ${NB_ETOILES_LIBRES}`}${remise ? ` · l’Observatoire t’offre −${remise * 100} % de poussière` : ''}</p>
      <h3>Le lapin dans les songes</h3><div class="profil-ciel">${lignes}</div>
      ${profond ? this.htmlVoies() : ''}
      <h3>Les anneaux du ciel</h3><ul class="anneaux-ciel">${anneaux}</ul>
      <h3>Les figures</h3><ul class="figures">${parFigure}</ul>
      <button data-c="eteindre" class="eteindre ${Date.now() < this.confirmeEteindre ? 'confirmer' : ''}" ${allumees ? '' : 'disabled'}>${Date.now() < this.confirmeEteindre ? 'Sûr ? Appuie encore pour tout éteindre' : `Éteindre le ciel (tout est rendu)${entrees.mode === 'manette' ? ` ${glyphe('Y')}` : ''}`}</button>
      <p class="petit aide">${this.aide()}</p>`;
  }

  /** Les Voies : celles qu'on suit, celles qu'on peut prendre, et ce qui ouvrira la prochaine place. */
  private htmlVoies() {
    const j = this.jeu, suivies = j.voiesSuivies(), places = j.placesVoie();
    const lignes = VOIES.map((v) => {
      const suivie = suivies.includes(v);
      const sur = this.confirmeVoie.id === v.id && Date.now() < this.confirmeVoie.fin;
      const nb = ETOILES.filter((e) => e.voie === v.id && j.etoileAllumee(e.id)).length;
      return `<li class="${suivie ? 'suivie' : ''}" style="--c:${v.couleur}"><button data-c="voir" data-figure="${v.id}" title="Voir sur la carte">${echapper(v.nom)}</button><span>${suivie ? `${nb} / ${ETOILES.filter((e) => e.voie === v.id).length}` : ''}</span>
        <small>${echapper(v.desc)}</small>${suivie ? `<button data-c="quitter" data-voie="${v.id}" class="quitter ${sur ? 'confirmer' : ''}">${sur ? 'Sûr ? Appuie encore' : 'Quitter cette Voie (tout est rendu)'}</button>` : ''}</li>`;
    }).join('');
    const prochaine = SONGES_POUR_VOIE.find((n) => j.songesVaincus() < n);
    const suite = prochaine ? `Une place de plus quand tu auras vaincu ${prochaine} songes différents (${j.songesVaincus()} pour l’instant).`
      : j.etat.abysse.eveils ? '' : 'Une dernière place s’ouvre avec ton premier Éveil, au Puits des échos.';
    return `<h3>Les Voies : ${suivies.length} sur ${places}</h3><p class="petit">Au bout de chaque grande figure, deux spécialisations. ${suite}</p><ul class="figures voies">${lignes}</ul>`;
  }

  private aide() {
    if (entrees.mode === 'manette') {
      return `${glyphe('A')} allumer l’étoile visée · stick gauche : se déplacer · ${glyphe('LB')} ${glyphe('RB')} ou stick droit : zoomer · ${glyphe('X')} revenir au Bourg · ${glyphe('B')} fermer`;
    }
    if (entrees.mode === 'tactile') return 'Glisse pour te déplacer · pince pour zoomer · touche une étoile pour la lire, touche-la encore pour l’allumer';
    return `Glisse pour te déplacer · molette pour zoomer · ${touche('retour')} pour fermer`;
  }

  private cliquer(id: string, x: number, y: number) {
    const etat = this.jeu.etatEtoile(id);
    if (etat === 'possible') {
      this.jeu.allumerEtoile(id);
      const g = this.racine.querySelector(`.etoile[data-id="${id}"]`);
      g?.classList.add('eclot');
      this.montrerBulle(id, x, y);
    } else if (this.jeu.etatRenfort(id) === 'possible') {
      this.jeu.renforcerEtoile(id);
      this.racine.querySelector(`.etoile[data-id="${id}"]`)?.classList.add('eclot');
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
    const rang = this.jeu.rangEtoile(id), renfort = this.jeu.etatRenfort(id);
    const gratuite = etat !== 'allumee' && !Object.keys(this.jeu.prixEtoile(id)).length;
    const prix = e.type === 'origine' || (etat === 'allumee' && !renfort) ? ''
      : gratuite ? '<div class="prix">Déjà payée : elle se rallume gratuitement</div>'
      : `<div class="prix">${Object.entries(this.jeu.prixEtoile(id)).map(([r, n]) => `<span class="${this.jeu.a(r) >= n ? '' : 'manque'}">${ic(r)}${n}</span>`).join('')}</div>`;
    const figure = FIGURE[e.figure]?.nom ?? (e.figure === 'pont' ? 'Entre deux figures' : 'Autour du Bourg');
    this.bulle.innerHTML = `<small>${NOM_TYPE[e.type]} · ${echapper(figure)} · ${echapper(ANNEAUX[e.anneau].nom)}</small>
      <b>${echapper(e.nom)}${rang && rangMax(e) > 1 ? ` · rang ${CHIFFRE[rang]}` : ''}</b><p>${e.type === 'origine' ? 'Là où tout commence. Elle brille toujours.' : echapper(decrireEffet(effetAuRang(e, rang)))}</p>
      ${renfort ? `<p class="suivant">Rang ${CHIFFRE[rang + 1]} : ${echapper(decrireEffet(effetAuRang(e, rang + 1)))}</p>` : ''}${e.voie && rang === 0 && e.type === 'notable' && e.id === `${e.voie}_0` ? `<p class="suivant">${echapper(VOIE[e.voie].desc)}</p>` : ''}${prix}<em class="${renfort ?? etat}">${renfort ? (renfort === 'possible' ? (entrees.mode === 'manette' ? `${glyphe('A')} pour la renforcer.` : entrees.mode === 'tactile' ? 'Touche encore pour la renforcer.' : 'Clique pour la renforcer.') : 'Il te manque de quoi la renforcer.') : etat === 'possible' ? (entrees.mode === 'manette' ? `${glyphe('A')} pour l’allumer.` : entrees.mode === 'tactile' ? 'Touche encore pour l’allumer.' : ETAT_TEXTE[etat]) : ETAT_TEXTE[etat]}</em>`;
    this.bulle.classList.remove('cache');
    const bw = this.bulle.offsetWidth, bh = this.bulle.offsetHeight;
    const marge = window.innerWidth > 900 ? 300 : 8;
    this.bulle.style.left = `${Math.max(8, Math.min(window.innerWidth - bw - marge, x + 16))}px`;
    this.bulle.style.top = `${Math.min(window.innerHeight - bh - 8, y + 16)}px`;
  }

  private cacherBulle() {
    this.survol = null;
    this.bulle.classList.add('cache');
  }
}
