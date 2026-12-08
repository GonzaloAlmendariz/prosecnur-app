# Checklist: editor de formularios, versión final (2026-12-08)

Autoridad: Pedido de Gonzalo (2026-12-08); solo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-08

Origen: los 28 hallazgos de la guía de ejemplos (0.11.3), el pedido de Likert de Gonzalo y el recorrido visual de
cada pestaña a 1440x1000 y 1024x600 (40 hallazgos). Los hallazgos del Impreso (12 a 14 y 19 a 23 de la guía, y la
escala Likert en fila en el PDF) se trabajan en el PR 25.

## Hallazgos de la guía de ejemplos

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 1 | Bloque "como máximo N vueltas cumplen que" no ofrece la pregunta de la repetición | pestanas/piezas | hecho |
| 2 | `count(../../miembros[parentesco = '1']) <= 1` escrita a mano queda "Sin traducir" | reglas/motor/rutas.ts, repeticionFiltrada.ts | hecho |
| 3 | Filtro "Por opción": todas en "Siempre" y columnas filter_* | choiceFilters/candidatasFiltro.ts, CondicionesPorOpcion.tsx | hecho: escribe `name = 'x' or (...)` sin columnas nuevas |
| 4 | "Probar valores" deja vacías las otras preguntas | pestanas/probarVueltas.ts, CamposPrueba.tsx | hecho |
| 5 | Bloques de repetición en Cálculos quedan "Sin traducir" | reglas/motor | hecho |
| 6 | Probar con respuestas pone 3 en start/end y llama repetición a max() | pestanas/probarVueltas.ts | hecho |
| 7 | Filtro "Por inicio del código" sin vista previa | shell/simulador/opcionesFiltradas.ts | hecho: starts-with se evalúa |
| 8 | "+ Agregar condición" propone start | logic/defaultCondition.ts | hecho: salta metadatos, notas y lo ya usado |
| 9 | Condición de una nota lleva al Mapa de lógica | canvas/ficha/FichaNota.tsx | hecho: se edita en la ficha |
| 10 | "Pregunta de la que depende" lista preguntas de otra lista | choiceFilters/candidatasFiltro.ts | hecho |
| 11 | "Comparación numérica": columna inventada y cálculos de texto | choiceFilters | hecho |
| 12 a 14, 19 a 23 | Impreso | PR 25 | en otro frente (PR 25) |
| 15 | Ranking en Probar sin orden | ordenTabla/TablaLugares.tsx | hecho: la tabla de lugares se responde |
| 16 | Armador de condiciones escribe códigos sin comillas | logic/conditionAdapter.ts | hecho |
| 17 | "mayor o igual" frente a "es al menos" | lámina 70 de la Sesión 1 | la app es coherente en todas sus superficies; se corrige la lámina (hilo de la Sesión 1) |
| 18 | `${nombre_m}` crudo en desplegables de bloques | pestanas/variablesLegibles.ts | hecho: [Texto de la pregunta] |
| 24 | Escala en Probar corta "Ni satisfecho ni insatisfecho" | styles/xf-simulator.css | hecho |
| 25 | 0 gris en números vacíos de Probar | shell/FormSimulator.tsx | hecho: "Escribe un número" |
| 26 | Notas sin "Probar esta pregunta" | canvas/ficha/CabeceraFicha.tsx | hecho |
| 27 | Equivalencias de a una | pestanas/piezas/ui/equivalencias.ts | hecho |
| 28 | "Nuevo cálculo" crea calculo_N al final | PestanaCalculos.tsx, XlsformEditorPage.tsx | hecho: se crea después del cálculo elegido |

## Pedido de Likert (Gonzalo, 2026-12-08)

| Ítem | Dónde vive | Estado |
|---|---|---|
| "Escala Likert" en el menú "+" con la escala de acuerdo del banco | state/accionesConstructor.ts, outline/tiposInsertables.ts | hecho |
| "Escala Likert" segunda en las tarjetas de Apariencia | canvas/ficha/modeloFicha.ts | hecho |
| "Escala Likert" en "Cambiar el tipo" | canvas/ficha/CabeceraFicha.tsx, cambiarALikert.ts | hecho |
| Escala en fila en Probar, Vista previa (encuestado e impreso) y Cuestionario | canvas/ficha/EscalaLikertVista.tsx | hecho |
| Escala en fila en el PDF, a una y dos columnas | impreso | PR 25 |

