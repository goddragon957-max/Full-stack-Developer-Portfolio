from __future__ import annotations

import hashlib
import json
import os
import shutil
import argparse
from collections import deque
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageStat
from village_ground_finish import finish_village_ground
from village_frontages import add_village_frontages
from village_market_lane import paint_market_lane


ROOT = Path(__file__).resolve().parents[1]
ASSET_ROOT = ROOT / "public" / "assets" / "seasons-v1"
SOURCE_ROOT = ASSET_ROOT / "source"
GENERATED_ROOT = Path(os.environ.get(
    "MOSSBELL_GENERATED_ROOT",
    r"C:\Users\eum0742\.codex\generated_images\019f4542-fb15-73e2-b95d-93f25d8065bb",
))
MAP_SIZE = (512, 352)
WORLD_MASTER_SIZE = (MAP_SIZE[0] * 2, MAP_SIZE[1] * 2)
WORLD_MASTER_SOURCES = {
    "spring": "exec-b615227a-e96f-4144-8830-a53ad169acb5.png",
    "summer": "exec-7e31a6dd-26a8-40f5-b476-f8228b7bb9b3.png",
    "autumn": "exec-fc3a09a6-7679-493f-bd10-042d5b82d749.png",
    "winter": "exec-50b89655-74a8-400b-9312-be2e06520e5a.png",
}
WORLD_REGION_QUADRANTS = {
    "river-coast": (0, 0, MAP_SIZE[0], MAP_SIZE[1]),
    "mine-foothill": (MAP_SIZE[0], 0, WORLD_MASTER_SIZE[0], MAP_SIZE[1]),
    "whisper-forest": (0, MAP_SIZE[1], MAP_SIZE[0], WORLD_MASTER_SIZE[1]),
    "farm-village": (MAP_SIZE[0], MAP_SIZE[1], WORLD_MASTER_SIZE[0], WORLD_MASTER_SIZE[1]),
}
GENERATION_POLICY = ("Seasonal surfaces are cropped from GPT Image world masters. Farm grass and clay motifs are sampled "
                     "from art-remaster-v1/source/terrain-grass-path.png and remapped to the local material colors. "
                     "The editable market street uses village-terrain/market-lane.png and scripts/market-lane.tiles. "
                     "The village also uses hand-placed frontages. Sprites are cropped from the source sheets.")

SHEET_SOURCES = {
    "season-weather-fish-festival-sheet.png": "exec-29143b92-e508-426e-9521-221a534b899e.png",
    "weather-particle-sheet.png": "exec-1a1b6505-5618-4697-a591-b62d1cda41d8.png",
}

SPRITE_LAYOUT = [
    [("icons/spring.png", (32, 32), (30, 30)), ("icons/summer.png", (32, 32), (30, 30)), ("icons/autumn.png", (32, 32), (30, 30)), ("icons/winter.png", (32, 32), (30, 30))],
    [("icons/weather-sunny.png", (32, 32), (28, 28)), ("icons/weather-rain.png", (32, 32), (30, 28)), ("icons/weather-windy.png", (32, 32), (30, 28)), ("icons/weather-snow.png", (32, 32), (30, 28))],
    [("fish/blossom-dace.png", (64, 48), (60, 40)), ("fish/sunscale-bass.png", (64, 48), (60, 40)), ("fish/ember-carp.png", (64, 48), (60, 40)), ("fish/frostfin.png", (64, 48), (60, 40))],
    [("festivals/harvest-display.png", (96, 64), (92, 60)), ("festivals/starlight-lantern.png", (64, 80), (58, 76)), ("festivals/harvest-ribbon.png", (48, 64), (44, 60)), ("festivals/starlight-charm.png", (48, 64), (44, 60))],
]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def ensure_source(relative_path: Path, generated_name: str) -> Path:
    destination = SOURCE_ROOT / relative_path
    destination.parent.mkdir(parents=True, exist_ok=True)
    if not destination.exists():
        generated = GENERATED_ROOT / generated_name
        if not generated.exists():
            raise FileNotFoundError(f"Missing GPT Image source: {generated}")
        shutil.copy2(generated, destination)
    return destination


