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
| 6 | Fase 4: Validación, limpieza en cascada, Analítica, Gráficos y Tablero por variable; comparaciones solo entre bases principales; una tabla elegida se lee como su encuesta | motores por sección, `session_store.R` | En curso: 4a.2, 4a.3 y frecuencias de 4a.4 hechos (ver diseño abajo). Gráficos y Tablero en espera por orden del orquestador (trabajo sin commitear de otra sesión). La regla de base activa se movió aquí: `test-analitica-cruces-preview.R`, `test-analitica-repeats.R` y `test-dashboard-tablero-resolver.R` eligen la tabla como base activa para analizar sus preguntas |
| 7 | Fase 5: libro relacional, nombres de entregables y modo público por `rol` | entregables, `graficos_share.R` | Hecho en parte (6ae2d5cf8): la tabla se nombra con el rótulo del grupo, la encuesta sin sufijo de base cuando es la única y el ZIP de una encuesta con sus tablas sin "por base" (en ACNUR: `Frecuencias.xlsx`, `Frecuencias_Evaluacion_de_la_atencion.xlsx`, `Frecuencias.zip`); el libro relacional ya era la única base Excel; un plan de gráficos compartido se aplica a las encuestas. Falta: el modo público, que solo publica el Tablero y espera a 4c |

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

## Diseño de la fase 4 (escrito antes de tocar código)

Cómo se comprobó el punto de partida: lectura de `router_analitica.R` (2026-12-02). Analítica resuelve su base con
`estudio_active_base()` en `.analitica_single_base_meta` (~484), `.analitica_scoped_base` (~2376) y `.load_rp_data`
(~2217, con caché por fuente). Las preguntas del repeat se ocultan en la encuesta con `.analitica_repeat_phantom_names`
(`analitica_repeats.R:42`); la tabla "Variables de la base" sale de `GET /api/analitica/data-review`
(`.analitica_data_review_payload`, ~2878).

Mecanismo: el mismo de Codificación. Una tabla de trabajo con alcance de pedido decide la fuente cuando el pedido
nombra una pregunta del repeat; la base activa del estudio no cambia. No se hace que `estudio_active_base()` lea la
tabla de trabajo (16 archivos la usan, entre ellos el aplicar de Codificación, que guarda y restaura la activa: la
tabla quedaría guardada como activa). Analítica usa una función propia, `estudio_base_de_trabajo(sid)`.

