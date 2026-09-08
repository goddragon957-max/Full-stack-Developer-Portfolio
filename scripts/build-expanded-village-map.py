"""Assemble the approved 64x44 terrain from existing artwork, without props.

python scripts/build-expanded-village-map.py
python scripts/build-expanded-village-map.py --check
"""
from __future__ import annotations

import argparse
import hashlib
import json
import random
from itertools import product
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageStat

ROOT = Path(__file__).resolve().parents[1]
PLAN = ROOT / 'public/planning/village-layout-v1.json'
OUT = ROOT / 'public/assets/village-expansion-v1/maps'
TILE = 16
SIZE = (1024, 704)
SOURCES = {
    'spring': 'public/assets/seasons-v1/maps/farm-village-spring.png',
    'wang': 'public/assets/pixellab/terrain/grass-path-flat/tileset.png',
    'wang_metadata': 'public/assets/pixellab/terrain/grass-path-flat/metadata.json',
    'grass_path': 'public/assets/art-remaster-v1/source/terrain-grass-path.png',
    'paving': 'public/assets/village-expansion-v1/source/paving.png',
}
# Half-open crop boxes, in ORIGINAL image pixels. No crop contains the old mound.
CROPS = {
    'ochre': ('grass_path', (434, 16, 500, 184), (22, 56)),
    'path_palette': ('spring', (324, 113, 376, 121), None),
    'path_grain': ('spring', (197, 14, 208, 74), None),
    'bank': ('spring', (269, 252, 279, 272), None),
    'paving': ('paving', (0, 0, 1254, 1254), (96, 96)),
}
PATCH_CROPS = {
    'meadow': [(254, 24, 414, 96), (44, 52, 140, 100),
               (40, 144, 150, 212), (72, 214, 152, 270)],
    'water': [(245, 252, 262, 272), (204, 253, 216, 267),
              (236, 232, 244, 240), (248, 257, 266, 271)],
}


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def repeated(patch: Image.Image, size=SIZE, phase_shift=True) -> Image.Image:
    """Phase-shift small supporting textures without rotating/reflection."""
    w, h = patch.size
    result = Image.new(patch.mode, size)
    for row, y in enumerate(range(0, size[1], h)):
        shifted = ImageChops.offset(patch, (row * 7) % w, (row * 11) % h) if phase_shift else patch
        for x in range(0, size[0], w):
            result.paste(shifted, (x, y))
    return result


def minimum_seam(cost: Image.Image) -> list[int]:
    """Return a top-to-bottom cut through the least-different source pixels."""
    width, height = cost.size
    pixels = cost.load()
    previous = [pixels[x, 0] for x in range(width)]
    parents = []
    for y in range(1, height):
        row, indices = [], []
        for x in range(width):
            parent = min(range(max(0, x - 1), min(width, x + 2)),
                         key=lambda i: previous[i])
            row.append(previous[parent] + pixels[x, y])
            indices.append(parent)
        parents.append(indices)
        previous = row
    seam = [min(range(width), key=lambda x: previous[x])]
    for indices in reversed(parents):
        seam.append(indices[seam[-1]])
    return list(reversed(seam))


def quilt(patches: list[Image.Image], size: tuple[int, int],
          patch_size: int, overlap: int, seed: int) -> Image.Image:
    """Deterministic original-pixel patch assembly; no painted noise or mirroring.

    Candidates only choose source windows. Binary minimum-error seams keep the
    original pixel clusters sharp; blending would wash out the dense grass.
    """
    rng = random.Random(seed)
    step = patch_size - overlap
    xs, ys = range(0, size[0], step), range(0, size[1], step)
    canvas = Image.new('RGB', (xs[-1] + patch_size, ys[-1] + patch_size))
    for y in ys:
        for x in xs:
            old = canvas.crop((x, y, x + patch_size, y + patch_size))
            candidates = []
            for _ in range(8):
                source = rng.choice(patches)
                sx = rng.randrange(source.width - patch_size + 1)
                sy = rng.randrange(source.height - patch_size + 1)
                piece = source.crop((sx, sy, sx + patch_size, sy + patch_size))
                difference = ImageChops.difference(old, piece).convert('L')
                score = 0
                if x:
                    score += ImageStat.Stat(difference.crop((0, 0, overlap, patch_size))).sum[0]
                if y:
                    score += ImageStat.Stat(difference.crop((0, 0, patch_size, overlap))).sum[0]
                candidates.append((score, piece, difference))
            _, piece, difference = min(candidates, key=lambda item: item[0])
            mask = Image.new('L', piece.size, 255)
            pixels = mask.load()
            if x:
                cut = minimum_seam(difference.crop((0, 0, overlap, patch_size)))
                for py, boundary in enumerate(cut):
                    for px in range(boundary):
                        pixels[px, py] = 0
            if y:
                top = difference.crop((0, 0, patch_size, overlap)).transpose(Image.Transpose.TRANSPOSE)
                cut = minimum_seam(top)
                for px, boundary in enumerate(cut):
                    for py in range(boundary):
                        pixels[px, py] = 0
            canvas.paste(piece, (x, y), mask)
    return canvas.crop((0, 0, *size))


