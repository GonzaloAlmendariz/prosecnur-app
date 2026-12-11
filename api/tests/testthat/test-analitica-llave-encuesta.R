# La base de una sola tabla lleva el número de encuesta como la relacional:
# `id_encuesta`, desde `_index`, primera columna y con su rótulo (InfoACNUR 2026).

test_that("la base simple recibe id_encuesta desde _index aunque _index ya se haya quitado", {
  origen <- data.frame(`_index` = c(4L, 7L, 9L), p1 = c("1", "2", "1"), check.names = FALSE)
  entrega <- origen[, "p1", drop = FALSE]
  out <- .analitica_llave_encuesta_simple(entrega, origen = origen)
  expect_identical(names(out)[1], "id_encuesta")
  expect_identical(as.vector(out$id_encuesta), c("4", "7", "9"))
  expect_identical(attr(out$id_encuesta, "label"), "Identificador de la encuesta")
  expect_false("_index" %in% names(out))
})

test_that("sin _index usable no se inventa un número de encuesta", {
  sin <- data.frame(p1 = c("1", "2"))
  expect_identical(.analitica_llave_encuesta_simple(sin), sin)
  repetido <- data.frame(`_index` = c(1L, 1L), p1 = c("1", "2"), check.names = FALSE)
  expect_false("id_encuesta" %in% names(.analitica_llave_encuesta_simple(repetido)))
  vacio <- data.frame(`_index` = c(1L, NA), p1 = c("1", "2"), check.names = FALSE)
  expect_false("id_encuesta" %in% names(.analitica_llave_encuesta_simple(vacio)))
})

test_that("el libro de una base simple documenta id_encuesta", {
  data <- data.frame(`_index` = c(1L, 2L), p1 = c("1", "2"), check.names = FALSE)
  survey <- data.frame(type = "select_one si_no", name = "p1", label = "P1", stringsAsFactors = FALSE)
  attr(data, "instrumento_reporte") <- list(survey = survey)
  local_mocked_bindings(.analitica_relational_spec = function(sid) NULL)
  out <- .arx_llaves_para_libro("sid", "default", data)
  expect_identical(names(out)[1], "id_encuesta")
  sv <- attr(out, "instrumento_reporte")$survey
  expect_identical(sv$name[1], "id_encuesta")
  expect_identical(sv$label[1], "Identificador de la encuesta")
})
