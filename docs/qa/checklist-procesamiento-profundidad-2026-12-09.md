# Procesamiento y Gráficos: pasada de profundidad (2026-12-09)

Autoridad: Pedido de Gonzalo (2026-12-09); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: En curso
Fecha: 2026-12-09

Continúa [checklist-revision-visual-procesamiento-2026-12-08.md](checklist-revision-visual-procesamiento-2026-12-08.md). Rama `claude/project-thread-6vsnmn`.

Recorrido del capítulo 03 de la guía de uso sobre la app real (práctica de la Sesión 3, scripts de captura del generador) y arreglos de lo que aparece. Un ítem por hallazgo; se marca cuando está hecho y verificado.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| H1 | (P30 del checklist del 08-12) Una calculada guardada en otra sesión decía "Sin cuenta" en Carga > Variables y su ficha no traía la distribución | `api/R/base_variables_servicio.R` (`.base_variables_resumenes`, GET `/api/carga/base-variables` publica `resumenes`), `frontend/src/api/baseVariables.ts`, `useVariablesBase.ts` | Hecho: el resumen se deriva de la data y de la regla, así que no se guarda en el `.pulso`: se recalcula al leer. Test R de persistencia (reabrir el `.pulso` da la misma cuenta) y vitest del reductor |
| H2 | Carga > Variables: en la ficha, "Etiqueta en el informe" quedaba pegado a su valor | `carga/pestanas/variables/variables.css` (`.pulso-variables-dl dt`) | Hecho |
| H3 | Validación > Nueva regla, respuesta fuera de lista: "Sexo tiene un valor fuera de la lista permitida (10 valores)" con 3 opciones; contaba los códigos especiales 90 y 94 a 99 | `validacion/customRuleNarrative.ts` (`fuera_catalogo`) | Hecho: "no está entre sus 3 valores permitidos ni es un código especial" |
| H4 | Validación > selector de pregunta: el código y la etiqueta se leían pegados ("sexoSexo") y el punto del tipo no se veía | `validacion/reglas/campos/buscadorDePregunta.css` (la regla del kit volvía caja de texto al primer hijo del disparador) | Hecho |
| H5 | Validación > Cierre: tras cerrar, la banda seguía diciendo "casos quedarían en la base limpia" hasta cambiar de sección | `validacion/cierre/useCierre.ts` avisa `pulso:estudio-cambio`; `procesamiento/banda/BandaDeProcesamiento.tsx` lo escucha | Hecho |
| H6 | Validación > Cierre: la tarjeta se titulaba "Lista para análisis" aun con la base sin cerrar | `validacion/cierre/ListaParaAnalisis.tsx` | Hecho: "Condiciones para el análisis" |
| H7 | Validación > Cierre: con la base cerrada no había paso siguiente (Revisión sí lleva a Validación) | `validacion/cierre/ListaParaAnalisis.tsx` | Hecho: "Ir a Codificación" cuando el sello está en verde |
| H8 | Codificación > Preguntas: la nota del estado se cortaba ("6 respuestas sin ...") | `codificacion/preguntas/preguntas.css` | Hecho: dos renglones antes de cortar |
| H9 | Codificación > rangos de una numérica: no se veía cuántos casos caen en cada valor ni qué valores quedan sin rango | `codificacion/codificar/distribucionDeRangos.ts`, `DistribucionDeRangos.tsx`, `IntegerCodificador.tsx` | Hecho: gráfico "Casos por valor", una barra por valor coloreada por su rango y rayada si no cae en ninguno (hasta 120 valores) |
| H10 | Codificación > lista de preguntas: una abierta recién codificada seguía diciendo "Por definir" | `codificacion/codificar/ListaDePreguntas.tsx` | Hecho: cuenta con el avance de la sesión |
| H11 | Analítica > Categorías: las listas de una sola pregunta se titulaban con el `list_name` | `analitica/panes/ordenCategoriasModel.ts`, `categorias/PanelDeListas.tsx` | Hecho: título = etiqueta de la pregunta; el código queda chico al lado |
| H12 | Analítica > Indicadores: la definición del puntaje repetía la raíz común de cada ítem de batería | `analitica/indicadores/modeloDeIndicadores.ts` (`nombresDeBateria`) | Hecho |
| H13 | Analítica > Indicadores: "Uso" decía "2 citas en láminas" sin llevar a ellas (pedido del hilo del Dashboard) | `modeloDeIndicadores.ts` (`usosConDestino`), `FichaDeIndicador.tsx` | Hecho: enlaces a Gráficos > Láminas y al Dashboard |
| H14 | Analítica > Tablas: el grupo de numéricas se rotulaba "Del formulario" y el de las demás preguntas también | `tablas/NumericasDelArchivo.tsx`, `tablas/preguntasModelo.ts` | Hecho: "Sugeridas" y "Más variables de la base" |
| H15 | Estado del estudio: con todo Procesamiento listo no había paso al Dashboard | `procesamiento/estado/PanelQueSigue.tsx`, `EstadoDelEstudioPage.tsx`, `project/ProjectModulesContext.tsx` (`useProjectModulesOpcional`) | Hecho: "Ir al Dashboard" cuando el módulo está en el proyecto |
| H16 | Gráficos > Láminas en pantalla táctil: el asa de arrastre tapaba el texto de la miniatura de respaldo | `graficos/laminas/ordenLaminas.css` | Hecho |
| H17 | (Revisión transversal de identidad) La banda de Procesamiento dejaba vacía la ranura izquierda hasta la auditoría: no se veía sobre qué base se trabaja | `api/R/router_sistema.R` (`active_data_rows` en `/api/session/state`), `procesamiento/banda/` (`casosRecibidos`) | Hecho: "172 casos recibidos" (en la banda apretada, "172 recibidos") hasta que la cadena del cierre da la base limpia. En varias bases, el selector de la sección ya nombra la base |
| H18 | (Pedido del hilo de Formularios) Carga > plan de ingreso nombraba "Editor", "Editor de formularios" y "Editor XLSForm"; "Corregir en Editor" abría el módulo sin el formulario | `carga/ProcessingIntakePanel.tsx` | Hecho: "Formularios" en todos los enlaces y textos; "Corregir en Formularios" lleva `?form_id=` cuando la asignación conoce el formulario |
| H19 | Gráficos: en un estudio de una base, las láminas de resumen decían "Base principal, todas las de escala" y la tira mostraba ese mismo texto en las tres láminas de resumen | `graficos/laminas/modeloMaqueta.ts` (`TODAS_LAS_DE_ESCALA`, `esRotuloDeSeleccion`), `laminas/miniaturas/ContenidoMiniatura.tsx` | Hecho: "Todas las preguntas de escala" con una base; la tira lee el título de la lámina cuando el subtítulo nombra una selección y no una pregunta |
| H20 | (Revisión transversal de identidad) Analítica entraba con "Cargando la configuración de Analítica" como una línea chica arriba a la izquierda; Validación entra con el bloque centrado | `analitica/AnaliticaPage.tsx` | Hecho: las tres cargas de la sección (proyecto, preparación y configuración) usan el bloque centrado y conservan la marca de readiness en falso |

