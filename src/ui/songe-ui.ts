// Interface des Songes, en HTML par-dessus le canvas : PV, XP, minuteur, bâton, choix de niveau, atelier, pause et bilan.
import { entrees } from '../entrees.ts';
import { touche } from './touches.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { NIVEAU_MAX_PASSIF, OMBRE, PASSIF, SAVOIR, SONGE, type PassifId } from '../data/songes.ts';
import type { BilanAbysse, ResultatSonge } from '../jeu/jeu.ts';
import { fmt } from '../data/abysse.ts';
import { urlIcone } from './icones.ts';
import { CHIFFRE_RANG, COULEUR_TYPE, NOM_TYPE, runeDe, type StatsBaton } from '../data/runes.ts';
import { GestesAtelier, etatAtelierNeuf, htmlAtelier, modeleNuit, type EtatAtelier, type ModeleAtelier } from './atelier.ts';

/** Un choix de niveau. Renfort du bâton (« baton ») : mana, cadence, emplacement ou rang (cible : case du bâton). */
export interface ChoixSonge { type: 'passif' | 'soin' | 'poussiere' | 'rune' | 'baton'; id?: string; niveau: number; cible?: number; rune?: string; /** Exemplaires déjà tenus cette nuit (fusion). */ tenues?: number }

export interface EtatHudSonge {
  pv: number; pvMax: number; niveau: number; xp: number; xpBesoin: number; temps: number; ombres: number;
  butin: Record<string, number>; sacoche: number; fusions: number; passifs: { id: PassifId; niveau: number }[];
  boss: number | null; egide: boolean | null;
  nomBoss: string; tempsBoss: number;
  baton: { suite: (string | null)[]; index: number; mana: number; manaMax: number; alerte: string; sang?: boolean };
  veille: number;
  /** Songe sans fond : profondeur, altérations, brèche ouverte. */
  profondeur?: number; alterations?: string[]; breche?: boolean;
  /** Accéléré : ×1, ×2 ou ×5. */
  vitesse: number;
}

/** La suite du bâton en petites cases : la prochaine rune lue est entourée. */
export function casesBaton(suite: (string | null)[], index = -1, choisie = -1, action = '') {
  return suite.map((id, k) => {
    const r = runeDe(id);
    const attrs = action ? `data-${action}="${k}"` : '';
    return `<button class="case-rune ${k === index ? 'courante' : ''} ${k === choisie ? 'choisie' : ''} ${r ? '' : 'vide'}" ${attrs}
      title="${r ? echapper(`${r.nom} (${NOM_TYPE[r.type]}, ${r.mana} mana) : ${r.desc}`) : 'Emplacement vide'}"
      style="${r ? `--c:${COULEUR_TYPE[r.type]}` : ''}">${r ? ic(r.id) : ''}</button>`;
  }).join('');
}

const ic = (id: string, cls = '') => `<img class="ic ${cls}" src="${urlIcone(id)}" alt="">`;
const echapper = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const points = (n: number, max: number) => `<span class="pips">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(Math.max(0, max - n))}</span>`;

export class SongeUI {
  private racine: HTMLElement;
  /** Le HUD, réécrit à chaque changement ; les annonces vivent à côté, pour que leur animation ne reparte pas à zéro. */
  private hud: HTMLElement;
  private annonces: HTMLElement;
  private modale: HTMLElement;
  private dernier = '';
  private resoudre: ((v: number | 'relance') => void) | null = null;
  private clavier: ((e: KeyboardEvent) => void) | null = null;
  /** La scène du songe écoute le bouton « Atelier » du HUD. */
  surAtelier: (() => void) | null = null;
  /** … et le bouton de vitesse (×1, ×2, ×5). */
  surVitesse: (() => void) | null = null;
  private modeleAtelier: ModeleAtelier | null = null;
  private uiAtelier: EtatAtelier = etatAtelierNeuf();
  private rendreAtelier: () => void = () => {};

