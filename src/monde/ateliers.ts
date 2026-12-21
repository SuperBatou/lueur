// Les Ateliers de Port-Fanal (v1.6), côté Phaser : la grille du quartier des usines, ses filons, les pièces posées,
// ce qui roule sur les tapis, et le mode construction (poser, tourner, retirer, tracer des tapis au glisser).
// Règles et simulation : src/jeu/usine.ts (sans Phaser). Panneaux : src/ui/ville-ui.ts.
import Phaser from 'phaser';
import { ctx } from '../contexte.ts';
import { entrees } from '../entrees.ts';
import { RESSOURCE } from '../data/ressources.ts';
import { FILONS_USINE, PIECE, PIECES, QUARTIER_USINES, RECETTE_USINE, VITESSE_TAPIS, estMachine, type Dir, type TypePiece } from '../data/usine.ts';
import { USINE_VILLE } from '../data/ville-planche.ts';
import type { PieceUsine } from '../jeu/usine.ts';
import { BULLE, TUILE, type Interactif } from './commun.ts';
import type { Hote } from './royaumes.ts';

const SENS = ['droite', 'bas', 'gauche', 'haut'] as const;
const X0 = QUARTIER_USINES.x * TUILE, Y0 = QUARTIER_USINES.y * TUILE;
/** Le cadre de la planche des usines pour une pièce (les tapis s'animent à part). */
const CADRE: Partial<Record<TypePiece, keyof typeof USINE_VILLE>> = {
  foreuse: 'foreuse', four: 'four_usine', presse: 'presse', trefileuse: 'trefileuse', assembleuse: 'assembleuse', tremie: 'tremie',
};
/** Les outils de la barre de construction, dans l'ordre des touches 1 à 9 (puis « retirer »). */
const OUTILS = PIECES.map((p) => p.objet);
const NOM_FILON = Object.fromEntries(FILONS_USINE.map((f) => [f.ressource, f.nom]));

export interface AteliersVivants {
  /** Les murs des machines (le Monde y ajoute la collision du joueur). */
  corps: Phaser.Physics.Arcade.StaticGroup;
  maj(temps: number): void;
  enConstruction(): boolean;
  construire(outil?: string): void;
  /** E / A en construction : poser (ou tourner la pièce visée). */
  agir(): void;
  /** R / Y en construction : tourner. */
  tourner(): void;
  terminer(): void;
}

/** Cadre 32 × 32 des caisses (elles prennent deux cases de la planche). */
function cadreCaisse(scene: Phaser.Scene, ouverte: boolean) {
  const tex = scene.textures.get('ville_usine');
  const nom = ouverte ? 'caisse_ouverte' : 'caisse';
  if (!tex.has(nom)) {
    const k = USINE_VILLE[nom];
    tex.add(nom, 0, (k % 16) * 16, Math.floor(k / 16) * 32, 32, 32);
  }
  return nom;
}

