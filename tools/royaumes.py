"""Toundra Givrée et Rivage Englouti (v0.6) : planches découpées depuis tes packs. Appelé par importer-assets.py.
Lit les archives telles qu'elles sont dans E:/Graphic Files, n'y écrit jamais.

Toundra (style Sprout Lands, Cup Nooble — usage non commercial) : « Sprout winter » et les roches du « Dungeon Pack ».
Rivage (World of Solaria, Jamie Brownhill — licence achetée, aucun usage pour un projet d'IA) : sable, eau à rive de sable,
objets de plage ; poissons de l'« Ocean Pack » (Sprout Lands).
Créatures : élémentaires de glace et d'eau du HAS Creature Pack (Aleksandr Makarov, crédit dû).
"""
import os
import zipfile
from io import BytesIO
from PIL import Image

from solaria import EXT, _autotile, _bloc, _ecrire, _lire, boucher_portes, embrasure

SORRY = ("Sprout Sorry pack.zip", "Sprout Sorry pack/Early Access/")
HAS_CREATURES = "HAS Creature Pack (v.1.4).zip"
HAS_MONDE = "HAS Overworld 2.1.zip"


def _sorry(packs, chemin):
    return _lire(packs, SORRY, chemin)


def _zip_suffixe(packs, archive, suffixe):
    """Lit dans une archive le premier fichier dont le chemin finit par `suffixe` (les dossiers changent d'une version à l'autre)."""
    with zipfile.ZipFile(os.path.join(packs, archive)) as z:
        for n in z.namelist():
            if n.replace("\\", "/").endswith(suffixe):
                return Image.open(BytesIO(z.read(n))).convert("RGBA")
    raise KeyError(f"{suffixe} absent de {archive}")


def _recolorer(im, hexa, force=1.0):
    """Recolore en gardant les nuances (clair → clair) ; `force` < 1 garde un peu de la couleur d'origine."""
    r0, g0, b0 = int(hexa[1:3], 16), int(hexa[3:5], 16), int(hexa[5:7], 16)
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            k = 0.45 + 0.9 * (0.299 * r + 0.587 * g + 0.114 * b) / 255
            nr, ng, nb = min(255, int(r0 * k)), min(255, int(g0 * k)), min(255, int(b0 * k))
            px[x, y] = (int(r + (nr - r) * force), int(g + (ng - g) * force), int(b + (nb - b) * force), a)
    return out


def composer_toundra(packs, sortie):
    hiver = "Sprout winter/"
    _ecrire(sortie, "toundra/hiver.png", _sorry(packs, hiver + "winter sprites.png"))
    _ecrire(sortie, "toundra/glace.png", _sorry(packs, hiver + "ice tiles.png"))
    _ecrire(sortie, "toundra/flocons.png", _sorry(packs, hiver + "snomwflakes.png"))
    _ecrire(sortie, "toundra/feu_camp.png", _sorry(packs, hiver + "campfire.png"))
    # Roches du donjon Sprout, recolorées en glace : bloc de glace, cristaux de givre, et leurs restes une fois récoltés.
    roches = _sorry(packs, "Dungeon Pack/tiles/Rocks.png")
    case = lambda c, l: roches.crop((c * 16, l * 16, c * 16 + 16, l * 16 + 16))
    planche = Image.new("RGBA", (64, 16))
    planche.paste(_recolorer(case(0, 1), "#cdeaf7"), (0, 0))      # 0 bloc de glace
    planche.paste(_recolorer(case(0, 0), "#b7d7ea", 0.8), (16, 0))  # 1 éclats de glace (bloc récolté)
    planche.paste(_recolorer(case(3, 3), "#9fe3ff"), (32, 0))     # 2 cristaux de givre
    planche.paste(_recolorer(case(1, 3), "#c3e9f5", 0.7), (48, 0))  # 3 roche givrée (cristaux récoltés)
    _ecrire(sortie, "toundra/roches.png", planche)
    # Maison d'hiver de Solaria (toits enneigés) pour l'habitant de la Toundra.
    porte = embrasure(_lire(packs, EXT, "Exteriors/Ext_House_01.png"))
    _ecrire(sortie, "solaria/maisons2_w.png", boucher_portes(_lire(packs, EXT, "Exteriors/Ext_House_02_W.png"), "maisons2_w.png", porte))
    # Élémentaires du HAS Creature Pack : 4 images × 6 lignes de 16 px (repos, marche, attaque, …).
    _ecrire(sortie, "has/elementaire_glace.png", _zip_suffixe(packs, HAS_CREATURES, "ice elemental/sprite_sheet_ice_elemental_0_16x16.png"))
    _ecrire(sortie, "has/elementaire_eau.png", _zip_suffixe(packs, HAS_CREATURES, "water elemental/sprite_sheet_water_elemental_0_16x16.png"))


def composer_rivage(packs, sortie):
    a1 = _lire(packs, EXT, "Exteriors/Ext_A1.png")
    a2 = _lire(packs, EXT, "Exteriors/Ext_A2.png")
    # Sable sec : quatre découpes du motif ondulé (bloc A2 0,1) pour varier le sol.
    bloc = _bloc(a2, 0, 1)
    sable = Image.new("RGBA", (64, 16))
    for n, (x, y) in enumerate([(0, 16), (16, 16), (0, 32), (16, 32)]):
        sable.paste(bloc.crop((x, y, x + 16, y + 16)), (n * 16, 0))
    _ecrire(sortie, "solaria/sable.png", sable)
    # Sable mouillé de l'estran (autotile A2 2,2) et eau animée à rive de sable (A1, ligne 1, 3 images).
    _ecrire(sortie, "solaria/sable_mouille.png", _autotile(_bloc(a2, 2, 2)))
    eau = Image.new("RGBA", (1200, 400))
    for f in range(3):
        eau.paste(_autotile(_bloc(a1, f, 1)), (f * 400, 0))
    _ecrire(sortie, "solaria/eau_sable.png", eau)
    _ecrire(sortie, "solaria/plage_obj1.png", _lire(packs, EXT, "Beach/Bch_Obj_01.png"))
    _ecrire(sortie, "solaria/plage_obj2.png", _lire(packs, EXT, "Beach/Bch_Obj_02.png"))
    # Ocean Pack (Sprout Lands) : poissons en icônes de 16 px et bancs qui nagent (15 images).
    ocean = "Ocean Pack/"
    _ecrire(sortie, "ocean/poissons.png", _sorry(packs, ocean + "Fish Sprites.png"))
    _ecrire(sortie, "ocean/petits.png", _sorry(packs, ocean + "small fish.png"))
    _ecrire(sortie, "ocean/moyens.png", _sorry(packs, ocean + "mediuml fish.png"))
    # Tas de sable du HAS Overworld (biome de sable).
    sb = _zip_suffixe(packs, HAS_MONDE, "SandBiome/SB-LandTileset.png")
    tas = sb.crop((96, 0, 128, 32))
    _ecrire(sortie, "has/sable.png", tas)
