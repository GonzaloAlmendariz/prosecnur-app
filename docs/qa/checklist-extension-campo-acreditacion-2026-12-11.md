# Checklist: extensión del campo en el reporte de avance de acreditación (2026-12-11)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-11
Autoridad: pedido de Gonzalo del 2026-12-11 sobre la extensión del campo en el reporte de avance de acreditación.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | El cierre previsto queda como marca en los gráficos de completas acumuladas y por día, con el eje hasta el corte, igual en todos | `.acav_eje_hasta_cierre()` y paneles por público en `api/R/monitoreo_acreditacion_avance_pdf.R`; varias marcas en `pulso_pdf_serie_partida()` (`api/R/pulso_pdf_dashboard.R`) | Hecho. Ritmo: marca del cierre previsto y del cierre extendido. Paneles: marca del cierre previsto sin rótulo, y la leyenda lo nombra |
| 2 | Portada y "Ritmo del campo" declaran la extensión (cierre previsto, nueva fecha y públicos que siguen), guardada en el plan y editable en la app | Dato: `strategy_phases[[i]]$extensions` (`actors`, `end_date`), que normaliza `.monitoreo_strategy_phases()`. Motor: `api/R/monitoreo_campo_extension.R`. App: Modelo › Ventana de campo › Plan de campo (`ExtensionDelCampo.tsx`) | Hecho. Portada: periodo "(campo extendido)" y la frase de la extensión como nota. Ritmo: tarjetas "Cierre previsto" y "Cierre extendido" y la misma frase |
| 3 | Sin "Cierra hoy" vencido; los públicos cerrados aparecen cerrados en su fecha | `.monitoreo_campo_cierres()` y `.acav_tarjetas_cierre()`; en el Resumen, el estado bajo cada público | Hecho. Con extensión, el cierre previsto dice "Extendido para N públicos"; cada público dice "Campo cerrado el 04/12" o "Campo hasta el 11/12" |
| 4 | Redacción según CLAUDE.md | `node scripts/revisar-redaccion.mjs` sobre los archivos nuevos | Hecho, sin hallazgos en los archivos nuevos |

Verificación: render real desde una copia del `.pulso` del estudio (corte 11/12/2026 06:33), con la extensión de Docentes Campus, Docentes CENTRUM y Administrativos al 11/12. Se leyeron las páginas 1, 2, 3 y 5 en imagen y el resto en texto. Tests: `test-monitoreo-campo-extension.R` y `extensionDelCampoEnElPlan.test.ts`.

Pendiente del usuario: declarar la extensión en el `.pulso` real (Modelo › Ventana de campo › Plan de campo › Agregar extensión), guardar y generar el PDF desde Salidas.