export function creerAteliers(hote: Hote): AteliersVivants {
  const scene = hote.scene;
  const jeu = ctx.jeu;
  const ville = jeu.ville;
  const { l, h } = QUARTIER_USINES;
  const corps = scene.physics.add.staticGroup();
  const milieu = (x: number, y: number) => ({ x: X0 + x * TUILE + 8, y: Y0 + y * TUILE + 8 });

  // Les filons : quelques cailloux de leur matière sur le sol du quartier.
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const f = ville.filon(x, y);
    if (!f) continue;
    const m = milieu(x, y);
    scene.add.image(m.x, m.y + 8, 'ville_usine', USINE_VILLE[`filon_${f}` as keyof typeof USINE_VILLE]).setOrigin(0.5, 1).setDepth(-3.6);
  }
  // Le nom des filons, discret, au milieu de chaque tache (une fois par tache).
  const vus = new Set<number>();
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const f = ville.filon(x, y);
    if (!f || vus.has(y * l + x)) continue;
    const tache: [number, number][] = [];
    const pile: [number, number][] = [[x, y]];
    vus.add(y * l + x);
    while (pile.length) {
      const [a, b] = pile.pop()!;
      tache.push([a, b]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = a + dx, d = b + dy;
        if (c < 0 || d < 0 || c >= l || d >= h || vus.has(d * l + c) || ville.filon(c, d) !== f) continue;
        vus.add(d * l + c);
        pile.push([c, d]);
      }
    }
    const cx = tache.reduce((s, [a]) => s + a, 0) / tache.length, cy = Math.max(...tache.map(([, b]) => b));
    scene.add.text(X0 + cx * TUILE + 8, Y0 + (cy + 1) * TUILE + 1, NOM_FILON[f] ?? f, {
      fontFamily: '"Pixelify Sans"', fontSize: '6px', color: '#f6ecd2', resolution: 8,
    }).setOrigin(0.5, 0).setAlpha(0.55).setDepth(-3.5);
  }

  // ─── Les pièces : redessinées quand la grille change ─────────────────
  let signature = '';
  let objets: Phaser.GameObjects.GameObject[] = [];
  let interactifs: Interactif[] = [];
  let tapis: { s: Phaser.GameObjects.Image; d: Dir }[] = [];
  let machines: { p: PieceUsine; barre: Phaser.GameObjects.Rectangle; fond: Phaser.GameObjects.Rectangle; alerte: Phaser.GameObjects.Image }[] = [];
  let caisses: { s: Phaser.GameObjects.Image }[] = [];
  const enRoute = new Map<PieceUsine, Phaser.GameObjects.Image>();

  const signer = () => jeu.etat.usine.pieces.map((p) => `${p.t}${p.x},${p.y},${p.d},${p.r ?? ''}`).join('|');

  const redessiner = () => {
    for (const o of objets) o.destroy();
    for (const it of interactifs) hote.retirer(it);
    corps.clear(true, true);
    for (const s of enRoute.values()) s.destroy();
    enRoute.clear();
    objets = []; interactifs = []; tapis = []; machines = []; caisses = [];
    const u = ville.usine();
    for (const p of jeu.etat.usine.pieces) {
      const m = milieu(p.x, p.y);
      const bas = m.y + 8;
      if (p.t === 'tapis') {
        const s = scene.add.image(m.x, bas, 'ville_usine', USINE_VILLE[`tapis_${SENS[p.d]}_0`]).setOrigin(0.5, 1).setDepth(-3.2);
        objets.push(s);
        tapis.push({ s, d: p.d });
        continue;
      }
      if (p.t === 'repartiteur') {
        objets.push(scene.add.image(m.x, bas, 'ville_usine', USINE_VILLE[`repartiteur_${SENS[p.d]}`]).setOrigin(0.5, 1).setDepth(-3.2));
        continue;
      }
      // Les pièces debout : un sprite, un mur, une flèche vers la case où elles poussent.
      const s = p.t === 'caisse'
        ? scene.add.image(m.x, bas, 'ville_usine', cadreCaisse(scene, false)).setOrigin(0.5, 1)
        : scene.add.image(m.x, bas, 'ville_usine', USINE_VILLE[CADRE[p.t]!]).setOrigin(0.5, 1);
      s.setDepth(bas);
      objets.push(s);
      if (p.t === 'caisse') caisses.push({ s });
      const mur = scene.add.zone(m.x, bas - 4, 14, 8);
      corps.add(mur);
      if (p.t !== 'caisse') objets.push(fleche(scene, m.x, m.y, p.d, bas + 0.5));
      if (p.t === 'foreuse' || estMachine(p.t)) {
        const fond = scene.add.rectangle(m.x, bas + 2, 12, 2, 0x1c1826, 0.7).setDepth(bas + 1);
        const barre = scene.add.rectangle(m.x - 6, bas + 2, 0, 2, 0x9fe07a).setOrigin(0, 0.5).setDepth(bas + 2);
        const alerte = scene.add.image(m.x, bas - 30, 'bulles', BULLE.exclamationRouge).setOrigin(0.5, 1).setDepth(100000).setVisible(false);
        objets.push(fond, barre, alerte);
        machines.push({ p, barre, fond, alerte });
      }
      const it: Interactif = {
        x: m.x, y: bas + 3, rayon: 13,
        libelle: () => libellePiece(p),
        agir: () => agirPiece(p),
      };
      interactifs.push(it);
      hote.ajouter(it);
    }
    void u;
  };

  const libellePiece = (p: PieceUsine): string => {
    const nom = PIECE[p.t].nom;
    if (p.t === 'caisse') {
      const n = Object.values(jeu.etat.usine.stock).reduce((a, b) => a + Math.floor(b), 0);
      return n ? `E : ${nom} — ramasser le stock (${n})` : `${nom} — le stock est vide`;
    }
    if (p.t === 'tremie') {
      const n = Object.values(p.s ?? {}).reduce((a, b) => a + b, 0);
      return `E : ${nom} — charger depuis ton sac (${n} dedans)`;
    }
    if (p.t === 'foreuse') {
      const f = ville.filon(p.x, p.y);
      return `${nom} — ${f ? `${NOM_FILON[f] ?? ''} (${RESSOURCE[f]?.nom.toLowerCase() ?? f})` : 'pas de filon'}`;
    }
    const r = p.r ? RECETTE_USINE[p.r] : null;
    const produit = r ? Object.keys(r.sortie)[0] : null;
    return `E : ${nom} — ${produit ? RESSOURCE[produit].nom.toLowerCase() : 'aucune recette'} (changer)`;
  };
  const agirPiece = (p: PieceUsine) => {
    if (p.t === 'caisse') {
      const pris = ville.ramasserStock();
      const texte = Object.entries(pris).map(([r, n]) => `${n} ${RESSOURCE[r].nom.toLowerCase()}`).join(', ');
      ctx.ui.message(texte ? `Tu ramasses : ${texte}.` : 'Le stock des Ateliers est vide.');
      return;
    }
    if (p.t === 'tremie') { ctx.ui.ouvrirVille('tremie', { x: p.x, y: p.y }); return; }
    if (estMachine(p.t)) ctx.ui.ouvrirVille('machine', { x: p.x, y: p.y });
  };

  // ─── Le mode construction ───────────────────────────────────────────
  let construction = false;
  let outil: string = 'tapis_roulant';
  let dir: Dir = 0;
  let curseur: { x: number; y: number } | null = null;
  let souris = false;
  let trace: { x: number; y: number; pose: boolean } | null = null; // glisser : la dernière case du tracé
  const fantome = scene.add.image(0, 0, 'ville_usine', 0).setOrigin(0.5, 1).setAlpha(0.6).setDepth(100001).setVisible(false);
  const cadre = scene.add.rectangle(0, 0, 16, 16).setStrokeStyle(1, 0xffe08a, 0.95).setDepth(100002).setVisible(false);
  const flecheFantome = scene.add.graphics().setDepth(100003).setVisible(false);
  const limite = scene.add.graphics().setDepth(-3).setVisible(false);
  limite.lineStyle(1, 0xffe08a, 0.35);
  for (let x = 0; x <= l; x++) limite.lineBetween(X0 + x * TUILE, Y0, X0 + x * TUILE, Y0 + h * TUILE);
  for (let y = 0; y <= h; y++) limite.lineBetween(X0, Y0 + y * TUILE, X0 + l * TUILE, Y0 + y * TUILE);
  limite.lineStyle(2, 0xffc24a, 0.8).strokeRect(X0, Y0, l * TUILE, h * TUILE);

  let barre: HTMLDivElement | null = null;
  const rendreBarre = () => {
    if (!barre) return;
    const outils = OUTILS.map((o, k) => {
      const n = jeu.a(o);
      return `<button data-outil="${o}" class="${o === outil ? 'choisi' : ''} ${n ? '' : 'vide'}" title="${PIECE_PAR_OBJET(o)?.nom ?? o}">
        <img src="${iconeUrl(o)}" alt=""><b>${n}</b><kbd>${k + 1}</kbd></button>`;
    }).join('');
    const nom = outil === 'retirer' ? 'Retirer' : PIECE_PAR_OBJET(outil)?.nom ?? '';
    barre.innerHTML = `<div class="outils">${outils}<button data-outil="retirer" class="${outil === 'retirer' ? 'choisi' : ''}" title="Retirer une pièce">✖<kbd>0</kbd></button></div>
      <div class="aide"><b>${nom}</b> · ${entrees.mode === 'tactile' ? 'touche une case, puis touche-la encore pour poser' : 'clic ou E : poser · glisser : tracer des tapis · R : tourner · clic droit : retirer · Échap : fini'}</div>
      <div class="actions"><button data-act="tourner">⟳ Tourner</button><button data-act="fini">Fini</button></div>`;
  };
  const surBarre = (e: Event) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.outil) { choisirOutil(b.dataset.outil); return; }
    if (b.dataset.act === 'tourner') tourner();
    if (b.dataset.act === 'fini') terminer();
  };
  const choisirOutil = (o: string) => {
    outil = o;
    ctx.son('bip_1', 0.3);
    rendreBarre();
    majFantome();
  };

  /** La case visée : la souris (ou le doigt), sinon la case devant le lapin. */
  const viser = () => {
    if (souris && curseur) return curseur;
    const j = hote.joueur();
    const devant = (j.anims.currentAnim?.key ?? 'repos_bas').split('_').pop();
    const [dx, dy] = devant === 'haut' ? [0, -1] : devant === 'gauche' ? [-1, 0] : devant === 'droite' ? [1, 0] : [0, 1];
    return { x: Math.floor((j.x - X0) / TUILE) + dx, y: Math.floor((j.y + 3 - Y0) / TUILE) + dy };
  };

  const majFantome = () => {
    if (!construction) return;
    const c = viser();
    const dedans = c.x >= 0 && c.y >= 0 && c.x < l && c.y < h;
    cadre.setVisible(dedans);
    flecheFantome.clear().setVisible(false);
    fantome.setVisible(false);
    if (!dedans) return;
    const m = milieu(c.x, c.y);
    cadre.setPosition(m.x, m.y);
    if (outil === 'retirer') { cadre.setStrokeStyle(1, 0xff7a6a, 1); return; }
    const def = PIECE_PAR_OBJET(outil);
    if (!def) return;
    const u = ville.usine();
    const ok = u.peutPoser(def.type, c.x, c.y).ok && jeu.a(outil) > 0;
    const deja = u.piece(c.x, c.y);
    cadre.setStrokeStyle(1, ok ? 0xffe08a : deja ? 0x9fd0ff : 0xff7a6a, 1);
    if (def.type === 'tapis') fantome.setTexture('ville_usine', USINE_VILLE[`tapis_${SENS[dir]}_0`]);
    else if (def.type === 'repartiteur') fantome.setTexture('ville_usine', USINE_VILLE[`repartiteur_${SENS[dir]}`]);
    else if (def.type === 'caisse') fantome.setTexture('ville_usine', cadreCaisse(scene, false));
    else fantome.setTexture('ville_usine', USINE_VILLE[CADRE[def.type]!]);
    fantome.setPosition(m.x, m.y + 8).setVisible(!deja).setTint(ok ? 0xffffff : 0xff8080);
    if (!deja && def.type !== 'caisse') { dessinerFleche(flecheFantome, m.x, m.y, dir); flecheFantome.setVisible(true); }
  };

  const poserEn = (c: { x: number; y: number }, d: Dir, silencieux = false): boolean => {
    const def = PIECE_PAR_OBJET(outil);
    if (!def) return false;
    const r = ville.poserPiece(outil, c.x, c.y, d);
    if (!r.ok && !silencieux) { ctx.ui.message(r.raison ?? 'Impossible ici.'); ctx.son('boo_1', 0.35); }
    if (r.ok) rendreBarre();
    return r.ok;
  };

  const retirerEn = (c: { x: number; y: number }) => {
    const t = ville.retirerPiece(c.x, c.y);
    if (t) rendreBarre();
    return !!t;
  };

  const agir = () => {
    if (!construction) return;
    const c = viser();
    if (c.x < 0 || c.y < 0 || c.x >= l || c.y >= h) { ctx.ui.message('Pose tes pièces dans le quartier des usines (le cadre doré).'); return; }
    if (outil === 'retirer') { retirerEn(c); majFantome(); return; }
    const deja = ville.usine().piece(c.x, c.y);
    // Viser une pièce déjà posée la fait tourner, comme dans les jeux d'usine.
    if (deja) { ville.tournerPiece(c.x, c.y); majFantome(); return; }
    poserEn(c, dir);
    majFantome();
  };

  const tourner = () => {
    if (!construction) return;
    const c = viser();
    const deja = c.x >= 0 && c.y >= 0 && c.x < l && c.y < h ? ville.usine().piece(c.x, c.y) : null;
    if (deja && outil === 'retirer') ville.tournerPiece(c.x, c.y);
    else { dir = ((dir + 1) % 4) as Dir; ctx.son('creak1', 0.3); }
    majFantome();
  };

  // La souris et le doigt (seulement en construction).
  const versCase = (p: Phaser.Input.Pointer) => {
    const w = p.positionToCamera(scene.cameras.main) as Phaser.Math.Vector2;
    return { x: Math.floor((w.x - X0) / TUILE), y: Math.floor((w.y - Y0) / TUILE) };
  };
  const surBouge = (p: Phaser.Input.Pointer) => {
    if (!construction) return;
    if (p.wasTouch && !p.isDown) return;
    souris = true;
    const c = versCase(p);
    curseur = c;
    // Glisser avec un tapis en main : on trace une ligne, chaque tapis pointe vers le suivant.
    if (trace && p.isDown && !p.rightButtonDown() && !p.wasTouch && (c.x !== trace.x || c.y !== trace.y)) {
      const dx = Math.sign(c.x - trace.x), dy = Math.sign(c.y - trace.y);
      const pas = Math.abs(c.x - trace.x) >= Math.abs(c.y - trace.y) ? { x: dx, y: 0 } : { x: 0, y: dy };
      const d: Dir = pas.x > 0 ? 0 : pas.x < 0 ? 2 : pas.y > 0 ? 1 : 3;
      const prochaine = { x: trace.x + pas.x, y: trace.y + pas.y };
      if (outil === 'retirer') retirerEn(prochaine);
      else {
        const def = PIECE_PAR_OBJET(outil);
        if (def?.type === 'tapis' || def?.type === 'repartiteur') {
          // La pièce qu'on vient de poser tourne vers la nouvelle case.
          const avant = ville.usine().piece(trace.x, trace.y);
          if (trace.pose && avant && avant.d !== d) { avant.d = d; ville.tournerPiece(trace.x, trace.y, 0); }
          dir = d;
          const pose = poserEn(prochaine, d, true);
          trace = { ...prochaine, pose };
          majFantome();
          return;
        }
      }
      trace = { ...prochaine, pose: false };
    }
    majFantome();
  };
  const surAppui = (p: Phaser.Input.Pointer) => {
    if (!construction) return;
    if ((p.event?.target as HTMLElement | undefined)?.closest?.('#barre-ateliers')) return;
    const avant = curseur ? `${curseur.x},${curseur.y}` : '';
    souris = true;
    const c = versCase(p);
    curseur = c;
    if (p.rightButtonDown()) { retirerEn(c); majFantome(); return; }
    // Au doigt : un premier appui vise, un second sur la même case pose.
    if (p.wasTouch && avant !== `${c.x},${c.y}`) { majFantome(); return; }
    const deja = c.x >= 0 && c.y >= 0 && c.x < l && c.y < h ? ville.usine().piece(c.x, c.y) : null;
    agir();
    trace = { x: c.x, y: c.y, pose: !deja && outil !== 'retirer' };
  };
  const surRelache = () => { trace = null; };
  scene.input.on(Phaser.Input.Events.POINTER_MOVE, surBouge);
  scene.input.on(Phaser.Input.Events.POINTER_DOWN, surAppui);
  scene.input.on(Phaser.Input.Events.POINTER_UP, surRelache);
  // Touches 1 à 9 (et 0) : choisir un outil, quelle que soit la disposition du clavier.
  const surTouche = (e: KeyboardEvent) => {
    if (!construction || ctx.ui.panneauOuvert()) return;
    const m = /^(Digit|Numpad)(\d)$/.exec(e.code);
    if (!m) return;
    const n = Number(m[2]);
    if (n === 0) choisirOutil('retirer');
    else if (OUTILS[n - 1]) choisirOutil(OUTILS[n - 1]);
  };
  window.addEventListener('keydown', surTouche);
  // À la manette : LB / RB changent d'outil.
  const cycler = (sens: number) => {
    if (!construction) return;
    const liste = [...OUTILS, 'retirer'];
    choisirOutil(liste[(liste.indexOf(outil) + sens + liste.length) % liste.length]);
  };
  const retirerEcoute = [entrees.sur('outil_suivant', () => cycler(1)), entrees.sur('outil_precedent', () => cycler(-1))];

  const construire = (o?: string) => {
    if (!ville.ateliersOuverts()) { ctx.ui.message('Les Ateliers sont encore fermés.'); return; }
    construction = true;
    if (o) outil = o;
    else if (!jeu.a(outil)) outil = OUTILS.find((x) => jeu.a(x) > 0) ?? outil;
    souris = false;
    curseur = null;
    limite.setVisible(true);
    document.body.classList.add('placement');
    barre = document.createElement('div');
    barre.id = 'barre-ateliers';
    barre.addEventListener('click', surBarre);
    barre.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.appendChild(barre);
    rendreBarre();
    majFantome();
    ctx.son('bookOpen', 0.4);
  };
  const terminer = () => {
    if (!construction) return;
    construction = false;
    trace = null;
    fantome.setVisible(false); cadre.setVisible(false); flecheFantome.setVisible(false); limite.setVisible(false);
    document.body.classList.remove('placement');
    barre?.remove();
    barre = null;
    ctx.ui.invite(null);
  };
  const surChange = () => rendreBarre();
  jeu.bus.on('change', surChange);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    terminer();
    window.removeEventListener('keydown', surTouche);
    jeu.bus.off('change', surChange);
    retirerEcoute.forEach((f) => f());
    scene.input.off(Phaser.Input.Events.POINTER_MOVE, surBouge);
    scene.input.off(Phaser.Input.Events.POINTER_DOWN, surAppui);
    scene.input.off(Phaser.Input.Events.POINTER_UP, surRelache);
  });

  // ─── Chaque image ───────────────────────────────────────────────────
  let prochaineSignature = 0;
  const maj = (temps: number) => {
    ville.majUsine();
    if (temps >= prochaineSignature) {
      prochaineSignature = temps + 200;
      const s = signer();
      if (s !== signature) { signature = s; redessiner(); }
    }
    const u = ville.usine();
    // Les tapis défilent à la vitesse des objets (2 px par image de la planche).
    const image = Math.floor((temps / 1000) * VITESSE_TAPIS * 8 * u.vitesse) % 4;
    for (const t of tapis) t.s.setFrame(USINE_VILLE[`tapis_${SENS[t.d]}_${image}` as keyof typeof USINE_VILLE]);
    // Ce qui roule : une petite icône par tapis ou répartiteur chargé.
    const vivants = new Set<PieceUsine>();
    for (const p of jeu.etat.usine.pieces) {
      if (p.t !== 'tapis' && p.t !== 'repartiteur') continue;
      const pos = u.positionObjet(p);
      if (!pos || !p.o) continue;
      vivants.add(p);
      let s = enRoute.get(p);
      const cle = `icone:${p.o.id}`;
      if (!s) { s = scene.add.image(0, 0, cle).setScale(0.34).setDepth(-3); enRoute.set(p, s); }
      else if (s.texture.key !== cle) s.setTexture(cle);
      s.setPosition(X0 + pos.x * TUILE, Y0 + pos.y * TUILE - 1);
    }
    for (const [p, s] of enRoute) if (!vivants.has(p)) { s.destroy(); enRoute.delete(p); }
    // Machines : la jauge de travail, et un « ! » quand plus rien ne sort.
    for (const m of machines) {
      const e = u.etatMachine(m.p);
      m.barre.width = 12 * Math.max(0, Math.min(1, e.progres));
      m.alerte.setVisible(e.bloquee);
    }
    const plein = Object.values(jeu.etat.usine.stock).some((n) => n >= 1);
    for (const c of caisses) c.s.setFrame(cadreCaisse(scene, plein));
    if (construction) {
      majFantome();
      const c = viser();
      const dedans = c.x >= 0 && c.y >= 0 && c.x < l && c.y < h;
      ctx.ui.invite(dedans ? null : 'Construction : approche-toi du quartier des usines (le cadre doré)');
    }
  };

  return {
    corps, maj,
    enConstruction: () => construction,
    construire, agir, tourner, terminer,
  };
}

