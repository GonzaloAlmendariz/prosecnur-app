# Texto del formulario en PDF dibujado como glifos con su avance exacto.
#
# Hallazgo 20 de la guia de ejemplos (2026-12-08): el pie salia como
# "ENCUESTADEHOGARES:GUIADEEJEMPLOS". La fuente SI es la del paquete (Liberation
# Sans Narrow, embebida; no falta Arial Narrow): el defecto es del R con Pango
# (Linux). Pango redondea la posicion de cada glifo a la unidad del
# dispositivo, que en `cairo_pdf()` es el punto entero. Con una fuente angosta a
# cuerpo chico el error es grande: a 6.2 pt el espacio mide 1.41 pt y queda en 1,
# una "E" mide 3.39 y queda en 3. A 8 pt el texto del cuerpo sale con letras
# irregulares ("No", "nombre_inf"). Medido el 2026-12-08 en R 4.3.3 + Pango
# 1.52; ni la configuracion de fontconfig ni quitar el hinting ni el kerning de
# la fuente lo cambian.
#
# Arreglo: con Pango, el texto se compone con `systemfonts::shape_string()`
# (HarfBuzz, posiciones sin redondear) y se dibuja con `grid::grid.glyph()`,
# que cairo pinta en las posiciones dadas. El texto se sigue extrayendo
# (pdftotext) y la fuente sigue siendo la del paquete. La MEDICION usa la misma
# composicion, asi que el corte de lineas y el dibujo cuentan igual.
#
# Sin Pango (R de CRAN en macOS y Windows usa cairo con FreeType, sin Pango) o
# sin soporte de glifos, todo sigue por `grid::grid.text()` como antes.

.FORM_GLIFOS <- new.env(parent = emptyenv())
.FORM_GLIFOS$activos <- FALSE

# Se decide al abrir el dispositivo del formulario y se apaga al cerrarlo.
.form_glifos_decidir <- function() {
  forzado <- getOption("prosecnur.formulario_glifos")
  activos <- if (!is.null(forzado)) {
    isTRUE(forzado)
  } else {
    pango <- tryCatch(unname(grDevices::grSoftVersion()["pango"]), error = function(e) "")
    nzchar(pango %||% "") && !is.na(pango)
  }
  activos <- activos &&
    getRversion() >= "4.3.0" &&
    requireNamespace("systemfonts", quietly = TRUE) &&
    isTRUE(tryCatch(grDevices::dev.capabilities("glyphs")$glyphs, error = function(e) FALSE))
  .FORM_GLIFOS$activos <- isTRUE(activos)
  invisible(.FORM_GLIFOS$activos)
}

.form_glifos_apagar <- function() {
  .FORM_GLIFOS$activos <- FALSE
  invisible(FALSE)
}

.form_glifos_activos <- function() isTRUE(.FORM_GLIFOS$activos)

.form_glifos_archivo <- function(fontface = "plain") {
  if (is.null(.FORM_GLIFOS$dir)) .FORM_GLIFOS$dir <- .form_fuente_dir()
  cara <- if (is.numeric(fontface)) c("plain", "bold", "italic", "bold.italic")[fontface] else as.character(fontface)
  i <- switch(cara %||% "plain", bold = 2L, italic = 3L, bold.italic = 4L, 1L)
  file.path(.FORM_GLIFOS$dir, .FORM_FUENTE_ARCHIVOS[[i]])
}

# Parametros efectivos de un gpar (con los heredados del contexto de grid).
.form_glifos_gp <- function(gp) {
  g <- grid::get.gpar()
  fs <- (gp$fontsize %||% g$fontsize) * (gp$cex %||% 1)
  list(
    fontsize = fs,
    fontface = gp$fontface %||% gp$font %||% "plain",
    col = gp$col %||% g$col %||% "black",
    lineheight = gp$lineheight %||% g$lineheight %||% 1.2
  )
}

