# Checklist: Monitoreo, ítems 137 a 139 (2026-12-09)

Tipo: Checklist de pedido con varias indicaciones
Fecha: 2026-12-09
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Versión 1, 2026-12-09
Estado: Vigente

Continúa las filas 137 a 139 de `checklist-cierre-revamp-monitoreo-2026-12-06.md`, que quedaron bloqueadas por el
cierre del 09-12 14:00 y se reabrieron a las 15:05. Al entrar el PR de la tarjeta de conexión, esas filas pasan a
"Hecho" con referencia a este documento.

| # | Ítem | Dónde vive | Estado | Cómo se comprobó |
|---|---|---|---|---|
| 137 | Zonas de clic de al menos 24 px en las tablas de Control (hallazgo C1 de la auditoría, pasada 8, y C6 para "Marcar") | `core/colaDeInsistencia/colaDeInsistencia.css` (Insistencia y Reintentos de Multiactor), `telefonico/control/controlTelefonico.css` (Equipo, Equipo por estados y Avisos), `telefonico/control/supervision.css` (Marcar en Respuestas) | Hecho | Medido en la app con el telefónico de prueba a 1440: el botón de código o nombre pasa de 17.5 a 24 px en Insistencia, Equipo y Avisos, y "Marcar" de 21.5 a 24 px; la fila conserva su alto (50.1, 34.5, 46.6 y 34.8 px). El margen negativo extiende la zona sobre el relleno de la celda. |
| 138 | Supervisión avisa cuando la base de una ronda se generó en Excel y no tiene Sheets: lo que anota el supervisor no vuelve a Monitoreo | `api/R/monitoreo_supervision_base_excel.R` (junta los lotes), marca `excel_en` en `collection_supervision_base.R`, bloque `supervision_avisos` | Hecho | test-monitoreo-supervision-base-excel.R (campaña de Material y corte de la telefónica; el aviso se va al construir el Sheets; día en hora de Lima). En la app: tras generar el Excel del Corte I, Control > Supervisión muestra el aviso sobre la Ronda 1. |
| 139 | Informe semanal al cliente en el PDF de avance | `api/R/monitoreo_avance_pdf_semanas.R`, llamado desde los PDF de avance telefónico y de Multiactor | Hecho | Hoja "Avance por semana" (lunes a domingo): última semana, anterior, promedio por día sin el día en curso y avance sobre lo previsto o el universo; tabla por semana con acumulado. Solo aparece con dos semanas o más. test-monitoreo-avance-pdf-semanas.R; páginas renderizadas y leídas en los dos PDF. |

Fuera de este lote: los enlaces "Barrido" de Insumos y `acr-in-enlace` de Fuentes (también en C1) viven en las
tarjetas de conexión del PR 60, que los reemplaza.