  constructor(private son: (cle: string, v?: number) => void) {
    this.racine = document.createElement('div');
    this.racine.id = 'songe-ui';
    this.racine.className = 'cache';
    this.hud = document.createElement('div');
    this.annonces = document.createElement('div');
    this.hud.style.display = this.annonces.style.display = 'contents';
    this.racine.append(this.hud, this.annonces);
    this.modale = document.createElement('div');
    this.modale.id = 'songe-modale';
    this.modale.className = 'cache';
    document.querySelector('#ui')!.append(this.racine, this.modale);
    this.racine.addEventListener('click', (e) => {
      const cible = e.target as HTMLElement;
      if (cible.closest('[data-atelier]')) this.surAtelier?.();
      else if (cible.closest('[data-vitesse]')) this.surVitesse?.();
    });
    new GestesAtelier(this.modale, () => this.modeleAtelier, () => this.uiAtelier, () => { this.son('bip_1', 0.25); this.rendreAtelier(); });
  }

  montrer() { this.racine.classList.remove('cache'); this.dernier = ''; }
  cacher() {
    this.racine.classList.add('cache');
    this.modale.classList.add('cache');
    if (this.clavier) window.removeEventListener('keydown', this.clavier);
    this.clavier = null;
  }

  annonce(texte: string) {
    const el = document.createElement('div');
    el.className = 'songe-annonce';
    el.textContent = texte;
    const petit = window.innerHeight < 560;
    el.style.top = `${(petit ? 96 : 160) + this.annonces.querySelectorAll('.songe-annonce:not(.part)').length * (petit ? 40 : 56)}px`;
    this.annonces.append(el);
    setTimeout(() => el.classList.add('part'), 3200);
    setTimeout(() => el.remove(), 3900);
  }

  maj(e: EtatHudSonge, force = false) {
    const restant = Math.max(0, e.tempsBoss - e.temps);
    const html = `
      <div class="songe-xp"><div style="width:${Math.min(100, e.xp / e.xpBesoin * 100)}%"></div><span>Niveau ${e.niveau}</span></div>
      <div class="songe-haut">
        <div class="songe-pv"><label>${ic('coeur')}<b>${Math.ceil(Math.max(0, e.pv))} / ${Math.round(e.pvMax)}</b>${e.egide === null ? '' : `<em class="${e.egide ? 'pret' : ''}" title="Égide">◈</em>`}</label>
          <div class="barre rouge"><div style="width:${Math.max(0, e.pv / e.pvMax * 100)}%"></div></div></div>
        <div class="songe-temps"><button class="vitesse ${e.vitesse > 1 ? 'rapide' : ''}" data-vitesse title="Vitesse de la nuit : ×1, ×2, ×5 (V)">»×${e.vitesse} ${touche('vitesse')}</button><b>${mmss(e.temps)}</b>${e.profondeur ? `<em class="veille profondeur">Profondeur ${e.profondeur}</em>` : e.veille ? `<em class="veille">Veille ${e.veille}</em>` : ''}<small>${e.breche ? 'La brèche est ouverte !' : restant > 0 ? `${echapper(e.nomBoss)} dans ${mmss(restant)}` : `${echapper(e.nomBoss)} !`}</small>${e.alterations?.length ? `<small class="alterations">${e.alterations.map(echapper).join(' · ')}</small>` : ''}</div>
        <div class="songe-compte"><span title="Ombres dissipées">${ic('songes')}<b>${e.ombres}</b></span>
          <span title="Poussière de songe ramassée">${ic('poussiere_songe')}<b>${e.butin.poussiere_songe ?? 0}</b></span>
          ${e.butin.larme_ombre ? `<span title="Larmes d’ombre">${ic('larme_ombre')}<b>${e.butin.larme_ombre}</b></span>` : ''}</div>
      </div>
      ${e.boss !== null ? `<div class="songe-boss"><label>${echapper(e.nomBoss)}</label><div class="barre rouge"><div style="width:${e.boss * 100}%"></div></div></div>` : ''}
      <div class="songe-baton">
        <div class="cases">${casesBaton(e.baton.suite, e.baton.index)}<button class="ouvrir-atelier" data-atelier title="Atelier du bâton (Tab)">Atelier ${touche('atelier')}${e.fusions ? '<i class="fusion">Fusion !</i>' : e.sacoche ? `<i>${e.sacoche}</i>` : ''}</button></div>
        ${e.baton.sang ? '<div class="mana sang"><small>Livre de sang : chaque tir coûte des PV</small></div>'
          : `<div class="mana"><div class="barre bleu"><div style="width:${Math.max(0, Math.min(100, e.baton.mana / Math.max(1, e.baton.manaMax) * 100))}%"></div></div><small>${Math.floor(e.baton.mana)} / ${e.baton.manaMax} mana</small></div>`}
        ${e.baton.alerte ? `<small class="alerte">${echapper(e.baton.alerte)}</small>` : ''}
      </div>
      <div class="songe-sorts">
        ${e.passifs.map((p) => `<div class="emplacement passif" title="${echapper(PASSIF[p.id].nom)}">${ic(`passif:${p.id}`)}${points(p.niveau, NIVEAU_MAX_PASSIF)}</div>`).join('')}
      </div>`;
    if (!force && html === this.dernier) return;
    this.dernier = html;
    this.hud.innerHTML = html;
  }

