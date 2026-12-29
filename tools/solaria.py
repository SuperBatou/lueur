"""World of Solaria (Jamie Brownhill, licence achetée) : planches du Bourg, autotiles, animaux et Ombres.

Appelé par importer-assets.py. Lit les archives telles qu'elles sont dans E:/Graphic Files, n'y écrit jamais.
Licence : usage commercial et modification permis, crédit dû, ni revente ni redistribution des fichiers,
aucun usage pour un projet d'IA ou l'entraînement d'une IA (voir docs/CREDITS.md).
"""
import os
import zipfile
from io import BytesIO

from PIL import Image

EXT = ("Solaria_Ext_10d.zip", "Solaria_Ext_10d/RPG_Maker_16/")
FERME = ("Farm_Craft_01.zip", "Farm_Craft_01/RPG_Maker_16/")
ANIMAUX = ("Animals_06e_License_Update.zip", "Animals_06e_License_Update/")
ENNEMIS = ("Enemies_01b _License_Update.zip", "Enemies_01b _License_Update/16x16/")
INT = ("Solaria_Int_03a_License_Update.zip", "Solaria_Int_03a_License_Update/RPG_Maker_16px/Interiors/")

HEROS_PACK = "Sprites_ 07e_License_Update.zip"
# Héros jouables (le lapin reste le héros par défaut) : nom dans le pack → identifiant du jeu.
HEROS = {"Charlie": "charlie", "Zoe": "zoe", "Odderf New": "odderf"}
# Animations, dans l'ordre des colonnes de la planche composée (le jeu lit les mêmes nombres dans src/data/heros.ts).
HEROS_ANIMS = [("Idle", 6), ("Walk", 6), ("Crop Pull", 6), ("Axe", 10), ("Pickaxe", 10)]
# Rangées du pack : haut, bas, gauche, droite. Rangées du jeu (comme le lapin) : bas, haut, gauche, droite.
HEROS_RANGEES = [1, 0, 2, 3]
# Un bloc de 4 rangées par palier d'outil : 0 mains nues, 1 pierre, 2 cuivre, 3 fer, 4 or.
# Le pack n'a pas d'outil de pierre : on assombrit l'acier.
HEROS_OUTILS = [None, ("Steel", True), ("Copper", False), ("Steel", False), ("Gold", False)]


def _pierre(im):
    """Acier → pierre : gris plus sombre et un peu brun."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a:
                m = (r + g + b) // 3
                px[x, y] = (int(m * 0.78 + 14), int(m * 0.72 + 8), int(m * 0.62), a)
    return im


def composer_heros(packs, sortie):
    """Recadre chaque case de 80 px en 48 px (pieds à 32 px du haut, comme le lapin) et incruste l'outil de chaque palier."""
    with zipfile.ZipFile(os.path.join(packs, HEROS_PACK)) as z:
        noms = z.namelist()
        lire = lambda suffixe: Image.open(BytesIO(z.read(next(x for x in noms if x.endswith(suffixe))))).convert("RGBA")
        for nom, ident in HEROS.items():
            total = sum(n for _, n in HEROS_ANIMS)
            planche = Image.new("RGBA", (total * 48, len(HEROS_OUTILS) * 4 * 48))
            for bloc, outil in enumerate(HEROS_OUTILS):
                col = 0
                for anim, n in HEROS_ANIMS:
                    im = lire(f"/{nom} {anim}.png")
                    if im.width // 80 < n:
                        raise ValueError(f"{nom} {anim} : {im.width // 80} cases au lieu de {n}")
                    if outil and anim in ("Axe", "Pickaxe"):
                        calque = lire(f"/{nom} {outil[0]} {anim}.png")
                        if outil[1]:
                            calque = _pierre(calque)
                        im.alpha_composite(calque)
                    for r_jeu, r_pack in enumerate(HEROS_RANGEES):
                        for c in range(n):
                            case = im.crop((c * 80 + 16, r_pack * 80 + 16, c * 80 + 64, r_pack * 80 + 64))
                            planche.alpha_composite(case, ((col + c) * 48, (bloc * 4 + r_jeu) * 48))
                    col += n
            _ecrire(sortie, f"heros/{ident}.png", planche)
            _ecrire(sortie, f"heros/{ident}_portrait.png", planche.crop((12, 10, 36, 34)))
    print("ok héros")


