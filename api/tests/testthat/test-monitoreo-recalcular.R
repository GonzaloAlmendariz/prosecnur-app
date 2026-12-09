# Actualizar › Recalcular limpia "Por recalcular" cuando solo cambió la
# configuración (checklist-cierre-revamp-monitoreo-2026-12-06, ítem 23).

snapshot_al_dia <- function() {
  list(generated_at = "2026-12-08T10:00:00Z", generation_status = "complete", data = data.frame(x = 1:3))
}

test_that("un cambio de configuración se resuelve con Recalcular", {
  sid <- session_create()
  session_set(sid, "monitoreo_snapshot", .monitoreo_marcar_por_recalcular(snapshot_al_dia(), "configuracion"))
  snap <- session_get(sid)$monitoreo_snapshot
  expect_true(snap$pending_regeneration)
  expect_identical(snap$generation_status, "stale")

  out <- monitoreo_recalcular_sesion(sid)
  expect_true(out$recalculado)
  snap <- session_get(sid)$monitoreo_snapshot
  expect_false(isTRUE(snap$pending_regeneration))
  expect_identical(snap$generation_status, "complete")
  expect_null(snap$generation_status_previo)
})

test_that("el estado previo se devuelve: un corte parcial sigue parcial", {
  sid <- session_create()
  previo <- snapshot_al_dia()
  previo$generation_status <- "partial"
  marcado <- .monitoreo_marcar_por_recalcular(.monitoreo_marcar_por_recalcular(previo, "configuracion"), "configuracion")
  session_set(sid, "monitoreo_snapshot", marcado)
  monitoreo_recalcular_sesion(sid)
  expect_identical(session_get(sid)$monitoreo_snapshot$generation_status, "partial")
})

test_that("un cambio de fuentes no se limpia sin leerlas, aunque luego cambie la configuración", {
  sid <- session_create()
  snap <- .monitoreo_marcar_por_recalcular(snapshot_al_dia(), "fuentes")
  snap <- .monitoreo_marcar_por_recalcular(snap, "configuracion")
  session_set(sid, "monitoreo_snapshot", snap)
  out <- monitoreo_recalcular_sesion(sid)
  expect_false(out$recalculado)
  expect_identical(out$motivo, "fuentes")
  expect_true(session_get(sid)$monitoreo_snapshot$pending_regeneration)
})

test_that("sin marca no hay nada que recalcular", {
  sid <- session_create()
  session_set(sid, "monitoreo_snapshot", snapshot_al_dia())
  expect_identical(monitoreo_recalcular_sesion(sid)$motivo, "al_dia")
})

test_that("guardar la configuración marca el corte y Recalcular lo limpia", {
  sid <- session_create()
  session_set(sid, "monitoreo_snapshot", snapshot_al_dia())
  .monitoreo_store_config(sid, list(), rebuild_dashboard = TRUE)
  expect_true(session_get(sid)$monitoreo_snapshot$pending_regeneration)
  expect_true(monitoreo_recalcular_sesion(sid)$recalculado)
  expect_false(isTRUE(session_get(sid)$monitoreo_snapshot$pending_regeneration))
})

test_that("un corte reabierto sin estado guardado no se lee como por recalcular", {
  # El .pulso no guarda generation_status: al abrir, la barra decía "Por
  # recalcular" y Recalcular no lo limpiaba (no había nada pendiente).
  reabierto <- list(generated_at = "2026-10-25T12:00:00Z", data = data.frame(x = 1))
  expect_identical(.monitoreo_estado_de_generacion(reabierto, 1L), "complete")
  expect_identical(.monitoreo_estado_de_generacion(list(data = data.frame(x = 1)), 1L), "stale")
  expect_identical(.monitoreo_estado_de_generacion(list(), 0L), "")
  marcado <- .monitoreo_marcar_por_recalcular(reabierto, "configuracion")
  expect_identical(.monitoreo_estado_de_generacion(marcado, 1L), "stale")
})
