# Apertura de un proyecto de acreditación grande sin rearmar el corte.
#
# Medido el 2026-11-26 con Acreditación Institucional PUCP (54.663 filas, 9
# públicos): el warm start tardaba 325.9 s. El corte guardado en el `.pulso`
# tenía los mismos datos y la misma configuración, pero lo había calculado la
# versión v2 del esquema y la apertura lo rearmaba entero (292 s). Encima,
# `monitoreo_normalize_config` recorría las 54 mil filas una por una en cada
# capa del tablero, y la herencia de público se recalculaba en cada alcance.

# --- Unidades declaradas por fuente: mismo resultado, sin bucle por fila -----

# Implementación anterior, copiada tal cual, como referencia de paridad.
.apa_ref_rows_enabled <- function(data = NULL, sources = list()) {
  if (is.null(data) || !is.data.frame(data)) return(logical(0))
  enabled <- rep(TRUE, nrow(data))
  if (!nrow(data) || !".source_id" %in% names(data)) return(enabled)
  enabled_by_id <- list()
  for (source in sources) {
    if (!is.list(source)) next
    source_id <- trimws(.monitoreo_scalar(source$id, ""))
    if (!nzchar(source_id)) next
    enabled_by_id[[source_id]] <- .monitoreo_bool(source$enabled %||% source$activo, TRUE)
  }
  source_ids <- trimws(as.character(data$.source_id %||% ""))
  for (i in which(nzchar(source_ids))) {
    source_id <- source_ids[[i]]
    if (source_id %in% names(enabled_by_id)) enabled[[i]] <- isTRUE(enabled_by_id[[source_id]])
  }
  enabled
}

.apa_datos <- function(n = 200L) {
  actores <- c("Docentes Campus", " Docentes CENTRUM", "Estudiantes de pregrado", "", NA, "docentes campus")
  canales <- c("Correo", "Telefónico", "correo", "", NA)
  set.seed(7)
  data.frame(
    .source_id = sample(c("sm_1", "sm_2", "apagada", "", NA, " sm_1 "), n, replace = TRUE),
    dim_actor = sample(actores, n, replace = TRUE),
    dim_canal = sample(canales, n, replace = TRUE),
    stringsAsFactors = FALSE
  )
}

.apa_fuentes <- list(
  list(id = "sm_1", enabled = TRUE, dimensions = list(actor = "Egresados", canal = "Correo")),
  list(id = "sm_2", activo = TRUE),
  list(id = "apagada", enabled = FALSE, dimensions = list(actor = "No va", canal = "Telefónico"))
)

test_that("las filas habilitadas por fuente salen igual que con el bucle por fila", {
  datos <- .apa_datos(500L)
  expect_identical(.monitoreo_source_rows_enabled(datos, .apa_fuentes), .apa_ref_rows_enabled(datos, .apa_fuentes))
  expect_identical(.monitoreo_source_rows_enabled(datos, list()), .apa_ref_rows_enabled(datos, list()))
  expect_identical(.monitoreo_source_rows_enabled(datos[0, ], .apa_fuentes), logical(0))
  # La fuente apagada deja fuera sus filas, y solo esas.
  habil <- .monitoreo_source_rows_enabled(datos, .apa_fuentes)
  expect_true(all(!habil[trimws(datos$.source_id) %in% "apagada"]))
  expect_true(all(habil[!trimws(datos$.source_id) %in% "apagada"]))
})

