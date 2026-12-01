# El tablero de acreditación/telefónico se arma una vez por sincronización y
# fuera de la petición (monitoreo_tablero_post_sync.R).
#
# Antes, el sync dejaba el snapshot sin tablero y cada `GET /api/monitoreo/state`
# lo reconstruía para su scope dentro de la petición: 132 s + 59 s + 39 s con
# 56.297 filas, con el único hilo de R ocupado y el guardado del proyecto en
# fila. Estos tests cuentan las construcciones: una por scope, en el job del
# tablero, y ninguna en los GET que siguen.

.mtps_session <- function() {
  sid <- session_create()
  data <- data.frame(
    response_id = c("r1", "r2", "r3"),
    enumerador = c("Ana", "Luis", "Ana"),
    estado = rep("completed", 3L),
    fecha = rep("2026-07-01T10:00:00Z", 3L),
    duracion = rep(600, 3L),
    .source_id = rep("surveymonkey_900100", 3L),
    .source_kind = rep("surveymonkey", 3L),
    .source_label = rep("SM", 3L),
    stringsAsFactors = FALSE
  )
  cfg <- monitoreo_normalize_config(list(
    id_var = "response_id", enumerator_var = "enumerador", date_var = "fecha",
    duration_var = "duracion", status_var = "estado", valid_statuses = c("completed"),
    monitoreo_profile = list(family = "telefonico")
  ), data)
  session_set(sid, "monitoreo_config", cfg)
  session_set(sid, "monitoreo_sources", list(list(
    id = "surveymonkey_900100", kind = "surveymonkey", label = "SM",
    enabled = TRUE, survey_id = "900100", collectors = list()
  )))
  session_set(sid, "monitoreo_snapshot", list(data = data, config = cfg, synced_at = "2026-07-20T00:00:00Z"))
  sid
}

.mtps_sync_result <- function(sid) {
  s <- session_get(sid)
  data <- s$monitoreo_snapshot$data
  data$estado[[3]] <- "partial"
  list(
    ok = TRUE, synced_at = "2026-07-21T00:00:00Z", n_rows = nrow(data), n_sources = 1L,
    errors = list(), data = data,
    sources = list(list(id = "surveymonkey_900100", kind = "surveymonkey", label = "SM",
                        enabled = TRUE, survey_id = "900100", collectors = list())),
    sync_summary = list(surveymonkey_900100 = list(
      source_id = "surveymonkey_900100", kind = "surveymonkey", mode = "full",
      rows = nrow(data), cursor = list()
    )),
    config = s$monitoreo_config
  )
}

# Corre el job capturado en este mismo proceso, sobre OTRA sesión (la copia que
# recibiría el worker), y aplica su on_complete a la sesión viva.
.mtps_correr_job <- function(sid, capturado) {
  copia <- readRDS(capturado$args$session_path)
  copia$id <- paste0(sid, "-worker")
  ruta <- tempfile(fileext = ".rds")
  saveRDS(copia, ruta)
  on.exit({
    unlink(ruta)
    if (exists(copia$id, envir = .session_env, inherits = FALSE)) rm(list = copia$id, envir = .session_env)
  }, add = TRUE)
  resultado <- monitoreo_tablero_job(ruta, capturado$args$scopes)
  capturado$on_complete(list(sid = sid, result_data = resultado))
}

test_that("tras un sync, cada scope se construye una vez en el job y ningún GET lo reconstruye", {
  sid <- .mtps_session()
  on.exit(session_delete(sid), add = TRUE)

  construcciones <- list()
  fase <- "sync"
  original <- .monitoreo_dashboard_for_session
  capturado <- NULL
  testthat::local_mocked_bindings(
    .sm_api_http_fetch = function(url, handle) stop("red prohibida en el on_complete"),
    .monitoreo_dashboard_for_session = function(sid, data, cfg, include_reports = TRUE, report_scope = "full", ...) {
      clave <- paste(fase, report_scope, sep = ":")
      construcciones[[clave]] <<- (construcciones[[clave]] %||% 0L) + 1L
      original(sid, data, cfg, include_reports = include_reports, report_scope = report_scope, ...)
    },
    job_submit = function(sid, kind, func, args = list(), on_complete = NULL, ...) {
      capturado <<- list(kind = kind, func = func, args = args, on_complete = on_complete)
      "job-tablero-test"
    }
  )

  resultado <- suppressWarnings(monitoreo_sync_apply_deferred(sid, .mtps_sync_result(sid), sync_mode = "full"))

  # El sync deja lanzado el tablero y lo anuncia para que el front lo espere.
  expect_false(is.null(capturado))
  expect_identical(capturado$kind, "monitoreo.tablero")
  expect_identical(resultado$tablero_job_id, "job-tablero-test")
  scopes <- c("source", "advance_summary", "queries_summary", "phone_summary")
  expect_setequal(capturado$args$scopes %||% character(0), scopes)

  fase <- "job"
  if (!is.null(capturado)) suppressWarnings(.mtps_correr_job(sid, capturado))

  fase <- "get"
  for (vuelta in 1:2) {
    for (scope in scopes) {
      payload <- suppressWarnings(.monitoreo_state_payload(sid, include_reports = TRUE, report_scope = scope))
      expect_true(is.list(payload$dashboard), info = scope)
    }
  }

  en_job <- vapply(scopes, function(sc) construcciones[[paste0("job:", sc)]] %||% 0L, integer(1))
  expect_identical(unname(en_job), rep(1L, length(scopes)))
  en_get <- construcciones[grepl("^get:", names(construcciones))]
  expect_identical(length(en_get), 0L, info = paste(names(en_get), collapse = ", "))
})

