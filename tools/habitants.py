"""Habitants humains (v1.0, v1.2, v1.6) : Anselme, Ysolde, Élise, Barnabé, Pipette, Margot et Hortense, repeints depuis les héros Charlie et Zoé.

On garde les six images de l'attente face à nous (ligne 0, colonnes 0 à 5) et on change la palette :
cheveux, vêtements, parfois la peau. Écrit public/assets/habitants/<id>.png (6 images de 48 × 48 côte à côte).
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
}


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


main()
