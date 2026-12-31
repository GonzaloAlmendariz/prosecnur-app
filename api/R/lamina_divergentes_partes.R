# Divergentes con más de ocho afirmaciones, repartidas en láminas con la misma escala.
#
# Una lámina lleva hasta ocho afirmaciones con su barra y sus cifras. Con más, la lámina entera caía al gráfico de ggplot:
# barras de 0.15 in con la cifra blanca más alta que la barra. Ahora se reparten en láminas parejas, con el mismo largo
# por punto porcentual en todas.

#' Láminas en que se reparte una divergente del recetario: una especificación por lámina, o `NULL` si no cabe
#' @keywords internal
.lam_divergentes_laminas <- function(espec) {
  if (isTRUE(.lam_divergentes_cabe(espec))) return(list(espec))
  n <- length(espec$filas); if (identical(espec$estilo, "resumen") || n < 2L || NROW(espec$unidades) != n) return(NULL)
  neu <- which(espec$categorias$lado == "neu"); mitad <- if (length(neu)) rowSums(espec$unidades[, neu, drop = FALSE]) / 2 else 0
  espec$lados <- c(max(espec$total_neg + mitad, 1), max(espec$total_pos + mitad, 1))
  for (k in 2:4) {
    partes <- unname(lapply(split(seq_len(n), .lam_reparto_parejo(n, k)), function(i) .lam_divergentes_corte(espec, i, n)))
    if (all(vapply(partes, .lam_divergentes_cabe, TRUE))) return(partes)
  }
  NULL
}

#' Las afirmaciones `i` de una divergente de `n`
#' @keywords internal
.lam_divergentes_corte <- function(espec, i, n) {
  for (cc in setdiff(names(espec), c("categorias", "orden_neg", "orden_pos", "lados", "colores"))) {
    v <- espec[[cc]]
    if (is.matrix(v) && nrow(v) == n) espec[[cc]] <- v[i, , drop = FALSE] else if (is.null(dim(v)) && length(v) == n) espec[[cc]] <- v[i]
  }
  espec
}