test_that("si la configuración cambia mientras corre el job, el GET no sirve su tablero", {
  sid <- .mtps_session()
  on.exit(session_delete(sid), add = TRUE)
  capturado <- NULL
  testthat::local_mocked_bindings(
    .sm_api_http_fetch = function(url, handle) stop("red prohibida en el on_complete"),
    job_submit = function(sid, kind, func, args = list(), on_complete = NULL, ...) {
      capturado <<- list(kind = kind, func = func, args = args, on_complete = on_complete)
      "job-tablero-test"
    }
  )
  suppressWarnings(monitoreo_sync_apply_deferred(sid, .mtps_sync_result(sid), sync_mode = "full"))
  cfg <- session_get(sid)$monitoreo_config
  cfg$valid_statuses <- c("completed", "partial")
  session_set(sid, "monitoreo_config", cfg)
  suppressWarnings(.mtps_correr_job(sid, capturado))

  construidos <- 0L
  original <- .monitoreo_dashboard_for_session
  testthat::local_mocked_bindings(
    .monitoreo_dashboard_for_session = function(...) {
      construidos <<- construidos + 1L
      original(...)
    }
  )
  suppressWarnings(.monitoreo_state_payload(sid, include_reports = TRUE, report_scope = "advance_summary"))
  expect_identical(construidos, 1L)
})

test_that("fuera de acreditación y telefónico no se lanza tablero", {
  sid <- .mtps_session()
  on.exit(session_delete(sid), add = TRUE)
  cfg <- session_get(sid)$monitoreo_config
  cfg$monitoreo_profile$family <- "territorial"
  session_set(sid, "monitoreo_config", cfg)
  expect_identical(.monitoreo_tablero_scopes(sid), character(0))
  expect_null(monitoreo_tablero_lanzar(sid))
})

test_that("el transporte al cliente se reutiliza para el mismo tablero y se rehace para uno nuevo", {
  calculos <- 0L
  original <- .monitoreo_acreditacion_dashboard_para_cliente_calcular
  testthat::local_mocked_bindings(
    .monitoreo_acreditacion_dashboard_para_cliente_calcular = function(dashboard, family) {
      calculos <<- calculos + 1L
      original(dashboard, family)
    }
  )
  rm(list = ls(.monitoreo_para_cliente_memo), envir = .monitoreo_para_cliente_memo)
  tablero <- list(acreditacion_reports = list(internal_queries = list(cases = list(list(actor = "A", response_id = "1")))))
  a <- .monitoreo_acreditacion_dashboard_para_cliente(tablero, "acreditacion")
  b <- .monitoreo_acreditacion_dashboard_para_cliente(tablero, "acreditacion")
  expect_identical(calculos, 1L)
  expect_identical(a, b)
  # Otra familia no comparte el resultado (telefónico conserva el pool).
  .monitoreo_acreditacion_dashboard_para_cliente(tablero, "telefonico")
  expect_identical(calculos, 2L)
  # Un tablero con otro contenido es otro objeto y se transforma de nuevo.
  otro <- tablero
  otro$acreditacion_reports$internal_queries$cases[[1]]$actor <- "B"
  c <- .monitoreo_acreditacion_dashboard_para_cliente(otro, "acreditacion")
  expect_identical(calculos, 3L)
  expect_identical(c$acreditacion_reports$internal_queries$cases$campos$actor$niveles[[1]], "B")
})
