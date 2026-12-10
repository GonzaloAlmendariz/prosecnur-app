# ADR 0161: el correo de una ronda posterior (correo, llamadas, correo otra vez) no le llega a quien ya respondió en
# una ronda anterior del mismo público. Datos SINTÉTICOS; sin red.

.cmail_fx_usar_plantilla_de_lista()

.ror_csv <- function(n) {
  paste(c("Código,Apellidos y nombres,Correo",
          sprintf("E%03d,\"P, E%02d\",egr%02d@uni.edu.pe", seq_len(n), seq_len(n), seq_len(n))),
        collapse = "\n")
}

.ror_session <- function(env = parent.frame()) {
  local_mocked_bindings(.planner_modos = function(s) list(material = list(proposito = "acreditacion")), .env = env)
  sid <- .cmail_fx_session(logos = FALSE)
  s <- session_get(sid)
  s$monitoreo_config <- list(monitoreo_profile = list(family = "acreditacion", units = list(
    list(id = "egresados", actor = "Egresados", label = "Egresados", canales = list(
      list(ronda = 1L, canal = "correo"), list(ronda = 2L, canal = "telefonico"), list(ronda = 3L, canal = "correo"))))))
  .session_env[[sid]] <- s
  sid
}

test_that("la ronda 3 de correo cuenta como respondió a quien respondió el correo de la ronda 1", {
  sid <- .ror_session(); on.exit(session_delete(sid), add = TRUE)
  rev <- collection_campaigns_get(sid)$state_revision
  r1 <- collection_mail_campaign_create(sid, rev, name = "Invitación", publico = "Egresados", ronda = 1, platform = "mailchimp")
  r3 <- collection_mail_campaign_create(sid, r1$state_revision, name = "Tras las llamadas", publico = "Egresados", ronda = 3, platform = "mailchimp")
  for (id in c(r1$campaign$campaign_id, r3$campaign$campaign_id)) {
    collection_mail_recipients_import(sid, file_name = "contactos.csv", campaign_id = id,
                                      content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(.ror_csv(6L)))))
  }
  s <- session_get(sid)
  st1 <- .cmail_recipients_load(s, r1$campaign$campaign_id)
  st1$respondio <- c("egr02@uni.edu.pe" = TRUE, "egr05@uni.edu.pe" = TRUE, "egr06@uni.edu.pe" = FALSE)
  .cmail_recipients_save(s, r1$campaign$campaign_id, st1)

  expect_setequal(.cmail_respondieron_en_otras_rondas(session_get(sid), r3$campaign$campaign_id), c("egr02@uni.edu.pe", "egr05@uni.edu.pe"))
  # La primera ronda no tiene rondas anteriores.
  expect_length(.cmail_respondieron_en_otras_rondas(session_get(sid), r1$campaign$campaign_id), 0L)
})

test_that("quien respondió en otra ronda se suma a quién respondió de esta, con su token", {
  input <- list(campaign_id = "c3", survey_id = "s", list_id = "l", tag = "Respondió", dry_run = TRUE, plataforma = "surveymonkey",
                index = c(t1 = "a@x.pe", t2 = "b@x.pe", t3 = "c@x.pe"), recipients = 3L, otras_rondas = c("c@x.pe", "z@x.pe"))
  local_mocked_bindings(.mc_respuestas_sm = function(input, report) data.frame(token = "t1", estado = "completed", fecha = "2026-12-10T10:00:00", stringsAsFactors = FALSE))
  out <- .mc_sync_run(input)
  expect_identical(out$respondents, 2L)
  expect_identical(out$respondieron_otra_ronda, 1L)
  expect_setequal(out$respondent_tokens, c("t1", "t3"))
})
