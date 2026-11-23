# Dueños de archivos (decisión D004)

Cada sesión de trabajo toca **solo** sus archivos. Si un cambio necesita tocar un archivo de otro dueño, se anota como gap con `owner` de ese dueño (o en `docs/PREGUNTAS.md`) y se sigue con otra cosa.

| Sesión | Archivos | Gaps típicos |
|---|---|---|
| **veredas-este** | `src/buildings/madero.js`, `src/buildings/constitucion.js`, `src/buildings/iglesia.js`, `src/buildings/municipalidad.js` | fachadas de Madero y Constitución, parroquia, municipalidad |
| **veredas-oeste** | `src/buildings/sarmiento.js`, `src/buildings/3defebrero.js`, `src/buildings/esquinas.js` | fachadas de Sarmiento y 3 de Febrero, las cuatro esquinas de enfrente |
| **plaza-vida** | `src/world/plaza.js`, `src/world/vegetacion.js`, `src/world/vecinos.js`, `src/traffic/vehiculos.js`, `src/people/peatones.js` | mobiliario, árboles, rejas, autos, colectivos, peatones |
| **arte** | `src/core/renderer.js`, `src/core/materiales.js`, `src/core/texturas.js`, `src/core/cielo.js`, assets nuevos | luz, materiales PBR, HDRI, posproceso, clima |
| **juego** | `src/game/**` (hoy `src/game/cuidacoches.js`), `data/roles/**`, `docs/GAME.md`, `src/people/personajes.js` | roles, mecánicas |
| **orquestador** (sesión principal) | todo lo compartido: `src/core/{util,datos,geometria,carteles,camara,minimapa,sonido,bucle,imports}.js`, `src/buildings/{generico,ayudantes,ciudad}.js`, `src/world/calles.js`, `src/people/{humanos,red-peatonal,efectos}.js`, `src/parts.json`, `tools/`, `qa/`, `docs/`, `CLAUDE.md` | integración, herramientas, cambios transversales |

Archivos compartidos que todas las sesiones pueden **agregar** (no reescribir): `LEARNINGS.md` (una línea al final), `qa/gaps.json` (solo sus propios gaps, campo `notes`), `docs/PREGUNTAS.md`.

Un archivo nuevo de una sesión se agrega a `src/parts.json` en el lugar correcto y se avisa en el informe; el orquestador lo revisa al integrar.
