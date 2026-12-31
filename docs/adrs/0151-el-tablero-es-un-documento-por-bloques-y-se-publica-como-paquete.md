# ADR 0151: El tablero es un documento por bloques y se publica como paquete

Estado: Aceptado

Implementacion: En curso (motor hecho; interfaz por etapas según el plan de construcción)

Fecha: 2026-11-20

Fecha de decision: 2026-11-20 (Gonzalo pidió la reforma: "Reformemos por completo y llevemos al siguiente nivel el
Módulo de dashboard, me gustaría una plataforma súper intuitiva, de drag and drop con edición profesional y sofisticada
que permita mostrar resultados de forma sofisticada, animada"; y sobre la publicación: "si hay recurso mejor que nos
permita publicar sin subir todo un repo [...] bienvenido". Respondió una ronda de preguntas con opciones y autorizó:
"Sí, ADR aceptado y motor")

Enmienda: [ADR 0007](0007-integraciones-salientes-dashboard-publicable.md) (cómo es el tablero publicado).

Extiende: [ADR 0049](0049-fronteras-confianza-electron-credenciales-hf.md) (credenciales de destinos de publicación) y
[ADR 0122](0122-el-planner-define-el-estudio-y-fija-los-modos.md) secciones 6 y 7 (clave con schema, revisión y candado de versión).

## Contexto

El módulo Dashboard tiene cuatro pestañas fijas (Resumen, Dimensiones, Relación, Base de datos) cuya composición está
escrita en el código. El analista las personaliza con un diálogo, pero no puede decidir qué se muestra, en qué orden ni
con qué forma.

Tres hechos medidos el 2026-11-20 (detalle en `docs/qa/checklist-dashboard-reforma-2026-11-20.md`):

1. **Publicar sube la app entera.** El tablero publicado es Prosecnur en modo público, con R y Plumber corriendo en un
   Space de Hugging Face. La subida son 6.700 archivos y 77.1 MB sin contar el proyecto, y la primera construcción tarda
   de 10 a 15 minutos. Cada interacción del lector es una consulta al backend.
2. **El tablero tiene cifras con más de una definición.** Las frecuencias del Resumen van sin peso y con los códigos 98
   y 99 dentro del 100 %, mientras Analítica pondera y aplica la regla de códigos especiales. Una pregunta múltiple se
   calcula sobre personas en Resumen y sobre menciones en Relación.
3. **No hay mínimo de casos y la base se publica fila por fila.** Con un solo filtro aparecen celdas con menos de 5 casos
   (71 de 332 en un proyecto de referencia), y con las variables visibles el 100 % de las filas de la base es único.

Alternativas consideradas para la publicación:

- **Seguir con la app en modo público**, en un servicio más rápido. Conserva los filtros libres, pero mantiene un backend
  público que mantener y la subida del repo, que es lo que se pidió dejar.
- **Enviar la base al navegador y calcular ahí.** Elimina el backend, pero obliga a reescribir en JavaScript el cálculo
  de Analítica (peso, códigos especiales, bases), que es justo la doble definición que se quiere cerrar, y publica
  microdatos.
- **Publicar cifras ya calculadas** para los cortes que el analista declare. Es la que se adopta. Su costo es que el
  lector ya no puede combinar filtros arbitrarios: con los seis filtros libres de hoy habría que calcular del orden de
  10^15 combinaciones.

## Decision

### 1. El tablero es un documento

El módulo se sigue llamando Dashboard (slug `dashboard`, ruta `/tablero`). "Tablero" nombra el documento que el módulo
edita y publica: identidad, tema, cortes declarados y páginas con bloques sobre una rejilla de 12 columnas. Un bloque
es su posición, una consulta declarativa, su aspecto, su interacción y su animación. La forma completa está en
`docs/qa/diseno-dashboard-2026-11-20.md`.

### 2. Clave, schema y revisión

- El documento se guarda en la clave `dashboard_tablero` del estado, con `schema = "tablero/v1"` y `revision` entera.
- La clave se censa en `api/R/session_schema.R` como persistible, con su dueño, en el commit que la crea.
- Cada escritura manda `expected_revision`. Si no coincide con la revisión guardada, la respuesta es 409 con código
  `E_TABLERO_REVISION` y la revisión vigente en `details`, como hace el Planner (`api/R/planner_modelo.R`).
- El editor guarda por lotes: acumula los cambios en el cliente, con su historial de deshacer, y escribe con una pausa
  corta. Un arrastre no es una escritura.
- Toda escritura marca el proyecto como modificado. Abrir un proyecto no escribe la clave ni lo marca.

### 3. Candado de versión

Un `.pulso` cuyo estado trae `dashboard_tablero` declara `requiere = {dashboard_tablero: "tablero/v1"}` en su manifiesto.
La capacidad se suma a `PULSO_CAPACIDADES` y a `.pulso_requiere_de` (`api/R/pulso_version_minima.R`). Una versión de la
app que no la conoce no abre el proyecto, en lugar de abrirlo y guardarlo sin el tablero.

### 4. Convivencia con la configuración actual

`dashboard_config`, `dashboard_curacion` y `dashboard_source` no cambian de forma ni se borran. Las cuatro pestañas
actuales siguen funcionando con ellas. Un tablero nuevo nace de una plantilla que lee de esas claves (curación, paletas
por lista, logos) y no las escribe. Crear el tablero desde una plantilla es un acto del analista. La pestaña Dimensiones
y todo lo referido a dimensiones e indicadores queda fuera de esta decisión: tendrá un rediseño propio en toda la app.

### 5. Qué se guarda y qué es caché

Se guarda el documento. Los resultados ya resueltos de los bloques son derivables y no forman parte del estado de la
sesión: viven en memoria, por sesión, fuera de lo que se escribe en `state.rds`, así que no llegan al `.pulso` ni marcan
el proyecto como modificado. Se invalidan al guardar el documento y cuando cambia la base analítica.

### 6. Una cifra, una función

El motor resuelve cada consulta con las funciones de Analítica: con peso cuando el estudio lo tiene, con la regla de
códigos especiales y con base de personas en las preguntas múltiples. El resultado de una consulta trae, por celda, el
valor, la base sin ponderar, el denominador, si se ponderó y su estado de publicación. El navegador pinta resultados y
no calcula ninguna cifra. Las funciones propias del Dashboard actual (`.dashboard_dist_so`, `.dashboard_dist_sm`,
`.dashboard_relacion_one_cross`) no se usan en el tablero nuevo.

### 7. Cortes declarados y mínimo de casos

- El lector filtra con los cortes que el analista declaró en el tablero: uno a la vez y, si el analista lo permite, dos
  cruzados.
- El mínimo de casos se aplica en R, sobre casos sin ponderar, con dos umbrales del tablero (5 y 30 por defecto). "Base"
  es el denominador del porcentaje: la base de la tabla, la columna del segmento en un cruce, las personas con al menos
  una marca en una pregunta múltiple y los casos válidos en una media.
  - Base menor que 5: no se publica nada de esa tabla o segmento.
  - Base de 5 a 29: se publican los conteos y no los porcentajes ni la media. El bloque dice "Base insuficiente".
  - Una opción con 1 a 4 casos no se publica, con cualquier base.
  - Una opción con 0 casos se publica como 0.
- Hay supresión complementaria en preguntas de una opción y en las filas y columnas de un cruce: si queda una sola
  opción suprimida, se suprime además la visible con menos casos, para que no se pueda despejar restando del total. Un
  cero no la dispara. En una pregunta múltiple no aplica, porque sus opciones no suman la base.
