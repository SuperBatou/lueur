"""Habitants (v1.0, v1.2, v1.6, v1.10) : Anselme, Ysolde, Élise, Barnabé, Pipette, Margot, Hortense, Tilda et Malo, repeints depuis les héros Charlie et Zoé.

On garde les six images de l'attente face à nous (ligne 0, colonnes 0 à 5) et on change la palette :
cheveux, vêtements, parfois la peau. Écrit public/assets/habitants/<id>.png (6 images de 48 × 48 côte à côte).
Maître Coassin et Brumaille sont repeints depuis la grenouille et le fantôme Sprout ; Sélène est dessinée ici.
Usage : python -I tools/habitants.py  (depuis la racine du projet)
"""
import os
import sys
from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(sys.argv[0])))
A = os.path.join(RACINE, "public", "assets")


def hexa(h):
    return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16))


# Palette d'origine de Charlie : cheveux roux, chemise rose, bretelles bleues.
CHARLIE = {
    "cheveux": [(251, 185, 84), (230, 144, 78), (205, 104, 61)],
    "habit": [(207, 128, 104), (185, 97, 87), (135, 68, 90), (77, 155, 230), (77, 101, 180), (72, 74, 119)],
}
# Palette d'origine de Zoé : cheveux et cape roses.
ZOE = {
    "cheveux": [(240, 79, 120), (195, 36, 84), (131, 28, 93), (87, 41, 63)],
}

HABITANTS = {
    # Le vieux gardien du phare : cheveux blancs, long manteau bleu nuit.
    "anselme": ("charlie.png", {
        **dict(zip(CHARLIE["cheveux"], map(hexa, ["#f4f1ea", "#d6d2cc", "#a8a2a6"]))),
        **dict(zip(CHARLIE["habit"], map(hexa, ["#3e5f86", "#2f4a6c", "#22344d", "#e3c470", "#34506e", "#1b2638"]))),
    }),
    # La runiste d'Outre-mer : cheveux violets, cape d'encre.
    "ysolde": ("zoe.png", dict(zip(ZOE["cheveux"], map(hexa, ["#b48cff", "#7d55d6", "#51359a", "#33245e"])))),
    # La cartographe (v1.6 : repeinte depuis Zoé, pour une vraie silhouette de femme) : cheveux châtains, tenue verte de voyage.
    "elise": ("zoe.png", {
        **dict(zip(ZOE["cheveux"], map(hexa, ["#b0703f", "#8a5230", "#62381f", "#3e2416"]))),
        **dict(zip([(77, 155, 230), (77, 101, 180), (72, 74, 119)], map(hexa, ["#5fae6e", "#3f7f52", "#2c5a3b"]))),
    }),
    # Pipette (v1.6) : une petite fille aux cheveux de blé (montrée plus petite en jeu, échelle 0,75).
    "pipette": ("zoe.png", dict(zip(ZOE["cheveux"], map(hexa, ["#ffd166", "#e8a33d", "#b86b2a", "#6e4220"])))),
    # Le marchand de runes (v1.2) : cheveux gris sel, manteau prune aux bretelles dorées.
    "barnabe": ("charlie.png", {
        **dict(zip(CHARLIE["cheveux"], map(hexa, ["#c9c3bb", "#9d958d", "#6f6862"]))),
        **dict(zip(CHARLIE["habit"], map(hexa, ["#9a4f8c", "#7a3a70", "#552755", "#e8b84a", "#b0802c", "#3a2138"]))),
    }),
    # Port-Fanal (v1.6) : Margot, la mécanicienne des Ateliers : cheveux bruns, chemise claire, salopette orange.
    "margot": ("charlie.png", {
        **dict(zip(CHARLIE["cheveux"], map(hexa, ["#6b4630", "#4e3122", "#331f16"]))),
        **dict(zip(CHARLIE["habit"], map(hexa, ["#efe6d2", "#cdbfa6", "#8f8270", "#e8873a", "#c0642a", "#6e3a1c"]))),
    }),
    # Hortense, l'ancienne marchande de la Grand-Place : cheveux et cape bleu canard.
    "hortense": ("zoe.png", dict(zip(ZOE["cheveux"], map(hexa, ["#62d1c3", "#2f9f98", "#1f6e6d", "#174649"])))),
    # Tilda, la lugeuse de la Toundra : cheveux et cape couleur de braise, pour qu'on la voie de loin sur la neige.
    "tilda": ("zoe.png", dict(zip(ZOE["cheveux"], map(hexa, ["#ff9a4c", "#e0602f", "#a83826", "#5e2322"])))),
    # Malo, le jeune marin du Rivage : cheveux blonds, chemise blanche, salopette bleu marine.
    "malo": ("charlie.png", {
        **dict(zip(CHARLIE["cheveux"], map(hexa, ["#ffe08a", "#e0ad4c", "#a8752f"]))),
        **dict(zip(CHARLIE["habit"], map(hexa, ["#f4f6f8", "#cdd8e4", "#8fa2b8", "#3f78c4", "#2b5493", "#1b3160"]))),
    }),
}

