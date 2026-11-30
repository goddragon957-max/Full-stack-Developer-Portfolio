"""Bake the isometric village floor and its reusable path kit at native resolution.

Run after build-village-tiles.py. Use --check to verify the checked-in output.
The four-corner transition mask works with either dirt or water materials.
"""
import argparse
from io import BytesIO
import math
from pathlib import Path
import random
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/assets/village-terrain'
TILE = 16
SIZE = (512, 352)
SEASONS = ('spring', 'summer', 'autumn', 'winter')
# Each trail has a radius and an ordered centerline in unprojected floor pixels.
# One logical map cell spans 16 pixels on each axis.
TRAILS = [
    # West bridge to the field; north bridge around the bell plaza.
    (11, [(-8,133),(22,132),(48,132),(76,128),(106,129),(139,132),(167,134),
          (191,125),(207,118),(232,126),(259,135),(283,137),(310,139),(328,137),
          (353,128),(371,134),(393,148),(397,160),(387,176)]),
    (8, [(195,-7),(193,17),(196,44),(193,64),(185,82),(184,100),(190,114),
         (207,120),(224,109),(230,91),(221,77),(207,72),(193,78),(185,86)]),
    # Mailbox, farmhouse, seed shop, Hana's cottage and market entrances.
    (6, [(20,132),(26,119),(26,109)]),
    (7, [(69,129),(70,120),(72,111)]),
    (6, [(128,131),(133,118),(136,111)]),
    (6, [(284,137),(291,124),(296,111)]),
    (7, [(330,137),(349,126),(360,111)]),
    # Barn, Jun's cottage and the pasture gate.
    (6, [(90,129),(87,150),(85,173),(85,200),(96,217),(116,219),(136,207)]),
    (6, [(87,201),(74,219),(65,229),(58,227),(56,222)]),
    (4, [(74,221),(80,236),(85,255)]),
    # Lower edge of the field and the two approaches to the fishing pond.
    (7, [(272,137),(281,154),(295,177),(302,202),(311,219),(333,224),(356,218),(373,213)]),
    (5, [(309,216),(302,230),(300,242),(294,250),(287,252)]),
    (4, [(184,122),(179,143),(180,158),(188,179),(197,195),(198,211),(203,223),(216,224)]),
]


def tone(rgb, amount):
    return tuple(max(0, min(255, round(c + amount))) for c in rgb)


def mix(a, b, share):
    return tuple(round(x * (1 - share) + y * share) for x, y in zip(a, b))


def spline(a, b, c, d, t):
    return .5 * (2*b + (-a+c)*t + (2*a-5*b+4*c-d)*t*t + (-a+3*b-3*c+d)*t*t*t)


def road_centers(size, trails):
    mask = Image.new('L', size)
    brush = ImageDraw.Draw(mask)
    for width, points in trails:
        for i, (b, c) in enumerate(zip(points, points[1:])):
            a, d = points[max(0, i-1)], points[min(len(points)-1, i+2)]
            steps = max(1, math.ceil(math.dist(b, c)))
            for step in range(steps + 1):
                x, y = [spline(aa, bb, cc, dd, step/steps) for aa, bb, cc, dd in zip(a,b,c,d)]
                r = width + .5 * math.sin(.06*x + .07*y)
                brush.ellipse((round(x-r), round(y-r), round(x+r), round(y+r)), fill=255)
    return mask