- Enmienda del 2026-11-20 (decisiones P11 y P12 de Gonzalo: "Estricta solo con filtro" y "Sin complementaria en
  filtros"). La viñeta anterior rigió hasta esa fecha; desde entonces la supresión complementaria se aplica así:
  - Sin filtro del lector, una pregunta de una opción no lleva supresión complementaria. La opción con 1 a 4 casos no
    se publica y se rotula "Menos de 5 casos"; como la base y las demás opciones se publican, su conteo se deduce
    restando, y se acepta. En ese punto esta enmienda reemplaza a la decisión P3 ("con menos de 5 la cifra no se
    publica"): la cifra no se imprime, pero se puede deducir.
  - Con uno o dos filtros del lector, y en todo cruce aunque no haya filtro, la supresión complementaria se aplica como
    antes. Un cruce cuenta como filtrado porque cada columna es el mismo subgrupo que el filtro por esa categoría, y una
    celda tiene el mismo estado por los dos caminos.
  - La frecuencia de una variable declarada como filtro no lleva supresión complementaria cuando el tamaño de cada
    categoría ya se publica como base de otro estado del paquete: sin filtro, y con un filtro de otra variable si el
    tablero permite cruzar dos. Un cruce entre dos variables declaradas como filtro, sin filtro activo y con dos filtros
    permitidos, tampoco la lleva. En los demás casos se aplica.
  - Límite aceptado: si una opción tiene de 1 a 4 casos en el total y con un filtro todos sus casos caen en una sola
    categoría, su conteo exacto en esa categoría se deduce del total, porque las demás publican 0. Ejemplo: una opción
    con 1 caso en el total, un filtro Sexo donde Hombre publica 0; en Mujer la opción queda oculta, pero vale 1 - 0 = 1.
    La regla con filtro protege las celdas que son chicas dentro del subgrupo, no las opciones que ya son chicas en el
    total. La URL no listada (P4) no es control de acceso, así que este límite queda escrito.
  - Un filtro fijo de bloque o de página cuenta como filtro para esta regla y entra en el tope de dos variables. Un
    bloque que no responde a los filtros muestra el total del estudio y lo dice cuando hay un filtro activo.
  - El umbral de 30 casos protege la estabilidad de la estimación, no la confidencialidad. Con una base de 5 a 29,
    ningún largo, área ni color se calcula como conteo sobre base: las barras van en una escala de casos común al
    bloque y sin pista que represente la base, y las escalas apiladas y los cruces muestran los conteos como números.
  - Límite aceptado (P13, decisión de Gonzalo del 2026-11-20: "Dejarlo así"): dos opciones sin cifra cuya suma admite
    un solo reparto se deducen exactas (dos de menos de 5 casos que suman 2 u 8; una de menos de 5 y la que queda sin
    cifra para que no se deduzca, que suman 6). Medido en el prototipo, en estados con filtro: 56 en Acreditación, 4 en
    el territorial, 9 en el telefónico y 7 en el presencial. No se oculta ninguna opción más por este motivo.
  - Deuda abierta, fuera de esta decisión: una categoría de filtro con 1 a 4 casos, o los casos con el filtro vacío, se
    despejan por diferencia entre estados (total menos las categorías publicadas). Ninguna supresión dentro de una tabla
    lo evita. Hasta que el armado del paquete lo audite, el editor avisa de esas categorías y el visor publicado no
    muestra el número de casos de cada categoría en la barra de filtros.
- Lo que no se publica no viaja en el paquete.
- Un cruce del tablero parte de la misma base que Cruces de Analítica, con sus exclusiones de filas y su grano.

### 8. Nombres y rutas

- Frontend: `frontend/src/features/dashboard/tablero/` con `modelo/`, `bloques/` y `editor/`.
- Backend: `api/R/dashboard_tablero_modelo.R`, `dashboard_tablero_resolver.R`, `dashboard_tablero_paquete.R` y
  `router_dashboard_tablero.R`, con rutas bajo `/api/dashboard/tablero/*` montadas en la rama no pública de
  `plumber_app.R`.
- Los archivos `dashboard_*.R` y las carpetas `features/dashboard/tabs/` existentes no crecen con esta funcionalidad.

### 9. Navegación

- Secciones del módulo: Diseño, Vista previa y Publicación.
- Las páginas del tablero son las pestañas. La dirección nombra una página por su identificador estable
  (`pestana=p3`), nunca por su nombre. Es el primer caso de pestañas definidas por el usuario: el catálogo del módulo
  declara que sus pestañas se resuelven contra el documento en tiempo de ejecución.
- Una dirección que nombra una página que ya no existe abre la primera página y lo dice en pantalla.
- Inspector, biblioteca, tema y publicación son paneles declarados y se abren con `usePanelDireccionable`. El bloque
  seleccionado va en `foco`.
- El tablero publicado no usa el enrutador de la app: el visor lee la página y el corte de su propia dirección.

### 10. El paquete

Publicar produce una carpeta que funciona abierta en local, entregada como zip o subida a un destino:

```
index.html
visor.js, visor.css      el visor, igual para todos los tableros
tablero.json             el documento, con su schema
datos/                   resultados ya calculados, por página y corte
recursos/                logos, imágenes y los polígonos de las áreas que el estudio cubre
```

Lista cerrada de lo que puede viajar: el documento del tablero, resultados agregados que pasaron el mínimo de casos,
etiquetas de preguntas y opciones, la identidad del estudio que el analista puso en el tablero, logos e imágenes, y
polígonos hasta nivel de distrito. No viaja la base, ni el `.pulso`, ni identificadores de caso, ni manzanas, ni puntos.
La Base de datos consultable no forma parte del tablero publicado.

El detector de datos personales corre sobre la carpeta antes de entregarla o subirla. Si encuentra algo, no hay paquete.

`tablero.json` lleva su schema, y el visor lee los schemas anteriores al suyo.

### 11. El visor

El visor es un programa aparte de la app: vive en `frontend/src/visor-tablero/`, se compila con su propia configuración
(`frontend/vite.visor.config.ts`) a `api/inst/visor/` y no importa nada de `src/api`, `src/lib` ni `src/components`.
Comparte con el editor los componentes de bloque y el modelo. Los bloques se dibujan con HTML, CSS y SVG propios; el
tablero nuevo no usa Plotly. El visor compilado no se versiona, se construye en `make build` y en el CI, y tiene un
tope de 300 kB comprimido que se mide en cada compilación. (La enmienda del 2026-11-25 lo reemplaza por 360 kB.)

### 12. Destinos y credenciales

El paquete no depende del destino. Hay dos salidas: guardar la carpeta o el zip, que no necesita cuenta, y publicar un
enlace público por un adaptador de subida. El acceso al tablero publicado es por enlace no listado. Cada adaptador
cumple las fronteras del ADR 0049: el token se guarda fuera del `.pulso`, llega a R sin pasar por React y no se escribe
en ningún registro. El módulo lleva la lista de tableros publicados con su fecha y permite retirarlos.

### 13. Modo público

El backend público sigue existiendo: el reporte público de Monitoreo lo usa. Las rutas del Dashboard en
`PUBLIC_MODE_WHITELIST` y la rama del Dashboard en `PublicArtifactApp` se mantienen mientras existan las pestañas
actuales y los Spaces ya publicados. Retirarlas es una decisión posterior.

## Consecuencias

- El analista compone el tablero y lo que publica es un conjunto de archivos sin servidor: se publica en segundos, no se
  duerme y se puede entregar sin ningún servicio.
- Las cifras del tablero pasan a coincidir con las tablas y los informes. Para un mismo estudio, el tablero nuevo puede
  mostrar cifras distintas de las que muestra el Dashboard actual, porque este no pondera.
- El lector pierde los filtros libres: solo tiene los cortes que el analista declaró. Dos cortes cruzados multiplican los
  archivos del paquete (entre 5,958 y 63,252 pares en los proyectos medidos), así que el cruce es optativo y la
  publicación muestra su tamaño antes de generarse.
- Aparece una segunda compilación de frontend y una carpeta más dentro del instalador.
- Mientras conviven las dos versiones del módulo hay dos formas de publicar un tablero.
- Los mapas hasta distrito dependen de la geometría que la app ya tiene: departamentos y provincias de todo el país y
  distritos de 164 áreas urbanas. Un estudio con distritos fuera de esa cobertura necesita una fuente nueva.

## Cumplimiento

- `test-session-schema.R` falla si `dashboard_tablero` no está censada, y un test de `pulso_version_minima` comprueba
  que un proyecto con tablero declara la capacidad y que una app que no la conoce lo rechaza.
- El test del modelo cubre el 409 por revisión vieja.
- El test del resolver compara, sobre un proyecto de referencia, cada frecuencia y cada porcentaje con la salida de la
  función de Analítica para la misma variable. El test del mínimo de casos se entrega con el caso que lo pone en rojo:
  al quitar el control, una celda con menos de 5 casos aparece en el resultado y el test falla.
- El test del paquete recorre la carpeta generada y falla si hay un archivo o una clave fuera de la lista cerrada de la
  sección 10, o si el detector de datos personales no corrió.
- Un contrato de frontend falla si un archivo de `frontend/src/visor-tablero/` importa de `src/api`, `src/lib` o
  `src/components`, y otro si un componente de `tablero/bloques/` importa un store.
- El peso del visor compilado se compara con el tope en la compilación.
- `rg "dashboard_dist_so|dashboard_dist_sm|dashboard_relacion_one_cross" api/R/dashboard_tablero_*.R` no devuelve nada.

## Enmienda del 2026-11-20: secciones y pestañas del módulo

Gonzalo dio libertad para definir las secciones y pestañas del módulo como convenga. Cambia la sección 9 de la decisión; el documento del tablero no cambia y sigue teniendo páginas con bloques.

- Las secciones del módulo son Datos, Diseño, Recorridos y Publicación, en el orden en que se trabaja un tablero.
- Pestañas: en Datos, Variables, Cortes, Agrupaciones y Mínimo de casos; en Diseño, las páginas del tablero; en Recorridos, un recorrido por pestaña; en Publicación, Paquete y Publicados.
- Vista previa es un estado de Diseño y de Recorridos, no una sección. Colores por lista, tema, biblioteca e inspector son paneles de Diseño.
- Las pestañas de Diseño y de Recorridos se resuelven contra el documento por su identificador estable; las de Datos y Publicación son un catálogo cerrado.

## Enmienda del 2026-11-20: documento ampliado para el prototipo aprobado

Gonzalo aprobó el prototipo ("El prototipo tiene mi aprobación") y decidió cómo se construye: el módulo sigue abriendo en el Dashboard actual, rotulado "Tablero anterior", con las secciones nuevas al lado; la primera versión utilizable incluye Recorridos; el mapa responde a un filtro a la vez. El detalle por etapa está en `docs/qa/plan-construccion-dashboard-2026-11-20.md`.

- **Schema.** `tablero/v1` no salió en ninguna versión de la app, así que se amplía sin subir a `v2`. Se congela antes del próximo corte; desde entonces, un cambio de forma pide `tablero/v2`, lectura de `v1` y una capacidad nueva en el candado de versión.
- **Forma del documento** (amplía la sección 1). Se suman: `identidad.logos`; `paletas` por lista de opciones; `rotulos` y `excluidas` por pregunta; `cortes.formas` (fichas, segmentado o desplegable por filtro); `agrupaciones` por pregunta, declaradas por código y calculadas en R antes del mínimo de casos; `territorio` (variable, nivel y ámbitos); filtro fijo de página y de bloque; consulta con varias cifras (`items`) y con comparación contra el total; medida `promedio`; tipos de bloque `dona`, `lineas`, `dispersion`, `mapa_cobertura`, `mapa_resultado` y `areas`; `vistas` guardadas; y `recorridos` con sus pasos. Un campo que el modelo no conoce hace fallar el guardado: nada se descarta en silencio.
- **Agrupar y sumar por código.** Los extremos favorable y desfavorable de una escala, "Otros" y las uniones de opciones se guardan como listas de códigos. Una plantilla puede proponerlos leyendo los rótulos, pero lo que se guarda y se calcula es el código.
- **Mínimo de casos** (amplía la sección 7). Un filtro fijo de página o de bloque cuenta como filtro. El tope es de dos variables de filtro por cifra, y el segmento de un cruce cuenta: un cruce no admite dos filtros, y un mapa responde a su variable territorial más un filtro. El tope se comprueba al guardar el documento y otra vez al calcular. El promedio de una escala se calcula sobre los casos con respuesta sustantiva, no se publica con menos de 30 casos y, con un filtro activo, tampoco cuando alguna opción de ese estado quedó sin cifra. La diferencia con el total la escribe R en la celda; el navegador no resta.
- **Navegación** (reemplaza, en lo que toca al inspector y a la biblioteca, lo que decían la sección 9 y la enmienda anterior). El módulo conserva su ruta. Su primera sección es la actual, con sus pestañas; le siguen Datos, Diseño, Recorridos y Publicación. Las pestañas de Diseño y de Recorridos salen del documento (páginas y recorridos por identificador estable). Se declaran dos parámetros de alcance propios del tablero: `vista=previa` y `filtro=variable:codigo`. La biblioteca y el inspector de Diseño son zonas fijas de la pantalla, no paneles direccionables.
- **Superficie publicada** (amplía la sección 11). Los componentes de bloque y de vista que comparten la app y el visor no importan el kit de la app ni sus utilidades: viajan al visor y tienen que pesar poco. Las carpetas que forman esa superficie se declaran en una lista que leen los contratos del kit; fuera de esa lista los contratos rigen igual.
- **Paquete** (amplía la sección 10). Las claves nuevas del documento entran en la lista cerrada. Los datos se escriben también en una forma que el visor puede leer cuando el paquete se abre desde el disco, sin servidor. Los polígonos de las áreas del estudio viajan como recurso del paquete.
- **Forma congelada.** La forma exacta es la que validan `.tablero_normalizar` (R) y `tablero/modelo/tipos.ts` (frontend) sobre el mismo documento de prueba, `api/tests/testthat/fixtures/tablero/documento-v1-completo.json`. Precisiones frente al prototipo: las claves de un paso de recorrido van en minúsculas con guion bajo (`pagina`, `filtro_a`, `filtro_b`, `foco_b`, `mapa_modo`, `saltar_sin_cifra`, más `puntos`, `alinear` e `imagen_alt`); el recorrido tiene un solo `patron`, con valores de partida; un logo es `{id, alt}`, donde `id` es el identificador de un archivo del proyecto, y la imagen de un paso es uno de esos identificadores; un ámbito territorial es `{codigo, ubigeo}`, con ubigeo de 2, 4 o 6 dígitos según el nivel; `_otros` es un identificador reservado de agrupación; un color lleva 6 u 8 dígitos hexadecimales.
- **Lo que se guarda y aún no se calcula.** El documento admite el promedio, las cifras por ítem, los filtros fijos y la comparación con el total antes de que el motor los calcule. Mientras tanto, pedir esa cifra o armar el paquete falla con un mensaje que dice que todavía no se calcula; nunca devuelve una cifra con la base equivocada.
- **Nulos.** Un valor nulo viaja como `null`. Las rutas del tablero lo escriben así, y la lectura tolera un objeto vacío en un campo opcional.
- **Candado de versión** (precisa la sección 3). La capacidad se exige desde la primera vez que el tablero se guarda (`revision` de 1 o más), tenga o no páginas, porque Datos se configura antes de crear una página.
- **Lo que no viaja.** La nota del expositor de un paso y la lista de preguntas excluidas se retiran al armar el paquete. Dentro de paletas, rótulos, formas y agrupaciones solo el primer nivel es libre (nombres de lista, de pregunta o de código); debajo rige la lista cerrada.
- **Deuda.** El anonimizador de proyectos no recorre todavía los textos libres del tablero (títulos, rótulos, titulares, notas). Se cierra antes de versionar un proyecto de referencia con tablero.
- **Filas de una tabla.** Qué filas y columnas trae una tabla no depende de los casos del estado: con un filtro son las de la tabla sin filtro, y una base menor que 5 no trae ninguna. Si un estado listara solo las opciones con casos, se sabría qué respondió un grupo de menos de 5 personas aunque no se publique ninguna cifra.
- **Clic en un gráfico.** En el tablero publicado un clic resalta la categoría en los demás bloques y no filtra, salvo que el analista lo cambie para un bloque. Se filtra desde la barra de filtros.

## Enmienda del 2026-11-21: protección entre estados, promedio y agrupaciones

Decisiones de Gonzalo del 2026-11-21 tras dos pasadas de revisión metodológica sobre el motor de la etapa E3.

- **Protección entre categorías de un filtro (P14).** La regla de la sección 7 protegía cada tabla por separado, y una
  celda oculta con filtro se despejaba como el total del estudio menos las demás categorías del filtro. Las categorías
  de cada filtro declarado se calculan juntas: cada fila debe sumar la celda del estado sin ese filtro, y se oculta la
  celda visible de menor n hasta que ninguna fila deje una sola celda oculta. Vale para frecuencias, respuesta
  múltiple, grupos, promedio, media y partes. La afirmación de la sección 7 de que una celda tiene el mismo estado por
  el camino del cruce y por el del filtro pasa a ser una obligación del motor.
- **Dos filtros y cruce con filtro (P18).** Con dos variables de corte la protección por filas no basta. El motor
  comprueba que ninguna celda oculta quede determinada por lo publicado (celdas visibles, bases de estado, sumas al
  estado padre en cada eje, grupos, promedio) y oculta celdas hasta que así sea; si no converge, ese bloque no se
  publica con esos dos filtros.
- **Total de comparación (P15).** `comparar_total` compara con la cifra del estudio, sin filtro fijo ni del lector, y se
  rotula "Total del estudio" con su base.
- **Promedio (P16, P19).** Solo en preguntas cuya lista de opciones el analista confirmó como escala en la sección
  Datos; la detección de Analítica solo propone. Entran los códigos sustantivos declarados; un código que parece
  especial y no está configurado hace fallar la medida. La base de un promedio son los casos válidos.
- **Agrupaciones (P17).** El n de un grupo es la suma de los n de sus opciones y el mínimo de casos se aplica después de
  sumar. Su base es la de la tabla, que incluye "no sabe" y "no responde". Los grupos de una pregunta no se solapan. Un
  grupo cuya suma admite un solo reparto entre sus opciones ocultas no se publica. Los extremos favorable y
  desfavorable exigen escala confirmada.
- **Costo conocido.** Con un filtro, en el proyecto de referencia `acnur_acg`, 122 de 692 celdas antes visibles pasan a
  ocultas (17.6 %).

## Enmienda del 2026-11-21: la regla de cifras por defecto no oculta (P20)

Decisión de Gonzalo del 2026-11-21, después de medir el costo de la protección de la enmienda anterior (en
`acnur_acg`, 24.7 % de las cifras visibles pasaban a ocultas con un filtro y 43.9 % con dos) y de compararla con la
práctica de los tableros de encuestas por muestra.

- El documento gana `proteccion` y `mostrar_casos`. `proteccion` vale `"aviso"` por defecto, también cuando falta.
- **Modo aviso (por defecto).** Ninguna cifra se oculta. El tablero muestra porcentajes; el número de casos de cada
  opción viaja y se muestra solo si el analista activa `mostrar_casos`. La base de cada gráfico viaja siempre. Una
  base mayor que 0 y menor que `minimo_casos.insuficiente` (30) lleva el aviso de base pequeña; una base de 0 no trae
  celdas. No se arma la red entre estados ni corre la auditoría de despeje.
- **Modo estricto.** Todo lo de la sección 7 y de la enmienda de protección entre estados (P11 a P14, P17, P18) se
  conserva en el motor con sus pruebas, sin exponerse en la interfaz. Es el modo para un estudio casi censal de un
  grupo chico. La tercera pasada de revisión metodológica sobre el régimen de dos filtros queda pendiente y es
  condición para ofrecerlo.
- No cambian con el modo: el promedio y los extremos solo en escalas confirmadas por el analista (P16, P19), el total
  de comparación (P15), el tope de dos preguntas por cifra y las agrupaciones sin solape.
- Consecuencia aceptada: con los casos activados, un tablero publicado muestra conteos chicos. Lo decide el analista.

## Enmienda del 2026-11-22: varias bases, sin plantillas y dirección visual (P21 a P23)

Decisiones de Gonzalo del 2026-11-22.

**Varias bases en un tablero (P22).**

- El documento gana `bases {predeterminada, rotulos}`. La página lleva `base_datos` y sus consultas la heredan; una
  consulta puede fijar la suya. En los resultados, `base` sigue siendo el número de casos del denominador y la base
  de datos se llama `base_datos`.
- Las capas del analista (`rotulos`, `agrupaciones`, `escalas`, `excluidas`, `paletas`, `territorio`) se guardan por
  base. Un documento anterior se migra al leerlo.
- Una consulta puede comparar la misma pregunta entre bases con `comparar_bases [{base_datos, variable}]`; el
  resultado trae una parte por base. La equivalencia de preguntas entre bases se consulta en `GET /equivalencias`.
- Un filtro cuya pregunta no existe en la base de una consulta no la afecta, y el resultado lleva el aviso
  `filtro_no_aplica`. `cortes.origen` dice de qué base sale cada corte.
- Con más de una base no se resuelve una consulta sin base fijada (`E_TABLERO_BASE_SIN_FIJAR`). Los demás errores son
  `E_TABLERO_BASE` y `E_TABLERO_COMPARAR_BASES`.
- En el paquete las bases viajan como `b1…bn` con su rótulo; el nombre interno no sale del proyecto.
- Renombrar o quitar una base en la sesión actualiza el documento.
- Cruce, promedio por segmento y mapa en otra base que la activa (enmienda del 2026-12-19): con la configuración de
  Analítica por base, se calculan con la configuración de ESA base, sobre la misma base que publica sus frecuencias,
  con sus variables de cruce y sus exclusiones de categorías, igual que Cruces con esa base activa
  (`dashboard_tablero_cruces_otra_base.R`). La única que no se cruza es una hija de repeats que no es la activa: el
  motor responde `E_TABLERO_BASE` con el motivo `cruce_fuera_de_la_activa`. Antes el límite valía para toda otra base,
  y un estudio multiactor con varios públicos en una base solo podía mostrarlos juntos.

**Sin plantillas (P21).** No hay plantillas ni pantalla Empezar. Un tablero nuevo abre en el lienzo vacío con la
biblioteca a la vista. Las plantillas del motor (`dashboard_tablero_plantillas.R`) no se ofrecen en la interfaz.

**Dirección visual del editor (P23).** Datos a la izquierda, lienzo al centro y el papel de cada pregunta a la vista
en casillas (Pregunta, Comparar por, Filtro y, con varias bases, Base), sin estantes ni píldoras. Superficies planas,
jerarquía por tipografía e íconos del shim de lucide. Los controles comunes viven en `tablero/editor/controles/` y
las tres secciones restantes (Datos, Recorridos, Publicación) usan los mismos. La paleta de partida del tablero sigue
la del módulo Gráficos, para que un mismo dato lleve los mismos colores en el tablero y en el PPT.

## Enmienda del 2026-11-22: los recorridos son escenas

Decisión de Gonzalo del 2026-11-22 (vuelo con reacomodo y responder en vivo). Detalle en
`docs/qa/diseno-recorridos-escenas-2026-11-22.md`.

- Un paso de recorrido es una escena: encuadre de hasta cuatro bloques (o una página entera) con su principal,
  composición de una lista cerrada, capa de presentación (cifra, anotación, cita, imagen y forma), estado
  (filtro declarado, opción resaltada y "comparar por"), movimiento y nota del expositor.
- Un recorrido puede tener gráficos propios (`graficos`), con ids únicos en todo el documento.
- Sigue en `tablero/v1`, que no salió en ninguna versión. Una lámina guardada se lee como escena al abrir el
  tablero, sin perder campos; las claves de lámina no se escriben más. El candado de versión no cambia.
- El paquete suma `datos/_recorridos/<recorrido>/`: gráficos propios en cada estado declarado y las comparaciones
  de cada escena en su estado. La nota del expositor sigue sin viajar y `nota` sale de la lista cerrada.
- Responder en vivo no escribe el documento. En la app usa consultas sueltas; en el tablero publicado solo
  ofrece lo que el paquete trae. Una suma de opciones se toma de una agrupación declarada.

## Enmienda del 2026-11-23: vista de armado, responder en vivo y paquete con escenas

Registro de lo construido en el loop de la noche del 22 al 23 de noviembre (commits `0c542cc2a` a `95ae50d45`). Las decisiones de esta enmienda se tomaron sin consulta, sobre el prototipo y el diseño que Gonzalo aprobó el 2026-11-22, y quedan para su revisión (checklist, "Decisiones tomadas el 2026-11-23 sin consulta"). No cambia el schema `tablero/v1`, la forma de lo que se guarda en el `.pulso` ni el candado de versión.

- "Comparar por" también es una forma propia del mapa de calor, las líneas y la dispersión: cada uno elige la pregunta de sus columnas sin cambiar de tipo, y el bloque dice qué le falta antes de pedir cifras. Los demás tipos comparables pasan a Cruce.
- Responder en vivo ocurre solo en Presentar, en la app. El estado vive en un store que no escribe el documento ni la dirección y no marca el proyecto. Todas las cifras salen del motor como consultas sueltas de `POST /resolver`; el navegador no calcula ninguna. El tope de dos preguntas por cifra se cuenta antes de pedir y lo que no cabe se muestra apagado con su causa. En modo estricto solo se ofrecen cortes declarados.
- "Guardar como escena" es un guardado normal del documento. Si el filtro de la respuesta en vivo no está declarado, se ofrece declararlo, y con dos filtros se ofrece combinar dos filtros. Al aceptar, el tablero publicado ofrece ese filtro y el número de estados del paquete crece; el tope de estados sigue aplicando al publicar.
- El tablero publicado dibuja el escenario, la rejilla de escenas y el mapa del tablero. El modo en vivo no entra al visor, y el cálculo de las páginas de prueba (`tablero/arnes/`) no se importa desde producto ni desde el visor. Tope del visor: 300 kB comprimido; última medición, 178.8 kB. (La enmienda del 2026-11-25 lo reemplaza por 360 kB.)
- El paquete suma a cada lista de `indice.json` el enunciado de su pregunta (`etiqueta`), tomado del instrumento, para nombrar la pregunta de "comparar por" aunque no sea un filtro declarado. Pasa por la lista cerrada y por el detector de datos personales. La nota del expositor sigue sin viajar.
- Dirección del tablero publicado: se escribe `escena=` y `lamina=` se lee solo como alias. En la app, `panel=maquetas` se retira y abre la sección sin panel.
- Pendiente de decisión de Gonzalo: la base de cada grupo en un cruce o en "comparar por". Con la regla de cifras por defecto (P20) el motor no publica los casos de cada grupo y el aviso de base pequeña mira solo la base total: un grupo de 2 casos sale como porcentaje sin aviso. Opciones: dejarlo, publicar siempre la base de cada grupo, o avisar "Base pequeña" por grupo.
- Condición para ofrecer el modo estricto en la interfaz: probar que una consulta suelta en vivo recibe la misma protección entre estados que un bloque pedido por id.

## Enmienda del 2026-11-23 (segunda): base de cada grupo y destino de publicación

Dos decisiones de Gonzalo del 2026-11-23.

- **"Publica todas la base de cada grupo".** Con la regla de cifras por defecto (P20) y sin "mostrar casos", cada grupo de un cruce publica su base: toda celda con segmento conserva en `denominador` la base de su grupo, en casos sin ponderar, la misma definición que la base total del gráfico y que Cruces de Analítica. Vale para cruces, promedio por segmento, mapa de calor, la consulta comparada de una escena, el mapa de resultado y el paquete. Los casos de cada opción (`n`) siguen viajando solo con "mostrar casos"; un resultado sin segmentos y el modo estricto no cambian. Consecuencia aceptada: con la base de un grupo a la vista, los casos de cada opción de ese grupo se pueden deducir del porcentaje. Hecho en el motor (`api/R/dashboard_tablero_modo.R`); falta que los bloques muestren esa base en todos los cruces y no solo en "comparar por". Sin decidir: un aviso de base pequeña por grupo.
- **Destino de publicación: Cloudflare.** Un tablero se publica como un sitio estático propio (Workers con Static Assets), subido desde la app por HTTP con un token guardado en Conexiones, fuera del proyecto. La dirección es `<parte legible>-<seis caracteres aleatorios>.<subdominio de la cuenta>.workers.dev`; la parte legible la escribe el analista y no se toma del proyecto ni del estudio. El acceso sigue siendo por dirección no listada. El proyecto guarda qué enlace corresponde al tablero y con qué revisión se publicó; el token y el identificador de cuenta no entran al `.pulso`. El resto del diseño (rutas, job, textos, no subir las copias `.js` del paquete, cabeceras para que no se indexe) está en el contrato `contrato-publicar-cloudflare.md` de la carpeta de continuidad y queda para revisión de Gonzalo. Hecho: el motor, probado sin red contra un Cloudflare simulado. Falta: las pantallas de Conexiones y de Publicación, y la prueba real con la cuenta, que resuelve los supuestos que la documentación no confirma. Nada se ha subido.
- Una escena que compara por una pregunta excluida da un aviso de revisión que detiene el armado, y el índice del paquete nunca lista una pregunta excluida. Sin decidir: si un bloque de página que usa una pregunta excluida también debe detener el armado.

## Enmienda del 2026-11-23 (tercera): tarjeta de diferencias guardada y publicada

El diseño del menú de una opción (aprobado por Gonzalo el 2026-11-23 con su prototipo) pide guardar la tarjeta en una escena y llevarla al tablero publicado. Las decisiones siguientes las tomó el loop sin consultas, por la opción conservadora y reversible, para revisión de Gonzalo.

- El estado de una escena gana `diferencias`: null o `{bloque, lado, variable, codigo, por, otra}`. Un documento sin la clave se lee como null; sigue en `tablero/v1` y el candado de versión no cambia.
- La tarjeta guardada y la de Presentar salen de la misma consulta del motor. El paquete la calcula al publicar para el grupo guardado y la lleva en `datos/_recorridos/<recorrido>/diferencias~<escena>.json`, sin p, p ajustado ni regla; sus líneas viajan como `lineas` porque `nota` sigue fuera de la lista cerrada.
- El tablero publicado dibuja la tarjeta fija: las fichas se ven y no cambian el grupo; con otro filtro del lector la tarjeta no muestra cifras. Una tarjeta que el motor no puede calcular detiene el armado como un recorrido roto.
- Decisiones del loop, con su alternativa: "comparar por" y la tarjeta no conviven en una escena guardada (alternativa: que convivan, con su propio reparto); la tarjeta exige que su bloque esté en el encuadre de la escena (alternativa: cualquier bloque de la vista general); si el motor no puede calcularla se detiene el armado (alternativa: publicar la escena sin tarjeta y con aviso); en Armar se ve y se quita, y el grupo se cambia en Presentar (alternativa: cambiarlo también en Armar); se publica con la regla de significancia vigente en Gráficos, como las láminas (alternativa: exigir una regla guardada).

## Enmienda del 2026-11-24: gráfico en foco

Gonzalo pidió construir el recorrido por el gráfico en foco guiándose del prototipo, sin esperar su visto bueno (2026-11-24). El diseño está en `docs/qa/diseno-grafico-en-foco-2026-11-24.md`; las decisiones de su sección 8 las tomó el loop por la opción recomendada y quedan para revisión de Gonzalo.

- Lo que se ve al presentar es un paso (disposición, condiciones y tarjeta), y cada escena tiene un hilo de pasos en memoria. El documento `tablero/v1` no gana claves, no hay dirección nueva y nada se escribe hasta "Guardar como escena".
- "Volver al guion" regresa al guion sin borrar el hilo: al volver a la escena se ofrece "Retomar". Sustituye a "Volver al guion lo borra" del contrato de escenas (sección 4.1) y a la regla de un solo estado en vivo de la enmienda del 2026-11-23. Esc retrocede un paso (primero cierra lo que está encima y la tarjeta); la primera vez que se avanza fuera del guion se vuelve a él.
- Tocar el cuerpo de un gráfico lo lleva al foco; tocar una opción abre su menú. El clic en el espacio libre solo avanza en el guion.
- En la tarjeta de diferencias de una agrupación, la decisión de ajuste es la de las tarjetas de las láminas (ADR 0129): el p de una agrupación no entra en la familia y se ajusta por interpolación (`.sig_bh_q`). El ADR 0128 sigue rigiendo para las notas y los gráficos multiapilados.
- El tablero publicado no tiene modo en vivo; lo que reciba del foco y de dos gráficos a la vista es lo que trae el paquete. Esa tanda no está construida.

## Enmienda del 2026-11-24 (segunda): archivo HTML único

Pedido de Gonzalo del 2026-11-24: "agrega el HTML único (opcional y con advertencia cuando pesa demasiado)". Amplía las secciones 10 y 12; no cambian `tablero/v1`, `paquete/v1`, el `.pulso` ni el candado de versión.

- Publicar ofrece una tercera salida, "Archivo HTML único", junto a la carpeta o el zip y al enlace público, sin reemplazarlos: un solo `.html` que se abre con doble clic, sin servidor y sin red, registrado como entregable propio (`dashboard_tablero_html`). Se arma solo el formato elegido.
- R lo arma desde la carpeta ya verificada: cada JSON del paquete va una vez en un bloque `<script type="application/json">` con su ruta y con todo `<` escrito como `\u003c`; las imágenes van como data URI; el visor y su hoja, dentro del archivo. Las copias `.js` no viajan en el HTML y fuera de los bloques no hay texto del tablero.
- El HTML se vuelve a desarmar en una carpeta que tiene que ser idéntica, archivo por archivo, a la verificada, y esa carpeta pasa otra vez la lista cerrada, las bases por código y el detector de datos personales, con las mismas funciones. Si algo falla no queda archivo. El detector no se corre sobre el texto del HTML entero.
- El resumen previo estima el tamaño por partes (visor, cifras, imágenes y mapas). Desde 10 MB la revisión dice el tamaño, qué lo hace pesar y que el zip pesa menos. Publicar sigue disponible. El archivo no se piensa como adjunto de correo: Gonzalo, 2026-11-24, "no los vamos a adjuntar al correo, lo subimos a un Drive y ahí les compartimos el enlace". Por eso el aviso no habla del correo y tiene un solo nivel; los 10 MB son provisionales y el valor final sale del tiempo de apertura medido en la verificación desde el disco.
- El visor lee primero los datos incrustados, con cualquier protocolo; la dirección del tablero no cambia. No toca el modo público ni las credenciales.
- Criterio de cierre de toda salida que se abre desde el disco (zip y HTML único): un tablero con recorrido comparativo se exporta, se abre con `file://` sin servidor y sin red, y se recorre pantalla por pantalla con capturas. Lo que falle desde el disco es un defecto.

## Enmienda del 2026-11-24 (tercera): gráfico comparado guardado y publicado

Pedido de Gonzalo del 2026-11-24: que la app, el tablero publicado y el prototipo sean iguales. Reemplaza la decisión 4
del diseño de comparar gráficos ("la forma elegida no se guarda en esta construcción"). Sigue en `tablero/v1`; el
candado de versión no cambia y no hay migración.

- Una sola regla decide qué se compara, en vivo, en el guion y en el publicado: la de responder en vivo. Solo cambia de
  dónde salen las cifras: del motor en la app, del paquete en el visor.
- Cada entrada del encuadre gana `comparar_forma` (null o una forma de una lista cerrada) y `comparar_grupos` (null o
  de 2 a 12 códigos de la pregunta de comparar). Null es la automática y los de partida. Una forma que ya no cabe se
  dibuja con la automática y Armar lo dice; un código que ya no existe detiene el armado.
- `escena~<escena>.json` lleva, además de la consulta comparada, las consultas por grupo y por ítem que pide el
  gráfico (`via`, `parte`) y la lista de grupos de la pregunta de comparar con el corte de la escena
  (`categorias_de_comparar`). Los mapas por grupo leen estados que ya viajan. No se suma ningún estado.
- Una comparación vale solo para el estado de su escena; con otro corte, el gráfico entero, Total incluido, dice que
  no está disponible.
- En modo estricto no se piden grupos uno por uno ni mapas por grupo. Fuera de la base activa no se compara.

## Enmienda del 2026-11-25: el tablero publicado lleva la sala del gráfico en foco

Pedido del dueño del producto del 2026-11-25: los recorridos con sus transformaciones deben estar completos también en
el archivo publicado. Estado de esta enmienda: propuesta del loop de trabajo, pendiente de ratificación del dueño del
producto; corregida el mismo día tras una revisión de contratos independiente. Reemplaza, en la sección 11, "tope de
300 kB" y, en la enmienda del 2026-11-23, "El modo en vivo no entra al visor" y "Tope del visor: 300 kB".

- El tablero publicado monta la misma sala que la app (`vista/SalaEnVivo.tsx`): gráfico en foco con su vuelo, hilo de
  pasos, deshacer y rehacer, menú de esfera, fichas de forma y de grupos, dos gráficos con uno traído de la página,
  filtros declarados e ir a una escena por su número. Esto reemplaza la frase "El modo en vivo no entra al visor" de la
  enmienda del 2026-11-23.
- Lo que el tablero publicado no ofrece es lo que pide una cifra al motor: Preguntar, Respuestas, Guardar como escena,
  el menú de una opción y la tarjeta de diferencias en vivo. "Diferencias" y "Guardar" se ven apagadas con su causa.
  El código de esas piezas no debe viajar en el visor; hoy viaja parte (`vista/opcion/` y `vista/accionesDelBuscador.ts`
  por `vista/SalaEnVivo.tsx`) y queda como deuda por retirar.
- Regla: el publicado no calcula ni deriva una cifra. Qué puede hacer el navegador con cifras publicadas: elegir entre
  ellas (la mayor, con la regla de la cifra destacada), ordenarlas, resaltarlas, repartir el espacio entre gráfico y
  tabla y animar de un valor publicado a otro. No suma, resta, promedia ni recalcula un porcentaje. Dos excepciones
  existen hoy, en la app y en el publicado, y se retiran: la suma de "Otras opciones" de la dona
  (`bloques/donaConOtras.ts`) y la resta de casos sin respuesta al comparar (`bloques/comparado/comparado.ts`). Su fuente (`visor-tablero/vivoDelPaquete.tsx`
  y `catalogoDelPaquete.ts`) responde solo lo que el paquete trae calculado: los estados de página y de gráficos de
  `indice.archivos`, las comparaciones guardadas en una escena cuando coinciden bloque, pregunta, parte y corte, y los
  grupos de `categorias_de_comparar`. Una comparación guardada con un corte no sirve para otro corte. Lo que no viaja se
  muestra apagado con su causa en llano.
- El publicado ofrece además Ordenar y Orden original, el reparto entre gráfico y tabla, "Mismo gráfico comparado" y
  la esfera de esquina. Ninguno se guarda en una escena ni viaja en la dirección: el hilo de pasos vive en memoria,
  como en la app. Los menús de la sala (esfera, "Más", opción) no son paneles direccionables: viven dentro del panel
  Presentar, y el visor no usa el enrutador de la app.
- El paquete sigue en `paquete/v1` y gana dos campos, que un visor anterior ignora: `sin_respuesta_en_cruce`
  `{variable, casos, estado, motivo}` en todo resultado de un cruce (casos sin ponderar; se publica con su número siempre que el cruce publique su base, también en protección estricta y
  cuando son de 1 a 4 casos; va `suprimida` con el motivo `base_suprimida` si el cruce no publica su base, y `no_se_cuenta`
  si la pregunta de los grupos es de respuesta múltiple) y `base_datos`, como código, en cada entrada de `categorias_de_comparar`. Sin
  el campo, el visor no escribe la nota de casos sin respuesta. Decisión del dueño del producto del 2026-11-25: los casos sin respuesta de un cruce no
  son una cifra protegida cuando el cruce publica su base. El número sale restando bases que el resultado publica por
  diseño (la base del cruce menos las de sus grupos), y que alguien no haya respondido no dice la respuesta de nadie.
  Medido antes de decidir, sobre la base analítica: tenían de 1 a 4 casos sin respuesta 0 de 484 cruces en un estudio
  de referencia y 603 de 7,056 (8.5 %) en otro de 172 casos. El aviso `grupos_sobre_otra_base` escribe ese mismo número,
  y con la misma regla van los casos con un valor que no es ningún grupo (`segmento_sin_columna`), los casos sin
  respuesta de un mapa y, en una cifra sin filtro, los casos que quita una exclusión de Cruces. La regla no alcanza a
  los conteos de quienes dieron una respuesta concreta, que siguen la regla de las celdas: la base de un grupo con
  menos casos que el mínimo, los casos de una opción sin área del mapa y los casos que una exclusión de Cruces quita
  dentro de un filtro. Si el campo no se publica, ningún aviso escribe su número. El motivo `menos_del_minimo` deja de
  producirse; un paquete publicado antes puede traerlo y se lee por `estado`.
- `territorio.cuentas` del resultado de un mapa (cobertura, resultado y áreas ordenadas) gana cuatro campos, iguales
  en los tres para una misma variable territorial y un mismo estado, en casos sin ponderar con el filtro vigente:
  `casos_total` (el mismo conteo del bloque Cifra de casos y de `indice.resumen.casos_por_estado`), `casos_en_mapa`,
  `casos_fuera` y `casos_fuera_por_motivo` (tres entradas `{motivo, casos, estado}` en este orden: `sin_respuesta`,
  `sin_ubigeo`, `sin_poligono`). Suman por construcción. En protección estricta, `sin_respuesta` sigue la decisión de
  arriba; los demás cuentan a quienes respondieron y siguen la regla de las celdas. No son la base de la cifra de un
  mapa de resultado, que cuenta además quién respondió su pregunta. Quedan fuera, porque pedirían ampliar más el paquete: "Frente al total" en un estado
  filtrado y comparar con un filtro puesto.
- Precisión: las rutas del tablero y el paquete escriben los números con 15 cifras significativas
  (`TABLERO_JSON_DIGITOS`). El redondeo se hace una sola vez, al mostrar.
- El visor puede guardar en el navegador del lector preferencias de interfaz (hoy, dónde van los controles de
  Presentar). Nunca guarda datos del tablero y funciona igual si el navegador no deja guardar.
- Tope del visor: sube de 300 a 360 kB comprimido. Mediciones: 329.1 kB al subir el tope (sin la sala, 289.3 kB) y
  338.5 kB en `cc2fc0092`. Se mide en `pnpm build` y en el CI de cada push (`scripts/visor-peso.mjs`) y existe para detectar código de la app que entra al
  visor sin servirle, no para limitar lo que el lector puede hacer; el archivo HTML único pesa con el visor cerca de
  1 MB antes de los datos, lejos de su aviso de 10 MB.
- Tope del visor, segunda subida el mismo día: de 360 a 380 kB comprimido, decidida por el dueño ("Sí, sube a 380").
  Con los gráficos de resumen, la esfera completa y la metamorfosis el visor pesaba 367.3 kB; el recorte del CSS de
  pantallas de la app y de las fuentes web lo dejó en 363.9 kB (`5089025ae`). Lo que queda es función viva del visor
  (React, lector del paquete, esfera, exportación de imagen, mapa).

## Enmienda del 2026-11-26: el bloque mide lo que se declara en Diseño

- Decisión de Gonzalo: el tamaño que el analista fija en Diseño se respeta en Vista previa, en el tablero publicado y al
  presentar. Ninguna fila crece por un bloque ni estira a su vecino. Lo que no cabe se resuelve como en Diseño ("y N
  más") y se ve completo en pantalla completa.
- Reemplaza la regla del 2026-11-24 que hacía del alto declarado un mínimo (filas `minmax(36px, auto)` en la página y
  bloques de una fila estirados al más alto con `igualarFilas`).

## Enmienda del 2026-11-26 (segunda): la caché se invalida por contenido, no al guardar

- La sección 5 decía que los resultados resueltos "se invalidan al guardar el documento y cuando cambia la base
  analítica". Se cambia la primera mitad. Cada resultado se guarda bajo una clave con solo lo que decide sus cifras: la
  consulta del bloque, si es ficha técnica o mapa, la opción que ubica un mapa, el filtro fijo y la base de su página, la
  base con que se calcula, el filtro del lector, la base activa y, del documento, las bases y sus rótulos, los filtros
  declarados, el mínimo de casos, la protección de cifras, mostrar casos, las agrupaciones, las escalas y el territorio.
  Con protección estricta entran además los segmentos con que el documento cruza las preguntas de esa base. La revisión
  del documento no entra. Guardar no vacía los resultados: mover un bloque, cambiar su tamaño, título, tipo de gráfico o
  aspecto, o cambiar el tema, los logos o el nombre de una página reusa lo calculado. Las familias de estados se vacían al
  guardar solo si cambió algo de esa lista.
- La base preparada de cada base del estudio, el resumen de la fuente y la preparación de Cruces de cada segmento también
  son caché derivable: viven en memoria por sesión, fuera de `state.rds`, y se descartan cuando cambia la base preparada
  de Analítica, sus archivos, la configuración de Analítica, Codificación, el estudio, las etiquetas propias o las
  revisiones del instrumento. La invalidación por cambio de la base analítica sigue igual.
- Un campo nuevo del documento entra en la clave mientras no se declare fuera. `test-dashboard-tablero-cache-clave.R`
  tiene un caso por cada campo que decide cifras y comprueba que lo que queda fuera no cambia el resultado del motor.

## Enmienda del 2026-11-26 (tercera): estilo y color del bloque, y mapa por zonas

- Decisión de Gonzalo: todo bloque de datos va en tarjeta blanca sin borde, con radio de 18 px y sombra difusa, sobre
  una página gris neutra. No hay variante sin marco ni fondo de color. El aspecto del bloque admite dos claves de
  presentación: `estilo` (`destacado`, la misma tarjeta con la cifra y el título un paso más grandes; o `seccion`, solo en
  el texto: un título a todo el ancho, sin tarjeta, con línea de apoyo y un filete) y `color` (entero del 2 al 6: el tono
  de un gráfico de una serie, elegido entre los seis de la categórica del tablero, `--pulso-tablero-cat-1` a `-6`). Sin
  clave, la tarjeta y el tono 1, el azul de la línea gráfica de Pulso. No hay color libre; en una cifra el tono va a la
  cifra, nunca al fondo. Un valor que ya no existe se lee como tarjeta.
- Ninguna de las dos claves entra en la clave de cifras ni cambia el tamaño de la celda. Viajan al paquete dentro de
  `aspecto` y el lector las pinta igual que Diseño. El tema oscuro del tablero es gris (#14171C y #1C2026) con sus tonos
  validados contra ese fondo, y el fondo es liso en Diseño, Vista previa y publicado.
- El editor no propone plantillas: al elegir el tipo dice en una frase cuál conviene según el número de opciones, y señala
  la página uniforme (tres o más bloques del mismo tipo, tamaño y estilo) con acciones de un clic que se deshacen.
- Mapa por zonas: `territorio.zonas` (por base) declara el nivel, las preguntas que nombran el área con el ubigeo de cada
  opción y los grupos de áreas. Una zona puede reunir áreas de varias preguntas, por eso no es una agrupación. El cruce
  es por ubigeo; un caso en un área sin zona sigue en la base y se avisa. El mapa de cobertura admite la forma "Zonas":
  cada zona con un tono de la categórica, las áreas fuera de zona en gris sin leyenda y las barras por zona al lado.
  `territorio` entra en la clave de cifras; `aspecto.modo_mapa` no.

## Enmienda del 2026-11-27: histograma y variantes de bloque

- El tablero suma el tipo `histograma` con la medida `tramos` (`dashboard_tablero_histograma.R`). La consulta lleva
  `tramos = {criterio, ancho}`: `sturges` es el de partida y no se escribe, `freedman` sigue al rango intercuartil y
  `amplitud` exige `ancho > 0`. Los cortes salen de toda la base de la fuente, de modo que los tramos son filas estables;
  sobre un dato entero se cierran por los dos lados ("18 a 20"). El resultado tiene la forma de una frecuencia y `tramos`
  y `criterio` entran en la lista cerrada del paquete. Como `consulta` entra entera en la clave de cifras, el criterio la
  cambia.
- Cada bloque puede llevar `aspecto.variante`: `torta` (dona), `columnas` y `lollipop` (barras), `brecha` (cruce, de 2 a 4
  grupos), `cuadrantes` (dispersión, corte en el total del estudio o, sin él, en la mediana de los puntos) y `divergente`
  (escala, centrada en el punto neutro con la paleta de escala de los informes). La variante es presentación: el motor no
  la lee, no entra en la clave de cifras y el bloque conserva su tipo. No se ofrece donde no cabe.
- "Comparar por" del lector (2026-11-27): junto a los filtros, el lector elige una de las preguntas declaradas como filtro
  y cada bloque que se compara por cruce se parte con la metamorfosis de la sala; el estado vive en `comparar=<variable>`.

## Enmienda del 2026-11-27 (segunda): "Comparar por" en el tablero publicado

- El paquete gana `datos/_comparar/<pagina>+<variable>.json` (clase "comparar"), con las cifras de cada bloque que se
  compara por el cruce, sin filtro, calculadas con la regla de responder en vivo y la protección de los estados de
  página. Con un filtro puesto el control queda apagado y lo dice, porque precalcular filtros por preguntas multiplicaría
  los archivos por el número de estados. Tope del visor: de 380 a 385 kB comprimido (381.2 kB con este cambio),
  autorizado por Gonzalo ("Sí, llévalo", con el aviso de que pesaría más).

## Enmienda del 2026-11-27 (tercera): el tablero nuevo reemplaza al anterior y los recorridos se publican aparte

- El módulo abre en el tablero nuevo (Diseño si tiene bloques, Datos si no) y la sección "Tablero anterior" sale de la
  navegación; sus direcciones redirigen y no se escriben. Decisiones de Gonzalo: Base de datos se retira, Relaciones se
  cubre con Cruce y "Comparar por". Un proyecto con `dashboard_config` y sin `dashboard_tablero` hereda una vez título y
  logo sin marcarse modificado. El código del tablero anterior sigue en el repo hasta que se confirme su borrado.
- Cada recorrido lleva `publicar` (verdadero por defecto). Los que no se publican no viajan en el paquete ni aparecen en
  la cabecera del lector, y siguen disponibles en Recorridos para presentar.

## Enmienda del 2026-11-27 (cuarta): quien arma decide qué se compara

- `cortes.comparar` lista los filtros declarados que el lector puede elegir en "Comparar por" (interruptor "Ofrecer para
  comparar" en Datos > Filtros). Sin la clave se ofrecen todos, como en los tableros ya armados; con una lista vacía el
  control no aparece. No decide cifras (fuera de la clave de caché) ni viaja al paquete: el armado precalcula solo esas
  preguntas y el visor las descubre por el índice. No hay interruptor por bloque, y el bloque que no se compara queda
  simple, sin nota. Decisión de Gonzalo ("solo por variable").

## Enmienda del 2026-11-27 (quinta): tope del visor y avisos del lector

- Tope del visor: de 385 a 400 kB comprimido, autorizado por Gonzalo el 2026-11-27 para dejar margen.
- El lector (Vista previa y publicado) solo muestra avisos de una lista de lectura permitida (base reducida, sin casos,
  filtros que no aplican y similares); los diagnósticos del motor (`fila_sin_codigo`, `categorias_sin_area` y cualquier
  aviso desconocido) quedan en el editor. Decisión de Gonzalo: un tablero para el cliente no lleva notas internas.

## Enmienda del 2026-12-17: tope del visor a 410 kB

- Tope del visor: de 400 a 410 kB comprimido, autorizado por Gonzalo el 2026-12-17. Main pesaba 399.4 kB; los cinco
  estilos y ocho paletas de las láminas de los recorridos suman 1.8 kB y los formatos y paletas del tablero, 2.1 kB.

## Enmienda del 2026-12-26: tope del visor a 415 kB

- Tope del visor: de 410 a 415 kB comprimido. La poda de la hoja quitaba los `@keyframes` que solo nombra la hoja, así
  que el tablero publicado perdía casi todas sus animaciones; restituirlas suma cerca de 0.5 kB y quedaban 0.2 kB libres.

## Notas

- Diseño: `docs/qa/diseno-dashboard-2026-11-20.md`. Estado, hallazgos y decisiones: `docs/qa/checklist-dashboard-reforma-2026-11-20.md`.
- El código de publicación actual cita "ADR 0122 §9" como origen de la lista de claves permitidas y de la marca
  `publicacion/v1`. Esa sección trata de que el modo público no expone el Planner. La lista de lo que viaja en el
  tablero nuevo es la de la sección 10 de este ADR.
- El botón de publicar actual no corre el detector de datos personales; solo lo corre `api/scripts/publicacion_preparar.R`.
  Se corrige junto con la publicación del paquete.
- La construcción del editor y de los bloques dentro de la app espera la aprobación del prototipo por Gonzalo. El motor
  (secciones 2, 3, 5, 6 y 7) no depende de esa aprobación.

## Enmienda del 2026-12-09: retiro del tablero anterior

Decisión de Gonzalo (2026-12-09, "Retirarlo"): el tablero anterior de cuatro pestañas (Resumen, Relaciones, Base de
datos, Dimensiones) sale de la app. Cierra la decisión posterior que dejaba abierta la sección 13 y el ítem D10 del
checklist de la reforma.

- Se borran `DashboardPage`, `tabs/`, `customize/`, `publish/`, `curation/`, `header/`, `source/`, `theme/`,
  `palettes/`, `shared/`, su store y su cliente de API. La ruta de admin ya montaba solo el tablero nuevo desde el
  2026-11-27.
- `PublicArtifactApp` deja de montar el Dashboard: un artefacto público que no es de Monitoreo muestra que se publicó
  con una versión anterior y que se vuelve a publicar desde Dashboard, Publicación. El informe público de Monitoreo no
  cambia.
- El backend del tablero anterior (`router_dashboard.R`, `dashboard_*.R` sin `tablero`) queda por ahora: la
  precarga del proyecto (`project_warmup.R`), el guardado del `.pulso` (`project_pulso.R`), la portada
  (`project_overview.R`) y la auditoría de referencia todavía lo llaman. Se retira en un paso propio, con esas
  dependencias resueltas.

## Enmienda del 2026-12-17: Recorridos es una sección propia, conectada por puertas

Decisión de Gonzalo (2026-12-17, "Sección propia dentro del Dashboard"; descartó volverla módulo propio y solo ordenar
los puentes). Reemplaza, en lo que toca a la barra, lo que la auditoría del editor fijó en K1 y T7 ("Presentar" y
"Grabar escena" en la barra de Diseño).

- Recorridos sigue en `/tablero?seccion=recorridos` y en el mismo documento y paquete. Su barra dice "Recorridos" en
  lugar del título del tablero, y la sección sin `pestana` abre su portada: la lista de recorridos del tablero.
- Diseño y Recorridos se conectan por dos puertas simétricas, cada una un botón con menú en la barra: "Recorridos" en
  Diseño (grabar la vista como escena, presentar, abrir un recorrido) y "Tablero" en Recorridos (ver la escena en
  Diseño, explorar el tablero con su filtro, abrir una página). Las direcciones que cruzan salen de
  `tablero/puentes/`.
- El tablero publicado no cambia. Detalle: `docs/qa/checklist-recorridos-dashboard-integracion-2026-12-17.md`.


## Enmienda del 2026-12-18: el módulo se llama "Presentaciones" y Diseño pasa a "Dashboard"

Decisión de Gonzalo (2026-12-18, "Presentaciones, con Dashboard"). El módulo junta el tablero y sus recorridos, así que
su nombre visible es "Presentaciones", y la sección donde se arma el tablero se llama "Dashboard". Las secciones quedan
Datos, Dashboard, Recorridos y Publicación.

- Solo cambian los rótulos: la ruta `/tablero`, el slug `dashboard`, `seccion=diseno`, el tono
  `--pulso-module-dashboard` y la carpeta `Entregables/Dashboard` del paquete publicado siguen igual, así que los
  enlaces y los proyectos guardados no se tocan.
- La puerta de Recorridos hacia el tablero se rotula "Dashboard" ("Ver la escena en el Dashboard", "Abrir en el
  Dashboard").
- Las notas de versión ya publicadas conservan el área "Dashboard".

## Enmienda del 2026-12-18: el dashboard y cada recorrido son dos entregables

Decisión de Gonzalo (2026-12-18, "Separarlos en dos entregables"): el dashboard y el recorrido comparten módulo porque
los dos trabajan con datos dinámicos, pero son entregables distintos y ninguno lleva al otro. Reemplaza la enmienda del
2026-12-17 en lo que toca a las puertas y lo que el ADR fijaba sobre publicar los recorridos con el tablero.

- El paquete del dashboard sale sin recorridos (`recorridos` vacío en `tablero.json`), así que el tablero publicado no
  muestra la entrada de recorridos ni "Presentar desde aquí" en los bloques.
- Cada recorrido se publica aparte desde Publicación, en carpeta o zip o en archivo HTML único, con sus entregables
  propios en el catálogo (`dashboard_recorrido_paquete`, `dashboard_recorrido_html`). Su paquete lleva solo ese
  recorrido, e `indice.json` dice `entrega: {tipo: "recorrido", recorrido: <id>}`; el visor abre directo en él y sin
  "Volver al tablero". El motor del paquete está en `api/R/dashboard_tablero_paquete_entrega.R`.
- La marca `publicar` de cada recorrido se conserva en el documento pero ya no decide nada.
- En la app no hay puertas entre las dos secciones: se quitan los menús "Recorridos" y "Dashboard", "Explorar el
  tablero", "Ver en la página" y las marcas de escenas sobre los bloques. Cada sección se alcanza por la barra del
  módulo.
- Los paquetes publicados antes de esta enmienda siguen abriéndose con sus recorridos: el visor conserva esa entrada.
