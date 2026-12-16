# Moduły pomieszczeń

Każdy plik `js/rooms/<nazwa>.js` eksportuje `build(ctx)` (może być `async`). world.js woła je po zbudowaniu całej sceny,
przed światłami wnętrza. Błąd w jednym module nie psuje reszty (jest łapany).

`ctx` zawiera (zobacz world.js, blok „moduły pomieszczeń”):
- THREE, scene, camera, renderer, inside (grupa wnętrza), outside (grupa zewnętrza), mobile (bool)
- M (wspólne materiały: facade, trim, roof, lit, dim, glassDark, mullion, door, gold, ground, plaza, wall, ceil, strip, glass, wood, woodDark, stone, navy, fabric, labFloor, nightWin, rug, screenOn, lamp, glow…)
- Parts (klasa do łączenia brył w jedną siatkę na materiał: box/cyl/sph/plane/add, build(group, {cast, receive})),
  worldUV(geometry, metryNaPowtórzenie) — materiał z `mat.userData.worldUV = x` dostaje UV w metrach przy Parts.build
- mergeGeometries, rng(seed) → funkcja losowa, RI (wspólny rng wnętrza)
- place(parent, slug, {x, y, z, ry, s, top, shadow, hide, center, raw, fix}) → Promise<Group>  (modele Poly Haven z assets/models/props)
- instances(parent, slug, [{x,y,z,ry,s}], {pick, shadow}) → InstancedMesh dla wielu kopii
- glowBulbs(obj) — świecące żarówki latarni, pbrTex(materiały, slug, {rx, ry, color, rough, normal, maps}) — tekstury z assets/textures/<slug>/<slug>_diff|nor_gl|rough.jpg
- TL (TextureLoader), TB (URL folderu assets/textures/), canvasTex(w, h, draw(g, w, h)), drawScales(g, cx, cy, size, color), blob(parent, x, z, r, y) — miękki cień kontaktowy
- sit(x, z, ry, look, y) — zapieczona siedząca osoba; stand(x, z, ry, look) → osoba z pozami (q.root, q.body, q.walk(ph), q.stand(), q.talk(t,k), q.type(t,k), q.present(t)); y ustawiaj przez q.root.position.y
- thing(geo, x, y, z, ry), seated (tablica), addChair(x, z, ry, slug, y), addPlantIn(kind, x, z, sc, y), tintGeo(geo, hex), PERSON_MAT (kolory wierzchołków), PLANT_MAT
- makePerson, bakePerson, randomLook(rng, extra), plantGeo, furnitureGeo, LAPTOP, CUP, walnut, leather, greenLeather, marble
- animate(q, i) — zamienia figurkę na animowaną postać CC0; crowdIn (spacerowicze), walk(w, dt), makePath(points)
- onTick(fn(t, dt, {inside, outside})) — animacje co klatkę (wywoływane gdy scena nie jest wstrzymana)

Układ: budynek frontem na +z; wnętrze: posadzka y=0, sufit parteru 7.4, piętro 7.45–14.6. Laptop: ry = ry osoby − π.
