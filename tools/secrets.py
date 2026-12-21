"""Les secrets (v1.7) : les objets qu'ils donnent, assemblés et recolorés depuis les images déjà présentes dans public/assets.

Écrit public/assets/secrets/meubles.png (cases de 48 px, posés en bas au milieu) secrets/icones.png (cases de 32 px)
et secrets/decor.png (cases de 32 px : ce qu'on trouve dans les royaumes),
dans l'ordre de MEUBLES_SECRETS : cadre 300 + rang dans src/data/meubles.ts.
Usage : python -I tools/secrets.py  (depuis la racine du projet)
"""
import colorsys
import os
import sys
from PIL import Image, ImageDraw

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(sys.argv[0])))
A = os.path.join(RACINE, "public", "assets")
CONTOUR = (74, 44, 42, 255)


def lire(chemin):
    return Image.open(os.path.join(A, chemin + ".png")).convert("RGBA")


def recolorer(im, hexa, force=1.0, base=0.45, gain=0.9):
    r0, g0, b0 = (int(hexa[k:k + 2], 16) for k in (1, 3, 5))
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            k = base + gain * (0.299 * r + 0.587 * g + 0.114 * b) / 255
            n = [min(255, int(c * k)) for c in (r0, g0, b0)]
            px[x, y] = tuple(int(c + (d - c) * force) for c, d in zip((r, g, b), n)) + (a,)
    return out


def rogner(im):
    return im.crop(im.getbbox())


def meuble(n):
    return rogner(lire("sprout/meubles").crop((n * 48, 0, n * 48 + 48, 48)))


