test_that("el idioma principal recupera su nombre si el formulario tiene otros", {
  survey <- data.frame(type = "text", name = "p1", label = "Nombre", `label::English (en)` = "Name",
                       hint = "", check.names = FALSE)
  choices <- data.frame(list_name = "sn", name = "1", label = "Sí")
  settings <- data.frame(form_id = "f", default_language = "Español (es)")
  r <- xlsform_nombrar_idioma_principal(survey, choices, settings)
  expect_named(r$survey, c("type", "name", "label::Español (es)", "label::English (en)", "hint::Español (es)"))
  expect_named(r$choices, c("list_name", "name", "label::Español (es)"))
  expect_equal(r$survey[["label::Español (es)"]], "Nombre")
})

test_that("un formulario en un solo idioma, o sin idioma declarado, sale igual", {
  survey <- data.frame(type = "text", name = "p1", label = "Nombre")
  settings <- data.frame(form_id = "f", default_language = "es")
  expect_equal(xlsform_nombrar_idioma_principal(survey, survey, settings)$survey, survey)
  survey[["label::English (en)"]] <- "Name"
  settings$default_language <- ""
  expect_equal(xlsform_nombrar_idioma_principal(survey, survey, settings)$survey, survey)
})

test_that("el archivo que se publica en Kobo lleva los dos idiomas", {
  hoja <- function(df) list(columns = as.list(names(df)), rows = lapply(seq_len(nrow(df)), function(i) as.list(unname(unlist(df[i, ])))))
  path <- withr::local_tempfile(fileext = ".xlsx")
  xlsform_kobo_escribir_xlsx(list(
    survey = hoja(data.frame(type = "text", name = "p1", label = "Nombre", `label::English (en)` = "Name", check.names = FALSE)),
    choices = hoja(data.frame(list_name = "sn", name = "1", label = "Sí", `label::English (en)` = "Yes", check.names = FALSE)),
    settings = hoja(data.frame(form_id = "f", default_language = "Español (es)"))
  ), path)
  expect_setequal(names(openxlsx::read.xlsx(path, "survey", sep.names = " ")),
                  c("type", "name", "label::Español (es)", "label::English (en)"))
})
