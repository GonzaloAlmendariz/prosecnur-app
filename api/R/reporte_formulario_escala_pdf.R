# Escala Likert en horizontal en el formulario en PDF (pedido de Gonzalo,
# 2026-12-08: "likert deberia verse de forma horizontal e igual de bien tanto en
# una como en dos columnas"; es una forma muy usada en los estudios de ACNUR).
#
# Una pregunta de seleccion unica cuya lista es una escala (acuerdo,
# satisfaccion, frecuencia, calificacion) se imprime como una fila de celdas del
# mismo ancho: la categoria arriba y su codigo debajo, en negrita. El ancho de
# cada celda es el del recuadro entre el numero de categorias, asi que la misma
# escala se ve igual a una o a dos columnas; a dos columnas las etiquetas se
# parten en mas lineas. Si la palabra mas larga no cabe en su celda ni al
# cuerpo minimo, la pregunta vuelve a la lista vertical: nunca se corta una
# palabra.
#
# Decide el modelo (`.form_pdf_escala_marcar`): la opcion de exportacion
# `likert_horizontal` (por defecto TRUE) la activa para las escalas que reconoce
# `.form_pdf_es_escala` o que declaran `appearance = likert`;
# `paper_layout = "horizontal"` la fuerza en una pregunta
# y `paper_layout = "vertical"` la impide.

.FORM_ESCALA_MIN <- 3L
.FORM_ESCALA_MAX <- 11L
.FORM_ESCALA_FS <- 7.4
.FORM_ESCALA_FS_MIN <- 6.4
.FORM_ESCALA_LINEA <- 0.0112
.FORM_ESCALA_CODIGO_H <- 0.0165
.FORM_ESCALA_PAD <- 0.007

# Palabras de las escalas de opinion mas usadas. Una lista es escala si la
# mayoria de sus categorias (sin contar "No sabe" / "No responde") las usan.
.FORM_ESCALA_PATRON <- paste0(
  "(acuerdo|desacuerdo|satisf|insatisf|important|probable|improbable|\\bmuy\\b|\\bnada\\b|\\bpoco\\b|",
  "\\balgo\\b|bastante|\\bmucho\\b|\\bnunca\\b|siempre|a veces|casi|frecuen|\\bbuen[oa]?\\b|\\bmal[oa]?\\b|",
  "regular|excelente|pésim|deficiente|útil|seguro|insegur|confian|desconf|\\bni\\b.*\\bni\\b|",
  "totalmente|mejor|peor|igual|aceptable|adecuad|inadecuad)")
.FORM_ESCALA_ESPECIAL <- "(no sabe|no responde|no aplica|ns/nr|no precisa|prefiero no)"

.form_pdf_es_escala <- function(options) {
  n <- length(options)
  if (n < .FORM_ESCALA_MIN || n > .FORM_ESCALA_MAX) return(FALSE)
  labs <- tolower(vapply(options, function(o) .form_pdf_clean_text_safe(o$label %||% ""), character(1)))
  if (any(!nzchar(labs))) return(FALSE)
  if (any(nchar(labs) > 45L)) return(FALSE)
  nucleo <- labs[!grepl(.FORM_ESCALA_ESPECIAL, labs, perl = TRUE)]
  if (length(nucleo) < .FORM_ESCALA_MIN) return(FALSE)
  mean(grepl(.FORM_ESCALA_PATRON, nucleo, perl = TRUE)) >= 0.6
}

# Marca `escala = TRUE` en las preguntas que van en fila. Corre al armar el
# modelo, despues de decidir campo codificado y antes del plan de columnas.
.form_pdf_escala_marcar <- function(blocks, activa = TRUE) {
  for (bi in seq_along(blocks)) {
    b <- blocks[[bi]]
    if (!identical(b$kind %||% "", "question") || !identical(b$type %||% "", "select_one")) next
    if (isTRUE(b$coded_list) || !length(b$options %||% list())) next
    lay <- tolower(.form_pdf_clean_text(b$layout %||% ""))
    if (identical(lay, "vertical")) next
    con_salto <- any(vapply(b$options, function(o) nzchar(.form_pdf_clean_text(o$paper_skip %||% "")), logical(1)))
    con_formato <- any(vapply(b$options, function(o) .form_rt_tiene_formato(o$label_rt), logical(1)))
    if (con_salto || con_formato) next
    forzada <- identical(lay, "horizontal") && length(b$options) >= 2L && length(b$options) <= .FORM_ESCALA_MAX
    # `appearance = likert` (la "Escala Likert" del editor) declara la escala
    # aunque sus rotulos no esten entre los que reconoce el patron.
    likert <- grepl("\\blikert\\b", tolower(b$appearance %||% ""), perl = TRUE) &&
      length(b$options) >= 2L && length(b$options) <= .FORM_ESCALA_MAX
    if (forzada || (isTRUE(activa) && (likert || .form_pdf_es_escala(b$options)))) blocks[[bi]]$escala <- TRUE
  }
  blocks
}