def rect_mask(rects: list[dict]) -> Image.Image:
    mask = Image.new('L', SIZE)
    draw = ImageDraw.Draw(mask)
    for r in rects:
        x, y = r['x'] * TILE, r['y'] * TILE
        draw.rectangle((x, y, x + r['w'] * TILE - 1,
                        y + r['h'] * TILE - 1), fill=255)
    return mask


def inside(px: float, py: float, polygon: list) -> bool:
    """The same half-open ray crossing rule as villageExpansion.isExpandedWater."""
    hit = False
    bx, by = polygon[-1]
    for ax, ay in polygon:
        if (ay > py) != (by > py) and px < (bx - ax) * (py - ay) / (by - ay) + ax:
            hit = not hit
        bx, by = ax, ay
    return hit


def water_mask(polygon: list) -> Image.Image:
    mask = Image.new('L', SIZE)
    pixels = mask.load()
    for y in range(min(p[1] for p in polygon) * TILE,
                   max(p[1] for p in polygon) * TILE):
        for x in range(min(p[0] for p in polygon) * TILE,
                       max(p[0] for p in polygon) * TILE):
            if inside(x / TILE, y / TILE, polygon):
                pixels[x, y] = 255
    return mask


def feathered_ground(mask: Image.Image, grass: Image.Image) -> Image.Image:
    """Cut the 1-4px shoulder from source grass clusters, never draw speckles."""
    outer = mask.filter(ImageFilter.MaxFilter(9))
    inner = mask.filter(ImageFilter.MinFilter(3))
    fringe = ImageChops.subtract(outer, inner)
    clusters = grass.convert('L').point(lambda n: 255 if n < 116 else 0)
    return ImageChops.lighter(inner, ImageChops.multiply(fringe, clusters))


def check_wang() -> None:
    metadata = json.loads((ROOT / SOURCES['wang_metadata']).read_text(encoding='utf-8'))
    assert metadata['tile_size'] == {'width': TILE, 'height': TILE}
    combinations = {tuple(t['corners'][c] for c in ('NW', 'NE', 'SW', 'SE'))
                    for t in metadata['tileset_data']['tiles']}
    assert combinations == set(product(('lower', 'upper'), repeat=4))
    assert Image.open(ROOT / SOURCES['wang']).size == (64, 64)