## Auditoría estética del 09-12 (hilo de revisión, `auditoria-estetica/2026-12-09/procesamiento.md`)

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| R1 | Gráficos usa la cabecera de pestaña del módulo (CabeceraDePestana): la barra del informe pasó a serlo, con la pestaña como título, "Aplicado" como estado, láminas, avisos y cobertura como cifras (avisos abre su panel, cobertura lleva a Plantillas) y el informe, su formato y Exportar como acciones. Las seis pestañas dejaron su título propio. Va a todo el ancho sobre el riel, donde estaba la barra (decisión menor: no cambia el encaje del riel). Contrato: `graficos/cabeceraUnica.contract.test.ts` | `graficos/laminas/BarraLaminas.tsx` y las seis pestañas | Hecho |
| R2 | Gráficos: quedan dos franjas (cabecera y barra de la lámina). Deshacer y rehacer bajaron a la barra de la lámina (y siguen en el menú de la cabecera). A 1024 el nombre del informe se oculta y la cobertura pasa al menú de cifras | `graficos/laminas/DeshacerEnBarra.tsx`, `VisorLamina.tsx` | Hecho |
| R3 | Hallazgos a 1024: la tercera cifra queda bajo el segmentado | `validacion/hallazgos/modeloHallazgos.ts`, `pestanas/cabeceraDeValidacion.ts` | Hecho: "casos con hallazgo" cabe entero a 1024 (captura de Hallazgos a 1024 revisada). El umbral de densidad del kit (`densidadPorAncho`, holgura de 220 px para el control) queda avisado al hilo de identidad |
| R6 | Explorar: "52.0%" sin espacio junto a "100 %" | `validacion/tabs/explorar/explorarModelo.ts` (`fmtPct`), `CruceSerie.tsx`, `CruceEnfrentados.tsx`, `cifrasDeLaDivergente.ts` | Hecho: "52.0 %" en las cifras, marcas de eje y leyendas de Explorar |
| R7 | Reglas: "leyendo" en negrita en el lugar de la cifra de "Por decidir" | `validacion/reglas/lista/modeloCatalogo.ts` (`destinoDeLaFranja`) | Hecho: mientras se lee la cola el destino dice "Hallazgos" y lleva a la pestaña, sin palabra en el lugar del número |
| R8 | Codificación, Preguntas: bloques con fondo lila o amarillo según el tipo | `codificacion/preguntas/preguntas.css` | Hecho: bloque blanco con la etiqueta de tipo coloreada; la fila elegida conserva el tinte del módulo (captura revisada) |
| R10 | Indicadores: sin indicador elegido, ficha vacía y catálogo con tres filas | `analitica/indicadores/PestanaIndicadores.tsx` | Hecho: con catálogo y sin indicador en la dirección, la pestaña abre el primero (una vez por montaje; si se cierra la ficha queda cerrada). Captura revisada |
| R13 | Punto suelto tras la cifra de cabecera | kit (`CifrasDePestana`) | Hecho por el hilo de identidad en el PR 40: el tono colorea el número |
| R16 | Azul de datos sin declarar en el manual | tokens y manual | Del hilo de identidad (hallazgo T10 del transversal) |
| R12 | Formulario sin secciones: sin cifra de 0 secciones ni panel vacío, mesa de 2 columnas | carga/pestanas/formulario/MesaDeFormulario.tsx | Hecho |
| R21 | Variables sin datos: la mesa ocupa el ancho completo y la cabecera no deja un divisor vacío | carga/pestanas/variables/ | Hecho |
| R4 | Decisión: las opciones de tratamiento van en una línea y la explicación de la elegida bajo la lista; las cuatro quedan a la vista sobre el pie | validacion/hallazgos/Decision.tsx, hallazgos.css | Hecho |
| R5 | Bases: "Agregar otra base desde" es una fila bajo la última base, sin recuadro punteado | carga/pestanas/bases/bases.css | Hecho |
| R9 | Variables de Analítica: pie con el estado en texto a la izquierda y la versión de la base como segmentado. "Datos listos" queda junto al segmentado porque es parte de la barra de fuente (decisión menor) | analitica/datos/datos.css | Hecho |
| R11 | Ponderación apagada: el vacío ocupa el cuerpo del panel y los pasos van en gris | analitica/ponderacion/ | Hecho |
| R14 | Lámina dibujándose: nota corta "Dibujando la lámina" y el lienzo con `aria-busy` | graficos/laminas/maqueta/AvisoMaqueta.tsx, MaquetaLamina.tsx | Hecho |
| R15 | Segmentado de Gráficos: el filete del pulgar se aclara al mínimo de contraste de R9-4 (3,2:1, antes 4,6:1), sin sombra (D4). No se copia el relieve con sombra de Validación porque R9-4 y D4 lo prohíben en Gráficos; unificar las tres pieles de segmentado del módulo queda para el hilo de identidad | graficos/subpestanas/radioSegmentado.css | Hecho |
| R17 | Cuatro vacíos distintos para "falta cargar" | `procesamiento/ProcessingPrereqGate.tsx` (`VacioSinInsumos`), Validación, Codificación, Analítica y Gráficos | Hecho: un solo vacío del kit centrado en el panel, con la causa y "Ir a Carga" (en Gráficos con base cargada sin preparar, "Ir a Analítica") |
| R18 | Gráficos vacío: Exportar sin rótulo y barra con "0 láminas" | `graficos/GraficosPage.tsx` | Hecho: sin datos preparados la barra del informe no se monta |
| R19 | Banda ámbar que repite el vacío | las cuatro páginas | Hecho: la causa sale una vez, en el vacío |
| R20 | "Fase 1", "1. Carga", "4. Analítica", "XLSForm", frases de presentación | textos del vacío | Hecho: "Carga", "Analítica", "formulario" y "respuestas" |