  private ouvrirModale(html: string) {
    this.modale.innerHTML = html;
    this.modale.classList.remove('cache');
  }

  private fermerModale() {
    this.modale.classList.add('cache');
    if (this.clavier) window.removeEventListener('keydown', this.clavier);
    this.clavier = null;
  }

  private ecouterClavier(f: (e: KeyboardEvent) => void) {
    if (this.clavier) window.removeEventListener('keydown', this.clavier);
    this.clavier = f;
    window.addEventListener('keydown', f);
  }

  /** Choix de niveau : renvoie l'index choisi, ou « relance ». Touches 1 à 4 ou clic. */
  choisir(options: ChoixSonge[], niveau: number, relances: number): Promise<number | 'relance'> {
    const cartes = options.map((o, i) => {
      let icone = 'eclat', nom = '', desc = '', etiquette = '', style = '';
      if (o.type === 'baton') {
        etiquette = 'Renfort du bâton';
        if (o.id === 'mana') { icone = 'rune_source'; nom = 'Source vive'; desc = '+20 % de mana et de régénération pour la nuit.'; }
        else if (o.id === 'cadence') { icone = 'rune_cadence'; nom = 'Main leste'; desc = 'Le bâton tire 8 % plus vite pour la nuit.'; }
        else if (o.id === 'emplacement') { icone = 'rune_vierge'; nom = 'Case de plus'; desc = 'Le bâton gagne une case pour la nuit (une rune de la sacoche s’y pose).'; }
        else { const r = runeDe(o.rune)!; icone = r.id; nom = `Aiguiser : ${r.nom}`; desc = `Cette rune de ton bâton passe au rang ${CHIFFRE_RANG[o.niveau]} pour la nuit : plus forte, moins chère.`; }
      } else if (o.type === 'passif') {
        const p = PASSIF[o.id as PassifId];
        icone = `passif:${p.id}`; nom = p.nom; desc = p.desc; etiquette = o.niveau === 1 ? 'Nouveau passif' : `Passif · niveau ${o.niveau}`;
      } else if (o.type === 'rune') {
        const r = runeDe(o.id)!;
        icone = r.id; nom = r.nom; desc = `${r.desc} (${r.mana} mana)`; etiquette = `Rune de songe · ${NOM_TYPE[r.type]}`;
        style = `--c:${COULEUR_TYPE[r.type]}`;
      } else if (o.type === 'soin') {
        icone = 'coeur'; nom = 'Bol de lumière'; desc = 'Tous tes PV reviennent.'; etiquette = 'Soin';
      } else {
        icone = 'poussiere_songe'; nom = 'Poignée de poussière'; desc = '+3 poussières de songe.'; etiquette = 'Butin';
      }
      return `<button class="carte-choix ${o.type} ${o.niveau === 1 ? 'nouveau' : ''}" data-i="${i}" style="${style}"><kbd>${i + 1}</kbd>${ic(icone)}<small>${etiquette}</small><b>${echapper(nom)}</b><span>${echapper(desc)}</span>${o.tenues ? `<em class="tenues ${o.tenues >= 2 ? 'pret' : ''}">${o.tenues >= 2 ? 'La troisième : fusion !' : `Tu en as ${o.tenues} sur 3 pour fusionner`}</em>` : ''}</button>`;
    }).join('');
    this.ouvrirModale(`<div class="songe-boite"><h2>Niveau ${niveau} !</h2><p>Choisis une lumière.</p><div class="cartes">${cartes}</div>
      ${relances > 0 ? `<button class="relance" data-relance>Relancer les choix (${relances})</button>` : ''}</div>`);
    return new Promise((resoudre) => {
      this.resoudre = resoudre;
      const fin = (v: number | 'relance') => { this.fermerModale(); this.resoudre = null; this.son('bookFlip1', 0.4); resoudre(v); };
      this.modale.onclick = (e) => {
        const b = (e.target as HTMLElement).closest('button');
        if (!b) return;
        if (b.dataset.relance !== undefined) fin('relance');
        else if (b.dataset.i) fin(Number(b.dataset.i));
      };
      this.ecouterClavier((e) => {
        const n = Number(e.key);
        if (n >= 1 && n <= options.length) { e.preventDefault(); fin(n - 1); }
      });
    });
  }

