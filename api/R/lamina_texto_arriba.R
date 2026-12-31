# =============================================================================
# lamina_texto_arriba.R — un gráfico con texto al lado que no cabe ahí: el texto pasa arriba, a todo el ancho
# =============================================================================
#
# "Gráfico y texto a la derecha" deja al gráfico algo más de la mitad de la lámina. Un radar con su tabla o una comparación
# de varios públicos no caben en ese ancho y salían achicados, con letra de 7 u 8 pt y media lámina vacía debajo. La letra
# no baja de ahí: el texto pasa a la franja de arriba, la de "Gráfico con narrativa", y el gráfico toma todo el ancho con
# sus medidas de siempre.

#' Escala por debajo de la cual un gráfico achicado junto a su texto ya no se lee (12 pt quedan en menos de 10)
#' @keywords internal
.lam_texto_lado_escala_min <- function() .std_comp("texto_lado", "escala_min")

#' La lámina de un gráfico con texto al lado, con el texto arriba
#'
#' @param base Base que la lámina iba a escribir al pie.
#' @return El documento con la lámina, o `NULL` si el gráfico se lee junto a su texto, si el analista pidió "Una sola
#'   lámina" o si el texto pasa de tres líneas a todo el ancho.
#' @keywords internal
.lam_texto_arriba <- function(doc, tipo, p, el, slide, titulo_de_var = NULL, base = NULL) {
  if (!.lam_texto1_tipo(tipo) || .lam_partir_una_lamina(slide) || !isTRUE(.lam_narrativo_aplica(p, slide))) return(NULL)
  if (is.null(.lam_narrativo_texto(slide$slots %||% list()))) return(NULL)
  caja <- .lam_mixta_geo_ranuras(tipo)$paneles[[1]]
  junto <- tryCatch(.lam_miniatura_preparar(doc, p, el, slide, titulo_de_var, caja$w, caja$h), error = function(e) NULL)
  if (!is.null(junto) && junto$escala >= .lam_texto_lado_escala_min()) return(NULL)
  titulo <- .lam_texto_plano((slide$slots %||% list())$title %||% slide$title) %||% ""
  s <- slide; s$slots$subtitle <- NULL
  .pulso_aviso(sprintf("%s: el gráfico no cabe junto a su texto con letra legible, así que el texto va arriba.", .lam_aviso_nombre(titulo)))
  .lam_slide_narrativo_nativa(doc, p, s, titulo, el, presets = NULL, layout = "Graficos2", master = "Office Theme",
                              antetitulo = .lam_texto_plano((slide$meta %||% list())$antetitulo),
                              base_auto = function(...) base, nota_de = function(...) NULL, titulo_de_var = titulo_de_var)
}
