from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ASSET_ROOT = ROOT / "public" / "assets" / "art-remaster-v2"
V1_ROOT = ROOT / "public" / "assets" / "art-remaster-v1"
MANIFEST_PATH = ASSET_ROOT / "manifest.json"

SPECS = [
    ("mailbox", "source/first-route/mailbox.png", "first-route/mailbox.png", (32, 48), (24, 44),
     "Single red rural mailbox, restrained Mossbell palette, transparent background"),
    ("quest-board", "source/first-route/quest-board.png", "first-route/quest-board.png", (64, 64), (58, 60),
     "Single wooden community board with bell, three notes and blue envelope, transparent background"),
]


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def normalize(source: Path, canvas: tuple[int, int], content: tuple[int, int], palette: Image.Image) -> Image.Image:
    image = Image.open(source).convert("RGBA")
    alpha = image.getchannel("A").point(lambda value: 255 if value > 28 else 0)
    bbox = alpha.getbbox()
    if bbox is None:
        raise ValueError(f"No visible sprite in {source}")
    left, top, right, bottom = bbox
    padding = max(2, round(max(right - left, bottom - top) * 0.018))
    crop = image.crop((max(0, left - padding), max(0, top - padding), min(image.width, right + padding), min(image.height, bottom + padding)))
    scale = min(content[0] / crop.width, content[1] / crop.height)
    size = (max(1, round(crop.width * scale)), max(1, round(crop.height * scale)))
    crop = crop.resize(size, Image.Resampling.NEAREST)
    binary_alpha = np.asarray(crop.getchannel("A").point(lambda value: 0 if value < 152 else 255))
    indexed = crop.convert("RGB").quantize(palette=palette, dither=Image.Dither.NONE)
    rgb = np.asarray(indexed.convert("RGB")).copy()
    rgb[binary_alpha == 0] = 0
    rgba = np.dstack((rgb, binary_alpha)).astype(np.uint8)
    sprite = Image.fromarray(rgba, "RGBA")
    target = Image.new("RGBA", canvas, (0, 0, 0, 0))
    target.alpha_composite(sprite, ((canvas[0] - sprite.width) // 2, canvas[1] - sprite.height))
    return target


def apply_palette(source: Path, palette: Image.Image) -> Image.Image:
    image = Image.open(source).convert("RGBA")
    alpha = np.asarray(image.getchannel("A").point(lambda value: 0 if value < 152 else 255))
    rgb = np.asarray(image.convert("RGB").quantize(palette=palette, dither=Image.Dither.NONE).convert("RGB")).copy()
    rgb[alpha == 0] = 0
    return Image.fromarray(np.dstack((rgb, alpha)).astype(np.uint8), "RGBA")


def process_title_background(source: Path, palette: Image.Image) -> Image.Image:
    image = ImageOps.fit(
        Image.open(source).convert("RGB"),
        (1680, 945),
        method=Image.Resampling.NEAREST,
        centering=(0.5, 0.5),
    )
    image = image.resize((480, 270), Image.Resampling.NEAREST)
    image = ImageEnhance.Brightness(image).enhance(1.03)
    image = ImageEnhance.Contrast(image).enhance(1.05)
    image = ImageEnhance.Color(image).enhance(1.05)
    image = image.filter(ImageFilter.UnsharpMask(radius=0.7, percent=70, threshold=3))
    image = image.quantize(palette=palette, dither=Image.Dither.NONE).convert("RGBA")
    return image.resize((960, 540), Image.Resampling.NEAREST)


def main() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    reference = Image.open(ASSET_ROOT / manifest["selectedReference"]).convert("RGB")
    palette = reference.quantize(colors=48, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    title_palette = reference.quantize(colors=96, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    sources = []
    runtime_assets = []
    for asset_id, source_rel, output_rel, canvas, content, prompt_summary in SPECS:
        source = ASSET_ROOT / source_rel
        output = ASSET_ROOT / "runtime" / output_rel
        output.parent.mkdir(parents=True, exist_ok=True)
        normalized = normalize(source, canvas, content, palette)
        normalized.save(output, optimize=True)
        source_sha = digest(source)
        output_sha = digest(output)
        sources.append({"id": asset_id, "path": source_rel, "generator": "OpenAI built-in image_gen", "promptSummary": prompt_summary, "sha256": source_sha})
        runtime_assets.append({
            "id": asset_id,
            "path": output_rel,
            "source": source_rel,
            "sourceSha256": source_sha,
            "canvas": {"width": canvas[0], "height": canvas[1]},
            "contentBox": {"width": content[0], "height": content[1]},
            "paletteReference": manifest["selectedReference"],
            "paletteColors": 48,
            "alpha": "binary",
            "transparentRgb": "zero",
            "sha256": output_sha,
        })
    player_inputs = [
        *(f"characters/player/{direction}-{frame}.png" for direction in ("down", "left", "right", "up") for frame in range(3)),
        *(f"characters/player/actions/{action}-{frame}.png" for action in ("hoe", "water") for frame in range(3)),
    ]
    for input_rel in player_inputs:
        short_rel = input_rel.removeprefix("characters/player/")
        source_rel = f"source/player/{short_rel}"
        output_rel = f"player/{short_rel}"
        input_path = V1_ROOT / input_rel
        source = ASSET_ROOT / source_rel
        output = ASSET_ROOT / "runtime" / output_rel
        source.parent.mkdir(parents=True, exist_ok=True)
        output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(input_path, source)
        apply_palette(source, palette).save(output, optimize=True)
        source_sha = digest(source)
        sources.append({"id": f"player-{short_rel[:-4].replace('/', '-')}", "path": source_rel, "derivedFrom": f"art-remaster-v1/{input_rel}", "generator": "OpenAI image source plus deterministic palette normalization", "sha256": source_sha})
        runtime_assets.append({
            "id": f"player-{short_rel[:-4].replace('/', '-')}",
            "path": output_rel,
            "source": source_rel,
            "sourceSha256": source_sha,
            "canvas": {"width": Image.open(output).width, "height": Image.open(output).height},
            "paletteReference": manifest["selectedReference"],
            "paletteColors": 48,
            "alpha": "binary",
            "transparentRgb": "zero",
            "sha256": digest(output),
        })
    farm_effect_inputs = {
        "till": "effects/smoke.png",
        "plant": "economy/seed-pouch.png",
        "water": "effects/ripple-0.png",
        "harvest": "effects/harvest-sparkle.png",
    }
    for effect_id, input_rel in farm_effect_inputs.items():
        source_rel = f"source/effects/{effect_id}.png"
        output_rel = f"effects/{effect_id}.png"
        input_path = V1_ROOT / input_rel
        source = ASSET_ROOT / source_rel
        output = ASSET_ROOT / "runtime" / output_rel
        source.parent.mkdir(parents=True, exist_ok=True)
        output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(input_path, source)
        apply_palette(source, palette).save(output, optimize=True)
        source_sha = digest(source)
        sources.append({"id": f"farm-effect-{effect_id}", "path": source_rel, "derivedFrom": f"art-remaster-v1/{input_rel}", "generator": "OpenAI image source plus deterministic palette normalization", "sha256": source_sha})
        runtime_assets.append({
            "id": f"farm-effect-{effect_id}", "path": output_rel, "source": source_rel,
            "sourceSha256": source_sha, "canvas": {"width": 32, "height": 32},
            "paletteReference": manifest["selectedReference"], "paletteColors": 48,
            "alpha": "binary", "transparentRgb": "zero", "sha256": digest(output),
        })
    building_inputs = {
        "farmhouse": "props/buildings/farmhouse.png",
        "shop": "props/buildings/shop.png",
        "barn": "props/buildings/barn.png",
        "hana-cottage": "props/buildings/hana-cottage.png",
        "jun-cottage": "props/buildings/jun-cottage.png",
        "market-stall": "props/market-stall.png",
    }
    for building_id, input_rel in building_inputs.items():
        source_rel = f"source/buildings/{building_id}.png"
        output_rel = f"buildings/{building_id}.png"
        input_path = V1_ROOT / input_rel
        source = ASSET_ROOT / source_rel
        output = ASSET_ROOT / "runtime" / output_rel
        source.parent.mkdir(parents=True, exist_ok=True)
        output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(input_path, source)
        apply_palette(source, palette).save(output, optimize=True)
        source_sha = digest(source)
        with Image.open(output) as built:
            canvas = {"width": built.width, "height": built.height}
        sources.append({"id": f"building-{building_id}", "path": source_rel, "derivedFrom": f"art-remaster-v1/{input_rel}", "generator": "OpenAI image source plus deterministic palette normalization", "sha256": source_sha})
        runtime_assets.append({"id": f"building-{building_id}", "path": output_rel, "source": source_rel, "sourceSha256": source_sha, "canvas": canvas, "paletteReference": manifest["selectedReference"], "paletteColors": 48, "alpha": "binary", "transparentRgb": "zero", "sha256": digest(output)})
    for npc in ("lumi", "hana", "jun", "sera", "doyun"):
        for direction in ("down", "left", "right", "up"):
            for frame in range(3):
                input_rel = f"npcs/{npc}/{direction}-{frame}.png"
                source_rel = f"source/npcs/{npc}/{direction}-{frame}.png"
                output_rel = f"npcs/{npc}/{direction}-{frame}.png"
                input_path = V1_ROOT / input_rel
                source = ASSET_ROOT / source_rel
                output = ASSET_ROOT / "runtime" / output_rel
                source.parent.mkdir(parents=True, exist_ok=True)
                output.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(input_path, source)
                apply_palette(source, palette).save(output, optimize=True)
                source_sha = digest(source)
                asset_id = f"npc-{npc}-{direction}-{frame}"
                sources.append({"id": asset_id, "path": source_rel, "derivedFrom": f"art-remaster-v1/{input_rel}", "generator": "OpenAI image source plus deterministic palette normalization", "sha256": source_sha})
                runtime_assets.append({"id": asset_id, "path": output_rel, "source": source_rel, "sourceSha256": source_sha, "canvas": {"width": 48, "height": 64}, "paletteReference": manifest["selectedReference"], "paletteColors": 48, "alpha": "binary", "transparentRgb": "zero", "sha256": digest(output)})
    title_source_rel = "source/title/title-background.png"
    title_output_rel = "title/title-background.png"
    title_source = ASSET_ROOT / title_source_rel
    title_output = ASSET_ROOT / "runtime" / title_output_rel
    title_output.parent.mkdir(parents=True, exist_ok=True)
    process_title_background(title_source, title_palette).save(title_output, optimize=True)
    title_source_sha = digest(title_source)
    sources.append({
        "id": "title-background",
        "path": title_source_rel,
        "generator": "OpenAI built-in image_gen",
        "promptSummary": "HUD-free low-resolution cozy farm title background with center-safe desktop and mobile composition",
        "sha256": title_source_sha,
    })
    runtime_assets.append({
        "id": "title-background",
        "path": title_output_rel,
        "source": title_source_rel,
        "sourceSha256": title_source_sha,
        "canvas": {"width": 960, "height": 540},
        "contentBox": {"width": 960, "height": 540},
        "paletteReference": manifest["selectedReference"],
        "paletteColors": 96,
        "logicalCanvas": {"width": 480, "height": 270},
        "crop": "center-fit-16:9",
        "resize": "nearest",
        "dither": "none",
        "alpha": "opaque-binary",
        "transparentRgb": "zero",
        "sha256": digest(title_output),
    })
    manifest["stage"] = "first-route-runtime"
    manifest["sources"] = sources
    manifest["runtimeAssets"] = runtime_assets
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
