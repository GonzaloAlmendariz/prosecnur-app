# Diseño del nuevo módulo Dashboard

Tipo: Diseño de funcionalidad
Estado: Vigente
Fecha: 2026-11-20
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Versión 3, 2026-11-20 (incorpora la revisión contra los ADR vigentes y las decisiones de Gonzalo de la ronda de preguntas, que están en el checklist). Documento de trabajo del loop de reforma; el estado y los pendientes viven en `docs/qa/checklist-dashboard-reforma-2026-11-20.md`. Lo que aquí se decide queda como revisable por Gonzalo hasta que exista el ADR (etapa D4).

## 1. Qué cambia

| Hoy | Después |
|---|---|
| Cuatro pestañas fijas escritas en el código | Un tablero que el analista arma: páginas con bloques sobre una rejilla |
| Se personaliza con un diálogo de ocho secciones | Se edita sobre el tablero mismo, con un inspector al lado |
| Cada clic del lector es una consulta a R | El tablero publicado trae sus cifras ya calculadas |
| Publicar sube la app entera (6.700 archivos, 77.1 MB) y levanta R en el destino | Publicar sube un paquete del tablero: una carpeta que también se abre en local o se entrega como zip |
| Gráficos con Plotly, sin transiciones entre estados | Bloques dibujados con HTML y SVG propios, animados al entrar y al cambiar de filtro |
| Cifras con definiciones propias del Dashboard | Cada cifra sale de la misma función que Analítica, con su base a la vista |

## 2. Modelo del tablero

Un tablero es un documento. Se guarda en el `.pulso` bajo una clave nueva, `dashboard_tablero`, con schema y versión propios (`tablero/v1`). La clave actual `dashboard_config` no se toca ni se borra: un proyecto viejo se abre igual, y su tablero nuevo nace de una plantilla (sección 9).

```
Tablero
  identidad     título, subtítulo, logos, ficha técnica
  tema          paleta, tipografía, densidad, radio, fondo, modo claro u oscuro
  cortes        variables que el lector puede usar como filtro (declaradas por el analista)
  páginas[]
    Página      nombre, ícono, bloques[]
      Bloque    id, tipo, posición, consulta, aspecto, interacción, animación
```

**Contrato del `.pulso` para la clave nueva.** Sigue el patrón del Planner (ADR 0122, secciones 6 y 7):

- La clave se censa en `api/R/session_schema.R` como persistible, con su dueño, en el mismo commit que la crea.
- El documento lleva `revision` entera; cada escritura manda `expected_revision` y recibe un 409 con código propio si otra escritura llegó antes.
- Un `.pulso` con tablero declara `requiere = {dashboard_tablero: "tablero/v1"}` en su manifiesto (`api/R/pulso_version_minima.R`), para que una versión anterior de la app no lo abra y lo guarde encima.
- Editar el tablero marca el proyecto como modificado. Abrir un proyecto no lo marca: crear el tablero desde una plantilla es un acto del analista y recién ahí se escribe la clave.
- Los resultados ya resueltos de los bloques son derivables: van como caché de sesión y `.pulso_strip_caches` los deja fuera del archivo.
- El editor guarda por lotes: los cambios se acumulan en el cliente, con su historial de deshacer, y se escriben con una pausa corta, no una escritura por cada arrastre.

**Rejilla.** Cada página es una rejilla de 12 columnas con filas de altura fija. Un bloque ocupa columnas y filas enteras (`col`, `fila`, `ancho`, `alto`) y los bloques se compactan hacia arriba: no quedan huecos sueltos ni bloques montados. Se elige rejilla y no lienzo libre porque el tablero publicado tiene que reacomodarse en tableta y teléfono, y una posición libre en píxeles no se reacomoda. En pantallas angostas la rejilla pasa a 6 columnas y luego a 1, en orden de lectura (fila, luego columna); el analista puede corregir ese orden por página.

**Consulta.** Lo que un bloque muestra se declara, no se programa:

```
consulta
  medida        frecuencia | múltiple | media | indicador | cruce | foda | matriz | conteo
  variables     una o más variables del estudio (por nombre, nunca por rótulo)
  cruce         variable de segmento, opcional
  base          qué casos cuentan (todos, respondieron la pregunta, un subconjunto fijo)
  cortes        si el bloque responde a los filtros de la página, y a cuáles
```

El motor resuelve una consulta en un resultado con forma fija: valores, base de cada valor sin ponderar, denominador, si se ponderó, y el estado de publicación de cada celda (publicable, base insuficiente, suprimida). El bloque pinta ese resultado y nada más. Ninguna cifra se calcula en el navegador.

