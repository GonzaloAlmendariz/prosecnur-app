# Una ronda cuya base de supervisión salió en Excel no devuelve resultados a Monitoreo (solo se lee un Sheets):
# Supervisión lo avisa mientras esa ronda no tenga su base en Sheets.

.msbet_ronda <- function(numero) list(
  numero = numero, generada_el = "2026-11-02T08:00:00-05:00", semilla = 7L, porcentaje = 10, cantidad = 2L, universo = 20L,
  casos = data.frame(N = 1:2, CodPulso = sprintf("P%03d", 1:2 + numero * 10), proGres = "", Enumerador = c("Ana", "Beto"),
                     `Categoría` = "", `Fecha Kobo` = "2026-10-30", `Response ID` = "", Origen = "sorteo",
                     check.names = FALSE, stringsAsFactors = FALSE),
  reparto = data.frame())

.msbet_sesion <- function() {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido RMS")
  s <- session_get(sid)
  s$monitoreo_supervision_rondas <- list(rondas = list(.msbet_ronda(1), .msbet_ronda(2)))
  .session_env[[sid]] <- s
  .mcamp_supervision_create(sid, "Sup", "ronda-2", list(), collection_campaigns_get(sid)$registry_revision)
  sid
}

test_that("la base de un lote en Excel queda anotada y Supervisión lo avisa en la ronda guardada", {
  sid <- .msbet_sesion(); on.exit(session_delete(sid), add = TRUE)
  expect_length(.msbe_bases_excel(session_get(sid)), 0L)
  por_defecto <- collection_supervision_columnas_get(sid, "supervision.ronda-2")$elegidas
  collection_supervision_excel(sid, "supervision.ronda-2")
  # La marca del Excel no cuenta como elección de columnas: siguen las por defecto.
  expect_identical(collection_supervision_columnas_get(sid, "supervision.ronda-2")$elegidas, por_defecto)
  excel <- .msbe_bases_excel(session_get(sid))
  expect_identical(names(excel), "ronda-2")
  # Cambiar columnas no borra la marca.
  collection_supervision_columnas_put(sid, "supervision.ronda-2", barrido = list("Nombre"))
  expect_identical(names(.msbe_bases_excel(session_get(sid))), "ronda-2")

  rondas <- .monitoreo_supervision_rondas_normalizar(session_get(sid)$monitoreo_supervision_rondas)
  avisos <- .monitoreo_supervision_avisos_df(rondas, excel)
  expect_identical(avisos$Ronda, 2L)
  expect_match(avisos$Aviso, "^La base de supervisión de la Ronda 2 se generó en Excel el [0-9]{1,2} [a-z]{3}: ")
  expect_match(avisos$Aviso, "genera la base de esa ronda en Sheets desde Material de campo[.]$")
  # El aviso entra al perfil que lee el reporte (y a su token).
  cfg <- .monitoreo_supervision_rondas_en_cfg(list(monitoreo_profile = list()), session_get(sid))
  expect_identical(names(cfg$monitoreo_profile$supervision_bases_excel), "ronda-2")
  expect_identical(names(.monitoreo_profile_supervision_rondas(list(), cfg$monitoreo_profile)$supervision_bases_excel), "ronda-2")

  # Con su Sheets, Monitoreo lee los resultados: el aviso se va.
  .mss_documento_guardar(sid, "supervision.ronda-2", "1AbCdEfGhIjKlMnOpQrStUvWxYz")
  expect_length(.msbe_bases_excel(session_get(sid)), 0L)
  expect_identical(nrow(.monitoreo_supervision_avisos_df(rondas, .msbe_bases_excel(session_get(sid)))), 0L)
})

test_that("un corte de la telefónica cuya última generación fue en Excel avisa; una ronda sin guardar no", {
  s <- list(material_telefonica_supervision = list(
    schema = MATERIAL_TELEFONICA_SUPERVISION_SCHEMA,
    por_campana = list(telefonica.principal = list(cortes = list(
      list(desde = "2026-11-23", hasta = "2026-11-25",
           generada = list(tipo = "excel", lote_id = "ronda-1", file_id = "f1", en = "2026-12-09T10:00:00-05:00")),
      list(desde = "2026-11-26", hasta = "2026-11-28",
           generada = list(tipo = "sheets", lote_id = "ronda-3", spreadsheet_id = "x", pestana = "Supervisión Corte II",
                           en = "2026-12-09T11:00:00-05:00")))))))
  excel <- .msbe_bases_excel(s)
  expect_identical(names(excel), "ronda-1")
  expect_identical(excel[["ronda-1"]]$en, "2026-12-09T10:00:00-05:00")
  expect_match(.msbe_aviso(1L, excel), "Ronda 1 se generó en Excel el 9 dic:")
  expect_null(.msbe_aviso(3L, excel))
  rondas <- list(list(numero = 1L, guardada = FALSE), list(numero = 1L, guardada = TRUE))
  expect_identical(nrow(.monitoreo_supervision_avisos_df(rondas, excel)), 1L)
  expect_identical(nrow(.monitoreo_supervision_avisos_df(rondas)), 0L)
})

test_that("el día del aviso es el de Lima, no el de UTC", {
  excel <- list(`ronda-2` = list(lote_id = "ronda-2", en = "2026-12-10T03:30:00Z"))
  expect_match(.msbe_aviso(2L, excel), "en Excel el 9 dic:", fixed = TRUE)
})
