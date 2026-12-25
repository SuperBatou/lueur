// Où se cachent les secrets des royaumes, sans Phaser : tout dépend de la carte et de la graine, donc un secret
// ne bouge pas d'une visite à l'autre (il change de place une seule fois, quand l'île s'agrandit après la fin).
// Les places sont toujours accessibles à pied depuis l'arrivée ; `npm run check:eco` le vérifie sur 25 îles.
import type { RoyaumeId } from '../data/types.ts';
import { aleatoire, hacher } from '../jeu/outils.ts';
import type { Carte } from './carte.ts';
import { trancheDe, type PlanGaleries } from './plan-galeries.ts';

export interface Case { tx: number; ty: number }

/** Les cases où l'on peut marcher depuis l'arrivée, sans passer par les gisements, la glace ni les clairières closes. */
function atteignables(c: Carte): Uint8Array {
  const { l, h, terre } = c;
  const ferme = new Uint8Array(l * h);
  const fermer = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(l - 1, x1); x++) ferme[y * l + x] = 1;
  };
  for (const o of c.objets) fermer(o.tx, o.ty, o.tx, o.ty);
  for (const k of c.clairieres) fermer(k.x0 - 1, k.y0 - 1, k.x0 + k.l, k.y0 + k.h);
  for (const m of c.maisons) fermer(m.x0, m.y0, m.x0 + m.l - 1, m.y0 + m.h);
  for (const b of [...(c.braseros ?? []), ...(c.pierres ?? [])]) fermer(b.tx, b.ty, b.tx, b.ty);
  const vu = new Uint8Array(l * h);
  const file = [c.depart.ty * l + c.depart.tx];
  vu[file[0]] = 1;
  while (file.length) {
    const k = file.pop()!;
    for (const v of [k - 1, k + 1, k - l, k + l]) if (v >= 0 && v < l * h && !vu[v] && terre[v] && !ferme[v]) { vu[v] = 1; file.push(v); }
  }
  return vu;
}

/** Une place dégagée de (2·rx + 1) × (2·ry + 1) cases, entre `min` et `max` cases de l'arrivée. */
function place(c: Carte, cle: string, rx: number, ry: number, min: number, max = Infinity): Case | null {
  const { l, h, glace } = c;
  const ok = atteignables(c);
  const decors = new Set(c.decors.map((d) => d.ty * l + d.tx));
  const libres: Case[] = [], secours: Case[] = [];
  for (let ty = ry + 1; ty < h - ry - 1; ty++) for (let tx = rx + 1; tx < l - rx - 1; tx++) {
    let libre = true, propre = true;
    for (let y = ty - ry; y <= ty + ry && libre; y++) for (let x = tx - rx; x <= tx + rx; x++) {
      const k = y * l + x;
      if (!ok[k] || glace?.[k]) { libre = false; break; }
      if (decors.has(k)) propre = false;
    }
    if (!libre) continue;
    if (c.portails.some((p) => Math.abs(p.tx - tx) <= 3 && Math.abs(p.ty - ty) <= 3)) continue;
    const d = Math.hypot(tx - c.depart.tx, ty - c.depart.ty);
    if (propre && d >= min && d <= max) libres.push({ tx, ty });
    else if (d >= 4) secours.push({ tx, ty });
  }
  const liste = libres.length ? libres : secours;
  return liste.length ? aleatoire(hacher(cle)).choix(liste) : null;
}

export interface Cachettes {
  ronde?: Case;        // Cerisiers : le centre du cercle de champignons
  veilleuses?: Case;   // Brumes : le milieu de la rangée de quatre vasques
  bonhomme?: Case;     // Toundra
  bouteille?: Case;    // Rivage : sur l'estran
  croix?: Case;        // Rivage : sur le sable sec
  etoile?: Case;       // Plaine Astrale : où l'étoile timide attend
  porte?: { x: number; y: number }; // Port-Fanal : le pied de la porte dessinée, en pixels
}

export function cachettes(c: Carte, royaume: RoyaumeId, graine: number): Cachettes {
  const cle = (s: string) => `${graine}:secret:${s}:${c.l}`;
  const p = (s: string, rx: number, ry: number, min: number) => place(c, cle(s), rx, ry, min) ?? undefined;
  switch (royaume) {
    case 'cerisiers': return { ronde: p('ronde', 2, 2, 10) };
    case 'brumes': return { veilleuses: p('veilleuses', 3, 1, 10) };
    case 'givre': return { bonhomme: p('bonhomme', 1, 1, 8) };
    case 'astral': return { etoile: p('etoile', 2, 2, 10) };
    case 'rivage': {
      // La bouteille : une case d'estran qui touche le sable sec où l'on marche.
      const ok = atteignables(c);
      const bords: Case[] = [];
      for (let ty = 1; ty < c.h - 1; ty++) for (let tx = 1; tx < c.l - 1; tx++) {
        const k = ty * c.l + tx;
        if (!c.estran?.[k] || c.objets.some((o) => Math.abs(o.tx - tx) <= 1 && Math.abs(o.ty - ty) <= 1)) continue;
        if ([k - 1, k + 1, k - c.l, k + c.l].some((v) => ok[v])) bords.push({ tx, ty });
      }
      return { bouteille: bords.length ? aleatoire(hacher(cle('bouteille'))).choix(bords) : undefined, croix: p('croix', 1, 1, 8) };
    }
    case 'ville': {
      // Le pan de mur nu, à droite du porche de l'immeuble des Orangers.
      const b = c.ville?.batiments.find((x) => x.nom === 'immeuble_orange');
      return { porte: b && { x: b.cx * 16 + 32, y: b.bas * 16 - 5 } };
    }
    default: return {};
  }
}

/** Premier palier des Mines : une case du mur du fond, au ras du sol, loin des filons et des échelles. Il change de place à chaque descente. */
export function murCreux(plan: PlanGaleries, graine: number): Case | null {
  const { l, roche, echelles, sols, etages } = plan;
  const encombres = [...plan.objets, ...plan.decors, ...plan.trappes, ...plan.eboulis, ...plan.tresors, plan.entree, plan.monteCharge, plan.sortie, ...etages];
  const libres = sols.filter(({ tx, ty }) => {
    if (trancheDe(ty) === 0) return false; // pas à l'entrée : il faut descendre un peu
    for (let x = tx - 1; x <= tx + 1; x++) {
      if (roche[ty * l + x] || roche[(ty - 1) * l + x] || !roche[(ty + 1) * l + x] || echelles.has(ty * l + x)) return false;
    }
    return !encombres.some((o) => Math.abs(o.tx - tx) <= 1 && Math.abs(o.ty - ty) <= 2);
  });
  return libres.length ? aleatoire(hacher(`${graine}:secret:mur:${l}`)).choix(libres) : null;
}