def icone(n, taille=None):
    im = rogner(lire("icones/objets").crop(((n % 16) * 32, n // 16 * 32, (n % 16) * 32 + 32, n // 16 * 32 + 32)))
    return im.resize(taille, Image.NEAREST) if taille else im


def poser(*couches):
    """Assemble des (image, x du milieu, y du bas) dans une case de 48 px ; le sol est à y = 48."""
    out = Image.new("RGBA", (48, 48))
    for im, x, bas in couches:
        out.alpha_composite(im, (int(x - im.width / 2), bas - im.height))
    return out


def dessin(l, h, f):
    im = Image.new("RGBA", (l, h))
    f(ImageDraw.Draw(im))
    return im


def epouvantail():
    def f(d):
        bois, paille, ombre, bleu, bleu2 = (150, 98, 58), (240, 205, 112), (205, 160, 78), (92, 132, 190), (66, 98, 156)
        d.rectangle((10, 24, 13, 37), fill=CONTOUR); d.rectangle((11, 24, 12, 36), fill=bois)
        d.rectangle((1, 15, 22, 19), fill=CONTOUR); d.rectangle((4, 16, 19, 18), fill=bleu)      # les bras
        d.rectangle((1, 16, 3, 18), fill=paille); d.rectangle((20, 16, 22, 18), fill=paille)
        d.rectangle((6, 15, 17, 29), fill=CONTOUR); d.rectangle((7, 16, 16, 27), fill=bleu)       # la veste
        d.rectangle((7, 24, 16, 27), fill=bleu2)
        d.rectangle((9, 19, 10, 20), fill=(236, 120, 96)); d.rectangle((13, 23, 15, 25), fill=(240, 205, 112))
        for x in (7, 10, 13, 16):
            d.point((x, 28), fill=paille); d.point((x, 29), fill=ombre)
        d.rectangle((6, 6, 17, 15), fill=CONTOUR); d.rectangle((7, 7, 16, 14), fill=paille)       # la tête
        d.rectangle((7, 13, 16, 14), fill=ombre)
        d.point((9, 10), fill=CONTOUR); d.point((14, 10), fill=CONTOUR)
        d.line((10, 13, 13, 13), fill=CONTOUR); d.point((9, 12), fill=CONTOUR); d.point((14, 12), fill=CONTOUR)
        d.rectangle((3, 5, 20, 7), fill=CONTOUR); d.line((4, 6, 19, 6), fill=(196, 128, 66))      # le chapeau
        d.rectangle((7, 0, 16, 5), fill=CONTOUR); d.rectangle((8, 1, 15, 4), fill=(214, 150, 80)); d.line((8, 4, 15, 4), fill=(180, 66, 66))
    return poser((dessin(24, 38, f), 24, 48))


def theiere():
    def f(d):
        c, cl, o = (232, 120, 110), (250, 170, 150), (190, 82, 86)
        d.ellipse((3, 5, 16, 16), fill=CONTOUR); d.ellipse((4, 6, 15, 15), fill=c)
        d.rectangle((5, 13, 14, 14), fill=o); d.rectangle((6, 8, 7, 10), fill=cl)
        d.line((16, 11, 19, 6), fill=CONTOUR, width=2); d.point((18, 8), fill=c)
        d.arc((0, 7, 6, 14), 90, 270, fill=CONTOUR)
        d.rectangle((6, 3, 13, 5), fill=CONTOUR); d.rectangle((7, 4, 12, 4), fill=cl); d.rectangle((9, 1, 10, 3), fill=CONTOUR)
        d.point((9, 10), fill=CONTOUR); d.point((13, 10), fill=CONTOUR); d.line((10, 12, 12, 12), fill=CONTOUR)
    return poser((meuble(0), 24, 48), (dessin(20, 18, f), 24, 41))


def horloge():
    h = recolorer(meuble(52), "#8f7be0", 0.65)
    return poser((h, 24, 48))


def souris():
    s = rogner(lire("sprout/pnj_souris_grise").crop((0, 16, 16, 32)))
    return poser((meuble(56), 20, 48), (s, 38, 48))


def arc_en_ciel():
    b = meuble(32)
    px = b.load()
    for y in range(b.height):
        for x in range(b.width):
            r, g, bl, a = px[x, y]
            if a and r > 150 and g > 110 and bl < 120 and 4 < y < b.height - 1 and 1 < x < b.width - 2:
                c = colorsys.hsv_to_rgb(min(0.8, (y - 4) / (b.height - 5) * 0.8), 0.55, 1)
                px[x, y] = tuple(int(v * 255) for v in c) + (a,)
    return poser((b, 24, 48))


def puits():
    im = recolorer(meuble(33), "#b9a8ee", 0.45)
    d = ImageDraw.Draw(im)
    d.ellipse((im.width // 2 - 10, 8, im.width // 2 + 9, 16), fill=(120, 226, 240, 255))
    for x, y in ((-6, 11), (1, 9), (5, 13)):
        d.point((im.width // 2 + x, y), fill=(255, 255, 255, 255))
    return poser((im, 24, 48))


def chat():
    # Assis de face : o contour, r roux, c clair, s rayures, y yeux de braise, n nez, b blanc.
    lignes = """
..oo......oo......
.orro....orro.....
.orrroooorrro.....
.orrrsrrsrrro.....
orrrrsrrsrrrro....
orrrrrrrrrrrro....
orryyrrrryyrro..oo
orryorrrroyrro.oro
orrrrrnnrrrrro.oso
.orrrccccrrro..oro
..oorccccroo..orro
..orrrccrrrooorso.
.orrrrccrrrrorrro.
.osrrrccrrrsorro..
.orrrrccrrrrooo...
.osrrrrrrrrso.....
.orccorrocc ro....
..oooooooooo......
""".strip("\n").split("\n")
    coul = {"o": CONTOUR, "r": (244, 138, 62, 255), "c": (255, 226, 178, 255), "s": (200, 84, 40, 255), "y": (255, 240, 120, 255), "n": (226, 92, 104, 255)}
    im = Image.new("RGBA", (18, 18))
    for y, l in enumerate(lignes):
        for x, c in enumerate(l.replace(" ", "")):
            if c in coul:
                im.putpixel((x, y), coul[c])
    return poser((im, 24, 48))


def boule():
    def f(d):
        d.line((9, 0, 9, 6), fill=CONTOUR)
        d.ellipse((1, 5, 17, 21), fill=(66, 58, 110))
        coul = [(255, 170, 214), (166, 226, 255), (255, 240, 170), (196, 176, 255), (240, 248, 255)]
        for y in range(6, 21, 3):
            for x in range(2, 17, 3):
                if (x + 0.5 - 9) ** 2 + (y + 0.5 - 13) ** 2 < 58:
                    d.rectangle((x, y, x + 1, y + 1), fill=coul[(x * 2 + y) // 3 % 5])
    def pied(d):
        d.rectangle((0, 0, 14, 2), fill=CONTOUR); d.rectangle((1, 1, 14, 1), fill=(226, 178, 90))
        d.rectangle((0, 0, 2, 37), fill=CONTOUR); d.rectangle((1, 1, 1, 36), fill=(226, 178, 90))
        d.rectangle((0, 36, 14, 38), fill=CONTOUR); d.rectangle((1, 37, 13, 37), fill=(190, 140, 66))
    return poser((dessin(15, 39, pied), 19, 48), (dessin(19, 22, f), 27, 34))


def nid():
    def f(d):
        paille, ombre, fonce = (240, 200, 104), (206, 156, 70), (150, 98, 58)
        d.ellipse((0, 11, 29, 24), fill=CONTOUR); d.ellipse((1, 12, 28, 23), fill=ombre)
        d.ellipse((4, 12, 25, 18), fill=fonce)
        for x, r in ((7, 0), (17, 0), (12, 2)):                                                   # trois œufs d'or
            d.ellipse((x - 1, 3 + r, x + 7, 15 + r), fill=CONTOUR); d.ellipse((x, 4 + r, x + 6, 14 + r), fill=(255, 208, 70))
            d.ellipse((x + 1, 5 + r, x + 3, 8 + r), fill=(255, 246, 190))
        d.pieslice((1, 8, 28, 23), 0, 180, fill=paille); d.arc((0, 8, 29, 24), 0, 180, fill=CONTOUR)
        for x in range(3, 26, 4):
            d.line((x, 17, x + 3, 19), fill=ombre); d.line((x + 1, 21 if 6 < x < 21 else 18, x + 3, 19), fill=fonce)
        d.line((0, 14, 3, 17), fill=paille); d.line((29, 13, 26, 17), fill=paille)
    return poser((dessin(30, 26, f), 24, 48))


def lanterne():
    return poser((meuble(41), 24, 48), (icone(169, (16, 22)), 24, 46))


def bonhomme():
    return poser((rogner(lire("toundra/hiver").crop((128, 64, 144, 96))), 24, 48))


def boite_musique():
    def f(d):
        d.rectangle((0, 6, 17, 17), fill=CONTOUR); d.rectangle((1, 7, 16, 16), fill=(176, 92, 128)); d.rectangle((1, 14, 16, 16), fill=(140, 66, 104))
        d.rectangle((3, 9, 14, 12), fill=(250, 214, 130)); d.point((5, 10), fill=CONTOUR); d.point((8, 11), fill=CONTOUR); d.point((11, 10), fill=CONTOUR)
        d.rectangle((0, 0, 17, 5), fill=CONTOUR); d.rectangle((1, 1, 16, 4), fill=(214, 128, 160))
        d.rectangle((18, 10, 20, 11), fill=(226, 178, 90)); d.rectangle((20, 8, 21, 10), fill=(226, 178, 90))
    return poser((meuble(0), 24, 48), (dessin(22, 18, f), 25, 42))


def bocal():
    b = icone(307, (18, 24))
    d = ImageDraw.Draw(b)
    d.rectangle((3, 11, 14, 20), fill=(110, 196, 236, 130))
    d.arc((5, 13, 11, 17), 0, 360, fill=(255, 255, 255, 190)); d.point((12, 14), fill=(255, 255, 255, 190)); d.point((12, 16), fill=(255, 255, 255, 190))
    d.point((7, 14), fill=(60, 90, 140, 255))
    return poser((meuble(0), 24, 48), (b, 24, 42))


def socle():
    def f(d):
        d.rectangle((0, 4, 25, 15), fill=CONTOUR); d.rectangle((1, 5, 24, 14), fill=(176, 172, 190)); d.rectangle((1, 12, 24, 14), fill=(140, 134, 158))
        d.rectangle((3, 0, 22, 4), fill=CONTOUR); d.rectangle((4, 1, 21, 3), fill=(206, 202, 216))
        d.rectangle((8, 7, 17, 10), fill=(233, 196, 106))
    return poser((dessin(26, 16, f), 24, 48))


def statue_icone():
    s = lire("sprout/joueur").crop((0, 0, 48, 48))
    return poser((rogner(socle()), 24, 48), (recolorer(rogner(s), "#ffd34d", 0.8), 24, 34))


# ─── Les cachettes des royaumes (src/monde/secrets.ts, dans l'ordre de CADRE_DECOR) ───
def decor(im, dx=0):
    out = Image.new("RGBA", (32, 32))
    out.alpha_composite(im, ((32 - im.width) // 2 + dx, 32 - im.height))
    return out


def bonhomme_nu():
    def f(d):
        bord, neige, ombre = (120, 168, 190), (244, 250, 252), (206, 228, 238)
        for x0, y0, x1, y1 in ((1, 14, 18, 27), (3, 7, 16, 18), (5, 0, 14, 9)):
            d.ellipse((x0, y0, x1, y1), fill=bord); d.ellipse((x0 + 1, y0 + 1, x1 - 1, y1 - 1), fill=ombre); d.ellipse((x0 + 1, y0 + 1, x1 - 2, y1 - 3), fill=neige)
    return dessin(20, 28, f)


def bouteille():
    def f(d):
        d.polygon([(1, 5), (4, 2), (11, 6), (12, 9), (9, 12), (6, 11)], fill=(50, 104, 92)); d.polygon([(3, 5), (5, 4), (10, 7), (10, 9), (8, 10)], fill=(142, 214, 186))
        d.line((11, 9, 14, 12), fill=(50, 104, 92), width=2); d.rectangle((13, 11, 15, 13), fill=(176, 122, 74)); d.line((5, 6, 8, 8), fill=(250, 238, 200), width=2)
    return dessin(17, 14, f)


def croix():
    def f(d):
        for a, b in (((1, 1), (12, 9)), ((12, 1), (1, 9))):
            d.line((*a, *b), fill=(120, 30, 40), width=4)
        for a, b in (((1, 1), (12, 9)), ((12, 1), (1, 9))):
            d.line((*a, *b), fill=(216, 60, 66), width=2)
    return dessin(14, 11, f)


def champignon(allume):
    def f(d):
        c, cl = ((255, 150, 196), (255, 230, 244)) if allume else ((196, 92, 104), (240, 214, 206))
        d.rectangle((3, 5, 6, 10), fill=CONTOUR); d.rectangle((4, 5, 5, 9), fill=(250, 236, 214))
        d.pieslice((0, 0, 9, 11), 180, 360, fill=CONTOUR); d.pieslice((1, 1, 8, 10), 180, 360, fill=c)
        d.point((3, 3), fill=cl); d.point((6, 2), fill=cl); d.point((6, 4), fill=cl)
    return dessin(10, 11, f)


def mur(ouvert):
    def f(d):
        if ouvert:
            d.ellipse((1, 2, 14, 24), fill=(20, 12, 22)); d.rectangle((1, 12, 14, 23), fill=(20, 12, 22))
            for x, y in ((0, 21), (4, 22), (10, 21), (13, 22)):
                d.rectangle((x, y, x + 3, y + 2), fill=(132, 96, 92)); d.line((x, y, x + 3, y), fill=(176, 132, 116))
        else:
            for y in range(0, 24, 6):
                for x in range(-4 if y % 12 else 0, 16, 8):
                    d.rectangle((x, y, x + 7, y + 5), fill=(120, 90, 100)); d.rectangle((x, y, x + 6, y + 4), fill=(158, 122, 122))
            fente = [(8, 2), (6, 6), (9, 10), (6, 14), (9, 18), (7, 23)]
            d.line(fente, fill=(34, 20, 30), width=2); d.line([(9, 10), (13, 8)], fill=(34, 20, 30)); d.line([(6, 14), (2, 17)], fill=(34, 20, 30))
    return dessin(16, 24, f)


def porte(ouverte):
    def f(d):
        craie = (255, 250, 236, 235)
        if ouverte:
            d.rectangle((1, 1, 14, 23), fill=(255, 236, 160, 255)); d.rectangle((4, 4, 11, 23), fill=(255, 252, 226, 255))
        for a in ((1, 0, 14, 0), (0, 1, 0, 23), (15, 1, 15, 23)):
            d.line(a, fill=craie)
        if not ouverte:
            d.rectangle((3, 4, 12, 11), outline=craie); d.point((12, 15), fill=craie); d.point((11, 15), fill=craie)
    return dessin(16, 24, f)


def vasque():
    def f(d):
        d.rectangle((2, 0, 13, 4), fill=(66, 58, 82)); d.rectangle((3, 1, 12, 3), fill=(140, 132, 160)); d.rectangle((3, 1, 12, 1), fill=(48, 40, 60))
        d.rectangle((6, 4, 9, 11), fill=(66, 58, 82)); d.rectangle((7, 4, 8, 10), fill=(140, 132, 160))
        d.rectangle((3, 11, 12, 14), fill=(66, 58, 82)); d.rectangle((4, 12, 11, 13), fill=(168, 160, 186))
    return dessin(16, 15, f)


def etoile():
    def f(d):
        pts = [(8, 0), (10, 5), (16, 6), (12, 10), (13, 15), (8, 12), (3, 15), (4, 10), (0, 6), (6, 5)]
        d.polygon(pts, fill=(255, 226, 120), outline=(196, 128, 58))
        d.point((6, 8), fill=CONTOUR); d.point((10, 8), fill=CONTOUR); d.point((5, 9), fill=(255, 150, 150)); d.point((11, 9), fill=(255, 150, 150)); d.point((8, 9), fill=CONTOUR)
    return dessin(17, 16, f)


DECORS_SECRETS = [bonhomme_nu, bouteille, croix, lambda: champignon(False), lambda: champignon(True), lambda: mur(False), lambda: mur(True), lambda: porte(False), lambda: porte(True), vasque, etoile]


# ─── Icônes des objets qui ne se posent pas (16 px, agrandies deux fois) ───
def i_chapeau():
    def f(d):
        d.rectangle((4, 1, 11, 11), fill=(28, 22, 38)); d.rectangle((5, 2, 10, 10), fill=(74, 64, 96)); d.rectangle((5, 2, 6, 7), fill=(112, 100, 142))
        d.rectangle((4, 8, 11, 9), fill=(204, 66, 78)); d.rectangle((0, 11, 15, 13), fill=(28, 22, 38)); d.line((1, 12, 14, 12), fill=(92, 80, 118))
    return dessin(16, 15, f)


def i_pantoufles():
    def f(d):
        for x, y in ((0, 0), (5, 6)):
            d.ellipse((x, y, x + 10, y + 7), fill=CONTOUR); d.ellipse((x + 1, y + 1, x + 9, y + 6), fill=(255, 158, 196)); d.ellipse((x + 5, y + 1, x + 9, y + 4), fill=(120, 60, 96))
            d.ellipse((x + 1, y + 1, x + 4, y + 4), fill=(255, 244, 250))
    return dessin(16, 14, f)


def i_bizz():
    return rogner(lire("sprout/abeille").crop((0, 0, 16, 16)))


def i_echo():
    def f(d):
        d.rectangle((5, 0, 10, 2), fill=(176, 122, 74)); d.ellipse((1, 2, 14, 15), fill=CONTOUR); d.ellipse((2, 3, 13, 14), fill=(196, 236, 240))
        for r in (4, 2):
            d.arc((8 - r - 1, 9 - r, 7 + r + 1, 8 + r), -60, 60, fill=(92, 120, 206)); d.arc((8 - r - 1, 9 - r, 7 + r + 1, 8 + r), 120, 240, fill=(92, 120, 206))
        d.rectangle((7, 8, 8, 9), fill=(92, 120, 206)); d.point((4, 5), fill=(255, 255, 255))
    return dessin(16, 16, f)


def i_grelot():
    def f(d):
        d.rectangle((6, 0, 9, 3), outline=CONTOUR); d.ellipse((2, 2, 13, 14), fill=CONTOUR); d.ellipse((3, 3, 12, 13), fill=(255, 208, 74)); d.ellipse((4, 4, 7, 7), fill=(255, 246, 196))
        d.line((3, 9, 12, 9), fill=(196, 134, 40)); d.rectangle((7, 10, 8, 13), fill=CONTOUR); d.ellipse((6, 9, 9, 11), fill=CONTOUR)
        d.point((1, 1), fill=(255, 150, 196)); d.point((14, 3), fill=(255, 150, 196))
    return dessin(16, 16, f)


def i_lampe():
    return icone(169)


def i_conque():
    def f(d):
        d.polygon([(1, 13), (3, 6), (8, 1), (13, 2), (15, 8), (12, 13), (6, 15)], fill=(140, 72, 84)); d.polygon([(2, 12), (4, 7), (8, 2), (12, 3), (14, 8), (11, 12), (6, 14)], fill=(255, 206, 178))
        d.line((4, 7, 9, 9), fill=(224, 142, 128)); d.line((6, 4, 11, 6), fill=(224, 142, 128)); d.line((3, 10, 7, 12), fill=(224, 142, 128))
        d.polygon([(9, 9), (14, 8), (11, 13), (7, 13)], fill=(240, 120, 140))
    return dessin(16, 16, f)


ICONES_SEULES = [i_chapeau, i_pantoufles, i_bizz, i_echo, i_grelot, i_lampe, i_conque, etoile]


# Dans l'ordre des cadres 300, 301… Le dernier reçoit en jeu la silhouette du héros choisi.
MEUBLES_SECRETS = [epouvantail, theiere, horloge, souris, arc_en_ciel, puits, chat, boule, nid, lanterne, bonhomme, boite_musique, bocal, socle]


def en_icone(im):
    im = rogner(im)
    k = min(1.0, 32 / im.width, 32 / im.height)
    if k < 1:
        im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.NEAREST)
    elif im.width <= 16 and im.height <= 16:  # petit dessin : deux fois plus grand
        im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
    out = Image.new("RGBA", (32, 32))
    out.alpha_composite(im, ((32 - im.width) // 2, (32 - im.height) // 2))
    return out


if __name__ == "__main__":
    os.makedirs(os.path.join(A, "secrets"), exist_ok=True)
    n = len(MEUBLES_SECRETS)
    g, p = Image.new("RGBA", (48 * n, 48)), Image.new("RGBA", (32 * (n + len(ICONES_SEULES)), 32))
    for i, f in enumerate(MEUBLES_SECRETS):
        im = f()
        g.paste(im, (48 * i, 0))
        p.paste(en_icone(statue_icone() if f is socle else im), (32 * i, 0))
    for i, f in enumerate(ICONES_SEULES):
        p.paste(en_icone(f()), (32 * (n + i), 0))
    g.save(os.path.join(A, "secrets", "meubles.png"))
    p.save(os.path.join(A, "secrets", "icones.png"))
    q = Image.new("RGBA", (32 * len(DECORS_SECRETS), 32))
    for i, f in enumerate(DECORS_SECRETS):
        q.paste(decor(f()), (32 * i, 0))
    q.save(os.path.join(A, "secrets", "decor.png"))
    print(n, "meubles :", ", ".join(f"{300 + i} {f.__name__}" for i, f in enumerate(MEUBLES_SECRETS)))
