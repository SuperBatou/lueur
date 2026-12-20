"""Copie dans public/assets les fichiers choisis dans tes packs (E:/Graphic Files).

Usage : python -I tools/importer-assets.py [dossier_packs] [dossier_telechargements]

- Les packs sources ne sont jamais modifiés : on lit, on recadre au besoin, on écrit une copie.
- Chaque entrée de SELECTION est documentée dans docs/CREDITS.md (licence, auteur).
- Pour ajouter un asset : ajoute une ligne ici ET dans docs/CREDITS.md (voir skill lueur-assets).
"""
import os
import sys
import shutil
import io
import zipfile
from io import BytesIO
from PIL import Image, ImageDraw

# Usage : importer-assets.py [dossier des packs] [dossier des téléchargements]
# « --papier » n'importe que l'interface en papier ; « --filons » ne recompose que les filons des Mines.
SEUL_PAPIER = "--papier" in sys.argv
_ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
PACKS = _ARGS[0] if len(_ARGS) > 0 else r"E:/Graphic Files"
DL = _ARGS[1] if len(_ARGS) > 1 else None
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SORTIE = os.path.join(RACINE, "public", "assets")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from solaria import composer_heros, composer_solaria  # noqa: E402
from royaumes import composer_rivage, composer_toundra

SPROUT = "Sprout Lands - Sprites - Basic pack"
SORRY_ZIP = "Sprout Sorry pack.zip"
EA = "Sprout Sorry pack/Early Access/"
UI_ZIP = "Sprout Lands - UI Pack - Basic pack.zip"
UI = "Sprout Lands - UI Pack - Basic pack/"

