# Peso de los resultados de bloque en la estimación del archivo HTML único (lo usa
# `.tablero_html_unico_estimar_resumen`, dashboard_tablero_html_unico.R; los mapas tienen
# su propia cuenta en dashboard_tablero_html_unico_mapas.R).
#
# Un resultado no pesa lo mismo en todos los bloques. Con 1.5 kB fijos por resultado la
# estimación quedaba corta en un tablero con baterías: medido el 2026-12-08 en el estudio
# sintético de servicio educativo (612 casos, 24 estados, 4 páginas), el JSON de cada
# resultado pesaba
#   barras o dona de 3 opciones          767 a 773 bytes
#   múltiple de 7, ranking de 6           1.3 a 1.7 kB
#   cruce de 5 opciones por 3 grupos      3.0 kB
#   escala o radar de 6 preguntas x 5     7.5 kB
#   mapa de calor de 6 x 5 por 3 grupos   18.9 kB
#   líneas de 4 x 5 por 6 grupos          22.4 kB
# es decir, de 190 a 256 bytes por celda (opción por grupo por pregunta) más unos 100 por
# pregunta del bloque. Y los archivos de "Comparar por" de cada página (datos/_comparar/,
# dashboard_tablero_paquete_comparar_pagina.R) no se contaban: sumaban 573 kB de 2.48 MB.
#
# Un resultado se estima entonces como
#   (1 + preguntas) * TABLERO_HTML_BYTES_POR_PREGUNTA_RESULTADO + celdas * TABLERO_HTML_BYTES_POR_CELDA_RESULTADO
# con `preguntas` = las del bloque si son más de una (o sus ítems, en una fila de cifras) y
# `celdas` = la suma de las opciones de cada pregunta, por los grupos del cruce si lo tiene.
# Una pregunta sin opciones en el instrumento (un histograma, una numérica) cuenta
# `TABLERO_HTML_OPCIONES_SIN_INSTRUMENTO`; un promedio, una media o un conteo, una celda. Un
# bloque sin consulta (la ficha técnica) pesa `TABLERO_HTML_BYTES_POR_RESULTADO`. Las
# constantes quedan en el extremo alto: la estimación tiene que avisar antes, no después.

TABLERO_HTML_BYTES_POR_PREGUNTA_RESULTADO <- 250
TABLERO_HTML_BYTES_POR_CELDA_RESULTADO <- 230

# Opciones de una pregunta para la cuenta de celdas.
.tablero_html_opciones_resultado <- function(inst, medida, variable) {
  if (!isTRUE(medida %in% c("frecuencia", "multiple", "cruce", "tramos"))) return(1L)
  k <- .tablero_html_opciones_de(inst, variable)   # dashboard_tablero_html_unico_mapas.R
  if (is.na(k)) TABLERO_HTML_OPCIONES_SIN_INSTRUMENTO else k
}

#' Bytes estimados del resultado de un bloque en un estado
#' @param inst Instrumento de la base del bloque (`.tablero_html_instrumento`) o NULL.
#' @keywords internal
.tablero_html_bytes_resultado <- function(bloque, inst) {
  q <- bloque$consulta
  if (is.null(q)) return(TABLERO_HTML_BYTES_POR_RESULTADO)
  grupos <- if (is.null(q$cruce)) 1L else {
    k <- .tablero_html_opciones_de(inst, q$cruce)
    if (is.na(k)) TABLERO_HTML_OPCIONES_SIN_INSTRUMENTO else k
  }
  items <- q$items %||% list()
  if (length(items)) {
    celdas <- sum(vapply(items, function(it) {
      v <- as.character(unlist(it$variables))[1]
      as.numeric(if (is.na(v) || identical(it$medida, "conteo")) 1L else .tablero_html_opciones_resultado(inst, it$medida, v))
    }, numeric(1)))
    return((1 + length(items)) * TABLERO_HTML_BYTES_POR_PREGUNTA_RESULTADO + celdas * grupos * TABLERO_HTML_BYTES_POR_CELDA_RESULTADO)
  }
  vars <- as.character(unlist(q$variables))
  if (!length(vars)) return(TABLERO_HTML_BYTES_POR_RESULTADO)
  celdas <- sum(vapply(vars, function(v) as.numeric(.tablero_html_opciones_resultado(inst, q$medida, v)), numeric(1)))
  preguntas <- if (length(vars) > 1L) length(vars) else 0L
  (1 + preguntas) * TABLERO_HTML_BYTES_POR_PREGUNTA_RESULTADO + celdas * grupos * TABLERO_HTML_BYTES_POR_CELDA_RESULTADO
}

#' Bytes estimados de los resultados de bloque del plan, sin los mapas
#'
#' Recorre cada archivo de datos de las páginas (`plan`) y de los recorridos (`escenas`,
#' `.tablero_paquete_escenas_plan`); un bloque de mapa con territorio queda fuera (se cuenta en
#' `.tablero_html_resultados_mapa`). Un id que no es de ningún bloque del documento pesa
#' `TABLERO_HTML_BYTES_POR_RESULTADO`.
#' @return `list(n, bytes)`.
#' @keywords internal
.tablero_html_resultados_bytes <- function(s, documento, plan, activa, escenas = list()) {
  con_graficos <- .tablero_documento_con_graficos(documento)   # dashboard_tablero_escenas.R
  por_id <- list()
  for (p in con_graficos$paginas) for (b in p$bloques) por_id[[b$id]] <- list(bloque = b, pagina = p)
  memo <- new.env(parent = emptyenv())
  inst_de <- function(base) {
    k <- paste0("b:", base %||% "")
    if (!exists(k, envir = memo, inherits = FALSE)) assign(k, .tablero_html_instrumento(s, base), envir = memo)
    get(k, envir = memo, inherits = FALSE)
  }
  n <- 0L; bytes <- 0
  ids <- c(unlist(lapply(plan$paginas, function(pg) lapply(pg$archivos, `[[`, "ids"))),
           unlist(lapply(escenas, function(pl) lapply(pl$archivos, `[[`, "ids"))))
  for (id in as.character(ids)) {
    x <- por_id[[id]]
    if (is.null(x)) { n <- n + 1L; bytes <- bytes + TABLERO_HTML_BYTES_POR_RESULTADO; next }
    if (.tablero_geo_es_mapa(x$bloque) && !is.null(.tablero_territorio_del_bloque(documento, x$pagina, x$bloque, activa))) next
    n <- n + 1L
    bytes <- bytes + .tablero_html_bytes_resultado(x$bloque, inst_de(.tablero_base_de_bloque(documento, x$pagina, x$bloque, activa) %||% activa))
  }
  list(n = n, bytes = bytes)
}

#' Bytes estimados de los archivos de "Comparar por" de cada página
#'
#' Cada parte del plan (`.tablero_paquete_comparar_pagina_plan`) es el bloque partido por la
#' pregunta de comparar: se estima como un resultado con ese cruce.
#' @keywords internal
.tablero_html_comparar_pagina_bytes <- function(s, documento, plan_comparar, activa) {
  total <- 0
  for (cm in plan_comparar) {
    for (x in cm$partes) {
      inst <- .tablero_html_instrumento(s, .tablero_base_de_bloque(documento, cm$pagina, x$bloque, activa) %||% activa)
      total <- total + .tablero_html_bytes_resultado(x$bloque, inst)
    }
  }
  total
}
