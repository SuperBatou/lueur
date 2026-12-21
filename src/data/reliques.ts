// Pouvoirs des reliques.
// Chaque relique trouvée donne un petit effet pour toujours (il suffit de l'avoir découverte une fois).
// Les quatre reliques d'un royaume réunies éveillent un pouvoir de collection, plus marquant et plus amusant.
// Les nombres sont des fractions : 0.1 = 10 %. Ils s'additionnent entre reliques.
import type { MetierId, RoyaumeId } from './types.ts';

export type EffetRelique =
  | { type: 'vitesse'; v: number }                        // vitesse de marche
  | { type: 'double'; metier: MetierId | 'tous'; v: number } // chance de récolte double
  | { type: 'rares'; metier: MetierId | 'tous'; v: number }  // trouvailles rares (multiplicateur additionnel)
  | { type: 'repousse'; v: number }                       // les gisements repoussent plus vite
  | { type: 'xp'; metier: MetierId | 'tous'; v: number }
  | { type: 'souffle'; v: number }                        // apaiser coûte moins de souffle
  | { type: 'souffle_max'; v: number }                    // points de souffle en plus
  | { type: 'regen'; v: number }                          // le souffle revient plus vite
  | { type: 'quetes'; v: number }                         // éclats en plus par quête du jour
  | { type: 'coffres'; v: number }                        // éclats en plus dans les coffres des lieux secrets
  | { type: 'achat'; v: number }                          // remise à l'Échoppe
  | { type: 'vente'; v: number }                          // Noisette rachète plus cher
  | { type: 'belles'; v: number }                         // belles prises à la pêche
  | { type: 'glisse'; v: number }                         // meilleure tenue sur la glace
  | { type: 'maree'; v: number }                          // minutes de marée basse en plus
  | { type: 'ciel'; v: number }                           // remise sur les étoiles de la Constellation
  | { type: 'boutique'; v: number }                       // Port-Fanal : les clients acceptent des prix plus hauts
  | { type: 'usine'; v: number };                         // Port-Fanal : les Ateliers tournent plus vite

export const EFFET_RELIQUE: Record<string, { effet: EffetRelique; texte: string }> = {
  // Bourg d'Aube
  rel_miroir: { effet: { type: 'xp', metier: 'tous', v: 0.05 }, texte: '+5 % d’expérience dans tous les métiers' },
  rel_lyre: { effet: { type: 'souffle', v: 0.15 }, texte: 'Apaiser coûte 15 % de souffle en moins' },
  rel_carte: { effet: { type: 'vitesse', v: 0.06 }, texte: 'Tu marches 6 % plus vite' },
  rel_trousseau: { effet: { type: 'coffres', v: 0.5 }, texte: 'Coffres des lieux secrets : +50 % d’éclats' },
  // Bois des Cerisiers
  rel_ocarina: { effet: { type: 'xp', metier: 'arcanes', v: 0.15 }, texte: '+15 % d’expérience des Arcanes' },
  rel_flute: { effet: { type: 'double', metier: 'cueillette', v: 0.08 }, texte: 'Cueillette : +8 % de récolte double' },
  rel_collier: { effet: { type: 'quetes', v: 1 }, texte: 'Quêtes du jour : +1 éclat chacune' },
  rel_herbier: { effet: { type: 'rares', metier: 'cueillette', v: 0.25 }, texte: 'Cueillette : +25 % de trouvailles rares' },
  // Forêt des Brumes
  rel_sablier: { effet: { type: 'repousse', v: 0.1 }, texte: 'Tout repousse 10 % plus vite' },
  rel_grimoire: { effet: { type: 'souffle_max', v: 10 }, texte: '+10 de souffle maximum' },
  rel_de: { effet: { type: 'double', metier: 'tous', v: 0.04 }, texte: '+4 % de récolte double partout' },
  rel_carte_tarot: { effet: { type: 'rares', metier: 'tous', v: 0.1 }, texte: '+10 % de trouvailles rares partout' },
  // Mines Profondes
  rel_pioche: { effet: { type: 'double', metier: 'minage', v: 0.08 }, texte: 'Minage : +8 % de récolte double' },
  rel_couronne: { effet: { type: 'achat', v: 0.1 }, texte: 'Échoppe : tout coûte 10 % de moins' },
  rel_coffre: { effet: { type: 'rares', metier: 'minage', v: 0.25 }, texte: 'Minage : +25 % de trouvailles rares' },
  rel_tresor: { effet: { type: 'vente', v: 0.1 }, texte: 'Noisette rachète 10 % plus cher' },
  // Toundra Givrée
  rel_cor: { effet: { type: 'double', metier: 'bucheronnage', v: 0.08 }, texte: 'Bûcheronnage : +8 % de récolte double' },
  rel_bague: { effet: { type: 'glisse', v: 0.6 }, texte: 'Tu tiens mieux sur la glace' },
  rel_lune: { effet: { type: 'belles', v: 0.1 }, texte: 'Pêche : +10 % de belles prises' },
  rel_chapelet: { effet: { type: 'regen', v: 0.15 }, texte: 'Le souffle revient 15 % plus vite' },
  // Rivage Englouti
  rel_botte: { effet: { type: 'vitesse', v: 0.04 }, texte: 'Tu marches 4 % plus vite' },
  rel_epave: { effet: { type: 'rares', metier: 'tous', v: 0.05 }, texte: '+5 % de trouvailles rares partout' },
  rel_hamecon: { effet: { type: 'belles', v: 0.15 }, texte: 'Pêche : +15 % de belles prises' },
  rel_tortue: { effet: { type: 'maree', v: 1 }, texte: 'La marée basse dure 1 minute de plus' },
  // Plaine Astrale
  rel_telescope: { effet: { type: 'ciel', v: 0.05 }, texte: 'Constellation : étoiles 5 % moins chères' },
  rel_aube: { effet: { type: 'xp', metier: 'tous', v: 0.05 }, texte: '+5 % d’expérience dans tous les métiers' },
  rel_soleil: { effet: { type: 'souffle_max', v: 10 }, texte: '+10 de souffle maximum' },
  rel_crepuscule: { effet: { type: 'repousse', v: 0.05 }, texte: 'Tout repousse 5 % plus vite' },
  // Port-Fanal
  rel_ticket: { effet: { type: 'vitesse', v: 0.04 }, texte: 'Tu marches 4 % plus vite' },
  rel_montre: { effet: { type: 'usine', v: 0.1 }, texte: 'Les Ateliers tournent 10 % plus vite' },
  rel_disque: { effet: { type: 'boutique', v: 0.05 }, texte: 'À la Boutique, les clients acceptent des prix 5 % plus hauts' },
  rel_cle_ville: { effet: { type: 'rares', metier: 'tous', v: 0.05 }, texte: '+5 % de trouvailles rares partout' },
};

