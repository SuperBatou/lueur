"""Royaumes étendus (v0.8) : les nouveaux gisements, recolorés depuis les images déjà présentes dans public/assets.

Écrit public/assets/etendu/objets.png (une planche, coordonnées affichées) et etendu/filons.png (veine de lueur des Mines).
Usage : python -I tools/etendu.py  (depuis la racine du projet)
"""
import os
import sys
from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(sys.argv[0])))
A = os.path.join(RACINE, "public", "assets")


def lire(chemin):
    return Image.open(os.path.join(A, chemin)).convert("RGBA")


def lum(r, g, b):
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255


def recolorer(im, hexa, force=1.0, base=0.45, gain=0.9):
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


def paillettes(im, couleur, points):
    px = im.load()
    for x, y in points:
        if 0 <= x < im.width and 0 <= y < im.height and px[x, y][3]:
            px[x, y] = (*couleur, 255)
    return im


# (nom, image source, rectangle, couleur, force, échelle)
SPRITES = [
    ("chene_dore", "solaria/ext_obj2", (0, 192, 32, 32), "#ffcf5a", 0.75, 1),
    ("fleur_lueur", "solaria/ext_obj2", (144, 144, 16, 16), "#fff3a0", 0.9, 1),
    ("cerisier_eternel", "sprout/biome_cerisiers", (112, 0, 48, 48), "#f4ecff", 0.8, 1),
    ("ruche_royale", "sprout/ruche", (0, 0, 32, 32), "#ffd34d", 0.6, 1),
    ("cocon_lune", "sprout/toiles", (54, 37, 20, 23), "#bfe0ff", 0.9, 1),
    ("souche_ambre", "sprout/brumes_arbres", (102, 78, 22, 18), "#ffb347", 0.8, 1),
    ("glacier", "toundra/roches", (0, 0, 16, 16), "#7fb8ff", 0.9, 2),
    ("pin_aurore", "toundra/hiver", (96, 0, 48, 48), "#8ff5d2", 0.7, 1),
    ("recif_corail", "sprout/rochers", (0, 48, 16, 16), "#ff8a7a", 0.85, 1),
    ("epave_doree", "solaria/plage_obj1", (192, 192, 48, 32), "#e8c060", 0.55, 1),
    ("grand_meteore", "sprout/rochers", (32, 0, 16, 16), "#4d5a85", 1.0, 2),
    ("nebuleuse", "sprout/bois_champignons", (16, 64, 16, 16), "#ff9fe8", 0.85, 1),
]


def planche():
    morceaux = []
    for nom, src, (x, y, l, h), couleur, force, echelle in SPRITES:
        im = recolorer(lire(src + ".png").crop((x, y, x + l, y + h)), couleur, force)
        if echelle != 1:
            im = im.resize((l * echelle, h * echelle), Image.NEAREST)
        if nom == "grand_meteore":
            paillettes(im, (127, 227, 255), [(12, 14), (18, 18), (22, 12), (10, 22), (16, 10), (20, 22)])
        if nom == "glacier":
            paillettes(im, (230, 248, 255), [(10, 8), (20, 12), (14, 20)])
        morceaux.append((nom, im))
    # Rangée simple, chaque sprite calé en haut ; largeur totale = somme des largeurs.
    largeur = sum(im.width for _, im in morceaux)
    hauteur = max(im.height for _, im in morceaux)
    out = Image.new("RGBA", (largeur, hauteur))
    x = 0
    coords = {}
    for nom, im in morceaux:
        out.paste(im, (x, 0))
        coords[nom] = (x, 0, im.width, im.height)
        x += im.width
    return out, coords


def filons():
    """Veine de lueur : le cœur de cristal des Mines repeint en or blanc (cadre plein, puis épuisé)."""
    f = lire("s4m/filons.png")
    plein = recolorer(f.crop((12 * 16, 0, 13 * 16, 16)), "#fff1a8", 0.8)
    vide = f.crop((12 * 16, 16, 13 * 16, 32))
    out = Image.new("RGBA", (32, 16))
    out.paste(plein, (0, 0))
    out.paste(vide, (16, 0))
    return out


# Meubles de l'Aube (v0.9) : (id, cadre source dans sprout/meubles.png, couleur, force).
# Les cadres sont copiés dans etendu/meubles.png (48 px) et etendu/meubles_icones.png (32 px), dans cet ordre.
MEUBLES_AUBE = [
    ("lampadaire_lueur", 23, "#9ff0ff", 0.7),
    ("banc_dore", 24, "#ffd36b", 0.65),
    ("grande_table_doree", 51, "#ffcf5a", 0.4),
    ("fauteuil_lune", 47, "#c9dcff", 0.75),
    ("lit_lune", 45, "#bcd4ff", 0.6),
    ("tapis_aurore", 58, "#8ff5d2", 0.65),
    ("ruche_doree", 15, "#ffd34d", 0.6),
    ("jardiniere_eternelle", 27, "#f4ecff", 0.7),
    ("lampe_lueur", 41, "#9ff0ff", 0.85),
    ("horloge_etoilee", 52, "#7d8cff", 0.6),
    ("banniere_lueur", 32, "#9ff0ff", 0.6),
    ("puits_corail", 34, "#ff8a7a", 0.55),
    ("pierre_insomnie", 21, "#8f6bff", 0.8),
]


def meubles():
    """Les meubles de l'Aube, recolorés depuis les meubles existants, avec quelques paillettes."""
    grand, petit = lire("sprout/meubles.png"), lire("icones/meubles.png")
    n = len(MEUBLES_AUBE)
    g, p = Image.new("RGBA", (48 * n, 48)), Image.new("RGBA", (32 * n, 32))
    for i, (_, cadre, couleur, force) in enumerate(MEUBLES_AUBE):
        a = recolorer(grand.crop((cadre * 48, 0, cadre * 48 + 48, 48)), couleur, force)
        b = recolorer(petit.crop((cadre * 32, 0, cadre * 32 + 32, 32)), couleur, force)
        paillettes(a, (255, 255, 240), [(14 + (i * 7) % 20, 20 + (i * 5) % 18), (30 - (i * 3) % 12, 30 + (i * 2) % 12)])
        g.paste(a, (48 * i, 0))
        p.paste(b, (32 * i, 0))
    return g, p


def ailes():
    """Les ailes du moulin des automates (on efface la petite flèche collée à droite de la planche)."""
    im = lire("solaria/moulin.png").crop((136, 8, 256, 135))
    px = im.load()
    for y in range(66, 86):
        for x in range(100, 112):
            px[x, y] = (0, 0, 0, 0)
    return im


if __name__ == "__main__":
    os.makedirs(os.path.join(A, "etendu"), exist_ok=True)
    ailes().save(os.path.join(A, "etendu", "ailes.png"))
    g, p = meubles()
    g.save(os.path.join(A, "etendu", "meubles.png"))
    p.save(os.path.join(A, "etendu", "meubles_icones.png"))
    im, coords = planche()
    im.save(os.path.join(A, "etendu", "objets.png"))
    filons().save(os.path.join(A, "etendu", "filons.png"))
    for nom, c in coords.items():
        print(nom, c)
