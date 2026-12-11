# La campaña telefónica toma el Sheets de barrido que Monitoreo ya lee (pedido de Gonzalo, 11-12: "toma los sheets
# que ya existen"). Sin red: Google se reemplaza por un doble que falla si se le pide algo. Lo que se fija: al crear la
# campaña se guarda el documento y la pestaña de la fuente de Monitoreo, nada se escribe en Google, sembrar o generar
# en ese documento se frena con su código, la base de supervisión "dentro" del libro también, y soltarlo deja la
# campaña como nueva. Sin barrido en Monitoreo, o con barridos en dos documentos, la campaña nace sin barrido.

.mba_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

.mba_fuente <- function(id = "CLIENTE1", hoja = "BBDD", role = "barrido", enabled = TRUE) {
  list(kind = "google_sheets", role = role, label = "Barrido del cliente", enabled = enabled,
       sheet_binding = list(spreadsheet_id = id, sheet_name = hoja))
}

.mba_sesion <- function(fuentes = list(.mba_fuente())) {
  sid <- session_create()
  session_set(sid, "monitoreo_sources", fuentes)
  sid
}

# Google no debe recibir ningún pedido en este flujo.
.mba_sin_google <- function(env = parent.frame()) {
  falla <- function(...) stop("La app no debe llamar a Google aquí.")
  local_mocked_bindings(.monitoreo_sheets_metadata = falla, .monitoreo_sheets_batch_update = falla,
                        .monitoreo_google_api = falla, .env = env)
}

test_that("al crear la campaña toma el Sheets de barrido de Monitoreo, sin escribir en él", {
  sid <- .mba_sesion(list(.mba_fuente(), .mba_fuente("CLIENTE1", "Respuestas", role = "respuestas")))
  on.exit(session_delete(sid), add = TRUE)
  .mba_sin_google()
  collection_campaign_create(sid, "telefonica", "Barrido PDM")
  m <- session_get(sid)$material_telefonica_sheets
  expect_identical(m$spreadsheet_id, "CLIENTE1")
  expect_identical(m$pestanas, list("telefonica.principal" = "BBDD"))
  expect_true(m$del_cliente)

  e <- collection_telefonica_config_get(sid)$barrido
  expect_true(e$construido)
  expect_true(e$del_cliente)
  expect_identical(e$pestana, "BBDD")
  expect_identical(e$url, "https://docs.google.com/spreadsheets/d/CLIENTE1/edit")
  # Monitoreo sigue leyendo su conexión, que ahora es la de la campaña: ninguna virtual de más.
  expect_true(e$conectado_en_monitoreo)
  expect_identical(e$monitoreo_lo_toma, "material")
  expect_length(Filter(function(f) identical(f$role, "barrido"), monitoreo_fuentes_con_material(session_get(sid))), 1L)
  # Lo guardado en Monitoreo no cambia.
  expect_length(session_get(sid)$monitoreo_sources, 2L)
})

test_that("con el Sheets del cliente, sembrar, generar y la supervisión dentro del libro se frenan", {
  sid <- .mba_sesion(); on.exit(session_delete(sid), add = TRUE)
  .mba_sin_google()
  collection_campaign_create(sid, "telefonica", "Barrido PDM")
  expect_identical(.mba_code(collection_telefonica_sheets_sembrar(sid)), "E_COLLECTION_BARRIDO_SHEETS_DEL_CLIENTE")
  expect_identical(.mba_code(collection_telefonica_sheets_sembrar(sid, enlace = "https://docs.google.com/spreadsheets/d/CLIENTE1/edit")),
                   "E_COLLECTION_BARRIDO_SHEETS_DEL_CLIENTE")
  expect_identical(.mba_code(collection_telefonica_sheets_generar(sid)), "E_COLLECTION_BARRIDO_SHEETS_DEL_CLIENTE")
  # La base de supervisión dentro del libro escribiría en el Sheets del cliente.
  x <- list(s = session_get(sid), id = "telefonica.principal", cfg = list(libro = "dentro"))
  local_mocked_bindings(.mts_contexto_base = function(...) x)
  expect_identical(.mba_code(collection_telefonica_supervision_sheets(sid)), "E_COLLECTION_BARRIDO_SHEETS_DEL_CLIENTE")
})

test_that("soltarlo deja la campaña sin barrido y vuelve a ofrecerlo", {
  sid <- .mba_sesion(); on.exit(session_delete(sid), add = TRUE)
  .mba_sin_google()
  collection_campaign_create(sid, "telefonica", "Barrido PDM")
  collection_telefonica_barrido_soltar(sid)
  expect_length(session_get(sid)$material_telefonica_sheets, 0L)
  e <- collection_telefonica_config_get(sid)$barrido
  expect_false(e$construido)
  expect_false(e$del_cliente)
  expect_identical(e$de_monitoreo, list(url = "https://docs.google.com/spreadsheets/d/CLIENTE1/edit", pestana = "BBDD"))
  # Soltar dos veces no tiene qué soltar.
  expect_identical(.mba_code(collection_telefonica_barrido_soltar(sid)), "E_COLLECTION_BARRIDO_NO_ES_DEL_CLIENTE")
  # "Usar el Sheets que lee Monitoreo" lo vuelve a tomar.
  r <- collection_telefonica_barrido_adoptar(sid)
  expect_identical(r[c("spreadsheet_id", "pestana", "del_cliente")], list(spreadsheet_id = "CLIENTE1", pestana = "BBDD", del_cliente = TRUE))
  expect_identical(.mba_code(collection_telefonica_barrido_adoptar(sid)), "E_COLLECTION_BARRIDO_YA_TIENE_DOCUMENTO")
})

test_that("sin barrido en Monitoreo, con barridos en dos documentos o con la fuente apagada, la campaña nace sin barrido", {
  casos <- list(
    sin_barrido = list(.mba_fuente(role = "respuestas")),
    varios_documentos = list(.mba_fuente("A1"), .mba_fuente("B2")),
    apagada = list(.mba_fuente(enabled = FALSE))
  )
  for (k in names(casos)) {
    sid <- .mba_sesion(casos[[k]])
    collection_campaign_create(sid, "telefonica", "Barrido PDM")
    expect_null(session_get(sid)$material_telefonica_sheets$spreadsheet_id, label = k)
    expect_false(collection_telefonica_config_get(sid)$barrido$construido, label = k)
    expect_null(collection_telefonica_config_get(sid)$barrido$de_monitoreo, label = k)
    expect_identical(.mba_code(collection_telefonica_barrido_adoptar(sid)), "E_COLLECTION_BARRIDO_SIN_DOCUMENTO_DE_MONITOREO", label = k)
    session_delete(sid)
  }
})

test_that("un barrido construido por la app no es del cliente y sembrar sigue igual", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido RMS")
  session_set(sid, "material_telefonica_sheets", list(spreadsheet_id = "PROPIO", pestanas = list("telefonica.principal" = "Barrido")))
  session_set(sid, "monitoreo_sources", list(.mba_fuente("PROPIO", "Barrido")))
  expect_false(collection_telefonica_config_get(sid)$barrido$del_cliente)
  expect_identical(.mba_code(collection_telefonica_barrido_soltar(sid)), "E_COLLECTION_BARRIDO_NO_ES_DEL_CLIENTE")
})
