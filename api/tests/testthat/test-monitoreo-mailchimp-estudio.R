# Monitoreo › Correo con audiencia compartida (monitoreo_mailchimp_estudio.R): el token de cada destinatario sale
# de su correo en las listas del estudio, y los envíos de otro estudio o de prueba no se cuentan.

.mme_per <- function(cid, tok, eid = "", abrio = FALSE) {
  data.frame(campaign_id = cid, token = tok, entrega = "", abrio = abrio, clic = FALSE, clic_at = "",
             stringsAsFactors = FALSE)
}
.mme_fila <- function(tok, actor, at = "") list(case_key = paste0("codigo:", tok), actor = actor, channel = "Correo",
                                                 counts_in_advance = nzchar(at), response_datetime = at)
.mme_md5 <- function(x) as.character(openssl::md5(x))

test_that("con lecturas guardadas de otro estudio, los tokens no se toman por buenos", {
  llaves <- .mcm_llave(c("AAA0000001", "AAA0000002"))
  expect_true(.mcm_tokens_son_del_estudio(c("AAA0000001", "AAA0000002", "ZZZ"), llaves))
  expect_false(.mcm_tokens_son_del_estudio(c("DCI1", "DCI2", "AAA0000001"), llaves))
  expect_true(.mcm_tokens_son_del_estudio(c("DCI1", "DCI2"), character(0)))
})

test_that("las listas de contactos del estudio dan el mapa correo -> token, sin guardar correos", {
  local_mocked_bindings(
    .collection_current = function(session) list(),
    .cmail_campaigns_of = function(state) list(campaigns = list(list(campaign_id = "a"), list(campaign_id = "b"))),
    .cmail_recipients_load = function(session, campaign_id) {
      if (campaign_id == "a") list(tokens = c("Ana@X.pe" = "AAA0000001")) else list(tokens = c("luis@x.pe" = "AAA0000002"))
    }
  )
  mapa <- .mcm_tokens_por_correo(list())
  expect_identical(unname(mapa[.mme_md5("ana@x.pe")]), "AAA0000001")
  expect_identical(unname(mapa[.mme_md5("luis@x.pe")]), "AAA0000002")
  expect_false(any(grepl("@", names(mapa))))
})

test_that("un envío sin registro a personas fuera del universo no se cuenta y lo dice un aviso", {
  rollup <- list(.mme_fila("AAA0000001", "Docentes", "2026-12-02T10:00:00"), .mme_fila("AAA0000002", "Docentes"))
  snap <- list(
    envios = list(
      inv = list(titulo = "Invitación docentes", enviado_at = "2026-12-01T13:00:00+00:00"),
      dci = list(titulo = "Recordatorio DCI docentes", enviado_at = "2026-11-20T13:00:00+00:00"),
      rec = list(titulo = "Recordatorio 1 docentes", enviado_at = "2026-11-25T13:00:00+00:00")
    ),
    personas = rbind(
      .mme_per("inv", c("AAA0000001", "AAA0000002"), c("e1", "e2"), abrio = TRUE),
      .mme_per("dci", c("DCI0000001", "DCI0000002", "AAA0000002"), c("x1", "x2", "e2")),
      .mme_per("rec", c("AAA0000001", "AAA0000002"), c("e1", "e2"))
    )
  )
  m <- monitoreo_mailchimp_modelo(snap, rollup)
  ids <- vapply(m$envios, `[[`, "", "campaign_id")
  expect_false("dci" %in% ids)
  expect_true(any(grepl("Recordatorio DCI docentes", unlist(m$avisos), fixed = TRUE)))
  # Sin plan, el título manda sobre el orden: el recordatorio leído primero no pasa por invitación.
  tipos <- stats::setNames(vapply(m$envios, `[[`, "", "tipo"), ids)
  expect_identical(unname(tipos[["rec"]]), "recordatorio")
  doc <- Filter(function(p) identical(p$actor, "Docentes"), m$publicos)[[1]]
  expect_identical(doc$envios, 2L)
})

test_that("sin universo cruzado no se descarta ningún envío", {
  snap <- list(envios = list(x = list(titulo = "Invitación", enviado_at = "2026-12-01T13:00:00+00:00")),
               personas = .mme_per("x", "AAA0000001", "e1"))
  m <- monitoreo_mailchimp_modelo(snap, list())
  expect_identical(vapply(m$envios, `[[`, "", "campaign_id"), "x")
})

