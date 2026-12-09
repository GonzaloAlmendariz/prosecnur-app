# Checklist: revisión visual de Procesamiento, Gráficos e Informe (2026-12-08)

Autoridad: Pedido de Gonzalo (2026-12-08); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-08

Continúa en [checklist-procesamiento-profundidad-2026-12-09.md](checklist-procesamiento-profundidad-2026-12-09.md) (pasada de profundidad del 2026-12-09).

Recorrido con `/ver-ui` de cada sección, pestaña, panel y diálogo de Procesamiento, a 1440x900, sobre el proyecto de práctica de la Sesión 3 (una base, 172 casos).

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| P1 | Explorar decía "Base: 172 casos" con los porcentajes calculados sobre 171 | `validacion/tabs/explorar/explorarModelo.ts` (`fraseBaseDelPorcentaje`) | Hecho |
| P2 | Reglas avisaba que la regla sembrada compara "Sexo" con 90, 94 a 99, que son los códigos especiales | `api/R/validacion_reglas_frase_especiales.R` | Hecho |
| P3 | El panel Archivo de Frecuencias y Cruces decía "Por generar" con el archivo ya generado | `analitica/tablas/PanelDeArchivo.tsx` | Hecho |
| P4 | Codificación > Aplicar decía "Por aplicar" con la codificación ya aplicada | `codificacion/aplicar/useAplicadaEnElEstudio.ts` | Hecho |
| P5 | "Incorporar" tenía dos sentidos: Revisión ("1 incorporada") y Variables ("Por incorporar") | `api/R/carga_review_propias.R`, `carga/pestanas/revision/comprobacionesModel.ts`, ADR 0106 | Hecho (decisión de Gonzalo: un solo criterio, la declaración) |
| P6 | Palabras partidas ("Seccio nes") en la estructura de Plantillas | `graficos/plantillas/plantillas.css` | Hecho |
| P7 | Ajustes de Cruces: "Orden de las filas" llega al pie del panel | Panel con desplazamiento propio | Se mantiene: el panel se desplaza y el control queda alcanzable (C4) |
| P8 | El identificador `default` se veía en la pastilla de la pregunta y en el Resumen ejecutivo | `graficos/baseDeReferencia.ts`, `laminas/mazoResumen/modeloMazo.ts` | Hecho |
| P9 | La Estructura y la tira titulaban con el código de la variable | `graficos/laminas/modeloEstructura.ts` | Hecho |
| P10 | Categorías nombra las listas por su nombre interno | Es el nombre de la lista en el formulario; no existe otro | Se mantiene. "Casos en tutoria" pasa a "Casos en la primera pregunta" |
| P11 | La ficha de Indicadores quedaba vacía sin indicador elegido | `analitica/indicadores/PestanaIndicadores.tsx` | Hecho (el vacío ofrece abrir el primero) |
| P12 | La Matriz mostraba Semáforo, Meta y Línea de base vacías | `analitica/indicadores/VistaMatriz.tsx` | Hecho |
| P13 | En Análisis, los vacíos tocaban el borde del panel | `analitica/indicadores/indicadores.css` | Hecho |
| P14 | El panel Caso abierto sin un caso quedaba en blanco | `validacion/hallazgos/PanelCaso.tsx` | Hecho |
| P15 | El borde derecho de Codificación quedaba 18 px antes que el de las demás secciones | `app/theme.css` (`scrollbar-gutter`) | Hecho |
| P16 | El motivo de una decisión en Hallazgos se cortaba en la segunda línea | `validacion/hallazgos/hallazgos.css` | Hecho |
| P17 | Estado del estudio: la nota de Analítica se leía como una disculpa | `api/R/procesamiento_estado_fases.R` | Hecho. Los paneles que llegan al pie son del kit (`MesaDePestana`) y se mantienen |
| P18 | Carga > Bases: zona punteada grande | Es el sitio de la siguiente base, a propósito (`bases.css`, C-09) | Se mantiene |
| P19 | Contadores en 0 con color de aviso | Revisado en Hallazgos, Reglas y Entrega: el 0 va en neutro | Sin cambio necesario |
| P20 | Aviso de alerta al pie de Cruces por la tabla de una pregunta numérica | `analitica/cruces/crucesModelo.ts` | Hecho (pasa a nota informativa) |
| P21 | Las recodificadas se mostraban distinto en Frecuencias y en Cruces | `api/R/analitica_cruces_preview.R` (`variable_origen`) | Hecho |
| P22 | Carga > Formulario: la columna "Obligatoria" se cortaba y la ficha se titulaba "sexo, Sexo" | `carga/pestanas/formulario/` | Hecho |
| P23 | Reglas decía "Por decidir en lectura" mientras leía | `validacion/reglas/lista/modeloCatalogo.ts` | Hecho ("leyendo") |
| P24 | La columna Códigos del Libro de códigos quedaba en 78 px | `analitica/libro/libro.css` | Hecho |
| P25 | Resumen ejecutivo: 22 preguntas de escala en Panorama y 21 en Escala bajo 60% | `api/R/graficos_regla_escala_fuera.R` | Hecho: la diferencia es legítima (ADR 0135) y la nota ahora dice por qué la pregunta no cuenta |
| P26 | Entrega: "3/7 sin estado" | `analitica/entrega/PestanaEntrega.tsx` | Hecho ("sin registro") |
| P27 | "Sin guardar" después de Previsualizar | Comprobado en Gráficos: antes y después de Previsualizar no aparece "sin guardar" | Sin cambio necesario |
| P28 | Miniaturas del lote sin dibujar en la tira | Eran miniaturas a medio generar al capturar; con el lote terminado se dibujan | Sin cambio necesario |
| P29 | Explorar titulaba `sexo` e `id` con el código | `api/R/explorador_view_builders.R` | Hecho (un rótulo que difiere solo en mayúsculas es un rótulo) |
| P30 | Las calculadas decían "Sin cuenta" en Carga > Variables | El motor no persiste el resumen de una calculada guardada en otra sesión | Bloqueado: publicarlo exige guardar el resumen en el estado del `.pulso` (cambio de contrato) |
| P31 | La categoría "SIN INF" aparece en los gráficos | Es el rótulo del código 99 en el formulario de la práctica | Se corrige en el material de la práctica, no en la app |
| P32 | "Esta ranura recibe solo cifras" en Tipo de gráfico | Rótulo correcto del motivo por el que el tipo no cabe | Se mantiene |
| P33 | Carga > Revisión: la columna Estado de las columnas fuera del formulario quedaba cortada en el borde | `carga/pestanas/revision/ColumnasFueraDelFormulario.tsx` (la tabla medía 676 px en un centro de 622) | Hecho: anchos que suman 606 px |
| P34 | Guardar en el diálogo de columnas extra no las declaraba y Revisión seguía "1 por incorporar" | `carga/CargaPage.tsx` (`onSaveReconciliacion`) | Hecho |
| P35 | Codificar mostraba un "Otro" emparejado y además marcado como pregunta aparte | `codificacion/marcadasParaCodificar.ts` + test | Hecho |
| P36 | Aplicar avisaba "1 pregunta marcada sigue sin decidir" por ese mismo "Otro" | `api/R/codificacion_decisiones.R` (`.codif_textos_de_pareja`) + test | Hecho |
| D1 | Decisión de Gonzalo (08-12): no se exige decidir cada columna antes de Validación | `carga/pestanas/revision/MesaDeRevision.tsx` (aviso junto a "Ir a Validación") + tests | Hecho |
| D2 | Decisión de Gonzalo (08-12): una lista ordinal que no mide acuerdo, como "Nivel curricular", no es pregunta de escala en el Panorama | `api/R/graficos_regla_escala.R` (`.regla_escala_lista_valora`) + tests | Hecho |
| P37 | "Completar todos los colores" dejaba 4 avisos de "colores muy parecidos" sobre lo que acababa de poner | `graficos/usePlanValidator.ts` (una combinación del estándar no avisa) + test | Hecho |
| P38 | El Panorama del resumen ejecutivo rotulaba la fila "Default" y la Estructura decía "Default, todas las de escala" | `api/R/graficos_panorama_plan.R` (`.panorama_rotulo_publico`), `graficos/laminas/modeloMaqueta.ts` + tests | Hecho: "Total" con una base, "Base principal" con varias. El pie de Fortalezas y alertas decía "Base: 172 default": ahora "Base: 172 encuestas" (`graficos_fortalezas_plan.R`) |
| P39 | En el Word, Fortalezas y alertas cortaba los rótulos por la izquierda ("rrolla la competencia") | `api/R/graficador_fortalezas.R` (`.gg_fortalezas` con el ancho de la figura) + renderer `api/R/reporte_word_graficos_fortalezas.R` + test | Hecho |
