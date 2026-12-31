# lamina_rotulo_casos.R — los casos de un público junto a su nombre, en letra secundaria
#
# Gonzalo, 2026-12-29, sobre los puntos por público de DCI: "Este n= podría verse mejor". El rótulo escribía
# "Administrativos (n = 627)" con una sola letra y los casos pesaban tanto como el nombre. Ahora el nombre va solo y los casos
# van como "N = 627", en cursiva, más chicos y en gris, como el N de las barras: debajo del nombre si la fila tiene alto, o en
# la misma línea si no lo tiene. El cuadro es uno solo: al mover el rótulo en PowerPoint, los casos van con él.

#' "N = 1,204": los casos de un público; vacío si no se conocen
#' @keywords internal
.lam_n_texto <- function(n) {
  n <- suppressWarnings(as.numeric(n))
  ifelse(is.finite(n), sprintf("N = %s", format(as.integer(round(n)), big.mark = ",", trim = TRUE)), "")
}

#' Cuadro de texto (el de `.lam_txt`) con los casos al final, en su propia letra
#'
#' @param casos Texto de los casos ("N = 627", "(139)"); vacío: el cuadro es el de siempre.
#' @param debajo `TRUE`: en la línea siguiente; `FALSE`: en la misma línea, separados por `aire`.
#' @keywords internal
.lam_txt_casos <- function(lz, s, casos, l, t, w, h, size = 12, color = .std_color("azul"), bold = FALSE, align = "left",
                           nombre = "texto", debajo = FALSE, aire = "  ", size_casos = min(size, .std_pt("n")), color_casos = .std_color("texto_suave"), cursiva = TRUE) {
  .lam_txt(lz, s, l, t, w, h, size, color, bold = bold, align = align, nombre = nombre)
  casos <- as.character(casos %||% "")[1]
  if (is.na(casos) || !nzchar(casos)) return(invisible(lz))
  k <- length(lz$formas); xml <- lz$formas[[k]]
  rpr <- regmatches(xml, regexpr("<a:rPr .*?</a:rPr>", xml, perl = TRUE))
  letra <- sub('sz="[0-9]+" b="[01]" i="0"', sprintf('sz="%d" b="0" i="%d"', as.integer(round(size_casos * 100)), as.integer(cursiva)), rpr)
  letra <- sub('<a:srgbClr val="[0-9A-Fa-f]{6}"/>', sprintf('<a:srgbClr val="%s"/>', .lam_hex(color_casos)), letra)
  cola <- paste0(if (debajo) paste0("<a:br>", letra, "</a:br>"), "<a:r>", letra, "<a:t>",
                 .lam_xml_esc(.texto_espacio_duro(paste0(if (!debajo) aire, casos))), "</a:t></a:r>")
  lz$formas[[k]] <- sub("</a:p></p:txBody>", paste0(cola, "</a:p></p:txBody>"), xml, fixed = TRUE)
  invisible(lz)
}

#' Alto de un rótulo con sus casos debajo: el del nombre más la línea de los casos (in)
#' @keywords internal
.lam_alto_casos <- function(s, w, size, bold = FALSE, size_casos = min(size, .std_pt("n"))) .lam_alto_txt(s, w, size, bold) + size_casos * 1.2 / 72

#' ¿Los casos van debajo del nombre? Si en toda fila caben las dos líneas y queda más aire hasta el público siguiente que
#' entre el nombre y sus casos; si no, van en la misma línea
#' @param nombres Los nombres de los públicos; `w` su columna (in); `fila` el alto de cada fila (in).
#' @keywords internal
.lam_casos_debajo <- function(nombres, w, size, fila, bold = FALSE, aire = 0.12) {
  # El alto de un cuadro trae 0,1 in de margen interno: la tinta es el resto.
  all(vapply(nombres, .lam_alto_casos, 0, w = w, size = size, bold = bold) - 0.1 + aire <= fila)
}

#' La parte de los casos de un rótulo de leyenda: "(n = 115, 93%)" de "Docentes (n = 115, 93%)"
#'
#' Se separa por el nombre del público, que quien dibuja conoce, y no por los paréntesis: un nombre puede traer los suyos.
#' @return Los casos de cada rótulo, vacíos donde el rótulo es solo el nombre.
#' @keywords internal
.lam_leyenda_casos <- function(rotulos, nombres) {
  if (length(nombres) != length(rotulos)) return(rep("", length(rotulos)))
  cola <- substring(rotulos, nchar(nombres) + 1L)
  ifelse(startsWith(rotulos, nombres) & grepl("^ \\(.*\\)$", cola), trimws(cola), "")
}
