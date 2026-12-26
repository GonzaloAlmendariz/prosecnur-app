# La pregunta que dice a qué público pertenece cada caso, en un estudio con varios públicos. Con ella abre la desagregación
# de Indicadores: el conjunto reúne públicos con otra población y otra tasa, y la diferencia entre ellos es lo primero que
# se busca. La cifra del conjunto no cambia: va sin ponderar (decisión de Gonzalo, 24-12-2026).

#' Públicos que el estudio declara en Monitoreo o, si no los hay, en Cálculo de muestra
#' @noRd
.analitica_publicos_del_estudio <- function(s) {
  nombres <- function(xs) {
    x <- unlist(lapply(xs %||% list(), function(u) if (is.list(u)) as.character(u$actor %||% "")[1]))
    unique(x[!is.na(x) & nzchar(trimws(x))])
  }
  unidades <- nombres(s$monitoreo_config$monitoreo_profile$units)
  if (length(unidades) >= 2L) unidades else nombres(s$calc_muestra_estudio$componentes)
}

#' Variable de opción única cuyas opciones son los públicos del estudio, o "" si no hay una sola
#'
#' Es el valor inicial de un selector: con dos candidatas o con un solo público no se elige ninguna.
#' @param variables Lista de `/api/analitica/data-review`.
#' @noRd
.analitica_variable_de_publico <- function(s, variables) {
  publicos <- .monitoreo_text_key(.analitica_publicos_del_estudio(s))
  if (length(publicos) < 2L) return("")
  es <- vapply(variables, function(v) {
    if (!identical(v$tipo_xlsform, "select_one") || !isTRUE(v$included) || length(v$opciones) < 2L) return(FALSE)
    texto <- function(campo) .monitoreo_text_key(vapply(v$opciones, function(o) as.character(o[[campo]] %||% "")[1], character(1)))
    all(texto("label") %in% publicos | texto("code") %in% publicos)
  }, logical(1))
  if (sum(es) != 1L) return("")
  as.character(variables[[which(es)]]$name)
}
