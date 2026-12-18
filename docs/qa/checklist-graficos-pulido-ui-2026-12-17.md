# Checklist: pulido de la interfaz de Gráficos (2026-12-17)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-17
Autoridad: pedido de Gonzalo del 2026-12-17: interfaz de Gráficos pulcra, con revisión de detalle, accesibilidad, estructura, dinamismo y animaciones, en tandas con su PR.

Pedido: dejar la interfaz de Procesamiento > Gráficos pulcra, con revisión de detalle visual, accesibilidad, estructura,
dinamismo, animaciones y fallas. Se trabaja por tandas; cada una con su PR.

Método: recorrido de las seis pestañas (Láminas, Word, Informe, Formato, Reglas, Plantillas) a 1440x1000 y 1024x600 y
de nueve paneles de Láminas, con el proyecto sintético de la demo de Procesamiento. En cada vista se mide en el DOM:
controles sin nombre accesible, texto recortado sin el texto completo, zonas de clic menores a 24 px, botones planos con
sombra y botones pegados (menos de 4 px entre cajas con borde o fondo).

## Tanda 1

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 1 | Filas transparentes con la sombra del botón global: Estructura, índice del Informe, partes del Word, pestañas del inspector, ayuda "?", asa y casilla del resumen ejecutivo, segmentado "Insertar detrás / Cambiar esta lámina" | `features/graficos/filasPlanas.css`, contrato `sombraFantasma.contract.test.ts` | Hecho |
| 2 | Al abrir en la lámina 16 de 17 el lienzo se quedaba en "Dibujando la lámina" más de dos minutos: el lote de miniaturas dibuja en orden y la activa iba al final | `laminas/TiraMiniaturas.tsx` (`ordenDeDibujo`), test `ordenDeDibujo.test.ts`. Medido: con el cambio la lámina real aparece en menos de 75 s en la nube | Hecho |
| 3 | Las cifras de la cabecera con enlace ("0 avisos", "29/29 variables con gráfico") sólo se podían pulsar en el número (10 x 19 px) y el lector de pantalla leía "0" | `components/procesamiento/CifrasDePestana.tsx` y `mesa-procesamiento.css`: el enlace cubre la cifra entera, se nombra "0 avisos" y el foco rodea la cifra. Vale para toda la cabecera de Procesamiento | Hecho |
| 4 | Informe: el título "Apertura" quedaba 26 px a la izquierda de "Resultados" porque el bloque no guardaba el hueco del número | `vistaGeneral/FilaCapitulo.tsx` | Hecho |
| 5 | Word y Reglas nombraban la torta "Pie" y la dona "Donut" (en Formato y el catálogo son "Gráfico de torta" y "Gráfico de dona") | `api/R/graficos_metadata.R` (presets `pie` y `donut`, opciones de "Tipo") | Hecho |
| 6 | Rótulos de carga con puntos suspensivos ("Cargando la identidad…", "Dibujando la lámina…") y nombres viejos de pestaña ("vista general", "identidad") | `GraficosPage.tsx` y 15 componentes de Gráficos | Hecho |
| 7 | Reglas: el recuadro de ejemplo se titulaba "Cómo se lee" (rótulo que parafrasea) | `estiloInforme/LecturaRegla.tsx`, ahora "Ejemplo" | Hecho |
| 8 | Formato: la sección "ilustración" se dibujaba con nueve cajas huecas que parecían letras sin fuente; en el PowerPoint es una curva en la esquina | `formato/LaminaDeFormato.tsx` y `laminaDeFormato.css` | Hecho |
| 9 | Títulos de la miniatura de la tarjeta del Informe cortados sin el texto completo | Sin cambio: la tarjeta ya lleva el título completo en su pie y en su `title`; la miniatura es un dibujo | Sin cambio, con motivo |

