# Checklist: proyectos demo de campo territorial y telefónico (2026-11-16)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Avance: En curso (solo Gonzalo lo da por terminado)
Fecha: 2026-11-16
Actualización: 2026-11-16, actualizado el 2026-11-17 a las 10:40
Autoridad: encargo de Gonzalo del 2026-11-16 (dictado), para la presentación del 2026-11-17 a un especialista
de consultoría

Encargo: generar uno o más proyectos `.pulso` sintéticos, que abran rápido, para mostrar el control del campo de
punta a punta: el diseño muestral, Hojas de ruta, Material de campo y Monitoreo, en territorial probabilístico
(nacional y Lima Metropolitana) y en telefónico. Lo no probabilístico (cuotas) existe y queda en segundo plano.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Generador reproducible de proyectos sintéticos que carguen rápido | `api/scripts/demo_campo_territorial.R`, `api/scripts/demo_campo_telefonico.R`; slugs en `api/R/reference_projects.R` | hecho (780f3e268); apertura medida 04:00: telefónico ~20 s, Lima ~45 s, nacional ~60 s (65d8c65f8, 2224586ff) |
| 2 | Demo territorial probabilística nacional (varias ciudades, baja a distrito) | `demo_nacional`: 27 provincias, estrato provincia, Lima en cinco áreas, base 2025, 1.800 entrevistas, 6 ciudades fijas y 6 aleatorias; 575 de 1.800 al corte | hecho; vistas por ciudad en Territorio, Muestra, Avance y Recorrido (dacc5472f, 03cf2b272) |
| 3 | Demo territorial probabilística de Lima Metropolitana por distritos | `demo_lima`: ocho distritos, PPS por distrito, 800 entrevistas, reemplazo pareado; 498 de 800 al corte | hecho |
| 4 | Lo no probabilístico (cuotas) disponible como contraste | `api/inst/reference_projects/territorial_cuotas` | existe |
| 5 | Cálculo de muestra territorial: diseño muestral visible | Cálculo (`territorial-handoff`) remite a Hojas de ruta; Home con la muestra de Hojas (565a29ed4) | hecho |
| 6 | Hojas de ruta: selección de distritos intuitiva y recorrido | Hojas de ruta; en el nacional, reparto por ciudad y atlas de ciudades fijas y aleatorias (dacc5472f) | hecho para la demo; pendiente: margen por provincia (el motor no lo calcula) |
| 7 | Monitoreo territorial: tipos de seguimiento y control | Resumen, Faltante, Recorrido, Bandeja, Señales, Ocurrencias, Conciliación (853b38ca0, 3deec9d43, 03cf2b272) | hecho para la demo; QA de segunda pasada pendiente |
| 8 | Monitoreo telefónico: insistencia, barrido, revisión (foco principal) | Cola por prioridad de rellamada, Equipo con quien no barre primero, Discrepancias con conflicto de enlace, una palabra por cifra, Ritmo al cierre (e2d34b9ee, 0645785e1, 59f5bcdcd) | hecho para la demo; QA de segunda pasada pendiente |
| 9 | Material de campo territorial | Sesión de Material (47d843772, aa326eeb2, ff5d035d5, ba6cfc4e7) | en curso en esa sesión |
| 10 | Material de campo telefónico: bases de barrido y de monitoreo | `api/R/collection_barrido_base.R`: base de barrido llena con la selección de Cálculo (bfb6236c1) | hecho; falta verla en la app |
| 11 | Subida de los elementos a Drive | `collection_drive_publicar` solo sube fichas de aulas; el telefónico siembra Sheets con una cuenta conectada | bloqueado: exige conectar una cuenta de Google y decidir qué se sube; no se hizo de noche |
| 12 | Pulido de las superficies de la demo, con la vara de Monitoreo territorial | Superficies de los ítems 5 a 11 | en curso: dos pasadas de QA y cinco tandas de arreglos; guía de la demo en `<salidas locales>/demo-campo/` (no versionada) |

## Decisiones tomadas en el loop (para revisión de Gonzalo)

- Tres proyectos sintéticos versionados en `api/inst/reference_projects/demo_*`, con semilla fija y oráculo.
- Insistencia: el orden por defecto es el último intento más antiguo y, el mismo día, el menos intentado; insistir
  mucho no es alerta (corrección de Gonzalo del 16/11).
- La base de barrido reparte los titulares entre todos los operadores, balanceados por región, y deja el respaldo
  sin asignar.
- El distrito 150101 sigue rotulado "Lima" (nombre del INEI) y no "Cercado de Lima".
- "En campo" sigue midiéndose contra la fecha de hoy y no contra la del corte (`monitoreo_engine.R`, congelado).
- La sugerencia de formato "PDM <dígitos>" del motor no se generalizó; el demo usa el prefijo TEL.

## Reglas del control telefónico (Gonzalo, 2026-11-17)

| # | Regla | Dónde vive | Estado |
|---|---|---|---|
| T1 | Contacto = se habló con la persona (efectiva, rechazo, volver a llamar, informante no disponible); tasa de contacto por operador | Monitoreo › Control › Equipo | hecho (4194030a3); clasifica por la familia del estado y cuenta también la parcial como contacto (por confirmar con Gonzalo) |
| T2 | Agotado: no hay regla; los intentos se informan y la app no cierra ni sugiere cerrar casos | Insumos › Estados, Barrido | hecho (4194030a3) |
| T3 | Respaldo: la app no sugiere liberarlo; se decide en el Excel agregando casos abajo; la base sigue con el respaldo al final de Barrido | Material telefónica (sin cambio) | decidido, sin cambio |
| T4 | Supervisión: 30 % por defecto; sospechosos garantizados (entrevista corta, efectiva sin envío, marcados a mano por el analista antes de lanzar la ronda) y el resto al azar; si los sospechosos superan el tamaño, la ronda crece | Monitoreo › Control › Supervisión, `api/R/monitoreo_supervision_*` | hecho (a054ba98a); visto en vivo: Ronda 2 del demo con 39 por sospecha (29 cortas, 9 sin envío, 1 marcado) y 0 al azar; por confirmar con Gonzalo que un sospechoso de un corte anterior entra a la ronda siguiente; pendiente revisión metodológica de la tasa "Coincide" con rondas dirigidas (ADR 0125, enmienda A3); en 1024x600 la columna Supervisión de Respuestas se sale 17 px y la tabla se desplaza por dentro |
| T5 | Rótulos sin versalitas, como el territorial | CSS del perfil telefónico | pendiente |

## Aprendido en el camino

- Telefónico, lo que no existe hoy: historial por llamada y hora del intento (el motor guarda una fila de barrido
  por caso); subida a Drive; generación automática de rellamadas.
- La apertura lenta no era la caché: eran respuestas de 6 a 9.5 MB serializadas por un Plumber de un hilo
  (bandeja de casos sin compactar, salidas de Hojas duplicadas) y un arranque en paralelo que en proyectos chicos
  costaba más de lo que ahorraba.
- Pendientes de motor anotados y no hechos: `ump_groups` calcula la falta solo de la manzana en uso mientras no hay
  decisión de reemplazo (`monitoreo_engine.R:10845`, congelado); `W_DISTRICT_FLOOR_UNMET` se emite aunque el estrato
  sea la provincia (`hojas_ruta_engine.R:4386`); `apilarRotulos` en `territorial/lienzo/separar.ts:205` conserva el
  error de coma flotante (Recorrido ya no lo usa).
