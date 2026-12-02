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
| 3 | Fase 1: contrato R (pertenencia, `rol`, `n_bases_principales`, `tablas_dependientes`) | `api/R/estudio_tablas_dependientes.R`, `router_estudio.R`, `router_sistema.R`, manifiesto en `project_pulso.R` | Hecho: solo agrega campos; sobre la copia de ACNUR da `n_bases` 2, `n_bases_principales` 1. La regla de base activa pasó a la fase 4 (ver ítem 6) |
| 4 | Fase 2: selectores, Home, ficha, modo de informe y Tablero cuentan solo bases principales | `frontend/src/lib/tablasDependientes.ts`, `ChromeBaseSelector`, Gráficos, Layout, Carga, Analítica (comparativos), ficha y Home (`router_diseno_estudio.R`, `project_overview.R`), Tablero (D8 y `tieneVariasBases`), ficha técnica | Hecho, falta tu revisión: captura sobre la copia de ACNUR con Home "1 base, 617 registros" (antes 1485), Codificación sin selector y Gráficos sin "Un informe conjunto (2 bases)". Validación, Analítica y Gráficos siguen ofreciendo la tabla en el selector hasta la fase 4; si la tabla quedó activa, el selector la muestra para volver a la encuesta |
| 5 | Fase 3: las abiertas del repeat se codifican desde la encuesta y se aplican en la tabla | `api/R/codificacion_tablas_dependientes.R`, `codificacion_preguntas_abiertas.R`, `codificacion_preparar_aplicar.R`, `session_store.R`, `plumber_app.R`, inspector de Codificación | Hecho, falta tu revisión: sobre la copia de ACNUR la encuesta lista `srv_temas_other` (117 textos) y `srv_satisfaccion_why` (77) con "868 registros de 617 encuestados"; sugerir propone 9 módulos de la encuesta; aplicar codificó 77 de 77 en la tabla con `_parent_index` intacto y el libro relacional sale con la hoja de servicios codificada. Con el job real (paquete instalado en una librería temporal): un solo aplicar adaptó encuesta y tabla en 17 s. Para usarlo en la app hay que reinstalar el paquete |
| 6 | Fase 4: Validación, limpieza en cascada, Analítica, Gráficos y Tablero por variable; comparaciones solo entre bases principales; una tabla elegida se lee como su encuesta | motores por sección, `session_store.R` | Pendiente. La regla de base activa se movió aquí: `test-analitica-cruces-preview.R`, `test-analitica-repeats.R` y `test-dashboard-tablero-resolver.R` eligen la tabla como base activa para analizar sus preguntas |
| 7 | Fase 5: libro relacional, nombres de entregables y modo público por `rol` | entregables, `graficos_share.R` | Pendiente |

Riesgos abiertos, anotados con cómo se comprobaron:

- Cerrado en la fase 3: aplicar sobre la tabla conserva `_index`, `_parent_index` y `_submission__id`. Se comprobó en
  la copia de ACNUR (868 filas, libro relacional exportado) y lo fija `test-codificacion-tablas-dependientes.R`,
  que además cruza las `_recod` por `_index`.
- Volver a cargar la madre regenera la tabla (`carga_xlsx_repeats.R:96-130`) y podría borrar sus `_recod`. Lo
  señaló guardian-contratos leyendo el código; falta el test.

## Decisiones tomadas en el loop (para revisión)

- Validación, Analítica y Gráficos siguen ofreciendo la tabla en el selector hasta la fase 4: hoy es su único camino a las preguntas del repeat.
- La regla "una tabla elegida se lee como su encuesta" entra al final de la fase 4, cuando esas secciones resuelvan por variable.
- `n_bases` de la API y del manifiesto sigue contando entradas guardadas, porque decide dónde se guarda la configuración y cómo se nombran los entregables; para contar encuestas está `n_bases_principales`.