**Un solo componente, dos orígenes de datos.** El editor y el tablero publicado usan los mismos componentes de bloque. Lo que cambia es de dónde vienen los resultados: en la app, de R en vivo (`POST /api/dashboard/bloques/resolver` con una lista de consultas y el corte activo); en el tablero publicado, de archivos JSON que R escribió al publicar. Esa frontera es una interfaz (`OrigenDeResultados`) con dos implementaciones.

## 3. Catálogo de bloques

| Familia | Bloque | Qué muestra | De dónde sale hoy |
|---|---|---|---|
| Cifras | Cifra destacada | Un número grande con su rótulo, su base y, si se pide, la diferencia contra el total o contra otro corte | `KpiCard` |
| Cifras | Fila de cifras | De dos a seis cifras destacadas alineadas | Nuevo |
| Distribuciones | Barras | Frecuencias de una pregunta de una opción | `PreguntaRow` |
| Distribuciones | Múltiple | Porcentaje de personas por opción en una pregunta múltiple | `PreguntaRow` |
| Distribuciones | Escala | Barras apiladas de una o varias preguntas de escala, con el punto medio alineado | Nuevo |
| Distribuciones | Ranking | Las n opciones más altas, ordenadas | Nuevo |
| Comparaciones | Cruce | Una pregunta partida por un segmento, en barras agrupadas o apiladas | Pestaña Relación |
| Comparaciones | Mapa de calor | Segmentos por preguntas o por dimensiones, coloreado por la escala de semáforo | `HeatmapView` |
| Comparaciones | Radar | Varias preguntas de la misma escala, con uno o varios segmentos superpuestos | `RadarPlot` |
| Territorio | Mapa de cobertura | Departamentos, provincias o distritos coloreados por casos logrados o por avance contra la meta | Nuevo |
| Territorio | Mapa de resultado | Las mismas áreas coloreadas por un resultado (un porcentaje o una media), con el mínimo de casos aplicado por área | Nuevo |
| Territorio | Áreas ordenadas | La lista de áreas con su barra, enlazada al mapa: pasar el puntero por una resalta la otra | Nuevo |
| Texto | Título, párrafo, separador | Texto del analista | Nuevo |
| Texto | Hallazgo | Una frase del analista con cifras enlazadas a una consulta: si cambia el corte, cambia la cifra dentro de la frase | Nuevo |
| Texto | Imagen | Logo, foto o diagrama | Logos del encabezado |
| Datos | Tabla de resultados | Los mismos valores de un bloque, en tabla, con su base | Nuevo |
| Datos | Ficha técnica | Tamaño de muestra, fechas de campo, universo y margen de error, leídos de la Ficha del estudio y de Cálculo de muestra | Nuevo |
| Datos | Base consultable | Filas de la base con búsqueda y orden | Pestaña Base de datos. Solo en la app mientras no se decida P2 |
| Controles | Corte | El filtro que ve el lector: fichas, segmentado o desplegable | `FiltrosMultiRow` |
| Controles | Comparar con | Un interruptor que superpone el total o un segundo corte en los bloques que lo admiten | Nuevo |

**Fuera de esta etapa: dimensiones e indicadores.** Los bloques Dimensión con sus componentes, FODA, Matriz por unidad y Medidor no entran por ahora: ese tema tendrá un rediseño propio en toda la app (indicación 14 del checklist). La pestaña Dimensiones actual no se toca.

**Mapas.** El nivel más fino que se publica es el distrito. Un mapa nunca dibuja manzanas, puntos ni recorridos: R entrega una cifra por área y el paquete lleva solo los polígonos de las áreas que el estudio cubre. Un área con menos de 5 casos se dibuja sin dato. El mapa se dibuja en SVG propio, con la misma animación de cambio de corte que las barras.

Todo bloque de datos muestra su base sin que se la pidan ("Base: 421 casos") y tiene tres acciones para el lector: ver como tabla, descargar como imagen y pantalla completa.

## 3b. Tipos de vista

Las páginas de un tablero nuevo no repiten los nombres de las pestañas de hoy. Una plantilla propone páginas según el tipo de estudio, y el analista las renombra, quita o suma.

| Página | Qué reúne | Estudios donde aplica |
|---|---|---|
| Panorama | Las cifras clave del estudio, los hallazgos escritos por el analista y la ficha técnica | Todos |
| Perfil de la muestra | Quiénes respondieron: las variables de caracterización y la muestra lograda contra la prevista | Todos |
| Preguntas | El cuestionario por sección, con el bloque que corresponde a cada pregunta | Todos |
| Comparaciones | Una pregunta partida por un segmento, y mapas de calor de segmentos por preguntas | Todos; en Acreditación, la comparación entre públicos |
| Territorio | Mapas de cobertura y de resultado hasta distrito, con las áreas ordenadas al lado | Territorial y presencial focalizado |
| Evolución | La misma pregunta en varias mediciones | Estudios con serie (Acreditación 2021 a 2026, olas) |

