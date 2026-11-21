# Checklist: reforma del módulo Dashboard

Versión del 2026-11-20. Loop indefinido abierto por Gonzalo; solo él lo da por terminado.

Pedido textual: "Reformemos por completo y llevemos al siguiente nivel el Módulo de dashboard, me gustaría una plataforma súper intuitiva, de drag and drop con edición profesional y sofisticada que permita mostrar resultados de forma sofisticada, animada. Normalmente usábamos Hugging Face Spaces pero si hay recurso mejor que nos permita publicar sin subir todo un repo (que la app ahora hace muchísimas más cosas que hacer dashboard) bienvenido. Tenemos que diseñar todos los nuevos mecanismos que va a tener para que pueda mostrar información de forma sistemática, elegante, animada, eficiente."

## Indicaciones

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Reforma completa del módulo Dashboard | `frontend/src/features/dashboard/`, `api/R/dashboard_*.R`, `router_dashboard.R` | Pendiente. Etapa D1 en curso (inventario) |
| 2 | Plataforma muy intuitiva | Editor nuevo del módulo (por diseñar en D2) | Pendiente |
| 3 | Arrastrar y soltar | Lienzo del editor (por diseñar en D2) | Pendiente |
| 4 | Edición profesional y sofisticada | Inspector, temas y controles del editor (D2) | Pendiente |
| 5 | Resultados mostrados de forma sofisticada y animada | Catálogo de bloques y sistema de animación (D2) | Pendiente |
| 6 | Publicar sin subir todo el repo | Hoy: `api/R/dashboard_publish*.R` sube `api/`, `frontend/`, `launcher/` y un Dockerfile a un Space de Hugging Face. Alternativa por decidir en D2 | Pendiente. Investigación de destinos en D1 |
| 7 | Mecanismos nuevos para mostrar información de forma sistemática, elegante, animada y eficiente | Documento de diseño y ADR (D2, D4) | Pendiente |
| 8 | Prototipo navegable aprobado por Gonzalo antes de construir (respuesta del 2026-11-20) | `tmp/revamp-dashboard/` más artefacto publicado en privado | Pendiente. Etapa D3 |
| 9 | "Si no apruebo el prototipo, tú sigue mejorándolo loop tras loop hasta que te dé el OK, peina nuevas funciones, nuevas animaciones, pero no te detengas esperando" | El mismo prototipo, versión tras versión; registro en "Versiones del prototipo" | Vigente desde que exista la primera versión |

Indicaciones del 2026-11-20 en la ronda de preguntas, textuales:

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 10 | "Hay varios estudios y todos deberían poder mostrarse de forma profesional, Acreditación, encuestas presenciales focalizadas, telefónico y territorial" | Plantillas y bloques del tablero; el prototipo se prueba con un proyecto de cada tipo | Pendiente. Entra desde la versión 2 del prototipo |
| 11 | Sobre el territorial: "es fundamental porque tenemos que desarrollar todo un mecanismo profesional de mostrar mapas de cobertura, no mostrar las manzanas encuestadas pero sí mostrar información geográfica elegante" | Familia de bloques de mapa (diseño, sección 3). Nivel máximo de detalle: distrito (respuesta suya) | Pendiente. Inventario de geometrías en curso |
| 12 | Destino de publicación: "Aquel que se vea más profesional, que permita animaciones elegantes y un dominio no perfecto pero que sí tenga un enlace formal con el nombre de la organización. Además los dashboards pueden quedarse uno o dos meses y luego ser reemplazados si hace falta más espacio" | Adaptador de publicación y lista de tableros publicados con su fecha y su retiro (D8, D9) | Pendiente |
| 13 | Estudio presencial focalizado de referencia: Gonzalo indicó la carpeta de un estudio de cliente y su tablero publicado | Fuera del repo; la ruta y el enlace están en la carpeta de continuidad del loop. Se lee en su sitio y solo se usan cifras agregadas | Hecho en el prototipo desde la versión 2 |
| 14 | Sobre las pestañas actuales: "No cubrir dimensiones todavía porque va a tener un mayor rebrand en toda la app, más bien pensemos en otros nombres quizás para las pestañas actuales más sofisticados, mejores pestañas, otros tipos de vistas" | Diseño, secciones 3 y 4: los bloques de dimensiones quedan fuera por ahora; se proponen nombres y tipos de vista nuevos | Pendiente. Propuesta en la versión 2 del prototipo |
| 15 | Al ver el prototipo: "¿Pero no debería tener funcionalidades como Tableau o Power BI, para editar de forma más sofisticada cosas como paletas de colores para listas, etc.?" | Diseño, sección 4b "Edición profesional": 14 capacidades por orden de entrada, empezando por los colores por lista de opciones | En curso. Versión 4: colores por lista, hecho. Faltan los otros seis puntos de la primera tanda y la segunda tanda |
| 16 | "Quiero revolucionar la forma como Pulso presenta sus resultados, PPT y Word está bien, pero quiero que un dashboard y presentaciones dinámicas sean el futuro". Y enseguida: "Pero que a su vez haga eso sin dejar de ser un dashboard" | Diseño, sección 4c "Presentaciones dinámicas": un solo documento; la presentación es una capa de recorridos y pasos sobre el mismo tablero, del que se sale y al que se vuelve en cualquier momento | Pendiente. Entra al prototipo después de la edición profesional. La conexión con las láminas de Gráficos necesita ADR |
| 17 | Sobre la barra del prototipo: "Además tiene un tablero para usar con secciones que poder crear y pestañas de poder establecer en cada uno, ten libertad de ordenarlo de la mejor forma". Aclaró después: "a lo que me refería [...] es que cada módulo en Prosecnur tiene secciones y dentro de secciones pestañas, que tengas la libertad de modificarlas como consideres más conveniente en este módulo" | Diseño, sección 4a "Secciones y pestañas del módulo"; enmienda del ADR 0151. Secciones: Datos, Diseño, Recorridos y Publicación. El lead leyó mal el primer mensaje (lo tomó como secciones creadas dentro del tablero) y lo corrigió: el documento sigue con páginas | Hecho en la versión 5 del prototipo (visto por el lead en una captura); falta QA independiente |
| 18 | "Vista previa era sobrio y adecuado y lo cambiaste por 'Ver como lector'??" y "el lenguaje como 'de la casa' por ejemplo" | Todo texto visible del prototipo y del módulo; regla `rotulo-ver-como` en `scripts/revisar-redaccion.mjs` | Hecho en la versión 6 del prototipo: "Vista previa" restituido, "De la casa" y los nombres técnicos fuera, "Recorridos" se queda. Comprobado por el lead con `grep` sobre los textos del prototipo |
| 19 | "La oferta de paletas, el nivel profesional y sofisticado no lo veo aún" | Editor "Colores por lista" y, por extensión, el acabado de todo el editor | En curso. Versión 6: editor de colores rehecho (visto por el lead). Falta el mismo nivel en el resto del editor |
| 20 | "O el nombre Corte en vez de filtro, no sé si cambiaste el segundo corte porque había un filtro sobre filtro interesante que se podía hacer en cruces anteriormente" | Texto visible del módulo: se llama "Filtro", como en el Dashboard actual. Filtro sobre filtro: barra de filtros de la vista previa, pestaña Filtros de Datos y la extracción de combinaciones de dos filtros | Hecho en la versión 6 del prototipo según el escritor ("Filtro" en lo visible; dos filtros combinados con datos reales); el lead comprobó por `grep` que no queda "corte" en textos visibles, y no vio todavía la captura del filtro sobre filtro |
| 21 | Comentario sobre un aviso de contraste en el editor de colores: "¿Por qué me evalúa esto a mí? Un analista no debería tener que estar al tanto de esto, la app lo debería hacer por él" | Editor "Colores por lista" y, como criterio, todo el módulo: la app resuelve sola lo que puede resolver (contraste del rótulo, separación entre colores, solapes, tamaños mínimos) y no lo muestra como tarea | Hecho en la versión 8 del prototipo según el escritor; el lead comprobó por `grep` que no quedan "Corregir" ni términos técnicos en textos visibles |
| 22 | "Pero al jalar la pregunta ¿no debería pedirme escoger algún tipo de gráfico? No sé, la selección de gráficos o el cambio de un gráfico a otros o a un KPI, o cómo se maneja eso, aún le falta" | Diseño, sección 4b, fila "Tipo de gráfico": galería con datos reales al soltar una pregunta, control siempre a la vista en el inspector y en el bloque, conversión a cifra destacada | Hecho en la versión 8 del prototipo (visto por el lead en una captura); falta QA independiente |
| 23 | Al ver la versión 13: "Creo que en vez de mostrar texto feo podemos mostrar maquetas profesionales, además aún no veo maquetas para recorridos. Se supone que debe ser como un PPT pero estilo dinámico y elegante y ahora es solo un dashboard partido, hay mucho mucho mucho por mejorar, sugiero que uses hasta 3 writers a la vez si hace falta" | Sección Recorridos (editor de presentación con maquetas de lámina, recorridos listos, transiciones) y toda superficie del editor que hoy ofrece o describe algo con texto; diseño, sección 4c | En curso. Versión 14: tres escritores en paralelo (recorridos como presentación, maquetas en lugar de texto, acabado y movimiento del lector) |
| 24 | "También no sé qué tan apropiado sea hacer filtros con clics a los gráficos, obliga a poner mil candados y no está bien, además el topbar del dashboard se ve bastante bastante mal, además siento que le falta mucho en términos de sofisticación" | Interacción de los bloques en la Vista previa (el clic resalta y ya no filtra por defecto; se filtra desde la barra de filtros), dibujo de lo que no se publica (sin candado por fila) y barra superior del módulo | En curso en la versión 14 |
| 25 | "También habilita las no disponibles" | Todo lo que el prototipo ofrece apagado: tipos de gráfico de la galería, plantillas, maquetas de lámina, estantes y las medidas "No calculado para este estudio" (promedio, sumas favorable y desfavorable, extremos de escalas, mapas con dos filtros, cualquier pregunta como filtro). Lectura del lead: se habilita completando lo que falta en el mismo gesto o calculando el dato; solo queda apagado lo que el estudio no tiene (un estudio sin geografía no tiene mapa) | Hecho en la versión 18 del prototipo |
| 26 | Comentario en el prototipo sobre la casilla Color del inspector: "¿Qué se supone que significa soltar una variable?" | Textos de las casillas del inspector y de los bloques vacíos: "pregunta" en vez de "variable", sin "soltar"; la casilla es un botón que abre la lista de preguntas y además acepta arrastre | Hecho en la versión 18 del prototipo |
| 27 | "El prototipo tiene mi aprobación" (2026-11-20, ~16:45) | Prototipo en `tmp/revamp-dashboard/`, publicado en https://claude.ai/artifact/2MoXQmWupwNPfrxxyKrYyo; aprobado sobre el avance de la versión 18 | Aprobado. Desbloquea construir en la app el editor (D6), los bloques y la animación (D7) y el visor publicado (D8). Desde aquí cada pantalla construida se compara con su captura del prototipo |

## Recorrido

| Etapa | Qué entrega | Estado |
|---|---|---|
| D1 | Descubrimiento: inventario del Dashboard actual, de la publicación actual y de los destinos posibles | Hecho el 2026-11-20: tres reportes recibidos y volcados abajo |
| D2 | Documento de diseño: modelo del tablero, catálogo de bloques, interacción, animación, publicación | Hecho el 2026-11-20: `docs/qa/diseno-dashboard-2026-11-20.md`, versión 2, revisado contra los ADR vigentes y corregido |
| D3 | Prototipo navegable con datos de proyectos de referencia | Hecho y APROBADO por Gonzalo el 2026-11-20 ("El prototipo tiene mi aprobación"), sobre el avance de la versión 18 tras siete QA independientes. Queda cerrar la versión 18 con el recálculo de datos y tomar las capturas de referencia por pantalla |
| D4 | Contrato congelado y ADR | Hecho: ADR 0151, aceptado |
| D5 | Motor: modelo del tablero y cómputo de bloques en el backend | Hecho y verificado el 2026-11-20 en dos partes: modelo del documento, resolución de consultas con las funciones de Analítica y mínimo de casos; rutas `/api/dashboard/tablero` (leer, guardar con revisión, resolver, fuente), filtros declarados, caché de resultados en memoria y prueba con base hija. Gate del área con 2,032 tests en verde. Abierto: la caché de una sesión borrada se limpia en la siguiente escritura y no al instante |
| D6 | Editor: lienzo de arrastrar y soltar | Desbloqueado por la aprobación del prototipo; por planificar |
| D7 | Bloques y animación | Desbloqueado por la aprobación del prototipo; por planificar |
| D8 | Visor publicado y paquete de publicación | Backend hecho y verificado el 2026-11-20: armado del paquete (`dashboard_tablero_paquete.R`) y publicación en segundo plano como carpeta o zip (`dashboard_tablero_publicar.R`, rutas `POST /api/dashboard/tablero/paquete` y `GET /api/dashboard/tablero/paquete/resumen`), registrado como entregable "Paquete del tablero". Gate del área con 3,915 tests en verde antes de la última corrección; el zip traía entradas repetidas y se corrigió con su test. Sin probar: el proceso de fondo real, que exige reinstalar el paquete de R. Límite conocido: el detector de datos personales no ve nombres propios. Falta el visor, que espera el OK del prototipo |
| D9 | Publicación al destino elegido | Pendiente. Publicar afuera exige la cuenta y el visto bueno de Gonzalo |
| D10 | Paso de los tableros existentes al modelo nuevo y retiro de las pestañas viejas | Pendiente. El borrado exige confirmación de Gonzalo |
| D11 | QA en la matriz de viewports, rendimiento y accesibilidad | Pendiente |

