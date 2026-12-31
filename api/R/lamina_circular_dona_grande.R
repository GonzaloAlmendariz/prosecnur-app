# La torta y la dona de lámina completa, nativas (L4, CCSS Perfil 2026, lámina 8; la torta, Gonzalo 2026-12-23).
#
# La dona del recetario (lámina 70, `.lam_laminas_dona`) es una dicotomía: la cifra clave al centro y la otra en la
# lectura. Con más porciones, o con un rótulo que no cabe en el hueco, va como la dona de los paneles en grande: el aro en
# los azules de la marca (`.lam_colores_pie`), la cifra de la primera porción al centro, la de las demás en su aro o, si no
# cabe, fuera con su guía (lamina_circular_guia.R). La torta es esta misma lámina sin hueco y sin cifra al centro.
#
# El porcentaje va una sola vez y grande, sobre su porción; la leyenda lleva solo la categoría ("los porcentajes tienen que
# ser más grandes y en la leyenda que vaya la categoría, no el porcentaje"), la misma regla que ya tenían los paneles
# (lamina_circular_leyenda.R). Los casos en gris bajo cada una los enciende el analista (`casos_leyenda`, apagado de
# fábrica; Gonzalo, 2026-12-24). La figura y su leyenda se centran juntas en la lámina.

.LAM_CIRCULAR_HUECO_LEYENDA <- 0.9    # de la figura a su leyenda (in): entra la cifra que sale por la derecha con su guía
.LAM_CIRCULAR_SIZE_FUERA <- 14        # la cifra que no cabe en su porción, en lámina completa

#' ¿La leyenda lleva los casos de cada categoría? Si el analista los encendió y la especificación los trae
#' @keywords internal
.lam_circular_con_casos <- function(espec) {
  isTRUE(espec$casos_leyenda) && any(is.finite(.espec_casos(espec))) && is.finite(.espec_total_casos(espec))
}

#' Medidas de la torta o la dona de lámina completa: figura, leyenda y sus cuerpos, o `NULL` si la leyenda no cabe
#' @return `cx`, `cy`, `r`, `x_ley`, `w_rot`, `y_ley`, `fila` y los cuerpos `rotulo` y `casos` (`NA`, sin casos).
#' @keywords internal
.lam_dona_grande_geo <- function(espec) {
  k <- length(espec$valores); if (k < 2L) return(NULL)
  rotulos <- .lam_circular_rotulos_leyenda(espec)
  g_ <- .std_geom; yt <- g_("zona_datos_y0"); x0 <- g_("margen_izq"); x1 <- g_("ancho") - g_("margen_der")
  alto <- g_("contenido_y1") - yt - 0.1; lado <- 0.6   # `lado`: la cifra que sale por la izquierda
  sangria <- 0.4
  # Encendidos, los casos ceden letra antes de desaparecer; sin alto ni a 10 pt, la leyenda queda con las categorías.
  escalas <- c(if (.lam_circular_con_casos(espec)) list(c(16, 12, 0.8), c(14, 11, 0.62), c(13, 10, 0.54), c(12, 10, 0.48)),
               list(c(16, NA, 0.56), c(14, NA, 0.42), c(13, NA, 0.36), c(12, NA, 0.32), c(11, NA, 0.28)))
  for (s in escalas) for (w_max in c(3.6, 5)) {
    w_rot <- min(w_max, max(.lam_ancho_tinta(rotulos, s[1], TRUE)) + 0.24)
    r <- min(2, (alto - 0.9) / 2, (x1 - x0 - lado - .LAM_CIRCULAR_HUECO_LEYENDA - sangria - w_rot) / 2)
    if (r < 1.2) next
    texto <- .lam_lineas_tinta(rotulos, w_rot, s[1], TRUE) * s[1] * 1.2 / 72 + (if (is.na(s[2])) 0 else s[2] * 1.2 / 72)
    fila <- max(s[3], max(texto) + 0.14)
    if (fila * k > alto + 1e-9) next
    ancho <- 2 * r + .LAM_CIRCULAR_HUECO_LEYENDA + sangria + w_rot
    x <- x0 + max(lado, (x1 - x0 - ancho) / 2); cy <- yt + 0.05 + alto / 2
    return(list(cx = x + r, cy = cy, r = r, x_ley = x + 2 * r + .LAM_CIRCULAR_HUECO_LEYENDA, sangria = sangria, w_rot = w_rot,
                y_ley = cy - fila * k / 2, fila = fila, rotulo = s[1], casos = s[2], alto_texto = texto))
  }
  NULL
}

#' ¿La torta o la dona de lámina completa caben? Hasta donde la leyenda se lee entera en la columna derecha
#' @keywords internal
.lam_dona_grande_cabe <- function(espec) !is.null(.lam_dona_grande_geo(espec))

