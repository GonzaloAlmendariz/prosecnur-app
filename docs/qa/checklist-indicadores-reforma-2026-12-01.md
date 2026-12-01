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
| 4 | Basta una pregunta respondida para tener valor (reemplazada por la 13) | Propuesta, decisión 4 |
| 5 | Índice compuesto por caso, con pesos | Propuesta, decisión 5 |
| 6 | Peso muestral siempre; la diferencia se mide antes de construir | Propuesta, decisión 6 |
| 7 | Metas y línea de base incluidas | Propuesta, decisión 7 |
| 8 | Solo atajos generales | Propuesta, decisión 8 |
| 9 | Fortalezas y debilidades las arma el analista con cuadrantes | Propuesta, decisión 9 |
| 10 | Precisión y consistencia interna en la última fase | Propuesta, decisión 10 |
| 11 | Indicadores de unidades dentro del modelo (base de unidades, promedio entre unidades, "Unidades y personas", "Matriz por unidad") | Gonzalo, 2026-12-01: "Sí, dibújalos" |
| 12 | Puntaje con la escala de cada pregunta, índices de índices con peso efectivo, porcentaje sobre un indicador, semáforo en degradado, letras de significancia, desviación estándar, regla de brechas relevantes | Prototipo versión 7, aprobado el 2026-12-01 |
| 13 | Cobertura mínima por caso: la mitad de las preguntas o componentes, explícita y configurable por indicador; reemplaza la decisión 4 | Gonzalo, 2026-12-01: "La mitad, pero debe ser explícito y configurable" |
| 14 | La base de unidades (rol, clave unidad-persona, avisos de claves que no calzan) se construye al final con su propio ADR | Gonzalo, 2026-12-01: "Al final, con ADR propio" |
| 15 | El analista arma la estructura: sin bloques sugeridos ni recodificación automática de todas las listas | Gonzalo, 2026-12-01 |
| 16 | Una suma con preguntas sin responder, por encima de la cobertura mínima, se prorratea: lo respondido llevado al total de preguntas (por sus pesos). El conteo de condiciones no se prorratea | Gonzalo, 2026-12-01: "Prorratear" |
| 17 | Las letras de significancia de los indicadores usan la misma regla que Cruces; el ajuste por tamaño efectivo, si se hace, va para toda la app con su propio ADR | Gonzalo, 2026-12-01: "Una regla para todo" |
| 18 | Una sola dimensión vacía a la vez: "Agregar dimensión" lleva a la que no tiene nombre ni indicadores en vez de crear otra; una dimensión sin indicadores se puede quitar; dos dimensiones no pueden llamarse igual. Aplica al creador de F2 | Gonzalo, 2026-12-01, al ver infinitas "Dimensión nueva" en el prototipo: "¿se pueden crear infinitas dimensiones sin límite o advertencia?" |
| 19 | El constructor calcula el borrador sin guardarlo; guarda solo con "Listo" y "Cancelar" deja todo como estaba | Gonzalo, 2026-12-01: "Vista previa sin guardar" |
| 20 | Al cambiar la definición de un indicador migrado se quita "antes daba X"; editar nombre o presentación lo conserva | Gonzalo, 2026-12-01: "Quitarla al editar" |
| 21 | Tope de consumo del loop sube a 18 % semanal | Gonzalo, 2026-12-01 |

## Ítems

