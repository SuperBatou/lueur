// Les adresses des fichiers de public/assets portent l'empreinte de leur contenu (« ?v=… », calculée par
// vite.config.ts). Quand une planche change, son adresse change aussi : le navigateur ne peut plus garder
// l'ancienne image en cache avec le nouveau code, dont les rectangles de sprites ne lui correspondraient plus.
import Phaser from 'phaser';
import empreintes from 'virtual:empreintes-assets';

/** L'adresse d'un fichier de public/assets (« assets/… »), suivie de l'empreinte de son contenu. */
export function asset(chemin: string): string {
  const h = empreintes[chemin.replace(/^\.?\//, '')];
  return h ? `${chemin}?v=${h}` : chemin;
}

/** Tout ce que ce chargeur Phaser met en file passe par asset(). */
export function versionnerChargeur(load: Phaser.Loader.LoaderPlugin): void {
  load.on(Phaser.Loader.Events.ADD, (_cle: string, _type: string, _chargeur: Phaser.Loader.LoaderPlugin, fichier: Phaser.Loader.File) => {
    if (typeof fichier.url === 'string') fichier.url = asset(fichier.url);
  });
}