## Construcción en la app

Plan por etapas en `docs/qa/plan-construccion-dashboard-2026-11-20.md`. Cada etapa: contrato congelado, escritores con archivos disjuntos, revisión independiente, verificación y commit. Cada pantalla se compara con su captura del prototipo aprobado.

| Etapa | Qué entrega | Estado |
|---|---|---|
| E0 | Formato del documento del tablero fijado en el motor y en la app | Hecho y verificado el 2026-11-20. El documento admite todo lo del prototipo aprobado; un campo desconocido hace fallar el guardado; lo que aún no se calcula (promedio, filtro fijo, comparar con el total) responde que todavía no se calcula; un cruce no admite dos filtros; la nota del expositor y las preguntas excluidas no viajan al paquete. Pruebas: 2,941 del motor y 81 de la app en verde. Queda una prueba ajena de la sección Carga que se pasa de tiempo con la máquina cargada, y 3 errores de tipos en archivos de otra sesión |
| E1 | Abrir el módulo, una página con cifras y barras reales, un filtro, guardar | Hecho y verificado el 2026-11-21. El módulo abre en el tablero anterior y suma las secciones Datos, Diseño, Recorridos y Publicación; Diseño arma un tablero desde la plantilla Panorama con cifras del motor, filtros en una fila con "Más filtros", vista previa y guardado en el proyecto (se comprobó que vuelve igual al reabrirlo). Pruebas: 3,049 del motor, 1,151 del módulo y 971 del visor, todas pasan. Revisión visual sobre `acnur_acg` a 1440x1000 y 1024x600 contra las capturas `22-v18` del prototipo: fiel con diferencias menores, ninguna pantalla rota. Diferencias que se corrigen dentro de E2: el título del tablero no tiene jerarquía, la cifra de casos repite su rótulo, las filas de un bloque se estiran para igualar al vecino, dos bloques comparten título recortado, la dirección arrastra el filtro a otras secciones. Sin medir: la pantalla Empezar a 1024x600 y la geometría declarada con `ui-quick-check --require-geometry` |
| E2 | Arrastrar, redimensionar, biblioteca, tipos de gráfico | Hecho el 2026-11-21, con la revisión visual independiente pendiente. Lienzo con arrastre, redimensionado, selección múltiple, teclado, menús, títulos editables en sitio, páginas y deshacer; biblioteca de preguntas y de bloques; inspector de datos y formato; galería de tipos con cifras reales; bloques Escala, Fila de cifras, Dona y Tabla; el motor calcula bloques con varias preguntas y la fila de cifras (tope de 6 cifras por fila y 12 preguntas por bloque). Pruebas: 3,252 del motor, 1,279 del módulo y 974 del visor, todas pasan. Cómo se comprobó lo visual: cada escritor recorrió su parte sobre `acnur_acg` a 1440x1000 y 1024x600 y comparó con las capturas del prototipo; la revisión independiente se detuvo al pausar y no dio veredicto. Diferencias conocidas: galería en 2 columnas (el prototipo usa 4), una pregunta se añade con clic y no arrastrándola desde la biblioteca, el título grande de la vista previa no aparece si el tablero no tiene título |
| E3 | Sección Datos, filtros fijos, agrupaciones, promedio, comparar con el total | Empezado y en pausa desde el 2026-11-21. El motor quedó a medio escribir en el árbol, sin guardar en el historial y sin revisión metodológica (agrupaciones y promedio tienen archivo y pruebas propias; faltaba terminar el filtro fijo y comparar con el total). Las pantallas no se empezaron |
| E4 | Gráficos de comparación, textos y movimiento | Pendiente |
| E5 | Resaltado, vistas guardadas, colores por lista, temas | Pendiente |
| E6 | Mapas | Pendiente |
| E7 | Recorridos | Pendiente |
| E8 | Publicación y tablero publicado | Pendiente (el armado del paquete en el motor ya existe) |
| E9 | Revisión final en todos los tamaños de pantalla | Pendiente |

Pendientes anotados para etapas siguientes: en una fila de cifras, la cifra de la misma pregunta que el filtro activo se calcula sin ese filtro y lo avisa (decisión provisional tomada del prototipo, falta revisión metodológica); las preguntas de escala llegan sin marca de ordinal y la biblioteca no propone el bloque Escala por defecto; el logo del Dashboard actual es una imagen incrustada sin identificador y hay que registrarlo como archivo del proyecto; el anonimizador de proyectos no recorre los textos del tablero; con dos filtros activos, una página con un cruce debe pedir ese gráfico con un solo filtro y decirlo.

## Lo que se sabe del estado actual

Comprobado el 2026-11-20 leyendo el árbol (`wc -l`, `ls`, `deploy/README.md`, ADR 0007):

- El módulo tiene cuatro pestañas fijas (Resumen, Dimensiones, Relación, Base de datos) y cuatro paneles (personalizar, paletas, publicar, fuente). No hay lienzo ni bloques: la composición está escrita en el código.
- Frontend: unas 21.000 líneas en `frontend/src/features/dashboard/`. Los archivos más grandes son `tabs/DimensionesTab/index.tsx` (3.471), `theme/tokens.css` (2.603), `customize/DashboardCustomizeDialog.tsx` (1.319) y `store.ts` (1.110). Gráficos con Plotly, cargado aparte del bundle principal.
- Backend: unas 7.100 líneas entre `dashboard_*.R`, `router_dashboard.R` e `interactivo_dashboard.R`.
- Publicación: el tablero publicado es la app entera en modo público. Se sube a un Space de Hugging Face con Docker (R, Plumber y el frontend compilado) más un `.pulso` preparado y podado (ADR 0122). La primera construcción tarda de 10 a 15 minutos según `deploy/README.md`.
- ADR 0007 exige que el tablero publicado sea de solo lectura y que un cambio de ese modelo lleve ADR nuevo.

## Inventario del módulo actual (D1)

Reporte de solo lectura del 2026-11-20 sobre `router_dashboard.R`, `dashboard_*.R`, `store.ts`, `useDashboardData.ts` y `deploy/`. No se corrieron tests ni se midió un `.pulso` preparado real.

**Cómo calcula.** Cada interacción del lector (filtrar, cambiar de sección, paginar la base) es una llamada al backend con los filtros en el cuerpo. No hay un endpoint por bloque: hay uno por pestaña o por vista.

| Qué pide el lector | Endpoint | Cuándo se llama |
|---|---|---|
| Resumen de una sección | `POST resumen/seccion` (`.dashboard_resumen_payload`) | Por sección y por filtro |
| Indicadores de cabecera | `POST resumen/kpis` (`.dashboard_resumen_kpis`) | Por filtro |
| Relación entre variables | `POST relacion/cross` (`.dashboard_relacion_payload`) | Por interacción |
| Dimensiones, FODA, matriz de unidades | `POST dimensiones/payload`, `foda`, `matriz_unidades` | Por interacción |
| Base de datos | `POST base-datos/data` | Por página, búsqueda u orden |
| Manifiesto, secciones, catálogos, configuración | `GET manifest`, `secciones`, `config`, `dimensiones/catalogo` | Una vez |

**Dónde se guarda.** Todo en `state.rds` del `.pulso`:

| Qué | Clave |
|---|---|
| Marca, logos, color, paleta, pestañas, semáforo, radar, barras, FODA, matriz, íconos, última publicación | `s$dashboard_config` (tipo `DashboardConfig` en `frontend/src/api/dashboard.ts`, ~378) |
| Curación (secciones y variables excluidas) | `s$dashboard_curacion` |
| Fuente (XLSForm y data) | `s$dashboard_source` |
| Cachés que no viajan en el `.pulso` | `dashboard_rp_inst`, `dashboard_rp_data`, `dashboard_dim_ctx` |

**Componentes.** Ninguno funciona hoy como bloque autónomo. `KpiCard`, `PreguntaRow`, `MatrizUnidadesView` e `IndicadorAssembly` están en archivo propio pero leen la configuración directo del store. `FodaView`, `HeatmapView`, `BarrasPlot` y `RadarPlot` son funciones internas de `tabs/DimensionesTab/index.tsx` (3.471 líneas). Relación y Base de datos son un solo archivo cada una. El semáforo (`shared/semaforo.ts`) sí es puro.

**Publicación actual, medida.** `.space_rutas_permitidas` sube 6.700 archivos y 77.1 MB (medido con `git ls-files` y `stat`: `frontend/src` 43.8; `api/R` 24.3; `api/inst` 7.5), sin contar el `.pulso`. En el destino corre la app completa en modo público y todos los visitantes comparten una sola sesión.

**Lo que ya está instalado y sirve para el editor.**

- `@dnd-kit` (core, sortable, utilities, accessibility), usado en 36 archivos. El patrón de arrastre de la casa: sensores de puntero (4 px) y teclado con Escape protegido (`graficos/laminas/mazoResumen/useArrastreMazo.ts`), fantasma propio (`graficos/arrastre/FantasmaArrastre`) y reorden animado medido por layout (`useReordenAnimado.ts`).
- `motion` 12 está en `package.json` y no tiene ningún import en `frontend/src` (comprobado con `grep -rlE "from ['\"]motion" frontend/src`, sin resultados).
- `frontend/src/lib/lienzo/` (`rejilla`, `camara`, `seleccion`, ADR 0047) existe y no tiene consumidores: ningún archivo fuera de esa carpeta importa de `lib/lienzo/` (`grep -rnE "from ['\"][^'\"]*lib/lienzo/" frontend/src`, sin resultados). Una versión anterior de esta nota decía lo contrario por un `grep` mal hecho, que contó los imports de la carpeta propia del mapa de Hojas de ruta (`features/hojasRuta/mapa/lienzo/`), que es otra.
- `plotly.js-dist-min`, `@tanstack/react-table`, `@tanstack/react-virtual`, `html-to-image`. No hay `react-grid-layout`, `echarts` ni `d3`.

**Contratos que la reforma toca.** Front: `cajasPropias.contract.test.ts`, `formatoDelModulo.contract.test.ts`, `pestanaDashboard.test.ts`, `publicModeSinRouter.contract.test.tsx`, `dashboardSavedTokenBoundary.contract.test.ts`, el catálogo `lib/navegacion/catalogos/dashboard.ts` y `data-audit-ready="dashboard"`. R: `test-http-contract-dashboard.R`, `test-engine-dashboard*.R`, `test-dashboard-publish-{permitido,space,http,fuente}.R`, `test-project-pulso-dashboard-config.R`, `test-public-artifacts.R`. Ningún archivo del módulo está congelado a crecimiento.

**Hallazgos que no dependen de la reforma.**

| # | Hallazgo | Cómo se comprobó |
|---|---|---|
| H1 | El botón de publicar no corre el detector de datos personales; solo lo corre el script manual | `grep -n detectar_pii api/R/dashboard_publish*.R api/R/router_dashboard.R` no devuelve nada; la única llamada de publicación está en `api/scripts/publicacion_preparar.R:56` |
| H2 | El código cita "ADR 0122 §9" como origen de la lista de claves permitidas y de la marca `publicacion/v1`, pero esa sección trata de que el modo público no expone el Planner. Ningún ADR contiene esa decisión | Lectura de `docs/adrs/0122*.md` líneas 390 a 399 |
| H3 | `.dashboard_publish_copy_public_runtime` (`dashboard_publish.R`, ~83) no tiene llamadores | Comprobado: `grep -rn` en `api/R`, `api/tests`, `launcher` y `deploy` devuelve solo su definición |

**Lo que exige ADR antes de implementar.**

- La forma nueva de `dashboard_config` (tablero por bloques) necesita schema, versión y paso de los `.pulso` existentes.
- La poda de la base publicada (`.publicacion_columnas_base`) decide por las columnas que nombra la configuración: si la forma cambia, la base publicada puede perder columnas sin avisar.
- Un tablero publicado sin R en el destino cambia lo que dice el ADR 0007 y tiene que definir qué cálculo viaja ya hecho. El ADR 0056 no aplica: trata de cómo se publican las versiones de la app, no del tablero (comprobado leyendo su cabecera y buscando "dashboard" y "space" en su texto, sin resultados; dos reportes de agentes lo citaban por error).

## Cifras del tablero y viabilidad de publicar sin R (D1)

