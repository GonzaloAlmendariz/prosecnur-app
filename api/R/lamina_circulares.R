# =============================================================================
# lamina_circulares.R — torta y dona del recetario con formas nativas (ADR 0093, N6)
# =============================================================================
#
# El recetario dibuja el disco con ggplot (recetario.R:344-358, recetario_m3a.R:34-47);
# aquí se dibuja con los sectores y arcos propios de PowerPoint, que se ven igual y
# quedan editables. La primera porción arranca a las 12 y gira en sentido horario,
# como el `coord_polar(direction = -1)` del recetario.

#' Ángulo de PowerPoint (60000avos de grado, horario desde las 3) para una fracción del círculo desde las 12
#' @keywords internal
.lam_angulo_ppt <- function(f) as.integer(round(((270 + 360 * f) %% 360) * 60000))

#' Sector circular (`prst="pie"`) o arco (`prst="blockArc"`) entre dos fracciones del círculo
#' @param grosor Para el arco, el grosor del aro como fracción del diámetro (0-0.5).
#' @keywords internal
.lam_sector <- function(lz, cx, cy, r, f0, f1, fill, arco = FALSE, grosor = 0.213, borde = .std_color("fondo"), borde_pt = 1.7,
                        nombre = "sector") {
  if (f1 - f0 >= 0.99999) f1 <- f0 + 0.99999   # un sector del círculo entero se dibuja casi completo
  l <- cx - r; t <- cy - r; d <- 2 * r
  av <- if (isTRUE(arco)) sprintf('<a:gd name="adj1" fmla="val %d"/><a:gd name="adj2" fmla="val %d"/><a:gd name="adj3" fmla="val %d"/>',
                                  .lam_angulo_ppt(f0), .lam_angulo_ppt(f1), as.integer(round(grosor * 100000)))
        else sprintf('<a:gd name="adj1" fmla="val %d"/><a:gd name="adj2" fmla="val %d"/>', .lam_angulo_ppt(f0), .lam_angulo_ppt(f1))
  xml <- paste0(
    '<p:sp><p:nvSpPr><p:cNvPr id="0" name="', .lam_xml_esc(nombre), '"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>',
    '<p:spPr>', .lam_xfrm(l, t, d, d), '<a:prstGeom prst="', if (isTRUE(arco)) "blockArc" else "pie", '"><a:avLst>', av, '</a:avLst></a:prstGeom>',
    '<a:solidFill><a:srgbClr val="', .lam_hex(fill), '"/></a:solidFill>',
    '<a:ln w="', as.integer(round(borde_pt * 12700)), '"><a:solidFill><a:srgbClr val="', .lam_hex(borde), '"/></a:solidFill></a:ln></p:spPr>',
    '<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr/></a:p></p:txBody></p:sp>')
  .lam_registrar(lz, xml, l, t, d, d)
}

#' Colores de las porciones: la paleta del usuario si la espec la trae (ADR 0097); si no, la dicotómica para dos y la
#' de categorías para más
#' @keywords internal
.lam_colores_pie <- function(k, espec = NULL) {
  propios <- if (!is.null(espec)) .espec_colores_de(espec)
  if (length(propios) == k) return(propios)
  # Frente C: con más de cinco porciones el ciclo repetía el azul de la primera; se reparte la rampa de la marca.
  .std_paleta_nominal(k)
}

