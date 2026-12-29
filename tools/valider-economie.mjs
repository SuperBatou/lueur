// Vérifie que l'économie de Lueur reste cohérente. Lancer : npm run check:eco
// 1. Toutes les références pointent vers quelque chose qui existe.
// 2. Chaque ressource a au moins une source et au moins un usage (sauf tisanes, clés, reliques, collections).
// 3. Simulation de progression : depuis le Bourg, tout le contenu doit être atteignable, sans cercle vicieux.
//    Un gisement ne donne rien tant que l'outil de son palier n'est pas fabricable (ex. pas de fer sans pioche de cuivre).
import { RUNES, BATONS, BATON_DE_BASE, RANG_MAX, idRang, lireTir, runeDe, suiteVersEntreDeux } from '../src/data/runes.ts';
import { AMELIORATIONS_BATON, COUT_PAGE, NIVEAUX_POUR_EVEIL, PAGES_MAX, batonAmeliore } from '../src/data/batons.ts';
import { RARETES, coutFusion, prixRune, produitFusion, rachatRune } from '../src/data/runier.ts';
import { PNJ as PNJ_PAR_ID } from '../src/data/pnj.ts';
import { RESSOURCES, RESSOURCE } from '../src/data/ressources.ts';
import { RECETTES, STATIONS } from '../src/data/recettes.ts';
import { ROYAUMES, GISEMENTS, CREATURES, RELIQUES, GISEMENT, DECORS } from '../src/data/monde.ts';
import { existsSync } from 'node:fs';
import { CHANTIERS } from '../src/data/chantiers.ts';
import { MODELES_JOURNALIERS, QUETES_PRINCIPALES, PALIERS_SERIE } from '../src/data/quetes.ts';
import { OUTIL_DU_METIER, outilDe } from '../src/data/outils.ts';
import { PASSAGES, PASSAGE } from '../src/data/passages.ts';
import { PALIERS_MINES, NB_ETAGES_MINES, palierDeLEtage } from '../src/data/mines.ts';
import { genererCarte } from '../src/monde/carte.ts';
import { MEUBLES, MEUBLE, CHARME_MAX_EXEMPLAIRES } from '../src/data/meubles.ts';
import { PNJS, PNJ, QUETES_SECONDAIRES, QUETE_SECONDAIRE, EPINGLES_MAX } from '../src/data/pnj.ts';
import { EQUIPEMENTS, SAVOIR, SAVOIRS, OMBRES, OMBRE, SONGES, plancheOmbre } from '../src/data/songes.ts';
import { ANNEAUX, ETOILES, ETOILE, FIGURES, LIENS, NB_ETOILES_LIBRES, PETITES_FIGURES, POUVOIRS, VOIES, VOISINS, coutEtoile, rangMax } from '../src/data/constellation.ts';
import { readFileSync } from 'node:fs';
import { ACHATS, TROCS, VITRINE } from '../src/data/echoppe.ts';
import { AMELIORATIONS, EAUX, LIGNE_PAR_CANNE, POISSONS_ETANG } from '../src/data/peche.ts';
import { ETOILE_FILANTE, PIERRE_ETOILE } from '../src/data/astral.ts';
import { AUTOMATES, COUT_AMELIORATION } from '../src/data/automates.ts';
import { BRASERO } from '../src/data/givre.ts';
import { NIVEAUX_MAISON, MURS, SOLS, VUES_HABITANTS } from '../src/data/maison.ts';
import { HEROS } from '../src/data/heros.ts';
import { PIECES, RECETTES_USINE, FILONS_USINE } from '../src/data/usine.ts';
import { BAZAR, KIT_ATELIERS } from '../src/data/ville.ts';
import { MEUBLES_RESERVE, TAILLES_RESERVE, CLIENTS, REACTIONS, formeDe, lotDe, vendable } from '../src/data/boutique.ts';
import { casesForme } from '../src/jeu/boutique.ts';
import { valeurDe } from '../src/data/valeurs.ts';
import { CONTRATS, DEFIS_SEMAINE, DEFIS_PAR_SEMAINE, NB_PALIERS_SUCCES, RANGS_GLOIRE, RECOMPENSE_DEFI, RECOMPENSE_SEMAINE, SERIES, cibleContrat, recompenseContrat, recompensePalier } from '../src/data/succes.ts';
import { Jeu } from '../src/jeu/jeu.ts';
import { executer, planRecette } from '../src/jeu/fabrication.ts';
import { etatInitial } from '../src/jeu/etat.ts';
import { SAUT, arriveeBreche, echosDescente } from '../src/data/abysse.ts';
import { TALENTS, seuilPalier } from '../src/data/talents.ts';

import { BANNIERES, BANQUET, BOUGIES, DECORS_UTILES, LETTRES, OBJETS_DU_JOUR, OFFRANDES_AUTEL, REPAS } from '../src/data/decors.ts';
import { SECRETS, PRIX_FINAL, HABITS_BONHOMME } from '../src/data/secrets.ts';
import { trouverMontage } from '../src/jeu/secrets.ts';
import { cachettes, murCreux } from '../src/monde/cachettes.ts';
import { genererGaleries } from '../src/monde/plan-galeries.ts';

const erreurs = [];
const avertissements = [];
const err = (m) => erreurs.push(m);
const warn = (m) => avertissements.push(m);
const existe = (id, ou) => { if (!RESSOURCE[id]) err(`${ou} : ressource inconnue « ${id} »`); };

// ── 1. Références ──
const ids = new Set();
for (const r of RESSOURCES) {
  if (ids.has(r.id)) err(`ressource en double : ${r.id}`);
  ids.add(r.id);
  if (r.icone < 0 || r.icone >= 16 * 27) err(`${r.id} : icône ${r.icone} hors de la planche`);
  if (r.retro && !r.retro.every((n) => Number.isInteger(n) && n >= 0 && n < 32)) err(`${r.id} : icône rétro ${r.retro} hors de la planche`);
}
for (const rc of RECETTES) {
  existe(rc.produit, `recette ${rc.id}`);
  for (const e of Object.keys(rc.entrees)) existe(e, `recette ${rc.id}`);
  if (!STATIONS[rc.station]) err(`recette ${rc.id} : station inconnue ${rc.station}`);
  if (rc.entrees[rc.produit]) err(`recette ${rc.id} : le produit est aussi une entrée`);
}
for (const g of GISEMENTS) {
  for (const b of g.butin) existe(b.ressource, `gisement ${g.id}`);
  for (const b of g.rares ?? []) existe(b.ressource, `gisement ${g.id}`);
}
for (const c of CREATURES) existe(c.essence, `créature ${c.id}`);
for (const rel of RELIQUES) {
  existe(rel.id, 'relique');
  if (!GISEMENT[rel.source]) err(`relique ${rel.id} : gisement inconnu ${rel.source}`);
  else if (GISEMENT[rel.source].royaume !== rel.royaume) err(`relique ${rel.id} : son gisement n'est pas dans son royaume`);
}
for (const ch of CHANTIERS) for (const et of ch.etapes) for (const id of Object.keys(et.cout)) existe(id, `chantier ${ch.id}`);
for (const m of MODELES_JOURNALIERS) {
  if (m.type === 'recolter') existe(m.ressource, 'quête journalière');
  if (m.type === 'fabriquer' && !RECETTES.find((r) => r.id === m.recette)) err(`quête journalière : recette inconnue ${m.recette}`);
}
for (const q of QUETES_PRINCIPALES) {
  for (const id of Object.keys(q.recompense)) existe(id, `quête ${q.id}`);
  if (q.condition.type === 'posseder') for (const id of Object.keys(q.condition.objets)) existe(id, `quête ${q.id}`);
  if (q.condition.type === 'passage' && !PASSAGE[q.condition.passage]) err(`quête ${q.id} : passage inconnu ${q.condition.passage}`);
  if (q.condition.type === 'meuble' && q.condition.meuble && !MEUBLE[q.condition.meuble]) err(`quête ${q.id} : meuble inconnu ${q.condition.meuble}`);
  if (q.condition.type === 'secondaire' && !QUETE_SECONDAIRE[q.condition.quete]) err(`quête ${q.id} : quête d'habitant inconnue ${q.condition.quete}`);
  if (q.condition.type === 'victoire' && !SONGES.some((s) => s.id === q.condition.songe)) err(`quête ${q.id} : songe inconnu ${q.condition.songe}`);
}
for (const p of PALIERS_SERIE) for (const id of Object.keys(p.recompense)) existe(id, 'palier de série');
for (const roy of ROYAUMES) if (!RESSOURCE[roy.essence]) err(`royaume ${roy.id} : essence inconnue`);

// Graphismes : un royaume jouable n'utilise que des planches présentes dans public/assets.
// Les planches « s4m_x » viennent de public/assets/s4m/x.png, les autres de public/assets/sprout/.
const planche = (cle) => cle.startsWith('s4m_') ? existsSync(`public/assets/s4m/${cle.slice(4)}.png`)
  : cle.startsWith('solaria_') ? existsSync(`public/assets/solaria/${cle.slice(8)}.png`)
  : cle.startsWith('toundra_') ? existsSync(`public/assets/toundra/${cle.slice(8)}.png`)
  : cle.startsWith('ocean_') ? existsSync(`public/assets/ocean/${cle.slice(6)}.png`)
  : cle.startsWith('etendu_') ? existsSync(`public/assets/etendu/${cle.slice(7)}.png`)
  : cle.startsWith('astral_') ? existsSync(`public/assets/astral/${cle.slice(7)}.png`)
  : cle.startsWith('has_') ? existsSync(`public/assets/has/${cle.slice(4)}.png`) || existsSync(`public/assets/has/elementaire_${cle.slice(4)}.png`)
  : cle.startsWith('ville_') ? existsSync(`public/assets/ville/${cle.slice(6)}.png`)
  : existsSync(`public/assets/sprout/${cle}.png`);