Revisión metodológica de solo lectura del 2026-11-20, con mediciones en consola sobre `acnur_acg` y `acrconta`. Ningún proyecto de referencia trae fuente de Dashboard, así que se midió usando la base analítica activa como fuente.

**Veredicto: publicar un paquete con datos ya calculados es viable con condiciones.**

| # | Condición | Estado |
|---|---|---|
| C1 | El analista declara los cortes del tablero: un corte a la vez y como máximo dos cruzados | Entra al diseño (D2) |
| C2 | R calcula cada cifra con una sola función; el navegador solo la pinta | Entra al diseño (D2) |
| C3 | Antes de fijar el formato de los datos se resuelven las dobles definiciones de abajo | Bloqueado: decide Gonzalo (ver Pendientes) |
| C4 | Dimensiones tiene que viajar en la publicación; hoy `rp_dim` no está en `.PUBLICACION_CLAVES_DASHBOARD` (`dashboard_publish_permitido.R`, ~25) | Leído en el código, sin medir. Entra a D5 |
| C5 | La Base de datos sale del tablero publicado | Bloqueado: decide Gonzalo (ver Pendientes) |
| C6 | Mínimo de casos aplicado en R antes de publicar una celda | Entra al diseño (D2); los umbrales los decide Gonzalo |

**Por qué hace falta declarar los cortes (medido).**

| Proyecto | Variables de filtro | Categorías | Estados que permite hoy la interfaz (6 filtros con subconjuntos) | Un filtro, una categoría | Dos filtros, una categoría cada uno |
|---|---|---|---|---|---|
| acnur_acg | 24 | 112 | 2.3e15 | 112 | 5,958 |
| acrconta | 84 | 358 | 7.4e16 | 358 | 63,252 |

**Cifras con más de una definición dentro del mismo tablero.**

| Cifra | Definición A | Definición B |
|---|---|---|
| Frecuencias de una opción | Resumen (`.dashboard_dist_so`, `dashboard_resumen.R` ~17): sin peso, con los códigos 98 y 99 dentro del 100 % | Analítica (`freq_table_spss`): con peso y con la regla de códigos especiales |
| Porcentaje de una pregunta múltiple | Resumen: sobre personas | Relación (`.dashboard_relacion_one_cross`, `dashboard_relacion.R` ~190): sobre menciones |
| Media de una dimensión | Mapa de calor y radar (`.dim_build_payload`): ponderada si existe `peso` | FODA y matriz por unidad: sin peso |
| Indicador general | Mapa de calor: columna `idx_*` o promedio por fila | Matriz: promedio de las medias ya redondeadas de los ejes |
| Total de casos del Resumen | `n_total` es el número de filas de la base filtrada | No es el denominador de cada fila, que son las respuestas no vacías de esa variable |

Además, Dimensiones lee la base de Analítica (`s$rp_dim`, `s$rp_inst`) y las otras tres pestañas leen la fuente propia del Dashboard: son dos bases dentro del mismo tablero. En Relación, los códigos que no están en la lista de opciones se descartan sin aviso (`dashboard_relacion.R`, 93 a 100), y un filtro sobre una variable que no existe en la base se ignora sin aviso.

**Mínimo de casos.** No existe ninguno (se buscó en `dashboard_*.R` y en el frontend del módulo). Con un filtro de una categoría hay celdas con menos de 5 casos: 6 de 98 en `acnur_acg` y 71 de 332 en `acrconta`. Con dos filtros: 914 de 4,052 y 19,598 de 38,850.

**Base de datos.**

| # | Hallazgo | Cómo se comprobó |
|---|---|---|
| H4 | La descarga de la base (`.dashboard_base_datos_descargar`, `dashboard_base_datos.R` ~267) no revisa si la variable pedida está habilitada; `.dashboard_base_datos_data` (~191) sí lo revisa | Lectura del lead. El reporte decía que esto era una fuga en el tablero público; no lo es: `POST base-datos/descargar` no está en `PUBLIC_MODE_WHITELIST` (`forbid_mutations.R`, 21 a 55). Afecta solo a la app local |
| H5 | La base publicada conserva `_uuid`, `_submission__uuid`, `KEY` y `PARENT_KEY` entre las columnas estructurales | Comprobado: `.PUBLICACION_COLUMNAS_ESTRUCTURALES` en `dashboard_publish_permitido.R` (~108) y su uso en `.publicacion_columnas_base` |
| H6 | Con las variables visibles, el 100 % de las filas es único: 1,283 de 1,283 en `acnur_acg` y 172 de 172 en `acrconta`. El tablero publicado sirve esas filas por páginas (`POST base-datos/data` sí está en la lista permitida) | Medido por el agente (`uniq.R` en el scratchpad de la sesión) |

## Geometrías y mapas disponibles (D1, ampliación)

Reporte de solo lectura del 2026-11-20. Comprobado por el lead: `api/inst/cartografia/` con sus tres archivos y sus pesos, y los 19 archivos de `api/inst/hojas_ruta/contornos/`. Lo demás está sin comprobar.

| Nivel | Fuente | Cobertura | Peso | Procedencia |
|---|---|---|---|---|
| Departamento | `api/inst/cartografia/peru_departamentos.geojson` | Los 25 | 127 kB | Natural Earth, dominio público, anotada en `LEEME.md` |
| Departamento y provincia | `frontend/src/features/hojasRuta/limitesPeru.json` | 25 departamentos y 196 provincias | 1.3 MB | IGN vía OCHA, CC BY 3.0 IGO |
| Distrito | `api/inst/hojas_ruta/cartografia/lima_district_coverage.json` | 50 distritos de Lima Metropolitana y Callao | 975 kB | IMP PlanMet 2040; sin licencia anotada |
| Distrito | `api/inst/hojas_ruta/contornos/<dd>.json.gz` | 164 distritos en 19 departamentos | 500 kB comprimido en total; Lima 194 kB | Construidos por `build_contornos_por_region.R` |
| Distrito (huella urbana, no límite administrativo) | `frontend/src/features/hojasRuta/ciudadesDistrictCoverage.json` | 114 ciudades | 392 kB | Unión de manzanas INEI 2017 |
| Nombres de distrito, sin geometría | `api/inst/catalogos/ubigeo_peru.csv.gz` | Los 1.890 distritos | 18 kB | INEI |

- **No existe geometría de los 1.890 distritos del país.** Hay distritos para 164 áreas urbanas; faltan seis departamentos enteros en `contornos/` (01, 03, 09, 17, 18, 19). Se buscó con `find` de geojson, topojson, gpkg, shp y rds en el repo.
- La app dibuja sus mapas en canvas propio, sin librería de mapas (`features/hojasRuta/mapa/lienzo/LienzoMapa.tsx`), con una proyección plana con origen en Lima (`proyectarLonLat`, `lienzo/camara.ts` del mapa, ~141).
- Monitoreo territorial ya produce una salida agregada por distrito: `district_progress` con ubigeo, distrito, meta, total, válidas, avance y brecha (`.monitoreo_territorial_advance_progress`, `api/R/monitoreo_engine.R`, ~7803). El reporte público de Monitoreo deja pasar solo esos campos.
- En R existe un mapa de distribución que une por ubigeo o por nombre (`p_mapa_distribucion`, `api/R/graficos_mapa_distribucion_carto.R`) y un graficador de cobertura (`api/R/graficador_mapa_cobertura.R`).
- De los proyectos de referencia, `demo_lima` trae 8 distritos de Lima con meta, válidas y avance por ubigeo; `territorial_cuotas`, 3 distritos de Lima y la sede Cusco; `demo_nacional`, 12 ciudades a nivel de provincia. El manifiesto de `acnur_acg` no dice si su base tiene ubigeo.

Consecuencia para el diseño: el mapa del tablero funciona hoy con departamentos y provincias de todo el país y con distritos de las áreas urbanas ya cubiertas. Un estudio con distritos fuera de esa cobertura necesita una fuente nueva de límites distritales, que habría que elegir con su licencia.

## Destinos de publicación sin repositorio (D1)

Investigación del 2026-11-20 sobre documentación oficial de cada proveedor. "Sin confirmar" marca lo que la documentación oficial no dejó verificar. El caso evaluado es un paquete estático por tablero (un `index.html`, un visor y archivos JSON con datos ya calculados, de 1 a 20 MB) subido desde la app con un token guardado en la máquina.

| Destino | Subida solo con HTTP y token | Plan gratuito | Control de acceso | Observación |
|---|---|---|---|---|
| Cloudflare Workers con Static Assets | Sí, flujo documentado completo en tres llamadas (sesión de subida con manifiesto, subida por lotes, publicación del script) | 20.000 archivos por versión, 25 MiB por archivo, 100 Workers por cuenta; las peticiones de archivos estáticos no se cobran | Cloudflare Access; plan gratuito sin confirmar | El algoritmo de hash del manifiesto solo aparece como ejemplo: hay que probarlo con un tablero de prueba antes de construir |
| Netlify | Sí, una sola llamada con un zip | 300 créditos al mes; cada publicación a producción cuesta 15, unos 20 al mes; 100 publicaciones por día | Contraseña compartida solo en el plan Pro | El más simple desde R con curl |
| Cloudflare Pages, subida directa | Sí, pero el paso previo de subida no está documentado (lo hace su herramienta de línea de comandos) | 20.000 archivos, 25 MiB por archivo, 100 proyectos | Access documentado solo para vistas previas | La guía oficial favorece Workers, sin fecha de retiro de Pages |
| Hugging Face Spaces estático | Sí, creación del Space y subida de archivos por API, sin Docker ni git | Gratis; límites por archivo sin confirmar | Público, o privado que nadie de fuera puede ver; ocultar el código exige plan de pago; no hay contraseña | Sin cabeceras propias; noindex solo por etiqueta en el HTML |
| Cloudflare R2 | Sí, API compatible con S3 (firma pesada desde R) | 10 GB, salida gratis | Ninguno propio | No sirve `index.html` por sí solo sin un Worker (sin confirmar) |
| GitHub Pages | Parcial, exige un repositorio por tablero | 1 GB por sitio | Páginas privadas de pago (sin confirmar) | Su documentación dice que no es para uso de negocio |
| Vercel | Sí, archivos en línea o por hash | 100 publicaciones por día, 200 proyectos | Contraseña de pago (sin confirmar) | Uso comercial del plan gratuito sin confirmar |
| Firebase Hosting | Sí, pero con cuenta de servicio y token de corta vida | 360 MB de transferencia por día | Ninguno propio | El flujo más pesado |

Lectura del lead: la candidata principal es Cloudflare Workers con Static Assets y el respaldo es Netlify, que es de otro proveedor. Hugging Face estático queda como tercera vía porque conserva la cuenta que ya se usa. La decisión se cierra en D2, cuando lleguen el inventario del módulo y la revisión metodológica.

Dos puntos que condicionan el diseño:

- En casi todos los planes gratuitos el tablero queda detrás de una URL sin control de acceso. Una URL no listada se puede reenviar: no es confidencialidad. El diseño tiene que decir qué nivel de acceso necesita un tablero de cliente y con qué mecanismo se da.
- El paquete debe ser independiente del destino: una carpeta que se pueda abrir en local, entregar como zip o subir a cualquiera de los destinos. El destino es un adaptador de subida, no parte del tablero.

## Versiones del prototipo

Enlace (privado): versiones 1 a 10 en https://claude.ai/artifact/P9sRp24siNwdfy4odE3zek; desde la versión 11 en https://claude.ai/artifact/2MoXQmWupwNPfrxxyKrYyo (otra cuenta). Fuente en `tmp/revamp-dashboard/` (no versionado), con copia en la carpeta común de artefactos.

