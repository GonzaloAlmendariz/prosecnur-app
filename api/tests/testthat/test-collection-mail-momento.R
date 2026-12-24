# Respuestas por día al último envío, junto al envío siguiente. Datos SINTÉTICOS; sin red.

.cmail_fx_usar_plantilla_de_lista()

# `por_dia`: efectivas de cada día desde la invitación del lunes 30 de noviembre de 2026, a las 9:00 de Lima.
.mom_sesion <- function(por_dia, salieron = 1L, corte = "2026-12-03T15:00:00Z", canal = "Correo", env = parent.frame()) {
  sid <- .cmail_fx_session(logos = FALSE)
  cid <- collection_mail_campaign_create(sid, collection_campaigns_get(sid)$state_revision, name = "Uno", publico = "Egresados",
                                         platform = "mailchimp")$campaign$campaign_id
  n <- sum(por_dia)
  dia <- rep(seq_along(por_dia) - 1L, por_dia)
  tok <- sprintf("T%04d", seq_len(n))
  # A las 03:00 UTC todavía es la noche anterior en Lima: el día se cuenta en hora local.
  fecha <- format(as.Date("2026-12-01") + dia, "%Y-%m-%dT03:00:00Z")
  s <- session_get(sid)
  sends <- c("invitacion", "recordatorio-1")
  mc <- sprintf("mc%d", seq_len(salieron))
  salida <- c("2026-11-30T14:00:00", "2026-12-01T14:00:00")
  s$monitoreo_mailchimp <- list(
    envios = stats::setNames(lapply(seq_len(salieron), function(i) list(id = mc[[i]], titulo = "", enviado_at = salida[[i]])), mc),
    personas = data.frame(campaign_id = "mc1", token = tok, entrega = "ok", abrio = TRUE, clic = TRUE, clic_at = fecha, stringsAsFactors = FALSE))
  s$monitoreo_snapshot <- list(synced_at = corte)
  .session_env[[sid]] <- s
  local_mocked_bindings(
    .mcm_rollup_de_sesion = function(s) lapply(seq_len(n), function(i) list(
      case_key = paste0("codigo:", tok[[i]]), actor = "Egresados", advancement = "effective", counts_in_advance = TRUE,
      response_datetime = fecha[[i]], channel = canal)),
    .cmail_crono_envios_de = function(campana) list(
      list(send_id = "invitacion", label = "Invitación", fecha = as.Date("2026-11-30")),
      list(send_id = "recordatorio-1", label = "Recordatorio 1", fecha = as.Date("2026-12-03"))),
    .mc_envios_registro = function(session) stats::setNames(lapply(seq_len(salieron), function(i) list(
      campaign_id = cid, send_id = sends[[i]], kind = "", label = "", posicion = i, uso = "envio", grupo = "")), mc),
    .env = env)
  list(sid = sid, cid = cid)
}

test_that("junto al envío siguiente va cuántas respuestas llegaron en los primeros días, en hora local", {
  e <- .mom_sesion(c(158, 33, 3)); on.exit(session_delete(e$sid), add = TRUE)
  m <- collection_mail_momento(e$sid, e$cid)
  expect_true(m$disponible)
  expect_identical(m$salida, "2026-11-30")
  expect_identical(m$total, 194L)
  expect_identical(m$primeros, 2L)
  expect_identical(m$en_primeros, 191L)
  expect_identical(vapply(m$dias, `[[`, 0L, "n"), c(158L, 33L, 3L))
  expect_identical(m$dias[[1]]$fecha, "2026-11-30")
  expect_identical(m$siguiente, list(label = "Recordatorio 1", fecha = "2026-12-03"))
})

test_that("con menos de 30 respuestas, sin dos días, repartidas en más de una semana o con otro canal no hay cifra", {
  for (caso in list(list(c(20, 9, 0)), list(c(100, 5), corte = "2026-12-01T15:00:00Z"), list(c(100, 5), canal = "Telefónico"),
                    list(c(20, 0, 0, 20, 0, 0, 0, 0, 20), corte = "2026-12-12T15:00:00Z"))) {
    e <- do.call(.mom_sesion, c(caso, env = environment()))
    expect_false(collection_mail_momento(e$sid, e$cid)$disponible)
    session_delete(e$sid)
  }
})

test_that("sin un envío pendiente en la campaña no hay nada que decir", {
  e <- .mom_sesion(c(158, 33, 3), salieron = 2L); on.exit(session_delete(e$sid), add = TRUE)
  expect_false(collection_mail_momento(e$sid, e$cid)$disponible)
})
