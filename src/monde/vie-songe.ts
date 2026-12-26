// La vie d'une nuit : les lieux de la carte (coffres, autels, pactes…), les événements, les champions et les objets de nuit.
// La scène du songe (Songe.ts) prête son lapin, ses Ombres et ses réglages (HoteVie) et appelle maj() à chaque pas.
// Tout s'active en restant dans un cercle : même geste au clavier, à la manette et au doigt. Données : src/data/nuit.ts.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import {
  CHAMPIONS, CLOCHE, CONTENU_CAISSE, FUREUR, FUREUR_SANS_FOND, EVENEMENT, EVENEMENTS, FAVEURS, FORCE_FAVEUR, LIEUX, LUNES, OBJET_NUIT, PACTES, PRIX_MARCHAND, RYTHME_EVENEMENTS,
  planDe, prixCoffre, tirerNombre, tirerObjet, tirerRarete,
  type CleEffet, type EffetNuit, type EvenementId, type LieuId, type ObjetNuitId, type RegleNuit,
} from '../data/nuit.ts';
import type { Songe as DefSonge } from '../data/songes.ts';
import type { ProfilSonge } from '../jeu/jeu.ts';
import type { IdBruitage } from '../son/sfx.ts';
import type { ArticleMarchand, PointCarte } from '../ui/nuit-ui.ts';
import { jouerFx } from './fx.ts';
import { textureCloche, textureLieu } from './pixels-nuit.ts';
import type { Ennemi } from './Songe.ts';

export interface HoteVie {
  scene: Phaser.Scene;
  songe: DefSonge;
  sansFond: boolean;
  profil: ProfilSonge;
  zone: Phaser.Geom.Rectangle;
  obstacles: { x: number; y: number; r: number }[];
  tms(): number;
  vitesse(): number;
  joueur(): Phaser.GameObjects.Sprite;
  ennemis(): Ennemi[];
  pv(): { pv: number; max: number };
  soigner(pv: number): void;
  /** Un soin gagné en combattant : « Sans répit » le bloque, la Fureur l'use. */
  grignoter(pv: number): void;
  /** Heure (tms) du dernier coup reçu. */
  dernierCoup(): number;
  profondeur(): number;
  /** Change les PV maximum (et soigne d'autant quand ils montent). */
  changerPvMax(ecart: number): void;
  donnerEgide(): void;
  donnerSecondeChance(): void;
  chance(): number;
  bonusDegats(): number;
  naitre(id: string, ou?: { x: number; y: number }): Ennemi;
  /** Un point d'apparition juste hors de l'écran. */
  bord(): { x: number; y: number };
  frapper(e: Ennemi, degats: number, recul?: number): void;
  blesserJoueur(degats: number): void;
  /** Fait disparaître une Ombre sans rien compter (le voleur qui s’enfuit). */
  escamoter(e: Ennemi): void;
  attirerTout(): void;
  lacherLunes(x: number, y: number, n: number): void;
  /** Suspend la nuit le temps d'une fenêtre. */
  suspendre(f: () => Promise<void>): void;
  peutAppelerBoss(): boolean;
  bruit(id: IdBruitage, x?: number, y?: number): void;
}

interface LieuPose {
  id: LieuId; x: number; y: number;
  charge: number;               // secondes passées dans le cercle
  objets: Phaser.GameObjects.GameObject[];
  img?: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
  texte?: Phaser.GameObjects.Text;
  vu: boolean;                  // déjà passé à l'écran : il reste sur la petite carte
  bloque: number;               // inactif jusqu'à (ms de songe)
  jumeau?: LieuPose;            // l'autre bout d'un passage
  articles?: ArticleMarchand[];
  sorti?: boolean;              // le lapin doit sortir du cercle avant de recommencer
}
interface Caisse { x: number; y: number; img: Phaser.GameObjects.Image }
/** Une zone qui explose après un court avertissement. */
interface Danger { x: number; y: number; r: number; debut: number; quand: number; joueur: number; ombres: number; teinte: 'lumiere' | 'braise' | 'givre'; couleur: number; visible: boolean; lune?: boolean }
interface EnCours { id: EvenementId; fin: number; duree: number; but: number; fait: number; lieu?: LieuPose; prochain: number }

/** Ce que la nuit garde d'une profondeur à la suivante du Songe sans fond. */
export interface EtatVie { objets: [ObjetNuitId, number][]; lunes: number; payes: number; acquis: Partial<Record<CleEffet, number>>; regle: RegleNuit; compteur: number; fureur: number }

const hasard = Phaser.Math.FloatBetween;

export class VieSonge {
  objets = new Map<ObjetNuitId, number>();
  lunes = 0;
  regle: RegleNuit = { ombrePv: 0, ombreDegats: 0, densite: 0, lunes: 0, prix: 0 };
  /** Le boss a été appelé par la cloche : à cette seconde de la nuit. */
  bossAppele: number | null = null;
  /** La nuit s'endurcit quand le lapin la traverse trop facilement (FUREUR, src/data/nuit.ts). */
  fureur = 0;
  private prochaineFureur = FUREUR.debut * 1000;
  /** Ombres dissipées depuis la dernière mesure, et le temps qu'elles ont tenu à l'écran (Songe sans fond). */
  private tenue = { n: 0, ms: 0 };
  private payes = 0;
  private acquis: Partial<Record<CleEffet, number>> = {};
  private compteur = 0;                 // Ombres dissipées depuis le début de la nuit
  private lieux: LieuPose[] = [];
  private caisses: Caisse[] = [];
  private dangers: Danger[] = [];
  private evenement: EnCours | null = null;
  private sac: EvenementId[] = [];
  private prochainEvenement: number;
  private prochainChampion = 60_000;
  private prochaineCaisse = 15_000;
  private coffresARevenir: number[] = [];
  private prochaineFoudre = 4000;
  private prochaineLune = 10_000;
  private prochainRappel = 0;
  private prochaineCarte = 0;
  private defi: { x: number; y: number; fin: number; restants: number } | null = null;
  private g: Phaser.GameObjects.Graphics;
  private fleches: Phaser.GameObjects.Graphics;
  private ombre: Phaser.GameObjects.Image | null = null;
  private finie = false;
  private calme = false;

  constructor(private h: HoteVie, repris?: EtatVie) {
    if (repris) {
      this.objets = new Map(repris.objets); this.lunes = repris.lunes; this.payes = repris.payes; this.regle = { ...repris.regle };
      this.acquis = { ...repris.acquis }; this.compteur = repris.compteur; this.fureur = repris.fureur;
      for (const [k, v] of Object.entries(repris.acquis) as [CleEffet, number][]) this.ajouterProfil(k, v);
      if (this.nb('bulle')) h.donnerEgide();
    }
    if (h.sansFond) this.prochaineFureur = FUREUR_SANS_FOND.debut * 1000;
    this.prochainEvenement = (h.sansFond ? 18 : RYTHME_EVENEMENTS.premier) * 1000;
    this.g = h.scene.add.graphics().setDepth(-120);
    this.fleches = h.scene.add.graphics().setDepth(90500);
    this.poserPlan();
    ctx.nuitUi.montrer(h.zone.right + 7, h.zone.bottom + 7);
  }

