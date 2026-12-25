// Les cinq activités : ce que la page en dit avant de jouer.
import type { ActiviteId } from './socle.ts';
import luge from './apercus/luge.png';
import troupe from './apercus/troupe.png';
import enquete from './apercus/enquete.png';
import barque from './apercus/barque.png';
import astres from './apercus/astres.png';

export const APERCUS: Record<ActiviteId, string> = { luge, troupe, enquete, barque, astres };

export interface Activite {
  id: ActiviteId; ile: string; nom: string; couleur: string; pitch: string; but: string; unite: string;
  /** geste, ce qu'il fait, nom du bouton au doigt */
  commandes: ['dir' | 'a' | 'b' | 'c', string, string?][];
  ressources: string[];
}

export const ACTIVITES: Activite[] = [
  {
    id: 'luge', ile: 'Toundra Givrée', nom: 'La grande descente', couleur: '#5b8fd6', unite: 'm',
    pitch: 'Dévale la montagne en luge et remplis ton traîneau à la volée.',
    but: 'Longe les pins et frappe au bon moment. Le froid monte : chaque feu te réchauffe et met ton chargement à l’abri.',
    commandes: [['dir', 'Virer. Vers le bas pour foncer, vers le haut pour freiner'], ['a', 'Au sol, un coup de hache ou de pioche. En l’air, une figure : la prise suivante compte double', 'Frapper'], ['b', 'En l’air, garder pour planer', 'Planer']],
    ressources: ['bois_pin', 'resine', 'glace', 'baie_givre', 'cristal_givre', 'glace_eternelle', 'resine_aurore', 'essence_givre'],
  },
  {
    id: 'troupe', ile: 'Bois des Cerisiers', nom: 'La troupe de grenouilles', couleur: '#e0709f', unite: 'objets rapportés',
    pitch: 'Lance tes grenouilles, elles coupent et portent tout au panier.',
    but: 'Apaise des grenouilles pour agrandir la troupe, puis envoie-les travailler. Quand la tempête de pétales arrive, ramène tout le monde près du panier.',
    commandes: [['dir', 'Marcher et viser'], ['a', 'Lancer une grenouille (garde appuyé pour en lancer plusieurs), ou apaiser une sauvage', 'Lancer'], ['b', 'Siffler pour rappeler', 'Siffler'], ['c', 'Changer de couleur : les bleues nagent, les dorées réveillent les runes', 'Couleur']],
    ressources: ['bois_cerisier', 'petale', 'champignon_rose', 'fibre', 'miel', 'cire', 'gelee_royale', 'petale_eternel', 'fragment_runique', 'essence_florale'],
  },
  {
    id: 'enquete', ile: 'Forêt des Brumes', nom: 'L’enquête des esprits', couleur: '#8a6fd0', unite: 'esprits nommés',
    pitch: 'Dans le noir, cherche les indices et retrouve le nom d’un fantôme.',
    but: 'Trouve trois indices, ouvre le carnet et donne son nom à l’esprit. Puis garde-le dans ta lumière. Attention à l’huile de la lanterne.',
    commandes: [['dir', 'Marcher et éclairer (à la souris aussi)'], ['a', 'Récolter ce que ta lumière touche', 'Récolter'], ['b', 'Passer de la lumière dorée à la violette', 'Lanterne'], ['c', 'Ouvrir le carnet des noms', 'Carnet']],
    ressources: ['bois_spectral', 'feuille_ambre', 'soie', 'champignon_brume', 'ambre_ancien', 'soie_lune', 'pierre', 'fragment_runique', 'essence_spectrale'],
  },
  {
    id: 'barque', ile: 'Rivage Englouti', nom: 'La mer à fouiller', couleur: '#2f9fb0', unite: 'cases rapportées',
    pitch: 'Navigue au vent, remonte des épaves et range ta cale.',
    but: 'Explore la brume, remplis ta cale et reviens au ponton avant la nuit. À marée basse, les récifs affleurent : ils donnent du corail, mais ils abîment la coque.',
    commandes: [['dir', 'Barrer la barque'], ['a', 'Grappin, drague ou récolte, selon ce qui est à portée (garde appuyé)', 'Grappin'], ['b', 'Sonner la conque : elle montre où chercher', 'Conque'], ['c', 'Ouvrir la cale', 'Cale']],
    ressources: ['bois_flotte', 'algue', 'sable', 'coquillage', 'perle', 'corail', 'planche', 'piece_ancienne', 'essence_marine'],
  },
  {
    id: 'astres', ile: 'Plaine Astrale', nom: 'Le billard de gravité', couleur: '#a06ee0', unite: 'm d’altitude',
    pitch: 'Lance-toi d’astre en astre et relie les étoiles d’un seul vol.',
    but: 'Vise, lance-toi, et laisse la gravité courber ton vol. Tout ce que tu touches avant de te poser est multiplié par ta constellation.',
    commandes: [['dir', 'Viser. À la souris ou au doigt : tire en arrière et lâche'], ['a', 'Se lancer. En vol, un souffle pour corriger (trois par vol)', 'Lancer'], ['b', 'Poser un astre gagné', 'Poser'], ['c', 'Changer d’astre à poser', 'Astre']],
    ressources: ['quartz_stellaire', 'metal_stellaire', 'fer_meteorique', 'spore_lumineuse', 'poussiere_nebuleuse', 'fragment_runique', 'essence_astrale'],
  },
];
