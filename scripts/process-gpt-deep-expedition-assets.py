from __future__ import annotations

import hashlib
import json
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
CAVERN_ROOT = ROOT / 'public' / 'assets' / 'mine-cavern-v1'
HUNTING_ROOT = ROOT / 'public' / 'assets' / 'hunting-v1'


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def process_map() -> None:
    source = Image.open(CAVERN_ROOT / 'source' / 'mossbell-cavern-gpt.png').convert('RGB')
    target_ratio = 512 / 352
    crop_height = round(source.width / target_ratio)
    top = max(0, (source.height - crop_height) // 2)
    cropped = source.crop((0, top, source.width, top + crop_height))
    output = CAVERN_ROOT / 'maps' / 'mossbell-cavern.png'
    cropped.resize((512, 352), Image.Resampling.NEAREST).save(output, optimize=True)


def remove_magenta_background(source: Image.Image) -> Image.Image:
    image = source.convert('RGBA')
    pixels = image.load()
    for y in range(image.height):
        for x in range(image.width):
            red, green, blue, alpha = pixels[x, y]
            is_key = red > 160 and blue > 120 and green < 120 and (red + blue - green * 2) > 260
            if alpha and is_key:
                pixels[x, y] = (0, 0, 0, 0)
    return image


def normalize_sprite(source_name: str, output_name: str) -> dict[str, object]:
    source = remove_magenta_background(Image.open(HUNTING_ROOT / 'source' / source_name))
    alpha_box = source.getchannel('A').getbbox()
    if alpha_box is None:
        raise RuntimeError(f'No visible sprite pixels found in {source_name}')
    padding = 10
    left = max(0, alpha_box[0] - padding)
    top = max(0, alpha_box[1] - padding)
    right = min(source.width, alpha_box[2] + padding)
    bottom = min(source.height, alpha_box[3] + padding)
    sprite = source.crop((left, top, right, bottom))
    scale = min(42 / sprite.width, 58 / sprite.height)
    size = (max(1, round(sprite.width * scale)), max(1, round(sprite.height * scale)))
    sprite = sprite.resize(size, Image.Resampling.NEAREST)
    canvas = Image.new('RGBA', (48, 64), (0, 0, 0, 0))
    canvas.alpha_composite(sprite, ((48 - sprite.width) // 2, 64 - sprite.height - 2))
    output = HUNTING_ROOT / 'sprites' / output_name
    canvas.save(output, optimize=True)
    return {
        'path': f'sprites/{output_name}',
        'source': f'source/{source_name}',
        'canvas': {'width': 48, 'height': 64},
        'alpha': True,
        'transparent_corners': all(canvas.getpixel(point)[3] == 0 for point in ((0, 0), (47, 0), (0, 63), (47, 63))),
        'sha256': sha256(output),
    }


def write_manifests(hunting_assets: list[dict[str, object]]) -> None:
    cavern_map = CAVERN_ROOT / 'maps' / 'mossbell-cavern.png'
    cavern_source = CAVERN_ROOT / 'source' / 'mossbell-cavern-gpt.png'
    (CAVERN_ROOT / 'manifest.json').write_text(json.dumps({
        'id': 'mossbell-cavern-v1',
        'source': 'OpenAI GPT Image built-in tool',
        'runtime': {
            'map': '/assets/mine-cavern-v1/maps/mossbell-cavern.png',
            'mapSize': [512, 352],
            'logicalGrid': [32, 22],
        },
        'style': 'original cozy high-detail top-down pixel art',
        'maps': [{
            'path': 'maps/mossbell-cavern.png',
            'source': 'source/mossbell-cavern-gpt.png',
            'source_sha256': sha256(cavern_source),
            'sha256': sha256(cavern_map),
        }],
    }, indent=2) + '\n', encoding='utf-8')
    (HUNTING_ROOT / 'manifest.json').write_text(json.dumps({
        'id': 'mossbell-hunting-v1',
        'source': 'OpenAI GPT Image built-in tool',
        'runtime': {
            'forestHare': '/assets/hunting-v1/sprites/forest-hare.png',
            'crystalBeetle': '/assets/hunting-v1/sprites/crystal-beetle.png',
        },
        'style': 'original cozy high-detail top-down pixel art',
        'assets': hunting_assets,
    }, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    (CAVERN_ROOT / 'maps').mkdir(parents=True, exist_ok=True)
    (HUNTING_ROOT / 'sprites').mkdir(parents=True, exist_ok=True)
    process_map()
    assets = [
        normalize_sprite('forest-hare-gpt.png', 'forest-hare.png'),
        normalize_sprite('crystal-beetle-gpt.png', 'crystal-beetle.png'),
    ]
    write_manifests(assets)
    print('Processed original Mossbell Cavern and wildlife assets.')