test_that("las unidades declaradas no cambian: actor, etiqueta, canal telefónico y orden", {
  datos <- .apa_datos(500L)
  attr(datos, "monitoreo_sources") <- .apa_fuentes
  out <- .monitoreo_source_declared_actor_units(datos)
  # Referencia: una declaración por fila habilitada, como hacía el bucle.
  esperado_actores <- character(0)
  esperado_tel <- logical(0)
  claves <- character(0)
  declara <- function(actor, canal) {
    actor <- trimws(.monitoreo_scalar(actor, ""))
    if (!nzchar(actor)) return(invisible(NULL))
    k <- .monitoreo_safe_name(actor)
    if (!k %in% claves) {
      claves <<- c(claves, k); esperado_actores <<- c(esperado_actores, actor); esperado_tel <<- c(esperado_tel, FALSE)
    }
    pos <- match(k, claves)
    esperado_tel[[pos]] <<- esperado_tel[[pos]] || .monitoreo_source_channel_is_phone(canal)
  }
  declara("Egresados", "Correo")
  declara(NULL, NULL) # sm_2 no declara dimensiones
  actores <- trimws(as.character(datos$dim_actor)); actores[is.na(actores)] <- ""
  canales <- trimws(as.character(datos$dim_canal)); canales[is.na(canales)] <- ""
  habil <- .apa_ref_rows_enabled(datos, .apa_fuentes)
  for (i in which(habil)) declara(actores[[i]], canales[[i]])

  expect_identical(vapply(out, `[[`, character(1), "actor"), esperado_actores)
  expect_identical(vapply(out, function(u) isTRUE(u$phone$enabled), logical(1)), esperado_tel)
  expect_true(isTRUE(attr(out, "source_contract_present")))
})

test_that("las unidades declaradas sobre 60 mil filas salen en menos de un segundo", {
  # Con el bucle por fila esto tardaba varios segundos y se pagaba en cada
  # `monitoreo_normalize_config` del armado del tablero.
  n <- 60000L
  datos <- data.frame(
    .source_id = rep(c("sm_1", "sm_2"), length.out = n),
    dim_actor = rep(c("Docentes Campus", "Docentes CENTRUM", "Estudiantes de pregrado", "Egresados",
                      "Administrativos", "Autoridades", "Empleadores", "Estudiantes de posgrado", "Jefes de práctica"),
                    length.out = n),
    dim_canal = rep(c("Correo", "Telefónico"), length.out = n),
    stringsAsFactors = FALSE
  )
  attr(datos, "monitoreo_sources") <- .apa_fuentes[1:2]
  tiempo <- system.time(out <- .monitoreo_source_declared_actor_units(datos))[["elapsed"]]
  expect_length(out, 9L)
  expect_lt(tiempo, 1)
})

# --- Herencia de público: una vez por corte ----------------------------------

test_that("la herencia de público se calcula una vez por corte y no se sirve a otro", {
  datos <- data.frame(
    .actor_por_padron = TRUE,
    dim_actor = c("Docentes", "Docentes"),
    CodPulso = c("A1", "A2"),
    stringsAsFactors = FALSE
  )
  llamadas <- 0L
  local_mocked_bindings(.monitoreo_heredar_actor_del_padron_impl = function(data, profile = list()) {
    llamadas <<- llamadas + 1L
    data$dim_actor <- paste(data$dim_actor, "heredado")
    data
  })
  rm(list = ls(.monitoreo_heredar_actor_memo, all.names = TRUE), envir = .monitoreo_heredar_actor_memo)
  uno <- monitoreo_heredar_actor_del_padron(datos, list(family = "acreditacion"))
  dos <- monitoreo_heredar_actor_del_padron(datos, list(family = "acreditacion"))
  expect_identical(uno, dos)
  expect_equal(llamadas, 1L)
  # Otro corte (un valor distinto) u otro perfil recalculan.
  otros <- datos; otros$CodPulso[[2]] <- "A3"
  monitoreo_heredar_actor_del_padron(otros, list(family = "acreditacion"))
  expect_equal(llamadas, 2L)
  monitoreo_heredar_actor_del_padron(otros, list(family = "acreditacion", key_rules = list(universe_fields = "Correo")))
  expect_equal(llamadas, 3L)
  # Sin la marca no hay nada que heredar y no se toca la memoria.
  sin_marca <- datos[, c("dim_actor", "CodPulso")]
  expect_identical(monitoreo_heredar_actor_del_padron(sin_marca, list()), sin_marca)
  expect_equal(llamadas, 3L)
})

# --- Corte guardado por una versión anterior del motor -----------------------

.apa_cfg <- function(...) {
  base <- list(monitoreo_profile = list(family = "acreditacion"), goals = list(), control_vars = character(0))
  extra <- list(...)
  for (nm in names(extra)) base[[nm]] <- extra[[nm]]
  base
}
.apa_snap <- function() list(synced_at = "2026-11-24T14:08:01Z")
.apa_data <- function() data.frame(CodPulso = c("C1", "C2"), Estado = "Completa", stringsAsFactors = FALSE)

