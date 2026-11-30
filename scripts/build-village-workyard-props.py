"""Cut the four reusable workyard props from the same painted sheet as the village houses."""

from pathlib import Path

from PIL import Image, ImageDraw


ASSETS = Path(__file__).resolve().parents[1] / "public/assets"
SHEET = ASSETS / "cozy-farming-village-tileset-4x3.png"
DEST = ASSETS / "village-landmarks/workyard"
CROPS = {
    "rain-barrel": (257, 423, 292, 465),
    "watering-can": (577, 476, 620, 514),
    "hay-cart": (568, 430, 621, 475),
    "milk-churn": (684, 428, 714, 474),
}


def cut_sprite(sheet, box):
    sprite = sheet.crop(box).convert("RGBA")
    mask = Image.new("L", sprite.size)
    # Remove the gray paper fringe connected to the outside. The near-white
    # paper also shows through enclosed watering-can handles and cart spokes.
    colors = [sprite.getpixel((x, y))[:3] for y in range(sprite.height) for x in range(sprite.width)]
    mask.putdata([255 if min(rgb) > 175 and max(rgb) - min(rgb) < 25 else 0 for rgb in colors])
    ImageDraw.floodfill(mask, (0, 0), 128)
    mask.putdata([0 if value == 128 or min(rgb) >= 231 and max(rgb) - min(rgb) <= 10 else 255
                  for value, rgb in zip(mask.tobytes(), colors)])
    sprite.putalpha(mask)
    return sprite.crop(sprite.getbbox())


if __name__ == "__main__":
    DEST.mkdir(parents=True, exist_ok=True)
    with Image.open(SHEET) as sheet:
        for name, box in CROPS.items():
            cut_sprite(sheet, box).save(DEST / f"{name}.png", optimize=True)
