# Plaza San Fernando 3D

La Plaza Mitre de San Fernando (Buenos Aires) y sus cuatro cuadras, en 3D y en tiempo real en el navegador: fachadas copiadas de Street View, calles y comercios de OpenStreetMap, tránsito con los sentidos reales y personajes del barrio. Camino a ser un juego con roles.

## Correr
```powershell
npm install
node tools/serve.mjs
```
Abrir http://localhost:8776/

## Qué hay
- La Parroquia Nuestra Señora de Aránzazu, la Municipalidad y las cuatro veredas frente a la plaza con sus comercios reales.
- Las cuatro esquinas de enfrente con ochava.
- La plaza: bancos, faroles, setos, monumento a Mitre, árboles.
- Autos con tránsito en el sentido real de cada calle, estacionamiento y peatones.
- El Mudo (cuidacoches) y el Hormiga (pide monedas), con sus rutinas.
- Hora del día, vista libre, caminar y modo cine.

## Cómo se desarrolla
El proyecto se mejora en ciclos con agentes de Claude Code: un crítico compara la escena con fotos reales desde los mismos puntos y carga las diferencias en `qa/gaps.json`; otros agentes las cierran, con control de rendimiento y un commit por mejora. Ver `docs/ARCHITECTURE.md`.

Herramientas: `node tools/qa/smoke.mjs` (carga sin errores), `node tools/qa/shots.mjs` (render vs. foto real + rendimiento).

## Créditos
Datos © colaboradores de OpenStreetMap (ODbL). Más en `docs/CREDITS.md`.
