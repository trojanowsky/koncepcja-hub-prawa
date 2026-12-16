# Credits: asset round 3 (vegetation; research on realistic people)

All files added in this round are released under **CC0 1.0 Universal (Public Domain Dedication)**:
https://creativecommons.org/publicdomain/zero/1.0/ . Attribution is not required. It is given here as a courtesy.

- ambientCG licence page (https://ambientcg.com/license): "All ambientCG assets are provided under the Creative Commons
  CC0 1.0 Universal License."
- Poly Haven: all assets are CC0 (https://polyhaven.com/license). Authors come from `https://api.polyhaven.com/info/<slug>`.

Downloaded 2026-12-16 from ambientcg.com (its `get?file=` link redirects to its download host
acg-download.struffelproductions.com) and from dl.polyhaven.org (Poly Haven). The MD5 of every Poly Haven file was
checked against the API before processing.

## Leaf atlases (assets/textures/<slug>/)

Files: `<slug>_diff.jpg` (1024 px, JPEG q85), `<slug>_opacity.png` (1024 px, 8-bit grey; use it as `alphaMap` with
`alphaTest` about 0.5; three.js reads the G channel, which grey images provide), `<slug>_nor_gl.jpg` (1024 px, q80,
OpenGL/+Y, the same convention as three.js), `<slug>_rough.jpg` (512 px, q80).
In every atlas the leaves stand upright, with the stem at the bottom and the tip at the top.

| Slug | Author | Source | Intended use | Atlas layout (cols x rows) |
|---|---|---|---|---|
| LeafSet004 | ambientCG (Lennart Demes) | https://ambientcg.com/a/LeafSet004 | street tree, lime/linden (heart-shaped leaves, dark green) | 3 x 2 |
| LeafSet010 | ambientCG (Lennart Demes) | https://ambientcg.com/a/LeafSet010 | street tree, maple / plane tree (palmate leaves, yellow-green) | 2 x 2 |
| LeafSet024 | ambientCG (Lennart Demes) | https://ambientcg.com/a/LeafSet024 | street tree, generic broadleaf (beech/hornbeam-like, dense) | 3 x 3 |
| LeafSet002 | ambientCG (Lennart Demes) | https://ambientcg.com/a/LeafSet002 | hedge / boxwood / privet (sprigs of small leaves) | 3 x 2 |
| LeafSet022 | ambientCG (Lennart Demes) | https://ambientcg.com/a/LeafSet022 | indoor potted plants (ficus-like oval leaves) | 3 x 2 |

Changes: in the colour map, pixels where the original opacity is 16/255 or less (fully transparent) were refilled with
colour bled from the nearest leaves (push-pull padding). This stops dark or white fringes on mipmapped alpha-tested
cards. The originals had black (004, 010), white or grey (022) or flat-green (002, 024) backgrounds, and 004 also had
white guide lines. Leaf pixels are unchanged. Other maps were only re-encoded.

## Bark (assets/textures/<slug>/)

| Slug | Author | Source | Intended use | Files |
|---|---|---|---|---|
| Bark001 | ambientCG (Lennart Demes) | https://ambientcg.com/a/Bark001 | lime/maple trunks (grey, deeply furrowed) | diff 512x1024 (native 1K, not square), nor_gl 512x1024, rough 512x1024 |
| Bark009 | ambientCG (Lennart Demes) | https://ambientcg.com/a/Bark009 | plane tree trunks (smooth, mottled camouflage) | diff 1024, nor_gl 1024, rough 512 |

Encoded as diff q82, nor_gl q82, rough q80.

## 3D plant models (assets/models/props/<slug>/<slug>_1k.gltf + .bin + textures/)

| Name | Author(s) | Source | Use | Size on disk |
|---|---|---|---|---|
| Grass Bermuda 01 | Rico Cilliers | https://polyhaven.com/a/grass_bermuda_01 | lawn grass clumps (21 variants, 941 tris in total, cards) | 0.27 MB |
| Shrub 04 | Rico Cilliers | https://polyhaven.com/a/shrub_04 | small bush, lawn edges and planters (27k tris) | 0.95 MB |
| Fern 02 | Rob Tuytel (scanning), Rico Cilliers (modeling) | https://polyhaven.com/a/fern_02 | fern for planters (4 variants, 6k tris) | 0.38 MB |
| Calathea Orbifolia 01 | Rob Tuytel (scanning), Rico Cilliers (modeling) | https://polyhaven.com/a/calathea_orbifolia_01 | indoor plant, no pot (5 variants, 17k tris) | 0.64 MB |
| Pachira Aquatica 01 | Rob Tuytel (scanning), Rico Cilliers (modeling) | https://polyhaven.com/a/pachira_aquatica_01 | indoor money tree, no pot (4 variants up to about 1.9 m, 77k tris) | 2.4 MB |

Changes (no geometry changes):
- Poly Haven's 1k glTF uses JPEG colour maps, which carry no alpha, even where the material is `alphaMode: MASK`.
  The official Alpha map of each model was therefore added as `textures/<slug>_alpha_1k.png` (pachira:
  `pachira_aquatica_01_leaves_alpha_1k.png`), converted from 16-bit to 8-bit grey. The glTF does not reference it:
  the loader code must assign it as `material.alphaMap` (and `alphaTest = 0.5`). Without it the leaf and grass cards
  render as opaque rectangles.
- In `grass_bermuda_01_1k.gltf` and in the `pachira_aquatica_01_leaves` material, `alphaMode` was changed to `MASK`
  with `alphaCutoff: 0.5`. The originals had no alphaMode, which means OPAQUE.
- `nor_gl` and `arm` maps were downscaled to 512 px (JPEG q85). `pachira_aquatica_01_bark_diff` was also downscaled to
  512 px. Colour maps were re-encoded at 1024 px, q85. File names still say `_1k`.

## People (research only, nothing added to the project)

No asset was found that is all of the following: photoreal or realistically proportioned, rigged and animated,
clearly CC0, and downloadable without login from an allowed host. See the round 3 report for details.
