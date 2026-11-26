# Gráficos de resumen y agrupadores en el tablero

Tipo: Diseño de funcionalidad
Estado: Vigente
Fecha: 2026-11-25
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Versión 1, 25 de noviembre de 2026. Prototipo en `<prototipos locales>/revamp-resumen/` (estudio ficticio, cifras sintéticas).

Pedido: traer al tablero (ADR 0151, `tablero/v1`) los diez tipos de resumen del editor de Gráficos que el tablero no tiene, con la cifra salida del mismo cálculo y sin una segunda definición. Los tres que más faltan son Brecha entre grupos, Barras agrupadas y Pregunta filtro y subpregunta.

## 1. El porcentaje que dibujan hoy

Antes de las fichas, el hallazgo que decide el alcance: el porcentaje de "Satisfecho o muy satisfecho" (o de cualquier conjunto de respuestas) no se calcula igual en Gráficos y en el tablero.

| Dónde | Función | Denominador | Peso |
|---|---|---|---|
| Tablero (todas sus consultas) | `freq_table_spss` y `.cruces_tabla_archivo` vía `.tablero_calcular_consulta` (`dashboard_tablero_resolver.R`), suma de opciones en `.tablero_grupos_resolver` (`dashboard_tablero_agrupaciones.R`) | Quienes respondieron, con la regla de códigos especiales del estudio (la de Frecuencias y Cruces) | Sí |
| Panorama, Fortalezas, Brecha, Matriz | `.radar_mb_pct` (`graficos_radar_multibase.R:31`) | Toda respuesta no vacía: "No sabe" y "No responde" quedan dentro | Sí |
| Puntos comparativos | `.puntos_comparativos_calcular` (`graficador_puntos_comparativos.R:206`) | Respuestas válidas menos las opciones excluidas en el gráfico | Sí, con su propio resolutor de pesos (`.puntos_comparativos_pesos`) |
| Total y línea por nivel | `.lineas_nivel_pct` (`graficos_lineas_nivel.R:201`) | Casos del nivel sin 90 ni 94 a 99 ni rótulos de "No sabe" | Sí |
| Multiapiladas y Barras agrupadas | `freq_table_spss` con `.calculos_pct_exacto` (`graficos_calculos_gobernados.R:110`) | El de Analítica, tras las exclusiones de la lámina | Sí |
| Cobertura | `.cobertura_casos` (`graficos_cobertura_plan.R:77`) y `.espec_cobertura` (`graficador_cobertura.R:80`) | Casos sobre el padrón declarado | No |

Consecuencia: en una pregunta con "No sabe", la brecha de Gráficos y la barra del tablero dan cifras distintas para el mismo grupo. Traer el cálculo de Gráficos tal cual al tablero metería esa segunda definición dentro del tablero. La pregunta 1 lo resuelve.

Palabras con dos o tres significados:

| Palabra | Significados |
|---|---|
| Brecha o diferencia | En Brecha entre grupos, el primero menos el segundo, restando cifras ya redondeadas (`graficador_dumbbell.R:175`). En la regla de "mayor diferencia", el valor absoluto (`graficos_regla_preguntas.R:235`). En Cobertura por categorías, porcentaje de la muestra menos porcentaje del universo (`.cobcat_base`). |
| Cobertura | En Gráficos, tasa de respuesta (casos sobre padrón) o, en su variante, muestra frente a universo. En el mapa del tablero, la proporción de la muestra que cae en cada área (`dashboard_tablero_geo.R:27`). |
| Top Two Box | En Panorama y Brecha, códigos del corte sobre respuestas no vacías. En Multiapiladas se suma dentro del dibujo (`graficar_barras_apiladas`, `graficador_barras_apiladas.R:2796`) sobre columnas ya filtradas. |

En el tablero cada cifra nueva lleva un rótulo que no se cruce con estas: "Diferencia en puntos" y "Tasa de respuesta".

## 2. Fichas

### Brecha entre grupos (`p_dumbbell`), prioritario

