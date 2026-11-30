"""Assemble the village market street from 16px material cells and painted swatches."""

from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter, ImageStat
from village_ground_finish import treatment_area


SCRIPTS = Path(__file__).resolve().parent
LAYOUT = SCRIPTS / "market-lane.tiles"
ATLAS = SCRIPTS.parent / "public/assets/village-terrain/market-lane.png"
CELL = 16
START_ROW = 5
SWATCH = 32
MATERIALS = "GCP"
STONE = {"spring": (151, 145, 116), "summer": (149, 143, 113),
         "autumn": (159, 138, 112), "winter": (171, 176, 180)}


def read_layout():
    rows = ["".join(line.split()) for line in LAYOUT.read_text(encoding="utf-8").splitlines()
            if line.strip() and not line.lstrip().startswith(";")]
    if not rows or any(len(row) != 32 or set(row) - set(".GCP") for row in rows):
        raise ValueError(f"{LAYOUT.name} needs 32 material cells per row")
    return rows


def material_field(rows, letters):
    """A shared junction comes from four neighboring cell centres, including diagonal corners."""
    cells = Image.new("L", (32, len(rows)))
    cells.putdata([255 if symbol in letters else 0 for row in rows for symbol in row])
    return cells.resize((cells.width * CELL, cells.height * CELL), Image.Resampling.BICUBIC)


@lru_cache(maxsize=1)
def atlas_patches():
    with Image.open(ATLAS) as source:
        if source.size != (3 * SWATCH, 3 * SWATCH):
            raise ValueError(f"{ATLAS.name} must contain nine 32px swatches")
        atlas = source.convert("RGB")
    return [[atlas.crop((col*SWATCH, row*SWATCH, (col+1)*SWATCH, (row+1)*SWATCH))
             for row in range(3)] for col in range(3)]


def painted_material(column, target, size, contrast):
    patches = atlas_patches()[column]
    colored = []
    for patch in patches:
        # Keep each artist-painted light, crack and hue variation. Register the
        # three swatches to one seasonal midtone so seams never jump in value.
        channels = zip(patch.split(), ImageStat.Stat(patch).median, target)
        recolored = Image.merge("RGB", [ch.point(lambda value: round(tone + (value - center) * contrast))
                                        for ch, center, tone in channels])
        colored.append(recolored)
    surface = Image.new("RGB", size)
    # The second course starts half a swatch over (running bond for the stone).
    # Whole-pixel translation preserves the light direction and pixel clusters.
    for row, y in enumerate(range(-9, size[1], SWATCH)):
        for col, x in enumerate(range(-SWATCH + (row % 2)*16, size[0], SWATCH)):
            variant = (col*29 ^ row*67 ^ (col+row)*11) % 3
            surface.paste(colored[variant], (x, y))
    return surface


def ink_edge(field, relief, start, finish):
    """The illustrated grass grain breaks the material boundary by one or two pixels."""
    ragged = ImageChops.add(field, relief, scale=1, offset=-128)
    return ragged.point(lambda value: round((value-start) * 255 / (finish-start)))


def paint_market_lane(ground, season, spring, rows=None):
    rows = read_layout() if rows is None else rows
    top, height = START_ROW * CELL, len(rows) * CELL
    area = (0, top, ground.width, top + height)
    street = ground.crop(area)
    # These samples are outside the modular area: the existing approaches set its palette.
    meadow = ImageStat.Stat(ground.crop((70, 140, 101, 152))).median
    clay = ImageStat.Stat(ground.crop((195, 12, 202, 52))).median
    tones = (meadow, clay, STONE[season])
    contrasts = (.60, .68, .91) if season != "winter" else (.43, .61, .75)
    grass, dirt, stone = [painted_material(col, tone, street.size, contrasts[col])
                          for col, tone in enumerate(tones)]
    # Carry through the local meadow's light and tufts only where meadow
    # actually existed. A repainted road cell cannot ghost through as grass.
    red, green, _ = spring.crop(area).split()
    spring_tone = ImageChops.subtract(green, red, offset=128)
    old_meadow = spring_tone.filter(ImageFilter.MedianFilter(3)).point(
        lambda value: max(0, min(134, (value - 124) * 5)))
    grass = Image.composite(street, grass, old_meadow)
    light = grass.convert("L")
    relief = ImageChops.subtract(light, light.filter(ImageFilter.BoxBlur(2)), offset=128).point(
        lambda value: 128 + (value - 128) * 3)
    road = ink_edge(material_field(rows, "CP"), relief, 109, 145)
    paving = ink_edge(material_field(rows, "P").filter(ImageFilter.MinFilter(3)), relief, 110, 145)
    surface = Image.composite(stone, Image.composite(dirt, grass, road), paving)

    # Blend only at the perimeter of the authored district, keeping every
    # interior material independent of the old road, even when it becomes grass.
    coverage = material_field(rows, MATERIALS)
    # Leave enough room for the old painting to meet even the first/last layout row.
    padded = Image.new("L", (coverage.width, coverage.height + 12))
    padded.paste(coverage, (0, 6))
    soft = padded.filter(ImageFilter.GaussianBlur(3)).crop((0, 6, coverage.width, 6+height))
    registration = ImageChops.multiply(coverage, soft)
    vertical = Image.new("L", (1, height))
    vertical.putdata([round(255 * min(1, y / 7, (height-1-y) / 7)) for y in range(height)])
    registration = ImageChops.multiply(registration, vertical.resize(street.size))
    registration = ImageChops.multiply(registration, treatment_area(ground.size).crop(area))
    output = ground.copy()
    output.paste(surface, area, registration)
    return output