# Composicion de una linea: glifos con su x en puntos (bigpts) y el ancho total.
.FORM_GLIFOS$cache <- new.env(hash = TRUE, parent = emptyenv())

.form_glifos_componer <- function(linea, fontsize, fontface = "plain") {
  clave <- paste(fontsize, fontface, linea, sep = "\r")
  hit <- .FORM_GLIFOS$cache[[clave]]
  if (!is.null(hit)) return(hit)
  out <- .form_glifos_componer_sin_cache(linea, fontsize, fontface)
  assign(clave, out, envir = .FORM_GLIFOS$cache)
  out
}

.form_glifos_componer_sin_cache <- function(linea, fontsize, fontface = "plain") {
  path <- .form_glifos_archivo(fontface)
  # Cuerpo x64 a 72 ppp y vuelta: las posiciones salen en 1/64 de punto.
  sh <- systemfonts::shape_string(linea, path = path, size = fontsize * 64, res = 72)
  list(id = sh$shape$index, x = sh$shape$x_offset / 64, ancho = sh$metrics$width / 64, path = path)
}

# Ancho de un texto (una o varias lineas) en bigpts. NA si no se puede.
.form_glifos_ancho_bp <- function(txt, fontsize, fontface = "plain") {
  txt <- as.character(txt %||% "")
  if (!length(txt) || is.na(txt[1]) || !nzchar(txt[1])) return(0)
  lineas <- strsplit(txt[1], "\n", fixed = TRUE)[[1]]
  tryCatch(max(vapply(lineas, function(l) {
    if (!nzchar(l)) return(0)
    .form_glifos_componer(l, fontsize, fontface)$ancho
  }, numeric(1))), error = function(e) NA_real_)
}

# Ancho en npc del viewport actual, o NA.
.form_glifos_ancho_npc <- function(txt, fontsize, fontface = "plain") {
  bp <- .form_glifos_ancho_bp(txt, fontsize, fontface)
  if (!is.finite(bp)) return(NA_real_)
  if (bp == 0) return(0)
  grid::convertWidth(grid::unit(bp, "bigpts"), "npc", valueOnly = TRUE)
}

# Alto de la "M" (lo que grid usa para centrar o alinear arriba una linea).
.form_glifos_alto_m <- function(fontsize, fontface = "plain") {
  clave <- paste("M", fontsize, fontface, sep = "\r")
  hit <- .FORM_GLIFOS$cache[[clave]]
  if (!is.null(hit)) return(hit)
  out <- .form_glifos_alto_m_sin_cache(fontsize, fontface)
  assign(clave, out, envir = .FORM_GLIFOS$cache)
  out
}

.form_glifos_alto_m_sin_cache <- function(fontsize, fontface = "plain") {
  gi <- tryCatch(systemfonts::glyph_info("M", path = .form_glifos_archivo(fontface), size = fontsize * 64, res = 72),
                 error = function(e) NULL)
  if (is.null(gi) || !nrow(gi)) return(fontsize * 0.688)
  gi$height[1] / 64
}

.form_glifos_just <- function(just, hjust, vjust) {
  just <- grid::valid.just(just)
  c(if (is.null(hjust)) just[1] else hjust, if (is.null(vjust)) just[2] else vjust)
}

# Reemplazo de `grid::grid.text()` para el formulario. Mismos argumentos que se
# usan en el motor (label, x, y, just, hjust, vjust, rot, gp). Con los glifos
# apagados, con rotacion o con un caracter que la fuente no tiene, es
# `grid::grid.text()` tal cual.
.form_pdf_grid_text <- function(label, x = grid::unit(0.5, "npc"), y = grid::unit(0.5, "npc"),
                                just = "centre", hjust = NULL, vjust = NULL, rot = 0,
                                gp = grid::gpar(), ...) {
  label <- as.character(label %||% "")
  if (!.form_glifos_activos() || !identical(as.numeric(rot), 0) || length(label) != 1L ||
      is.na(label) || !nzchar(label)) {
    return(grid::grid.text(label, x = x, y = y, just = just, hjust = hjust, vjust = vjust,
                           rot = rot, gp = gp, ...))
  }
  ok <- tryCatch({
    .form_glifos_dibujar(label, x, y, .form_glifos_just(just, hjust, vjust), gp)
    TRUE
  }, error = function(e) FALSE)
  if (!ok) grid::grid.text(label, x = x, y = y, just = just, hjust = hjust, vjust = vjust,
                           rot = rot, gp = gp, ...)
  invisible(NULL)
}