| Versión | Fecha | Qué trae | Qué falta |
|---|---|---|---|
| 1 | 2026-11-20 | Tres pantallas con datos reales de `acnur_acg` calculados con las funciones de Analítica. Diseño: plantillas (Panorama, Preguntas, Comparaciones, Perfil de la muestra), biblioteca de 23 variables y 12 bloques, rejilla de 12 columnas con mover, redimensionar, soltar una variable para crear su bloque o usarla como cruce, selección múltiple, teclado, deshacer, menú "Cambiar a" e inspector de cuatro grupos. Vista previa: cortes por Sexo, Nivel educativo y Distrito con barras y cifras que pasan del valor anterior al nuevo, clic en una barra que fija el corte, "Base insuficiente" real, tabla, pantalla completa, presentación, claro y oscuro, teléfono. Publicación: contenido del paquete calculado (260 combinaciones de corte, 82.4 kB de datos), efecto del mínimo de casos, enlace público o carpeta, lista de tableros publicados con retiro | Un solo estudio. Sin mapas. Sin supresión complementaria por celda. Sin Ranking, Comparar con, Imagen ni descarga de imagen. Rótulos largos cortados con puntos suspensivos y espacio vacío sobre el contenido en Hallazgo y Ficha técnica (visto por el lead en las capturas `2-diseno-seleccion-1440.png` y `3-vista-corte-mujer-1440.png`). Sin QA independiente todavía |
| 2 | 2026-11-20 | Selector con cuatro tipos de estudio: territorial (`acnur_acg`, 1,283 casos), Acreditación (`acrconta`, 172), telefónico (`acnur_pdm`, 426) y presencial focalizado (leído en su carpeta de estudio, solo agregados). Página Territorio con mapa de cobertura, mapa de resultado y áreas ordenadas enlazadas, en SVG y hasta distrito; el presencial dibuja dos ciudades. Comparar con el total, ranking que se reordena, zoom de foco en la presentación, paleta por lista de opciones, detalle en el pie del bloque. Mínimo de casos con la regla del ADR 0151 (base y opciones por separado, supresión complementaria). Rótulos sin cortar | Visto por el lead en `5-territorio-puntero-1440.png` y `6-presencial-panorama-1440.png`: el bloque del mapa es más alto que la pantalla (en la captura de 1,000 px San Juan de Miraflores queda cortado abajo y Chorrillos fuera; la QA comprobó después que el encuadre sí contiene todos los distritos); los rótulos del mapa son grandes y se montan sobre las áreas; las clases de la leyenda salen con un solo valor ("102 casos", "104 casos"); el título del tablero muestra el identificador del proyecto (`acnur_acg`, nombre de carpeta) en vez del nombre del estudio; el periodo de campo del presencial sale de los relojes de los equipos y dice "Del 7 de diciembre de 2019 al 9 de marzo de 2026"; queda un hueco en la rejilla junto a la Ficha técnica. Acreditación no tiene comparación entre públicos porque el proyecto de referencia trae una sola base. Sin QA independiente todavía |
| 3 | 2026-11-20 | Solo correcciones de la QA. Títulos de tablero por tipo de estudio y páginas con el nombre de su sección; mapas en caja 4:3 que entran en pantalla, dos mapas lado a lado y sus listas debajo; rótulos de mapa más chicos y sin montarse, con número enlazado a la lista cuando no caben; leyenda continua de mínimo a máximo; periodo de campo, universo y margen de error solo si están declarados; frase propia en el Hallazgo sin cifra; retirar con confirmación y deshacer; dirección del enlace derivada del título; biblioteca plegable a 1,180 px o menos; mapas apilados en teléfono; sin huecos en las plantillas | Visto por el lead en `5-territorio-puntero-1440.png`: título, encuadre, leyenda y rótulos corregidos. Lo demás es reporte del escritor, sin segunda QA todavía. Quedó fuera Q13 completo, parte de Q8 y los nombres completos de los servicios (el instrumento solo trae siglas) |
| 4 | 2026-11-20 | Primer punto de la edición profesional (indicación 15): editor "Colores por lista". Lista de todas las listas de opciones del estudio con su tira de colores; por opción, color de una paleta, por código o reciente; reordenar arrastrando; invertir, repartir entre dos extremos y restablecer; paletas divergentes, categóricas y secuenciales con vista previa en el tablero al pasar el puntero; avisos calculados de contraste del rótulo y de opciones que se confunden con visión deuteranómala, con "Corregir"; códigos especiales aparte con su gris; el color vale en todos los bloques de la lista; deshacer y rehacer | Visto por el lead en `7-colores-daltonismo-1440.png`: funciona y se ve profesional. Defectos: cuatro listas distintas se llaman igual ("Sí a No") y no se distinguen; el texto de la primera tarjeta se corta; el panel tapa parte del tablero; el mapa dentro de un bloque chico tiene rótulos ilegibles. No se empezaron los puntos 2 a 7 (estantes de variables, panel de formato, agrupar opciones, formato condicional, alineación, temas guardables) por falta de margen de uso |
| 5 | 2026-11-20 | Secciones y pestañas del módulo (indicación 17): Datos (Variables, Cortes, Agrupaciones, Mínimo de casos), Diseño (páginas del tablero), Recorridos (nuevo recorrido con la vista actual como primer paso, pasos reordenables con titular, Presentar) y Publicación (Paquete, Publicados). Vista previa como interruptor en Diseño y Recorridos (la versión 5 la publicó con el rótulo "Ver como lector", que el lead había inventado; Gonzalo lo corrigió y volvió a "Vista previa" el mismo día). Los cortes se mudaron desde el inspector y el mínimo de casos desde Publicación. Corregidos los cuatro defectos de la versión 4 en "Colores por lista" y en los mapas chicos | Visto por el lead en `8-datos-cortes-1440.png`: barra con las cuatro secciones y pestañas de Datos correctas. Defecto: el panel de Cortes no usa el ancho completo y deja la mitad inferior de la pantalla vacía. Sin QA independiente. No se empezó el resto de la edición profesional: estantes de variables, panel de formato, agrupar con "Otros", formato condicional, alineación y temas |
| 6 | 2026-11-20 | Lenguaje: "Filtro" en todo texto visible, fuera "De la casa" y los nombres técnicos de paletas. "Colores por lista" rehecho en tres zonas (listas, lista en edición, y Biblioteca, Generador y Degradado): 50 paletas con buscador, tipos y filtros de daltonismo y grises; selector de color propio con área de saturación y brillo, tono, HEX, RGB y HSL, cuentagotas, colores del tablero, recientes y contraste en vivo; generador desde un color o una imagen; degradado con paradas; visión simulada sobre todo el tablero; alcance de la asignación; paletas propias. Filtro sobre filtro con datos reales en los cuatro estudios (de 10 a 45 pares), con "Agregar filtro" y casos dados el primer filtro. Datos a ancho completo | Visto por el lead en `7-colores-selector-1440.png`: ya es un editor y no un formulario. Defectos: el selector de color se abre sobre la columna de listas y deja controles cortados detrás; un segmento de "Alcance" parte su texto en dos líneas; la Biblioteca muestra cinco paletas por pantalla para cincuenta. Los mapas no responden a dos filtros. Faltan estantes de variables, panel de formato, "Otros", formato condicional, alineación, temas y recorridos completos. Sin QA independiente |
| 7 | 2026-11-20 | Pulido de "Colores por lista": el selector de color se abre alineado con su muestra y vela la zona que tapa; "Alcance" sin texto partido; biblioteca en filas compactas, con 14 paletas a la vista a 1440x1000 y la aplicada marcada. Estantes de variables en el inspector: Pregunta o Preguntas, Color, Columnas, Filas, Detalle y Filtro del bloque, con fichas removibles, arrastre desde la biblioteca y causa escrita en cada casilla que no admite la variable; soltar un filtro en Color convierte el bloque en cruce; el filtro del bloque se combina con el de la página | Visto por el lead en `10-estantes-color-1440.png`: los estantes funcionan y se ven al nivel del editor de colores. Defectos: el título del bloque usa el enunciado completo y ocupa cuatro líneas; tras convertir un bloque queda media rejilla vacía. Faltan panel de formato, agrupaciones con "Otros", formato condicional, alineación, temas, recorridos completos y mapas con dos filtros. Sin QA independiente |
| 8 | 2026-11-20 | La app resuelve sola el contraste del rótulo y la separación de colores al aplicar una paleta; fuera la lista de avisos, "Corregir" y las cifras de contraste; la simulación de visión pasó a un menú "Vista". Tipo de gráfico: galería con miniaturas de los datos reales al soltar una pregunta, con el recomendado primero y los no disponibles con su causa; "Tipo de gráfico" como primer control del inspector, botón en el encabezado del bloque y tecla T; cifra destacada con su control "Cifra". Títulos con rótulo corto y enunciado al pasar el puntero; acción "Acomodar". Formato del bloque en seis secciones plegables con buscador, restablecer por sección y copiar y pegar formato | Visto por el lead en `9-galeria-vista-previa-1440.png`: la galería y el control del inspector están al nivel pedido. Defectos: la galería se abre sobre el centro del tablero y tapa bloques; al cambiar de tipo hay un fundido y las barras no se reacomodan; "Promedio" no está calculado en ningún estudio. Faltan agrupaciones con "Otros", recorridos completos, formato condicional, alineación, temas y mapas con dos filtros. Sin QA independiente |
| 9 | 2026-11-20 | Agrupaciones (opciones chicas en "Otros", calculadas en R en el total y en cada filtro, con el mínimo aplicado después de agrupar; suma desfavorable de las escalas; nombre editable, orden y las n primeras). Recorridos completos: Grabar paso (tecla G) desde cualquier estado, titular y nota del expositor, presentación a pantalla completa con el bloque en foco, "Explorar el tablero" y volver al paso, lectura por desplazamiento en Vista previa. Galería de tipos anclada al lado del bloque; barras que se reacomodan al cambiar de tipo. Color por valor y línea de referencia. Barra de alineación, guías y posición exacta. Temas: tres de partida, guardar y aplicar a otro estudio. Mapa con dos filtros en el estudio territorial | Visto por el lead en `13-recorrido-presentando-1440.png`: el recorrido se presenta sobre el mismo tablero, con el bloque en foco y la barra de pasos. La agrupación NO resolvió el pendiente P11 (ver "Pendientes de Gonzalo"). Unir opciones a mano no está calculado. Los datos pesan 1.1 MB y la página 2.4 MB. Segunda QA independiente en curso |
| 10 | 2026-11-20 | Solo correcciones de la segunda QA. Una opción oculta por la supresión complementaria se rotula "Oculta para proteger otra opción" y ya no "Menos de 5 casos"; los bloques se miden al crearse y al cambiar de tipo; las plantillas cargan acomodadas; por debajo de 1,180 px las herramientas de la barra se pliegan en un menú y las cuatro secciones quedan alcanzables; "Colores por lista" apila sus zonas en pantallas angostas; una sola cuenta de combinaciones de filtros en Datos y en Publicación; la lista en edición se repinta al aplicar una paleta; el contador de Publicados se actualiza; cambiar de sección apaga Vista previa; el clic en una barra o un distrito filtra por defecto; los estantes que el bloque no admite se ocultan; aviso de ancho mínimo a 390 px | Visto por el lead en `18-v10-protegida-1440.png`: con el filtro Sexo en Hombre, dos de las cuatro cifras clave aparecen como "Oculta para proteger otra opción" con base de 640 casos. Parcial según el escritor: el pie de cada bloque con su base bajo dos filtros (R9), el clic en segmentos de barras apiladas (R11) y parte del lenguaje. Abierto: Datos, Filtros publica el conteo de cada categoría de un filtro aunque la pregunta oculte esa misma cifra. Sin tercera QA |
| 11 | 2026-11-20 | Publicada en un enlace nuevo, https://claude.ai/artifact/2MoXQmWupwNPfrxxyKrYyo, porque la cuenta de esta sesión no puede escribir en el artefacto anterior. Regla nueva del mínimo (P11 y P12): sin filtro ya no se oculta ninguna opción grande (ocultas solo por protección en el total: territorial de 3 a 0, Acreditación de 34 a 0, telefónico de 9 a 0, presencial de 1 a 0; con un filtro 50, 219, 35 y 89; con dos 237, 337, 48 y 362); la barra de filtros de la Vista previa no muestra casos por categoría. Correcciones de la tercera QA: rótulos curados y distinguidos por sección, una sola causa para cifra, Hallazgo y detalle, cifra "Oculta" con su causa debajo, leyenda de estados, radar con tope de alto, una página por sección, opciones sin "(NO LEER)", editor alcanzable a 390, ficha del lector sin avisos de autor. Cada bloque dice en su pie a qué filtro no responde; clic en segmentos de cruce, mapa de calor, líneas y dispersión filtra. Segunda tanda de edición: tipografía en Formato, filtros de bloque, página y tablero con forma por filtro, bloques de líneas y de dispersión, ordenar desde el encabezado del bloque. El nombre de carpeta del cliente salió de los datos | Visto por el lead en `19-v11-hallazgo-dos-filtros-1440.png` y `19-v11-series-acnur_acg-1440.png`: barra de filtros, cifra oculta con causa, líneas y dispersión bien resueltas; `grep` del nombre del cliente vacío. Defecto visto: la barra de filtros fija deja asomar contenido por encima al desplazarse. Parcial según el escritor: S15, S17 (interruptores de agrupar), S18 (barra de pasos); fuera S20. La exención de las variables filtro supone dos filtros permitidos y no se recalcula si el analista los apaga. Ningún estudio tiene olas: las líneas recorren un filtro ordenado o la escala. Sin cuarta QA |
| 12 | 2026-11-20 | Correcciones de la cuarta QA: barra de filtros del lector opaca y en una fila, con "Más filtros"; títulos de bloque que dicen lo que mide cada grupo (conocimiento, uso, satisfacción); pies que nombran el filtro aplicado y el filtro fijo en el mapa; dispersión con dos preguntas exactas, rótulos con halo y exclusiones en lista; líneas solo con un eje ordenado; búsqueda vacía en Formato; mismas cuatro opciones de orden en inspector y encabezado; valores de formato condicional que se ajustan solos; interruptores de agrupar deshabilitados con su causa; segmentos, celdas y puntos alcanzables con teclado. La exención de las variables filtro se recalcula al apagar los filtros combinados. Funciones nuevas: resaltado cruzado entre bloques (Ctrl o Cmd con clic) con su ficha, interacciones entre bloques (Filtra, Resalta, No afecta), miniaturas en plantillas y en pasos de recorrido, duplicar una página con otra categoría de filtro fijo. La ruta del estudio presencial salió del script de extracción | Visto por el lead en `20-v12-resaltado-1440.png` y `20-v12-empezar-1440.png`: barra de filtros y ficha de resaltado bien. Defectos vistos: el resaltado atenúa tanto que la fila no elegida queda ilegible; las miniaturas de plantillas siguen pareciendo siluetas y Territorio dibuja círculos en vez de un mapa. Parcial según el escritor: T13, T19 (falta miniatura de temas), T20 (Publicación con media pantalla vacía). Fuera: detalle del puntero a medida, vistas guardadas y comparar contra el total dentro del bloque. Sin quinta QA |
| 13 | 2026-11-20 | Resaltado legible (lo atenuado se desatura en vez de volverse transparente; filtrar y resaltar la misma variable se excluyen). Miniaturas que son el tablero real en pequeño, con los mismos bloques y los datos del estudio, en plantillas, pasos de recorrido, temas y páginas de Publicación. Publicación a pantalla completa con el panel "Lo que viaja y lo que no" y una sola cuenta de combinaciones. Funciones nuevas: detalle del puntero a medida (valor, base, total del estudio, diferencia) con vista previa; vistas guardadas con enlace; comparar contra el total dentro del bloque (marca o barra); imagen PNG del bloque y de la página con filtros y base al pie; renombrar una opción desde la leyenda; profundizar en el mapa por ciudad en el presencial; tabla con barras o escala de color en la celda | Visto por el lead en `21-v13-empezar-1440.png`, `21-v13-resaltado-1024.png` y `21-v13-publicacion-1440.png`: miniaturas reales, resaltado legible y Publicación compuesta; las cuentas del panel suman las 1,311 combinaciones. Defecto visto: en Publicación las categorías de cada filtro van unidas por comas y queda vacío bajo esa lista. Fuera: matriz con formato propio. Lo demás es reporte del escritor. La quinta QA corre sobre la versión 12; esta versión no tiene QA todavía |
| 14 | 2026-11-20 | Primera oleada con tres escritores (indicaciones 23 y 24). Recorridos como editor de presentación: tira de láminas con miniatura real, escenario 16:9 y panel de la lámina; diez maquetas de lámina (portada, separador, cifra grande, gráfico a toda lámina, gráfico y texto, comparación, mapa con hallazgo, tres cifras, hallazgo, cierre con ficha técnica) compuestas con los bloques reales; recorridos listos (resumen ejecutivo, resultados por sección, territorio); presentar con transiciones, construcción por partes, vista del expositor y teclado; explorar el tablero y volver; lectura por láminas. Barra superior nueva: documento a la izquierda, secciones al centro, acciones de la sección activa a la derecha. Maquetas en lugar de texto: biblioteca de bloques con vistas en pequeño, galería de páginas para la página en blanco, Publicación con marcos de escritorio, tableta y teléfono y filtros como fichas, distribuciones en Datos. Lector: el clic resalta y ya no filtra por defecto, sin candados (gris tenue y una línea por bloque), movimiento entre valores al filtrar, tarjeta de detalle del puntero, cabecera del tablero, visor de imagen | Visto por el lead en `22-v14-rec-editor-filtro-1440.png`, `22-v14-rec-pres-comparacion-1440.png`, `22-v14-rec-listos-1440.png`, `22-v14-maq-despues-biblioteca-bloques-presencial-1440.png`, `22-v14-maq-despues-publicacion-final-1440.png`, `22-v14-lec-acrconta-filtro-1440.png` y `22-v14-lec-resaltado-1440.png`. Prueba de humo del lead: 20 vistas en los cuatro estudios sin errores de consola. Defectos vistos: láminas correctas pero planas (hoja blanca sin dirección de arte), un tercio vacío en la comparación, aviso que tapa un botón del escenario, recorridos listos en un tercio de la pantalla, escalas con base insuficiente como pistas vacías, panel derecho de Diseño con aspecto de formulario. Los tres escritores siguen con una segunda tarea sobre esos defectos. La quinta QA se perdió al reiniciarse la app; esta versión no tiene QA independiente |
| 15 | 2026-11-20 | Segunda y tercera pasada de los tres escritores. Recorridos: tres estilos de presentación con dirección de arte (claro editorial, oscuro de sala, acento del tablero) y selector con miniatura, separadores con número de sección, énfasis sobre una fila o un área, cifras que cuentan, recorridos listos a pantalla completa, copia por impresión a PDF. Diseño: panel de propiedades con secciones plegables, desplegable propio con vista previa y campos que se ajustan arrastrando; lienzo con barra flotante del bloque, título editable en sitio, menú contextual, regla de 12 columnas y guías con medida, marco de selección, zoom, Acomodar con vista previa, menú de página y duplicar con otra categoría. Lector: con base de 5 a 29 nada se dibuja como proporción (barras en escala de casos, escalas como matriz de números), cifras clave y Hallazgo con conteo, formas de filtro como muestras, Hallazgo, Ficha técnica y radar compuestos sin blanco, líneas y dispersión comprobadas en movimiento. Sin candados en Publicación ni en Datos | Visto por el lead en `22-v14-rec2-acento-separador-1440.png`, `22-v14-rec2-editor-estilo-1440.png`, `22-v14-rec2-pres-enfasis-1440.png`, `22-v14-maq-inspector-desplegable-1440.png`, `22-v15-maq-lienzo-arrastre-1440.png` y `22-v15-lec-conteos-acrconta-1440x1000-p0.png`. Prueba de humo: 20 vistas sin errores de consola. Defecto visto: la última fila de la matriz de conteos queda cortada al pie del bloque. Pendiente según los escritores: zoom en mapas, pasada sobre dona y ranking, mover la selección múltiple en grupo, menú de página a la vista. En curso para la versión 16: anotaciones y patrón de lámina en Recorridos, Empezar y flujo de publicar. QA independiente en curso sobre esta versión |
| 16 | 2026-11-20 | Correcciones de la quinta QA y tercera pasada. Recorridos: el clic dentro de una lámina resalta y ya no filtra; portada tipográfica con el número de casos y separadores sin el tablero de fondo; láminas que llenan el 16:9; transición sin titulares superpuestos; anotaciones ancladas al dato (llamada, corchete, línea de referencia); patrón de lámina con logo, pie y márgenes; maquetas de texto, imagen y metodología; reproducción automática y panel de atajos; divisor arrastrable y deshacer propio del recorrido. Barra superior con el título sin cortar de 1440 a 390. Lector: lenguaje llano en lo que no se publica (guion con "Sin cifra con este filtro"; el porqué solo en el detalle y en Notas), conteos de 5 a 29 casos como hileras de puntos, mapas con zoom, burbujas, leyenda graduada y alternancia entre casos y resultado, dona, ranking y tabla con mejor acabado, cifras clave con barra y diferencia frente al total, tema oscuro a sangre. Diseño: barra propia del lienzo para las acciones del bloque y el zoom. Datos: reglas del mínimo como tabla con ejemplos reales. Empezar como entrada de producto con armado automático. Publicar con revisión previa, progreso por etapas, resultado con enlace y código QR, y lista de publicados | Visto por el lead en `22-v16-rec-portada-editorial-1440.png`, `22-v15-rec-pres-anotaciones-1024.png`, `22-v16-lec-acrconta-filtro-1440.png`, `22-v16-lec-mapa-burbujas-1440.png`, `22-v15-maq-entrada-inicio-acnur_acg-1440.png` y `22-v15-maq-publicar-resultado-1440.png`. Prueba de humo: 20 vistas sin errores de consola; cifras clave con su número en los cuatro estudios. Defectos vistos: rótulos montados en el mapa de burbujas; la llamada de una anotación tapa el texto del corchete; portada con la mitad superior vacía y el dato de ponderación; guion de cifra como raya suelta. V4 a medias: las láminas de mapa piden la lista numerada y el bloque todavía no la ofrece con ese nombre. V12 parcial: la galería sigue con 13 maquetas. Sin QA independiente sobre esta versión todavía |
| 17 | 2026-11-20 | Correcciones de la sexta QA. Recorridos: la cifra grande se ajusta a su caja midiendo el texto (ya no se corta el signo de porcentaje); una anotación soltada sobre otra se recoloca sola; el texto de una llamada es un enlace al dato del bloque y cambia con el filtro, con un campo aparte para el comentario; "Mapa con hallazgo" muestra la cifra del propio mapa; al presentar no se dibujan avisos de autor ni marcadores vacíos; una lámina cuyas cifras no se publican con su filtro se marca en la tira y se recompone al presentar; escalas de más de 10 preguntas partidas en dos láminas; lámina vertical en teléfono; portada centrada sin el dato de ponderación; galería agrupada. Diseño: ajuste por arrastre dentro del historial, variable repetida rechazada en el estante, tamaño único en inspector y barra, alineación de varios bloques en la barra del lienzo con íconos, flechas que mueven el grupo. Datos, Empezar y Publicación sostenidos a 390; textos de Publicación sobrios. Lector: Enter y Espacio sobre áreas y burbujas del mapa, búsqueda automática de vocabulario del motor en 600 estados sin apariciones, causa y base bajo el guion de una cifra sin dato, ficha del filtro una sola vez en la cabecera, área del lector completa en oscuro, burbujas con rótulos sin montarse. Decisión P13 escrita como límite aceptado | Visto por el lead en `22-v17-rec2-w1-cifra-acnur_acg-1440.png` (cifra entera), `22-v17-rec2-w2-dato-filtro-1440.png` (la llamada dice 44 % con el filtro Mujer) y `22-v17-rec-anotaciones-pres-1440.png`. Prueba de humo: 20 vistas sin errores de consola; cifras clave con su número en los cuatro estudios. Parcial según los escritores: W4 (blanco en láminas de tabla) y W21 (bloques de 13 o 14 opciones sin partir); W19 (queda el marco claro del editor alrededor del lector oscuro). Dos comprobaciones nuevas no se vieron en rojo con el código anterior (desborde de la lista del mapa; bloques tapados por la barra del lienzo). Lo demás es reporte de los escritores. Séptima QA en curso |
| 18 | 2026-11-20 | Versión aprobada por Gonzalo y congelada como referencia para la construcción. Correcciones de la séptima QA (impresión a PDF de la lámina de mapa, láminas con más de 30 % en blanco de 34 a 2, anotación nueva que evita las barras, pantalla de fin del recorrido, maquetas con fuente propia). Habilitado lo que salía apagado (indicación 25): tipos de gráfico que proponen lo que les falta, maquetas de lámina desde cualquier pregunta del estudio, plantilla por ciclo en Acreditación, promedio y sumas favorable y desfavorable, mapas con dos filtros en los estudios con geografía, de 7 a 25 preguntas más por estudio que pueden ser filtro, uniones de dos opciones vecinas. Casillas del inspector como botones y "pregunta" en lugar de "variable" (indicación 26). Empezar en dos zonas. Estilos de bloque. Bloques de 13 o 14 opciones partidos en dos láminas. Los datos pasaron de 1.1 a 2.9 MB y la página publicada a 4.9 MB | Prueba de humo del lead: 20 vistas sin errores de consola; cifras clave con su número en los cuatro estudios; sin el nombre del cliente ni datos personales en la carpeta ni en los datos. Regresión del capturador de Recorridos en verde en sus ocho modos, según el escritor. Visto por el lead en `22-v19-maq-estante-casillas-1440.png`. Apagado por peso: combinar dos filtros cuando uno es de los nuevos, y uniones de tres o más opciones. Sin QA independiente posterior a la séptima: los cambios de esta versión no pasaron revisión externa. La construcción en la app decidió un filtro a la vez en mapas (decisión C3), distinto de lo que muestra esta versión |

