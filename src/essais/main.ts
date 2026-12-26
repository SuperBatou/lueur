// Entrée de la page d'essai (essais.html). Le site public ne la construit pas : voir « npm run essais ».
import Phaser from 'phaser';
import '../style.css';
import './essais.css';
import { ctx } from '../contexte.ts';
import type { HerosId } from '../data/heros.ts';
import { HEROS } from '../data/heros.ts';
import { chargerFx } from '../monde/fx.ts';
import { couperMusique, creerAnimsHeros } from '../monde/commun.ts';
import { ICONES, preparerIcones } from '../ui/icones.ts';
import { Tactile } from '../ui/tactile.ts';
import { memoire, page } from './page.ts';
import { Luge } from './Luge.ts';
import { Troupe } from './Troupe.ts';
import { Enquete } from './Enquete.ts';
import { Barque } from './Barque.ts';
import { Astres } from './Astres.ts';
import type { ActiviteId } from './socle.ts';

const SCENES: Record<ActiviteId, string> = { luge: 'Luge', troupe: 'Troupe', enquete: 'Enquete', barque: 'Barque', astres: 'Astres' };

class Depart extends Phaser.Scene {
  constructor() { super('Depart'); }
  preload() {
    const A = 'assets/', l = this.load;
    const im = (dossier: string, noms: string[], prefixe = '') => noms.forEach((n) => l.image(prefixe + n, `${A}${dossier}/${n}.png`));
    const pl = (cle: string, chemin: string, t: number, h = t) => l.spritesheet(cle, `${A}${chemin}.png`, { frameWidth: t, frameHeight: h });
    pl('joueur', 'sprout/joueur', 48); pl('joueur_actions', 'sprout/joueur_actions', 48);
    for (const h of HEROS) if (h.id !== 'lapin') pl(`heros_${h.id}`, `heros/${h.id}`, 48);
    im('sprout', ['sol_cerisiers', 'sol_brumes', 'sol_givre', 'biome_cerisiers', 'ruche', 'brumes_arbres', 'toiles', 'steles', 'bois_champignons']);
    pl('eau', 'sprout/eau', 16); pl('feu', 'sprout/feu', 16); pl('grenouille', 'sprout/grenouille', 16); pl('abeille', 'sprout/abeille', 16); pl('fantome', 'sprout/fantome', 16);
    im('toundra', ['hiver', 'roches'], 'toundra_'); pl('toundra_glace', 'toundra/glace', 16); pl('toundra_flocons', 'toundra/flocons', 16); pl('toundra_feu_camp', 'toundra/feu_camp', 16);
    pl('has_glace', 'has/elementaire_glace', 16);
    im('astral', ['objets'], 'astral_'); pl('astral_feu_follet', 'astral/feu_follet', 16);
    im('etendu', ['objets'], 'etendu_');
    im('solaria', ['sable', 'eau_sable', 'sable_mouille', 'plage_obj1', 'plage_obj2', 'plage1', 'plage3', 'ext_obj1', 'ext_obj2'], 'solaria_'); pl('solaria_eau_large', 'solaria/eau_large', 16);
    pl('ocean_poissons', 'ocean/poissons', 16); pl('ocean_petits', 'ocean/petits', 16);
    im('ville', ['objets'], 'ville_'); im('secrets', ['decor'], 'secrets_'); l.image('coffre', `${A}sprout/coffre_chene.png`);
    pl('limace', 'songes/grande_limace', 16, 23); pl('has_eau', 'has/elementaire_eau', 16); pl('ocean_moyens', 'ocean/moyens', 16);
    for (const b of ['lapin_blanc', 'lapin_brun', 'poule_blanche', 'poule_rousse']) pl(`bete_${b}`, `solaria/animaux/${b}`, 48);
    for (const h of ['barnabe', 'pipette', 'margot', 'anselme', 'ysolde', 'elise', 'hortense', 'leo']) pl(`pnj_${h}`, `habitants/${h}`, 48);
    chargerFx(l, A);
    for (const s of ['bing_1', 'bip_1', 'blup_1', 'blup_2', 'flute_1', 'flute_2', 'flute_3', 'flute_4', 'squick_1', 'boo_1']) l.audio(s, `${A}audio/${s}.wav`);
    for (const s of ['chop', 'handleCoins', 'bookOpen', 'bookFlip1', 'cloth1', 'metalClick', 'creak1', 'metalLatch', 'dropLeather']) l.audio(s, `${A}audio/${s}.ogg`);
    for (const n of [2, 3, 4, 5, 6]) l.audio(`calme${n}`, `${A}musique/calme${n}.ogg`);
    l.on('progress', (v: number) => { const e = document.querySelector('.e-charge i') as HTMLElement | null; if (e) e.style.width = `${v * 100}%`; });
  }
  create() {
    for (const [id, ic] of ICONES) this.textures.addCanvas(`icone:${id}`, ic.canvas);
    const a = this.anims;
    creerAnimsHeros(a, memoire.heros as HerosId);
    const suite = (key: string, cle: string, start: number, end: number, frameRate: number, repeat = -1) => a.create({ key, frames: a.generateFrameNumbers(cle, { start, end }), frameRate, repeat });
    suite('feu', 'feu', 0, 15, 12); suite('grenouille_repos', 'grenouille', 28, 41, 8); suite('grenouille_saut', 'grenouille', 42, 50, 18);
    suite('abeille', 'abeille', 0, 7, 12); suite('fantome', 'fantome', 0, 9, 6); suite('feu_follet', 'astral_feu_follet', 0, 3, 7);
    suite('esprit_givre_marche', 'has_glace', 4, 7, 8); suite('limace', 'limace', 0, 3, 5); suite('has_eau', 'has_eau', 0, 3, 5); suite('ocean_moyens_nage', 'ocean_moyens', 0, 14, 8);
    for (const h of ['barnabe', 'pipette', 'margot', 'anselme', 'ysolde', 'elise', 'hortense', 'leo']) suite(`pnj_${h}`, `pnj_${h}`, 0, 5, 6);
    suite('ocean_petits_nage', 'ocean_petits', 0, 14, 8);
    page.accueil();
  }
}

