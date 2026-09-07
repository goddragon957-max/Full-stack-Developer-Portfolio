"""Hand-keyed four-pose Hana walk, reusing the approved v2 pixel artwork.

No image synthesis or optical-flow interpolation. The cap, face and braid stay
fixed; the existing sleeve is swung about its shoulder in whole pixels, and
the two passing poses lift opposite boots. Originals are never overwritten.
"""
from pathlib import Path
import hashlib
import json

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'public/assets/art-remaster-v2/runtime/npcs/hana'
OUTPUT = ROOT / 'public/assets/hana-walk-v1'
OUTLINE = (34, 37, 16, 255)
DARK_GREEN = (48, 76, 27, 255)
GREEN = (95, 99, 30, 255)


def keypose(direction, phase):
    originals = [Image.open(SOURCE / f'{direction}-{i}.png').convert('RGBA') for i in range(3)]
    # Author in right-facing coordinates; each direction retains its own artwork.
    mirror = direction == 'left'
    if mirror:
        originals = [image.transpose(Image.Transpose.FLIP_LEFT_RIGHT) for image in originals]
    idle = originals[1]
    pose = idle.copy()
    # The arm region uses its original shading. Integer scanline displacement
    # pivots the sleeve around the shoulder without blending palette colors.
    arm_box = (20, 34, 32, 52)
    arm = idle.crop(arm_box)
    draw = ImageDraw.Draw(pose)
    draw.rectangle((20, 34, 31, 51), fill=DARK_GREEN)
    draw.rectangle((27, 37, 30, 51), fill=GREEN)
    draw.line((31, 38, 31, 51), fill=OUTLINE)
    swing = (4, 1, -4, -1)[phase]
    for row in range(arm.height):
        offset = round(swing * row / (arm.height - 1))
        strip = arm.crop((0, row, arm.width, row + 1))
        pose.alpha_composite(strip, (arm_box[0] + offset, arm_box[1] + row))

    # Contacts reuse the original oppositely leading legs; both boots remain on
    # the y=62 ground line. Passing poses keep one support boot there and lift
    # the other shin/boot clear of the ground.
    pose.paste((0, 0, 0, 0), (0, 52, 48, 64))
    if phase in (0, 2):
        legs = originals[0 if phase == 0 else 2].crop((0, 52, 48, 64))
        pose.alpha_composite(legs, (0, 52))
    else:
        pose.alpha_composite(idle.crop((0, 52, 48, 64)), (0, 52))
        x0, x1 = (20, 27) if phase == 1 else (27, 33)
        lifted = idle.crop((x0, 54, x1, 63))
        pose.paste((0, 0, 0, 0), (x0, 54, x1, 63))
        pose.alpha_composite(lifted, (x0 + (-2 if phase == 1 else 2), 51))
    if mirror:
        pose = pose.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    return pose


def build():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    entries = []
    for direction in ('right', 'left'):
        for phase in range(4):
            image = keypose(direction, phase)
            path = OUTPUT / f'{direction}-{phase}.png'
            image.save(path, optimize=True)
            entries.append({'path': path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
    manifest = {
        'method': 'hand-keyed integer-pixel sleeve and boot edits from approved Hana v2 sprites',
        'canvas': [48, 64], 'groundY': 62,
        'cycle': ['contact-a', 'passing-a', 'contact-b', 'passing-b'],
        'idle': '/assets/art-remaster-v2/runtime/npcs/hana/{direction}-1.png',
        'sources': [{'path': str(path.relative_to(ROOT / 'public')).replace('\\', '/'),
                     'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
                    for direction in ('right', 'left')
                    for path in [SOURCE / f'{direction}-{i}.png' for i in range(3)]],
        'assets': entries,
    }
    (OUTPUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    build()