for (const c of CHANTIERS) if (!c.forme && c.sprite.px && !planche(c.sprite.cle)) err(`chantier ${c.id} : planche absente « ${c.sprite.cle} »`);
for (const n of NIVEAUX_MAISON) if (!planche(n.vue.cle)) err(`maison ${n.nom} : planche absente « ${n.vue.cle} »`);
for (const h of HEROS) if (!existsSync(`public/${h.portrait}`) || (h.id !== 'lapin' && !existsSync(`public/assets/heros/${h.id}.png`))) err(`héros ${h.id} : planche absente`);
// Échoppe, maison, pêche : références.
for (const a of ACHATS) existe(a.ressource, 'Échoppe (achat)');
for (const x of TROCS) for (const id of [...Object.keys(x.donne), ...Object.keys(x.recoit)]) existe(id, `troc ${x.id}`);
for (const v of VITRINE) {
  if (v.type === 'meuble') { existe(v.id, 'vitrine'); if (!MEUBLE[v.id]) err(`vitrine : ${v.id} n'est pas un meuble`); }
  else if (![...MURS, ...SOLS].some((d) => d.id === v.id)) err(`vitrine : décoration inconnue ${v.id}`);
}
for (const e of Object.values(EAUX)) {
  for (const f of e.poissons) { existe(f.id, e.nom); if (f.min >= f.max) err(`${e.nom} : ${f.id} bande de profondeur vide`); }
  for (const r of e.recompenses) { if (r.especes > e.poissons.length) err(`${e.nom} : récompense à ${r.especes} espèces, il n’y en a que ${e.poissons.length}`); for (const id of Object.keys(r.objets)) existe(id, e.pecheur.nom); }
}
for (const id of [...Object.keys(BRASERO.cout), ...Object.keys(BRASERO.gain), ...Object.keys(BRASERO.tous)]) existe(id, 'braseros');
for (const a of AUTOMATES) {
  for (const id of [...Object.keys(a.produit ?? {}), ...Object.keys(a.transforme?.entree ?? {}), ...Object.keys(a.transforme?.sortie ?? {})]) existe(id, `automate ${a.id}`);
  if (a.etape > CHANTIERS.find((c) => c.id === 'moulin').etapes.length) err(`automate ${a.id} : étape du moulin inexistante`);
}
for (const c of COUT_AMELIORATION) for (const id of Object.keys(c)) existe(id, 'amélioration des automates');
for (const id of [...Object.keys(PIERRE_ETOILE.cout), ...Object.keys(PIERRE_ETOILE.gain), ...Object.keys(PIERRE_ETOILE.tous), ...Object.keys(ETOILE_FILANTE.butin), ...ETOILE_FILANTE.rares.map((r) => r.ressource)]) existe(id, 'Plaine Astrale');
for (const r of RESSOURCES) if (r.ocean && (r.ocean[0] < 0 || r.ocean[0] > 4 || r.ocean[1] < 0 || r.ocean[1] > 9)) err(`${r.id} : icône de l’Ocean Pack hors planche`);
for (const a of AMELIORATIONS) for (const c of a.couts) for (const id of Object.keys(c)) existe(id, `amélioration ${a.id}`);
for (const n of NIVEAUX_MAISON) for (const id of Object.keys(n.cout)) existe(id, `maison ${n.nom}`);
const jouables = new Set(ROYAUMES.filter((r) => r.jouable).map((r) => r.id));
for (const g of GISEMENTS) if (jouables.has(g.royaume)) {
  for (const s of [g.sprite, g.epuise].filter(Boolean)) if (!planche(s.cle)) err(`gisement ${g.id} : planche absente « ${s.cle} »`);
}
for (const d of DECORS) if (!planche(d.sprite.cle)) err(`décor ${d.royaume} : planche absente « ${d.sprite.cle} »`);
for (const c of CREATURES) if (jouables.has(c.royaume) && !planche(c.visuel.cle)) err(`créature ${c.id} : planche absente « ${c.visuel.cle} »`);
for (const c of CHANTIERS) for (const d of c.decors ?? []) if (!planche(d.sprite.cle)) err(`chantier ${c.id} : planche de décor absente « ${d.sprite.cle} »`);
for (const r of ROYAUMES) if (r.jouable && !planche(r.sol)) err(`royaume ${r.id} : sol absent « ${r.sol} »`);

// Habitants : un habitant actif a son sprite, sa maisonnette et de quoi parler ; un habitant prévu dit où trouver le sien.
const idsPnj = new Set();
for (const p of PNJS) {
  if (idsPnj.has(p.id)) err(`habitant en double : ${p.id}`);
  idsPnj.add(p.id);
  if (!ROYAUMES.find((r) => r.id === p.royaume)) err(`habitant ${p.id} : royaume inconnu ${p.royaume}`);
  if (p.actif) {
    if (!p.visuel || !(p.visuel.chemin ? existsSync(`public/assets/${p.visuel.chemin}`) : planche(p.visuel.cle))) err(`habitant ${p.id} : planche absente`);
    else if (p.visuel.repos.some((f) => f < 0 || f >= (p.visuel.feuille[0] / p.visuel.l) * (p.visuel.feuille[1] / p.visuel.h))) err(`habitant ${p.id} : image d'attente hors de la planche`);
    if (p.maison === undefined || p.maison < 0 || p.maison >= VUES_HABITANTS.length) err(`habitant ${p.id} : maisonnette 0 à ${VUES_HABITANTS.length - 1} attendue`);
    if (!p.desc || !p.bavardages.length) err(`habitant ${p.id} : description ou bavardages manquants`);
    if (!jouables.has(p.royaume)) err(`habitant ${p.id} : actif dans un royaume pas encore jouable`);
  } else if (!p.source) err(`habitant prévu ${p.id} : indique où trouver son sprite (source)`);
}
if (!existsSync('public/assets/sprout/maisonnettes.png')) err('planche des maisonnettes absente');
// Chaque habitant actif doit trouver la place de sa maisonnette, sur n'importe quelle île.
for (const roy of new Set(PNJS.filter((p) => p.actif).map((p) => p.royaume))) {
  const attendus = PNJS.filter((p) => p.actif && p.royaume === roy).length;
  let ratees = 0, dist = 0;
  for (let s = 1; s <= 25; s++) {
    const c = genererCarte(roy, s * 104729 + 7);
    if (c.maisons.length < attendus) ratees++;
    for (const m of c.maisons) dist = Math.max(dist, Math.hypot(m.tx - c.l / 2, m.ty - c.h / 2));
  }
  if (ratees) err(`maisonnettes (${roy}) : pas de place sur ${ratees} île(s) sur 25`);
  if (dist > 30) warn(`maisonnettes (${roy}) : une maisonnette à ${dist.toFixed(0)} cases du centre`);
}
// Le quai du Lumen (Bourg, v1.6) : de la cale du Port jusqu'à la mer, sans passer sur une maison, la place ni l'étang.
for (const etendu of [false, true]) {
  let sec = 0, gene = 0, coupe = 0;
  for (let s = 1; s <= 25; s++) {
    const c = genererCarte('bourg', s * 104729 + 7, etendu);
    const q = c.quaiLumen;
    const terre = (x, y) => c.terre[y * c.l + x] === 1;
    if (!q || terre(q.x0, q.mer) || terre(q.x1, q.mer)) { sec++; continue; }
    if (q.by > c.h || q.y1 < q.mer) coupe++;
    const dans = (x, y) =>
      c.maisons.some((m) => x >= m.x0 && x < m.x0 + m.l && y >= m.y0 && y < m.y0 + m.h)
      || (c.place && x >= c.place.x0 && x <= c.place.x1 && y >= c.place.y0 && y <= c.place.y1)
      || (c.etang && ((x - c.etang.cx) / (c.etang.rx + 1)) ** 2 + ((y - c.etang.cy) / (c.etang.ry + 1)) ** 2 <= 1)
      || (c.maisonJoueur && Math.abs(x - c.maisonJoueur.tx) <= 2 && y >= c.maisonJoueur.ty - 4 && y <= c.maisonJoueur.ty);
    let touche = false;
    for (let y = q.y0; y < q.mer && !touche; y++) touche = dans(q.x0, y) || dans(q.x1, y);
    if (touche) gene++;
  }
  const ile = etendu ? 'Bourg étendu' : 'Bourg';
  if (sec) err(`quai du Lumen (${ile}) : la jetée n'atteint pas la mer sur ${sec} île(s) sur 25`);
  if (gene) err(`quai du Lumen (${ile}) : le chemin traverse une maison, la place ou l'étang sur ${gene} île(s) sur 25`);
  if (coupe) err(`quai du Lumen (${ile}) : le bateau dépasse le bas de la carte (ou la jetée n'a pas de planches) sur ${coupe} île(s) sur 25`);
}
if (EPINGLES_MAX < 1) err('EPINGLES_MAX doit valoir au moins 1');
// Quêtes secondaires : références, chaînes sans boucle, objectifs atteignables en théorie.
const charmeMax = MEUBLES.reduce((s, m) => s + (m.charme ?? 0) * CHARME_MAX_EXEMPLAIRES, 0);
for (const q of QUETES_SECONDAIRES) {
  const ou = `quête secondaire ${q.id}`;
  if (!PNJ[q.pnj]) { err(`${ou} : habitant inconnu ${q.pnj}`); continue; }
  if (!PNJ[q.pnj].actif) err(`${ou} : son habitant n'est pas encore actif`);
  if (q.apres && !QUETE_SECONDAIRE[q.apres]) err(`${ou} : quête précédente inconnue ${q.apres}`);
  if (q.apres && QUETE_SECONDAIRE[q.apres]?.pnj !== q.pnj) err(`${ou} : la quête précédente doit venir du même habitant`);
  for (const id of Object.keys(q.recompense)) existe(id, ou);
  const o = q.objectif;
  if (o.type === 'livrer') for (const id of Object.keys(o.objets)) existe(id, ou);
  if (o.type === 'recolter') existe(o.ressource, ou);
  if (o.type === 'fabriquer' && !RECETTES.find((r) => r.id === o.recette)) err(`${ou} : recette inconnue ${o.recette}`);
  if (o.type === 'meuble' && o.meuble && !MEUBLE[o.meuble]) err(`${ou} : meuble inconnu ${o.meuble}`);
  if (o.type === 'apaiser' && o.creature && !CREATURES.find((c) => c.id === o.creature)) err(`${ou} : créature inconnue ${o.creature}`);
  if (o.type === 'charme' && o.n > charmeMax) err(`${ou} : Charme ${o.n} impossible (maximum ${charmeMax})`);
  if (o.type === 'relique' && o.n > RELIQUES.length) err(`${ou} : seulement ${RELIQUES.length} reliques`);
  if (o.type === 'codex' && o.n > RESSOURCES.filter((r) => r.categorie !== 'relique').length) err(`${ou} : le Codex n'a pas ${o.n} matières`);
  if (!q.demande || !q.rappel || !q.merci) err(`${ou} : texte manquant`);
  const vu = new Set([q.id]);
  for (let x = q; x?.apres; x = QUETE_SECONDAIRE[x.apres]) { if (vu.has(x.apres)) { err(`${ou} : chaîne de quêtes en boucle`); break; } vu.add(x.apres); }
}