async function demarrer() {
  const options = { musique: 0.35, sons: 0.6, zoom: 1, heros: memoire.heros };
  // Les outils communs du jeu lisent ses options et la voix de l'interface : on leur donne le strict nécessaire, sans sauvegarde.
  ctx.jeu = { etat: { options } } as unknown as typeof ctx.jeu;
  ctx.ui = { invite: (t: string | null) => page.invite(t), panneauOuvert: () => page.ouvert } as unknown as typeof ctx.ui;
  document.querySelector('#e-ecran')!.innerHTML = '<div class="e-charge"><h1>Lueur</h1><p>Les îles se préparent</p><b><i></i></b></div>';
  await document.fonts.load('16px "Pixelify Sans"');
  const A = 'assets/';
  await preparerIcones(`${A}icones/objets.png`, `${A}icones/retro.png`, `${A}icones/meubles.png`, `${A}ocean/poissons.png`, `${A}etendu/meubles_icones.png`, `${A}icones/ville.png`, `${A}succes/trophees_icones.png`, `${A}secrets/icones.png`, `${A}portes/icones.png`, `${A}portes/eveils.png`);
  new Tactile(() => page.ouvert, () => {});
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'jeu', pixelArt: true, backgroundColor: '#25304a',
    scale: { mode: Phaser.Scale.RESIZE, width: innerWidth, height: innerHeight },
    physics: { default: 'arcade' }, input: { activePointers: 3 },
    scene: [Depart, Luge, Troupe, Enquete, Barque, Astres],
  });
  (window as unknown as { essais: unknown }).essais = { game, page };
  ctx.son = (cle, v = 1) => { if (game.cache.audio.exists(cle)) game.sound.play(cle, { volume: options.sons * v }); };
  const arreter = () => { for (const s of Object.values(SCENES)) if (game.scene.isActive(s) || game.scene.isPaused(s)) game.scene.stop(s); };
  page.lancer = (id) => { arreter(); game.scene.start(SCENES[id]); };
  page.arreter = () => { couperMusique(game.scene.getScene('Depart')); arreter(); };
  page.changerHeros = (id) => { options.heros = id; creerAnimsHeros(game.anims, id as HerosId); };
}
void demarrer();
