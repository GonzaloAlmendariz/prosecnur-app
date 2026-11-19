# Checklist Monitoreo telefónico (ACNUR EDP), 2026-11-19

Proyecto de prueba: `ACNUREDP.pulso` (ACNUR PDM Espacios de Protección).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Home con un solo módulo se ve vacío y comprimido; el nombre no cabe | `features/home/home-v2.css` (piso de ancho) | Hecho, commit b36efefb9 |
| 2 | Selector de pregunta del filtro de efectiva poco profesional y sin orden por sección | `telefonico/insumos/SelectorDePreguntaFiltro.tsx`, `preguntasPorSeccion.ts`; sólo preguntas de la plataforma (las columnas de las hojas no existen en sus respuestas) | Hecho y visto en pantalla (búsqueda, grupos Intro y PersonalData, vacío del kit), commits 709134576 y siguiente |
| 3 | Sin vista de cuántos casos deja cada criterio del filtro | Motor `monitoreo_efectiva_conteo`, `GET /api/monitoreo/telefonico/efectiva/conteo`, `insumos/ConteoDeEfectiva.tsx` | Hecho y visto en pantalla: "Quedan 249 (99.2 %)" por condición y "249 de 251 respuestas sin prueba" en el pie |
| 4 | "Objetivo total" no deja escribir, metas aparecen y desaparecen, cambia todo sin confirmar, carga larga sin aviso | `modelo/Cuotas.tsx` (borrador con confirmación) | Hecho y visto en pantalla: 650 queda escrito, barra "Objetivo total de 600 a 650, sin confirmar", Validación en vivo, Descartar vuelve a 600 |
| 5 | Control dice "Sin hoja de supervisión" aunque se conectó una | `control/Supervision.tsx`, `textoHojaSinResultados`, `insumos/fuentesModel.ts` | Hecho y visto en pantalla: "Hoja de supervisión conectada, sin resultados todavía. Guarda la ronda y publícala..." |
| 6 | Ritmo no se adapta a la fecha de fin del estudio y no deja ver por cuota | `avance/Ritmo.tsx`, `ejeHastaElCierre` y `metaDeCategoria` (`ritmoModel.ts`) | Hecho y visto en pantalla: eje del 14 al 23/11 con "Quedan 4 días hasta el cierre"; desplegable por EDP (Chorrillos: 21 de 58, 3.5 por día, hacen falta 9.3, igual que Avance › Cuotas) |
| 9 | Avance › Cuotas vacío y pobre; columnas mal distribuidas | `avance/cuotasFaltante.css` (reparto de columnas), `AvanceAlCierre.tsx` (ritmo en dos líneas) | Hecho y visto en pantalla a 1440 × 900 |
| 7 | Pantalla de carga larga sin aviso | El reloj "Transcurrido" no arrancaba durante la apertura del `.pulso` (`BootGate.tsx`, acción `continuar` en `warmupTiempo.ts`). La duración en sí (24 a 160 s) depende de la carga de la máquina (load average 87 medido) | Reloj corregido con test; la duración de la preparación queda abierta |
| 8 | Fecha de la hoja de barrido con formatos mezclados | La tarjeta muestra a propósito cómo vienen escritas las fechas. Error real: "17-11-20" (con guion) caía en "Llamados sin fecha"; ahora se lee (`fechaDeColumna`) y sale como "Con año 2020 (fuera del periodo)" | Hecho y visto en pantalla (42 llamados) |
| 10 | Una sincronización en curso se muestra como error | El sondeo se rendía a los 90 s y lo marcaba "Falló" (`sync/esperarJobDeSync.ts`, `pollSourceSync.ts`); ahora espera mientras el job siga, hasta 20 minutos (`sync/esperaDelJob.ts`) | Hecho con test (un job de 3 minutos termina bien); no reproducido en vivo |

## Notas

- Gate de Monitoreo (2026-11-19): 3 rojos ajenos a esta tanda (`MapaDelRecorrido.tsx`, vacío propio de "Marcados" del commit a054ba98a, `avanceConBase.test.tsx` por la nueva forma de la insignia de Control).
- Ítem 4: la recarga larga después de confirmar sigue existiendo (POST de config recalcula el corte); ahora ocurre una vez y se avisa. Reducir esa recarga es aparte.