// Outils : chaque palier demandé existe, et chaque outil est bien rangé dans la catégorie « outil ».
for (const r of RESSOURCES) {
  if ((r.categorie === 'outil') !== !!r.outil) err(`${r.id} : un outil doit avoir la catégorie « outil » et un champ « outil »`);
}
for (const g of GISEMENTS) {
  if (!g.outil) continue;
  const type = OUTIL_DU_METIER[g.metier];
  if (!type) err(`gisement ${g.id} : le métier ${g.metier} n'a pas d'outil, « outil: ${g.outil} » n'a pas de sens`);
  else if (!outilDe(type, g.outil)) err(`gisement ${g.id} : aucun outil « ${type} » de palier ${g.outil}`);
}

// Meubles : chaque meuble est une ressource « meuble » qui pointe vers sa case de la planche, et inversement.
for (const m of MEUBLES) {
  const r = RESSOURCE[m.id];
  if (!r) { err(`meuble ${m.id} : aucune ressource de ce nom`); continue; }
  if (r.categorie !== 'meuble') err(`meuble ${m.id} : la ressource doit avoir la catégorie « meuble »`);
  if (r.meuble !== m.cadre) err(`meuble ${m.id} : case ${r.meuble} dans ressources.ts, ${m.cadre} dans meubles.ts`);
  if (m.usage?.type === 'production') existe(m.usage.ressource, `meuble ${m.id}`);
  if (!(m.pieds.l >= 1 && m.pieds.h >= 1)) err(`meuble ${m.id} : emprise invalide`);
}
// Les décors qui servent (src/data/decors.ts) : chaque tableau correspond aux meubles de ce genre, et ce qu'ils donnent existe.
const duGenre = (g) => MEUBLES.filter((m) => m.usage?.type === 'objet' && m.usage.genre === g).map((m) => m.id).sort().join();
for (const [genre, table] of [['jour', OBJETS_DU_JOUR], ['banniere', BANNIERES]]) if (duGenre(genre) !== Object.keys(table).sort().join()) err(`décors : les meubles « ${genre} » ne correspondent pas à leur tableau`);
for (const id of Object.keys(BANQUET.minutes)) if (!duGenre('table').split(',').includes(id)) err(`banquet : ${id} n'est pas une table`);
for (const [id, o] of Object.entries(OBJETS_DU_JOUR)) for (const [r] of o.dons) existe(r, `décor ${id}`);
for (const [id, d] of Object.entries(DECORS_UTILES)) {
  if (d.dons) existe(d.dons[0], `décor ${id}`);
  if (!DECORS.some((x) => x.fonction === id)) err(`décor utile « ${id} » : posé dans aucun royaume`);
}
for (const id of [...Object.keys(REPAS), BOUGIES.don[0], ...Object.values(OFFRANDES_AUTEL).flatMap((o) => Object.keys(o.cout))]) existe(id, 'décors');
for (const l of LETTRES) {
  if (l.de !== 'mira' && !PNJ[l.de]?.actif) err(`lettre de ${l.de} : habitant inconnu ou absent`);
  for (const [r] of l.don) existe(r, `lettre de ${l.de}`);
}
for (const r of RESSOURCES) if (r.categorie === 'meuble' && !MEUBLE[r.id]) err(`${r.id} : ressource « meuble » sans entrée dans meubles.ts`);
for (const f of ['public/assets/secrets/meubles.png', 'public/assets/secrets/icones.png', 'public/assets/secrets/decor.png', 'public/assets/sprout/meubles.png', 'public/assets/icones/meubles.png', 'public/assets/songes/sol.png']) if (!existsSync(f)) err(`planche absente : ${f}`);

