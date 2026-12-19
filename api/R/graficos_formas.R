# =============================================================================
# graficos_formas.R — el catálogo de gráficos por forma (revamp de Gráficos, decisión G15)
# =============================================================================
#
# El selector "Tipo de gráfico" ofrecía 33 tarjetas en seis familias que mezclaban el tipo de dato (Escalas, Números)
# con el propósito (Comparar). Desde el 19-12 el catálogo se ordena por la FORMA del dibujo: unas quince formas en
# siete familias más Síntesis y Especiales. Una forma es una tarjeta; sus versiones son graficadores del registro (y sus
# variantes, graficos_variantes.R). No hay graficador nuevo ni cambia el plan guardado: una lámina guardada con
# `p_lollipop` sigue siendo `p_lollipop` y el catálogo la muestra como la versión "Palito y punto" de "Barras".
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
  barras = "Barras y tortas",
  barras_100 = "Barras al 100 %",
  comparadas = "Agrupadas, puntos, tablas y líneas",
  lugar = "Barras con lugar",
  distribuciones = "Distribuciones y cifras",
  mapa = "Mapa",
  abiertas = "Texto de las abiertas",
  sintesis = "Síntesis",
  especiales = "Especiales"
)

.forma <- function(id, familia, nombre, descripcion, ...) {
  versiones <- lapply(list(...), function(v) list(graficador = v[[1]], nombre = v[[2]]))
  list(id = id, familia = familia, nombre = nombre, descripcion = descripcion, versiones = versiones)
}

#' Formas del catálogo de gráficos, en el orden en que se ofrecen
#' @return Lista de `{id, familia, nombre, descripcion, versiones: [{graficador, nombre}]}`. La primera versión es la
#'   que la tarjeta muestra elegida; las variantes de cada graficador se suman en el frontend detrás de su base.
#' @keywords internal
.graficos_formas <- function() {
  list(
    .forma("barras", "barras", "Barras",
           "Una barra por opción, horizontal o en columnas, de la más elegida a la menos elegida.",
           c("p_barras_categoricas", "Barras"), c("p_lollipop", "Palito y punto"), c("p_dicotomica", "Sí o no")),
    .forma("torta", "barras", "Torta",
           "Un círculo partido en dos o tres porciones, con o sin hueco al centro.",
           c("p_pie", "Torta"), c("p_donut", "Con hueco")),
    .forma("apiladas", "barras_100", "Barras al 100 %",
           "Cada barra suma 100 % y se parte en las opciones de la escala; una barra por pregunta o por público.",
           c("p_barras_apiladas", "Una pregunta"), c("p_barras_multiapiladas", "Varias preguntas"),
           c("p_barras_divergentes", "Centradas en el neutro")),
    .forma("agrupadas", "comparadas", "Barras agrupadas",
           "Las barras de cada opción o indicador, una junto a otra por grupo.",
           c("p_barras_agrupadas", "Por opción"), c("p_barras_indicadores", "Por indicador")),
    .forma("puntos", "comparadas", "Puntos",
           "Un punto por grupo en cada fila; unidos por una línea, la línea mide la distancia entre ellos.",
           c("p_puntos_comparativos", "Puntos por grupo"), c("p_dumbbell", "Puntos unidos")),
    .forma("tabla", "comparadas", "Tabla",
           "Filas y columnas con la cifra en cada celda, con marcas o con el fondo en la intensidad de la cifra.",
           c("p_tabla", "Con marcas"), c("p_heatmap_cruce", "Mapa de calor"), c("p_tabla_indicadores", "De indicadores")),
    .forma("lineas", "comparadas", "Líneas",
           "Una línea por serie, con un punto en cada medición o nivel.",
           c("p_serie_temporal", "Por medición"), c("p_lineas_nivel", "Por nivel")),
    .forma("lugar", "lugar", "Barras con lugar",
           "Las opciones de la primera a la última, con el lugar en que las puso cada persona o su posición promedio.",
           c("p_ranking", "Barras con lugar")),
    .forma("histograma", "distribuciones", "Histograma",
           "Las respuestas numéricas repartidas en intervalos, con una barra por intervalo.",
           c("p_histograma", "Histograma")),
    .forma("caja", "distribuciones", "Caja y media",
           "La caja con los cuartiles y los bigotes, o el promedio con su rango, uno por grupo.",
           c("p_boxplot", "Caja"), c("p_media_rango", "Media con rango")),
    .forma("cifra", "distribuciones", "Cifra",
           "Una cifra grande con su rótulo, sola o al lado de la misma cifra en cada grupo.",
           c("p_cifra", "Cifra"), c("p_numerico", "Cifra por grupo")),
    .forma("mapa", "mapa", "Mapa",
           "Las áreas pintadas según su cifra, con la lista de áreas al costado.",
           c("p_mapa_distribucion", "Encuestados por área"), c("p_mapa_resultado_distrital", "Resultado por área")),
    .forma("citas", "abiertas", "Citas",
           "De tres a cinco respuestas textuales, sin atribución.",
           c("p_citas", "Citas")),
    .forma("nube", "abiertas", "Nube de palabras",
           "Las palabras de las respuestas abiertas, más grandes cuanto más se repiten.",
           c("p_nube_palabras", "Nube de palabras")),
    .forma("puntos_publico", "sintesis", "Puntos por público",
           "Una fila por público y un punto por pregunta en su Top Two Box, con la mediana del público.",
           c("p_panorama", "Puntos por público")),
    .forma("altas_bajas", "sintesis", "Más altas y más bajas",
           "Las preguntas más altas y las más bajas de un público, en dos columnas, con su barra y su cifra.",
           c("p_fortalezas", "Más altas y más bajas")),
    .forma("radar", "especiales", "Radar",
           "Un eje por pregunta y un polígono por público, con su tabla al costado.",
           c("p_radar", "Radar")),
    .forma("cuadrantes", "especiales", "Cuadrantes",
           "Un punto por tema o por grupo con dos cifras, una por eje; dos líneas lo reparten en cuatro cuadrantes.",
           c("p_matriz_cuadrantes", "Por temas"), c("p_cuadrantes_indicadores", "Por indicadores")),
    .forma("cobertura", "especiales", "Cobertura de la muestra",
           "Por público o por categoría, los casos logrados frente al padrón o al universo.",
           c("p_cobertura", "Por públicos"))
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
