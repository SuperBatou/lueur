"""Plaine Astrale (v0.7) : planches dérivées des images déjà importées dans public/assets (aucune archive lue).

Sol : le gabarit Sprout « sol_astral » repeint en prairie de nuit. Objets : rochers et champignons Sprout recolorés.
Feu follet : dessiné ici, pixel par pixel (4 cadres de 16 px).
Usage : python -I tools/astral.py  (depuis la racine du projet)
"""
import colorsys
import os
import sys
from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(sys.argv[0])))
A = os.path.join(RACINE, "public", "assets")


def lire(chemin):
    return Image.open(os.path.join(A, chemin)).convert("RGBA")


def ecrire(chemin, im):
    sortie = os.path.join(A, chemin)
    os.makedirs(os.path.dirname(sortie), exist_ok=True)
    im.save(sortie)
    print("écrit", chemin, im.size)


def lum(r, g, b):
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255


def recolorer(im, hexa, force=1.0, base=0.45, gain=0.9):
    """Recolore en gardant les nuances (clair → clair)."""
    r0, g0, b0 = int(hexa[1:3], 16), int(hexa[3:5], 16), int(hexa[5:7], 16)
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            k = base + gain * lum(r, g, b)
            nr, ng, nb = min(255, int(r0 * k)), min(255, int(g0 * k)), min(255, int(b0 * k))
            px[x, y] = (int(r + (nr - r) * force), int(g + (ng - g) * force), int(b + (nb - b) * force), a)
    return out


def degrade(stops, t):
    t = max(0.0, min(1.0, t))
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 0
            return tuple(int(c0[i] + (c1[i] - c0[i]) * u) for i in range(3))
    return stops[-1][1]


def hexa(h):
    return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16))


# Herbe de nuit : du bleu nuit au lilas ; falaise : indigo profond.
HERBE = [(0.0, hexa("#1a1636")), (0.35, hexa("#2f2860")), (0.6, hexa("#463d85")), (1.0, hexa("#8f82d6"))]
FALAISE = [(0.0, hexa("#120f26")), (0.5, hexa("#2b2452")), (1.0, hexa("#5c5196"))]


def sol_de_nuit():
    im = lire("sprout/sol_astral.png")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            l = lum(r, g, b)
            if 0.18 < h < 0.45:            # l'herbe (verts)
                c = degrade(HERBE, (l - 0.3) / 0.5)
            elif h < 0.15 and s > 0.25:    # la terre des bords (bruns, ocres) et les fleurs orangées
                c = degrade(FALAISE, (l - 0.2) / 0.6) if s < 0.6 or l < 0.55 else hexa("#ffe9a8")
            elif 0.6 < h < 0.9:            # les fleurs mauves deviennent des étoiles pâles
                c = hexa("#e8f4ff")
            else:
                c = degrade(HERBE, l)
            px[x, y] = (*c, a)
    return im


def case(im, c, l, t=16):
    return im.crop((c * t, l * t, c * t + t, l * t + t))


def objets():
    """Planche de 16 px : 0 amas de quartz, 1 amas épuisé, 2 météorite, 3 météorite refroidie,
    4 champignons astraux, 5 pierre-étoile."""
    rochers = lire("sprout/rochers.png")
    champis = lire("sprout/bois_champignons.png")
    steles = lire("sprout/steles.png")
    planche = Image.new("RGBA", (16 * 6, 16))
    planche.paste(case(rochers, 3, 3), (0, 0))                                   # cristaux mauves d'origine
    planche.paste(recolorer(case(rochers, 0, 2), "#8f7fd6"), (16, 0))           # gravats lilas
    met = recolorer(case(rochers, 2, 0), "#4d5a85", base=0.35, gain=1.1)         # roche sombre, bleu de fer
    p = met.load()
    for (x, y) in [(6, 7), (9, 9), (11, 6), (5, 11), (8, 5)]:                    # paillettes de métal stellaire
        if p[x, y][3]:
            p[x, y] = (127, 227, 255, 255)
    planche.paste(met, (32, 0))
    planche.paste(recolorer(case(rochers, 0, 2), "#3e4770"), (48, 0))
    planche.paste(recolorer(case(champis, 1, 4), "#7fe3ff", force=0.85), (64, 0))
    planche.paste(recolorer(steles.crop((32, 0, 48, 16)), "#6b6496", force=0.95), (80, 0))
    # La pierre-étoile : sa base de sable devient de l'herbe de nuit.
    ps = planche.load()
    for y in range(16):
        for x in range(80, 96):
            r, g, b, a = ps[x, y]
            if a and y >= 12 and r > 150 and r > b + 30:
                ps[x, y] = (*degrade(HERBE, 0.4), a)
    return planche


def decors():
    """Arbres et touffes de l'hiver Sprout repeints en bleu nuit (cases de 16 px, mêmes coordonnées que toundra/hiver.png)."""
    hiver = lire("toundra/hiver.png")
    out = Image.new("RGBA", hiver.size)
    src, dst = hiver.load(), out.load()
    for y in range(hiver.height):
        for x in range(hiver.width):
            r, g, b, a = src[x, y]
            if not a:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            l = lum(r, g, b)
            if 0.05 < h < 0.12 and s > 0.4:     # troncs bruns
                c = degrade(FALAISE, l * 1.2)
            elif l > 0.8:                        # la neige devient une lueur pâle
                c = degrade([(0, hexa("#9f92e8")), (1, hexa("#e9e4ff"))], (l - 0.8) * 5)
            else:                                # le feuillage
                c = degrade([(0, hexa("#1d2150")), (0.5, hexa("#3f3f8f")), (1, hexa("#7f8fe0"))], l)
            dst[x, y] = (*c, a)
    return out


def feu_follet():
    """Quatre cadres : un cœur blanc-or, un halo et une petite flamme qui ondule."""
    cadres = Image.new("RGBA", (64, 16))
    px = cadres.load()
    for f in range(4):
        ox = f * 16
        cx, cy = 7.5, 9.0
        for y in range(16):
            for x in range(16):
                dx, dy = x - cx, y - cy
                d = (dx * dx + dy * dy) ** 0.5
                if d < 2.2:
                    px[ox + x, y] = (255, 251, 226, 255)
                elif d < 3.6:
                    px[ox + x, y] = (255, 226, 140, 255)
                elif d < 5.0:
                    px[ox + x, y] = (224, 176, 255, 150)
        # La flamme : trois pixels qui montent et se balancent.
        balance = [0, 1, 0, -1][f]
        for k, y in enumerate([5, 4, 3, 2]):
            x = int(cx + balance * (k / 3))
            if 0 <= x < 16:
                col = (255, 226, 140, 255) if k < 2 else (224, 176, 255, 200)
                px[ox + x, y] = col
                if k == 0:
                    px[ox + x + 1, y] = col
    return cadres


if __name__ == "__main__":
    ecrire("astral/sol.png", sol_de_nuit())
    ecrire("astral/objets.png", objets())
    ecrire("astral/decors.png", decors())
    ecrire("astral/feu_follet.png", feu_follet())
