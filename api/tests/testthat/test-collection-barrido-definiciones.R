# La definición de cada Estados del barrido telefónico: dato del motor (las de la hoja Información
# del barrido de ACNUR PDM), guardada por campaña y escrita en el libro y en el Sheets.

.mbd_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

test_that("el catálogo por defecto trae la definición de cada Status y el GET expone las estándar por código", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido")
  g <- collection_telefonica_config_get(sid)
  expect_length(g$status, 14L)
  expect_true(all(vapply(g$status, function(s) nzchar(s$definicion), TRUE)))
  est <- g$definiciones_estandar
  expect_length(est, 14L)
  expect_identical(names(est[[1]]), c("codigo", "status", "definicion"))
  por_codigo <- stats::setNames(vapply(est, `[[`, "", "definicion"), vapply(est, `[[`, "", "codigo"))
  expect_identical(unname(por_codigo[["no_barrido"]]), "Casos sin contactar, sin intentos de llamada.")
  expect_identical(unname(por_codigo[["colgo_corto"]]), "El encuestado colgó o cortó la llamada mientras hablaba o realizaba la encuesta.")
  expect_identical(unname(por_codigo[["no_efectivo"]]), "La persona no pertenece a la población del estudio.")
  expect_identical(unname(por_codigo[["contactado_sms"]]), "Contactado por mensaje de texto.")
  # Las estándar cubren exactamente el catálogo por defecto, código por código.
  expect_identical(vapply(est, `[[`, "", "codigo"), vapply(g$status, `[[`, "", "codigo"))
})

test_that("la definición se guarda en el PUT, vuelve en el GET y es opcional", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido")
  propio <- list(list(codigo = "ef", status = "Efectivo", clase = "efectiva", definicion = "  Encuestas realizadas.  "),
                 list(codigo = "re", status = "Rechazo", clase = "rechazo"))
  r <- collection_telefonica_config_put(sid, status = propio, expected_revision = 0L)
  expect_true(r$status_propio)
  expect_identical(r$status[[1]]$definicion, "Encuestas realizadas.")
  expect_identical(r$status[[2]]$definicion, "")
  guardado <- session_get(sid)$material_telefonica_config$status
  expect_identical(guardado[[1]]$definicion, "Encuestas realizadas.")
  # Guardar otro campo no borra las definiciones.
  r2 <- collection_telefonica_config_put(sid, muestra = 4, expected_revision = 1L)
  expect_identical(r2$status[[1]]$definicion, "Encuestas realizadas.")
  # Una definición demasiado larga no se guarda.
  larga <- list(list(codigo = "ef", status = "Efectivo", clase = "efectiva", definicion = strrep("a", 301)))
  expect_identical(.mbd_code(collection_telefonica_config_put(sid, status = larga)), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(collection_telefonica_config_get(sid)$revision, 2L)
})

# La tabla de Status de la hoja Información empieza debajo de los cuatro campos y una fila en blanco.
.mbd_info <- function(path) openxlsx::read.xlsx(path, sheet = "Información", startRow = 6, check.names = FALSE, sep.names = " ")

test_that("el libro trae la hoja Información con cada Estados y su definición", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_barrido_plantilla(sid, filas = 10)
  path <- session_get(sid)$files[[r$file_id]]$path
  expect_true("Información" %in% names(openxlsx::loadWorkbook(path)))
  info <- .mbd_info(path)
  expect_identical(names(info), c("Status", "Definición"))
  expect_identical(nrow(info), 14L)
  expect_identical(info$Definición[info$Status == "Número Incorrecto"], "Personas que reportan que el número no les corresponde.")
  # Con un catálogo propio sin definiciones la hoja sigue (ADR 0155 §4), con la definición vacía.
  propio <- list(list(codigo = "ef", status = "Efectivo", clase = "efectiva"))
  r2 <- collection_barrido_plantilla(sid, status = propio, filas = 10)
  path2 <- session_get(sid)$files[[r2$file_id]]$path
  expect_true("Información" %in% names(openxlsx::loadWorkbook(path2)))
  info2 <- .mbd_info(path2)
  expect_identical(info2$Status, "Efectivo")
  expect_true(is.na(info2$Definición))
})

test_that("la plantilla de la campaña escribe las definiciones guardadas", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido")
  propio <- list(list(codigo = "ef", status = "Efectivo", clase = "efectiva", definicion = "Encuesta completa."),
                 list(codigo = "re", status = "Rechazo", clase = "rechazo"))
  collection_telefonica_config_put(sid, status = propio, muestra = 3)
  r <- collection_telefonica_plantilla(sid)
  info <- .mbd_info(session_get(sid)$files[[r$file_id]]$path)
  expect_identical(info$Status, c("Efectivo", "Rechazo"))
  expect_identical(info$Definición, c("Encuesta completa.", NA))
})

test_that("un \"Sin definición\" escrito como definición cuenta como status sin definición", {
  expect_identical(vapply(list("Sin definición.", " sin definicion", NULL, "Sin definición de la clínica"), .mbp_definicion, ""),
                   c("", "", "", "Sin definición de la clínica"))
})
