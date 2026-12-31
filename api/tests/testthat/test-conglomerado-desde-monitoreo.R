# 07-F5: en una muestra por manzanas sin esa columna en la base, la precisión no la consideraba y no lo decía.

.cgl_base <- function() data.frame(`_uuid` = c("a", "b", "c", "x", ""), p = 1:5, check.names = FALSE)
.cgl_monit <- function() data.frame(`_uuid` = c("c", "b", "a", "d", "d", ""), ump = c(9, 7, 7, 1, 2, 3), check.names = FALSE)

test_that("la columna se empareja por el identificador, nunca por posición, y cuenta los casos sin coincidencia", {
  o <- .cgl_oferta(.cgl_base(), .cgl_monit())
  expect_identical(o[c("columna", "llave", "casos", "coinciden", "conglomerados")],
                   list(columna = "ump", llave = "_uuid", casos = 5L, coinciden = 3L, conglomerados = 2L))
  s <- list(conglomerado_monitoreo = list(default = o[c("columna", "llave")]), monitoreo_snapshot = list(data = .cgl_monit()))
  expect_identical(.cgl_aplicar(s, list(default = .cgl_base()))$default$ump, c("7", "7", "9", NA, NA))
  # Un identificador repetido en Monitoreo no dice cuál de sus filas es.
  expect_null(.cgl_oferta(data.frame(`_uuid` = "d", check.names = FALSE), .cgl_monit()))
  expect_null(.cgl_oferta(data.frame(id = 1), .cgl_monit()))
})

test_that("la base que ya trae la columna conserva la suya, y sin decisión no cambia nada", {
  propia <- cbind(.cgl_base(), ump = 5)
  s <- list(conglomerado_monitoreo = list(default = list(columna = "ump", llave = "_uuid")), monitoreo_snapshot = list(data = .cgl_monit()))
  expect_identical(.cgl_aplicar(s, list(default = propia))$default, propia)
  expect_identical(.cgl_aplicar(s[2], list(default = .cgl_base()))$default, .cgl_base())
})

test_that("la nota dice que la prueba no considera las manzanas cuando la muestra es por manzanas y la base no las trae", {
  r <- .sig_regla_propuesta(.cgl_base(), "conglomerados")
  expect_match(.sig_texto_metodo(r), "^Prueba sin considerar las manzanas o las aulas, que la base no trae, p < 0.05")
  guardada <- .sig_regla_del_estudio(list(significancia = r[names(r)], diseno_muestral = list(clase = "conglomerados")), .cgl_base())$regla
  expect_match(.sig_texto_metodo(guardada), "sin considerar las manzanas")
  con <- .sig_regla_propuesta(cbind(.cgl_base(), ump = 1:5), "conglomerados")
  expect_match(.sig_texto_metodo(con), "^Rao-Scott por ")
  expect_match(.sig_texto_metodo(.sig_regla_propuesta(.cgl_base(), "probabilistico")), "^Prueba con la varianza del diseño")
})

test_that("el margen del indicador no se publica en una muestra por manzanas, tampoco con la regla solo propuesta", {
  expect_identical(.indicadores_margen_motivo(NULL, .cgl_base(), "conglomerados"), INDICADORES_PIE_MARGEN_SIN_CONGLOMERADO)
  expect_identical(.indicadores_margen_motivo(NULL, cbind(.cgl_base(), ump = 1), "conglomerados"), INDICADORES_PIE_MARGEN_DISENO)
  expect_null(.indicadores_margen_motivo(NULL, .cgl_base(), "probabilistico"))
})
