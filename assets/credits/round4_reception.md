# Credits — round 4 (reception, js/rooms/reception.js)

No new files were downloaded in this round. The reception reuses assets that are already in the project
(credited in assets/CREDITS.md and assets/credits/round2.md / round3_*.md):

- Models (Poly Haven, CC0 1.0): Sofa_01, modern_arm_chair_01, modern_coffee_table_01, pachira_aquatica_01 and
  calathea_orbifolia_01 (via addPlantIn).
- Textures (Poly Haven / ambientCG, CC0 1.0): smoked_walnut_veneer, Marble012, white_stucco, Carpet012 (normal map only).

Loaded at runtime from the three.js package on the jsDelivr CDN (the same CDN that already serves three.js for this site):

- Font "Optimer Bold" (`three@0.170.0/examples/fonts/optimer_bold.typeface.json`) for the 3D brass letters.
  Based on MgOpen Cosmetica, © 2004 MAGENTA Ltd., MgOpen font license (free to use, modify and redistribute;
  see https://cdn.jsdelivr.net/npm/three@0.170.0/examples/fonts/LICENSE). If it fails to load, the letters
  fall back to a canvas texture.