## Pasada fina de la auditoría (9.12, medidas del navegador)

| N.° | Qué | Dónde vive | Estado |
|---|---|---|---|
| F1 | La cabecera de pestaña empieza en y 165 en Analítica y en y 173 en Validación: salta 8 px al cambiar de sección | marco de cada sección | Hecho: Validación pasaba un fragmento vacío a `notices` y PageFrame dibujaba la franja de avisos (8 px de más); Bases usaba un TabHeading propio con título de 16 px y pasa a la cabecera común (CabeceraDeMesaDeCarga). Medido a 1440x900: la cabecera empieza en y 164 en Carga, Validación, Codificación y Analítica, con título 18/700. Gráficos queda en y 149 porque su cabecera es la barra del informe sobre el lienzo, a todo el ancho (R1) |
| F2 | Cierre de Validación: la franja de cifras intermedia baja la primera tarjeta a y 360 (Analítica, y 254); si la franja existe, va dentro de la cabecera | validacion/cierre | Descartado con motivo: esa franja es el recorrido de los casos (Recibidos, Quedan fuera, Cuentan) con su barra, no una repetición de cifras; la cabecera ya lleva hallazgos, valores cambiados y fecha de auditoría, y meter cinco cifras más la saturaría. Visto a 1440x900 |
| F3 | Gráficos: antetítulo 16/400 más grande que el título 14/800 | cabecera de Gráficos | Hecho con R1: Gráficos usa CabeceraDePestana, título 18/700 y antetítulo del kit, igual que las otras secciones (medido a 1440x900) |
| F4 | Título de tarjeta 16/600 en Gráficos y 16/700 en el resto del módulo | graficos/ | Derivado al hilo de tipografía (mejoras-finas.md): medido a 1440, título de tarjeta 16/800 en Carga y Gráficos y 16/700 en Validación y Analítica; "Bases del estudio" 14/800; grupos de Plantillas 11.5/600. Son clases del kit (.pulso-panel-title, .pulso-cabecera-panel__titulo) |
| F5 | Interruptor propio de Analítica (34 por 20) junto al del kit (30 por 17) | analitica/ | Hecho: InterruptorOpcion usa `pulso-switch--sm` del kit y analitica-v2.css ya no redefine el tamaño; visto en Analítica > Entrega |
| F6 | 26 textos cortados con puntos suspensivos (Variables, Categorías, lista de láminas) | anchos de columna | Hecho: en la lista de láminas el título sigue en un renglón, porque la fila mide 52 px fijos (arrastre y réplica) y dos renglones de título más dos de pregunta no caben (probado: las filas se pisan); el texto completo está en el title de la fila. La Estructura crece con la ventana (clamp 280 a 340 px): a 1440 el título pasa de 139 a 161 px. Variables (Carga y Analítica) y Categorías medidas a 1440: 0 textos cortados |
| F7 | Etiquetas de la ficha de pregunta a 10.6 px y códigos a 10 px | components/procesamiento/FichaPregunta | Derivado al hilo de tipografía (pasada de roles A9 de mejoras-finas.md): es un componente del kit, fuera del PR 41 |
| F9 | Silueta de carga de Bases con la cabecera vieja (verificador, 9.12): al hidratar la cabecera cambiaba de forma y bajaba 13 px | carga/CargaHidratando.tsx, carga-hidratacion.css | Hecho: la silueta usa CabeceraDePestana y su cuerpo no lleva el aire de arriba en Bases. Medido al recargar: silueta en y 177 antes del arreglo y la real en y 164; el aire de 12 px más el borde era la diferencia. bases.css pierde las reglas .pulso-bases-cabecera*, que ya nadie usaba |
| F10 | Frecuencias y Cruces con cabecera propia: título 16 px y tesela de 36, contra 18/700 y 40 en las demás pestañas; Codificación > Aplicar terminaba 15 px antes por el canal de scroll reservado | analitica/tablas/tablas.css, codificacion/aplicar/aplicar.css | Hecho: tablas.css copia la tesela, el antetítulo y el título de la cabecera común (medido a 1440: título 18/700 en y 195, la común en y 196); Aplicar deja `scrollbar-gutter: auto` y su cabecera termina en x 1392 como las otras 17 pestañas medidas |
| F8 | Gris text-faint a 11.5 px con contraste 4.18 en la lista de láminas (posición y pregunta) | graficos/laminas | Hecho: posición y detalle en text-soft (estructuraInforme.css) |

