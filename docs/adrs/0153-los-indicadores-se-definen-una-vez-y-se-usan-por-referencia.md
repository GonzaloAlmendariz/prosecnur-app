# ADR 0153: Los indicadores se definen una vez y se usan por referencia

Estado: Aceptado

Implementacion: Pendiente (etapas F1 a F5 de `docs/qa/checklist-indicadores-reforma-2026-12-01.md`)

Fecha: 2026-12-01

Fecha de decision: 2026-12-01 (Gonzalo: "Aprobado, sigue al motor"). La propuesta "Indicadores y dimensiones del estudio" (versión 3)
la aprobó el 2026-11-22 con sus diez decisiones. El prototipo versión 7, con indicadores de unidades, lo aprobó el
2026-12-01 y autorizó construir: "listo, creo que ya estamos listos".

Enmienda: [ADR 0106](0106-la-base-declara-sus-variables-propias.md) (las variables calculadas se crean en Indicadores, no
en Carga) y [ADR 0151](0151-el-tablero-es-un-documento-por-bloques-y-se-publica-como-paquete.md) (las dimensiones y los
indicadores, que ese ADR dejó fuera, entran al tablero por este modelo).

Extiende: [ADR 0105](0105-la-matriz-declara-indicadores-compuestos.md) (el compuesto "alguna" de la matriz es la forma de
declarar un indicador entre bases) y [ADR 0137](0137-se-retiran-la-tabla-de-letras-y-los-graficos-de-dimensiones.md) (los
indicadores entran a los tipos generales; no vuelve una familia de gráficos de dimensiones).

## Contexto

Seis mecanismos arman hoy una cifra derivada, cada uno en un lugar y con sus reglas: Dimensiones (asistente de cinco pasos,
solo promedios de escalas llevadas a 0 a 100), variables calculadas de Carga, el compuesto de la matriz de equivalencias,
los niveles por reglas sin pantalla, Top Two Box por lámina y favorable por pregunta del tablero. Lo que se arma en uno no
se puede usar por su nombre en los otros.

Hechos medidos para este ADR (`docs/qa/checklist-indicadores-reforma-2026-12-01.md`, F0.2 a F0.4):

1. **Un índice armado con "Sugerir bloques" promediaba los códigos originales.** En el proyecto del recetario, un bloque de
   tres competencias daba 4.75 en vez de 69.44, con el código 99 de 9 casos dentro. Se quitó el botón (`f605dff6a`).
2. **El cálculo automático recodifica todas las listas de opción única**, no solo las elegidas: con la lista "acuerdo"
   crea 25 columnas `r100_`, entre ellas `r100_sexo` y `r100_ciclo`.
3. **Ninguna superficie pondera las dimensiones.** El panel de Analítica promedia sin peso; la matriz por unidad promedia
   promedios; el Dashboard anterior busca el peso en un atributo que la ponderación de Analítica no fija, así que también
   va sin peso (solo Fortalezas toma la columna `peso`). Con un peso de prueba, el índice general del recetario pasa de
   64.31 sin peso a 64.86 con peso y a 64.46 con promedio de promedios; la mayor diferencia es 1.29 puntos.
4. **El Dashboard anterior lee una configuración que nadie escribe** (`s$dimensiones_config`): su caché no cambia cuando
   cambia la configuración y arma la estructura desde la base, no desde lo que se definió en el asistente.

## Decision

### 1. Un modelo de indicadores por base

Los indicadores viven en una clave de sesión propia, de primer nivel y persistible, `indicadores`, con
`schema: "indicadores/v1"`, una revisión y, dentro, una entrada por base (`bases[[b]]`). No viven dentro de `estudio`:
`estudio` se reescribe entero en varios puntos de `session_store.R` y una revisión por base dentro de él no evitaría que
otra escritura la pise. Como el tablero (`dashboard_tablero`, ADR 0151, secciones 2 y 3), la clave tiene un solo escritor
que recibe la revisión esperada y rechaza la escritura con una revisión vieja, y se censa como persistible en
`session_schema.R`.

El `.pulso` declara la capacidad `indicadores = "indicadores/v1"` en `PULSO_CAPACIDADES` (`pulso_version_minima.R`)
cuando hay al menos un indicador, con un predicado como el del tablero; una versión anterior no lo abre para guardarlo sin
sus indicadores. El candado cubre también las variables calculadas migradas desde Carga (sección 3).

