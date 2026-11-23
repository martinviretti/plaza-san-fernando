# Diseño de juego

Lo desarrolla el agente `disenador-juego` (gaps G011 y G023–G027, decisión D007). Lo que espera el visto bueno de Martín está marcado **Pendiente de Martín** (y anotado en `docs/PREGUNTAS.md`).

## Concepto
Un día en la Plaza Mitre. Elegís un rol y jugás su rutina dentro de un barrio que funciona solo: tránsito, vecinos, comercios que abren y cierran, la misa, la municipalidad.

## Estado (2026-11-23)
| Pieza | Estado |
|---|---|
| Ficha de rol en datos (`data/roles/cuidacoches.json`) | hecho |
| Primer rol jugable: **cuidacoches**, loop de 3 minutos | hecho (G011), rehecho según D007 |
| Personaje propio + el Mudo como NPC con interacción | hecho (D007.1) |
| Propinas en pesos y dificultad que depende de cómo jugás, validada con bot | hecho (D007.2, D007.3, G027) |
| HUD en `index.html` | hecho (D007.4, G025) |
| Motor de roles genérico en `src/game/` | parcial: todo vive en `src/game/cuidacoches.js` (parte del bloque concatenado, D003); separar `roles.js` (motor) de `cuidacoches.js` (rol) cuando haya un segundo rol |
| Otros roles (Hormiga, kiosquero, conductor, vecino) | para después |

## Roles candidatos
| Rol | Loop básico | Recursos | Conflicto |
|---|---|---|---|
| **Cuidacoches** (el oficio del Mudo) — *jugable* | detectar autos que buscan lugar → guiarlos con señas → cortar a tiempo → cobrar propina; ayudar a salir | propinas en pesos, reputación con los vecinos | conductores que pasan de largo, vecinos que se van sin ayuda, el Mudo que trabaja el tramo de al lado; después: inspectores |
| Persona en situación de calle (inspirado en el Hormiga) | pedir monedas, conseguir comida, refugiarse del clima | monedas, energía, abrigo | rechazo, clima, cansancio |
| Kiosquero | abrir el puesto de diarios, vender, reponer | caja, stock | competencia, robo, lluvia |
| Conductor | llegar a un destino y estacionar sin infracciones | tiempo, multas | tránsito, cuidacoches, peatones |
| Vecino / turista | misiones de exploración ("tomá un café en Havanna", "encontrá la parroquia") | tiempo | — |

## Rol 1: cuidacoches

**Respeto.** Está inspirado en el oficio del Mudo, el cuidacoches real de Constitución frente a la parroquia. Desde D007 **el jugador no es el Mudo**: es un cuidacoches nuevo, con su cuerpo, su ropa (chaleco lima, franela amarilla) y su etiqueta **VOS**. El Mudo sigue siendo él, con su rutina de siempre, su trapo rojo y sus señas (globos entre paréntesis, sin texto burlón). La relación entre los dos es de compañeros de cuadra: el nuevo se presenta, el Mudo le hace un lugar. Nada de chistes sobre él ni sobre la gente que cuida autos.

**Dónde.** La cuadra de Constitución entre Madero y Sarmiento (los 10 lugares de `SPOTS`), partida en dos tramos (ficha: `tramo` y `mudo.tramo`):
- **Tu tramo**: de la parroquia hacia Sarmiento (x de −40 a −3, 5 lugares).
- **El tramo del Mudo**: de la parroquia hacia Madero (x de 1 a 38, 5 lugares). Durante el rol el Mudo solo trabaja ahí (`mudoEsSuyo` en `src/people/personajes.js`).
- Podés caminar por toda la cuadra (`zona`), entre la vereda de la plaza y el centro de la calle.