| Paso | Qué | Dónde | Prueba que lo cierra |
|---|---|---|---|
| 4a.1 | Descartado: la caché de Analítica (`analitica_rp_data`, `.analitica_source_cache_key`) está atada a la base activa. La lectura usa las fuentes ya preparadas de todo el estudio (`.load_rp_sources`) y la configuración de la tabla (`.analitica_cfg_para_base`) | `analitica_tablas_dependientes.R` | ver 4a.2 y 4a.3 |
| 4a.2 | "Variables de la base" de la encuesta suma las del repeat con su unidad | `GET /api/analitica/data-review` | Hecho (4a9d33368): en ACNUR `srv_satisfaccion` 868 de 868, `srv_legal_resolucion` 375 de 868, sección "Evaluación de la atención", nota "Grupo que se repite"; captura revisada |
| 4a.3 | Etiquetas e inclusión de una pregunta del repeat se guardan en la configuración de la tabla | `POST /api/analitica/config` | Hecho (4a9d33368): pasa a la tabla solo lo que cambió en el guardado; lo que la tabla ya tenía se conserva (caso del verificador como test). Medido con `srv_temas`, la selección múltiple real del grupo en ACNUR (2026-12-03): con configuración global la tabla lee la misma configuración, así que no hay reparto que medir; la vista previa de Frecuencias la dejaba "fuera del archivo" porque llega solo con columnas de opción (`srv_temas.legal`), corregido: 9 tablas por servicio, ACNUR con 372 registros que marcaron algún tema (igual al conteo directo). Supuestos (revisor-metodologico): la base es la de los registros del servicio que marcaron alguna opción, los porcentajes no suman 100 y las opciones llegan como 0/1; un valor como "TRUE" no se reconoce |
| 4a.4 | Vista previa de frecuencias y cruces de una pregunta del repeat, abierta por servicio (D1) y con su base | previews de Analítica, `entregables_repeats.R`, `analitica_repeats_grano.R` | Frecuencias hecho: aperturas por código de servicio, título con el servicio, base de cada pregunta = registros del servicio que la respondieron ("ACNUR, 372 registros de 372 encuestados"), en la vista previa `base.de` = registros del servicio con unidad "registro". Cruces hecho (f36f84c47, 2026-12-03): la pregunta del repeat se cruza en su tabla con una tabla por servicio, nunca con los servicios juntos; cada tabla lleva su servicio, sus registros y encuestados (diseño recalculado con las filas del servicio) y el servicio en el pie; los registros sin servicio van en su propia tabla. En ACNUR real, `srv_satisfaccion` por `timing`: 9 servicios, 372 + 179 + 149 + 106 + 26 + 19 + 11 + 5 + 1 = 868 registros. revisor-metodologico aprobó con supuestos (abajo). Falta: la lista de preguntas de Cruces no ofrece las del grupo porque `/api/analitica/variables` no las trae (comprobado en ACNUR: 48 variables, ninguna `srv_satisfaccion`); hoy solo se cruzan pidiéndolas por nombre |
| 4b | Gráficos: variables y láminas de la encuesta incluyen las del repeat | Gráficos | Backend hecho (7a467d487): con la encuesta activa el plan ACNUR abre las preguntas del repeat por servicio (filtro `current_code`), con el nombre del servicio desde la lista del formulario y base por servicio. PPT real renderizado y leído (6 láminas: secciones ACNUR y Otra organización; orientación legal ACNUR 250 respuestas (67.2%), satisfacción ACNUR 372, otra organización 15 y 26). Gate de gráficos acotado 1239 pass, 0 fail. Frontend hecho (2026-12-03): con la encuesta elegida, el selector de preguntas lista las del grupo en el lugar que les da el instrumento, marcadas "Grupo que se repite" y contadas en registros; la pastilla de la pregunta elegida dice "Grupo que se repite" y no `rep_servicios`; las columnas que la tabla copia de la encuesta (`testreal`) no se listan dos veces; el inspector de una lámina por servicio dice "Servicio: ACNUR". Visto en la copia de ACNUR PDM a 1440x1000 y 1280x720 (14 preguntas `srv_*`, satisfacción 868 registros). Las fichas de "Excluir respuestas" cuentan sobre la base de la lámina (346f784e8): en satisfacción ACNUR, 1 + 2 + 13 + 116 + 240 = 372, antes 549 en una sola ficha. El pie "Base: 868" lo cerró ACNUR (9c2f3380d). Falta: las decisiones de abajo |
| 4c | Tablero: catálogo de variables de la encuesta con las del repeat | `dashboard_tablero_bases*.R` | test del resolvedor |
| 4d | Validación desde la encuesta; limpieza en cascada (D4) y base limpia promovible con tablas | `limpieza_tablas_dependientes.R`, `limpieza_decision_engine.R`, `explorador_repeats.R` | Cascada hecha (cc072ec0e): al cerrar la encuesta, sus tablas se promueven podadas de los encuestados excluidos; revertir las devuelve. Explorador con etiquetas de la lista (23d8a62f4). Gate de validación 2454 pass, 0 fail. revisor-metodologico aprobó con supuestos (abajo). La cascada se ve en la app (2026-12-03): "Lista para análisis" dice por tabla cuántos registros salen (en la copia de ACNUR, con 4 encuestados excluidos: "Salen 8 registros de los encuestados excluidos; quedan 860 de 868") y avisa los registros sin encuesta; la tabla se nombra con el rótulo del grupo en el formulario ("Evaluación de la atención"), visto a 1440x1000 y 1280x720. Los 13 fallos de `payloadDeRegla.test.tsx` en el gate de Validación son previos: fallan igual con los archivos de este paso devueltos a HEAD. Falta: el explorador por pregunta del repeat desde la encuesta |
| 4e | Comparaciones solo entre encuestas, con un test que recorre a los consumidores | `estudio_sin_tablas` en serie armonizada (orden por defecto), panel longitudinal y emparejado; tarjetas entre públicos ya se abstienen | Hecho en parte: `test-comparaciones-solo-encuestas.R`. Mancuerna hecha (7bc29ac5a y su corrección): sin bases elegidas ya no contrasta una encuesta con su tabla, y un tema con refs explícitas de una encuesta y su tabla se rechaza; la guarda es la del estudio (`estudio_es_tabla_dependiente`, que Gráficos adjunta a sus fuentes). Falta: comparar bases del Tablero (`dashboard_tablero_comparar_bases.R`, paso 4c); el test ya es un escaneo (2026-12-03): todo archivo de comparación que enumera las bases del estudio pasa por una guarda; encuentra 7 consumidores y un caso sintético sin guarda lo pone rojo |
| 4f | La tabla elegida se lee como su encuesta; se quita `conTablas` | `session_store.R`, selector | Hecho en lo que toca a los selectores (2026-12-03): el catálogo de Analítica trae las preguntas del grupo con `con_tablas=1` y Frecuencias y Cruces las ofrecen, con todas sus tablas por servicio (e91d5b348); Explorar de Validación las lista y las lee en su tabla, con el corte por servicio solo para ellas (2b1cc141f); Validación, Analítica y Gráficos ya no ofrecen la tabla (bf4e60133). Visto en ACNUR a 1440x1000 y 1280x720. Falta: la lectura de una tabla activa como su encuesta en `session_store.R`, que espera al Tablero (4c), todavía basado en la tabla; con la lista de Explorar acotada a un servicio, el título dice "Variables de ACNUR" aunque incluye las de la encuesta |

