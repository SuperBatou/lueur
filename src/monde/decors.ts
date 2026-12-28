// Les décors qui servent, côté Phaser : ce qu'on voit et entend quand on touche un meuble, un décor d'île ou une machine de Port-Fanal.
// Les règles sont dans src/jeu/decors.ts, les textes dans src/data/decors.ts, les fenêtres dans src/ui/decors-ui.ts.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { AFFICHES, DECORS_UTILES, DISTRIBUTEURS, OBJETS_DU_JOUR, PLAN_VILLE, type FonctionDecor, type GenreObjet } from '../data/decors.ts';
import { PNJ } from '../data/pnj.ts';
import { RESSOURCE } from '../data/ressources.ts';
import type { NomVille } from '../data/ville-planche.ts';
import type { MeublePose } from '../jeu/etat.ts';
import { hacher } from '../jeu/outils.ts';
import type { Geste } from '../jeu/decors.ts';
import { BULLE, TUILE, bulleFugace, envolerIcone, lueurDouce, type Interactif } from './commun.ts';
import { gerbe } from './secrets.ts';

const ETEINT = 0x8d87a8;
const GOUTTES = [0x9fe0ff, 0xffffff, 0x6fc8ff];

/** Le joueur au repos : le souffle revient, une bulle de sommeil monte. */
export function seReposer(scene: Phaser.Scene, joueur: Phaser.GameObjects.Sprite, lit = false) {
  const r = lit ? ctx.jeu.dormir() : ctx.jeu.seReposer();
  ctx.ui.message(r.message);
  if (r.ok) bulleFugace(scene, joueur, BULLE.sommeil, -22);
}

/** Montre ce qu'un geste a donné : son message, ce qui s'envole, un son. */
function montrer(scene: Phaser.Scene, r: Geste, x: number, y: number, teintes?: number[]) {
  if (r.message) ctx.ui.message(r.message);
  if (r.gain) envolerIcone(scene, r.gain.id, x, y - 8, 0, r.gain.n);
  if (r.ok) gerbe(scene, x, y, teintes, 12, 34);
  else ctx.son('blup_1', 0.3);
  return r.ok;
}

/** Appelle `maj` tout de suite puis à chaque changement de la partie, tant que l'image est là. */
function suivre(img: Phaser.GameObjects.GameObject, maj: () => void) {
  maj();
  const arreter = ctx.jeu.bus.on('change', maj);
  img.once(Phaser.GameObjects.Events.DESTROY, arreter);
}

// ─── Lampes et cheminée ────────────────────────────────────────────────
export function majLampe(m: MeublePose, img: Phaser.GameObjects.Image, halo: Phaser.GameObjects.Image | null) {
  halo?.setVisible(!m.eteint);
  if (m.eteint) img.setTint(ETEINT); else img.clearTint();
}
export function basculerLampe(scene: Phaser.Scene, m: MeublePose, img: Phaser.GameObjects.Image, halo: Phaser.GameObjects.Image | null) {
  ctx.jeu.decors.basculerLampe(m);
  majLampe(m, img, halo);
  ctx.son(m.eteint ? 'metalClick' : 'flute_2', 0.4);
  if (!m.eteint) gerbe(scene, img.x, img.y - img.height * 0.55, undefined, 8, 22);
}

