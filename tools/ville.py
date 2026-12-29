"""Planches de Port-Fanal (v1.6) : découpe et assemblage, uniquement par script.

Les packs bruts sont dans assets-ville/ (World of Solaria, Penzilla, Time Fantasy ; voir assets-ville/LISEZMOI.md).
Ce script n'envoie rien à un générateur d'images : il découpe des rectangles, efface les mots anglais des
enseignes, recolore et range dans des planches (licence World of Solaria : aucun usage d'IA sur ces fichiers).
Les tapis roulants, le répartiteur, les filons des Ateliers, les marquages au sol et les voiles du Lumen sont
dessinés pixel par pixel ici même.

Sorties (public/assets/) :
  ville/objets.png       bâtiments, maisons, décors de rue, gisements et le Lumen, rangés en étagères
  ville/sol.png          tuiles simples de 16 px : bitume, briques de la Grand-Place, marquages
  ville/trottoir.png     autotile des trottoirs (25 × 25 tuiles, clé de src/monde/autotile.ts)
  ville/herbe.png        autotile des jardins
  ville/atelier.png      autotile du sol des Ateliers
  ville/eau.png          eau du port à quai de pierre, 3 images d'autotile côte à côte
  ville/usine.png        pièces des Ateliers : tapis (4 sens × 4 images), répartiteur, filons, machines, caisse
  ville/passants.png     les passants et les clients (cases de 16 px, 4 × 8 cases par personne) et le tanuki ;
                         lignes : face, gauche, droite, dos à l'arrêt, puis les mêmes en marche
  icones/ville.png       icônes des nouvelles matières (cases de 32 px, 16 colonnes)
  habitants/leo.png      Léo, le crieur de la Gazette (6 images de 48 × 48)
  habitants/margot.png, habitants/hortense.png : voir tools/habitants.py
Et src/data/ville-planche.ts : rectangles et index de tout ce qui précède.

Lancer : python3 -I tools/ville.py  (depuis la racine du projet)
"""
from __future__ import annotations

import colorsys
from pathlib import Path

from PIL import Image

RACINE = Path(__file__).resolve().parent.parent
BRUTS = RACINE / 'assets-ville'
ASSETS = RACINE / 'public' / 'assets'
SORTIE = ASSETS / 'ville'
MODULE = RACINE / 'src' / 'data' / 'ville-planche.ts'

EXT = 'solaria-ext/RPG_Maker_16/'
CRAFT = 'solaria-craft/RPG_Maker_16/'
PERSOS = 'solaria-persos/'
ICO = 'solaria-icones/Other/'
TF = 'timefantasy-icones/updated_layout/icons_full_16.png'
PENZ = 'penzilla/'

_cache: dict[str, Image.Image] = {}


def lire(chemin: str) -> Image.Image:
    if chemin not in _cache:
        _cache[chemin] = Image.open(BRUTS / chemin).convert('RGBA')
    return _cache[chemin]


def serrer(im: Image.Image) -> Image.Image:
    boite = im.getbbox()
    return im.crop(boite) if boite else im


def coupe(chemin: str | Image.Image, x: int, y: int, l: int, h: int, serre: bool = True) -> Image.Image:
    src = lire(chemin) if isinstance(chemin, str) else chemin
    im = src.crop((x, y, x + l, y + h))
    return serrer(im) if serre else im


def objet(chemin: str, x: int, y: int, l: int, h: int, graines: list[tuple[int, int]], bords_coupes: str = '') -> Image.Image:
    """Un objet seul, dans une planche où ses voisins le touchent : dans le rectangle (x, y, l, h), ne garde que les
    taches de pixels opaques (reliées en 8-connexité) qui contiennent les graines (coordonnées de la planche), puis serre.
    Échoue si l'objet continue hors du rectangle, sauf du côté des bords_coupes voulus ('h', 'b', 'g', 'd')."""
    src = lire(chemin)
    alpha = src.getchannel('A').load()
    W, H = src.size
    dedans = lambda u, v: x <= u < x + l and y <= v < y + h
    garde: set[tuple[int, int]] = set()
    for g in graines:
        assert dedans(*g) and alpha[g], f'{chemin} : graine {g} transparente ou hors du rectangle'
        if g in garde:
            continue
        pile = [g]
        garde.add(g)
        while pile:
            p, q = pile.pop()
            for dp in (-1, 0, 1):
                for dq in (-1, 0, 1):
                    u, v = p + dp, q + dq
                    if (u, v) in garde or not (0 <= u < W and 0 <= v < H) or not alpha[u, v]:
                        continue
                    if dedans(u, v):
                        garde.add((u, v))
                        pile.append((u, v))
                    else:
                        cote = 'g' if u < x else 'd' if u >= x + l else 'h' if v < y else 'b'
                        if cote not in bords_coupes:
                            raise ValueError(f'{chemin} ({x}, {y}, {l}, {h}) : l’objet déborde en ({u}, {v})')
    out = Image.new('RGBA', (l, h))
    po, ps = out.load(), src.load()
    for p, q in garde:
        po[p - x, q - y] = ps[p, q]
    return serrer(out)


def poser(l: int, h: int, morceaux: list[tuple[Image.Image, int, int]]) -> Image.Image:
    im = Image.new('RGBA', (l, h))
    for m, x, y in morceaux:
        im.alpha_composite(m, (x, y))
    return im


def recolorer(im: Image.Image, f) -> Image.Image:
    """Applique f(h, s, v) -> (h, s, v) (valeurs 0..1) à chaque pixel opaque."""
    im = im.copy()
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            h, s, v = f(h, s, v)
            r2, g2, b2 = colorsys.hsv_to_rgb(h % 1, max(0, min(1, s)), max(0, min(1, v)))
            px[x, y] = (round(r2 * 255), round(g2 * 255), round(b2 * 255), a)
    return im