| | |
|---|---|
| Qué es y cuándo se usa | Una fila por pregunta de una batería, un punto por grupo unidos por un hilo, ordenadas por la diferencia. Sirve para ver dónde se separan dos grupos o dos públicos. Dos versiones: Aperturas por grupo (un público abierto por una pregunta) y Contraste de públicos (la misma batería en 2 a 4 bases). |
| Preguntas que recibe | Preguntas de escala (`.regla_preguntas_es_escala`, `graficos_regla_indicadores.R:85`) y una pregunta de comparar con 2 a 4 grupos, o 2 a 4 bases. |
| Cifra, base, denominador y nivel | Porcentaje del indicador (por defecto Top Two Box) dentro de cada grupo o público, con peso. Denominador: respuestas no vacías de esa pregunta en ese grupo. Nivel: grupo o público. Diferencia en puntos: primero menos segundo, sobre las cifras redondeadas. Grupo chico: con menos de 30 casos solo se informa en el pie (`graficos_dumbbell_grupo_chico.R:10`). |
| Función de Gráficos | Aperturas: `.dumbbell_grupos_datos` (`graficos_dumbbell_grupos.R:20`). Contraste: `.radar_mb_datos` (`graficos_radar_multibase.R:219`). Ambas sobre `.radar_mb_pct`. Orquesta `.render_dumbbell` (`graficos_ola4_plan.R:869`). |
| Cómo entra al tablero | Forma nueva de "Comparar por" para batería, escala y barras, junto a Puntos, Lista y Mapa de calor (`escenas/formaComparada.ts`). Es la forma Puntos (`bloques/comparado/PuntosPorGrupo.tsx`) con tres cambios: hilo entre el menor y el mayor, orden por diferencia y columna de diferencia. Contraste de públicos usa la comparación de bases que ya existe (`dashboard_tablero_comparar_bases.R`, bloque `CompararBases.tsx`). |
| Qué admite | Comparar por una pregunta (es su razón de ser); reparto Gráfico, Ambos y Tabla como en Puntos; las tres animaciones (sin comparar a comparado: cada punto sale de la raya del total; de una pregunta de comparar a otra: los puntos pasan por el tono neutro y las filas se reordenan); foco; recorridos; paquete. |
| Qué viaja en el paquete | Lo mismo que una batería comparada: por estado de filtro, cada pregunta partida por la de comparar (consulta por partes) y la diferencia ya calculada por el motor. |
| Qué falta en el motor | La diferencia entre dos grupos como campo del resultado (hoy el tablero publica la de cada grupo frente al resto, en la tarjeta de diferencias de `dashboard_tablero_diferencias.R`, y la de cada grupo frente al total); el indicador por pregunta (pregunta 2); la regla de 2 a 4 grupos (pregunta 4). |

### Barras agrupadas (`p_barras_agrupadas`), prioritario

| | |
|---|---|
| Qué es y cuándo se usa | Una pregunta, una barra por grupo en cada respuesta. Es el cruce más común de un informe. |
| Preguntas que recibe | Una pregunta de opción única o múltiple y una pregunta de comparar opcional (`usa` del catálogo). No recibe varias preguntas. |
| Cifra, base, denominador y nivel | Porcentaje de cada respuesta dentro de cada grupo, con peso. Denominador: total del grupo en la tabla de Analítica. Base sin peso (`.plan_base_de_tab`, `reporte_plan_base_casos.R:37`). Letras de significancia opcionales (`.graficos_sig_aplicar`). |
| Función de Gráficos | `.render_barras_agrupadas` (`reporte_plan_ppt.R:5174`) sobre `.plan_freq_tabla` y `freq_table_spss`. El archivo `graficador_barras_agrupadas_cruce.R` solo decide colores, rótulos y grosor. |
| Cómo entra al tablero | Ya existe con otro nombre: bloque Barras o Respuesta múltiple con "Comparar por", en la forma Barras pegadas (`formaComparada.ts`, regla `deOpciones`). Usa el mismo `freq_table_spss`, así que no hay segunda definición. Lo que falta es poco: fijar la forma pegadas (hoy la regla pasa a Puntos o Mapa de calor desde el cuarto grupo) y, si se pide, las letras de significancia. |
| Qué admite | Todo lo que ya admite Barras comparado: tres animaciones, foco, recorridos, paquete. Reparto: no aplica en pegadas, porque la cifra va junto a cada barra. |
| Qué viaja en el paquete | Ya viaja: la tabla de Cruces por estado de filtro. |
| Qué falta en el motor | Nada para la cifra. Para las letras, exponer en el resultado del cruce lo que ya calcula `.graficos_sig_aplicar`. |

### Pregunta filtro y subpregunta (`p_filtro_subpregunta`), prioritario

