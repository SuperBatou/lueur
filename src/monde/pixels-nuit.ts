// Les lieux des Songes qu'aucune planche n'a, dessinés en pixels : socles à gemme (autel, défi, pacte), fontaine, veilleuse, cloche.
import Phaser from 'phaser';
import type { LieuId } from '../data/nuit.ts';

/** Peint une texture depuis un dessin en lettres (une lettre par pixel, « . » : vide). */
function peindre(scene: Phaser.Scene, cle: string, dessin: string[], palette: Record<string, string>) {
  if (scene.textures.exists(cle)) return cle;
  const tex = scene.textures.createCanvas(cle, dessin[0].length, dessin.length)!;
  const c = tex.getContext();
  dessin.forEach((ligne, y) => [...ligne].forEach((l, x) => { if (l !== '.') { c.fillStyle = palette[l]; c.fillRect(x, y, 1, 1); } }));
  tex.refresh();
  return cle;
}

const PIERRE = { o: '#1b1630', p: '#8f86ad', c: '#b9b0d6', s: '#5f5680', d: '#443a63' };
/** Trois nuances d'une couleur : claire, pleine, sombre. */
function nuances(couleur: number) {
  const c = Phaser.Display.Color.IntegerToColor(couleur);
  const css = (k: Phaser.Display.Color) => Phaser.Display.Color.RGBToString(k.red, k.green, k.blue);
  return { L: css(c.clone().lighten(35)), G: css(c), F: css(c.clone().darken(35)), W: '#ffffff' };
}

const SOCLE = [
  '..oooooooooooooo..',
  '.occccccccccccsso.',
  '.oppppppppppppsso.',
  '..oooooooooooooo..',
  '...opcppppppsso...',
  '...opcpGLLGpsso...',
  '...opcpFGGFpsso...',
  '...opcppppppsso...',
  '..oooooooooooooo..',
  '.occccccccccccsso.',
  '.oppppppppppppsdo.',
  '.oooooooooooooooo.',
];
const GEMME = [
  '........oo........',
  '.......oLGo.......',
  '......oLLGGo......',
  '.....oLWLGGFo.....',
  '.....oLWLGGFo.....',
  '.....oLLLGFFo.....',
  '......oLGGFo......',
  '.......oGFo.......',
  '........oo........',
  '..................',
];
const DEFI = [
  '......oooooo......',
  '....oocccppsoo....',
  '...occppppppsso...',
  '...ocpGpppGpsso...',
  '...ocpLGpGLpsso...',
  '...ocppLGLppsso...',
  '...ocpppGpppsso...',
  '...ocppLGLppsso...',
  '...ocpLGpGLpsso...',
  '...ocpGpppGpsso...',
  '...ocpppppppsso...',
  '...ocppppppssdo...',
  '...ocpppppsssdo...',
  '..oooooooooooooo..',
  '.oppppppppppsssdo.',
  '.oooooooooooooooo.',
];
const MIROIR = [
  '......oooooo......',
  '....ooyyyyyyoo....',
  '...oyyFFFFFFyyo...',
  '...oyFGGGGGLFyo...',
  '..oyFGGGGGLWGFyo..',
  '..oyFGGGGLWGGFyo..',
  '..oyFGGGLWGGGFyo..',
  '..oyFGGGLGGGGFyo..',
  '..oyFGGGGGGGGFyo..',
  '..oyFGGGGGGGGFyo..',
  '..oyFGGGGGGLGFyo..',
  '..oyFGGGGGLWGFyo..',
  '...oyFGGGLWGFyo...',
  '...oyyFFFFFFyyo...',
  '....ooyyyyyyoo....',
  '......oozzoo......',
  '.....ozzzzzzo.....',
  '....oooooooooo....',
];
const FONTAINE = [
  '...........oo...........',
  '..........oLWo..........',
  '.........oLWLGo.........',
  '.......ooLWooLGoo.......',
  '......oLLoopcooLLo......',
  '......oGo.opso.oGo......',
  '.......o..opso..o.......',
  '...oooooooopsoooooooo...',
  '.ooLLGGGGGopsoGGGLLWGoo.',
  'ocGLWLGGGGGooGGGGGLLGGso',
  'occGGGGLLGGGGGGLLWLGGsso',
  'opccccccccccccccccccssdo',
  'oppppppppppppppppppsssdo',
  '.oppppppppppppppppsssdo.',
  '..oooooooooooooooooooo..',
];
const VEILLEUSE = [
  '.......oooo.......',
  '......ozzzzo......',
  '.....ozyyyyzo.....',
  '....oooooooooo....',
  '....oyLLWWLLyo....',
  '....oyLWWWWLyo....',
  '....oyLWGGWLyo....',
  '....oyLGFFGLyo....',
  '....oyLGFFGLyo....',
  '....oyLLGGLLyo....',
  '....oooooooooo....',
  '.....ozyyyyzo.....',
  '......oooooo......',
];
const CLOCHE = [
  '..oooooooooooooooooo..',
  '.obbbbbbbbbbbbbbbbbbo.',
  '..oooooooooooooooooo..',
  '...obo...oooo...obo...',
  '...obo..oyyzo...obo...',
  '...obo.oyWyyzo..obo...',
  '...obo.oyWyyzo..obo...',
  '...obo.oyWyyzo..obo...',
  '...obooyWyyyzzo.obo...',
  '...obooyWyyyzzo.obo...',
  '...obooyyyyyyzzoobo...',
  '...obo.oooooooo.obo...',
  '...obo...ozzo...obo...',
  '...obo....oo....obo...',
  '...obo..........obo...',
  '..obbbo........obbbo..',
  '..ooooo........ooooo..',
];
const OR = { y: '#e8b45a', z: '#a8743a', b: '#7a5238' };

export function textureLieu(scene: Phaser.Scene, id: LieuId, couleur: number) {
  const dessin = id === 'defi' ? DEFI : id === 'pacte' ? MIROIR : id === 'fontaine' ? FONTAINE : id === 'veilleuse' ? VEILLEUSE : [...GEMME, ...SOCLE];
  return peindre(scene, `lieu_${id}`, dessin, { ...PIERRE, ...OR, ...nuances(id === 'fontaine' ? 0x5fb8e8 : couleur) });
}
export function textureCloche(scene: Phaser.Scene) { return peindre(scene, 'lieu_cloche', CLOCHE, { ...PIERRE, ...OR, W: '#fff6c8' }); }