## Hallazgos de la QA de la versión 2 del prototipo

QA independiente del 2026-11-20 en 1440, 1280, 1024 y 390, con capturas leídas y comprobaciones por el DOM. Veredicto: no lista para aprobar hasta cerrar los graves. Las interacciones del editor pasaron: el modelo cambia, sin solapes ni huecos, sin errores de consola. Empezar, Diseño y Publicación quedaron "con reservas"; Vista previa y Territorio, "no lista". Todos van en el encargo de la versión 3.

| # | Gravedad | Hallazgo | Estado |
|---|---|---|---|
| Q1 | Grave | Identificadores internos como título del tablero y de páginas (nombres de carpeta de los proyectos, "Pag2") | Corregido en la versión 3 (visto por el lead) |
| Q2 | Grave | En el presencial, el filtro Servicio muestra 2 de los 5 servicios: posible descarte silencioso en la extracción | No reproducido. El archivo de datos del prototipo trae los cinco servicios y suman el total del estudio, comprobado por el lead leyendo `datos/estudios.js`. La QA no dejó la captura de la vista con dos servicios. Se sumó una guarda: la extracción falla si un caso con valor no llega a su categoría |
| Q3 | Grave | Los mapas son demasiado altos (948 y 1,332 px a 1440): obligan a desplazarse y dejan la columna vecina vacía. El encuadre sí contiene todos los distritos; la nota anterior del lead sobre un distrito cortado era este mismo defecto visto en una captura de 1,000 px | Corregido en la versión 3 (visto por el lead) |
| Q4 | Grave | Rótulos del mapa montados sobre áreas vecinas; un distrito pierde su rótulo en pantalla completa; leyenda con clases de un solo valor | Corregido en la versión 3 (visto por el lead); falta la pantalla completa |
| Q5 | Grave | Periodo de campo imposible en el presencial; filas "Sin dato" repetidas en la Ficha técnica | Corregido en la versión 3 según el escritor; falta segunda QA |
| Q6 | Grave | El bloque Hallazgo deja una frase rota cuando su cifra no se publica | Corregido en la versión 3 según el escritor; falta segunda QA |
| Q7 | Grave | Publicación: retirar sin confirmación, dirección del enlace que no sale del título, rótulos que se contradicen, mínimo de casos con aspecto de control sin serlo | Corregido en la versión 3 según el escritor; falta segunda QA |
| Q8 | Medio | Escala con base insuficiente dibuja barras y dice "No se publica"; estados de supresión que el lector no entiende | Parcial en la versión 3 |
| Q9 | Medio | Diseño a 1024x600: el tablero queda en 426 px y dos filas se pisan | Corregido en la versión 3 según el escritor; falta segunda QA |
| Q10 | Medio | Teléfono: los mapas de dos ciudades quedan lado a lado y el rótulo se corta | Corregido en la versión 3 según el escritor; falta segunda QA |
| Q11 | Medio | Un mismo distrito con dos rótulos (con y sin sigla); siglas de servicio sin nombre | Corregido en la versión 3 según el escritor; falta segunda QA |
| Q12 | Medio | Huecos en la rejilla de las plantillas | Corregido en la versión 3 según el escritor; falta segunda QA |
| Q13 | Menor | Cifra y base no cambian a la vez al cortar; el fantasma del arrastre tapa la barra del módulo; resto sin rótulo en una escala de Acreditación; mitad vacía en el grupo Aspecto del inspector | Pendiente |

