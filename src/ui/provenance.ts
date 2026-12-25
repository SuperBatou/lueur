// D'où vient chaque objet et à quoi il sert, pour les fiches du sac et du carnet d'artisan.
import { CHANTIERS } from '../data/chantiers.ts';
import { CREATURES, GISEMENT, GISEMENTS, RELIQUES, ROYAUME, ROYAUMES } from '../data/monde.ts';
import { MEUBLES } from '../data/meubles.ts';
import { PASSAGES } from '../data/passages.ts';
import { RECETTES, STATIONS } from '../data/recettes.ts';
import { RESSOURCE, RESSOURCES } from '../data/ressources.ts';
import { PRIX_FINAL, SECRETS } from '../data/secrets.ts';

/** Calculé une fois depuis les données. */
let index: { sources: Map<string, string[]>; usages: Map<string, string[]>; produits: Map<string, string[]> } | null = null;
export function indexObjets() {
  if (index) return index;
  const sources = new Map<string, string[]>(), usages = new Map<string, string[]>(), produits = new Map<string, string[]>();
  const ajout = (m: Map<string, string[]>, id: string, v: string) => { const l = m.get(id) ?? []; if (!l.includes(v)) l.push(v); m.set(id, l); };
  for (const g of GISEMENTS) {
    for (const b of g.butin) ajout(sources, b.ressource, `${g.nom} · ${ROYAUME[g.royaume].nom}`);
    for (const b of g.rares ?? []) ajout(sources, b.ressource, `${g.nom} (rare) · ${ROYAUME[g.royaume].nom}`);
  }
  for (const c of CREATURES) ajout(sources, c.essence, `Apaiser : ${c.nom} · ${ROYAUME[c.royaume].nom}`);
  for (const r of RELIQUES) ajout(sources, r.id, `Rare : ${GISEMENT[r.source]?.nom ?? r.source} · ${ROYAUME[r.royaume].nom}`);
  for (const r of RECETTES) {
    ajout(sources, r.produit, `Fabriqué : ${STATIONS[r.station].nom}`);
    for (const e of Object.keys(r.entrees)) ajout(produits, e, r.produit);
  }
  for (const m of MEUBLES) if (m.usage?.type === 'production') ajout(sources, m.usage.ressource, `${RESSOURCE[m.id].nom} (à poser dans le Bourg)`);
  for (const p of PASSAGES) {
    for (const id of Object.keys(p.coffre.objets)) ajout(sources, id, `Coffre : ${p.nom}`);
    if ('objet' in p.requis) ajout(usages, p.requis.objet, `Ouvre : ${p.nom}`);
  }
  for (const r of RESSOURCES) if (r.categorie === 'songe') ajout(sources, r.id, 'Les Songes (Pierre des songes)');
  for (const c of CHANTIERS) for (const e of c.etapes) for (const id of Object.keys(e.cout)) ajout(usages, id, `Chantier : ${c.nom}`);
  for (const roy of ROYAUMES) if (roy.ouverture?.type === 'objet') ajout(usages, roy.ouverture.objet, `Ouvre le portail : ${roy.nom}`);
  ajout(usages, 'poussiere_songe', 'La Constellation des Songes');
  for (const s of SECRETS) { ajout(sources, s.recompense, `Secret : ${s.nom}`); ajout(usages, s.recompense, s.effet); }
  ajout(sources, PRIX_FINAL.objet, 'Tous les secrets de l’archipel');
  index = { sources, usages, produits };
  return index;
}
