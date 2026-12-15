# Apertura de un proyecto de acreditación con universo grande.
#
# Medido el 2026-12-01 con DCI (56.297 filas, 54.702 contactos): el corte de
# Consultas (`queries_summary`) pesaba ~1 GB en memoria y se guardaba dos veces
# (en `monitoreo_snapshot$acreditacion_report_cache` y otra vez en
# `monitoreo_dashboard_cache_queries_summary`), y cada GET después de abrir
# volvía a pasar sus 54 mil casos a columnas (`.monitoreo_transporte_columnas`,
# 6.4 s), porque el memo de ese paso se indexa por la dirección del objeto y el
# objeto recién leído del `.pulso` es nuevo.

.ar_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.ar_dashboard <- function() {
  list(acreditacion_reports = list(
    report_scope = "queries_summary",
    internal_queries = list(
      cases = list(list(actor = "A", response_id = "r1", case_key = "k1", advancement = "pending")),
      case_rollup = list(list(actor = "A", response_id = "r1", case_key = "k1", advancement = "pending"))
    )
  ))
}

test_that("el corte de un scope viaja una sola vez en el .pulso", {
  snap <- list(synced_at = "2026-12-01")
  data <- data.frame(CodPulso = c("C1", "C2"), stringsAsFactors = FALSE)
  cfg <- list(monitoreo_profile = list(family = "acreditacion"))
  info <- .monitoreo_acr_cache_key_info(snap, data, cfg, "queries_summary")
  dashboard <- .ar_dashboard()
  snap <- .monitoreo_acr_cache_store(snap, info, dashboard)

  s <- list(
    monitoreo_snapshot = snap,
    # Así lo deja el router: el mismo objeto en la sesión y en el corte.
    monitoreo_dashboard_cache_queries_summary = dashboard,
    monitoreo_dashboard_cache_token_queries_summary = "token-queries",
    # Un scope sin corte guardado (territorial, aulas) se conserva.
    monitoreo_dashboard_cache_route_summary = list(territorial_reports = list(x = 1)),
    monitoreo_dashboard_cache_token_route_summary = "token-ruta"
  )
  limpio <- .pulso_strip_caches(s)

  # Va como referencia al corte, con su token.
  expect_identical(limpio[["monitoreo_dashboard_cache_queries_summary"]], list(.tablero_guardado = paste0("acr:", info$key)))
  expect_identical(limpio[["monitoreo_dashboard_cache_token_queries_summary"]], "token-queries")
  expect_length(limpio$monitoreo_snapshot$acreditacion_report_cache$entries, 1L)
  expect_identical(limpio$monitoreo_dashboard_cache_token_route_summary, "token-ruta")

  # Al abrir se vuelve a enlazar al mismo objeto del corte, sin copia.
  abierto <- .monitoreo_acr_expandir_sesion(unserialize(serialize(limpio, NULL)))
  entrada <- abierto$monitoreo_snapshot$acreditacion_report_cache$entries[[info$key]]
  expect_identical(abierto$monitoreo_dashboard_cache_queries_summary, dashboard)
  expect_identical(
    rlang::obj_address(abierto$monitoreo_dashboard_cache_queries_summary),
    rlang::obj_address(entrada$dashboard)
  )
})

test_that("una referencia a un corte que ya no está se borra con su token", {
  s <- list(
    monitoreo_snapshot = list(acreditacion_report_cache = list(schema = .MONITOREO_ACR_CACHE_SCHEMA, entries = list())),
    monitoreo_dashboard_cache_queries_summary = list(.tablero_guardado = "acr:otra"),
    monitoreo_dashboard_cache_token_queries_summary = "token-queries"
  )
  abierto <- .monitoreo_acr_expandir_sesion(s)
  expect_null(abierto[["monitoreo_dashboard_cache_queries_summary"]])
  expect_null(abierto[["monitoreo_dashboard_cache_token_queries_summary"]])
})