## Recorrido visual

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 1 | Probar deja pasar con "Siguiente" una obligatoria vacía o una respuesta fuera de regla | shell/FormSimulator.tsx, PieDePrueba.tsx | hecho |
| 2 | Likert vertical en Vista previa y Cuestionario | canvas/ficha/EscalaLikertVista.tsx | hecho |
| 3 | Chip "8 relaciones" y panel "Sin reglas" en el mapa | canvas-graph/relacionesNodo.ts | hecho |
| 4 | Resumen: tarjeta 25 y tabla 5 condicionales | resumen/modeloResumen.ts | hecho: "4 con condición propia y 21 por su sección" |
| 5 | Mapa abre diminuto | canvas-graph/camara.ts | hecho (encuadre legible). Mapa en varias filas: bloqueado, exige rehacer el ruteo de aristas, que hoy supone una fila |
| 6 | "Se repite según" pisa el conteo en la lista del mapa | canvas-graph/ListaLogica.tsx | hecho |
| 7 | Leyenda del mapa con dos disparadores | canvas-graph/LogicCanvas.tsx | hecho |
| 8 | Textos del mapa vacío | canvas-graph/LogicCanvas.tsx | hecho |
| 9 | Condición heredada dice "Siempre" | canvas/ficha, cuestionario | hecho |
| 10 a 12 | Contenido de sección: numeración distinta, cuenta y `${x}` crudos | canvas/ficha/ContenidoFicha.tsx | hecho |
| 13 | "Repetible", "filas" y columnas en inglés en Hojas | pestanas/catalogoModelo.ts, sheets/hojasModel.ts | hecho |
| 14 | "Sorteo" | Cálculos, armador, catálogo, ayuda | hecho: "Selección aleatoria" |
| 15 | Comparación numérica con cálculos de texto y frase con código | choiceFilters/fraseComparacion.ts | hecho |
| 16 | Formas de filtro no disponibles sin causa | choiceFilters/NuevoFiltroDialogo.tsx | hecho |
| 17 | "Por opción" preelegía valores | choiceFilters | hecho |
| 18 | Matriz del filtro con alto fijo | choiceFilters/MatrizCascada.tsx | hecho (sin captura de "Todas a la vez") |
| 19 | "cuya columna departamento coincide con" | reglas/motor/filtros.ts | hecho |
| 20 | Paneles de Probar inaccesibles bajo 1180 px | shell/simulador/PanelesPrueba.tsx | hecho |
| 21 | Riel de pestañas a 1024 esconde pestañas sin indicio | riel del editor | bloqueado: el riel es de la modernización transversal (Meta B) |
| 22 | Selector "Pregunta que da el número" desbordado a 1024 | canvas/ficha | hecho |
| 23 | Armador de condición en mayúsculas y con códigos | inspector/logic | hecho |
| 24 | "Nuevo cálculo" y "Nueva lista" no piden nombre | PestanaCalculos.tsx | hecho por diseño: el nombre se escribe en la tarjeta "Etiqueta y código" que se abre al crear |
| 25 | Lectura del cálculo cita códigos | pestanas/variablesLegibles.ts | hecho |
| 26 | Restricciones aplica la expresión al escribir; Cálculos pide "Guardar fórmula" | EditorRestriccion.tsx, PestanaCalculos.tsx | bloqueado: decisión de Gonzalo sobre cuál de las dos conductas queda |
| 27 | Datos automáticos mezclados en la paleta | pestanas/piezas/ui/paletaAutomaticos.ts | hecho |
| 28 | Cabecera corta el nombre del formulario | shell/FormSwitcher.tsx | hecho por diseño: el nombre completo va en el title |
| 29 | Fila elegida tapada en la Estructura | outline/estructura.css | hecho |
| 30 | "Se repite" en columnas disparejas | canvas/ficha | hecho |
| 31 | Ficha de selección: rótulos largos y código de "Otro" | canvas/ficha | hecho |
| 32 | "Token del enlace personal" y Likert fuera de "Cambiar el tipo" | ocultos/modeloOcultos.ts, CabeceraFicha.tsx | hecho: "Código del enlace personal" |
| 33 | Puntos suspensivos en rótulos | varios | hecho |
| 34 | Experimentos: perfiles A y B iguales en la vista previa | conjoint/muestraPar.ts | hecho |
| 35 | Deslizador de rango con escala desmedida | pestanas/piezas/ui | hecho |
| 36 | Banco de listas corto | banco/modeloBanco.ts | hecho: escalas de frecuencia, importancia, calidad, probabilidad y acuerdo sin punto medio |
| 37 | Probar: Respuestas con códigos y cabecera de sección cortada | shell/simulador | hecho |
| 38 | Línea de tiempo del Resumen sin minutos en segmentos angostos | resumen/LineaTiempo.tsx | hecho |
| 39 | Hojas: rótulos, botón "Papel/PDF" y celdas que se cortan | sheets/ | hecho |
| 40 | Segmentado Todas/Sección/Pregunta cortado | canvas-graph/listaLogica.css | hecho |

## Lo que queda

- Prueba en Kobo o ODK Collect de los filtros "Por opción" y de las reglas sobre repeticiones (teléfono de Gonzalo).
- `canvas/ContenidoSeccion.tsx` queda sin uso salvo `elementosDeSeccion`; borrarlo pide confirmación.