Contrato de Superficie según la QA: C2 y C3 no conformes en Territorio; C4 conforme en mapas; C1 sin medir (no se corrió `ui-quick-check` sobre el prototipo).

Mejoras que no son defectos, para versiones siguientes: guías y alineación visibles al arrastrar; acercar y restablecer el mapa; vista previa de la animación dentro del inspector; biblioteca de bloques con vista previa viva; presentación con notas y orden editable.

## Hallazgos de la segunda QA (versión 9 del prototipo)

QA independiente del 2026-11-20 sobre el estudio territorial completo a 1440 y muestreo a 1280, 1024 y 390, más el presencial a 1280. No recorrió Acreditación ni el telefónico. Veredicto: no lista. La vista previa, la galería de tipos, los estantes y los recorridos ya se sienten una herramienta seria; fallan la geometría de algunos bloques, tres cifras y el ancho de 1024. Todos van en la versión 10.

| # | Gravedad | Hallazgo | Estado |
|---|---|---|---|
| R1 | Grave | Con el filtro Sexo, la cifra "Recuerda mensajes de solidaridad" dice "Menos de 5 casos" con base de 640 casos. Hipótesis del lead, sin confirmar: una tercera opción con 1 a 4 casos activa la supresión complementaria y oculta la opción "Sí"; el texto es falso para esa opción. Es el mismo problema del pendiente P11, ahora sobre una cifra principal | Causa confirmada en la versión 10: es la supresión complementaria; el texto se corrigió. La regla sigue vigente y depende del pendiente P11 |
| R2 | Grave | Un bloque de barras recién creado corta sus filas y una pisa el texto de la base | Corregido en la versión 10 según el escritor |
| R3 | Grave | La plantilla Panorama del territorial carga con bloques de 708 px de alto para tres líneas y ocho columnas vacías | Corregido en la versión 10 según el escritor |
| R4 | Grave | A 1024x600, "Recorridos" y "Publicación" quedan tapados por otros botones de la barra | Corregido en la versión 10 según el escritor |
| R5 | Grave | "Colores por lista" a 1024: controles montados y título partido letra por letra | Corregido en la versión 10 según el escritor |
| R6 | Medio | Las combinaciones de filtros se cuentan distinto en Datos, Filtros (608, 162 y 247), en Mínimo de casos (253, 19 y 25) y en Publicación (1,392) | Corregido en la versión 10 según el escritor |
| R7 | Medio | Tras aplicar una paleta, la lista en edición sigue mostrando los colores anteriores | Corregido en la versión 10 según el escritor |
| R8 | Medio | Después de publicar, "Publicados" sigue en 0 | Corregido en la versión 10 según el escritor |
| R9 | Medio | En una presentación con dos filtros, la cifra dice 33 casos y el mapa "Total: 29 casos", sin explicación | Parcial en la versión 10 |
| R10 | Medio | Con Vista previa encendida, "Recorridos" muestra el lector y no el editor | Corregido en la versión 10 según el escritor |
| R11 | Medio | Un estante rechaza un segmento con un mensaje duplicado | Corregido en la versión 10 según el escritor |
| R12 | Menor | Una alineación sin efecto ocupa un paso de deshacer; el editor a 390 px se desmorona | Corregido en la versión 10 según el escritor |

Lo que falta frente a Tableau o Power BI, por valor para el analista, según la QA: filtrar con un clic en el gráfico por defecto (entra en la versión 10); tipografía en Formato; gráficos de líneas, áreas, dispersión y combinados; ocultar los estantes que no aplican (entra en la versión 10); renombrar una opción desde la leyenda; ordenar desde el propio gráfico; miniatura por paso en los recorridos. La QA encontró la galería de tipos mejor resuelta que la de Tableau y el editor de colores al nivel de Power BI.

Contrato de Superficie según la QA: C2 no conforme en Panorama; C4 no conforme a 1024; Recorridos sin grupos de geometría declarados (C1); mapas conformes.

## Hallazgos de la tercera QA (versión 10 del prototipo)

QA independiente del 2026-11-20 con Acreditación y telefónico en profundidad a 1440 y muestreo a 1280, 1024 y 390; territorial y presencial en una pasada de lectura. Veredicto: no lista. Geometría base sin desbordes ni errores de consola; fallan contenidos que ninguna métrica ve. No recorrió en detalle estantes, formato, alineación ni temas. Capturas en la carpeta de continuidad, `qa/qa-v10/`. El lead comprobó S2 y R9 en `F-acnur_pdm-panorama-p-dos-1440.png`, y S9 con `grep` sobre los datos del prototipo. Todos van en la versión 11.

| # | Gravedad | Hallazgo | Estado |
|---|---|---|---|
| S1 | Grave | Telefónico: dos preguntas distintas con el mismo rótulo y rayadas sin causa en una escala; rótulos repetidos en Datos (también en Acreditación) | Corregido en la versión 11 según el escritor |
| S2 | Grave | El Hallazgo dice "Con este filtro la cifra no se publica: tiene menos de 5 casos" con base de 67, y en el telefónico incluso sin filtro | Corregido en la versión 11 (visto por el lead) |
| S3 | Medio | "Oculta para proteger otra opción" se corta en el borde de la cifra clave | Corregido en la versión 11 (visto por el lead) |
| S4 | Medio | Acreditación: radar de unos 1,150 px de alto con rótulos de 40 px | Corregido en la versión 11 según el escritor |
| S5 | Medio | Mapas de calor: celdas protegidas y de base insuficiente con dos marcas sin leyenda | Corregido en la versión 11 según el escritor |
| S6 | Medio | Barras apiladas y cruces rayados sin texto de causa | Corregido en la versión 11 según el escritor |
| S7 | Medio | Títulos de pregunta truncos ("Cómo se enteró del Espacio de Protección de") y marcador crudo `${sede_ppl}` en la biblioteca | Corregido en la versión 11 según el escritor |
| S8 | Medio | Nombres de página por rango que se leen como frase rota ("Datos del estudiante a Misión y propósitos") | Corregido en la versión 11 según el escritor |
| S9 | Medio | Presencial: opciones con "(NO LEER)" en el gráfico, números de distrito sin leyenda y el nombre de carpeta del proyecto en la barra | Corregido en la versión 11 según el escritor |
| S10 | Medio | A 390 el editor no deja llegar a Datos, Recorridos ni Publicación | Corregido en la versión 11 según el escritor |
| S11 | Medio | Empezar a 390: tarjetas cortadas | Corregido en la versión 11 según el escritor |
| S12 | Medio | Colores por lista: listas con el mismo nombre que solo cambian en mayúsculas; "Todo el tablero" tapado en Alcance | Corregido en la versión 11 según el escritor |
| S13 | Medio | La Ficha técnica del lector trae un aviso para quien edita y no dice que la base es la del estudio con un filtro activo | Corregido en la versión 11 según el escritor |
| S14 | Menor | Leyenda con mayúsculas mezcladas y segmento gris separado de su barra | Corregido en la versión 11 según el escritor |
| S15 | Menor | Bloques estirados a la altura del vecino con 150 a 350 px en blanco | Parcial en la versión 11 |
| S16 | Menor | Datos unidos por comas, "27 consultas distintas", Género con 3 categorías y 2 declaradas | Corregido en la versión 11 según el escritor |
| S17 | Menor | Interruptores de agrupar que no cambian nada; filas "No calculado para este estudio" | Parcial en la versión 11 |
| S18 | Menor | La barra de pasos tapa la última fila al presentar; todos los pasos se titulan "Panorama" | Parcial en la versión 11 |
| S19 | Menor | "7 Casos / 7 casos" repetido; títulos largos cortados en la barra | Corregido en la versión 11 según el escritor |
| S20 | Menor | Bloque nuevo de 227 px de ancho; columna Casos cortada en la tabla | Pendiente |
| S21 | Menor | Descripciones de estudio cortadas sin puntos suspensivos en Empezar | Corregido en la versión 11 según el escritor |

Estado de la segunda QA según esta: R1 parcial (S2); R2, R4, R6, R7, R8 y R10 conformes; R3 conforme en el telefónico; R5 conforme a 1024; R9 parcial (el mapa ignora el filtro Sede aunque el encabezado lo muestre, y la Ficha técnica sigue en el total); R11 no hecho (los segmentos apilados no filtran al clic); R12 parcial (S10, S11).

## Hallazgos de la cuarta QA (versión 11 del prototipo)

QA independiente del 2026-11-20 sobre los cuatro estudios a 1440 y muestreo a 1710, 1366, 1280, 1024 y 390, con lo nuevo de la versión 11 en detalle. Veredicto: no lista para mostrar. Sin errores de consola ni desbordes; tipografía, filtros en tres niveles, líneas, dispersión, ordenar, alineación y temas funcionan. El nombre del cliente no aparece en ninguna de las 21 vistas recorridas. No recorrió "Explorar el tablero", el arrastre con guías, el teclado completo ni el tema oscuro a fondo. Capturas en la carpeta de continuidad, `qa/qa-v11/`. Todos van en la versión 12.