def chaud(h: float) -> bool:
    """Teintes du bois et des tuiles de Solaria (rouge, orange, jaune)."""
    return h < 0.16 or h > 0.95


def effacer_plaque(src: Image.Image, x0: int, y0: int, x1: int, y1: int) -> None:
    """Repeint l'intérieur du cadre d'une enseigne d'une seule couleur, la plus fréquente (le fond) :
    pour les lettres grasses et ombrées qui touchent le cadre. Le rectangle reste à l'intérieur du cadre."""
    px = src.load()
    compte: dict[tuple, int] = {}
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            r, g, bl, _ = px[x, y]
            if 0.299 * r + 0.587 * g + 0.114 * bl > 90:  # les lettres sombres ne comptent pas
                compte[px[x, y]] = compte.get(px[x, y], 0) + 1
    fond = max(compte, key=compte.get)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            px[x, y] = fond


def effacer_enseigne(src: Image.Image, x0: int, y0: int, x1: int, y1: int) -> None:
    """Efface les lettres d'une enseigne : dans le rectangle, la couleur la plus fréquente est le fond ;
    tout ce qui est enfermé dans ce fond (les lettres) prend sa couleur. Le cadre reste intact."""
    px = src.load()
    compte: dict[tuple, int] = {}
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            compte[px[x, y]] = compte.get(px[x, y], 0) + 1
    fond = max(compte, key=compte.get)
    l, h = x1 - x0 + 1, y1 - y0 + 1
    est_fond = [[px[x0 + i, y0 + j] == fond for i in range(l)] for j in range(h)]
    # Les cases hors fond reliées au bord du rectangle ne sont pas des lettres (cadre, arrondis).
    dehors = [[False] * l for _ in range(h)]
    pile = [(i, j) for j in range(h) for i in range(l) if (i in (0, l - 1) or j in (0, h - 1)) and not est_fond[j][i]]
    for i, j in pile:
        dehors[j][i] = True
    while pile:
        i, j = pile.pop()
        for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            a, b = i + di, j + dj
            if 0 <= a < l and 0 <= b < h and not est_fond[b][a] and not dehors[b][a]:
                dehors[b][a] = True
                pile.append((a, b))
    for j in range(h):
        for i in range(l):
            if not est_fond[j][i] and not dehors[j][i]:
                px[x0 + i, y0 + j] = fond


# ─── Autotiles RPG Maker (bloc de 2 × 3 tuiles, quarts de 8 px), comme tools/solaria.py ──────────
_SOURCE = {
    'hg': {0: (0, 2), 1: (2, 2), 2: (0, 4), 3: (2, 0), 4: (2, 4)},
    'hd': {0: (3, 2), 1: (1, 2), 2: (3, 4), 3: (3, 0), 4: (1, 4)},
    'bg': {0: (0, 5), 1: (2, 5), 2: (0, 3), 3: (2, 1), 4: (2, 3)},
    'bd': {0: (3, 5), 1: (1, 5), 2: (3, 3), 3: (3, 1), 4: (1, 3)},
}


