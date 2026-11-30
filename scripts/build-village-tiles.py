"""Cut reusable 16 px terrain materials from the original seasonal village paintings."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageStat


ASSETS = Path(__file__).resolve().parents[1] / "public" / "assets"
TILE = 16
COLUMNS = 4

# These patches contain only their material. Scenery and shorelines belong to
# the map composer so that they can follow a different road or pond layout.
GRASS_PATCHES = [
    (76, 39), (136, 48), (244, 37), (355, 47),
    (49, 152), (76, 192), (113, 167), (340, 159),
    (67, 227), (125, 205), (331, 70), (436, 55),
]
WATER_PATCHES = [
    (236, 228), (232, 236), (245, 244), (204, 249),
    (254, 249), (244, 252), (249, 256), (204, 255),
    (236, 235), (245, 256), (256, 246), (232, 240),
]
# Only a narrow strip of the original road is free of grass and bank shadows.
# Pair strips from different stretches to fill each tile with packed earth.
ROAD_STRIPS = [
    (43, 118), (74, 118), (110, 118), (134, 118), (60, 118), (92, 118),
    (314, 114), (337, 114), (361, 114), (411, 115), (448, 115), (473, 115),
]

# Midtones place the more saturated paintings alongside the village's timber,
# clay and slate sprites. Native flecks, grain and blades supply the shading.
MIDTONES = {
    "spring": ((115, 140, 57), (191, 146, 75), (39, 125, 160)),
    "summer": ((97, 144, 52), (196, 147, 73), (34, 127, 161)),
    "autumn": ((170, 126, 54), (184, 133, 72), (49, 121, 147)),
    "winter": ((205, 220, 226), (159, 146, 129), (69, 139, 169)),
}


def samples(source, coordinates):
    return [source.crop((x, y, x + TILE, y + TILE)) for x, y in coordinates]


def road_samples(source):
    # The lane is only about eight clear pixels across. Remove its cross-slope
    # shadow before joining strips so it won't form a repeated stripe.
    strips = []
    for x, y in ROAD_STRIPS:
        strip = source.crop((x, y, x + TILE, y + 8))
        strips.append(strip)
    mean = tuple(sum(v) / len(strips) for v in zip(*(ImageStat.Stat(s).mean for s in strips)))
    for strip in strips:
        for y in range(strip.height):
            row = strip.crop((0, y, TILE, y + 1))
            levels = ImageStat.Stat(row).mean
            channels = [
                channel.point([round(v + (target - center) * 0.85) for v in range(256)])
                for channel, center, target in zip(row.split(), levels, mean)
            ]
            strip.paste(Image.merge("RGB", channels), (0, y))
    patches = []
    for index, strip in enumerate(strips):
        patch = Image.new("RGB", (TILE, TILE))
        patch.paste(strip, (0, 0))
        patch.paste(strips[(index + 5) % len(strips)], (0, 8))
        if index % 2:
            patch = patch.transpose(Image.Transpose.ROTATE_90)
        patches.append(patch)
    return patches


def material_band(patches, midtone, contrast):
    band = Image.new("RGB", (TILE * COLUMNS, 3 * TILE))
    for index, patch in enumerate(patches):
        band.paste(patch, (index % COLUMNS * TILE, index // COLUMNS * TILE))
    mean = ImageStat.Stat(band).mean
    channels = [
        channel.point([round((v - center) * contrast + target) for v in range(256)])
        for channel, center, target in zip(band.split(), mean, midtone)
    ]
    # All variants share the same ink palette, including at adjoining edges.
    return Image.merge("RGB", channels).quantize(32, dither=Image.Dither.NONE).convert("RGB")


def build(season, midtones):
    source = Image.open(ASSETS / "seasons-v1" / "maps" / f"farm-village-{season}.png").convert("RGB")
    turf = material_band(samples(source, GRASS_PATCHES), midtones[0], 0.85)
    dirt = material_band(road_samples(source), midtones[1], 0.85)
    water = material_band(samples(source, WATER_PATCHES), midtones[2], 0.9)

    # A short reverse diagonal becomes a horizontal ripple after projection.
    # Most water variants remain quiet so groups of ripples have room to read.
    ripples = ImageDraw.Draw(water)
    base = midtones[2]
    for x, y in ((6, 10), (40, 25), (20, 37)):
        ripples.line((x, y, x + 2, y - 2), fill=tuple(v + 16 for v in base))
        ripples.point((x + 3, y - 3), fill=tuple(v + 8 for v in base))

    atlas = Image.new("RGB", (turf.width, turf.height * 3))
    for index, band in enumerate((turf, dirt, water)):
        atlas.paste(band, (0, index * band.height))
    return atlas


if __name__ == "__main__":
    destination = ASSETS / "village-terrain"
    destination.mkdir(exist_ok=True)
    for name, colors in MIDTONES.items():
        build(name, colors).save(destination / f"{name}-tiles.png", optimize=True)
