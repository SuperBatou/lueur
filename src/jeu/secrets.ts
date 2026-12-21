// Les secrets (v1.7), côté règles et sans Phaser : montages de meubles, découvertes, usages du jour des récompenses.
// Le Jeu en garde une instance (jeu.secrets) ; src/monde/secrets.ts dessine ce qui se passe à l'écran.
import {
  AIRS, BAVARDAGES_THEIERE, COULEURS_LANTERNE, HABITS_BONHOMME, PRIX_FINAL, PRIX_VOEU, SECRET, SECRETS, type Secret,
} from '../data/secrets.ts';
import type { EffetRelique } from '../data/reliques.ts';
import { MEUBLE } from '../data/meubles.ts';
import { RESSOURCE, RESSOURCES } from '../data/ressources.ts';
import { niveauMaree, MAREE } from '../data/rivage.ts';
import { hacher, jourLocal } from './outils.ts';
import type { MeublePose } from './etat.ts';
import type { RoyaumeId } from '../data/types.ts';
import type { Jeu } from './jeu.ts';

const MINUTE = 60_000;
/** Matières courantes que la souris ou le puits peuvent offrir (à condition de les avoir déjà découvertes). */
const CADEAUX = new Set(['bois', 'mineral', 'vegetal', 'animal']);

/** Vrai si deux meubles se touchent, de côté ou en diagonale. */
export function seTouchent(a: MeublePose, b: MeublePose): boolean {
  const pa = MEUBLE[a.id]?.pieds, pb = MEUBLE[b.id]?.pieds;
  if (!pa || !pb || a.lieu !== b.lieu) return false;
  return a.tx <= b.tx + pb.l && b.tx <= a.tx + pa.l && a.ty <= b.ty + pb.h && b.ty <= a.ty + pa.h;
}

/** Les meubles posés qui forment ce montage (tous d'un seul tenant), ou null. */
export function trouverMontage(montage: string[], poses: MeublePose[]): MeublePose[] | null {
  const chercher = (pris: MeublePose[], reste: string[]): MeublePose[] | null => {
    if (!reste.length) return pris;
    for (const id of reste) for (const m of poses) {
      if (m.id !== id || pris.includes(m) || !pris.some((p) => seTouchent(p, m))) continue;
      const suite = [...reste];
      suite.splice(suite.indexOf(id), 1);
      const r = chercher([...pris, m], suite);
      if (r) return r;
    }
    return null;
  };
  for (const m of poses) if (m.id === montage[0]) { const r = chercher([m], montage.slice(1)); if (r) return r; }
  return null;
}

export class Secrets {
  private jeu: Jeu;
  constructor(jeu: Jeu) { this.jeu = jeu; }

  private get etat() { return this.jeu.etat.secrets; }

  // ─── Découvertes ────────────────────────────────────────────────────
  trouve(id: string): boolean { return !!this.etat.trouves[id]; }
  nombre(): number { return SECRETS.filter((s) => this.trouve(s.id)).length; }
  complet(): boolean { return this.nombre() >= SECRETS.length; }

  /**
   * Un secret est découvert : sa récompense va dans le sac. `differe` : on est hors du monde (pêche, songe),
   * le récit attend le retour. Renvoie false s'il était déjà connu.
   */
  trouver(id: string, differe = false): boolean {
    const s = SECRET[id];
    if (!s || this.trouve(id)) return false;
    const { bus } = this.jeu;
    this.etat.trouves[id] = Date.now();
    this.jeu.ajouter(s.recompense, 1);
    bus.emit('toast', { texte: `Secret ${this.nombre()} / ${SECRETS.length} : ${s.nom} !`, icone: s.recompense, type: 'rare' });
    bus.emit('son', 'flute_4');
    this.dire(s, differe);
    if (this.complet()) this.finir(differe);
    bus.emit('secret', s);
    this.jeu.changer();
    this.jeu.sauvegarder();
    return true;
  }

  private dire(s: Secret, differe: boolean) {
    const texte = `${s.recit} Tu reçois : ${RESSOURCE[s.recompense].nom}. ${s.effet}`;
    if (differe) this.jeu.aAnnoncer.push(texte);
    else this.jeu.bus.emit('dialogue', { titre: s.nom, texte, icone: s.recompense });
  }

  private finir(differe: boolean) {
    this.jeu.ajouter(PRIX_FINAL.objet, 1);
    this.jeu.ajouter('eclat', PRIX_FINAL.eclats);
    this.jeu.gagnerXp('arcanes', PRIX_FINAL.xp);
    const texte = `Tu as percé les ${SECRETS.length} secrets de l’archipel. Même moi, je n’y étais jamais arrivée ! Le Bourg t’offre une statue, en or, qui te ressemble beaucoup. Et ${PRIX_FINAL.eclats} éclats, pour la polir.`;
    if (differe) this.jeu.aAnnoncer.push(texte);
    else this.jeu.bus.emit('dialogue', { titre: 'Mira', texte });
  }

