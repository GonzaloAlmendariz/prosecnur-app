# =============================================================================
# graficos_formas.R — el catálogo de gráficos por forma (revamp de Gráficos, decisión G15)
# =============================================================================
#
# El selector "Tipo de gráfico" ofrecía 33 tarjetas en seis familias que mezclaban el tipo de dato (Escalas, Números)
# con el propósito (Comparar). Desde el 19-12 el catálogo se ordena por la FORMA del dibujo: unas quince formas en
# siete familias más Síntesis y Especiales. Una forma es una tarjeta; sus versiones son graficadores del registro (y sus
# variantes, graficos_variantes.R). No hay graficador nuevo ni cambia el plan guardado: una lámina guardada con
# `p_lollipop` sigue siendo `p_lollipop`. Una versión `en_ajustes` no se ofrece en la tarjeta: se elige en los ajustes del
# gráfico ("Forma de dibujo" de Barras, DibujoDeBarras.tsx), como la lista ordenada desde el 2026-12-29.
#
# Lo que la forma dice describe el dibujo, no para qué sirve (H10 de la propuesta de interfaz): las fichas no aconsejan.
# La familia de cada graficador (`familia_editor`) es la de su forma; test-graficos-formas.R falla si un graficador que
# se ofrece queda sin forma, si está en dos o si su familia no coincide con la de su forma.
#
# Síntesis es provisional: guarda las dos piezas que juntan varias preguntas mientras la fase 1 del revamp entrega las
# cuatro formas aprobadas (premisas ordenadas, mapa de calor, puntos por grupo, cambio entre mediciones).
#
# Se versionan en inst/catalogos/graficos_tipos.json (`formas`, graficos_tipos_catalogo.R) y de ahí al frontend
# (scripts/generar-catalogo-tipos.mjs). Dashboard y Recorridos leen el mismo catálogo (R2).

#' Familias del catálogo por forma, en el orden del selector
#' @keywords internal
.GRAFICOS_FAMILIAS_FORMA <- c(
  barras = "Barras y pie",
  barras_100 = "Barras apiladas al 100 %",
  comparadas = "Barras agrupadas, puntos, tablas y líneas",
  lugar = "Ranking",
  distribuciones = "Distribuciones y cifras",
  mapa = "Mapas",
  abiertas = "Respuestas abiertas",
  sintesis = "Síntesis",
  especiales = "Otros gráficos"
)

.forma <- function(id, familia, nombre, descripcion, ...) {
  versiones <- lapply(list(...), function(v) c(list(graficador = v[[1]], nombre = v[[2]]), if (length(v) > 2L) list(en_ajustes = TRUE)))
  list(id = id, familia = familia, nombre = nombre, descripcion = descripcion, versiones = versiones)
}