def transition_sheet():
    """Marching squares: TL=1, TR=2, BR=4, BL=8. Gray is the material edge."""
    image = Image.new('L', (4*TILE, 4*TILE))
    for case in range(16):
        tl, tr, br, bl = [int(bool(case & bit)) for bit in (1, 2, 4, 8)]
        for y in range(TILE):
            for x in range(TILE):
                u, v = (x+.5)/TILE, (y+.5)/TILE
                weight = (tl*(1-u) + tr*u)*(1-v) + (bl*(1-u) + br*u)*v
                value = round(max(0, min(1, (weight-.26)/.48)) * 255)
                image.putpixel((case%4*TILE+x, case//4*TILE+y), value)
    return image


def autotile(sheet, size, step, corner, offset=0):
    templates = []
    for i in range(16):
        x, y = i%4*TILE, i//4*TILE
        templates.append(sheet.crop((x,y,x+TILE,y+TILE)).resize((step,step), Image.Resampling.BOX))
    mask = Image.new('L', size)
    for y in range(offset-step, size[1], step):
        for x in range(offset-step, size[0], step):
            case = (corner(x,y) + 2*corner(x+step,y) + 4*corner(x+step,y+step) + 8*corner(x,y+step))
            if case:
                mask.paste(templates[case], (x,y))
    return mask


def path_coverage(transitions, centers, step=3):
    src = centers.load()
    w, h = centers.size
    def on_road(x,y):
        return int(bool(src[min(w-1,max(0,x)), min(h-1,max(0,y))]))
    return autotile(transitions, centers.size, step, on_road)


def pond_coverage(transitions):
    # Request the current farm cells from the collision-mask authoring tool;
    # this keeps the shoreline on the same grid as in-game movement and fishing.
    exported = subprocess.check_output(
        ['node', str(ROOT/'scripts/build-terrain-masks.mjs'), 'farm-village'], text=True)
    rows = [line.strip()[1:-2] for line in exported.splitlines() if line.strip().endswith("',")]
    assert len(rows) == SIZE[1]//TILE and all(len(r)==SIZE[0]//TILE for r in rows)
    def wet(x,y):
        col, row = x//TILE, y//TILE
        return int(0<=row<len(rows) and 0<=col<len(rows[row]) and rows[row][col]=='~')
    return autotile(transitions, SIZE, TILE, wet, offset=TILE//2)


def material(atlas, family, size, seed):
    rng = random.Random(seed)
    tiles = []
    for i in range(12):
        x, y = i%4*TILE, (family*3 + i//4)*TILE
        tiles.append(atlas.crop((x,y,x+TILE,y+TILE)))
    if family == 0:
        # Break the source brush's directional grain across the meadow. Mirror
        # and turn the full native clusters together so each blade keeps its tip.
        tiles += [tile.transpose(turn) for tile in tiles for turn in (
            Image.Transpose.FLIP_LEFT_RIGHT, Image.Transpose.ROTATE_90, Image.Transpose.TRANSPOSE)]
    surface = Image.new('RGB', size)
    for y in range(0, size[1], TILE):
        for x in range(0, size[0], TILE):
            surface.paste(rng.choice(tiles), (x,y))
    return surface


def shade(surface, seed, radius, strength):
    rng = random.Random(seed)
    grid = Image.new('L', (surface.width//radius+2, surface.height//radius+2))
    grid.putdata([rng.randint(128-strength,128+strength) for _ in range(grid.width*grid.height)])
    light = grid.resize(surface.size, Image.Resampling.BICUBIC)
    return ImageChops.add(surface, light.convert('RGB'), offset=-128)


def paint_road(grass, dirt, coverage):
    # A thin grassy shoulder turns into chipped, darker dirt below the worn lane.
    margin = coverage.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.BoxBlur(.6))
    burnt = ImageChops.multiply(grass, Image.new('RGB', grass.size, (225, 210, 190)))
    base = Image.composite(burnt, grass, margin)
    core = coverage.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.BoxBlur(1.1))
    shadow = ImageChops.multiply(dirt, Image.new('RGB', dirt.size, (215, 204, 183)))
    return Image.composite(Image.composite(dirt, shadow, core), base, coverage)


def paint_pond(ground, grass, water, shore):
    # Chipped turf, a cut earth ledge and a shallow rim. Each material edge is
    # about one native pixel wide. Two-pixel clusters fray the edge locally.
    noise = random.Random(721).randbytes(ground.width*ground.height//4)
    grain = Image.frombytes('L', (ground.width//2, ground.height//2), noise)
    grain = grain.point(lambda c: 111 + c//8).resize(ground.size, Image.Resampling.NEAREST)
    edge = ImageChops.add(shore, grain, offset=-128)
    def cut(at):
        return edge.point(lambda c: max(0, min(255,(c-at)*24)))
    turf = ImageChops.add(grass, Image.new('RGB', grass.size, (15,12,3)))
    bank = ImageChops.multiply(grass, Image.new('RGB', grass.size, (167,145,134)))
    shallow = ImageChops.add(water, Image.new('RGB', water.size, (13,19,11)))
    banked = Image.composite(turf, ground, cut(40))
    banked = Image.composite(bank, banked, cut(78))
    basin = Image.composite(water, shallow, cut(185))
    return Image.composite(basin, banked, cut(140))


def details(ground, road, pond, season):
    draw = ImageDraw.Draw(ground)
    rng = random.Random(706)
    # Broken flagstones around the old bell.
    for x,y,w,h in [(197,89,7,5),(205,88,8,5),(215,90,6,4),(192,95,7,4),(200,95,8,5),
                    (209,94,10,5),(219,96,6,4),(197,102,7,4),(205,101,8,5),(215,102,6,3)]:
        stone = mix(ground.getpixel((x,y)), (174,157,124), .71)
        draw.polygon([(x,y+2),(x+2,y),(x+w-1,y),(x+w,y+2),(x+w-2,y+h),(x+1,y+h)], tone(stone,-22))
        draw.polygon([(x+1,y+2),(x+2,y),(x+w-2,y),(x+w-1,y+2),(x+w-3,y+h-1),(x+1,y+h-1)], stone)
        draw.line((x+2,y,x+4,y), fill=tone(stone,21))
    # Low meadow pockets: a few flowers mark a yard or bank while most lawn stays open.
    for cx,cy in [(34,70),(154,27),(248,42),(397,52),(445,110),(425,180),(475,222),
                  (403,269),(376,296),(183,301),(138,251),(185,190),(68,184),(32,273),(246,170),(242,115)]:
        for i in range(16):
            x, y = cx + rng.randrange(-12,13), cy + rng.randrange(-7,8)
            if road.getpixel((x,y)) or pond.getpixel((x,y)):
                continue
            leaf = ground.getpixel((x,y))
            draw.line((x-1,y+1,x,y-1), fill=tone(leaf,-21))
            draw.point((x+1,y-1), fill=tone(leaf,18))
            if i%4==0 and season!='winter':
                flowers = ((227,214,151),(242,224,194),(213,160,142))
                petal = mix(leaf, rng.choice(flowers), .92)
                draw.line((x-1,y-2,x+1,y-2), fill=petal)
                draw.point((x,y-3), fill=tone(petal,9))
    # Details follow the computed contour so a moved pond takes its bank
    # vegetation with it. Slant short water strokes along the screen's x axis.
    rim = pond.filter(ImageFilter.FIND_EDGES).getbbox()
    if rim:
        edge = [(x,y) for y in range(rim[1],rim[3]) for x in range(rim[0],rim[2])
                if 55 < pond.getpixel((x,y)) < 181]
        grass = ground.getpixel((174,226))
        for x,y in rng.sample(edge, min(84,len(edge))):
            depth = pond.getpixel((x,y))
            if depth < 94:
                for j in range(rng.randrange(2,5)):
                    gx,gy = x+rng.randrange(-3,4), y+rng.randrange(-2,3)
                    h = rng.randrange(2,5)
                    draw.line((gx,gy,gx+1,gy-h), fill=tone(grass,-27+j*3))
                    draw.point((gx+1,gy-h), fill=tone(grass,22+j*3))
            elif depth < 134:
                stone = mix(grass,(140,138,112), .70)
                draw.ellipse((x-1,y-1,x+2,y+1), fill=tone(stone,-32))
                draw.line((x-1,y,x,y-1), fill=tone(stone,22))
            elif rng.randrange(3)==0:
                glint = mix(ground.getpixel((x,y)),(164,208,197), .53)
                draw.line((x,y,x+2,y-2),fill=glint)
    if season!='winter':
        for i,(x,y) in enumerate([(207,250),(212,254),(206,256),(266,240),(271,241),(263,244),(246,274),(249,279)]):
            water = ground.getpixel((x,y))
            leaf = mix(water, (122,145,66), .83)
            draw.ellipse((x-2,y-1,x+3,y+2), fill=tone(water,-19))
            draw.ellipse((x-3,y-2,x+2,y+1), fill=leaf)
            draw.line((x-2,y-2,x,y-2), fill=tone(leaf,32))
            draw.point((x+1,y), fill=water)
            if i in (1,4) and season!='autumn':
                draw.line((x-1,y-3,x+1,y-3), fill=(229,182,160))
                draw.point((x,y-4), fill=(245,219,181))


def path_kit(atlas, transitions):
    """32px paths indexed by N=1, E=2, S=4, W=8. Shared periodic edge strips."""
    size = (32,32)
    grass, dirt = [material(atlas, i, size, 200+i) for i in (0,1)]
    tiles = []
    for case in range(16):
        ends = [(x,y) for bit,(x,y) in enumerate([(16,-2),(34,16),(16,34),(-2,16)]) if case & (1<<bit)]
        if len(ends)==2 and case not in (5,10):
            first,last = ends
            points = [first, ((first[0]+16)/2,(first[1]+16)/2), (16,16),
                      ((last[0]+16)/2,(last[1]+16)/2), last]
            lanes = [(5, points)]
        else:
            lanes = [(5,[end,(16,16)]) for end in ends]
        coverage = path_coverage(transitions, road_centers(size,lanes), step=2)
        tiles.append(paint_road(grass,dirt,coverage))
    sheet = Image.new('RGB',(4*32,4*32))
    # Canonical strips are sampled before modifying any tile. All corners are
    # grass, since even a four-way crossing meets the edge only at its midpoint.
    north = {False: tiles[0].crop((0,0,32,1)), True: tiles[5].crop((0,0,32,1))}
    west = {False: tiles[0].crop((0,0,1,32)), True: tiles[10].crop((0,0,1,32))}
    corner = grass.getpixel((0,0))
    for case,tile in enumerate(tiles):
        tile.paste(north[bool(case&1)], (0,0))
        tile.paste(north[bool(case&4)], (0,31))
        tile.paste(west[bool(case&8)], (0,0))
        tile.paste(west[bool(case&2)], (31,0))
        for xy in [(0,0),(31,0),(0,31),(31,31)]:
            tile.putpixel(xy,corner)
        sheet.paste(tile, (case%4*32, case//4*32))
    return sheet


def png(image):
    buffer = BytesIO()
    image.save(buffer, format='PNG', optimize=True)
    return buffer.getvalue()


def check_path_seams(kit):
    # Tiles sharing a connection bit must join, in either orientation. Check
    # all 256 legal pairings, including the end pixels common to four tiles.
    edges = []
    for case in range(16):
        x, y = case%4*32, case//4*32
        tile = kit.crop((x,y,x+32,y+32))
        edges.append([tile.crop(box).tobytes() for box in
                      [(0,0,32,1),(31,0,32,32),(0,31,32,32),(0,0,1,32)]])
    for first in range(16):
        for second in range(16):
            for bit,other in [(1,3),(2,0)]:
                if bool(first & (1<<bit)) == bool(second & (1<<other)):
                    if edges[first][bit] != edges[second][other]:
                        raise ValueError(f'Road seam mismatch between tiles {first} and {second} on side {bit}')


def build(check):
    transitions = transition_sheet()
    road = path_coverage(transitions, road_centers(SIZE, TRAILS))
    pond = pond_coverage(transitions)
    products = {OUT/'transitions.png':png(transitions)}
    for season in SEASONS:
        with Image.open(OUT/f'{season}-tiles.png') as atlas:
            assert atlas.size == (64,144)
            grass, dirt, water = [material(atlas, i, SIZE, 438+i) for i in range(3)]
            ground = paint_road(shade(grass,132,28,9), shade(dirt,310,22,7), road)
            result = paint_pond(ground, grass, shade(water,519,25,8), pond)
            details(result,road,pond,season)
            products[OUT/f'{season}-map.png'] = png(result)
            kit = path_kit(atlas, transitions)
            check_path_seams(kit)
            products[OUT/f'{season}-paths.png'] = png(kit)
    rows = [''.join('p' if road.getpixel((x*TILE+8,y*TILE+8))>=128 else '.' for x in range(32)) for y in range(22)]
    source = ('// Generated by scripts/build-village-ground.py from the illustrated path mask.\n'
              'const paths = [\n' + ''.join(f"  '{row}',\n" for row in rows) + '];\n\n'
              'export function isVillagePath(col: number, row: number) {\n'
              "  return paths[row]?.[col] === 'p';\n}\n")
    products[ROOT/'src/game/codeVillage/meadowGround.ts'] = source.encode()
    for path,data in products.items():
        if check:
            actual = path.read_bytes() if path.exists() else b''
            if path.suffix == '.ts':
                actual = actual.replace(b'\r\n', b'\n')
            if actual != data:
                raise SystemExit(f'Stale generated asset: {path.relative_to(ROOT)}')
        else:
            path.write_bytes(data)
    print(f'{"Verified" if check else "Built"} four village maps and path kits, transitions and path cells.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    build(parser.parse_args().check)