## Riesgos anotados al cerrar 4a.4 (verificador, 2026-12-02)

- Tablero: `dashboard_tablero_resolver.R:255` usa las aperturas `<var>__svcNN`, cuyo número sale del orden por frecuencia. Al agrupar por código ese orden cambia: un bloque guardado que apunte a `p__svc05` mostraría otro servicio. La fragilidad ya existía; revisar en un `.pulso` con tablero sobre la tabla antes de 4c.
- Codebook: el título de cada apertura repite el servicio ("ACNUR, ¿… con ACNUR?") y usa raya; corregir con la nota por apertura.
- Explorador de Validación (`explorador_repeats.R:307`) busca las etiquetas en el `calculate` directo y en ACNUR no las encuentra; usar `.repeat_conductor_de_seleccion` en 4d.
- Dos códigos con la misma etiqueta en la lista se juntarían en una apertura (riesgo bajo).

## Supuestos de la fase 4 (revisor-metodologico, 2026-12-02)

- El peso de la persona se copia a cada registro y no se recalibra; el estimador es el % de registros, no el % de personas.
- Letras de diferencias en una tabla del repeat: Rao-Scott con el conglomerado heredado cuando la regla del estudio lo declara (vale si las personas están anidadas en él); si no, sandwich por persona con mínimo de 8 personas.
- Las personas se cuentan por `_submission__id` y, si falta, por `_parent_index` (que solo es único dentro de una descarga).
- Pendientes menores: marca de base chica en aperturas de 1 a 5 registros; raya en las etiquetas del codebook; un test de `base.de` con dos servicios; rótulo de una "otra" sin etiqueta en la lista (hoy su código).

## Decisiones tomadas en el paso 4d (para revisión de Gonzalo)

