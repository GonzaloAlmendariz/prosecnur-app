# =============================================================================
# lamina_portada_pie.R — encargo en varias líneas y fecha al pie en la portada del recetario (CCSS Perfil 2026)
# =============================================================================
#
# La revisora del Perfil del Estudiante 2026 (ronda 2, 2026-11-30) rehízo a mano la portada del recetario:
#   - el tipo de entregable ("Presentación de resultados") a 20 pt y, debajo, "Por encargo de <cliente>" a 20 pt;
#   - la fecha fuera del bloque, en el marcador de fecha del layout "Title Slide", abajo a la derecha, como "Noviembre, 2026"
#     a 16 pt azul (la misma caja que la portada aprobada de Contabilidad, `composicion.portada_plantilla.fecha`).
# Aquí viven las dos piezas: el encargo admite varias líneas (una por salto de línea del "Texto descriptivo") y la fecha se
# escribe en el marcador del layout. La variante "banda" conserva la fecha en su banda azul.

#' Líneas del encargo de la portada: una por salto de línea, sin vacías
#' @keywords internal
.lam_portada_lineas <- function(x) {
  if (is.null(x)) return(character(0))
  l <- trimws(unlist(strsplit(as.character(x)[1], "\n", fixed = TRUE)))
  l[!is.na(l) & nzchar(l)]
}

#' Fecha de la portada en mes y año, como la escribió la revisora: "Noviembre, 2026"
#'
#' Si el texto trae un mes con su año ("30 de noviembre de 2026", también dentro de "Semestre 2026-II, 30 de noviembre de
#' 2026") se toma su mes y su año; otro texto se respeta tal cual; vacío, `NULL`.
#' @keywords internal
.lam_portada_fecha_corta <- function(x) {
  x <- trimws(as.character(x %||% "")[1])
  if (is.na(x) || !nzchar(x)) return(NULL)
  m <- .word_fecha_mes_anio(x)   # "Noviembre de 2026" si trae mes y año; si no, el texto tal cual
  meses <- "^(Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Setiembre|Octubre|Noviembre|Diciembre) de ([0-9]{4})$"
  if (grepl(meses, m)) sub(meses, "\\1, \\2", m) else x
}

#' Escribe la fecha en el marcador `dt` del layout "Title Slide", abajo a la derecha (caja de Contabilidad)
#' @keywords internal
.lam_portada_fecha_al_pie <- function(doc, fecha, color = .std_color("azul")) {
  f <- .lam_portada_fecha_corta(fecha)
  if (is.null(f)) return(doc)
  caja <- .lam_portada_caja("fecha")
  loc <- officer::ph_location(left = caja[["left"]], top = caja[["top"]], width = caja[["width"]], height = caja[["height"]],
                              newlabel = "prosecnur:title_slide:date")
  loc$ph <- .LAM_PORTADA_PLANTILLA_PH[["date"]]
  valor <- officer::fpar(officer::ftext(f, officer::fp_text_lite(font.size = .std_pt("portada_fecha_pie"), color = color,
                                                                 font.family = .std_valor("ppt", "tipografia", "fuente"))),
                         fp_p = officer::fp_par_lite(text.align = "right"))
  officer::ph_with(doc, valor, location = loc)
}

#' Dibuja las líneas del encargo una debajo de otra, desde `y0`, con paso `paso` (in)
#' @keywords internal
.lam_portada_encargo <- function(lz, lineas, x, y0, w, paso, pt, color, align = "left") {
  for (k in seq_along(lineas)) {
    .lam_txt(lz, lineas[k], x, y0 + (k - 1L) * paso, w, paso, pt, color, align = align, nombre = "portada:encargo")
  }
  invisible(lz)
}
