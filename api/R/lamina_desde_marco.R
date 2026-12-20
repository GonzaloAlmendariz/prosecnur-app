# =============================================================================
# lamina_desde_marco.R — los gráficos que salieron del marco ggplot y ahora se dibujan con piezas nativas
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT en piezas nativas. La serie de varias mediciones, el
# histograma por grupos y la nube de palabras iban como ggplot convertido por rvg dentro del marco del recetario
# (lamina_marco.R). Cada uno tiene ahora su lámina; el compositor los reconoce por su tipo y los despacha aquí.

.LAM_TIPOS_DESDE_MARCO <- c("serie_lineas", "histograma_grupos", "nube")

#' Despacho de las láminas nativas que reemplazan al marco ggplot
#' @keywords internal
.lam_laminas_desde_marco <- function(doc, espec, ...) {
  f <- switch(espec$tipo, serie_lineas = .lam_laminas_serie_lineas, histograma_grupos = .lam_laminas_histograma_grupos,
              nube = .lam_laminas_nube)
  f(doc, espec, ...)
}
