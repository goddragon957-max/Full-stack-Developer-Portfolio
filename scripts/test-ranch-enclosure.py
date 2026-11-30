from __future__ import annotations

import importlib.util
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter, ImageStat
from village_market_lane import CELL, START_ROW, paint_market_lane, read_layout


ROOT = Path(__file__).resolve().parents[1]
PROCESSOR_PATH = ROOT / "scripts" / "process-gpt-seasons-assets.py"
SPEC = importlib.util.spec_from_file_location("process_gpt_seasons_assets", PROCESSOR_PATH)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError(f"Unable to load {PROCESSOR_PATH}")
PROCESSOR = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PROCESSOR)


def assert_same_pixels(actual: Image.Image, expected: Image.Image, message: str) -> None:
    if ImageChops.difference(actual.convert("RGB"), expected.convert("RGB")).getbbox() is not None:
        raise AssertionError(message)


if not hasattr(PROCESSOR, "WORLD_MASTER_SOURCES") or not hasattr(PROCESSOR, "WORLD_REGION_QUADRANTS"):
    raise AssertionError("Season processor must split the fence-free canonical world masters")
if hasattr(PROCESSOR, "remove_baked_ranch_enclosure"):
    raise AssertionError("Fence-free GPT masters must not require hard-coded ranch pixel replacement")
if hasattr(PROCESSOR, "install_rectangular_ranch_gate"):
    raise AssertionError("Season processor must not reinstall a fixed ranch gate")