| | |
|---|---|
| Qué es y cuándo se usa | La pregunta que abre un salto y, al lado, la subpregunta que solo contestan quienes lo habilitan, unidas para que se lea la base. En Gráficos no sale en el selector (`en_selector: false`): se arma desde la regla de dependencias. |
| Preguntas que recibe | Una pregunta filtro de opción única, las respuestas que habilitan y la subpregunta (o un dependiente). |
| Cifra, base, denominador y nivel | Filtro: porcentaje de cada respuesta sobre quienes la respondieron. Subpregunta: porcentaje sobre quienes respondieron lo que habilita, no sobre el total (`.fsub_elementos`, `graficos_filtro_subpregunta.R:123`, que fija `filtros_sub[[var_filtro]] <- codigos`). Un dependiente de otra base (repeat) no se filtra (línea 70). Avisa las respuestas fuera del salto (`.fsub_fuera_del_salto`, línea 88). |
| Función de Gráficos | `.fsub_elementos` arma las dos piezas; las cifras las pone el render normal de barras agrupadas o apiladas (`freq_table_spss`). Render: `.render_filtro_subpregunta` (línea 170). |
| Cómo entra al tablero | Bloque nuevo de dos partes: la filtro y la subpregunta con su filtro fijo (el tablero ya tiene filtro fijo de bloque, `filtro_fijo_prevalece` en `dashboard_tablero_resolver.R`). Entre las dos, un puente desde la respuesta que habilita, y bajo el enunciado de la subpregunta su base: "Solo quienes respondieron "Sí": 486 casos (39.2 % del total)". En un tercio de ancho, la filtro pasa a una barra partida arriba y la subpregunta abajo. |
| Qué admite | Comparar por: las dos partes se comparan con la misma pregunta; cada grupo de la subpregunta lleva su propia base. Hasta 3 grupos, barras pegadas; con más, la filtro en barras apiladas por grupo y la subpregunta en mapa de calor, o el aviso de que no cabe. Animaciones, foco, recorridos y paquete como cualquier bloque por partes. Reparto: no. |
| Qué viaja en el paquete | Dos resultados por estado de filtro (filtro y subpregunta con su corte), la base de la subpregunta y el número de casos fuera del salto. |
| Qué falta en el motor | Un resultado de dos partes que publique la base de la subpregunta y el conteo fuera del salto con la función de Gráficos. |

### Panorama de públicos (`p_panorama`)

| | |
|---|---|
| Qué es y cuándo se usa | Una fila por público y un punto por pregunta, con la mediana del público y una referencia. Abre un resumen ejecutivo con muchas preguntas. |
| Preguntas que recibe | Batería de escala en uno o varios públicos, sin comparar. |
| Cifra, base, denominador y nivel | Porcentaje del corte por público y pregunta (`.radar_mb_pct`), con peso. La mediana y el conteo "bajo 60 %" salen de la especificación del dibujo (`.espec_panorama`, `graficador_panorama.R:30`). Nivel: público. |
| Función de Gráficos | `.panorama_datos` (`graficos_panorama_plan.R:88`). |
| Cómo entra al tablero | Bloque nuevo sobre la comparación de bases. La mediana y el conteo los publica el motor, no el dibujo. |
| Qué admite | Comparar por: no (las filas ya son públicos); filtro de página sí. Foco, recorridos y paquete. Animación de filtro: los puntos viajan. |
| Qué falta en el motor | Mediana y conteo bajo la referencia como campos; el indicador por pregunta. |

### Fortalezas y alertas (`p_fortalezas`)

| | |
|---|---|
| Qué es y cuándo se usa | Las preguntas más altas y más bajas de un público, en dos columnas con la misma escala. |
| Preguntas que recibe | Batería de escala de un solo público (aborta con más de una base, `graficos_fortalezas_plan.R:20`). |
| Cifra, base, denominador y nivel | Porcentaje del corte, con peso; regla `extremos` para elegir las n más altas y las n más bajas (`graficos_regla_preguntas.R:240`). Base del pie sin peso (`.dumbbell_casos`). |
| Función de Gráficos | `.fortalezas_datos` (`graficos_fortalezas_plan.R:60`) con `.regla_preguntas_ind_panorama` (`graficos_regla_indicadores.R:119`). |
| Cómo entra al tablero | Variante del Ranking: el ranking de la batería partido en dos columnas. Al filtrar, una pregunta puede cambiar de columna; el motor publica a qué columna va cada una. |
| Qué admite | Filtro sí; comparar no (son dos listas). Foco, recorridos y paquete. |
| Qué falta en el motor | La regla de extremos como parte del resultado. |

