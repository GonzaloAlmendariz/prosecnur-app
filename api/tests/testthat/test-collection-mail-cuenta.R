# La cuenta de destinatarios, "No contactar" y la ficha de la persona (collection_mail_cuenta.R,
# collection_mail_no_contactar.R, collection_mail_persona.R). Datos sintéticos, sin red.

.cmail_fx_usar_plantilla_de_lista()

.cnt_csv <- function(correos) paste(c("Código,Apellidos y nombres,Carrera,Correo", sprintf("C%02d,\"P, %02d\",Derecho,%s", seq_along(correos), seq_along(correos), correos)), collapse = "\n")
.cnt_importar <- function(sid, id, correos) collection_mail_recipients_import(
  sid, file_name = "contactos.csv", campaign_id = id, content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(.cnt_csv(correos)))))
.cnt_lista <- c(sprintf("p%d@uni.edu.pe", 1:8), "p1@uni.edu.pe", "", "sin-arroba")
.cnt_sesion <- function(campanas = c("Profesores", "Administrativos")) {
  sid <- .cmail_fx_session(logos = FALSE)
  rev <- 0L
  for (c in campanas) {
    rev <- collection_mail_campaign_create(sid, rev, name = c, actor = c, platform = "mailchimp")$state_revision
  }
  .cnt_importar(sid, "profesores", .cnt_lista)
  if ("Administrativos" %in% campanas) .cnt_importar(sid, "administrativos", c("p8@uni.edu.pe", "a1@uni.edu.pe"))
  sid
}
.cnt_cuenta <- function(sid, id = "profesores") collection_mail_cuenta(sid, id)$cuenta
.cnt_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

test_that("cada fila cae en un renglón y la suma es lo importado", {
  store <- list(rows = data.frame(Correo = c(sprintf("p%d@x.pe", 1:7), "p1@x.pe", "", "malo"), stringsAsFactors = FALSE),
                mapping = list(email_column = "Correo"), grupo_control = c("p5@x.pe", "p2@x.pe"), siempre_reciben = "p6@x.pe")
  fuera <- list(no_contactar = "p1@x.pe", sin_decidir = "p2@x.pe", otro_publico = character(0), rechazo = "p3@x.pe")
  previas <- c("p4@x.pe", "p6@x.pe")
  reglas <- list(control_activo = TRUE, siempre_activo = TRUE)
  cta <- .cmail_cuenta(.cmail_renglones(store, reglas, fuera, previas))
  expect_identical(cta$importados, 10L)
  expect_identical(sum(unlist(cta[-1])), 10L)
  expect_identical(cta[c("sin_correo", "correo_invalido", "repetidos", "no_contactar", "sin_decidir", "rechazo", "ya_respondio", "control", "reciben")],
                   list(sin_correo = 1L, correo_invalido = 1L, repetidos = 1L, no_contactar = 1L, sin_decidir = 1L, rechazo = 1L,
                        ya_respondio = 1L, control = 1L, reciben = 2L))
  # La invitación de la tabla de envíos llega a las mismas personas.
  inv <- .cmail_llega_a(store, reglas, list(kind = "invitacion"), "mailchimp", unlist(fuera), previas)
  expect_identical(inv$personas, cta$reciben)
})

test_that("Contactos, Reglas y Envío por Mailchimp dan la misma cuenta", {
  sid <- .cnt_sesion()
  cta <- .cnt_cuenta(sid)
  # p8 está en las dos listas y nadie eligió su público.
  expect_identical(cta$sin_decidir, 1L)
  expect_identical(cta$reciben, 7L)
  reglas <- collection_mail_reglas_estado(sid, "profesores")
  expect_identical(reglas$reciben_invitacion, 7L)
  expect_identical(reglas$cuenta, cta)
  ruta <- collection_mail_ruta_estado(sid, "profesores", red = FALSE)
  expect_identical(ruta$cuenta, cta)
  expect_identical(ruta$envios[[1]]$llega_a$personas, 7L)
  # La lista se filtra por un renglón de la cuenta.
  expect_identical(collection_mail_contacts_list(sid, "profesores", estado = "sin_decidir")$rows[[1]]$email, "p8@uni.edu.pe")
})

test_that("no contactar deja fuera de la cuenta, de la carga y del archivo, y vuelve al quitarlo", {
  sid <- .cnt_sesion()
  collection_mail_enlace_put(sid, "profesores", "https://es.surveymonkey.com/r/ABC")
  r <- collection_mail_no_contactar_put(sid, "profesores", list("P2@uni.edu.pe", "p3@uni.edu.pe"), "pidio_no_recibir")
  expect_identical(r$personas, 2L)
  expect_length(r$previas, 0L)
  cta <- .cnt_cuenta(sid)
  expect_identical(cta$no_contactar, 2L)
  expect_identical(cta$reciben, 5L)
  session <- session_get(sid)
  campaign <- .mc_mailchimp_campaign(session, "profesores")
  aud <- .metq_filtrar(session, campaign, .mc_audience_build(session, campaign))
  expect_false(any(c("p2@uni.edu.pe", "p3@uni.edu.pe") %in% aud$emails))
  store <- .cmail_recipients_load(session, "profesores")
  res <- .cmail_resolved_reciben(sid, campaign, store, .cmail_recipients_resolve(store, .cmail_campaign_template_checked(campaign)))
  expect_false(any(c("p2@uni.edu.pe", "p3@uni.edu.pe") %in% tolower(res$email[res$rows])))
  expect_identical(res$counts$valid, 5L)
  # Cambiar el motivo devuelve el anterior, para deshacer.
  r <- collection_mail_no_contactar_put(sid, "profesores", "p2@uni.edu.pe", "correo_ajeno")
  expect_identical(r$previas, list(list(correo = "p2@uni.edu.pe", motivo = "pidio_no_recibir")))
  collection_mail_no_contactar_put(sid, "profesores", list("p2@uni.edu.pe", "p3@uni.edu.pe"))
  expect_identical(.cnt_cuenta(sid)$reciben, 7L)
})