  /** Effets permanents des secrets trouvés (ajoutés à ceux des reliques). */
  effets(): EffetRelique[] { return SECRETS.flatMap((s) => (s.effets && this.trouve(s.id) ? s.effets : [])); }

  /** L'Épouvantail posé dehors : le Bourg repousse deux fois plus vite. */
  repousse(royaume: RoyaumeId): number {
    return royaume === 'bourg' && this.jeu.etat.meubles.some((m) => m.id === 'epouvantail' && !m.lieu) ? 0.5 : 1;
  }

  // ─── Montages ───────────────────────────────────────────────────────
  /** Cherche les montages réunis au Bourg ou dans la maison. Renvoie les meubles de chaque secret découvert à l'instant. */
  verifierMontages(): MeublePose[][] {
    const trouves: MeublePose[][] = [];
    for (const s of SECRETS) {
      if (!s.montage || this.trouve(s.id)) continue;
      const pieces = trouverMontage(s.montage, this.jeu.etat.meubles);
      if (pieces && this.trouver(s.id)) trouves.push(pieces);
    }
    return trouves;
  }

  /** Ce meuble en touche un autre d'un même montage encore incomplet : l'air frémit. */
  fremit(m: MeublePose): boolean {
    return SECRETS.some((s) => s.montage && !this.trouve(s.id) && s.montage.includes(m.id)
      && this.jeu.etat.meubles.some((o) => o !== m && o.id !== m.id && s.montage!.includes(o.id) && seTouchent(m, o)));
  }

  // ─── Gestes ─────────────────────────────────────────────────────────
  retourDePeche(prises: number) {
    if (this.trouve('bredouille')) return;
    this.etat.marques.bredouille = prises ? 0 : (this.etat.marques.bredouille ?? 0) + 1;
    if (this.etat.marques.bredouille >= 3) this.trouver('bredouille', true);
  }

  songeGagne() {
    const nus = (['chapeau', 'tenue', 'bottes', 'amulette', 'grimoire'] as const).every((e) => !this.jeu.equipe(e));
    if (nus) this.trouver('pantoufles', true);
  }

  marque(cle: string): number { return this.etat.marques[cle] ?? 0; }
  marquer(cle: string, v = 1) { this.etat.marques[cle] = v; this.jeu.changer(); }

  /** Le prochain habit du bonhomme sans visage (null : il est habillé). */
  prochainHabit() { return HABITS_BONHOMME.find((h) => !this.marque(`bonhomme_${h.cle}`)) ?? null; }
  habiller(): { ok: boolean; message: string } {
    const h = this.prochainHabit();
    if (!h) return { ok: false, message: 'Il te salue de ses bras de pin.' };
    if (this.jeu.a(h.ressource) < h.n) return { ok: false, message: `Il lui faudrait ${h.n} × ${RESSOURCE[h.ressource].nom}.` };
    this.jeu.retirer(h.ressource, h.n);
    this.marquer(`bonhomme_${h.cle}`);
    return { ok: true, message: h.mot };
  }

  // ─── Compagnes ──────────────────────────────────────────────────────
  compagneActive(id: string) { return this.trouve(id) && !this.etat.repos.includes(id); }
  basculerCompagne(id: string) {
    if (!SECRET[id]?.compagnon || !this.trouve(id)) return;
    this.etat.repos = this.etat.repos.includes(id) ? this.etat.repos.filter((x) => x !== id) : [...this.etat.repos, id];
    this.jeu.bus.emit('compagnes');
    this.jeu.changer();
  }

  // ─── Usages des récompenses ─────────────────────────────────────────
  /** Vrai si ce meuble a déjà servi aujourd'hui. */
  dejaServi(id: string) { return this.etat.jours[id] === jourLocal(); }
  private servir(id: string) { this.etat.jours[id] = jourLocal(); }

  /** Une poignée d'une matière déjà découverte. */
  private cadeau(graine: string, n: number): { id: string; n: number } {
    const connus = RESSOURCES.filter((r) => CADEAUX.has(r.categorie) && r.palier === 1 && this.jeu.etat.decouvert[r.id]);
    if (!connus.length) return { id: 'eclat', n: 2 };
    return { id: connus[hacher(graine) % connus.length].id, n };
  }

  /** Touche E sur un meuble secret. `ok` : il s'est passé quelque chose ; `gain` : ce qui s'envole. */
  utiliser(id: string): { ok: boolean; message: string; gain?: { id: string; n: number } } {
    const j = this.jeu;
    const r = this.usage(id);
    if (r.gain) j.ajouter(r.gain.id, r.gain.n);
    j.changer();
    return r;
  }

