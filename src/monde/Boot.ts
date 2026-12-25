import Phaser from 'phaser';
import { HEROS } from '../data/heros.ts';
import { ICONES } from '../ui/icones.ts';
import { ctx } from '../contexte.ts';
import { creerAnimsHeros, sceneDuRoyaume } from './commun.ts';
import { OMBRES } from '../data/songes.ts';
import { PNJS } from '../data/pnj.ts';
import { chargerFx } from './fx.ts';
import { creerAnimsVille } from './ville.ts';
import { versionnerChargeur } from '../assets.ts';

const ANIMAUX_BOURG: [string, number][] = [
  ['poule_blanche', 48], ['poule_rousse', 48], ['coq', 48], ['lapin_blanc', 48], ['lapin_brun', 48], ['cochon', 64], ['vache', 64],
];

const SONS = [
  'bing_1', 'bip_1', 'blup_1', 'blup_2', 'flute_1', 'flute_2', 'flute_3', 'flute_4', 'squick_1', 'boo_1',
];
const SONS_OGG = [
  'chop', 'footstep00', 'footstep01', 'footstep02', 'footstep03', 'handleCoins', 'bookOpen', 'bookFlip1',
  'cloth1', 'metalClick', 'creak1', 'dropLeather', 'metalLatch',
];