Los nombres son una propuesta para el prototipo; los cierra Gonzalo al verlo.

Tipos de estudio que el tablero tiene que mostrar bien, cada uno con su proyecto de prueba:

| Tipo | Proyecto de prueba | Lo propio de ese tipo |
|---|---|---|
| Acreditación | `acrconta` (referencia) | Varios públicos con preguntas equivalentes y serie de años |
| Presencial focalizado | Un estudio de cliente, fuera del repo, solo cifras agregadas | Comparación entre municipalidades y servicios |
| Telefónico | `acnur_pdm` (referencia) | Hogar y miembros del hogar |
| Territorial | `acnur_acg` (referencia) | Cobertura geográfica; es la prioridad por los mapas |

## 4. Editor

Tres zonas con el tablero al centro. Encima, la barra del módulo con las secciones; debajo de ella, las páginas del tablero como pestañas.

**Biblioteca (izquierda).** Dos listas: Variables y Bloques.

- Variables es el cuestionario del estudio, por sección, con el color de su tipo de pregunta (los mismos tokens `--tipo-*` de Formularios). Arrastrar una variable al tablero crea el bloque que le corresponde: una opción crea Barras, múltiple crea Múltiple, escala crea Escala, numérica crea Cifra destacada con su media. Es el camino principal: el analista piensa en preguntas, no en tipos de gráfico.
- Arrastrar una variable sobre un bloque que ya existe ofrece dos zonas: reemplazar la pregunta o usarla como cruce.
- Bloques es el catálogo de la sección 3, para lo que no nace de una variable (texto, ficha técnica, controles).
- Soltar una sección entera del cuestionario crea una página con sus preguntas ya acomodadas.

**Tablero (centro).** Es el tablero real, con datos reales, no una maqueta.

- Arrastre con el patrón de la casa (`@dnd-kit`, sensores de puntero y teclado, fantasma propio). Mientras se arrastra, la rejilla se dibuja, el hueco de destino se abre y los vecinos ceden su lugar con una animación medida por layout.
- Redimensionar desde los bordes y las esquinas, con saltos de columna y de fila y el tamaño en vivo ("6 × 4").
- Selección múltiple con arrastre de marco o Mayús y clic; mover, alinear, duplicar y borrar en grupo.
- Teclado: flechas mueven, Mayús y flechas redimensionan, Alt y arrastre duplica, Supr borra, Cmd Z y Mayús Cmd Z deshacen y rehacen, Cmd D duplica, Cmd K abre el buscador de variables y bloques.
- Menú del bloque: cambiar a otro bloque compatible con la misma consulta (de Barras a Ranking, de Cruce a Mapa de calor) sin perder la configuración, duplicar, mover a otra página, borrar.
- Vista por ancho: escritorio, tableta y teléfono, para revisar y corregir el reacomodo.
- Historial de deshacer por sesión de edición; el guardado sigue la regla del proyecto (`project_dirty`).

**Inspector (derecha).** Cambia según lo seleccionado: tablero, página o bloque. Cuatro grupos para un bloque:

- Datos: pregunta, cruce, base, orden de las opciones, opciones ocultas, cuántos decimales.
- Aspecto: título y nota, orientación, colores (paleta del tema o por lista de opciones), rótulos de valor, leyenda.
- Interacción: si responde a los cortes de la página, si al hacer clic en una barra filtra a los demás, si admite "Comparar con".
- Animación: entrada y transición, con vista previa al cambiar el control.

Los controles siguen el kit: booleanos con Switch, opciones cortas en segmentado, números con deslizador y valor a la vista. Ningún cambio necesita un botón de aplicar: se ve en el tablero al instante.

**Empezar.** Un tablero nuevo no empieza vacío. Ofrece plantillas que se llenan con el estudio abierto: Resumen por secciones del cuestionario, Indicadores y dimensiones, Comparación entre segmentos, y En blanco. Las tres primeras reproducen lo que hoy hacen las pestañas Resumen, Dimensiones y Relación.

## 4a. Secciones y pestañas del módulo

Como todo módulo de Prosecnur, Dashboard tiene secciones y, dentro de cada sección, pestañas. Gonzalo dio libertad para definirlas como convenga en este módulo (2026-11-20). El tablero como documento no cambia: sigue siendo un conjunto de páginas con bloques.

Las secciones siguen el orden en que se trabaja un tablero, igual que Procesamiento va de Carga a Gráficos:

