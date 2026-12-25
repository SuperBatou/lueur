"""Les portes de Lueur, dessinées au pixel : un portail par royaume et la Pierre des songes qui grandit.

Usage : python -I tools/portes.py
Écrit public/assets/portes/ :
- portails.png : 8 cases de 48 x 56 (ordre de PORTAILS), pied du portail en bas au centre ;
- pierre.png   : 6 cases de 48 x 64, une par éveil de la Pierre des songes ;
- icones.png   : 6 cases de 32 px, une par songe (ordre de PIERRES) ;
- eveils.png   : 6 cases de 32 px, la Pierre à chaque éveil, pour le sac.
Tout est dessiné ici, forme par forme : aucune image d'un pack n'y entre.
"""
import math
import os
from PIL import Image, ImageDraw

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(RACINE, "public", "assets")
SORTIE = os.path.join(A, "portes")
PORTAILS = ["eteint", "bourg", "cerisiers", "brumes", "mines", "givre", "rivage", "astral"]
PIERRES = ["jardin", "brumes", "abime", "etoiles", "insomnie", "sans_fond"]
TRAIT = "#3a2a3a"


def rvb(c):
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


class Case:
    """Une case de planche où l'on empile des formes ombrées et cernées."""

    def __init__(self, l, h):
        self.im = Image.new("RGBA", (l, h))
        self.l, self.h = l, h

    def masque(self, dessiner):
        m = Image.new("1", (self.l, self.h))
        dessiner(ImageDraw.Draw(m))
        return m

    def forme(self, dessiner, clair, plein, sombre, trait=TRAIT, creux=None):
        """Peint une forme : lumière en haut à gauche, ombre en bas à droite, trait d'un pixel autour. `creux` : ce qu'on y évide."""
        m = self.masque(dessiner)
        if creux:
            c = self.masque(creux)
            m.paste(0, (0, 0), c)
        self.peindre(m, clair, plein, sombre, trait)
        return m

    def peindre(self, m, clair, plein, sombre, trait=TRAIT):
        p, q = m.load(), self.im.load()
        dans = lambda x, y: 0 <= x < self.l and 0 <= y < self.h and p[x, y]
        for y in range(self.h):
            for x in range(self.l):
                if dans(x, y):
                    q[x, y] = rvb(clair if not dans(x - 1, y) or not dans(x, y - 1) else sombre if not dans(x + 1, y) or not dans(x, y + 1) or not dans(x + 2, y) else plein)
                elif trait and (dans(x - 1, y) or dans(x + 1, y) or dans(x, y - 1) or dans(x, y + 1)):
                    q[x, y] = rvb(trait)

    def fenetre(self, dessiner, scene):
        """L'ouverture du portail : `scene(x, y)` donne la couleur du paysage qu'on y devine."""
        m = self.masque(dessiner)
        p, q = m.load(), self.im.load()
        for y in range(self.h):
            for x in range(self.l):
                if p[x, y]:
                    q[x, y] = rvb(scene(x, y))

    def pt(self, couleur, *points):
        for x, y in points:
            if 0 <= x < self.l and 0 <= y < self.h:
                self.im.putpixel((x, y), rvb(couleur))

    def ligne(self, couleur, points):
        ImageDraw.Draw(self.im).line(points, fill=rvb(couleur))

    def dessin(self, x, y, lignes, palette):
        """Un petit motif écrit en lettres, une par pixel (« . » : vide)."""
        for j, ligne in enumerate(lignes):
            for i, c in enumerate(ligne):
                if c != ".":
                    self.pt(palette[c], (x + i, y + j))


def poly(*pts):
    return lambda d: d.polygon(pts, fill=1)


def rect(x0, y0, x1, y1):
    return lambda d: d.rectangle((x0, y0, x1, y1), fill=1)


def rond(x0, y0, x1, y1):
    return lambda d: d.ellipse((x0, y0, x1, y1), fill=1)


def ensemble(*formes):
    def f(d):
        for g in formes:
            g(d)
    return f


