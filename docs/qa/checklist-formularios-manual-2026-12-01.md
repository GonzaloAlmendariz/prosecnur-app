# Checklist: Formularios, errores y mejoras del contraste con el manual (2026-12-01)

Tipo: Checklist de pedido con varias indicaciones
Cierre: Cerrado (Gonzalo, 2026-12-02)
Fecha: 2026-12-01
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Estado: Vigente

Origen: contraste del manual de usuario con el código (`docs/capacitacion/manual-pulso/01-formularios-estado.md`,
sin versionar). Código en `frontend/src/features/xlsformEditor/`.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| E1 | Condición del mapa desde `select_multiple` escribe `${x} = 'v'` | `canvas-graph/condicionConexion.ts` | hecho (`cc0b2220d`, `8365262a2`): arrastre real de p4 a p5 en la Encuesta de medios, a 1440x1000 y 1280x720, escribe `selected(${p4}, '2')` y `selected(${p4}, '3')`. A 1280x720 los botones del panel quedaban fuera de la ventana: corregido en `8365262a2` |
| E2 | "Editar condición" combina en vez de reemplazar | `canvas-graph/condicionConexion.ts`, `LogicCanvas.tsx` | hecho (`cc0b2220d`): reemplaza la rama del origen; test de modelo |
| E3 | "Eliminar" una rama borra la condición entera | `canvas-graph/condicionConexion.ts`, `LogicCanvas.tsx` | hecho (`cc0b2220d`): quita solo las ramas que citan al origen; test de modelo |
| E4 | Se puede arrastrar desde una sección (`${grupo} != ''`) | `canvas-graph/LogicCanvas.tsx` | hecho (`cc0b2220d`): la sección no ofrece el ancla de conexión |
| E5 | "Crear en Restricciones" lleva a una pestaña que no lista la pregunta | `pestanas/reglasModel.ts` | hecho (`a0503af50`): visto en pantalla con `p1` (texto). De paso se corrigió el bloque "Formato" que salía cuatro veces |
| E6 | "Ningún" con tilde no se reconoce como excluyente | `pestanas/armador/opcionesSolasModelo.ts` | hecho (`a0503af50`): test rojo antes, verde después |
| E7 | "Duplicar" formulario oculto | `shell/duplicarFormulario.ts`, `XlsformEditorPage.tsx` | hecho (`7624fd718`): probado en pantalla, crea "(copia)" |
| E8 | Coachmarks de primer uso rotos | `shell/Coachmarks.tsx` | hecho (`7624fd718`): retirados; su CSS sin uso se quitó en `72fae75df` (ver P8) |
| M1 | Condiciones del mapa: mayor, menor, al menos, entre, `selected()` | `canvas-graph/condicionConexion.ts` | hecho (`cc0b2220d`) |
| M2 | Ícono por tipo de experimento y botón para eliminar | `pestanas/PestanaExperimentos.tsx`, `conjoint/quitarExperimento.ts` | hecho (`2ef318691`): probado en pantalla insertando y eliminando una lista |
| M3 | Probar: aplicar randomize; selector de idioma | `shell/simulador/ordenAlAzar.ts` | hecho el orden al azar (`c69136d85`); idioma descartado (ver M9) |
| M4 | Resumen: listas más usadas | `resumen/modeloResumen.ts`, `shell/FormSummaryView.tsx` | hecho (`0ebb4efcf`): visto en pantalla |
| M5 | Apariencias: likert, quick, label, list-nolabel, thousands-sep, placement-map | `canvas/ficha/modeloFicha.ts` | hecho salvo `quick` (`4e53d6a91`): `quick` se combina con otras y la ficha elige una sola; se conserva si viene escrito |
| M6 | Armador de cálculos: división, redondeo, Y/O en un caso | `pestanas/armadorCalculo/` | hecho (`164258915`): visto en pantalla. Y y O mezclados en un caso siguen editándose a mano |
| M7 | Teléfono fijo e internacional | `pestanas/armador/armadorModelo.ts` | hecho (`a0503af50`) |
| M8 | Rótulos que empiezan con "Qué" | Filtros, Resumen, `lib/navegacion/catalogos/editorFormularios.ts` | hecho (`0ebb4efcf`) |
| M9 | Idiomas en el Constructor | | descartado: solo se usa sin idioma o `:es` (Gonzalo, 2026-12-01) |
| D1 | Campo propio de instrucción para papel en el Impreso | Impreso | descartado: basta el hint (Gonzalo, 2026-12-01) |
| M10 | Tipos que faltan en "Añadir pieza": metadatos (prioridad inicio y fin, con atajo), oculto, confirmación, hora, fecha y hora, escala, recorrido y área GPS | `outline/tiposInsertables.ts`, `state/metadatos.ts` | hecho (`845b4b94a`): visto en pantalla; los metadatos van al comienzo, la Estructura los muestra como "(automático)", Probar no los pregunta y el PDF del Impreso ya los omitía (`reporte_formulario_pdf.R`) |
| M11 | Pulldata en el armador de cálculos | `pestanas/armadorCalculo/` | hecho (`684fc9de1`): "Dato de una tabla adjunta", con lectura de columnas de un CSV elegido en el equipo; Probar no lo evalúa (aceptado por Gonzalo) |
| M12 | Título de la Estructura que pasa bajo las casillas de la derecha | `outline/estructura.css` | hecho (`bee894f6b`): hasta dos líneas, medido a 1100 y 1440 px |
| X1 | Experimento tratamiento y control con grupos libres | `conjoint/modeloTratamiento.ts`, `conjoint/DisenoTratamiento.tsx`, `api/R/reporte_formulario_experimento.R` | hecho (`aba6bdf9c`, Impreso en el commit siguiente). Diseño aprobado por Gonzalo el 2026-12-02: cada grupo ve nada, una nota o preguntas existentes; en papel, "Grupo asignado: ____" y "Filtro: aplique solo si le tocó el grupo …". Visto en pantalla: insertar, "Otro sorteo", Probar y eliminar |
| X2 | MaxDiff (best-worst) | `conjoint/modeloMaxDiff.ts`, `conjoint/DisenoMaxDiff.tsx`, `api/R/reporte_formulario_experimento.R` | hecho (`3763970e5` y `cb6e07a30`). Diseño aprobado por Gonzalo el 2026-12-02; en papel, la versión 1 con una tabla Más / Menos por pantalla. Visto en pantalla y en Probar; render del PDF leído |
| X3 | Respuesta aleatorizada | `conjoint/` | retirada (`e38d45023`): Gonzalo pidió retirarla. Quedan ocho tipos de experimento; el guion de Lista presenta la afirmación sensible en el paso 2 |
| P1 | Conservar las hojas `external_choices` y `entities` al importar, guardar y exportar | `api/R/router_xlsform_editor.R`, `src/api/multiIntegrado.ts`, `parsing/sheetUtils.ts` | hecho (`597106f5d`): test R y vitest; ida y vuelta por el backend |
| P2 | Probar formulario: `jr:choice-name` y repeticiones con `repeat_count`, `sum`, `position`, `indexed-repeat` | `shell/simulador/repeticionesPrueba.ts`, `shell/FormSimulator.tsx`, `logic/evaluate.ts` | hecho (`345b78732`): visto en pantalla con la repetición de ACNUR PDM (una instancia por servicio, etiqueta por `jr:choice-name`, `sum` = 7, pendientes por instancia). El panel Respuestas muestra solo la instancia activa; restricciones y filtros con estas funciones siguen como lógica avanzada; `pulldata` excluido |
| P3 | Hojas: flechas, Enter y Tab entre celdas; pegar un rango de Excel | `sheets/tecladoHoja.ts`, `sheets/HojaCeldas.tsx`, `state/manejadoresHojas.ts` | hecho (`e70defd66`): teclas reales en pantalla; un rango de 3 x 3 creó la fila que faltaba, avisó la celda que no cabía y se deshizo con un solo "Deshacer". Ordenar y filtrar no se piden |
| P4 | Condición propia de una sección o pregunta armada en su ficha | `canvas/ficha/ReglasFicha.tsx`, `FichaSeccion.tsx`, `FichaPregunta.tsx` | hecho (`6c37fd101`): visto en pantalla |
| P5 | Columnas extra de `choices` en Listas de opciones | `opciones/columnasExtra.ts`, `opciones/EditorLista.tsx`, `opciones/OpcionFila.tsx` | hecho (`e8f38537d`): visto en pantalla con la lista `dist` |
| P6 | Rango de valores en un paso para preguntas numéricas | `pestanas/armador/rangoModelo.ts`, `RangoEntrada.tsx` | hecho (`db5d0864c`): test de modelo y visto en pantalla |
| P7 | Mensaje de obligatoria editable en la ficha | `canvas/ficha/ReglasFicha.tsx` | hecho (`f28df7515`): escribe `required_message`; visto en pantalla |
| P8 | Quitar el CSS sin uso de los consejos de primer uso | `styles/xlsform-v2/08-…css`, `app/theme.css` | hecho (`72fae75df`) |
| R1 | Ranking escrito fila por fila (Encuesta de medios de la DCI) leído como una sola pregunta | `ordenTabla/rankingExpandido.ts` | hecho (`2f2daa4fc`, `9af5bacd9`): visto en pantalla, 85 a 26 preguntas y Filtros de 56 a 6 |
| R2 | Editar ese ranking desde su ficha | `ordenTabla/contraerRanking.ts` | hecho (`b67fe599a`): "Editar el ranking" lo pasa a la pregunta del editor; al exportar el motor escribe p2, p2_orden, p2_cab, p2_l<código> y p2_1ra en adelante, más p2_m, p2_v y p2_pie del motor actual. Probado en pantalla y con el motor R sobre el XLSForm real |
| R3 | Mapa, avisos y secciones con rankings expandidos | `canvas-graph/listaLogicaModel.ts`, `parsing/diagnostics.ts`, `shell/editorMetrics.ts` | hecho (`6f9f842f5`, `59162f3d9`, `92927e9d1`): 88 a 17 reglas, sin 47 avisos falsos, 1 sección en vez de 7 |
| H1 | Hub de instrumentos (opción A de Gonzalo) | `shell/FormSwitcher.tsx` | hecho (`036b2b391`, `598b8f665`, `c91e5590d`): visto en pantalla, "2 de 6" y alta desde el desplegable |
| O1 | Campos ocultos con tipo y campos de auditoría | `ocultos/` | hecho (`11da35244`, `8426476be`); detalle en `checklist-ocultos-y-auditoria-2026-12-02.md` |
| G1 | Mapa: títulos, zoom, clic en flecha, recuadro, espacio, barra y etiqueta | `canvas-graph/` | hecho (`a346004e9`, `525cfe929`, `451818267`, `63854f75b`, `7217c434c`): visto en pantalla |
| T1 | Hojas: quitar una columna, salvo identificadoras y `label` | `sheets/`, `state/manejadoresHojas.ts` | hecho (`a991d45ac`): visto a 1440x1000 y 1280x720. `type`, `name` y `label` sin botón; `trigger` se quitó en dos clics (17 a 16 columnas) y Deshacer la devolvió |
| T2 | Ficha: una pregunta sin opciones muestra de entrada las listas | `canvas/ficha/RespuestaFicha.tsx` | hecho (`5e6603a4c`, `9928629a8`): visto a 1440x1000 y 1280x720 con una selección única nueva; elegir "acude" la asigna. Su número decía "Pregunta 86" con 25 en la cabecera: corregido en `9928629a8` |
| T3 | Cuestionario a todo el ancho y margen de la banda | `cuestionario/cuestionario.css`, `styles/xf-editor-chrome.css` | hecho (`85e2d3c39`, `a05421ba1`, `9928629a8`): visto a 1440x1000 y 1280x720, página de 982 px junto al índice de 264. El margen no se aplicaba (clase vieja) y el Cuestionario mostraba los ocultos como preguntas y siete secciones: corregidos, ahora 24 preguntas, 1 sección y el selector a 11 px |
