# Lo que pyxform 5 rechaza bloquea publicar (validación de flujos, 2026-12-10).

.vc_df <- function(...) as.data.frame(list(...), stringsAsFactors = FALSE)

test_that("tipo desconocido, cálculo vacío, opción sin código y repetida son errores", {
  survey <- .vc_df(type = c("selec_one sn", "calculate", "select_one sn or_other", "begin group", "end group", "dateTime"),
                   name = c("p1", "c1", "p2", "g", "", "f"), label = c("P", "", "P2", "G", "", "F"),
                   calculation = c("", "", "", "", "", ""))
  choices <- .vc_df(list_name = c("sn", "sn", "sn"), name = c("1", "1", ""), label = c("Sí", "No", "Otro"))
  d <- xlsform_editor_validar_conversion(survey, choices, .vc_df(form_id = "x"))
  ids <- vapply(d, `[[`, "", "id")
  expect_setequal(ids, c("type-unknown-0", "calculate-1", "catalog-duplicate-1", "catalog-code-2"))
  expect_true(all(vapply(d, `[[`, "", "level") == "error"))
})

test_that("allow_choice_duplicates permite códigos repetidos", {
  choices <- .vc_df(list_name = c("sn", "sn"), name = c("1", "1"), label = c("Sí", "No"))
  d <- xlsform_editor_validar_conversion(.vc_df(type = "select_one sn", name = "p", label = "P"), choices,
                                         .vc_df(form_id = "x", allow_choice_duplicates = "yes"))
  expect_length(d, 0L)
})

test_that("el validador del editor incluye estos errores", {
  survey <- .vc_df(type = c("interger"), name = "edad", label = "Edad")
  d <- xlsform_editor_validate(survey, .vc_df(list_name = "sn", name = "1", label = "Sí"), .vc_df(form_id = "x"))
  expect_true("type-unknown-0" %in% vapply(d, `[[`, "", "id"))
})