#' Formas del catálogo de gráficos, en el orden en que se ofrecen
#' @return Lista de `{id, familia, nombre, descripcion, versiones: [{graficador, nombre, en_ajustes?}]}`. La primera versión es la
#'   que la tarjeta muestra elegida; las variantes de cada graficador se suman en el frontend detrás de su base.
#' @keywords internal
.graficos_formas <- function() {
  list(
    .forma("barras", "barras", "Barras",
           "Una barra por opción, horizontal o vertical, ordenada de mayor a menor.",
           c("p_barras_categoricas", "Barras"), c("p_lollipop", "Lista ordenada", "en_ajustes"), c("p_dicotomica", "Dicotómica"),
           c("p_opciones_tipo", "Opciones por tipo")),
    .forma("torta", "barras", "Pie",
           "Un círculo dividido en sectores proporcionales, con o sin hueco central.",
           c("p_pie", "Pie"), c("p_donut", "Dona")),
    .forma("apiladas", "barras_100", "Barras apiladas al 100 %",
           "Cada barra suma 100 % y se divide en las opciones de la escala; la divergente las separa a cada lado del punto medio.",
           c("p_barras_apiladas", "Simple"), c("p_barras_multiapiladas", "Múltiple"),
           c("p_barras_divergentes", "Divergente"), c("p_tipos_respuesta", "Combinación de respuestas"), c("p_opcion_frecuencia", "Opciones y su detalle")),
    .forma("agrupadas", "comparadas", "Barras agrupadas",
           "Las barras de cada opción o indicador, una junto a otra por grupo.",
           c("p_barras_agrupadas", "Por opción"), c("p_barras_indicadores", "Por indicador"), c("p_opciones_publico", "Opciones por público")),
    .forma("puntos", "comparadas", "Gráfico de puntos",
           "Un punto por grupo en cada fila; en el dumbbell, una línea une los puntos y muestra la brecha entre ellos.",
           c("p_puntos_comparativos", "Un porcentaje por grupo"), c("p_dumbbell", "Dumbbell")),
    .forma("tabla", "comparadas", "Tabla",
           "Filas y columnas con la cifra en cada celda; en el mapa de calor, el tono de la celda varía con la cifra.",
           c("p_tabla", "Top Two Box"), c("p_heatmap_cruce", "Mapa de calor"), c("p_tabla_indicadores", "Indicadores"),
           c("p_puestos", "Puestos por público"), c("p_diferencias_total", "Diferencias con el total"),
           c("p_opciones_juntas", "Opciones que se eligen juntas")),
    .forma("lineas", "comparadas", "Líneas",
           "Una línea por serie, con un punto en cada medición o nivel.",
           c("p_serie_temporal", "Serie temporal"), c("p_lineas_nivel", "Por nivel")),
    .forma("lugar", "lugar", "Ranking",
           "Las opciones de una pregunta de ordenamiento, de la primera a la última, con su posición promedio o la distribución de lugares.",
           c("p_ranking", "Ranking")),
    .forma("histograma", "distribuciones", "Histograma",
           "Una variable numérica agrupada en intervalos, con una barra por intervalo.",
           c("p_histograma", "Histograma")),
    .forma("caja", "distribuciones", "Diagrama de caja",
           "Los cuartiles con sus bigotes, o la media con su rango, por grupo.",
           c("p_boxplot", "Caja y bigotes"), c("p_media_rango", "Media y rango")),
    .forma("cifra", "distribuciones", "Cifra destacada",
           "Una cifra grande con su rótulo, sola o desagregada por grupo.",
           c("p_cifra", "Cifra"), c("p_numerico", "Por grupo")),
    .forma("mapa", "mapa", "Mapa coroplético",
           "Las áreas sombreadas según su cifra, con la lista de áreas al costado.",
           c("p_mapa_distribucion", "Encuestados por área"), c("p_mapa_resultado_distrital", "Resultado por área")),
    .forma("citas", "abiertas", "Citas textuales",
           "De tres a cinco respuestas textuales, sin atribución.",
           c("p_citas", "Citas textuales")),
    .forma("nube", "abiertas", "Nube de palabras",
           "Las palabras más frecuentes de las respuestas abiertas, de mayor tamaño cuanto más se repiten.",
           c("p_nube_palabras", "Nube de palabras")),
    .forma("puntos_publico", "sintesis", "Puntos por público",
           "Una fila por público y un punto por pregunta en su Top Two Box, con la mediana del público.",
           c("p_panorama", "Puntos por público")),
    .forma("altas_bajas", "sintesis", "Puntajes extremos",
           "Las preguntas con mayor y menor puntaje de un público, en dos columnas, con su barra y su cifra.",
           c("p_fortalezas", "Puntajes extremos")),
    .forma("premisas_ordenadas", "sintesis", "Premisas ordenadas",
           "Una barra horizontal por pregunta con su porcentaje, ordenadas. Con varios públicos o grupos, un panel para cada uno con las preguntas en las mismas filas.",
           c("p_sintesis_premisas", "Premisas ordenadas")),
    .forma("mapa_calor", "sintesis", "Mapa de calor",
           "Preguntas en filas y públicos o grupos en columnas. Cada celda lleva su porcentaje y su tono.",
           c("p_sintesis_calor", "Mapa de calor")),
    .forma("columnas_publico", "sintesis", "Respuestas en columnas",
           "Una pregunta de escala con una columna por respuesta y un panel por público o por grupo.",
           c("p_sintesis_columnas", "Respuestas en columnas")),
    .forma("puntos_grupo", "sintesis", "Puntos por grupo",
           "Preguntas en filas y un punto por público en el eje de 0 a 100 %, con la leyenda de los públicos abajo.",
           c("p_sintesis_puntos", "Puntos por grupo")),
    .forma("pendiente", "sintesis", "Pendiente entre mediciones",
           "Una línea por pregunta entre dos mediciones, con la cifra de cada una a los lados y el rótulo de la pregunta a la derecha.",
           c("p_sintesis_pendiente", "Pendiente entre mediciones")),
    .forma("anios", "sintesis", "Resultado por medición",
           "Una columna por medición y un panel por público, con el resultado actual en azul y los anteriores en un tono claro.",
           c("p_sintesis_anios", "Resultado por medición")),
    .forma("radar", "especiales", "Radar",
           "Un eje por pregunta y un polígono por público, con su tabla al costado.",
           c("p_radar", "Radar")),
    .forma("cuadrantes", "especiales", "Matriz de cuadrantes",
           "Un punto por tema o por grupo con dos cifras, una por eje; dos líneas dividen el plano en cuatro cuadrantes.",
           c("p_matriz_cuadrantes", "Por temas"), c("p_cuadrantes_indicadores", "Por indicadores")),
    .forma("cobertura", "especiales", "Cobertura de la muestra",
           "Por público o por categoría, los casos logrados frente al padrón o al universo.",
           c("p_cobertura", "Por públicos")),
    .forma("casos", "especiales", "Casos por público",
           "Una barra por público con sus casos y su porcentaje sobre el total de personas que respondieron.",
           c("p_casos_publico", "Casos por público"))
  )
}

#' La familia de cada graficador según su forma (`familia_editor` del registro)
#' @return Vector con nombre: graficador → id de familia. Un graficador sin forma no aparece.
#' @keywords internal
.graficos_familia_por_forma <- function() {
  out <- character(0)
  for (f in .graficos_formas()) for (v in f$versiones) out[[v$graficador]] <- f$familia
  out
}