def autotile(bloc: Image.Image) -> Image.Image:
    out = Image.new('RGBA', (400, 400))
    for cle in range(625):
        types = (cle // 125, cle // 25 % 5, cle // 5 % 5, cle % 5)
        tuile = Image.new('RGBA', (16, 16))
        for (quart, t), (ox, oy) in zip(zip(('hg', 'hd', 'bg', 'bd'), types), ((0, 0), (8, 0), (0, 8), (8, 8))):
            cx, cy = _SOURCE[quart][t]
            tuile.paste(bloc.crop((cx * 8, cy * 8, cx * 8 + 8, cy * 8 + 8)), (ox, oy))
        out.paste(tuile, ((cle % 25) * 16, (cle // 25) * 16))
    return out


def bloc(chemin: str, col: int, lig: int) -> Image.Image:
    return lire(chemin).crop((col * 32, lig * 48, col * 32 + 32, lig * 48 + 48))


# ─── Bâtiments : (planche, rectangle, enseigne à effacer, mot écrit par le jeu) ─────────────────
OW = EXT + 'Old_West/'
BCH = EXT + 'Beach/'
# Enseigne : (x0, y0, x1, y1) inclus, façon d'effacer (« trous » ou « plaque »), mot écrit par le jeu, encre claire ou non.
Enseigne = tuple[tuple[int, int, int, int], str, str, bool]
BATIMENTS: dict[str, tuple[str, tuple[int, int, int, int], Enseigne | None]] = {
    'entrepot': (OW + 'OW_Building_05.png', (0, 13, 192, 131), ((44, 73, 100, 88), 'trous', 'ENTREPÔT', True)),
    'boutique': (BCH + 'Bch_Bldg_02.png', (16, 21, 80, 91), ((25, 47, 86, 60), 'trous', 'BOUTIQUE', True)),
    'marche': (OW + 'OW_Building_06.png', (0, 16, 160, 80), None),
    'centrale': (OW + 'OW_Building_02.png', (16, 16, 112, 128), ((49, 49, 95, 59), 'plaque', 'CENTRALE', False)),
    'portail_ateliers': (OW + 'OW_Building_02.png', (144, 10, 80, 102), ((158, 48, 211, 56), 'plaque', 'ATELIERS', True)),
    'capitainerie': (BCH + 'Bch_Bldg_01.png', (16, 16, 80, 128), ((34, 49, 77, 58), 'trous', 'PORT', True)),
    'phare': (BCH + 'Bch_Bldg_03.png', (0, 5, 112, 241), None),
    'cafe': (BCH + 'Bch_Bldg_03.png', (144, 6, 96, 138), ((178, 55, 222, 71), 'trous', 'CAFÉ', False)),
    'hotel': (OW + 'OW_Building_03.png', (16, 7, 96, 121), ((55, 36, 89, 46), 'plaque', 'HÔTEL', False)),
    'banque': (OW + 'OW_Building_01.png', (0, 16, 80, 128), ((22, 55, 58, 67), 'plaque', 'BANQUE', False)),
    'maison_rouge': (OW + 'OW_Building_04.png', (16, 2, 80, 126), None),
    'immeuble_orange': (OW + 'OW_Building_04.png', (144, 0, 96, 128), None),
    'cabines': (BCH + 'Bch_Bldg_01.png', (16, 160, 96, 64), None),
}
# La Centrale : le saloon repeint en briques sombres et ardoise.
REPEINTS = {
    'centrale': lambda h, s, v: ((0.62, s * 0.35, v * 0.82) if chaud(h) and s > 0.25 else (h, s, v)),
}


def batiments(images: dict[str, Image.Image], enseignes: dict[str, tuple[int, int, int, str, bool]]) -> None:
    for nom, (chemin, (x, y, l, h), enseigne) in BATIMENTS.items():
        src = lire(chemin).copy()
        if enseigne:
            (x0, y0, x1, y1), facon, mot, clair = enseigne
            (effacer_plaque if facon == 'plaque' else effacer_enseigne)(src, x0, y0, x1, y1)
            enseignes[nom] = ((x0 + x1 + 1) // 2 - x, (y0 + y1 + 1) // 2 - y, x1 - x0 + 1, mot, clair)
        im = src.crop((x, y, x + l, y + h))
        if nom in REPEINTS:
            im = recolorer(im, REPEINTS[nom])
        images[nom] = im
    # Les variantes bleues : les planches n'en donnent que les étages, sans la terrasse (ni le haut, pour deux d'entre elles).
    # Le reste est celui du bâtiment d'origine, juste au-dessus dans la planche et de la même forme.
    b4 = lire(OW + 'OW_Building_04.png')
    orange, rouge, banque = images['immeuble_orange'], images['maison_rouge'], images['banque']
    images['immeuble_bleu'] = poser(96, 128, [(orange.crop((0, 0, 96, 32)), 0, 0), (b4.crop((144, 176, 240, 256)), 0, 32),
                                              (orange.crop((0, 112, 96, 128)), 0, 112)])
    # La maison bleue n'a pas l'escalier de la rouge : sa terrasse s'arrête plus tôt, avec le même bord droit.
    images['maison_bleue'] = poser(64, 126, [(b4.crop((16, 146, 80, 256)), 0, 0), (rouge.crop((0, 110, 63, 126)), 0, 110),
                                             (rouge.crop((79, 110, 80, 126)), 63, 110)])
    # La Poste : la banque bleue, son enseigne effacée et les « $ » de ses sacs aussi (ce sont des sacs de courrier).
    b1 = lire(OW + 'OW_Building_01.png').copy()
    effacer_plaque(b1, 21, 184, 58, 197)
    poste = poser(80, 128, [(banque.crop((0, 0, 80, 32)), 0, 0), (b1.crop((0, 176, 80, 256)), 0, 32), (banque.crop((0, 112, 80, 128)), 0, 112)])
    px = poste.load()
    for y in range(115, 122):
        for x in range(14, 19):
            if px[x, y][:3] == (135, 68, 90):
                px[x, y] = (226, 159, 113, 255)
    images['poste'] = poste
    enseignes['poste'] = (40, 47, 38, 'POSTE', False)


# ─── Décors de rue et du port ────────────────────────────────────────────────────────────────
EO1 = EXT + 'Exteriors/Ext_Obj_01.png'
EO2 = EXT + 'Exteriors/Ext_Obj_02.png'
BO1 = EXT + 'Beach/Bch_Obj_01.png'
OWO = EXT + 'Old_West/OW_Obj_01.png'
MK4 = EXT + 'Marketplace/Mkt_Obj_04.png'
CO1 = CRAFT + 'Crafting/Craft_Obj_01.png'


def decors(images: dict[str, Image.Image]) -> None:
    d = images
    d['lampadaire'] = coupe(EO1, 64, 32, 16, 32)
    d['lampadaire_allume'] = poser(16, 32, [(coupe(EO1, 64, 48, 16, 16, False), 0, 16), (coupe(EO1, 80, 32, 16, 16, False), 0, 0)])
    d['banc'] = coupe(EO1, 0, 64, 32, 16)
    d['poubelle_rue'] = objet(EO1, 94, 40, 20, 24, [(104, 56)])  # avec son couvercle
    d['sac_poubelle'] = coupe(EO1, 80, 48, 16, 16)
    d['panneau'] = coupe(EO1, 32, 128, 16, 16)
    d['affiche'] = coupe(EO1, 128, 0, 32, 32)
    d['tonneau'] = coupe(EO1, 16, 144, 16, 16)
    d['fontaine'] = coupe(EO1, 224, 0, 32, 32)
    # La pile de caisses de l'Ouest est d'un seul tenant : la pyramide du milieu (trois caisses), et la pile de droite.
    d['caisses'] = coupe(OWO, 16, 74, 32, 22)
    d['caisse'] = coupe(OWO, 48, 74, 16, 22)
    # Une pale de l'éolienne touche la cuve du château d'eau, et le toit d'un bâtiment touche leurs pieds :
    # chacun sa colonne de 32 px, coupée au-dessus du toit.
    d['chateau_eau'] = coupe(OWO, 128, 0, 32, 80)
    d['eolienne'] = coupe(OWO, 160, 0, 32, 80)
    d['pompe'] = objet(OWO, 64, 160, 32, 32, [(70, 180), (85, 183)])  # la pompe et son abreuvoir
    d['lanterne'] = coupe(OWO, 96, 136, 16, 16)
    # Les distributeurs, sans les poubelles bleues posées juste dessous.
    d['distributeur'] = coupe(BO1, 0, 128, 16, 32)
    d['distributeur_vert'] = coupe(BO1, 21, 128, 22, 32)
    d['bouee'] = objet(BO1, 78, 112, 20, 34, [(88, 130)])  # sans le bout de corde voisin
    d['cordage'] = coupe(BO1, 192, 176, 16, 16)  # un rouleau de corde, au bout du quai
    d['barque'] = coupe(BO1, 128, 184, 32, 40)
    d['canot'] = coupe(BO1, 192, 192, 48, 32)
    d['poubelles_tri'] = coupe(BO1, 0, 160, 48, 16)
    d['platane'] = coupe(EO2, 0, 192, 32, 32)
    d['platane_rond'] = coupe(EO2, 64, 192, 32, 32)
    d['arbre_jeune'] = coupe(EO2, 160, 0, 16, 32)
    d['arbuste'] = coupe(EO2, 128, 112, 16, 16)
    d['haie'] = coupe(EO2, 144, 112, 48, 16)
    d['bitte'] = coupe(EO2, 32, 80, 16, 16)
    d['banniere_rouge'] = coupe(EO2, 16, 128, 16, 32)
    d['banniere_bleue'] = coupe(EO2, 96, 160, 16, 32)
    d['jardiniere'] = coupe(MK4, 16, 64, 48, 32)
    d['etabli'] = objet(CO1, 128, 48, 32, 32, [(140, 70)], 'b')  # l'établi entier, outils compris ; un autre meuble touche ses pieds


# ─── Gisements de la ville (et leur apparence une fois récoltés) ──────────────────────────────
def gisements(images: dict[str, Image.Image]) -> None:
    d = images
    # Tas de ferraille : l'icône « Metal Pieces » de Penzilla (32 px), un clou qui reste une fois ramassé.
    rouille = lambda h, s, v: (0.05, min(1, s * 0.5 + 0.28), min(1, v * 1.3 + 0.05))
    d['tas_ferraille'] = recolorer(serrer(lire(PENZ + 'Metal/Metal_Pieces.png').resize((32, 32), Image.NEAREST)), rouille)
    d['tas_ferraille_vide'] = serrer(lire(PENZ + 'Metal/Metal_Nails.png').resize((16, 16), Image.NEAREST))
    # Pneus : la bouée blanche et bleue de la plage, repeinte en caoutchouc, empilée par trois.
    pneu = recolorer(coupe(BO1, 32, 112, 16, 16), lambda h, s, v: (0.62, 0.12, 0.12 + v * 0.42))
    w, hh = pneu.size
    d['vieux_pneus'] = poser(w + 2, hh + 8, [(pneu, 0, 8), (pneu, 2, 4), (pneu, 1, 0)])
    d['vieux_pneus_vide'] = pneu
    # Hévéa : un arbre de Solaria au feuillage plus sombre ; incisé, un seau recueille le latex.
    hevea = recolorer(coupe(EO2, 0, 192, 32, 32), lambda h, s, v: ((h + 0.04, s * 1.05, v * 0.82) if 0.2 < h < 0.5 else (h, s, v)))
    d['hevea'] = hevea
    seau = coupe(EO1, 0, 144, 16, 16)
    seau = seau.resize((max(1, seau.width * 2 // 3), max(1, seau.height * 2 // 3)), Image.NEAREST)
    d['hevea_incise'] = poser(hevea.width, hevea.height, [(hevea, 0, 0), (seau, hevea.width // 2 + 2, hevea.height - seau.height)])
    # Berge d'argile : les rochers ocre de Solaria, plus rouges et plus mats.
    argile = lambda h, s, v: (0.03, min(1, s * 0.9 + 0.1), v * 0.78)
    d['berge_argile'] = recolorer(coupe(EO2, 192, 176, 32, 16), argile)
    d['berge_argile_vide'] = recolorer(coupe(EO2, 160, 176, 16, 16), argile)
    # Bloc de quai : les rochers gris, blanchis en calcaire.
    calcaire = lambda h, s, v: (0.11, 0.12, min(1, v * 1.08 + 0.06))
    d['bloc_calcaire'] = recolorer(coupe(EO2, 192, 160, 32, 16), calcaire)
    d['bloc_calcaire_vide'] = recolorer(coupe(EO2, 160, 160, 16, 16), calcaire)
    # Poubelle renversée : la poubelle et son sac ; vidée, il ne reste que la poubelle.
    can, sac = objet(EO1, 94, 40, 20, 24, [(104, 56)]), coupe(EO1, 80, 48, 16, 16)
    d['poubelle'] = poser(can.width + sac.width, max(can.height, sac.height), [(can, 0, 0), (sac, can.width - 1, max(0, can.height - sac.height))])
    d['poubelle_vide'] = can


# ─── Le Lumen : la barque du Rivage, allongée, avec un mât, une voile et un fanal ─────────────
def lumen(images: dict[str, Image.Image]) -> None:
    coque = coupe(BO1, 192, 192, 48, 32)
    w, h = coque.size
    # On allonge la coque en répétant sa partie centrale (aucune mise à l'échelle).
    milieu = w // 2
    tranche = coque.crop((milieu - 4, 0, milieu + 4, h))
    longue = Image.new('RGBA', (w + 16, h))
    longue.paste(coque.crop((0, 0, milieu, h)), (0, 0))
    longue.paste(tranche, (milieu, 0))
    longue.paste(tranche, (milieu + 8, 0))
    longue.paste(coque.crop((milieu, 0, w, h)), (milieu + 16, 0))
    W, H = longue.width, longue.height + 40
    im = Image.new('RGBA', (W, H))
    im.alpha_composite(longue, (0, 40))
    px = im.load()
    mat_x = W // 2 + 2
    bois, ombre, contour = (164, 104, 64, 255), (120, 72, 48, 255), (62, 38, 46, 255)
    for y in range(6, 48):
        px[mat_x - 1, y] = contour
        px[mat_x, y] = bois
        px[mat_x + 1, y] = ombre
        px[mat_x + 2, y] = contour
    # Voile : un trapèze de toile crème, ombré à gauche, cousu de deux laizes.
    toile, toile_ombre, couture = (246, 236, 214, 255), (214, 200, 176, 255), (196, 180, 156, 255)
    for y in range(9, 40):
        k = (y - 9) / 31
        g = int(mat_x - 4 - k * 22)
        dr = mat_x - 3
        for x in range(g, dr + 1):
            c = toile_ombre if x < g + 3 else toile
            if (x - g) % 9 == 8:
                c = couture
            px[x, y] = c
        px[g - 1, y] = contour
    for x in range(int(mat_x - 4 - 22) - 1, mat_x - 2):
        px[x, 40] = contour
        px[x, 8] = contour if x > mat_x - 8 else px[x, 8]
    # Fanion et fanal (la petite lanterne de proue qui donne son nom au bateau).
    for y in range(4, 8):
        for x in range(mat_x + 2, mat_x + 2 + (8 - y) * 2):
            px[x, y] = (255, 179, 92, 255)
    fanal = coupe(OWO, 112, 136, 16, 16)
    im.alpha_composite(fanal, (W - fanal.width - 3, 40 - fanal.height + 6))
    images['lumen'] = serrer(im)
    # L'épave à la cale (étape 3) : la coque seule, plus sombre.
    images['lumen_epave'] = recolorer(longue, lambda h, s, v: (h, s * 0.6, v * 0.7))


# ─── Sols ─────────────────────────────────────────────────────────────────────────────────────
A1 = EXT + 'Exteriors/Ext_A1.png'
A2 = EXT + 'Exteriors/Ext_A2.png'
SOL = ['bitume', 'bitume_2', 'tirets_h', 'tirets_v', 'pietons_h', 'pietons_v', 'briques', 'briques_2', 'planches', 'stop_h', 'stop_v', 'rail_h']


def sols() -> dict[str, int]:
    tuiles: dict[str, Image.Image] = {}
    bitume = recolorer(bloc(A2, 3, 1).crop((8, 24, 24, 40)), lambda h, s, v: (0.64, s * 0.5 + 0.06, v * 0.5))
    tuiles['bitume'] = bitume
    b2 = bitume.copy()
    p = b2.load()
    for (x, y) in ((3, 4), (11, 9), (6, 13), (13, 2)):
        r, g, b, a = p[x, y]
        p[x, y] = (max(0, r - 14), max(0, g - 14), max(0, b - 12), a)
    tuiles['bitume_2'] = b2
    blanc, gris = (238, 238, 228, 255), (200, 202, 196, 255)

    def marquage(f) -> Image.Image:
        im = Image.new('RGBA', (16, 16))
        q = im.load()
        for y in range(16):
            for x in range(16):
                c = f(x, y)
                if c:
                    q[x, y] = c
        return im
    tuiles['tirets_h'] = marquage(lambda x, y: (blanc if y == 7 else gris) if 7 <= y <= 8 and 3 <= x <= 12 else None)
    tuiles['tirets_v'] = marquage(lambda x, y: (blanc if x == 7 else gris) if 7 <= x <= 8 and 3 <= y <= 12 else None)
    tuiles['pietons_h'] = marquage(lambda x, y: blanc if 2 <= y <= 13 and x % 4 in (1, 2) else None)
    tuiles['pietons_v'] = marquage(lambda x, y: blanc if 2 <= x <= 13 and y % 4 in (1, 2) else None)
    briques = bloc(A2, 5, 3).crop((8, 24, 24, 40))
    tuiles['briques'] = briques
    b3 = briques.copy()
    q3 = b3.load()
    for (x, y) in ((5, 3), (12, 10), (2, 12)):
        r, g, b, a = q3[x, y]
        q3[x, y] = (max(0, r - 18), max(0, g - 16), max(0, b - 12), a)
    tuiles['briques_2'] = b3
    tuiles['planches'] = coupe(EO2, 64, 0, 16, 16, False)
    tuiles['stop_h'] = marquage(lambda x, y: blanc if 1 <= y <= 14 and x in (7, 8) else None)
    tuiles['stop_v'] = marquage(lambda x, y: blanc if 1 <= x <= 14 and y in (7, 8) else None)
    acier, traverse = (150, 156, 170, 255), (110, 74, 52, 255)
    tuiles['rail_h'] = marquage(lambda x, y: acier if y in (4, 11) else traverse if x % 6 in (1, 2) and 3 <= y <= 12 else None)
    planche = Image.new('RGBA', (16 * 8, 16 * ((len(SOL) + 7) // 8)))
    for k, nom in enumerate(SOL):
        planche.paste(tuiles[nom], ((k % 8) * 16, (k // 8) * 16))
    planche.save(SORTIE / 'sol.png')
    autotile(bloc(A2, 4, 1)).save(SORTIE / 'trottoir.png')
    autotile(bloc(A2, 1, 0)).save(SORTIE / 'herbe.png')
    autotile(bloc(A2, 4, 2)).save(SORTIE / 'atelier.png')
    eau = Image.new('RGBA', (1200, 400))
    for f in range(3):
        eau.paste(autotile(bloc(A1, 4 + f, 1)), (f * 400, 0))
    eau.save(SORTIE / 'eau.png')
    return {n: k for k, n in enumerate(SOL)}


# ─── Les Ateliers : tapis, répartiteur, filons, machines, caisse ─────────────────────────────
FILONS = {  # matière -> (couleur claire, couleur sombre)
    'argile': ((196, 120, 92), (128, 70, 56)), 'ferraille': ((170, 150, 140), (104, 82, 76)),
    'calcaire': ((236, 228, 206), (176, 166, 146)), 'sable': ((230, 206, 140), (176, 148, 92)),
    'charbon': ((84, 82, 96), (40, 38, 52)), 'minerai_cuivre': ((226, 140, 82), (60, 150, 140)),
    'minerai_fer': ((176, 140, 120), (96, 70, 66)),
}
MACHINES = {  # pièce -> (x, y) d'une machine de 16 × 32 dans Craft_Obj_01
    'foreuse': (32, 160), 'four_usine': (48, 128), 'presse': (16, 192), 'trefileuse': (64, 224),
    'assembleuse': (96, 128), 'tremie': (112, 224),
}


def usine() -> dict[str, int]:
    """Planche en cases de 16 × 32 : la moitié haute des tapis et du répartiteur reste vide (ils sont à plat)."""
    cases: list[tuple[str, Image.Image]] = []
    contour, rail, rail_c, bande, chevron = (40, 34, 48, 255), (96, 104, 122, 255), (150, 158, 176, 255), (52, 56, 68, 255), (92, 98, 116, 255)

    def tapis(image: int) -> Image.Image:
        im = Image.new('RGBA', (16, 16))
        q = im.load()
        for y in range(16):
            for x in range(16):
                if y in (0, 15):
                    q[x, y] = contour
                elif y in (1, 14):
                    q[x, y] = rail_c if x % 4 else rail
                elif y in (2, 13):
                    q[x, y] = rail
                else:
                    q[x, y] = bande
        # Chevrons « > » qui avancent de 2 px par image (4 images = un cycle de 8 px).
        for base in (0, 8):
            cx = (base + image * 2) % 16
            for k in range(4):
                for dx in (0, 1):
                    xs = (cx + k + dx) % 16
                    q[xs, 4 + k] = chevron
                    q[xs, 11 - k] = chevron
        return im
    for sens, angle in (('droite', 0), ('bas', -90), ('gauche', 180), ('haut', 90)):
        for i in range(4):
            cases.append((f'tapis_{sens}_{i}', tapis(i).rotate(angle)))
    # Répartiteur : une plaque rivetée, trois flèches et un engrenage au centre.
    rep = Image.new('RGBA', (16, 16))
    q = rep.load()
    plaque, plaque_c, fleche, rivet = (120, 128, 146, 255), (160, 168, 186, 255), (255, 196, 92, 255), (70, 74, 90, 255)
    for y in range(16):
        for x in range(16):
            q[x, y] = contour if x in (0, 15) or y in (0, 15) else (plaque_c if x + y < 12 else plaque)
    for (x, y) in ((2, 2), (13, 2), (2, 13), (13, 13)):
        q[x, y] = rivet
    for k in range(5):
        q[8 + k, 7] = q[8 + k, 8] = fleche          # vers l'avant
        q[7, 3 + k] = q[8, 3 + k] = fleche           # vers la gauche (haut)
        q[7, 8 + k] = q[8, 8 + k] = fleche           # vers la droite (bas)
    for (x, y) in ((12, 6), (12, 9), (6, 4), (9, 4), (6, 11), (9, 11)):
        q[x, y] = fleche
    for (x, y) in ((6, 6), (6, 9), (9, 6), (9, 9)):
        q[x, y] = rivet
    for sens, angle in (('droite', 0), ('bas', -90), ('gauche', 180), ('haut', 90)):
        cases.append((f'repartiteur_{sens}', rep.rotate(angle)))
    # Filons : quelques cailloux de la matière, à poser sur le sol des Ateliers.
    for nom, (clair, sombre) in FILONS.items():
        im = Image.new('RGBA', (16, 16))
        q = im.load()
        for (cx, cy, r) in ((4, 4, 2), (11, 5, 2), (7, 10, 3), (12, 12, 1), (3, 12, 1)):
            for y in range(cy - r - 1, cy + r + 2):
                for x in range(cx - r - 1, cx + r + 2):
                    if not (0 <= x < 16 and 0 <= y < 16):
                        continue
                    d2 = (x - cx) ** 2 + (y - cy) ** 2
                    if d2 <= r * r:
                        q[x, y] = clair + (255,) if (x - cx) + (y - cy) < 0 else sombre + (255,)
                    elif d2 <= (r + 1) ** 2 and q[x, y][3] == 0:
                        q[x, y] = contour
        cases.append((f'filon_{nom}', im))
    # Machines de Solaria (16 × 32), et la caisse de quai (le coffre d'expédition bleu, fermé puis ouvert).
    machines = {nom: coupe(CO1, x, y, 16, 32, False) for nom, (x, y) in MACHINES.items()}
    bac = lire(CRAFT + 'Farming/Farm_Anim/!Shipping_Bin.png')
    caisse = serrer(bac.crop((64, 0, 96, 32)))
    caisse_ouverte = serrer(bac.crop((64, 96, 96, 32 + 96)))
    planche = Image.new('RGBA', (16 * 16, 32 * 3))
    index: dict[str, int] = {}
    k = 0
    for nom, im in cases + list(machines.items()) + [('caisse', caisse), ('caisse_ouverte', caisse_ouverte)]:
        # Les caisses, plus larges que 16 px, prennent deux cases (32 × 32) pour ne pas déborder sur la voisine.
        large = 2 if nom.startswith('caisse') else 1
        x, y = (k % 16) * 16, (k // 16) * 32
        im = serrer(im) if large == 2 else im
        # Tout est posé en bas de sa case (les pièces plates aussi).
        planche.alpha_composite(im, (x + (16 * large - im.width) // 2, y + 32 - im.height))
        index[nom] = k
        k += large
    planche.save(SORTIE / 'usine.png')
    return index


# ─── Passants et clients : World of Solaria « Old » (cases de 16 px, attente puis marche) ────
PASSANTS = ['Villager 01', 'Villager 02a', 'Villager 04', 'Villager 05a', 'Villager 06', 'Villager 07',
            'Villager 09', 'Villager 09a', 'Villager 04a', 'Hero 01a', 'Hero 02a', 'Blacksmith 01', 'Villager 02']
TANUKI = 'Tanuki/TanukiGrey'


# ─── La salle de vente de la Boutique (src/monde/Boutique.ts) ──────────────────────────────────
MK1 = EXT + 'Marketplace/Mkt_Obj_01.png'
IO1 = 'solaria-int/RPG_Maker_16px/Interiors/Int_Obj_01.png'
IO2 = 'solaria-int/RPG_Maker_16px/Interiors/Int_Obj_02.png'
IO3 = 'solaria-int/RPG_Maker_16px/Interiors/Int_Obj_03.png'


def salle_boutique() -> dict[str, tuple[int, int, int, int]]:
    """Comptoir, étals, réserve et décor de la salle : planche ville/boutique.png, rangée comme objets.png."""
    m = {
        'comptoir': coupe(MK1, 32, 224, 48, 16),
        'etal_rouge': coupe(MK1, 128, 176, 16, 16),
        'etal_bleu': coupe(MK1, 128, 208, 16, 16),
        'etagere_vide': coupe(MK1, 144, 0, 32, 32),
        'bocaux': coupe(MK1, 208, 0, 48, 32),
        'reserve': coupe(IO1, 80, 224, 32, 32),
        'tiroirs': coupe(IO1, 16, 224, 32, 32),
        'etagere_fioles': coupe(IO1, 176, 24, 32, 40),  # avec les fioles et les bols posés dessus
        'etagere_vaisselle': coupe(IO1, 224, 24, 32, 40),
        'tonneau': coupe(IO1, 96, 128, 16, 16),
        'tonneau_eau': coupe(IO1, 112, 144, 16, 16),
        'horloge': coupe(IO2, 128, 32, 16, 32),
        'tapis': coupe(IO3, 0, 176, 48, 32),
    }
    for k in range(4):
        m[f'plante{k + 1}'] = coupe(IO2, 144 + 16 * k, 64, 16, 32)
    pos, hauteur = ranger({n: im.size for n, im in m.items()}, 256)
    planche = Image.new('RGBA', (256, hauteur))
    for n, (x, y, _, _) in pos.items():
        planche.paste(m[n], (x, y))
    planche.save(SORTIE / 'boutique.png')
    return pos


def passants() -> list[str]:
    noms = PASSANTS + [TANUKI]
    planche = Image.new('RGBA', (64 * len(noms), 128))
    for k, n in enumerate(noms):
        dossier = '' if '/' in n else ('Heroes/' if n.startswith('Hero') else 'Blacksmiths/' if n.startswith('Black') else 'Villagers/')
        im = lire(PERSOS + f'Old/16x16/{dossier}{n}.png')
        planche.paste(im.crop((0, 0, 64, 128)), (k * 64, 0))
    planche.save(SORTIE / 'passants.png')
    return [n.split('/')[-1].lower().replace(' ', '_') for n in noms]


def leo() -> None:
    im = lire(PERSOS + 'New/16x16/Chris/Chris PNG/Chris Character PNG/Chris Idle.png')
    (ASSETS / 'habitants').mkdir(parents=True, exist_ok=True)
    # Ligne 1 : face à nous (la ligne 0 montre son dos). Cases de 80 px recadrées en 48 px, les pieds à 32 px
    # comme les habitants repeints par tools/habitants.py.
    sortie = Image.new('RGBA', (6 * 48, 48))
    for k in range(6):
        sortie.paste(im.crop((k * 80 + 16, 80 + 16, k * 80 + 64, 80 + 64)), (k * 48, 0))
    sortie.save(ASSETS / 'habitants' / 'leo.png')


# ─── Icônes des nouvelles matières (cases de 32 px) ───────────────────────────────────────────
def x2(im: Image.Image) -> Image.Image:
    return im.resize((im.width * 2, im.height * 2), Image.NEAREST)


def icones() -> dict[str, int]:
    cr = ICO + 'Craft_IconSet.png'
    penz = lambda n: lire(PENZ + n).resize((32, 32), Image.NEAREST)
    tf = lambda x, y: x2(coupe(TF, x, y, 16, 16, False))
    sol = lambda x, y: x2(coupe(cr, x, y, 16, 16, False))
    blanchir = lambda h, s, v: (h, s * 0.15, min(1, v * 1.15 + 0.12))
    griser = lambda h, s, v: (0.6, s * 0.12, v * 0.95)
    # Les machines des Ateliers, entières et à leur taille (16 × 32 au plus) : en double, elles ne tiendraient pas.
    machine = lambda nom: serrer(coupe(CO1, *MACHINES[nom], 16, 32, False))
    choix: dict[str, Image.Image] = {
        'ferraille': recolorer(penz('Metal/Metal_Pieces.png'), lambda h, s, v: (0.05, min(1, s * 0.5 + 0.28), min(1, v * 1.3 + 0.05))), 'argile': penz('MineralsGrass/Clay_Raw.png'),
        'calcaire': recolorer(penz('MineralsGrass/Stone_Raw.png'), lambda h, s, v: (0.11, 0.1, min(1, v * 1.12 + 0.08))),
        'caoutchouc': sol(208, 144), 'etincelle': tf(192, 160),
        'brique': penz('MineralsGrass/ClayRed_Brick.png'), 'chaux': recolorer(penz('MineralsGrass/Sand.png'), blanchir),
        'ciment': recolorer(penz('MineralsGrass/Dirt_Raw.png'), griser), 'acier': recolorer(penz('Metal/Platinum_Brick.png'), lambda h, s, v: (0.6, s * 0.35, v)),
        'tole': sol(224, 96), 'fil_cuivre': sol(16, 608), 'beton': recolorer(penz('MineralsGrass/Stone_Brick.png'), lambda h, s, v: (0.1, s * 0.15, min(1, v * 1.05))),
        'engrenage': tf(144, 64), 'ressort': sol(224, 528), 'cable': sol(208, 592), 'ampoule': sol(32, 864),
        'mecanisme': poser(32, 32, [(tf(128, 64), 0, 0), (coupe(TF, 144, 64, 16, 16, False), 16, 16)]),
        'moteur': sol(160, 752),
        'foreuse': machine('foreuse'),
        'four_usine': penz('Metal/Metal_Furnace_Lit.png'),
        'presse': machine('presse'),
        'trefileuse': machine('trefileuse'),
        'assembleuse': machine('assembleuse'),
        'caisse_usine': serrer(lire(CRAFT + 'Farming/Farm_Anim/!Shipping_Bin.png').crop((64, 0, 96, 32))),  # 20 × 17 : trop large pour doubler
        'tremie': machine('tremie'),
        # Le tapis et le répartiteur : les cases dessinées par usine() (le dessin occupe le bas de la case de 16 × 32).
        'tapis_roulant': x2(Image.open(SORTIE / 'usine.png').convert('RGBA').crop((0, 16, 16, 32))),
        'repartiteur': x2(Image.open(SORTIE / 'usine.png').convert('RGBA').crop((0, 48, 16, 64))),
    }
    noms = list(choix)
    planche = Image.new('RGBA', (16 * 32, 32 * ((len(noms) + 15) // 16)))
    for k, n in enumerate(noms):
        im = choix[n]
        assert im.width <= 32 and im.height <= 32, f'icône {n} trop grande ({im.size}) : elle serait coupée'
        planche.alpha_composite(im, ((k % 16) * 32 + (32 - im.width) // 2, (k // 16) * 32 + (32 - im.height) // 2))
    planche.save(ASSETS / 'icones' / 'ville.png')
    return {n: k for k, n in enumerate(noms)}


# ─── Rangement en étagères et module TypeScript ───────────────────────────────────────────────
def ranger(tailles: dict[str, tuple[int, int]], largeur: int = 512) -> tuple[dict[str, tuple[int, int, int, int]], int]:
    ordre = sorted(tailles, key=lambda n: (-tailles[n][1], -tailles[n][0], n))
    x = y = haut = 0
    pos: dict[str, tuple[int, int, int, int]] = {}
    for n in ordre:
        l, h = tailles[n]
        if x + l > largeur:
            x, y, haut = 0, y + haut + 1, 0
        pos[n] = (x, y, l, h)
        x += l + 1
        haut = max(haut, h)
    return pos, y + haut


def ts_dict(nom: str, d: dict, type_: str = '') -> str:
    lignes = ',\n'.join(f"  {k}: {v}" for k, v in d.items())
    return f"export const {nom}{type_} = {{\n{lignes},\n}} as const;\n"


def main() -> None:
    SORTIE.mkdir(parents=True, exist_ok=True)
    images: dict[str, Image.Image] = {}
    enseignes: dict[str, tuple[int, int, int, str, bool]] = {}
    batiments(images, enseignes)
    decors(images)
    gisements(images)
    lumen(images)
    pos, hauteur = ranger({n: im.size for n, im in images.items()})
    planche = Image.new('RGBA', (512, hauteur))
    for n, (x, y, _, _) in pos.items():
        planche.paste(images[n], (x, y))
    planche.save(SORTIE / 'objets.png')
    sol = sols()
    pieces = usine()
    gens = passants()
    leo()
    ico = icones()
    salle = salle_boutique()
    MODULE.write_text(
        '// Généré par tools/ville.py : ne pas modifier à la main.\n'
        '// Rectangles [x, y, l, h] des sprites de Port-Fanal dans public/assets/ville/objets.png.\n'
        + ts_dict('OBJETS_VILLE', {n: list(v) for n, v in sorted(pos.items())})
        + 'export type NomVille = keyof typeof OBJETS_VILLE;\n\n'
        '/** Enseignes dont le mot anglais a été effacé : centre (x, y) dans le sprite, largeur, mot écrit par le jeu, encre claire. */\n'
        + ts_dict('ENSEIGNES_VILLE', {n: f"{{ x: {x}, y: {y}, l: {l}, mot: '{m}', clair: {'true' if c else 'false'} }}" for n, (x, y, l, m, c) in enseignes.items()},
                  ': Partial<Record<NomVille, { x: number; y: number; l: number; mot: string; clair: boolean }>>').replace(' as const;', ';')
        + '\n/** Tuiles simples de public/assets/ville/sol.png (8 colonnes de 16 px). */\n'
        + ts_dict('SOL_VILLE', sol)
        + '\n/** Cases de public/assets/ville/usine.png (16 colonnes de 16 × 32 px, le dessin posé en bas de la case ;\n'
        ' * les deux caisses prennent deux cases chacune, 32 × 32). */\n'
        + ts_dict('USINE_VILLE', pieces)
        + '\n/** Passants de public/assets/ville/passants.png : 4 × 8 cases de 16 px chacun (attente : lignes 0 à 3, marche : 4 à 7 ;\n'
        ' * bas, droite, gauche, haut), côte à côte. Le dernier est le tanuki des toits. */\n'
        f"export const PASSANTS_VILLE = {gens!r} as const;\n".replace("'", "'")
        + '\n/** Icônes de public/assets/icones/ville.png (16 colonnes de 32 px). */\n'
        + ts_dict('ICONE_VILLE', ico)
        + '\n/** Mobilier de la salle de vente : rectangles [x, y, l, h] dans public/assets/ville/boutique.png. */\n'
        + ts_dict('SALLE_BOUTIQUE', {n: list(v) for n, v in sorted(salle.items())})
        + 'export type NomSalle = keyof typeof SALLE_BOUTIQUE;\n',
        encoding='utf-8')
    print(f"objets.png : {len(pos)} sprites (512 × {hauteur}), sol : {len(sol)} tuiles, usine : {len(pieces)} cases, "
          f"{len(gens)} passants, {len(ico)} icônes, {len(salle)} meubles de boutique")


if __name__ == '__main__':
    main()
