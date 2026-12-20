// Toundra Givrée : le lac gelé où l'on glisse, le trou de pêche et les cinq braseros à rallumer.
// Réglages : skill `lueur-economie` (coûts) et `lueur-progression` (récompenses). Carte : src/monde/carte.ts.

export const BRASERO = {
  nombre: 5,                                         // braseros sur la carte
  cout: { charbon: 2, bois_pin: 2 } as Record<string, number>,
  gain: { essence_givre: 1, eclat: 3 } as Record<string, number>, // à chaque brasero rallumé
  xp: 12,                                            // XP d'arcanes : rallumer, c'est le don de l'Allumeur
  tous: { eclat: 20, cristal_givre: 3 } as Record<string, number>, // cadeau quand les cinq brûlent
  rayon: 64,                                         // halo de chaleur (px)
};

export const LAC = {
  rx: 7, ry: 5,          // demi-axes du lac gelé, en tuiles
  glisse: 0.035,         // part de la direction voulue reprise à chaque image (plus petit = plus glissant)
  vitesse: 120,          // vitesse maximale sur la glace (px/s)
};

export const MOTS_GIVRE = {
  premier: 'Un brasero brûle de nouveau ! Sens-tu cette chaleur ? Encore quatre, et la Toundra se souviendra.',
  tous: 'Les cinq braseros brûlent ! Écoute : la neige chante. Flocon avait raison.',
  glace: 'Le lac est gelé de part en part. Prends de l’élan… et laisse-toi glisser !',
};
