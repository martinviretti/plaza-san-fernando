# Plaza San Fernando 3D — guía para agentes

Recreación en tiempo real de la Plaza Mitre (San Fernando, Buenos Aires) con Three.js 0.160 por CDN, sin paso de build. Objetivo: fidelidad total con la realidad (Street View + OpenStreetMap) y, después, un juego con roles. Arquitectura completa en `docs/ARCHITECTURE.md`.

Idioma de todo (código, comentarios, commits, docs): español rioplatense. Términos técnicos consolidados en inglés.

## Correr y probar
- `node tools/serve.mjs` → http://localhost:8776/ (`/?test` = modo prueba: el bucle corre con setTimeout y expone `window.__plaza`).
- `node tools/qa/lint.mjs --all` · sintaxis y JSON (<1 s).
- `node tools/qa/smoke.mjs` · carga completa sin errores (~1 min). Si corren varios agentes a la vez, cada uno usa su puerto: `QA_PORT=8792 node tools/qa/smoke.mjs`.
- `node tools/qa/shots.mjs [regex]` · render de puntos de control + rendimiento + `qa/out/report.html` (foto real al lado del render).
- `window.__plaza`: `flyTo(pos, tgt, dur)`, `simStep(n)`, `setTOD(k, instant)`, `applyQuality(q)`, `game` (rol jugable: `start('cuidacoches')`, `state`), `CARS`, `PEDS`, `SIGNS()`, `renderer`, `scene`, `composer`.
- Requisito: `npm install` (solo instala playwright-core; usa el Chrome del sistema).

## Mapa del código (partido por cuadra y sistema — decisión D003)
`src/main.js` es solo el cargador: trae `src/parts.json`, concatena las partes en ese orden y las ejecuta como un único módulo (`plaza.js` en la consola; `node tools/where.mjs <línea>` dice archivo y línea reales). Todas las partes comparten el mismo ámbito: no hay `import`/`export` entre ellas, y no se puede usar `import.meta` (usar `new URL('data/...', document.baseURI)`). Dueños de cada archivo: `docs/OWNERS.md`.

| Carpeta | Partes |
|---|---|
| `src/core/` | imports, util, datos, renderer, texturas, carteles, materiales, geometria, cielo, camara, minimapa, sonido, bucle |
| `src/world/` | calles, plaza, vegetacion, vecinos |
| `src/buildings/` | iglesia, municipalidad, generico, 3defebrero, ayudantes, madero, sarmiento, constitucion, esquinas, ciudad |
| `src/people/` | humanos, red-peatonal, peatones, efectos, personajes |
| `src/traffic/` | vehiculos |
| `src/game/` | cuidacoches (roles; fichas en `data/roles/`) |

Funciones clave por bloque:

| Bloque | Funciones clave |
|---|---|
| Datos | `OSM` (de `data/osm.json`), `OSMB` (edificios con bbox), constantes `RC` 48,96 · `BLD` 40,76 · `PITCH` 97,92 · `LOOP` 37,5 |
| Geometría estática | `push/pop` (marcos), `box`, `cyl`, `plane`, `shapeAt`, `arch`, `lancet`, `addGeo` → baldes por material → `flush(root)` |
| Ventanas | `addWindow(x,y,z,w,h,kind,seed)` con interior simulado; kind 0 local, 1 vivienda, 2 oficina/banco |
| Fachadas | `build3deFebrero`, `buildMadero`, `buildSarmiento`, `buildConstitucion`, `buildCorners`/`cornerBuilding`; helpers `fwin`, `shopF`, `ironBal`, `balus`, `stripes`, `umbrella`, `whiteCorner` |
| Carteles | POI de OSM → `placeSigns` sobre las fachadas registradas con `regF(x0,x1,shop)`; carteles propios con `xsign(text,bg,fg,x,y,w,h,z)`; estilos de marca en `BRAND` |
| Plaza | `buildPlaza`, `stoneBench`, `farola`, `buildMonument`, `buildStatue`, árboles `tPlatano` (plaza), `tPlat` (veredas), `tPalm`; rejas `lowFence` |
| Vehículos | `CAR_DIMS`, `CAR_PROF` (silueta lateral), `carGeo`, `makeCar`, clase `Car` (IDM + intersecciones + estacionamiento) |
| Personas | GLTF Michelle/readyplayer + clips de Xbot con retargeting propio (`loadHumans`, `makeHuman`, `aim`); el Mudo y el Hormiga son corrutinas (`function*`) |

## Marco de coordenadas
- Origen en el centro de la plaza, grilla girada 42,64°. **Madero +x, Sarmiento −x, 3 de Febrero +z, Constitución −z.**
- Eje de calle a ±48,96 m; línea de fachada de las cuadras de enfrente a ±57,16 m (`PITCH − BLD`).
- Para modelar una vereda: `push(x, .15, z, ry)` deja la fachada en z=0 mirando a +z y el edificio hacia −z; x local corre a lo largo de la vereda.
  - Madero: `push(PITCH − BLD, .15, −BLD, −π/2)` → x local = z mundo + 40,76
  - Sarmiento: `push(−(PITCH − BLD), .15, BLD, π/2)` → x local = 40,76 − z mundo
  - Constitución: `push(−BLD, .15, −(PITCH − BLD), 0)` → x local = x mundo + 40,76
  - 3 de Febrero: `push(BLD, .15, PITCH − BLD, π)` → x local = 40,76 − x mundo
- `tools/geo.mjs` convierte local ↔ lat/lon ↔ píxel del mapa de Google.

## Reglas
1. **Fidelidad con evidencia.** Nada se inventa si hay foto: se mide. Lo que se supone por falta de evidencia se declara en el commit y en `qa/gaps.json`.
2. **Datos antes que código.** Contenido nuevo (edificios, roles, mobiliario) va a `data/` cuando el motor lo soporta.
3. **Rendimiento.** Presupuesto en `qa/perf-budget.json`. Estático = baldes fusionados; repetido = instancias; nada de un mesh por objeto.
4. **Imágenes de Google**: solo en `refs/streetview/` (ignorado por git). Nunca se publican ni se usan como textura.
5. **Un gap por commit**, mensaje `G0xx: descripción`. `git push` solo con permiso explícito de Martín.
6. **Aprendizajes**: si algo te hizo perder tiempo y lo resolviste, una línea en `LEARNINGS.md`.

## Agentes y flujo
`/mejorar-plaza` orquesta: gap → `capturador-sv` (si falta evidencia) → `modelador` / `director-arte` / `disenador-juego` → `critico-visual` + `guardian-rendimiento` en paralelo → commit o revertir. Detalle en `.claude/agents/` y `.claude/skills/mejorar-plaza/SKILL.md`.
