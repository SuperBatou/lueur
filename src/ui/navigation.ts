// La manette dans l'interface (v1.4) : un curseur doré passe d'un bouton à l'autre avec la croix ou le stick,
// A clique, B revient (comme Échap), X fait le clic droit, LB/RB changent de panneau, LT/RT d'onglet,
// le stick droit fait défiler. La carte du ciel a sa propre conduite (voir CielUI).
import { entrees, type Direction, type Navigation, type Physique } from '../entrees.ts';

const SELECTEUR = [
  'button:not(:disabled)', '[data-action]', '[data-menu]', 'input:not([type=hidden]):not([type=file]):not(:disabled)',
  'select:not(:disabled)', 'textarea', 'a[href]', 'label.fichier',
].join(', ');
const ONGLETS = '[data-action^="onglet"], [data-action="filtre-sac"], [data-at-filtre]';

export interface HoteNavigation {
  /** LB/RB : le panneau précédent ou suivant du menu. */
  panneauVoisin(sens: 1 | -1): void;
}

export interface CielManette {
  estOuvert(): boolean;
  manette(dt: number, gauche: { x: number; y: number }, droit: { x: number; y: number }): void;
  boutonManette(p: Physique): void;
}

function visible(el: HTMLElement) {
  if (el.closest('.cache')) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/** Une signature pour retrouver « le même » bouton quand le panneau est redessiné. */
function signature(el: HTMLElement) {
  const d = Object.entries(el.dataset).filter(([k]) => k !== 'focus').sort().map(([k, v]) => `${k}=${v}`).join('&');
  return `${el.tagName}|${el.className.replace(/\b(focus-manette|actif|choisie|vue|survol)\b/g, '').trim()}|${d}|${d ? '' : (el.textContent ?? '').trim().slice(0, 40)}`;
}

function centre(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
}

export class NavigationManette implements Navigation {
  private focus: HTMLElement | null = null;
  private memo: { cle: string; x: number; y: number } | null = null;
  private racineCourante: HTMLElement | null = null;
  private dir: Direction | null = null;
  private prochaineRepetition = 0;
  private horloge = 0;

  constructor(private hote: HoteNavigation, private ciel: CielManette) {}

  /** La couche d'interface au premier plan, s'il y en a une. */
  racine(): HTMLElement | null {
    const ouvert = (id: string) => { const el = document.getElementById(id); return el && !el.classList.contains('cache') ? el : null; };
    return ouvert('accueil') ?? document.getElementById('finale') ?? document.getElementById('menu-contextuel')
      ?? (this.ciel.estOuvert() ? document.getElementById('ciel') : null)
      ?? ouvert('songe-modale') ?? ouvert('dialogue') ?? ouvert('panneau');
  }

  active() { return this.racine() !== null; }

  /** Un autre panneau s'ouvre à la même place : le curseur repart du début. */
  oublier() { this.poser(null); this.memo = null; }

  bouton(p: Physique) {
    const racine = this.racine();
    if (!racine) return;
    if (racine.id === 'ciel') { this.ciel.boutonManette(p); return; }
    if (racine.id === 'dialogue') { if (p === 'A' || p === 'B' || p === 'START') racine.click(); return; }
    switch (p) {
      case 'A': this.valider(); break;
      case 'B': this.retour(); break;
      case 'START': if (racine.id === 'accueil' || racine.id === 'finale') this.valider(); else this.retour(); break;
      case 'X': this.clicDroit(); break;
      case 'LB': if (racine.id === 'panneau') this.hote.panneauVoisin(-1); break;
      case 'RB': if (racine.id === 'panneau') this.hote.panneauVoisin(1); break;
      case 'LT': this.ongletVoisin(-1); break;
      case 'RT': this.ongletVoisin(1); break;
      default: break;
    }
  }

  maj(dt: number) {
    this.horloge += dt;
    const racine = this.racine();
    if (racine !== this.racineCourante) {
      this.racineCourante = racine;
      this.poser(null);
      this.memo = null;
    }
    if (!racine || entrees.mode !== 'manette') { this.poser(null, false); return; }
    if (racine.id === 'ciel') { this.ciel.manette(dt, entrees.stickGauche(), entrees.axeDroit); return; }
    if (racine.id === 'dialogue') return;

    // Le panneau a été redessiné : on retrouve le même bouton (ou le plus proche de l'ancien).
    if (!this.focus || !this.focus.isConnected || !racine.contains(this.focus) || !visible(this.focus)) this.retrouver(racine);
    else if (!this.focus.classList.contains('focus-manette')) this.focus.classList.add('focus-manette');

    // La croix ou le stick gauche : un pas, puis une répétition si on garde la direction.
    const d = entrees.directionTenue();
    if (d !== this.dir) {
      this.dir = d;
      if (d) { this.deplacer(d); this.prochaineRepetition = this.horloge + 380; }
    } else if (d && this.horloge >= this.prochaineRepetition) {
      this.deplacer(d);
      this.prochaineRepetition = this.horloge + 110;
    }
    // Le stick droit fait défiler la liste où se trouve le curseur.
    const dy = entrees.axeDroit.y;
    if (Math.abs(dy) > 0.05) {
      const boite = this.defilable(this.focus ?? racine) ?? this.defilable(racine.querySelector<HTMLElement>('.contenu, .songe-boite') ?? racine);
      if (boite) boite.scrollTop += dy * dt * 1.1;
    }
  }

  // ─── Le curseur ─────────────────────────────────────────────────────
  private candidats(racine: HTMLElement) {
    const vus = new Set<HTMLElement>();
    const liste: HTMLElement[] = [];
    racine.querySelectorAll<HTMLElement>(SELECTEUR).forEach((el) => {
      // Un bouton dans un autre (une étiquette cliquable dans une ligne cliquable) : on garde le plus extérieur.
      const parent = el.parentElement?.closest<HTMLElement>(SELECTEUR);
      if (parent && racine.contains(parent)) return;
      if (!vus.has(el) && visible(el)) { vus.add(el); liste.push(el); }
    });
    return liste;
  }

  private poser(el: HTMLElement | null, oublier = true) {
    if (this.focus && this.focus !== el) this.focus.classList.remove('focus-manette');
    if (!el) { if (oublier) this.focus = null; return; }
    this.focus = el;
    el.classList.add('focus-manette');
    const { x, y } = centre(el);
    this.memo = { cle: signature(el), x, y };
  }

  private retrouver(racine: HTMLElement) {
    const cands = this.candidats(racine);
    if (!cands.length) { this.poser(null); return; }
    let choix: HTMLElement | undefined;
    if (this.memo) {
      const memo = this.memo;
      const memes = cands.filter((c) => signature(c) === memo.cle);
      const proche = (liste: HTMLElement[]) => liste.reduce((a, b) => {
        const ca = centre(a), cb = centre(b);
        return Math.hypot(ca.x - memo.x, ca.y - memo.y) <= Math.hypot(cb.x - memo.x, cb.y - memo.y) ? a : b;
      });
      choix = memes.length ? proche(memes) : proche(cands);
    } else {
      choix = cands.find((c) => c.matches('.carte-choix')) ?? cands.find((c) => !c.matches('.fermer, [data-action="fermer"]')) ?? cands[0];
    }
    this.poser(choix);
    if (!this.memo || this.memo.cle !== signature(choix)) choix.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private deplacer(dir: Direction) {
    const racine = this.racine();
    if (!racine) return;
    const f = this.focus;
    // Sur un curseur (volume, distance de la caméra), gauche et droite changent la valeur.
    if (f instanceof HTMLInputElement && f.type === 'range' && (dir === 'gauche' || dir === 'droite')) {
      if (dir === 'droite') f.stepUp(); else f.stepDown();
      f.dispatchEvent(new Event('input', { bubbles: true }));
      f.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const cands = this.candidats(racine);
    if (!f || !cands.includes(f)) { this.retrouver(racine); return; }
    const a = centre(f);
    let meilleur: HTMLElement | null = null, score = Infinity;
    for (const c of cands) {
      if (c === f) continue;
      const b = centre(c);
      const dx = b.x - a.x, dy = b.y - a.y;
      let avance: number, ecart: number;
      if (dir === 'droite' || dir === 'gauche') {
        avance = dir === 'droite' ? dx : -dx;
        // L'écart vertical compte peu si les deux boutons sont sur la même ligne.
        ecart = Math.max(0, Math.max(a.r.top, b.r.top) - Math.min(a.r.bottom, b.r.bottom)) + Math.abs(dy) * 0.1;
      } else {
        avance = dir === 'bas' ? dy : -dy;
        ecart = Math.max(0, Math.max(a.r.left, b.r.left) - Math.min(a.r.right, b.r.right)) + Math.abs(dx) * 0.1;
      }
      if (avance <= 2) continue;
      const s = avance + ecart * 3;
      if (s < score) { score = s; meilleur = c; }
    }
    if (!meilleur) return;
    this.poser(meilleur);
    meilleur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private defilable(depuis: HTMLElement | null): HTMLElement | null {
    for (let el = depuis; el && el !== document.body; el = el.parentElement) {
      const s = getComputedStyle(el).overflowY;
      if ((s === 'auto' || s === 'scroll') && el.scrollHeight > el.clientHeight + 2) return el;
    }
    return null;
  }

  // ─── Les boutons ────────────────────────────────────────────────────
  private valider() {
    const racine = this.racine();
    if (!racine) return;
    if (!this.focus || !racine.contains(this.focus)) this.retrouver(racine);
    const f = this.focus;
    if (!f) return;
    if (f instanceof HTMLInputElement && f.type === 'range') return;
    if ((f instanceof HTMLInputElement && f.type !== 'checkbox' && f.type !== 'radio') || f instanceof HTMLTextAreaElement) { f.focus(); return; }
    f.click();
  }

  private retour() {
    const menu = document.getElementById('menu-contextuel');
    if (menu) { menu.remove(); return; }
    const racine = this.racine();
    if (!racine || racine.id === 'accueil' || racine.id === 'finale') return;
    // Échap fait déjà tout le reste (fermer le panneau, reprendre le songe, quitter l'atelier…).
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
  }

  private clicDroit() {
    const f = this.focus;
    if (!f || !f.isConnected) return;
    const { x, y } = centre(f);
    f.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }));
  }

  private ongletVoisin(sens: 1 | -1) {
    const racine = this.racine();
    if (!racine) return;
    const onglets = [...racine.querySelectorAll<HTMLElement>(ONGLETS)].filter(visible);
    if (!onglets.length) return;
    const actif = onglets.find((o) => o.classList.contains('actif'));
    const parent = (actif ?? onglets[0]).parentElement;
    const groupe = onglets.filter((o) => o.parentElement === parent);
    const i = actif ? groupe.indexOf(actif) : -1;
    groupe[(i + sens + groupe.length) % groupe.length]?.click();
  }
}