  etat(): EtatVie { return { objets: [...this.objets], lunes: this.lunes, payes: this.payes, acquis: { ...this.acquis }, regle: { ...this.regle }, compteur: this.compteur, fureur: this.fureur }; }
  nb(id: ObjetNuitId) { return this.objets.get(id) ?? 0; }

  /** Le gardien est vaincu : plus d'événements ni de champions, mais les coffres et les lieux attendent encore le lapin. */
  apaiser() {
    this.calme = true;
    this.clore();
  }

  /** Le songe est gagné : tout s'arrête. */
  terminer() {
    this.finie = true;
    this.clore();
  }

  private clore() {
    this.dangers = [];
    this.finirEvenement(false, true);
    this.defi = null;
    this.g.clear(); this.fleches.clear();
    ctx.nuitUi.suivi(null);
  }

  private chance() { return this.h.chance() * (1 + FUREUR.chance * Math.min(40, this.fureur)); }
  /** Combien d'Ombres en plus : les pactes et la Fureur. */
  densite() { return 1 + this.regle.densite + Math.min(this.h.sansFond ? FUREUR_SANS_FOND.densiteMax : 1.2, FUREUR.densite * this.fureur); }

  /** Durée de vie moyenne des Ombres = celles qui vivent ÷ celles qui naissent par seconde. */
  private majFureur(t: number) {
    if (this.calme || t < this.prochaineFureur) return;
    this.prochaineFureur = t + FUREUR.toutes;
    const ombres = this.h.ennemis();
    if (ombres.some((e) => e.def.boss)) return;
    if (this.h.sansFond) { this.majFureurSansFond(ombres.length); return; }
    const s = t / 1000, v = this.h.songe.vagues.find((x) => s >= x.de && s < x.a);
    if (!v) return;
    const vie = ombres.length / (Math.max(1, v.lot * this.h.songe.densite * this.densite()) * 1000 / v.cadence);
    if (vie < FUREUR.vite) {
      // Plus les Ombres fondent vite, plus la Fureur grimpe : de 1 à 5 points d'un coup.
      this.monterFureur(Math.round(Math.min(5, FUREUR.vite / Math.max(1.2, vie))));
    } else if (vie > FUREUR.lent && this.fureur > 0) this.fureur = Math.max(0, this.fureur - 2);
  }

  /** Songe sans fond : ce qui compte, c'est le temps qu'une Ombre tient une fois à l'écran. */
  private majFureurSansFond(foule: number) {
    const f = FUREUR_SANS_FOND, { n, ms } = this.tenue, { pv, max } = this.h.pv();
    this.tenue = { n: 0, ms: 0 };
    const tient = n ? ms / n / 1000 : Infinity;
    const intact = this.h.tms() - this.h.dernierCoup() > f.intact * 1000;
    const mal = pv < max * (foule > f.trop ? f.pvFoule : f.pvBas);
    if ((mal && !intact) || (n >= 5 && tient > f.lent)) this.fureur = Math.max(0, this.fureur - f.baisse);
    else if (n >= 5 && !mal && tient < f.vite && foule <= f.calme) this.monterFureur(Math.round(Math.min(5, f.vite / Math.max(f.vite / 5, tient))));
    else if (n >= 5 && !mal && intact && tient < f.intactVite && foule <= f.trop && this.fureur < f.intactPlus + this.h.profondeur()) this.monterFureur(1);
  }

  private monterFureur(points: number) {
    const avant = this.fureur;
    this.fureur += points;
    if (avant < 3 && this.fureur >= 3) ctx.songeUi.annonce('Tu vas trop vite pour elle : la nuit entre en Fureur. Ombres plus fortes, coffres plus riches.');
    else if (Math.floor(avant / 20) < Math.floor(this.fureur / 20)) ctx.songeUi.annonce(`Fureur ${this.fureur} !`);
  }

  // ─── La boucle ──────────────────────────────────────────────────────
  maj(dt: number) {
    if (this.finie) return;
    const t = this.h.tms();
    this.majLieux(dt / 1000);
    this.majCaisses(t);
    this.majDangers(t);
    this.majEvenement(t, dt / 1000);
    this.majObjets(t);
    this.majFureur(t);
    if (this.defi && t > this.defi.fin) { this.defi = null; ctx.songeUi.annonce('Le défi est perdu : les champions rôdent toujours.'); for (const e of this.h.ennemis()) e.defi = false; }
    if (t >= this.prochainRappel) { this.prochainRappel = t + 500; this.rappeler(); }
    this.dessiner(t);
    const reel = performance.now();
    if (reel >= this.prochaineCarte) { this.prochaineCarte = reel + 160; this.majInterface(t); }
  }

  /** Les Ombres laissées loin derrière reviennent par le bord de l'écran : la grande carte ne sert pas à les semer. */
  private rappeler() {
    const v = this.h.scene.cameras.main.worldView, j = this.h.joueur();
    for (const e of this.h.ennemis()) {
      if (e.mort || e.voleur) continue;
      const gros = e.def.boss || e.def.majeure || e.champion;
      const loin = gros ? Math.hypot(e.s.x - j.x, e.s.y - j.y) > 520
        : e.s.x < v.x - 150 || e.s.x > v.right + 150 || e.s.y < v.y - 150 || e.s.y > v.bottom + 150;
      if (!loin) continue;
      const p = this.h.bord();
      e.s.setPosition(p.x, p.y);
    }
  }

  // ─── Les lieux ──────────────────────────────────────────────────────
  private poserPlan() {
    const plan = planDe(this.h.songe.id);
    // Les passages d'abord (un de chaque côté), puis le reste dans le désordre : les lieux d'une même sorte ne se suivent pas.
    const z = this.h.zone;
    for (let k = 0; k + 1 < (plan.portail ?? 0); k += 2) {
      const a = this.poser('portail', this.place(90, { x: z.x, y: z.y, l: z.width / 3, h: z.height }));
      const b = this.poser('portail', this.place(90, { x: z.x + z.width * 2 / 3, y: z.y, l: z.width / 3, h: z.height }));
      a.jumeau = b; b.jumeau = a;
    }
    const reste = (Object.keys(LIEUX) as LieuId[]).filter((id) => id !== 'portail').flatMap((id) => Array<LieuId>(plan[id] ?? 0).fill(id));
    for (const id of Phaser.Utils.Array.Shuffle(reste)) this.poser(id, this.place());
    for (let k = 0; k < plan.caisses; k++) this.poserCaisse();
  }