| Sección | Para qué | Pestañas |
|---|---|---|
| Datos | Decidir qué entra al tablero y con qué reglas, antes de dibujar nada | Variables (qué preguntas se incluyen y con qué rótulo), Cortes (qué variables puede usar el lector como filtro y si se cruzan dos), Agrupaciones (opciones unidas, "Otros" para las chicas) y Mínimo de casos |
| Diseño | Armar el tablero | Las páginas del tablero, que el analista crea, renombra y reordena |
| Recorridos | Preparar cómo se presenta (sección 4c) | Un recorrido por pestaña, con sus pasos |
| Publicación | Sacar el tablero | Paquete (qué se publica, peso, destino) y Publicados (tableros en línea, con su fecha y su retiro) |

Lo que no es sección:

- **Vista previa** es un interruptor a la derecha de la barra, disponible en Diseño y en Recorridos. Muestra la misma pantalla sin controles de edición, con Presentar. Conserva su nombre; lo que cambia es que deja de ser una sección, porque ver el resultado es otro estado de lo que se está editando y no otro lugar.
- **Colores por lista y tema** son paneles de Diseño, porque afectan a todas las páginas a la vez y se quieren a mano mientras se arma.
- **Biblioteca e inspector** son paneles de Diseño.

Por qué Datos va primero y aparte: hoy esas decisiones están repartidas (la curación en una compuerta al entrar, los cortes en el inspector del tablero, el mínimo de casos en Publicación). Son decisiones sobre las cifras, no sobre el aspecto, y condicionan todo lo demás: sin cortes declarados no hay filtros que dibujar, y una agrupación cambia qué barras existen.

En la dirección: `seccion` es una de las cuatro; `pestana` nombra la pestaña de esa sección (en Diseño, una página del tablero por su identificador estable; en Recorridos, un recorrido); los paneles van en `panel` y el bloque seleccionado en `foco`. Esto reemplaza lo que dice la sección 10 sobre Diseño, Vista previa y Publicación.

## 4b. Edición profesional

Pedido de Gonzalo al ver el prototipo (2026-11-20): el editor tiene que ofrecer lo que ofrecen Tableau o Power BI para editar con detalle, empezando por las paletas de colores por lista de opciones. El inspector de las versiones 1 a 3 cubre lo básico; esto es lo que falta, por orden de entrada.

| Capacidad | Qué permite | Referencia |
|---|---|---|
| Colores por lista de opciones | Un editor de paletas del tablero: a cada lista del cuestionario (satisfacción, acuerdo, sí o no, servicio) se le asigna un color por opción, y ese color vale en todos los bloques. Paletas sugeridas (secuencial, divergente, categórica), color propio por código, extracción desde un logo, aviso de contraste insuficiente y de colores que se confunden con daltonismo | Las paletas por lista del módulo actual (`paletas_listas`), el formato de colores de datos de Power BI |
| Tipo de gráfico | Al soltar una pregunta aparece una galería de tipos dibujados con los datos reales de esa pregunta, con el recomendado primero; pasar el puntero lo muestra en el bloque y el clic lo fija. El mismo control queda siempre a la vista, como primer control del inspector y en el encabezado del bloque. Cambiar de tipo conserva pregunta, segmento, filtros, colores, título y formato. La cifra destacada es un tipo más: al elegirla se decide qué cifra muestra | "Mostrarme" de Tableau y la galería de visualizaciones de Power BI |
| Estantes de variables | Además de soltar una variable sobre el bloque, el inspector muestra los papeles del bloque como casillas donde soltar: Pregunta, Color, Columnas, Filas, Detalle del puntero y Filtro del bloque | La tarjeta de marcas y los estantes de Tableau |
| Formato del bloque | Título y subtítulo con tamaño, peso y alineación; fondo, borde, sombra y relleno; rótulos de datos (posición, decimales, con o sin signo de porcentaje, conteo junto al porcentaje); ejes y cuadrícula; leyenda (posición y orden); ancho de las barras | El panel de formato de Power BI |
| Agrupar y ordenar opciones | Unir opciones en una sola para el tablero ("De acuerdo" y "Totalmente de acuerdo"; las opciones con pocos casos en "Otros"), mostrar solo las n primeras, orden manual arrastrando. La cifra del grupo la calcula R | Los grupos de Tableau; resuelve el pendiente P11 |
| Formato condicional | Color según el valor: semáforo por umbrales, escala continua, resaltar el máximo y el mínimo, flecha o color según la diferencia con el total | El formato condicional de Power BI |
| Líneas de referencia | Una línea con el total del estudio, con una meta escrita por el analista o con el valor de otro corte | Las líneas de referencia de Tableau |
| Filtros en tres niveles | Filtro del bloque, de la página y del tablero, visibles en un panel; cada corte del lector elige su forma (fichas, segmentado, desplegable) | El panel de filtros de Power BI |
| Interacciones entre bloques | Elegir, bloque por bloque, a cuáles filtra o resalta un clic y a cuáles no | Editar interacciones de Power BI |
| Detalle del puntero a medida | Elegir qué muestra el detalle de una barra o un distrito: base, total, diferencia y hasta una mini gráfica | Las descripciones emergentes de página de Power BI |
| Profundizar | De departamento a provincia a distrito en un mapa, y de sección a pregunta en un resumen | El desglose de niveles de ambos |
| Orden y alineación | Alinear y distribuir, igualar tamaños, agrupar bloques, bloquear, traer al frente, guías visibles, medidas exactas en el inspector, copiar el formato de un bloque a otros | El panel de selección y la brocha de formato |
| Temas y plantillas propias | Guardar el tema del tablero (colores, tipografía, radios, densidad) y reutilizarlo en otro estudio; guardar un tablero como plantilla | Los temas de Power BI |
| Vistas guardadas | Guardar una combinación de página y corte con nombre, para abrirla desde un botón o un enlace | Los marcadores de Power BI |
| Más bloques | Tabla y matriz con formato condicional, líneas para series, dispersión de dos indicadores, cifra con su evolución | El catálogo de visuales |

