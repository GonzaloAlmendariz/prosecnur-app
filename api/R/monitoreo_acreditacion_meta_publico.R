# Mínimo esperado por público del informe de acreditación.
#
# El mínimo de cada público puede declararse en dos sitios: en el perfil de
# monitoreo (`unit$minimum`, que llega al resumen como `Mínimo`) o en las metas
# de la configuración (`config$goals`, filtro por público). La vista previa de
# Salidas (`tarjetasDeAvance.ts`, `advanceCardsFromRows`) usa la primera y, si
# falta, la segunda. El modelo del PDF solo leía la primera: en un estudio que
# declaró sus mínimos en las metas (DCI 2026), el PDF salía sin "Mínimo
# esperado" aunque "Incluir metas" estuviera encendido y la vista previa los
# mostrara. Esta función es la misma lectura para el motor.

.mamp_clave <- function(x) {
  x <- as.character(x %||% "")
  x[is.na(x)] <- ""
  sin_tildes <- iconv(enc2utf8(x), from = "UTF-8", to = "ASCII//TRANSLIT", sub = "")
  sin_tildes[is.na(sin_tildes)] <- x[is.na(sin_tildes)]
  # TRANSLIT de macOS deja la tilde como carácter suelto ("'a"); se descarta.
  tolower(trimws(gsub("[\"'`^~]", "", sin_tildes)))
}

#' Mínimo por público: el del perfil y, si falta, el de `config$goals`.
#'
#' @param publicos nombres de los públicos (columna `Unidad` del resumen).
#' @param minimo_perfil mínimos leídos del perfil, alineados con `publicos`.
#' @param goals `config$goals`: lista de `list(filters = list(actor = ...), meta = n)`.
#' @return entero por público, `NA` si ninguna de las dos fuentes lo declara.
#' @noRd
monitoreo_acreditacion_meta_por_publico <- function(publicos, minimo_perfil = NULL, goals = list()) {
  publicos <- as.character(publicos %||% character(0))
  n <- length(publicos)
  perfil <- suppressWarnings(as.numeric(minimo_perfil %||% rep(NA_real_, n)))
  if (length(perfil) != n) perfil <- rep(NA_real_, n)
  meta <- ifelse(is.finite(perfil) & perfil > 0, perfil, NA_real_)
  if (!n || !length(goals)) return(as.integer(meta))
  if (is.data.frame(goals)) goals <- lapply(seq_len(nrow(goals)), function(i) as.list(goals[i, , drop = FALSE]))
  claves <- .mamp_clave(publicos)
  for (g in goals) {
    if (!is.list(g)) next
    valor <- suppressWarnings(as.numeric(unlist(g$meta %||% NA))[1])
    if (!is.finite(valor) || valor <= 0) next
    # Misma regla que la vista previa: la meta se cuelga del público que nombra
    # cualquiera de sus filtros.
    filtros <- .mamp_clave(unlist(g$filters %||% list(), use.names = FALSE))
    filtros <- filtros[nzchar(filtros)]
    if (!length(filtros)) next
    cae <- is.na(meta) & claves %in% filtros
    meta[cae] <- valor
  }
  as.integer(meta)
}