### Matriz de cuadrantes (`p_matriz_cuadrantes`)

| | |
|---|---|
| Qué es y cuándo se usa | Cada tema ubicado por dos indicadores, con las líneas del promedio de cada eje. |
| Preguntas que recibe | Pares de preguntas por tema, cada una con su corte y su base. El catálogo dice escala, pero `.matriz_cuadrantes_datos` no valida el tipo. |
| Cifra, base, denominador y nivel | Dos porcentajes por tema (`.radar_mb_pct`), con peso; promedios simples de los temas. |
| Función de Gráficos | `.matriz_cuadrantes_datos` (`graficos_matriz_cuadrantes.R:69`). |
| Cómo entra al tablero | Se cruza con los Cuadrantes del rediseño de Dimensiones aprobado el 2026-11-22, que la plantea como herramienta general de indicadores para láminas y tablero. El bloque Dispersión del tablero ubica grupos, no temas, así que no la cubre. Pregunta 7. |
| Qué admite | Filtro sí; comparar no. |
| Qué falta en el motor | Todo: hoy no hay consulta de dos indicadores por tema. |

### Puntos comparativos (`p_puntos_comparativos`)

| | |
|---|---|
| Qué es y cuándo se usa | Un indicador de una pregunta en 2 a 12 grupos, un punto por grupo sobre un eje de 0 a 100. |
| Preguntas que recibe | Una pregunta de opción única y una pregunta de comparar. |
| Cifra, base, denominador y nivel | Porcentaje del corte en cada grupo con su propio denominador (válidas menos las opciones excluidas) y su propio resolutor de pesos. |
| Función de Gráficos | `.puntos_comparativos_calcular` (`graficador_puntos_comparativos.R:206`). |
| Cómo entra al tablero | Ya existe con otro nombre: la Lista de una cifra comparada (`PuntosPorGrupo.tsx`, forma Lista: una fila por grupo, cifra y raya del Total). Falta solo que el bloque acepte el indicador de la pregunta. |
| Qué admite | Todo lo de la Lista: reparto, animaciones, foco, recorridos y paquete. |
| Qué falta en el motor | El indicador por pregunta; nada más. |

### Cobertura y participación (`p_cobertura`)

| | |
|---|---|
| Qué es y cuándo se usa | Por público, casos logrados, padrón, tasa de respuesta y meta. La lámina de metodología. |
| Preguntas que recibe | Las bases del estudio con su padrón y su meta (`padron: true`). La variante por categorías recibe además una variable. |
| Cifra, base, denominador y nivel | Casos sin peso tras los filtros; tasa = casos sobre padrón; sin padrón no hay tasa. Variante: porcentaje de la muestra sin 90, 94, 98 y 99 frente al del universo. |
| Función de Gráficos | `.cobertura_casos` (`graficos_cobertura_plan.R:77`) y `.espec_cobertura` (`graficador_cobertura.R:80`); variante `.cobcat_base` (`graficos_cobertura_categorias.R:160`). |
| Cómo entra al tablero | Bloque nuevo. El padrón no vive hoy en el tablero; pregunta 6. |
| Qué admite | Filtro no (la tasa es del estudio). Foco, recorridos y paquete; animación al cambiar de público. |
| Qué falta en el motor | Leer el padrón y la meta desde la misma fuente que Gráficos. |

### Total y línea por nivel (`p_lineas_nivel`)

| | |
|---|---|
| Qué es y cuándo se usa | El total de una pregunta arriba y, debajo, una línea por respuesta a lo largo de niveles ordenados (edad, ciclo). |
| Preguntas que recibe | Una pregunta de opción única y una pregunta de niveles ordenados; hasta 3 series, cada una puede llevar una segunda condición. |
| Cifra, base, denominador y nivel | Porcentaje por nivel; denominador: casos del nivel con respuesta válida, sin 90 ni 94 a 99; peso. Significancia por punto frente al resto y tendencia por serie con las funciones del estudio (`.sig_evaluar`, `.sig_tendencia`). |
| Función de Gráficos | `.lineas_nivel_modelo` (`graficos_lineas_nivel.R:214`) y `.lineas_nivel_pct` (línea 201). |
| Cómo entra al tablero | Variante del bloque Líneas (hoy una línea por pregunta a lo largo de un segmento, `bloques/Lineas.tsx`): una pregunta con sus respuestas como series y la barra del total arriba. |
| Qué admite | Filtro sí; comparar no (el eje ya es la pregunta de niveles). Foco, recorridos y paquete. |
| Qué falta en el motor | El cruce ya existe; falta la barra del total en el mismo resultado y decidir si viajan las marcas de significancia. |