Lo que no se copia de esas herramientas: los campos calculados con fórmulas libres. Toda cifra del tablero la calcula R con las funciones de Analítica; lo que el analista define en el tablero son agrupaciones y selecciones declaradas, no fórmulas.

## 4c. Presentaciones dinámicas

Visión de Gonzalo (2026-11-20): "Quiero revolucionar la forma como Pulso presenta sus resultados, PPT y Word está bien, pero quiero que un dashboard y presentaciones dinámicas sean el futuro". El tablero deja de ser un anexo del informe y pasa a ser, junto con la presentación dinámica, el entregable principal. PPT y Word siguen existiendo como formatos de salida.

Precisión de Gonzalo, el mismo día: "Pero que a su vez haga eso sin dejar de ser un dashboard". La presentación no es otro documento ni otro producto: es el mismo tablero, que además se puede presentar. Hay un solo documento, con sus páginas, sus bloques y sus cortes, y siempre se puede explorar como tablero. La presentación es una capa encima:

| Pieza | Qué es |
|---|---|
| Recorrido | Una secuencia de pasos guardada dentro del tablero. Un tablero puede tener varios (para la gerencia, para el equipo técnico) o ninguno |
| Paso | Un estado del tablero tal como ya existe: en qué página está, qué bloque tiene el foco, qué corte está activo, qué opción se resalta, más un titular y una nota del expositor. No crea bloques ni cifras propias |
| Presentar | Recorre los pasos a pantalla completa. Pasar de un paso al siguiente anima el cambio (las barras van de un valor a otro, el mapa cambia de color, una cifra cuenta), así que el expositor muestra el hallazgo en lugar de leerlo |
| Volver al tablero | En cualquier paso el expositor sale del recorrido y queda en el tablero, en esa misma página y con ese mismo corte, para responder una pregunta de la sala; después retoma donde estaba |
| Lectura sin expositor | Quien abre el enlace ve el tablero, y si hay un recorrido puede seguirlo desplazándose, con el titular de cada paso a la vista, o ignorarlo y explorar |

Consecuencias de que sea un solo documento:

- Se arma una sola vez. Cambiar un bloque, un color o un corte cambia el tablero y todos sus recorridos.
- Un recorrido se graba usando el tablero: el analista navega, deja el estado como lo quiere mostrar y lo guarda como paso.
- Se publica un solo paquete y un solo enlace. El lector decide si explora o sigue el recorrido.

Reglas que hereda del tablero: cada cifra la calcula R con las funciones de Analítica y lleva su base; el mínimo de casos se aplica igual; se publica como paquete en el mismo enlace o carpeta, sin base ni servidor.

Relación con lo que ya existe:

- Las láminas del informe que hoy arma Gráficos (el plan de láminas y el mazo) son el punto de partida natural: un recorrido puede nacer del mismo plan, con cada lámina convertida en un paso sobre bloques vivos del tablero. Cómo se conectan los dos módulos es una decisión abierta, que necesita su propio ADR.
- La presentación se puede exportar a PDF o a PPT como copia fija para quien la necesite en ese formato. La copia fija se genera desde la dinámica, no al revés.
- El modo "Presentar" del prototipo (recorrer bloques con teclado, con zoom de foco) es la semilla; le faltan los pasos guardados, los recorridos, las notas y la lectura sin expositor.