# (destination, source, recadrage facultatif (x, y, w, h))
SELECTION = [
    # Personnage et monde : Sprout Lands (Cup Nooble) – usage non commercial
    ("sprout/joueur.png", ("dir", f"{SPROUT}/Characters/Basic Charakter Spritesheet.png"), None),
    ("sprout/joueur_actions.png", ("dir", f"{SPROUT}/Characters/Basic Charakter Actions.png"), None),
    # Habitants (PNJ) et leurs maisonnettes
    ("sprout/pnj_souris_grise.png", ("zip", SORRY_ZIP, EA + "halloween/mobs/little_grey_mouse.png"), None),
    ("sprout/pnj_vache.png", ("dir", f"{SPROUT}/Characters/Free Cow Sprites.png"), None),
    ("sprout/maisonnettes.png", ("zip", SORRY_ZIP, EA + "Village pack/houses/small hut/small_huts_with_doors_grass.png"), None),
    ("sprout/eau.png", ("dir", f"{SPROUT}/Tilesets/Water.png"), None),
    ("sprout/biome_bourg.png", ("dir", f"{SPROUT}/Objects/Basic Grass Biom things 1.png"), None),
    ("sprout/sol_bourg.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Ground tilesets/Grass_Tile_Layers.png"), None),
    ("sprout/sol_cerisiers.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Ground tilesets/blue_tint_Grass_Tile_Layers.png"), None),
    ("sprout/sol_astral.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Ground tilesets/blue_tint_Grass_Tile_Layers4.png"), None),
    ("sprout/sol_brumes.png", ("zip", SORRY_ZIP, EA + "halloween/fall_grass.png"), (0, 0, 176, 400)),
    ("sprout/sol_givre.png", ("zip", SORRY_ZIP, EA + "Sprout winter/snow tiles 1.png"), None),
    ("sprout/biome_cerisiers.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Cherry Blossom Biom.png"), None),
    ("sprout/arbres.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Trees, stumps and bushes v2.png"), None),
    ("sprout/rochers.png", ("zip", SORRY_ZIP, EA + "Dungeon Pack/tiles/Rocks.png"), None),
    ("sprout/murs_ruines.png", ("zip", SORRY_ZIP, EA + "Dungeon Pack/tiles/Dungeon_walls.png"), None),
    # Forêt des Brumes (extension automne / Halloween de Sprout Lands)
    ("sprout/brumes_arbres.png", ("zip", SORRY_ZIP, EA + "halloween/fall_trees.png"), None),
    ("sprout/toiles.png", ("zip", SORRY_ZIP, EA + "halloween/Spider_nest.png"), None),
    ("sprout/steles.png", ("zip", SORRY_ZIP, EA + "halloween/Graves.png"), None),
    ("sprout/bois_champignons.png", ("zip", SORRY_ZIP, EA + "Plant update 2/wood n shroms.png"), None),
    ("sprout/bougies.png", ("zip", SORRY_ZIP, EA + "halloween/candels.png"), None),
    ("sprout/arche.png", ("zip", SORRY_ZIP, EA + "Dungeon Pack/tiles/dungeon_walls_decor_gates.png"), (8, 40, 32, 24)),
    ("sprout/maison.png", ("zip", SORRY_ZIP, EA + "Village pack/houses/small house/small_House_with_door_grass.png"), None),
    ("sprout/hutte.png", ("zip", SORRY_ZIP, EA + "Village pack/houses/small hut/small_huts_with_doors_grass.png"), None),
    ("sprout/maison_pierre.png", ("zip", SORRY_ZIP, EA + "Village pack/houses/Grey brick house/grey_brick_houses_with_doors_grass.png"), None),
    ("sprout/feu.png", ("zip", SORRY_ZIP, EA + "Sprout winter/fire animation.png"), None),
    ("sprout/grenouille.png", ("zip", SORRY_ZIP, EA + "Plant update 2/frog/frog_spritesheet.png"), None),
    ("sprout/abeille.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Bee/bee_spritesheet.png"), None),
    ("sprout/ruche.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Bee/beehive.png"), None),
    ("sprout/fantome.png", ("zip", SORRY_ZIP, EA + "halloween/mobs/chost_spritesheet.png"), None),
    # Passages d'exploration : clôtures des clairières et coffres
    ("sprout/clotures.png", ("dir", f"{SPROUT}/Tilesets/Fences.png"), None),
    ("sprout/coffre_chene.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Furniture/Oak_Chest.png"), None),
    ("sprout/coffre_cerisier.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Furniture/Cherry_Chest.png"), None),
    ("sprout/coffre_bouleau.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Furniture/Birch_Chest.png"), None),
    ("sprout/coffre_argent.png", ("zip", SORRY_ZIP, EA + "Plant update 2/Furniture/Silver_Chest.png"), None),
    ("sprout/ui_dialogue.png", ("zip", UI_ZIP, UI + "Sprite sheets/Dialouge UI/dialog box.png"), None),
    ("sprout/ui_emotes.png", ("zip", UI_ZIP, UI + "Sprite sheets/Dialouge UI/Emotes/Teemo Basic emote animations sprite sheet.png"), None),
    # Icônes d'objets : Shikashi's Fantasy Icons Pack v2 (32 px) – usage libre, créditer
    ("icones/objets.png", ("dir", "Shikashi's Fantasy Icons Pack v2/#1 - Transparent Icons.png"), (0, 0, 512, 864)),
    # Mines Profondes (vue de côté) : pack HUGE de s4m_ur4i (S4M), tuiles de 8 px.
    ("s4m/tuiles.png", ("zip", "S4M/tilemap-selectedtiled-example.zip", "tilemap-selectedtiled-example/tiles.png"), None),
    ("s4m/ennemis.png", ("dir", "S4M/s4m_ur4i_huge-assetpack-enemies-animations.png"), None),
    ("s4m/objets.png", ("dir", "S4M/s4m_ur4i_huge-assetpack-tilemap.png"), None),
    # Icônes d'objets 16 px : RPG Items - Retro Pack (Blodyavenger), grille 32 x 32.
    ("icones/retro.png", ("zip", "RPG_Items_Retro_Itchio.zip", "RPG_Item_Pack_Retro_Spritesheet.png"), None),
]

# Bulles d'émotion : RPG Asset Pack 2 (cottoncandynapalm), dans une archive .rar lue avec 7-Zip.
PACK2_RAR = "RPG Asset Pack 2.rar"
PACK2_PLANCHE = "Assets 2(Scale x1)-No-BG.png"
BULLES = [  # (nom, x, y, l, h) dans la planche ; l'ordre donne le numéro de cadre
    ("coeur", 566, 148, 17, 15),
    ("points", 602, 180, 17, 15),
    ("etoiles", 566, 180, 17, 15),
    ("sommeil", 602, 132, 17, 15),
    ("exclamation", 195, 3, 9, 14),
    ("exclamation_rouge", 195, 19, 9, 14),
]

