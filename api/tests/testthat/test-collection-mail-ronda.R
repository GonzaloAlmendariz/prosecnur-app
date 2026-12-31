# La lista de una ronda posterior sale de la anterior: entran quienes no respondieron y las parciales, y quedan fuera
# las efectivas y los rechazos. Datos SINTÉTICOS; sin red.

.cmail_fx_usar_plantilla_de_lista()

.mro_csv <- paste(c("Código,Apellidos y nombres,Correo", sprintf("E%03d,\"P, E%02d\",egr%02d@uni.edu.pe", 1:8, 1:8, 1:8)), collapse = "\n")

.mro_sesion <- function(env = parent.frame(), corte = TRUE) {
  local_mocked_bindings(
    .planner_modos = function(s) list(material = list(proposito = "acreditacion")),
    .monitoreo_apply_source_metadata_to_data = function(data, sources) data,
    .cmail_universo_del_publico = function(data, publico, profile) data.frame(codigo = character(0)),
    .monitoreo_report_role_mask = function(data, role) rep(FALSE, nrow(data)),
    .monitoreo_acreditacion_case_rollup_df = function(data, profile) data.frame(
      case_key = c("codigo:E001", "codigo:E002", "codigo:E003", "codigo:E004", "codigo:D001"),
      actor = c(rep("Egresados", 4), "Docentes"),
      advancement = c("effective", "partial", "refusal", "excluded", "effective"),
      counts_in_advance = c(TRUE, FALSE, FALSE, FALSE, TRUE), stringsAsFactors = FALSE),
    .env = env)
  sid <- .cmail_fx_session(logos = FALSE)
  s <- session_get(sid)
  s$monitoreo_config <- list(monitoreo_profile = list(family = "acreditacion", units = list(
    list(id = "egresados", actor = "Egresados", label = "Egresados", canales = list(
      list(ronda = 1L, canal = "correo"), list(ronda = 2L, canal = "telefonico"), list(ronda = 3L, canal = "correo"))))))
  if (corte) s$monitoreo_snapshot <- list(data = data.frame(x = 1), synced_at = "2026-12-10T23:05:00Z")
  .session_env[[sid]] <- s
  rev <- collection_campaigns_get(sid)$state_revision
  r1 <- collection_mail_campaign_create(sid, rev, name = "Uno", publico = "Egresados", ronda = 1, platform = "mailchimp")
  r3 <- collection_mail_campaign_create(sid, r1$state_revision, name = "Tres", publico = "Egresados", ronda = 3, platform = "mailchimp")
  collection_mail_recipients_import(sid, file_name = "contactos.csv", campaign_id = r1$campaign$campaign_id,
                                    content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(.mro_csv))))
  s <- session_get(sid)
  st <- .cmail_recipients_load(s, r1$campaign$campaign_id)
  st$respondio <- c("egr08@uni.edu.pe" = TRUE)
  st$tokens <- stats::setNames(sprintf("tok%d", 1:8), sprintf("egr%02d@uni.edu.pe", 1:8))
  .cmail_recipients_save(s, r1$campaign$campaign_id, st)
  list(sid = sid, r1 = r1$campaign$campaign_id, r3 = r3$campaign$campaign_id)
}

test_that("la oferta dice cuántas entran y quiénes quedan fuera, y la lista se arma con ellas", {
  e <- .mro_sesion(); on.exit(session_delete(e$sid), add = TRUE)
  o <- collection_mail_ronda_oferta(e$sid, e$r3)
  expect_true(o$disponible)
  expect_identical(o$total, 8L)
  expect_identical(o$efectivas, 2L) # E001 en Monitoreo y E008 en el correo de la ronda 1
  expect_identical(o$rechazos, 1L)
  expect_identical(o$parciales, 1L)
  expect_identical(o$entran, 5L)
  expect_identical(o$sin_respuesta, 4L)
  expect_identical(o$corte, "2026-12-10T23:05:00Z")
  expect_false(any(grepl("@", unlist(o))))

  out <- collection_mail_ronda_usar(e$sid, e$r3)
  expect_true(out$loaded)
  expect_identical(out$row_count, 5L)
  expect_identical(out$ronda$origen, "Lista de la ronda 1")
  st <- .cmail_recipients_load(session_get(e$sid), e$r3)
  expect_setequal(st$rows[["Correo"]], sprintf("egr%02d@uni.edu.pe", c(2, 4, 5, 6, 7)))
  # Quien dejó una respuesta parcial conserva su código personal.
  expect_identical(st$tokens[["egr02@uni.edu.pe"]], "tok2")
})

test_that("sin corte o en la primera ronda no hay lista que ofrecer, y se dice la causa", {
  e <- .mro_sesion(corte = FALSE); on.exit(session_delete(e$sid), add = TRUE)
  expect_match(collection_mail_ronda_oferta(e$sid, e$r3)$motivo, "corte")
  expect_match(collection_mail_ronda_oferta(e$sid, e$r1)$motivo, "primera ronda")
  expect_error(collection_mail_ronda_usar(e$sid, e$r3), class = "api_error")
})
