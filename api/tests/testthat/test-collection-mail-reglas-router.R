# PUT /api/recopiladores/mail-reglas: encender "Siempre reciben" sin lista no deja la lista con el texto "TRUE".
# El router leía el cuerpo con `$`, y `b$siempre` tomaba `siempre_activo` por coincidencia parcial. Sin red.

test_that("encender Siempre reciben por la API deja la lista vacía", {
  sid <- .cmail_fx_session(logos = FALSE)
  out <- collection_mail_campaign_create(sid, 0L, name = "Pregrado", actor = "Pregrado", platform = "mailchimp")
  csv <- paste(c("Código,Apellidos y nombres,Correo", sprintf("E%04d,\"P, %02d\",p%02d@uni.edu.pe", 1:12, 1:12, 1:12)), collapse = "\n")
  collection_mail_recipients_import(sid, file_name = "contactos.csv", campaign_id = "pregrado",
                                    content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(csv))))
  pr <- mount_recopiladores_reglas(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))

  r <- .hre_call(pr, sid, "PUT", "/api/recopiladores/mail-reglas",
                 .hre_json(list(campaign_id = "pregrado", siempre_activo = TRUE)))
  expect_identical(r$status, 200L, info = substr(r$raw, 1, 400))
  estado <- collection_mail_reglas_estado(sid, "pregrado")
  expect_true(estado$siempre$activo)
  expect_length(estado$siempre$entradas, 0L)
  expect_length(estado$siempre$no_encontradas, 0L)

  # Guardar la lista sigue funcionando por la misma ruta.
  r2 <- .hre_call(pr, sid, "PUT", "/api/recopiladores/mail-reglas",
                  .hre_json(list(campaign_id = "pregrado", siempre = "E0001, E0002")))
  expect_identical(r2$status, 200L, info = substr(r2$raw, 1, 400))
  expect_identical(collection_mail_reglas_estado(sid, "pregrado")$siempre$personas, 2L)
})
