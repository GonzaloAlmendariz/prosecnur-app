# Mata: una pregunta `range` que el impreso no reconoce y sale sin número, sin `[variable]` y con una caja vacía,
# como si fuera una nota (práctica de la capacitación, 2026-12-03).
.rango_modelo <- function(parameters) {
  survey <- data.frame(
    type = c("integer", "range", "text"),
    name = c("edad", "nota_municipio", "comentario"),
    label = c("¿Cuántos años tiene?", "Del 0 al 10, ¿qué nota le pone a la municipalidad?", "¿Por qué?"),
    parameters = c("", parameters, ""),
    stringsAsFactors = FALSE)
  choices <- data.frame(list_name = character(0), name = character(0), label = character(0), stringsAsFactors = FALSE)
  model <- formulario_pdf_build_model(survey, choices, list(form_title = "Demo"))
  preguntas <- Filter(function(b) identical(b$kind, "question"), model$blocks)
  stats::setNames(preguntas, vapply(preguntas, `[[`, "", "name"))
}

test_that("un range se numera como pregunta y muestra una casilla por valor", {
  p <- .rango_modelo("start=0 end=10 step=1")
  expect_equal(unname(vapply(p, function(b) as.character(b$number), "")), c("1", "2", "3"))
  expect_match(p$nota_municipio$var_tag, "nota_municipio")
  expect_identical(p$nota_municipio$type, "select_one")
  expect_identical(vapply(p$nota_municipio$options, `[[`, "", "code"), as.character(0:10))
  # El valor va una sola vez: sin etiqueta que repita el código.
  expect_true(all(vapply(p$nota_municipio$options, function(o) !nzchar(o$label), logical(1))))
})

test_that("sin parameters usa el 1 a 10 de ODK y un rango largo va como campo numérico", {
  expect_identical(vapply(.rango_modelo("")$nota_municipio$options, `[[`, "", "code"), as.character(1:10))
  largo <- .rango_modelo("start=0 end=100 step=1")$nota_municipio
  expect_identical(largo$type, "integer")
  expect_length(largo$options, 0)
  expect_identical(vapply(.rango_modelo("start=0 end=1 step=0.5")$nota_municipio$options, `[[`, "", "code"), c("0", "0.5", "1"))
})

# Mata: la escala de un range que en papel llena menos de la mitad de su caja porque cada casilla mide lo que su
# código (Impreso de la capacitación, 2026-12-03). Las casillas se reparten el ancho; con etiquetas no cambia nada.
test_that("las casillas de la escala se reparten el ancho de la fila", {
  for (parametros in c("start=0 end=10 step=1", "start=0 end=20 step=1", "start=1 end=5 step=0.5")) {
    opciones <- .rango_modelo(parametros)$nota_municipio$options
    for (w in c(0.4, 0.86)) {
      expect_equal(.form_pdf_celda_codigo(opciones, w, 0.03) * length(opciones), w)
    }
  }
  # De 0 a 20 son 21 casillas: el tope general de opciones por pregunta (18) no la vuelve un campo codificado.
  veintiuno <- .rango_modelo("start=0 end=20 step=1")$nota_municipio$options
  expect_length(veintiuno, 21L)
  # Y va en una fila: cada casilla solo necesita el ancho de su código, no el de la columna de códigos.
  expect_true(.form_pdf_options_horizontal(veintiuno, 0.86, 0.05))
  con_etiqueta <- list(list(code = "1", label = "Sí"), list(code = "2", label = "No"))
  expect_identical(.form_pdf_celda_codigo(con_etiqueta, 0.86, 0.03), 0.03)
})
