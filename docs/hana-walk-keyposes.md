# Hana walking keyposes

Hana's left/right patrol uses four hand-keyed poses: contact A, passing A,
contact B, passing B. Opposite sleeves and boots move on each half of the cycle.
The cap, face and braid keep the original idle pixels so her identity and scale
stay stable. Stopping uses the existing neutral v2 pose.

The eight 48x64 PNGs live in `public/assets/hana-walk-v1`. They are direct,
whole-pixel edits of the approved v2 artwork, not generated video frames.
This is the user-approved exception to the crop-only artwork processing rule.
The v2 sources and runtime images are preserved. The manifest records all
input/output hashes, the fixed support-foot line and the ordered keyposes.

Rebuild with `python scripts/build-hana-walk.py`; validate with
`python scripts/test-hana-walk.py` (also part of `npm test`). The test checks
fixed head pixels, distinct leg silhouettes, ground contact, palette, binary
alpha, transparent RGB and provenance.

Hana's logical route, collisions, dialogue and saves retain their existing
contracts. Up/down and other characters retain their current sprite assets.
