# Checklist: el repeat como tabla dependiente de su encuesta (2026-12-02)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-12-02
Autoridad: Pedido de Gonzalo y ADR 0157; sólo él da por terminado un ítem

Pedido: un formulario con `begin_repeat` es una sola encuesta con una tabla dependiente, no un estudio multibase.
Disparador: en ACNUR PDM Espacios de Protección (617 encuestados, 868 servicios en `rep_servicios`) dos abiertas del
repeat (`srv_temas_other`, 117 textos; `srv_satisfaccion_why`, 77) salían vacías en Codificación. Decisión y fases:
[ADR 0157](../adrs/0157-un-grupo-que-se-repite-es-una-tabla-de-su-encuesta.md).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Diagnóstico por sección de Procesamiento y Dashboard, en solo lectura | ADR 0157, Contexto | Hecho: reproducido en R sobre una copia del `.pulso` |
| 2 | Propuesta de modelo, borrador de ADR y revisión de revisor-metodologico y guardian-contratos | ADR 0157 | Hecho: aceptado por Gonzalo el 2026-12-02 con las cuatro recomendaciones |
| 3 | Fase 1: contrato R (pertenencia, `rol`, `n_bases_principales`, `tablas_dependientes`) | `api/R/estudio_tablas_dependientes.R`, `router_estudio.R`, `router_sistema.R`, manifiesto en `project_pulso.R` | Hecho: solo agrega campos; sobre la copia de ACNUR da `n_bases` 2, `n_bases_principales` 1. La regla de base activa pasó a la fase 3 para no quitar el rodeo de codificar eligiendo `rep_servicios` |
| 4 | Fase 2: selectores, Home, ficha, modo de informe y Tablero cuentan solo bases principales | frontend (`ChromeBaseSelector`, `modoMultibase`, `baseScopeModel`, Home, Tablero) | Pendiente |
| 5 | Fase 3: las abiertas del repeat se codifican desde la encuesta y se aplican en la tabla; la tabla deja de poder ser base activa | Codificación (router y flujo híbrido), `session_store.R`, `router_estudio.R` | Pendiente |
| 6 | Fase 4: Validación, limpieza en cascada, Analítica, Gráficos y Tablero por variable; comparaciones solo entre bases principales | motores por sección | Pendiente |
| 7 | Fase 5: libro relacional, nombres de entregables y modo público por `rol` | entregables, `graficos_share.R` | Pendiente |

Riesgos abiertos, anotados con cómo se comprobaron:

- No se probó que aplicar la codificación sobre la tabla conserve `_parent_index`; si lo pierde, el libro relacional
  falla con `E_RELATIONAL_CHILD_LINK`. Se revisará en la fase 3 con el proyecto de referencia `acnur_pdm`.
- Volver a cargar la madre regenera la tabla (`carga_xlsx_repeats.R:96-130`) y podría borrar sus `_recod`. Lo
  señaló guardian-contratos leyendo el código; falta el test.