SONS_SPROUT = ["bing_1", "bip_1", "blup_1", "blup_2", "flute_1", "flute_2", "flute_3", "flute_4", "squick_1", "boo_1"]
SONS_KENNEY = ["chop", "footstep00", "footstep01", "footstep02", "footstep03", "handleCoins", "bookOpen",
               "bookFlip1", "cloth1", "metalClick", "creak1", "dropLeather", "metalLatch"]
MUSIQUES = {
    "calme1.ogg": "Calm1 - A Place I Call Home.ogg",
    "calme2.ogg": "Calm2 - Childhood Friends.ogg",
    "calme3.ogg": "Calm3 - Peaceful Days.ogg",
    "calme4.ogg": "Calm4 - Sand Castles.ogg",
    "calme5.ogg": "Calm5 - Summer Memories.ogg",
    "calme6.ogg": "Calm6 - Innocence.ogg",
}


# Meubles à fabriquer et à placer dans le Bourg (Sprout Lands). L'ordre donne le numéro de cadre :
# il doit suivre MEUBLES dans src/data/meubles.ts. (nom, source, x, y, l, h, teinte)
WF = ("zip", SORRY_ZIP, EA + "Plant update 2/Furniture/new Wooden Furniture.png")
BF = ("dir", f"{SPROUT}/Objects/Basic Furniture.png")
BG = ("dir", f"{SPROUT}/Objects/Basic Grass Biom things 1.png")
SO1, SO2 = ("local", "solaria/ext_obj1.png"), ("local", "solaria/ext_obj2.png")
SA1, SA2 = ("local", "solaria/artisanat1.png"), ("local", "solaria/artisanat2.png")
SI1, SI2, SI3 = ("local", "solaria/int_obj1.png"), ("local", "solaria/int_obj2.png"), ("local", "solaria/int_obj3.png")
CASE_MEUBLE = 48  # cases de la planche des meubles (objet posé en bas au centre)
MEUBLES = [
    ("tabouret", WF, 67, 52, 10, 10, None),
    ("chaise", WF, 19, 81, 10, 13, None),
    ("fauteuil_cerisier", WF, 51, 17, 10, 13, None),
    ("table", WF, 81, 81, 14, 14, None),
    ("table_cerisier", WF, 81, 17, 14, 14, None),
    ("commode", WF, 1, 112, 14, 16, None),
    ("banc", WF, 115, 48, 25, 15, None),
    ("lit", WF, 145, 73, 14, 22, None),
    ("tapis", BF, 52, 82, 24, 13, None),
    ("tournesol", BG, 129, 34, 14, 29, None),
    ("pot_fleurs", BF, 84, 1, 7, 12, None),
    ("lampe_champignon", BF, 83, 16, 10, 11, None),
    ("lampe_brumes", BF, 67, 16, 10, 11, None),
    ("horloge", BF, 81, 48, 13, 15, None),
    ("bougies", ("local", "sprout/bougies.png"), 32, 0, 16, 16, None),
    ("ruche_jardin", ("local", "sprout/ruche.png"), 0, 0, 32, 32, None),
    ("panneau_avis", ("local", "sprout/steles.png"), 128, 0, 16, 16, None),
    ("pierre_songes", ("local", "sprout/steles.png"), 64, 0, 16, 16, "#9d7bff"),
    ("lanterne_onirique", BF, 83, 16, 10, 11, "#b48cff"),
    ("pierre_brumes", ("local", "sprout/steles.png"), 64, 0, 16, 16, "#7fc8a4"),
    ("pierre_abime", ("local", "sprout/steles.png"), 64, 0, 16, 16, "#6fb4ff"),
    ("pierre_etoiles", ("local", "sprout/steles.png"), 64, 0, 16, 16, "#ffcf5c"),
    ("lunette_songes", ("local", "sprout/lunette.png"), 0, 0, 18, 22, None),
    # World of Solaria (Jamie Brownhill) : zone approximative, rognée automatiquement à l'objet.
    ("lampadaire", SO1, 64, 32, 16, 32, None),
    ("banc_parc", SO1, 0, 64, 32, 16, None),
    ("tonneau", SO1, 96, 176, 16, 16, None),
    ("botte_foin", SO1, 96, 112, 16, 16, None),
    ("jardiniere", SO2, 224, 144, 16, 16, None),
    ("boite_lettres", SO1, 0, 192, 16, 32, None),
    ("poteau", SO1, 32, 112, 16, 16, None),
    ("banniere_rouge", SO2, 0, 96, 16, 32, None),
    ("banniere_bleue", SO2, 32, 96, 16, 32, None),
    ("banniere_doree", SO2, 112, 128, 16, 32, None),
    ("puits_pierre", SO1, 224, 0, 32, 32, None),
    ("puits_couvert", SO1, 128, 32, 48, 48, None),
    ("chaudron", SA2, 16, 112, 16, 16, None),
    ("etagere_potions", SA2, 32, 48, 32, 32, None),
    ("etagere_fioles", SA1, 160, 144, 16, 32, None),
    ("table_alchimie", SA2, 32, 0, 32, 32, None),
    ("lutrin_arcanes", SA1, 160, 176, 32, 32, None),
    ("autel_cristal", SA1, 128, 176, 32, 32, None),
    ("cristal_mauve", SA1, 176, 224, 16, 16, None),
    ("etabli_outils", SA2, 160, 128, 32, 32, None),
    ("corde_linge", SO1, 128, 160, 48, 32, None),
    ("lit_douillet", SI1, 128, 160, 16, 32, None),
    ("lit_double", SI1, 176, 192, 32, 32, None),
    ("canape", SI1, 48, 160, 32, 32, None),
    ("fauteuil", SI1, 0, 192, 16, 32, None),
    ("armoire", SI1, 0, 224, 16, 32, None),
    ("commode_peinte", SI1, 64, 224, 16, 32, None),
    ("etagere_garnie", SI1, 192, 32, 16, 32, None),
    ("grande_table", SI1, 0, 16, 32, 32, None),
    ("horloge_comtoise", SI2, 128, 32, 16, 32, None),
    ("plante_verte", SI2, 144, 64, 16, 32, None),
    ("grande_plante", SI2, 176, 64, 16, 32, None),
    ("fougere", SI2, 160, 64, 16, 32, None),
    ("maison_poupee", SI2, 176, 128, 16, 24, None),
    ("tapis_brode", SI3, 144, 0, 48, 32, None),
    ("tapis_azur", SI3, 192, 0, 48, 32, None),
    ("cheminee", SI3, 208, 176, 32, 48, None),
]