test_that("una lista importada con la columna del enlace da el token por correo (contactos cargados en Mailchimp)", {
  store <- list(
    rows = data.frame(Correo = c("Ana@x.pe", "luis@x.pe", "sin-correo", "eva@x.pe"),
                      Tipo = c("institucional", "personal", "", "institucional"),
                      Enlace = c("https://es.surveymonkey.com/r/ABC?t=AAA0000001", "https://es.surveymonkey.com/r/ABC?t=AAA0000002", "", ""),
                      stringsAsFactors = FALSE),
    mapping = list(email_column = "Correo")
  )
  tk <- .mcm_tokens_de_la_lista(store)
  expect_identical(unname(tk[c("ana@x.pe", "luis@x.pe")]), c("AAA0000001", "AAA0000002"))
  expect_false("eva@x.pe" %in% names(tk))
  # Columna con el token suelto.
  store$rows$Enlace <- NULL
  store$rows$Token <- c("AAA0000001", "AAA0000002", "", "AAA0000004")
  expect_identical(unname(.mcm_tokens_de_la_lista(store)[["eva@x.pe"]]), "AAA0000004")
  # Sin columna de token: vacío.
  store$rows$Token <- NULL
  expect_length(.mcm_tokens_de_la_lista(store), 0L)
})

test_that("sin lista con correo y token, Monitoreo dice qué importar cuando hay destinatarios fuera del universo", {
  local_mocked_bindings(.mcm_tokens_por_correo = function(session) character(0))
  m <- list(avisos = list("120 destinatarios de Mailchimp no están en el universo de Monitoreo: se cuentan en sus envíos pero no en ningún público."))
  expect_match(unlist(.mcm_aviso_sin_lista(m, list())), "importa en Material de campo")
  expect_length(.mcm_aviso_sin_lista(list(avisos = list()), list()), 0L)
  local_mocked_bindings(.mcm_tokens_por_correo = function(session) c(x = "AAA0000001"))
  expect_length(.mcm_aviso_sin_lista(m, list()), 0L)
})

test_that("quien no respondió toma el token de su fila de la base cuando el universo no lo usa como llave", {
  # Universo con correo y token: quien respondió cruzó por código (su token), quien no respondió quedó con su correo.
  data <- data.frame(
    Correo = c("ana@x.pe", "beto@x.pe", "caro@x.pe", "", ""),
    Token = c("tokAAA0001", "tokBBB0002", "tokCCC0003", "", ""),
    Publico = c("Pregrado", "Pregrado", "Docentes", "", ""),
    .source_role = c("universo", "universo", "universo", "respuestas", "respuestas"),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  rollup <- list(
    list(case_key = "codigo:TOKAAA0001", actor = "Pregrado", channel = "Correo", counts_in_advance = TRUE, response_datetime = "2026-11-02T10:00:00"),
    list(case_key = "email:beto@x.pe", actor = "Pregrado", counts_in_advance = FALSE),
    list(case_key = "email:caro@x.pe", actor = "Docentes", counts_in_advance = FALSE),
    list(case_key = "email:fuera@x.pe", actor = "Docentes", counts_in_advance = FALSE)
  )
  tokens_mc <- c("tokAAA0001", "tokBBB0002", "tokCCC0003", "tokZZZ9999")
  out <- .mcm_rollup_con_token(rollup, data, tokens_mc)
  keys <- vapply(out, function(r) r$case_key, character(1))
  expect_identical(keys, c("codigo:TOKAAA0001", "codigo:TOKBBB0002", "codigo:TOKCCC0003", "email:fuera@x.pe"))
  # Con el token, el modelo ya ubica en su público a quien no respondió.
  u <- .mcm_universo(out)
  expect_identical(u$actor[u$llave == "codigo:TOKCCC0003"], "Docentes")

  # Sin destinatarios de Mailchimp no hay columna que reconocer: nada cambia.
  expect_identical(.mcm_rollup_con_token(rollup, data, character(0)), rollup)
  # Una columna que no son los tokens de Mailchimp (otro estudio) no se usa.
  expect_identical(.mcm_rollup_con_token(rollup, data, c("otroTOK0001", "otroTOK0002")), rollup)
})

test_that("un envío que la persona declaró fuera del plan es del estudio aunque sus destinatarios no crucen", {
  personas <- data.frame(campaign_id = "f1", token = c("X1", "X2", "X3"), stringsAsFactors = FALSE)
  personas$llave <- .mcm_llave(personas$token)
  actor <- rep(.MCM_FUERA, 3L)
  expect_identical(.mcm_envios_ajenos(personas, actor, list(), hay_universo = TRUE), "f1")
  expect_identical(.mcm_envios_ajenos(personas, actor, list(f1 = list(uso = "fuera")), hay_universo = TRUE), character(0))
})