## 5. Experiencia del lector

- **Cortes.** El lector filtra con los cortes que el analista declaró: uno a la vez por defecto y hasta dos cruzados si el analista lo permite. Los cortes viven en una barra fija de la página o en un bloque Corte.
- **Filtro por clic.** Si el analista lo activa, un clic en una barra de un bloque fija ese valor como corte para los demás bloques de la página. Solo se ofrece sobre variables declaradas como corte.
- **Base insuficiente.** Una cifra con pocos casos no desaparece en silencio: el bloque muestra "Base insuficiente" con el número de casos, o "Sin datos para este corte".
- **Presentación.** Un modo de pantalla completa que recorre los bloques de una página uno por uno, con teclado, para exponer resultados en una reunión.
- **Enlace a una vista.** La página y el corte activos van en la dirección, así que un lector puede compartir exactamente lo que está viendo.
- **Descargas.** Cada bloque como imagen o como tabla; la página entera como PDF queda para una etapa posterior.
- **Claro y oscuro**, y tipografía que escala con el ancho.

## 6. Animación

La animación explica un cambio: de dónde viene un bloque, qué cifra cambió, a dónde fue una barra. No decora.

| Momento | Qué se mueve | Duración |
|---|---|---|
| Entrada de una página | Los bloques aparecen escalonados en orden de lectura (opacidad y 8 px de desplazamiento) | 240 ms por bloque, 40 ms entre uno y otro, tope de 600 ms en total |
| Primera pintura de un bloque | Las barras crecen desde el eje; las cifras cuentan hasta su valor con dígitos de ancho fijo | 400 ms |
| Cambio de corte | Las barras pasan del valor anterior al nuevo sin volver a cero; las cifras cuentan desde el valor anterior; el rótulo de base cambia con un fundido | 300 ms |
| Cambio de orden | Las barras se reacomodan a su nueva posición | 300 ms |
| Cambio de página | Fundido cruzado con 12 px de desplazamiento en el sentido de la navegación | 200 ms |
| Arrastre en el editor | Fantasma que sigue al puntero, hueco que se abre, vecinos que ceden | 180 ms |
| Pasar el puntero | La barra se resalta y las demás se atenúan; el detalle aparece junto al puntero | 120 ms |
| Modo presentación | El bloque en foco crece y el resto se atenúa | 300 ms |

Reglas:

- Curvas y duraciones salen de los tokens de movimiento de la casa (los que vigilan `frontend/src/app/movimiento.contract.test.ts` y `resortes.contract.test.ts`), no de valores sueltos.
- Con `prefers-reduced-motion` no hay desplazamientos ni conteos: los valores cambian con un fundido corto.
- Un reacomodo se mide por layout (`offsetTop`), no con `getBoundingClientRect`, que incluye la animación en curso.
- Una cifra que cambia de corte nunca pasa por cero: el lector tiene que poder leer si subió o bajó.
- La librería es `motion`, que ya está instalada y sin uso.

**Plotly sale del tablero nuevo.** Las barras, las escalas, el mapa de calor y las cifras se dibujan con HTML y CSS; el radar y el FODA, con SVG. Así las transiciones de la tabla son posibles (Plotly redibuja el gráfico entero), el texto es texto real y accesible, y el visor publicado pesa una fracción. Meta del visor: menos de 300 kB comprimido, contra los varios MB de Plotly. El módulo actual sigue usando Plotly hasta su retiro.

## 7. Tema

El tema es del tablero, no del módulo: paleta (las sugeridas de la casa o una propia a partir de un color), tipografía, densidad (cómoda o compacta), radio de las tarjetas, fondo y modo claro u oscuro. Las paletas por lista de opciones que ya existen (`paletas_listas`) se conservan: "Muy satisfecho" tiene el mismo color en todos los bloques. La escala de semáforo actual pasa a ser parte del tema. El editor de la app conserva el tono del módulo (`--pulso-module-dashboard`); el tema solo pinta el tablero.

## 8. Publicación

**El paquete.** Publicar produce una carpeta:

```
index.html
visor.js, visor.css      el visor, igual para todos los tableros
tablero.json             el modelo: páginas, bloques, tema, cortes
datos/                   un archivo por página y corte, con los resultados ya calculados
recursos/                logos e imágenes
```

La carpeta funciona abierta en local, entregada como zip o subida a un destino. El destino es un adaptador de subida y no cambia el paquete.