def render(plan: dict) -> tuple[Image.Image, dict[str, Image.Image]]:
    assert (plan['width'], plan['height']) == (64, 44), 'Expected approved 64x44 plan'
    check_wang()
    textures = {}
    with Image.open(ROOT / SOURCES['spring']) as original:
        source = original.convert('RGB')
        patches = {name: [source.crop(box) for box in boxes]
                   for name, boxes in PATCH_CROPS.items()}
    for patch in patches['water']:
        assert all(b > r and b > g for r, g, b in patch.get_flattened_data()), 'Unsafe water crop'
    textures['meadow'] = quilt(patches['meadow'], SIZE, 48, 10, 64044)
    for name, (source, box, target) in CROPS.items():
        with Image.open(ROOT / SOURCES[source]) as original:
            assert 0 <= box[0] < box[2] <= original.width
            assert 0 <= box[1] < box[3] <= original.height
            patch = original.convert('RGB').crop(box)
        if target:
            patch = patch.resize(target, Image.Resampling.NEAREST)
        if name == 'ochre':
            with Image.open(ROOT / SOURCES['spring']) as original:
                palette = original.convert('RGB').crop(CROPS['path_palette'][1]).quantize(colors=32)
            # Match existing ochre values while keeping the source pebble clusters.
            patch = ImageEnhance.Brightness(patch).enhance(.82)
            patch = patch.quantize(palette=palette, dither=Image.Dither.NONE).convert('RGB')
        textures[name] = repeated(patch, phase_shift=name != 'paving')

    # Two existing dirt sources provide both larger pebbles and fine worn grain.
    textures['ochre'] = Image.blend(textures['ochre'], textures['path_grain'], .58)

    roads = rect_mask(plan['roads'])
    yards = rect_mask(plan['yards'])
    plaza = rect_mask([plan['plaza']])
    water = water_mask(plan['pond'])
    left, top, right, bottom = water.getbbox()
    textures['water'] = Image.new('RGB', SIZE)
    textures['water'].paste(quilt(patches['water'], (right - left, bottom - top),
                                 8, 3, 65044), (left, top))
    # Yards are walkable gardens, not additional dirt. Planned roads already
    # provide the three-cell entrances; the engine owns threshold overlays.
    ground = ImageChops.lighter(roads, plaza)
    grass = textures['meadow']
    bank_land = Image.new('L', SIZE)
    bank_land.putdata([255 if g >= b else 0 for r, g, b in textures['bank'].get_flattened_data()])
    textures['bank'] = Image.composite(textures['bank'], grass, bank_land)
    canvas = grass.copy()
    shoulder = feathered_ground(ground, grass)
    canvas.paste(ImageEnhance.Brightness(textures['ochre']).enhance(.78), (0, 0), shoulder)
    worn_edge = feathered_ground(ground.filter(ImageFilter.MinFilter(9)), grass)
    canvas.paste(textures['ochre'], (0, 0), ImageChops.darker(ground, worn_edge))
    canvas.paste(textures['paving'], (0, 0), plaza)

    # The water polygon stays exact. Source reeds/shore live ONLY outside it.
    bank = ImageChops.subtract(water.filter(ImageFilter.MaxFilter(9)), water)
    canvas.paste(textures['bank'], (0, 0), bank)
    bank_lip = ImageChops.subtract(water.filter(ImageFilter.MaxFilter(5)), water)
    canvas.paste(ImageEnhance.Brightness(grass).enhance(.67), (0, 0), bank_lip)
    canvas.paste(ImageEnhance.Brightness(textures['water']).enhance(.75), (0, 0), water)
    canvas.paste(textures['water'], (0, 0), water.filter(ImageFilter.MinFilter(5)))
    return canvas, {'roads': roads, 'yards': yards, 'plaza': plaza, 'water': water}


def validate(plan: dict, canvas: Image.Image, masks: dict) -> dict:
    assert canvas.size == SIZE and canvas.mode == 'RGB'
    assert not ImageChops.multiply(masks['water'], ImageChops.lighter(
        masks['roads'], masks['yards'])).getbbox(), 'Water overlaps a planned route'
    center_counts = {}
    for name in ('roads', 'yards', 'plaza'):
        rects = [plan['plaza']] if name == 'plaza' else plan[name]
        count = 0
        for y in range(44):
            for x in range(64):
                expected = any(r['x'] <= x < r['x'] + r['w'] and
                               r['y'] <= y < r['y'] + r['h'] for r in rects)
                assert bool(masks[name].getpixel((x * TILE + 8, y * TILE + 8))) == expected
                count += expected
        center_counts[name] = count
    water_cells = []
    dry_yard_cells = 0
    grass_yard_cells = 0
    for y in range(44):
        for x in range(64):
            point = (x * TILE + 8, y * TILE + 8)
            expected = inside(x + .5, y + .5, plan['pond'])
            assert bool(masks['water'].getpixel(point)) == expected
            r, g, b = canvas.getpixel(point)
            assert (b > g and b > r) == expected, f'Water art mismatch at {x},{y}'
            if masks['yards'].getpixel(point):
                assert not expected and not (b > g and b > r), f'Wet yard at {x},{y}'
                dry_yard_cells += 1
                grass_yard_cells += g > r and g > b
            if expected:
                water_cells.append([x, y])
    for building in plan['buildings']:
        dx, dy = building['door']
        point = (dx * TILE + 8, dy * TILE + 8)
        assert not masks['water'].getpixel(point)
        assert any(masks[m].getpixel(point) for m in ('roads', 'yards', 'plaza'))
    return {'dimensions': list(SIZE), 'cellSize': TILE, 'opaque': True,
            'checkedCellCenters': 64 * 44, 'centerCounts': center_counts,
            'waterCellCount': len(water_cells), 'waterCells': water_cells,
            'doorCount': len(plan['buildings']), 'waterRouteOverlapPixels': 0,
            'renderedWaterCenterMismatches': 0, 'dryYardCells': dry_yard_cells,
            'grassYardCellCenters': grass_yard_cells}


