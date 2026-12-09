# Una campaña nueva desde una plantilla de partida trae los datos de la Ficha
# del estudio en sus rellenos (collection_mail_ficha.R).

test_that("al crear desde una plantilla de partida, los rellenos que declara la Ficha ya vienen puestos", {
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  .planner_declarar(sid, "estudio", list(nombre = "Encuesta de satisfacción estudiantil 2026",
                                         cliente = "Dirección de Calidad Académica",
                                         objetivo = "Conocer cómo valoran los estudiantes la enseñanza."), 0L)
  rev <- collection_mail_campaigns_get(sid)$state_revision
  c <- collection_mail_campaign_create(sid, rev, name = "Pregrado", preset_id = "invitacion_encuesta_v1")
  t <- c$campaign$template
  expect_identical(t$subject, "Encuesta de satisfacción estudiantil 2026: le invitamos a responder la encuesta")
  expect_match(t$preheader, "Dirección de Calidad Académica", fixed = TRUE)
  expect_identical(t$images$`logo-cliente`$alt, "Dirección de Calidad Académica")
  contexto <- Filter(function(b) identical(b$block_id, "contexto"), t$blocks)[[1]]$text
  expect_match(contexto, "**Dirección de Calidad Académica** viene realizando", fixed = TRUE)
  expect_match(contexto, "**Encuesta de satisfacción estudiantil 2026**", fixed = TRUE)
  expect_match(contexto, "con la finalidad de conocer cómo valoran los estudiantes la enseñanza.", fixed = TRUE)
  # Lo que la Ficha no declara queda por completar, y la revisión lo sigue pidiendo.
  pend <- unlist(.cmail_placeholder_check(.cmail_template_normalize(t))$items)
  expect_false(any(tolower(pend) %in% c("[nombre del estudio]", "[unidad solicitante]", "[objetivo del estudio]")))
  expect_true(all(c("[15]", "[temas de la encuesta]", "[fecha límite]", "[población del estudio]") %in% pend))
})

test_that("sin Ficha, o con un dato vacío, el relleno queda como estaba", {
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  rev <- collection_mail_campaigns_get(sid)$state_revision
  c <- collection_mail_campaign_create(sid, rev, name = "Sin ficha", preset_id = "recuperacion_estudiantes_v1")
  expect_identical(c$campaign$template$subject, "Recordatorio: [nombre del estudio]")

  t <- .cmail_rellenar_desde_ficha(.cmail_preset_recuperacion(), list(nombre = "Estudio X", cliente = "  ", origen = "declarado"))
  expect_identical(t$subject, "Recordatorio: Estudio X")
  ctx <- Filter(function(b) identical(b$block_id, "contexto"), t$blocks)[[1]]$text
  expect_match(ctx, "[unidad solicitante]", fixed = TRUE)
})
