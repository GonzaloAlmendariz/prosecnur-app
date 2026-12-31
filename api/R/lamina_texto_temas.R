# =============================================================================
# lamina_texto_temas.R — conclusiones con el tema a la izquierda (opción "Tema a la izquierda" de la lámina de texto)
# =============================================================================
#
# El analista escribe cada viñeta como "Tema: conclusión". Con la opción encendida, el tema va en negrita en su columna y la
# conclusión, justificada, al lado; una viñeta sin tema queda solo a la derecha. Apagada (el valor de fábrica), la lámina
# sale con sus viñetas de siempre y el texto no cambia.

#' Separa el tema de cada viñeta: lo que va antes de los primeros dos puntos, si es corto
#' @return Lista de `list(tema, texto)`, o `NULL` si ninguna viñeta trae tema.
#' @keywords internal
.texto_temas <- function(texto = NULL, bullets = NULL) {
  lineas <- c(as.character(.ppt_text_vec(texto)), as.character(.ppt_text_vec(bullets)))
  lineas <- trimws(sub("^•\\s*", "", unlist(strsplit(lineas, "\n", fixed = TRUE)))); lineas <- lineas[!is.na(lineas) & nzchar(lineas)]
  if (!length(lineas)) return(NULL)
  m <- regexec("^([^:]{2,60}):\\s+(.+)$", lineas)
  filas <- lapply(regmatches(lineas, m), function(p) if (length(p) == 3L) list(tema = trimws(p[2]), texto = trimws(p[3])))
  if (all(lengths(filas) == 0L)) return(NULL)
  Map(function(f, l) f %||% list(tema = "", texto = l), filas, lineas)
}

#' Láminas de conclusiones por tema
#' @keywords internal
.lam_laminas_temas <- function(doc, filas, titulo, ante = NULL, base = NULL, layout, master, pt = NULL, por_lamina = function(doc) doc) {
  x <- .std_geom("margen_izq") + 0.1; fin <- .std_geom("ancho") - 0.53; wt <- 2.7; xt <- x + wt + 0.3; w <- fin - xt
  viejo <- options(prosecnur.lam_titulo_pt = pt); on.exit(options(viejo), add = TRUE)
  y0 <- max(.std_geom("zona_datos_y0"), .lam_titulo_fin(titulo) + 0.25); alto <- .std_geom("contenido_y1") - y0
  mide <- function(p) vapply(filas, function(f) max(.gn_nlin(.gn_partir(f$texto, w - 0.1, p)) * p, .gn_nlin(.gn_partir(f$tema, wt, p - 2, TRUE)) * (p - 2)) * 1.2 / 72 + 0.36, 0)
  for (p in c(18, 17, 16, 15, 14)) { h <- mide(p); if (sum(h) <= alto) break }
  pag <- integer(length(h)); k <- 1L; y <- 0
  for (i in seq_along(h)) { if (y > 0 && y + h[i] > alto) { k <- k + 1L; y <- 0 }; pag[i] <- k; y <- y + h[i] }
  for (k in unique(pag)) {
    doc <- officer::add_slide(doc, layout = layout, master = master)
    doc <- .lam_titulo(doc, titulo, ante = ante)
    lz <- .lam_lienzo(); y <- y0
    for (i in which(pag == k)) {
      .lam_linea(lz, x, y, fin, y, .std_color("filete"), 0.75, nombre = "temas:filete")
      if (nzchar(filas[[i]]$tema)) .lam_txt(lz, filas[[i]]$tema, x - 0.1, y + 0.13, wt + 0.2, h[i] - 0.2, p - 2, bold = TRUE, nombre = "temas:tema")
      .lam_txt(lz, filas[[i]]$texto, xt - 0.1, y + 0.13, w + 0.2, h[i] - 0.2, p, nombre = "temas:texto")
      n <- length(lz$formas); lz$formas[[n]] <- sub('algn="l"', 'algn="just"', lz$formas[[n]], fixed = TRUE)   # conclusiones justificadas (Gonzalo, 22-12)
      y <- y + h[i]
    }
    doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:text_slide:temas")
    doc <- por_lamina(.lam_pie(doc, base, length(doc)))
  }
  doc
}