# Les Songes (roguelite) : 16x16 DungeonTileset II de 0x72 (CC0). Monstres découpés d'après tile_list_v1.7.
DT = "0x72_DungeonTilesetII_v1.7"
OMBRES_0X72 = {  # id dans le jeu -> préfixe des cadres d'animation dans tile_list
    "cauchemar": "tiny_zombie_run_anim", "lutin": "goblin_run_anim", "diablotin": "imp_run_anim",
    "limace": "tiny_slug_anim", "squelette": "skelet_run_anim", "masque": "masked_orc_run_anim",
    "chaman": "orc_shaman_run_anim", "cornu": "chort_run_anim", "vase": "swampy_anim",
    "givre": "ice_zombie_anim", "colosse": "big_zombie_run_anim", "ogre": "ogre_run_anim",
    "grand_cauchemar": "big_demon_run_anim",
    "rodeur": "zombie_anim", "boue": "muddy_anim", "grande_limace": "slug_anim", "tisseur": "necromancer_anim",
    "citrouille": "pumpkin_dude_run_anim", "brute": "orc_warrior_run_anim", "grinche": "wogol_run_anim",
}


def lire_image(source):
    if source[0] == "local":
        return Image.open(os.path.join(SORTIE, source[1])).convert("RGBA")
    return Image.open(BytesIO(lire(source))).convert("RGBA")