  /** Une place dégagée, loin du départ et des autres lieux. */
  private place(ecart = 130, dans?: { x: number; y: number; l: number; h: number }, loinDe?: { x: number; y: number; min: number; max: number }) {
    const z = this.h.zone, d = dans ?? { x: z.x, y: z.y, l: z.width, h: z.height };
    const cx = z.centerX, cy = z.centerY;
    let meilleur = { x: cx + 100, y: cy }, note = -1e9;
    for (let k = 0; k < 90; k++) {
      const x = hasard(d.x + 34, d.x + d.l - 34), y = hasard(d.y + 40, d.y + d.h - 30);
      const obstacle = Math.min(...this.h.obstacles.map((o) => Math.hypot(o.x - x, o.y - y) - o.r), 99);
      if (obstacle < 18) continue;
      let voisin = Math.min(...this.lieux.map((l) => Math.hypot(l.x - x, l.y - y)), 999);
      if (!loinDe) voisin = Math.min(voisin, Math.hypot(x - cx, y - cy) + 20);
      let n = Math.min(voisin, ecart);
      if (loinDe) { const dd = Math.hypot(x - loinDe.x, y - loinDe.y); if (dd < loinDe.min) n -= loinDe.min - dd; if (dd > loinDe.max) n -= dd - loinDe.max; }
      if (n > note) { note = n; meilleur = { x, y }; }
      if (n >= ecart) break;
    }
    return { x: Math.round(meilleur.x), y: Math.round(meilleur.y) };
  }

