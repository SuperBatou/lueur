// Entrées partagées (v1.4) : la manette (API Gamepad) et les commandes tactiles parlent le même langage que le clavier.
// Chaque scène déclare ses commandes (« agir », « saut », « élan »…) avec leurs boutons de manette et, s'il le faut,
// un bouton à l'écran pour le tactile. Le clavier reste géré par les scènes elles-mêmes, comme avant.

/** Les boutons d'une manette au format « standard » (disposition Xbox : A en bas, B à droite, X à gauche, Y en haut). */
export type Physique = 'A' | 'B' | 'X' | 'Y' | 'LB' | 'RB' | 'LT' | 'RT' | 'SELECT' | 'START' | 'L3' | 'R3' | 'HAUT' | 'BAS' | 'GAUCHE' | 'DROITE';
const BOUTONS: Physique[] = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'SELECT', 'START', 'L3', 'R3', 'HAUT', 'BAS', 'GAUCHE', 'DROITE'];
export type Direction = 'haut' | 'bas' | 'gauche' | 'droite';

/** Ce que le joueur utilise en ce moment : les aides à l'écran (touches, boutons) suivent. */
export type Mode = 'clavier' | 'manette' | 'tactile';
export type Famille = 'xbox' | 'playstation' | 'nintendo';

export interface Commande {
  action: string;
  manette?: Physique[];
  /** Un bouton à l'écran en mode tactile ; `haut` : dans la rangée du haut (menu, pause), sinon près du pouce droit. */
  tactile?: { libelle: string | (() => string); icone?: string; principal?: boolean; haut?: boolean; visible?: () => boolean };
}

/** La navigation dans l'interface (panneaux, fenêtres) : quand elle est active, la manette lui appartient. */
export interface Navigation {
  active(): boolean;
  bouton(p: Physique): void;
  maj(dt: number): void;
}

type Ecouteur = () => void;
const ZONE_MORTE = 0.22;

function zoneMorte(x: number, y: number) {
  const m = Math.hypot(x, y);
  if (m < ZONE_MORTE) return { x: 0, y: 0 };
  const k = Math.min(1, (m - ZONE_MORTE) / (0.92 - ZONE_MORTE)) / m;
  return { x: x * k, y: y * k };
}

class Entrees {
  mode: Mode = 'clavier';
  famille: Famille = 'xbox';
  /** Une manette a déjà servi : les aides de manette ont un sens. */
  manetteVue = false;
  navigation: Navigation | null = null;
  /** Les boutons qu'aucune commande de la scène n'utilise (Start ouvre le menu, par exemple). */
  global: Partial<Record<Physique, () => void>> = {};
  /** Le texte d'invite affiché en ce moment (les boutons tactiles en tirent leur verbe). */
  invite = '';

  private schema: Commande[] = [];
  private ecouteurs = new Map<string, Set<Ecouteur>>();
  private changements = new Set<(quoi: 'mode' | 'schema') => void>();
  private tenus = new Set<Physique>();
  /** Boutons appuyés pendant que l'interface avait la main : ils ne comptent pas dans le jeu avant d'être relâchés. */
  private captures = new Set<Physique>();
  private tenusTactile = new Set<string>();
  private axeGauche = { x: 0, y: 0 };
  axeDroit = { x: 0, y: 0 };
  axeTactile = { x: 0, y: 0 };
  private dernier = 0;
  private bougeSouris = 0;

