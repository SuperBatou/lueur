// Interface des Songes, en HTML par-dessus le canvas : PV, XP, minuteur, sorts, choix de niveau, pause et bilan.
import { RESSOURCE } from '../data/ressources.ts';
import { NIVEAU_MAX_PASSIF, NIVEAU_MAX_SORT, OMBRE, PASSIF, SAVOIR, SONGE, SORT, type PassifId, type SortId } from '../data/songes.ts';
import type { BilanAbysse, ResultatSonge } from '../jeu/jeu.ts';
import { fmt } from '../data/abysse.ts';
import { urlIcone } from './icones.ts';
import { COULEUR_TYPE, NOM_TYPE, RUNE } from '../data/runes.ts';

export interface ChoixSonge { type: 'sort' | 'passif' | 'soin' | 'poussiere' | 'rune'; id?: string; niveau: number }

export interface EtatHudSonge {
  pv: number; pvMax: number; niveau: number; xp: number; xpBesoin: number; temps: number; ombres: number;
  butin: Record<string, number>; sorts: { id: SortId; niveau: number }[]; passifs: { id: PassifId; niveau: number }[];
  boss: number | null; egide: boolean | null;
  nomBoss: string; tempsBoss: number;
  baton: { suite: (string | null)[]; index: number; mana: number; manaMax: number; alerte: string };
  veille: number;
  /** Songe sans fond : profondeur, altérations, brèche ouverte. */
  profondeur?: number; alterations?: string[]; breche?: boolean;
}