# Planches copiées telles quelles (16 px par tuile) : le jeu y découpe ses sprites au pixel près.
COPIES = {
    "ext_obj1.png": (EXT, "Exteriors/Ext_Obj_01.png"),
    "ext_obj2.png": (EXT, "Exteriors/Ext_Obj_02.png"),
    "maisons1.png": (EXT, "Exteriors/Ext_House_01.png"),
    "maisons2.png": (EXT, "Exteriors/Ext_House_02.png"),
    "maisons3.png": (EXT, "Exteriors/Ext_House_03.png"),
    "maisons4.png": (EXT, "Exteriors/Ext_House_04.png"),
    "maisons5.png": (EXT, "Exteriors/Ext_House_05.png"),
    "maisons6.png": (EXT, "Exteriors/Ext_House_06.png"),
    "forge.png": (EXT, "Blacksmith/BSmith_House_01.png"),
    "plage1.png": (EXT, "Beach/Bch_Bldg_01.png"),
    "plage3.png": (EXT, "Beach/Bch_Bldg_03.png"),
    "marche1.png": (EXT, "Marketplace/Mkt_Obj_01.png"),
    "artisanat1.png": (FERME, "Crafting/Craft_Obj_01.png"),
    "artisanat2.png": (FERME, "Crafting/Craft_Obj_02.png"),
    "arbres1.png": (FERME, "Farming/Trees_01.png"),
    "arbres2.png": (FERME, "Farming/Trees_02.png"),
    "moulin.png": (FERME, "Farming/Farm_Windmill.png"),
    "ext_a5.png": (EXT, "Exteriors/Ext_A5.png"),
    "marche2.png": (EXT, "Marketplace/Mkt_Obj_02.png"),
    "int_obj1.png": (INT, "Int_Obj_01.png"),
    "int_obj2.png": (INT, "Int_Obj_02.png"),
    "int_obj3.png": (INT, "Int_Obj_03.png"),
    "int_murs.png": (INT, "Int_A4.png"),
    "int_sols.png": (INT, "Int_A5.png"),
}

# Animaux du Bourg : planches « Walk » de 4 × 4 cadres (lignes : dos, face, gauche, droite).
ANIMAUX_CHOISIS = {
    "poule_blanche": ("Chickens/Chickens PNG/White Chickens PNG/White Chicken Walk.png", 48),
    "poule_rousse": ("Chickens/Chickens PNG/Brown Chickens PNG/Brown Chicken Walk.png", 48),
    "coq": ("Chickens/Chickens PNG/White Chickens PNG/White Rooster Walk.png", 48),
    "cochon": ("Pigs/Pigs PNG/Pink Pigs PNG/Pink Pig Walk.png", 64),
    "vache": ("Cows/Cows PNG/Brown Cows PNG/Brown Cow Walk.png", 64),
    "lapin_blanc": ("Rabbits/Rabbits PNG/White Rabbits PNG/White Rabbit Walk.png", 48),
    "lapin_brun": ("Rabbits/Rabbits PNG/Brown Rabbits PNG/Brown Rabbit Walk.png", 48),
}

# Ombres des Songes : première ligne (de face) de chaque planche, 4 cadres de 16 px.
OMBRES_SOLARIA = {
    "sol_chauve_souris": "Bats/Bat 01.png", "sol_chauve_braise": "Bats/Bat 02.png", "sol_chauve_givre": "Bats/Bat 03.png",
    "sol_champignon": "Fungi/Fungus 01.png", "sol_champignon_bleu": "Fungi/Fungus 02.png",
    "sol_champignon_mauve": "Fungi/Fungus 03.png", "sol_champignon_feu": "Fungi/Fungus 04.png",
    "sol_fantome": "Ghosts/Ghost 01.png", "sol_fantome_vert": "Ghosts/Ghost 02.png", "sol_fantome_mauve": "Ghosts/Ghost 03.png",
    "sol_orbe": "Orbinauts/Orbinaut 01.png", "sol_orbe_feu": "Orbinauts/Orbinaut 04.png",
    "sol_gobelin": "Orcs/Enemy Orc 01.png", "sol_rat": "Rats/Rat 01.png",
    "sol_squelette_bleu": "Skeletons/Skeleton 02.png",
    "sol_petit_slime": "Slimes/Baby Slime 02.png", "sol_slime": "Slimes/Slime 01.png", "sol_slime_vert": "Slimes/Slime 02.png",
    "sol_slime_bleu": "Slimes/Slime 03.png", "sol_slime_feu": "Slimes/Slime 04.png",
    "sol_serpent": "Snakes/Snake 01.png", "sol_serpent_vert": "Snakes/Snake 02.png",
    "sol_zombie": "Zombies/Zombie 01.png", "sol_zombie_bleu": "Zombies/Zombie 03.png",
}