def arche(x0, y0, x1, y1):
    """Une ouverture en plein cintre, posée sur y1."""
    r = x1 - x0
    return ensemble(rond(x0, y0, x1, y0 + r), rect(x0, y0 + r // 2, x1, y1))


def bandes(*b):
    """Un ciel en bandes : [(y du bas, couleur)…]."""
    def f(y):
        for bas, c in b:
            if y <= bas:
                return c
        return b[-1][1]
    return f


def disque(x, y, cx, cy, r):
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


ETOILE = [
    "...a...",
    "...a...",
    ".aabaa.",
    "..aba..",
    ".aa.aa.",
]
FLEUR = [".p.", "pyp", ".p."]


# ─── Les portails ─────────────────────────────────────────────────────

def eteint():
    c = Case(48, 56)
    c.fenetre(arche(14, 27, 33, 53), lambda x, y: "#2b2638" if disque(x, y, 23.5, 38, 7) else "#231f2e")
    c.forme(arche(7, 20, 40, 53), "#a9ada2", "#8c9189", "#6f746f", creux=arche(14, 27, 33, 53))
    for pts in [[(7, 41), (12, 41)], [(7, 47), (12, 47)], [(35, 44), (40, 44)], [(13, 25), (16, 29)], [(23, 20), (23, 26)], [(33, 24), (30, 28)], [(36, 36), (40, 34)]]:
        c.ligne("#5b605c", pts)
    c.ligne("#4b4f4d", [(27, 21), (26, 23), (28, 25), (27, 26)])
    for x, y in [(8, 38), (9, 39), (8, 40), (10, 38), (9, 37), (37, 48), (38, 49), (37, 50), (38, 51), (39, 50), (15, 22), (16, 21), (17, 21)]:
        c.pt("#6f9a55", (x, y))
        c.pt("#4f7a45", (x + 1, y + 1))
    return c.im


def bourg():
    c = Case(48, 56)
    ciel = bandes((31, "#ffe9a8"), (36, "#ffd98a"), (41, "#ffc06a"))
    def scene(x, y):
        toit = y >= 38 + abs(x - 21) * 0.8 and abs(x - 21) <= 5
        if toit and y <= 42: return "#d2583f"
        if abs(x - 21) <= 4 and 42 < y <= 47: return "#ffe08a" if x in (20, 21) and y in (44, 45) else "#8a5a44"
        if y > 45 - (x - 14) * 0.1: return "#4fae5c" if y > 49 else "#6cc46a"
        if disque(x, y, 28, 36, 3): return "#fff8dc"
        return ciel(y)
    c.fenetre(arche(14, 26, 33, 53), scene)
    c.forme(arche(7, 19, 40, 53), "#f0e6cf", "#d5c6a8", "#ab9a80", creux=arche(14, 26, 33, 53))
    for pts in [[(8, 40), (12, 40)], [(8, 47), (12, 47)], [(35, 40), (39, 40)], [(35, 47), (39, 47)], [(13, 24), (15, 27)], [(34, 24), (32, 27)]]:
        c.ligne("#8d7d68", pts)
    c.forme(poly((23, 13), (28, 18), (23, 25), (19, 18)), "#fff3b8", "#ffd25a", "#e39a33")
    for x in (3, 40):
        c.forme(rect(x + 1, 33, x + 3, 38), "#fff6c8", "#ffd96a", "#f2a83c")
        c.ligne(TRAIT, [(x + 1, 31), (x + 3, 31)])
    return c.im


def cerisiers():
    c = Case(48, 56)
    def scene(x, y):
        for cx, cy, r in [(17, 38, 4), (31, 36, 5), (24, 41, 3)]:
            if disque(x, y, cx, cy, r): return "#ff9fc8" if (x + y) % 5 else "#ffd3e6"
            if x in (cx, cx + 1) and cy + r <= y <= 47: return "#7a4a4a"
        if y > 46: return "#ffb9d3" if (x * 3 + y * 5) % 11 == 0 else "#8fd08a"
        return bandes((30, "#ffeef4"), (36, "#ffdbe8"), (60, "#ffc9dd"))(y)
    c.fenetre(arche(13, 17, 34, 53), scene)
    bois = ("#b77f66", "#8f5b4c", "#6b4040")
    c.forme(ensemble(poly((5, 53), (8, 42), (8, 28), (12, 18), (16, 20), (13, 30), (13, 43), (13, 53)),
                     poly((42, 53), (39, 42), (39, 28), (35, 18), (31, 20), (34, 30), (34, 43), (34, 53))), *bois)
    c.pt(bois[2], (10, 34), (10, 35), (9, 44), (10, 45), (37, 32), (37, 33), (38, 46), (37, 47))
    rose = ("#ffd9e8", "#ff9cc4", "#d9669a")
    for r in [(2, 14, 15, 27), (32, 14, 45, 27), (7, 7, 22, 21), (25, 7, 40, 21), (15, 3, 32, 18)]:
        c.forme(rond(*r), *rose, trait="#8f3f66")
    for k, (x, y) in enumerate([(5, 18), (9, 23), (12, 11), (17, 15), (21, 7), (26, 12), (30, 6), (35, 12), (38, 20), (41, 23), (23, 15), (33, 16)]):
        c.dessin(x - 1, y - 1, FLEUR, {"p": "#fff0f6" if k % 2 else "#ffc4dc", "y": "#ffd86a"})
    for x, y in [(12, 28), (36, 28), (18, 22), (29, 21)]:
        c.pt("#ff9cc4", (x, y), (x + 1, y)); c.pt("#d9669a", (x, y + 1))
    c.pt("#ff9cc4", (4, 53), (15, 53), (31, 52), (44, 53))
    return c.im


def brumes():
    c = Case(48, 56)
    def scene(x, y):
        for cx, haut, t in [(17, 26, "#7d6aa6"), (29, 24, "#6c5a96"), (23, 32, "#9a88c2")]:
            if abs(x - cx) <= 1 and y >= haut: return t
            if y in (haut + 6, haut + 7) and 0 < (x - cx) * (1 if cx != 29 else -1) <= 4 - (y - haut - 6): return t
        if y in (40, 41, 46, 47) and (x + y // 3) % 9 < 7: return "#e6dcfa"
        return bandes((32, "#a793d6"), (40, "#c1b1e6"), (60, "#d3c7f0"))(y)
    c.fenetre(poly((14, 53), (13, 36), (17, 27), (24, 22), (31, 27), (34, 36), (33, 53)), scene)
    bois = ("#8b7391", "#64506f", "#46364f")
    trait = "#2b2033"
    # Deux arbres morts dont les branches se rejoignent.
    c.forme(ensemble(poly((4, 53), (8, 44), (7, 30), (12, 21), (22, 15), (25, 18), (17, 26), (13, 36), (14, 53)),
                     poly((43, 53), (39, 45), (40, 30), (35, 21), (26, 14), (23, 18), (30, 26), (34, 36), (33, 53)),
                     poly((8, 31), (2, 24), (2, 19), (5, 23), (10, 27)), poly((40, 30), (45, 22), (44, 17), (42, 22), (37, 26)),
                     poly((13, 21), (10, 12), (12, 10), (17, 18)), poly((34, 21), (36, 9), (33, 11), (30, 18))), *bois, trait=trait)
    feuille = ("#ffcb7a", "#ea9240", "#b8602e")
    for x, y in [(4, 19), (11, 10), (35, 9), (43, 17)]:
        c.forme(ensemble(rond(x - 4, y - 1, x + 1, y + 4), rond(x - 1, y - 1, x + 4, y + 3), rond(x - 2, y - 5, x + 3, y + 1)), *feuille, trait="#7a3a28")
        c.pt("#ffe2a0", (x - 1, y - 3), (x - 2, y + 1)); c.pt("#b8602e", (x + 1, y), (x, y + 2))
    c.pt("#ea9240", (6, 52), (41, 53), (21, 53)); c.pt("#ffcb7a", (7, 53), (28, 52))
    # La lanterne de spectre, pendue au milieu.
    c.ligne(trait, [(24, 18), (24, 22)])
    c.forme(rect(22, 24, 26, 29), "#ffffff", "#d9c6ff", "#a78be6", trait=trait)
    c.pt("#8a6fd0", (24, 27), (24, 28))
    # Champignons au pied.
    for x in (3, 38):
        c.forme(rond(x, 46, x + 6, 50), "#d9b8ff", "#a673e0", "#7b4bb8", trait=trait)
        c.pt("#efe3ff", (x + 3, 51), (x + 3, 52), (x + 2, 52)); c.pt("#ffffff", (x + 2, 47), (x + 4, 48))
    return c.im


def mines():
    c = Case(48, 56)
    def scene(x, y):
        # Une galerie qui s'enfonce : cadres emboîtés, rails, lueur au fond.
        d = max(abs(x - 23.5) / 1.0, abs(y - 40) / 1.15)
        if y > 46 and (abs(abs(x - 23.5) - (y - 42) * 0.55) < 0.8): return "#c9a26a"
        if y > 46 and y % 3 == 0 and abs(x - 23.5) < (y - 42) * 0.8: return "#6b452f"
        if d < 3: return "#ffd98a"
        if d < 5: return "#e8925a"
        if d < 7: return "#8a4d38"
        return "#4a2f33" if d < 9 else "#33222b"
    c.fenetre(rect(12, 25, 35, 53), scene)
    # L'éboulis autour de l'étai.
    c.forme(poly((1, 53), (2, 40), (6, 30), (8, 20), (15, 12), (24, 9), (33, 11), (40, 18), (43, 30), (46, 41), (46, 53)),
            "#a39a9c", "#7a7178", "#5a525c", creux=rect(8, 21, 39, 55))
    for pts in [[(12, 18), (16, 15)], [(27, 13), (32, 16)], [(3, 45), (6, 43)], [(42, 40), (45, 44)], [(20, 12), (22, 16)]]:
        c.ligne("#4f4751", pts)
    for x, y, t in [(18, 14, "#ffb35c"), (34, 15, "#6fe0d0"), (4, 38, "#ffb35c"), (44, 47, "#6fe0d0")]:
        c.dessin(x - 1, y - 1, [".a.", "aba", ".a."], {"a": t, "b": "#ffffff"})
    bois = ("#e0a868", "#b57a42", "#83522f")
    c.forme(rect(8, 24, 12, 53), *bois); c.forme(rect(35, 24, 39, 53), *bois)
    c.forme(rect(5, 19, 42, 24), *bois)
    c.forme(poly((13, 25), (18, 25), (13, 30)), *bois); c.forme(poly((34, 25), (29, 25), (34, 30)), *bois)
    c.pt("#5b3826", (7, 21), (40, 21), (10, 34), (10, 35), (37, 42), (37, 43), (20, 22), (21, 22), (28, 21), (29, 21))
    # La lanterne du porion.
    c.ligne(TRAIT, [(23, 25), (23, 27)])
    c.forme(rect(21, 28, 25, 32), "#fff6c0", "#ffcb4d", "#f0913a")
    return c.im


def givre():
    c = Case(48, 56)
    def scene(x, y):
        for cx, haut, k in [(18, 34, 1.1), (30, 30, 1.0), (24, 40, 1.4)]:
            if y >= haut and abs(x - cx) <= (y - haut) * k * 0.7:
                return "#ffffff" if y - haut < 4 else "#8fb4e8" if x > cx else "#b9d6f7"
        if (x * 7 + y * 11) % 37 == 0: return "#ffffff"
        return bandes((30, "#4a78c8"), (38, "#6fa0e4"), (60, "#a9d0fa"))(y)
    c.fenetre(poly((14, 53), (14, 32), (24, 20), (33, 32), (33, 53)), scene)
    glace = ("#ffffff", "#a9d8ff", "#6aa3e8")
    trait = "#2f5591"
    # Des lames de glace dressées, la plus haute au milieu.
    c.forme(ensemble(poly((7, 53), (7, 28), (10, 17), (14, 28), (14, 53)), poly((40, 53), (40, 28), (37, 14), (33, 28), (33, 53))), *glace, trait=trait)
    c.forme(poly((8, 32), (24, 3), (39, 32), (34, 33), (24, 20), (13, 33)), *glace, trait=trait)
    c.forme(ensemble(poly((1, 53), (3, 38), (7, 47), (7, 53))), *glace, trait=trait)
    c.forme(ensemble(poly((40, 53), (41, 44), (45, 35), (46, 53))), *glace, trait=trait)
    c.ligne("#ffffff", [(24, 7), (17, 20)]); c.ligne("#6aa3e8", [(25, 8), (31, 21)])
    c.ligne("#dff1ff", [(10, 24), (10, 48)]); c.ligne("#dff1ff", [(36, 24), (36, 48)])
    # Glaçons et congère.
    for x, l in [(18, 4), (21, 3), (27, 3), (30, 5)]:
        y = 20 + abs(x - 24) + 2
        c.ligne("#e8f6ff", [(x, y), (x, y + l)])
    c.forme(ensemble(rond(2, 48, 17, 57), rond(31, 48, 46, 57)), "#ffffff", "#eaf5ff", "#bcd6f2", trait="#6f93c4")
    c.dessin(21, 10, ["..a..", "a.a.a", ".aaa.", "a.a.a", "..a.."], {"a": "#3f78c9"})
    return c.im


def rivage():
    c = Case(48, 56)
    def scene(x, y):
        if disque(x, y, 28, 33, 3): return "#fff3b0"
        if y > 47 + ((x // 4) % 2): return "#f3d79a"
        if y == 47: return "#ffffff"
        if y > 37:
            if 17 <= x <= 22 and y in (38, 39): return "#8a5732"
            return "#ffffff" if (x + y * 3) % 13 == 0 else "#22b8b0" if y > 42 else "#36cfc2"
        if x == 20 and 31 <= y <= 38: return "#8a5732"
        if 21 <= x <= 20 + (y - 31) and 31 <= y <= 36: return "#ff7d6b"
        return bandes((32, "#8fe9f0"), (60, "#c4f6ee"))(y)
    c.fenetre(rond(12, 25, 35, 57), scene)
    # Un anneau de corail coiffé d'une grande coquille.
    corail = ("#ffb7a3", "#ff7d6b", "#cf4e55")
    c.forme(ensemble(rond(6, 19, 41, 62)), *corail, trait="#7d2b42", creux=ensemble(rond(12, 25, 35, 57), rect(0, 54, 48, 56)))
    c.forme(ensemble(poly((8, 34), (2, 27), (1, 20), (4, 20), (5, 25), (7, 21), (9, 22), (8, 27), (11, 30))), *corail, trait="#7d2b42")
    c.forme(ensemble(poly((39, 34), (45, 28), (46, 22), (43, 22), (42, 26), (40, 20), (38, 21), (39, 27), (36, 30))), *corail, trait="#7d2b42")
    c.forme(ensemble(poly((24, 25), (13, 16), (14, 9), (19, 5), (24, 4), (29, 5), (34, 9), (35, 16)), rect(21, 24, 27, 27)), "#ffffff", "#ffe6c9", "#e9b892", trait="#8a5a50")
    for x in (16, 20, 24, 28, 32):
        c.ligne("#dba27f", [(24, 23), (x, 8 + abs(x - 24) // 2)])
    for x, y in [(9, 40), (8, 46), (38, 38), (40, 47), (14, 26), (33, 26)]:
        c.pt("#ffe3da", (x, y), (x + 1, y)); c.pt("#cf4e55", (x + 1, y + 1))
    c.forme(rond(21, 24, 26, 29), "#ffffff", "#d9fff8", "#8fe0d6", trait="#3a7d80")
    # Étoile de mer et algues au pied.
    c.forme(ensemble(rect(3, 44, 4, 53), rect(6, 47, 7, 53)), "#7fe0a0", "#3fae7a", "#2a7d62", trait="#1f5a50")
    c.forme(poly((41, 43), (43, 47), (47, 47), (44, 50), (45, 54), (41, 51), (37, 54), (38, 50), (35, 47), (39, 47)), "#fff0a8", "#ffc94d", "#e0913a", trait="#7a4630")
    return c.im


def astral():
    c = Case(48, 56)
    etoiles = {(17, 28), (29, 24), (21, 35), (31, 37), (25, 43), (18, 45), (27, 31), (22, 24), (30, 45), (15, 37)}
    def scene(x, y):
        a = math.atan2(y - 35, x - 23.5) + math.hypot(x - 23.5, y - 35) * 0.42
        if (x, y) in etoiles: return "#ffffff"
        s = math.sin(a * 2)
        if disque(x, y, 23.5, 35, 2): return "#fff2c0"
        return "#8a5ce0" if s > 0.75 else "#5a3aa8" if s > 0.1 else "#38267a" if s > -0.6 else "#241a58"
    c.fenetre(rond(11, 22, 36, 48), scene)
    # Un croissant de lune qui flotte au-dessus d'un socle d'étoiles.
    c.forme(rond(5, 15, 42, 52), "#fff8d8", "#f6d77a", "#d29a48", trait="#5a3a6a", creux=rond(11, 22, 36, 48))
    for x, y in [(8, 30), (9, 39), (37, 24), (39, 38), (20, 18), (30, 18), (24, 50)]:
        c.pt("#c98f4a", (x, y), (x + 1, y)); c.pt("#fff8d8", (x, y + 1))
    c.dessin(20, 7, ETOILE, {"a": "#ffe28a", "b": "#ffffff"})
    c.forme(poly((23, 3), (26, 9), (32, 10), (27, 14), (29, 20), (23, 17), (18, 20), (19, 14), (15, 10), (21, 9)), "#ffffff", "#ffe28a", "#eab04d", trait="#5a3a6a")
    for x, y in [(3, 11), (43, 9), (2, 25), (45, 22)]:
        c.dessin(x - 1, y - 1, [".a.", "aba", ".a."], {"a": "#c79bff", "b": "#ffffff"})
    c.forme(poly((13, 53), (17, 50), (30, 50), (34, 53)), "#b7a3f0", "#7d66c8", "#53418f", trait="#2f2360")
    return c.im


# ─── La Pierre des songes ─────────────────────────────────────────────

LUNE = [".aaa.", "aa...", "aa...", "aa..a", ".aaa."]
PIERRE = ("#cfc2ee", "#9a88cc", "#6b5a9c")
CERNE = "#2f2450"


def socle(c, x0, x1, y=61):
    c.forme(poly((x0, y), (x0 + 2, y - 3), (x1 - 2, y - 3), (x1, y)), "#b9aedb", "#8172b0", "#5a4c88", trait=CERNE)


def flamme(c, x, y):
    c.dessin(x, y, ["..a..", ".aa..", ".aba.", "abbba", "abwba", ".www."], {"a": "#4fc79a", "b": "#9ff0c8", "w": "#ffffff"})


def cristal(c, x, bas, l, h, pente=0):
    c.forme(poly((x - l, bas), (x - l + pente, bas - h + l), (x + pente, bas - h), (x + l + pente, bas - h + l), (x + l, bas)), "#e6fbff", "#6fc8ff", "#2f86d8", trait="#1d3f7d")
    c.ligne("#ffffff", [(x - l + 1 + pente, bas - h + l + 1), (x - l + 1, bas - 2)])


def oeil(c, x, y, r):
    c.forme(poly((x - r - 4, y), (x - r // 2, y - r + 1), (x + r // 2, y - r + 1), (x + r + 4, y), (x + r // 2, y + r - 1), (x - r // 2, y + r - 1)), "#ffffff", "#f6e9ff", "#c9a8ea", trait="#3a1450")
    c.forme(rond(x - r + 3, y - r + 3, x + r - 3, y + r - 3), "#ff8ad8", "#d93fb0", "#8f1f86", trait="#3a1450")
    c.ligne("#1a0a28", [(x, y - r + 4), (x, y + r - 4)]); c.pt("#ffffff", (x - 1, y - 1))


def eveil1():
    c = Case(48, 64)
    socle(c, 15, 33)
    c.forme(arche(18, 42, 30, 57), *PIERRE, trait=CERNE)
    c.dessin(22, 46, LUNE, {"a": "#fff0b8"})
    c.pt("#fff0b8", (26, 53), (22, 54))
    return c.im


def eveil2():
    """La Crypte : la stèle se creuse d'une niche où brûle un feu follet vert."""
    c = Case(48, 64)
    socle(c, 11, 37)
    c.forme(poly((13, 57), (13, 40), (16, 36), (24, 28), (32, 36), (35, 40), (35, 57)), *PIERRE, trait=CERNE)
    c.fenetre(arche(19, 40, 29, 57), lambda x, y: "#163c3a" if y < 50 else "#1f5a50")
    flamme(c, 22, 48)
    c.dessin(22, 32, LUNE, {"a": "#fff0b8"})
    for x, y in [(13, 45), (14, 46), (13, 47), (34, 52), (35, 53), (34, 54), (16, 57), (15, 56), (32, 57), (12, 58), (36, 59)]:
        c.pt("#6fd6a0", (x, y)); c.pt("#3c8f72", (x, y + 1))
    return c.im


def eveil3():
    """Les Grottes : des cristaux bleus percent la pierre et l'écartent."""
    c = Case(48, 64)
    cristal(c, 24, 48, 5, 32); cristal(c, 14, 54, 4, 27, -4); cristal(c, 34, 54, 4, 29, 4)
    socle(c, 7, 41)
    c.forme(poly((11, 57), (11, 46), (17, 40), (22, 43), (26, 39), (32, 42), (37, 47), (37, 57)), *PIERRE, trait=CERNE)
    c.fenetre(arche(19, 45, 29, 57), lambda x, y: "#163c3a" if y < 51 else "#1f5a50")
    flamme(c, 22, 50)
    cristal(c, 8, 60, 2, 9, -1); cristal(c, 40, 60, 3, 12, 1); cristal(c, 35, 60, 2, 7)
    return c.im


def eveil4():
    """La Nef : une arche dorée porte une grande étoile au-dessus des cristaux."""
    c = Case(48, 64)
    cristal(c, 13, 54, 4, 24, -3); cristal(c, 35, 54, 4, 24, 3)
    or_ = ("#fff6c8", "#ffcf5c", "#d2913a")
    c.forme(arche(10, 17, 38, 58), *or_, trait="#6b3f2a", creux=arche(15, 22, 33, 58))
    c.fenetre(arche(16, 23, 32, 58), lambda x, y: "#ffffff" if (x * 5 + y * 7) % 41 == 0 else "#2b2b70" if y < 38 else "#4a3f9a")
    socle(c, 6, 42)
    cristal(c, 24, 58, 4, 19)
    flamme(c, 17, 52); flamme(c, 27, 52)
    c.forme(poly((24, 3), (27, 11), (35, 12), (29, 17), (31, 25), (24, 20), (17, 25), (19, 17), (13, 12), (21, 11)), "#ffffff", "#ffe07a", "#eaa53f", trait="#6b3f2a")
    c.pt("#fff6c8", (12, 40), (36, 40), (12, 48), (36, 48))
    cristal(c, 6, 60, 2, 9, -1); cristal(c, 42, 60, 2, 10, 1)
    return c.im


def eveil5():
    """L'Insomnie : la pierre ouvre un œil qui ne se ferme plus, sous des cornes d'or."""
    c = Case(48, 64)
    cristal(c, 10, 56, 4, 22, -4); cristal(c, 38, 56, 4, 22, 4)
    nuit = ("#b06ae0", "#6a35a0", "#421f70")
    or_ = ("#fff6c8", "#ffcf5c", "#d2913a")
    c.forme(poly((13, 22), (6, 16), (4, 4), (11, 11), (18, 15)), *or_, trait="#6b3f2a")
    c.forme(poly((35, 22), (42, 16), (44, 4), (37, 11), (30, 15)), *or_, trait="#6b3f2a")
    c.forme(poly((12, 58), (9, 42), (8, 28), (13, 17), (24, 12), (35, 17), (40, 28), (39, 42), (36, 58)), *nuit, trait="#1f0f38")
    oeil(c, 24, 30, 10)
    for x, y, d in [(16, 18, -1), (24, 15, 0), (32, 18, 1)]:
        c.ligne("#ff9ae0", [(x, y), (x + d, y - 2)])
    socle(c, 6, 42)
    c.fenetre(arche(20, 45, 28, 57), lambda x, y: "#163c3a"); flamme(c, 22, 50)
    c.forme(poly((24, 3), (26, 7), (30, 8), (27, 10), (28, 14), (24, 12), (20, 14), (21, 10), (18, 8), (22, 7)), "#ffffff", "#ffe07a", "#eaa53f", trait="#6b3f2a")
    cristal(c, 7, 60, 2, 10, -1); cristal(c, 41, 60, 2, 10, 1)
    c.pt("#ff9ae0", (14, 44), (15, 48), (33, 45), (32, 50))
    return c.im


def eveil6():
    """Le Sans fond : la pierre se brise et flotte autour d'un puits de ciel ; les cinq songes tournent autour."""
    c = Case(48, 64)
    noir = ("#7f8fd8", "#37407f", "#1f2450")
    trait = "#0d1030"
    def vide(x, y):
        a = math.atan2(y - 28, x - 24) + math.hypot(x - 24, (y - 28) * 0.8) * 0.4
        if (x * 13 + y * 7) % 47 == 0: return "#ffffff"
        s = math.sin(a * 2)
        return "#5fe8ff" if s > 0.88 else "#2f8fd8" if s > 0.55 else "#1d3f9a" if s > -0.1 else "#101a52"
    c.fenetre(rond(10, 10, 38, 47), vide)
    # Quatre éclats de la pierre d'origine tiennent encore ensemble autour du vide.
    c.forme(poly((24, 1), (31, 7), (27, 13), (21, 13), (17, 7)), *noir, trait=trait)
    c.forme(poly((4, 22), (13, 9), (14, 18), (11, 27), (11, 38), (6, 34)), *noir, trait=trait)
    c.forme(poly((44, 22), (35, 9), (34, 18), (37, 27), (37, 38), (42, 34)), *noir, trait=trait)
    c.forme(poly((10, 42), (18, 45), (24, 49), (30, 45), (38, 42), (34, 51), (24, 57), (14, 51)), *noir, trait=trait)
    oeil(c, 24, 28, 7)
    c.dessin(22, 4, LUNE, {"a": "#fff0b8"})
    c.dessin(5, 24, ["a", "a", "b", "a", "a"], {"a": "#5fe8ff", "b": "#ffffff"}); c.dessin(41, 24, ["a", "a", "b", "a", "a"], {"a": "#5fe8ff", "b": "#ffffff"})
    # Les songes éveillés, un feu, un cristal, une étoile et une lune autour.
    flamme(c, 1, 42); cristal(c, 44, 48, 2, 8)
    c.dessin(1, 5, ETOILE, {"a": "#ffcf5c", "b": "#ffffff"}); c.dessin(41, 4, LUNE, {"a": "#d9a8ff"})
    socle(c, 13, 35, 62)
    c.pt("#5fe8ff", (24, 60), (20, 60), (28, 60))
    return c.im


# ─── Les icônes : une forme et une couleur par songe ──────────────────

def icone(songe):
    c = Case(32, 32)
    if songe == "jardin":
        c.forme(arche(7, 3, 24, 26), *PIERRE, trait=CERNE)
        c.forme(poly((3, 29), (6, 25), (25, 25), (28, 29)), "#b9aedb", "#8172b0", "#5a4c88", trait=CERNE)
        c.forme(rond(10, 8, 20, 18), "#fffbe0", "#fff0b8", "#e8cf7a", trait=None)
        c.forme(rond(14, 7, 22, 16), *[PIERRE[1]] * 3, trait=None)
    elif songe == "brumes":
        c.forme(poly((16, 1), (23, 11), (27, 19), (24, 27), (16, 30), (8, 27), (5, 19), (9, 13), (12, 15)), "#9ff0c8", "#4fc79a", "#2a8a74", trait="#123f3c")
        c.forme(poly((16, 13), (21, 20), (20, 26), (16, 28), (12, 26), (11, 20)), "#ffffff", "#d8ffe9", "#9ff0c8", trait=None)
        c.pt("#123f3c", (14, 21), (14, 22), (18, 21), (18, 22))
    elif songe == "abime":
        for x, bas, l, h, p in [(9, 28, 4, 17, -3), (23, 28, 4, 19, 3), (16, 29, 5, 27, 0)]:
            cristal(c, x, bas, l, h, p)
    elif songe == "etoiles":
        c.forme(poly((16, 1), (20, 11), (30, 12), (22, 18), (25, 29), (16, 23), (7, 29), (10, 18), (2, 12), (12, 11)), "#ffffff", "#ffd75c", "#e59a35", trait="#6b3f2a")
    elif songe == "insomnie":
        c.forme(rond(3, 3, 28, 28), "#b06ae0", "#6a35a0", "#421f70", trait="#1f0f38")
        oeil(c, 15, 16, 9)
    else:
        def vide(x, y):
            a = math.atan2(y - 15.5, x - 15.5) + math.hypot(x - 15.5, y - 15.5) * 0.45
            if disque(x, y, 15.5, 15.5, 2): return "#ffffff"
            s = math.sin(a * 2)
            return "#5fe8ff" if s > 0.7 else "#2f8fd8" if s > 0.2 else "#1d3f9a" if s > -0.4 else "#101a52"
        c.fenetre(rond(5, 5, 26, 26), vide)
        c.forme(rond(2, 2, 29, 29), "#7f8fd8", "#37407f", "#1f2450", trait="#0d1030", creux=rond(6, 6, 25, 25))
        for x, y in [(15, 3), (3, 15), (28, 15), (15, 28)]:
            c.pt("#5fe8ff", (x, y), (x + 1, y))
    return c.im


def reduire(im):
    """La Pierre telle qu'on la voit au Bourg, ramenée dans une icône de 32 px."""
    im = im.crop(im.getbbox())
    k = min(1.0, 32 / max(im.size))
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.NEAREST if k == 1 else Image.BOX)
    c = Image.new("RGBA", (32, 32))
    c.paste(im, ((32 - im.width) // 2, 32 - im.height))
    # Contours nets : pas de pixels à demi transparents.
    c.putalpha(c.getchannel("A").point(lambda a: 255 if a > 110 else 0))
    return c


def planche(images):
    l, h = images[0].size
    im = Image.new("RGBA", (l * len(images), h))
    for k, x in enumerate(images):
        im.paste(x, (k * l, 0))
    return im


if __name__ == "__main__":
    os.makedirs(SORTIE, exist_ok=True)
    eveils = [eveil1(), eveil2(), eveil3(), eveil4(), eveil5(), eveil6()]
    planche([globals()[n]() for n in PORTAILS]).save(os.path.join(SORTIE, "portails.png"))
    planche(eveils).save(os.path.join(SORTIE, "pierre.png"))
    planche([icone(s) for s in PIERRES]).save(os.path.join(SORTIE, "icones.png"))
    planche([reduire(e) for e in eveils]).save(os.path.join(SORTIE, "eveils.png"))
