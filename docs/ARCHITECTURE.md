# Arquitectura

## 1. Objetivo y vara de calidad

Recrear la Plaza Mitre de San Fernando y sus cuatro cuadras con la mayor fidelidad posible, con un aspecto fotorrealista inspirado en los juegos de mundo abierto actuales (referencia estética: GTA), y convertirla en un juego con roles.

**"Fiel" se mide así:** en cada punto de control de `qa/viewpoints.json` (hoy 33, cada uno con su foto real), no queda ningún gap de severidad 3 ni 2 abierto en `qa/gaps.json`.

### Realismo "tipo GTA 6": qué es posible y qué no
Un GTA 6 corre sobre un motor propietario, con equipos de cientos de artistas y consolas dedicadas. En un navegador, con la GPU integrada de una notebook, **no se llega a ese nivel**. Lo que sí se puede lograr, en orden de impacto:

| Palanca | Estado | Costo |
|---|---|---|
| Geometría fiel (volúmenes, ochavas, comercios) desde Street View | en curso | medio |
| Texturas PBR reales (CC0) con variación y desgaste | pendiente (G007) | medio |
| Cielo HDRI, tone mapping, sombras suaves, SSAO/GTAO | en revisión (G008): HDRI CC0 + AgX + GTAO desde el depth del composer (solo Alta/Ultra) | bajo–medio |
| Vegetación fiel (plátanos) con instancias | pendiente (G001) | medio |
| Vehículos de modelos reales (GLB livianos con licencia) | pendiente (G006) | medio |
| Personas: más variedad de ropa y animaciones | parcial | medio |
| WebGPU (three r16x+) con iluminación más avanzada | a evaluar | alto |

**Alternativa a evaluar**: Google Photorealistic 3D Tiles (Map Tiles API) da la fotogrametría real de la ciudad lista para Three.js/Cesium. Sería el salto de fidelidad más grande, pero requiere API key con facturación, atribución obligatoria y no permite cachear ni modificar los datos; además hay que verificar la cobertura y calidad en San Fernando. Encaja como "modo foto" o fondo lejano, no como base del juego.

**Alternativa de motor**: si el objetivo pasa a ser calidad de consola y no navegador, el camino es Unreal Engine 5 (Lumen/Nanite) reutilizando los datos de `data/` y las referencias. Es otro proyecto; se decide después de la fase de juego.

## 2. Estructura

```
index.html            HTML, estilos e importmap (three 0.160 fijo)
src/main.js           motor + escena (215 KB; se divide en módulos por G009)
data/osm.json         calles, edificios, bancos, POI, monumento (marco local)
data/facades/         (G009) una ficha JSON por edificio
data/roles/           (fase juego) una ficha por rol
refs/streetview/      fotos de referencia (locales, no versionadas) + index.json versionado
qa/viewpoints.json    puntos de control (cámara de la foto → misma cámara en la escena)
qa/gaps.json          lista viva de diferencias, con severidad, dueño e intentos
qa/perf-budget.json   presupuesto de rendimiento
tools/                serve, geo, captura de Street View, lint, smoke, shots
.claude/agents/       seis agentes especializados
.claude/skills/       mejorar-plaza (orquestador)
docs/                 arquitectura, juego, créditos
LEARNINGS.md          memoria compartida de los agentes
```

### Modularización planificada (G009)
`src/core` (renderer, cámara, materiales, cielo, rendimiento) · `src/world` (suelo, calles, plaza, vegetación) · `src/buildings` (motor de fachadas que lee `data/facades`) · `src/people` · `src/traffic` · `src/game`. Se hace por partes, cada una verificada con `smoke` y `shots` y en su propio commit, sin cambiar el aspecto.

## 3. Ciclo de mejora con agentes

```
qa/gaps.json ──► orquestador (/mejorar-plaza)
                   │ elige el gap más grave
                   ├─► capturador-sv (si falta evidencia) ──► refs/streetview
                   ├─► modelador | director-arte | disenador-juego ──► src/, data/
                   ├─► critico-visual  ─┐ (en paralelo, independientes:
                   └─► guardian-rend.  ─┘  no ven el razonamiento del ejecutor)
                   ▼
           ¿cerrado y dentro del presupuesto?
             sí → commit "G0xx: ..."  ·  no → revertir + anotar intento + aprendizaje
```

| Agente | Modelo | Responsabilidad | Escribe en |
|---|---|---|---|
| capturador-sv | haiku | fotos de Street View con posición real | refs/, tools/streetview/points |
| modelador | opus | geometría fiel a la evidencia | src/, data/ |
| director-arte | opus | luz, materiales, atmósfera | src/, assets, docs/CREDITS.md |
| critico-visual | opus | juzga render vs. foto; crea gaps | qa/gaps.json |
| guardian-rendimiento | haiku | ms por cuadro, draw calls, carga | qa/perf-baseline.json |
| disenador-juego | opus | roles, mecánicas, economía | data/roles, src/game, docs/GAME.md |

### Cómo se automejora
1. **El crítico alimenta la lista**: cada auditoría agrega gaps concretos con evidencia. La lista nunca depende de la memoria de una conversación.
2. **`LEARNINGS.md`**: cada agente lo lee al empezar y suma lo que le costó resolver. Los errores no se repiten entre sesiones.
3. **Intentos fallidos registrados**: un gap con dos intentos fallidos se saltea y se reporta, para que una persona decida.
4. **task-observer** (skill global de Martín) registra fricción del proceso; en la revisión semanal se decide si cambiar agentes o reglas.
5. **Hook de lint** (propuesto en `docs/claude-settings.propuesta.json`): valida sintaxis y JSON en cada edición, en menos de 1 s.

### Costo
Cada evaluación del crítico compara pares de imágenes; una tanda de 3 gaps puede consumir bastante. Por eso el ciclo corre en tandas que se disparan a mano (`/mejorar-plaza 3`) o con `/loop` acotado, no en automático permanente.

## 4. Fases

| Fase | Contenido | Sale cuando |
|---|---|---|
| 0 · Cimientos | git, separación de código y datos, herramientas de QA, agentes | **hecho** (v0.3) |
| 1 · Fidelidad | cerrar gaps de fachadas, plaza, vegetación, vehículos | sin gaps sev ≥ 2 en los puntos de control |
| 2 · Realismo | PBR, HDRI, SSAO, clima, hora del día calibrada | el crítico no distingue a 10 m si es foto o render en 5 puntos clave (meta aspiracional) |
| 3 · Vida | colectivos con recorridos, semáforos, sonido por zona, horarios de comercios | — |
| 4 · Juego | sistema de roles; primer rol: cuidacoches | un loop de 3 minutos divertido |
| 5 · Producto | rendimiento en celulares, guardado, publicación (Vercel) | — |

## 5. Consideraciones legales
- **OpenStreetMap**: datos bajo ODbL, atribución visible en la escena.
- **Google Street View**: se usa solo como referencia visual para modelar a mano; las imágenes no se publican ni se usan como texturas.
- **Personas reales** (el Mudo, el Hormiga): retratadas con respeto; sin datos personales.
- **Modelos de terceros**: ver `docs/CREDITS.md`.
