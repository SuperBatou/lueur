"""Prépare les FX des sorts depuis assets-fx/ (packs ajoutés par Benjamin) vers public/assets/fx/.

- Planches de BDragon1727 (64×64, 9 rangées de couleurs) : on garde une rangée par élément, dans
  l'ordre de src/monde/fx.ts : lumière (rangée blanche teintée d'or), givre, braise, foudre, nature, blanc.
- Super Pixel Effects Gigapack (unTied Games) : planches copiées telles quelles.

Usage : python3 tools/fx.py
"""
import glob, os, shutil
from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RACINE, 'assets-fx')
DST = os.path.join(RACINE, 'public', 'assets', 'fx')

# rangées des planches BDragon : 0 orange, 1 violet, 2 bleu, 3 vert, 4 sable, 5 blanc, 6 mauve, 7 rouge, 8 indigo
RANGEES = [('lumiere', 5, (255, 214, 110)), ('givre', 2, None), ('braise', 0, None), ('foudre', 1, None), ('nature', 3, None), ('blanc', 5, None)]

BDRAGON = {
    'eclat': ('effect-fx-pixel', 293),     # impact : éclair en étoile, puis étincelles
    'scintille': ('effect-fx-pixel', 230), # petit impact rapide
    'anneau': ('effect-fx-pixel', 475),    # onde qui s'élargit
    'explosion': ('rpg-effect', 863),      # explosion hérissée
    'nova': ('rpg-effect', 1227),          # étoile à huit branches
    'cristal': ('rpg-effect', 1348),       # étoile de glace
    'vapeur': ('rpg-effect', 1724),        # nuage qui gonfle
    'griffes': ('rpg-effect', 945),        # ronces qui griffent
    'vrilles': ('effect-fx-pixel', 655),   # vrilles qui poussent
    'pointes': ('rpg-effect', 1176),       # pointes qui jaillissent
    'breche': ('rpg-effect', 1782),        # tourbillon : la brèche du Songe sans fond
}

GIGAPACK = {
    'foudre': 'lightning/lightning_burst_001/lightning_burst_001_small_violet',
    'aura': 'lightning/lightning_aura_002/lightning_aura_002_small_blue',
    'flamme': 'fire/fire_looping_003a/fire_looping_003a_small_orange',
}


def teinter(im, teinte):
    """Dégradé : les gris sombres deviennent dorés, les clairs presque blancs (lumière chaude)."""
    r, g, b, a = im.split()
    l = Image.merge('RGB', (r, g, b)).convert('L')
    def canal(c, blanc):
        return lambda v: min(255, int(c * min(1, v / 170) + (blanc - c) * max(0, (v - 170) / 85)))
    return Image.merge('RGBA', (l.point(canal(teinte[0], 255)), l.point(canal(teinte[1], 250)), l.point(canal(teinte[2], 225)), a))


def main():
    os.makedirs(DST, exist_ok=True)
    for nom, (pack, n) in BDRAGON.items():
        src = glob.glob(os.path.join(SRC, pack, '*', f'{n}.png'))[0]
        im = Image.open(src).convert('RGBA')
        k = im.size[0] // 64
        out = Image.new('RGBA', (k * 64, len(RANGEES) * 64), (0, 0, 0, 0))
        for i, (_, r, teinte) in enumerate(RANGEES):
            bande = im.crop((0, r * 64, k * 64, r * 64 + 64))
            if teinte: bande = teinter(bande, teinte)
            out.alpha_composite(bande, (0, i * 64))
        out.save(os.path.join(DST, f'{nom}.png'), optimize=True)
        print(f'{nom}: {k} images ({pack}/{n})')
    for nom, chemin in GIGAPACK.items():
        d = os.path.join(SRC, 'super-pixel-effects-gigapack', 'spritesheet', chemin)
        shutil.copyfile(os.path.join(d, 'spritesheet.png'), os.path.join(DST, f'{nom}.png'))
        lignes = open(os.path.join(d, 'spritesheet.txt')).read().strip().splitlines()
        l, h = lignes[0].split('=')[1].split()[2:]
        print(f'{nom}: {len(lignes)} images de {l}×{h}')


if __name__ == '__main__':
    main()
