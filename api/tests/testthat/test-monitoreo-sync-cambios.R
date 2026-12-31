# "Actualizar" con respuestas de Kobo rechazadas, corregidas o eliminadas después
# de haberlas leído (monitoreo_sync_cambios.R). Kobo es un doble en memoria.

.smc_resp <- function(id, estado = NULL, uuid = paste0("u", id), aula = "CH 1") {
  list(`_id` = id, `_uuid` = uuid, collectorID = aula, `_submission_time` = "2026-12-01T10:00:00",
       `_validation_status` = if (is.null(estado)) stats::setNames(list(), character(0)) else
         list(timestamp = 1, uid = estado, by_whom = "a", label = "x", color = "#fff"))
}
.SMC_NO <- "validation_status_not_approved"

# Servidor: atiende min_id, `$in` y `fields`, como la API v2.
.smc_servidor <- function(remotas, falla_indice = FALSE, incompleto = FALSE) {
  pedidos <- new.env()
  pedidos$lista <- list()
  leer <- function(asset_uid, token, base_url, min_id = NULL, query = NULL, fields = NULL, progress = NULL, ...) {
    pedidos$lista <- c(pedidos$lista, list(list(min_id = min_id, query = query, fields = fields)))
    filas <- remotas
    total <- NULL
    if (length(fields)) {
      if (falla_indice) stop("tiempo agotado")
      filas <- lapply(filas, function(r) r[intersect(names(r), fields)])
      total <- length(filas)
      if (incompleto) filas <- filas[1]
    } else if (!is.null(query)) {
      filas <- Filter(function(r) r[["_id"]] %in% unclass(query[["_id"]][["$in"]]), filas)
    } else if (!is.null(min_id)) {
      filas <- Filter(function(r) r[["_id"]] > min_id, filas)
    }
    list(ok = TRUE, count = length(filas), total = total %||% length(filas), results = filas)
  }
  list(leer = leer, pedidos = pedidos)
}

.smc_fuente <- function(cursor = 5) list(id = "k1", kind = "kobo", role = "respuestas", label = "Encuesta",
  asset_uid = "aFixture", base_url = "https://kobo.invalid", enabled = TRUE, sync_cursor = list(kobo_max_id = cursor))

.smc_actualizar <- function(previas, remotas, ...) {
  local_mocked_bindings(kobo_api_fetch_all_asset_data = .smc_servidor(remotas, ...)$leer,
                        monitoreo_auditoria_enriquecer = function(data, ...) data)
  prev <- kobo_api_flatten_results(previas)
  prev$.source_id <- "k1"
  prev$.source_role <- "respuestas"
  res <- suppressWarnings(monitoreo_sync_sources(
    list(.smc_fuente()), config = list(monitoreo_profile = list(family = "aulas_universitarias")),
    build_dashboard = FALSE, connection_tokens = list(k1 = "x"), sync_mode = "advance",
    previos = monitoreo_kobo_indice_previo(prev, list(.smc_fuente()))))
  list(prev = prev, res = res)
}

.smc_unir <- function(x) {
  unida <- .monitoreo_merge_sync_result_data(x$prev, x$res$data, "k1", "k1")
  .monitoreo_quitar_eliminadas(unida, x$res$sync_summary)
}

test_that("Actualizar trae las rechazadas, las corregidas y las nuevas, y retira las eliminadas", {
  previas <- lapply(1:5, .smc_resp)
  remotas <- list(.smc_resp(1), .smc_resp(2, .SMC_NO), .smc_resp(3, uuid = "otro", aula = "CH 9"), .smc_resp(5), .smc_resp(6))
  x <- .smc_actualizar(previas, remotas)
  d <- .smc_unir(x)
  expect_setequal(d[["_id"]], c(1, 2, 3, 5, 6))
  expect_identical(d$collectorID[d[["_id"]] == 3], "CH 9")
  expect_identical(sum(.monitoreo_aulas_valid_response(d, list())), 4L)
  expect_true(x$res$sync_summary$k1$cambios$comprobado)

  cambios <- monitoreo_cambios_del_corte(x$prev, d, x$res$config, "k1")
  por <- stats::setNames(cambios$filas, vapply(cambios$filas, function(f) f$clave, ""))
  expect_identical(por$no_aprobadas[c("respuestas", "efecto")], list(respuestas = 1L, efecto = -1L))
  expect_identical(por$corregidas[c("respuestas", "efecto")], list(respuestas = 1L, efecto = 0L))
  expect_identical(por$eliminadas[c("respuestas", "efecto")], list(respuestas = 1L, efecto = -1L))
  expect_identical(por$nuevas[c("respuestas", "efecto")], list(respuestas = 1L, efecto = 1L))
  expect_identical(c(cambios$efectivas_antes, cambios$efectivas_despues), c(5L, 4L))
})

