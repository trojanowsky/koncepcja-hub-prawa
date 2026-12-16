# Credits — asset round 3 (city surroundings: night backgrounds, neighbouring facades)

All assets below are released under **CC0 1.0 Universal (Public Domain Dedication)** —
https://creativecommons.org/publicdomain/zero/1.0/ . Attribution is not required; it is given as a courtesy.
Authors are taken from `https://api.polyhaven.com/info/<slug>` ("authors") and the ambientCG asset page.

Downloaded 2026-12-16 from dl.polyhaven.org (Poly Haven) and ambientcg.com (ambientCG; the `get?file=` link
redirects to ambientCG's own download host acg-download.struffelproductions.com). MD5 of every Poly Haven file
was checked against the API listing.

Modifications:
- Background panoramas (HDR and tonemapped JPG): unmodified originals, renamed only.
- ambientCG facades: Color -> `_diff.jpg` 1024 px JPEG q82; NormalGL -> `_nor_gl.jpg` 512 px q85;
  Roughness -> `_rough.jpg` 512 px q80; Emission (Facade018B only) -> `_emit.jpg` 1024 px q80.
- Poly Haven textures: diff 1024 px q82, nor_gl 1024 px q85, rough 512 px q80; renamed `<slug>_diff/_nor_gl/_rough.jpg`.

## Background panoramas (assets/hdri/)

| Name | Author | Source | Files |
|---|---|---|---|
| Hansaplatz (Hamburg, night) | Greg Zaal | https://polyhaven.com/a/hansaplatz | hdri/hansaplatz_1k.hdr, hdri/hansaplatz_8k_tonemapped.jpg (8192x4096, Poly Haven "Tonemapped JPG") |
| Rathaus (Hamburg, night) | Greg Zaal | https://polyhaven.com/a/rathaus | hdri/rathaus_1k.hdr, hdri/rathaus_8k_tonemapped.jpg (8192x4096, Poly Haven "Tonemapped JPG") |

## Textures (assets/textures/<slug>/)

| Name | Author(s) | Source | Real-world tile size | Files |
|---|---|---|---|---|
| Facade 018 A | ambientCG (Lennart Demes) | https://ambientcg.com/a/Facade018A | 13 m (metadata) | textures/Facade018A/ (diff, nor_gl, rough) |
| Facade 018 B | ambientCG (Lennart Demes) | https://ambientcg.com/a/Facade018B | 13 m (metadata) | textures/Facade018B/ (diff, emit, nor_gl, rough) |
| Facade 019 A | ambientCG (Lennart Demes) | https://ambientcg.com/a/Facade019A | 13 m (metadata) | textures/Facade019A/ (diff, nor_gl, rough) |
| Facade 020 A | ambientCG (Lennart Demes) | https://ambientcg.com/a/Facade020A | 13 m (metadata) | textures/Facade020A/ (diff, nor_gl, rough) |
| Red Plaster Weathered | Amal Kumar | https://polyhaven.com/a/red_plaster_weathered | 2 m | textures/red_plaster_weathered/ |
| Exterior Wall Cladding 03 | Charlotte Baglioni | https://polyhaven.com/a/exterior_wall_cladding_03 | 1.96 m | textures/exterior_wall_cladding_03/ |
