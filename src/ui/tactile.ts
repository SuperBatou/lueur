// La version mobile (v1.4) : un joystick sous le pouce gauche, les boutons de la scène sous le pouce droit,
// l'appui long pour le clic droit, et l'écran adapté (classe `tactile` sur le body).
// Les boutons viennent des commandes déclarées par chaque scène (voir src/entrees.ts).
import { entrees, type Commande } from '../entrees.ts';
import { verbeInvite } from './touches.ts';

export type PreferenceTactile = 'auto' | 'oui' | 'non';
const CLE_PREFERENCE = 'lueur.tactile';
const RAYON = 52;

/** Un téléphone ou une tablette : écran tactile comme pointeur principal, ou un navigateur mobile. */
export function appareilMobile() {
  const ua = navigator.userAgent;
  const grossier = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return grossier || /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle|Opera Mini/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** Plein écran et paysage, là où le navigateur le permet (pas sur iPhone : il faut l'ajouter à l'écran d'accueil). */
export function pleinEcran() {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  const fait = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : (el.webkitRequestFullscreen?.(), Promise.resolve());
  Promise.resolve(fait).then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.('landscape')).catch(() => {});
}
export const pleinEcranPossible = () => !!(document.documentElement.requestFullscreen || (document.documentElement as HTMLElement & { webkitRequestFullscreen?: unknown }).webkitRequestFullscreen);

export class Tactile {
  preference: PreferenceTactile = 'auto';
  private racine: HTMLDivElement;
  private zone: HTMLDivElement;
  private base: HTMLDivElement;
  private manche: HTMLDivElement;
  private bas: HTMLDivElement;
  private haut: HTMLDivElement;
  private doigt: number | null = null;
  private origine = { x: 0, y: 0 };
  private touchesVues = false;

  /** `bloque` : une fenêtre est ouverte (panneau, dialogue, ciel…) et les commandes du jeu se cachent. */
  constructor(private bloque: () => boolean, private surMenu: () => void) {
    const p = localStorage.getItem(CLE_PREFERENCE);
    if (p === 'oui' || p === 'non') this.preference = p;

    this.racine = document.createElement('div');
    this.racine.id = 'tactile';
    this.racine.innerHTML = `
      <div class="zone-joystick"><div class="base-joystick"><div class="manche-joystick"></div></div></div>
      <div class="tactile-bas"></div><div class="tactile-haut"></div>`;
    document.querySelector('#ui')!.append(this.racine);
    this.zone = this.racine.querySelector('.zone-joystick')!;
    this.base = this.racine.querySelector('.base-joystick')!;
    this.manche = this.racine.querySelector('.manche-joystick')!;
    this.bas = this.racine.querySelector('.tactile-bas')!;
    this.haut = this.racine.querySelector('.tactile-haut')!;

    const tourner = document.createElement('div');
    tourner.id = 'tourner';
    tourner.innerHTML = `<div><b>Tourne ton téléphone</b><p>Lueur se joue à l’horizontale : le monde a plus de place, et tes deux pouces aussi.</p><button>Jouer quand même</button></div>`;
    tourner.querySelector('button')!.addEventListener('click', () => document.body.classList.add('portrait-accepte'));
    document.body.append(tourner);

    this.brancherJoystick();
    this.brancherAppuiLong();
    this.brancherClicFantome();
    entrees.quandChange((quoi) => {
      if (quoi === 'schema') this.construireBoutons();
      if (quoi === 'mode' && entrees.mode === 'tactile' && this.preference === 'auto' && !document.body.classList.contains('tactile')) this.appliquer(true);
    });
    // Le pinch-zoom de Safari, qui ignore user-scalable=no ; et pas de menu du navigateur sur le jeu.
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.querySelector('#jeu')?.addEventListener('contextmenu', (e) => e.preventDefault());
    this.appliquer();
    setInterval(() => this.maj(), 200);
  }

  /** Les commandes tactiles sont-elles montrées ? */
  actif() { return document.body.classList.contains('tactile'); }

  choisir(p: PreferenceTactile) {
    this.preference = p;
    if (p === 'auto') localStorage.removeItem(CLE_PREFERENCE); else localStorage.setItem(CLE_PREFERENCE, p);
    this.appliquer();
  }

  /** `vu` : on vient de toucher l'écran (un portable à écran tactile, par exemple). */
  private appliquer(vu = false) {
    if (vu) this.touchesVues = true;
    const oui = this.preference === 'oui' || (this.preference === 'auto' && (appareilMobile() || this.touchesVues));
    document.body.classList.toggle('tactile', oui);
    if (oui && entrees.mode === 'clavier' && appareilMobile()) entrees.changerMode('tactile');
    this.relacherJoystick();
    this.construireBoutons();
  }

  // ─── Le joystick : il apparaît là où le pouce se pose ───────────────
  private brancherJoystick() {
    const z = this.zone;
    z.addEventListener('pointerdown', (e) => {
      if (this.doigt !== null) return;
      e.preventDefault();
      this.doigt = e.pointerId;
      z.setPointerCapture(e.pointerId);
      this.origine = { x: e.clientX, y: e.clientY };
      const r = z.getBoundingClientRect();
      this.base.style.left = `${e.clientX - r.left}px`;
      this.base.style.top = `${e.clientY - r.top}px`;
      this.base.classList.add('actif');
      this.bouger(e);
    });
    z.addEventListener('pointermove', (e) => { if (e.pointerId === this.doigt) this.bouger(e); });
    const lacher = (e: PointerEvent) => { if (e.pointerId === this.doigt) this.relacherJoystick(); };
    z.addEventListener('pointerup', lacher);
    z.addEventListener('pointercancel', lacher);
    z.addEventListener('lostpointercapture', lacher);
  }

  private bouger(e: PointerEvent) {
    let dx = e.clientX - this.origine.x, dy = e.clientY - this.origine.y;
    const m = Math.hypot(dx, dy);
    if (m > RAYON) {
      // Le joystick suit le pouce qui dépasse : pas besoin de revenir au centre pour changer de direction.
      const k = (m - RAYON) / m;
      this.origine.x += dx * k; this.origine.y += dy * k;
      const r = this.zone.getBoundingClientRect();
      this.base.style.left = `${this.origine.x - r.left}px`;
      this.base.style.top = `${this.origine.y - r.top}px`;
      dx = e.clientX - this.origine.x; dy = e.clientY - this.origine.y;
    }
    this.manche.style.transform = `translate(${dx}px, ${dy}px)`;
    const n = Math.hypot(dx, dy) / RAYON;
    entrees.axeTactile = n < 0.18 ? { x: 0, y: 0 } : { x: dx / RAYON, y: dy / RAYON };
  }

  private relacherJoystick() {
    this.doigt = null;
    entrees.axeTactile = { x: 0, y: 0 };
    this.manche.style.transform = '';
    this.base.classList.remove('actif');
    this.base.style.left = '';
    this.base.style.top = '';
  }

  // ─── Les boutons de la scène ────────────────────────────────────────
  private construireBoutons() {
    const commandes = entrees.commandes().filter((c) => c.tactile);
    const bouton = (c: Commande) => {
      const t = c.tactile!;
      return `<button class="tactile-bouton ${t.principal ? 'principal' : ''} ${t.haut ? 'petit' : ''}" data-tactile="${c.action}">${t.icone ? `<i>${t.icone}</i>` : ''}<span></span></button>`;
    };
    this.bas.innerHTML = commandes.filter((c) => !c.tactile!.haut).map(bouton).join('');
    this.haut.innerHTML = commandes.filter((c) => c.tactile!.haut).map(bouton).join('');
    for (const el of this.racine.querySelectorAll<HTMLButtonElement>('.tactile-bouton')) {
      const action = el.dataset.tactile!;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        el.classList.add('appui');
        this.boutonAppuye = el;
        navigator.vibrate?.(8);
        if (action === 'menu') this.surMenu(); else entrees.appuiTactile(action);
      });
      const lacher = () => { el.classList.remove('appui'); entrees.relacheTactile(action); };
      el.addEventListener('pointerup', lacher);
      el.addEventListener('pointercancel', lacher);
      el.addEventListener('lostpointercapture', lacher);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    this.maj();
  }

  /** Libellés et boutons visibles selon la situation (une cible à côté, un meuble en main, l'élan appris…). */
  private maj() {
    const montrer = this.actif() && (entrees.mode === 'tactile' || (this.preference === 'oui' && entrees.mode !== 'manette')) && !this.bloque();
    this.racine.classList.toggle('cache', !montrer);
    if (!montrer) { if (this.doigt !== null) this.relacherJoystick(); return; }
    const commandes = entrees.commandes();
    let rang = 0;
    for (const el of this.bas.querySelectorAll<HTMLElement>('.tactile-bouton')) {
      const c = commandes.find((x) => x.action === el.dataset.tactile);
      const vu = !!c?.tactile && (c.tactile.visible?.() ?? true);
      el.classList.toggle('cache', !vu);
      if (!vu) continue;
      if (!c!.tactile!.principal) el.dataset.place = String(++rang);
      this.etiqueter(el, c!);
    }
    for (const el of this.haut.querySelectorAll<HTMLElement>('.tactile-bouton')) {
      const c = commandes.find((x) => x.action === el.dataset.tactile);
      const vu = !!c?.tactile && (c.tactile.visible?.() ?? true);
      el.classList.toggle('cache', !vu);
      if (vu) this.etiqueter(el, c!);
    }
  }

  private etiqueter(el: HTMLElement, c: Commande) {
    const t = c.tactile!;
    let texte = typeof t.libelle === 'function' ? t.libelle() : t.libelle;
    // Le gros bouton prend le verbe de l'invite : « Couper », « Parler », « Ouvrir »…
    if (c.action === 'agir' && texte === 'Agir') texte = verbeInvite(entrees.invite, 'E') ?? texte;
    if (c.action === 'ranger' && texte === 'Autre') texte = verbeInvite(entrees.invite, 'R') ?? texte;
    const span = el.querySelector('span')!;
    if (span.textContent !== texte) span.textContent = texte;
    el.classList.toggle('long', texte.length > 8);
  }

  // ─── Le clic qui traverse ───────────────────────────────────────────
  /** Le bouton du jeu touché en dernier, tant qu'aucun autre appui n'a eu lieu. */
  private boutonAppuye: HTMLElement | null = null;

  /**
   * Un bouton du jeu agit dès l'appui. S'il ouvre une fenêtre, le navigateur envoie ensuite le clic du même doigt
   * à ce qui vient d'apparaître dessous : on l'avale, sinon on achèterait sans le vouloir.
   */
  private brancherClicFantome() {
    document.addEventListener('pointerdown', () => { this.boutonAppuye = null; }, true);
    document.addEventListener('click', (e) => {
      const bouton = this.boutonAppuye;
      this.boutonAppuye = null;
      if (!bouton || !e.isTrusted || bouton.contains(e.target as Node)) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);
  }

  // ─── L'appui long fait le clic droit (Carnet, atelier du bâton) ─────
  private brancherAppuiLong() {
    let minuteur = 0;
    let depart = { x: 0, y: 0 };
    let lance = 0;
    const annuler = () => { clearTimeout(minuteur); minuteur = 0; };
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      const cible = e.target as HTMLElement;
      if (!cible.closest?.('#panneau, #songe-modale')) return;
      depart = { x: e.clientX, y: e.clientY };
      annuler();
      minuteur = window.setTimeout(() => {
        minuteur = 0;
        lance = Date.now();
        navigator.vibrate?.(15);
        cible.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: depart.x, clientY: depart.y, button: 2 }));
      }, 480);
    }, true);
    document.addEventListener('pointermove', (e) => { if (minuteur && Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 10) annuler(); }, true);
    document.addEventListener('pointerup', annuler, true);
    document.addEventListener('pointercancel', annuler, true);
    // Le menu du navigateur (Android) : s'il arrive le premier, il fait l'affaire ; sinon on l'étouffe.
    document.addEventListener('contextmenu', (e) => {
      if (!e.isTrusted) return;
      if (minuteur) { annuler(); lance = Date.now(); return; }
      if (Date.now() - lance < 1000) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    // Le doigt qui se lève après un appui long ne doit pas cliquer en plus.
    document.addEventListener('click', (e) => { if (Date.now() - lance < 700) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  }
}
