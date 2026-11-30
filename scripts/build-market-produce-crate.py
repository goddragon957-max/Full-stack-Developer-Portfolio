"""Bake the market's slatted crate and its three individual potato sprites."""

import math
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw


ASSETS = Path(__file__).resolve().parents[1] / "public/assets/market"
SIZE = (58, 32)
# Fixed game view of the 29 × 21 slatted crate. All sprites share this origin.
ANGLE = math.radians(7)
COS, SIN = math.cos(ANGLE), math.sin(ANGLE)

# Sampled from the illustrated counter and the potato inventory sprite.
INK, DARK, WOOD = "#48250e", "#69310f", "#904310"
GRAIN, WARM, LIGHT = "#a45616", "#c67421", "#d78b2d"


def project(x, y, z):
    return (
        round(28 + 1.67 * (x * COS - y * SIN)),
        round(24 + 0.49 * (x * SIN + y * COS) - 1.04 * z),
    )


def face(draw, points, color, outline=None):
    draw.polygon([project(*point) for point in points], fill=color, outline=outline)


def stroke(draw, start, end, color):
    draw.line([project(*start), project(*end)], fill=color)


def wood_box(draw, x0, y0, x1, y1, lo, hi, front=WOOD, top=WARM):
    face(draw, [(x1,y0,lo), (x1,y1,lo), (x1,y1,hi), (x1,y0,hi)], DARK, INK)
    face(draw, [(x0,y1,lo), (x1,y1,lo), (x1,y1,hi), (x0,y1,hi)], front, INK)
    face(draw, [(x0,y0,hi), (x1,y0,hi), (x1,y1,hi), (x0,y1,hi)], top)


def counter_grain(image):
    # Borrow the counter's existing pixel clusters with a different offset per board.
    with Image.open(ASSETS / "empty-stall.png") as stall:
        sample = stall.convert("RGB").crop((31,63,49,73))
    ramp = [ImageColor.getrgb(color) for color in (
        "#2b1e0e", INK, "#572c0f", DARK, "#80390f", WOOD, GRAIN, "#bd6318", WARM, LIGHT, "#e2af5e"
    )]
    for y in range(image.height):
        for x in range(image.width):
            pixel = image.getpixel((x,y))
            if pixel[3] != 255:
                continue
            red = sample.getpixel(((x+3*(y//4)) % sample.width, y % sample.height))[0]
            index = ramp.index(pixel[:3])
            variation = -1 if red < 137 else 1 if red > 177 else 0
            image.putpixel((x,y), (*ramp[min(len(ramp)-1,max(0,index+variation))],255))


def crate_layers():
    back = Image.new("RGBA", SIZE)
    draw = ImageDraw.Draw(back)
    # Short cast shadow falls just past the lower-right edge of the counter crate.
    draw.polygon([(x+2,y+1) for x,y in [
        project(-14,-10,0), project(14,-10,0), project(14,10,0), project(-14,10,0)
    ]], fill=(43,30,14,96))
    wood_box(draw,-14,-10,14,10,0,2,top=GRAIN)
    for y in (-6,-1,4,8):
        stroke(draw,(-13,y,2),(13,y,2),DARK)
        stroke(draw,(-9,y+1,2),(-3,y+1,2),WOOD)
    for lo,hi in ((2,5),(7,10)):
        wood_box(draw,-14,-10,14,-9,lo,hi,front=DARK)
        wood_box(draw,-14,-9,-13,9,lo,hi,top=LIGHT)
        wood_box(draw,13,-9,14,9,lo,hi)
    for x in (-14,12):
        wood_box(draw,x,-10,x+2,-8,1,11,top=LIGHT)
    front = Image.new("RGBA", SIZE)
    draw = ImageDraw.Draw(front)
    for lo,hi in ((2,5),(7,10)):
        wood_box(draw,-14,9,14,10,lo,hi)
        stroke(draw,(-9,10,lo+1),(-4,10,lo+1),GRAIN)
        stroke(draw,(1,10,lo+2),(8,10,lo+2),WARM)
    for x in (-14,12):
        wood_box(draw,x,8,x+2,10,1,11,front=GRAIN,top=LIGHT)
        for z in (3,8):
            draw.point(project(x+1,10,z), fill=INK)
    counter_grain(back)
    counter_grain(front)
    return back, front


def potato(cx, cy, cz, rx, ry, rz, lean, eyes):
    """Stack horizontal elliptical slices, shading the exposed skin and eyes."""
    image = Image.new("RGBA", SIZE)
    draw = ImageDraw.Draw(image)
    for z in range(-rz,rz+1):
        radius = math.sqrt(max(0, 1 - (z / (rz+.4))**2))
        ring = []
        for index in range(24):
            angle = index*math.tau/24
            y = ry*radius*math.sin(angle)
            x = rx*radius*math.cos(angle) + lean*y
            ring.append(project(cx+x,cy+y,cz+z))
        draw.polygon(ring, fill="white")
    left,top,right,bottom = image.getbbox()
    skin = ["#4a250c","#6d390e","#935616","#a8671a","#b67724","#c8882a","#d49632","#e2a43a","#edb64a"]
    for y in range(top,bottom):
        for x in range(left,right):
            if not image.getpixel((x,y))[3]:
                continue
            u = 2*(x+.5-left)/(right-left)-1
            v = 2*(y+.5-top)/(bottom-top)-1
            dome = math.sqrt(max(0,1-u*u-v*v))
            light = -.36*u - .60*v + .57*dome
            tone = min(8,max(0,round(2.4+5.9*light)))
            if not image.getpixel((x,y+1))[3]:
                tone = max(0,tone-2)
            draw.point((x,y), fill=skin[tone])
    for x,y in eyes:
        draw.point((left+x,top+y), fill=skin[3])
        draw.point((left+x+1,top+y), fill=skin[6])
    return image


def main():
    back, front = crate_layers()
    back.save(ASSETS / "produce-crate.png", optimize=True)
    front.save(ASSETS / "produce-crate-front.png", optimize=True)
    tubers = [
        (-7,-4,9,4.7,3.9,4,-.24,[(4,5),(10,3)]),
        (6,-4,10,4.9,4,4,.27,[(6,3),(11,5)]),
        (0,4,9,4.5,3.9,4,-.12,[(5,3),(9,6)]),
    ]
    for slot, spec in enumerate(tubers,1):
        potato(*spec).save(ASSETS / f"crate-potato-{slot}.png", optimize=True)


if __name__ == "__main__":
    main()
