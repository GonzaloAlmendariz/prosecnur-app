# El Impreso dice de qué dependen las opciones de un campo codificado y las vueltas de una repetición (2026-12-06).

test_that("una lista larga con filtro dice de qué respuesta depende", {
  sv <- data.frame(
    type = c("select_one dep", "select_one prov", "select_one ${nombre}"),
    name = c("dep", "prov", "jefe"),
    label = c("Departamento", "Provincia", "Jefe de hogar"),
    choice_filter = c("", "dep = ${dep}", ""),
    stringsAsFactors = FALSE)
  ch <- data.frame(list_name = c("dep", rep("prov", 25)), name = c("01", sprintf("01%02d", 1:25)),
                   label = c("Amazonas", paste("Provincia", 1:25)), dep = c("", rep("01", 25)),
                   stringsAsFactors = FALSE)
  m <- formulario_pdf_build_model(sv, ch, list(form_title = "Filtro"))
  prov <- Filter(function(b) identical(b$name, "prov"), m$blocks)[[1]]
  expect_true(isTRUE(prov$coded_list))
  expect_match(prov$hint, "Opciones según la respuesta a [dep]", fixed = TRUE)
  jefe <- Filter(function(b) identical(b$name, "jefe"), m$blocks)[[1]]
  expect_match(jefe$hint, "Se elige entre las respuestas a [nombre]", fixed = TRUE)
})

test_that("una repetición dice de qué depende su número de vueltas", {
  expect_identical(.repeat_pdf_section_suffix(TRUE, "3"), " (repetible, hasta 3)")
  expect_identical(.repeat_pdf_section_suffix(TRUE, "${n_miembros}"), " (repetible, tantas veces como indique [n_miembros])")
  expect_identical(.repeat_pdf_section_suffix(TRUE, "count-selected( ${servicios} )"),
                   " (repetible, una vez por cada opción marcada en [servicios])")
  expect_identical(.repeat_pdf_section_suffix(TRUE, "count(${listado})"), " (repetible, una vez por cada registro de [listado])")
  expect_identical(.repeat_pdf_section_suffix(TRUE, "${a} + 1"), " (repetible)")
  expect_identical(.repeat_pdf_section_suffix(FALSE, "${a}"), "")
})