| Ítem | Dónde vive | Estado | Cómo se comprobó |
|---|---|---|---|
| F0.1 Checklist y encargo del loop | Este documento | Hecho | Creado el 2026-12-01 |
| F0.2a Un bloque armado con "Sugerir bloques" promedia los códigos originales | `.dimensiones_sugerir_bloques` (`dimensiones_pane.R` ~163) devuelve las preguntas sin `r100_`; el asistente las guarda así (`Step3_Bloques.tsx` ~183) y `reporte_dimensiones_indices` (`indicador_dimensiones.R` ~368) promedia esas columnas crudas | Hecho: se quitó "Sugerir bloques" del asistente. Decisión de Gonzalo: "No quiero que sugiera bloques, quiero que el analista piense, como en gráficos, y que le demos las facilidades pero no hacerle el trabajo automático" | Proyecto del recetario, bloque con comp_1 a comp_3: con `r100_` da 69.44 (33.3 a 100); con los nombres que da la sugerencia, 4.75 (2 a 35.3), con el código 99 de 9 casos dentro del promedio. Script `f02.R` del scratchpad del loop |
| F0.2b El cálculo automático recodifica todas las listas de opción única, no solo las elegidas | `.dimensiones_construir` (`dimensiones_pane.R` ~518) usa todo lo que devuelve `.dimensiones_detectar_escalas`, que lista todas las listas | Decidido, se resuelve en F1 y F2 | Mismo proyecto, lista elegida "acuerdo" (16 preguntas): crea 25 columnas `r100_`, entre ellas `r100_sexo`, `r100_ciclo` y las de "si_no" y "satisf". Decisión de Gonzalo: "Que el analista pueda elegir". En el modelo nuevo cada indicador declara sus preguntas; el asistente actual queda como está hasta que Indicadores lo reemplace |
| F0.3 Cuánto cambian las cifras al usar siempre el peso | Panel de Analítica (sin peso), matriz por unidad (promedio de promedios), Dashboard anterior | Hecho | Ningún proyecto de referencia tiene ponderación. Se usó el del recetario (172 casos) con un peso de prueba calibrado por ciclo a 30, 25, 15, 12, 10 y 8 %. Totales sin peso, con peso y promedio de promedios por ciclo: Competencias 68.85, 69.21 y 68.81; Gestión 62.86, 62.86 y 62.85; Servicios 61.21, 62.50 y 61.73; índice general 64.31, 64.86 y 64.46. La mayor diferencia es 1.29 puntos (Servicios con peso). Dentro de cada ciclo no cambia, porque el peso es constante en el grupo. Script `f03.R` del scratchpad del loop |
| F0.3b El Dashboard anterior no pondera las dimensiones | `.dim_safe_weights` (`indicador_dimensiones_shared.R` ~409) solo usa el atributo `var_peso`, que la ponderación de Analítica no fija; solo Fortalezas (`.foda_compute_stats`, ~1015) cae a la columna `peso` | Hallado | Con la columna `peso` en la base, `.dim_safe_weights` devuelve todos los pesos en 1. Corrige el diagnóstico de la propuesta, que decía "con peso en el Dashboard" |
| F0.4 Lectura de `s$dimensiones_config` que nadie escribe | `dashboard_dimensiones.R` ~37 y ~45, `dashboard_publish_permitido.R` ~120 | Hecho, se resuelve al retirar el Dashboard anterior (F4) | Ninguna línea de `api/R` ni del frontend lo escribe; el cálculo guarda `rp_dim_config`. Consecuencias, leídas en el código y sin reproducir: la clave de la caché del Dashboard anterior no cambia cuando cambia la configuración (solo con filas, columnas y color), ese Dashboard arma su estructura con `reporte_dimensiones_config(s$rp_dim)` y no con la del asistente, y la publicación no suma columnas de dimensiones por esa vía |
| F0.5 ADR del modelo de indicadores | `docs/adrs/0153-los-indicadores-se-definen-una-vez-y-se-usan-por-referencia.md` | Hecho: aceptado por Gonzalo el 2026-12-01 ("Aprobado, sigue al motor") | Dos revisiones independientes el 2026-12-01: contratos (cuatro bloqueos: clave propia de primer nivel, capacidad del `.pulso`, materialización del valor por caso, listas cerradas del tablero y el paquete) y metodología (aprobado con supuestos: cobertura por caso, letras con tamaño efectivo, filtro de unidades, mínimos por tipo). Todo incorporado al ADR; las dos decisiones que abrieron las tomó Gonzalo (13 y 14) |
| F1.1 Clave `indicadores` con revisión y capacidad del `.pulso` | `indicadores_modelo.R` | Hecho, `8cbe8f379` | Verificador independiente: 178 propias, 473 del área; guard de revisión roto da 17 fallos |
| F1.2 Valor por caso de los nueve tipos, cobertura, prorrateo, orden por dependencias | `indicadores_caso.R`, `indicadores_caso_validar.R` | Hecho, `6a541a7cb` | Verificador independiente: 733 del área; borde de cobertura roto da 14 fallos |
| F1.3 Función única de resumen con peso, mínimos y letras de Cruces | `indicadores_resumen*.R` | Hecho, `a599ae8fd` | Verificador recalculó a mano porcentaje, mediana, promedio y desviación ponderados: iguales; 4455 con Cruces |
| F1.4 Migración de Dimensiones y variables calculadas | `indicadores_migracion.R` | Hecho, `4cd73e495` | Sin peso, las cifras migradas igualan las anteriores en el recetario y la auditoría; el bloque de "Sugerir bloques" pasa de 4.75 a 69.44 |
| F1.5 Router, escritura conjunta y contrato HTTP | `router_indicadores.R`, `indicadores_servicio.R`, `indicadores_escritura.R` | Hecho, `70dea250b` | Verificador: 1609 del área, contrato HTTP 28. La creación en Carga sigue abierta hasta F2 |
| F2.1 Catálogo y ficha de lectura | `frontend/src/features/analitica/indicadores/`, `frontend/src/api/indicadores.ts` | Hecho, `67377ee7d` | Verificador: tsc 0, gate analitica 134 archivos y 1824 tests, redacción sin hallazgos. Fiel al prototipo con diferencias menores (sin botones de edición por ser lectura; puntajes sin "puntos" porque la migración no declara unidad). Sin ver en pantalla: aviso "Ahora usa el peso del estudio" (el recetario no pondera; cubierto por test) |
| F2.2a Galería, constructor y edición | `frontend/src/features/analitica/indicadores/` | Hecho, `d792af982` | Verificador: tsc 0, gate analitica 135 archivos y 1849 tests, ui-quick-check 30 capturas sin hallazgos. Fiel con diferencias menores salvo 07 (condición de base, falta en el motor). Pendientes para F2.2c: autoguardado se reemplaza por vista previa; `especiales` de neto y clasificación se pierde al editar; guardar al salir de la pestaña; recapturar 06 y 09 |
| F2.2b Motor: vista previa, distribución, condición de base, cierre de Carga | `api/R/indicadores_vista_previa.R`, `_resumen_distribucion.R`, `_base_condicion.R`, `_preparar.R`, `base_variables_cierre.R` | Hecho, `cf52ce061` | Verificador: área indicadores 1405 pass, carga 2245 tests, tsc 0, audit sin congelados crecidos. Vista previa no escribe (test de foto antes y después). Carga: crear calculada da 410, borrar la de un indicador 409. Sin ver en pantalla: enlace "Nuevo indicador" desde Carga. Código muerto por confirmar (gate 3): `CalculadaEditor.tsx`, `PANEL_CALCULADA`, `guardarCalculada*` |
| F2.2c Constructor sobre la vista previa | `frontend/src/features/analitica/indicadores/` | Hecho, `b0a65c726` | Verificador: tsc 0, gate analitica 1856 de 1857 (el rojo es `tablasDelKit` por `TraspasoAMonitoreo.tsx`, archivo sin versionar de otra sesión), quick-check 30 capturas sin hallazgos. Cancelar no escribe y Listo hace un PUT (recorrido real). Vista previa 100 a 550 ms en 172 casos. 07 pasa a fiel. Hallazgo: abrir la pestaña en un proyecto con Dimensiones o calculadas migrables lo marca "sin guardar" (la migración escribe) | Guardar solo con "Listo", "Cancelar" deja todo como estaba; histograma y terciles; condición de base |
| F2.3 Matriz y Análisis | mismo feature | A medias, sin verificar ni commitear | Detenido el 2026-12-01 al llegar al tope de consumo (18 %). En el árbol: `VistaMatriz.tsx`, carpeta `analisis/` (unas 2000 líneas) y ediciones en `PestanaIndicadores.tsx`, `store.ts`, `ResultadoDelIndicador.tsx`, `modeloDeIndicadores.ts`, `ConstructorDeIndicador.tsx`, `panelesAnalitica.ts`. El reporte del agente no llegó: hay que correr tsc, tests del feature y capturas antes de commitear | Capturas 14 a 17 |
| F2.4 Retiro del asistente de Dimensiones | `dimensiones/`, `panes/DimensionesPane.tsx` | Bloqueado | Borrado: exige confirmación de Gonzalo (gate 3) |
| F3 Editor de láminas | Gráficos | Pendiente | |
| F4 Tablero con indicadores y gráficos de resumen | Dashboard | Pendiente | |
| F5 Extensiones | Entre bases, precisión, consistencia | Pendiente | |