  private poser(id: LieuId, p: { x: number; y: number }): LieuPose {
    const sc = this.h.scene, def = LIEUX[id];
    const l: LieuPose = { id, x: p.x, y: p.y, charge: 0, objets: [], vu: false, bloque: 0 };
    const halo = sc.add.image(p.x, p.y - 4, 'halo_doux').setTint(def.couleur).setBlendMode(Phaser.BlendModes.ADD).setDepth(-130)
      .setDisplaySize(def.rayon * 3, def.rayon * 2.4).setAlpha(0.3);
    sc.tweens.add({ targets: halo, alpha: 0.55, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    l.objets.push(halo);
    if (id !== 'portail') l.objets.push(sc.add.ellipse(p.x, p.y, 20, 7, 0x000000, 0.35).setDepth(-119));
    if (id === 'coffre' || id === 'cadeau') {
      l.img = sc.add.image(p.x, p.y + 2, 'donjon', 'chest_full_open_anim_f0').setOrigin(0.5, 1).setDepth(p.y);
      if (id === 'cadeau') {
        l.img.setTint(0xfff0a0).setScale(1.25);
        sc.tweens.add({ targets: l.img, y: p.y - 3, duration: 260, yoyo: true, repeat: -1, ease: 'Quad.easeOut' });
      }
    } else if (id === 'portail') {
      const fx = jouerFx(sc, 'breche', p.x, p.y - 6, { teinte: 'givre', taille: 46, boucle: true, ajout: true, important: true, profondeur: p.y - 6 });
      if (fx) l.objets.push(fx);
    } else if (id === 'marchand') {
      if (!sc.anims.exists('marchand_sable')) sc.anims.create({ key: 'marchand_sable', frames: sc.anims.generateFrameNames('donjon', { prefix: 'wizzard_m_idle_anim_f', start: 0, end: 3 }), frameRate: 6, repeat: -1 });
      l.img = sc.add.sprite(p.x, p.y + 2, 'donjon', 'wizzard_m_idle_anim_f0').setOrigin(0.5, 1).setDepth(p.y).play('marchand_sable');
    } else {
      const cle = id === 'cloche' ? textureCloche(sc) : textureLieu(sc, id, def.couleur);
      l.img = sc.add.image(p.x, p.y + 3, cle).setOrigin(0.5, 1).setDepth(p.y);
    }
    if (l.img) l.objets.push(l.img);
    if (id !== 'cadeau' && id !== 'portail') {
      l.texte = sc.add.text(p.x, p.y - (l.img ? l.img.displayHeight : 20) - 1, '', { fontFamily: '"Pixelify Sans"', fontSize: '9px', color: '#fff6dc', stroke: '#1b1630', strokeThickness: 3 })
        .setOrigin(0.5, 1).setResolution(4).setDepth(80500);
      l.objets.push(l.texte);
    }
    this.lieux.push(l);
    return l;
  }

  private retirer(l: LieuPose, doux = true) {
    this.lieux = this.lieux.filter((x) => x !== l);
    l.objets.forEach((o) => this.h.scene.tweens.killTweensOf(o));
    if (!doux) { l.objets.forEach((o) => o.destroy()); return; }
    l.texte?.setVisible(false);
    this.h.scene.tweens.add({ targets: l.objets, alpha: 0, duration: 700, delay: 500, onComplete: () => l.objets.forEach((o) => o.destroy()) });
  }

  private prix() { return prixCoffre(this.payes, 1 + this.regle.prix); }

  /** Peut-on activer ce lieu maintenant ? Sinon, la raison s'affiche au-dessus. */
  private refus(l: LieuPose): string | null {
    if (l.id === 'coffre') return this.lunes >= this.prix() ? null : `${this.prix()} lunes`;
    if (l.id === 'cloche') return this.h.peutAppelerBoss() ? null : 'La cloche dort encore';
    if (this.calme && (l.id === 'defi' || l.id === 'veilleuse')) return 'La salle est calme';
    if (l.id === 'defi') return this.defi ? 'Un défi est en cours' : null;
    if (l.id === 'fontaine') { const p = this.h.pv(); return p.pv < p.max ? null : 'Tu es en pleine forme'; }
    return null;
  }

  private majLieux(dt: number) {
    const j = this.h.joueur(), t = this.h.tms(), v = this.h.scene.cameras.main.worldView;
    for (const l of [...this.lieux]) {
      if (!l.vu && v.contains(l.x, l.y)) l.vu = true;
      const def = LIEUX[l.id], d = Math.hypot(j.x - l.x, (j.y - l.y) * 1.15);
      const dedans = d < def.rayon;
      if (!dedans) l.sorti = false;
      const refus = this.refus(l);
      if (l.texte) {
        const proche = d < 95;
        l.texte.setVisible(proche || (l.id === 'coffre' && d < 260));
        const texte = refus ?? (l.id === 'coffre' ? `${this.prix()} lunes` : def.nom);
        if (l.texte.text !== texte) l.texte.setText(texte);
        l.texte.setColor(refus && l.id !== 'fontaine' ? '#ff9a9a' : '#fff6dc');
      }
      if (dedans && !refus && !l.sorti && t >= l.bloque) {
        l.charge += dt;
        if (l.charge >= def.duree) { l.charge = 0; l.sorti = true; this.activer(l); if (this.finie) return; }
      } else if (l.id !== 'veilleuse') l.charge = Math.max(0, l.charge - dt * 1.5);
    }
  }

  private activer(l: LieuPose) {
    const { h } = this;
    switch (l.id) {
      case 'coffre': {
        const offert = Math.random() < 1 - 0.75 ** this.nb('cle_or');
        if (offert) ctx.songeUi.annonce('Le trousseau tourne tout seul : coffre gratuit !');
        else { this.lunes -= this.prix(); this.payes++; }
        this.ouvrirImage(l);
        const gagnes = this.tirer(1);
        h.bruit('caisse', l.x, l.y);
        ctx.nuitUi.trouvaille(gagnes);
        this.jaillir(l.x, l.y, gagnes[0]);
        for (const id of gagnes) this.donner(id);
        this.retirer(l);
        this.coffresARevenir.push(h.tms() + 35_000);
        break;
      }
      case 'cadeau': {
        this.ouvrirImage(l);
        const gagnes = this.tirer(tirerNombre(this.chance()));
        this.retirer(l);
        h.bruit('niveau');
        h.suspendre(async () => {
          await ctx.nuitUi.coffre(gagnes, h.vitesse());
          for (const id of gagnes) this.donner(id);
        });
        break;
      }
      case 'autel': {
        const choix = Phaser.Utils.Array.Shuffle([...FAVEURS]).slice(0, 3).map((f) => {
          const rarete = tirerRarete(this.chance());
          return { ...f, rarete, valeur: Math.round(f.base * FORCE_FAVEUR[rarete] * 100) / 100 };
        });
        this.retirer(l);
        h.bruit('niveau');
        h.suspendre(async () => { const c = choix[await ctx.nuitUi.faveur(choix)]; this.appliquer({ [c.cle]: c.valeur }); });
        break;
      }
      case 'pacte': {
        const choix = Phaser.Utils.Array.Shuffle([...PACTES]).slice(0, 2);
        h.suspendre(async () => {
          const r = await ctx.nuitUi.pacte(choix);
          if (r === null) return;                       // refusé : le miroir attend toujours
          const p = choix[r];
          if (p.effet) this.appliquer(p.effet);
          for (const [k, v] of Object.entries(p.regle ?? {}) as [keyof RegleNuit, number][]) this.regle[k] += v;
          if (p.lunes) this.lunes += p.lunes;
          this.retirer(l);
          h.bruit('majeure');
          if (p.legendaire) { const id = this.tirer(1, 3)[0]; this.donner(id); ctx.nuitUi.trouvaille([id]); }
        });
        break;
      }
      case 'fontaine': {
        const { max } = h.pv();
        h.soigner(max * 0.5);
        h.bruit('soin', l.x, l.y);
        jouerFx(h.scene, 'anneau', l.x, l.y - 6, { teinte: 'nature', taille: 90, ajout: true, important: true });
        ctx.songeUi.annonce('L’eau de la fontaine te rend la moitié de tes PV.');
        this.retirer(l);
        break;
      }
      case 'portail': {
        const b = l.jumeau!;
        jouerFx(h.scene, 'nova', l.x, l.y - 6, { teinte: 'givre', taille: 60, ajout: true, important: true });
        h.joueur().setPosition(b.x, b.y);
        jouerFx(h.scene, 'nova', b.x, b.y - 6, { teinte: 'givre', taille: 60, ajout: true, important: true });
        l.bloque = b.bloque = h.tms() + 3000;
        b.sorti = true; b.vu = true;
        h.bruit('elan');
        break;
      }
      case 'defi': this.lancerDefi(l); break;
      case 'cloche': {
        this.bossAppele = h.tms() / 1000;
        h.bruit('boss_arrive');
        ctx.songeUi.annonce('La cloche sonne ! Le maître du songe arrive, chargé de butin.');
        this.retirer(l);
        break;
      }
      case 'veilleuse': {
        h.bruit('gardien');
        jouerFx(h.scene, 'anneau', l.x, l.y - 6, { teinte: 'lumiere', taille: 240, ajout: true, important: true });
        this.onde(l.x, l.y, 130, 40);
        this.finirEvenement(true);
        break;
      }
      case 'marchand': {
        l.articles ??= this.garnir();
        h.suspendre(async () => {
          await ctx.nuitUi.marchand(l.articles!, () => this.lunes, (a) => {
            if (a.vendu || this.lunes < a.prix) return false;
            this.lunes -= a.prix;
            a.vendu = true;
            h.bruit('caisse');
            if (a.objet) this.donner(a.objet); else h.soigner(h.pv().max);
            return true;
          });
        });
        break;
      }
    }
  }

  private ouvrirImage(l: LieuPose) {
    l.img?.setTexture('donjon', 'chest_full_open_anim_f1');
    this.h.scene.time.delayedCall(110, () => { if (l.img?.active) l.img.setTexture('donjon', 'chest_empty_open_anim_f2'); });
  }

  /** L'objet gagné saute hors du coffre. */
  private jaillir(x: number, y: number, id: ObjetNuitId) {
    const sc = this.h.scene;
    const img = sc.add.image(x, y - 10, `icone:nuit:${id}`).setScale(0.5).setDepth(80600);
    jouerFx(sc, 'scintille', x, y - 14, { teinte: 'lumiere', taille: 50, ajout: true, important: true });
    sc.tweens.add({ targets: img, y: y - 38, scale: 0.8, duration: 420, ease: 'Back.easeOut' });
    sc.tweens.add({ targets: img, alpha: 0, delay: 1100, duration: 300, onComplete: () => img.destroy() });
  }

  private garnir(): ArticleMarchand[] {
    const vus = new Set<ObjetNuitId>();
    const articles: ArticleMarchand[] = [];
    for (let k = 0; k < 60 && articles.length < 3; k++) {
      const id = tirerObjet(this.chance() * 1.4, (o) => this.nb(o) > 0);
      if (vus.has(id)) continue;
      vus.add(id);
      articles.push({ objet: id, prix: Math.round(this.prix() * PRIX_MARCHAND[OBJET_NUIT[id].rarete]), vendu: false });
    }
    articles.push({ objet: null, prix: Math.max(5, Math.round(this.prix() * 0.6)), vendu: false });
    return articles;
  }

  // ─── Les caisses ────────────────────────────────────────────────────
  private poserCaisse() {
    const z = this.h.zone, v = this.h.scene.cameras.main.worldView;
    for (let k = 0; k < 30; k++) {
      const x = Math.round(hasard(z.x + 14, z.right - 14)), y = Math.round(hasard(z.y + 24, z.bottom - 8));
      if (this.h.tms() > 0 && v.contains(x, y)) continue;
      if (this.h.obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + 12) || this.lieux.some((l) => Math.hypot(l.x - x, l.y - y) < 40)) continue;
      const img = this.h.scene.add.image(x, y + 3, 'donjon', 'crate').setOrigin(0.5, 1).setScale(0.8).setDepth(y).setTint(0xe6d3ff);
      this.caisses.push({ x, y, img });
      return;
    }
  }

  private majCaisses(t: number) {
    const j = this.h.joueur();
    for (const c of [...this.caisses]) {
      if (Math.abs(j.x - c.x) > 13 || Math.abs(j.y - c.y) > 12) continue;
      this.caisses = this.caisses.filter((x) => x !== c);
      c.img.destroy();
      jouerFx(this.h.scene, 'eclat', c.x, c.y - 6, { teinte: 'blanc', taille: 40, important: true });
      this.h.bruit('bouclier', c.x, c.y);
      this.ouvrirCaisse(c.x, c.y);
    }
    if (t >= this.prochaineCaisse) {
      this.prochaineCaisse = t + 9000;
      if (this.caisses.length < planDe(this.h.songe.id).caisses) this.poserCaisse();
    }
    if (this.coffresARevenir.length && t >= this.coffresARevenir[0]) { this.coffresARevenir.shift(); this.poser('coffre', this.place()); }
  }

  private ouvrirCaisse(x: number, y: number) {
    let v = Math.random() * CONTENU_CAISSE.reduce((s, [, p]) => s + p, 0);
    const [quoi] = CONTENU_CAISSE.find(([, p]) => (v -= p) < 0) ?? CONTENU_CAISSE[0];
    const h = this.h;
    if (quoi === 'lunes') h.lacherLunes(x, y, Phaser.Math.Between(2, 4));
    else if (quoi === 'coeur') { h.soigner(h.pv().max * 0.2); h.bruit('soin'); this.dire(x, y, '+20 % PV', '#ff9ab0'); }
    else if (quoi === 'aimant') { h.attirerTout(); h.bruit('vitesse_plus'); this.dire(x, y, 'Aimant !', '#9fe8ff'); }
    else if (quoi === 'gel') { this.geler(400, 4000); this.dire(x, y, 'Tout gèle !', '#bfe8ff'); }
    else {
      this.onde(x, y, 230, 60);
      jouerFx(h.scene, 'explosion', x, y - 8, { teinte: 'braise', taille: 260, ajout: true, important: true });
      h.scene.cameras.main.shake(180, 0.005);
      this.dire(x, y, 'Boum !', '#ffc46b');
    }
  }

  private dire(x: number, y: number, texte: string, couleur: string) {
    const tx = this.h.scene.add.text(x, y - 14, texte, { fontFamily: '"Pixelify Sans"', fontSize: '10px', color: couleur, stroke: '#1b1630', strokeThickness: 3 }).setOrigin(0.5, 1).setResolution(4).setDepth(80600);
    this.h.scene.tweens.add({ targets: tx, y: y - 34, alpha: { from: 1, to: 0 }, duration: 1100, ease: 'Quad.easeIn', onComplete: () => tx.destroy() });
  }

  // ─── Les objets de nuit ─────────────────────────────────────────────
  private tirer(n: number, mini: 0 | 1 | 2 | 3 = 0): ObjetNuitId[] {
    const res: ObjetNuitId[] = [];
    for (let k = 0; k < n; k++) {
      const id = tirerObjet(this.chance(), (o) => this.nb(o) > 0 || res.includes(o), mini);
      res.push(id);
      if (!OBJET_NUIT[id].unique && Math.random() < 1 - (2 / 3) ** this.nb('de_truque')) res.push(id);
    }
    return res;
  }

  private donner(id: ObjetNuitId) {
    this.objets.set(id, this.nb(id) + 1);
    const o = OBJET_NUIT[id];
    if (o.effet) this.appliquer(o.effet);
    if (id === 'bulle') this.h.donnerEgide();
    if (id === 'peluche') this.h.donnerSecondeChance();
  }

  private appliquer(effet: EffetNuit) {
    for (const [k, v] of Object.entries(effet) as [CleEffet, number][]) {
      if (k === 'pv') this.h.changerPvMax(v);
      else if (k === 'pvPct') this.h.changerPvMax(Math.round(this.h.pv().max * v / 100));
      else { this.ajouterProfil(k, v); this.acquis[k] = (this.acquis[k] ?? 0) + v; }
    }
  }
  private ajouterProfil(k: CleEffet, v: number) {
    const p = this.h.profil;
    p[k] += v;
    if (k === 'protection') p.protection = Math.min(75, p.protection);
    if (k === 'esquive') p.esquive = Math.min(60, p.esquive);
  }

  /** Force des effets d'objets : elle suit les PV des Ombres, pour qu'ils servent encore au bout de la nuit. */
  private force() { return this.h.songe.pv * (1 + this.h.tms() / 300_000) * Math.sqrt(this.h.bonusDegats()); }

  facteurDegats() { const p = this.h.pv(); return p.pv < p.max / 2 ? 1 + 0.25 * this.nb('bouillotte') : 1; }
  facteurCible(e: Ennemi) { return e.def.boss || e.def.majeure || e.champion ? 1 + 0.35 * this.nb('dent_ogre') : 1; }
  facteurXp() { return this.evenement?.id === 'eclipse' ? 2 : 1; }

  private majObjets(t: number) {
    const j = this.h.joueur();
    if (this.nb('lanterne') && t >= this.prochaineFoudre) {
      this.prochaineFoudre = t + 4000;
      const cibles = this.h.ennemis().filter((e) => !e.mort && e.entree && Math.hypot(e.s.x - j.x, e.s.y - j.y) < 190).sort((a, b) => b.pv - a.pv).slice(0, this.nb('lanterne'));
      for (const e of cibles) {
        jouerFx(this.h.scene, 'nova', e.s.x, e.s.y - 8, { teinte: 'foudre', taille: 52, ajout: true, important: true });
        this.h.frapper(e, 45 * this.force());
      }
      if (cibles.length) this.h.bruit('critique', cibles[0].s.x, cibles[0].s.y);
    }
    if (this.nb('lune_poche') && t >= this.prochaineLune) {
      this.prochaineLune = t + 10_000;
      for (let k = 0; k < this.nb('lune_poche'); k++) {
        const proches = this.h.ennemis().filter((e) => e.entree && Math.hypot(e.s.x - j.x, e.s.y - j.y) < 200);
        if (!proches.length) break;
        const c = Phaser.Utils.Array.GetRandom(proches);
        this.menacer(c.s.x, c.s.y, 62, 700, 0, 90 * this.force(), 'givre', 0x9fd8ff, true);
      }
    }
  }

  private geler(rayon: number, ms: number) {
    const j = this.h.joueur(), fin = this.h.tms() + ms;
    for (const e of this.h.ennemis()) if (!e.def.boss && Math.hypot(e.s.x - j.x, e.s.y - j.y) < rayon) e.gel = Math.max(e.gel ?? 0, fin);
    jouerFx(this.h.scene, 'anneau', j.x, j.y - 4, { teinte: 'givre', taille: Math.min(320, rayon * 2), ajout: true, important: true });
  }

  private onde(x: number, y: number, rayon: number, degats: number, recul = 0) {
    const f = this.force();
    for (const e of [...this.h.ennemis()]) if (!e.mort && Math.hypot(e.s.x - x, e.s.y - y) < rayon + e.rayon) this.h.frapper(e, degats * f, recul);
  }

  // ─── Ce que la scène signale ────────────────────────────────────────
  surNiveau() { if (this.nb('sablier_fele') && !this.finie) this.geler(170, 2000 * this.nb('sablier_fele')); }

  surTouche() {
    const n = this.nb('ressort');
    if (!n || this.finie) return;
    const j = this.h.joueur();
    jouerFx(this.h.scene, 'anneau', j.x, j.y - 4, { teinte: 'foudre', taille: 190, ajout: true, important: true });
    this.onde(j.x, j.y, 95, 30 * n, 34);
  }

  /** Une Ombre naît : les pactes la changent, et de temps en temps c'est un champion. */
  surNaissance(e: Ennemi) {
    // Un gardien encaisse déjà tout le bâton à lui seul : dans le Songe sans fond, la Fureur ne le durcit qu'en partie.
    const fureur = this.fureur * (this.h.sansFond && e.def.boss ? FUREUR_SANS_FOND.gardien : 1);
    e.pvMax = e.pv = Math.round(e.pv * (1 + this.regle.ombrePv) * FUREUR.pv ** fureur);
    e.degats *= (1 + this.regle.ombreDegats) * (1 + FUREUR.degats * this.fureur);
    const t = this.h.tms();
    if (!this.finie && !this.calme && !e.def.boss && !e.def.majeure && t >= this.prochainChampion) {
      this.prochainChampion = t + 18_000 + Math.random() * 10_000;
      this.sacrer(e);
    }
  }

  private sacrer(e: Ennemi) {
    const c = Phaser.Utils.Array.GetRandom(CHAMPIONS);
    e.champion = c.id;
    e.pv = e.pvMax = Math.round(Math.max(e.pvMax, 14 * this.h.songe.pv * FUREUR.pv ** this.fureur) * c.pv);
    e.vitesse = Math.max(26, e.vitesse) * c.vitesse;
    e.degats *= 1.3;
    e.bouclier += c.bouclier ?? 0;
    e.rayon *= c.echelle;
    e.teinte = c.teinte;
    e.s.setTint(c.teinte).setScale((e.def.echelle ?? 1) * c.echelle);
  }

  surDissipe(e: Ennemi) {
    if (this.finie) return;
    const { x, y } = e.s, h = this.h, chance = this.chance();
    this.compteur++;
    if (e.vueA !== undefined) { this.tenue.n++; this.tenue.ms += this.h.tms() - e.vueA; }
    if (e.voleur) { h.lacherLunes(x, y, 8); this.finirEvenement(true); return; }
    if (e.def.boss) return;
    if (e.def.majeure) { h.lacherLunes(x, y, LUNES.majeure); this.offrir(x, y); }
    else if (e.champion) {
      h.lacherLunes(x, y, LUNES.champion);
      if (e.champion === 'explosif') this.menacer(x, y, 46, 800, 16 * h.songe.degats, 40 * this.force(), 'braise', 0xff7050);
      if (!e.defi && !e.chasse && Math.random() < Math.min(0.2, 0.07 * chance)) this.offrir(x, y);
    } else if (Math.random() < LUNES.chanceParOmbre) h.lacherLunes(x, y, 1);
    if (e.defi && this.defi && --this.defi.restants <= 0) {
      ctx.songeUi.annonce('Défi relevé !');
      this.offrir(this.defi.x, this.defi.y);
      this.defi = null;
    }
    const ev = this.evenement;
    if (ev && (ev.id === 'ruee' || (ev.id === 'chasse' && e.chasse))) { ev.fait++; if (ev.fait >= ev.but) this.finirEvenement(true); }

    const bougies = this.nb('bougie_noire');
    if (bougies && this.dangers.length < 40 && Math.random() < 1 - 0.88 ** bougies) this.menacer(x, y, 34, 90, 0, 16 * this.force(), 'braise', 0xffa050, false, false);
    const oeufs = this.nb('oreiller');
    if (oeufs && this.compteur % Math.max(20, Math.round(40 / Math.sqrt(oeufs))) === 0) {
      const j = h.joueur();
      jouerFx(h.scene, 'anneau', j.x, j.y - 4, { teinte: 'lumiere', taille: 330, ajout: true, important: true });
      this.onde(j.x, j.y, 165, 26, 20);
    }
    if (this.nb('coeur_glouton') && this.compteur % 15 === 0) h.grignoter(2 * this.nb('coeur_glouton'));
  }

  /** Une lune ramassée. */
  gagnerLunes(n: number) {
    this.lunes += n * (1 + 0.2 * this.nb('piece_trouee') + this.regle.lunes + FUREUR.lunes * this.fureur) * (this.evenement?.id === 'eclipse' ? 2 : 1);
  }

  private offrir(x: number, y: number) {
    const p = { x, y };
    const z = this.h.zone;
    p.x = Phaser.Math.Clamp(x, z.x + 16, z.right - 16); p.y = Phaser.Math.Clamp(y, z.y + 20, z.bottom - 12);
    const l = this.poser('cadeau', p);
    l.vu = true;
    l.bloque = this.h.tms() + 500;    // on le voit tomber avant de l'ouvrir
  }

  // ─── Les zones de danger ────────────────────────────────────────────
  private menacer(x: number, y: number, r: number, delai: number, joueur: number, ombres: number, teinte: Danger['teinte'], couleur: number, lune = false, visible = true) {
    const t = this.h.tms();
    this.dangers.push({ x, y, r, debut: t, quand: t + delai, joueur, ombres, teinte, couleur, lune, visible });
  }

  private majDangers(t: number) {
    const prets = this.dangers.filter((d) => t >= d.quand);
    if (!prets.length) return;
    this.dangers = this.dangers.filter((d) => t < d.quand);
    for (const d of prets) {
      jouerFx(this.h.scene, d.lune ? 'nova' : 'explosion', d.x, d.y - 6, { teinte: d.teinte, taille: d.r * 2.6, ajout: true, important: d.visible });
      if (d.visible) this.h.bruit('dissipe_majeure', d.x, d.y);
      for (const e of [...this.h.ennemis()]) if (!e.mort && Math.hypot(e.s.x - d.x, e.s.y - d.y) < d.r + e.rayon) this.h.frapper(e, d.ombres);
      const j = this.h.joueur();
      if (d.joueur && Math.hypot(j.x - d.x, j.y - d.y) < d.r) this.h.blesserJoueur(d.joueur);
      if (this.finie) return;
    }
  }

  // ─── Le défi d'une stèle ────────────────────────────────────────────
  private lancerDefi(l: LieuPose) {
    const n = 4;
    this.defi = { x: l.x, y: l.y, fin: this.h.tms() + 45_000, restants: n };
    const vague = this.vague();
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + 0.5;
      const e = this.h.naitre(Phaser.Utils.Array.GetRandom(vague), { x: l.x + Math.cos(a) * 100, y: l.y + Math.sin(a) * 80 });
      if (!e.champion) this.sacrer(e);
      e.defi = true;
    }
    this.h.bruit('majeure');
    ctx.songeUi.annonce('Défi : dissipe les quatre champions en 45 secondes !');
    this.retirer(l);
  }

