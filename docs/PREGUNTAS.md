# Preguntas para Martín

Las sesiones anotan acá lo que necesita su decisión y **siguen con otra cosa** en vez de frenarse. Formato: fecha · quién pregunta · pregunta · qué se hizo mientras tanto.

## Abiertas
- 2026-11-23 · fachadas (G037) · El interior simulado de los locales (addWindow kind 0, shader en `src/core/materiales.js`) se ve casi blanco de día y sin reflejo: las vidrieras reales se ven oscuras con el cielo reflejado. ¿Lo baja el agente de arte (oscurecer kind 0 de día, más fresnel, luz cálida al fondo)? · Mientras tanto el kit de vidrieras deja el vidrio como está y suma marcos, persianas y toldos; probé una lámina transparente delante (railGlass) y lo blanqueaba más, la saqué.
- 2026-11-23 · plaza-vida · ¿Estación del año de la escena? Las fotos de la plaza son de feb 2017 (verano, árboles con hojas) y las de las veredas de ago 2024 (invierno, plátanos pelados). Mientras tanto: todo con hojas, coherente con la plaza (G030). Si se prefiere invierno, habría que pelar también los plátanos de la plaza.
- 2026-11-24 · fachadas (G033) · Galicia Más: el crítico pide bajar la faja/pretil (en sar_36 la banda blanca es ~1/3 de lo modelado y la bóveda asoma más), pero eso choca con la medición de G120 (arranque 6,6 m, clave ~10 m desde sar_24). ¿Se re-mide con una captura de frente sobre 3 de Febrero antes de tocarlo? · Mientras tanto no lo toqué; hice el resto de G033 (puerta del 931, mansarda, macetas del Juzgado).
- 2026-11-24 · fachadas (G047) · En feb_c1 y feb_c3 la vereda de 3 de Febrero tiene los mismos faroles de cabeza tipo farol que la Municipalidad. ¿Se extienden a todas las veredas de enfrente con `farolVereda()` (ciudad.js) y se ajusta el paso de los bolardos a ~1,7 m como en las fotos? · Mientras tanto quedaron solo los cuatro de la Municipalidad y el paso de 2,4 m.

## Respondidas
- 2026-11-23 · personaje del cuidacoches → **cuidacoches propio**; el Mudo es un personaje del barrio y queda como NPC con el que el jugador tiene que poder interactuar dentro del juego (D007).
- 2026-11-23 · moneda de las propinas → **pesos**.
- 2026-11-23 · dificultad → **sí, ajustarla**: menos peso del azar.
- 2026-11-23 · interfaz del rol → **sí, pasa a `index.html`**.
- 2026-11-22 · push automático de lo aprobado → **sí**.
- 2026-11-22 · activar hook de lint y permisos de QA → **sí**.
- 2026-11-22 · escala del trabajo en paralelo → **4 sesiones + orquestador**.
- 2026-11-22 · primer rol del juego → **cuidacoches**.