| # | Gravedad | Hallazgo | Estado |
|---|---|---|---|
| T1 | Medio | La barra de filtros fija de la Vista previa es translúcida y deja ver los bloques que pasan por debajo, en todos los anchos | Corregido en la versión 12 según el escritor |
| T2 | Medio | Títulos de bloque repetidos en una misma página en Acreditación y presencial, y tres entradas iguales en la biblioteca (S1 sigue parcial) | Corregido en la versión 12 según el escritor |
| T3 | Medio | El mapa ignora el filtro fijo de la página: cifras con 222 casos y mapa que dice "Suman 1,283 casos", sin decirlo en su pie | Corregido en la versión 12 según el escritor |
| T4 | Medio | La dispersión acepta una tercera pregunta y la ignora sin avisar | Corregido en la versión 12 según el escritor |
| T5 | Medio | Dispersión: rótulos sin halo que no se sabe de qué punto son, puntos sin nombre y causa de exclusión difícil de leer | Corregido en la versión 12 según el escritor |
| T6 | Medio | Líneas con una sola escala une con una línea las opciones de respuesta, que no son un eje continuo; el pie habla de "olas" | Corregido en la versión 12 según el escritor |
| T7 | Medio | Formato: buscar un ajuste sin resultados deja el panel en blanco; el campo queda cortado al desplazarse | Corregido en la versión 12 según el escritor |
| T8 | Medio | Acreditación: la página "Docentes" abre con un bloque de recursos e infraestructura | Corregido en la versión 12 según el escritor |
| T9 | Medio | Mapa de calor: números grises de base sin explicar y encabezado "Total" 8 px más abajo que los demás | Corregido en la versión 12 según el escritor |
| T10 | Menor | Ordenar: el inspector y el encabezado ofrecen opciones distintas; "Otros" queda en medio en el orden alfabético; sin orden de menor a mayor | Corregido en la versión 12 según el escritor |
| T11 | Menor | Formato condicional acepta umbrales solapados y una meta de 250 % | Corregido en la versión 12 según el escritor |
| T12 | Menor | Interruptores de agrupar que no cambian nada (S17 sigue) | Corregido en la versión 12 según el escritor |
| T13 | Menor | Bloques estirados con 60 a 130 px en blanco (S15 sigue parcial) | Parcial en la versión 12 |
| T14 | Menor | Tabla en bloque angosto con la columna Porcentaje cortada (S20 sigue) | Corregido en la versión 12 según el escritor |
| T15 | Menor | Los segmentos de cruce y las celdas del mapa de calor filtran con clic pero no con teclado | Corregido en la versión 12 según el escritor |
| T16 | Menor | Tipografía: Ctrl+Z no deshace con el foco en un deslizador, "Aplicar a la página" sin confirmación, estilos de selección distintos entre controles | Corregido en la versión 12 según el escritor |
| T17 | Medio | Vista previa a 1024x600: cabecera y filtros ocupan 340 de 600 px | Corregido en la versión 12 según el escritor |
| T18 | Menor | Los pies de líneas, dispersión y mapa de calor no dicen el filtro que sí aplican | Corregido en la versión 12 según el escritor |
| T19 | Menor | Controles con aspecto de formulario: posición en cuatro casillas, barra de alineación sin rótulos, pasos de recorrido sin miniatura, nombres cortados en la biblioteca de bloques, plantillas con siluetas | Parcial en la versión 12 |
| T20 | Menor | Listas de colores nombradas "X a Y", Publicación con media pantalla vacía, rótulo corto cortado en Datos, temas con nombres duplicados | Parcial en la versión 12 |

Estado de la tercera QA según esta: S2, S3, S4, S6, S7, S9 a S14, S16, S18, S19 y S21 conformes; S1 parcial (T2); S5 parcial (T9); S8 conforme en páginas (T20 en listas de colores); S15 parcial (T13); S17 no conforme (T12); S20 pendiente (T14). R9 conforme salvo el filtro fijo de página (T3); R11 conforme con clic, sin teclado (T15).

Lo que más acercaría el editor a Tableau o Power BI según la QA: resaltado cruzado entre bloques al hacer clic; dispersión y líneas con rótulos sin colisiones y detalle del puntero completo; panel de formato con posición en píxeles y validación; miniaturas reales en Empezar, Recorridos y Temas; barra de filtros del lector compacta y opaca. Dos funciones nuevas sugeridas: duplicar una página con otro filtro fijo y comparar contra el total dentro del mismo bloque.

## Hallazgos de la quinta QA (versión 15 del prototipo)

QA independiente del 2026-11-20 sobre una copia congelada de la versión 15, con Recorridos, la barra superior y el lector como prioridad; los cuatro estudios a 1440 y muestreo en los demás anchos. La quinta QA anterior (sobre la versión 12) se perdió al reiniciarse la app y no dejó reporte. Veredicto: aprobado con pendientes, todavía no listo para mostrar como respuesta cerrada. Responde a "maquetas profesionales" y a "Recorridos como presentación" (láminas 16:9 con tres estilos, énfasis, expositor, PDF); no del todo a "clics que filtran" ni a "sofisticación". Sin errores de consola ni desbordes; cero candados con uno y dos filtros; cifras coherentes entre tablero, lámina y pie. No ejercitó los gestos del lienzo de Diseño (arrastre, guías, redimensionar, Acomodar) ni las pestañas Filtros, Agrupaciones y Publicados. Capturas en la carpeta de continuidad, `qa/qa-v15/`.

| # | Gravedad | Zona | Hallazgo | Estado |
|---|---|---|---|---|
| V1 | Grave | Recorridos | Dentro de una lámina de recorrido el clic en un gráfico todavía filtra (aparece la ficha del filtro y cambia la cifra); en el lector solo resalta | Corregido en la versión 16 según el escritor |
| V2 | Grave | Lector | Con un filtro, cifras con base de 67 o 641 casos dicen "Oculta" con la causa "Protege otra opción con menos de 5 casos": es la regla vigente (P11), pero el vocabulario y el aviso son del motor | Corregido en la versión 16 según el escritor |
| V3 | Medio | Recorridos | La portada y las tarjetas de recorridos listos ponen el tablero entero reducido y desvaído, cortado en el borde | Corregido en la versión 16 según el escritor |
| V4 | Medio | Lector y Recorridos | Rótulos de distrito montados sobre los polígonos y entre sí en el mapa de una lámina | Parcial en la versión 16 |
| V5 | Medio | Recorridos | Láminas de gráfico y texto, cifra y cita con un tercio o la mitad inferior en blanco | Corregido en la versión 16 según el escritor |
| V6 | Medio | Lector | Notas técnicas a la vista en láminas y lector ("Oculta: protege a otra opción", "solo conteos") | Corregido en la versión 16 según el escritor |
| V7 | Medio | Lector | Las barras de conteo con base de 5 a 29 se siguen leyendo como proporción aunque su escala sea el mayor conteo | Corregido en la versión 16 según el escritor |
| V8 | Medio | Barra superior | El título del tablero se corta en la barra superior a 1280, 1024 y 390 | Corregido en la versión 16 según el escritor |
| V9 | Medio | Recorridos | Editor de recorridos y presentación a 390: controles cortados y lámina diminuta | Corregido en la versión 16 según el escritor |
| V10 | Medio | Recorridos | Transición entre láminas que comparten pregunta: en los primeros 100 ms se superponen títulos y barras, sin transformación | Corregido en la versión 16 según el escritor |
| V11 | Medio | Datos | Datos, Mínimo de casos: miniatura del ejemplo recortada, vacío debajo y panel de reglas como bloque largo de texto | Corregido en la versión 16 según el escritor |
| V12 | Menor | Recorridos | La galería tiene 13 maquetas; "Texto" se ve vacía en su miniatura; cifra grande, hallazgo y cita casi iguales | Parcial en la versión 16 |
| V13 | Menor | Diseño | El control de zoom y la barra flotante del bloque se montan sobre contenido | Corregido en la versión 16 según el escritor |
| V14 | Menor | Recorridos | Titular truncado en el panel de la lámina; marcador "Texto de apoyo" visible en la portada | Corregido en la versión 16 según el escritor |
| V15 | Menor | Lector | Tema oscuro del lector como tarjeta dentro de un marco claro | Corregido en la versión 16 según el escritor |
| V16 | Menor | Recorridos | Vista del expositor con la lámina vacía en el paso 0 de la construcción por partes | Corregido en la versión 16 según el escritor |
| V17 | Menor | Lector | Texto doble en el primer cuadro al filtrar, por el cruce de filas | Corregido en la versión 16 según el escritor |

## Hallazgos de la sexta QA (versión 16 del prototipo)

QA independiente del 2026-11-20 sobre una copia congelada de la versión 16, con gestos reales de ratón y teclado en Diseño, Empezar y Publicar completos, 258 láminas presentadas en los cuatro estudios y los tres estilos, y la barra superior en cinco anchos. Veredicto: aprobado con pendientes. Por zona: Diseño, Empezar, Publicar y la barra superior, listas para mostrar; Datos, lista desde 1024; Lector, aprobado con pendientes; Recorridos, no lista por W1 y W2. Ningún gesto de Diseño dejó bloques montados y todo volvió con deshacer salvo W7. Un solo error de consola (W8). Cifras coherentes entre tablero, lámina, miniatura, pie y Publicación. No corrió `ui-quick-check` ni recorrió Vistas, Imagen de la página, la impresión a PDF ni Grabar paso. Capturas en la carpeta de continuidad, `qa/qa-v16/`.

| # | Gravedad | Zona | Hallazgo | Estado |
|---|---|---|---|---|
| W1 | Grave | Recorridos | En la maqueta "Cifra grande" el signo de porcentaje sale cortado por el borde derecho, en los cuatro estudios y los tres estilos | Corregido en la versión 17 según el escritor |
| W2 | Grave | Recorridos | Anotaciones: al arrastrar la llamada queda encima del texto del corchete; y al cambiar el filtro de la lámina la llamada sigue a su fila pero su texto no cambia (dice 46 % con la barra en 44 %) | Corregido en la versión 17 según el escritor |
| W3 | Medio | Recorridos | "Mapa con hallazgo" titula "Casos por distrito" y pone al lado una cifra de otra pregunta | Corregido en la versión 17 según el escritor |
| W4 | Medio | Recorridos | Láminas con 30 a 50 % en blanco cuando el gráfico tiene pocas barras o es una tabla | Parcial en la versión 17 |
| W5 | Medio | Recorridos | Avisos de autor dentro de la lámina presentada: "Sin declarar en la Ficha del estudio" tres veces, "Sin imagen", ficha con la palabra "Logo" | Corregido en la versión 17 según el escritor |
| W6 | Medio | Recorridos | Rótulos del mapa montados dentro de la lámina (en el lector no) | Corregido en la versión 17 según el escritor |
| W7 | Medio | Diseño | Ajustar un campo arrastrando su rótulo no entra al historial: Deshacer no lo revierte | Corregido en la versión 17 según el escritor |
| W8 | Medio | Lector | Enter o Espacio sobre un área del mapa con foco da error y no hace nada | Corregido en la versión 17 según el escritor |
| W9 | Medio | Lector | Queda vocabulario del motor en la nota "Fuera del gráfico" de la dispersión y en el detalle de mapas ("base insuficiente (27 casos), 27 casos") | Corregido en la versión 17 según el escritor |
| W10 | Medio | Lector y Recorridos | Con un filtro, dos de tres cifras clave quedan en guion y la lámina que las usa queda sin cifra principal (consecuencia de la regla P11) | Corregido en la versión 17 según el escritor |
| W11 | Medio | Diseño | Soltar una variable en un estante cambia el alto del bloque sin avisar y el inspector muestra un tamaño distinto al de la barra del lienzo | Corregido en la versión 17 según el escritor |
| W12 | Medio | Datos, Empezar y Publicación | A 390 se desarman: tabla con una letra por línea, palabras partidas, marcos de equipo montados | Corregido en la versión 17 según el escritor |
| W13 | Menor | Diseño | La barra de selección múltiple se monta sobre el bloque de arriba y no lleva íconos; las medidas de separación se parten en dos líneas | Corregido en la versión 17 según el escritor |
| W14 | Menor | Datos y Publicación | Tres cajas vacías bajo la barra de filtros de muestra; vacío grande en Agrupaciones y Publicados con pocos elementos | Corregido en la versión 17 según el escritor |
| W15 | Menor | Diseño | A 1024x600 quedan unos 190 px de lienzo bajo las barras | Corregido en la versión 17 según el escritor |
| W16 | Menor | Publicación | Textos coloquiales ("Lo que viaja y lo que no"), etapa en minúscula en el mensaje de cancelación, "El enlace anterior sigue igual" en una primera publicación | Corregido en la versión 17 según el escritor |
| W17 | Menor | Diseño | Leyenda del mapa desbordada en "Casos por sede" tras armar automáticamente el telefónico | Corregido en la versión 17 según el escritor |
| W18 | Menor | Recorridos | Portada con el dato de ponderación y 40 % vacío arriba; lámina ilegible al presentar a 390; miniatura "Siguiente" ilegible en la vista del expositor | Corregido en la versión 17 según el escritor |
| W19 | Menor | Lector | El tema oscuro no cambia el marco ni las barras | Parcial en la versión 17 |
| W20 | Menor | Diseño | Tras soltar un bloque lejos el lienzo no se desplaza hasta él; las flechas no mueven una selección múltiple | Corregido en la versión 17 según el escritor |
| W21 | Menor | Recorridos | Una lámina con 15 filas y texto muy pequeño | Parcial en la versión 17 |

Estado de la quinta QA según esta: V1, V3, V7, V8, V10, V11, V14, V16 y V17 corregidos; V9 corregido en el editor; V2, V4, V5, V6, V12, V13 y V15 parciales (ver W9, W6, W4, W5, W13 y W19).

## Hallazgos de la séptima QA (versión 17 del prototipo)

QA independiente del 2026-11-20 sobre una copia congelada de la versión 17: W1 a W21 uno por uno, 276 láminas presentadas en los cuatro estudios y los tres estilos, y lo que ninguna QA había recorrido (vistas guardadas, imagen de la página y del bloque, tableta y teléfono, Grabar paso, impresión a PDF). Veredicto: aprobado con pendientes, sin hallazgos graves. Por zona: Diseño, Empezar, Publicación y barra superior, listas; Datos, lista desde 1024; Vista previa, lista con pendientes; Recorridos, casi lista, pendiente de X1, X2 y X3. Recomendación de la QA: una ronda corta sobre esos tres puntos antes de pedir el OK, o mostrarlo ya declarándolos. Sin errores de consola en recorridos de usuario; sin vocabulario del motor en la Vista previa; cifras coherentes entre tablero, imagen exportada y Publicación con un filtro. Armó recorridos desde cero y presentó paso a paso solo en el territorial; la impresión se probó con la emulación del navegador de pruebas, no con el diálogo del sistema; W11 y W20 quedaron sin verificar. Capturas en la carpeta de continuidad, `qa/qa-v17/`.

