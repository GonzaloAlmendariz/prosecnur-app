# Pulido de la interfaz de Gráficos (2026-12-17)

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

## Tanda 3 (pendiente)

Diálogo de tipo de lámina (disclosure nativo y doble anillo del ítem activo), viewports 1280x720 y 1024x600,
animaciones de entrada y salida de paneles.
