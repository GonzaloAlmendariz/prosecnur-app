# =============================================================================
# lamina_escala_partir_por_tarjetas.R — la batería se parte para que quepan todas sus tarjetas de diferencias
# =============================================================================
#
# Las tarjetas de una batería van ancladas a sus premisas, en una columna a la derecha. Cuando no caben todas en el alto
# de la lámina, el motor deja las principales y avisa (`.lam_tarjetas_anclar_cascada`): el gráfico nunca se achica por
# las tarjetas. En CCSS Perfil 2026-II la lámina de IA generativa mostraba tres de cuatro diferencias y el Word, que no
# tiene ese límite, las cuatro (Gonzalo, 2026-11-25: "deja PPT y Word iguales").
#
# Con `meta$tarjetas_diferencias$partir_lamina = TRUE` la lámina declara que prefiere una lámina más a una tarjeta
# menos: las premisas se reparten en las láminas "(cont.)" que hagan falta para que las tarjetas de cada una quepan.
# Sin la opción nada cambia. Una premisa sola con más tarjetas de las que caben no se puede partir: sigue el camino de
# siempre, con su aviso.

#' ¿Caben en el panel las tarjetas de estas premisas? Sin tarjetas, sí
#' @param premisas Premisas de una parte (`.lam_escala_premisas`).
#' @param op La opción `prosecnur.lam_escala_tarjetas` con `filas`, `altos` (uno por tarjeta, en el orden de `filas`) y
#'   `alto_panel`.
#' @keywords internal
.lam_escala_tarjetas_caben <- function(premisas, op, sep = 0.12) {
  textos <- .lam_arriba_norm(vapply(premisas, function(p) as.character(p$texto %||% "")[1], ""))
  a <- op$altos[.lam_arriba_norm(op$filas) %in% textos]
  !length(a) || sum(a) + sep * (length(a) - 1L) <= op$alto_panel + 1e-6
}

#' Reparte las partes de la escala para que las tarjetas de cada una quepan junto a sus premisas
#'
#' Cada parte que no cabe se corta en el menor número de trozos consecutivos en que sí caben, equilibrando el número de
#' premisas. No reordena ni junta partes: las que ya cabían quedan como estaban.
#' @param partes Lista de partes de `.lam_escala_partir()`.
#' @return Lista de partes, igual o más larga.
#' @keywords internal
.lam_escala_partir_por_tarjetas <- function(partes) {
  op <- getOption("prosecnur.lam_escala_tarjetas")
  if (!is.list(op) || !isTRUE(op$partir) || !length(op$altos) || !isTRUE(is.finite(op$alto_panel))) return(partes)
  out <- list()
  for (pp in partes) {
    n <- length(pp)
    if (n <= 1L || .lam_escala_tarjetas_caben(pp, op)) { out <- c(out, list(pp)); next }
    corte <- NULL
    for (k in 2:n) {
      mejor_v <- Inf
      for (cs in utils::combn(n - 1L, k - 1L, simplify = FALSE)) {
        ix <- findInterval(seq_len(n), cs + 1L) + 1L
        trozos <- unname(split(pp, ix))
        if (!all(vapply(trozos, .lam_escala_tarjetas_caben, TRUE, op = op))) next
        v <- max(lengths(trozos)) - min(lengths(trozos))
        if (v < mejor_v) { mejor_v <- v; corte <- trozos }
      }
      if (!is.null(corte)) break
    }
    out <- c(out, if (is.null(corte)) list(pp) else corte)
  }
  out
}
