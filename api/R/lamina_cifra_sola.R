# Lámina de una sola cifra: el número grande, lo que mide y sus casos, centrados en la zona de datos.
#
# Una cifra en una lámina de un gráfico salía por el respaldo de ggplot: a 40 pt, con otra letra, pegada al borde izquierdo
# y con el rótulo a media lámina del número. La banda de cifras (lamina_cifras.R) es para dos o más; una sola toma la
# lámina. Un indicador numérico de un solo valor (el promedio de una pregunta sin grupos) es la misma lámina.

#' La cifra de una lámina de un solo gráfico, o `NULL` si el gráfico es otro
#' @param p Gráfico renderizado.
#' @return Ítem de `pulso_cifras()`.
#' @keywords internal
.lam_cifra_sola_de <- function(p) {
  e <- if (inherits(p, "ggplot")) .lam_espec_de(p) else NULL
  if (!.lam_es_cifra(e) || nzchar(e$item$icono %||% "")) return(NULL)
  # El indicador de un valor dice qué mide con su pregunta ("Horas de estudio a la semana"); la métrica ya va en el detalle.
  que <- if (isTRUE(e$item$desde_numerico)) trimws(as.character(attr(p, "pulso_espec")$rotulos)[1])
  if (!is.null(que) && !is.na(que) && nzchar(que) && !identical(que, "Total")) e$item$rotulo <- que
  e$item
}

#' Cuerpos y alturas de la cifra sola: el valor baja de cuerpo solo si no cabe a lo ancho
#' @keywords internal
.lam_cifra_sola_geom <- function(item) {
  C <- function(v) .std_comp("cifra_sola", v); g <- .std_geom
  w <- g("ancho") - g("margen_izq") - g("margen_der"); w_txt <- w * C("ancho_rotulo")
  pt <- C("valor"); while (pt > C("valor_min") && .lam_ancho_tinta(item$valor, pt, TRUE) + 0.3 > w) pt <- pt - 2
  detalle <- nzchar(item$detalle %||% "")
  h <- c(valor = pt * 1.2 / 72, rotulo = .lam_alto_txt(item$rotulo, w_txt, C("rotulo"), TRUE), detalle = if (detalle) .lam_alto_txt(item$detalle, w_txt, C("detalle")) else 0)
  alto <- sum(h) + C("aire") * (1 + detalle)
  y0 <- g("zona_datos_y0") + max(0, (g("contenido_y1") - g("zona_datos_y0") - alto) / 2)
  list(x = g("margen_izq"), w = w, w_txt = w_txt, y = y0, h = h, pt = pt, aire = C("aire"), alto = alto)
}

#' Lámina de una sola cifra
#' @keywords internal
.lam_laminas_cifra_sola <- function(doc, item, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL,
                                    layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  .lam_con_titulo(titulo, sub = sub, {
    G <- .lam_cifra_sola_geom(item); C <- function(v) .std_comp("cifra_sola", v); azul <- .std_color("azul")
    doc <- officer::add_slide(doc, layout = layout, master = master)
    doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
    lz <- .lam_lienzo(); xt <- G$x + (G$w - G$w_txt) / 2; y <- G$y
    .lam_txt(lz, item$valor, G$x, y, G$w, G$h[["valor"]], G$pt, azul, bold = TRUE, align = "center", nombre = "cifra:valor")
    y <- y + G$h[["valor"]] + G$aire
    .lam_txt(lz, item$rotulo, xt, y, G$w_txt, G$h[["rotulo"]], C("rotulo"), azul, bold = TRUE, align = "center", nombre = "cifra:rotulo")
    if (G$h[["detalle"]] > 0) .lam_txt(lz, item$detalle, xt, y + G$h[["rotulo"]] + G$aire, G$w_txt, G$h[["detalle"]], C("detalle"), .std_color("texto_suave"), align = "center", nombre = "cifra:detalle")
    doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:cifras")
    doc <- .lam_pie(doc, base, folio)
    list(doc = por_lamina(doc), partes = 1L)
  })
}
