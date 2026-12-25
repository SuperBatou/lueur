// Ce qui s'affiche par-dessus le jeu : familles de notifications, et la pile discrète des petits écrans.

/** Les familles qu'on peut couper dans les Options. Le type 'info' (la réponse à un geste) n'en fait pas partie : il s'affiche toujours. */
export const FAMILLES_NOTIFS: { id: string; nom: string; types: string[] }[] = [
  { id: 'decouvertes', nom: 'Découvertes', types: ['codex', 'rare', 'royaume'] },
  { id: 'succes', nom: 'Succès et défis', types: ['succes'] },
  { id: 'quetes', nom: 'Quêtes', types: ['quete', 'principale', 'serie'] },
  { id: 'progres', nom: 'Niveaux et chantiers', types: ['niveau', 'chantier', 'harmonie', 'offrande'] },
];
export const familleNotif = (type: string) => FAMILLES_NOTIFS.find((f) => f.types.includes(type))?.id;

/** Au-delà, les nouvelles en attente se résument en une ligne. */
const ATTENTE_MAX = 3;

/** Une seule notification à la fois, brève, les suivantes attendent leur tour. */
export class PileDiscrete {
  private attente: HTMLElement[] = [];
  private enTrop = 0;
  private montre: HTMLElement | null = null;
  private minuteur = 0;

  constructor(private pile: HTMLElement) {}

  ajouter(el: HTMLElement, info: boolean) {
    // La réponse à un geste passe devant : elle n'a de sens que tout de suite.
    if (info) { this.montrer(el); return; }
    if (this.attente.length >= ATTENTE_MAX) this.enTrop++;
    else this.attente.push(el);
    if (!this.montre) this.suivante();
  }

  vider() {
    clearTimeout(this.minuteur);
    this.attente = [];
    this.enTrop = 0;
    this.montre?.remove();
    this.montre = null;
  }

  private suivante() {
    const prochaine = this.attente.shift();
    if (prochaine) { this.montrer(prochaine); return; }
    if (!this.enTrop) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = `Et ${this.enTrop} autre${this.enTrop > 1 ? 's' : ''} nouvelle${this.enTrop > 1 ? 's' : ''}`;
    this.enTrop = 0;
    this.montrer(el);
  }

  private montrer(el: HTMLElement) {
    clearTimeout(this.minuteur);
    this.montre?.remove();
    this.montre = el;
    this.pile.prepend(el);
    const duree = Math.min(4500, 1500 + (el.textContent ?? '').length * 35);
    this.minuteur = window.setTimeout(() => {
      el.classList.add('part');
      this.minuteur = window.setTimeout(() => { el.remove(); this.montre = null; this.suivante(); }, 250);
    }, duree);
  }
}