- Un registro de la tabla cuya llave no está en la encuesta de origen se conserva y se cuenta (`n_sin_encuesta` en el linaje de la tabla); no se borra porque no es de un encuestado excluido. El filtro de universo sí los saca: si se prefiere ese criterio, es un cambio de una línea.
- La tabla parte de su base vigente: si ya tenía una limpieza propia, la cascada se encadena encima y revertir la encuesta le devuelve su limpieza propia.
- Mientras rija la cascada, la tabla no se cierra por su cuenta (E_LIMPIEZA_TABLA_EN_CASCADA): hay que revertir la encuesta, cerrar la tabla y volver a cerrar la encuesta.
- Si la encuesta de origen no se puede leer o falta la llave de enlace, la promoción queda bloqueada con motivo, como antes; nunca se poda a ciegas.
- `n_casos_antes` de la tabla es el de su base vigente; si tenía limpieza propia, lo recibido queda en `limpieza_propia$n_casos_antes`.

## Pendientes del paso 4b (revisor-metodologico, 2026-12-03)

- Decisión pendiente de Gonzalo: la nota de base de las láminas del repeat dice "250 respuestas (67.2%) - ACNUR"; el revisor propone decir la unidad y el denominador ("250 registros de 372 (67.2 %), ACNUR"), como Analítica. Toca el formato de nota del perfil ACNUR (`graficos_acnur_report.R`, `graficos_base_elegible.R`), por eso no se cambió.
- Supuesto: las láminas del repeat no llevan pesos ni letras de diferencias; si se agregan, deben agrupar por persona (ADR 0030).
- Marca de base chica: ya existe en el motor de láminas con el umbral del estudio (ajuste del informe "Casos junto al porcentaje", `casos_junto`, 30 por defecto; `graficos_casos_junto.R`, `lamina_escala.R`). Falta confirmar con un render que una lámina por servicio la recibe con los registros del servicio; esos archivos son del área de ACNUR.
- Solo el perfil ACNUR abre el repeat por servicio; el perfil estándar todavía lo junta (pendiente de decidir si se generaliza).
- Tests que faltan: suma de barras igual al n de la nota; servicio con 1 registro.
- Resuelto (346f784e8): las fichas de "Excluir respuestas" y Corte piden sus categorías con los filtros de la lámina. Supuestos (revisor-metodologico): las fichas cuentan registros sin ponderar; cuentan los registros con una opción de la lista, que puede ser menos que la base de la lámina; un filtro sobre una columna ausente se avisa (`filtro_sin_columna`).
- Supuestos del cruce por servicio (revisor-metodologico, 2026-12-03): la corrección de comparaciones múltiples es por tabla de servicio; `inference_ok` y su motivo se heredan del diseño de la tabla entera, aunque el mínimo de encuestados de las letras sí se recalcula; un `base_por_pregunta` propio del estudio manda sobre el pie por servicio.

## Perfil estándar de Gráficos (2026-12-03)

- Todo perfil abre el repeat por servicio con la encuesta activa (antes solo el ACNUR): sección por servicio con su etiqueta de la lista, filtro `current_code`, la nota de siempre del perfil y la base que calcula el render sobre las filas del servicio. PPT real del perfil estándar sobre ACNUR PDM leído: satisfacción ACNUR 65 % y 31 %, otra organización 73 % y 23 %; orientación legal ACNUR sí 36 %, pendiente 61 %, no 3 %. El empaque estándar pone dos gráficos por lámina cuando hay más de una pregunta.
- Defectos del render estándar anotados, no tocados (motor de láminas): el subtítulo de la lámina narrativa muestra `${current_label}` y la fila de la barra apilada dice "Rep_servicios".
- Decisión revisable: una tabla declarada a mano como periodo de la serie armonizada sigue rechazándose con su motivo (E_ARMONIZADA_PERIODO_REPEAT); el filtro solo actúa sobre el orden por defecto.
