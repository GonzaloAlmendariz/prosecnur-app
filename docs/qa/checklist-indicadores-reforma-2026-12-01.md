# Reforma de Indicadores: checklist

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-01

Plan aprobado por Gonzalo el 2026-11-25 y autorizado el 2026-12-01 ("Sí, aprobado y empieza"). Prototipo aprobado: versión 7, con indicadores de unidades (`<prototipos locales>/rediseno-dimensiones/prototipo/`). Propuesta con sus diez decisiones: `<prototipos locales>/rediseno-dimensiones/index.html`.

Vara de cada etapa, textual: "La misma cifra de un indicador sale igual en la ficha, en un cruce de Analítica, en una lámina renderizada y en un bloque del tablero publicado, y cada pantalla se ve como en el prototipo versión 7."

## Decisiones que rigen

| # | Decisión | Fuente |
|---|---|---|
| 1 | La pestaña se llama Indicadores; las dimensiones son grupos y sus niveles se renombran por estudio | Propuesta, decisión 1 |
| 2 | Los nueve tipos salen juntos | Propuesta, decisión 2 |
| 3 | Las variables calculadas se crean en Indicadores; enmienda el ADR 0106 | Propuesta, decisión 3 |
| 4 | Basta una pregunta respondida para tener valor | Propuesta, decisión 4 |
| 5 | Índice compuesto por caso, con pesos | Propuesta, decisión 5 |
| 6 | Peso muestral siempre; la diferencia se mide antes de construir | Propuesta, decisión 6 |
| 7 | Metas y línea de base incluidas | Propuesta, decisión 7 |
| 8 | Solo atajos generales | Propuesta, decisión 8 |
| 9 | Fortalezas y debilidades las arma el analista con cuadrantes | Propuesta, decisión 9 |
| 10 | Precisión y consistencia interna en la última fase | Propuesta, decisión 10 |
| 11 | Indicadores de unidades dentro del modelo (base de unidades, promedio entre unidades, "Unidades y personas", "Matriz por unidad") | Gonzalo, 2026-12-01: "Sí, dibújalos" |
| 12 | Puntaje con la escala de cada pregunta, índices de índices con peso efectivo, porcentaje sobre un indicador, semáforo en degradado, letras de significancia, desviación estándar, regla de brechas relevantes | Prototipo versión 7, aprobado el 2026-12-01 |

## Ítems

| Ítem | Dónde vive | Estado | Cómo se comprobó |
|---|---|---|---|
| F0.1 Checklist y encargo del loop | Este documento | Hecho | Creado el 2026-12-01 |
| F0.2a Un bloque armado con "Sugerir bloques" promedia los códigos originales | `.dimensiones_sugerir_bloques` (`dimensiones_pane.R` ~163) devuelve las preguntas sin `r100_`; el asistente las guarda así (`Step3_Bloques.tsx` ~183) y `reporte_dimensiones_indices` (`indicador_dimensiones.R` ~368) promedia esas columnas crudas | Hecho: se quitó "Sugerir bloques" del asistente. Decisión de Gonzalo: "No quiero que sugiera bloques, quiero que el analista piense, como en gráficos, y que le demos las facilidades pero no hacerle el trabajo automático" | Proyecto del recetario, bloque con comp_1 a comp_3: con `r100_` da 69.44 (33.3 a 100); con los nombres que da la sugerencia, 4.75 (2 a 35.3), con el código 99 de 9 casos dentro del promedio. Script `f02.R` del scratchpad del loop |
| F0.2b El cálculo automático recodifica todas las listas de opción única, no solo las elegidas | `.dimensiones_construir` (`dimensiones_pane.R` ~518) usa todo lo que devuelve `.dimensiones_detectar_escalas`, que lista todas las listas | Decidido, se resuelve en F1 y F2 | Mismo proyecto, lista elegida "acuerdo" (16 preguntas): crea 25 columnas `r100_`, entre ellas `r100_sexo`, `r100_ciclo` y las de "si_no" y "satisf". Decisión de Gonzalo: "Que el analista pueda elegir". En el modelo nuevo cada indicador declara sus preguntas; el asistente actual queda como está hasta que Indicadores lo reemplace |
| F0.3 Cuánto cambian las cifras al usar siempre el peso | Panel de Analítica, matriz por unidad, fortalezas | Pendiente | |
| F0.4 Lectura de `s$dimensiones_config` que nadie escribe | `dashboard_dimensiones.R`, `dashboard_publish_permitido.R` | Pendiente | |
| F0.5 ADR del modelo de indicadores | `docs/adrs/` | Pendiente | Requiere aprobación de Gonzalo |
| F1 Motor: modelo, valor por caso, función única, unidades, migración, router y tests | `api/R/indicadores_*.R` | Pendiente | |
| F2 Creador en Analítica | `frontend/src/features/analitica/indicadores/` | Pendiente | |
| F3 Editor de láminas | Gráficos | Pendiente | |
| F4 Tablero con indicadores y gráficos de resumen | Dashboard | Pendiente | |
| F5 Extensiones | Entre bases, precisión, consistencia | Pendiente | |