## Funciones nuevas de la tanda nocturna (9.12)

| N.° | Qué | Dónde vive | Estado |
|---|---|---|---|
| N1 | El paso siguiente entre secciones: Cierre llevaba a Codificación y Revisión a Validación, pero Codificación y Analítica no decían a dónde seguir | codificacion/AdaptarPane.tsx, analitica/entrega/PestanaEntrega.tsx | Hecho: con la codificación aplicada y al día, la cabecera de Aplicar suma "Ir a Analítica" (primario; "Volver a aplicar" ya es secundario). Entrega, última pestaña de Analítica, lleva "Ir a Gráficos" con borde (el primario es Generar). Prueba en AdaptarPane.estados.test.tsx; Entrega vista a 1440x900 |
| N2 | Un valor que no está en la lista de respuestas (el "4" en Sexo de la práctica) salía en la vista previa de Frecuencias como una opción más, sin aviso | api/R/analitica_frecuencias_preview.R, analitica/tablas/GrupoDeFrecuencia.tsx | Hecho: cada fila lleva `fuera_de_lista` (rótulo que no es ninguna opción de la lista, sin contar códigos especiales ni numéricas) y la vista previa le pone el chip "Fuera de la lista" con la causa en el title. Prueba de R con el "7" del proyecto sintético y prueba de render. Comprobado en la nube: con el checkpoint de la práctica antes de Validación sale 1 fila marcada (sexo, 4); tras Validación, ninguna; en acnur_acg y en la referencia de auditoría, ninguna |

## Auditoría con cuatro bases y 67 láminas (pasada 2, acrconta_mazo) y paneles de mejoras-finas.md

