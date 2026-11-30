"""Local material finish for the illustrated farm's 512×352 seasonal paintings."""

from functools import lru_cache
from pathlib import Path
from random import Random

from PIL import Image, ImageChops, ImageDraw, ImageFilter


# These are the native artwork's material boundaries, shared by all four masters.
# Keep the forest, pond bank, garden beds and stone/flower island as painted.
PRESERVE = (
    [(0, 0), (65, 0), (39, 12), (21, 23), (0, 36)],
    [(389, 0), (394, 13), (417, 23), (454, 28), (477, 37), (490, 61),
     (491, 91), (512, 104), (512, 0)],
    [(0, 278), (16, 279), (32, 284), (42, 293), (66, 300), (90, 306),
     (116, 304), (133, 303), (149, 305), (173, 297), (199, 299),
     (220, 300), (242, 304), (261, 306), (279, 311), (301, 324),
     (340, 325), (377, 325), (410, 321), (457, 316), (486, 297),
     (500, 280), (512, 277), (512, 352), (0, 352)],
    [(183, 245), (195, 229), (211, 223), (223, 214), (245, 211), (266, 215),
     (277, 228), (285, 240), (288, 256), (277, 278), (255, 290), (236, 297),
     (217, 296), (202, 289), (186, 281), (178, 263)],
    [(415, 144), (436, 141), (483, 143), (484, 199), (415, 200)],
    [(311, 229), (369, 226), (374, 230), (372, 273), (312, 274)],
    [(408, 229), (499, 227), (502, 274), (407, 276)],
    [(407, 287), (497, 286), (500, 325), (408, 328)],
    [(180, 110), (186, 101), (201, 96), (215, 99), (226, 112), (223, 130),
     (214, 139), (192, 141), (180, 128)],
)


@lru_cache(maxsize=1)
def treatment_area(size):
    mask = Image.new("L", size, 255)
    draw = ImageDraw.Draw(mask)
    for polygon in PRESERVE:
        draw.polygon(polygon, fill=0)
    # Feather only outside protected details, then keep reciprocal-map seams exact.
    soft = mask.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(4))
    edge = Image.new("L", size)
    for inset in range(23):
        ImageDraw.Draw(edge).rectangle((inset, inset, size[0] - inset - 1, size[1] - inset - 1),
                                       fill=round(255 * max(0, inset - 5) / 17))
    return ImageChops.multiply(ImageChops.multiply(mask, soft), edge)


# Channel offsets keep a continuum of native tones. A little sky color in green
# shadows and a lighter clay tone separate the lane from its grassy shoulder.
GRASS_TINT = {"spring": (-1, 7, 33), "summer": (-6, -5, 35),
              "autumn": (-3, 10, 31), "winter": (-4, -2, -3)}
DIRT_TINT = {"spring": (-4, 4, 21), "summer": (-9, 1, 22),
             "autumn": (-4, 5, 19), "winter": (0, 1, 4)}


# Native coordinates in the existing remaster sheet. Stencils remove the
# surrounding tile background while retaining each painted blade and pebble.
DONOR = Path(__file__).resolve().parents[1] / "public/assets/art-remaster-v1/source/terrain-grass-path.png"


def distribute_brushwork(texture, map_size, seed):
    rng = Random(seed)
    width, height = min(31, texture.width), min(23, texture.height)
    overlap = 4
    mask = Image.new("L", (width, height))
    mask.putdata([round(255 * min(1, (x+1)/overlap, (y+1)/overlap))
                  for y in range(height) for x in range(width)])
    surface = Image.new("L", map_size, 128)
    mirrored = texture.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    for y in range(0, surface.height, height-overlap):
        for x in range(0, surface.width, width-overlap):
            shifted = ImageChops.offset(rng.choice((texture, mirrored)),
                                        rng.randrange(texture.width), rng.randrange(texture.height))
            surface.paste(shifted.crop((0, 0, width, height)), (x, y), mask)
    return surface


@lru_cache(maxsize=1)
def material_reliefs(map_size):
    """Read the tile painter's light and dark strokes independently of the palette."""
    with Image.open(DONOR) as sheet:
        def sample(box, size):
            texture = sheet.crop(box).convert("L").resize(size, Image.Resampling.BOX)
            return ImageChops.subtract(texture, texture.filter(ImageFilter.BoxBlur(3)), offset=128)
        # The first tile is turf; the center of the second tile is uninterrupted clay.
        grass = sample((6, 6, 306, 306), (50, 50))
        clay = sample((430, 5, 502, 300), (14, 53))
        return distribute_brushwork(grass, map_size, 531), distribute_brushwork(clay, map_size, 862)


@lru_cache(maxsize=1)
def meadow_density(size):
    rng = Random(22514)
    patches = Image.new("L", (15, 11))
    patches.putdata([rng.randrange(256) for _ in range(15 * 11)])
    return patches.resize(size, Image.Resampling.BICUBIC)


BLADES = (
    ((76, 51, 139, 100), ("..x.....", "..xx....", "xx.xx.xx", ".xx.xxxx", ".xxxxxx.", "..xxxxx.", "...xx...")),
    ((222, 166, 290, 223), ("........", "...xx...", "x..xx.x.", "xx.xxxxx", ".xxxxxx.", ".xxxxxx.", "..xxxx..")),
    ((22, 112, 83, 165), ("..x....", "..xx.x.", "xx.xxx.", ".xxxxx.", ".xxxx..", ".......")),
)
CLAY = (
    ((449, 20, 493, 51), ("x.xx..", "x.xxx.", "..xx..", "......")),
    ((459, 125, 481, 146), ("xx..", "xxx.", "xxx.", ".x..")),
)