### Multiapiladas (`p_barras_multiapiladas`)

| | |
|---|---|
| Qué es y cuándo se usa | Una barra apilada de la escala por pregunta (o por grupo, o por base). |
| Preguntas que recibe | Escalas, en cuatro modos: batería, una pregunta por grupos, varias bases y lista múltiple. |
| Cifra, base, denominador y nivel | Porcentaje de cada respuesta, `freq_table_spss` con `.calculos_pct_exacto`; la suma de los extremos se hace en el dibujo. |
| Función de Gráficos | `.render_barras_multiapiladas` (`reporte_plan_ppt.R:3964`). |
| Cómo entra al tablero | Ya existe: el bloque Escala con varias preguntas y su forma apilada comparada (`BateriaApilada.tsx`); las bases, con `CompararBases.tsx`. La columna de suma de extremos la publica el motor (agrupación de extremos), no el dibujo. |
| Qué admite | Todo lo que ya admite la batería apilada. |
| Qué falta en el motor | Nada. |

## 3. Encaje de los diez

| Tipo | Encaje en el tablero | Función de Gráficos que calcula la cifra |
|---|---|---|
| Brecha entre grupos | Forma nueva de "Comparar por" (Puntos con hilo, orden y diferencia) | `.dumbbell_grupos_datos`, `.radar_mb_datos` |
| Barras agrupadas | Ya existe: Barras con "Comparar por" en pegadas | `.render_barras_agrupadas` con `freq_table_spss` |
| Pregunta filtro y subpregunta | Bloque nuevo de dos partes | `.fsub_elementos` con `freq_table_spss` |
| Panorama de públicos | Bloque nuevo sobre comparar bases | `.panorama_datos` |
| Fortalezas y alertas | Variante del Ranking | `.fortalezas_datos` |
| Matriz de cuadrantes | La cubre Cuadrantes del rediseño de Dimensiones | `.matriz_cuadrantes_datos` |
| Puntos comparativos | Ya existe: Lista de una cifra comparada | `.puntos_comparativos_calcular` |
| Cobertura y participación | Bloque nuevo | `.cobertura_casos`, `.espec_cobertura` |
| Total y línea por nivel | Variante del bloque Líneas | `.lineas_nivel_modelo` |
| Multiapiladas | Ya existe: batería apilada | `.render_barras_multiapiladas` |

## 4. Orden de construcción

1. Una función de porcentaje del indicador en el motor, llamada por el tablero y por Gráficos, con la definición que se elija en la pregunta 1, y la lista medida de cuánto se mueve cada cifra de Gráficos en un proyecto de referencia con "No sabe". Va primero porque los siete tipos que usan un indicador dependen de ella.
2. Brecha entre grupos, versión Aperturas por grupo: forma de comparar, diferencia publicada por el motor, orden, reparto y movimiento. Es la que más falta y reutiliza Puntos. Después, Contraste de públicos sobre la comparación de bases.
3. Pregunta filtro y subpregunta: bloque de dos partes con su base y el aviso de fuera del salto.
4. Barras agrupadas, Multiapiladas y Puntos comparativos con su nombre de Gráficos en la galería (pregunta 3). Es poco trabajo y cierra la lista de los que ya existían.
5. Panorama de públicos y Fortalezas y alertas.
6. Total y línea por nivel y Cobertura y participación (esta, según la pregunta 6).
7. Matriz de cuadrantes, con los Cuadrantes de Indicadores (pregunta 7).

Cada tanda cierra con `revisor-metodologico` (grano, base, denominador), capturas en la matriz de anchos y el verificador.

## 5. Decisiones tomadas sin consulta