  /** Pause : true si on choisit de se réveiller. */
  pause(texte?: string): Promise<boolean> {
    this.ouvrirModale(`<div class="songe-boite petite"><h2>Pause</h2><p>${texte ?? 'Le songe attend. Si tu te réveilles maintenant, tu gardes tout ce que tu as ramassé.'}</p>
      <p class="petit">${entrees.mode === 'clavier' ? 'Pour changer ton bâton, ouvre l’atelier (Tab ou B).' : 'Pour changer ton bâton, ouvre l’atelier.'}</p>
      <div class="actions"><button data-a="reprendre" class="grand">Reprendre</button><button data-a="atelier">Atelier du bâton</button><button data-a="quitter">Se réveiller</button></div></div>`);
    return new Promise((resoudre) => {
      const fin = (q: boolean) => { this.fermerModale(); resoudre(q); };
      this.modale.onclick = (e) => {
        const a = (e.target as HTMLElement).closest('button')?.dataset.a;
        if (a === 'atelier') { fin(false); setTimeout(() => this.surAtelier?.(), 0); }
        else if (a) fin(a === 'quitter');
      };
      this.ecouterClavier((e) => { if (e.key === 'Escape') { e.preventDefault(); fin(false); } });
    });
  }

  /** L'atelier du bâton pendant une nuit : on compose avec le bâton et la sacoche. Se ferme sur « Reprendre » (Tab, Échap). */
  atelier(p: { stats: StatsBaton; suite: (string | null)[]; sacoche: string[]; bonusMana: number }): Promise<{ suite: (string | null)[]; sacoche: string[] }> {
    const suite = [...p.suite], sacoche = [...p.sacoche];
    this.modeleAtelier = modeleNuit(p.stats, suite, sacoche, p.bonusMana);
    this.uiAtelier = { ...etatAtelierNeuf(), filtre: this.uiAtelier.filtre };
    this.rendreAtelier = () => {
      if (!this.modeleAtelier) return;
      const defil = this.modale.querySelector('.songe-boite')?.scrollTop ?? 0;
      this.ouvrirModale(`<div class="songe-boite atelier-songe"><h2>Atelier du bâton</h2><p class="petit">Le songe attend. Range tes runes de songe, change l’ordre, fonds trois runes pareilles : l’aperçu se met à jour.</p>
        ${htmlAtelier(this.modeleAtelier, this.uiAtelier)}
        <div class="actions"><button data-a="reprendre" class="grand">Reprendre la nuit ${entrees.mode === 'tactile' ? '' : entrees.mode === 'manette' ? touche('retour') : '<kbd>Tab</kbd>'}</button></div></div>`);
      const boite = this.modale.querySelector('.songe-boite');
      if (boite) boite.scrollTop = defil;
    };
    this.rendreAtelier();
    this.son('bookFlip1', 0.5);
    return new Promise((resoudre) => {
      const fin = () => { this.modeleAtelier = null; this.fermerModale(); this.son('bookFlip1', 0.4); resoudre({ suite, sacoche }); };
      this.modale.onclick = (e) => { if ((e.target as HTMLElement).closest('button')?.dataset.a === 'reprendre') fin(); };
      this.ecouterClavier((e) => {
        if ((e.target as HTMLElement).tagName === 'INPUT' && e.key !== 'Escape') return;
        if (e.key === 'Escape' || e.key === 'Tab' || e.key === 'b' || e.key === 'B') { e.preventDefault(); fin(); }
      });
    });
  }