## Tanda 2

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 10 | Las pestañas del inspector de la lámina pintaban la pestaña activa con el relleno sólido del módulo y sombra, más pesado que el resto del panel | `laminas/inspectorLamina.css`: indicador suave con el acento del módulo, sin sombra | Hecho |
| 11 | Menú Exportar: se llamaba "Exportar reporte", repetía el subtítulo en cada base, el PowerPoint usaba el ícono genérico y la cabecera quedaba desalineada con su ícono | `ExportarInformeMenu.tsx`, `v2/styles/editor-v2.css` | Hecho |
| 12 | Estructura del informe: cada fila (y su asa) era una parada de Tab, con 17 láminas hacían falta más de 30 Tab para salir del árbol | `laminas/EstructuraInforme.tsx` (`moverFocoEnArbol`): una sola parada en la lámina activa, ↑/↓, Inicio y Fin recorren las filas; test `moverFocoEnArbol.test.tsx` | Hecho |
| 13 | Plantillas: el detalle de cada parte iba a la derecha y se partía en escalera ("una por grupo del cuestionario; sin grupos, una por base") | `plantillas/plantillas.css`: nombre y detalle en dos columnas; medido, el detalle arranca en la misma x en las cinco filas | Hecho |
| 14 | Resumen ejecutivo: el campo "Referencia (%)" quedaba más bajo que "Indicador" | `laminas/mazoResumen/mazoResumen.css` | Hecho |

## Tanda 3

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 15 | Tipo de lámina: "Medidas del estándar" con el triángulo nativo del navegador, fuera de la tipografía del panel | `laminas/selectores/selectores.css`: chevron que gira al abrir, zona de 24 px | Hecho |
| 16 | Al abrir el panel, la familia elegida mostraba dos marcos (el anillo del foco separado del borde de la selección) | `selectores.css`: el anillo se pega al borde | Hecho |
| 17 | La tabla de ranuras decía "13,333 × 7,5" con coma decimal y los valores con punto | `MedidasEstandar.tsx` | Hecho |
| 18 | Los diálogos Tipo de lámina, Tipo de gráfico, Biblioteca de íconos y la biblioteca de gráficos se montaban de golpe | `selectores.css` y `graficadorPicker.css`: velo que aparece y diálogo que escala desde .97 (gestos de `app/movimiento.css`; con movimiento reducido, solo opacidad). Medido: el diálogo sigue centrado | Hecho |
| 19 | Tipo de gráfico: la descripción de cada tarjeta se cortaba en un renglón con media tarjeta vacía debajo | `selectores.css`: hasta tres renglones | Hecho |
| 20 | Buscadores con "…" en el texto de ejemplo ("Buscar lámina…") | Sin cambio: es la convención de los textos de ejemplo de la app (32 campos); la regla de redacción rige para rótulos | Sin cambio, con motivo |
| 21 | Banda del estudio a 1024 px: "casos en la base limpia" y "Estado del estudio" recortados | Sin cambio aquí: la banda es común a toda la app (hilo de identidad) | Fuera de este frente |

## Tanda 4

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 22 | Word y Reglas con teclado: todos los controles alcanzables, con anillo de foco y nombre (los radios de Word se nombran por su etiqueta) | Recorrido de 45 Tab por pestaña | Sin cambio, verificado |
| 23 | Inspector: dos filetes a 13 px sobre "Composición" (el de la barra de pestañas y el del primer grupo) | `laminas/inspectorLamina.css` | Hecho |
| 24 | Selector de pregunta del inspector: con la pregunta en dos renglones el texto quedaba pegado al borde de arriba y los renglones juntos | `laminas/datosGrafico.css` | Hecho |
| 25 | Torta y dona: "Máximo de categorías" vacío sin decir qué pasa; su ayuda hablaba de "las K categorías" con comillas simples; el registro las describía como "Pie chart clásico" y "grids densas" | `laminas/argsDatosGrafico.ts` (texto de ejemplo "Todas"), `api/R/graficos_metadata.R` (ayuda, rótulo y descripciones) | Hecho |
| 26 | Texto narrativo: "Párrafo de 2-4 líneas" | `api/R/graficos_metadata.R`: "2 a 4 líneas" | Hecho |
| 27 | Aspecto: "Invertir" pegado (6 px) al segmentado de Orden | `laminas/ordenCategorias.css` | Hecho |

