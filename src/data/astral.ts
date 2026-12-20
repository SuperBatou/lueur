// Plaine Astrale (v0.7) : un ciel trop proche, des étoiles filantes qui tombent dans l'herbe,
// et cinq pierres-étoiles qui, rallumées, redessinent la constellation de l'Allumeur.
// Réglages : skill `lueur-economie` (coûts) et `lueur-progression` (récompenses). Carte : src/monde/carte.ts.

export const PIERRE_ETOILE = {
  nombre: 5,                                                     // pierres sur la carte
  cout: { quartz_stellaire: 2, spore_lumineuse: 2 } as Record<string, number>,
  gain: { essence_astrale: 1, eclat: 3 } as Record<string, number>, // à chaque pierre rallumée
  xp: 14,                                                        // XP d'arcanes
  tous: { eclat: 25, metal_stellaire: 3 } as Record<string, number>, // cadeau quand la constellation est entière
  rayon: 56,                                                     // halo de la pierre allumée (px)
};

export const ETOILE_FILANTE = {
  intervalle: [30, 60] as [number, number], // secondes entre deux chutes
  duree: 45,                                 // secondes avant que l'étoile tombée ne s'éteigne
  distance: [5, 11] as [number, number],     // tombe à cette distance du lapin (en tuiles), pour qu'on la voie
  butin: { quartz_stellaire: [1, 2] } as Record<string, [number, number]>,
  rares: [{ ressource: 'essence_astrale', chance: 0.25 }, { ressource: 'metal_stellaire', chance: 0.15 }],
  xp: 6,                                     // XP d'arcanes
};

export const MOTS_ASTRAL = {
  arrivee: 'Lève les yeux : le ciel est si proche qu’on pourrait le toucher. Quand une étoile tombe, cours la ramasser avant qu’elle ne s’éteigne !',
  premiere: 'Une pierre-étoile brille de nouveau ! Regarde là-haut : un premier point de la constellation s’est rallumé.',
  tous: 'Les cinq pierres brillent… et elles dessinent une lanterne. C’est la constellation de l’Allumeur : la tienne. Le Grand Phare t’attend.',
  etoile: 'Une étoile tombée ! Elle est encore tiède.',
};

/** La fin de l'histoire principale : ce que dit Mira quand la Lueur se rallume au sommet du Grand Phare. */
export const MOTS_FINALE: [string, string][] = [
  ['Mira', 'Regarde… Regarde ! La Lueur brille au sommet du phare. Je la sens jusque dans mes flammes.'],
  ['Mira', 'Les grenouilles chantent dans le Bois des Cerisiers, les esprits des Brumes se souviennent de leur nom, les braseros de la Toundra ne s’éteindront plus. Même les étoiles de la Plaine ont retrouvé leur ciel.'],
  ['Mira', 'Quand tu es arrivé, le Bourg n’était que ruines et silence. Tu l’as relevé pierre après pierre. Tu es un vrai Allumeur. Le dernier… et le meilleur.'],
];

/** Juste après l'écran de fin : les royaumes s'agrandissent (version étendue de toutes les cartes). */
export const MOT_ETENDU = 'Tu sens ? La Lueur ne s’arrête pas au Bourg. Elle déborde, elle repousse les brumes de la longue nuit… Toutes les îles se sont agrandies ! De nouvelles terres, de nouvelles matières, et des gisements d’une lumière que je n’avais jamais vue. Ton aventure ne fait que recommencer.';
