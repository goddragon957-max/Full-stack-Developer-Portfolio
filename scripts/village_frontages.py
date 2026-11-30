"""Set the six village buildings into the painted ground at its native 16px cell scale."""

from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw


ASSETS = Path(__file__).resolve().parents[1] / "public/assets"
# Mirror the displayed image rectangles, including the shop's shorter facade and the 4:3 market.
# Polygon points describe the worn earth below each building from its bottom-left corner.
FRONTAGES = {
    "farmhouse": ((32, 48, 64, 64), [
        (8,-4),(51,-4),(55,-1),(51,2),(43,3),(38,3),(35,8),(27,9),(24,5),(16,3),(8,2),(5,0)]),
    "shop": ((96, 61, 64, 51), [
        (8,-3),(53,-3),(59,0),(61,2),(52,4),(44,3),(39,6),(36,9),(29,8),(22,5),(11,4),(6,1)]),
    "hana-cottage": ((256, 48, 64, 64), [
        (2,-3),(55,-4),(62,-1),(63,2),(55,4),(46,4),(38,6),(31,9),(24,6),(15,4),(5,4),(0,1)]),
    "empty-stall": ((320, 64, 64, 48), [
        (5,-9),(57,-9),(60,-1),(61,4),(53,7),(46,8),(40,10),(26,10),(18,8),(9,8),(4,5),(2,2)]),
    "barn": ((96, 144, 64, 64), [
        (2,-6),(49,-5),(61,-4),(62,1),(55,3),(55,5),(65,7),(74,8),(83,10),
        (92,10),(96,12),(89,15),(79,15),(70,13),(59,12),(50,14),(42,16),
        (34,17),(25,16),(18,13),(14,9),(10,5),(3,4),(-2,1)]),
    "jun-cottage": ((16, 160, 64, 64), [
        (8,-4),(54,-4),(58,-1),(53,2),(45,3),(51,3),(60,1),(69,-2),
        (77,-5),(85,-7),(94,-8),(99,-8),(99,-5),(90,-4),(82,-3),(72,0),
        (63,3),(54,6),(45,8),(37,9),(30,9),(26,7),(23,3),(15,3),(6,2),(4,0)]),
}


@lru_cache(maxsize=None)
def supporting_pixels(building, width, height):
    path = ASSETS / ("market" if building == "empty-stall" else "art-remaster-v2/runtime/buildings")
    with Image.open(path / (building + ".png")) as source:
        alpha = source.convert("RGBA").resize((width, height), Image.Resampling.NEAREST).getchannel("A")
    feet = []
    for x in range(width):
        edge = alpha.crop((x, 0, x + 1, height)).getbbox()
        if edge and edge[3] >= height - 6:
            feet.append((x, edge[3] - 1))
    return feet


def blend(a, b, weight):
    return tuple(round(x + (y-x) * weight) for x, y in zip(a, b))