  private vague() {
    const s = this.h.tms() / 1000;
    return (this.h.songe.vagues.find((v) => s >= v.de && s < v.a) ?? this.h.songe.vagues[0]).ombres;
  }

  // ─── Les événements ─────────────────────────────────────────────────
  private majEvenement(t: number, dt: number) {
    const ev = this.evenement;
    if (!ev) {
      const boss = this.h.ennemis().some((e) => e.def.boss);
      if (t >= this.prochainEvenement && !boss && !this.calme) this.lancer();
      return;
    }
    if (t >= ev.fin) { this.finirEvenement(ev.id === 'etoiles' || ev.id === 'eclipse'); return; }
    const j = this.h.joueur();
    if (ev.id === 'etoiles' && t >= ev.prochain) {
      ev.prochain = t + 300;
      const vise = Math.random() < 0.3;
      const x = j.x + (vise ? hasard(-12, 12) : hasard(-190, 190)), y = j.y + (vise ? hasard(-12, 12) : hasard(-120, 120));
      if (this.h.zone.contains(x, y)) this.menacer(x, y, 28, 1100, 12 * this.h.songe.degats, 60 * this.force(), 'lumiere', 0xffe08a);
    } else if (ev.id === 'ruee' && t >= ev.prochain && this.h.ennemis().length < 190) {
      ev.prochain = t + 1700;
      const p = this.h.bord();
      const vague = this.vague();
      for (let k = 0; k < Math.round(6 * this.h.songe.densite); k++) {
        const e = this.h.naitre(Phaser.Utils.Array.GetRandom(vague), { x: p.x + hasard(-26, 26), y: p.y + hasard(-26, 26) });
        e.vitesse *= 1.5;
      }
    } else if (ev.id === 'voleur') this.fuir(dt);
    else if (ev.id === 'veilleuse' && ev.lieu) ev.fait = ev.lieu.charge;
  }

