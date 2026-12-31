# Si ninguna fuente responde, el corte anterior queda intacto
# (monitoreo_ultima_actualizacion.R).

.mua_sesion <- function() {
  sid <- session_create()
  session_set(sid, "monitoreo_config", monitoreo_normalize_config(list(monitoreo_profile = list(family = "telefonico")), data.frame()))
  session_set(sid, "monitoreo_sources", list(list(id = "k1", kind = "kobo", role = "respuestas", label = "Encuesta",
    asset_uid = "aFixture", enabled = TRUE, last_sync_at = "2026-11-16T23:10:00Z")))
  session_set(sid, "monitoreo_snapshot", list(synced_at = "2026-11-16T23:10:00Z", generation_status = "complete",
    data = data.frame(.source_id = "k1", `_id` = 1:3, check.names = FALSE), dashboard = list(marca = "previo"), dashboard_cache_token = "t"))
  sid
}
.mua_fallo <- function(sid) list(ok = FALSE, synced_at = "2026-12-23T21:20:00Z", n_rows = 0L, n_sources = 0L,
  errors = list(list(source_id = "k1", source_label = "Encuesta", message = "Token rechazado.")),
  data = data.frame(), sources = session_get(sid)$monitoreo_sources, config = list(), sync_summary = list())

test_that("un Actualizar sin lecturas no cambia la fecha, los datos ni el tablero del corte", {
  for (aplicar in list(monitoreo_sync_apply_deferred, function(sid, r) {
    local_mocked_bindings(.monitoreo_state_payload = function(sid, ...) list(ultima_actualizacion = session_get(sid)$monitoreo_snapshot$ultima_actualizacion))
    monitoreo_sheets_sync_apply_result(sid, r)
  })) {
    sid <- .mua_sesion()
    antes <- session_get(sid)$monitoreo_snapshot
    aplicar(sid, .mua_fallo(sid))
    s <- session_get(sid)
    ultima <- s$monitoreo_snapshot$ultima_actualizacion
    s$monitoreo_snapshot$ultima_actualizacion <- NULL
    expect_identical(s$monitoreo_snapshot, antes)
    expect_identical(s$monitoreo_sources[[1]]$last_sync_at, "2026-11-16T23:10:00Z")
    expect_false(ultima$leyo)
    expect_identical(ultima$fuentes[[1]][c("nombre", "leida", "motivo", "ultima_lectura")],
                     list(nombre = "Encuesta", leida = FALSE, motivo = "Token rechazado.", ultima_lectura = "2026-11-16T23:10:00Z"))
  }
})

test_that("con una fuente leída y otra no, cada una dice su última lectura", {
  sid <- .mua_sesion()
  r <- .mua_fallo(sid)
  r$sync_summary <- list(h1 = list(source_id = "h1", source_label = "Barrido", mode = "full", rows = 12L))
  u <- monitoreo_ultima_actualizacion(r, session_get(sid)$monitoreo_sources)
  expect_true(u$leyo)
  expect_identical(vapply(u$fuentes, function(f) f$ultima_lectura, ""), c("2026-11-16T23:10:00Z", "2026-12-23T21:20:00Z"))
  expect_false(.monitoreo_sync_nada_leido(r))
})
