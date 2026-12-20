# =============================================================================
# graficos_base_escrita_multiple.R: base escrita con el total de la muestra en una lámina de opción múltiple
# =============================================================================
#
# Demo DCI (19-12-2026): el plan trae en 39 de 46 láminas la base escrita "Base: 2,614 encuestas", el total de la
# muestra. En una pregunta de opción múltiple los porcentajes se calculan sobre quienes marcaron alguna opción
# (`freq_table_spss`, 2,599 casos) y el Dashboard dice "Base: 2,599 casos que marcaron alguna opción". La lámina
# mostraba una cifra que no es el denominador de lo dibujado y el PPT y el tablero no coincidían.
#
# Decisión de Gonzalo (19-12-2026): en opción múltiple la base es quienes marcaron alguna opción, en el PPT igual que en
# el Dashboard. Una base escrita a mano sigue mandando, salvo en este caso: si su cifra es el total de la fuente y la
# pregunta es de opción múltiple con casos que no marcaron nada, la cifra se reemplaza por la de quienes marcaron alguna.
# El resto del texto (formato, sufijo) queda como lo escribió el analista. Con cruce, filtro o más de un gráfico en la
# lámina no se toca: la base escrita puede describir otra cosa.

#' Cifra de un entero con los formatos con que se escribe en una base ("2,614" o "2614")
#' @keywords internal
.graficos_base_escrita_formas <- function(n) {
  unique(c(formatC(n, format = "d", big.mark = ","), as.character(n)))
}

#' La lámina con la base escrita corregida a quienes marcaron alguna opción, si corresponde
#' @param cache Environment por pedido (`.graficos_formato_base_semantica`).
#' @keywords internal
.graficos_base_escrita_multiple_lamina <- function(sid, slide, base_activa = "default", cache = new.env(parent = emptyenv())) {
  if (!is.list(slide) || !is.list(slide$payload)) return(slide)
  payload <- slide$payload
  escrita <- payload$base
  if (!is.character(escrita) || length(escrita) != 1L || is.na(escrita) || !nzchar(trimws(escrita))) return(slide)
  slots <- .graficos_acnur_graficos_de(payload)
  if (length(slots) != 1L) return(slide)
  args <- payload[[slots]]$args %||% list()
  refs <- unique(c(.graficos_collect_strings(args$var), .graficos_collect_strings(args$vars)))
  if (length(refs) != 1L || length(args$cruces %||% NULL) || length(args$filtros %||% NULL)) return(slide)
  sem <- tryCatch(.graficos_formato_base_semantica(sid, refs[[1]], base_activa, cache), error = function(e) NULL)
  if (!.graficos_formato_base_multiple(sem)) return(slide)
  marcaron <- suppressWarnings(as.integer(sem$n_base %||% NA_integer_)[1])
  partes <- .graficos_ref_parts(refs[[1]])
  fuente <- if (nzchar(partes$source)) partes$source else .graficos_scalar_chr(base_activa, "default")
  total <- NROW((cache[[paste0("ctx:", fuente)]] %||% list())$ctx$data)
  if (is.na(marcaron) || marcaron <= 0L || !total || marcaron >= total) return(slide)
  # La cifra de la base es el primer número del texto ("Base: 2,614 encuestas"); otro número ("4 menciones") no se toca.
  primero <- regmatches(escrita, regexpr("[0-9][0-9,.]*[0-9]|[0-9]", escrita))
  if (!length(primero) || !(primero %in% .graficos_base_escrita_formas(total))) return(slide)
  nueva <- formatC(marcaron, format = "d", big.mark = if (grepl(",", primero, fixed = TRUE)) "," else "")
  slide$payload$base <- sub(primero, nueva, escrita, fixed = TRUE)
  slide
}

#' Aplica `.graficos_base_escrita_multiple_lamina` a todas las láminas de un plan
#' @keywords internal
.graficos_base_escrita_multiple_plan <- function(sid, plan, base_activa = "default") {
  if (!is.list(plan$slides) || !length(plan$slides)) return(plan)
  cache <- new.env(parent = emptyenv())
  plan$slides <- lapply(plan$slides, function(s) .graficos_base_escrita_multiple_lamina(sid, s, base_activa, cache))
  plan
}