  private lancer(force?: EvenementId) {
    if (!this.sac.length) this.sac = Phaser.Utils.Array.Shuffle(EVENEMENTS.map((e) => e.id));
    const id = force ?? this.sac.pop()!;
    const def = EVENEMENT[id], t = this.h.tms(), j = this.h.joueur();
    const ev: EnCours = { id, fin: t + def.duree * 1000, duree: def.duree * 1000, but: 0, fait: 0, prochain: t + 600 };
    this.evenement = ev;
    const autour = { x: j.x, y: j.y, min: 200, max: 330 };
    if (id === 'voleur') {
      const p = this.place(0, undefined, { ...autour, min: 110, max: 170 });
      const e = this.h.naitre('sol_gobelin', p);
      e.voleur = true; e.champion = undefined;
      e.pv = e.pvMax = Math.round(150 * this.h.songe.pv * (1 + t / 200_000) * FUREUR.pv ** this.fureur);
      e.bouclier = 0; e.armure = 0; e.degats = 0;
      e.teinte = 0xffe95a;
      e.s.setTint(e.teinte).setScale(1.3);
      this.butFuite = null;
      this.prochaineMiette = t + 1000;
    } else if (id === 'ruee') ev.but = Math.round(45 * this.h.songe.densite);
    else if (id === 'veilleuse') { ev.lieu = this.poser('veilleuse', this.place(60, undefined, autour)); ev.lieu.vu = true; ev.but = LIEUX.veilleuse.duree; }
    else if (id === 'marchand') { ev.lieu = this.poser('marchand', this.place(60, undefined, { ...autour, min: 120, max: 260 })); ev.lieu.vu = true; }
    else if (id === 'chasse') {
      ev.but = 3;
      const vague = this.vague();
      for (let k = 0; k < 3; k++) {
        const e = this.h.naitre(Phaser.Utils.Array.GetRandom(vague), this.place(0, undefined, autour));
        if (!e.champion) this.sacrer(e);
        e.chasse = true;
      }
    } else if (id === 'eclipse') this.assombrir(true);
    this.h.bruit('clochette');
    ctx.nuitUi.banniere(def);
  }

