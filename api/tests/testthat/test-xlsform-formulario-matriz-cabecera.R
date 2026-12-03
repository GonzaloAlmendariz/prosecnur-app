# Mata: la matriz que el editor sugiere con la fila de cabecera de la tabla (`appearance = label`) y que el motor
# descartaba entera como "preguntas inexistentes", porque esa fila no se imprime (Impreso de la capacitación,
# 2026-12-03). La cabecera sale del grupo y las preguntas van como matriz; un nombre que no existe sigue avisando.
.matriz_cabecera_modelo <- function(miembros) {
  survey <- data.frame(
    type = c("begin_group", rep("select_one escala", 4), "end_group"),
    name = c("sat", "sat_cabecera", "sat_limpieza", "sat_seguridad", "sat_parques", ""),
    label = c("Satisfacción", "¿Qué tan satisfecho está con cada servicio?", "Limpieza pública", "Seguridad ciudadana",
              "Parques", ""),
    appearance = c("field-list", "label", "list-nolabel", "list-nolabel", "list-nolabel", ""),
    stringsAsFactors = FALSE)
  choices <- data.frame(list_name = "escala", name = as.character(1:3), label = c("Poco", "Algo", "Mucho"),
                        stringsAsFactors = FALSE)
  formulario_pdf_build_model(survey, choices, list(form_title = "Demo"),
                             options = list(matrix_groups = list(list(members = miembros))))
}

test_that("la matriz sugerida con su fila de cabecera se imprime como matriz", {
  m <- .matriz_cabecera_modelo(c("sat_cabecera", "sat_limpieza", "sat_seguridad", "sat_parques"))
  expect_false(any(grepl("Grupo de matriz ignorado", m$warnings)))
  matrices <- Filter(function(b) identical(b$kind, "matrix"), m$blocks)
  expect_length(matrices, 1L)
})

test_that("un nombre que no existe en el formulario sigue descartando el grupo con su aviso", {
  m <- .matriz_cabecera_modelo(c("sat_limpieza", "sat_seguridad", "no_existe"))
  expect_true(any(grepl("preguntas inexistentes \\(no_existe\\)", m$warnings)))
})
