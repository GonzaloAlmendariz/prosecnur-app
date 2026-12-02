# Secciones cerradas por campaña (collection_campaigns_secciones.R): las marca el analista, se devuelven en la
# lista de campañas y no se mezclan entre campañas.

.msc_err <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

test_that("cerrar y reabrir una sección se refleja en la lista de campañas, solo en esa campaña", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido RMS")
  collection_campaign_create(sid, "correo", "Pregrado", expected_state_revision = collection_campaigns_get(sid)$state_revision)
  ids <- vapply(collection_campaigns_get(sid)$campaigns, `[[`, "", "id")
  expect_length(ids, 2L)
  expect_true(all(vapply(collection_campaigns_get(sid)$campaigns, function(c) length(c$secciones_cerradas) == 0L, NA)))
  r <- collection_campaign_seccion_cerrada(sid, ids[[1]], "entrega", TRUE)
  expect_identical(unlist(r$secciones_cerradas), "entrega")
  collection_campaign_seccion_cerrada(sid, ids[[1]], "entrega", TRUE)  # idempotente
  l <- collection_campaigns_get(sid)$campaigns
  expect_identical(unlist(l[[1]]$secciones_cerradas), "entrega")
  expect_length(l[[2]]$secciones_cerradas, 0L)
  collection_campaign_seccion_cerrada(sid, ids[[1]], "entrega", FALSE)
  expect_length(collection_campaigns_get(sid)$campaigns[[1]]$secciones_cerradas, 0L)
})

test_that("campaña inexistente o sección mal escrita fallan con su código", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido RMS")
  id <- collection_campaigns_get(sid)$campaigns[[1]]$id
  expect_identical(.msc_err(collection_campaign_seccion_cerrada(sid, "correo.no-existe", "entrega", TRUE))$code,
                   "E_COLLECTION_CAMPAIGN_NOT_FOUND")
  expect_identical(.msc_err(collection_campaign_seccion_cerrada(sid, id, "Entrega Final", TRUE))$code, "E_COLLECTION_CAMPAIGN_SECCION")
  expect_identical(.msc_err(collection_campaign_seccion_cerrada(sid, id, "entrega", "si"))$code, "E_COLLECTION_CAMPAIGN_SECCION")
  expect_null(session_get(sid)$material_secciones_cerradas)
})

test_that("contrato HTTP del PUT", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  collection_campaign_create(sid, "telefonica", "Barrido RMS")
  id <- collection_campaigns_get(sid)$campaigns[[1]]$id
  pr <- mount_campaigns_secciones(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  h <- .cmail_fx_call(pr, sid, "PUT", "/api/recopiladores/campaigns/secciones-cerradas",
                      sprintf('{"id":"%s","seccion":"entrega","cerrada":true}', id))
  expect_identical(h$status, 200L)
  expect_identical(unlist(h$body$secciones_cerradas), "entrega")
})
