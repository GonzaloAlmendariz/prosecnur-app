# Checklist: panel del gráfico (2026-12-19)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-19
Autoridad: revamp de Gráficos aprobado por Gonzalo el 2026-12-19 (decisiones G5, GI4 y GI6) y su plan de aplicación, frente B.

Pedido: el panel de Láminas se abre según lo seleccionado (un gráfico o el fondo de la lámina) y el panel del gráfico
muestra grupos fijos (Datos, Forma, Detalle de la forma y Lo heredado), con los agregados dentro de Forma y los títulos y
textos libres. Se construye sobre el kit y la interfaz ya pulidos.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| B1 | Panel al seleccionar: un clic en un gráfico abre el panel del gráfico; un clic en el fondo de la hoja abre el de la lámina. Sale el selector Izquierda/Derecha y las pestañas del panel | `laminas/InspectorLamina.tsx`, `LaminasWorkbench.tsx` (`elegirFondo`), `VisorLamina.tsx` (`onFondo`) | Hecho |
| B2 | Grupos fijos en el gráfico: Datos, Forma, Detalle de la forma y Lo heredado, siempre en ese orden y sin pestañas | `laminas/DatosGrafico.tsx`, `gruposTarjeta.ts` | Hecho |
| B3 | Agregados dentro de Forma: columna de Top Two Box o de media, Top Two Box por cruce y marcas de diferencias | `DatosGrafico.tsx`, `panelGrafico.css` | Hecho. La medición anterior y la línea de referencia esperan la fase 1 |
| B4 | Lo heredado: rasgos del formato, redondeo y colores, con "Cambiar en Informe" y "Cambiar en Formato" | `DatosGrafico.tsx`, `InspectorLamina.tsx` | Hecho. Los botones abren las pestañas de hoy (Reglas e Identidad) hasta que cierre el frente C |
| B5 | Ajustes poco usados dentro de "Más ajustes" plegable, que recuerda si quedó abierto | `DatosGrafico.tsx`, `laminasStore.ts` | Hecho |
| B6 | Panel de la lámina: Reparto con la lista de gráficos (Ajustar o Elegir), Textos y Base | `tarjetaLamina/PestanaLamina.tsx`, `seccionesLamina.ts`, `TextosLamina.tsx` | Hecho |
| B7 | Vocabulario: "Dividir por" pasa a "Partir por una variable" ("Sin partir"); "Barra extra" pasa a "Columna de Top Two Box o de media"; "Marcas de diferencias" | `argsDatosGrafico.ts`, `BarraExtraControl.tsx`, `EnElWord.tsx`, `cruce/baseDelCruce.ts`, `reglaPreguntas/` | Hecho. Los rótulos del Word en `wordFijado.ts` quedan para el frente F |
| B8 | Sin botones que parecen enlaces en el panel: pasan a botones secundarios del kit, separados | `BarraExtraControl.tsx`, `TwoBoxGrafico.tsx`, `DiferenciasInspector.tsx`, `LadosEscala.tsx`, `PaletaDelGrafico.tsx` | Hecho |
| B9 | "Pregunta clave del estudio" | `DatosGrafico.tsx`, `EtiquetasCortas.tsx`, `propuestaResumen/`, motor `graficos_preguntas_clave.R` y `graficos_significancia_jobs.R` | Hecho (Gonzalo eligió quitarla ya, 20-12): sale de Datos y de la columna "Clave" de la batería; la propuesta de resumen dice su criterio en una línea. Las guardadas siguen en el plan pero ya no llegan al motor |
| B10 | Antetítulo fijo "Metodología" de la ficha técnica | motor (`lamina_identidad.R`) | Bloqueado: vive en el motor, fuera de los archivos del frente B; se buscó en el front y el texto sale del motor |
| B11 | Botones del panel: 32 px y letra del cuerpo, ícono de la acción, ninguno estirado, acción al final de su fila | `panelGrafico.css`, `DatosGrafico.tsx`, `PaletaDelGrafico.tsx`, `DiferenciasInspector.tsx`, `BarraExtraControl.tsx` | Hecho |
| B12 | Cabecera de la lámina: "Lámina N" como antetítulo, título una vez, sin capítulo repetido ni el papel de las láminas de estructura | `InspectorLamina.tsx` | Hecho |
| B13 | "Bloques" y "Filtrar respuestas": cuántos junto al rótulo y botón "Editar preguntas" o "Agregar filtro" | `DatosGrafico.tsx` | Hecho |
| B14 | Dirección de la transición (gráfico desde la derecha, lámina desde la izquierda) y foco que sigue a "Ajustar" y "Lámina" | `InspectorLamina.tsx`, `panelGrafico.css` | Hecho |
| B15 | Ranura vacía: un solo estado con "Elegir gráfico" | `InspectorLamina.tsx` | Hecho |
| B16 | Jerarquía: títulos de grupo un escalón sobre los rótulos, aire entre grupos, rótulos parejos en Agregados, Lo heredado sin caja propia, "En el Word" como subtítulo | `panelGrafico.css` | Hecho |
| B17 | "Volver a la del informe" solo cuando la columna del gráfico difiere, con la frase que lo dice | `TwoBoxGrafico.tsx`, `BarraExtraControl.tsx` | Hecho |
| B18 | Reparto en miniatura con su nombre al lado (a 1024x600 llenaba el panel) | `panelGrafico.css` | Hecho |
| B19 | Escape en el panel de un gráfico vuelve a la lámina antes de cerrar, también con el panel superpuesto | `InspectorLamina.tsx`, `LaminasWorkbench.tsx`, `useSideoverModal.ts` | Hecho |
| B20 | "Completar colores" dejaba en gris la última respuesta sustantiva de una escala de 5 a 7 pasos ("Muy relevante" igual que SIN INF): las rampas de la tabla terminan en el gris de "Sin información" y aquí las residuales ya van aparte | `estilo/modeloColoresRespuestas.ts` (`combinacionesPara`), `paletasSugeridas.ts` (`rampa7`) | Hecho; test rojo con el código anterior |
| B21 | Top Two Box de una escala escrita de lo positivo a lo negativo (1 = Muy satisfecho ... 5 = Muy insatisfecho) sumaba la insatisfacción | motor `.default_box_cols` (graficador_barras_apiladas.R); mazo de resumen `indicadoresDelEstudio` | Hecho en las dos reglas posicionales. No se reprodujo con el panel: sin categorías declaradas el motor omite la columna (`.box_decidir`), y lo declarado en el panel lo elige el analista |
| B22 | Exportar bloqueado por colores que faltan y por avisos de un plan guardado antes | `BarraLaminas.tsx`, `exportarInformeRegla.ts` | Fuera del panel: es la decisión de exportar sin bloquear (revisión previa), que va con la pestaña Salida. Con B20 el arreglo en un clic ya da colores correctos |
| B23 | Una premisa que compara más de 6 públicos: hasta 9 en una lámina (Gonzalo, 20-12) | `multiapiladas/topeBarras.ts`, `TemasPorPublico.tsx`, `usePlanValidator.ts`; motor `graficos_multiapiladas_tope.R`, `lamina_escala_muchos_publicos.R` | Hecho. Con dos premisas o más el tope sigue en 6. En la lámina, la letra de las cifras baja lo justo (7: dos puntos, 8: tres, 9: un punto sobre el mínimo) y desde 8 la leyenda baja hasta su tope, la barra adelgaza hasta 0.95 cm y la cifra chica de encima va pegada a su barra, sin guía y 0.08 pulgadas más abajo, sin tocar la barra de arriba ni la suya (Gonzalo: con 0.66 cm quedaban demasiado finas; el porcentaje puede ir más abajo sin guía y sin chocar con la barra superior; luego, barra un poco más fina para que el 2 % no la roce); render de 6 a 9 públicos leído |

Verificación: typecheck limpio, vitest de `features/graficos` en verde, capturas antes y después a 1440x900 y 1440x2400
con el proyecto sintético multiactor (lámina 8, panel de la lámina y del gráfico de la izquierda) y a 1024x600. Recorrido de selección comprobado: "Ajustar", clic en el gráfico, clic en el fondo, botón "Lámina" y Escape.