test_that("la marca vale en todas las campañas y sobrevive a una lista nueva", {
  sid <- .cnt_sesion()
  r <- collection_mail_no_contactar_put(sid, "profesores", "p8@uni.edu.pe", "no_participa")
  expect_identical(r$campanas, 2L)
  expect_identical(.cnt_cuenta(sid, "administrativos")$no_contactar, 1L)
  # Reimportar la conserva, y una lista que recién trae a la persona la hereda.
  collection_mail_no_contactar_put(sid, "profesores", "p5@uni.edu.pe", "correo_ajeno")
  .cnt_importar(sid, "profesores", .cnt_lista)
  expect_identical(.cnt_cuenta(sid)$no_contactar, 2L)
  .cnt_importar(sid, "administrativos", c("p5@uni.edu.pe", "a1@uni.edu.pe"))
  expect_identical(.cnt_cuenta(sid, "administrativos")$no_contactar, 1L)
})

test_that("no contactar rechaza un motivo que no existe y a quien no está en la lista", {
  sid <- .cnt_sesion()
  expect_identical(.cnt_code(collection_mail_no_contactar_put(sid, "profesores", "p1@uni.edu.pe", "otro")), "E_COLLECTION_MAIL_NO_CONTACTAR")
  expect_identical(.cnt_code(collection_mail_no_contactar_put(sid, "profesores", "nadie@uni.edu.pe", "correo_ajeno")), "E_COLLECTION_MAIL_NO_CONTACTAR")
  expect_identical(.cnt_code(collection_mail_no_contactar_put(sid, "profesores", list(), "correo_ajeno")), "E_COLLECTION_MAIL_NO_CONTACTAR")
})

test_that("la ficha trae el enlace, el motivo por el que no recibe y los envíos leídos", {
  sid <- .cnt_sesion()
  collection_mail_enlace_put(sid, "profesores", "https://es.surveymonkey.com/r/ABC")
  collection_mail_no_contactar_put(sid, "profesores", "p2@uni.edu.pe", "correo_ajeno")
  f <- collection_mail_persona(sid, "profesores", "P2@uni.edu.pe")
  expect_identical(f$renglon, "no_contactar")
  expect_identical(f$no_contactar$motivo, "correo_ajeno")
  expect_match(f$enlace, paste0(f$codigo, "$"))
  expect_length(f$envios, 0L)
  expect_identical(.cnt_code(collection_mail_persona(sid, "profesores", "sin-arroba")), "E_COLLECTION_MAIL_PERSONA")

  s <- session_get(sid)
  s$monitoreo_mailchimp <- list(
    envios = list(m1 = list(titulo = "Invitación", enviado_at = "2026-12-01T14:00:00+00:00"),
                  m2 = list(titulo = "Recordatorio 1", enviado_at = "2026-12-04T14:00:00+00:00")),
    personas = data.frame(campaign_id = c("m2", "m1", "m1"), token = c(f$codigo, f$codigo, "ZZZZ"), entrega = c("hard", "sent", "sent"),
                          abrio = c(FALSE, TRUE, TRUE), clic = FALSE, stringsAsFactors = FALSE))
  .session_env[[sid]] <- s
  e <- collection_mail_persona(sid, "profesores", "p2@uni.edu.pe")$envios
  expect_identical(vapply(e, `[[`, "", "envio"), c("Invitación", "Recordatorio 1"))
  expect_identical(vapply(e, `[[`, "", "entrega"), c("entregado", "rebote"))
  expect_identical(vapply(e, `[[`, NA, "abrio"), c(TRUE, FALSE))
})

test_that("las rutas nuevas responden por HTTP", {
  sid <- .cnt_sesion("Profesores")
  pr <- mount_mail_ruta(plumber::pr())
  put <- .cmail_fx_call(pr, sid, "PUT", "/api/recopiladores/mail-contacts/no-contactar",
                        .cmail_fx_json(list(campaign_id = "profesores", correos = list("p1@uni.edu.pe"), motivo = "correo_ajeno")))
  expect_identical(put$status, 200L)
  cta <- .cmail_fx_call(pr, sid, "GET", "/api/recopiladores/mail-contacts/cuenta")
  expect_identical(unlist(cta$body$cuenta$no_contactar), 1L)
  # Sin elegir a la persona, el código de la ficha llega al cliente.
  expect_identical(.cmail_fx_call(pr, sid, "GET", "/api/recopiladores/mail-contacts/persona")$status, 404L)
})
