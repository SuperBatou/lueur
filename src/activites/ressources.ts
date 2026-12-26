// Les images, les sons et les animations des activités. Le jeu en a déjà chargé la plupart : on ne prend que ce qui manque.
import type Phaser from 'phaser';
import { versionnerChargeur } from '../assets.ts';

const PERSONNAGES = ['barnabe', 'pipette', 'margot', 'anselme', 'ysolde', 'elise', 'hortense', 'leo'];

export function chargerActivites(scene: Phaser.Scene) {
  const A = 'assets/', l = scene.load, a = (cle: string) => scene.textures.exists(cle);
  versionnerChargeur(l);
  const im = (dossier: string, noms: string[], prefixe = '') => noms.forEach((n) => { if (!a(prefixe + n)) l.image(prefixe + n, `${A}${dossier}/${n}.png`); });
  const pl = (cle: string, chemin: string, t: number, h = t) => { if (!a(cle)) l.spritesheet(cle, `${A}${chemin}.png`, { frameWidth: t, frameHeight: h }); };
  im('sprout', ['sol_cerisiers', 'sol_brumes', 'sol_givre', 'biome_cerisiers', 'ruche', 'brumes_arbres', 'toiles', 'steles', 'bois_champignons']);
  pl('eau', 'sprout/eau', 16); pl('feu', 'sprout/feu', 16); pl('grenouille', 'sprout/grenouille', 16); pl('abeille', 'sprout/abeille', 16); pl('fantome', 'sprout/fantome', 16);
  im('toundra', ['hiver', 'roches'], 'toundra_'); pl('toundra_glace', 'toundra/glace', 16); pl('toundra_flocons', 'toundra/flocons', 16); pl('toundra_feu_camp', 'toundra/feu_camp', 16);
  pl('has_glace', 'has/elementaire_glace', 16);
  im('astral', ['objets'], 'astral_'); pl('astral_feu_follet', 'astral/feu_follet', 16);
  im('etendu', ['objets'], 'etendu_');
  im('solaria', ['sable', 'eau_sable', 'sable_mouille', 'plage_obj1', 'plage_obj2', 'plage1', 'plage3', 'ext_obj1', 'ext_obj2'], 'solaria_'); pl('solaria_eau_large', 'solaria/eau_large', 16);
  pl('ocean_poissons', 'ocean/poissons', 16); pl('ocean_petits', 'ocean/petits', 16);
  im('ville', ['objets'], 'ville_'); im('secrets', ['decor'], 'secrets_'); if (!a('coffre')) l.image('coffre', `${A}sprout/coffre_chene.png`);
  pl('limace', 'songes/grande_limace', 16, 23); pl('has_eau', 'has/elementaire_eau', 16); pl('ocean_moyens', 'ocean/moyens', 16);
  for (const b of ['lapin_blanc', 'lapin_brun', 'poule_blanche', 'poule_rousse']) pl(`bete_${b}`, `solaria/animaux/${b}`, 48);
  for (const h of PERSONNAGES) pl(`pnj_${h}`, `habitants/${h}`, 48);
  const son = (cle: string, chemin: string) => { if (!scene.cache.audio.exists(cle)) l.audio(cle, A + chemin); };
  for (const s of ['bing_1', 'bip_1', 'blup_1', 'blup_2', 'flute_1', 'flute_2', 'flute_3', 'flute_4', 'squick_1', 'boo_1']) son(s, `audio/${s}.wav`);
  for (const s of ['chop', 'handleCoins', 'bookOpen', 'bookFlip1', 'cloth1', 'metalClick', 'creak1', 'metalLatch', 'dropLeather']) son(s, `audio/${s}.ogg`);
  for (const n of [2, 3, 4, 5, 6]) son(`calme${n}`, `musique/calme${n}.ogg`);
}

export function animerActivites(scene: Phaser.Scene) {
  const a = scene.anims;
  const suite = (key: string, cle: string, start: number, end: number, frameRate: number) => {
    if (!a.exists(key)) a.create({ key, frames: a.generateFrameNumbers(cle, { start, end }), frameRate, repeat: -1 });
  };
  suite('feu', 'feu', 0, 15, 12); suite('grenouille_repos', 'grenouille', 28, 41, 8); suite('grenouille_saut', 'grenouille', 42, 50, 18);
  suite('abeille', 'abeille', 0, 7, 12); suite('fantome', 'fantome', 0, 9, 6); suite('feu_follet', 'astral_feu_follet', 0, 3, 7);
  suite('esprit_givre_marche', 'has_glace', 4, 7, 8); suite('limace', 'limace', 0, 3, 5); suite('has_eau', 'has_eau', 0, 3, 5); suite('ocean_moyens_nage', 'ocean_moyens', 0, 14, 8);
  for (const h of PERSONNAGES) suite(`pnj_${h}`, `pnj_${h}`, 0, 5, 6);
  suite('ocean_petits_nage', 'ocean_petits', 0, 14, 8);
}
