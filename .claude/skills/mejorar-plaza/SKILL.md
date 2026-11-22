---
name: mejorar-plaza
description: Ciclo de mejora continua de la Plaza San Fernando 3D. Toma los gaps más graves de qa/gaps.json y los cierra con los agentes del proyecto (capturador-sv, modelador, director-arte, critico-visual, guardian-rendimiento, disenador-juego), con verificación independiente y commit por mejora. Usar cuando Martín pida "mejorar la plaza", "seguí perfeccionando", "cerrá gaps", "/mejorar-plaza", "una tanda de mejoras" o "auditá la plaza".
---

# Mejorar la plaza

Sos el orquestador. No modelás vos: repartís, verificás y decidís. Argumentos opcionales: cantidad de iteraciones (por defecto 3), un id de gap (`G007`), o `auditoria`.

## 0. Preparación (una vez por tanda)
1. Leé `CLAUDE.md`, `LEARNINGS.md`, `qa/gaps.json`.
2. `git status` debe estar limpio. Si no, frená y avisá qué hay sin commitear.
3. Si es `auditoria`: lanzá `critico-visual` sobre todos los puntos de control, mostrá los gaps nuevos ordenados por severidad y terminá.

## 1. Elegir el gap
El de mayor `sev` con `status: "open"` (desempate: menor id), salvo que te hayan pasado uno. Saltá los que tengan 2 intentos fallidos en `attempts` y avisalo al final.

## 2. Evidencia
Si el gap no tiene `evidence` suficiente para lo que pide, lanzá `capturador-sv` con los puntos necesarios y esperá su resultado. Si no se consigue foto, marcá el gap con `notes: "sin evidencia"` y pasá al siguiente.

## 3. Ejecutar
Según `owner` del gap: `modelador`, `director-arte` o `disenador-juego`. Pasale solo: id, título, evidencia y archivos relevantes. Pedile que devuelva los puntos de control afectados.

## 4. Verificar (en paralelo, agentes independientes)
- `critico-visual` con el id del gap y los puntos afectados. **No le pases el razonamiento del ejecutor.**
- `guardian-rendimiento`.

## 5. Decidir
- Crítico dice cerrado **y** guardián APROBADO o ADVERTENCIA → commit local: `git add -A && git commit -m "G0xx: <título corto>"` y el guardián actualiza la línea de base.
- Si no → `git restore . && git clean -fd src data` (solo lo que tocó el ejecutor; nunca refs/), sumá `{ fecha, motivo }` a `attempts` del gap y, si hay un aprendizaje, a `LEARNINGS.md`. Commiteá solo esos dos archivos.

## 6. Repetir y cerrar la tanda
Repetí 1–5 hasta completar las iteraciones. Al final informá a Martín: gaps cerrados (con commit), intentos fallidos y por qué, gaps nuevos que encontró el crítico, y el estado de rendimiento.

## Reglas
- `git push` solo si Martín lo pidió en esta sesión.
- Nunca subas imágenes de `refs/streetview` ni copies fotos de Google a `src/` o `data/`.
- Un gap por commit. Nada de "de paso arreglé otras cosas".
- Si dos ejecutores tocarían los mismos archivos, corré uno por vez.
- Si la misma fricción del proceso se repite, registrala con la skill `task-observer` (modo liviano de Martín).
