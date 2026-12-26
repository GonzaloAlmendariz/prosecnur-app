# collection_mail_misma_persona.R: una lista corregida a mitad de la campaña. Datos SINTÉTICOS.

.mp_sesion <- function() {
  sid <- .cmail_fx_session(logos = FALSE)
  collection_mail_campaign_create(sid, 0L, name = "Egresados")
  sid
}
.mp_importar <- function(sid, ...) {
  collection_mail_recipients_import(sid, file_raw = charToRaw(enc2utf8(paste(c(...), collapse = "\n"))),
                                    file_name = "lista.csv", campaign_id = "egresados")
}
.mp_store <- function(sid) .cmail_recipients_load(session_get(sid), "egresados")
.mp_par <- function(antes, ahora) {
  st <- function(filas) {
    df <- utils::read.csv(text = paste(filas, collapse = "\n"), colClasses = "character", check.names = FALSE)
    list(rows = df, mapping = list(email_column = "Correo", name_column = if ("Nombre" %in% names(df)) "Nombre"))
  }
  .cmail_misma_persona(st(antes), st(ahora))
}

test_that("a quien le corrigen el correo le siguen su enlace, su respuesta y su pedido de no recibir", {
  sid <- .mp_sesion(); on.exit(session_delete(sid), add = TRUE)
  .mp_importar(sid, "Código,Nombre,Correo", "A1,Ana Ruiz,ana@e.org", "B2,Luis Paz,luis@e.org", "C3,Eva Sol,eva@e.org")
  collection_mail_enlace_put(sid, "egresados", url = "https://es.surveymonkey.com/r/abc")
  tokens <- .mp_store(sid)$tokens
  .cmail_respuestas_apply(sid, "egresados", unname(tokens["ana@e.org"]), parciales = unname(tokens["eva@e.org"]))
  collection_mail_no_contactar_put(sid, "egresados", "luis@e.org", "pidio_no_recibir")

  r <- .mp_importar(sid, "Código,Nombre,Correo", "A1,Ana Ruiz,ana.ruiz@e.org", "B2,Luis Paz,lpaz@e.org", "C3,Eva Sol,eva@e.org", "D4,Paz Gil,paz@e.org")
  expect_identical(r$archivo$cambios, list(entran = 1L, salen = 0L, cambian = 2L))
  st <- .mp_store(sid)
  expect_identical(unname(st$tokens["ana.ruiz@e.org"]), unname(tokens["ana@e.org"]))
  expect_true(st$respondio[["ana.ruiz@e.org"]])
  expect_identical(.mnoc_claves(st), "lpaz@e.org")
  # Quien la dejó a medias lo sigue estando después de importar.
  expect_identical(collection_mail_contacts_list(sid, "egresados")$resumen$a_medias, 1L)
  # Deshacer vuelve a los correos de antes.
  collection_mail_recipients_restaurar(sid, "egresados")
  expect_identical(.mp_store(sid)$tokens, tokens)
})

test_that("solo se reconoce a la persona sin ambigüedad", {
  h <- "Código,Nombre,Correo"
  expect_identical(.mp_par(c(h, "A1,Ana Ruiz,a@e.org"), c(h, "A1,\"RUIZ, ANA\",b@e.org")), c("a@e.org" = "b@e.org"))
  # El mismo código en manos de otra persona, o repetido, no la identifica.
  expect_length(.mp_par(c(h, "A1,Ana Ruiz,a@e.org"), c(h, "A1,Luis Paz,b@e.org")), 0L)
  expect_length(.mp_par(c(h, "A1,Ana Ruiz,a@e.org"), c(h, "A1,Ana Ruiz,b@e.org", "A1,Ana Ruiz,c@e.org")), 0L)
  # Quien no salió de la lista no le cede nada a nadie.
  expect_length(.mp_par(c(h, "A1,Ana Ruiz,a@e.org"), c(h, "A2,Ana Ruiz,a@e.org", "A1,Ana Ruiz,b@e.org")), 0L)
  # Un número de orden no identifica.
  o <- "N°,Nombre,Correo"
  expect_length(.mp_par(c(o, "1,Ana Ruiz,a@e.org"), c(o, "1,Ana Paz,b@e.org")), 0L)
  # Sin identificador, el nombre completo de tres palabras; con dos puede ser otra persona.
  n <- "Nombre,Correo"
  expect_identical(.mp_par(c(n, "Ana Ruiz Sol,a@e.org"), c(n, "Ana Ruiz Sol,b@e.org")), c("a@e.org" = "b@e.org"))
  expect_length(.mp_par(c(n, "Ana Ruiz,a@e.org"), c(n, "Ana Ruiz,b@e.org")), 0L)
})