/** Pouvoirs des collections complètes (les quatre reliques d'un royaume). */
export type PouvoirEnsemble = 'retour' | 'fleurs' | 'destin' | 'flair' | 'patins' | 'tortue' | 'ciel' | 'marchand';

export interface Ensemble {
  royaume: RoyaumeId;
  nom: string;
  pouvoir: PouvoirEnsemble;
  texte: string;
  /** Effets chiffrés du pouvoir, en plus de ce qu'il change à l'écran. */
  effets?: EffetRelique[];
}

export const ENSEMBLES: Ensemble[] = [
  {
    royaume: 'bourg', nom: 'Le Trousseau du gardien', pouvoir: 'retour',
    texte: 'Touche H : tu rentres au Bourg d’un pas, depuis n’importe quel royaume. Dans le Bourg, elle te ramène devant le Foyer.',
  },
  {
    royaume: 'cerisiers', nom: 'Le Chœur du Bois', pouvoir: 'fleurs',
    texte: 'Des fleurs éclosent sous tes pas, et tout ce qui se cueille repousse deux fois plus vite.',
  },
  {
    royaume: 'brumes', nom: 'Le Fil du destin', pouvoir: 'destin',
    texte: 'Une fois par jour, le Dé relance une quête du jour qui ne te plaît pas (bouton dé dans le Journal).',
  },
  {
    royaume: 'mines', nom: 'Le Flair du prospecteur', pouvoir: 'flair',
    texte: 'Chaque jour, quelques filons gorgés de gemmes scintillent dans la roche (trois fois plus de trouvailles rares), le panneau des Mines montre le palier aux filons abondants, et le minage donne +25 % de trouvailles rares.',
    effets: [{ type: 'rares', metier: 'minage', v: 0.25 }],
  },
  {
    royaume: 'givre', nom: 'Les Patins d’argent', pouvoir: 'patins',
    texte: 'Sur la glace, tu patines : bien plus vite, tu tournes quand tu veux, et une traînée de givre te suit.',
  },
  {
    royaume: 'rivage', nom: 'L’Amie des marées', pouvoir: 'tortue',
    texte: 'Perle, une petite tortue, te suit dans tous les royaumes vus de dessus. Elle sent la mer : la marée basse dure une minute et demie de plus.',
    effets: [{ type: 'maree', v: 1.5 }],
  },
  {
    royaume: 'astral', nom: 'Le Ciel retrouvé', pouvoir: 'ciel',
    texte: 'Des étoiles filantes traversent le ciel du Bourg, et chaque étoile de la Constellation coûte 10 % de poussière en moins.',
    effets: [{ type: 'ciel', v: 0.1 }],
  },
  {
    royaume: 'ville', nom: 'Les Clés de la ville', pouvoir: 'marchand',
    texte: 'Toute la ville te connaît : la Boutique attire 20 % de clients en plus, les voleurs n’osent plus y entrer, et les clients acceptent des prix 5 % plus hauts.',
    effets: [{ type: 'boutique', v: 0.05 }],
  },
];

export const ENSEMBLE: Record<string, Ensemble> = Object.fromEntries(ENSEMBLES.map((e) => [e.royaume, e]));
