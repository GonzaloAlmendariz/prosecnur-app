# Escala Likert en fila en el Word del cuestionario (pedido de Gonzalo,
# 2026-12-08), igual que en el PDF (reporte_formulario_escala_pdf.R): una tabla
# con una celda del mismo ancho por categoria, la categoria arriba sobre la
# zebra y su codigo debajo, en negrita. La decide el modelo (`block$escala`).
# Si la palabra mas larga no cabe en su celda ni al cuerpo minimo, devuelve
# NULL y la pregunta sale como lista: nunca se corta una palabra.

.FORM_ESCALA_WORD_PAD_PT <- 5

.form_word_escala_flextable <- function(opts, usable = .form_word_ancho_util_in(1L),
                                        enunciado = "", hint = "",
                                        enunciado_rt = NULL, hint_rt = NULL) {
  n <- length(opts)
  if (n < 2L) return(NULL)
  codes  <- vapply(opts, function(o) .form_pdf_clean_text_safe(o$code %||% ""), character(1))
  labels <- vapply(opts, function(o) .form_pdf_clean_text_safe(o$label %||% o$code %||% ""), character(1))
  celda_in <- usable / n
  cuerpo <- .std_cuestionario("tipografia", "cuerpo")
  minimo <- .std_cuestionario("tipografia", "minimo")
  util_pt <- celda_in * 72 - .FORM_ESCALA_WORD_PAD_PT * 2
  tam <- NA_real_
  # Solo cuerpos que el cuestionario ya usa (cuerpo, 8.5 y minimo): la escala
  # no agrega un tamaño nuevo a la tipografía del documento.
  for (fs in unique(c(cuerpo, 8.5, minimo)[c(cuerpo, 8.5, minimo) <= cuerpo & c(cuerpo, 8.5, minimo) >= minimo])) {
    if (.form_word_palabra_mas_ancha_pt(labels, fs) <= util_pt) { tam <- fs; break }
  }
  if (is.na(tam)) return(NULL)
  ids <- paste0("e", seq_len(n))
  df <- as.data.frame(stats::setNames(as.list(labels), ids), stringsAsFactors = FALSE)
  df <- rbind(df, as.data.frame(stats::setNames(as.list(codes), ids), stringsAsFactors = FALSE))
  ft <- flextable::flextable(df)
  if (!nzchar(.form_pdf_clean_text(enunciado %||% ""))) {
    ft <- flextable::delete_part(ft, part = "header")
  }
  ft <- flextable::fontsize(ft, size = cuerpo, part = "all")
  ft <- flextable::fontsize(ft, i = 1L, size = tam, part = "body")
  ft <- flextable::bold(ft, i = 2L, part = "body")
  ft <- flextable::align(ft, align = "center", part = "body")
  ft <- flextable::valign(ft, i = 1L, valign = "center", part = "body")
  ft <- flextable::bg(ft, i = 1L, bg = .std_cuestionario("colores", "cebra"), part = "body")
  for (j in ids) ft <- flextable::width(ft, j = j, width = celda_in)
  ft <- .form_word_opciones_rt(ft, opts, labels, ids)
  ft <- .form_word_cabecera_enunciado(ft, names(df), enunciado, hint, enunciado_rt, hint_rt)
  # Como las demas tablas: en dos columnas `cantSplit` hace que LibreOffice
  # descarte filas (se perdia la fila de codigos); ahi la mantiene junta
  # `keepNext` (.form_word_table_base).
  ft <- .form_word_table_base(ft, names(df), no_split = .form_word_tramo_is_full(usable))
  ft
}
