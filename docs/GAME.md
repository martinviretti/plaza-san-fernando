# Diseño de juego

Lo desarrolla el agente `disenador-juego` (gap G011). Lo que espera el visto bueno de Martín está marcado **Pendiente de Martín** (y anotado en `docs/PREGUNTAS.md`).

## Concepto
Un día en la Plaza Mitre. Elegís un rol y jugás su rutina dentro de un barrio que funciona solo: tránsito, vecinos, comercios que abren y cierran, la misa, la municipalidad.

## Estado (2026-11-23)
| Pieza | Estado |
|---|---|
| Ficha de rol en datos (`data/roles/cuidacoches.json`) | hecho |
| Primer rol jugable: **cuidacoches**, loop de 3 minutos | hecho (G011) |
| Motor de roles genérico en `src/game/` | pendiente: hoy vive en un bloque de `src/main.js` (`// ==== JUEGO: roles y cuidacoches ====`) que se muda entero a `src/game/` cuando se parta el archivo (G009) |
| Otros roles (Hormiga, kiosquero, conductor, vecino) | para después |

## Roles candidatos
| Rol | Loop básico | Recursos | Conflicto |
|---|---|---|---|
| **Cuidacoches** (inspirado en el Mudo) — *jugable* | detectar autos que buscan lugar → guiarlos con señas → cortar a tiempo → cobrar propina; ayudar a salir | propinas, reputación con los vecinos | conductores que no pagan, vecinos que se van sin ayuda; después: otros cuidacoches, inspectores |
| Persona en situación de calle (inspirado en el Hormiga) | pedir monedas, conseguir comida, refugiarse del clima | monedas, energía, abrigo | rechazo, clima, cansancio |
| Kiosquero | abrir el puesto de diarios, vender, reponer | caja, stock | competencia, robo, lluvia |
| Conductor | llegar a un destino y estacionar sin infracciones | tiempo, multas | tránsito, cuidacoches, peatones |
| Vecino / turista | misiones de exploración ("tomá un café en Havanna", "encontrá la parroquia") | tiempo | — |

## Rol 1: cuidacoches

**Respeto.** Está inspirado en el Mudo, el cuidacoches real de Constitución frente a la parroquia. Se juega su oficio (leer el tránsito, acomodar autos, el trato con los vecinos), no su discapacidad: el personaje se comunica con señas igual que en la escena (globos entre paréntesis, sin texto burlón) y los conductores le hablan normal. Nada de chistes sobre él ni sobre la gente que cuida autos.

**Dónde.** La cuadra de Constitución entre Madero y Sarmiento (los 10 lugares de estacionamiento que ya existen en `SPOTS`). El jugador se mueve entre la vereda de la plaza y el centro de la calle (zona en la ficha).

**Quién.** El jugador maneja el cuerpo del Mudo (mismo modelo, trapo rojo, gestos). Mientras dura el rol, la rutina autónoma del Mudo se pausa y su etiqueta pasa a decir "VOS · cuidacoches". Al salir del rol, el Mudo retoma solo. **Pendiente de Martín**: ¿jugás *como* el Mudo, o con un cuidacoches propio y el Mudo queda como NPC (y competencia) en la misma cuadra?

### Loop (~3 minutos)
1. **Llega un auto buscando lugar.** Cada 10–17 s entra por Constitución (sentido real, de Madero hacia Sarmiento) un auto con el cartel **BUSCA LUGAR**; además, algunos autos del tránsito normal también buscan.
2. **Señas.** Te parás al lado de un lugar libre (a menos de 9 m) y apretás la acción: el auto acepta (cartel **TE SIGUE**), frena antes del lugar y maniobra. Si no te parás cerca de un lugar libre, el auto sigue de largo (cuenta como "se te pasó").
3. **Cortá.** Durante la maniobra (4,4 s) aparece una barra con una franja verde (último 30 %). Si apretás la acción ahí: **perfecto** (+4 reputación, propina ×1,6). Si cortás antes: **temprano** (−3, ×0,6). Si no cortás: **normal** (+1, ×1). Si estás lejos del lugar (>10 m): **sin guía** (−2, no paga).
4. **Cobrar.** El conductor baja y, si estás cerca, se te acerca: paga con probabilidad `0,45 + reputación × 0,5` (de 0,45 a 0,95). Si no, "a la vuelta te doy".
5. **Ayudar a salir.** Cada 24–40 s un vecino vuelve a su auto (cartel **SE VA**). Si llegás y apretás la acción antes de 22 s: le frenás el tránsito, sale tranquilo, +3 reputación y a veces propina. Si no: sale solo y −6 reputación (lo que más duele).
6. **Mientras tanto.** Con un auto estacionado al lado, la acción es **limpiar el parabrisas** (3 s quieto, +1 reputación, una vez por auto).