### El Mudo (NPC) y la interacción con él
Los autos que buscan lugar entran por Madero (sentido real de Constitución) y **pasan primero por el tramo del Mudo**.
- **Antes de conocerse**, el Mudo trabaja su cuadra como siempre: de cada dos autos que buscan lugar, se queda con uno si tiene un lugar libre y no está ocupado ("El Mudo le hizo señas primero: ese auto va a su tramo"). No es una trampa: es su cuadra.
- **Saludarlo** (acercate a menos de 3,5 m, acción *Saludar al Mudo y presentarte*): vos le decís "¡Buenas, Mudo! Soy el nuevo, el de la otra punta." y él te contesta con señas — te da la mano, sonríe y señala tu tramo ("esa punta es tuya, dale"). Si está acomodando un auto, te saluda con la cabeza sin largar lo suyo. Efecto: **+3 reputación** (los vecinos ven que se llevan bien).
- **Después del saludo** el Mudo deja de competir: te deja pasar todos los autos y **uno de cada dos te lo manda él** (lo señala hacia tu tramo, cartel **TE LO MANDA EL MUDO**). Ese conductor llega recomendado ("Me mandó el Mudo"), paga seguro y deja un 20 % más.
- Saludarlo de nuevo es solo un gesto (cada 20 s como mucho): no da puntos, así no se usa al Mudo para "farmear".
- La decisión del jugador: ir a presentarse cuesta unos segundos al principio del turno (y quizás un auto), pero duplica los autos que te llegan.

### Loop (~3 minutos)
1. **Llega un auto buscando lugar.** Cada 12 s (si en tu tramo hay más lugares libres que autos buscando) entra por Constitución un auto con el cartel **BUSCA LUGAR**.
2. **Señas.** Te parás al lado de un lugar libre de tu tramo (a menos de 9 m) y apretás la acción: el auto acepta (cartel **TE SIGUE**) y vos te corrés a la **cabecera** del lugar (adelante, fuera del recorrido del auto, G023). **Anticipación**: cuanto antes lo leés (más metros le faltan al auto cuando le hacés señas), mejor estaciona y más deja (×0,85 a 15 m, ×1,15 a 40 m o más). Si no hay nadie haciendo señas, sigue de largo (cuenta como "se te pasó" solo si tenías lugar libre).
3. **Cortá.** Durante la maniobra (4,4 s) aparece una barra con una franja verde (último 30 %). Si apretás la acción ahí: **perfecto** (+4 reputación, propina ×1,5). Si cortás antes: **temprano** (−3, ×0,6, y solo te paga si tu reputación es 60 o más). Si no cortás: **normal** (+1, ×1). Si estás lejos del lugar (>10 m): **sin guía** (−2, no paga). Si te metés en la huella del auto, el auto frena hasta que salgas.
4. **Cobrar.** El conductor baja y, si estás cerca, se te acerca y paga. Ya no es una moneda al aire: si el trabajo estuvo bien, paga (salvo un "no tengo cambio" de vez en cuando, 5 %).
5. **Ayudar a salir.** Cada 25 s (si en tu tramo quedan menos de 3 lugares libres) vuelve un vecino a su auto: siempre el que está estacionado hace más tiempo, y el dueño aparece por la vereda a 7 m (cartel **SE VA**). Si llegás y apretás la acción antes de 22 s, le frenás el tránsito, sale tranquilo, +3 reputación y propina; **rapidez**: ×1,25 si lo ayudás en 3 s o menos, ×0,75 si lo hacés esperar 15 s o más. Si no llegás: sale solo y −6 reputación (lo que más duele).
6. **Mientras tanto.** Con un auto estacionado de tu tramo al lado, la acción es **limpiar el parabrisas** (3 s quieto, +1 reputación, una vez por auto).

La tensión del loop: quedarse cerca de los lugares libres para leer los autos con tiempo, cruzar a ayudar a salir rápido, y encontrar el momento para presentarte al Mudo.

### Recursos
- **Propinas, en pesos argentinos** (ficha: `propina`, `recursos.propinas.moneda`; la interfaz dice "Propinas ($)" y la tarjeta de fin "Propinas (en pesos)"). Monto = base $500 × calidad del corte × anticipación (o rapidez en las salidas) × reputación, con ±10 % de variación, redondeado a $50. **Pendiente de Martín**: la base es de 2026; si se desactualiza, se cambia un solo número.
- **Reputación** (0–100, arranca en 50): sube con trabajo bien hecho, baja si dejás solos a los vecinos. Multiplica todas las propinas (×0,6 con 0, ×1,0 con 50, ×1,4 con 100) y decide si te perdonan un corte temprano.

