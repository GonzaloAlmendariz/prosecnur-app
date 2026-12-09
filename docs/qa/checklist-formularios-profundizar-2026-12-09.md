# Checklist: Formularios, mejoras de fondo (2026-12-09)

Autoridad: Pedido de Gonzalo (2026-12-09); solo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-09

Origen: recorrido de las 12 pestañas del editor a 1440x1000, 1280x720 y 1024x600 con la encuesta de hogares de la
práctica, y la decisión de Gonzalo sobre cómo se guardan las fórmulas (2026-12-09: "Ambas se aplican al escribir").

## Tanda 1

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 1 | Cálculos pedía "Guardar fórmula" y Restricciones aplicaba al salir del campo o con "Aplicar" | kit/formulaAlEscribir.ts, pestanas/EditorFormula.tsx, canvas/constructor/ValidacionPaneles.tsx | hecho: las dos se guardan al escribir (pausa de 0.7 s, al salir del campo o con Ctrl+Enter); una expresión incompleta o con un `${x}` que no existe no se guarda y dice la causa; Escape vuelve a la guardada |
| 2 | La vista previa de la Versión impresa mostraba `${nombre_m}` crudo | impreso/primeraPagina.ts | hecho: sale como línea para escribir, igual que el PDF |
| 3 | Cálculos leía "los minutos entre start y end" | reglas/motor/contexto.ts, pestanas/ProbarCalculo.tsx, ProbarRestriccion.tsx | hecho: "entre Inicio y Fin"; también en Probar con respuestas |
| 4 | Las pestañas de reglas perdían la pregunta elegida en el Constructor: con `start` elegida, su lectura salía con el código | XlsformEditorPage.tsx (alcance de las pestañas) | hecho: el alcance de las pestañas tiene todas las variables |
| 5 | Resumen: "Versión impresa sin vista previa" cortado por el botón "Abrir Versión impresa" | resumen/modeloResumen.ts | hecho: el botón dice "Abrir" |
| 6 | Vista del cuestionario: Provincia mostraba sus 196 opciones y no decía que dependen de Departamento | shell/VistaCuestionario.tsx, cuestionario/modeloCuestionario.ts | hecho: listas de más de 30 muestran 12 y "Ver las 196 opciones (184 más)"; con filtro, "Se muestran las que corresponden a la respuesta de Departamento" |
| 7 | Menú "Añadir pieza": las preguntas con opciones quedaban debajo del pliegue, detrás de los bloques listos | shell/familiasAlta.ts | hecho: Opciones, Texto y números y luego Bloques listos |
| 8 | Menú "Añadir pieza": ayudas de los campos ocultos cortadas con "..." | ocultos/modeloOcultos.ts (`resumen`) | hecho: una línea propia para el menú |
| 9 | Estructura: los datos automáticos se titulaban con su código (`start`) y repetían "Inicio (automático)" | outline/OutlineRow.tsx | hecho: "Inicio", "Automático" y el código al lado, como cualquier pregunta |
| 10 | Mapa de lógica: al abrir, las aristas que pasan por encima de la fila quedaban bajo la barra Mapa/Lista y cortadas | canvas-graph/camara.ts (`cajaConAristas`), LogicCanvas.tsx | hecho: el encuadre inicial cuenta el alto de las aristas |
| 11 | Resumen con tarjetas de cifras propias (28 px, sin sombra) distintas de Dashboard y Material (revisión transversal) | shell/FormSummaryView.tsx, styles/xf-summary | hecho: usa `CifrasEnTarjeta` del kit |
| 12 | El chip de guardado decía "Sin cambios", "Cambios sin guardar" o "Guardado hace 4 min"; el proyecto y el Dashboard dicen "Guardado" y "Sin guardar" (revisión transversal) | shell/editorMetrics.ts, EditorCommandBar.tsx | hecho: el mismo par; la hora va en el tooltip |
| 13 | Ninguna de las pestañas usa `TabHeading` (revisión transversal, derivado el 08-12) | shell/CabeceraDePestana.tsx; LogicCanvas, FormSimulator, VistaCuestionario, FormSummaryView | hecho: las cuatro pestañas de página completa llevan la cabecera del kit (antetítulo "Formularios", ícono y nombre del catálogo, cifras como detalle, controles a la derecha). Las de lista y detalle no la llevan: su columna de lista ya se titula con el nombre de la pestaña |
| 14 | Espacio de formularios: la etapa "Procesamiento" no llevaba a ningún lado y decía "Aún no disponible" | shell/formWorkflowView.ts, FormCard.tsx | hecho: "Sin publicar"; con una revisión publicada la etapa es un enlace a Carga, pestaña Bases |
| 15 | Espacio de formularios: "Sin avisos (1 nota)" en ámbar y "recién" suelto al pie | FormCard.tsx, formCardMetrics.ts | hecho: solo notas va en gris; "Editado hace un momento" |
| 16 | Selector de formularios: "1 de 6" sin decir qué cuenta | shell/FormSwitcher.tsx | hecho: "1 de 6 posibles", con el tope en el tooltip |
| 17 | Carga de Procesamiento nombra el módulo "Editor" y "Editor XLSForm"; "Corregir en Editor" no lleva al formulario | features/carga/ProcessingIntakePanel.tsx | derivado al hilo de Procesamiento (archivo suyo) |
| 18 | Campos ocultos: la ficha no decía quién escribe el valor ni llevaba al módulo que lo hace | ocultos/modeloOcultos.ts (`loEscribe`), FichaOculto.tsx | hecho: bloque "Quién lo llena" con enlace a Material de campo (token, público, unidad) |
| 19 | Estructura: un campo oculto sin etiqueta se titulaba con su código (`t`) | outline/OutlineRow.tsx (`tituloDe`) | hecho: título con el nombre del rol y "Campo oculto" al lado del código |
| 20 | Mapa de lógica: un campo oculto sin condición salía como tarjeta suelta titulada con su código | canvas-graph/buildGraph.ts (`ocultosOmitidos`) | hecho: fuera del mapa y contado ("1 campo oculto"); si condiciona, la tarjeta lleva el nombre del rol |
| 21 | Experimentos decía "sorteo" (CLAUDE.md: el término es asignación o selección aleatoria) | catálogo de pestañas, XlsformEditorPage (rótulos de filas agrupadas), NotaExperimentoFicha, DisenoVersiones | hecho: "Asignación del par N", "Asignación de la versión", "diseño, asignación aleatoria y un ejemplo" |
| 22 | Filtros de opciones: con la práctica (provincia sin filtro y una columna "departamento" ya llena en la lista) la pestaña decía "Ninguna pregunta filtra sus opciones" y obligaba a armar la cascada a mano | choiceFilters/sugerenciasCascada.ts, SugerenciasCascada.tsx, ChoiceFiltersView.tsx | hecho: "Filtros sugeridos" detecta la cascada (columna que ya asigna, o 90 % de códigos que empiezan con el de la madre) y la arma con "Filtrar Provincia"; probado en la app con la práctica: Amazonas muestra 7 de 196 |
| 23 | Filtros de opciones con cabecera propia distinta del kit | ChoiceFiltersView.tsx | hecho: CabeceraDePestana con "Nuevo filtro" como control |
| 24 | Capítulo 01, "Crear una rama": al soltar la flecha desde ¿Acepta participar? el panel abría en "tiene un valor"; un clic en "Crear conexión" dejaba una rama que se cumple también con "No" | canvas-graph/condicionConexion.ts (`operadorInicial`), ConnectionConditionPicker.tsx | hecho: desde una selección con lista abre en "es igual a" (o "incluye") con las respuestas a la vista; probado en la app con la práctica: Sí y "Crear conexión" escriben la rama |
| 25 | Panel de condición con 2 opciones: buscador y lista de alto fijo (208 px con 2 filas); el panel no cabía bajo la flecha y subía a tapar la barra del editor | ConnectionConditionPicker.tsx, condicionPanel.css | hecho: con 6 opciones o menos no hay buscador (flechas y Enter en la lista) y la lista mide sus filas; el panel abre bajo la flecha |
| 26 | Mapa: "Conexión creada" salía dos veces (píldora del mapa y aviso de la página) y, al quitar una rama de una condición compuesta, el aviso de la página decía "Conexión creada" | XlsformEditorPage.tsx (onSetRelevant), LogicCanvas.tsx | hecho: avisa solo el mapa, junto a la acción: "Conexión creada" o "Condición quitada" |
| 27 | Capítulo 01, "La opción Otro": el especifique se arma a mano (pregunta nueva, texto, código y rama en el Mapa); el interruptor `or_other` agregaba un segundo "Other" a listas que ya traen "Otro pariente" | canvas/ficha/especifiqueOtro.ts, EspecifiqueOtro.tsx, TipoExtraFicha.tsx | hecho: la ficha detecta la opción Otro sin especifique y "Agregar la pregunta para especificar" escribe debajo un texto corto con su condición (igual o incluye) y lo abre; probado en la app con parentesco de la práctica. Con una lista que ya tiene Otro no se ofrece `or_other` |