def composer_lunette():
    """La Lunette des songes : la longue-vue des icônes (réduite à la taille des meubles Sprout) sur un trépied de bois."""
    icones = Image.open(os.path.join(SORTIE, "icones", "objets.png")).convert("RGBA")
    i = 167
    vue = icones.crop(((i % 16) * 32, (i // 16) * 32, (i % 16) * 32 + 32, (i // 16) * 32 + 32)).resize((16, 16), Image.BOX)
    px = vue.load()
    for y in range(16):
        for x in range(16):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255 if a > 110 else 0)
    img = Image.new("RGBA", (18, 22), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    bois, clair = (92, 58, 34, 255), (150, 100, 60, 255)
    d.line([(9, 11), (3, 21)], fill=bois); d.line([(9, 11), (15, 21)], fill=bois); d.line([(9, 11), (9, 21)], fill=clair)
    d.line([(5, 18), (13, 18)], fill=bois)
    img.alpha_composite(vue, (1, 0))
    img.save(os.path.join(SORTIE, "sprout", "lunette.png"))
    print("ok sprout/lunette.png")


def objet_principal(im):
    """Garde le plus grand objet de la zone et les morceaux qui le touchent (à 1 px près), rogné."""
    l, h = im.size
    a = im.getchannel("A").load()
    etiquette = [[-1] * l for _ in range(h)]
    boites = []
    for y0 in range(h):
        for x0 in range(l):
            if a[x0, y0] == 0 or etiquette[y0][x0] >= 0:
                continue
            n = len(boites)
            pile, taille, b = [(x0, y0)], 0, [x0, y0, x0, y0]
            etiquette[y0][x0] = n
            while pile:
                x, y = pile.pop()
                taille += 1
                b = [min(b[0], x), min(b[1], y), max(b[2], x), max(b[3], y)]
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < l and 0 <= ny < h and a[nx, ny] and etiquette[ny][nx] < 0:
                        etiquette[ny][nx] = n
                        pile.append((nx, ny))
            boites.append((taille, b))
    if not boites:
        return im
    garde = list(max(boites, key=lambda t: t[0])[1])
    change = True
    while change:
        change = False
        for _, b in boites:
            if b[0] >= garde[0] and b[1] >= garde[1] and b[2] <= garde[2] and b[3] <= garde[3]:
                continue
            if b[0] <= garde[2] + 1 and b[2] >= garde[0] - 1 and b[1] <= garde[3] + 1 and b[3] >= garde[1] - 1:
                garde = [min(garde[0], b[0]), min(garde[1], b[1]), max(garde[2], b[2]), max(garde[3], b[3])]
                change = True
    return im.crop((garde[0], garde[1], garde[2] + 1, garde[3] + 1))


def composer_meubles():
    """Planche de meubles (cases de 32 px, objet posé en bas au centre) et planche d'icônes (objet agrandi, centré)."""
    C = CASE_MEUBLE
    planche = Image.new("RGBA", (C * len(MEUBLES), C), (0, 0, 0, 0))
    icones = Image.new("RGBA", (32 * len(MEUBLES), 32), (0, 0, 0, 0))
    cache = {}
    for n, (nom, src, x, y, l, h, teinte) in enumerate(MEUBLES):
        cle = src if src[0] == "local" else src[1:]
        if cle not in cache:
            cache[cle] = lire_image(src)
        morceau = cache[cle].crop((x, y, x + l, y + h))
        if src[1].startswith("solaria/"):
            morceau = objet_principal(morceau)  # les planches Solaria sont rognées à l'objet
        l, h = morceau.size
        if teinte:
            morceau = recolorer(morceau, teinte)
        planche.alpha_composite(morceau, (n * C + (C - l) // 2, C - h))
        k = 2 if max(l, h) <= 16 else 1
        grand = morceau.resize((l * k, h * k), Image.NEAREST)
        if max(grand.size) > 32:
            f = 32 / max(grand.size)
            grand = morceau.resize((max(1, round(l * f)), max(1, round(h * f))), Image.LANCZOS)
        icones.alpha_composite(grand, (n * 32 + (32 - grand.width) // 2, (32 - grand.height) // 2))
    planche.save(os.path.join(SORTIE, "sprout", "meubles.png"))
    icones.save(os.path.join(SORTIE, "icones", "meubles.png"))
    print("ok sprout/meubles.png, icones/meubles.png")


def composer_songes():
    """Une bande de 4 cadres par Ombre, et un motif de dalles 128 x 128 pour le sol des Songes."""
    racine = os.path.join(PACKS, DT)
    planche = Image.open(os.path.join(racine, "0x72_DungeonTilesetII_v1.7.png")).convert("RGBA")
    cadres = {}
    with open(os.path.join(racine, "tile_list_v1.7"), encoding="utf-8") as f:
        for ligne in f:
            m = ligne.split()
            if len(m) >= 5:
                # La liste du pack écrit « zombie_anim_f10 » pour la première image du zombie.
                cadres[m[0].replace("zombie_anim_f10", "zombie_anim_f0")] = tuple(int(v) for v in m[1:5])
    dossier = os.path.join(SORTIE, "songes")
    os.makedirs(dossier, exist_ok=True)
    # Atlas complet (murs, sols, colonnes, fontaines, caisses…) pour construire les salles des Songes.
    planche.save(os.path.join(dossier, "donjon.png"))
    import json
    atlas = {"frames": {n: {"frame": {"x": x, "y": y, "w": w, "h": hh}, "rotated": False, "trimmed": False,
                            "spriteSourceSize": {"x": 0, "y": 0, "w": w, "h": hh}, "sourceSize": {"w": w, "h": hh}}
                        for n, (x, y, w, hh) in sorted(cadres.items())},
             "meta": {"image": "donjon.png", "size": {"w": planche.width, "h": planche.height}, "scale": "1",
                      "app": "Lueur importer (0x72 DungeonTileset II, CC0)"}}
    with open(os.path.join(dossier, "donjon.json"), "w", encoding="utf-8") as f:
        json.dump(atlas, f)
    print(f"ok songes/donjon.png + donjon.json ({len(cadres)} images)")
    for nom, prefixe in OMBRES_0X72.items():
        rects = [cadres[f"{prefixe}_f{i}"] for i in range(4)]
        l, h = rects[0][2], rects[0][3]
        bande = Image.new("RGBA", (l * 4, h), (0, 0, 0, 0))
        for i, (x, y, w, hh) in enumerate(rects):
            bande.alpha_composite(planche.crop((x, y, x + w, y + hh)), (i * l, 0))
        bande.save(os.path.join(dossier, f"{nom}.png"))
        print(f"ok songes/{nom}.png {l}x{h}")
    import random
    alea = random.Random(7)
    dalles = [cadres[f"floor_{i}"] for i in range(1, 9)]
    poids = [30, 6, 6, 4, 3, 3, 2, 2]
    sol = Image.new("RGBA", (128, 128))
    for ty in range(8):
        for tx in range(8):
            x, y, w, hh = alea.choices(dalles, poids)[0]
            sol.alpha_composite(planche.crop((x, y, x + w, y + hh)), (tx * 16, ty * 16))
    sol.save(os.path.join(dossier, "sol.png"))
    print("ok songes/sol.png")


def lire(source):
    if source[0] == "dir":
        with open(os.path.join(PACKS, source[1]), "rb") as f:
            return f.read()
    with zipfile.ZipFile(os.path.join(PACKS, source[1])) as z:
        return z.read(source[2])


def lire_rar(archive, interne):
    """Extrait un fichier d'une archive .rar avec 7-Zip (installé avec Windows ou dans le PATH)."""
    import shutil, subprocess
    exe = shutil.which("7z") or r"C:/Program Files/7-Zip/7z.exe"
    sortie = subprocess.run([exe, "e", "-so", os.path.join(PACKS, archive), interne], capture_output=True, check=True)
    return sortie.stdout


def ecrire(dest, data):
    chemin = os.path.join(SORTIE, dest)
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    with open(chemin, "wb") as f:
        f.write(data)


def tuile_s4m(planche, i):
    """Tuile de 8 px n° i du tileset S4M (marge 2, espacement 4, 30 colonnes)."""
    x, y = 2 + (i % 30) * 12, 2 + (i // 30) * 12
    return planche.crop((x, y, x + 8, y + 8))


def recolorer(im, hexa):
    """Recolore un petit sprite en gardant ses nuances (clair → clair)."""
    r0, g0, b0 = int(hexa[1:3], 16), int(hexa[3:5], 16), int(hexa[5:7], 16)
    out = im.copy(); px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a:
                k = 0.45 + 0.9 * (0.299 * r + 0.587 * g + 0.114 * b) / 255
                px[x, y] = (min(255, int(r0 * k)), min(255, int(g0 * k)), min(255, int(b0 * k)), a)
    return out


def composer_filons():
    """Planche des gisements des Mines (16 px) : blocs de roche S4M + gemmes S4M recolorées.
    Ligne 0 : intact ; ligne 1 : épuisé (gravats). L'ordre des colonnes est celui de F(n) dans src/data/monde.ts."""
    tuiles = Image.open(os.path.join(SORTIE, "s4m", "tuiles.png")).convert("RGBA")
    objets = Image.open(os.path.join(SORTIE, "s4m", "objets.png")).convert("RGBA")
    gemme = objets.crop((186, 164, 192, 168))      # petite gemme turquoise 6x4
    cristal = objets.crop((157, 124, 168, 136))    # amas de cristaux 11x12
    blocs = {
        "violet": (390, 391, 420, 421), "sombre": (330, 331, 360, 361),
        "orange": (60, 61, 90, 91), "rouille": (120, 121, 150, 151),
    }
    # bloc, teinte du bloc (None = d'origine), [(couleur de la gemme, x, y)…], cristal (None, True ou couleur), demi-bloc de gravats
    filons = [
        ("violet", None, [], None, (424, 425)),                                                            # 0 roche
        ("sombre", None, [("#151519", 2, 3), ("#1d1d24", 8, 9), ("#151519", 9, 2)], None, (394, 395)),     # 1 charbon
        ("orange", None, [(None, 2, 4), (None, 8, 9)], None, (62, 63)),                                    # 2 cuivre
        ("rouille", None, [("#d9d9e6", 3, 3), ("#c4c4d4", 8, 10)], None, (424, 425)),                      # 3 fer
        ("violet", None, [("#f5c542", 2, 3), ("#ffd95e", 8, 8), ("#f5c542", 4, 11)], None, (424, 425)),    # 4 or
        ("violet", None, [], True, (424, 425)),                                                            # 5 géode
        ("orange", "#d9b98a", [("#f2dfb8", 3, 5), ("#c9a06a", 9, 10)], None, (62, 63)),                    # 6 grès tendre
        ("sombre", "#8a8f9e", [("#b9bfcc", 2, 9), ("#6e7383", 9, 3), ("#b9bfcc", 10, 10)], None, (394, 395)),  # 7 roche dure
        ("violet", None, [("#f4f7fc", 2, 4), ("#cfd6e4", 9, 8), ("#ffffff", 5, 11)], None, (424, 425)),    # 8 argent
        ("sombre", None, [], "#d6c2ff", (394, 395)),                                                       # 9 veine de cristal
        ("sombre", "#3b3346", [("#120d18", 2, 3), ("#6b4a8a", 3, 3), ("#120d18", 8, 9), ("#8a63b0", 9, 9)], None, (394, 395)),  # 10 obsidienne
        ("rouille", "#b2553a", [("#ff7a3c", 2, 4), ("#ffd25e", 9, 9), ("#ff9a4c", 5, 11)], None, (150, 151)),  # 11 roche de braise
        ("sombre", None, [("#ffe08a", 2, 11)], "#ffd86b", (394, 395)),                                     # 12 cœur de cristal
    ]
    planche = Image.new("RGBA", (16 * len(filons), 32), (0, 0, 0, 0))
    for n, (bloc, teinte, gemmes, avec_cristal, gravats) in enumerate(filons):
        a, b, c, d = blocs[bloc]
        for i, (dx, dy) in zip((a, b, c, d), ((0, 0), (8, 0), (0, 8), (8, 8))):
            morceau = tuile_s4m(tuiles, i)
            planche.alpha_composite(recolorer(morceau, teinte) if teinte else morceau, (n * 16 + dx, dy))
        for couleur, gx, gy in gemmes:
            planche.alpha_composite(recolorer(gemme, couleur) if couleur else gemme, (n * 16 + gx, gy))
        if avec_cristal:
            planche.alpha_composite(recolorer(cristal, avec_cristal) if isinstance(avec_cristal, str) else cristal, (n * 16 + 3, 1))
        planche.alpha_composite(tuile_s4m(tuiles, gravats[0]), (n * 16, 24))
        planche.alpha_composite(tuile_s4m(tuiles, gravats[1]), (n * 16 + 8, 24))
    planche.save(os.path.join(SORTIE, "s4m", "filons.png"))
    print("ok s4m/filons.png")


def composer_echelle_planche():
    """Échelle (tuiles 96 + 97) et planche de puits (tuile 66) sans leur fond sombre opaque."""
    tuiles = Image.open(os.path.join(SORTIE, "s4m", "tuiles.png")).convert("RGBA")
    fond = (22, 28, 34, 255)
    for nom, indices in (("echelle", (96, 97)), ("planche", (66, 66))):
        im = Image.new("RGBA", (16, 8), (0, 0, 0, 0))
        for n, i in enumerate(indices):
            im.alpha_composite(tuile_s4m(tuiles, i), (n * 8, 0))
        px = im.load()
        for y in range(8):
            for x in range(16):
                if px[x, y] == fond:
                    px[x, y] = (0, 0, 0, 0)
        im.save(os.path.join(SORTIE, "s4m", f"{nom}.png"))
        print(f"ok s4m/{nom}.png")


def composer_bulles():
    """Bulles d'émotion en cases de 18 x 16, alignées en bas et centrées."""
    planche = Image.open(io.BytesIO(lire_rar(PACK2_RAR, PACK2_PLANCHE))).convert("RGBA")
    im = Image.new("RGBA", (18 * len(BULLES), 16), (0, 0, 0, 0))
    for n, (nom, x, y, l, h) in enumerate(BULLES):
        im.alpha_composite(planche.crop((x, y, x + l, y + h)), (n * 18 + (18 - l) // 2, 16 - h))
    chemin = os.path.join(SORTIE, "interface", "bulles.png")
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    im.save(chemin)
    print("ok interface/bulles.png")


PAPIER_ZIP = "Humble Gift - Paper UI System.zip"
PAPIER = {  # Humble Pixel, Paper UI System v1.1 : usage commercial permis, modification permise, pas de redistribution.
    "carte": "Sprites/Paper UI Pack/Plain/9 Rewards/1.png",
    "bandeau": "Sprites/Paper UI Pack/Plain/4 Notification/2.png",
    "ruban": "Sprites/Paper UI Pack/Plain/2 Headers/4.png",
    "case": "Sprites/Content/5 Holders/4.png",
    "rond": "Sprites/Content/5 Holders/23.png",
    "tampon": "Sprites/Content/9 Stamp/Stamp Mark/1.png",
}


def composer_papier():
    """Pièces d'interface en papier (cartes, rubans, cases) pour la pêche."""
    for nom, interne in PAPIER.items():
        ecrire(f"papier/{nom}.png", lire(("zip", PAPIER_ZIP, f"Humble Gift - Paper UI System v1.1/{interne}")))
        print("ok", f"papier/{nom}.png")


def main():
    if SEUL_PAPIER:
        composer_papier()
        return
    if "--filons" in sys.argv:
        composer_filons()
        return
    for dest, source, crop in SELECTION:
        data = lire(source)
        if crop:
            im = Image.open(BytesIO(data)).convert("RGBA")
            x, y, w, h = crop
            buf = BytesIO()
            im.crop((x, y, x + w, y + h)).save(buf, "PNG")
            data = buf.getvalue()
        ecrire(dest, data)
        print("ok", dest)
    composer_filons()
    composer_echelle_planche()
    composer_bulles()
    composer_lunette()
    composer_solaria(PACKS, SORTIE)
    composer_heros(PACKS, SORTIE)
    composer_toundra(PACKS, SORTIE)
    composer_rivage(PACKS, SORTIE)
    composer_meubles()
    composer_songes()
    composer_papier()
    for s in SONS_SPROUT:
        ecrire(f"audio/{s}.wav", lire(("zip", SORRY_ZIP, f"Sprout Sorry pack/Audio/{s}.wav")))
    if DL:
        for s in SONS_KENNEY:
            shutil.copy(os.path.join(DL, "rpgsounds", "OGG", f"{s}.ogg"), os.path.join(SORTIE, "audio", f"{s}.ogg"))
        os.makedirs(os.path.join(SORTIE, "musique"), exist_ok=True)
        for dest, src in MUSIQUES.items():
            shutil.copy(os.path.join(DL, "jrpg4", src), os.path.join(SORTIE, "musique", dest))
        os.makedirs(os.path.join(SORTIE, "polices"), exist_ok=True)
        shutil.copy(os.path.join(DL, "font", "PixelifySans.ttf"), os.path.join(SORTIE, "polices", "PixelifySans.ttf"))
        shutil.copy(os.path.join(DL, "font", "OFL.txt"), os.path.join(SORTIE, "polices", "OFL.txt"))
    print("termine")


if __name__ == "__main__":
    main()
