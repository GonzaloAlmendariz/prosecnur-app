# Pregunta `range` en el cuestionario impreso (PDF y Word comparten el modelo de
# `formulario_pdf_build_model`). En el teléfono es un deslizador de `start` a
# `end` con su `step`; en papel va como una fila de casillas, una por valor, y se
# numera como cualquier pregunta. Antes el motor no la reconocía y salía sin
# número, sin código y con una caja vacía (práctica de la capacitación, 2026-12-03).

# Valores por omisión de ODK cuando `parameters` no los trae.
.FORM_RANGO_DEFECTO <- list(start = 1, end = 10, step = 1)
# Más casillas que esto no caben en una fila legible: va como campo para anotar el número.
.FORM_RANGO_MAX_CASILLAS <- 21L

.form_rango_parametros <- function(parameters) {
  txt <- .form_pdf_chr(parameters)
  leer <- function(clave) {
    m <- regmatches(txt, regexec(paste0("(?:^|\\s)", clave, "\\s*=\\s*(-?[0-9]+(?:\\.[0-9]+)?)"), txt, perl = TRUE))[[1]]
    if (length(m) == 2L) as.numeric(m[2]) else .FORM_RANGO_DEFECTO[[clave]]
  }
  list(start = leer("start"), end = leer("end"), step = leer("step"))
}

# Opciones con la forma de `.form_pdf_choices_by_list` (code, label, paper_skip), o
# lista vacía si el rango no se puede escribir en casillas.
.form_rango_opciones <- function(parameters) {
  p <- .form_rango_parametros(parameters)
  paso <- abs(p$step)
  if (!is.finite(paso) || paso == 0) return(list())
  valores <- if (p$end >= p$start) seq(p$start, p$end, by = paso) else seq(p$start, p$end, by = -paso)
  if (!length(valores) || length(valores) > .FORM_RANGO_MAX_CASILLAS) return(list())
  lapply(valores, function(v) {
    s <- format(v, trim = TRUE, scientific = FALSE, drop0trailing = TRUE)
    # El valor va como código, en negrita para encerrarlo, y sin etiqueta: con los dos saldría repetido ("0 0").
    list(code = s, label = "", label_rt = NULL, paper_skip = "")
  })
}
