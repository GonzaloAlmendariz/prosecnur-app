# Procesamiento para la capacitación del 15/12: checklist

Autoridad: Pedido de Gonzalo (2026-12-06); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-06

Pedido: cerrar Procesamiento antes de su capacitación del 15/12 en modo autónomo, con lo que verá quien se capacita primero, y armar su presentación interactiva con capturas reales y sin datos de clientes. Los pendientes salen del estado del 06/12 y de los checklists de cada rama, que siguen siendo la fuente de cada ítem.

## Ítems

| # | Ítem | Dónde vive | Estado | Cómo se comprobó |
|---|---|---|---|---|
| 1 | Este checklist | Este documento | Hecho | Creado el 2026-12-06 |
| 2 | Entorno de la nube: R por apt, app y proyecto de prueba | memoria del proyecto (`entorno-nube`) | Hecho | ggplot2 4.0.2 desde conda-forge para que las láminas se dibujen |
| 3 | Recorrido de las cinco secciones a 1366 y 1280, con capturas | `/ver-ui`, `ui-quick-check` | Hecho a 1366 (27 pestañas con el recetario) | Encontró el botón muerto "Asistente anterior", quitado |
| 4 | F3.2 Selector con grupo Indicadores | `features/graficos/VariablePicker.tsx`, `GrupoIndicadores.tsx`, `useIndicadoresDeBase.ts`, `refIndicador.ts`; `CifraGrafico.tsx`, `DatosGrafico.tsx`, `usePlanValidator.ts` | Hecho, falta que Gonzalo lo vea | Fuente: `checklist-indicadores-reforma-2026-12-01.md`, fila F3.2 |
| 5 | F3.3 Resolutor `ind:<id>` en la cobertura | `api/R/graficos_indicador_ref.R`; parámetro `resolver` de `.graficos_collect_plan_refs` | Hecho, falta que Gonzalo lo vea | `indicadores_usos` pasa `graficos$admite` a verdadero |
| 6 | F3.4 Barra, tabla de indicadores y cuadrantes | `reporte_plan_slides.R` y tipos nuevos en archivos propios | Pendiente | `reporte_plan_ppt.R` está congelado |
| 7 | F5.2 Margen de error con n efectivo de Kish | `indicadores_resumen_margen.R`, ficha | Hecho, falta que Gonzalo lo vea y la revisión metodológica | Decisión 27 del checklist de indicadores |
| 8 | F5.3 Entre bases | | Fuera de este frente | Necesita su diseño (decisión 29: va al final) |
| 9 | Formato ACNUR 2b: línea del pie | motor PPT, `showMasterSp="0"` por lámina | Pendiente | Fuente: `checklist-graficos-acnur-lamina-a-lamina-2026-12-02.md`, ítem 18 |
| 10 | Formato ACNUR 2c: banda de sección | `lamina_seccion_variantes.R`, `modeloFormato.ts` | Pendiente | Ídem |
| 11 | Formato ACNUR 2d: portada | `lamina_identidad.R`, `lamina_portada_plantilla.R` | Pendiente | Ídem |
| 12 | Formato ACNUR fase 3: editor "Nuevo formato" | front y `graficos_lineas_visuales.R` | Pendiente, sólo si alcanza el tiempo | Ídem, ítem 19 |
| 13 | Repeat 4c: catálogo del Tablero con las preguntas del repeat | `dashboard_tablero_bases*.R` | Pendiente | Fuente: `checklist-repeat-tabla-dependiente-2026-12-02.md`. `session_store.R` y modo público quedan para el frente del Tablero |
| 14 | PPT de CCSS, ítem 14 (Likert más altos) | `lamina_escala_llenar.R` | Bloqueado | Choca con dos decisiones vigentes: el grosor común de las láminas gemelas de una batería y el centrado vertical del bloque (`checklist-ppt-defaults-ronda2-ccss-2026-11-30.md`, ítem 14). Gonzalo tiene que decir cuál cede |
| 15 | Segunda pasada: A2, A4, G2 y G3 | `checklist-procesamiento-segunda-pasada-2026-11-13.md` | G2 hecho; A2, A4 y G3 pendientes | Lo que falta de cada uno está en su fila de ese checklist |
| 16 | Verificación por área y PR | `verificador` | Pendiente | |
| 17 | Presentación interactiva de Procesamiento | `/mnt/project-files/procesamiento/presentacion/` y artifact | Pendiente | Mismo formato que la de Material de campo |
| 18 | Plan de Procesamiento y memoria al día | `plan-revamp-procesamiento-2026-11-10.md`, memoria del proyecto | Pendiente | |

**Pausa (2026-12-06):** Gonzalo pidió un frente a la vez; Procesamiento se retoma cuando cierre Formularios. Se retoma por G3, A2 y A4, luego ACNUR 2b a 2d, F3.4, 4c, verificación y la presentación. PR #18 abierto.

## Decisiones menores tomadas en el frente

| Decisión | Por qué |
|---|---|
| El validador del plan no marca "ind:<id>" como variable desconocida; un id retirado lo dice la lámina al dibujarse ("Indicador retirado") y el selector | El validador no lee el documento de indicadores; pedirlo en cada validación costaría una lectura por cambio del plan |
| El selector guarda la lista de indicadores de una base durante 30 segundos | Abrir varias ranuras seguidas no pide el documento cada vez, y un indicador creado en Analítica aparece al volver a Gráficos |
| En la cifra destacada se ofrecen todos los tipos salvo la clasificación | `.cifra_desde_indicador` rechaza la clasificación porque no tiene cifra única |