test_that("el primer GET de Consultas tras abrir no rehace el transporte a columnas", {
  pulso <- .ar_ruta_pulso("reference_projects", "acrconta", "acrconta.pulso")
  skip_if_not(file.exists(pulso), "Falta el proyecto de referencia acrconta")

  abierto <- load_pulso(pulso)
  sid <- abierto$session_id
  on.exit(session_delete(sid), add = TRUE)
  primero <- .monitoreo_state_payload(sid, include_reports = TRUE, report_scope = "queries_summary")
  casos <- primero$dashboard$acreditacion_reports$internal_queries$cases
  expect_identical(casos$formato, "columnas_v1")
  expect_gt(casos$n, 0L)

  destino <- tempfile(fileext = ".pulso")
  on.exit(unlink(destino), add = TRUE)
  build_pulso(sid, destino)

  # Lo que este proceso dejó en la memoria al construir no cuenta: el .pulso se
  # abre como en otra sesión de la app.
  .monitoreo_para_cliente_memo$entradas <- list()
  reabierto <- load_pulso(destino)
  sid2 <- reabierto$session_id
  on.exit(session_delete(sid2), add = TRUE)

  llamadas <- 0L
  original <- .monitoreo_transporte_columnas
  local_mocked_bindings(.monitoreo_transporte_columnas = function(records) {
    llamadas <<- llamadas + 1L
    original(records)
  })
  # Sin pedir antes Consultas, los lectores que van a la sesión ya tienen el cruce.
  expect_gt(length(.mcm_rollup_de_sesion(session_get(sid2)) %||% list()), 0L)
  segundo <- .monitoreo_state_payload(sid2, include_reports = TRUE, report_scope = "queries_summary")

  expect_equal(llamadas, 0L)
  expect_identical(
    segundo$dashboard$acreditacion_reports$internal_queries$cases,
    primero$dashboard$acreditacion_reports$internal_queries$cases
  )
})

.ar_casos <- function(n = 4L) {
  lapply(seq_len(n), function(i) list(actor = "A", response_id = paste0("r", i), case_key = paste0("k", i), response_row = i, base_record = "", advancement = "pending"))
}

test_that("case_rollup va como posiciones y vuelve a registros que comparten los casos", {
  casos <- .ar_casos()
  iq <- list(cases = casos, case_rollup = casos[c(4L, 1L, 2L)])
  compacto <- .monitoreo_acr_rollup_compactar_iq(iq)
  expect_identical(compacto$case_rollup$formato, .MONITOREO_ROLLUP_COMPACTO)
  expect_identical(compacto$case_rollup$posiciones, c(3L, 0L, 1L))

  # Lo que se lee de state.rds es otro objeto: se simula con serialize.
  leido <- unserialize(serialize(compacto, NULL))
  expandido <- .monitoreo_acr_rollup_expandir_iq(leido)
  expect_identical(expandido$case_rollup, casos[c(4L, 1L, 2L)])
  expect_identical(rlang::obj_address(expandido$case_rollup[[1]]), rlang::obj_address(expandido$cases[[4]]))
})

test_that("un case_rollup en registros (formato anterior) o que no calza se deja tal cual", {
  casos <- .ar_casos()
  iq <- list(cases = casos, case_rollup = casos[1:2])
  expect_identical(.monitoreo_acr_rollup_expandir_iq(iq), iq)
  distinto <- casos[1:2]
  distinto[[1]]$advancement <- "effective"
  iq_distinto <- list(cases = casos, case_rollup = distinto)
  expect_identical(.monitoreo_acr_rollup_compactar_iq(iq_distinto), iq_distinto)
})

test_that("la fusión del warm start toma el transporte que la sesión no tenía", {
  snap <- list(synced_at = "2026-12-01")
  data <- data.frame(CodPulso = "C1", stringsAsFactors = FALSE)
  info <- .monitoreo_acr_cache_key_info(snap, data, list(monitoreo_profile = list(family = "acreditacion")), "queries_summary")
  sesion <- .monitoreo_acr_cache_store(snap, info, .ar_dashboard())
  expect_null(sesion$acreditacion_report_cache$entries[[info$key]]$cliente)
  worker <- .monitoreo_acr_cache_store(snap, info, .ar_dashboard(), family = "acreditacion")
  expect_identical(worker$acreditacion_report_cache$entries[[info$key]]$cliente$family, "acreditacion")

  fusionado <- .monitoreo_acr_cache_merge(sesion, worker$acreditacion_report_cache)
  expect_identical(
    fusionado$acreditacion_report_cache$entries[[info$key]]$cliente,
    worker$acreditacion_report_cache$entries[[info$key]]$cliente
  )
})

