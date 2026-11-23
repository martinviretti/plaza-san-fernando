# Decisiones

Registro corto de decisiones técnicas. Ninguna sesión las rediscute sin un motivo nuevo; si hace falta cambiar una, se agrega otra que la reemplace.

## D001 · Three.js en el navegador, sin paso de build (2026-11-20)
- **Decisión**: Three.js 0.160 por CDN con importmap, archivos servidos tal cual.
- **Por qué**: cero instalación, se abre en cualquier máquina, iteración inmediata.
- **Descartado**: Vite (agrega toolchain sin beneficio todavía), Unreal (otro proyecto; ver ARCHITECTURE §1).

## D002 · Fidelidad desde Street View + OSM, medida con puntos de control (2026-11-22)
- **Decisión**: cada mejora se juzga comparando render vs. foto real desde la misma cámara (`qa/viewpoints.json`), por un agente crítico independiente.
- **Descartado**: juicio a ojo de quien modela (sesgado), fotogrametría de Google (costo, licencia; queda como opción futura).

## D003 · Código partido en archivos que se concatenan al cargar (2026-11-22)
- **Decisión**: `src/main.js` es un cargador que trae las partes listadas en `src/parts.json` (por dominio y por cuadra), las concatena en orden y las ejecuta como un único módulo.
- **Por qué**: permite que varias sesiones trabajen en paralelo, cada una dueña de sus archivos, sin conflictos de merge y **sin cambiar ni una línea de comportamiento** (es exactamente el mismo código que antes, en el mismo orden). Pasar a módulos ES con import/export implicaría reescribir cientos de referencias a estado compartido, con mucho riesgo de romper cosas.
- **Costo**: los errores en consola apuntan a `plaza.js` (el bloque concatenado); `node tools/where.mjs <línea>` traduce a archivo y línea real. Cada parte tiene que empezar y terminar en el nivel superior (nunca cortar una función a la mitad).
- **A futuro**: migrar parte por parte a módulos ES reales cuando una zona se estabilice.

## D004 · Paralelismo con dueños por archivo y turnos de Chrome (2026-11-22)
- **Decisión**: hasta 4 sesiones a la vez, cada una dueña de un conjunto de archivos (`docs/OWNERS.md`). Las pruebas que abren Chrome piden turno (máximo 2 simultáneas en la máquina) mediante candados en la carpeta temporal del sistema.
- **Por qué**: más de 2 cargas de la escena a la vez saturan la notebook y falsean las mediciones de rendimiento.
- **Integración**: una rama por vez, solo después de crítico visual + guardián de rendimiento.

## D005 · Imágenes de Google solo como referencia local (2026-11-22)
- **Decisión**: `refs/streetview/*.png` no se versiona ni se publica; jamás se usa como textura.
- **Por qué**: términos de uso de Google Maps.

## D006 · Repositorio privado (2026-11-22)
- **Decisión**: `martinviretti/plaza-san-fernando` es privado hasta que Martín decida publicarlo. Se hace push a `main` solo de mejoras aprobadas por crítico + rendimiento (autorizado por Martín el 2026-11-22).

## D007 · Cuidacoches propio y el Mudo como personaje con el que se interactúa (2026-11-23)
- **Decisión de Martín**: el jugador es un cuidacoches propio, no el Mudo. El Mudo es un personaje real del barrio: sigue su rutina como NPC y el juego tiene que tener alguna interacción con él. Propinas en pesos. Dificultad con menos azar. La interfaz del rol (HUD y estilos) pasa a `index.html`.
- **Por qué**: respeto por la persona real en que se inspira el Mudo y porque la plaza es más viva si él sigue estando.

## D008 · Realismo por texturas PBR y kit de vidrieras (2026-11-23)
- **Decisión de Martín**: para salir del aspecto "Minecraft" (cajas con color plano) se usan texturas PBR reales CC0 (revoque, ladrillo, piedra, metal, vidrio con reflejo, suciedad) y un kit de vidrieras detallado (marcos, persianas, marquesinas, interiores, letras en relieve). Se descarta por ahora la fotogrametría de Google (API paga, términos, no editable).
- **Reglas**: solo assets CC0 o de licencia compatible, anotados en `docs/CREDITS.md`, en `assets/` y livianos (1k, jpg/ktx2); nunca fotos de Google como textura (D005). Presupuesto de rendimiento vigente.