| N.° | Qué | Dónde vive | Estado |
|---|---|---|---|
| R22 | "El plan de gráficos cambió al abrirlo": caja flotante de siete líneas con comillas angulares que tapa contenido | graficos/avisosPlan.ts, GraficosLibrariesHost.tsx | Hecho: el toast ya se cerraba solo a los 10 s; ahora no copia el primer aviso, dice cuántos son y lleva la acción "Ver en Avisos", que abre Láminas con el panel. Prueba en avisosPlan.test.ts |
| R23 | Etiqueta en columna angosta partida en 10 a 13 líneas (Variables, Comparativos, Libro de códigos) | analitica/datos, libro, comparativos | Hecho: columnas de etiqueta y pregunta más anchas, texto cortado a 3 líneas con el texto entero en el title. Visto en acrconta_mazo (estudiantes) |
| R24 | Barra del informe con doce elementos; píldora de formato que deja leer "F"; "Cobertura" cambia de texto | `components/procesamiento/CabeceraDePestana.tsx` (`tiraDesborda`), graficos/laminas/barraLaminas.css | Hecho: a 1280-1440 la cifra de cobertura se montaba sobre el título del informe. Si la tira de cifras no cabe, la densidad baja un paso y la de menor rango pasa al menú; el título cede a 150 px bajo 1480 de barra; un divisor separa identidad (título, alcance, formato) de acciones. Deshacer y rehacer ya estaban en la barra de la lámina (R2) y la cobertura ya tenía rótulo fijo. Visto a 1710, 1440, 1366, 1280 y 1024. Tras el verificador: la densidad solo se reinicia con un cambio de ancho (sin vaivén: 0 mutaciones en 2 s a 1440, 1366 y 1280) y la tira se vuelve a mirar con cada ancho nuevo. El título conserva su texto (decisión G11: no se cambian mayúsculas del estudio) |
| R25 | Índice de capítulos de Informe corta a 15 caracteres; filtros y datos con el mismo estilo | graficos/vistaGeneral/EstructuraLateral.tsx, vistaGeneral.css | Hecho: columna de 188 a 248 px según la ventana y nombre en dos líneas con el completo en el title. "13 capítulos" ya iba como texto junto a los filtros (no es píldora) |
| R26 | "Comparable" repetido cuatro veces por fila | analitica/comparativos/TablaDelComparativo.tsx | Hecho: la celda comparable muestra solo el ícono (el texto queda para lector de pantalla); las no comparables siguen diciendo la causa |
| R26b | (Hallado al revisar R23) Los interruptores de Variables excluidas, Ponderación y Comparativos crecieron a 44 px tras F5 | analitica/ (`pulso-switch--sm`) | Hecho: todos los `analitica-interruptor` usan el tamaño chico del kit |
| R26c | (Hallado al revisar R23) La banda decía "52 casos recibidos" (docentes) con estudiantes (172) como base activa | `api/R/sesion_filas_base_activa.R`, `router_sistema.R` | Hecho: `active_data_rows` cuenta la base activa, primero con la base leída en memoria (`rp_data_sources`) para que un `n_filas` viejo no mande; test-sesion-filas-base-activa.R |
| R27 | "Reemplazar las 67 láminas" es un botón neutro | graficos/plantillas/ConfirmarReemplazo.tsx | Hecho: contorno de peligro del kit y diálogo de confirmación ("Las 67 láminas del informe actual se borran…"); la principal sigue siendo "Crear informe aparte". Prueba en PestanaPlantillas.adelanto.test.tsx |
| R28 | Dos selectores distintos en Reglas | graficos/estiloInforme/SeccionCasos.tsx | Hecho: "Casos junto al porcentaje" usa el RadioSegmentado de Redondeo; se borraron las píldoras propias |
| R29 | Dos vacíos en Cruces sin variables | analitica/cruces/crucesModelo.ts, tablas/ListaDePreguntas.tsx | Hecho: un solo vacío en el centro con la cuenta ("Hay 85 variables disponibles para cruzar") y el selector; la lista deja una línea sin recuadro |
| B1 | Cierre único del kit en agregar-base, atajos, paletas, nuevo-filtro, patron, excluidas, biblioteca-graficadores | paneles de Procesamiento | Bloqueado: el cierre único y el foco son del kit que trae el PR 44 (hilo de tipografía), abierto sin mergear al 09-12 06:25 UTC (`gh api pulls/44`: state open). Ese hilo aplica su lista de roles a estas hojas cuando el PR 44 entre a main |
| B3, B4 | Una cabecera y un pie de diálogo | paneles de Procesamiento | Bloqueado por el mismo motivo que B1: la cabecera y el pie del Dialog del kit están en el PR 44 |
| B5 | Tres anchos de panel lateral | paneles de Procesamiento | Bloqueado: los tamaños sm/md/lg del Sideover están en el PR 44; al entrar a main se asignan avisos, diferencias, caso, excluidas y emparejamiento |
| B9 | "Lógica SurveyMonkey" pegado arriba y a todo el alto | xlsformEditor/shell/SurveyMonkeyLogicPopup.tsx | Derivado: el panel `logica-surveymonkey` es del editor de formularios (panelesEditor.ts), no de Carga. Avisado al hilo de Formularios (PR 43) el 09-12 |

B6, B7, B8, B10 y B11 en Procesamiento los hizo el hilo de tipografía (PR 44).

Pasada 3 de la auditoría (09-12 06:51 UTC, sobre main con los PR 38 a 44) reabrió cuatro paneles de Procesamiento:

| N.° | Qué se ve | Dónde vive | Estado |
|---|---|---|---|
| B10 | "Diferencias de esta lámina" conserva una caja de borde azul | graficos/laminas/diferencias/diferencias.css | Hecho: era el anillo de foco del contenedor, que recibe el foco al abrirse; el contenedor ya no lo dibuja y sus controles conservan el suyo |
| B7 | "Actualizar la fuente" abierto sin base es un panel de alto completo con un solo aviso | carga/actualizar/ActualizarFuente.tsx, ActualizarFuenteContenido.tsx | Hecho: ofrece las bases que reciben una versión nueva y el panel mide su contenido; elegir una pone `foco=<base>`. Visto en acrconta_mazo |
| B3 | Recuadro de ícono en "Armar el resumen ejecutivo" (y en "Nuevo indicador"); antetítulo en "Tipo de gráfico" y "Tipo de regla" | mazoResumen/MazoResumen.tsx, indicadores/GaleriaDeIndicadores.tsx | Hecho en los recuadros. El antetítulo se queda (decisión menor): nombra el objeto que se edita ("Lámina 17", "Regla propia de estudiantes"), y en el selector tiene versión corta probada en DialogoSelector.antetitulo.test.tsx |
| B4 | "Nuevo indicador" sin pie | indicadores/GaleriaDeIndicadores.tsx | Hecho: pie común con "Esc cierra" y Cancelar; elegir una tarjeta sigue siendo la acción |

Pasada 4 de la auditoría (09-12 07:28 UTC):