### Éxito y fracaso
- **Éxito**: al terminar los 3 minutos, la meta de propinas **y** reputación ≥ 50. Estrellas por propinas (ficha `estrellas`).
- **Fracaso**: reputación en 0 → "Los vecinos se quejaron en la Municipalidad: hoy la cuadra no es tuya" (el turno termina antes).

### Dificultad: menos azar (D007.3), validada con bot
Qué se sacó del azar: la probabilidad de cobro (antes 45–95 % según reputación, ahora paga si el trabajo estuvo bien), la variación del monto (±40 % → ±10 %), el ritmo (llegadas 10–17 s → 12 s; salidas 24–40 s → 25 s), qué auto se va (antes uno al azar de los 4 más cercanos, ahora el que está hace más tiempo), de dónde sale el dueño, y cómo arranca el tramo (siempre 3 ocupados y los 2 que los autos encuentran primero, libres). Qué se agregó que depende del jugador: anticipación al hacer señas, rapidez en las salidas, peso de la reputación en el monto, y la decisión de presentarse al Mudo.

Validación con `tools/qa/rol-bot.mjs` (turnos completos de 180 s; el bot solo camina con las flechas, mira el contexto y aprieta la acción):
- **bueno**: corta en la franja (k ≥ 0,8), hace señas apenas puede, se presenta al Mudo al principio, ayuda a salir, limpia parabrisas.
- **flojo**: corta cuando le sale (30 % no corta, el resto en un punto al azar entre 0,3 y 0,9 de la maniobra), reacciona tarde a los autos y camina en vez de correr, solo ayuda a salir si le queda a menos de 10 m, no se presenta al Mudo, no limpia.

| 6 turnos por perfil | bueno: propinas | bueno: estrellas | flojo: propinas | flojo: estrellas |
|---|---|---|---|---|
| Antes (azar de cobro, escala $3.000/$4.500/$6.000) | $4.292 ± 935 (3.350–5.950) | 1,33 ± 0,47 | $1.825 ± 764 | 0 |
| Ahora (escala $4.000/$6.500/$8.500) | $7.442 ± 2.945 (1.000–9.550) | 2,5 ± 1,1 | $2.108 ± 1.123 (400–3.500) | 0 |

- Jugar bien gana claramente: la brecha bueno/flojo pasó de 2,4× a 3,5×, el bueno saca ★★★ en 5 de 6 turnos (entre $7.750 y $9.550) y el flojo nunca llega a la meta.
- En 5 de 6 turnos la dispersión del bueno bajó (desvío ≈ $670 sin el turno raro, contra $935 antes con montos mucho menores). **Abierto**: en 1 turno del bueno y 1 del flojo el bot quedó trabado (1 auto, 0 salidas en todo el turno); falta ver si es el bot (destino dentro de un auto, `bloq` de G023) o el juego (auto guiado que no llega y deja al bot esperando 45 s). Ver nota de G027 en `qa/gaps.json`.
- Datos crudos: `qa/out/rol-bot-antes.json` y `qa/out/rol-bot-despues.json` (no versionados).

### Controles
| | Teclado y mouse | Táctil |
|---|---|---|
| Moverse | WASD o flechas (relativo a la cámara), Shift corre | flechas en pantalla, abajo a la izquierda |
| Cámara | arrastrar para girar alrededor del personaje, rueda para zoom | arrastrar / pellizcar |
| Acción contextual | **E** o **Espacio** | botón redondo dorado, abajo a la derecha |
| Empezar / otra vuelta | Enter | botones de la tarjeta |
| Salir del rol | botón "Salir del rol" (abajo a la izquierda) | "Salir del rol" arriba a la derecha |

La acción es una sola y cambia según el contexto (prioridad: cortar → ayudar a salir → señas → saludar al Mudo → limpiar → mirar el tránsito). Siempre dice qué va a hacer, abajo al centro (en pantallas táctiles sin la tecla "E").

