// Les cinq activités : leur scène, et ce qu'on en dit avant de jouer.
import type { ActiviteId } from '../data/activites.ts';
import luge from './apercus/luge.png';
import troupe from './apercus/troupe.png';
import enquete from './apercus/enquete.png';
import barque from './apercus/barque.png';
import astres from './apercus/astres.png';

export const APERCUS: Record<ActiviteId, string> = { luge, troupe, enquete, barque, astres };

export const SCENES: Record<ActiviteId, string> = { luge: 'Luge', troupe: 'Troupe', enquete: 'Enquete', barque: 'Barque', astres: 'Astres' };

export interface Activite {
  id: ActiviteId; ile: string; nom: string; couleur: string; pitch: string; but: string; unite: string;
  partir: string; // le bouton pour y aller, chez l'habitant qui la propose
  /** geste, ce qu'il fait, nom du bouton au doigt */
  commandes: ['dir' | 'a' | 'b' | 'c', string, string?][];
  /** Le code des couleurs : ce qui se prend, ce qui fait perdre. */
  legende?: ['bon' | 'mal' | 'lien' | 'vif' | 'etoile', string][];
  ressources: string[];
}

export const ACTIVITES: Activite[] = [
  {
    id: 'luge', ile: 'Toundra Givrée', nom: 'La grande descente', couleur: '#5b8fd6', unite: 'm', partir: 'Partir en luge',
    pitch: 'Dévale la montagne en luge et remplis ton traîneau à la volée.',
    but: 'Remplis ton traîneau en frappant ce que tu longes. Le froid monte : chaque feu te réchauffe et met ton chargement à l’abri.',
    legende: [['bon', 'Cerclé d’or : ça se récolte, et ça ne blesse jamais'], ['mal', 'Cerclé de rouge : un rocher, tu perds de la chaleur et du butin']],
    commandes: [['dir', 'Virer. Vers le bas pour foncer, vers le haut pour freiner'], ['a', 'Au sol, un coup de hache ou de pioche. En l’air, une figure : la prise suivante compte double', 'Frapper'], ['b', 'En l’air, garder appuyé pour planer', 'Planer']],
    ressources: ['bois_pin', 'resine', 'glace', 'baie_givre', 'cristal_givre', 'glace_eternelle', 'resine_aurore', 'essence_givre'],
  },
  {
    id: 'troupe', ile: 'Bois des Cerisiers', nom: 'La troupe de grenouilles', couleur: '#e0709f', unite: 'objets rapportés', partir: 'Mener la troupe',
    pitch: 'Agrandis ta troupe, fais éclore de nouvelles couleurs et laisse-la tout rapporter.',
    but: 'Recrute les grenouilles sauvages dans leurs nids de fleurs, puis envoie chaque couleur là où elle est douée. La mare, près du panier, débloque des couleurs et les améliore. Quand la tempête de pétales arrive, ramène tout le monde.',
    legende: [['lien', 'Cercle clair : des grenouilles à recruter'], ['mal', 'Cerclé de rouge : une limace qui gobe tes grenouilles']],
    commandes: [['dir', 'Marcher et viser (à la souris aussi : clic pour lancer)'], ['a', 'Lancer une grenouille (garde appuyé pour en lancer plusieurs), recruter, ou ouvrir la mare', 'Lancer'], ['b', 'Siffler pour rappeler', 'Siffler'], ['c', 'Changer de couleur : les cartes en bas disent ce que chacune sait faire', 'Couleur']],
    ressources: ['bois_cerisier', 'petale', 'champignon_rose', 'fibre', 'miel', 'cire', 'gelee_royale', 'petale_eternel', 'fragment_runique', 'essence_florale'],
  },
  {
    id: 'enquete', ile: 'Forêt des Brumes', nom: 'L’enquête des esprits', couleur: '#8a6fd0', unite: 'points d’apaisement', partir: 'Commencer l’enquête',
    pitch: 'Dans le noir, apaise les fantômes et suis leurs traces jusqu’aux souvenirs.',
    but: 'Garde un fantôme dans la lumière violette pour l’apaiser et gagner son essence. Le violet montre aussi des empreintes : au bout, un souvenir te donne un bonus et affaiblit le Grand Esprit. Appelle-le quand tu te sens prêt.',
    legende: [['lien', 'Lumière violette : apaise les fantômes, montre les traces'], ['bon', 'Lumière dorée : fait apparaître les récoltes et les coffres'], ['mal', 'Cerclé de rouge : un farceur, il vole ton huile']],
    commandes: [['dir', 'Marcher et éclairer (à la souris aussi)'], ['a', 'Récolter ou ouvrir ce que ta lumière touche', 'Récolter'], ['b', 'Passer de la lumière dorée à la violette', 'Lanterne'], ['c', 'Appeler le Grand Esprit', 'Appeler']],
    ressources: ['bois_spectral', 'feuille_ambre', 'soie', 'champignon_brume', 'ambre_ancien', 'soie_lune', 'pierre', 'fragment_runique', 'essence_spectrale'],
  },
  {
    id: 'barque', ile: 'Rivage Englouti', nom: 'La mer à fouiller', couleur: '#2f9fb0', unite: 'cases rapportées', partir: 'Prendre la mer',
    pitch: 'Navigue d’île en île, fouille les épaves, pêche et vends ta cale.',
    but: 'Accoste les îles : on y creuse, on y coupe, on y parle et on y vend. Remplis ta cale et reviens au ponton avant la nuit. À marée basse, les récifs donnent du corail mais abîment la coque si tu arrives trop vite.',
    legende: [['bon', 'Cerclé d’or : à prendre'], ['lien', 'Bulles : un banc de poissons'], ['mal', 'À marée basse, un récif heurté trop vite abîme la coque']],
    commandes: [['dir', 'Barrer la barque, ou marcher sur une île'], ['a', 'Grappin, pêche, accoster, parler… le bouton dit ce qui est à portée', 'Grappin'], ['b', 'Sonner la conque : elle montre où chercher', 'Conque'], ['c', 'Ouvrir la cale', 'Cale']],
    ressources: ['truite', 'raie', 'crabe', 'sou', 'bois_flotte', 'algue', 'sable', 'coquillage', 'perle', 'corail', 'planche', 'piece_ancienne', 'essence_marine'],
  },
  {
    id: 'astres', ile: 'Plaine Astrale', nom: 'Le billard de gravité', couleur: '#a06ee0', unite: 'm d’altitude', partir: 'S’envoler',
    pitch: 'Lance-toi d’astre en astre et relie les étoiles d’un seul vol.',
    but: 'Vise, lance-toi, et laisse la gravité courber ton vol. Tout ce que tu touches avant de te poser est multiplié par ta constellation.',
    legende: [['bon', 'Cerclé d’or : traverse-le, tu le gagnes'], ['vif', 'Orange en pointillés : il faut arriver plus vite'], ['etoile', 'Étoiles : chacune augmente le butin du vol'], ['mal', 'Trous noirs et bord du vide : le vol est perdu']],
    commandes: [['dir', 'Viser. À la souris ou au doigt : tire en arrière et lâche'], ['a', 'Se lancer. En vol, un souffle pour corriger (trois par vol)', 'Lancer'], ['b', 'Poser un astre gagné', 'Poser'], ['c', 'Changer d’astre à poser', 'Astre']],
    ressources: ['quartz_stellaire', 'metal_stellaire', 'fer_meteorique', 'spore_lumineuse', 'poussiere_nebuleuse', 'fragment_runique', 'essence_astrale'],
  },
];