| N.° | Qué se ve | Dónde vive | Estado |
|---|---|---|---|
| R30 | Cabecera de Gráficos: el nombre del estudio se cortaba con unos 250 px libres entre "Aplicado" y las cifras (efecto del tope de 150 px de R24) | `CabeceraDePestana` (ranura `centro`), BarraLaminas.tsx, barraLaminas.css | Hecho: el informe (nombre, alcance y formato) va en el hueco de la rejilla entre el título y las cifras; solo el nombre cede, con el completo en el title. Sin el tope de 150 px. En acrconta_mazo las tres cifras se ven hasta 1280 (antes caía la cobertura a 1366). Visto a 1710, 1440, 1366, 1280 y 1024 |
| R31 | Interruptores chicos de Analítica con zona de clic menor de 24 px | analitica/analitica-v2.css | Hecho: el interruptor se ve chico (`pulso-switch--sm`, decisión de F5) y su zona de clic mide 25 por 40 px con un `::after` |
| R32 | Títulos de panel de Procesamiento en 16 px y negrita, distintos del kit (14 px) | components/procesamiento/mesa-procesamiento.css, analitica/tablas/tablas.css | Hecho: se quitó el tamaño propio; barrido de 16 pestañas, todos los títulos miden 14 px |
| R22b | El aviso de colores de Gráficos reaparece al cambiar de pestaña (pasada 5 de la auditoría) | graficos/avisosPlan.ts, avisosPlanToast.test.tsx | Hecho: el cierre del toast se aplaza un turno y un remontaje inmediato recoge el mismo toast. La primera versión (WeakSet) lo ocultaba en StrictMode y al volver a Gráficos; el verificador lo vio y quedó cubierto por 3 tests que fallan con ella |
| B7b | "Actualizar la fuente" en un estudio de una base: decía "El enlace no nombra una base", a toda altura y con un pie vacío (pasada 5) | carga/actualizar/ActualizarFuente.tsx, ActualizarFuenteContenido.tsx, actualizarFuenteModel.ts, actualizarFuente.css | Hecho: con una sola base el panel la toma (`filaDelEnlace`, 3 tests), mide lo que trae y ofrece "Ir a Cambiar la fuente", que cierra el panel con el detalle de la base abierto; un enlace que nombra una base inexistente no cae en la única. Visto en la práctica de la Sesión 3. En la barra de Gráficos, los dos grupos dejan de llamarse igual ("Nombre y formato del informe" y "Acciones del informe") |

### Ejercicios de la Sesión 3 recorridos como participante (09-12)

| Ítem | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| E1 | "Ir a Gráficos" (Entrega) e "Ir a Analítica" (Aplicar) mostraban dos flechas: el botón `nav` ya dibuja la suya | analitica/entrega/PestanaEntrega.tsx, codificacion/AdaptarPane.tsx | Hecho; contrato `components/navSinFlechaDoble.contract.test.ts` (transversal en gate-front) |
| E2 | Ejercicio 12 decía "Entrega muestra los cuatro como generados"; la app marca 3 de 7 porque la base final no lleva estado (ADR 0144, E2) | generador de la Sesión 3 (contenido.py) y capítulo 03 | Hecho en el texto; la app no cambia |
| E3 | Los otros 15 "Para comprobarlo" coinciden con la práctica resuelta (capturas S_ de la recaptura del 09-12) | generador | Comprobado |


### Gráficos en render: el recetario completo en PPTX y Word (09-12)

Recetario sintético (`api/inst/recetario_catalogo`), 142 láminas en PPTX y 68 páginas en Word, renderizadas en proceso con el mismo worker del export y leídas en PDF.