/** La suite du bâton en petites cases : la prochaine rune lue est entourée. */
export function casesBaton(suite: (string | null)[], index = -1, choisie = -1, action = '') {
  return suite.map((id, k) => {
    const r = id ? RUNE[id] : null;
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
  private modale: HTMLElement;
  private dernier = '';
  private resoudre: ((v: number | 'relance') => void) | null = null;
  private clavier: ((e: KeyboardEvent) => void) | null = null;

  constructor(private son: (cle: string, v?: number) => void) {
    this.racine = document.createElement('div');
    this.racine.id = 'songe-ui';
    this.racine.className = 'cache';
    this.modale = document.createElement('div');
    this.modale.id = 'songe-modale';
    this.modale.className = 'cache';
    document.querySelector('#ui')!.append(this.racine, this.modale);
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
    el.style.top = `${160 + this.racine.querySelectorAll('.songe-annonce:not(.part)').length * 56}px`;
    this.racine.append(el);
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
        <div class="songe-temps"><b>${mmss(e.temps)}</b>${e.profondeur ? `<em class="veille profondeur">Profondeur ${e.profondeur}</em>` : e.veille ? `<em class="veille">Veille ${e.veille}</em>` : ''}<small>${e.breche ? 'La brèche est ouverte !' : restant > 0 ? `${echapper(e.nomBoss)} dans ${mmss(restant)}` : `${echapper(e.nomBoss)} !`}</small>${e.alterations?.length ? `<small class="alterations">${e.alterations.map(echapper).join(' · ')}</small>` : ''}</div>
        <div class="songe-compte"><span title="Ombres dissipées">${ic('songes')}<b>${e.ombres}</b></span>
          <span title="Poussière de songe ramassée">${ic('poussiere_songe')}<b>${e.butin.poussiere_songe ?? 0}</b></span>
          ${e.butin.larme_ombre ? `<span title="Larmes d’ombre">${ic('larme_ombre')}<b>${e.butin.larme_ombre}</b></span>` : ''}</div>
      </div>
      ${e.boss !== null ? `<div class="songe-boss"><label>${echapper(e.nomBoss)}</label><div class="barre rouge"><div style="width:${e.boss * 100}%"></div></div></div>` : ''}
      <div class="songe-baton">
        <div class="cases">${casesBaton(e.baton.suite, e.baton.index)}</div>
        <div class="mana"><div class="barre bleu"><div style="width:${Math.max(0, Math.min(100, e.baton.mana / e.baton.manaMax * 100))}%"></div></div><small>${Math.floor(e.baton.mana)} / ${e.baton.manaMax} mana</small></div>
        ${e.baton.alerte ? `<small class="alerte">${echapper(e.baton.alerte)}</small>` : ''}
      </div>
      <div class="songe-sorts">
        ${e.sorts.map((s) => `<div class="emplacement" title="${echapper(SORT[s.id].nom)}">${ic(`sort:${s.id}`)}${points(s.niveau, NIVEAU_MAX_SORT)}</div>`).join('')}
        ${e.passifs.length ? '<span class="sep"></span>' : ''}
        ${e.passifs.map((p) => `<div class="emplacement passif" title="${echapper(PASSIF[p.id].nom)}">${ic(`passif:${p.id}`)}${points(p.niveau, NIVEAU_MAX_PASSIF)}</div>`).join('')}
      </div>`;
    if (!force && html === this.dernier) return;
    this.dernier = html;
    const annonces = [...this.racine.querySelectorAll('.songe-annonce')];
    this.racine.innerHTML = html;
    this.racine.append(...annonces);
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
      let icone = 'eclat', nom = '', desc = '', etiquette = '';
      if (o.type === 'sort') {
        const s = SORT[o.id as SortId];
        icone = `sort:${s.id}`; nom = s.nom; desc = o.niveau === 1 ? s.desc : `Niveau ${o.niveau} : plus fort, plus rapide.`;
        etiquette = o.niveau === 1 ? 'Nouveau sort' : `Sort · niveau ${o.niveau}`;
      } else if (o.type === 'passif') {
        const p = PASSIF[o.id as PassifId];
        icone = `passif:${p.id}`; nom = p.nom; desc = p.desc; etiquette = o.niveau === 1 ? 'Nouveau passif' : `Passif · niveau ${o.niveau}`;
      } else if (o.type === 'rune') {
        const r = RUNE[o.id!];
        icone = r.id; nom = r.nom; desc = `${r.desc} (${r.mana} mana)`; etiquette = `Rune de songe · ${NOM_TYPE[r.type]}`;
      } else if (o.type === 'soin') {
        icone = 'coeur'; nom = 'Bol de lumière'; desc = 'Tous tes PV reviennent.'; etiquette = 'Soin';
      } else {
        icone = 'poussiere_songe'; nom = 'Poignée de poussière'; desc = '+3 poussières de songe.'; etiquette = 'Butin';
      }
      return `<button class="carte-choix ${o.niveau === 1 ? 'nouveau' : ''}" data-i="${i}"><kbd>${i + 1}</kbd>${ic(icone)}<small>${etiquette}</small><b>${echapper(nom)}</b><span>${echapper(desc)}</span></button>`;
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
  pause(baton?: { suite: () => (string | null)[]; echanger: (a: number, b: number) => void }, texte?: string): Promise<boolean> {
    let choisie = -1;
    const rendre = () => {
      const edition = baton ? `<div class="songe-edition"><h3>Ton bâton</h3><p class="petit">Clique une rune, puis une autre case, pour les échanger. L’ordre compte : une modification change le sort qui la suit.</p>
        <div class="cases">${casesBaton(baton.suite(), -1, choisie, 'case')}</div></div>` : '';
      this.ouvrirModale(`<div class="songe-boite petite"><h2>Pause</h2><p>${texte ?? 'Le songe attend. Si tu te réveilles maintenant, tu gardes tout ce que tu as ramassé.'}</p>${edition}
        <div class="actions"><button data-a="reprendre" class="grand">Reprendre</button><button data-a="quitter">Se réveiller</button></div></div>`);
    };
    rendre();
    return new Promise((resoudre) => {
      const fin = (q: boolean) => { this.fermerModale(); resoudre(q); };
      this.modale.onclick = (e) => {
        const b = (e.target as HTMLElement).closest('button');
        if (b?.dataset.case !== undefined && baton) {
          const k = Number(b.dataset.case);
          if (choisie < 0) choisie = k;
          else { if (choisie !== k) baton.echanger(choisie, k); choisie = -1; }
          this.son('bip_1', 0.3);
          rendre();
          return;
        }
        if (b?.dataset.a) fin(b.dataset.a === 'quitter');
      };
      this.ecouterClavier((e) => { if (e.key === 'Escape') { e.preventDefault(); fin(false); } });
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
