# Una nota larga se parte entre paginas en vez de saltar entera (2026-12-15).
#
# El consentimiento informado del estudio de la UNSA (949 palabras, casi una
# pagina) iba pegado a su pregunta: como las dos juntas no cabian bajo el titulo,
# saltaban a la pagina 2 y la 1 quedaba casi en blanco.

.apartados_nota <- function(n = 8L, palabras = 80L) {
  cuerpo <- paste(rep("texto del apartado", ceiling(palabras / 3)), collapse = " ")
  paste0(sprintf("**Apartado %d.** %s.", seq_len(n), cuerpo), collapse = " ")
}

.instrumento_nota_larga <- function(palabras = 80L) {
  list(
    survey = data.frame(
      type = c("note", "select_one si_no", "begin_group", "integer", "end_group"),
      name = c("nota_larga", "acepta", "g_inicio", "edad", ""),
      label = c(.apartados_nota(8L, palabras),
                paste("Declaro que he leido la informacion anterior y que conozco el proposito, las",
                      "caracteristicas, los posibles riesgos y beneficios de la investigacion, asi como el",
                      "tratamiento y uso de la informacion; por favor indica si das tu consentimiento para",
                      "participar voluntariamente en este estudio y autorizas que la informacion",
                      "proporcionada mediante la encuesta sea utilizada para los fines senalados."),
                "INICIO", "Edad", ""),
      stringsAsFactors = FALSE),
    choices = data.frame(list_name = "si_no", name = c("1", "2"), label = c("Sí", "No"),
                         stringsAsFactors = FALSE)
  )
}

.pdf_nota_larga <- function(palabras = 124L) {
  ins <- .instrumento_nota_larga(palabras)
  model <- formulario_pdf_build_model(ins$survey, ins$choices, settings = data.frame(form_title = "Prueba"),
                                      paper = list(), options = list())
  out <- tempfile(fileext = ".pdf")
  formulario_pdf_render(model, out)
  out
}

test_that("la nota larga llena la pagina 1 y sigue en la 2 con la pregunta que introduce", {
  skip_if_not_installed("pdftools")
  out <- .pdf_nota_larga()
  on.exit(unlink(out), add = TRUE)
  pag <- pdftools::pdf_text(out)
  expect_match(pag[1], "Apartado 1\\.")
  expect_match(pag[2], "Apartado 8\\.")
  expect_match(pag[2], "Declaro que he leido")
  expect_false(grepl("Declaro que he leido", pag[1], fixed = TRUE))
  # Ningun apartado se pierde ni se repite.
  todo <- paste(pag, collapse = "\n")
  for (k in 1:8) expect_equal(lengths(regmatches(todo, gregexpr(sprintf("Apartado %d\\.", k), todo))), 1L, info = k)
})

test_that("sin partir la nota, la pagina 1 queda sin ella (el caso que se corrige)", {
  skip_if_not_installed("pdftools")
  testthat::local_mocked_bindings(.form_pdf_partir_nota = function(...) NULL, .package = "prosecnurapp")
  out <- .pdf_nota_larga()
  on.exit(unlink(out), add = TRUE)
  pag <- pdftools::pdf_text(out)
  expect_false(grepl("Apartado 1.", pag[1], fixed = TRUE))
})

test_that("la nota se parte antes de un apartado, no dentro de una frase", {
  medir <- function(b) 0.1 * length(b$label_rt)
  run <- function(t, b = FALSE) list(t = t, b = b, i = FALSE, u = FALSE, s = 0)
  nota <- list(kind = "question", type = "note", full_width = TRUE, keep_with_next = TRUE, skip = "Pase a 3",
               label_rt = list(run("Titulo 1.", TRUE), run(" texto uno. "), run("Titulo 2.", TRUE),
                               run(" texto dos con un correo "), run("a@b.pe", TRUE), run(" y mas texto. "),
                               run("Titulo 3.", TRUE), run(" texto tres.")))
  nota$label <- paste0(vapply(nota$label_rt, `[[`, "", "t"), collapse = "")
  sp <- .form_pdf_partir_nota(nota, limite = 0.7, medir = medir)
  expect_false(is.null(sp))
  # Cabe hasta el apartado 3 (seis piezas); el correo en negrita no abre apartado.
  expect_length(sp$primero$label_rt, 6L)
  expect_identical(sp$resto$label_rt[[1]]$t, "Titulo 3.")
  expect_false(sp$primero$keep_with_next)
  expect_identical(sp$primero$skip, "")
  expect_true(sp$resto$keep_with_next)
  expect_identical(sp$resto$skip, "Pase a 3")
  expect_identical(paste0(sp$primero$label, sp$resto$label), nota$label)
  # Si solo cabe un trozo mas corto que el minimo, no se parte.
  expect_null(.form_pdf_partir_nota(nota, limite = 0.05, medir = medir))
  # Una nota corta no se parte nunca.
  expect_null(.form_pdf_partir_nota(nota, limite = 0.7, medir = function(b) 0.2))
})