| Ítem | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| G1 | Las 3 láminas de indicadores salían "Sin datos" ("Indicador retirado") en un proyecto con Dimensiones que nunca abrió su ficha de indicadores: la migración del ADR 0153 solo corría al abrir esa ficha | graficos_cifra_indicador.R (`.graficos_migrar_indicadores_pendientes`), router_graficos.R, graficos_consolidado.R | Hecho: si el informe cita un indicador, la migración corre antes de leer la data. Un informe sin indicadores no migra. 2 tests (el primero falla sin el arreglo) |
| G2 | Histograma de años: "Mediana: 2,021" | graficos_espec_numericos.R (`.cifra_mediana`) | Hecho: separador de miles desde cinco cifras; test |
| G3 | Resumen de grupos del histograma con "·" ("Hombre 46% · Mujer 51%") | graficador_barras_numericas.R, graficos_metadata.R | Hecho: separador por defecto ", " |
| G4 | Con título de dos líneas y subtítulo, la cabecera del gráfico pisaba el subtítulo: "En desacuerdo"/"De acuerdo" de las divergentes, el título del eje de los cuadrantes y la leyenda de la dispersión (láminas 48, 49, 56 y 81) | lamina_titulo_alto.R (`.lam_cabecera_desplazo`), lamina_compositor.R, estandar_tokens.R | Hecho: la zona baja lo que falta para 0.35 in libres. La escala y la multilista no lo toman (les partía 6 láminas en dos). Detector de choques sobre el mazo: 0 láminas. Test |
| G5 | Cuadrantes entre dos públicos: los dos ejes decían "De acuerdo + Totalmente de acuerdo" sin decir qué público era cada uno; el panel del cuadrante destacado sin temas mostraba cabeceras sin filas | graficos_matriz_cuadrantes.R | Hecho: sin nombre de medida, cada eje lleva su público ("Estudiantes: ..."); el panel vacío dice "Ningún tema cae en este cuadrante." Test |
| G6 | Word: el histograma por grupos dibujaba dentro de la imagen el título de la lámina, más ancho que la página | reporte_plan_ppt.R (render de barras numéricas) | Hecho: en el Word no lleva título propio (lo da "Gráfico N°") |
| G7 | Word: la tabla de indicadores encimaba las cabeceras ("Quinto cicloSexto ciclo") | graficos_tabla_indicadores.R | Hecho: la cabecera se parte al ancho de su columna; visto en PNG |
| G8 | Escala por público con muchas filas: la última barra roza la leyenda (láminas 53, 72 y 77) | lamina_escala_leyenda_bajar.R, lamina_escala.R, lamina_compositor.R, reporte_plan_slides.R, graficos_metadata.R | Hecho. Gonzalo (09-12, con las cuatro opciones dibujadas sobre la misma lámina) mantiene el diseño de hoy por el grosor común de las barras; el analista baja la leyenda; Gonzalo aprobó la imagen con la leyenda bajada (13:41 UTC). Nuevo ajuste del gráfico "Bajar la leyenda (pulgadas)" (`leyenda_bajar_in`, hasta 0.4) que no pasa la línea de "Base:": con 0.25 la leyenda va de 6.56 a 6.71 in y deja libre la barra (6.64 in). Quitar el subtítulo se probó y casi no da alto (0.04 in): no se añadió. Tests |
| G9 | Histograma por grupos: sin leyenda (nada decía qué color era cada grupo), rótulos "24(42%)" sin espacio y líneas pegadas. El "se pisan" de la primera lectura era del PNG chico: a 110 ppp no se tocan | graficador_barras_numericas.R, graficos_histograma_grupos.R | Hecho: leyenda abajo, "H 24 (42%)", interlineado 0.95. Visto en render de la lámina de meses hasta el primer empleo |
| G11 | `cowplot::get_legend()` (1.1.3 con ggplot2 4) devuelve la caja vacía de la derecha: el histograma, las apiladas, el boxplot, la torta, el radar y media y rango podían quedar sin leyenda abajo | los seis graficadores | Hecho: todos piden la leyenda por `.pulso_leyenda_grob()` (ya existía para las agrupadas). Contrato test-leyenda-grob-graficadores.R |
| G10 | Láminas de plantilla de cliente con gráfico en imagen (rvg) se ven estiradas en la nube | stub de rvg del contenedor | No es defecto: en la nube rvg es un stub que dibuja PNG de 1600x1000; CI y la máquina de Gonzalo usan rvg real |

## Evaluación funcional de Procesamiento (09-12, pedido de Gonzalo 11:11)

| Ítem | Función | Hallazgo | Dónde vive | Estado |
|---|---|---|---|---|
| EF1 | Analítica > Cruces | En la primera visita de un estudio de cuatro bases decía "El formulario no trae preguntas" mientras la API devolvía 85 variables: el aviso no esperaba a que la lista se leyera | CrucesPane.tsx, VistaPreviaDeCruces.tsx, crucesModelo.ts | Hecho: mientras no se lee la lista dice "Las preguntas aparecen al elegir una variable de cruce."; tests de crucesModelo |
| EF2 | Analítica > Ficha técnica | 19 campos vacíos aunque el proyecto ya sabe el nombre del estudio, los casos de la base y si hay ponderación | ficha_tecnica_sugerencias_estudio.R, router_analitica.R | Hecho: sugiere estudio, tamaño de la muestra y ponderación sin pisar lo declarado; 3 tests |
| EF3 | Analítica > Base panel | En acrconta_mazo quedó en "Buscando identificador y mediciones" | router_analitica.R | No es defecto: `/api/analitica/panel/info` responde en 0.7 s con 4 bases y clave `respondent_id`; la espera era Plumber ocupado con otro trabajo (un solo hilo) |
| EF4 | Carga > Variables, "Nuevo indicador" | ¿Duplica el editor de Analítica? | MesaDeVariables.tsx | Final: es un enlace a la galería de indicadores de Analítica, no un segundo editor |


## Comparativos absorbe Tablas multibase y Base panel (D6, ADR 0142)