### Cómo se activa
- `?rol=cuidacoches` en la URL (muestra la tarjeta de instrucciones), o el botón **Jugar** de "Personajes del barrio" en el panel.
- Sin eso, la escena se comporta igual que antes: el juego no baja la ficha ni toca nada (`GAME.on` en false) y el Mudo usa toda la cuadra.
- Para pruebas: `window.__plaza.game` → `state`, `P` (el personaje), `start(rol, {intro})`, `play()`, `stop()`, `end()`, `accion()`, `contexto()`, `caminarA(x, z, corre)`, `ir(x, z)`, `simularSena()`, `saludarMudo()`, `forzarBuscador()`, `forzarSalida()`, `globos()`.
- QA: `node tools/qa/rol-bot.mjs --turnos 6` (dificultad) y `node tools/qa/rol-capturas.mjs` (capturas en escritorio y 390×780 en `qa/out/rol-*.png`).

### Cómo está hecho
- **Datos**: `data/roles/cuidacoches.json` tiene todo lo ajustable: personaje (aspecto, franela), zona y tramos, el Mudo (radio del saludo, reputación, recomendado), duración, ritmo, radios de cada acción, ventana de corte, cabecera, propinas (en pesos), deltas de reputación, objetivos, estrellas y todos los textos.
- **Código**: `src/game/cuidacoches.js`, una parte del bloque concatenado (D003; va después de `people/personajes.js` y antes de `core/camara.js` en `src/parts.json`). Reutiliza:
  - `Ped` + `makeHuman` (vía `newPerson`) para el personaje propio (`special: 'jugador'`, así los sistemas de vecinos lo ignoran);
  - el estacionamiento de la clase `Car` (`car.park = { spot, sStop }` → `beginPark`, y `beginPullOut` + `pullOutClear` para salir), igual que el Mudo;
  - corrutinas `function*` con `wait`, `walkTo`, `setG`, `say`, `coin` (`gLlegada`, `gSalida`, `gLimpiar`, `gMudoSaludo`), como `mudoArrival` / `mudoDeparture`. Cuando el Mudo está libre, su respuesta al saludo corre como una corrutina más de él (`MUDO.script`);
  - `mudoArrival` del Mudo cuando se queda con un auto de los que buscan lugar.
- **Interfaz**: marcado y estilos en `index.html` (`#gHud`, `.gtag`, `.bubble.jug`; D007.4); el JS solo llena textos desde la ficha y actualiza valores.
- **Enganches fuera de `src/game/`** (marcados `// JUEGO:`): `gameUpdate` en el bucle y en `simStep`, `__plaza.game` + `gameInit()` al final de `build()` (`core/bucle.js`); `pedSeguido()` para que la cámara siga al jugador y sin modo caminar ni corte del seguimiento con WASD durante el rol (`core/camara.js`); el punto amarillo del jugador en el minimapa (`core/minimapa.js`); `mudoEsSuyo()` y los tiempos de los globos del Mudo (`people/personajes.js`, que es de esta sesión).

### Para después
- Compartir el agua o el mate con el Mudo en un rato tranquilo; darle una mano en una salida difícil de su tramo.
- Inspector municipal y estacionamiento medido.
- Reloj del día: la misa y la salida de la Municipalidad traen tandas de autos.
- Guardado de reputación entre partidas; reputación por zona.
- Sonido (silbido, monedas) y animación de "revolear la franela" propia.
- Separar el motor genérico (`src/game/roles.js`) del rol (`src/game/cuidacoches.js`) cuando haya un segundo rol.

## Sistemas (todos los roles)
- **Roles como datos**: `data/roles/<rol>.json` con objetivos, acciones, recursos y diálogos.
- **Interacción**: acercarse + acción contextual (E / Espacio / botón).
- **Economía y reputación por zona**.
- **Reloj del día**: horarios reales de comercios (cuando haya datos) y misa.
- **NPC = jugador**: misma lógica de comportamiento; un rol puede ser NPC o jugable (el Mudo es el ejemplo: NPC con corrutinas, al lado del jugador).