// ─── La boîte aux lettres (posée, ou celle de ta maison) ───────────────
/** Une petite lettre flotte au-dessus de la boîte tant que le courrier du jour attend. */
export function guetterCourrier(scene: Phaser.Scene, img: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
  const lettre = scene.add.image(img.x, img.y - 24, 'icone:papier').setOrigin(0.5, 1).setScale(0.36).setDepth(img.depth + 1);
  scene.tweens.add({ targets: lettre, y: lettre.y - 2, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  suivre(lettre, () => lettre.setVisible(ctx.jeu.decors.courrier()));
  return lettre;
}
export const libelleCourrier = () => (ctx.jeu.decors.courrier() ? 'E : lire ta lettre' : 'E : ouvrir la boîte aux lettres');
export function ouvrirCourrier(scene: Phaser.Scene, img: Phaser.GameObjects.Image) {
  const c = ctx.jeu.decors.ouvrirCourrier();
  if (!c) { ctx.ui.message('La boîte est vide. Cocotte repasse demain.'); ctx.son('blup_1', 0.3); return; }
  envolerIcone(scene, c.gain.id, img.x, img.y - 16, 0, c.gain.n);
  const mira = c.lettre.de === 'mira';
  ctx.ui.dialogue(`Une lettre de ${mira ? 'Mira' : PNJ[c.lettre.de].nom}`, `« ${c.lettre.texte} » Dans l’enveloppe : ${c.gain.n} × ${RESSOURCE[c.gain.id].nom}.`, mira ? undefined : c.lettre.de);
}

// ─── Le cristal qui chante, le trophée de cristal ──────────────────────
/** Gamme pentatonique : n'importe quels voisins sonnent bien ensemble. */
const GAMME = [0, 200, 400, 700, 900, 1200, 1400, 1600];
const noteDe = (m: { tx: number; ty: number }) => GAMME[(((m.tx + m.ty * 3) % GAMME.length) + GAMME.length) % GAMME.length];
function note(scene: Phaser.Scene, cents: number, volume = 0.6) {
  const v = ctx.jeu.etat.options.sons * volume;
  if (v > 0 && scene.cache.audio.exists('bing_1')) scene.sound.play('bing_1', { volume: v, detune: cents - 500 });
}
/** Le cristal touché chante, puis ses voisins lui répondent, du plus proche au plus lointain. */
function chanter(scene: Phaser.Scene, m: MeublePose) {
  const voisins = ctx.jeu.etat.meubles.filter((o) => o.id === m.id && o.lieu === m.lieu)
    .map((o) => ({ o, d: Math.hypot(o.tx - m.tx, o.ty - m.ty) })).filter((v) => v.d <= 8).sort((a, b) => a.d - b.d).slice(0, 12);
  voisins.forEach(({ o }, k) => scene.time.delayedCall(k * 190, () => {
    note(scene, noteDe(o), k ? 0.4 : 0.6);
    gerbe(scene, o.tx * TUILE + 8, o.ty * TUILE + 6, [0xc9a8ff, 0xffffff], 7, 24);
  }));
}
const BERCEUSE = [700, 400, 0, 400, 700, 900, 700];

// ─── Les bannières ─────────────────────────────────────────────────────
/** La bannière hissée brille et ondule doucement. */
export function parerBanniere(scene: Phaser.Scene, m: MeublePose, img: Phaser.GameObjects.Image): Phaser.GameObjects.GameObject[] {
  const halo = lueurDouce(scene, img.x, img.y - img.height * 0.6, 0xffe08a, 20, img.y + 1);
  const vent = scene.tweens.add({ targets: img, scaleX: 0.9, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', paused: true });
  suivre(img, () => {
    const flotte = ctx.jeu.decors.banniereHissee() === m.id;
    halo.setVisible(flotte);
    if (flotte) vent.resume(); else { vent.pause(); img.setScale(1); }
  });
  return [halo];
}

// ─── Un meuble posé ────────────────────────────────────────────────────
const FENETRES: Partial<Record<GenreObjet, string>> = {
  autel: 'decor:autel', alchimie: 'decor:alchimie', chaudron: 'decor:chaudron', horloge: 'decor:horloge', poteau: 'decor:poteau', armoire: 'decor:armoire',
  lutrin: 'atelier', etabli: 'outils', livres: 'codex', trophee: 'succes',
};
export function libelleObjet(m: MeublePose, genre: GenreObjet, verbe: string): string {
  const d = ctx.jeu.decors;
  if (genre === 'courrier') return libelleCourrier();
  if (genre === 'banniere' && d.banniereHissee() === m.id) return 'E : redescendre la bannière';
  // Déjà servi : on le dit avant l'appui.
  if ((genre === 'jour' && !d.sertEncore(m)) || (genre === 'linge' && d.fois(m.id))) return `E : ${verbe} (à demain)`;
  return `E : ${verbe}`;
}
export function agirObjet(scene: Phaser.Scene, m: MeublePose, genre: GenreObjet, img: Phaser.GameObjects.Image) {
  const d = ctx.jeu.decors;
  const x = img.x, y = img.y - Math.min(22, img.height * 0.5);
  const fenetre = genre === 'table' ? `decor:table:${m.id}` : FENETRES[genre];
  if (genre === 'lutrin' || genre === 'livres') { const mot = d.lire(genre); if (mot) { ctx.ui.message(mot); gerbe(scene, x, y); } }
  if (m.id === 'trophee_cristal') BERCEUSE.forEach((c, k) => scene.time.delayedCall(k * 260, () => note(scene, c)));
  if (fenetre) { ctx.ui.ouvrirPanneau(fenetre); return; }
  switch (genre) {
    case 'puits': if (montrer(scene, d.boirePuits(), x, y, GOUTTES)) ctx.son('blup_2', 0.6); break;
    case 'courrier': ouvrirCourrier(scene, img); break;
    case 'banniere': ctx.ui.message(d.hisser(m.id).message); ctx.son('cloth1', 0.7); break;
    case 'cristal': { chanter(scene, m); const mot = d.lire('cristal'); if (mot) ctx.ui.message(mot); break; }
    case 'linge': if (montrer(scene, d.decrocherLinge(), x, y, [0xffffff, 0xbfe6ff])) ctx.son('cloth1', 0.7); break;
    case 'jour': {
      const plante = OBJETS_DU_JOUR[m.id].plante;
      if (montrer(scene, d.seServir(m), x, y, plante ? GOUTTES : undefined)) {
        ctx.son(plante ? 'blup_2' : 'cloth1', 0.5);
        scene.tweens.add({ targets: img, scaleY: 1.12, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
      }
      break;
    }
  }
}

// ─── Les décors des îles ───────────────────────────────────────────────
/** Rend un décor d'île vivant. Renvoie ce qu'on peut toucher, ou null s'il a déjà tout donné aujourd'hui. */
export function decorUtile(scene: Phaser.Scene, fonction: FonctionDecor, img: Phaser.GameObjects.Image, cle: string, retirer: (it: Interactif) => void): Interactif | null {
  const d = ctx.jeu.decors, u = DECORS_UTILES[fonction];
  const graine = hacher(cle); // chaque décor garde sa phrase
  const x = img.x, y = img.y;
  const flamme = () => { lueurDouce(scene, x, y - 8, 0xffc46b, 22, y + 1); };
  // Ceux qui n'ont plus rien à dire une fois vidés laissent la place à ce qui pousse autour.
  const unique = fonction === 'bougie' || !!u.dons && fonction !== 'bonhomme' && fonction !== 'chat_neige';
  const vider = () => { if (fonction === 'bougie') flamme(); else if (fonction === 'toile' || fonction === 'cocon') img.setAlpha(0.35); };
  if (unique && d.fois(cle)) { vider(); return null; }
  const it: Interactif = {
    x, y: y - 4, rayon: u.rayon ?? 16,
    libelle: () => `E : ${u.verbe}`,
    agir: () => {
      const r = d.toucher(fonction, cle, graine);
      montrer(scene, r, x, y - Math.min(20, img.height * 0.6), fonction === 'bougie' ? [0xffc46b, 0xffe9a8] : fonction === 'bonhomme' ? [0xffffff, 0xbfe6ff] : undefined);
      if (fonction === 'chat_neige' || fonction === 'bonhomme') bulleFugace(scene, img, BULLE.coeur, -img.height - 2);
      if (fonction === 'sapin_fete') scene.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 70, yoyo: true, repeat: 3, onComplete: () => img.setAngle(0) });
      if (r.ok) ctx.son(fonction === 'bougie' || fonction === 'arbre_etoile' ? 'flute_2' : fonction === 'stele' ? 'bookFlip1' : 'cloth1', 0.45);
      if (unique && r.ok) { vider(); retirer(it); }
    },
  };
  return it;
}

// ─── Port-Fanal ────────────────────────────────────────────────────────
/** Ce que font les décors de la ville (les autres ne font que décorer). `cle` : ville et numéro du décor. */
export function decorVille(scene: Phaser.Scene, nom: NomVille, img: Phaser.GameObjects.Image, cle: string, graine: number, joueur: () => Phaser.GameObjects.Sprite): Interactif | null {
  const d = ctx.jeu.decors;
  const x = img.x, y = img.y, haut = y - Math.min(24, img.height * 0.6);
  const creer = (libelle: string, agir: () => void, rayon = 18): Interactif => ({ x, y: y + 2, rayon, libelle: () => libelle, agir });
  switch (nom) {
    case 'distributeur': case 'distributeur_vert':
      return creer(`E : acheter ${DISTRIBUTEURS[nom].nom} (${DISTRIBUTEURS[nom].prix} sous)`, () => { if (montrer(scene, d.acheterDistributeur(nom), x, haut)) ctx.son('metalLatch', 0.6); }, 16);
    case 'banc': return creer('E : t’asseoir sur le banc', () => seReposer(scene, joueur()));
    case 'fontaine': return creer('E : jeter un sou dans le puits', () => { if (montrer(scene, d.jeterUnSou(), x, haut, GOUTTES)) ctx.son('blup_2', 0.6); }, 26);
    case 'pompe': return creer('E : boire à la pompe', () => { if (montrer(scene, d.boirePuits(), x, haut, GOUTTES)) ctx.son('blup_2', 0.6); }, 22);
    case 'affiche': { let k = graine; return creer('E : lire l’affiche', () => { ctx.ui.message(AFFICHES[k++ % AFFICHES.length]); ctx.son('bookFlip1', 0.4); }, 20); }
    case 'panneau': return creer('E : lire le plan de la ville', () => ctx.ui.dialogue('Plan de Port-Fanal', PLAN_VILLE));
    case 'poubelle_rue': case 'poubelles_tri': case 'sac_poubelle':
      return creer('E : trier la poubelle', () => { if (montrer(scene, d.fouillerPoubelle(cle), x, haut)) ctx.son('metalClick', 0.5); }, 15);
    case 'etabli': return creer('E : ouvrir l’établi', () => ctx.ui.ouvrirPanneau('outils'));
    default: return null;
  }
}