| # | Dónde | Qué | Archivos | Estado |
|---|---|---|---|---|
| D6.1 | Analítica > Comparativos | Las pestañas Tablas multibase y Base panel pasan a ser vistas de Comparativos (Serie, Tablas multibase, Base panel) con `?panel=tablas-multibase` y `?panel=base-panel`; `pestana=multibase` y `pestana=panel` se leen como alias y redirigen | procesamiento.ts, pestanaAnalitica.ts, PestanaComparativos.tsx, vistasDeComparativos.ts, ComparativosPane.tsx | Hecho: la barra de Analítica baja de 10 a 8 pestañas; captura con acrconta_mazo (Serie y Base panel, cabecera alineada) |
| D6.2 | Motor | La base panel como base derivada que leen Frecuencias, Cruces e Indicadores | analitica_base_derivada.R, router_analitica_base_derivada.R (`/api/analitica/base-derivada`), `.load_rp_data`/`.load_rp_sources`, InterruptorBasePanel.tsx | Hecho: interruptor "Analizar la base panel" en Comparativos > Base panel; la elección vive en la sesión y viaja en el .pulso; la base panel se memoiza por firma (15 s la primera vez, 0.2 s después); las secciones del analista se mapean a las columnas de cada medición. Comprobado en acrconta_mazo: Frecuencias lista 294 preguntas del panel y "Respondieron 172 de 417"; Excel generado. Pendiente: quitar del panel su libro, frecuencias y cruces propios (se dejan hasta que Gonzalo lo vea en uso) |
| D6.3 | Gráficos > Láminas > Armar el resumen ejecutivo | "Elegir todas" metía "Aperturas por grupo" sin la pregunta que divide: la lámina entraba con error y bloqueaba exportar (hallazgo del flujo entre módulos) | modeloMazo.ts (`idsParaElegirTodas`), MazoResumen.tsx, SeleccionMazo.tsx | Hecho: "Elegir todas" marca solo las que se dibujan solas (10 de 11 en acrconta_mazo); la que pide un dato se marca a mano. Comprobado en la app: 9 errores antes de insertar y 9 después (antes, 10). Los 9 son previos del proyecto de referencia |
| X1 | Gráficos > Láminas, contenido extremo | Un título de unas 600 letras salía en 10 u 11 líneas a 24 pt y el gráfico quedaba diminuto debajo | lamina_titulo_largo.R (`.lam_titulo_pt`), lamina_compositor.R, lamina_titulo_alto.R, lamina_marco_respaldo.R, lamina_barras_ancho.R | Hecho: hasta 4 líneas el título va a 24 pt; más allá baja de punto en punto hasta 4 líneas o 16 pt, sin recortar texto. El subtítulo y el gráfico se colocan con el cuerpo achicado (antes quedaba un hueco bajo el título). Render PPTX visto (3 láminas): 6 líneas a 16 pt sin hueco. Test test-graficos-contenido-extremo.R |
| X2 | Gráficos > Láminas, leyenda de 40 respuestas | La leyenda salía de la lámina por los dos lados sin aviso | leyenda_plan.R (`sin_caber`) | Hecho con aviso: "La leyenda de N respuestas no cabe en el ancho ni en 2 filas: conviene agrupar respuestas o acortar sus rótulos". No se parte la leyenda en más filas: con 40 rótulos de 100 letras no hay composición legible, la salida correcta es agrupar |
| X3 | Informe Word, figura más alta que la página | La figura se cortaba: se perdían las últimas respuestas, la leyenda y la base, y el título quedaba solo en la página anterior | reporte_word_figura_alta.R, reporte_word_figura.R (`.word_figura`) | Hecho: la figura se inserta reducida en proporción para caber con su título y su base; bajo 70 % avisa que la letra queda chica. Render Word visto (6 páginas): cada figura en la página de su título, entera |
| X4 | Barras agrupadas, columna de casos | Con la barra extra activa y sin título de columna salía un "500" suelto a la derecha | graficador_barras_agrupadas.R | Hecho: sin título ni prefijo, cada valor se rotula "n = 500". Test de barra extra verde |
| I1 | Procesamiento, cabecera de pestaña (pedido de identidad) | La cabecera llevaba ícono de 40 a radio 12 y tarjeta de radio 16; el kit usa ícono de 36 a radio 10 y tarjeta de radio 14 | mesa-procesamiento.css | Hecho: tokens `--pulso-radius` y `--pulso-radius-card`. Visto en Analítica a 1440 |
| I2 | Procesamiento, borde derecho del contenido (identidad, A4) | El contenido terminaba en 1392 a 1440 de ancho (marco en 1422, regla en 1398) y cambiaba según la barra de desplazamiento del sistema | mesa-procesamiento.css (barra propia de 9 px en `.pulso-main--processing .pulso-adaptive-main`) | Hecho: Carga, Validación, Codificación y Analítica terminan en 1398, medido. Gráficos ya va de marco a marco (18 a 1422) con su cabecera única |

## Cierre del frente (9-12, pedido de cerrar con la cuota al 74 %)

| # | Qué | Estado |
|---|---|---|
| C1 | Funciones nuevas recomendables de Procesamiento y Gráficos | Bloqueado: no se abrió la tanda; Gonzalo pidió cerrar lo que está en curso (13:59 UTC) |
| C2 | Tipografía T26 y pesos (lista del hilo de tipografía, 60 líneas) | Bloqueado: depende del PR de tipografía; las hojas se tocan tras el merge del PR 41 para no chocar |
| C3 | R34 (comillas angulares en "Avisos del informe") y R35 (rótulo de cuatro líneas en "Multiapilada divergente") | Bloqueado por el cierre: no se abrió la tanda |
| C4 | Zonas de clic menores a 24 px (asas de lámina, enlaces de conteo, interruptores) y adopción de AsaDeArrastre | Bloqueado: AsaDeArrastre vive en el PR 51, sin merge a main |
| C5 | Quitar del panel su libro, frecuencias y cruces propios (D6.2) | Bloqueado: se deja hasta que Gonzalo vea la base derivada en uso |

