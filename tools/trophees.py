"""Trophées de Gloire (v1.7) : cinq coupes dessinées ici, pixel par pixel (aucun pack d'assets).
Écrit public/assets/succes/trophees.png (cases de 48 px, pied en bas) et trophees_icones.png (cases de 32 px).
Lancer : python3 tools/trophees.py"""
import os
from PIL import Image

SORTIE = os.path.join(os.path.dirname(__file__), "..", "public", "assets", "succes")
# k contour, 1 ombre, 2 base, 3 clair, 4 reflet, p/q/r socle (ombre, base, clair), g gemme, h reflet de gemme
COUPE = """
....kkkkkkkkkk....
...k3444433332k...
.kkk2222222221kkk.
k33k3443333221k22k
k3.k3433332221k.2k
k3.k3433gg2221k.2k
k22k343ghgg221k21k
.k2k334gggg211k1k.
..kkk333gg2211kk..
....k33322211k....
.....k332211k.....
......kk22kk......
.......k31k.......
.......k31k.......
......k3321k......
.....k332211k.....
....kkkkkkkkkk....
....krrrqqqqpk....
....krqqqqqppk....
...kkkkkkkkkkkk...
...krrqqqqqqppk...
...kkkkkkkkkkkk...
""".strip("\n").split("\n")
# Une étoile (ou une flamme) posée au-dessus des plus belles coupes.
ETOILE = """
....kk....
...k43k...
kkkk33kkkk
k43333332k
.k333322k.
..k3322k..
.k332232k.
.k32kk22k.
.kkk..kkk.
""".strip("\n").split("\n")

TROPHEES = [  # contour, ombre, base, clair, reflet, gemme, reflet de gemme, étoile ?, paillettes
    ("bronze", "#4a2618", "#8f4a26", "#bd6c36", "#dc9450", "#f6c58a", "#7d3b52", "#c96f86", False, None),
    ("argent", "#2f3444", "#6d7890", "#98a4ba", "#c3cddd", "#f4f8ff", "#3f6fc4", "#9fc6ff", False, None),
    ("or", "#5a3410", "#b8741c", "#e6a92c", "#f8d358", "#fff6b8", "#b32c3c", "#ff8f8f", True, None),
    ("cristal", "#2c2a5e", "#5a6fd0", "#7fb4f0", "#b4e6ff", "#ffffff", "#a04ad0", "#eab0ff", True, "#dff6ff"),
    ("lueur", "#553a12", "#d99a34", "#ffd86a", "#fff0a8", "#ffffff", "#22b8a8", "#b8fff0", True, "#fff6c4"),
]

def hexa(c, a=255):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (a,)

def poser(im, dessin, x0, y0, pal):
    for y, ligne in enumerate(dessin):
        for x, c in enumerate(ligne):
            if c != ".":
                im.putpixel((x0 + x, y0 + y), pal[c])

def coupe(t):
    _, k, c1, c2, c3, c4, g, h, etoile, paillettes = t
    pal = {"k": hexa(k), "1": hexa(c1), "2": hexa(c2), "3": hexa(c3), "4": hexa(c4), "g": hexa(g), "h": hexa(h),
           "p": hexa("#4a322a"), "q": hexa("#6e4c3c"), "r": hexa("#94705a")}
    im = Image.new("RGBA", (24, 32), (0, 0, 0, 0))
    poser(im, COUPE, 3, 10, pal)
    if etoile:
        poser(im, ETOILE, 7, 2, pal)
    if paillettes:
        for x, y in [(1, 8), (22, 5), (20, 1), (3, 2), (0, 22), (23, 21)]:
            im.putpixel((x, y), hexa(paillettes))
            for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
                if (x + y) % 2 and 0 <= x + dx < 24 and 0 <= y + dy < 32:
                    im.putpixel((x + dx, y + dy), hexa(paillettes, 130))
    return im

if __name__ == "__main__":
    os.makedirs(SORTIE, exist_ok=True)
    grand = Image.new("RGBA", (48 * len(TROPHEES), 48), (0, 0, 0, 0))
    petit = Image.new("RGBA", (32 * len(TROPHEES), 32), (0, 0, 0, 0))
    for i, t in enumerate(TROPHEES):
        im = coupe(t)
        grand.paste(im, (i * 48 + 12, 16))
        petit.paste(im, (i * 32 + 4, 0))
    grand.save(os.path.join(SORTIE, "trophees.png"))
    petit.save(os.path.join(SORTIE, "trophees_icones.png"))
    print("trophées :", ", ".join(t[0] for t in TROPHEES))