test_that("el parche del warm start no devuelve los cortes que la sesión ya tenía", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  snap <- list(synced_at = "2026-12-01")
  data <- data.frame(CodPulso = "C1", stringsAsFactors = FALSE)
  cfg <- list(monitoreo_profile = list(family = "acreditacion"))
  previo <- .monitoreo_acr_cache_key_info(snap, data, cfg, "advance_summary")
  snap <- .monitoreo_acr_cache_store(snap, previo, list(acreditacion_reports = list(marca = "previo")))
  s <- session_get(sid)
  s$monitoreo_snapshot <- snap
  s$monitoreo_dashboard_light_cache <- list(liviano = TRUE)
  s$monitoreo_dashboard_light_cache_token <- "tok-l"
  .session_env[[sid]] <- s
  inicio <- .project_warmup_acr_inicio(sid)

  nuevo <- .monitoreo_acr_cache_key_info(snap, data, cfg, "queries_summary")
  s <- session_get(sid)
  s$monitoreo_snapshot <- .monitoreo_acr_cache_store(s$monitoreo_snapshot, nuevo, .ar_dashboard(), family = "acreditacion")
  .session_env[[sid]] <- s

  patch <- .project_warmup_acr_session_patch(sid, character(0), inicio = inicio)
  expect_identical(names(patch$monitoreo_acreditacion$acreditacion_report_cache$entries), nuevo$key)
  expect_null(patch$monitoreo$monitoreo_dashboard_light_cache)
})

test_that("el catálogo de variables de una fuente sin cambios no se recalcula", {
  rm(list = ls(.monitoreo_variables_por_fuente_memo), envir = .monitoreo_variables_por_fuente_memo)
  data <- data.frame(.source_id = c("u", "u", "r"), Facultad = c("Letras", "Ciencias", "Letras"), Correo = c("a@x.pe", "b@x.pe", ""), stringsAsFactors = FALSE)
  llamadas <- 0L
  original <- .monitoreo_snapshot_variable_stats_for_source
  local_mocked_bindings(.monitoreo_snapshot_variable_stats_for_source = function(...) {
    llamadas <<- llamadas + 1L
    original(...)
  })
  primero <- .monitoreo_variables_por_fuente_cacheadas(data, "u")
  segundo <- .monitoreo_variables_por_fuente_cacheadas(data, "u")
  expect_identical(segundo, primero)
  expect_equal(llamadas, 1L)
  # Otra fila de la fuente cambia la huella; una fila de otra fuente, no.
  data$Facultad[[3]] <- "Derecho"
  .monitoreo_variables_por_fuente_cacheadas(data, "u")
  expect_equal(llamadas, 1L)
  data$Facultad[[2]] <- "Derecho"
  cambiado <- .monitoreo_variables_por_fuente_cacheadas(data, "u")
  expect_equal(llamadas, 2L)
  expect_identical(cambiado, original(data, "u"))
})

test_that("un corte v4 se pasa a v5 al abrir y se sigue sirviendo sin recalcular", {
  snap <- list(synced_at = "2026-12-01")
  data <- data.frame(CodPulso = "C1", stringsAsFactors = FALSE)
  cfg <- list(monitoreo_profile = list(family = "acreditacion"))
  info <- .monitoreo_acr_cache_key_info(snap, data, cfg, "queries_summary")
  # Así lo guardaba la versión anterior: esquema v4, clave calculada con v4.
  clave_v4 <- .monitoreo_cache_digest(list(schema = "monitoreo_acreditacion_report_cache_v4", report_scope = info$report_scope, snapshot_hash = info$snapshot_hash, config_hash = info$config_hash))
  snap$acreditacion_report_cache <- list(schema = "monitoreo_acreditacion_report_cache_v4", entries = stats::setNames(list(list(
    key = clave_v4, report_scope = info$report_scope, snapshot_hash = info$snapshot_hash,
    config_hash = info$config_hash, dashboard = .ar_dashboard(), build_ms = 1, stored_at = "2026-12-01T00:00:00Z"
  )), clave_v4))

  migrada <- .monitoreo_acr_expandir_sesion(list(monitoreo_snapshot = snap))
  entrada <- .monitoreo_acr_cache_lookup(migrada$monitoreo_snapshot, info)
  expect_identical(migrada$monitoreo_snapshot$acreditacion_report_cache$schema, .MONITOREO_ACR_CACHE_SCHEMA)
  expect_identical(entrada$dashboard, .ar_dashboard())
  # Sin la marca de corte de versión anterior: los números son los mismos.
  expect_null(entrada$dashboard$acreditacion_reports$corte_guardado)
})