/** La pièce d'une ressource (« tapis_roulant » → le tapis). */
function PIECE_PAR_OBJET(objet: string) { return PIECES.find((p) => p.objet === objet) ?? null; }

function iconeUrl(id: string) {
  const t = document.querySelector(`#icone-cache [data-id="${id}"]`) as HTMLImageElement | null;
  return t?.src ?? (window as unknown as { lueurIcones?: Record<string, string> }).lueurIcones?.[id] ?? '';
}

/** Une petite flèche orange qui montre où une pièce pousse ce qu'elle fait. */
function fleche(scene: Phaser.Scene, x: number, y: number, d: Dir, profondeur: number) {
  const g = scene.add.graphics().setDepth(profondeur);
  dessinerFleche(g, x, y, d);
  return g;
}
function dessinerFleche(g: Phaser.GameObjects.Graphics, x: number, y: number, d: Dir) {
  const ang = [0, Math.PI / 2, Math.PI, -Math.PI / 2][d];
  const px = x + Math.cos(ang) * 7, py = y + Math.sin(ang) * 7 + 2;
  const pointe = (a: number, r: number) => [px + Math.cos(ang + a) * r, py + Math.sin(ang + a) * r] as const;
  const [ax, ay] = pointe(0, 3), [bx, by] = pointe(2.4, 3), [cx, cy] = pointe(-2.4, 3);
  g.fillStyle(0x2a1c14, 0.8).fillTriangle(ax + 0.6, ay + 0.6, bx + 0.6, by + 0.6, cx + 0.6, cy + 0.6);
  g.fillStyle(0xffb347, 1).fillTriangle(ax, ay, bx, by, cx, cy);
}
