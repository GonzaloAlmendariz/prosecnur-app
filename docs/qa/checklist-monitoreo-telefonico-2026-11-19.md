# Checklist Monitoreo telefónico (ACNUR EDP), 2026-11-19

Proyecto de prueba: `ACNUREDP.pulso` (ACNUR PDM Espacios de Protección).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Home con un solo módulo se ve vacío y comprimido; el nombre no cabe | `features/home/home-v2.css` (piso de ancho) | Hecho, commit b36efefb9 |
| 2 | Selector de pregunta del filtro de efectiva poco profesional y sin orden por sección | `telefonico/insumos/SelectorDePreguntaFiltro.tsx`, `preguntasPorSeccion.ts`; orden en `phoneEffectiveFilterQuestionOptions` | Implementado, falta verlo en pantalla |
| 3 | Sin vista de cuántos casos deja cada criterio del filtro | Motor `monitoreo_efectiva_conteo` (`api/R/monitoreo_filtro_efectiva.R`), `GET /api/monitoreo/telefonico/efectiva/conteo`, `telefonico/insumos/ConteoDeEfectiva.tsx` | Implementado (testthat 3 casos, verde), falta verlo en pantalla |
| 4 | "Objetivo total" no deja escribir, metas aparecen y desaparecen, cambia todo sin confirmar, carga larga sin aviso | `telefonico/modelo/Cuotas.tsx`: guardaba con cada tecla y cada guardado recargaba el corte. Ahora borrador con barra de confirmación y franja "Guardando" arriba | Implementado (vitest 5 casos, verde), falta verlo en pantalla |
| 5 | Control dice "Sin hoja de supervisión" aunque se conectó una | Causa: el motor (`monitoreo_supervision_estratificada.R:325`) llama "conectada" a la hoja sólo si trae filas; la hoja está conectada (papel `supervision` en el estado) pero vacía hasta publicar la ronda. Arreglo en `control/Supervision.tsx` + `textoHojaSinResultados` (`rondasModel.ts`); Fuentes rotulaba la hoja "Sin papel en el corte", ahora "Supervisión" (`insumos/fuentesModel.ts`) | Implementado (vitest verde), falta verlo en pantalla |
| 6 | Ritmo no se adapta a la fecha de fin del estudio (como Acreditación) y no deja ver por otra variable (tipo de espacio de protección) | Avance › Ritmo del telefónico (`Ritmo`, `TelefonicoPhoneDailyTrend.ts`); referencia: Monitoreo de Acreditación | Pendiente, por diseñar |
| 9 | Avance › Cuotas se ve vacío y pobre; las columnas deben distribuirse mejor y tener más orden | La columna "Ritmo al cierre" salía "—" porque aún no había fecha de fin; con la fecha (23/11) muestra "necesita X por día, lleva Y, llega a Z": comprobado en la captura del usuario. Falta: repartir columnas (Efect./meta, %, Ritmo, Sin llamar) y ordenar la lectura | Pendiente, por diseñar con `/revamp-visual` |
| 7 | Pantalla de carga larga sin aviso | Medido 2026-11-19 con el backend de prueba: `project.warmup` tardó 24 s la primera vez y 160 s la segunda; un tercer warmup quedó más de 5 min en el paso 2 de 4 ("Preparando avance y cuotas") con load average 87 (workers de R de varias sesiones). El contador "Transcurrido" queda en 0:00 durante la primera fase | Pendiente: separar lo que es carga de la máquina de lo que es la app, y decir en pantalla en qué paso está |
| 8 | Fecha de la hoja de barrido con formatos mezclados | En la tarjeta "Fecha de la hoja de barrido" de Ritmo aparecen "17/11/2026", "16/11/26" y "17-11-20" como valores distintos | Pendiente, por investigar si es un problema de lectura |
| 10 | Una sincronización en curso se muestra como error | Captura del usuario: banda roja "La sincronización sigue en ejecución. Vuelve a actualizar la vista en unos segundos." y chip "Falló" junto al corte, mientras la sincronización seguía corriendo | Pendiente |

## Notas

- Ítem 4: la recarga larga después de confirmar sigue existiendo (POST de config recalcula el corte); ahora ocurre una vez y se avisa. Reducir esa recarga es aparte.
