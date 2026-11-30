"""Separate the village orchard tree into aligned, lossless trunk and crown layers."""

from pathlib import Path

from PIL import Image, ImageDraw


ASSETS = Path(__file__).resolve().parents[1] / "public/assets"
NATURE = ASSETS / "art-remaster-v1/props/nature"
OUT = ASSETS / "village-landmarks/orchard"
SOURCES = {
    "spring": NATURE / "tree.png",
    "summer": NATURE / "apple-tree.png",
    "autumn": ASSETS / "isometric-village/tree-autumn.png",
    "winter": ASSETS / "isometric-village/tree-winter.png",
}


def trunk_mask(trees, season):
    tree = trees[season]
    mask = Image.new("L", tree.size)
    for y in range(59, tree.height):
        for x in range(tree.width):
            r, g, b, alpha = tree.getpixel((x, y))
            if not alpha:
                continue
            if season == "summer":
                # The apple tree's three branch tips emerge lower in its crown.
                wood = y >= 71 or (y >= 63 and 32 <= x <= 61 and r > g * 1.23 and r > b * 1.9)
            else:
                # These three crowns are recolors. Bark pixels retain their color.
                wood = y >= 69 or (30 <= x <= 64 and
                    trees["spring"].getpixel((x, y)) == trees["autumn"].getpixel((x, y))
                    == trees["winter"].getpixel((x, y)))
            if wood:
                mask.putpixel((x, y), 255)
    # Exclude detached leaf outlines with bark-like colors.
    ImageDraw.floodfill(mask, (48, 81), 128)
    return mask.point(lambda value: 255 if value == 128 else 0)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    trees = {season: Image.open(path).convert("RGBA") for season, path in SOURCES.items()}
    for season, source in trees.items():
        mask = trunk_mask(trees, season)
        trunk = Image.new("RGBA", source.size)
        trunk.paste(source, mask=mask)
        canopy = source.copy()
        canopy.paste((0, 0, 0, 0), (0, 0, *source.size), mask)
        if Image.alpha_composite(trunk, canopy).tobytes() != source.tobytes():
            raise ValueError(f"{season}: tree layers must reproduce the source pixel for pixel")
        # Preserve the original seasonal moss pixels around the roots as well.
        trunk.save(OUT / f"{season}-trunk.png", optimize=True)
        canopy.save(OUT / f"{season}-canopy.png", optimize=True)
        print(f"{season}: opaque crown bounds {canopy.getbbox()} on {source.size}")


if __name__ == "__main__":
    main()
