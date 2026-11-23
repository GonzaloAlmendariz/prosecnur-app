# Una condición sobre cuántas opciones marcó se redacta con el número en su concordancia: "más de 1 opción", no
# "más de 1 opciones" (encuesta DCI de medios, 2026-11-23: el orden se pregunta solo si marcó más de una).
.conteo_demo <- function(op, n) {
  survey <- data.frame(
    type = c("select_multiple medios", "text"),
    name = c("p1", "p2"),
    label = c("¿Qué medios usas?", "¿Por qué?"),
    relevant = c("", sprintf("count-selected(${p1}) %s %s", op, n)),
    stringsAsFactors = FALSE)
  choices <- data.frame(list_name = "medios", name = c("1", "2", "3"), label = c("Web", "Radio", "Prensa"),
                        stringsAsFactors = FALSE)
  model <- formulario_pdf_build_model(survey, choices, list(form_title = "Demo"), options = list(logic_language = "condiciones"))
  paste(vapply(.cuestionario_logica_impresa(model), `[[`, "", "texto"), collapse = " | ")
}

test_that("con 1 el conteo va en singular y con más de 1 en plural", {
  expect_match(.conteo_demo(">", 1), "marcó más de 1 opción(?!es)", perl = TRUE)
  expect_match(.conteo_demo(">", 2), "marcó más de 2 opciones")
  expect_match(.conteo_demo(">=", 1), "1 o más opciones")
  expect_no_match(.conteo_demo("=", 1), "1 opciones")
})
