# Datos de aulas: Explorador, Variables, Fuentes y solicitud de la base

Versión 2026-11-15. Pedido de Gonzalo con tres capturas de Cálculo de muestra en modo aulas (Explorador, Variables y
Fuentes).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Explorador puede ocupar todo el alto de la pestaña y tener los controles mejor distribuidos (selector de hoja, Filas/Estudiantes, "Filtrar por") | `universidad/definicion/ExploradorBasesTab.tsx`, `exploradorBases.css` | Pendiente |
| 2 | Variables: la distribución todavía se ve mal (tarjetas de alto desigual que dejan huecos grandes en la grilla, tarjetas en "Leyendo la columna." mucho más bajas que las demás) | `universidad/definicion/DefVariablesTab.tsx`, `variablesGrilla.css`, `VariableMapCard.tsx` | Pendiente |
| 2b | Visto en la misma captura: la cabecera fija repite cuatro veces la nota "Las aulas base deben derivarse de cuota, divisor y tau acreditados.; propuesta tomada de la selección ejecutada" (jerga del motor, "tau", puntuación ".;") | `motor/ResumenDiseno.tsx` | Pendiente |
| 3 | Fuentes: "Fuente opcional: estudio anterior" es simple y no dice qué habilita ni qué hace (Histórico, tasa de efectividad del estudio anterior, ranking de aulas) | `universidad/definicion/DefBasesTab.tsx` | Pendiente |
| 4 | "Solicitud de la base" supone que siempre la hace DTI: nombre general y explicar mejor qué entrega | `universidad/definicion/SolicitudDtiButton.tsx`, `solicitudDti.ts`, `api/R/calc_muestra_solicitud_dti.R`, catálogo de entregables | Pendiente |
| 4b | El Excel de la solicitud trae los criterios claros pero sin formato | `api/R/calc_muestra_solicitud_dti.R` (motor de XLSX) | Pendiente |
| 4c | El Excel de la solicitud no pide nada de docentes | `solicitudDti.ts` (payload) y `api/R/calc_muestra_solicitud_dti.R` | Pendiente |