.form_glifos_dibujar <- function(label, x, y, hv, gp) {
  p <- .form_glifos_gp(gp)
  lineas <- strsplit(label, "\n", fixed = TRUE)[[1]]
  if (!length(lineas)) return(invisible(NULL))
  comp <- lapply(lineas, function(l) if (nzchar(l)) .form_glifos_componer(l, p$fontsize, p$fontface) else NULL)
  # Un glifo 0 es un caracter sin glifo en la fuente: ese texto va por grid.
  if (any(vapply(comp, function(cc) !is.null(cc) && any(cc$id == 0L), logical(1)))) stop("sin glifo")
  # Mismas reglas que el motor grafico de R: la linea mide 1.2 x cuerpo x
  # lineheight; una sola linea se alinea por la base ("bottom"), por la mitad
  # del alto de la M ("centre") o por su alto ("top"); varias lineas reparten
  # ese desplazamiento alrededor de la linea de referencia.
  hj <- switch(as.character(hv[1]), left = 0, right = 1, centre = , center = 0.5,
               suppressWarnings(as.numeric(hv[1])))
  vj <- switch(as.character(hv[2]), bottom = 0, top = 1, centre = , center = 0.5,
               suppressWarnings(as.numeric(hv[2])))
  if (!is.finite(hj)) hj <- 0.5
  if (!is.finite(vj)) vj <- 0.5
  paso <- 1.2 * p$fontsize * p$lineheight
  alto_m <- .form_glifos_alto_m(p$fontsize, p$fontface)
  n <- length(lineas)
  x0 <- grid::convertX(if (grid::is.unit(x)) x else grid::unit(x, "npc"), "bigpts", valueOnly = TRUE)
  y0 <- grid::convertY(if (grid::is.unit(y)) y else grid::unit(y, "npc"), "bigpts", valueOnly = TRUE)
  ids <- integer(0); xs <- numeric(0); ys <- numeric(0); fuentes <- character(0)
  for (i in seq_len(n)) {
    cc <- comp[[i]]
    if (is.null(cc)) next
    base <- y0 - vj * alto_m + ((1 - vj) * (n - 1) - (i - 1)) * paso
    izq <- x0 - hj * cc$ancho
    ids <- c(ids, cc$id); xs <- c(xs, izq + cc$x); ys <- c(ys, rep(base, length(cc$id)))
    fuentes <- c(fuentes, rep(cc$path, length(cc$id)))
  }
  if (!length(ids)) return(invisible(NULL))
  fam <- .FORM_FUENTE_FAMILIA
  peso <- if (p$fontface %in% c("bold", "bold.italic", 2, 4)) 700 else 400
  estilo <- if (p$fontface %in% c("italic", "bold.italic", 3, 4)) "italic" else "normal"
  fnt <- grDevices::glyphFont(fuentes[1], 0L, fam, peso, estilo)
  info <- grDevices::glyphInfo(
    id = ids, x = xs, y = ys, font = 1L, size = p$fontsize,
    fontList = grDevices::glyphFontList(fnt),
    width = 1, height = 1,
    hAnchor = grDevices::glyphAnchor(0, "left"), vAnchor = grDevices::glyphAnchor(0, "bottom"),
    col = p$col)
  grid::grid.glyph(info, x = grid::unit(0, "bigpts"), y = grid::unit(0, "bigpts"),
                   hjust = "left", vjust = "bottom")
  invisible(NULL)
}