def fit_world_master(source: Image.Image) -> Image.Image:
    source = source.convert("RGB")
    target_ratio = WORLD_MASTER_SIZE[0] / WORLD_MASTER_SIZE[1]
    source_ratio = source.width / source.height
    if source_ratio > target_ratio:
        crop_width = int(source.height * target_ratio)
        crop_width -= crop_width % 2
        left = (source.width - crop_width) // 2
        source = source.crop((left, 0, left + crop_width, source.height))
    elif source_ratio < target_ratio:
        crop_height = int(source.width / target_ratio)
        crop_height -= crop_height % 2
        top = (source.height - crop_height) // 2
        source = source.crop((0, top, source.width, top + crop_height))
    return source.resize(WORLD_MASTER_SIZE, Image.Resampling.NEAREST)


def align_village_paths(farm: Image.Image) -> Image.Image:
    """Keep the field lane clear of the interactive plots and connect both southern doorsteps."""
    output = farm.copy()
    left, right = 374, 416
    for y in range(140, 225):
        progress = min(1, (y - 139) / 36, (225 - y) / 18)
        shift = round(18 * progress**2 * (3 - 2 * progress))
        if shift:
            # Roll intact scanlines through grass on either bank. No stretching
            # of the native pixels, junctions, neighboring fields, or map edges.
            output.paste(farm.crop((left, y, right - shift, y + 1)), (left + shift, y))
            output.paste(farm.crop((right - shift, y, right, y + 1)), (left, y))

    # The foot trail uses fine broken banks and the earth from this season's
    # main lane. Its centre runs north of the fence, joining the pond lane at
    # (200, 222). The slightly wider worn bend lies where both footsteps meet.
    routes = (
        [(47, 219), (48, 224), (52, 227), (58, 228), (67, 228), (77, 225),
         (86, 222), (98, 220), (109, 220), (121, 219), (130, 217), (142, 215),
         (154, 215), (168, 217), (181, 220), (191, 222), (200, 222)],
        [(123, 204), (123, 209), (124, 213), (127, 217)],
    )
    mask = Image.new("L", farm.size)
    brush = ImageDraw.Draw(mask)
    for width, coverage in ((9, 34), (7, 80), (5, 150), (3, 211)):
        for route in routes:
            brush.line(route, fill=coverage, width=width, joint="curve")
    for y in range(201, 234):
        for x in range(42, 205):
            coverage = mask.getpixel((x, y))
            if not coverage:
                continue
            grain = ((x * 1973 ^ y * 9277) * 26699) >> 8 & 63
            alpha = max(0, min(255, coverage + grain - 31)) / 255
            grass = farm.getpixel((x, y))
            earth = farm.getpixel((202 + (x + y // 3) % 6, 161 + (x // 3 + y) % 25))
            output.putpixel((x, y), tuple(round(g + (d - g) * alpha) for g, d in zip(grass, earth)))
    return output


def color_distance_squared(first: tuple[int, int, int], second: tuple[int, int, int]) -> int:
    return sum((first[index] - second[index]) ** 2 for index in range(3))


def remove_chroma(source: Image.Image, remove_enclosed_key: bool = False) -> Image.Image:
    rgb = source.convert("RGB")
    width, height = rgb.size
    pixels = rgb.load()
    key = pixels[0, 0]
    threshold = 118 ** 2
    background: set[tuple[int, int]] = set()
    queue: deque[tuple[int, int]] = deque()
    for x in range(width):
        queue.append((x, 0))
        queue.append((x, height - 1))
    for y in range(height):
        queue.append((0, y))
        queue.append((width - 1, y))
    while queue:
        x, y = queue.popleft()
        if (x, y) in background or color_distance_squared(pixels[x, y], key) >= threshold:
            continue
        background.add((x, y))
        if x > 0:
            queue.append((x - 1, y))
        if x + 1 < width:
            queue.append((x + 1, y))
        if y > 0:
            queue.append((x, y - 1))
        if y + 1 < height:
            queue.append((x, y + 1))

    if remove_enclosed_key:
        enclosed_key_threshold = 48 ** 2
        for y in range(height):
            for x in range(width):
                if color_distance_squared(pixels[x, y], key) < enclosed_key_threshold:
                    background.add((x, y))

    contracted = set(background)
    for x, y in background:
        if x > 0:
            contracted.add((x - 1, y))
        if x + 1 < width:
            contracted.add((x + 1, y))
        if y > 0:
            contracted.add((x, y - 1))
        if y + 1 < height:
            contracted.add((x, y + 1))

    output = Image.new("RGBA", source.size, (0, 0, 0, 0))
    output_pixels = output.load()
    for y in range(height):
        for x in range(width):
            if (x, y) not in contracted:
                red, green, blue = pixels[x, y]
                output_pixels[x, y] = (red, green, blue, 255)
    return output


def find_projection_bands(counts: list[int], expected: int) -> list[tuple[int, int]]:
    raw: list[tuple[int, int]] = []
    start: int | None = None
    for index, count in enumerate(counts):
        if count > 1 and start is None:
            start = index
        elif count <= 1 and start is not None:
            if index - start >= 3:
                raw.append((start, index))
            start = None
    if start is not None:
        raw.append((start, len(counts)))
    merged: list[tuple[int, int]] = []
    for band in raw:
        if merged and band[0] - merged[-1][1] <= 14:
            merged[-1] = (merged[-1][0], band[1])
        else:
            merged.append(band)
    while len(merged) > expected:
        gaps = [merged[index + 1][0] - merged[index][1] for index in range(len(merged) - 1)]
        index = gaps.index(min(gaps))
        merged[index:index + 2] = [(merged[index][0], merged[index + 1][1])]
    if len(merged) != expected:
        raise ValueError(f"Expected {expected} GPT grid rows, found {len(merged)}")
    return merged


def detect_row_cells(sheet: Image.Image) -> list[tuple[int, int]]:
    alpha = sheet.getchannel("A")
    pixels = alpha.load()
    counts = [sum(1 for x in range(sheet.width) if pixels[x, y] > 0) for y in range(sheet.height)]
    bands = find_projection_bands(counts, 4)
    boundaries = [max(0, bands[0][0] - 12)]
    boundaries.extend((bands[index][1] + bands[index + 1][0]) // 2 for index in range(3))
    boundaries.append(min(sheet.height, bands[-1][1] + 12))
    return [(boundaries[index], boundaries[index + 1]) for index in range(4)]


def get_cell(sheet: Image.Image, rows: list[tuple[int, int]], row: int, column: int) -> Image.Image:
    left = round(column * sheet.width / 4)
    right = round((column + 1) * sheet.width / 4)
    top, bottom = rows[row]
    return sheet.crop((left, top, right, bottom))


def remove_tiny_components(cell: Image.Image) -> Image.Image:
    alpha = cell.getchannel("A")
    width, height = cell.size
    alpha_pixels = alpha.load()
    visited: set[tuple[int, int]] = set()
    components: list[list[tuple[int, int]]] = []
    for y in range(height):
        for x in range(width):
            if alpha_pixels[x, y] == 0 or (x, y) in visited:
                continue
            component: list[tuple[int, int]] = []
            queue: deque[tuple[int, int]] = deque([(x, y)])
            while queue:
                current_x, current_y = queue.popleft()
                if (current_x, current_y) in visited or alpha_pixels[current_x, current_y] == 0:
                    continue
                visited.add((current_x, current_y))
                component.append((current_x, current_y))
                if current_x > 0:
                    queue.append((current_x - 1, current_y))
                if current_x + 1 < width:
                    queue.append((current_x + 1, current_y))
                if current_y > 0:
                    queue.append((current_x, current_y - 1))
                if current_y + 1 < height:
                    queue.append((current_x, current_y + 1))
            components.append(component)
    if not components:
        return cell
    minimum_area = max(12, round(max(len(component) for component in components) * 0.003))
    output = cell.copy()
    output_pixels = output.load()
    for component in components:
        if len(component) >= minimum_area:
            continue
        for x, y in component:
            output_pixels[x, y] = (0, 0, 0, 0)
    return output


def normalize_sprite(cell: Image.Image, canvas: tuple[int, int], content_box: tuple[int, int]) -> Image.Image:
    cell = remove_tiny_components(cell)
    bbox = cell.getchannel("A").getbbox()
    if bbox is None:
        raise ValueError("GPT sprite cell is empty")
    crop = cell.crop(bbox)
    scale = min(content_box[0] / crop.width, content_box[1] / crop.height)
    size = (max(1, round(crop.width * scale)), max(1, round(crop.height * scale)))
    crop = crop.resize(size, Image.Resampling.NEAREST)
    crop.putalpha(crop.getchannel("A").point(lambda alpha: 255 if alpha >= 128 else 0))
    clean = Image.new("RGBA", crop.size, (0, 0, 0, 0))
    clean_pixels = clean.load()
    crop_pixels = crop.load()
    for y in range(crop.height):
        for x in range(crop.width):
            if crop_pixels[x, y][3] == 255:
                clean_pixels[x, y] = crop_pixels[x, y]
    output = Image.new("RGBA", canvas, (0, 0, 0, 0))
    output.alpha_composite(clean, ((canvas[0] - clean.width) // 2, canvas[1] - clean.height))
    return output


def save_asset(image: Image.Image, relative_path: str, source: str, cell: tuple[int, int] | None, assets: list[dict]) -> None:
    output = ASSET_ROOT / relative_path
    output.parent.mkdir(parents=True, exist_ok=True)
    image.save(output, optimize=True)
    assets.append({
        "path": relative_path,
        "source": f"source/{source}",
        "cell": {"row": cell[0], "column": cell[1]} if cell else None,
        "width": image.width,
        "height": image.height,
        "alpha": image.mode == "RGBA",
        "sha256": sha256(output),
    })


@lru_cache(maxsize=1)
def spring_material_reference():
    path = ensure_source(Path("world-composition/mossbell-world-spring-gpt.png"), WORLD_MASTER_SOURCES["spring"])
    with Image.open(path) as source:
        return align_village_paths(fit_world_master(source).crop(WORLD_REGION_QUADRANTS["farm-village"]))


def clear_plaza_for_bell(ground: Image.Image) -> Image.Image:
    """Lift the painted stone well out of the grass island shared by all four masters."""
    # The separate story sprite owns this site. The market road, flower border
    # and seasonal island silhouette are all outside the stone and its shadow.
    box = (185, 98, 226, 139)
    mask = Image.new("L", (box[2] - box[0], box[3] - box[1]))
    stone = [(188, 118), (191, 110), (198, 105), (202, 101), (210, 102),
             (215, 109), (219, 111), (223, 118), (224, 126), (221, 132),
             (213, 134), (207, 137), (197, 134), (190, 132), (187, 127)]
    ImageDraw.Draw(mask).polygon([(x - box[0], y - box[1]) for x, y in stone], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(1))
    meadow = ground.crop((237, 45, 237 + mask.width, 45 + mask.height))
    target = ImageStat.Stat(ground.crop((180, 113, 188, 124))).median
    offset = [int(a - b) for a, b in zip(target, ImageStat.Stat(meadow).median)]
    grass = Image.merge("RGB", [band.point(lambda v: v + shift)
                                 for band, shift in zip(meadow.split(), offset)])
    result = ground.copy()
    result.paste(grass, box, mask)
    return result


def prepare_village_map(image, season):
    aligned = clear_plaza_for_bell(align_village_paths(image))
    finished = finish_village_ground(aligned, season, spring_material_reference())
    street = paint_market_lane(finished, season, spring_material_reference())
    return add_village_frontages(street, season)


def process_maps(sources: list[dict], farm_only=False) -> list[dict]:
    maps: list[dict] = []
    for season, generated_name in WORLD_MASTER_SOURCES.items():
        relative_source = Path("world-composition") / f"mossbell-world-{season}-gpt.png"
        source = ensure_source(relative_source, generated_name)
        master = fit_world_master(Image.open(source))
        sources.append({"path": f"source/{relative_source.as_posix()}", "sha256": sha256(source)})
        for region, crop_box in WORLD_REGION_QUADRANTS.items():
            if farm_only and region != "farm-village":
                continue
            output = ASSET_ROOT / "maps" / f"{region}-{season}.png"
            output.parent.mkdir(parents=True, exist_ok=True)
            image = master.crop(crop_box)
            if region == "farm-village":
                image = prepare_village_map(image, season)
            image.save(output, optimize=True)
            maps.append({
                "region": region,
                "season": season,
                "path": f"maps/{region}-{season}.png",
                "source": f"source/{relative_source.as_posix()}",
                "crop": {"left": crop_box[0], "top": crop_box[1], "right": crop_box[2], "bottom": crop_box[3]},
                "width": MAP_SIZE[0],
                "height": MAP_SIZE[1],
                "source_policy": (
                    "GPT Image 2x2 world master; code only center-crops the master, nearest-neighbor normalizes once, "
                    "then crops the canonical region quadrant so reciprocal road seams share one source geometry"
                ) + ("; align village lanes, clear the bell site, finish meadow and clay, assemble the editable market street, then integrate six building thresholds" if region == "farm-village" else ""),
                "sha256": sha256(output),
            })
    return maps


def process_sprite_sheet(sources: list[dict], assets: list[dict]) -> None:
    source_name = "season-weather-fish-festival-sheet.png"
    source = ensure_source(Path(source_name), SHEET_SOURCES[source_name])
    sources.append({"path": f"source/{source_name}", "sha256": sha256(source)})
    sheet = remove_chroma(Image.open(source))
    rows = detect_row_cells(sheet)
    for row, row_layout in enumerate(SPRITE_LAYOUT):
        for column, (relative_path, canvas, content_box) in enumerate(row_layout):
            sprite = normalize_sprite(get_cell(sheet, rows, row, column), canvas, content_box)
            save_asset(sprite, relative_path, source_name, (row, column), assets)


def process_particle_atlas(sources: list[dict], assets: list[dict]) -> None:
    source_name = "weather-particle-sheet.png"
    source = ensure_source(Path(source_name), SHEET_SOURCES[source_name])
    sources.append({"path": f"source/{source_name}", "sha256": sha256(source)})
    sheet = remove_chroma(Image.open(source))
    rows = detect_row_cells(sheet)
    atlas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    for row in range(4):
        for column in range(4):
            particle = normalize_sprite(get_cell(sheet, rows, row, column), (32, 32), (24, 24))
            atlas.alpha_composite(particle, (column * 32, row * 32))
    save_asset(atlas, "effects/weather-atlas.png", source_name, None, assets)


def validate_alpha(assets: list[dict]) -> None:
    for entry in assets:
        path = ASSET_ROOT / entry["path"]
        with Image.open(path) as source:
            if source.mode != "RGBA":
                continue
            rgba = source.convert("RGBA")
            alpha_values = {pixel[3] for pixel in rgba.get_flattened_data()}
            if alpha_values != {0, 255}:
                raise ValueError(f"{entry['path']} must have binary transparency")
            corners = ((0, 0), (rgba.width - 1, 0), (0, rgba.height - 1), (rgba.width - 1, rgba.height - 1))
            if any(rgba.getpixel(point)[3] != 0 for point in corners):
                raise ValueError(f"{entry['path']} must have transparent corners")
            if any(alpha == 0 and (red or green or blue) for red, green, blue, alpha in rgba.get_flattened_data()):
                raise ValueError(f"{entry['path']} has color under transparent pixels")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--farm-only", action="store_true", help="Rebuild just the four farm paintings and their manifest entries")
    args = parser.parse_args()
    ASSET_ROOT.mkdir(parents=True, exist_ok=True)
    manifest_path = ASSET_ROOT / "manifest.json"
    if args.farm_only:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        farms = {entry["season"]: entry for entry in process_maps([], farm_only=True)}
        manifest["maps"] = [farms[entry["season"]] if entry["region"] == "farm-village" else entry
                            for entry in manifest["maps"]]
        manifest["generation"]["policy"] = GENERATION_POLICY
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print("wrote four seasonal farm paintings and their manifest entries")
        return
    sources: list[dict] = []
    assets: list[dict] = []
    maps = process_maps(sources)
    process_sprite_sheet(sources, assets)
    process_particle_atlas(sources, assets)
    validate_alpha(assets)
    manifest = {
        "version": 1,
        "theme": "Mossbell Farm seasons, weather, and festivals",
        "generation": {
            "model": "gpt-image",
            "policy": GENERATION_POLICY,
        },
        "runtime_map_size": {"width": MAP_SIZE[0], "height": MAP_SIZE[1]},
        "sources": sources,
        "maps": maps,
        "assets": assets,
        "validation": {
            "binary_alpha": True,
            "transparent_corners": True,
            "color_under_zero_alpha": False,
            "map_geometry_policy": "canonical continuous 2x2 master split into four 32x22 runtime regions",
            "ranch_enclosure": "no baked enclosure in any world master; editable fence sprites render at runtime",
        },
    }
    manifest_path = ASSET_ROOT / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {manifest_path}: {len(sources)} sources, {len(maps)} maps, {len(assets)} assets")


if __name__ == "__main__":
    main()