# Geometria de la fila a ancho `w` (npc). NULL si no cabe: la pregunta va en lista.
.form_pdf_escala_geom <- function(options, w) {
  n <- length(options)
  if (n < 2L || !is.finite(w) || w <= 0) return(NULL)
  celda <- w / n
  util <- celda - 0.006
  labs <- vapply(options, function(o) .form_pdf_clean_text_safe(o$label %||% ""), character(1))
  palabras <- unique(unlist(strsplit(labs, "\\s+")))
  palabras <- palabras[nzchar(palabras)]
  for (fs in seq(.FORM_ESCALA_FS, .FORM_ESCALA_FS_MIN, by = -0.5)) {
    anchos <- vapply(palabras, function(p) .form_pdf_ancho_npc(p, fs), numeric(1))
    if (length(anchos) && max(anchos) > util) next
    lineas <- lapply(labs, function(l) .form_pdf_wrap_fit(l, util, fontsize = fs))
    n_lin <- max(1L, max(lengths(lineas)))
    if (n_lin > 4L) next
    linea_h <- .FORM_ESCALA_LINEA * fs / .FORM_ESCALA_FS
    rotulo_h <- n_lin * linea_h + .FORM_ESCALA_PAD
    return(list(fs = fs, celda = celda, lineas = lineas, n_lin = n_lin, linea_h = linea_h,
                rotulo_h = rotulo_h, h = rotulo_h + .FORM_ESCALA_CODIGO_H))
  }
  NULL
}

.form_pdf_escala_dibujar <- function(options, x, y, w, geom) {
  tk <- .form_pdf_tokens()
  n <- length(options)
  h <- geom$h
  # Fila de rotulos con el fondo de las cabeceras de tabla; fila de codigos en blanco.
  .form_pdf_rect(x, y, w, geom$rotulo_h, fill = tk$tbl_zebra, col = NA, lwd = 0)
  .form_pdf_rect(x, y, w, h, fill = NA, col = tk$tbl_frame, lwd = 0.5)
  grid::grid.lines(x = grid::unit(c(x, x + w), "npc"), y = grid::unit(rep(y - geom$rotulo_h, 2), "npc"),
                   gp = grid::gpar(col = tk$tbl_div, lwd = 0.5))
  for (k in seq_len(n)) {
    cx <- x + (k - 0.5) * geom$celda
    if (k < n) {
      xx <- x + k * geom$celda
      grid::grid.lines(x = grid::unit(c(xx, xx), "npc"), y = grid::unit(c(y, y - h), "npc"),
                       gp = grid::gpar(col = tk$tbl_div, lwd = 0.5))
    }
    lin <- geom$lineas[[k]]
    # Rotulos centrados en el alto de su fila: una escala con una categoria
    # larga no deja a las cortas pegadas arriba.
    alto_txt <- length(lin) * geom$linea_h
    top <- y - (geom$rotulo_h - alto_txt) / 2
    for (li in seq_along(lin)) {
      .form_pdf_grid_text(lin[[li]], x = grid::unit(cx, "npc"),
                          y = grid::unit(top - (li - 0.5) * geom$linea_h, "npc"),
                          just = c("centre", "centre"),
                          gp = grid::gpar(fontsize = geom$fs, col = tk$ink))
    }
    .form_pdf_grid_text(.form_pdf_clean_text_safe(options[[k]]$code %||% ""),
                        x = grid::unit(cx, "npc"), y = grid::unit(y - geom$rotulo_h - .FORM_ESCALA_CODIGO_H / 2, "npc"),
                        just = c("centre", "centre"),
                        gp = grid::gpar(fontsize = 8.2, fontface = "bold", col = tk$ink))
  }
  y - h
}

# --- Utilidades del modelo que usa el armado de bloques ----------------------

