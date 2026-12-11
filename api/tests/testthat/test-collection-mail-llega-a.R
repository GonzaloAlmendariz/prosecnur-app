# A cuántas personas llega hoy cada envío (collection_mail_llega_a.R). Modelo puro: la lista se reemplaza por su
# marco (`.cmail_contact_frame`) con seis personas sintéticas.

.lla_frame <- function(leidas = TRUE) {
  list(
    key = c("a@x.org", "b@x.org", "c@x.org", "d@x.org", "e@x.org", "f@x.org"),
    efectivo = c(TRUE, TRUE, TRUE, TRUE, TRUE, FALSE),
    respondio = if (leidas) c(TRUE, FALSE, FALSE, TRUE, FALSE, NA) else rep(NA, 6),
    parcial = if (leidas) c(FALSE, TRUE, FALSE, FALSE, FALSE, FALSE) else rep(FALSE, 6),
    leidas = leidas
  )
}
.lla_store <- list(grupo_control = "e@x.org", siempre_reciben = "d@x.org")
.lla_reglas <- list(control_activo = TRUE, siempre_activo = TRUE)
.lla_inv <- list(send_id = "invitacion", kind = "invitacion", audience = "todos")
.lla_rec <- function(audience) list(send_id = "recordatorio-1", kind = "recordatorio", audience = audience)

test_that("la invitación llega a los efectivos sin el grupo de control", {
  local_mocked_bindings(.cmail_contact_frame = function(store) .lla_frame())
  expect_identical(.cmail_llega_a(.lla_store, .lla_reglas, .lla_inv, "mailchimp"), list(personas = 4L, segun = "lista"))
  # Sin control activo, el control también recibe.
  expect_identical(.cmail_llega_a(.lla_store, list(control_activo = FALSE), .lla_inv, "mailchimp")$personas, 5L)
})

test_that("un recordatorio de Mailchimp deja fuera a quien completó, salvo Siempre reciben; a medias le llega", {
  local_mocked_bindings(.cmail_contact_frame = function(store) .lla_frame())
  # a completó (fuera), b a medias (llega), c sin responder (llega), d completó pero siempre recibe (llega), e control.
  for (aud in c("sin_respuesta", "parcial", "ambos")) {
    expect_identical(.cmail_llega_a(.lla_store, .lla_reglas, .lla_rec(aud), "mailchimp"), list(personas = 3L, segun = "lectura"))
  }
})

test_that("un recordatorio de SurveyMonkey sigue su opción", {
  local_mocked_bindings(.cmail_contact_frame = function(store) .lla_frame())
  expect_identical(.cmail_llega_a(.lla_store, .lla_reglas, .lla_rec("sin_respuesta"), "surveymonkey")$personas, 2L)
  expect_identical(.cmail_llega_a(.lla_store, .lla_reglas, .lla_rec("parcial"), "surveymonkey")$personas, 1L)
  expect_identical(.cmail_llega_a(.lla_store, .lla_reglas, .lla_rec("ambos"), "surveymonkey")$personas, 3L)
})

test_that("sin lectura de quién respondió un recordatorio no tiene cifra; sin lista, nada", {
  local_mocked_bindings(.cmail_contact_frame = function(store) .lla_frame(leidas = FALSE))
  expect_identical(.cmail_llega_a(.lla_store, .lla_reglas, .lla_rec("ambos"), "mailchimp"), list(personas = NULL, segun = "sin_lectura"))
  expect_identical(.cmail_llega_a(.lla_store, .lla_reglas, .lla_inv, "mailchimp")$segun, "lista")
  expect_identical(.cmail_llega_a(NULL, .lla_reglas, .lla_inv, "mailchimp"), list(personas = NULL, segun = "sin_lista"))
})

test_that("el estado de Envío por Mailchimp trae a cuántos llega cada envío", {
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  .cmail_fx_import(sid)
  local_mocked_bindings(.connections_token_state = function(...) list(token = "", status = list()),
                        .mc_http = function(...) stop("sin red"))
  e <- collection_mail_ruta_estado(sid, red = FALSE)
  expect_identical(e$envios[[1]]$llega_a$segun, "lista")
  expect_identical(e$envios[[1]]$llega_a$personas, e$reglas$reciben_invitacion)
})

test_that("la revisión de Mailchimp de un borrador trae solo avisos y errores; sin lectura, nada", {
  local_mocked_bindings(.mc_call = function(method, path, key, ...) {
    expect_identical(path, "/campaigns/c0ffee/send-checklist")
    list(is_ready = FALSE, items = list(
      list(type = "success", id = 1L, heading = "Subject line", details = "Looks good"),
      list(type = "error", id = 2L, heading = "From email", details = "Domain not verified"),
      list(type = "warning", id = 3L, heading = "Preview text", details = "Consider adding preview text")))
  })
  r <- .mc_send_checklist("k", "c0ffee")
  expect_false(r$listo)
  expect_identical(vapply(r$observaciones, `[[`, "", "tipo"), c("error", "warning"))
  expect_identical(r$observaciones[[1]]$titulo, "From email")
  local_mocked_bindings(.mc_call = function(...) stop("sin red"))
  expect_null(.mc_send_checklist("k", "c0ffee"))
})
