# Aprendizajes

Lo que costó descubrir. **Todo agente lo lee antes de empezar** y suma una línea cuando resuelve algo que le hizo perder tiempo. Formato: fecha · tema · qué pasó · qué hacer.

## Street View
- 2026-11-21 · URL directa · Abrir un panorama por URL (`!3m...`) sale en negro. · Abrir el mapa a zoom 19 y arrastrar el muñequito (`tools/streetview/capture.mjs`).
- 2026-11-21 · agent-browser · Se colgaba y dejaba el mouse "apretado" entre comandos. · Usar playwright-core con `channel: 'chrome'` (sin descargar navegadores).
- 2026-11-22 · muñequito · El botón aparece recién al mover el mouse sobre el mapa. · Mover el mouse antes de buscar `button[aria-label*="Street View"]`.
- 2026-11-22 · capturas borrosas · Los panoramas de 2017 (adentro de la plaza) tardan en cargar en alta. · Esperar 14 s antes del screenshot.
- 2026-11-22 · posición · La cámara "salta" al panorama más cercano, que puede estar a varios metros del punto pedido. · Usar la posición real que queda en `refs/streetview/index.json` (campo `camera`), no el objetivo.
- 2026-11-22 · cobertura · Sobre Sarmiento y Constitución casi solo hay panoramas de feb 2017 desde el sendero de la plaza. · Desconfiar de comercios que pudieron cambiar (HSBC pasó a Galicia Más).

## Escena
- 2026-11-20 · retargeting · `Skeleton.pose()` rompe huesos cuyo padre no es Bone. · Guardar y restaurar la pose de reposo a mano.
- 2026-11-22 · pestaña oculta · Con el panel de vista previa oculto, Chrome frena los timers y la carga parece colgada en "Parroquia Aránzazu". · No es un bug: usar `tools/qa/*` (lanzan Chrome sin throttling) o mostrar el panel.
- 2026-11-22 · carteles · Los carteles de OSM se ubican por cercanía; si un POI cae fuera de su fachada, le roba el lugar al vecino (pasó con Gervasio Ipuche y la Farmacia Traynor). · Ajustar los límites de `regF` para que cada POI quede dentro de su fachada.
- 2026-11-22 · z-fighting · Un cartel a la misma profundidad que la faja negra no se ve. · Poner el cartel al menos 0,04 m por delante.
- 2026-11-22 · mergeGeometries · Falla si las geometrías no tienen los mismos atributos (ShapeGeometry trae uv, un BufferGeometry a mano no). · Borrar atributos sobrantes antes de unir.

- 2026-11-22 · corteza clara · `M.bark` tiene textura oscura (~120/255) y el color de vértice solo la multiplica: un tronco claro (plátano) salía gris oscuro. · Para cortezas claras usar un material propio con textura clara (`platBarkMat`) y tint cerca de blanco.
- 2026-11-22 · GTAOPass (three 0.160) · Por defecto re-renderiza toda la escena con MeshNormalMaterial: duplica draw calls y las hojas con alphaTest salen como cuadrados negros. · Darle DepthTexture al render target del composer y pasarlo con `gtao.setGBuffer(depth)` (normales reconstruidas). Ojo: llamarlo después del constructor, pasarlo en `parameters` rompe (`normalRenderTarget` undefined).
- 2026-11-22 · luz de día · Con cielo en el environment (PMREM) + HemisphereLight el cielo se cuenta dos veces y las sombras quedan lavadas. · Bajar el hemi y escalar el env (`uOut` del cielo al generar el PMREM).