# Une instrucciones del papel en una frase por instruccion ("A. B."). Antes se
# unian con un punto medio, que la redaccion del repo no usa.
.form_pdf_unir_instrucciones <- function(partes) {
  partes <- trimws(as.character(partes %||% character(0)))
  partes <- partes[!is.na(partes) & nzchar(partes)]
  if (!length(partes)) return("")
  partes <- sub("[.\\s]+$", "", partes, perl = TRUE)
  paste(partes, collapse = ". ")
}

# Quita las bandas de seccion que no tienen nada impreso dentro de su grupo
# (por ejemplo, un grupo que solo trae calculos). Si los bloques traen la fila
# del survey (`fila_survey`) y la seccion la de su cierre (`fila_fin`), una seccion se
# conserva cuando algun bloque que no es banda cae entre ambas; sin esas filas
# se usa la estructura: la siguiente banda es de su mismo nivel o de uno
# superior, o el cuestionario termina. Una seccion con condicion de apertura o
# instruccion propia dice algo aun sin preguntas y se conserva.
.form_pdf_quitar_secciones_vacias <- function(blocks) {
  n <- length(blocks)
  if (!n) return(blocks)
  es_sec <- vapply(blocks, function(b) identical(b$kind %||% "", "section"), logical(1))
  prof <- vapply(blocks, function(b) as.integer(b$profundidad %||% 0L), integer(1))
  fila <- vapply(blocks, function(b) as.integer(b$fila_survey %||% NA_integer_)[1], integer(1))
  contenido <- !es_sec & !vapply(blocks, function(b) identical(b$kind %||% "", "cover"), logical(1))
  quitar <- logical(n)
  for (k in rev(which(es_sec))) {
    b <- blocks[[k]]
    dice <- nzchar(b$opening_condition %||% "") || nzchar(b$skip %||% "") || nzchar(b$hint %||% "")
    if (dice) next
    fin <- as.integer(b$fila_fin %||% NA_integer_)[1]
    if (!is.na(fila[k]) && !is.na(fin)) {
      dentro <- contenido & !is.na(fila) & fila > fila[k] & fila <= fin
      if (!any(dentro)) quitar[k] <- TRUE
      next
    }
    sig <- if (k < n) k + 1L else NA_integer_
    while (!is.na(sig) && quitar[sig]) sig <- if (sig < n) sig + 1L else NA_integer_
    if (is.na(sig) || (es_sec[sig] && prof[sig] <= prof[k])) quitar[k] <- TRUE
  }
  blocks[!quitar]
}

# Una pregunta en un aviso: su enunciado entre comillas y su variable entre
# corchetes, como la imprime el papel ("¿En qué país nació?" [pais_origen]).
.form_pdf_pregunta_aviso <- function(survey, i) {
  nombre <- .form_pdf_chr(survey$name[i])
  texto <- .form_pdf_clean_text(.form_rt_a_plano(.form_pdf_first_nonempty(survey$paper_label[i], survey$label[i])))
  if (!nzchar(texto)) return(sprintf("[%s]", nombre))
  if (nchar(texto) > 70L) texto <- paste0(sub("\\s+\\S*$", "", substr(texto, 1L, 69L)), "...")
  sprintf("\"%s\" [%s]", texto, nombre)
}

# Lo que decidieron las columnas automáticas, para el aviso del export.
.form_pdf_aviso_columnas_auto <- function(blocks, plan) {
  anchas <- character(0)
  for (tr in plan %||% list()) {
    if (!identical(tr$columns, 1L) || !grepl("ancho", tr$reason %||% "")) next
    idx <- seq.int(tr$from, tr$to)
    secs <- Filter(function(b) identical(b$kind %||% "", "section"), blocks[idx])
    tit <- vapply(secs, function(b) .form_pdf_clean_text(b$title %||% ""), character(1))
    tit <- tit[nzchar(tit)]
    anchas <- c(anchas, if (length(tit)) sprintf("\"%s\"", tit) else "el inicio del cuestionario")
  }
  if (!length(anchas)) {
    return("Columnas automáticas: todas las secciones caben a dos columnas, así que el cuestionario sale igual que con Dos columnas. Una sección pasa a una columna cuando tiene una tabla o una lista que no cabe en media página.")
  }
  sprintf("Columnas automáticas: van a una columna %s, porque tienen una tabla o una lista que no cabe en media página; el resto va a dos columnas.",
          paste(unique(anchas), collapse = ", "))
}