  private usage(id: string): { ok: boolean; message: string; gain?: { id: string; n: number } } {
    const j = this.jeu, e = this.etat;
    switch (id) {
      case 'epouvantail': return { ok: true, message: 'Il soulève son chapeau. Autour de lui, tout repousse deux fois plus vite.' };
      case 'theiere_bavarde': {
        if (this.dejaServi(id)) return { ok: false, message: '« Une confidence par jour, sinon c’est du commérage. » Reviens demain.' };
        const pistes = SECRETS.filter((s) => !this.trouve(s.id) && !e.indices.includes(s.id) && j.etat.royaumesVisites.includes(s.royaume));
        if (!pistes.length) return { ok: true, message: BAVARDAGES_THEIERE[this.complet() ? 0 : 1 + Math.floor(Math.random() * (BAVARDAGES_THEIERE.length - 1))] };
        const s = pistes[Math.floor(Math.random() * pistes.length)];
        e.indices.push(s.id);
        this.servir(id);
        j.bus.emit('dialogue', { titre: 'La Théière bavarde', icone: 'theiere_bavarde', texte: `« Tu ne le tiens pas de moi, mais… ${s.indice} »` });
        return { ok: true, message: 'La théière se penche vers toi. C’est noté dans le Codex, à la page « Secrets ».' };
      }
      case 'horloge_13':
        if (this.dejaServi(id)) return { ok: false, message: 'Elle a déjà sonné sa treizième heure aujourd’hui.' };
        this.servir(id);
        j.etat.epuises = {};
        return { ok: true, message: 'Treize coups ! Dans tous les royaumes, tout a repoussé.' };
      case 'maison_souris': {
        if (this.dejaServi(id)) return { ok: false, message: 'Un mot sur la porte : « Partie chercher ton cadeau de demain. »' };
        this.servir(id);
        const gain = this.cadeau(`${jourLocal()}:souris:${j.etat.graine}`, 6 + Math.floor(Math.random() * 7));
        return { ok: true, message: `La souris t’a laissé ${gain.n} × ${RESSOURCE[gain.id].nom}.`, gain };
      }
      case 'puits_souhaits': {
        if (this.dejaServi(id)) return { ok: false, message: 'Un vœu par jour : le puits réfléchit encore au dernier.' };
        if (j.a('eclat') < PRIX_VOEU) return { ok: false, message: `Il faut ${PRIX_VOEU} éclats pour faire un vœu.` };
        this.servir(id);
        j.retirer('eclat', PRIX_VOEU);
        const h = Math.random();
        if (h < 0.05) return { ok: true, message: 'Le puits déborde ! Il a vraiment aimé ce vœu.', gain: { id: 'eclat', n: 50 } };
        if (h < 0.45) return { ok: true, message: 'Tu entends « plouf », puis « cling cling cling ».', gain: { id: 'eclat', n: 10 + Math.floor(Math.random() * 6) } };
        if (h < 0.7) { j.ajouterEffet('inspiration', 20 * MINUTE, 120 * MINUTE); return { ok: true, message: 'L’eau te souffle une idée : Inspiration pendant 20 minutes.' }; }
        const gain = this.cadeau(`${Date.now()}`, 20);
        return { ok: true, message: `Le puits a mal compris ton vœu, mais il est généreux : ${gain.n} × ${RESSOURCE[gain.id].nom}.`, gain };
      }
      case 'chat_braise':
        if (this.dejaServi(id)) return { ok: true, message: 'Rrrrr. Il ronronne sans ouvrir l’œil.' };
        this.servir(id);
        j.ajouterEffet('inspiration', 15 * MINUTE, 120 * MINUTE);
        return { ok: true, message: 'Le chat ronronne. Inspiration pendant 15 minutes !' };
      case 'lanterne_cameleon':
        e.marques.lanterne = (this.marque('lanterne') + 1) % COULEURS_LANTERNE.length;
        return { ok: true, message: '' };
      case 'boite_musique': {
        const k = (AIRS.indexOf(e.musique ?? '') + 1) % AIRS.length;
        e.musique = AIRS[k];
        return { ok: true, message: `La boîte joue l’air n° ${k + 1} sur ${AIRS.length}.` };
      }
      case 'bocal_invisible': return { ok: true, message: Math.random() < 0.1 ? 'Tu as vu une nageoire. Tu en es presque sûr… presque.' : 'Le poisson est magnifique. Enfin, on suppose.' };
      case 'statue_doree': return { ok: true, message: `Les ${SECRETS.length} secrets de l’archipel, percés. Quelle allure !` };
      default: return { ok: true, message: '' };
    }
  }

  /** La Boîte à musique n'impose son air que tant qu'elle est posée. */
  air(): string | null { return this.etat.musique && this.jeu.etat.meubles.some((m) => m.id === 'boite_musique') ? this.etat.musique : null; }

  /** La Conque des marées : la mer passe tout de suite à la phase suivante. */
  soufflerConque(): string {
    if (this.jeu.a('conque_marees') < 1) return '';
    const m = niveauMaree(Date.now() + this.etat.maree, this.jeu.bonusRelique('maree'));
    if (m.phase === 'montee' || m.phase === 'descente') return 'La mer est déjà en train de changer d’avis.';
    this.etat.maree = (this.etat.maree + m.reste + 1) % MAREE.periode;
    this.jeu.bus.emit('son', 'flute_1');
    this.jeu.changer();
    return m.phase === 'basse' ? 'Tu souffles dans la conque : la mer revient !' : 'Tu souffles dans la conque : la mer se retire !';
  }
}
