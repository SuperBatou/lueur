import Phaser from 'phaser';
import './style.css';
import { ctx } from './contexte.ts';
import { Jeu } from './jeu/jeu.ts';
import type { Offrande } from './jeu/etat.ts';
import { Boot } from './monde/Boot.ts';
import { Galeries } from './monde/Galeries.ts';
import { Monde } from './monde/Monde.ts';
import { rafraichirHeros } from './monde/commun.ts';
import { Songe } from './monde/Songe.ts';
import { Peche } from './monde/Peche.ts';
import { Boutique } from './monde/Boutique.ts';
import { preparerIcones } from './ui/icones.ts';
import { UI } from './ui/ui.ts';
import { SongeUI } from './ui/songe-ui.ts';
import { pleinEcran, pleinEcranPossible } from './ui/tactile.ts';
import { bruitages, catalogueBruitages, tamponsDe } from './son/sfx.ts';
import { orchestre, preparerBatterie, rendreMusique } from './son/musique.ts';
import { asset } from './assets.ts';

async function demarrer() {
  await document.fonts.load('16px "Pixelify Sans"');
  await preparerIcones(asset('assets/icones/objets.png'), asset('assets/icones/retro.png'), asset('assets/icones/meubles.png'), asset('assets/ocean/poissons.png'), asset('assets/etendu/meubles_icones.png'), asset('assets/icones/ville.png'), asset('assets/succes/trophees_icones.png'), asset('assets/secrets/icones.png'));
  const jeu = new Jeu();
  ctx.jeu = jeu;

  let game: Phaser.Game | null = null;
  ctx.son = (cle: string, volume = 1) => {
    const v = jeu.etat.options.sons * volume;
    if (game && v > 0 && game.cache.audio.exists(cle)) game.sound.play(cle, { volume: v });
  };
  const ui = new UI(jeu, (cle, v) => ctx.son(cle, v));
  ctx.ui = ui;
  ctx.songeUi = new SongeUI((cle, v) => ctx.son(cle, v));

  // Accès pour les intégrations « vie réelle » et le débogage (voir skill lueur-vie-reelle).
  (window as any).lueur = {
    offrande: (o: Offrande) => jeu.recevoirOffrande(o),
    etat: () => structuredClone(jeu.etat),
    jeu,
    ui,
  };

  const nouvelle = !localStorage.getItem('lueur.sauvegarde');
  const bouton = document.querySelector('#accueil button') as HTMLButtonElement;
  bouton.textContent = nouvelle ? 'Commencer' : 'Continuer';
  bouton.disabled = false;
  // Sur téléphone : le jeu passe en plein écran au départ ; sur iPhone, il faut l'ajouter à l'écran d'accueil.
  if (ui.tactile.actif()) {
    const astuce = document.querySelector('#accueil .astuce-mobile');
    if (astuce) astuce.textContent = pleinEcranPossible() ? 'Le jeu passe en plein écran. Il se joue à l’horizontale, aux pouces.'
      : 'Astuce : « Partager › Sur l’écran d’accueil » pour jouer en plein écran. Il se joue à l’horizontale, aux pouces.';
  }
  bouton.addEventListener('click', () => {
    if (ui.tactile.actif()) pleinEcran();
    document.querySelector('#accueil')!.classList.add('cache');
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'jeu',
      pixelArt: true,
      backgroundColor: '#9bd4c3',
      scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
      physics: { default: 'arcade', arcade: { debug: false } },
      scene: [Boot, Monde, Galeries, Songe, Peche, Boutique],
    });
    (window as any).lueur.game = game;
    (window as any).lueur.son = { bruitages, orchestre, rendreMusique, catalogueBruitages, tamponsDe };
    // Les bruitages des Songes sont synthétisés une fois, sur le contexte audio de Phaser.
    game.events.once(Phaser.Core.Events.READY, () => {
      const sm = game?.sound;
      if (sm instanceof Phaser.Sound.WebAudioSoundManager) {
        void bruitages.preparer(sm.context, sm.destination, jeu.etat.options.sons);
        void preparerBatterie();
      }
    });
    jeu.bus.on('heros', () => { if (game) rafraichirHeros(game); });
    jeu.bus.on('options', () => {
      game?.sound.getAllPlaying().forEach((s: any) => { if (s.loop) s.setVolume(jeu.etat.options.musique); });
      bruitages.regler(jeu.etat.options.sons);
      orchestre.regler(jeu.etat.options.musique);
    });
    setInterval(() => jeu.tick(), 1000);
    window.addEventListener('beforeunload', () => jeu.sauvegarder());
    if (nouvelle) {
      const q = jeu.principale();
      if (q) setTimeout(() => ui.dialogue(q.titre, q.texte), 1200);
    }
  }, { once: true });
}

demarrer();
