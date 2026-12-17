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

## Tanda 2 (pendiente)

Paneles y diálogos (resumen ejecutivo, selectores de tipo, inspector), viewports 1280x720 y 1024x600, recorrido con
teclado y foco, animaciones de entrada y salida.
