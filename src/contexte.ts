// Liens partagés entre le monde Phaser et l'interface DOM.
import type { SongeId } from './data/songes.ts';
import type { Jeu } from './jeu/jeu.ts';
import type { SongeUI } from './ui/songe-ui.ts';
import type { NuitUI } from './ui/nuit-ui.ts';

export interface Interface {
  invite(texte: string | null): void;
  ouvrirChantier(id: string): void;
  dialogue(titre: string, texte: string, pnj?: string): void;
  message(texte: string): void;
  panneauOuvert(): boolean;
  fondu(): Promise<void>;
  ouvrirSonges(songe: SongeId | null): void; // panneau des Songes ; `songe` : la pierre touchée, d'où l'on peut partir
  ouvrirCiel(): void;                  // carte du ciel (Constellation), depuis la Lunette des songes
  apparition(): void;
  ouvrirEchoppe(): void;               // boutique de Noisette (achat, troc, vitrine)
  ouvrirMaison(): void;                // plans de ta maison (agrandir, murs, sols, confort)
  ouvrirPecheur(eau?: 'etang' | 'glace' | 'mer'): void; // carnet de pêche d'une eau (Papy : aussi le matériel)
  bandeau(texte: string | null): void; // petite ligne d'état en haut de l'écran (la marée…)
  ouvrirPanneau(p: string): void;      // un panneau du menu (« quetes »…)
  ouvrirRunier(): void;                // Barnabé, le marchand de runes : acheter, revendre, fondre
  ouvrirMoulin(): void;                // Moulin des automates : stock, machines, améliorations
  quandDialoguesFinis(f: () => void): void; // `f` une fois tous les dialogues en attente lus
  finale(chiffres: [string, string][], surFin: () => void): void; // écran de fin de l'histoire principale
  menu(): void;                        // Start (manette) ou ☰ (tactile) : le menu des panneaux
  /** Port-Fanal (v1.6) : Ateliers, une machine ou une trémie (cases du quartier), la Boutique, le Bazar. */
  ouvrirVille(p: 'ateliers' | 'machine' | 'tremie' | 'boutique' | 'bazar', o?: { x: number; y: number } | { onglet: 'reserve' | 'etals' | 'gazette' | 'ameliorer'; etal?: number }): void;
  traversee(lignes: readonly string[], duree: number, retour?: boolean): Promise<void>; // la traversée du Lumen (écran noir, quelques lignes ; vers la droite à l'aller, vers la gauche au retour)
}

export const ctx = {
  jeu: null as unknown as Jeu,
  ui: null as unknown as Interface,
  songeUi: null as unknown as SongeUI,
  nuitUi: null as unknown as NuitUI,
  son: (_cle: string, _volume = 1) => {},
};
