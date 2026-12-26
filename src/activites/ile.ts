// Une île neuve à chaque sortie, faite par le générateur du jeu, avec de quoi s'y déplacer (murs, chemins vers un but).
import type Phaser from 'phaser';
import type { RoyaumeId } from '../data/types.ts';
import { genererCarte, type Carte } from '../monde/carte.ts';
import { TUILE, ajouterCadre, nomCadre } from '../monde/commun.ts';

export class Ile {
  readonly carte: Carte;
  /** 1 = un gisement barre la case. */
  readonly pris: Uint8Array;
  constructor(private scene: Phaser.Scene, readonly royaume: RoyaumeId, planche: string, etendu: boolean, teinteEau?: number) {
    this.carte = genererCarte(royaume, Math.floor(Math.random() * 1e9), etendu);
    this.pris = new Uint8Array(this.carte.l * this.carte.h);
    const { l, h } = this.carte;
    const eau = scene.add.tileSprite(-480, -480, l * TUILE + 960, h * TUILE + 960, 'eau', 0).setOrigin(0).setDepth(-1000);
    if (teinteEau !== undefined) eau.setTint(teinteEau);
    let f = 0;
    scene.time.addEvent({ delay: 380, loop: true, callback: () => { f = (f + 1) % 4; eau.setFrame(f); } });
    const map = scene.make.tilemap({ tileWidth: TUILE, tileHeight: TUILE, width: l, height: h });
    const sol = map.createBlankLayer('sol', map.addTilesetImage('sol', planche, TUILE, TUILE, 0, 0)!)!.setDepth(-900);
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const t = this.carte.tuiles[y * l + x]; if (t >= 0) sol.putTileAt(t, x, y); }
    for (const d of this.carte.decors) {
      if (!scene.textures.exists(d.decor.sprite.cle)) continue;
      ajouterCadre(scene, d.decor.sprite);
      const y = (d.ty + 1) * TUILE;
      scene.add.image((d.tx + 0.5) * TUILE, y, d.decor.sprite.cle, nomCadre(d.decor.sprite)).setOrigin(0.5, 1).setDepth(y - 6);
    }
  }
  get largeur() { return this.carte.l * TUILE; }
  get hauteur() { return this.carte.h * TUILE; }
  case(x: number, y: number) {
    const tx = Math.floor(x / TUILE), ty = Math.floor(y / TUILE);
    return tx < 0 || ty < 0 || tx >= this.carte.l || ty >= this.carte.h ? -1 : ty * this.carte.l + tx;
  }
  terre(x: number, y: number) { const c = this.case(x, y); return c >= 0 && this.carte.terre[c] === 1; }
  libre(x: number, y: number) { const c = this.case(x, y); return c >= 0 && this.carte.terre[c] === 1 && !this.pris[c]; }

  /** Avance de (dx, dy) en glissant le long de ce qui bloque. */
  glisser(p: { x: number; y: number }, dx: number, dy: number, passe: (x: number, y: number) => boolean = (x, y) => this.libre(x, y)) {
    const r = 4;
    const ok = (x: number, y: number) => passe(x - r, y) && passe(x + r, y) && passe(x - r, y - 4) && passe(x + r, y - 4);
    if (!ok(p.x, p.y)) { p.x += dx; p.y += dy; return; } // coincé (un obstacle vient d'apparaître) : on laisse sortir
    if (ok(p.x + dx, p.y)) p.x += dx;
    if (ok(p.x, p.y + dy)) p.y += dy;
  }

  /** Distance en cases jusqu'à un point, de proche en proche. `eau` : on peut aussi nager. */
  champ(x: number, y: number, eau = false): Int16Array {
    const { l, h, terre } = this.carte;
    const d = new Int16Array(l * h).fill(-1);
    const c0 = this.case(x, y);
    if (c0 < 0) return d;
    const file = [c0];
    d[c0] = 0;
    for (let q = 0; q < file.length; q++) {
      const c = file[q], cx = c % l;
      for (const v of [c - 1, c + 1, c - l, c + l]) {
        if (v < 0 || v >= d.length || d[v] >= 0 || (v === c - 1 && cx === 0) || (v === c + 1 && cx === l - 1)) continue;
        if ((!terre[v] && !eau) || this.pris[v]) continue;
        d[v] = d[c] + 1;
        file.push(v);
      }
    }
    return d;
  }
  /** Le pas à faire pour descendre un champ de distances (vers le centre de la meilleure case voisine). */
  pente(d: Int16Array, x: number, y: number) {
    const l = this.carte.l, c = this.case(x, y);
    if (c < 0) return null;
    let mieux = -1, dist = d[c] < 0 ? 32000 : d[c];
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const v = c + oy * l + ox;
      if (v < 0 || v >= d.length || d[v] < 0 || d[v] >= dist) continue;
      if (ox && oy && (d[c + ox] < 0 || d[c + oy * l] < 0)) continue;
      dist = d[v]; mieux = v;
    }
    if (mieux < 0) return null;
    const dx = (mieux % l + 0.5) * TUILE - x, dy = (Math.floor(mieux / l) + 0.6) * TUILE - y, m = Math.hypot(dx, dy) || 1;
    return { x: dx / m, y: dy / m };
  }
}