# Un `.pulso` guardado antes de subir la versión: mismas claves, otro esquema.
.apa_snap_version_anterior <- function(info, schema = "monitoreo_acreditacion_report_cache_v2") {
  snap <- .apa_snap()
  snap$acreditacion_report_cache <- list(schema = schema, entries = list(viejo = list(
    key = "clave-de-la-version-anterior",
    report_scope = info$report_scope,
    snapshot_hash = info$snapshot_hash,
    config_hash = info$config_hash,
    dashboard = list(acreditacion_reports = list(marca = "guardado")),
    build_ms = 335287,
    stored_at = "2026-11-24T14:15:25Z"
  )))
  snap
}

test_that("al abrir se lee el corte guardado por la versión anterior si datos y configuración coinciden", {
  info <- .monitoreo_acr_cache_key_info(.apa_snap(), .apa_data(), .apa_cfg(), "advance_summary")
  snap <- .apa_snap_version_anterior(info)
  hit <- .monitoreo_acr_cache_lookup(snap, info)
  expect_false(is.null(hit))
  reportes <- hit$dashboard$acreditacion_reports
  expect_equal(reportes$marca, "guardado")
  expect_true(isTRUE(reportes$corte_guardado$version_anterior))
  expect_equal(reportes$corte_guardado$schema, "monitoreo_acreditacion_report_cache_v2")
  expect_equal(reportes$corte_guardado$stored_at, "2026-11-24T14:15:25Z")
})

test_that("Actualizar o cambiar la configuración no reciben el corte de la versión anterior", {
  info <- .monitoreo_acr_cache_key_info(.apa_snap(), .apa_data(), .apa_cfg(), "advance_summary")
  snap <- .apa_snap_version_anterior(info)
  # Actualizar cambia `synced_at`, así que cambia la huella de los datos.
  info_sync <- .monitoreo_acr_cache_key_info(list(synced_at = "2026-11-26T15:00:00Z"), .apa_data(), .apa_cfg(), "advance_summary")
  expect_null(.monitoreo_acr_cache_lookup(snap, info_sync))
  info_cfg <- .monitoreo_acr_cache_key_info(.apa_snap(), .apa_data(), .apa_cfg(control_vars = "Sede"), "advance_summary")
  expect_null(.monitoreo_acr_cache_lookup(snap, info_cfg))
  # Otro alcance tampoco.
  info_q <- .monitoreo_acr_cache_key_info(.apa_snap(), .apa_data(), .apa_cfg(), "queries_summary")
  expect_null(.monitoreo_acr_cache_lookup(snap, info_q))
  # Un esquema que no es de este cache no se lee.
  expect_null(.monitoreo_acr_cache_lookup(.apa_snap_version_anterior(info, schema = "otra_cosa"), info))
  # Ni v1: sus controles ignoraban las variables de interés y sus números no valen.
  expect_null(.monitoreo_acr_cache_lookup(.apa_snap_version_anterior(info, schema = "monitoreo_acreditacion_report_cache_v1"), info))
})

test_that("recalcular un alcance no borra el corte guardado de los demás", {
  # El warm start recalcula Fuentes antes que el avance. Si guardar Fuentes
  # descartaba todo lo de la versión anterior, el avance se rearmaba igual.
  info_avance <- .monitoreo_acr_cache_key_info(.apa_snap(), .apa_data(), .apa_cfg(), "advance_summary")
  info_fuentes <- .monitoreo_acr_cache_key_info(.apa_snap(), .apa_data(), .apa_cfg(), "source")
  snap <- .apa_snap_version_anterior(info_avance)
  snap <- .monitoreo_acr_cache_store(snap, info_fuentes, list(acreditacion_reports = list(marca = "fuentes")))
  expect_equal(snap$acreditacion_report_cache$schema, .MONITOREO_ACR_CACHE_SCHEMA)
  hit <- .monitoreo_acr_cache_lookup(snap, info_avance)
  expect_equal(hit$dashboard$acreditacion_reports$marca, "guardado")
  expect_true(isTRUE(hit$dashboard$acreditacion_reports$corte_guardado$version_anterior))
  # Y el merge del warm start lo conserva.
  merged <- .monitoreo_acr_cache_merge(.apa_snap_version_anterior(info_avance), snap$acreditacion_report_cache)
  expect_equal(.monitoreo_acr_cache_lookup(merged, info_avance)$dashboard$acreditacion_reports$marca, "guardado")
  expect_equal(.monitoreo_acr_cache_lookup(merged, info_fuentes)$dashboard$acreditacion_reports$marca, "fuentes")
})