**Qué se calcula al publicar.** R resuelve cada consulta de cada página para: sin corte, cada categoría de cada corte declarado y, si el analista permitió cruzar dos, cada par. Medido sobre los proyectos de referencia, un corte a la vez son entre 112 y 358 estados y dos cruzados entre 5,958 y 63,252; por eso los cortes se declaran y el cruce de dos es optativo. El diálogo de publicación muestra cuántos estados y cuánto peso tendrá el paquete antes de generarlo.

**Mínimo de casos.** Se aplica en R al generar el paquete, no en el visor: una celda suprimida no viaja. Umbrales decididos por Gonzalo y configurables por tablero: menos de 5 no se publica, de 5 a 29 se publica el conteo y no el porcentaje, con supresión complementaria para que no se pueda despejar por resta.

**Datos personales.** El paquete solo contiene agregados. No viaja la base, ni el `.pulso`, ni identificadores. El detector de datos personales corre sobre el paquete antes de permitir la subida, también desde el botón (hoy solo corre en el script manual).

**Destinos.** Dos adaptadores: guardar la carpeta o el zip (siempre disponible, sin cuenta) y un enlace público. Gonzalo pidió para el enlace el destino que se vea más profesional, con un enlace formal a nombre de la organización, y tableros que viven uno o dos meses y luego se reemplazan. Candidata: Cloudflare Workers con archivos estáticos, donde cada tablero queda como `nombre-del-tablero.<subdominio de la cuenta>.workers.dev` y el subdominio de la cuenta se elige una vez; falta comprobar que el nombre de la organización esté libre. Respaldo: Hugging Face con Space estático, donde la cuenta actual ya da ese prefijo en el enlace. El módulo lleva una lista de tableros publicados con su fecha y una acción para retirarlos. El acceso es por enlace no listado. Los tokens siguen fuera del `.pulso` y no cruzan a React (ADR 0005 y 0049). Volver a publicar reemplaza el contenido en la misma URL.

**Lo que esto cambia de las decisiones vigentes.** El ADR 0007 describe el tablero publicado como la app en modo público con una lista de rutas permitidas, y `deploy/README.md` describe cómo se sube. El paquete estático mantiene lo esencial (artefacto derivado y de solo lectura) y deja de necesitar el backend público para el Dashboard. Va en el ADR 0151, que enmienda el 0007.

- El backend público no desaparece: el reporte público de Monitoreo (`GET /api/monitoreo/public-report`, `MonitoreoPublicReportPage`) lo sigue usando. Del modo público solo se retiran las rutas del Dashboard, y recién en D10, cuando ya no convivan las pestañas actuales.
- La lista de lo que puede viajar pasa a ser la lista del paquete y queda escrita en el ADR. Hoy el código la atribuye a una sección de ADR que no la contiene. El test de paridad actual (`test-dashboard-publish-permitido.R`) cambia de naturaleza: comprueba que el paquete no contiene nada fuera de la lista.
- Los destinos nuevos amplían las fronteras de confianza del ADR 0049, hoy escrito para Hugging Face: dónde vive cada token, cómo llega a R sin pasar por React y qué se registra.
- El detector de datos personales sobre el paquete es requisito para subir, no una opción.

## 9. Paso desde el módulo actual

- Al abrir un proyecto sin `dashboard_tablero`, el módulo ofrece crear el tablero desde las plantillas, que leen la curación, las paletas, los logos y el semáforo de `dashboard_config`. No hay conversión silenciosa.
- Las cuatro pestañas actuales conviven con el módulo nuevo hasta que Gonzalo confirme su retiro (D10).
- Los Spaces ya publicados siguen funcionando: son copias independientes.

## 10. Navegación

| Dimensión | En el módulo nuevo |
|---|---|
| Módulo | Dashboard, `/tablero` |
| Sección | Diseño, Vista previa, Publicación |
| Pestaña | Las páginas del tablero |
| Panel | Inspector, biblioteca, tema, diálogo de publicación |
| Foco | El bloque seleccionado |

Ejemplo: `/tablero?seccion=diseno&pestana=p3&panel=inspector&foco=b12`.

- Una página se nombra en la dirección por su identificador estable (`p3`), nunca por su nombre, que el analista puede cambiar.
- Las pestañas del módulo son hoy un catálogo cerrado (`frontend/src/lib/navegacion/catalogos/dashboard.ts`) y ningún módulo tiene pestañas definidas por el usuario. El ADR decide cómo se declara una pestaña dinámica y qué pasa cuando la dirección nombra una página que ya no existe: se abre la primera página y se dice que la pedida no está.
- El manifiesto del módulo (`frontend/src/lib/modules.ts`, ~954) declara hoy una sola sección. Cambiarlo obliga a actualizar en el mismo commit los tests de contrato de navegación (`auditReadyRoutes`, `uiQuickCheckNavigation`, el del manifiesto).
- Inspector, biblioteca, tema y publicación se declaran como paneles y se abren con `usePanelDireccionable`.
- El tablero publicado no pasa por el enrutador de la app: el visor trae su propio lector de página y corte en la dirección.
- La excepción de chrome que el manifiesto concede hoy al Dashboard se escribió para el tablero publicado. El editor nuevo usa el chrome uniforme de la app; la excepción queda solo para lo que pinta el tema del tablero.