## Herramientas
- 2026-11-22 · QA timeout · Con la red lenta el CDN (jsdelivr) tardaba ~60 s por pedido y `page.goto` cortaba a los 30 s (Chrome arranca con perfil limpio, sin caché). · `tools/qa/browser.mjs` ahora cachea en disco todo pedido externo (`%TEMP%/plaza-qa-cdn`, compartida entre worktrees); si algo externo cambia, borrar esa carpeta.
- 2026-11-22 · draw calls en QA · Con EffectComposer `renderer.info` se resetea en cada pasada y `shots` informaba `calls: 1`. · `viewAndMeasure` ahora cuenta un cuadro completo con `info.autoReset = false`.
- 2026-11-22 · `cat tasks/*.output` · Leer la carpeta de salidas de tareas desde una tarea que escribe ahí mismo crea un bucle infinito. · Nunca hacer glob sobre la carpeta de salidas propia.
- 2026-11-23 · probar un rol · `openScene` siempre abre `/?test`, así que `?rol=` no llega. · Arrancar el rol con `window.__plaza.game.start('cuidacoches', { intro: false })` y jugarlo con `simularSena()` / `accion()` + `simStep`.
- 2026-11-23 · sombras de copa · Con una sola cámara de sombra fija de ±130 m (12,7 cm/texel) PCFSoft borroneaba las manchas de las hojas y parecía que no proyectaban. · Hacer que la cámara de sombra siga a la vista (`sun.shadow.updateMatrices` en cielo.js) y ajustar el centro a la grilla de texels; el alcance según la altura de la cámara.
- 2026-11-23 · letras recortadas en el atlas de carteles · Con alphaTest, el filtrado lineal trae el borde opaco de la fila vecina y aparece un rectángulo fino alrededor de las letras. · Achicar 3 px los UV de las filas recortadas (signUV) y no poner placa de fondo.
- 2026-11-23 · bloom · Halos cuadrados alrededor de farolas: los mips grandes del UnrealBloomPass usan una gaussiana truncada. · Radio de bloom bajo (~.12) y umbral alto para que solo florezcan las lámparas.
- 2026-11-23 · pasto/hojas DoubleSide · Con `side: DoubleSide` three da vuelta la normal en la cara de atrás: con normales hacia arriba, la mitad de las hojas de pasto salía negra ("púas oscuras"). · En `onBeforeCompile` reemplazar `normal_fragment_begin` con `faceDirection = 1.0` (como ya hace el follaje).
- 2026-11-23 · bash en worktree aislado · El guardián rechaza comandos con heredoc, `node -e` largo o `&&` que mezclan git y escritura ("too complex to verify"). · Scripts en el scratchpad + comandos simples por separado; editar con Edit.
- 2026-11-24 · alpha-to-coverage (three 0.160) · Con `alphaToCoverage` el borde de las hojas seguía serruchado: el material opaco define OPAQUE y fuerza alfa 1 en la salida. · Reemplazar `opaque_fragment` para escribir el alfa y afilarlo con fwidth; prenderlo solo si el render target tiene MSAA (Media no tiene).
- 2026-11-24 · autos instanciados · Con InstancedMesh por tipo los autos dejan de costar ~10 draw calls cada uno, pero hay que copiar las matrices en el momento justo y three no recorta instancias. · Copiarlas en `scene.onBeforeRender` (ya corrió updateMatrixWorld y todavía no la lista ni la sombra) y descartar ahí los que quedan fuera del frustum; ojo con grillas cuyo centro coincide con el punto de referencia (división por cero → NaN en posiciones).
- 2026-11-24 · GTAO serruchado · Una franja vertical oscura y ruidosa entre dos columnas (una detrás de otra) parecía una mancha de humedad; era el GTAO con `thickness: 2` (solo Alta/Ultra). · Antes de tocar el shader de suciedad, comparar Media contra Alta; bajar `thickness` del GTAOPass (.5).
- 2026-11-25 · capturar un vehículo en QA · En ?test el bucle sigue corriendo en tiempo real mientras viewAndMeasure mide (90 cuadros + simStep): el colectivo ubicado con go(s) ya se había ido 30 m cuando se sacaba la foto. · Ubicarlo y congelarlo con `b.go(s); b.mode = 'parked'` (window.__autos.bus) antes de medir.
- 2026-11-25 · rendimiento en Media · `shots.mjs` mide con la calidad con la que arranca la escena (Alta), no en Media como el presupuesto. · Antes de medir llamar `window.__plaza.applyQuality('media', true)` (por ejemplo con un script propio que use `openScene` + `viewAndMeasure`).
- 2026-11-25 · medir ms con otras QA corriendo · Con 2 pruebas de Chrome de otros agentes en paralelo el mismo punto daba 17 o 65 ms en Media entre corridas (y al principio ya 40+ ms sin cambios). · Comparar antes/después en la misma tanda y mirar draw calls y triángulos; los ms solo valen con la máquina libre (`%TEMP%/plaza-qa-slots` vacío).
- 2026-11-25 · medir A/B de rendimiento · El rAF de 90 cuadros variaba 3× entre corridas idénticas (la misma vista de Alta daba 27 u 85 ms) y no servía para comparar variantes. · Medir con cuadro sincronizado: N × (`composer.render()` + `gl.readPixels` de 1 px), mediana; y para ver qué hace el GTAO, `composer.passes[1].output = 4` (crudo) o `5` (filtrado).
- 2026-11-25 · QA con la máquina cargada por afuera · Teams/Edge con la CPU al 73-100 % hicieron que la carga pasara de 150 s y abortara aunque los candados de `plaza-qa-slots` estuvieran libres. · Mirar `LoadPercentage` de la CPU antes de medir.