def _lire(packs, pack, chemin):
    with zipfile.ZipFile(os.path.join(packs, pack[0])) as z:
        return Image.open(BytesIO(z.read(pack[1] + chemin))).convert("RGBA")


def _ecrire(sortie, dest, im):
    chemin = os.path.join(sortie, dest)
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    im.save(chemin)


# ─── Autotiles RPG Maker (bloc de 2 × 3 tuiles, quarts de 8 px) ─────────────
# Pour chaque quart d'une tuile : 0 coin extérieur, 1 bord (voisin vertical différent), 2 bord (voisin horizontal
# différent), 3 coin intérieur (diagonale différente), 4 plein. Clé d'une tuile : hg*125 + hd*25 + bg*5 + bd.
_SOURCE = {  # quart -> type -> (colonne, ligne) en quarts dans le bloc
    "hg": {0: (0, 2), 1: (2, 2), 2: (0, 4), 3: (2, 0), 4: (2, 4)},
    "hd": {0: (3, 2), 1: (1, 2), 2: (3, 4), 3: (3, 0), 4: (1, 4)},
    "bg": {0: (0, 5), 1: (2, 5), 2: (0, 3), 3: (2, 1), 4: (2, 3)},
    "bd": {0: (3, 5), 1: (1, 5), 2: (3, 3), 3: (3, 1), 4: (1, 3)},
}