## 11. Estructura del código

El módulo se sigue llamando Dashboard (slug `dashboard`, ruta `/tablero`). "Tablero" es el nombre del documento que el módulo edita y publica. El código nuevo vive dentro del módulo, no en una carpeta hermana, para que haya un solo dueño y el retiro del código viejo (D10) sea borrar subcarpetas.

- `frontend/src/features/dashboard/tablero/modelo/`: tipos del tablero, validación y operaciones puras (mover, redimensionar, compactar), con tests.
- `frontend/src/lib/lienzo/`: la matemática de rejilla de bloques se suma aquí, junto a `rejilla.ts`.
- `frontend/src/features/dashboard/tablero/bloques/`: un archivo por bloque, sin acceso al store; reciben resultado y aspecto por props.
- `frontend/src/features/dashboard/tablero/editor/`: biblioteca, tablero editable, inspector, historial.
- `frontend/src/visor-tablero/`: el visor. No es parte de la app: tiene su propia configuración de compilación (`frontend/vite.visor.config.ts`), sale a `api/inst/visor/` y no importa nada de `src/api`, `src/lib` ni `src/components`. Comparte con el editor solo los componentes de bloque y el modelo. Una segunda entrada dentro de la compilación actual no sirve: esa compilación vacía `api/inst/www` y reparte el código en trozos comunes. El visor compilado no se versiona, se suma a `make build` y al CI, y viaja en el instalador con el paquete R; su peso se mide en cada compilación contra la meta de 300 kB.
- `api/R/dashboard_tablero_modelo.R`, `dashboard_tablero_resolver.R`, `dashboard_tablero_paquete.R`, `router_dashboard_tablero.R`: modelo y validación, resolución de consultas (llamando a las funciones de Analítica), generación del paquete, rutas bajo `/api/dashboard/tablero/*` en la rama no pública de `plumber_app.R`.

El instalador de escritorio copia la carpeta `api/` completa como recurso (`desktop/package.json`, `extraResources`, de `../api` a `Internals/api`, sin `tests`, `outputs` ni `man`), así que `api/inst/visor/` entra sin cambios en el empaquetado.

## 12. Lo que el ADR tiene que decidir

1. Alcance y relación con los ADR 0007, 0049 y 0122: qué enmienda y qué deja vigente (Monitoreo público).
2. Clave `dashboard_tablero`, schema `tablero/v1`, dueño, `revision` y conflicto 409, entrada en `session_schema.R`.
3. Candado de versión: `requiere` en el manifiesto y qué ve una app anterior.
4. Convivencia con `dashboard_config`: congelada, leída por las plantillas, y hasta cuándo.
5. Qué se guarda y qué es caché.
6. Nombres: módulo, carpetas, archivos R, rutas de API y registro en `plumber_app.R`.
7. Navegación: secciones nuevas, pestañas por identificador estable, foco, panel y dirección que nombra una página inexistente.
8. Lista de lo que viaja en el paquete, mínimo de casos con supresión complementaria y detector de datos personales obligatorio.
9. Estructura y versión del paquete; el visor lee versiones anteriores.
10. Visor: compilación separada, ubicación, restricción de imports, tope de peso, efecto en Makefile, CI e instalador.
11. Destinos y credenciales: adaptadores, orden y dónde vive cada token.
12. Qué se retira del modo público y cuándo.
13. Cifras: definiciones de Analítica, ponderación y base declarada por celda (pendiente P1).

## 13. Riesgos

| Riesgo | Cómo se atiende |
|---|---|
| Dibujar los gráficos sin Plotly cuesta más de lo previsto en el radar y el FODA | Se construyen primero las barras y las cifras, que cubren la mayor parte del uso; radar y FODA pueden salir en una segunda tanda |
| Las cifras del tablero cambian al adoptar las definiciones de Analítica | Pendiente P1 del checklist; el paquete declara en cada cifra si está ponderada y cuál es su base |
| El número de estados crece con dos cortes cruzados | El diálogo de publicación lo muestra antes de generar y el cruce de dos es optativo |
| El hash del manifiesto de Cloudflare solo está documentado como ejemplo | Prueba con un tablero de ensayo antes de construir el adaptador; guardar como carpeta no depende de ningún proveedor |
