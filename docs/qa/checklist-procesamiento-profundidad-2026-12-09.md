# Procesamiento y Gráficos: pasada de profundidad (2026-12-09)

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
| F1 | La cabecera de pestaña empieza en y 165 en Analítica y en y 173 en Validación: salta 8 px al cambiar de sección | marco de cada sección | Pendiente |
| F2 | Cierre de Validación: la franja de cifras intermedia baja la primera tarjeta a y 360 (Analítica, y 254); si la franja existe, va dentro de la cabecera | validacion/cierre | Pendiente |
| F3 | Gráficos: antetítulo 16/400 más grande que el título 14/800 | cabecera de Gráficos | Pendiente (medido antes de R1; verificar con la cabecera común) |
| F4 | Título de tarjeta 16/600 en Gráficos y 16/700 en el resto del módulo | graficos/ | Pendiente |
| F5 | Interruptor propio de Analítica (34 por 20) junto al del kit (30 por 17) | analitica/ | Hecho: InterruptorOpcion usa `pulso-switch--sm` del kit y analitica-v2.css ya no redefine el tamaño; visto en Analítica > Entrega |
| F6 | 26 textos cortados con puntos suspensivos (Variables, Categorías, lista de láminas) | anchos de columna | En curso: en la lista de láminas el título sigue en un renglón, porque la fila mide 52 px fijos (arrastre y réplica) y dos renglones de título más dos de pregunta no caben (probado: las filas se pisan); el texto completo está en el title de la fila. Falta Variables y Categorías |
| F7 | Etiquetas de la ficha de pregunta a 10.6 px y códigos a 10 px | components/procesamiento/FichaPregunta | Pendiente (componente del kit: coordinar con identidad) |
| F8 | Gris text-faint a 11.5 px con contraste 4.18 en la lista de láminas (posición y pregunta) | graficos/laminas | Hecho: posición y detalle en text-soft (estructuraInforme.css) |