  finirEvenement(reussi: boolean, silence = false) {
    const ev = this.evenement;
    if (!ev) return;
    this.evenement = null;
    const [a, b] = RYTHME_EVENEMENTS.pause;
    this.prochainEvenement = this.h.tms() + hasard(a, b) * 1000 * (this.h.sansFond ? 0.7 : 1);
    if (ev.lieu) this.retirer(ev.lieu);
    if (ev.id === 'eclipse') this.assombrir(false);
    for (const e of [...this.h.ennemis()]) {
      e.chasse = false;
      if (e.voleur && !e.mort) this.h.escamoter(e);
    }
    if (silence) return;
    const j = this.h.joueur();
    if (reussi && ev.id !== 'etoiles' && ev.id !== 'eclipse' && ev.id !== 'marchand') {
      const p = this.place(0, undefined, { x: j.x, y: j.y, min: 34, max: 60 });
      this.offrir(p.x, p.y);
      this.h.bruit('seconde_chance');
      ctx.songeUi.annonce(ev.id === 'voleur' ? 'Voleur rattrapé ! Il lâche son coffre.' : ev.id === 'ruee' ? 'La ruée est brisée ! Un coffre t’attend.' : ev.id === 'veilleuse' ? 'La veilleuse brille de nouveau ! Un coffre t’attend.' : 'Les trois champions sont tombés ! Un coffre t’attend.');
    } else if (ev.id === 'marchand') ctx.songeUi.annonce('Le marchand de sable s’en va.');
    else if (!reussi) ctx.songeUi.annonce(ev.id === 'voleur' ? 'Le voleur s’est enfui avec son coffre…' : ev.id === 'veilleuse' ? 'La veilleuse reste éteinte.' : 'Trop tard pour cette fois.');
  }

  private butFuite: { x: number; y: number } | null = null;
  private prochaineMiette = 0;
  /** Le voleur file d'un coin à l'autre de la carte, toujours loin du lapin, et sème quelques lunes. */
  private fuir(dt: number) {
    const e = this.h.ennemis().find((x) => x.voleur);
    if (!e) return;
    const j = this.h.joueur(), t = this.h.tms();
    if (!this.butFuite || Math.hypot(this.butFuite.x - e.s.x, this.butFuite.y - e.s.y) < 24) {
      const z = this.h.zone;
      let note = -1e9;
      for (let k = 0; k < 14; k++) {
        const x = hasard(z.x + 20, z.right - 20), y = hasard(z.y + 20, z.bottom - 20);
        const cap = Math.cos(Math.atan2(y - e.s.y, x - e.s.x) - Math.atan2(e.s.y - j.y, e.s.x - j.x));
        const n = cap * 130 + Math.min(200, Math.hypot(x - e.s.x, y - e.s.y));
        if (n > note) { note = n; this.butFuite = { x, y }; }
      }
    }
    const b = this.butFuite!, d = Math.hypot(b.x - e.s.x, b.y - e.s.y) || 1;
    const v = ((e.gel ?? 0) > t ? 0 : e.lent > t ? 45 : 74) * dt;
    e.s.x += (b.x - e.s.x) / d * v; e.s.y += (b.y - e.s.y) / d * v;
    e.s.setFlipX(b.x < e.s.x);
    if (t >= this.prochaineMiette) { this.prochaineMiette = t + 1400; this.h.lacherLunes(e.s.x, e.s.y, 1); }
  }