test_that("el primer corte recalculado reemplaza al de la versión anterior", {
  info <- .monitoreo_acr_cache_key_info(.apa_snap(), .apa_data(), .apa_cfg(), "advance_summary")
  snap <- .apa_snap_version_anterior(info)
  snap <- .monitoreo_acr_cache_store(snap, info, list(acreditacion_reports = list(marca = "nuevo")))
  expect_equal(snap$acreditacion_report_cache$schema, .MONITOREO_ACR_CACHE_SCHEMA)
  hit <- .monitoreo_acr_cache_lookup(snap, info)
  expect_equal(hit$dashboard$acreditacion_reports$marca, "nuevo")
  expect_null(hit$dashboard$acreditacion_reports$corte_guardado)
  expect_length(snap$acreditacion_report_cache$entries, 1L)
  expect_null(snap$acreditacion_report_cache$previas)
})

# --- Consultas fuera del warm start cuando rearmarían el cruce ---------------

.apa_sesion <- function(snapshot) {
  sid <- session_create()
  s <- session_get(sid)
  s$monitoreo_config <- .apa_cfg()
  s$monitoreo_snapshot <- snapshot
  .session_env[[sid]] <- s
  sid
}

test_that("Consultas se aplaza si no tiene corte guardado ni cruce en memoria", {
  rm(list = ls(.monitoreo_reconciliacion_memo, all.names = TRUE), envir = .monitoreo_reconciliacion_memo)
  snap <- .apa_snap(); snap$data <- .apa_data()
  sid <- .apa_sesion(snap)
  on.exit(session_delete(sid), add = TRUE)
  expect_true(.project_warmup_acr_consultas_diferir(sid))
  aplazada <- .project_warmup_acr_consultas_aplazada("queries_summary")
  expect_equal(aplazada$status, "skipped")
})

test_that("Consultas entra al warm start si el cruce ya está en memoria", {
  rm(list = ls(.monitoreo_reconciliacion_memo, all.names = TRUE), envir = .monitoreo_reconciliacion_memo)
  .monitoreo_reconciliacion_memo_set("iq|prueba", list(cases = list()))
  on.exit(rm(list = ls(.monitoreo_reconciliacion_memo, all.names = TRUE), envir = .monitoreo_reconciliacion_memo), add = TRUE)
  snap <- .apa_snap(); snap$data <- .apa_data()
  sid <- .apa_sesion(snap)
  on.exit(session_delete(sid), add = TRUE)
  expect_false(.project_warmup_acr_consultas_diferir(sid))
})

test_that("Consultas entra al warm start si tiene corte guardado", {
  rm(list = ls(.monitoreo_reconciliacion_memo, all.names = TRUE), envir = .monitoreo_reconciliacion_memo)
  snap <- .apa_snap(); snap$data <- .apa_data()
  sid <- .apa_sesion(snap)
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  derived <- monitoreo_state_derived(sid, s, monitoreo_normalize_sources(s$monitoreo_sources %||% list()))
  cfg <- .monitoreo_supervision_rondas_en_cfg(derived$cfg, s)
  info <- .monitoreo_acr_cache_key_info(snap, derived$display_data, cfg, "queries_summary")
  s$monitoreo_snapshot <- .monitoreo_acr_cache_store(snap, info, list(acreditacion_reports = list(marca = "q")))
  .session_env[[sid]] <- s
  monitoreo_state_derived_invalidate(sid)
  expect_false(.project_warmup_acr_consultas_diferir(sid))
})