for season in ("spring", "summer", "autumn", "winter"):
    source_path = PROCESSOR.SOURCE_ROOT / "world-composition" / f"mossbell-world-{season}-gpt.png"
    output_path = PROCESSOR.ASSET_ROOT / "maps" / f"farm-village-{season}.png"
    normalized = PROCESSOR.fit_world_master(Image.open(source_path))
    expected = normalized.crop(PROCESSOR.WORLD_REGION_QUADRANTS["farm-village"])
    output = Image.open(output_path).convert("RGB")
    aligned = PROCESSOR.align_village_paths(expected)
    difference = ImageChops.difference(aligned, expected)
    for corridor in ((374, 140, 416, 225), (42, 201, 205, 234)):
        assert difference.crop(corridor).getbbox(), f"{season} must include its village paths"
        difference.paste((0, 0, 0), corridor)
    assert difference.getbbox() is None, f"{season} path edits must stay away from all other areas and regional seams"
    assert_same_pixels(aligned.crop((392, 180, 402, 201)), expected.crop((374, 180, 384, 201)),
                       f"{season} starter beds must sit on grass")
    assert_same_pixels(output, PROCESSOR.prepare_village_map(expected, season),
                       f"{season} runtime farm must reproduce from the canonical master")
    bell_ground = PROCESSOR.clear_plaza_for_bell(aligned)
    clearance = ImageChops.difference(bell_ground, aligned)
    assert clearance.crop((197, 111, 214, 129)).getbbox(), f"{season} must remove the painted well beneath the story bell"
    clearance.paste((0, 0, 0), (185, 98, 226, 139))
    assert clearance.getbbox() is None, f"{season} clearing the bell must preserve the road and flower border"
    assert_same_pixels(output.crop((193, 106, 219, 132)), bell_ground.crop((193, 106, 219, 132)),
                       f"{season} must keep the separate bell's ground clear of later artwork")
    well_box = (193, 109, 218, 131)
    baked_well = aligned.crop(well_box).convert("L").filter(ImageFilter.BoxBlur(2))
    bell_site = output.crop(well_box).convert("L").filter(ImageFilter.BoxBlur(2))
    island_turf = output.crop((180, 113, 188, 124)).convert("L")
    assert ImageStat.Stat(bell_site).stddev[0] < ImageStat.Stat(baked_well).stddev[0] * 0.6, (
        f"{season} has a high-contrast stone silhouette still printed beneath the bell")
    assert abs(ImageStat.Stat(bell_site).median[0] - ImageStat.Stat(island_turf).median[0]) < 10, (
        f"{season} bell site must match its surrounding turf or snow")
    protected = {
        "west connection": (0, 0, 5, 352), "east edge": (507, 0, 512, 352),
        "north connection": (0, 0, 512, 5), "south edge": (0, 347, 512, 352),
        "pond and shore": (205, 228, 269, 277), "northeast bed": (420, 147, 479, 195),
        "southern woods": (38, 327, 252, 347), "plaza flowers": (185, 106, 190, 108),
    }
    for label, rect in protected.items():
        assert_same_pixels(output.crop(rect), aligned.crop(rect), f"{season} changed the protected {label}")
    material = PROCESSOR.finish_village_ground(bell_ground, season, PROCESSOR.spring_material_reference())
    street = paint_market_lane(material, season, PROCESSOR.spring_material_reference())
    street_change = ImageChops.difference(street, material)
    assert street_change.getbbox()[1] >= START_ROW * CELL
    assert street_change.getbbox()[3] <= (START_ROW + len(read_layout())) * CELL
    assert street_change.crop((310, 113, 384, 139)).getbbox(), f"{season} market must use the painted paving"
    for label, rect in protected.items():
        assert_same_pixels(street.crop(rect), material.crop(rect), f"{season} market overlaps {label}")
    if season == "spring":
        rows = read_layout()
        row, col = 7 - START_ROW, 22
        assert rows[row][col] == "P"
        rows[row] = rows[row][:col] + "G" + rows[row][col+1:]
        alternate = paint_market_lane(material, season, PROCESSOR.spring_material_reference(), rows)
        changed = ImageChops.difference(street, alternate)
        assert changed.crop((col*CELL+6, 7*CELL+6, col*CELL+10, 7*CELL+10)).getbbox()
        changed.paste((0, 0, 0), ((col-2)*CELL, 5*CELL, (col+3)*CELL, 10*CELL))
        assert changed.getbbox() is None, "moving a paving cell must affect only its local junctions"
    contacts = ImageChops.difference(output, street)
    # Each entrance has paint at its threshold and at the junction with the lane.
    assert contacts.crop((125, 111, 137, 115)).getbbox(), f"{season} seed shop sill must meet the door"
    junctions = {"farmhouse": (55,119,73,125), "seed shop": (123,123,142,126),
                 "garden walk": (283,119,301,128), "market apron": (332,121,375,128),
                 "cart lane": (164,211,190,226), "cottage footpath": (78,216,101,235)}
    for name, rect in junctions.items():
        assert contacts.crop(rect).getbbox(), f"{season} {name} must reach its lane"
    for rect in ((34, 102, 94, 125), (99, 102, 159, 126), (253, 102, 315, 129),
                 (315, 102, 387, 129), (92, 198, 193, 227), (18, 214, 117, 235)):
        assert contacts.crop(rect).getbbox(), f"{season} must ground each village building"
        contacts.paste((0, 0, 0), rect)
    assert contacts.getbbox() is None, f"{season} contact art must remain at the six footings"

for asset_name in ("fence-horizontal.png", "fence-vertical.png", "ranch-gate.png"):
    path = ROOT / "public" / "assets" / "pixellab" / "ranch-fences-v1" / asset_name
    image = Image.open(path).convert("RGBA")
    if image.size != (32, 32):
        raise AssertionError(f"{asset_name} must be a compact one-tile 32x32 sprite")
    if image.getbbox() is None:
        raise AssertionError(f"{asset_name} must contain visible GPT pixel art")
    if any(image.getpixel(corner)[3] != 0 for corner in ((0, 0), (image.width - 1, 0), (0, image.height - 1), (image.width - 1, image.height - 1))):
        raise AssertionError(f"{asset_name} must have transparent corners")

print("ranch enclosure test passed: four seasonal maps expose clean ground for editable GPT fence sprites")
