source("setup-load-all.R")

# Categorías decía "Ninguna pregunta de esta lista trae respuestas" para una múltiple que está en la base solo como
# columnas 0/1 por opción, mientras Frecuencias la contaba.

.mo_inst <- function() list(
  survey = data.frame(name = c("canales", "sexo"), type = c("select_multiple canales", "select_one sexo"),
                      list_name = c("canales", "sexo"), label = c("Canales", "Sexo"), stringsAsFactors = FALSE),
  choices = data.frame(list_name = c("canales", "canales", "canales", "sexo", "sexo"), name = c("1", "2", "99", "1", "2"),
                       label = c("Página web", "Correo", "Ninguno", "Mujer", "Hombre"), stringsAsFactors = FALSE),
  orders_list = NULL)
.mo_fila <- function(datos) Filter(function(v) identical(v$name, "canales"),
                                   .analitica_data_review_payload(datos, .mo_inst(), list()))[[1]]

test_that("la múltiple sin columna propia trae sus opciones y sus casos de las columnas por opción", {
  d <- data.frame(sexo = c("1", "2", "1", "2"), canales.1 = c(1, 1, 0, NA), canales.2 = c(0, 1, 0, NA), canales.99 = c(0, 0, 1, NA))
  f <- .mo_fila(d)
  expect_identical(vapply(f$opciones, `[[`, "", "code"), c("1", "2", "99"))
  expect_identical(vapply(f$opciones, `[[`, "", "label"), c("Página web", "Correo", "Ninguno"))
  expect_identical(vapply(f$opciones, `[[`, 1L, "count"), c(2L, 1L, 1L))
  expect_identical(c(f$n_non_missing, f$n_missing), c(3L, 1L))
})

test_that("con su columna propia se sigue leyendo de ella", {
  d <- data.frame(sexo = c("1", "2"), canales = c("1 2", "2"), canales.1 = c(1, 0), canales.2 = c(1, 1))
  f <- .mo_fila(d)
  cuenta <- stats::setNames(vapply(f$opciones, `[[`, 1L, "count"), vapply(f$opciones, `[[`, "", "code"))
  expect_identical(cuenta[c("1", "2")], c(`1` = 1L, `2` = 2L))
  expect_identical(f$n_non_missing, 2L)
})
