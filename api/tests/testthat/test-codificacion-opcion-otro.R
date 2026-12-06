# Regla única de la opción "Otro" por su rótulo (A4 de la segunda pasada de Procesamiento).

source("setup-load-all.R")

test_that("un rótulo de Otro se reconoce y uno con contenido propio no", {
  si <- c("Otro", "Otros", "Otra:", "Other", "Otro, especifique", "Otros (detallar)", "OTRA ¿Cuál?",
          "Otro (especificar)", "Especifique otro", "<b>Otro</b>")
  no <- c("Otro pariente", "Encuestado u otro miembro del hogar", "¿Cuál?", "No sabe", "No responde",
          "Ninguno", "", NA)
  expect_true(all(.codif_rotulo_es_otro(si)), info = paste(si[!.codif_rotulo_es_otro(si)], collapse = ", "))
  expect_false(any(.codif_rotulo_es_otro(no)), info = paste(no[.codif_rotulo_es_otro(no)], collapse = ", "))
})

test_that("una pregunta de opción única publica sus opciones con la marca de Otro", {
  inst <- list(choices = data.frame(list_name = c("tenencia", "tenencia", "tenencia", "tenencia"),
                                    name = c("1", "2", "98", "99"),
                                    label = c("Propia", "Alquilada", "No sabe", "Otro, especifique"),
                                    stringsAsFactors = FALSE))
  op <- .codif_opciones_so("tenencia", inst)
  expect_length(op, 4L)
  expect_identical(vapply(op, `[[`, logical(1), "es_otros_por_rotulo"), c(FALSE, FALSE, FALSE, TRUE))
  expect_identical(op[[4]]$codigo, "99")
  expect_identical(.codif_opciones_so("", inst), list())
})
