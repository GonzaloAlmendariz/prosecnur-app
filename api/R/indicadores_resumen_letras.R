# =============================================================================
# Letras de diferencias significativas entre columnas (ADR 0153 §4), F1.3
# =============================================================================
#
# Una regla para todo (Gonzalo, 2026-12-01): un indicador lleva las mismas
# letras que la tabla de Cruces sobre la misma data. Aquí no se calcula ninguna
# prueba: se delega en la regla de significancia del estudio, la misma que lee
# Cruces (ADR 0127/0128):
#   - porcentaje: `.cruces_tabla_letras` (reporte_cruces_tabla.R), la misma
#     llamada que la subtabla de letras de una pregunta de opción única, con el
#     valor por caso como la opción "1" de una variable 1/0; da las letras y la
#     nota al pie de la tabla;
#   - promedio y neto: `.cruces_sig_medias` (cruces_significancia.R) con los
#     estadísticos de `.dim_weighted_stats`, como las letras de medias de
#     Cruces; el neto se prueba como el promedio de su valor por caso (1, 0, -1)
#     porque Cruces no tiene una regla propia para el neto.
#
# Dónde hay letras lo decide `indicadores_resumen`: solo en porcentaje, neto y
# promedio, nunca el total contra sus grupos, sin letras en un cruce de
# respuesta múltiple y sin las columnas cuya cifra no se publica (sus casos no
# entran a la prueba; la regla las marca ".b").

INDICADORES_LETRAS_ALPHA <- 0.05

# Columnas auxiliares de la prueba de proporciones; no chocan con una variable
# de XLSForm, que empieza con letra o guion bajo.
.INDICADORES_LETRAS_VALOR <- "..indicador_valor"
.INDICADORES_LETRAS_GRUPO <- "..indicador_grupo"

.indicadores_letras_proporcion <- function(data, y, grupo, grupos, significancia) {
  df <- data
  df[[.INDICADORES_LETRAS_VALOR]] <- ifelse(is.na(y), NA_character_, ifelse(y == 1, "1", "0"))
  df[[.INDICADORES_LETRAS_GRUPO]] <- grupo
  estr <- stats::setNames(list(list(codes = grupos, labels = grupos)), .INDICADORES_LETRAS_GRUPO)
  r <- .cruces_tabla_letras(df, .INDICADORES_LETRAS_VALOR, tp = "so", opciones = c("1", "0"),
                            codes_row = c("1", "0"), estratos = estr, CRUZAR_CON = .INDICADORES_LETRAS_GRUPO,
                            sig_spec = .cruces_significancia_normalizar(.sig_spec_vigente(significancia)),
                            alpha = INDICADORES_LETRAS_ALPHA, weight_col = "peso", repeat_design = NULL,
                            dic_vars = NULL, labels_override = NULL)
  bloque <- r$bloques[[.INDICADORES_LETRAS_GRUPO]]
  # `comparar_columnas_sig` arma la cadena con un espacio inicial (" B"); el contenido es el mismo.
  list(letras = trimws(as.character(bloque$letras["1", ])), nota = r$nota)
}

.indicadores_letras_media <- function(data, y, grupo, grupos, significancia) {
  spec <- .cruces_significancia_normalizar(.sig_spec_vigente(significancia))
  w <- get_pesos(data, "peso")
  dis <- if (identical(spec$metodo, "diseno")) .cruces_sig_diseno_base(data, spec, weight_col = "peso") else NULL
  masks <- lapply(grupos, function(g) !is.na(grupo) & grupo == g)
  st <- lapply(masks, function(m) .dim_weighted_stats(y, w, m))
  fila <- function(k) matrix(vapply(st, `[[`, numeric(1), k), nrow = 1, dimnames = list(NULL, grupos))
  cmp <- .cruces_sig_medias(y, w, masks, fila("mean"), fila("n"), fila("sd"), spec, dis, alpha = INDICADORES_LETRAS_ALPHA)
  metodo <- if (is.null(dis)) "welch" else if (isTRUE(dis$ok)) "diseno" else "descriptivo"
  nota <- .cruces_sig_nota(spec, alpha = INDICADORES_LETRAS_ALPHA, metodos = metodo,
                           razones = (dis %||% list())$reason %||% character(0),
                           solitario = isTRUE(cmp$solitario), ponderado = .cruces_sig_ponderado(data, "peso"),
                           tipo = "media")
  list(letras = trimws(as.character(cmp$letras)), nota = nota)
}

#' Letras de las columnas de un cruce con la regla de significancia del estudio
#'
#' @param data data del grupo de casos (con `peso` si hay ponderación).
#' @param y valor por caso (1/0 en un porcentaje, 1/0/-1 en un neto, número en
#'   un promedio); NA en los casos que no entran a la prueba.
#' @param grupo columna de cada caso (código del cruce, de respuesta única).
#' @param grupos códigos de las columnas, en orden.
#' @param proporcion TRUE para un porcentaje.
#' @param significancia configuración de Cruces del estudio
#'   (`analitica_config$cruces$significancia`); la regla vigente del estudio
#'   manda sobre ella (`.sig_spec_vigente`).
#' @return `list(letras, nota)`: una cadena de letras por columna, como en
#'   Cruces ("B", "B C", "" o ".b"), y la nota al pie de la tabla.
#' @keywords internal
indicadores_letras <- function(data, y, grupo, grupos, proporcion, significancia = NULL) {
  if (length(grupos) < 2L) return(list(letras = rep("", length(grupos)), nota = NULL))
  if (isTRUE(proporcion)) {
    .indicadores_letras_proporcion(data, y, grupo, grupos, significancia)
  } else {
    .indicadores_letras_media(data, y, grupo, grupos, significancia)
  }
}
