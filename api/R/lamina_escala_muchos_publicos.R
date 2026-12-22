# Una afirmación comparada entre ocho o nueve públicos (Gonzalo, 2026-12-20: "Hasta 9 en una lámina").
#
# Es la única excepción a las normas del reparto (lamina_escala_reparto.R): la barra mide 0.95 cm en vez de 1.12
# (`ppt.composicion.reparto.publicos`), la leyenda puede bajar hasta quedar junto a "Base:" y, solo con nueve, las cifras
# chicas van a un punto del mínimo legible (`cifra_minimo`) porque a su tamaño normal no entran entre dos barras. Las cifras
# de dentro de la barra y las del Top Two Box conservan el suyo. Con siete públicos o menos no cambia nada.

#' Opciones de la lámina para una afirmación con ocho o nueve públicos, o una lista vacía
#' @param premisas Premisas de la escala (`.lam_escala_premisas`).
#' @return Las opciones anteriores, para `on.exit(options(...))`.
#' @keywords internal
.lam_escala_muchos_publicos <- function(premisas) {
  if (length(premisas) != 1L) return(list())
  n <- length(premisas[[1]]$filas)
  if (n < .std_comp("reparto", "publicos", "desde") || n > .MULTIAPILADAS_MAX_PUBLICOS_PREMISA) return(list())
  if (!any(vapply(premisas[[1]]$filas, function(fl) nzchar(fl$actor %||% ""), TRUE))) return(list())
  previo <- getOption("prosecnur.letra_desplazo") %||% list()
  if (n >= 9L) {
    d <- previo$ppt %||% list(); minimo <- .std_valor("ppt", "tipografia", "cifra_minimo") + 1
    d$cifra_fuera <- (d$cifra_fuera %||% 0) - max(0, .std_pt("cifra_fuera") - minimo)
    previo$ppt <- d
  }
  options(prosecnur.letra_desplazo = previo, prosecnur.lam_piso_leyenda_extra = 10)   # se recorta a su tope
}