def worn_patch(canvas, source, shape, grit=None):
    # Fade the irregular dirt margin into the meadow with its original seasonal grain.
    mask = Image.new("L", canvas.size)
    brush = ImageDraw.Draw(mask)
    brush.polygon(shape, fill=194)
    brush.line(shape + shape[:1], fill=108, width=3, joint="curve")
    brush.line(shape + shape[:1], fill=58, width=1)
    left, top, right, bottom = mask.getbbox()
    for y in range(top, bottom):
        for x in range(left, right):
            weight = mask.getpixel((x,y))
            if weight:
                grain = ((x * 3911 ^ y * 473) * 349) % 53 - 26
                # Sample intact groups of pixels from the middle of the north village road.
                earth = source.getpixel((196 + (x + y//9) % 8, 12 + (y + x//13) % 37))
                if grit is not None:
                    earth = blend(earth, grit, .32)
                grass = canvas.getpixel((x,y))
                canvas.putpixel((x,y), blend(grass, earth, max(0, weight + grain) / 255))


def flagstone(draw, x, y, width, stone):
    # A small broken flagstone; top-lit bevel and worn far rim follow the masonry.
    outline, face, light = stone
    draw.polygon([(x+1,y),(x+width-3,y-1),(x+width,y),(x+width-1,y+2),(x+2,y+2),(x,y+1)],fill=outline)
    draw.line((x+1,y,x+width-2,y),fill=face)
    draw.line((x+2,y,x+3+width//4,y),fill=light)
    draw.line((x+2,y+1,x+width-3,y+1),fill=face)
    nick = 3 + (x + y) % (width - 4)
    draw.point((x+nick,y+1),fill=blend(face,outline,.38))


def inlay(canvas, x0, y0, stamp, shades, strength, fade):
    """Open joints expose the existing paint; buried rows take on its seasonal color."""
    for row, line in enumerate(stamp):
        amount = strength - fade * row / (len(stamp) - 1)
        for column, ink in enumerate(line):
            if ink in shades:
                point = (x0 + column, y0 + row)
                canvas.putpixel(point, blend(canvas.getpixel(point), shades[ink], amount))


def farmhouse_bricks(canvas, season):
    # Salvaged brick laid in running bond beneath the farmhouse's pale sill.
    dark, face, light = ((103, 74, 55), (163, 109, 77), (202, 154, 108))
    if season == "winter":
        dark, face, light = (119, 109, 101), (158, 139, 125), (201, 186, 167)
    inlay(canvas, 51, 111, (
        "       +===== ++===    ",
        "      +====== ======   ",
        "      :::=::: ::=:::   ",
        "    ++== +++==== +==   ",
        "    ==== ======= ===~  ",
        "     ::~ :::~:::  ::   ",
        "   +======   +====     ",
        "   ======~   ====:     ",
        "    ~~~::     :::      ",
        "       ++===      =    ",
        "       ====~           ",
        "        ~~:            ",
        "   ~=          ~~      ",
    ), {"+": light, "=": face, ":": dark, "~": blend(face, dark, .40)}, .93, .43)


def hana_garden_walk(canvas, source, season):
    # An open gravel walk between the flower boxes. Short lengths of split
    # timber edge the beds; their lower ends disappear into the footway.
    bark, grain, gravel = ((92, 77, 49), (163, 145, 96), (198, 176, 132))
    if season == "winter":
        bark, grain, gravel = (91, 86, 74), (156, 150, 128), (202, 199, 180)
    worn_patch(canvas, source, [(281,110),(294,110),(297,116),(297,121),
                                (300,125),(291,126),(281,123),(278,120),(280,115)], grit=gravel)
    inlay(canvas, 277, 111, (
        "   /#           /#      ",
        "   /#           /#      ",
        "  /#    ,,   .   /#     ",
        "  /#       .     /#     ",
        " /#    .     ,,   #     ",
        " /#        .            ",
        " #    ,,        .  /#   ",
        "        .   ,,      /#  ",
        "             .       #  ",
        "    ,    .              ",
        "           ,,    .      ",
        "        .               ",
    ), {"/": grain, "#": bark, ",": gravel, ".": blend(gravel, bark, .56)}, .90, .40)


def seed_shop_doorstep(canvas, stone):
    # One fitted sill, then broken limestone set flush with the lane. The
    # gaps are transparent so the actual seasonal earth shows between stones.
    stamp = (
        "      ++++=====      ",
        "     +=======~==     ",
        "     =======~==~:    ",
        "      ::~~~: :::     ",
        "                     ",
        "   +++===    ++==    ",
        "  ++====~:  ===~=    ",
        "  ======:   ====:    ",
        "    ::::     ::      ",
        "                     ",
        "         ++===       ",
        "        ======:   =  ",
        "         ::::        ",
        "   ==                ",
        "              ==     ",
    )
    left, top, _, height = FRONTAGES["shop"][0]
    # The illustrated door is centred 35 native pixels from the shop's left edge.
    x0, y0 = left + 25, top + height - 1
    shadow, face, light = stone
    shades = {"+": light, "=": face, "~": blend(face, shadow, .38), ":": shadow}
    inlay(canvas, x0, y0, stamp, shades, .91, .52)


def barn_wheel_tracks(canvas, season):
    draw = ImageDraw.Draw(canvas)
    deep = (82,76,67) if season == "winter" else (89,62,38)
    ridge = (181,177,162) if season == "winter" else (191,151,91)
    # The inner wheel turns sharply out of the double doors. The longer outer
    # groove carries the same axle around into the eastbound cart lane.
    tracks = (
        ([(115,207),(115,210),(117,214),(120,217)], 2, .55),
        ([(121,218),(125,220),(131,222),(136,222)], 2, .43),
        ([(139,223),(145,223),(149,222)], 1, .37),
        ([(154,221),(162,219),(164,219)], 1, .22),
        ([(128,207),(129,210),(132,212),(137,214)], 2, .57),
        ([(139,214),(145,215),(151,214)], 2, .41),
        ([(154,214),(159,214),(162,215)], 1, .27),
        ([(169,216),(172,217)], 1, .17),
    )
    for groove, width, strength in tracks:
        dirt = canvas.getpixel(groove[0])
        draw.line([(x,y+1) for x,y in groove], fill=blend(dirt,ridge,strength*.75), width=width+1)
        draw.line(groove, fill=blend(dirt,deep,strength), width=width)
    # The hay belongs near the bale, out of the packed centre of the tracks.
    for x,y,length,rise in [(148,207,4,1),(151,209,3,1),(147,210,3,-1),(143,212,2,0)]:
        dirt = canvas.getpixel((x,y))
        draw.line((x,y+1,x+length,y+rise+1),fill=blend(dirt,deep,.37))
        draw.line((x,y,x+length,y+rise),fill=blend(dirt,(222,175,88),.67))


def jun_cottage_path(canvas, season):
    # The stone sill in the sprite ends at y222. A single worn oak sleeper
    # bridges the drop into the compacted footpath that bends along the fence.
    draw = ImageDraw.Draw(canvas)
    soil = canvas.getpixel((47,226))
    wood = (146,112,73) if season != "winter" else (147,137,120)
    top = blend(soil,wood,.85)
    foot = [(40,224),(44,223),(54,223),(55,224),(54,226),(49,226),(47,227),(40,226)]
    draw.polygon([(x,y+1) for x,y in foot], fill=blend(soil,(71,59,44),.60))
    draw.polygon(foot, fill=top)
    draw.line((40,224,45,224),fill=blend(top,(217,176,121),.56))
    draw.line((47,224,52,224),fill=blend(top,(211,173,123),.36))
    draw.line((51,225,54,224),fill=blend(top,(88,70,55),.60))
    # Grain and small scuffs follow the turn, letting bare earth carry the
    # connection farther east rather than outlining the whole route.
    for x,y,length in [(48,229,3),(54,230,5),(61,229,3),(70,227,4),(83,223,3)]:
        dirt = canvas.getpixel((x,y))
        draw.line((x,y,x+length,y-1), fill=blend(dirt,wood,.30))


def stall_footings(canvas, source, stone):
    draw = ImageDraw.Draw(canvas)
    # The two painted posts end at (334,110) and (368,110). Each rests on
    # a small worn shim; the open space between keeps the stall light.
    for x,y,width in [(331,110,6),(365,110,7)]:
        flagstone(draw,x,y,width,stone)
    # Feet wear the paving into two openings: the seller unloads on the west,
    # while customers approach the longer counter from the east-west street.
    worn_patch(canvas, source, [(317,118),(329,114),(341,114),(347,117),(350,120),
                                (360,121),(372,117),(382,118),(376,123),(363,125),
                                (352,126),(338,123),(329,118),(320,121)])
    # A broken retaining course along the lip keeps the older paving visible.
    # Its flat tops almost meet. Earth fills the joints and the missing stones.
    inlay(canvas, 326, 121, (
        "    ++==                                +====       ",
        "   ====:  +====                     ++===~:         ",
        "           ====: ++++===          ===~:             ",
        "                 =======:  +====~                   ",
        "                   ~~~     ===:                     ",
    ), {"+": stone[2], "=": stone[1], ":": stone[0], "~": blend(stone[0], stone[1], .5)}, .84, .27)


def add_village_frontages(image, season):
    """Composite one native-pixel doorstep pass, after path registration and material finishing."""
    canvas = image.convert("RGB")
    source = canvas.copy()
    for name, ((left,top,width,height), shape) in FRONTAGES.items():
        bottom = top+height
        worn_patch(canvas, source, [(left+x,bottom+y) for x,y in shape])
        # The base of stacked pots, walls, hay and each stall foot casts its own
        # short shadow toward the lower right. It inherits the underlying ground's color.
        shadow = Image.new("L", canvas.size)
        shadow_draw = ImageDraw.Draw(shadow)
        if name == "empty-stall":
            shadow_draw.polygon([(329,106),(369,106),(377,111),(377,113),
                                 (368,113),(361,111),(343,111),(337,114),(331,112)],fill=76)
        for x, y in supporting_pixels(name,width,height):
            px, py = left+x, top+y
            shadow_draw.line((px+2,py+1,px+5,py+3),fill=100)
        for x, y in supporting_pixels(name,width,height):
            px, py = left+x, top+y
            shadow_draw.line((px,py,px+2,py+1),fill=154)
        canvas = Image.composite(Image.new("RGB",canvas.size,(45,48,47) if season == "winter" else (46,43,32)),canvas,shadow)

    # Muted limestone and a cooler snow-lit bevel echo the painted thresholds.
    stone = ((91,80,60),(146,133,102),(178,161,125))
    if season == "winter":
        stone = ((99,99,98),(161,159,153),(204,207,201))
    farmhouse_bricks(canvas, season)
    hana_garden_walk(canvas, source, season)
    seed_shop_doorstep(canvas, stone)
    jun_cottage_path(canvas,season)
    barn_wheel_tracks(canvas,season)
    stall_footings(canvas,source,stone)
    return canvas