  private assombrir(oui: boolean) {
    const sc = this.h.scene;
    if (!sc.textures.exists('eclipse_songe')) {
      const n = 256, tex = sc.textures.createCanvas('eclipse_songe', n, n)!, c = tex.getContext();
      const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      g.addColorStop(0, 'rgba(5,2,16,0)'); g.addColorStop(0.1, 'rgba(5,2,16,0.1)'); g.addColorStop(0.24, 'rgba(5,2,16,0.9)'); g.addColorStop(1, 'rgba(5,2,16,0.95)');
      c.fillStyle = g; c.fillRect(0, 0, n, n);
      tex.refresh();
    }
    if (oui) {
      const v = sc.cameras.main.worldView, cote = Math.max(v.width, v.height) * 2.2;
      this.ombre = sc.add.image(0, 0, 'eclipse_songe').setDisplaySize(cote, cote).setDepth(89000).setAlpha(0);
      sc.tweens.add({ targets: this.ombre, alpha: 1, duration: 1200 });
    } else if (this.ombre) {
      const o = this.ombre;
      this.ombre = null;
      sc.tweens.add({ targets: o, alpha: 0, duration: 900, onComplete: () => o.destroy() });
    }
  }

  // ─── Le dessin ──────────────────────────────────────────────────────
  private dessiner(t: number) {
    const g = this.g.clear(), j = this.h.joueur(), v = this.h.scene.cameras.main.worldView;
    if (this.ombre) this.ombre.setPosition(j.x, j.y);
    for (const l of this.lieux) {
      if (l.x < v.x - 60 || l.x > v.right + 60 || l.y < v.y - 60 || l.y > v.bottom + 60 || l.id === 'cadeau') continue;
      const d = LIEUX[l.id], ry = d.rayon / 1.15;
      g.lineStyle(1, d.couleur, 0.45).strokeEllipse(l.x, l.y, d.rayon * 2, ry * 2);
      if (l.charge > 0) {
        const p = Math.min(1, l.charge / d.duree);
        g.fillStyle(d.couleur, 0.22).fillEllipse(l.x, l.y, d.rayon * 2 * p, ry * 2 * p);
        g.lineStyle(2, d.couleur, 1).beginPath();
        for (let k = 0; k <= Math.ceil(40 * p); k++) {
          const a = -Math.PI / 2 + Math.min(p, k / 40) * Math.PI * 2;
          const x = l.x + Math.cos(a) * d.rayon, y = l.y + Math.sin(a) * ry;
          if (k) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.strokePath();
      }
    }
    for (const d of this.dangers) {
      if (!d.visible) continue;
      const p = (t - d.debut) / (d.quand - d.debut);
      g.fillStyle(d.couleur, 0.16).fillCircle(d.x, d.y, d.r);
      g.fillStyle(d.couleur, 0.35).fillCircle(d.x, d.y, d.r * p);
      g.lineStyle(1.5, d.joueur ? 0xff5050 : d.couleur, 0.95).strokeCircle(d.x, d.y, d.r);
    }
    // Des flèches autour du lapin vers ce qui compte et qu'on ne voit pas.
    const f = this.fleches.clear();
    const viser = (x: number, y: number, couleur: number) => {
      if (v.contains(x, y)) return;
      const a = Math.atan2(y - j.y, x - j.x), cx = j.x + Math.cos(a) * 34, cy = j.y - 6 + Math.sin(a) * 34;
      const tri = (r: number, c: number) => f.fillStyle(c, 1).fillTriangle(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(a + 2.4) * r, cy + Math.sin(a + 2.4) * r, cx + Math.cos(a - 2.4) * r, cy + Math.sin(a - 2.4) * r);
      tri(7.5, 0x1b1630); tri(5, couleur);
    };
    for (const l of this.lieux) if (l.id === 'cadeau' || l === this.evenement?.lieu) viser(l.x, l.y, LIEUX[l.id].couleur);
    for (const e of this.h.ennemis()) if (e.voleur || e.chasse || e.defi || e.def.boss) viser(e.s.x, e.s.y, e.voleur ? 0xffe95a : 0xff6b6b);
  }

  private majInterface(t: number) {
    const j = this.h.joueur();
    const points: PointCarte[] = this.lieux.filter((l) => l.vu).map((l) => ({ x: l.x, y: l.y, couleur: LIEUX[l.id].couleur, type: l.id === 'cadeau' || l === this.evenement?.lieu ? 'but' : 'lieu' }));
    for (const e of this.h.ennemis()) {
      if (e.voleur) points.push({ x: e.s.x, y: e.s.y, couleur: 0xffe95a, type: 'but' });
      else if (e.def.boss || e.def.majeure || e.champion) points.push({ x: e.s.x, y: e.s.y, couleur: 0xff5050, type: 'ennemi' });
    }
    ctx.nuitUi.maj({ joueur: { x: j.x, y: j.y }, points, lunes: Math.floor(this.lunes), prix: this.prix(), fureur: this.fureur, objets: [...this.objets] });
    const ev = this.evenement;
    if (ev) ctx.nuitUi.suivi({ icone: `evenement:${ev.id}`, nom: EVENEMENT[ev.id].nom, but: EVENEMENT[ev.id].but, reste: (ev.fin - t) / 1000, part: (ev.fin - t) / ev.duree, fait: ev.but ? `${Math.floor(ev.fait)} / ${ev.but}` : '' });
    else if (this.defi) ctx.nuitUi.suivi({ icone: 'evenement:chasse', nom: 'Le défi de la stèle', but: 'Dissipe tous les champions', reste: (this.defi.fin - t) / 1000, part: (this.defi.fin - t) / 45_000, fait: `${4 - this.defi.restants} / 4` });
    else ctx.nuitUi.suivi(null);
  }

  /** Pour les essais (window.lueur) : lance un événement tout de suite. */
  essai(id: EvenementId) { this.finirEvenement(false, true); this.lancer(id); }
}

/** Récompense du boss : plus grosse si on a osé l'appeler en avance. */
export const bonusCloche = (vie: VieSonge, n: number) => (vie.bossAppele === null ? n : Math.ceil(n * CLOCHE.bonus));
export const heureCloche = (tempsBoss: number) => tempsBoss * CLOCHE.part;