Un indicador tiene tres partes, iguales para todos los tipos:

- **Valor por caso**: lo que se calcula en cada encuesta (o en cada unidad, sección 6).
- **Resumen del grupo**: cómo se vuelve una cifra (porcentaje, promedio, mediana, suma, razón, neto o distribución por
  nivel), con su base y el tratamiento de "No sabe" y "No responde" (por defecto, la regla de códigos especiales del
  estudio).
  Enmienda F2.2 (2026-12-01): un porcentaje puede limitar su base con una condición (`base_condicion`, con las mismas
  formas de condición del valor por caso); quien no la cumple, o no la respondió, queda fuera del denominador y se
  cuenta como "fuera de la base".
- **Presentación y lectura**: unidad, decimales, sentido (más alto es mejor, peor o neutro), nombre corto para gráficos y
  la lectura: semáforo por cortes (en tres bandas o en degradado continuo), meta con línea de base, o ninguna.

### 2. Nueve tipos

Porcentaje, neto, promedio o mediana, puntaje de escala, suma o conteo, razón, clasificación, índice compuesto y fórmula.
Además:

- El puntaje de escala admite **la escala de cada pregunta**: cada pregunta se lleva al rango elegido según el orden de sus
  opciones, con inversión por pregunta. Así un atributo puede mezclar preguntas de sí o no, de tres y de cinco opciones.
- El índice compuesto combina **por caso**, con pesos opcionales, y sus componentes pueden ser otros índices (índices de
  índices). La ficha muestra el **peso de cada pregunta** en el total, el nominal (con todas las preguntas respondidas) y
  el observado, y el porcentaje de casos con todos los componentes. Combinar las cifras del grupo en vez de cada caso solo
  se permite para componentes de bases distintas y se rotula "promedio de los componentes", no "índice".
- Una condición de porcentaje puede apuntar a **otro indicador** con valor por caso (por ejemplo, índice de 80 o más).
  Con varias condiciones, si el resultado depende de una condición sin respuesta, el caso queda sin dato, igual en los
  modos "alguna", "todas" y "ninguna", y la ficha publica cuántos casos quedaron sin dato.
- La razón declara si es total sobre total o promedio de la razón por caso, y su nombre lo dice; publica cuántos casos
  quedan fuera y por qué (sin dato o denominador cero).
- La suma total con peso solo se publica con pesos de expansión; sin ellos se publica el promedio o la suma sin ponderar,
  rotulada así.
- Los tramos que salen de la distribución (terciles, quintiles) se calculan sobre la base del estudio y se guardan como
  cortes fijos.
- **Cobertura mínima por caso, explícita y configurable.** En un puntaje, una suma o un índice, tiene valor el caso que
  respondió al menos la mitad de las preguntas (o de los componentes, en un índice de índices). El constructor muestra la
  regla como un control visible ("Tiene valor quien respondió al menos el 50 % de las preguntas") y el analista la cambia
  por indicador, hasta una sola pregunta; la ficha dice cuántos casos quedan fuera por la regla. Gonzalo, 2026-12-01: "La
  mitad, pero debe ser explícito y configurable". Reemplaza la decisión 4 de la propuesta ("basta una"). Un indicador no
  puede depender de sí mismo; el motor calcula en orden. Una respuesta con solo códigos especiales cuenta como sin
  respuesta, también en el compuesto "alguna" de la matriz (ADR 0105).

### 3. El valor por caso se materializa como una variable calculada

El valor por caso no se escribe en la data: se materializa al leer (por eso un cambio en la limpieza, la codificación o la
definición del indicador se refleja sin recalcular a mano; las cachés de Analítica se invalidan como hoy con
`.limpieza_invalidate_downstream`), con `base_variables_materializar`
(`base_variables_calculadas.R`, ADR 0106), en los mismos cuatro puntos donde hoy se llama (la data final en
`session_store.R`, la reconstrucción al abrir en `project_pulso.R`, la lectura de Analítica en `router_analitica.R` y
Codificación), y el worker de fondo lo carga desde `analitica_warmup.R`. Ese mecanismo suma las reglas de puntaje, suma,
nivel e índice a `alguna`, `recodificar` y `formula`, y materializa en **orden de dependencias**, no en el orden de
declaración. Un puntaje, una suma, una razón o un índice entran al instrumento adaptado como pregunta numérica
(`decimal`); una clasificación, como `select_one` con sus niveles. El peso y el filtro se aplican después de materializar,
en el resumen, nunca dentro del valor por caso. Una prueba exige que los cuatro puntos den la misma columna.

