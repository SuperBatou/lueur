// La page d'essai (essais.html, « npm run essais ») : le vrai jeu sur une partie à part, et de quoi aller droit au but.
// Le site public ne la construit pas.
import './essais.css';
import { ACTIVITES } from '../activites/textes.ts';
import { don } from '../activites/page.ts';
import { ctx } from '../contexte.ts';
import { PNJS } from '../data/pnj.ts';
import type { RoyaumeId } from '../data/types.ts';

type Fenetre = { lueur?: { game?: import('phaser').Game } };
const jeuPret = () => (window as unknown as Fenetre).lueur?.game;
const guides = PNJS.filter((p) => p.activite);

const COURTS: Partial<Record<RoyaumeId, string>> = { cerisiers: 'Cerisiers', brumes: 'Brumes', givre: 'Toundra', rivage: 'Rivage', astral: 'Astrale' };

const barre = document.createElement('nav');
barre.id = 'essai-barre';
barre.innerHTML = `<b>Aller à</b>${guides.map((p) => `<button data-ile="${p.royaume}">${COURTS[p.royaume]}</button>`).join('')}<button data-sac>Remplir le sac</button>`;
document.getElementById('ui')!.append(barre);

/** Va sur l'île, juste devant l'habitant qui propose l'activité. */
function aller(royaume: RoyaumeId) {
  const game = jeuPret();
  if (!game?.scene.isActive('Monde') || ctx.ui.panneauOuvert()) return;
  ctx.jeu.etat.royaume = royaume;
  ctx.jeu.etat.position = null;
  const monde = game.scene.getScene('Monde') as unknown as Phaser.Scene & { joueur: Phaser.Physics.Arcade.Sprite; positionsPnj: Map<string, { x: number; y: number }> };
  monde.events.once('create', () => {
    const q = monde.positionsPnj.get(guides.find((p) => p.royaume === royaume)!.id);
    if (q) monde.joueur.setPosition(q.x + 2, q.y + 30);
    ctx.jeu.bus.emit('change');
  });
  monde.scene.start('Monde', { depuis: null });
}

barre.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  b.blur();
  if (b.dataset.ile) aller(b.dataset.ile as RoyaumeId);
  else if (jeuPret()) {
    for (const r of new Set(ACTIVITES.flatMap((a) => a.ressources))) if (r !== 'sou' && don(r) === r && ctx.jeu.a(r) < 300) ctx.jeu.etat.inventaire[r] = 300;
    ctx.jeu.etat.activites.bourse = Math.max(300, ctx.jeu.etat.activites.bourse);
    ctx.jeu.sauvegarder();
    ctx.ui.message('Ton sac d’essai est plein : de quoi payer les améliorations.');
  }
});