def review_overlay(canvas: Image.Image, plan: dict) -> Image.Image:
    """QA only; never loaded by the game. Labels/footprints are not baked in."""
    image = canvas.copy()
    draw = ImageDraw.Draw(image)
    for x in range(0, SIZE[0], TILE):
        draw.line((x, 0, x, SIZE[1]), fill=(65, 78, 63), width=1)
    for y in range(0, SIZE[1], TILE):
        draw.line((0, y, SIZE[0], y), fill=(65, 78, 63), width=1)
    for building in plan['buildings']:
        x, y = building['x'] * TILE, building['y'] * TILE
        draw.rectangle((x, y, x + building['w'] * TILE - 1,
                        y + building['h'] * TILE - 1), outline='white', width=2)
        draw.text((x, y - 12), building['id'], fill='white', stroke_width=1,
                  stroke_fill='black')
        dx, dy = building['door']
        draw.ellipse((dx * TILE + 5, dy * TILE + 5, dx * TILE + 11,
                      dy * TILE + 11), fill='white')
    return image


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Validate without writing files')
    args = parser.parse_args()
    hashes = {name: sha(ROOT / path) for name, path in SOURCES.items()}
    plan = json.loads(PLAN.read_text(encoding='utf-8'))
    canvas, masks = render(plan)
    checks = validate(plan, canvas, masks)
    manifest = {
        'schemaVersion': 1, 'plan': str(PLAN.relative_to(ROOT)).replace('\\', '/'),
        'planSha256': sha(PLAN), 'sources': {
            name: {'path': path, 'sha256': hashes[name]} for name, path in SOURCES.items()},
        'crops': {name: {'source': source, 'box': box, 'nativeSize': size,
                         'resampling': 'nearest' if size else 'none'}
                  for name, (source, box, size) in CROPS.items()},
        'patchCrops': PATCH_CROPS,
        'assembly': {'method': 'original-pixel minimum-error overlap cuts',
                     'mirrored': False, 'rotated': False, 'randomPixels': False,
                     'meadow': {'patch': 48, 'overlap': 10, 'seed': 64044},
                     'water': {'patch': 8, 'overlap': 3, 'seed': 65044}},
        'runtime': 'farm-village-spring.png', 'plazaMaterial': 'generated flat stone paving',
        'yardMaterial': 'walkable grass garden with planned dirt roads only',
        'excluded': ['buildings', 'bell', 'old bell rock mound', 'NPCs', 'fences', 'crops'],
        'checks': checks,
    }
    target = OUT / manifest['runtime']
    if args.check:
        with Image.open(target) as current:
            assert current.mode == 'RGB' and current.size == SIZE
            assert ImageChops.difference(current, canvas).getbbox() is None, 'Stale runtime map'
        saved = json.loads((OUT / 'manifest.json').read_text(encoding='utf-8'))
        assert saved['planSha256'] == sha(PLAN), 'Stale plan provenance'
        assert saved['sources'] == manifest['sources'], 'Source art changed'
        assert saved['runtimeSha256'] == sha(target), 'Runtime hash mismatch'
    else:
        OUT.mkdir(parents=True, exist_ok=True)
        canvas.save(target, optimize=True)
        review_overlay(canvas, plan).save(OUT / 'alignment-review.png', optimize=True)
        manifest['runtimeSha256'] = sha(target)
        (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    assert hashes == {name: sha(ROOT / path) for name, path in SOURCES.items()}, 'Original modified'
    print(json.dumps({k: v for k, v in checks.items() if k != 'waterCells'}, indent=2))
    print(f'{"CHECK PASS" if args.check else "BUILT"}: {target.relative_to(ROOT)} ({target.stat().st_size:,} bytes)')


if __name__ == '__main__':
    main()
