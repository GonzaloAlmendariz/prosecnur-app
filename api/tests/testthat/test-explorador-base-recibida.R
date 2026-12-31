# Explorar › Recibida, Limpia y Diferencias (explorador_base_recibida.R). Tras cerrar, "Cargada" mostraba la base ya
# limpia y no quedaba dónde comprobar qué cambió.

.ebr_cerrada <- function(dir, accion = "exclude_cases") {
  d <- .m1_datos(); d$respondent_id <- NULL
  sid <- .m1_sesion(dir, datos_personas = d)
  validacion_scope_set(sid, "Personas", "reglas_custom", list(.m1_regla_edad()))
  .m2_auditar(sid, "Personas")
  scope <- validacion_scope_get(sid, "Personas")
  dec <- .limpieza_upsert_decision(list(), list(source_id = "RC_001", action_type = accion, target_variables = list("edad"),
                                                status = "ready", rationale = "No hay ficha"), scope = scope)$decisions
  validacion_scope_set(sid, "Personas", "limpieza_draft", dec)
  limpieza_finalize(sid, "Personas", validacion_scope_get(sid, "Personas"))
  list(sid = sid, datos = d)
}

test_that("después de cerrar, Explorar sigue mostrando lo recibido y la limpia aparte", {
  ctx <- .ebr_cerrada(withr::local_tempdir()); withr::defer(session_delete(ctx$sid))
  raw <- .resolve_explorar_data(ctx$sid, "Personas", "raw")$data
  final <- .resolve_explorar_data(ctx$sid, "Personas", "final")$data
  expect_identical(nrow(raw), nrow(ctx$datos))
  expect_identical(nrow(final), nrow(ctx$datos) - 3L)
  expect_identical(nrow(.explorar_base_recibida(ctx$sid, "Personas")$data), nrow(ctx$datos))
  dif <- explorar_diferencias(ctx$sid, "Personas")
  expect_true(dif$comparable)
  expect_identical(c(dif$n_recibidos, dif$n_limpios, dif$n_excluidos), c(nrow(raw), nrow(final), 3L))
  expect_length(dif$variables, 0L)
})

test_that("un valor vaciado se lista con su caso, lo recibido y el motivo", {
  ctx <- .ebr_cerrada(withr::local_tempdir(), "nullify_fields"); withr::defer(session_delete(ctx$sid))
  dif <- explorar_diferencias(ctx$sid, "Personas", "edad")
  expect_identical(vapply(dif$variables, `[[`, "", "variable"), "edad")
  expect_identical(dif$n_cambios, 3L)
  filas <- vapply(dif$cambios, `[[`, 1L, "fila")
  expect_identical(filas, c(1L, 4L, 8L))
  expect_identical(vapply(dif$cambios, `[[`, "", "recibido"), as.character(ctx$datos$edad[filas]))
  expect_identical(unique(vapply(dif$cambios, `[[`, "", "limpio")), "")
  expect_identical(unique(vapply(dif$cambios, `[[`, "", "motivo")), "No hay ficha")
})

test_that("sin cerrar no hay nada que comparar", {
  sid <- .m1_sesion(withr::local_tempdir()); withr::defer(session_delete(sid))
  expect_false(explorar_diferencias(sid, "Personas")$comparable)
  expect_error(.resolve_explorar_data(sid, "Personas", "final"), class = "api_error")
})

test_that("la comparación une por fila recibida y no por posición", {
  rec <- data.frame(id = c("a", "b", "c"), edad = c("20", "400", "30.0"))
  lim <- data.frame(id = c("b", "c"), edad = c("40", "30"))
  comp <- .explorar_comparar(rec, lim, c(2L, 3L))
  expect_identical(comp$cambian, list(edad = 1L))
  expect_identical(comp$n_excluidos, 1L)
  # Sin las filas y con distinto número de casos no se inventa una correspondencia.
  expect_null(.explorar_comparar(rec, lim))
})