#' Cuerpo de la cifra sobre la porción: el mayor que no saca fuera ninguna cifra que a 14 pt cabía dentro
#' @param candidatos Cuerpos posibles, de mayor a menor. @inheritParams .lam_circular_chicas
#' @keywords internal
.lam_circular_size_mayor <- function(cifras, f, r_cifra, aro = Inf, candidatos = c(24, 22, 20, 18, 16)) {
  base <- .std_pt("cifra"); chicas <- .lam_circular_chicas(cifras, f, r_cifra, base, aro)
  for (s in candidatos) if (identical(.lam_circular_chicas(cifras, f, r_cifra, s, aro), chicas)) return(s)
  base
}

#' Lámina de una torta o de una dona de varias porciones: la figura con sus cifras y la leyenda con las categorías
#' @keywords internal
.lam_laminas_dona_grande <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL, unidad_n = "respuestas",
                                     rotulo_centro = NULL, layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  azul <- .std_color("azul"); k <- length(espec$valores); cols <- .lam_colores_pie(k, espec)
  geo <- .lam_dona_grande_geo(espec); cx <- geo$cx; cy <- geo$cy; r <- geo$r
  torta <- identical(espec$forma, "pie"); pre <- if (torta) "torta" else "dona"
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  f <- espec$valores / sum(espec$valores); acum <- c(0, cumsum(f))
  for (i in seq_len(k)) if (f[i] > 0) .lam_sector(lz, cx, cy, r, acum[i], acum[i + 1], cols[i], arco = !torta, borde_pt = 2.4,
                                                  nombre = paste0(pre, ":porcion"))
  # La cifra de cada porción a media altura del aro (el aro mide 0.213 del diámetro); la que no cabe, fuera con su guía.
  r_cifra <- if (torta) r * 0.62 else r * (1 - 0.213); aro <- if (torta) Inf else 2 * r * 0.213
  .lam_circular_cifras(lz, espec, cx, cy, r, f, acum, cols, prefijo = pre, r_cifra = r_cifra, color_sobre = TRUE,
                       nombre_dentro = if (torta) "torta:cifra" else "dona:cifra_aro", aro = aro, omitir = if (torta) integer(0) else 1L,
                       size_dentro = .lam_circular_size_mayor(espec$cifras, f, r_cifra, aro), size_fuera = .LAM_CIRCULAR_SIZE_FUERA)
  if (!torta) {   # la cifra del centro no se repite en su porción, como en el panel
    .lam_txt(lz, espec$cifras[1], cx - 0.9, cy - 0.45, 1.8, 0.66, .std_pt("cifra_destacada"), azul, bold = TRUE, align = "center", nombre = "dona:cifra")
    rc <- rotulo_centro %||% espec$rotulos[1]
    hueco <- 2 * r * (1 - 2 * 0.213) - 0.2
    if (.lam_alto_tinta(rc, hueco, 12) <= 0.56) .lam_txt(lz, rc, cx - hueco / 2, cy + 0.2, hueco, 0.56, 12, azul, align = "center", nombre = "dona:rotulo")
  }
  rotulos <- .lam_circular_rotulos_leyenda(espec); casos <- .espec_casos(espec); total <- .espec_total_casos(espec); fmt <- function(v) format(round(v), big.mark = ",", trim = TRUE)
  linea <- geo$rotulo * 1.2 / 72; cuadro <- min(0.26, linea)
  for (i in seq_len(k)) {
    yk <- geo$y_ley + (i - 1) * geo$fila + (geo$fila - geo$alto_texto[i]) / 2; x_rot <- geo$x_ley + geo$sangria - 0.1
    .lam_caja(lz, geo$x_ley, yk + (linea - cuadro) / 2, cuadro, cuadro, cols[i], nombre = paste0(pre, ":cuadro"))
    h_rot <- geo$alto_texto[i] - (if (is.na(geo$casos)) 0 else geo$casos * 1.2 / 72)
    .lam_txt(lz, rotulos[i], x_rot, yk - 0.05, geo$w_rot, h_rot + 0.1, geo$rotulo, azul, bold = TRUE, nombre = paste0(pre, ":rotulo_leyenda"))
    if (!is.na(geo$casos) && is.finite(casos[i]) && is.finite(total)) {   # U5: pegado bajo su rótulo
      .lam_txt(lz, sprintf("%s de %s %s", fmt(casos[i]), fmt(total), unidad_n), x_rot, yk + h_rot - 0.05, max(geo$w_rot, 3), geo$casos * 1.2 / 72 + 0.1,
               geo$casos, .std_color("texto_tenue"), nombre = paste0(pre, ":casos"))
    }
  }
  doc <- .lam_agrupar(doc, lz, nombre = paste0("prosecnur:grafico:", pre))
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}
