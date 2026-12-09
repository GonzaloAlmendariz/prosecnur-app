# Cuestionario impreso con contenidos extremos (casos limite, 2026-12-09).

.distritos_instrumento <- function(n = 200L) {
  list(
    survey = data.frame(type = c("select_one distritos", "integer"), name = c("distrito", "edad"),
                        label = c("¿En qué distrito vive?", "Edad"),
                        paper_layout = c("all_choices", ""), stringsAsFactors = FALSE),
    choices = data.frame(list_name = "distritos", name = sprintf("%03d", seq_len(n)),
                         label = paste("Distrito número", seq_len(n)), stringsAsFactors = FALSE)
  )
}

test_that("una pregunta con más opciones de las que caben en una hoja no pierde ninguna", {
  skip_if_not_installed("pdftools")
  ins <- .distritos_instrumento(200L)
  model <- formulario_pdf_build_model(ins$survey, ins$choices, settings = data.frame(form_title = "Prueba"),
                                      paper = list(), options = list())
  out <- tempfile(fileext = ".pdf")
  on.exit(unlink(out), add = TRUE)
  formulario_pdf_render(model, out)
  txt <- paste(pdftools::pdf_text(out), collapse = "\n")
  # Antes las opciones 51 a 200 se dibujaban por debajo del pie y no salian.
  for (i in c(1L, 51L, 120L, 200L)) {
    expect_match(txt, sprintf("Distrito número %d\\b", i), info = i)
  }
  expect_match(txt, "(continuación)", fixed = TRUE)
  expect_gt(pdftools::pdf_info(out)$pages, 3L)
})

test_that("el reparto en tramos conserva el orden y deja el pase en el último", {
  ins <- .distritos_instrumento(30L)
  bloque <- list(kind = "question", type = "select_one", number = "1",
                 label = "¿En qué distrito vive? [distrito]", hint = "Una sola", skip = "Pase a 3",
                 opening_condition = "Si vive en la provincia",
                 options = lapply(seq_len(30), function(i) list(code = sprintf("%03d", i), label = paste("D", i))))
  medir <- function(b) length(b$options) * 1  # una unidad por opcion
  tramos <- .form_pdf_partir_bloques_altos(list(bloque), limite = 12, medir = medir)
  expect_length(tramos, 3L)
  codigos <- unlist(lapply(tramos, function(t) vapply(t$options, `[[`, "", "code")))
  expect_identical(codigos, sprintf("%03d", 1:30))
  expect_identical(tramos[[1]]$label, bloque$label)
  expect_identical(tramos[[1]]$opening_condition, bloque$opening_condition)
  expect_identical(tramos[[2]]$label, "¿En qué distrito vive? (continuación) [distrito]")
  expect_identical(tramos[[2]]$opening_condition, "")
  expect_identical(c(tramos[[1]]$skip, tramos[[2]]$skip, tramos[[3]]$skip), c("", "", "Pase a 3"))
  # Lo que cabe no se toca.
  expect_identical(.form_pdf_partir_bloques_altos(list(bloque), limite = 100, medir = medir), list(bloque))
})

test_that("una palabra sin espacios más ancha que la línea se parte en el texto con formato", {
  f <- tempfile(fileext = ".pdf")
  .form_fuente_dispositivo(f)
  on.exit({ grDevices::dev.off(); .form_glifos_apagar(); unlink(f) }, add = TRUE)
  .form_fuente_region()
  palabra <- paste(rep("Supercalifragilístico", 12), collapse = "")
  runs <- list(.form_rt_run(palabra, b = TRUE), .form_rt_run(" [q_palabra]", s = -1))
  lay <- .form_pdf_rt_layout(runs, w = 0.4, fs = 8.4, line_h = 0.014)
  anchos <- vapply(lay$lineas, `[[`, numeric(1), "ancho")
  expect_gt(length(lay$lineas), 2L)
  expect_true(all(anchos <= 0.4 + 1e-6))
  expect_identical(gsub(" ", "", paste(lay$plano, collapse = "")), paste0(palabra, "[q_palabra]"))
})

test_that("el título de la cabecera no pasa de cuatro líneas", {
  largo <- paste(rep("Título larguísimo del formulario", 8), collapse = " ")
  cab <- .form_pdf_cabecera_lineas(largo)
  expect_length(cab, 4L)
  expect_false(any(grepl("…", cab, fixed = TRUE)))
  expect_identical(.form_pdf_cabecera_lineas("Encuesta corta"), "ENCUESTA CORTA")
})