# Le vieux crapaud chef de chœur : vert mousse devenu brun doré, ventre crème, et un petit haut-de-forme.
CRAPAUD = dict(zip([(103, 131, 92), (113, 148, 89), (141, 177, 93), (164, 194, 99), (192, 212, 112)],
                   map(hexa, ["#6b4f3a", "#8a6440", "#ab8048", "#c79a58", "#f0dca6"])))
# Le petit fantôme, cousin de Mira : mauve pâle.
SPECTRE = dict(zip([(243, 244, 231), (220, 224, 210), (193, 200, 185), (157, 168, 154), (129, 139, 131)],
                   map(hexa, ["#e2d6ff", "#c9b6f5", "#ac96e0", "#8874bd", "#5b4a8a"])))
# Sélène, l'astronome : un scaphandre blanc, aux attaches mauves (une lettre par pixel).
SCAPHANDRE = {"k": "#2a2148", "b": "#ffffff", "g": "#c9cfe6", "v": "#6a3f8c", "c": "#ffc6ec", "o": "#b48cff", "r": "#ffd86b", "s": "#8a90b4"}
SELENE = [
    "....kkkkkkk.....",
    "...kbbbbbbbk....",
    "..kbbbbbbbbbk...",
    ".kbbkkkkkkkgbk..",
    ".kbkvvvvvvvkgk..",
    ".kbkvccvvvvkgk..",
    ".kbkvcvvvvvkgk..",
    ".kbkvvvvvvvkgk..",
    ".kbbkkkkkkkggk..",
    "..kbbbbbbbggk...",
    "...kkkkkkkkk....",
    ".kskoooooooksk..",
    ".kbbkbrbcbkbbk..",
    ".kbbkbbbbgkbbk..",
    ".kookbbbbgkook..",
    "..kkkoooookkk...",
    "...kbbkkbbk.....",
    "...kbbkkbbk.....",
    "...koookoook....",
]


def bande(source, debut, n, palette):
    """n images de 16 px côte à côte, repeintes."""
    im = Image.open(os.path.join(A, "sprout", source)).convert("RGBA")
    cols = im.width // 16
    out = Image.new("RGBA", (16 * n, 16))
    for k in range(n):
        f = debut + k
        out.paste(im.crop((f % cols * 16, f // cols * 16, f % cols * 16 + 16, f // cols * 16 + 16)), (k * 16, 0))
    px = out.load()
    for y in range(16):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in palette:
                px[x, y] = (*palette[(r, g, b)], a)
    return out


def coiffer(im):
    """Pose le haut-de-forme entre les deux yeux du crapaud, à chaque image."""
    px = im.load()
    for k in range(im.width // 16):
        haut = next(y for y in range(16) if any(px[k * 16 + x, y][3] for x in range(16)))
        xs = [x for x in range(16) if px[k * 16 + x, haut][3]]
        m = k * 16 + (min(xs) + max(xs)) // 2
        for dy, l in enumerate(["kkk", "kkk", "rrr", "kkkkk"]):
            for i, c in enumerate(l):
                y = haut - 3 + dy
                if y >= 0:
                    px[m - len(l) // 2 + i, y] = (*hexa("#2f2536" if c == "k" else "#d6483e"), 255)
    return im


def selene():
    im = Image.new("RGBA", (40, 20))
    px = im.load()
    for k in range(2):  # elle respire : la seconde image est un pixel plus haut, les pieds ne bougent pas
        for y, ligne in enumerate(SELENE):
            for x, c in enumerate(ligne):
                if c in SCAPHANDRE:
                    px[k * 20 + 2 + x, y + (1 - k if y < len(SELENE) - 3 else 1)] = (*hexa(SCAPHANDRE[c]), 255)
        if k:
            for x in range(16):
                px[22 + x, len(SELENE) - 3] = px[22 + x, len(SELENE) - 2]
    return im


def main():
    os.makedirs(os.path.join(A, "habitants"), exist_ok=True)
    for nom, (source, palette) in HABITANTS.items():
        im = Image.open(os.path.join(A, "heros", source)).convert("RGBA").crop((0, 0, 6 * 48, 48))
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = px[x, y]
                if a and (r, g, b) in palette:
                    px[x, y] = (*palette[(r, g, b)], a)
        im.save(os.path.join(A, "habitants", f"{nom}.png"))
        print("écrit", f"habitants/{nom}.png")
    for nom, im in {"coassin": coiffer(bande("grenouille.png", 28, 14, CRAPAUD)), "brumaille": bande("fantome.png", 0, 10, SPECTRE), "selene": selene()}.items():
        im.save(os.path.join(A, "habitants", f"{nom}.png"))
        print("écrit", f"habitants/{nom}.png")


main()
