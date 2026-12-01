# Carga ya no crea ni edita variables calculadas (ADR 0153 §3, enmienda al 0106), F2.2.
#
# Lo que fija este archivo:
#   1. POST /api/carga/base-variables/calculada responde 410 con la causa y el
#      destino, sea una calculada nueva o una existente, y no escribe nada.
#   2. Las existentes se siguen leyendo y las columnas propias se siguen declarando.
#   3. La calculada que es el valor por caso de un indicador no se quita desde
#      Carga (409); una calculada sin indicador dueño, sí.

source("setup-load-all.R")

.bc_recurrio <- list(nombre = "recurrio", etiqueta = "Recurrió a alguna instancia",
                     regla = "alguna", variables = list("q1", "q2"), codigos = list("1"))

.bc_post <- function(sid, body) .bv_call(mount_base_variables, "POST", "/api/carga/base-variables/calculada", sid, body = body)
.bc_code <- function(r) r$error$code %||% r$code
.bc_status <- function(r) r$error$status %||% r$status

test_that("crear o editar una calculada desde Carga responde 410 y no escribe", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  base_variables_guardar_calculada(sid, "2026", .bc_recurrio)
  antes <- session_get(sid)$estudio$bases[["2026"]]$variables_calculadas
  nueva <- .bc_post(sid, c(list(base = "2026"), modifyList(.bc_recurrio, list(nombre = "otra"))))
  expect_identical(.bc_code(nueva), "E_BASE_VARIABLE_CALCULADA_EN_INDICADORES")
  expect_identical(nueva$error$message %||% nueva$message, "Los indicadores se crean en Analítica, Indicadores.")
  expect_identical(nueva$error$details$destino %||% nueva$details$destino,
                   "/analitica?pestana=indicadores&panel=nuevo-indicador")
  editar <- .bc_post(sid, c(list(base = "2026"), modifyList(.bc_recurrio, list(codigos = list("2")))))
  expect_identical(.bc_code(editar), "E_BASE_VARIABLE_CALCULADA_EN_INDICADORES")
  expect_identical(editar$error$message %||% editar$message, "Las variables calculadas se editan en Analítica, Indicadores.")
  expect_identical(session_get(sid)$estudio$bases[["2026"]]$variables_calculadas, antes)
  # La base sigue siendo explícita.
  expect_identical(.bc_code(.bc_post(sid, .bc_recurrio)), "E_BASE_REQUIRED")
  # Lo existente se sigue leyendo y las columnas propias se siguen declarando.
  g <- .bv_call(mount_base_variables, "GET", "/api/carga/base-variables", sid, base = "2026")
  expect_identical(vapply(g$calculadas, `[[`, character(1), "nombre"), "recurrio")
  d <- .bv_call(mount_base_variables, "POST", "/api/carga/base-variables/declarar", sid,
                body = list(base = "2026", declarar = list(list(name = "facultad", label = "Facultad", tipo = "text"))))
  expect_true(isTRUE(d$ok))
})

test_that("el cierre responde 410 y dice si la calculada ya existía", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  e <- tryCatch(base_variables_calculada_cerrada(sid, "2026", .bc_recurrio), api_error = function(e) e)
  expect_identical(e$status, 410)
  expect_false(e$details$existe)
})

test_that("la calculada de un indicador se quita en Indicadores, no en Carga", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  indicadores_guardar_base(sid, "2026", list(indicadores = list(list(
    id = "mayores", nombre = "Mayores", tipo = "porcentaje",
    caso = list(regla = "condiciones", condiciones = list(list(variable = "q3", min = 23)))))), 0L)
  r <- .bv_call(mount_base_variables, "DELETE", "/api/carga/base-variables/calculada", sid, base = "2026", nombre = "ind_mayores")
  expect_identical(.bc_code(r), "E_BASE_VARIABLE_CALCULADA_EN_INDICADORES")
  expect_match(r$error$message %||% r$message, "se quita en Analítica, Indicadores")
  expect_length(session_get(sid)$estudio$bases[["2026"]]$variables_calculadas, 1L)
  # Una calculada sin indicador dueño se sigue quitando.
  base_variables_guardar_calculada(sid, "2026", .bc_recurrio)
  ok <- .bv_call(mount_base_variables, "DELETE", "/api/carga/base-variables/calculada", sid, base = "2026", nombre = "recurrio")
  expect_true(isTRUE(ok$ok))
})
