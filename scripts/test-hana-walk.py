"""Guard hand-keyed Hana's identity, contact line and actual pose differences."""
from pathlib import Path
import hashlib
import json

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'public'
ASSETS = ROOT / 'assets/hana-walk-v1'
manifest = json.loads((ASSETS / 'manifest.json').read_text(encoding='utf-8'))
assert manifest['canvas'] == [48, 64]
assert manifest['cycle'] == ['contact-a', 'passing-a', 'contact-b', 'passing-b']
assert len(manifest['assets']) == 8
for source in manifest['sources']:
    assert hashlib.sha256((ROOT / source['path']).read_bytes()).hexdigest() == source['sha256']
for entry in manifest['assets']:
    path = ASSETS / entry['path']
    assert hashlib.sha256(path.read_bytes()).hexdigest() == entry['sha256']
    assert path.stat().st_size < 4096, path.name

for direction in ('left', 'right'):
    original = ROOT / f'assets/art-remaster-v2/runtime/npcs/hana/{direction}-1.png'
    idle = np.asarray(Image.open(original).convert('RGBA'))
    palette = set()
    for frame in range(3):
        pixels = np.asarray(Image.open(original.with_name(f'{direction}-{frame}.png')).convert('RGBA'))
        palette.update(map(tuple, pixels[pixels[..., 3] == 255, :3]))
    silhouettes = []
    for frame in range(4):
        pixels = np.asarray(Image.open(ASSETS / f'{direction}-{frame}.png').convert('RGBA'))
        assert pixels.shape == (64, 48, 4)
        assert np.array_equal(pixels[:34], idle[:34]), 'Cap, face and braid must not jitter'
        alpha = pixels[..., 3]
        assert set(np.unique(alpha)) <= {0, 255}
        assert np.all(pixels[alpha == 0, :3] == 0), 'Transparent RGB must be zero'
        assert set(map(tuple, pixels[alpha == 255, :3])) <= palette
        assert np.where(alpha > 0)[0].max() == manifest['groundY'], 'Support foot must stay grounded'
        silhouettes.append(alpha[52:].tobytes())
    assert len(set(silhouettes)) == 4, 'Every keypose needs a different leg silhouette'
    assert silhouettes[1] != silhouettes[3], 'Passing poses must lift opposite feet'

print('Hana walk: 8 unique directional keyposes, fixed head/ground, original palette/alpha/provenance passed')