// Songes : équipements, grimoires, savoirs, Constellation et Ombres.
for (const [id, e] of Object.entries(EQUIPEMENTS)) {
  existe(id, 'équipement des Songes');
  if (RESSOURCE[id] && RESSOURCE[id].categorie !== 'arcane') err(`${id} : un équipement des Songes doit avoir la catégorie « arcane »`);
  if (e.rune && !runeDe(e.rune)) err(`${id} : rune inconnue ${e.rune}`);
}
const objetsDuCiel = new Set(ANNEAUX.map((a) => a.objet).filter(Boolean));
for (const r of RESSOURCES) if (r.categorie === 'arcane' && !EQUIPEMENTS[r.id] && !objetsDuCiel.has(r.id)) err(`${r.id} : objet « arcane » qui ne s'équipe nulle part et n'ouvre aucun anneau du ciel`);
for (const rc of RECETTES) if (rc.savoir && !SAVOIR[rc.savoir]) err(`recette ${rc.id} : savoir inconnu ${rc.savoir}`);
for (const o of OMBRES) {
  if (o.planche && (!OMBRE[o.planche] || OMBRE[o.planche].planche)) err(`Ombre ${o.id} : reprend une planche inconnue « ${o.planche} »`);
  if (!existsSync(`public/assets/songes/${plancheOmbre(o)}.png`)) err(`Ombre ${o.id} : planche absente`);
  for (const m of o.motifs ?? []) if (m.type === 'invocation' && (!OMBRE[m.ombre] || OMBRE[m.ombre].boss)) err(`boss ${o.id} : invoque une Ombre inconnue ${m.ombre}`);
  if (o.motifs && !o.boss) err(`Ombre ${o.id} : seuls les boss ont des motifs`);
}
// Les songes : pierre, salle, vagues, boss, et la chaîne des pierres (chaque boss donne le savoir de la pierre suivante).
const cadresDonjon = existsSync('public/assets/songes/donjon.json') ? JSON.parse(readFileSync('public/assets/songes/donjon.json', 'utf-8')).frames : {};
if (!Object.keys(cadresDonjon).length) err('atlas des Songes absent : public/assets/songes/donjon.json');
// Les salles (src/monde/salles.ts, qui dépend de Phaser : lu comme texte) : une recette par salle, et les images de l'atlas qu'elle pose.
const texteSalles = readFileSync('src/monde/salles.ts', 'utf-8');
const blocRecettes = texteSalles.slice(texteSalles.indexOf('const RECETTES'));
const SALLES = new Set([...blocRecettes.slice(0, blocRecettes.indexOf('\n};')).matchAll(/^  ([a-z_]+): \{/gm)].map((m) => m[1]));
if (!SALLES.size) err('salles des Songes : aucune recette trouvée dans src/monde/salles.ts');
const cadresPoses = new Set([...texteSalles.matchAll(/'((?:floor|wall)_[a-z_0-9]+)'/g)].map((m) => m[1]));
for (const f of cadresPoses) if (!cadresDonjon[f]) err(`atlas des Songes : image « ${f} » posée par les salles mais absente`);
SONGES.forEach((s, i) => {
  const m = MEUBLE[s.pierre];
  if (!m || m.usage?.type !== 'songes' || m.usage.songe !== s.id) err(`songe ${s.id} : la pierre ${s.pierre} doit être un meuble qui ouvre ce songe`);
  if (MEUBLES.filter((x) => x.usage?.type === 'songes' && x.usage.songe === s.id).length !== 1) err(`songe ${s.id} : il faut exactement une pierre`);
  for (const v of s.vagues) for (const id of v.ombres) if (!OMBRE[id] || OMBRE[id].boss || OMBRE[id].majeure) err(`songe ${s.id}, vague ${v.de}s : Ombre ordinaire inconnue ${id}`);
  for (let k = 1; k < s.vagues.length; k++) if (s.vagues[k].de !== s.vagues[k - 1].a) err(`songe ${s.id} : trou ou chevauchement entre les vagues ${k - 1} et ${k}`);
  for (const mj of s.majeures) if (!OMBRE[mj.id]?.majeure) err(`songe ${s.id} : Ombre majeure ${mj.id} inconnue ou pas « majeure »`);
  if (!OMBRE[s.boss]?.boss) err(`songe ${s.id} : boss inconnu ${s.boss}`);
  if (s.majeures.some((mj) => mj.t >= s.tempsBoss)) warn(`songe ${s.id} : une Ombre majeure arrive après le boss`);
  for (const id of Object.keys(s.recompense)) existe(id, `songe ${s.id} (récompense du boss)`);
  if (!SALLES.has(s.theme.salle)) err(`songe ${s.id} : salle « ${s.theme.salle} » sans recette dans src/monde/salles.ts`);
  if (s.difficulte !== i + 1) warn(`songe ${s.id} : difficulté ${s.difficulte} hors de l'ordre de la liste`);
  if (!SAVOIRS.some((sv) => sv.condition.type === 'boss' && sv.condition.songe === s.id)) err(`songe ${s.id} : aucun savoir pour la victoire sur son boss`);
  const rc = RECETTES.find((r) => r.produit === s.pierre);
  if (!rc) err(`songe ${s.id} : la pierre ${s.pierre} ne se fabrique nulle part`);
  else if (i > 0) {
    const sv = SAVOIR[rc.savoir];
    if (!sv || sv.condition.type !== 'boss' || sv.condition.songe !== SONGES[i - 1].id) err(`songe ${s.id} : sa pierre doit s'apprendre en battant le boss du songe précédent (${SONGES[i - 1].id})`);
  }
});

// La Constellation : un seul ciel d'un seul tenant, des effets connus, une clé par figure, des anneaux qui s'ouvrent.
const EFFETS_CONNUS = new Set(['pv', 'pvPct', 'regen', 'protection', 'vitesse', 'esquive', 'degats', 'recharge', 'critique', 'zone', 'perce', 'projectiles', 'epines',
  'aimant', 'xp', 'poussiere', 'chance', 'soin', 'choix', 'relances', 'emplacements', 'passifsMax', 'niveauDepart', 'elements', 'egide', 'secondeChance', 'moisson', 'mana', 'rythme', 'pouvoirs']);
const idsEtoiles = new Set();
for (const e of ETOILES) {
  if (idsEtoiles.has(e.id)) err(`étoile en double : ${e.id}`);
  idsEtoiles.add(e.id);
  for (const k of Object.keys(e.effet)) if (!EFFETS_CONNUS.has(k)) err(`étoile ${e.id} : effet inconnu « ${k} »`);
  for (const k of Object.keys(e.effet.pouvoirs ?? {})) if (!POUVOIRS[k]) err(`étoile ${e.id} : pouvoir inconnu « ${k} »`);
  if (e.type !== 'origine' && !Object.keys(e.effet).length) err(`étoile ${e.id} : aucun effet`);
  if (e.type !== 'origine' && !(VOISINS[e.id] ?? []).length) err(`étoile ${e.id} : isolée`);
}
for (const [a, b] of LIENS) if (!ETOILE[a] || !ETOILE[b]) err(`lien ${a}–${b} : étoile inconnue`);
{
  const vu = new Set(['origine']);
  const file = ['origine'];
  while (file.length) for (const v of VOISINS[file.shift()] ?? []) if (!vu.has(v)) { vu.add(v); file.push(v); }
  const seules = ETOILES.filter((e) => !vu.has(e.id));
  if (seules.length) err(`Constellation : ${seules.length} étoile(s) qu'on ne peut pas atteindre depuis le Bourg (${seules.slice(0, 4).map((e) => e.id).join(', ')}…)`);
  // Chaque anneau doit s'atteindre en passant seulement par les anneaux déjà ouverts.
  for (let a = 0; a < ANNEAUX.length; a++) {
    const ok = new Set(['origine']);
    const f2 = ['origine'];
    while (f2.length) for (const v of VOISINS[f2.shift()] ?? []) if (!ok.has(v) && ETOILE[v].anneau <= a) { ok.add(v); f2.push(v); }
    const manquent = ETOILES.filter((e) => e.anneau <= a && !ok.has(e.id));
    if (manquent.length) err(`Constellation : ${manquent.length} étoile(s) du ${ANNEAUX[a].nom} ne s'atteignent qu'en passant plus loin`);
  }
}
const talentsSonge = readFileSync('src/monde/talents-songe.ts', 'utf8') + readFileSync('src/monde/Songe.ts', 'utf8') + readFileSync('src/jeu/jeu.ts', 'utf8');
for (const k of Object.keys(POUVOIRS)) {
  if (!talentsSonge.includes(`'${k}'`) && !talentsSonge.includes(`pouvoirs.${k}`) && !talentsSonge.includes(`(p.${k} ??`)) err(`pouvoir ${k} : aucune étoile ne le ferait marcher (absent du jeu)`);
  if (!ETOILES.some((e) => e.effet.pouvoirs?.[k])) err(`pouvoir ${k} : aucune étoile ne le donne`);
}
for (const f of FIGURES) if (VOIES.filter((v) => v.figure === f.id).length !== 2) err(`figure ${f.id} : il lui faut deux Voies`);
for (const v of VOIES) if (ETOILES.some((e) => e.voie === v.id && (VOISINS[e.id] ?? []).some((x) => ETOILE[x].voie && ETOILE[x].voie !== v.id))) err(`voie ${v.id} : reliée à une autre Voie`);
for (const f of [...FIGURES, ...PETITES_FIGURES, ...VOIES]) {
  const cles = ETOILES.filter((e) => e.figure === f.id && e.type === 'cle');
  if (cles.length !== 1) err(`figure ${f.id} : ${cles.length} étoile(s)-clé au lieu d'une`);
  const noms = ETOILES.filter((e) => e.figure === f.id && e.type === 'notable').map((e) => e.nom);
  if (new Set(noms).size !== noms.length) warn(`figure ${f.id} : deux notables portent le même nom`);
}
for (let i = 0; i < ETOILES.length; i++) for (let j = i + 1; j < ETOILES.length; j++) {
  const a = ETOILES[i], b = ETOILES[j];
  if (Math.hypot(a.x - b.x, a.y - b.y) < 30) err(`Constellation : ${a.id} et ${b.id} se touchent presque`);
}
for (const a of ANNEAUX) if (a.objet) { existe(a.objet, 'anneau du ciel'); if (!RECETTES.some((rc) => rc.produit === a.objet)) err(`${a.objet} : ouvre un anneau du ciel mais ne se fabrique pas`); }
if (!MEUBLES.some((m) => m.usage?.type === 'ciel')) err('aucun meuble n’ouvre la carte du ciel');
const prixCiel = ETOILES.filter((e) => !e.voie).reduce((n, e) => { n[0] += coutEtoile(e).poussiere_songe ?? 0; for (let r = 2; r <= rangMax(e); r++) n[1] += coutEtoile(e, r).poussiere_songe ?? 0; return n; }, [0, 0]);
const sansSavoir = SAVOIRS.filter((s) => !RECETTES.some((rc) => rc.savoir === s.id));
const infoSavoirs = sansSavoir.length ? `Savoirs de pur récit (aucune recette) : ${sansSavoir.map((s) => s.id).join(', ')}` : '';

// Passages : références, coffre, contenu, et place réelle de chaque clairière sur des îles de graines variées.
const metierDeOutil = (type) => Object.keys(OUTIL_DU_METIER).find((m) => OUTIL_DU_METIER[m] === type);
for (const p of PASSAGES) {
  if (!ROYAUMES.some((r) => r.id === p.royaume)) err(`passage ${p.id} : royaume inconnu ${p.royaume}`);
  if ('outil' in p.requis) { if (!outilDe(p.requis.outil, p.requis.palier)) err(`passage ${p.id} : aucun outil « ${p.requis.outil} » de palier ${p.requis.palier}`); }
  else existe(p.requis.objet, `passage ${p.id}`);
  for (const id of Object.keys(p.coffre.objets)) existe(id, `coffre ${p.id}`);
  if (!planche(p.coffre.sprite)) err(`passage ${p.id} : planche de coffre absente « ${p.coffre.sprite} »`);
  for (const id of p.contenu ?? []) {
    const g = GISEMENT[id];
    if (!g) err(`passage ${p.id} : gisement inconnu ${id}`);
    else if (g.royaume !== p.royaume) err(`passage ${p.id} : le gisement ${id} vient d'un autre royaume`);
  }
  if (p.forme === 'obscurite' && !(p.etageMin > 0)) err(`passage ${p.id} : une obscurité demande « etageMin » ≥ 1`);
  if (p.forme === 'clairiere' && jouables.has(p.royaume)) {
    let ratees = 0, incompletes = 0;
    for (let s = 1; s <= 25; s++) {
      const c = genererCarte(p.royaume, s * 104729 + 7).clairieres.find((x) => x.passage.id === p.id);
      if (!c) ratees++;
      else if (c.objets.length < (p.contenu ?? []).length) incompletes++;
    }
    if (ratees) err(`passage ${p.id} : pas de place pour la clairière sur ${ratees} île(s) sur 25`);
    if (incompletes > 8) warn(`passage ${p.id} : contenu incomplet sur ${incompletes} île(s) sur 25`);
  }
}

// Les secrets (v1.7) : récompenses, montages réalisables au même endroit et sans ambiguïté, cachettes présentes sur toutes les îles.
{
  const vus = new Set(), recompenses = new Set([PRIX_FINAL.objet]), montages = new Set();
  for (const s of SECRETS) {
    const ou = `secret ${s.id}`;
    if (vus.has(s.id)) err(`${ou} : en double`);
    vus.add(s.id);
    existe(s.recompense, ou);
    if (recompenses.has(s.recompense)) err(`${ou} : récompense ${s.recompense} déjà donnée par un autre secret`);
    recompenses.add(s.recompense);
    if (!s.enigme || !s.indice || !s.recit || !s.effet) err(`${ou} : texte manquant`);
    if (!s.montage) continue;
    if (s.montage.length < 2 || new Set(s.montage).size !== s.montage.length) err(`${ou} : un montage demande au moins deux meubles différents`);
    for (const id of s.montage) if (!MEUBLE[id]) err(`${ou} : meuble inconnu ${id}`);
    const lieux = new Set(s.montage.map((id) => MEUBLE[id]?.ou).filter(Boolean));
    if (lieux.size > 1) err(`${ou} : ses meubles ne peuvent pas être posés au même endroit`);
    const cle = [...s.montage].sort().join('+');
    if (montages.has(cle)) err(`${ou} : même montage qu'un autre secret`);
    montages.add(cle);
    let tx = 0;
    const poses = s.montage.map((id) => { const m = { id, tx, ty: 0 }; tx += MEUBLE[id].pieds.l; return m; });
    if (!trouverMontage(s.montage, poses)) err(`${ou} : montage non reconnu quand les meubles sont côte à côte`);
    if (trouverMontage(s.montage, poses.map((m, k) => ({ ...m, tx: k * 6 })))) err(`${ou} : montage reconnu alors que les meubles sont loin`);
  }
  for (const r of RESSOURCES) if (!!r.secret !== recompenses.has(r.id)) err(`${r.id} : « secret: true » va avec une récompense de secret, et inversement`);
  for (const x of HABITS_BONHOMME) existe(x.ressource, 'bonhomme sans visage');
  const attendues = { cerisiers: ['ronde'], brumes: ['veilleuses'], givre: ['bonhomme'], rivage: ['bouteille', 'croix'], astral: ['etoile'], ville: ['porte'] };
  for (const etendu of [false, true]) {
    let murs = 0;
    for (let n = 1; n <= 25; n++) if (!murCreux(genererGaleries('mines', n * 104729 + 7, 0, { riche: n % 6 === 0, etendu }), n * 104729 + 7)) murs++;
    if (murs) err(`secret mur_creux : pas de place sur ${murs} mine(s) sur 25`);
    for (const [roy, cles] of Object.entries(attendues)) for (const cle of cles) {
      let ratees = 0;
      for (let n = 1; n <= 25; n++) { const g = n * 104729 + 7; if (!cachettes(genererCarte(roy, g, etendu), roy, g)[cle]) ratees++; }
      if (ratees) err(`secrets (${roy}${etendu ? ' étendu' : ''}) : pas de place pour « ${cle} » sur ${ratees} île(s) sur 25`);
    }
  }
}

// ── 2. Sources et usages ──
const sources = new Map();
const usages = new Map();
const ajoute = (m, id, quoi) => { if (!m.has(id)) m.set(id, []); m.get(id).push(quoi); };
for (const g of GISEMENTS) {
  for (const b of g.butin) ajoute(sources, b.ressource, `gisement ${g.id}`);
  for (const b of g.rares ?? []) ajoute(sources, b.ressource, `gisement ${g.id} (rare)`);
}
for (const c of CREATURES) ajoute(sources, c.essence, `créature ${c.id}`);
for (const rel of RELIQUES) ajoute(sources, rel.id, `relique dans ${rel.source}`);
for (const rc of RECETTES) {
  ajoute(sources, rc.produit, `recette ${rc.id}`);
  for (const e of Object.keys(rc.entrees)) ajoute(usages, e, `recette ${rc.id}`);
}
ajoute(sources, 'eclat', 'quêtes');
for (const s of SECRETS) { ajoute(sources, s.recompense, `secret ${s.id}`); if (s.effets || RESSOURCE[s.recompense]?.categorie === 'collection') ajoute(usages, s.recompense, s.effet); }
ajoute(sources, PRIX_FINAL.objet, 'tous les secrets');
for (const x of HABITS_BONHOMME) ajoute(usages, x.ressource, 'bonhomme sans visage');
for (const v of VITRINE) if (v.type === 'meuble') ajoute(sources, v.id, 'vitrine de l’Échoppe');
for (const x of TROCS) {
  for (const id of Object.keys(x.recoit)) ajoute(sources, id, `troc ${x.id}`);
  for (const id of Object.keys(x.donne)) ajoute(usages, id, `troc ${x.id}`);
}
for (const e of Object.values(EAUX)) {
  for (const f of e.poissons) { ajoute(sources, f.id, `pêche (${e.nom})`); if (f.valeur) ajoute(usages, f.id, 'rachat à l’Échoppe'); }
  for (const r of e.recompenses) for (const id of Object.keys(r.objets)) ajoute(sources, id, e.pecheur.nom);
}
// La canne règle la profondeur de la ligne : chaque palier sert.
for (const r of RESSOURCES) if (r.outil && r.outil.type === OUTIL_DU_METIER.peche) ajoute(usages, r.id, 'pêche (profondeur de la ligne)');
for (const id of Object.keys(BRASERO.cout)) ajoute(usages, id, 'braseros de la Toundra');
for (const id of [...Object.keys(BRASERO.gain), ...Object.keys(BRASERO.tous)]) ajoute(sources, id, 'braseros de la Toundra');
for (const id of Object.keys(PIERRE_ETOILE.cout)) ajoute(usages, id, 'pierres-étoiles de la Plaine');
for (const id of [...Object.keys(PIERRE_ETOILE.gain), ...Object.keys(PIERRE_ETOILE.tous), ...Object.keys(ETOILE_FILANTE.butin), ...ETOILE_FILANTE.rares.map((r) => r.ressource)]) ajoute(sources, id, 'Plaine Astrale');
for (const a of AMELIORATIONS) for (const c of a.couts) for (const id of Object.keys(c)) ajoute(usages, id, `matériel de pêche (${a.id})`);
for (const n of NIVEAUX_MAISON) for (const id of Object.keys(n.cout)) ajoute(usages, id, `maison (${n.nom})`);
for (const ch of CHANTIERS) for (const et of ch.etapes) for (const id of Object.keys(et.cout)) ajoute(usages, id, `chantier ${ch.id}`);
for (const roy of ROYAUMES) if (roy.ouverture?.type === 'objet') ajoute(usages, roy.ouverture.objet, `portail ${roy.id}`);
for (const g of GISEMENTS) {
  const outil = g.outil && OUTIL_DU_METIER[g.metier] ? outilDe(OUTIL_DU_METIER[g.metier], g.outil) : null;
  if (outil) ajoute(usages, outil.id, `gisement ${g.id}`);
}
for (const m of MEUBLES) {
  ajoute(usages, m.id, 'posé dans le Bourg');
  if (m.usage?.type === 'production') ajoute(sources, m.usage.ressource, `meuble ${m.id}`);
}
for (const id of Object.keys(EQUIPEMENTS)) ajoute(usages, id, 'équipé dans les Songes');
for (const r of RUNES) ajoute(usages, r.id, 'bâton runique');
// Barnabé (v1.2) : il vend ses raretés (et les runes connues), rachète tout, fond trois runes en une du rang au-dessus.
if (!PNJ_PAR_ID.barnabe?.actif) err('Barnabé, le marchand de runes, doit être un habitant actif');
for (const id of RARETES) {
  if (!runeDe(id)) err(`rareté de Barnabé inconnue : ${id}`);
  ajoute(sources, id, 'Barnabé (raretés)');
  for (const x of Object.keys(prixRune(id))) { existe(x, `prix de ${id}`); ajoute(usages, x, 'Barnabé (achat de runes)'); }
}
for (const r of RUNES) {
  if (r.exclusive && !RARETES.includes(r.id)) err(`rune exclusive ${r.id} : ni recette ni Barnabé`);
  if (!r.exclusive && !RECETTES.some((x) => x.produit === r.id)) err(`rune ${r.id} : aucune recette de gravure`);
  for (let k = 1; k <= RANG_MAX; k++) {
    const id = idRang(r.id, k);
    existe(id, 'rune de rang');
    for (const x of Object.keys(rachatRune(id))) ajoute(sources, x, 'Barnabé (rachat de runes)');
    if (k > 1) { ajoute(sources, id, 'Barnabé (fusion)'); ajoute(usages, id, 'bâton runique'); }
    const cout = coutFusion(id);
    if (k < RANG_MAX && !cout) err(`${id} : pas de coût de fusion`);
    if (cout) { ajoute(usages, id, 'Barnabé (fusion)'); for (const x of Object.keys(cout)) ajoute(usages, x, 'Barnabé (fusion)'); if (produitFusion(id) !== idRang(r.id, k + 1)) err(`${id} : la fusion ne donne pas le rang suivant`); }
  }
}
for (const id of Object.keys(BATONS)) if (!EQUIPEMENTS[id]) err(`bâton runique ${id} : pas d’équipement « baton » dans songes.ts`);
// Améliorations des bâtons et pages des grimoires (v1.8).
for (const a of AMELIORATIONS_BATON) for (let n = 0; n < a.max; n++) for (const [x, q] of Object.entries(a.cout(n))) {
  existe(x, `amélioration ${a.id}`); ajoute(usages, x, 'amélioration des bâtons');
  if (!(q > 0)) err(`amélioration ${a.id} ${n + 1} : prix invalide pour ${x}`);
}
if (AMELIORATIONS_BATON.filter((a) => a.id !== 'eveil').reduce((t, a) => t + a.max, 0) < NIVEAUX_POUR_EVEIL) err('Éveil du bâton inatteignable');
if (COUT_PAGE.length !== PAGES_MAX - 1) err('pages des grimoires : un prix par page en plus');
for (const c of COUT_PAGE) for (const x of Object.keys(c)) existe(x, 'page de grimoire');
if (batonAmeliore(BATON_DE_BASE, { case: 2, mana: 1 }, 1).emplacements !== BATON_DE_BASE.emplacements + 3) err('les cases gravées et les pages doivent s’ajouter au bâton');
// Grammaire du bâton (v1.8) : un déclencheur entre deux sorts, et la reprise des suites d'avant.
{
  const R = { E: 'rune_etincelle', O: 'rune_onde', D: 'rune_dard', T: 'rune_testament', I: 'rune_declencheur', '2': 'rune_double', P: 'rune_puissance', S: 'rune_source', C: 'rune_choeur', _: null };
  const court = Object.fromEntries(Object.entries(R).map(([k, v]) => [v, k]));
  const suite = (t) => [...t].map((c) => R[c]);
  const ecrire = (n) => (n.groupe ? `[${n.groupe.map(ecrire).join('')}]` : court[n.sort.id]) + (n.charge ? `>${ecrire(n.charge.noeud)}` : '');
  const tirs = (t) => { const l = []; let i = 0; for (let k = 0; k < 9; k++) { const r = lireTir(suite(t), i, 1); l.push(r.noeuds.map(ecrire).join('')); i = r.index; if (r.boucle) break; } return l.join(' '); };
  for (const [t, attendu] of [['ETO', 'E>O'], ['ETOID', 'E>O>D'], ['DETO', 'D E>O'], ['E_STPO', 'E>O'], ['2EDTO', '[E>OD>O]'], ['ET', 'E'], ['TEO', 'E O'], ['CEDO', '[EDO]'], ['CEIDO', '[E>DO]']]) {
    if (tirs(t) !== attendu) err(`lecture du bâton « ${t} » : ${tirs(t)} au lieu de ${attendu}`);
  }
  for (const [t, attendu] of [['TEO', 'ETO'], ['T_EO', 'E_TO'], ['PTESO', 'PETSO'], ['T2EDO', '2EDTO'], ['TEIDO', 'ETDIO'], ['EO', 'EO'], ['ET', 'ET']]) {
    const x = suiteVersEntreDeux(suite(t)).map((id) => court[id]).join('');
    if (x !== attendu) err(`vieille suite « ${t} » : ${x} au lieu de ${attendu}`);
  }
}
// Les Songes donnent poussière (Ombres), larmes (Ombres majeures) et cristal (Grand Cauchemar).
for (const r of RESSOURCES) if (r.categorie === 'songe') ajoute(sources, r.id, 'les Songes');
ajoute(usages, 'poussiere_songe', 'Constellation');
ajoute(usages, 'larme_ombre', 'Constellation (notables)');
ajoute(usages, 'cristal_reve', 'Constellation (étoiles-clés)');
for (const a of ANNEAUX) if (a.objet) ajoute(usages, a.objet, `Lunette des songes (${a.nom})`);
for (const q of QUETES_SECONDAIRES) {
  for (const id of Object.keys(q.recompense)) ajoute(sources, id, `quête secondaire ${q.id}`);
  if (q.objectif.type === 'livrer') for (const id of Object.keys(q.objectif.objets)) ajoute(usages, id, `quête secondaire ${q.id}`);
}
for (const p of PASSAGES) {
  if ('objet' in p.requis) ajoute(usages, p.requis.objet, `passage ${p.id}`);
  else ajoute(usages, outilDe(p.requis.outil, p.requis.palier)?.id, `passage ${p.id}`);
  for (const id of Object.keys(p.coffre.objets)) ajoute(sources, id, `coffre ${p.id}`);
}

// Les portes des Mines : l'objet ou l'outil qui ouvre chaque palier sert à quelque chose.
for (const [k, p] of PALIERS_MINES.entries()) {
  if (!p.requis) continue;
  if ('objet' in p.requis) { existe(p.requis.objet, `palier ${k} des Mines`); ajoute(usages, p.requis.objet, `porte du palier ${k} des Mines`); }
  else if (!outilDe(p.requis.outil, p.requis.palier)) err(`palier ${k} des Mines : aucun outil « ${p.requis.outil} » de palier ${p.requis.palier}`);
  else ajoute(usages, outilDe(p.requis.outil, p.requis.palier).id, `porte du palier ${k} des Mines`);
}
// Des mines neuves à chaque descente : chacune doit pouvoir se tracer (le générateur refuse un plan d'où l'on ne revient pas).
for (const etendu of [false, true]) for (let k = 0; k < PALIERS_MINES.length; k++) {
  let ratees = 0, maigres = 0;
  for (let n = 1; n <= 40; n++) {
    try {
      const plan = genererGaleries('mines', n * 15485863 + k, k, { etendu });
      const ids = new Set(plan.objets.map((o) => o.gisement.id));
      if (!plan.tresors.length || plan.objets.length < 45 || ids.size < 4) maigres++;
    } catch { ratees++; }
  }
  if (ratees) err(`palier ${k} des Mines${etendu ? ' (étendu)' : ''} : ${ratees} mine(s) impraticable(s) sur 40`);
  if (maigres) err(`palier ${k} des Mines${etendu ? ' (étendu)' : ''} : ${maigres} mine(s) trop pauvre(s) sur 40`);
}
// Chaque palier a de quoi miner, et chaque filon des Mines a une tranche d'étages valable.
for (const g of GISEMENTS.filter((x) => x.royaume === 'mines')) {
  const min = g.etageMin ?? 0, max = g.etageMax ?? NB_ETAGES_MINES - 1;
  if (min > max || max >= NB_ETAGES_MINES) err(`gisement ${g.id} : étages ${min} à ${max} hors des ${NB_ETAGES_MINES} étages des Mines`);
}
for (let k = 0; k < PALIERS_MINES.length; k++) {
  const types = GISEMENTS.filter((g) => g.royaume === 'mines' && palierDeLEtage(g.etageMin ?? 0) <= k && palierDeLEtage(g.etageMax ?? NB_ETAGES_MINES - 1) >= k);
  if (types.length < 3) err(`palier ${k} des Mines : seulement ${types.length} sortes de filons`);
}

// Port-Fanal (v1.6) : les pièces des Ateliers se posent, les machines transforment, les foreuses tirent les filons ;
// le Bazar vend contre des sous ; les sous viennent de la Boutique et du courrier, et paient chantiers, réserve et Bazar.
for (const pc of PIECES) { existe(pc.objet, `pièce ${pc.type}`); ajoute(usages, pc.objet, 'posé aux Ateliers de Port-Fanal'); }
for (const id of Object.keys(KIT_ATELIERS)) { existe(id, 'kit des Ateliers'); ajoute(sources, id, 'kit de Margot'); }
for (const rc of RECETTES_USINE) {
  for (const id of Object.keys(rc.entrees)) { existe(id, `recette ${rc.id}`); ajoute(usages, id, `Ateliers (${rc.id})`); }
  for (const id of Object.keys(rc.sortie)) { existe(id, `recette ${rc.id}`); ajoute(sources, id, `Ateliers (${rc.id})`); }
}
for (const f of FILONS_USINE) { existe(f.ressource, 'filon des Ateliers'); ajoute(sources, f.ressource, `foreuse (filon ${f.nom})`); }
for (const a of BAZAR) { existe(a.id, 'Bazar'); ajoute(sources, a.id, 'Bazar du Marché couvert'); if (a.prix < 1) err(`Bazar ${a.id} : prix ${a.prix}`); }
ajoute(sources, 'sou', 'Boutique (ventes) et courrier de Cocotte');
ajoute(usages, 'sou', 'Bazar, réserve et meubles de réserve de la Boutique');
// La Boutique : tout ce qui se vend tient dans la plus petite réserve, a un prix et un lot ; les réglages se tiennent.
const petite = TAILLES_RESERVE[0];
for (const r of RESSOURCES) {
  if (!vendable(r.id)) continue;
  const forme = formeDe(r.id);
  const tient = [0, 1, 2, 3].some((rot) => casesForme(forme, rot).every(([x, y]) => x < petite.l && y < petite.h));
  if (!tient) err(`${r.id} : sa forme « ${forme} » ne tient pas dans la réserve de départ`);
  if (!(lotDe(r.id) >= 1)) err(`${r.id} : lot de Boutique ${lotDe(r.id)}`);
  if (!(valeurDe(r.id) >= 1)) warn(`${r.id} : vendable mais sans valeur (vendu 1 sou)`);
}
for (const m of MEUBLES_RESERVE) if (!casesForme(m.forme, 0).every(([x, y]) => x < petite.l && y < petite.h)) err(`meuble de réserve ${m.type} : trop grand`);
for (let k = 1; k < TAILLES_RESERVE.length; k++) {
  const a = TAILLES_RESERVE[k - 1], b = TAILLES_RESERVE[k];
  if (b.l * b.h <= a.l * a.h || b.prix <= a.prix) err(`réserve : la taille ${k} doit être plus grande et plus chère que la précédente`);
}
if (CLIENTS.some((c) => c.poids <= 0 || c.tolerance <= 0)) err('Boutique : un client a un poids ou une tolérance nuls');
if (REACTIONS.some((r, k) => k && r.jusqua <= REACTIONS[k - 1].jusqua)) err('Boutique : les réactions doivent aller du moins cher au plus cher');

// Succès et défis (v1.7) : compteurs connus, paliers croissants et atteignables, récompenses et rangs valables.
const compteurs = new Jeu(etatInitial()).succes;
const idsSucces = new Set();
for (const s of SERIES) {
  if (idsSucces.has(s.id)) err(`succès en double : ${s.id}`);
  idsSucces.add(s.id);
  if (Number.isNaN(compteurs.mesurer(s.compteur))) err(`succès ${s.id} : compteur inconnu « ${s.compteur} »`);
  if (s.paliers.some((p, k) => p <= (s.paliers[k - 1] ?? 0))) err(`succès ${s.id} : les paliers doivent grandir`);
  for (let k = 1; k <= s.paliers.length; k++) {
    const r = recompensePalier(s, k);
    for (const [id, n] of Object.entries(r.objets)) { existe(id, `succès ${s.id}`); if (!(n > 0)) err(`succès ${s.id} : récompense ${id} vide`); }
    if (!(r.gloire > 0)) err(`succès ${s.id} : palier ${k} sans Gloire`);
  }
}
const plafonds = {
  especes: new Set(Object.values(EAUX).flatMap((e) => e.poissons.map((p) => p.id))).size, reliques: RELIQUES.length, constellation: NB_ETOILES_LIBRES, recettes: RECETTES.length,
  runes: RUNES.length, rencontres: PNJS.filter((p) => p.actif).length, talents: TALENTS.reduce((n, t) => n + t.rangs, 0), secondaires: QUETES_SECONDAIRES.length, codex: RESSOURCES.length,
  etapes: CHANTIERS.filter((c) => c.royaume !== 'ville').reduce((n, c) => n + c.etapes.length, 0), etapes_ville: CHANTIERS.filter((c) => c.royaume === 'ville').reduce((n, c) => n + c.etapes.length, 0),
  contributions: CHANTIERS.reduce((n, c) => n + c.etapes.reduce((m, e) => m + Object.values(e.cout).reduce((a, b) => a + b, 0), 0), 0), niveaux: 300, harmonie: 100 * ROYAUMES.length, veilles: 50,
};
for (const s of SERIES) {
  const max = plafonds[s.compteur === 'ex_poissons' ? 'especes' : s.compteur === 'ex_reliques' ? 'reliques' : s.compteur];
  if (max !== undefined && s.paliers.at(-1) > max) err(`succès ${s.id} : le dernier palier (${s.paliers.at(-1)}) dépasse ce que le jeu permet (${max})`);
}
for (const d of [...DEFIS_SEMAINE, ...CONTRATS]) if (Number.isNaN(compteurs.mesurer(d.compteur))) err(`défi ${d.id} : compteur inconnu « ${d.compteur} »`);
for (const r of [RECOMPENSE_DEFI, RECOMPENSE_SEMAINE, ...CONTRATS.flatMap((c) => [0, 4, 9].map((k) => recompenseContrat(c, k)))]) for (const id of Object.keys(r.objets)) existe(id, 'défi');
for (const c of CONTRATS) for (let k = 1; k < 30; k++) if (cibleContrat(c, k) <= cibleContrat(c, k - 1)) err(`défi sans fin ${c.id} : le rang ${k} doit être plus grand que le précédent`);
if (DEFIS_SEMAINE.filter((d) => !d.si).length < DEFIS_PAR_SEMAINE) err('défis de la semaine : pas assez de défis pour une partie neuve');
const gloireTotale = SERIES.reduce((n, s) => n + s.paliers.reduce((m, _, k) => m + recompensePalier(s, k + 1).gloire, 0), 0);
for (const [k, r] of RANGS_GLOIRE.entries()) {
  if (k && r.seuil <= RANGS_GLOIRE[k - 1].seuil) err(`rang de Gloire ${r.nom} : seuil trop bas`);
  if (r.trophee) { existe(r.trophee, `rang ${r.nom}`); ajoute(sources, r.trophee, `rang de Gloire ${r.nom}`); }
}
if (RANGS_GLOIRE.at(-1).seuil > gloireTotale) err(`dernier rang de Gloire hors d'atteinte sans les défis (${gloireTotale} points de succès)`);
const eclatsSucces = SERIES.reduce((n, s) => n + s.paliers.reduce((m, _, k) => m + (recompensePalier(s, k + 1).objets.eclat ?? 0), 0), 0);

const SANS_USAGE_OK = new Set(['tisane', 'relique', 'collection']);
for (const r of RESSOURCES) {
  if (!sources.has(r.id)) err(`${r.id} (${r.nom}) : aucune source`);
  if (!usages.has(r.id) && !SANS_USAGE_OK.has(r.categorie)) err(`${r.id} (${r.nom}) : aucun usage`);
  if (r.royaume && r.palier === 1 && r.categorie !== 'collection') {
    const local = GISEMENTS.some((g) => g.royaume === r.royaume && [...g.butin, ...(g.rares ?? [])].some((b) => b.ressource === r.id));
    if (!local) warn(`${r.id} : marqué « ${r.royaume} » mais aucun gisement de ce royaume ne le donne`);
  }
}

// ── 3. Simulation de progression ──
const dispo = new Set(['eclat']);
const stations = new Set();
const royaumes = new Set(['bourg']);
const etapes = new Set();
const passages = new Set();
const secondaires = new Set();
const ordre = [];
let change = true;
const especesAtteintes = {};
const okCondition = (c) => !c
  || (c.type === 'chantier' && etapes.has(`${c.chantier}:${c.etape}`))
  || (c.type === 'objet' && dispo.has(c.objet))
  || (c.type === 'royaume' && royaumes.has(c.royaume))
  || (c.type === 'principale' && QUETES_PRINCIPALES.some((q) => q.id === c.quete))
  || (c.type === 'victoire' && pierreDuSonge(c.songe));
// Un songe se joue dès que sa pierre se fabrique (le Jardin : la Pierre des songes).
const pierreDuSonge = (songe) => MEUBLES.some((m) => m.usage?.type === 'songes' && (!songe || m.usage.songe === songe) && dispo.has(m.id));
const palierDispo = (metier) => {
  const type = OUTIL_DU_METIER[metier];
  if (!type) return Infinity; // pas d'outil pour ce métier : tout se récolte à mains nues
  let p = 0;
  for (const r of RESSOURCES) if (r.outil?.type === type && dispo.has(r.id)) p = Math.max(p, r.outil.palier);
  return p;
};
// Gisements des étages encore dans le noir : rien tant que le passage « obscurité » n'est pas ouvert.
// Dans les Mines, il faut aussi pouvoir franchir chaque porte jusqu'au palier du filon.
const porteOk = (r) => !r || ('objet' in r ? dispo.has(r.objet) : palierDispo(metierDeOutil(r.outil)) >= r.palier);
const dansLeNoir = (g) => PASSAGES.some((p) => p.forme === 'obscurite' && p.royaume === g.royaume && (g.etageMin ?? 0) >= p.etageMin && !passages.has(p.id))
  || (g.royaume === 'mines' && PALIERS_MINES.slice(1, palierDeLEtage(g.etageMin ?? 0) + 1).some((p) => !porteOk(p.requis)));
while (change) {
  change = false;
  const gagne = (id) => {
    if (dispo.has(id)) return;
    dispo.add(id); change = true;
    if (RESSOURCE[id]?.categorie === 'outil') ordre.push(RESSOURCE[id].nom);
  };
  for (const g of GISEMENTS) {
    // Les gisements des royaumes étendus n'existent qu'une fois la Lueur rallumée (Grand Phare, étape 3).
    if (g.etendu && !etapes.has('phare:3')) continue;
    if (royaumes.has(g.royaume) && (g.outil ?? 0) <= palierDispo(g.metier) && !dansLeNoir(g)) for (const b of [...g.butin, ...(g.rares ?? [])]) gagne(b.ressource);
  }
  for (const p of PASSAGES) {
    if (passages.has(p.id) || !royaumes.has(p.royaume)) continue;
    const ok = 'objet' in p.requis ? dispo.has(p.requis.objet) : palierDispo(metierDeOutil(p.requis.outil)) >= p.requis.palier;
    if (!ok) continue;
    passages.add(p.id); ordre.push(`lieu ${p.nom}`); change = true;
    for (const id of Object.keys(p.coffre.objets)) gagne(id);
  }
  for (const c of CREATURES) if (royaumes.has(c.royaume) && (!c.etendu || etapes.has('phare:3'))) gagne(c.essence);
  for (const rel of RELIQUES) if (royaumes.has(rel.royaume)) gagne(rel.id);
  // Une recette à savoir s'apprend dans les Songes : il faut d'abord une Pierre des songes.
  for (const rc of RECETTES) if (stations.has(rc.station) && (!rc.savoir || dispo.has('pierre_songes')) && Object.keys(rc.entrees).every((e) => dispo.has(e))) gagne(rc.produit);
  if (dispo.has('pierre_songes')) {
    for (const r of RESSOURCES) if (r.categorie === 'songe') gagne(r.id);
    for (const id of RARETES) if (Object.keys(prixRune(id)).every((x) => dispo.has(x))) gagne(id);
    for (const r of RUNES) for (let k = 1; k < RANG_MAX; k++) { const id = idRang(r.id, k), c = coutFusion(id); if (c && dispo.has(id) && Object.keys(c).every((x) => dispo.has(x))) gagne(produitFusion(id)); }
  }
  for (const m of MEUBLES) if (m.usage?.type === 'production' && dispo.has(m.id)) gagne(m.usage.ressource);
  for (const r of RANGS_GLOIRE) if (r.trophee) gagne(r.trophee);
  // Échoppe : la vitrine (étape 3) vend les meubles du catalogue ; les trocs (étape 2) échangent des matières connues.
  if (etapes.has('echoppe:3')) for (const v of VITRINE) if (v.type === 'meuble') gagne(v.id);
  if (etapes.has('echoppe:2')) for (const x of TROCS) if (Object.keys(x.donne).every((id) => dispo.has(id))) for (const id of Object.keys(x.recoit)) gagne(id);
  // La pêche : une canne, et l'eau ouverte (étang curé, Toundra, Rivage). La profondeur dépend de la canne,
  // de la ligne (améliorée chez Papy, donc à l'étang) et du ponton de l'étang.
  if (palierDispo('peche') >= 1) {
    let ligne = 0;
    const al = AMELIORATIONS.find((a) => a.id === 'ligne');
    if (etapes.has('etang:1')) while (al.couts[ligne] && Object.keys(al.couts[ligne]).every((id) => dispo.has(id))) ligne++;
    const prof = LIGNE_PAR_CANNE[Math.min(LIGNE_PAR_CANNE.length - 1, palierDispo('peche'))] + ligne * 10 + (etapes.has('etang:2') ? 10 : 0);
    for (const e of Object.values(EAUX)) {
      if (e.id === 'etang' ? !etapes.has('etang:1') : !royaumes.has(e.royaume)) continue;
      const peches = e.poissons.filter((f) => f.min <= prof);
      especesAtteintes[e.id] = peches.length;
      for (const f of peches) gagne(f.id);
      for (const r of e.recompenses) if (peches.length >= r.especes) for (const id of Object.keys(r.objets)) gagne(id);
    }
  }
  // Les braseros de la Toundra : du charbon et du pin suffisent.
  if (royaumes.has('givre') && Object.keys(BRASERO.cout).every((id) => dispo.has(id))) {
    for (const id of [...Object.keys(BRASERO.gain), ...Object.keys(BRASERO.tous)]) gagne(id);
  }
  // Les secrets : un montage demande ses meubles, une cachette son royaume (et ce qu'on y donne).
  for (const s of SECRETS) {
    if (dispo.has(s.recompense) || !royaumes.has(s.royaume)) continue;
    const ok = s.montage ? s.montage.every((id) => dispo.has(id))
      : s.id === 'bonhomme' ? HABITS_BONHOMME.every((x) => dispo.has(x.ressource))
      : s.id === 'pantoufles' ? pierreDuSonge()
      : s.id === 'bredouille' ? palierDispo('peche') >= 1
      : true;
    if (ok) gagne(s.recompense);
  }
  if (SECRETS.every((s) => dispo.has(s.recompense))) gagne(PRIX_FINAL.objet);
  // La Plaine Astrale : les étoiles filantes tombent dès qu'on y est ; les pierres-étoiles demandent quartz et spores.
  if (royaumes.has('astral')) {
    for (const id of [...Object.keys(ETOILE_FILANTE.butin), ...ETOILE_FILANTE.rares.map((r) => r.ressource)]) gagne(id);
    if (Object.keys(PIERRE_ETOILE.cout).every((id) => dispo.has(id))) for (const id of [...Object.keys(PIERRE_ETOILE.gain), ...Object.keys(PIERRE_ETOILE.tous)]) gagne(id);
  }
  // Quêtes secondaires : l'habitant est là, la quête d'avant est rendue, et ce qu'elle demande s'obtient déjà.
  for (const q of QUETES_SECONDAIRES) {
    if (secondaires.has(q.id) || !PNJ[q.pnj]?.actif || !royaumes.has(PNJ[q.pnj].royaume)) continue;
    if (!okCondition(PNJ[q.pnj].arrivee) || !okCondition(q.prerequis) || (q.apres && !secondaires.has(q.apres))) continue;
    const o = q.objectif;
    const faisable = o.type === 'livrer' ? Object.keys(o.objets).every((id) => dispo.has(id))
      : o.type === 'recolter' ? dispo.has(o.ressource)
      : o.type === 'fabriquer' ? dispo.has(RECETTES.find((r) => r.id === o.recette)?.produit)
      : o.type === 'meuble' ? (o.meuble ? dispo.has(o.meuble) : MEUBLES.some((m) => dispo.has(m.id)))
      : o.type === 'apaiser' ? CREATURES.some((c) => royaumes.has(c.royaume) && (!o.creature || c.id === o.creature))
      : o.type === 'songe' ? dispo.has('pierre_songes')
      : o.type === 'victoire' ? pierreDuSonge(o.songe)
      : o.type === 'pierres' ? royaumes.has('astral') && Object.keys(PIERRE_ETOILE.cout).every((id) => dispo.has(id)) && o.n <= PIERRE_ETOILE.nombre
      : o.type === 'braseros' ? royaumes.has('givre') && Object.keys(BRASERO.cout).every((id) => dispo.has(id)) && o.n <= BRASERO.nombre
      : o.type === 'especes' ? (especesAtteintes[o.eau] ?? 0) >= o.n
      : o.type === 'relique' ? RELIQUES.some((r) => royaumes.has(r.royaume))
      : o.type === 'charme' ? MEUBLES.filter((m) => dispo.has(m.id)).reduce((s, m) => s + (m.charme ?? 0) * CHARME_MAX_EXEMPLAIRES, 0) >= o.n
      : true;
    if (!faisable) continue;
    secondaires.add(q.id); change = true;
    for (const id of Object.keys(q.recompense)) gagne(id);
  }
  for (const roy of ROYAUMES) if (!royaumes.has(roy.id) && roy.ouverture?.type === 'objet' && dispo.has(roy.ouverture.objet)) {
    royaumes.add(roy.id); ordre.push(`royaume ${roy.nom}`); change = true;
  }
  for (const ch of CHANTIERS) {
    if (!okCondition(ch.prerequis)) continue;
    ch.etapes.forEach((et, i) => {
      const cle = `${ch.id}:${i + 1}`;
      if (etapes.has(cle) || (i > 0 && !etapes.has(`${ch.id}:${i}`))) return;
      if (!Object.keys(et.cout).every((id) => dispo.has(id))) return;
      etapes.add(cle); ordre.push(`${ch.nom} ${i + 1}`); change = true;
      for (const s of et.debloque?.stations ?? []) stations.add(s);
      for (const r of et.debloque?.royaumes ?? []) if (!royaumes.has(r)) { royaumes.add(r); ordre.push(`royaume ${r}`); }
    });
  }
}
for (const r of RESSOURCES) if (!dispo.has(r.id)) err(`inatteignable : ${r.id} (${r.nom})`);
for (const n of NIVEAUX_MAISON.slice(1)) {
  if (!okCondition(n.prerequis) || !Object.keys(n.cout).every((id) => dispo.has(id))) err(`maison : niveau « ${n.nom} » jamais constructible`);
}
for (const roy of ROYAUMES) if (!royaumes.has(roy.id)) err(`royaume jamais ouvert : ${roy.nom}`);
for (const ch of CHANTIERS) ch.etapes.forEach((_, i) => { if (!etapes.has(`${ch.id}:${i + 1}`)) err(`étape jamais terminable : ${ch.nom} ${i + 1}`); });
for (const g of GISEMENTS) if ((g.outil ?? 0) > palierDispo(g.metier)) err(`gisement ${g.id} : son outil (palier ${g.outil}) n'est jamais fabricable`);
for (const rc of RECETTES) if (!stations.has(rc.station)) err(`recette ${rc.id} : station ${rc.station} jamais construite`);
for (const p of PASSAGES) if (!passages.has(p.id)) err(`passage jamais ouvrable : ${p.nom}`);
for (const q of QUETES_SECONDAIRES) if (!secondaires.has(q.id)) err(`quête secondaire jamais faisable : ${q.titre}`);

// ── Fabrication en chaîne (src/jeu/fabrication.ts) : ce que le carnet dit de récolter doit suffire, et un plan prêt doit aller au bout ──
{
  const j = new Jeu();
  j.etat.stations = Object.keys(STATIONS);
  j.etat.royaumesOuverts = ROYAUMES.map((r) => r.id);
  for (const m of Object.values(j.etat.metiers)) m.niveau = 99;
  for (const sv of SAVOIRS) j.etat.songes.savoirs[sv.id] = 1;
  for (const r of RECETTES) {
    j.etat.inventaire = {};
    if (j.etatRecette(r).deja) continue; // une clé dont le portail est ouvert
    const vide = planRecette(j, r);
    if (vide.ok) { err(`recette ${r.id} : gratuite`); continue; }
    j.etat.inventaire = { ...vide.manques };
    const plan = planRecette(j, r);
    if (!plan.ok) { err(`recette ${r.id} : les matières annoncées par le carnet ne suffisent pas (${JSON.stringify(plan.manques)})`); continue; }
    const voulu = plan.etapes.reduce((n, e) => n + e.fois, 0);
    if (executer(j, plan) !== voulu || j.a(r.produit) < r.quantite) err(`recette ${r.id} : la fabrication en chaîne ne va pas au bout`);
  }
}

// ── La brèche du Songe sans fond : elle descend toujours, et la puissance ne fait jamais descendre moins loin ──
for (let p = 1; p <= 60; p++) {
  let avant = 0;
  for (let f = 0; f <= 80; f++) {
    const a = arriveeBreche(p, f);
    if (a <= p || a > p + SAUT.max || a < avant) err(`Songe sans fond : la brèche de la profondeur ${p} mène à ${a} avec ${f} de Fureur (avant : ${avant})`);
    if (a > p + 1 && echosDescente(p, a) <= echosDescente(p, p + 1)) err(`Songe sans fond : sauter de ${p} à ${a} ne rapporte pas plus d'Échos`);
    avant = a;
  }
}

// ── Rapport ──
const parCat = {};
for (const r of RESSOURCES) parCat[r.categorie] = (parCat[r.categorie] ?? 0) + 1;
console.log(`Lueur – économie : ${RESSOURCES.length} ressources, ${RECETTES.length} recettes, ${GISEMENTS.length} gisements, ${CHANTIERS.length} chantiers, ${ROYAUMES.length} royaumes`);
console.log('Par catégorie :', Object.entries(parCat).map(([k, v]) => `${k} ${v}`).join(', '));
console.log('Ordre de progression trouvé :', ordre.join(' → '));
console.log(`Habitants : ${PNJS.filter((p) => p.actif).length} dans le jeu, ${PNJS.filter((p) => !p.actif).length} prévus ; ${QUETES_SECONDAIRES.length} quêtes secondaires`);
console.log(`Songes : ${SONGES.length} songes (${SONGES.map((s) => OMBRE[s.boss].nom).join(', ')}), ${OMBRES.filter((o) => !o.boss).length} Ombres`);
console.log(`Succès : ${SERIES.length} séries, ${NB_PALIERS_SUCCES} paliers, ${gloireTotale} points de Gloire et ${eclatsSucces} éclats en tout ; ${DEFIS_SEMAINE.length} défis de la semaine, ${CONTRATS.length} défis sans fin`);
console.log(`Constellation : ${ETOILES.length} étoiles (${ETOILES.filter((e) => e.type === 'notable').length} notables, ${ETOILES.filter((e) => e.type === 'cle').length} clés), ${LIENS.length} liens, ${ANNEAUX.map((a, i) => `${a.nom} ${ETOILES.filter((e) => e.anneau === i).length}`).join(' · ')} ; tout allumer hors Voies = ${prixCiel[0]} poussières, tout renforcer = ${prixCiel[1]} de plus`);
if (infoSavoirs) console.log(infoSavoirs);
for (const a of avertissements) console.log('⚠', a);
// Talents : chaque palier doit pouvoir s'ouvrir avec les seuls points des paliers d'avant.
for (const t of TALENTS) {
  const avant = TALENTS.filter((x) => x.metier === t.metier && x.palier < t.palier).reduce((n, x) => n + x.rangs, 0);
  const seuil = seuilPalier(t.metier, t.palier);
  if (avant < seuil) err(`talent ${t.id} : palier ${t.palier + 1} ouvert à ${seuil} points, mais ${avant} possibles avant lui`);
}

if (erreurs.length) {
  for (const e of erreurs) console.log('✗', e);
  console.log(`\n${erreurs.length} erreur(s).`);
  process.exit(1);
}
console.log('\n✓ Économie cohérente : tout est atteignable et chaque matière sert à quelque chose.');