La tensión del loop: hay que elegir entre quedarse cerca de los lugares libres esperando autos y cruzar la cuadra para ayudar a salir a un vecino.

### Controles
| | Teclado y mouse | Táctil |
|---|---|---|
| Moverse | WASD o flechas (relativo a la cámara), Shift corre | flechas en pantalla (el pad de la escena, que en el rol se muestra siempre en pantallas táctiles) |
| Cámara | arrastrar para girar alrededor del personaje, rueda para zoom | arrastrar / pellizcar |
| Acción contextual | **E** o **Espacio** | botón redondo dorado |
| Empezar / otra vuelta | Enter | botones de la tarjeta |

La acción es una sola y cambia según el contexto (prioridad: cortar → ayudar a salir → señas → limpiar → mirar el tránsito). Abajo al centro siempre dice qué va a hacer.

### Recursos
- **Propinas** ($): base $500 ± 40 %. **Pendiente de Martín**: montos (¿pesos de hoy? ¿monedas abstractas para no envejecer?).
- **Reputación** (0–100, arranca en 50): sube con trabajo bien hecho y baja si dejás solos a los vecinos. Hace que paguen más seguido.

### Éxito y fracaso
- **Éxito**: al terminar los 3 minutos, $3.000 o más **y** reputación ≥ 50. Estrellas por propinas: ★ $3.000 · ★★ $4.500 · ★★★ $6.000.
- **Fracaso**: reputación en 0 → "Los vecinos se quejaron en la Municipalidad: hoy la cuadra no es tuya" (el turno termina antes).
- **Pendiente de Martín**: dificultad (el bot de prueba, que corta siempre en la franja y ayuda en todas las salidas, hizo en dos corridas $3.200 / 1 estrella y $6.050 / 3 estrellas, con reputación ~77 y 8 autos: hay mucho azar en quién paga; quizá subir la meta o bajar la varianza).

### Cómo se activa
- `?rol=cuidacoches` en la URL (muestra la tarjeta de instrucciones), o el botón **Jugar** de "Personajes del barrio" en el panel.
- Sin eso, la escena se comporta igual que antes: el juego no baja la ficha ni toca nada (`GAME.on` en false).
- Para pruebas: `window.__plaza.game` → `state`, `start(rol, {intro})`, `play()`, `stop()`, `accion()`, `contexto()`, `simularSena()`, `forzarBuscador()`, `forzarSalida()`, `ir(x, z)`, `end()`.

### Cómo está hecho
- **Datos**: `data/roles/cuidacoches.json` tiene todo lo ajustable: duración, zona, ritmo de llegadas y salidas, radios de cada acción, ventana de corte, propinas, deltas de reputación, objetivos, estrellas y todos los textos.
- **Código**: bloque `// ==== JUEGO: roles y cuidacoches ====` en `src/main.js`, justo antes de la cámara. Reutiliza:
  - el estacionamiento de la clase `Car` (`car.park = { spot, sStop }` → `beginPark`, y `beginPullOut` + `pullOutClear` para salir), igual que el Mudo;
  - corrutinas `function*` con `wait`, `walkTo`, `setG`, `say`, `coin` (`gLlegada`, `gSalida`, `gLimpiar`), como `mudoArrival` / `mudoDeparture`;
  - la cámara de seguimiento (`setFollow('mudo')`) y el pad táctil (`walk.keys`).
- **Enganches fuera del bloque** (marcados `// JUEGO:`): `mudoUpdate` no corre durante el rol; `gameUpdate` en el bucle y en `simStep`; durante el rol M no pasa a caminar y WASD no corta el seguimiento; `__plaza.game` + `gameInit()` al final de `build()`.
- La interfaz (HUD, tarjetas, carteles sobre los autos) se crea por JS con estilos propios, para no tocar `index.html`.

### Para después
- Otros cuidacoches que compiten por la cuadra; inspector municipal y estacionamiento medido.
- Reloj del día: la misa y la salida de la Municipalidad traen tandas de autos.
- Guardado de reputación entre partidas; reputación por zona.
- El Mudo como NPC al lado tuyo cuando jugás otro rol (la lógica ya es la misma: corrutinas).
- Sonido (silbido, monedas) y animación de "girar el trapo" propia.
- Mover el motor a `src/game/roles.js` + `src/game/cuidacoches.js` cuando se parta `main.js`.

## Sistemas (todos los roles)
- **Roles como datos**: `data/roles/<rol>.json` con objetivos, acciones, recursos y diálogos.
- **Interacción**: acercarse + acción contextual (E / Espacio / botón).
- **Economía y reputación por zona**.
- **Reloj del día**: horarios reales de comercios (cuando haya datos) y misa.
- **NPC = jugador**: misma lógica de comportamiento; un rol puede ser NPC o jugable.
