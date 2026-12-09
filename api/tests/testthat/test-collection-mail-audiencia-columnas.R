# Material de campo › Correo › Entrega › Audiencia: vista previa de lo que la carga sube a Mailchimp
# (collection_mail_audiencia_columnas.R). Datos SINTÉTICOS; sin red.

.cmail_fx_usar_plantilla_de_lista()

.aco_csv <- function(n) {
  paste(c("Código,Apellidos y nombres,Correo,Carrera",
          sprintf("CP%03d,\"Pérez, Ana%02d\",ana%02d@uni.edu.pe,Derecho", seq_len(n), seq_len(n), seq_len(n))),
        collapse = "\n")
}
.aco_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
.aco_session <- function(n = 20L, importar = TRUE, platform = "mailchimp") {
  sid <- .cmail_fx_session(logos = FALSE)
  collection_mail_campaign_create(sid, 0L, name = "Profesores", actor = "Profesores", platform = platform)
  if (importar) {
    collection_mail_recipients_import(sid, file_name = "contactos.csv", campaign_id = "profesores",
                                      content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(.aco_csv(n)))))
    collection_mail_enlace_put(sid, "profesores", "https://es.surveymonkey.com/r/ABC")
  }
  sid
}

test_that("sin destinatarios la vista previa dice la causa en vez de fallar", {
  sid <- .aco_session(importar = FALSE); on.exit(session_delete(sid), add = TRUE)
  out <- collection_mail_audiencia_columnas(sid, "profesores")
  expect_identical(out$personas, 0L)
  expect_length(out$campos, 0L)
  expect_match(out$bloqueo, "Importa primero")
})

test_that("los campos son los mismos que sube la carga, con su nombre visible y el valor de la primera persona", {
  sid <- .aco_session(); on.exit(session_delete(sid), add = TRUE)
  out <- collection_mail_audiencia_columnas(sid, "profesores")
  expect_null(out$bloqueo)
  expect_identical(out$personas, 20L)
  aud <- .mc_audience_build(session_get(sid), .mc_mailchimp_campaign(session_get(sid), "profesores"))
  tags <- vapply(out$campos, function(c) c$tag, "")
  expect_identical(tags, c("EMAIL", names(aud$merge)))
  expect_identical(out$campos[[1]]$ejemplo, aud$emails[1])
  fname <- out$campos[[which(tags == "FNAME")]]
  expect_identical(fname$nombre, "First Name")
  expect_identical(fname$ejemplo, aud$merge$FNAME[1])
  # Etiqueta del público para todos; sin grupo de control, solo esa.
  expect_length(out$etiquetas, 1L)
  expect_identical(out$etiquetas[[1]]$nombre, "Profesores")
  expect_identical(out$etiquetas[[1]]$personas, 20L)
})

test_that("con grupo de control elegido suma su etiqueta y cuántas personas la llevan", {
  sid <- .aco_session(n = 40L); on.exit(session_delete(sid), add = TRUE)
  collection_mail_reglas_put(sid, "profesores", control_activo = TRUE, porcentaje = 25L)
  sorteo <- collection_mail_reglas_sortear(sid, "profesores", semilla = 20261209L)
  out <- collection_mail_audiencia_columnas(sid, "profesores")
  expect_length(out$etiquetas, 2L)
  expect_identical(out$etiquetas[[2]]$que, "control")
  expect_match(out$etiquetas[[2]]$nombre, "Profesores$")
  expect_identical(out$etiquetas[[2]]$personas, sorteo$control$personas)
})

test_that("una campaña de SurveyMonkey no tiene audiencia de Mailchimp", {
  sid <- .aco_session(importar = FALSE, platform = "surveymonkey"); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.aco_code(collection_mail_audiencia_columnas(sid, "profesores")), "E_COLLECTION_MAIL_SYNC_PLATFORM")
})