**Carga deja de crear variables calculadas**: sus rutas de creación (`router_base_variables.R`,
`base_variables_servicio.R`) quedan en solo lectura y conserva la declaración de las columnas que la base ya trae. La
migración convierte cada variable calculada en un indicador de su tipo que reutiliza la misma columna, con un solo dueño.

### 4. Una cifra, una función

Toda cifra de un indicador sale de una sola función del motor, que recibe el indicador, el grupo de casos, el filtro y el
cruce, y devuelve por celda: valor, unidad, base sin ponderar, denominador, si se ponderó, lectura y estado de publicación.
Siempre usa el peso del estudio cuando existe. Los mínimos se cuentan sobre los **casos con valor** del denominador de cada
celda, no sobre las preguntas que lo componen: con menos de 5 no se publica la cifra; de 5 a 29 se publica el número de
casos (y, en un porcentaje, el numerador), nunca el porcentaje, el promedio ni la razón. Analítica, las láminas, el
tablero y el paquete publicado piden la cifra a esa función; ninguna superficie promedia por su cuenta.

La desviación estándar publicada es la del valor por caso, ponderada, y su pie lo dice. Las letras de diferencias
significativas usan la misma regla de significancia que el estudio ya aplica en Cruces (ADR 0127 y 0128), para que un
indicador lleve las mismas letras en su ficha y en un cruce; solo se ponen en porcentajes, netos y promedios, entre
columnas que no se solapan (nunca el total contra sus grupos). Gonzalo, 2026-12-01: "Una regla para todo". Si conviene
ajustar esa regla por el tamaño efectivo de muestra, se decide para toda la app con su propio ADR.

### 5. Referencia estable

Las láminas y los bloques citan un indicador como `ind:<id>`, nunca por su nombre ni por una columna. Un solo punto del
motor resuelve `ind:<id>` a su columna materializada antes de cualquier comprobación de cobertura de Gráficos
(`graficos_plan_coverage.R` compara contra las columnas de la data); el requisito `dimensiones` de los tipos de gráfico
(`graficos_metadata.R`) pasa a ser `indicadores`. Renombrar no rompe nada; si se borra, la ranura muestra "Indicador
retirado". Una función de usos recorre los indicadores, los análisis, las láminas y los bloques del tablero, y el borrado
la consulta para avisar antes.

Las columnas `idx_*`, `sub_*` y `r100_*` se leen como alias del indicador migrado, con una tabla de alias por base que se
guarda en la clave `indicadores`, y no se vuelven a escribir. Mientras existan, `reporte_cruces.R` conserva su contrato
`indices_meta` y `graficos_dimensiones_fuente.R` su unión por columnas.

En el tablero se abren las listas cerradas de `dashboard_tablero_modelo.R` (tipos de bloque, medidas y claves de consulta y
de bloque) y las del paquete en `dashboard_tablero_paquete.R`, con la medida `indicador` y los bloques nuevos de las
Consecuencias. El paquete publicado no ejecuta la función de la sección 4: lleva cada valor ya resuelto (cifra, base,
lectura y estado de publicación) por estado de filtro, como hoy las demás consultas. Esto enmienda la sección 4 del
ADR 0151, que dejaba las dimensiones fuera.

### 6. Indicadores de unidades

Este ADR fija cómo se calculan y se muestran. La **base de unidades** (su rol frente a Carga, Validación y Codificación, la
clave que une cada persona con su unidad y el aviso cuando una clave no calza) se construye en la última fase, con su
propio ADR (Gonzalo, 2026-12-01: "Al final, con ADR propio").

Un estudio puede tener una base de unidades: una fila por unidad (por ejemplo, un servicio en un distrito), con sus
claves y sus criterios. Un indicador de unidades:

- se calcula en cada unidad y se resume entre unidades, cada una con el mismo peso, porque las unidades son el universo y
  no una muestra; un porcentaje cuenta unidades; con menos de 5 unidades no se publica la cifra;
- solo se abre por las claves de la unidad; por una característica de la persona dice "No aplica";
- solo se filtra, igual que se abre, por las claves de la unidad; un filtro por una característica de la persona no se
  le aplica y lo dice;