  /** Bilan du songe : ce qui a été gagné, les savoirs appris. Se ferme sur « Se réveiller ». */
  resultat(r: ResultatSonge, bilan: { gains: Record<string, number>; savoirs: string[]; xp: number; abysse?: BilanAbysse }): Promise<void> {
    const gains = Object.entries(bilan.gains).map(([id, n]) => `<div class="case" title="${echapper(RESSOURCE[id]?.nom ?? id)}">${ic(id)}<b>${n}</b></div>`).join('');
    const savoirs = bilan.savoirs.map((id) => `<li><b>${echapper(SAVOIR[id].titre)}</b><p>${echapper(SAVOIR[id].texte)}</p></li>`).join('');
    const ab = bilan.abysse;
    const titre = ab ? `Tu remontes de la profondeur ${ab.profondeur}` : r.victoire ? 'Le songe est rallumé !' : 'Tu te réveilles…';
    const texte = ab
      ? (ab.nouveauRecord ? `<b class="record">Nouveau record : profondeur ${ab.profondeur} !</b> Le Puits s’en souviendra.` : `Ton record reste la profondeur ${ab.record}.`) + ` Tu rapportes <b>${fmt(ab.echos)} Échos</b> pour le Puits des échos.`
      : r.victoire ? `${echapper(OMBRE[SONGE[r.songe].boss].nom)} s’est dissipé. Les rêves du Bourg sont plus doux cette nuit.` : 'Les Ombres t’ont rattrapé, mais tu gardes tout ce que tu as ramassé.';
    this.ouvrirModale(`<div class="songe-boite">
      <h2>${titre}</h2>
      <p class="songe-lieu">${echapper(SONGE[r.songe].nom)}</p>
      <p>${texte}</p>
      <div class="bilan"><div><b>${mmss(r.temps)}</b>tenu</div><div><b>${r.niveau}</b>niveau</div><div><b>${r.ombres}</b>Ombres dissipées</div>${ab ? `<div><b>${fmt(ab.echos)}</b>Échos</div>` : `<div><b>+${bilan.xp}</b>XP d’arcanes</div>`}</div>
      <h3>Rapporté au Bourg</h3><div class="grille">${gains || '<p class="vide">Rien cette fois.</p>'}</div>
      ${savoirs ? `<h3>Savoirs appris</h3><ul class="savoirs">${savoirs}</ul>` : ''}
      <div class="actions"><button data-a="reveil" class="grand">Se réveiller</button></div></div>`);
    this.son('flute_3', 0.6);
    return new Promise((resoudre) => {
      const fin = () => { this.fermerModale(); resoudre(); };
      this.modale.onclick = (e) => { if ((e.target as HTMLElement).closest('button')?.dataset.a === 'reveil') fin(); };
      this.ecouterClavier((e) => { if (e.key === 'Enter') { e.preventDefault(); fin(); } });
    });
  }
}
