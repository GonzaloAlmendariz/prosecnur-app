# Dos reglas que marcan el mismo valor del mismo caso son un solo hallazgo (limpieza_hallazgos_coincidentes.R).

.hc_sesion <- function(dir, segunda) {
  sid <- .m1_sesion(dir)
  validacion_scope_set(sid, "Personas", "reglas_custom", list(.m1_regla_edad("RC_001"), segunda))
  .m2_auditar(sid, "Personas")
  sid
}
.hc_decidir <- function(sid, ...) {
  scope <- validacion_scope_get(sid, "Personas")
  d <- .limpieza_upsert_decision(scope$limpieza_draft %||% list(), list(status = "ready", rationale = "x", ...),
                                 scope = scope)$decisions
  validacion_scope_set(sid, "Personas", "limpieza_draft", d)
}
.hc_cola <- function(sid) build_limpieza(validacion_scope_get(sid, "Personas"), sid, "Personas")$decision_queue

test_that("dos reglas con los mismos casos son un hallazgo y una decisión las cierra", {
  # Edades del juego: 15 y 26 fuera de 16 a 25, y 30. Las dos reglas marcan C01, C04 y C08.
  sid <- .hc_sesion(withr::local_tempdir(), .m1_regla("RC_002", "rango_num", list("edad"), list(min = 15.5, max = 25.5)))
  withr::defer(session_delete(sid))
  cola <- .hc_cola(sid)
  expect_length(cola, 1L)
  expect_identical(cola[[1]]$n_casos, 3L)
  expect_identical(cola[[1]]$reglas_coincidentes[[1]]$source_id, "RC_002")
  expect_true(cola[[1]]$pending)
  .hc_decidir(sid, source_id = "RC_001", action_type = "nullify_fields", target_variable = "edad")
  cola <- .hc_cola(sid)
  expect_length(cola, 1L)
  expect_false(cola[[1]]$pending)
  expect_no_error(limpieza_finalize(sid, "Personas", validacion_scope_get(sid, "Personas")))
})

test_that("con casos en común, la decisión de una cubre solo los que comparte", {
  # La segunda marca C01, C04, C06 (16) y C08.
  sid <- .hc_sesion(withr::local_tempdir(), .m1_regla("RC_002", "rango_num", list("edad"), list(min = 17, max = 25)))
  withr::defer(session_delete(sid))
  expect_length(.hc_cola(sid), 2L)
  .hc_decidir(sid, source_id = "RC_001", action_type = "nullify_fields", target_variable = "edad")
  por_id <- function(cola) stats::setNames(cola, vapply(cola, `[[`, "", "source_id"))
  otra <- por_id(.hc_cola(sid))$RC_002
  expect_identical(c(otra$n_casos_cubiertos, otra$n_casos_pendientes), c(3L, 1L))
  expect_true(otra$pending)
})

test_that("dejar como está una regla no decide sobre otra que marca más casos", {
  sid <- .hc_sesion(withr::local_tempdir(), .m1_regla("RC_002", "rango_num", list("edad"), list(min = 17, max = 25)))
  withr::defer(session_delete(sid))
  .hc_decidir(sid, source_id = "RC_001", action_type = "ignore_rule")
  otra <- Filter(function(q) identical(q$source_id, "RC_002"), .hc_cola(sid))[[1]]
  expect_identical(otra$n_casos_pendientes, 4L)
})