#' Lámina de una dona con la cifra clave al centro y su lectura al lado (lámina 70, recetario_m3a.R:34-47)
#' @param lectura Texto de la narrativa (la frase con las cifras); `NULL`, la arma con las dos porciones.
#' @keywords internal
.lam_laminas_dona <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL, unidad_n = "respuestas",
                              rotulo_centro = NULL, layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  if (!.lam_dona_recetario_cabe(espec)) {   # L4: más de dos porciones o el rótulo no cabe en el hueco
    return(.lam_laminas_dona_grande(doc, espec, titulo, ante = ante, base = base, folio = folio, sub = sub, unidad_n = unidad_n,
                                    rotulo_centro = rotulo_centro, layout = layout, master = master, por_lamina = por_lamina))
  }
  g_ <- .std_geom; ml <- g_("margen_izq"); yt <- g_("zona_datos_y0")
  azul <- .std_color("azul"); k <- length(espec$valores); cols <- .lam_colores_pie(k, espec)
  d <- 4.0; xd <- ml + 1.2; yd <- yt + 0.35; cx <- xd + d / 2; cy <- yd + d / 2; r <- d / 2 * 0.79
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  f <- espec$valores / sum(espec$valores); acum <- c(0, cumsum(f))
  for (i in seq_len(k)) if (f[i] > 0) .lam_sector(lz, cx, cy, r, acum[i], acum[i + 1], cols[i], arco = TRUE, borde_pt = 2.4, nombre = "dona:porcion")
  .lam_txt(lz, espec$cifras[1], xd, cy - 0.45, d, 0.66, .std_pt("cifra_destacada"), azul, bold = TRUE, align = "center", nombre = "dona:cifra")
  .lam_txt(lz, rotulo_centro %||% espec$rotulos[1], xd, cy + 0.2, d, 0.3, .std_pt("rotulo_categoria"), azul, align = "center", nombre = "dona:rotulo")
  # Lectura con filete coral (narrativa del recetario): «De N <unidad>, n1 <rótulo 1> y n2 (p2) <rótulo 2>».
  if (all(is.finite(.espec_casos(espec))) && is.finite(.espec_total_casos(espec)) && k == 2L) {
    fmt <- function(x) format(round(x), big.mark = ",", trim = TRUE)
    tramos <- list(list("De ", FALSE), list(paste(fmt(.espec_total_casos(espec)), unidad_n), TRUE), list(", ", FALSE), list(fmt(.espec_casos(espec)[1]), TRUE),
                   list(sprintf(' responden "%s" y ', espec$rotulos[1]), FALSE), list(sprintf("%s (%s)", fmt(.espec_casos(espec)[2]), espec$cifras[2]), TRUE),
                   list(sprintf(' responden "%s".', espec$rotulos[2]), FALSE))
    # El filete mide lo que su texto y los dos van a la altura del centro de la dona.
    hl <- .lam_lineas_tinta(paste(vapply(tramos, `[[`, "", 1L), collapse = ""), 5.68, 17, TRUE) * 17 * 1.2 / 72 + 0.1
    .lam_caja(lz, 6.9, cy - hl / 2 + 0.05, 0.05, hl - 0.1, .std_color("coral"), nombre = "dona:filete")
    .lam_txt_tramos(lz, tramos, 7.12, cy - hl / 2, 5.68, hl, 17, azul, nombre = "dona:lectura")
  }
  .lam_leyenda(lz, yd + d + 0.1, espec$rotulos, cols, centrar_en = cx)
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:dona")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}

#' ¿La torta o la dona caben en lámina completa? (la torta, siempre como `.lam_laminas_dona_grande`)
#' @keywords internal
.lam_circular_cabe <- function(espec) {
  if (identical(espec$forma, "pie")) return(.lam_dona_grande_cabe(espec))
  # La dona del recetario es una dicotomía: la cifra clave al centro y la otra en la lectura, que necesita las
  # frecuencias. Con más porciones o sin n se perderían cifras (verificador de N6): ruta anterior. El rótulo del
  # centro debe caber en el hueco (≈ 1.8 in).
  .lam_dona_recetario_cabe(espec) || .lam_dona_grande_cabe(espec)   # L4: si no, la dona grande (lamina_circular_dona_grande.R)
}

#' ¿Cabe la dona del recetario (lámina 70): dos porciones con sus frecuencias y el rótulo del centro en el hueco?
#' @keywords internal
.lam_dona_recetario_cabe <- function(espec) {
  k <- length(espec$valores)
  k == 2L && all(is.finite(.espec_casos(espec))) && is.finite(.espec_total_casos(espec)) &&
    .lam_ancho_tinta(espec$rotulos[1], .std_pt("rotulo_categoria")) <= 1.6 &&
    sum(0.22 + .lam_ancho_tinta(espec$rotulos, .std_pt("leyenda"))) + 0.3 * (k - 1) <= 4.0
}
