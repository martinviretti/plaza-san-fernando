# Diseño de juego (borrador inicial)

Estado: idea. Lo desarrolla el agente `disenador-juego` (gap G011). Las decisiones marcadas con ❓ esperan el visto bueno de Martín.

## Concepto
Un día en la Plaza Mitre. Elegís un rol y jugás su rutina dentro de un barrio que funciona solo: tránsito, vecinos, comercios que abren y cierran, la misa, la municipalidad.

## Roles candidatos
| Rol | Loop básico | Recursos | Conflicto |
|---|---|---|---|
| Cuidacoches (inspirado en el Mudo) | detectar autos que buscan lugar → guiarlos con señas → cobrar propina | propinas, reputación con conductores | otros cuidacoches, inspectores, conductores que no pagan |
| Persona en situación de calle (inspirado en el Hormiga) | pedir monedas, conseguir comida, refugiarse del clima | monedas, energía, abrigo | rechazo, clima, cansancio |
| Kiosquero | abrir el puesto de diarios, vender, reponer | caja, stock | competencia, robo, lluvia |
| Conductor | llegar a un destino y estacionar sin infracciones | tiempo, multas | tránsito, cuidacoches, peatones |
| Vecino / turista | misiones de exploración ("tomá un café en Havanna", "encontrá la parroquia") | tiempo | — |

❓ ¿Con qué rol arrancamos? Propuesta: cuidacoches, porque ya existe el comportamiento base del Mudo y el sistema de estacionamiento.

## Sistemas
- **Roles como datos**: `data/roles/<rol>.json` con objetivos, acciones, recursos y diálogos.
- **Interacción**: acercarse + acción contextual (tecla E / toque).
- **Economía y reputación por zona**.
- **Reloj del día**: horarios reales de comercios (cuando haya datos) y misa.
- **NPC = jugador**: misma lógica de comportamiento; un rol puede ser NPC o jugable.