| # | Gravedad | Zona | Hallazgo | Estado |
|---|---|---|---|---|
| X1 | Medio | Recorridos | Al imprimir a PDF, la lámina de mapa del territorial y del telefónico sale con la lista de distritos montada sobre el pie | Corregido en la versión 18 según el escritor |
| X2 | Medio | Recorridos | 34 de 276 láminas presentadas (12 %) tienen más de 30 % en blanco: gráficos de pocas barras y radares pegados a la izquierda; peor en Acreditación (17 de 34) | Corregido en la versión 18 según el escritor |
| X3 | Medio | Recorridos | Una llamada recién creada cae sobre las barras de la fila de abajo y muestra "Comentario" como texto de relleno | Corregido en la versión 18 según el escritor |
| X4 | Medio | Recorridos | Con un filtro, "Cifra grande" se presenta con un guion y una frase técnica; "Tres cifras" queda con una sola | Corregido en la versión 18 según el escritor |
| X5 | Medio | Recorridos | En un recorrido en blanco, las maquetas Gráfico, Comparación y Mapa arrancan con el mismo mapa | Corregido en la versión 18 según el escritor |
| X6 | Menor | Recorridos | La miniatura de la portada en estilo oscuro parte el número de casos en dos líneas | Corregido en la versión 18 según el escritor |
| X7 | Menor | Lector | En la imagen exportada de la página, la leyenda de una escala pisa la primera fila y se conserva el resaltado del momento | Corregido en la versión 18 según el escritor |
| X8 | Menor | Lector | Vistas guardadas: el nombre se repite en el campo y debajo; sin portapapeles el aviso muestra la dirección entera | Corregido en la versión 18 según el escritor |
| X9 | Menor | Diseño | Las cifras de "Cifras clave" no comparten línea base cuando sus rótulos ocupan distinto número de líneas | Corregido en la versión 18 según el escritor |
| X10 | Menor | Diseño, Datos y Recorridos | A 390 los avisos usan tamaños de letra distintos, Recorridos deja una tarjeta vacía y "8 láminas" se parte | Corregido en la versión 18 según el escritor |
| X11 | Menor | Lector | El aviso "Lámina 1 grabada" tapa los botones Vistas e Imagen de la página | Corregido en la versión 18 según el escritor |
| X12 | Menor | Publicación | Publicados vacío ocupa menos de la mitad del ancho | Corregido en la versión 18 según el escritor |
| X13 | Menor | Recorridos | Portada de Territorio titulada "Encuesta ...: territorio"; ficha técnica de cierre con texto de unos 8 px; lámina de cifras con la mitad inferior libre | Corregido en la versión 18 según el escritor |
| X14 | Menor | Recorridos | La última lámina no tiene cierre; el primer paso de una construcción por partes es solo el título | Corregido en la versión 18 según el escritor |
| X15 | Menor | Recorridos | Abrir una presentación sobre otra ya abierta deja el reloj del expositor dando errores (no reproducible con gestos normales) | Corregido en la versión 18 según el escritor |

Estado de la sexta QA según esta: W1, W2, W3, W5, W6, W7, W8, W9, W12, W13, W15, W16 y W18 corregidos; W4, W10, W14, W19 y W21 parciales; W11 y W20 sin verificar; W17 no reproducido en pantalla.

## Decisiones tomadas en el loop (para revisión de Gonzalo)

| # | Decisión | Por qué | Dónde quedó |
|---|---|---|---|
| L1 | El umbral de 30 casos se aplica a la base del porcentaje y no a cada opción. El de 5 se aplica a la base y a las opciones con 1 a 4 casos. Una opción con 0 casos se publica como 0 | La decisión P3 fijó 5 y 30 sin decir sobre qué número. La revisión metodológica mostró que aplicarlo a cada opción quitaba porcentajes estimables (26 de 560 perdía su 4.6 %) y que suprimir los ceros arrastraba cifras reales | ADR 0151, sección 7 |
| L2 | Un cruce del tablero usa la misma base que Cruces de Analítica, con sus exclusiones | Sin eso, el mismo par de variables daba 56.3 % sobre 538 en Cruces y 54.2 % sobre 640 en el tablero | ADR 0151, sección 7 |
| L3 | El tablero nuevo no usa Plotly; los bloques se dibujan con HTML, CSS y SVG propios | Permite las transiciones entre cortes y un visor de menos de 300 kB | ADR 0151, sección 11 |
| L4 | Rejilla de 12 columnas y no lienzo libre | El tablero publicado tiene que reacomodarse en tableta y teléfono | Diseño, sección 2 |
| L5 | El código nuevo vive dentro del módulo (`features/dashboard/tablero/`, `dashboard_tablero_*.R`) | Un solo dueño de módulo y un retiro limpio del código viejo | ADR 0151, sección 8 |

## Decisiones de Gonzalo (2026-11-20, ronda de preguntas)

| # | Tema | Decisión |
|---|---|---|
| P1 | Definición de las cifras del tablero nuevo | Las de Analítica: con peso, regla de códigos especiales y base de personas en las múltiples |
| P2 | Base de datos consultable | Sale del tablero publicado; queda en el editor de la app |
| P3 | Mínimo de casos | 5 y 30: con menos de 5 la cifra no se publica; de 5 a 29 se publica el conteo y el porcentaje se reemplaza por "Base insuficiente" |
| P4 | Acceso al tablero publicado | URL no listada, como hoy |
| P5 | Destino | El que dé un enlace formal con el nombre de la organización y permita reemplazar tableros a los uno o dos meses (indicación 12). Lectura del lead: Cloudflare con el subdominio de cuenta a ese nombre, sujeto a que esté disponible; Hugging Face ya da ese prefijo en la cuenta actual y queda como respaldo |
| P6 | Estudios del prototipo | Los cuatro tipos (indicación 10), con el territorial como prioridad por los mapas |
| P7 | ADR y motor | ADR aceptado y motor construido de noche, con commits en main por archivo y sin push |
| P8 | Equipo despierto | Sí, mientras corra el loop |
| P9 | Nivel geográfico de los mapas | Hasta distrito. Nunca manzanas ni puntos |
| P10 | Pestañas actuales | Dimensiones no se cubre todavía (indicación 14). No se borra nada |
| P11 | Opciones con 1 a 4 casos (supresión complementaria), respondida el 2026-11-20 a las ~11:00 | "Estricta solo con filtro": en el total del estudio se publican las opciones grandes y la de 1 a 4 casos dice "Menos de 5 casos", aceptando que se deduce restando; con un filtro activo rige la regla anterior. Pasa por revisión metodológica antes de cambiar el ADR 0151, el motor y el prototipo |
| P12 | Preguntas que también son filtro, respondida el 2026-11-20 a las ~11:00 | "Sin complementaria en filtros": a una pregunta que es variable de filtro declarada no se le aplica la supresión complementaria, porque sus tamaños ya salen en la base de cada bloque filtrado ("Hombre 640"). La opción de 1 a 4 casos sigue oculta |
| C1 | Convivencia con el Dashboard actual durante la construcción (2026-11-20, ~17:10) | "Abre en el actual": el módulo sigue abriendo en el Dashboard de hoy, rotulado "Tablero anterior"; las secciones nuevas aparecen al lado desde la primera etapa |
| C2 | Alcance de la primera versión utilizable | "Sí, con Recorridos": tablero, mapas, publicación como carpeta y Recorridos |
| C3 | Mapa con dos filtros | "Un filtro en mapas": el mapa responde a un filtro a la vez; con dos filtros activos dice a cuál responde |
| P13 | Opciones sin cifra que se deducen por su suma (dos que suman 2, 8 o 6), respondida el 2026-11-20 a las ~15:30 | "Dejarlo así": queda como límite aceptado y escrito en el ADR 0151, sección 7. No se oculta ninguna opción más |

## Pendientes de Gonzalo

Las cinco decisiones de abajo quedaron respondidas el 2026-11-20 (tabla anterior). Quedan dos pendientes:

- La cuenta y el token del destino cuando el loop llegue a publicar afuera (D9).
- **P13, opciones ocultas que se despejan en el borde.** Respondida el 2026-11-20 (tabla de arriba): se deja como límite aceptado. Hallado por la revisión metodológica del 2026-11-20 sobre la versión 14. Con un filtro, cuando quedan dos opciones ocultas y su suma solo admite un reparto, las dos se deducen exactas: dos de menos de 5 casos que suman 2 (1 y 1) u 8 (4 y 4), o una de menos de 5 y la que se oculta para protegerla que suman 6 (1 y 5). Medido en el prototipo: 56 estados en Acreditación, 4 en el territorial, 9 en el telefónico y 7 en el presencial. Opciones: (a) aceptarlo como límite escrito en el ADR, igual que el límite ya aceptado en P11; (b) ocultar además la siguiente opción visible más chica en esos casos, lo que suma opciones ocultas con filtro. Mientras no decida rige (a) de hecho, sin escribirlo como aceptado.
- **P11, opciones con muy pocos casos.** Respondida el 2026-11-20 (tabla de arriba, P11 y P12); el texto de abajo queda como registro de cómo se planteó. La regla del mínimo oculta una opción con 1 a 4 casos y, para que no se despeje restando, oculta además la opción visible más chica. Caso medido en el estudio presencial, pregunta Sexo: una opción con cerca del 30 % de los casos, otra con cerca del 70 %, una tercera con 2 casos y una cuarta con ninguno. La regla oculta la de 2 casos y, con ella, la del 30 %: el gráfico queda con una sola barra. Agrupar en "Otros" (versión 9 del prototipo) no lo arregla: "Otros" reúne los mismos 2 casos, sigue por debajo de 5 y vuelve a arrastrar a la opción grande. En los cuatro estudios ninguna pregunta nominal junta 5 casos en "Otros". La segunda QA encontró el mismo efecto sobre cifras principales con un filtro activo (hallazgo R1). Opciones: (a) mantener la regla; (b) publicar las opciones grandes y marcar la chica como "Menos de 5 casos", aceptando que restando del total se deduce cuántos casos tiene; (c) la opción b solo en el total del estudio, y la regla estricta cuando hay un filtro activo, que es donde un grupo chico puede señalar a personas concretas. Mientras no decida rige (a). Las cifras exactas del caso están en la carpeta de continuidad del loop.

  Cuántas opciones quedan ocultas por esta regla en el prototipo, sin contar las que de verdad tienen menos de 5 casos (medido en la versión 10):

  | Estudio | En el total | Con un filtro | Con dos filtros |
  |---|---|---|---|
  | Territorial | 3 | 53 | 237 |
  | Acreditación | 34 | 219 | 337 |
  | Telefónico | 9 | 35 | 48 |
  | Presencial | 1 | 89 | 362 |

  En el territorial, con el filtro Sexo, caen dos de las cuatro cifras clave de la página principal, cada una con una base de 640 casos.

| # | Qué decide | Opciones | Mientras tanto |
|---|---|---|---|
| P1 | Con qué definición se publican las frecuencias y las medias del tablero | (a) Las de Analítica: con peso, regla de códigos especiales y base de personas en las múltiples. Las cifras del tablero pasan a coincidir con tablas e informes, y cambian respecto de lo que el tablero muestra hoy. (b) Las actuales del Dashboard, sin peso | El diseño asume (a), que es la regla de la casa (una cifra, una función). No se cambia ninguna cifra del módulo actual |
| P2 | Si la Base de datos consultable sigue dentro del tablero publicado | (a) Sale del tablero publicado y, si el cliente la pide, se entrega aparte sin identificadores. (b) Se queda, con la condición de que ninguna combinación de variables publicadas tenga menos de 5 casos | El prototipo la muestra solo en el editor, no en la vista publicada |
| P3 | Mínimo de casos para publicar una cifra filtrada | Propuesta de la revisión: con menos de 5 casos no se publica la celda; entre 5 y 29 se publica el conteo y el porcentaje se reemplaza por "base insuficiente" | El prototipo usa esos dos umbrales como valores configurables |
| P4 | Nivel de acceso de un tablero de cliente | (a) URL no listada, como hoy. (b) Contraseña o acceso restringido, que en casi todos los destinos es de pago o exige configuración aparte | El diseño deja el destino como adaptador y el paquete siempre se puede guardar como carpeta |
| P5 | Cuenta del destino de publicación (D9) | Cloudflare (candidata principal), Netlify (respaldo) o seguir en Hugging Face con un Space estático | Nada se publica afuera sin esta decisión |