- La diferencia de la brecha se calcula como en Gráficos: primero menos segundo, sobre las cifras redondeadas a un decimal, para que el lector pueda restar lo que ve.
- Orden por defecto: diferencia absoluta, de mayor a menor; el orden del cuestionario queda como opción.
- Base pequeña y cifra protegida: rigen las reglas del tablero (menos de 5 casos sin cifra, de 5 a 29 con trama y aviso), no la nota de grupo chico de Gráficos.
- Barras agrupadas no lleva letras de significancia en la primera tanda; las diferencias siguen en las tarjetas del tablero, que ya usan las mismas funciones (`.tarjetas_evaluar_cruce`).
- El reparto Gráfico, Ambos y Tabla se ofrece en Brecha entre grupos y en Puntos comparativos; en barras pegadas y en la filtro con subpregunta, no.
- En un tercio de ancho, un bloque que no cabe con todos sus grupos muestra el total y lo dice, como manda la regla de comparar.
- Fortalezas y alertas con menos de 2n preguntas: cada columna lleva la mitad (las más altas, la mitad redondeada hacia arriba), como el prototipo aprobado. Gráficos, con la regla `extremos` literal, pone todas en "Más altas"; el tablero se aparta a propósito para no mostrar como fortaleza una cifra baja (2026-11-25).
- Brecha entre grupos con un grupo chico: con menos de 5 casos en algún grupo la fila va sin diferencia; con 5 a 29 la diferencia va con trama y aviso. La misma regla rige los puntos de Panorama y Fortalezas (2026-11-25).

## 6. Preguntas para el dueño

**Pregunta 1. Qué definición manda en el porcentaje del indicador.**
Decide si "No sabe" y "No responde" cuentan en el denominador de las brechas, panoramas y fortalezas.
- A. La de Analítica y del tablero (regla de códigos especiales del estudio), en una sola función que también usa Gráficos. Las láminas de Panorama, Brecha, Fortalezas y Matriz cambian donde haya "No sabe"; antes se mide cuánto. Recomendada.
- B. La de Gráficos (`.radar_mb_pct`, "No sabe" dentro) solo para estos tipos. El tablero mostraría dos porcentajes distintos para la misma pregunta y el mismo grupo: el de la barra y el de la brecha.
- C. No construir los tipos con indicador hasta que exista la función única de Indicadores del rediseño de Dimensiones.

**Pregunta 2. De dónde sale el indicador ("Satisfecho o muy satisfecho") en el tablero.**
La memoria de la reforma (2026-11-20) deja Dimensiones fuera de esta reforma; el checklist pide conectar estos tipos con los indicadores del rediseño aprobado el 2026-11-22, que no está construido.
- A. De las agrupaciones por código que el tablero ya tiene (extremos de la escala); cuando lleguen los Indicadores, el bloque los cita por referencia y la agrupación se retira. Recomendada.
- B. Declarado en cada bloque, como el corte de cada lámina de Gráficos. Contradice la regla del rediseño de no declarar el Top Two Box por bloque.
- C. Esperar los Indicadores: los siete tipos con indicador quedan para después.

**Pregunta 3. Los tipos que ya existen con otro nombre** (Barras agrupadas, Multiapiladas, Puntos comparativos).
- A. Entran a la galería con su nombre de Gráficos y abren el bloque existente ya comparado. El analista que viene de Gráficos los encuentra. Recomendada.
- B. No se agregan; la equivalencia queda escrita en la ayuda.
- C. Bloques propios: dos caminos para la misma cifra.

**Pregunta 4. Brecha entre grupos con más de 4 grupos.**
Gráficos admite de 2 a 4. Con más, la diferencia de "primero menos segundo" deja de existir.
- A. De 2 a 4, como Gráficos; con 5 grupos o más el bloque ofrece Puntos comparativos o Mapa de calor. Recomendada.
- B. Hasta 12, con todos los grupos en la línea y la diferencia entre el mayor y el menor con 30 casos o más. Es una cifra nueva que Gráficos no tiene; el prototipo la muestra con 7 grupos para que se vea.

**Pregunta 5. Sobre qué base se lee la subpregunta.**
- A. Solo sobre quienes la habilitan, con esa base escrita bajo el enunciado, como en Gráficos. Recomendada.
- B. Además, un interruptor para leerla sobre el total de la muestra. Es una cifra nueva (porcentaje del total) que hoy no existe en ningún entregable.

**Pregunta 6. De dónde sale el padrón de Cobertura y participación.**
- A. Del padrón y la meta que ya declara Gráficos (`universos`, o la propuesta de Cálculo de muestra y Monitoreo). Recomendada.
- B. Escrito en el bloque del tablero. Habría dos lugares donde declarar el mismo padrón.
- C. Fuera de esta etapa.

**Pregunta 7. Matriz de cuadrantes.**
- A. No se construye aquí: la cubre la herramienta de Cuadrantes del rediseño de Dimensiones cuando se construya. Recomendada.
- B. Se trae ahora con dos preguntas por tema, como en Gráficos, y se migra después a Indicadores.
