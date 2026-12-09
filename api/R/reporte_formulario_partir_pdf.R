# Pregunta con opciones mas alta que una pagina (casos limite, 2026-12-09).
#
# El paginado de `formulario_pdf_render()` no parte bloques: uno que no cabe en
# la pagina se dibuja igual desde arriba de una pagina nueva. Con una pregunta
# cerrada impresa con todas sus opciones (`paper_layout = all_choices`, p. ej.
# 200 distritos) el bloque medía tres paginas y se dibujaba en una: las opciones
# 51 a 200 caian por debajo del pie, encima del folio y fuera de la hoja. El
# cuestionario salia sin ellas y sin aviso.
#
# Aqui la pregunta se reparte en tramos que si caben: el primero lleva el
# enunciado y la condicion de apertura; los siguientes repiten el enunciado con
# "(continuación)" y llevan solo sus opciones; el pase (skip) va al final del
# ultimo. Cada tramo es un bloque normal, asi que el paginado y el reparto en
# columnas siguen igual. `medir(bloque)` es la altura del bloque al ancho donde
# se va a dibujar (la misma funcion que usa el render).

.FORM_PDF_SUFIJO_CONTINUACION <- " (continuación)"

.form_pdf_partible <- function(block) {
  identical(block$kind %||% "question", "question") &&
    (block$type %||% "") %in% c("select_one", "select_multiple") &&
    !isTRUE(block$coded_list) && !isTRUE(block$escala) &&
    length(block$options %||% list()) > 1L
}

# Tramo `parte` (1, 2, ...) de `block` con las opciones `idx`.
.form_pdf_tramo_opciones <- function(block, idx, parte, ultimo) {
  b <- block
  b$options <- block$options[idx]
  if (parte > 1L) {
    # Antes de la etiqueta de la variable (" [distrito]") si el enunciado la trae.
    lbl <- .form_pdf_chr(block$label)
    b$label <- if (grepl(" \\[[^][]+\\]$", lbl)) {
      sub("( \\[[^][]+\\])$", paste0(.FORM_PDF_SUFIJO_CONTINUACION, "\\1"), lbl)
    } else paste0(lbl, .FORM_PDF_SUFIJO_CONTINUACION)
    b$label_rt <- NULL
    b$hint <- ""
    b$hint_rt <- NULL
    b$opening_condition <- ""
  }
  if (!ultimo) b$skip <- ""
  b
}

# Cuantas opciones, desde `desde`, caben en `limite` con el tramo `parte`.
# Al menos una: una opcion sola mas alta que la pagina no se puede partir aqui.
.form_pdf_cuantas_caben <- function(block, desde, parte, limite, medir) {
  n <- length(block$options)
  lo <- desde; hi <- n
  cabe <- function(hasta) {
    medir(.form_pdf_tramo_opciones(block, desde:hasta, parte, ultimo = hasta == n)) <= limite
  }
  if (cabe(n)) return(n)
  if (!cabe(lo)) return(lo)
  while (hi - lo > 1L) {
    mid <- (lo + hi) %/% 2L
    if (cabe(mid)) lo <- mid else hi <- mid
  }
  lo
}

# Reparte cada pregunta que no cabe en `limite` en tramos que si caben.
.form_pdf_partir_bloques_altos <- function(blocks, limite, medir) {
  out <- list()
  for (b in blocks) {
    if (!.form_pdf_partible(b) || medir(b) <= limite) {
      out[[length(out) + 1L]] <- b
      next
    }
    n <- length(b$options)
    desde <- 1L; parte <- 1L
    while (desde <= n) {
      hasta <- .form_pdf_cuantas_caben(b, desde, parte, limite, medir)
      out[[length(out) + 1L]] <- .form_pdf_tramo_opciones(b, desde:hasta, parte, ultimo = hasta == n)
      desde <- hasta + 1L; parte <- parte + 1L
    }
  }
  out
}

# Lineas del titulo en la cabecera de cada pagina: caben cuatro sobre la regla
# (0.922) y una quinta la cruzaba. La portada lo trae entero; aqui se corta
# en la cuarta linea, sin puntos suspensivos (regla de redaccion).
.form_pdf_cabecera_lineas <- function(titulo, max_lineas = 4L) {
  cab <- .form_pdf_wrap(toupper(.form_pdf_chr(titulo)), 62)
  if (length(cab) <= max_lineas) return(cab)
  cab[seq_len(max_lineas)]
}
