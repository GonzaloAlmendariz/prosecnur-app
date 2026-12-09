# Reimportar la lista de contactos conserva "Siempre reciben" y el grupo de
# control (collection_mail_reglas_carry.R). Antes se perdían sin aviso y la
# siguiente carga de audiencia le mandaba la invitación al grupo de control.
# Datos SINTÉTICOS; sin red.

.cmail_fx_usar_plantilla_de_lista()

.rr_csv <- function(n, desde = 1L) {
  i <- seq.int(desde, length.out = n)
  paste(c("Código,Apellidos y nombres,Correo",
          sprintf("CP%03d,\"P, prof%02d\",prof%02d@uni.edu.pe", i, i, i)), collapse = "\n")
}
.rr_import <- function(sid, csv) {
  collection_mail_recipients_import(sid, file_name = "contactos.csv", campaign_id = "profesores",
                                    content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(csv))))
}
.rr_store <- function(sid) .cmail_recipients_load(session_get(sid), "profesores")

test_that("reimportar conserva siempre reciben y el grupo de control de quien sigue en la lista", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  collection_mail_campaign_create(sid, 0L, name = "Profesores", actor = "Profesores", platform = "mailchimp")
  .rr_import(sid, .rr_csv(40L))
  collection_mail_enlace_put(sid, "profesores", "https://es.surveymonkey.com/r/ABC")
  collection_mail_reglas_put(sid, "profesores", siempre_activo = TRUE, siempre = "prof03@uni.edu.pe, CP007",
                             control_activo = TRUE, porcentaje = 20L)
  collection_mail_reglas_sortear(sid, "profesores", semilla = 20261209L)
  antes <- .rr_store(sid)
  expect_length(antes$grupo_control, 8L)

  # La lista nueva quita a las personas 1 a 5 y suma de la 41 a la 45.
  .rr_import(sid, .rr_csv(40L, desde = 6L))
  despues <- .rr_store(sid)
  expect_identical(despues$siempre_entradas, antes$siempre_entradas)
  expect_setequal(despues$siempre_reciben, "prof07@uni.edu.pe")          # prof03 ya no está
  vigentes <- sprintf("prof%02d@uni.edu.pe", 6:45)
  expect_setequal(despues$grupo_control, intersect(antes$grupo_control, vigentes))
  expect_true(all(antes$grupo_control %in% despues$control_historico))   # para quitar la etiqueta a quien salió
  expect_false(any(sprintf("prof%02d@uni.edu.pe", 41:45) %in% despues$grupo_control))
  # Y los tokens de quien sigue, como siempre.
  expect_identical(unname(despues$tokens["prof10@uni.edu.pe"]), unname(antes$tokens["prof10@uni.edu.pe"]))
})

test_that("sin reglas, reimportar no agrega nada", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  collection_mail_campaign_create(sid, 0L, name = "Profesores", actor = "Profesores", platform = "mailchimp")
  .rr_import(sid, .rr_csv(10L))
  .rr_import(sid, .rr_csv(10L))
  st <- .rr_store(sid)
  for (k in c("siempre_entradas", "siempre_reciben", "grupo_control", "control_historico")) expect_null(st[[k]], info = k)
})
