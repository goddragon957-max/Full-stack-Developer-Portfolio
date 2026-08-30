from __future__ import annotations

import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSET_ROOT = ROOT / "public" / "assets" / "art-remaster-v2"
MANIFEST = json.loads((ASSET_ROOT / "manifest.json").read_text(encoding="utf-8"))

EXPECTED = {
    "first-route/mailbox.png": (32, 48),
    "first-route/quest-board.png": (64, 64),
}
for direction in ("down", "left", "right", "up"):
    for frame in range(3):
        EXPECTED[f"player/{direction}-{frame}.png"] = (48, 64)
for action in ("hoe", "water"):
    for frame in range(3):
        EXPECTED[f"player/actions/{action}-{frame}.png"] = (64, 64)
for effect in ("till", "plant", "water", "harvest"):
    EXPECTED[f"effects/{effect}.png"] = (32, 32)
EXPECTED.update({
    "buildings/farmhouse.png": (128, 128), "buildings/shop.png": (160, 128),
    "buildings/barn.png": (128, 128), "buildings/hana-cottage.png": (128, 128),
    "buildings/jun-cottage.png": (128, 128), "buildings/market-stall.png": (128, 96),
    "title/title-background.png": (960, 540),
})
for npc in ("lumi", "hana", "jun", "sera", "doyun"):
    for direction in ("down", "left", "right", "up"):
        for frame in range(3):
            EXPECTED[f"npcs/{npc}/{direction}-{frame}.png"] = (48, 64)

assert MANIFEST["selectedReference"] == "reference/direction-a-restrained.png"
runtime = {entry["path"]: entry for entry in MANIFEST["runtimeAssets"]}
assert set(runtime) == set(EXPECTED), f"Unexpected v2 runtime assets: {sorted(runtime)}"

reference = Image.open(ASSET_ROOT / MANIFEST["selectedReference"]).convert("RGB")
palette_image = reference.quantize(colors=48, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
palette = set(map(tuple, np.asarray(palette_image.convert("RGB")).reshape(-1, 3)))
title_palette_image = reference.quantize(colors=96, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
title_palette = set(map(tuple, np.asarray(title_palette_image.convert("RGB")).reshape(-1, 3)))
component = (ROOT / "src" / "components" / "MossbellFarmGame.tsx").read_text(encoding="utf-8")
catalog = (ROOT / "src" / "game" / "animationCatalog.ts").read_text(encoding="utf-8")
styles = (ROOT / "src" / "styles.css").read_text(encoding="utf-8")
assert "/assets/art-remaster-v2/runtime/first-route/mailbox.png" in component
assert "/assets/art-remaster-v2/runtime/first-route/quest-board.png" in component
assert "const entitySpriteHeight = entity.id === 'mailbox' ? 48 : entity.h * TILE;" in component
assert "const V2_PLAYER_ROOT = '/assets/art-remaster-v2/runtime/player';" in catalog
assert "['hoe', 'water'].includes(action)" in catalog
assert "export const FARM_ACTION_EFFECTS" in catalog
assert "const V2_NPC_ROOT = '/assets/art-remaster-v2/runtime/npcs';" in catalog
assert "/assets/art-remaster-v2/runtime/title/title-background.png" in styles
assert "typedTitle !== INTRO_TITLE" in component
assert 'className="intro-kicker"' in component
assert 'className="intro-brand-mark"' in component

for relative, size in EXPECTED.items():
    path = ASSET_ROOT / "runtime" / relative
    assert path.exists(), f"Missing runtime asset: {relative}"
    image = Image.open(path).convert("RGBA")
    assert image.size == size, f"{relative}: {image.size} != {size}"
    pixels = np.asarray(image)
    alpha = pixels[..., 3]
    assert set(np.unique(alpha)).issubset({0, 255}), f"{relative}: alpha is not binary"
    assert np.all(pixels[alpha == 0, :3] == 0), f"{relative}: hidden RGB remains"
    if relative == "title/title-background.png":
        assert np.all(alpha == 255), f"{relative}: title background must remain opaque"
        assert runtime[relative]["paletteColors"] == 96
    else:
        assert all(image.getpixel(point)[3] == 0 for point in ((0, 0), (size[0] - 1, 0), (0, size[1] - 1), (size[0] - 1, size[1] - 1)))
    visible_colors = set(map(tuple, pixels[alpha == 255, :3]))
    expected_palette = title_palette if relative == "title/title-background.png" else palette
    expected_color_count = 96 if relative == "title/title-background.png" else 48
    assert visible_colors.issubset(expected_palette), f"{relative}: colors escaped the selected reference palette"
    assert len(visible_colors) <= expected_color_count
    assert runtime[relative]["sha256"] == hashlib.sha256(path.read_bytes()).hexdigest()
    source_path = ASSET_ROOT / runtime[relative]["source"]
    assert source_path.exists()
    assert runtime[relative]["sourceSha256"] == hashlib.sha256(source_path.read_bytes()).hexdigest()

print("art remaster v2 test passed: shared palette, fixed canvases, binary alpha, transparent RGB, hashes")
