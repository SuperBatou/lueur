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
import { brancherActivites } from './monde/activites.ts';
import { Luge } from './activites/Luge.ts';
import { Troupe } from './activites/Troupe.ts';
import { Enquete } from './activites/Enquete.ts';
import { Barque } from './activites/Barque.ts';
import { Astres } from './activites/Astres.ts';
import { preparerIcones, urlIcone } from './ui/icones.ts';
import { UI } from './ui/ui.ts';
import { SongeUI } from './ui/songe-ui.ts';
import { NuitUI } from './ui/nuit-ui.ts';
import { pleinEcran, pleinEcranPossible } from './ui/tactile.ts';
import { bruitages, catalogueBruitages, tamponsDe } from './son/sfx.ts';
import { orchestre, preparerBatterie, rendreMusique } from './son/musique.ts';
import { asset } from './assets.ts';
import { lancerAccueil } from './ui/accueil.ts';
import { ROYAUMES } from './data/monde.ts';
import { CHANTIER } from './data/chantiers.ts';

/** Ce qu'on fait dans Lueur, sur la page d'accueil. Rien qui dévoile la suite : Port-Fanal n'y vient qu'une fois visité. */
const PROMESSES: [string, string, string][] = [
  ['portail', 'Explore', 'des royaumes endormis'],
  ['chantier', 'Restaure', 'un bourg en ruines'],
  ['metier:minage', 'Récolte', 'et fabrique tes outils'],
  ['songes', 'Rêve', 'et compose tes sorts'],
];
const PROMESSE_VILLE: [string, string, string] = ['sou', 'Commerce', 'à Port-Fanal'];
const PROMESSE_BOURG: [string, string, string] = ['coeur', 'Rencontre', 'des voisins à aider'];

async function demarrer() {
  await document.fonts.load('16px "Pixelify Sans"');
  await preparerIcones(asset('assets/icones/objets.png'), asset('assets/icones/retro.png'), asset('assets/icones/meubles.png'), asset('assets/ocean/poissons.png'), asset('assets/etendu/meubles_icones.png'), asset('assets/icones/ville.png'), asset('assets/succes/trophees_icones.png'), asset('assets/secrets/icones.png'), asset('assets/portes/icones.png'), asset('assets/portes/eveils.png'));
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
  ctx.nuitUi = new NuitUI((cle, v) => ctx.son(cle, v));

  // Accès pour les intégrations « vie réelle » et le débogage (voir skill lueur-vie-reelle).
  (window as any).lueur = {
    offrande: (o: Offrande) => jeu.recevoirOffrande(o),
    etat: () => structuredClone(jeu.etat),
    jeu,
    ui,
  };

  const nouvelle = !localStorage.getItem('lueur.sauvegarde');
  const racine = document.getElementById('accueil')!;
  const accueil = lancerAccueil(racine, {
    heros: jeu.etat.options.heros,
    connus: jeu.etat.royaumesVisites,
    etendu: jeu.etendu(),
    villeAllumee: jeu.etat.bonus.includes('ville_allumee'),
    etape: (id) => jeu.chantier(id).etape,
    releve: (id) => { const c = CHANTIER[id]; return Math.min(1, jeu.chantier(id).etape / (c.acheve ?? c.etapes.length)); },
    present: (id) => jeu.pnjPresent(id),
  });
  racine.querySelector('.promesses')!.innerHTML = [...PROMESSES, jeu.etat.royaumesVisites.includes('ville') ? PROMESSE_VILLE : PROMESSE_BOURG].map(([icone, verbe, suite]) =>
    `<li><img src="${urlIcone(icone)}" alt=""><b>${verbe}</b><span>${suite}</span></li>`).join('');
  if (!nouvelle) {
    const vus = ROYAUMES.filter((r) => jeu.etat.royaumesVisites.includes(r.id)).length;
    racine.querySelector('.partie')!.textContent = `Lueur du Bourg : ${Math.round(jeu.lueur() * 100)} % · ${vus} royaume${vus > 1 ? 's' : ''} exploré${vus > 1 ? 's' : ''}`;
  }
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
    racine.classList.add('cache');
    accueil.arreter();
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'jeu',
      pixelArt: true,
      backgroundColor: '#9bd4c3',
      scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
      physics: { default: 'arcade', arcade: { debug: false } },
      scene: [Boot, Monde, Galeries, Songe, Peche, Boutique, Luge, Troupe, Enquete, Barque, Astres],
    });
    brancherActivites(game);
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
