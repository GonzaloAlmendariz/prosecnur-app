# Bajas del correo por código de caso, para la nota de las llamadas. Datos sintéticos.

test_that("la baja se entrega con el código del caso, por la fila de la base y sin la lista de prueba", {
  df <- function(...) data.frame(..., stringsAsFactors = FALSE)
  snap <- list(
    personas = df(campaign_id = "m1", token = c("tk01", "tk02", "tk03")),
    bajas = df(campaign_id = c("m2", "m1", "prueba"), token = c("tk02", "tk02", "tk03"),
               fecha = c("2026-12-09T10:00:00+00:00", "2026-12-03T10:00:00+00:00", "2026-12-01T10:00:00+00:00"), motivo = ""))
  data <- df(.source_role = "universo", CodPulso = c("EST-3", "EST-2", "EST-1"), Token = c("tk03", "tk02", "tk01"))
  # Rojo por posición o con la lista de prueba dentro.
  b <- .mcm_bajas_por_caso(snap, data, de_prueba = "prueba")
  expect_identical(b$codigo, c("EST2", "TK02"))
  expect_identical(b$fecha, rep("2026-12-03", 2))
  # Sin base, el token es el código.
  expect_identical(.mcm_bajas_por_caso(snap, NULL, "prueba")$codigo, "TK02")
  expect_identical(nrow(.mcm_bajas_por_caso(list(bajas = NULL))), 0L)
})

test_that("quien está en No contactar de una campaña de correo lleva la nota en las llamadas", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  collection_mail_campaign_create(sid, 0L, name = "Egresados")
  csv <- paste("CodPulso,Apellidos y nombres,Correo", "EST-1,\"QUISPE, ANA\",ana@ejemplo.org", "EST-2,\"ROJAS, CARLOS\",carlos@ejemplo.org",
               "EST-3,\"TORRES, LUZ\",luz@ejemplo.org", "EST-4,\"VEGA, JOSE\",jose@ejemplo.org", sep = "\n")
  collection_mail_recipients_import(sid, file_name = "contactos.csv", campaign_id = "egresados",
                                    content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(csv))))
  expect_length(monitoreo_mailchimp_bajas(sid)$bajas, 0L)
  collection_mail_no_contactar_put(sid, "egresados", "ana@ejemplo.org", "pidio_no_recibir")
  collection_mail_no_contactar_put(sid, "egresados", "carlos@ejemplo.org", "no_participa")
  # Un correo ajeno no dice nada de la persona a la que se llama.
  collection_mail_no_contactar_put(sid, "egresados", "luz@ejemplo.org", "correo_ajeno")
  por_caso <- function() {
    b <- monitoreo_mailchimp_bajas(sid)$bajas
    m <- stats::setNames(vapply(b, `[[`, "", "motivo"), vapply(b, `[[`, "", "codigo"))
    m[grepl("^EST", names(m))]
  }
  expect_identical(por_caso(), c(EST2 = "no_participa", EST1 = "pidio_no_recibir"))
  expect_false(grepl("ejemplo.org", jsonlite::toJSON(monitoreo_mailchimp_bajas(sid), auto_unbox = TRUE)))
  # Se suma a las bajas que Mailchimp ya informó, sin perder ninguna.
  s <- session_get(sid)
  s$monitoreo_mailchimp <- list(schema = "monitoreo_mailchimp_v1",
                                bajas = data.frame(campaign_id = "m1", token = "EST-4", fecha = "2026-12-01T10:00:00+00:00", motivo = "Otro"))
  .session_env[[sid]] <- s
  expect_setequal(names(por_caso()), c("EST1", "EST2", "EST4"))
  collection_mail_no_contactar_put(sid, "egresados", c("ana@ejemplo.org", "carlos@ejemplo.org"), "")
  expect_identical(names(por_caso()), "EST4")
})

test_that("la marca dice cuántas personas siguen en la carga de Mailchimp", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  collection_mail_campaign_create(sid, 0L, name = "Egresados")
  collection_mail_recipients_import(sid, file_name = "contactos.csv", campaign_id = "egresados",
    content_base64 = jsonlite::base64_enc(charToRaw("Nombre,Correo\nAna,ana@ejemplo.org\nLuz,luz@ejemplo.org")))
  expect_identical(collection_mail_no_contactar_put(sid, "egresados", "luz@ejemplo.org", "no_participa")$en_mailchimp, 0L)
  .metq_registrar_cargado(sid, "egresados", "Egresados", "ana@ejemplo.org", list())
  expect_identical(collection_mail_no_contactar_put(sid, "egresados", c("ana@ejemplo.org", "luz@ejemplo.org"), "no_participa")$en_mailchimp, 1L)
})