## Tanda 5

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 28 | Fortalezas y alertas, "Regla de preguntas": una barra sólida tapaba la opción elegida. La clase `pulso-f6-regla-tipos` era también la del plegable de Reglas, cuyo filete y relleno corrían los botones 8 px bajo el indicador; además el indicador era el sólido del kit y las demás opciones tenían relieve de botón y texto centrado | `estiloInforme/estiloInforme.css` (regla sólo para `details`), `laminas/reglaPreguntas/reglaPreguntas.css` (indicador suave, filas a la izquierda), `filasPlanas.css` y su contrato | Hecho |
| 29 | La opción "Las de más Sin información" sin comillas en el nombre de la categoría | `reglaPreguntas/modeloReglaPreguntas.ts` | Hecho |
| 30 | Públicos: "todas las de escala" salía en negrita oscura; una regla del padrón pisaba la de la lista | `laminas/gruposPadron/gruposPadron.css` (sólo dentro de la fila del padrón) | Hecho |
| 31 | Barrido de clases con la misma regla suelta en dos hojas de Gráficos (24 clases): la caja de las familias del diálogo de tipo (`pulso-f6-opcion`) se aplicaba también al texto de las opciones del select del inspector, con 12 px de sangría, borde y cursor de mano | `laminas/selectores/selectores.css` (sólo `label`). Comprobado: el contrato de tarjetas accionables bajó su hallazgo en `AjusteRegistro.tsx` de 1 a 0 (línea base ajustada) y con un elemento de prueba la sangría del disparador mide 0 px | Hecho |
| 32 | Las otras clases repetidas (`pulso-f6-filas`, `pulso-f6-publicos`, `pulso-f6-regla`, hojas del banco de trabajo) | Sin cambio: repiten propiedades compatibles (lista sin viñetas, separación) o son la misma superficie en dos hojas | Sin cambio, con motivo |

## Tanda 6

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 33 | Proyecto sin formulario ni respuestas: Gráficos muestra un vacío con causa y "Ir a Carga" | Recorrido con un proyecto en blanco | Sin cambio, verificado |
| 34 | Plan vaciado: "Cerrar todo" seguía en la Estructura, gris y sin nada que plegar | `laminas/EstructuraInforme.tsx` | Hecho |
| 35 | Lienzo vacío: la tercera acción ("Armar el resumen ejecutivo") bajaba sola a un segundo renglón, y el texto hablaba de "un plan sugerido" cuando el botón dice "Elegir una plantilla" | `laminas/laminasWorkbench.css`, `laminas/LaminasWorkbench.tsx`, `vistaGeneral/VistaGeneral.tsx` | Hecho |
| 36 | Word sin láminas: "A4, unas 3 páginas y 0 gráficos" | `word/PestanaWord.tsx`: "y sin gráficos" | Hecho |
| 37 | CI: aviso de seguridad de Vite que rompía la auditoría de todos los PR | `frontend/package.json` y lock: Vite 6.4.6 (mismo cambio que el PR 156) | Hecho |

## Tanda 7

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 38 | Multiapiladas, Colores: el nombre de la escala heredaba 16 px y quedaba más grande que el rótulo de su sección; la leyenda iba al mismo tamaño que ese nombre | `laminas/colores/paletaDelGrafico.css`: nombre en tamaño de cuerpo (ahora cabe entero "Totalmente en desacuerdo a Totalmente de acuerdo"), leyenda un paso menor | Hecho |
| 39 | Barrido a 1280x720 de las seis pestañas: sin controles sin nombre ni botones con sombra; "Estructura" en la barra queda solo con ícono por diseño a ese ancho; las zonas chicas son las de la maqueta (antetítulo, pie) y el enlace estirado de las cifras, que ya cubre la cifra entera | Recorrido | Sin cambio, con motivo |

## Tanda 8

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 40 | Previsualizar mientras la lámina se dibuja por primera vez: tres avisos a la vez ("Generando" en la barra, una píldora "Dibujando la lámina" sobre el borde de la hoja y la nota de la maqueta) | `laminas/VisorLamina.tsx`: se quita la píldora; quedan "Generando" con su porcentaje y la nota de la maqueta | Hecho |
| 41 | Guías de la lámina: "Elementos (14)" con el triángulo nativo, y cada elemento de la lista a una sangría distinta (la regla global de button centraba el contenido) | `plegables.css` (chevron común para los plegables de Gráficos, también "Medidas del estándar"), `laminas/guias/guias.css` | Hecho |
| 42 | Menú Exportar: el ícono de "Exportar informe" quedaba arriba en su recuadro y en gris (la regla de los textos de la cabecera, `display: block`, alcanzaba también al span del ícono) | `v2/styles/editor-v2.css` (la regla se limita a los textos: `.pulso-gv2-export-menu-head > div > span`) | Hecho |