- por ahora admite porcentaje, puntaje y suma.

Dos piezas los cruzan con las personas: el análisis **Unidades y personas** (cada punto es una unidad; correlación y
pendiente entre unidades, sin peso, con un mínimo de casos por unidad que el analista fija; no se publica r con menos de 8
unidades; publica cuántas unidades y personas quedan fuera; y lleva siempre el pie "Relación entre unidades: no describe
lo que pasa entre personas ni dentro de cada unidad") y el gráfico **Matriz por unidad** (una celda por unidad, para un
indicador de unidades o de personas). Toda base de una cifra dice su nivel: "Personas, n = 412" o "Unidades, n = 18".

### 7. El analista arma la estructura

La app no propone estructuras desde el instrumento. Gonzalo, 2026-12-01: "No quiero que sugiera bloques, quiero que el
analista piense, como en gráficos, y que le demos las facilidades pero no hacerle el trabajo automático"; y sobre qué se
recodifica: "Que el analista pueda elegir". Valen las facilidades: atajos generales (favorable de una escala,
recomendación neta), duplicar, terciles sobre la distribución, traer definiciones de otro estudio y crear una lámina por
indicador. El análisis de fortalezas y debilidades lo arma el analista con la herramienta de cuadrantes, sin nombres
fijos.

### 8. Dimensiones con el nombre del diseño

Las dimensiones agrupan indicadores, pueden anidarse y tener un indicador de síntesis. Sus niveles se renombran por
estudio (dimensión, conductor, factor) y ese nombre se usa en Analítica, en las láminas y en el tablero. La pestaña
Dimensiones de Analítica pasa a llamarse Indicadores, con tres vistas: Catálogo, Matriz y Análisis.

### 9. Migración

Al abrir un proyecto, la estructura de Dimensiones guardada se lee como el modelo nuevo sin pérdida de definición, aunque
con cifras distintas donde cambia el cálculo (la ficha guarda la cifra anterior para comparar): cada bloque es un
puntaje de sus preguntas (con el prefijo resuelto, así que el error del punto 1 de Contexto desaparece al migrar), cada
índice un índice compuesto, y los cortes pasan a la lectura. Las variables calculadas de Carga pasan al catálogo. Las
claves `rp_dim`, `rp_dim_config` y `rp_dim_base` se migran y se retiran cuando ninguna superficie las lea.

Un indicador cuya cifra cambia al migrar (por el peso del estudio o por el promedio por persona en vez del promedio de
promedios) lo dice en su ficha la primera vez: "Ahora usa el peso del estudio". Una prueba abre el `.pulso` sintético de
`inst/audit_reference/` y los proyectos de referencia (ADR 0043) y compara las cifras antes y después.

El asistente de cinco pasos, el panel de lectura y la pestaña Dimensiones del Dashboard anterior quedan sin montar cuando
el creador y el tablero los cubran; su borrado pasa por confirmación.

### 10. Dónde vive el código

El motor nuevo va en archivos propios `api/R/indicadores_*.R` y los routers solo montan. El CSS nuevo va en archivos
propios de `features/analitica/indicadores/`; los colores de la lectura se toman como alias de tokens existentes, sin
crecer `theme.css`, `tokens.css` ni `editor-v2.css`.

## Consecuencias

- Cambian las cifras de los índices en estudios ponderados (sección 4) y donde la matriz por unidad promediaba promedios.
  La diferencia medida con un peso de prueba es de hasta 1.29 puntos; en estudios con pesos más desiguales será mayor.
- El tablero suma un estante de Indicadores y los bloques Tabla de indicadores, Avance a la meta, Composición, Cuadrantes
  y Matriz por unidad; los gráficos de resumen que ya tiene (Brecha, Fortalezas y alertas, Total y línea por nivel)
  aceptan indicadores.
- La lectura deja de declararse en cada lámina y bloque: se hereda del indicador y una lámina puede apartarse con un
  interruptor que queda a la vista.
- Fuera de este ADR: precisión bajo el diseño muestral y consistencia interna de los puntajes (decisión 10 de la
  propuesta), e índices compuestos de unidades.

## Referencias

- Propuesta aprobada y prototipo: `<prototipos locales>/rediseno-dimensiones/` (versión 7).
- Checklist: `docs/qa/checklist-indicadores-reforma-2026-12-01.md`.