test_that("sin cambios no se descarga ninguna respuesta y no hay tabla", {
  previas <- lapply(1:5, .smc_resp)
  x <- .smc_actualizar(previas, previas)
  expect_identical(x$res$n_rows, 0L)
  expect_true(.monitoreo_sync_summary_delta_cero(x$res$sync_summary))
  expect_null(monitoreo_cambios_del_corte(x$prev, .smc_unir(x), x$res$config, "k1"))
  aviso <- .monitoreo_sync_aviso_vacias(x$res$sync_summary, 5L)
  expect_match(aviso$mensaje, "ni cambios en las anteriores", fixed = TRUE)
})

test_that("un corte que solo tiene eliminadas no pasa por sin cambios", {
  x <- .smc_actualizar(lapply(1:5, .smc_resp), lapply(1:4, .smc_resp))
  expect_false(.monitoreo_sync_summary_delta_cero(x$res$sync_summary))
  expect_identical(nrow(.smc_unir(x)), 4L)
  expect_null(.monitoreo_sync_aviso_vacias(x$res$sync_summary, 4L))
})

test_that("si el índice falla o llega incompleto no se retira nada y el aviso lo dice", {
  previas <- lapply(1:5, .smc_resp)
  for (caso in list(list(falla_indice = TRUE), list(incompleto = TRUE))) {
    x <- do.call(.smc_actualizar, c(list(previas, lapply(1:2, .smc_resp)), caso))
    expect_false(x$res$sync_summary$k1$cambios$comprobado)
    expect_identical(nrow(.smc_unir(x)), 5L)
    aviso <- .monitoreo_sync_aviso_vacias(x$res$sync_summary, 5L)
    expect_identical(aviso$tono, "atencion")
    expect_match(aviso$mensaje, "No se comprobó", fixed = TRUE)
  }
})

test_that("un índice vacío no borra las respuestas que ya estaban", {
  x <- .smc_actualizar(lapply(1:5, .smc_resp), list())
  expect_identical(nrow(.smc_unir(x)), 5L)
})

test_that("No aprobada deja de contar en todos los modos y una sin revisar sigue contando", {
  d <- kobo_api_flatten_results(list(.smc_resp(1), .smc_resp(2, .SMC_NO), .smc_resp(3, "validation_status_on_hold")))
  d$.source_role <- "respuestas"
  d$response_status <- "completed"
  expect_identical(.monitoreo_kobo_no_aprobada(d), c(FALSE, TRUE, FALSE))
  expect_identical(.monitoreo_aulas_valid_response(d, list(source_mapping = list(status_var = "response_status"))), c(TRUE, FALSE, TRUE))
  for (familia in c("telefonico", "acreditacion")) {
    expect_identical(.monitoreo_report_states(d, list(family = familia)), c("Completa", "Sin respuesta", "Completa"))
  }
  expect_identical(.monitoreo_territorial_effective_mask(d, list(), rep(TRUE, 3)), c(TRUE, FALSE, TRUE))
  # La columna de la fecha de revisión no puede quedar como estado del caso.
  d$response_status <- NULL
  expect_false(grepl("_validation_status", monitoreo_default_config(d)$status_var))
  expect_identical(.monitoreo_valid_mask(d, monitoreo_default_config(d)), c(TRUE, FALSE, TRUE))
})

test_that("la dirección del índice pide solo sus columnas", {
  url <- kobo_api_asset_data_url("aFixture", "https://kobo.invalid", fields = c("_id", "_uuid"))
  expect_match(utils::URLdecode(url), "&fields=[\"_id\",\"_uuid\"]", fixed = TRUE)
  expect_false(grepl("fields", kobo_api_asset_data_url("aFixture", "https://kobo.invalid")))
})
