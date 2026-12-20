# Checklist: catálogo y piezas de Gráficos (frente A del revamp)

Tipo: Checklist de pedido con varias indicaciones
Fecha: 2026-12-19
Autoridad: Propuesta del revamp de Gráficos aprobada por Gonzalo (decisiones G1, G2, G3, G6, G7, G10, G15 y GI5); sólo él da por terminado un ítem

Versión 1, 2026-12-19
Estado: Vigente

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| A1 | Siete tipos de lámina (Portada, Índice, Ficha técnica, Separador, Gráficos, Texto, Contraportada); en Gráficos se elige el reparto | `laminas/selectores/tiposLamina.ts`, `SelectorTipoLamina.tsx` | Hecho |
| A2 | Salen las recomendaciones por propósito y "Armar el resumen ejecutivo" (botón, vacío y panel `resumen-ejecutivo`, que pasa a retirado y abre Tipo de lámina) | `SelectorTipoLamina.tsx`, `LaminasWorkbench.tsx`, `panelesGraficos.ts` | Hecho. La carpeta `laminas/mazoResumen/` queda sin montar; su borrado espera a que la fase 1 cierre Síntesis (regla de borrados con doble confirmación) |
| A3 | Nombres y textos de lámina que describen la forma, no el propósito ("Un gráfico con texto arriba", "Dos gráficos lado a lado", sin "(población)") | `api/R/graficos_metadata.R` (`titulo_humano`, `descripcion`), `api/inst/estandar/estandar_pulso.json` (`uso`) | Hecho |
| A4 | Catálogo único de gráficos por forma (unas 19 formas en 9 familias); sale la Biblioteca de graficadores | `api/R/graficos_formas.R`, `graficos_metadata.R`, `tiposGrafico.ts`, `SelectorTipoGrafico.tsx`, `GraficosLibrariesHost.tsx` | Hecho. El panel `biblioteca-graficadores` es retirado y abre Tipo de gráfico. `GraficadorPicker.tsx` conserva sus funciones de disponibilidad (las usa el selector); su componente por defecto ya no se monta |
| A5 | Pregunta primero: al elegirla, la forma de fábrica de su tipo | `preguntaPrimero.ts`, `SelectorTipoGrafico.tsx`, inventario `tipo_de` (`api/R/graficos_inventario.R`) | Hecho. Sí o no por número de opciones queda sin usar: el selector no pasa cuántas opciones tiene la pregunta (sexo también tiene dos) |
| A6 | Fichas apagadas con lo que les falta ("Pide una pregunta de escala") | `faltaParaPregunta` en `preguntaPrimero.ts` | Hecho para el tipo de pregunta. "Pide una medición anterior" espera a G8 (medición anterior como dato del informe, otro frente) |
| A7 | El selector de preguntas marca "Usada en la lámina N" | `usoDePreguntas.ts`, `VariablePicker.tsx` | Hecho. Quitar el contador de la cabecera es del frente C (`GraficosHeader.tsx`) |
| A8 | Informe vacío con un solo botón, "Agregar lámina"; "Armar con el estilo de cliente" solo con un formato de cliente | `laminas/AccionesInformeVacio.tsx` | Hecho. La línea que lleva a Informe cuando faltan las comparaciones espera al frente C (la pestaña Informe declara los públicos). El vacío de la Vista general es del frente D |
| A9 | Conversión de planes guardados (G10) | `api/tests/testthat/test-graficos-formas.R` | Hecho por diseño: el plan no guarda familias ni intenciones y todos los tipos y graficadores conservan su id y se siguen dibujando; el test lo comprueba con un plan del catálogo anterior |
| A10 | La cobertura del operativo (`p_mapa_cobertura_territorial`) sale del selector (aviso del frente de mapas) | `.GRAFICOS_SALIDA_EDITOR`, `graficos_formas.R` | Hecho |
| A11 | Formas de Síntesis de la fase 1 (premisas ordenadas, mapa de calor, puntos por grupo, pendiente entre mediciones) | `graficos_formas.R`, familia `sintesis` | Bloqueado: la fase 1 entró a main (PR 185, 19-12) sin estos graficadores; `test-graficos-formas.R` no encuentra graficadores ofrecidos sin forma tras integrar main. Hacen falta los cuatro graficadores nuevos. Hoy la familia guarda "Puntos por público" y "Puntajes extremos". 20-12: los cuatro (p_sintesis_premisas, p_sintesis_calor, p_sintesis_puntos, p_sintesis_pendiente) llegan en el PR 196; si el 196 entra antes, aquí se suman sus cuatro entradas `.forma` y se regenera el catálogo; si entra después, las suma el 196 |
| A12 | "Barras y pie" en vez de "torta" (Gonzalo, 19-12) | `graficos_formas.R`, `graficos_metadata.R`, nombres de Formato | Hecho. Dashboard sigue diciendo "Torta" en su galería: es del frente G |
| A13 | Los selectores se dibujan solo con maquetas, sin mezclar vistas previas (Gonzalo, 19-12) | `TarjetaTipoGrafico.tsx`, `DetalleTipoGrafico.tsx`, `SelectorTipoLamina.tsx` | Hecho: tarjetas, detalle, comparación y el par de formato de cliente usan la maqueta; ninguna pide la lámina real al motor |
| A14 | Pasada de lenguaje con términos técnicos (Gonzalo, 19-12) | `graficos_formas.R`, `tiposGrafico.ts` | Hecho: Lollipop, Dicotómica, Dona, Simple/Múltiple/Divergente, Dumbbell, Ranking, Diagrama de caja, Mapa coroplético, Respuestas abiertas, Otros gráficos, Puntajes extremos |
| A15 | Nombres y descripciones de las tarjetas enteros, sin "…" | `selectores.css` | Hecho |