def _autotile(bloc):
    """Les 625 combinaisons de quarts d'un bloc 32 × 48, en 25 × 25 tuiles de 16 px."""
    out = Image.new("RGBA", (400, 400))
    for cle in range(625):
        types = (cle // 125, cle // 25 % 5, cle // 5 % 5, cle % 5)
        tuile = Image.new("RGBA", (16, 16))
        for (quart, t), (ox, oy) in zip(zip(("hg", "hd", "bg", "bd"), types), ((0, 0), (8, 0), (0, 8), (8, 8))):
            cx, cy = _SOURCE[quart][t]
            tuile.paste(bloc.crop((cx * 8, cy * 8, cx * 8 + 8, cy * 8 + 8)), (ox, oy))
        out.paste(tuile, ((cle % 25) * 16, (cle // 25) * 16))
    return out


def _bloc(planche, col, lig):
    return planche.crop((col * 32, lig * 48, col * 32 + 32, lig * 48 + 48))


# Portes : dans certaines maisons de Solaria, la porte est une planche animée à part, que le jeu n'utilise pas.
# Il reste un trou de 16 × 16 dans le mur, où l'on voyait l'herbe. On y peint l'embrasure sombre du Foyer.
TROUS_DE_PORTE = {
    "maisons1.png": [(176, 96), (176, 224)],
    "maisons2.png": [(48, 96), (176, 96), (48, 224), (176, 224)],
    "maisons5.png": [(176, 96), (176, 224)],
    "maisons2_w.png": [(48, 96), (176, 96), (48, 224), (176, 224)],
}


def embrasure(maisons1):
    """Embrasure de 16 × 16 : l'entrée du Foyer (Ext_House_01, en haut à gauche) et deux rangs de seuil."""
    e = Image.new("RGBA", (16, 16))
    e.paste(maisons1.crop((48, 96, 64, 110)), (0, 0))
    seuil = maisons1.getpixel((52, 109))
    for y in range(14, 16):
        for x in range(16):
            e.putpixel((x, y), seuil)
    return e


def boucher_portes(im, nom, modele):
    """Remplit les trous de porte de la planche `nom` (les montants de la maison restent par-dessus)."""
    for x, y in TROUS_DE_PORTE.get(nom, []):
        case = modele.copy()
        case.alpha_composite(im.crop((x, y, x + 16, y + 16)))
        im.paste(case, (x, y))
    return im


def poser_balustrade(im):
    """Ext_House_04 : la balustrade de la terrasse est dessinée à part, à droite de la maison (elle flottait dans le vide).
    On la pose sur la terrasse et on efface l'original ; le rectangle découpé par le jeu ne change pas."""
    rampe = im.crop((96, 30, 128, 80))
    im.paste((0, 0, 0, 0), (96, 30, 128, 80))
    im.alpha_composite(rampe, (64, 30))
    return im


def composer_solaria(packs, sortie):
    dest = lambda n: f"solaria/{n}"
    porte = embrasure(_lire(packs, *COPIES["maisons1.png"]))
    for nom, (pack, chemin) in COPIES.items():
        im = boucher_portes(_lire(packs, pack, chemin), nom, porte)
        _ecrire(sortie, dest(nom), poser_balustrade(im) if nom == "maisons4.png" else im)
    # Bibliothèque : on efface les lettres anglaises du panneau (la planche reste celle de Solaria).
    lib = _lire(packs, EXT, "Library/Lib_Building_01.png")
    px = lib.load()
    for y in range(113, 121):
        for x in range(39, 73):
            if px[x, y][:3] == (0x3E, 0x35, 0x46):
                px[x, y] = (0xC7, 0xDC, 0xD0, 255)
    _ecrire(sortie, dest("bibliotheque.png"), lib)
    # Forge : on retire les deux blocs de pierre isolés sous l'appentis (ils flotteraient devant la porte).
    forge = _lire(packs, EXT, "Blacksmith/BSmith_House_01.png")
    px = forge.load()
    for y in range(110, 128):
        for x in range(78, 112):
            px[x, y] = (0, 0, 0, 0)
    _ecrire(sortie, dest("forge.png"), forge)
    # Intérieur de la maison : bordure de plafond (autotile du premier mur de Int_A4).
    a4 = _lire(packs, INT, "Int_A4.png")
    _ecrire(sortie, dest("int_plafond.png"), _autotile(a4.crop((0, 0, 32, 48))))

    # Sols : herbe (avec ses variantes à touffes), eau animée à rive d'herbe, chemin de terre, dalles.
    a1 = _lire(packs, EXT, "Exteriors/Ext_A1.png")
    a2 = _lire(packs, EXT, "Exteriors/Ext_A2.png")
    a5 = _lire(packs, EXT, "Exteriors/Ext_A5.png")
    herbe = Image.new("RGBA", (64, 16))
    herbe.paste(_bloc(a2, 0, 0).crop((8, 24, 24, 40)), (0, 0))
    herbe.paste(a5.crop((16, 0, 32, 16)), (16, 0))
    herbe.paste(a5.crop((16, 16, 32, 32)), (32, 0))
    herbe.paste(_bloc(a2, 0, 0).crop((8, 24, 24, 40)), (48, 0))
    _ecrire(sortie, dest("herbe.png"), herbe)
    eau = Image.new("RGBA", (1200, 400))
    for f in range(3):
        eau.paste(_autotile(_bloc(a1, f, 0)), (f * 400, 0))
    _ecrire(sortie, dest("eau.png"), eau)
    _ecrire(sortie, dest("chemin.png"), _autotile(_bloc(a2, 1, 2)))
    _ecrire(sortie, dest("dalles.png"), _autotile(_bloc(a2, 4, 0)))
    # Eau du large (au-delà de la carte) : le plein de l'eau, 3 cadres côte à côte.
    large = Image.new("RGBA", (48, 16))
    for f in range(3):
        large.paste(eau.crop((f * 400 + (624 % 25) * 16, (624 // 25) * 16, f * 400 + (624 % 25) * 16 + 16, (624 // 25) * 16 + 16)), (f * 16, 0))
    _ecrire(sortie, dest("eau_large.png"), large)

    for nom, (chemin, taille) in ANIMAUX_CHOISIS.items():
        try:
            im = _lire(packs, ANIMAUX, chemin)
        except KeyError:
            print("absent", chemin)
            continue
        _ecrire(sortie, dest(f"animaux/{nom}.png"), im)

    for nom, chemin in OMBRES_SOLARIA.items():
        planche = _lire(packs, ENNEMIS, chemin)
        bande = Image.new("RGBA", (64, 16))
        cadres = [planche.crop((c * 16, 0, c * 16 + 16, 16)) for c in range(4)]
        if not cadres[3].getbbox():
            cadres[3] = cadres[1]  # orbes : 3 cadres, on revient au milieu
        for c, im in enumerate(cadres):
            bande.paste(im, (c * 16, 0))
        _ecrire(sortie, f"songes/{nom}.png", bande)
    print("ok solaria")