@lru_cache(maxsize=2)
def donor_motifs(road):
    with Image.open(DONOR) as donor:
        shapes = []
        for box, rows in CLAY if road else BLADES:
            size = len(rows[0]), len(rows)
            relief = donor.crop(box).convert("L").resize(size, Image.Resampling.BOX)
            tones = [(x, y, relief.getpixel((x, y))) for y, row in enumerate(rows)
                     for x, cell in enumerate(row) if cell == "x"]
            lo, hi = min(p[2] for p in tones), max(p[2] for p in tones)
            shapes.append([(x - size[0]//2, y - size[1] + 2, round(3 * (value-lo)/(hi-lo)))
                           for x, y, value in tones])
        return shapes


def paint_native_clusters(surface, source, season, material, area):
    painted, native = surface.load(), source.load()
    rng = Random(22514)
    # Meadow tufts grow in patches separated by quiet grass; roadside accents
    # are more frequent where grass meets clay. Keep the snow drifts open.
    growth = meadow_density(surface.size).load()
    for row in range(11, surface.height - 12, 8):
        for col in range(11, surface.width - 12, 9):
            x, y = col + rng.randrange(6), row + rng.randrange(6)
            if area[x, y] < 235:
                continue
            r, g, _ = material[x, y]
            road = r - g > 34
            if not road and g - r < 7:
                continue
            near_road = any(material[x+dx, y+dy][0] - material[x+dx, y+dy][1] > 34
                            for dx, dy in ((-4, 0), (4, 0), (0, -4), (0, 4)))
            density = .20 if road else .70 if near_road else .12 + .54 * (growth[x, y] / 255) ** 2
            if season == "winter" and not road:
                density *= .13
            if rng.random() > density:
                continue
            # Remap the donor's relief to a four-tone ramp within this patch of
            # the season. Cap the light step to prevent solitary white glints.
            samples = [native[x+dx, y+dy] for dy in range(-4, 5) for dx in range(-4, 5)
                       if (material[x+dx, y+dy][0] - material[x+dx, y+dy][1] > 24) == road]
            samples.sort(key=lambda color: color[1])
            low, mid, high = samples[len(samples)//11], samples[len(samples)//2], samples[-1-len(samples)//11]
            base = painted[x, y]
            if road:
                dark_span = max(9, min(19, mid[1] - low[1]))
                light_span = max(4, min(12, high[1] - mid[1]))
            else:
                dark_span = max(19, min(32, mid[1] - low[1]))
                light_span = max(7, min(16, high[1] - mid[1]))
            ramp = [tuple(max(0, min(255, round(value + change * scale)))
                          for value, scale in zip(base, (1.08, 1, .5)))
                    for change in (-dark_span, -.60*dark_span, -.15*dark_span, light_span)]
            sign = rng.choice((-1, 1))
            for dx, dy, tone in rng.choice(donor_motifs(road)):
                px, py = x + sign*dx, y + dy
                if area[px, py] < 210:
                    continue
                painted[px, py] = ramp[tone]


def finish_village_ground(image, season, spring):
    """Use the spring painting to locate the same paths and meadow under winter snow."""
    area = treatment_area(image.size).load()
    source = image.load()
    spring_tones = spring.filter(ImageFilter.MedianFilter(3)).load()
    broad = image.filter(ImageFilter.BoxBlur(2)).load()
    turf, clay = (texture.load() for texture in material_reliefs(image.size))
    density = meadow_density(image.size).load()
    result = image.copy()
    pixels = result.load()
    meadow_tint, earth_tint = GRASS_TINT[season], DIRT_TINT[season]
    for y in range(5, image.height - 5):
        for x in range(5, image.width - 5):
            weight = area[x, y] / 255
            if not weight:
                continue
            sr, sg, _ = spring_tones[x, y]
            road = max(0, min(1, (sr - sg + 5) / 53))
            # Two-pixel clusters share a sample without introducing a visible tile
            # grid. Wider coherent strokes in the painting remain recognizable.
            band = (y // 2 * 3 + x // 17) % 5
            anchor_x = x - (x + band) % 2
            anchor_y = y - (y + (x // 13) % 2) % 2
            anchor = source[anchor_x, anchor_y]
            raw, local = source[x, y], broad[x, y]
            grain = .43 * (anchor[1] - local[1]) + .26 * (raw[1] - local[1])
            # Step the finished light, not just its variation, into native pixel
            # clusters. Isolated taller blades from the source can catch the sun.
            step = 8 - 2 * road
            value = step * round((local[1] + grain) / step)
            detail = max(0, anchor[1] - local[1] - 10) * .32
            delta = value - local[1] + detail
            shoulder = 4 * road * (1 - road)
            # Use the same authored pixel strokes as the ground tiles across
            # the open meadow. Keep soft seasonal shading and irregular banks.
            blade, grit = turf[x, y] - 128, clay[x, y] - 128
            coverage = (0.30 + 0.70 * density[x, y] / 255) * (1 - shoulder)
            if season == "winter":
                coverage *= 0.24
            brush = blade * (1 - road) * 0.91 + grit * road * 0.54
            delta = delta * (1 - 0.67 * coverage) + brush * coverage
            chip = min(1, max(0, (local[0] - anchor[0] + 9) / 18))
            tint = [a + (b - a) * road for a, b in zip(meadow_tint, earth_tint)]
            # Where two materials meet, use the native pixel colors to avoid
            # smearing the ochre edge into grass. Broken dark tufts mark the bank.
            target = [v + delta + tint[i] + shoulder * (.8 * (r - v) - 6 * chip)
                      for i, (v, r) in enumerate(zip(local, raw))]
            pixels[x, y] = tuple(max(0, min(255, round(v + (t - v) * weight)))
                                 for v, t in zip(raw, target))
    paint_native_clusters(result, image, season, spring_tones, area)
    return result
