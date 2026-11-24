# Peso de los resultados de mapa en la estimación del archivo HTML único (defecto R19;
# lo usa `.tablero_html_unico_estimar_resumen`, dashboard_tablero_html_unico.R).
#
# Un resultado de mapa no pesa como el de un bloque común (1.5 kB): trae una celda por
# opción de la pregunta y por categoría de la variable territorial (el cruce entero) y
# una entrada por área. Medido el 2026-11-24 en acnur_acg con 6 distritos, por estado
# (detalle en el reporte de la tanda):
#   celda del cruce          183 a 188 bytes (A7_trust: 30 celdas, 5,652 B; D1_information:
#                            54 celdas, 10,159 B); de cobertura, 173
#   entrada de un área       unos 305 bytes con sus opciones, orden y cuentas
#   resto del resultado      unos 220 bytes (avisos, cifra, base)
# Un resultado de mapa se estima entonces como
#   TABLERO_HTML_BYTES_MAPA_FIJO + categorias * (TABLERO_HTML_BYTES_POR_AREA + opciones * TABLERO_HTML_BYTES_POR_CELDA_MAPA)
# con `opciones` = 1 en uno de cobertura o de promedio, y las constantes en el extremo
# alto (rótulos largos de departamento, cifras con todos sus decimales). Las categorías y
# las opciones salen del instrumento que la sesión ya preparó; si no está, del
# territorio declarado y de `TABLERO_HTML_OPCIONES_SIN_INSTRUMENTO`, que queda por encima.

TABLERO_HTML_BYTES_MAPA_FIJO <- 400
TABLERO_HTML_BYTES_POR_AREA <- 340
TABLERO_HTML_BYTES_POR_CELDA_MAPA <- 200
TABLERO_HTML_OPCIONES_SIN_INSTRUMENTO <- 12L

# Opciones de la lista de una pregunta en un instrumento (NA si no se encuentra).
.tablero_html_opciones_de <- function(inst, var) {
  if (is.null(var) || is.null(inst)) return(NA_integer_)
  # Las listas de Analítica, las mismas que lee el resolver; si no, survey y choices.
  entrada <- tryCatch(.freq_orders_entry(inst$orders_list, var), error = function(e) NULL)
  if (!is.null(entrada) && length(entrada$names)) return(length(entrada$names))
  sv <- inst$survey
  ch <- inst$choices
  if (!is.data.frame(sv) || !is.data.frame(ch) || is.null(var) || !all(c("type", "name") %in% names(sv))) return(NA_integer_)
  i <- match(var, as.character(sv$name))
  if (is.na(i)) return(NA_integer_)
  partes <- strsplit(trimws(as.character(sv$type[[i]])), "\\s+")[[1]]
  if (length(partes) < 2L || !partes[[1]] %in% c("select_one", "select_multiple")) return(NA_integer_)
  col <- intersect(c("list_name", "list name"), names(ch))
  if (!length(col)) return(NA_integer_)
  n <- sum(as.character(ch[[col[[1]]]]) == partes[[2]], na.rm = TRUE)
  if (n > 0L) as.integer(n) else NA_integer_
}

# Instrumento de una base que la sesión ya tiene preparado, o NULL (no prepara nada).
.tablero_html_instrumento <- function(s, base) {
  s2 <- tryCatch(session_get(s$id, required = FALSE), error = function(e) NULL) %||% s
  for (fuentes in list(s2$analitica_rp_inst_sources, s2$rp_inst_sources)) {
    if (!length(fuentes)) next
    inst <- if (!is.null(base) && !is.null(fuentes[[base]])) fuentes[[base]] else if (is.null(base)) fuentes[[1]] else NULL
    if (!is.null(inst)) return(inst)
  }
  NULL
}

#' Bytes estimados de un resultado de mapa en un estado
#' @param territorio Territorio de la base del bloque (`.tablero_territorio_del_bloque`).
#' @keywords internal
.tablero_html_bytes_mapa <- function(bloque, territorio, inst) {
  cats <- .tablero_html_opciones_de(inst, territorio$variable)
  if (is.na(cats)) cats <- length(territorio$ambitos)
  forma <- .tablero_geo_forma(bloque, territorio$variable)   # dashboard_tablero_geo.R
  opciones <- if (identical(forma, "cobertura") || identical(bloque$consulta$medida, "promedio")) 1L else {
    k <- .tablero_html_opciones_de(inst, as.character(unlist(bloque$consulta$variables))[1])
    if (is.na(k)) TABLERO_HTML_OPCIONES_SIN_INSTRUMENTO else k
  }
  TABLERO_HTML_BYTES_MAPA_FIJO + cats * (TABLERO_HTML_BYTES_POR_AREA + opciones * TABLERO_HTML_BYTES_POR_CELDA_MAPA)
}

#' Resultados de mapa del plan: cuántos son y cuánto pesan
#'
#' Recorre cada archivo de datos del plan: un bloque de mapa (o de áreas ordenadas) con
#' territorio en su base cuenta por `.tablero_html_bytes_mapa`; los demás quedan para la
#' cuenta común de resultados.
#' @return `list(n, bytes)`.
#' @keywords internal
.tablero_html_resultados_mapa <- function(s, documento, plan, activa) {
  n <- 0L; bytes <- 0
  for (k in seq_along(documento$paginas)) {
    p <- documento$paginas[[k]]
    por_id <- stats::setNames(p$bloques, vapply(p$bloques, `[[`, "", "id"))
    for (a in plan$paginas[[k]]$archivos) for (id in a$ids) {
      b <- por_id[[id]]
      if (is.null(b) || !.tablero_geo_es_mapa(b)) next
      terr <- .tablero_territorio_del_bloque(documento, p, b, activa)   # dashboard_tablero_paquete_bases.R
      if (is.null(terr)) next
      inst <- .tablero_html_instrumento(s, .tablero_base_de_bloque(documento, p, b, activa) %||% activa)
      n <- n + 1L
      bytes <- bytes + .tablero_html_bytes_mapa(b, terr, inst)
    }
  }
  list(n = n, bytes = bytes)
}
