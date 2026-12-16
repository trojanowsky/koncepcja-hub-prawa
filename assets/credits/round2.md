# Credits — asset round 2 (campus, library, moot court, building materials)

All assets below are released under **CC0 1.0 Universal (Public Domain Dedication)** —
https://creativecommons.org/publicdomain/zero/1.0/ . Attribution is not required; it is given as a courtesy.
Authors are taken from `https://api.polyhaven.com/info/<slug>` ("authors") and the ambientCG asset page.

Downloaded 2026-12-16 from dl.polyhaven.org (Poly Haven) and ambientcg.com (ambientCG; the `get?file=` link
redirects to ambientCG's own download host acg-download.struffelproductions.com). MD5 of every Poly Haven file
was checked against the API before processing.

Modifications (re-encoding only, no geometry changes):
- Some model textures were re-encoded as JPEG q85 (only where that saved >15 %); file names unchanged.
- `modular_street_seating`: all textures downscaled to 512 px (file names still say `_1k`).
- `gothic_statue`: `nor_gl` and `arm` downscaled to 512 px, `diff` kept at 1024 px (file names still say `_1k`).
- Textures (`assets/textures/<slug>/`): diff 1024 px JPEG q82, nor_gl 1024 px q85 (512 px for Grass001,
  asphalt_02, stadium_limestone_gravel_floor, grey_roof_01), rough 512 px q80. Renamed to `<slug>_diff/_nor_gl/_rough.jpg`.

## 3D models (assets/models/props/<slug>/<slug>_1k.gltf + .bin + textures/)

| Name | Author(s) | Source | Files |
|---|---|---|---|
| Street Lamp 01 | Josh Dean | https://polyhaven.com/a/street_lamp_01 | models/props/street_lamp_01/ |
| Street Lamp 02 | Josh Dean | https://polyhaven.com/a/street_lamp_02 | models/props/street_lamp_02/ |
| Modular Street Seating | Stuart Attenborrow | https://polyhaven.com/a/modular_street_seating | models/props/modular_street_seating/ |
| Gothic Statue | Benny Weimer | https://polyhaven.com/a/gothic_statue | models/props/gothic_statue/ |
| Grass Medium 02 | Rico Cilliers | https://polyhaven.com/a/grass_medium_02 | models/props/grass_medium_02/ |
| Book Encyclopedia Set 01 | John Malcolm | https://polyhaven.com/a/book_encyclopedia_set_01 | models/props/book_encyclopedia_set_01/ |
| Green Chair 01 | Kirill Sannikov | https://polyhaven.com/a/GreenChair_01 | models/props/GreenChair_01/ |
| Arm Chair 01 | Kirill Sannikov | https://polyhaven.com/a/ArmChair_01 | models/props/ArmChair_01/ |
| Wooden Chair 01 | Jake Mobley | https://polyhaven.com/a/WoodenChair_01 | models/props/WoodenChair_01/ |
| Gothic Cabinet 01 | Kirill Sannikov | https://polyhaven.com/a/GothicCabinet_01 | models/props/GothicCabinet_01/ |
| Classic Console 01 | Kirill Sannikov | https://polyhaven.com/a/ClassicConsole_01 | models/props/ClassicConsole_01/ |
| Vintage Wooden Drawer 01 | James Ray Cock | https://polyhaven.com/a/vintage_wooden_drawer_01 | models/props/vintage_wooden_drawer_01/ |
| Fancy Picture Frame 01 | Rob Tuytel (scan & painting), Rico Cilliers (modeling) | https://polyhaven.com/a/fancy_picture_frame_01 | models/props/fancy_picture_frame_01/ |

## Textures (assets/textures/<slug>/<slug>_diff.jpg, _nor_gl.jpg, _rough.jpg)

| Name | Author(s) | Source | Real-world tile size | Files |
|---|---|---|---|---|
| Grass 001 | ambientCG (Lennart Demes) | https://ambientcg.com/a/Grass001 | 1.4 m | textures/Grass001/ (from Color, NormalGL, Roughness) |
| Asphalt 02 | Rob Tuytel | https://polyhaven.com/a/asphalt_02 | 3 m | textures/asphalt_02/ |
| Granite Tile 03 | Charlotte Baglioni | https://polyhaven.com/a/granite_tile_03 | 1.8 m | textures/granite_tile_03/ |
| Stadium Limestone Gravel Floor | Dimitrios Savva | https://polyhaven.com/a/stadium_limestone_gravel_floor | 2 m | textures/stadium_limestone_gravel_floor/ |
| White Sandstone Blocks 02 | Rob Tuytel | https://polyhaven.com/a/white_sandstone_blocks_02 | 2 m | textures/white_sandstone_blocks_02/ |
| Plastered Wall | Amal Kumar | https://polyhaven.com/a/plastered_wall | 2 m | textures/plastered_wall/ |
| Grey Roof 01 | Rob Tuytel | https://polyhaven.com/a/grey_roof_01 | 8 m | textures/grey_roof_01/ |
| Dark Paneled Wood | Dimitrios Savva | https://polyhaven.com/a/dark_paneled_wood | 1.4 m | textures/dark_paneled_wood/ |
| Painted Plaster Wall | Amal Kumar | https://polyhaven.com/a/painted_plaster_wall | 2 m | textures/painted_plaster_wall/ |
| Leather Red 03 | Rob Tuytel | https://polyhaven.com/a/leather_red_03 | 0.3 m | textures/leather_red_03/ (diff = colour variant "coll1", dark oxblood) |

## HDRI (assets/hdri/)

| Name | Author(s) | Source | Files |
|---|---|---|---|
| Church Meeting Room | Dario Barresi | https://polyhaven.com/a/church_meeting_room | hdri/church_meeting_room_1k.hdr (1024×512 RGBE) |
