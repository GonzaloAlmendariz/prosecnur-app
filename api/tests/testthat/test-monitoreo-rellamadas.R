# El momento de una rellamada corregido a mano. Datos sintéticos.

test_that("se guarda uno por caso, se reemplaza y se puede volver a lo de la hoja", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  monitoreo_rellamada_guardar(sid, "TEL-001", fecha = "2026-11-21", fila = "2026-11-16|2|Contactar después")
  monitoreo_rellamada_guardar(sid, "TEL-002", fecha = "2026-11-16", hora = 18)
  x <- monitoreo_rellamada_guardar(sid, "tel001") # sin momento, a propósito
  expect_length(x, 2L)
  hecho <- Filter(function(r) identical(r$codigo, "tel001"), x)[[1]]
  expect_identical(hecho$fecha, "")
  expect_true(is.na(hecho$hora))
  expect_identical(.monitoreo_rellamadas_de_sesion(session_get(sid)), x)
  x <- monitoreo_rellamada_quitar(sid, "TEL-001")
  expect_identical(vapply(x, `[[`, "", "codigo"), "TEL-002")
  expect_identical(x[[1]]$hora, 18L)
})

test_that("una fecha o una hora que no existe se rechaza y no cambia nada", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  codigo <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
  expect_identical(codigo(monitoreo_rellamada_guardar(sid, "A", fecha = "2026-02-31")), "E_MONITOREO_RELLAMADA")
  expect_identical(codigo(monitoreo_rellamada_guardar(sid, "A", hora = 25)), "E_MONITOREO_RELLAMADA")
  expect_identical(codigo(monitoreo_rellamada_guardar(sid, "")), "E_MONITOREO_RELLAMADA")
  expect_length(.monitoreo_rellamadas_de_sesion(session_get(sid)), 0L)
})