export class Boot extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    versionnerChargeur(this.load);
    const A = 'assets/';
    this.load.spritesheet('joueur', A + 'sprout/joueur.png', { frameWidth: 48, frameHeight: 48 });
    chargerFx(this.load, A);
    this.load.spritesheet('joueur_actions', A + 'sprout/joueur_actions.png', { frameWidth: 48, frameHeight: 48 });
    for (const h of HEROS) if (h.id !== 'lapin') this.load.spritesheet(`heros_${h.id}`, `${A}heros/${h.id}.png`, { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('eau', A + 'sprout/eau.png', { frameWidth: 16, frameHeight: 16 });
    for (const s of ['sol_bourg', 'sol_cerisiers', 'sol_brumes', 'sol_givre', 'sol_astral']) this.load.image(s, `${A}sprout/${s}.png`);
    for (const s of ['biome_bourg', 'biome_cerisiers', 'arbres', 'rochers', 'murs_ruines']) this.load.image(s, `${A}sprout/${s}.png`);
    this.load.spritesheet('maison', A + 'sprout/maison.png', { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('hutte', A + 'sprout/hutte.png', { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet('maison_pierre', A + 'sprout/maison_pierre.png', { frameWidth: 96, frameHeight: 80 });
    this.load.spritesheet('feu', A + 'sprout/feu.png', { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet('grenouille', A + 'sprout/grenouille.png', { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet('abeille', A + 'sprout/abeille.png', { frameWidth: 16, frameHeight: 16 });
    this.load.image('ruche', A + 'sprout/ruche.png');
    this.load.image('arche', A + 'sprout/arche.png');
    // Un portail par royaume et les six éveils de la Pierre des songes (tools/portes.py).
    this.load.spritesheet('portails', A + 'portes/portails.png', { frameWidth: 48, frameHeight: 56 });
    this.load.spritesheet('pierre_songes', A + 'portes/pierre.png', { frameWidth: 48, frameHeight: 64 });
    this.load.spritesheet('clotures', A + 'sprout/clotures.png', { frameWidth: 16, frameHeight: 16 });
    for (const s of ['coffre_chene', 'coffre_cerisier', 'coffre_bouleau', 'coffre_argent']) this.load.spritesheet(s, `${A}sprout/${s}.png`, { frameWidth: 32, frameHeight: 32 });
    for (const s of ['brumes_arbres', 'toiles', 'steles', 'bois_champignons', 'bougies']) this.load.image(s, `${A}sprout/${s}.png`);
    this.load.spritesheet('fantome', A + 'sprout/fantome.png', { frameWidth: 16, frameHeight: 16 });
    // Mines Profondes : pack HUGE de s4m_ur4i (vue de côté, tuiles de 8 px).
    for (const s of ['tuiles', 'objets', 'filons', 'echelle', 'planche']) this.load.image(`s4m_${s}`, `${A}s4m/${s}.png`);
    this.load.spritesheet('s4m_ennemis', A + 's4m/ennemis.png', { frameWidth: 30, frameHeight: 30 });
    // Bulles d'émotion : RPG Asset Pack 2 (cottoncandynapalm), voir BULLE dans commun.ts.
    this.load.spritesheet('bulles', A + 'interface/bulles.png', { frameWidth: 18, frameHeight: 16 });
    // Meubles à poser dans le Bourg (Sprout Lands), cases de 32 px.
    this.load.spritesheet('meubles', A + 'sprout/meubles.png', { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('secrets_meubles', A + 'secrets/meubles.png', { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('secrets_decor', A + 'secrets/decor.png', { frameWidth: 32, frameHeight: 32 });
    this.load.spritesheet('etendu_meubles', A + 'etendu/meubles.png', { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('trophees', A + 'succes/trophees.png', { frameWidth: 48, frameHeight: 48 });
    // World of Solaria (Jamie Brownhill) : bâtiments, décors, sol du Bourg, intérieurs et animaux.
    for (const s of ['ext_obj1', 'ext_obj2', 'maisons1', 'maisons2', 'maisons3', 'maisons4', 'maisons5', 'maisons6', 'bibliotheque', 'forge',
      'plage1', 'plage3', 'marche1', 'marche2', 'artisanat1', 'artisanat2', 'arbres1', 'arbres2', 'moulin', 'ext_a5',
      'herbe', 'eau', 'chemin', 'dalles', 'int_obj1', 'int_obj2', 'int_obj3', 'int_murs', 'int_sols', 'int_plafond']) this.load.image(`solaria_${s}`, `${A}solaria/${s}.png`);
    this.load.spritesheet('solaria_eau_large', A + 'solaria/eau_large.png', { frameWidth: 16, frameHeight: 16 });
    for (const [n, t] of ANIMAUX_BOURG) this.load.spritesheet(`animal_${n}`, `${A}solaria/animaux/${n}.png`, { frameWidth: t, frameHeight: t });
    this.load.spritesheet('maisonnettes', A + 'sprout/maisonnettes.png', { frameWidth: 64, frameHeight: 64 });
    for (const p of PNJS) if (p.actif && p.visuel) this.load.spritesheet(p.visuel.cle, A + (p.visuel.chemin ?? `sprout/${p.visuel.cle}.png`), { frameWidth: p.visuel.l, frameHeight: p.visuel.h });
    // Toundra Givrée : Sprout Lands (hiver, glace, feux de camp) et élémentaires du HAS Creature Pack (Aleksandr Makarov).
    for (const s of ['hiver', 'roches']) this.load.image(`toundra_${s}`, `${A}toundra/${s}.png`);
    for (const s of ['glace', 'flocons', 'feu_camp']) this.load.spritesheet(`toundra_${s}`, `${A}toundra/${s}.png`, { frameWidth: 16, frameHeight: 16 });
    for (const s of ['glace', 'eau']) this.load.spritesheet(`has_${s}`, `${A}has/elementaire_${s}.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.image('has_sable', A + 'has/sable.png');
    // Plaine Astrale : planches dérivées par tools/astral.py.
    for (const s of ['sol', 'objets', 'decors']) this.load.image(`astral_${s}`, `${A}astral/${s}.png`);
    this.load.spritesheet('astral_feu_follet', A + 'astral/feu_follet.png', { frameWidth: 16, frameHeight: 16 });
    // Royaumes étendus : planches dérivées par tools/etendu.py.
    for (const s of ['objets', 'filons', 'ailes']) this.load.image(`etendu_${s}`, `${A}etendu/${s}.png`);
    // Rivage Englouti : plage World of Solaria, poissons du Sprout Lands Ocean Pack.
    for (const s of ['sable', 'sable_mouille', 'eau_sable', 'plage_obj1', 'plage_obj2', 'maisons2_w']) this.load.image(`solaria_${s}`, `${A}solaria/${s}.png`);
    for (const s of ['poissons', 'petits', 'moyens']) this.load.spritesheet(`ocean_${s}`, `${A}ocean/${s}.png`, { frameWidth: 16, frameHeight: 16 });
    // Port-Fanal (v1.6) : planches dérivées par tools/ville.py (World of Solaria, Penzilla, Time Fantasy).
    this.load.image('ville_objets', A + 'ville/objets.png');
    this.load.image('ville_boutique', A + 'ville/boutique.png');
    for (const s of ['sol', 'trottoir', 'herbe', 'atelier', 'eau', 'passants']) this.load.spritesheet(`ville_${s}`, `${A}ville/${s}.png`, { frameWidth: 16, frameHeight: 16 });
    this.load.spritesheet('ville_usine', A + 'ville/usine.png', { frameWidth: 16, frameHeight: 32 });
    // Les Songes : sol et Ombres du 16x16 DungeonTileset II de 0x72 (CC0).
    this.load.image('songes_sol', A + 'songes/sol.png');
    for (const o of OMBRES) if (!o.planche) this.load.spritesheet(`ombre_${o.id}`, `${A}songes/${o.id}.png`, { frameWidth: o.l, frameHeight: o.h });
    // Les salles des Songes : tout l'atlas du DungeonTileset II (murs, sols, colonnes, fontaines, caisses).
    this.load.atlas('donjon', A + 'songes/donjon.png', A + 'songes/donjon.json');
    for (const s of SONS) this.load.audio(s, `${A}audio/${s}.wav`);
    for (const s of SONS_OGG) this.load.audio(s, `${A}audio/${s}.ogg`);
    for (let n = 1; n <= 6; n++) this.load.audio(`calme${n}`, `${A}musique/calme${n}.ogg`);
  }

  create() {
    // Icônes de ressources fabriquées par l'interface : on les donne aussi au monde.
    for (const [id, ic] of ICONES) this.textures.addCanvas(`icone:${id}`, ic.canvas);

    const a = this.anims;
    creerAnimsHeros(a, ctx.jeu.etat.options.heros);
    // Animaux : 4 rangées (haut, bas, gauche, droite) de 4 cadres.
    for (const [n] of ANIMAUX_BOURG) ['haut', 'bas', 'gauche', 'droite'].forEach((d, r) => {
      a.create({ key: `${n}_${d}`, frames: a.generateFrameNumbers(`animal_${n}`, { start: r * 4, end: r * 4 + 3 }), frameRate: 7, repeat: -1 });
    });
    a.create({ key: 'eau', frames: a.generateFrameNumbers('eau', { start: 0, end: 3 }), frameRate: 3, repeat: -1 });
    a.create({ key: 'feu', frames: a.generateFrameNumbers('feu', { start: 0, end: 15 }), frameRate: 12, repeat: -1 });
    // Planche de 14 x 6 cases de 16 px : ligne 2 = chant (gorge qui gonfle), ligne 3 = saut.
    a.create({ key: 'grenouille_repos', frames: a.generateFrameNumbers('grenouille', { start: 28, end: 41 }), frameRate: 8, repeat: -1 });
    a.create({ key: 'grenouille_saut', frames: a.generateFrameNumbers('grenouille', { start: 42, end: 50 }), frameRate: 16, repeat: 0 });
    a.create({ key: 'abeille', frames: a.generateFrameNumbers('abeille', { start: 0, end: 7 }), frameRate: 12, repeat: -1 });
    a.create({ key: 'fantome', frames: a.generateFrameNumbers('fantome', { start: 0, end: 9 }), frameRate: 6, repeat: -1 });
    // Élémentaires (4 cadres par rangée : repos, puis marche), tortue et bancs de poissons.
    for (const [cle, nom] of [['has_glace', 'esprit_givre'], ['has_eau', 'ondin']]) {
      a.create({ key: `${nom}_repos`, frames: a.generateFrameNumbers(cle, { start: 0, end: 3 }), frameRate: 5, repeat: -1 });
      a.create({ key: `${nom}_marche`, frames: a.generateFrameNumbers(cle, { start: 4, end: 7 }), frameRate: 8, repeat: -1 });
    }
    a.create({ key: 'tortue_repos', frames: [{ key: 'ocean_poissons', frame: 8 }], frameRate: 1, repeat: -1 });
    for (const s of ['ocean_petits', 'ocean_moyens']) a.create({ key: `${s}_nage`, frames: a.generateFrameNumbers(s, { start: 0, end: 14 }), frameRate: 8, repeat: -1 });
    a.create({ key: 'feu_follet', frames: a.generateFrameNumbers('astral_feu_follet', { start: 0, end: 3 }), frameRate: 7, repeat: -1 });
    a.create({ key: 'chauve_souris', frames: a.generateFrameNumbers('s4m_ennemis', { start: 24, end: 27 }), frameRate: 10, repeat: -1 });
    for (const p of PNJS) if (p.actif && p.visuel) a.create({ key: `pnj_${p.id}`, frames: a.generateFrameNumbers(p.visuel.cle, { frames: p.visuel.repos }), frameRate: p.visuel.fps, repeat: -1 });
    for (const o of OMBRES) if (!o.planche) a.create({ key: `ombre_${o.id}`, frames: a.generateFrameNumbers(`ombre_${o.id}`, { start: 0, end: 3 }), frameRate: o.boss || o.majeure ? 7 : 9, repeat: -1 });
    creerAnimsVille(a);
    for (const c of ['blue', 'red']) {
      for (const partie of ['mid', 'basin']) {
        a.create({ key: `fontaine_${partie}_${c}`, frames: a.generateFrameNames('donjon', { prefix: `wall_fountain_${partie}_${c}_anim_f`, start: 0, end: 2 }), frameRate: 6, repeat: -1 });
      }
    }

    this.scene.start(sceneDuRoyaume(ctx.jeu.etat.royaume));
  }
}