  constructor() {
    if (typeof window === 'undefined') return;
    document.body.classList.add('mode-clavier');
    requestAnimationFrame(this.boucle);
    window.addEventListener('gamepadconnected', (e) => this.reconnaitre((e as GamepadEvent).gamepad));
    window.addEventListener('keydown', (e) => { if (e.isTrusted) this.changerMode('clavier'); }, true);
    window.addEventListener('pointerdown', (e) => this.changerMode(e.pointerType === 'mouse' ? 'clavier' : 'tactile'), true);
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || this.mode === 'clavier') return;
      // Un souffle sur la souris ne doit pas cacher le curseur de la manette : il faut vraiment la bouger.
      this.bougeSouris += Math.abs(e.movementX) + Math.abs(e.movementY);
      if (this.bougeSouris > 40) this.changerMode('clavier');
    }, true);
  }

  // ─── Les scènes ─────────────────────────────────────────────────────
  /** Déclare les commandes de la scène ; renvoie de quoi les retirer à sa fermeture. */
  definir(commandes: Commande[]) {
    this.schema = commandes;
    this.tenusTactile.clear();
    this.signaler('schema');
    return () => { if (this.schema === commandes) { this.schema = []; this.tenusTactile.clear(); this.signaler('schema'); } };
  }
  commandes() { return this.schema; }

  /** Écoute une action (un appui de manette ou un bouton tactile) ; renvoie de quoi se désabonner. */
  sur(action: string, f: Ecouteur) {
    if (!this.ecouteurs.has(action)) this.ecouteurs.set(action, new Set());
    this.ecouteurs.get(action)!.add(f);
    return () => { this.ecouteurs.get(action)?.delete(f); };
  }

  emettre(action: string) {
    for (const f of [...(this.ecouteurs.get(action) ?? [])]) f();
  }

  /** Le bouton de l'action est-il tenu (manette ou écran) ? Sert aux gestes qu'on garde appuyés : récolter, l'élan. */
  tenu(action: string) {
    if (this.tenusTactile.has(action)) return true;
    for (const c of this.schema) {
      if (c.action === action && c.manette?.some((p) => this.tenus.has(p) && !this.captures.has(p))) return true;
    }
    return false;
  }

  /** Le déplacement voulu (stick gauche, croix, joystick tactile) : un vecteur de longueur 1 au plus. */
  axe() {
    let x = this.axeTactile.x, y = this.axeTactile.y;
    if (!this.navigation?.active()) {
      x += this.axeGauche.x; y += this.axeGauche.y;
      if (this.libre('GAUCHE')) x -= 1;
      if (this.libre('DROITE')) x += 1;
      if (this.libre('HAUT')) y -= 1;
      if (this.libre('BAS')) y += 1;
    }
    const m = Math.hypot(x, y);
    return m > 1 ? { x: x / m, y: y / m } : { x, y };
  }

  /** Le premier bouton de manette qui fait cette action dans la scène (pour les aides à l'écran). */
  boutonDe(action: string): Physique | null {
    return this.schema.find((c) => c.action === action)?.manette?.[0] ?? null;
  }

  // ─── Le tactile ─────────────────────────────────────────────────────
  appuiTactile(action: string) {
    this.tenusTactile.add(action);
    this.emettre(action);
  }
  relacheTactile(action: string) { this.tenusTactile.delete(action); }

  // ─── La manette, lue à chaque image ─────────────────────────────────
  /** Pour la navigation : le bouton est-il tenu, et la direction voulue (stick gauche ou croix). */
  estTenu(p: Physique) { return this.tenus.has(p); }
  directionTenue(): Direction | null {
    const { x, y } = this.axeGauche;
    if (this.tenus.has('HAUT')) return 'haut';
    if (this.tenus.has('BAS')) return 'bas';
    if (this.tenus.has('GAUCHE')) return 'gauche';
    if (this.tenus.has('DROITE')) return 'droite';
    if (Math.max(Math.abs(x), Math.abs(y)) < 0.5) return null;
    return Math.abs(x) > Math.abs(y) ? (x < 0 ? 'gauche' : 'droite') : (y < 0 ? 'haut' : 'bas');
  }
  stickGauche() { return this.axeGauche; }

  private libre(p: Physique) { return this.tenus.has(p) && !this.captures.has(p); }

  private boucle = (t: number) => {
    const dt = Math.min(100, t - this.dernier || 16);
    this.dernier = t;
    try {
      this.lireManette();
      this.navigation?.maj(dt);
    } catch (e) { console.error(e); }
    requestAnimationFrame(this.boucle);
  };

  private reconnaitre(pad: Gamepad) {
    const id = pad.id.toLowerCase();
    // « Wireless Controller » tout court : une manette Sony (l'Xbox, elle, dit « Xbox Wireless Controller »).
    this.famille = /xbox|xinput|045e/.test(id) ? 'xbox'
      : /054c|playstation|dualshock|dualsense|^wireless controller/.test(id) ? 'playstation'
        : /057e|nintendo|pro controller|joy-con/.test(id) ? 'nintendo' : 'xbox';
  }

  private lireManette() {
    const pads = navigator.getGamepads?.() ?? [];
    let pad: Gamepad | null = null;
    for (const p of pads) {
      if (!p || !p.connected) continue;
      if (!pad || (p.mapping === 'standard' && pad.mapping !== 'standard')) pad = p;
    }
    if (!pad) {
      this.tenus.clear(); this.captures.clear();
      this.axeGauche = { x: 0, y: 0 }; this.axeDroit = { x: 0, y: 0 };
      return;
    }
    const b = (i: number) => { const x = pad!.buttons[i]; return !!x && (x.pressed || x.value > 0.5); };
    const etat: Record<Physique, boolean> = {
      A: b(0), B: b(1), X: b(2), Y: b(3), LB: b(4), RB: b(5), LT: b(6), RT: b(7), SELECT: b(8), START: b(9), L3: b(10), R3: b(11),
      HAUT: b(12), BAS: b(13), GAUCHE: b(14), DROITE: b(15),
    };
    this.axeGauche = zoneMorte(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    this.axeDroit = zoneMorte(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
    let actif = !!(this.axeGauche.x || this.axeGauche.y || this.axeDroit.x || this.axeDroit.y);
    const appuis: Physique[] = [];
    for (const p of BOUTONS) {
      if (etat[p] && !this.tenus.has(p)) { this.tenus.add(p); appuis.push(p); }
      else if (!etat[p] && this.tenus.has(p)) { this.tenus.delete(p); this.captures.delete(p); }
    }
    if (appuis.length) actif = true;
    if (actif) {
      if (!this.manetteVue) { this.manetteVue = true; this.reconnaitre(pad); }
      this.changerMode('manette');
    }
    for (const p of appuis) this.appui(p);
  }

  private appui(p: Physique) {
    if (this.navigation?.active()) {
      this.captures.add(p);
      this.navigation.bouton(p);
      return;
    }
    const commandes = this.schema.filter((c) => c.manette?.includes(p));
    if (commandes.length) for (const c of commandes) this.emettre(c.action);
    else this.global[p]?.();
  }

  /** Un bouton tenu depuis une fenêtre qui vient de se fermer ne doit pas agir dans le jeu tant qu'il n'est pas relâché. */
  capturerTout() { for (const p of this.tenus) this.captures.add(p); }

  // ─── Le mode, pour les aides à l'écran ──────────────────────────────
  changerMode(m: Mode) {
    if (m !== 'clavier') this.bougeSouris = 0;
    if (m === this.mode) return;
    this.mode = m;
    this.bougeSouris = 0;
    const cl = document.body.classList;
    cl.toggle('mode-clavier', m === 'clavier');
    cl.toggle('mode-manette', m === 'manette');
    cl.toggle('mode-tactile', m === 'tactile');
    this.signaler('mode');
  }

  quandChange(f: (quoi: 'mode' | 'schema') => void) { this.changements.add(f); }
  private signaler(quoi: 'mode' | 'schema') { for (const f of this.changements) f(quoi); }
}

export const entrees = new Entrees();
