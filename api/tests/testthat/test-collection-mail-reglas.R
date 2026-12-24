# Material de campo › Correo › Origen › Reglas: "Siempre reciben" y "Grupo de
# control" (collection_mail_reglas.R; checklist de construcción 2026-12-01,
# ítem 11). Datos SINTÉTICOS; sin red: Mailchimp y las claves se reemplazan.

.cmail_fx_usar_plantilla_de_lista()

.reg_key <- paste0(strrep("b", 32), "-us21")
.reg_tokens <- function(provider, sid = NULL, ...) if (identical(provider, "mailchimp")) .reg_key else "sm-token"
.reg_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
.reg_ok <- function(body = list()) list(status = 200L, body = body, headers = list())

# Dos campañas de Mailchimp con n personas cada una y enlace personal.
.reg_csv <- function(prefijo, n) {
  paste(c("Código,Apellidos y nombres,Correo",
          sprintf("C%s%03d,\"P, %s%02d\",%s%02d@uni.edu.pe", toupper(prefijo), seq_len(n), prefijo, seq_len(n), prefijo, seq_len(n))),
        collapse = "\n")
}
.reg_session <- function(n = 40L) {
  sid <- .cmail_fx_session(logos = FALSE)
  rev <- 0L
  for (c in list(list(id = "profesores", name = "Profesores", pre = "prof"), list(id = "administrativos", name = "Administrativos", pre = "adm"))) {
    out <- collection_mail_campaign_create(sid, rev, name = c$name, actor = c$name, platform = "mailchimp")
    rev <- out$state_revision
    collection_mail_recipients_import(sid, file_name = "contactos.csv", campaign_id = c$id,
                                      content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(.reg_csv(c$pre, n)))))
    collection_mail_enlace_put(sid, c$id, "https://es.surveymonkey.com/r/ABC")
  }
  sid
}
.reg_store <- function(sid, id) .cmail_recipients_load(session_get(sid), id)

# Mailchimp falso mínimo para el borrador y la carga de la audiencia.
.reg_server <- function(segments = list()) {
  env <- new.env()
  env$calls <- list()
  env$segments <- segments
  env$http <- function(method, url, key, body = NULL) {
    env$calls[[length(env$calls) + 1L]] <- list(method = method, url = url, body = body)
    path <- sub("^https://us21\\.api\\.mailchimp\\.com/3\\.0", "", sub("\\?.*$", "", url))
    if (method == "GET" && grepl("/segments$", path)) return(.reg_ok(list(segments = env$segments)))
    if (method == "POST" && grepl("/segments$", path)) {
      id <- 900L + length(env$segments)
      env$segments[[length(env$segments) + 1L]] <- list(id = id, name = body$name)
      return(.reg_ok(list(id = id)))
    }
    if (method == "POST" && grepl("/segments/[0-9]+$", path)) {
      return(.reg_ok(list(total_added = length(body$members_to_add), total_removed = length(body$members_to_remove), errors = list())))
    }
    if (method == "GET" && grepl("/merge-fields$", path)) return(.reg_ok(list(merge_fields = list(list(tag = "FNAME", name = "First Name")))))
    if (method == "POST" && grepl("/merge-fields$", path)) return(.reg_ok(list(tag = body$tag)))
    if (method == "POST" && grepl("^/lists/[^/]+$", path)) {
      return(.reg_ok(list(new_members = lapply(body$members, function(m) list(email_address = m$email_address)),
                          updated_members = list(), errors = list(), total_created = length(body$members),
                          total_updated = 0L, error_count = 0L)))
    }
    if (method == "POST" && path == "/file-manager/files") return(.reg_ok(list(full_size_url = "https://mcusercontent.com/x.png")))
    if (method == "POST" && path == "/campaigns") return(.reg_ok(list(id = "c0ffee", web_id = 1L)))
    if (method == "PUT" && grepl("^/campaigns/[^/]+/content$", path)) return(.reg_ok(list()))
    if (method == "GET" && grepl("^/campaigns/[^/]+$", path)) return(.reg_ok(list(recipients = list(recipient_count = 1L))))
    stop("llamada inesperada: ", method, " ", url)
  }
  env$of <- function(method, pattern) Filter(function(x) identical(x$method, method) && grepl(pattern, x$url), env$calls)
  env
}

# ---- funciones puras -------------------------------------------------------------------

test_that("las entradas se separan por coma, punto y coma o línea, sin vacíos ni repetidas", {
  expect_identical(.mreg_entradas(" a@b.pe, C001;;c002\nC001 , "), c("a@b.pe", "C001", "c002"))
  expect_identical(.mreg_entradas(NULL), character(0))
})

test_that("el sorteo del control es reproducible, respeta el porcentaje y no depende del orden", {
  k <- sprintf("p%03d@x.pe", 1:200)
  a <- .mreg_sortear_control(k, 20L, 20261110L, "pregrado")
  expect_length(a, .mreg_tamano_control(200L, 20L))
  expect_length(a, 40L)
  expect_setequal(a, .mreg_sortear_control(rev(k), 20L, 20261110L, "pregrado"))
  expect_false(setequal(a, .mreg_sortear_control(k, 20L, 1L, "pregrado")))
  # Otro público con la misma semilla sortea distinto.
  expect_false(setequal(a, .mreg_sortear_control(k, 20L, 20261110L, "posgrado")))
})

# ---- siempre reciben -----------------------------------------------------------------

test_that("siempre reciben busca por correo o por código y avisa lo que no encuentra", {
  sid <- .reg_session(); on.exit(session_delete(sid), add = TRUE)
  out <- collection_mail_reglas_put(sid, "profesores", siempre_activo = TRUE,
                                    siempre = "prof03@uni.edu.pe, cprof007, nadie@uni.edu.pe, ZZZ")
  expect_true(out$siempre$activo)
  expect_identical(out$siempre$personas, 2L)
  expect_setequal(out$siempre$no_encontradas, c("nadie@uni.edu.pe", "ZZZ"))
  expect_setequal(.reg_store(sid, "profesores")$siempre_reciben, c("prof03@uni.edu.pe", "prof07@uni.edu.pe"))
  # Apagar no borra lo escrito, sólo deja de aplicarlo.
  off <- collection_mail_reglas_put(sid, "profesores", siempre_activo = FALSE)
  expect_identical(off$siempre$personas, 0L)
  expect_length(off$siempre$entradas, 4L)
  expect_null(.reg_store(sid, "profesores")$siempre_reciben)
})

test_that("un código que calza con dos personas no se aplica: queda como ambiguo", {
  sid <- .reg_session(5L); on.exit(session_delete(sid), add = TRUE)
  st <- .reg_store(sid, "profesores")
  st$rows[["Código"]][1:2] <- "REPETIDO"
  .cmail_recipients_save(session_get(sid), "profesores", st)
  out <- collection_mail_reglas_put(sid, "profesores", siempre_activo = TRUE, siempre = "repetido")
  expect_identical(as.character(out$siempre$ambiguas), "repetido")
  expect_identical(out$siempre$personas, 0L)
})

test_that("quien siempre recibe se marca como que respondió pero no recibe la etiqueta ni se archiva", {
  sid <- .reg_session(5L); on.exit(session_delete(sid), add = TRUE)
  collection_mail_reglas_put(sid, "profesores", siempre_activo = TRUE, siempre = "prof01@uni.edu.pe")
  local_mocked_bindings(.connections_token_require = .reg_tokens)
  input <- .mc_sync_prepare(sid, "profesores", "123456", "lst1", archive = TRUE)
  expect_identical(input$siempre, "prof01@uni.edu.pe")
  tk <- .reg_store(sid, "profesores")$tokens
  etiquetados <- NULL
  local_mocked_bindings(
    .mc_respuestas_sm = function(input, report) data.frame(token = unname(tk[c("prof01@uni.edu.pe", "prof02@uni.edu.pe")]),
                                                            estado = "completed", fecha = "2026-12-01T10:00:00", stringsAsFactors = FALSE),
    .mc_tag_and_archive = function(input, emails, linked, report, activos = NULL) {
      etiquetados <<- emails
      list(tagged = length(emails))
    },
    .mc_tag_id = function(key, list_id, name) 55L,
    # Si ya tenía la etiqueta de una sincronización anterior, se le quita.
    .mreg_untag_emails = function(key, list_id, tag_id, emails) { desmarcados <<- list(tag_id = tag_id, emails = emails); length(emails) }
  )
  desmarcados <- NULL
  out <- .mc_sync_run(input)
  expect_identical(etiquetados, "prof02@uni.edu.pe")
  expect_identical(desmarcados, list(tag_id = 55L, emails = "prof01@uni.edu.pe"))
  expect_identical(out$siempre_desmarcados, 1L)
  expect_identical(out$siempre_reciben, 1L)
  expect_identical(out$respondents, 2L)
  expect_setequal(out$respondent_tokens, unname(tk[c("prof01@uni.edu.pe", "prof02@uni.edu.pe")]))
})

# ---- grupo de control --------------------------------------------------------------

test_that("el grupo de control se sortea con semilla, sin las personas que siempre reciben", {
  sid <- .reg_session(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.reg_code(collection_mail_reglas_sortear(sid, "profesores", semilla = 1L)), "E_COLLECTION_MAIL_REGLAS_INACTIVO")
  expect_identical(.reg_code(collection_mail_reglas_put(sid, "profesores", porcentaje = 7L)), "E_COLLECTION_MAIL_REGLAS_INPUT")
  collection_mail_reglas_put(sid, "profesores", siempre_activo = TRUE, siempre = "prof01@uni.edu.pe")
  collection_mail_reglas_put(sid, "profesores", control_activo = TRUE, porcentaje = 25L)
  out <- collection_mail_reglas_sortear(sid, "profesores", semilla = 20261110L)
  expect_identical(out$control$semilla, 20261110L)
  expect_identical(out$control$en_sorteo, 39L)
  expect_identical(out$control$personas, .mreg_tamano_control(39L, 25L))
  expect_identical(out$reciben_invitacion, 40L - out$control$personas)
  control <- .reg_store(sid, "profesores")$grupo_control
  expect_false("prof01@uni.edu.pe" %in% control)
  # Otra sesión con la misma semilla da el mismo grupo.
  sid2 <- .reg_session(); on.exit(session_delete(sid2), add = TRUE)
  collection_mail_reglas_put(sid2, "profesores", siempre_activo = TRUE, siempre = "prof01@uni.edu.pe")
  collection_mail_reglas_put(sid2, "profesores", control_activo = TRUE, porcentaje = 25L)
  collection_mail_reglas_sortear(sid2, "profesores", semilla = 20261110L)
  expect_setequal(.reg_store(sid2, "profesores")$grupo_control, control)
  # Sorteado, no se re-sortea ni cambia el porcentaje sin pedirlo.
  expect_identical(.reg_code(collection_mail_reglas_sortear(sid, "profesores", semilla = 2L)), "E_COLLECTION_MAIL_REGLAS_SORTEADO")
  expect_identical(.reg_code(collection_mail_reglas_put(sid, "profesores", porcentaje = 30L)), "E_COLLECTION_MAIL_REGLAS_SORTEADO")
  re <- collection_mail_reglas_sortear(sid, "profesores", semilla = 2L, rehacer = TRUE)
  expect_identical(re$control$semilla, 2L)
  # La prueba de horarios no sortea al grupo de control: no recibe envíos.
  expect_false(any(.mph_personas_campana(.reg_store(sid, "profesores"))$key %in% .reg_store(sid, "profesores")$grupo_control))
  # Apagar devuelve a todos al envío.
  off <- collection_mail_reglas_put(sid, "profesores", control_activo = FALSE)
  expect_identical(off$control$personas, 0L)
  expect_identical(off$reciben_invitacion, 40L)
  expect_null(.reg_store(sid, "profesores")$grupo_control)
})

test_that("la carga de la audiencia marca al grupo y le quita la etiqueta a quien salió", {
  sid <- .reg_session(10L); on.exit(session_delete(sid), add = TRUE)
  collection_mail_reglas_put(sid, "profesores", control_activo = TRUE, porcentaje = 20L)
  collection_mail_reglas_sortear(sid, "profesores", semilla = 5L)
  primero <- .reg_store(sid, "profesores")$grupo_control
  collection_mail_reglas_sortear(sid, "profesores", semilla = 6L, rehacer = TRUE)
  segundo <- .reg_store(sid, "profesores")$grupo_control
  campaign <- .mreg_campana(session_get(sid), "profesores")
  ins <- .mreg_insumo_audiencia(sid, session_get(sid), campaign)
  expect_identical(ins$etiqueta, "Grupo de control / Profesores")
  expect_setequal(ins$poner, segundo)
  expect_setequal(ins$quitar, setdiff(primero, segundo))
  srv <- .reg_server()
  local_mocked_bindings(.mc_http = srv$http, .mc_sleep = function(...) NULL)
  r <- .mreg_etiquetar_run(.reg_key, "lst1", ins)
  expect_identical(r$etiquetados, length(segundo))
  expect_identical(r$quitados, length(setdiff(primero, segundo)))
  quita <- Filter(function(x) length(x$body$members_to_remove), srv$of("POST", "/segments/[0-9]+$"))
  expect_setequal(unlist(quita[[1]]$body$members_to_remove), setdiff(primero, segundo))
})

test_that("el borrador excluye al grupo de control y falla si el grupo no está marcado en Mailchimp", {
  sid <- .cmail_fx_session(); on.exit(session_delete(sid), add = TRUE)
  .cmail_fx_import(sid)
  invisible(utils::capture.output(.cmail_fx_completar(sid)))
  id <- collection_mail_template_get(sid)$campaign_id
  campaign <- .mreg_campana(session_get(sid), id)
  etiqueta <- .mreg_etiqueta_control(session_get(sid), campaign)
  publico <- .mc_audience_tag(session_get(sid), campaign)
  collection_mail_reglas_put(sid, id, control_activo = TRUE, porcentaje = 50L)
  local_mocked_bindings(.connections_token_require = .reg_tokens, .mc_sleep = function(...) NULL)
  srv <- .reg_server(list(list(id = 41L, name = publico)))
  local_mocked_bindings(.mc_http = srv$http)
  borrador <- function() collection_mail_mailchimp_campaign_draft(sid, list_id = "lst1", from_name = "PULSO", reply_to = "p@ejemplo.org")
  expect_identical(.reg_code(borrador()), "E_COLLECTION_MAIL_REGLAS_SIN_SORTEO")
  s <- collection_mail_reglas_sortear(sid, id, semilla = 3L)
  expect_identical(.reg_code(borrador()), "E_COLLECTION_MAIL_REGLAS_SIN_ETIQUETA")
  .mreg_marcar_etiquetado(sid, id, s$control$sorteado_en)
  # Marcado en la app pero sin la etiqueta en la audiencia: tampoco.
  expect_identical(.reg_code(borrador()), "E_COLLECTION_MAIL_REGLAS_SIN_ETIQUETA")
  srv2 <- .reg_server(list(list(id = 41L, name = publico), list(id = 77L, name = etiqueta)))
  local_mocked_bindings(.mc_http = srv2$http)
  borrador()
  conds <- srv2$of("POST", "/campaigns$")[[1]]$body$recipients$segment_opts$conditions
  expect_identical(vapply(conds, `[[`, "", "op"), c("static_is", "static_not"))
  expect_identical(conds[[2]]$value, 77L)
  # Si alguien del grupo pasa a "Siempre reciben", el grupo ya no calza y el borrador no sale.
  miembro <- .reg_store(sid, id)$grupo_control[[1]]
  collection_mail_reglas_put(sid, id, siempre_activo = TRUE, siempre = miembro)
  expect_identical(.reg_code(borrador()), "E_COLLECTION_MAIL_REGLAS_DESFASADO")
  # Una marca vieja (de un sorteo anterior) no vale.
  expect_false(.mreg_marcar_etiquetado(sid, id, "2020-01-01T00:00:00Z"))
})

test_that("audiencia.csv deja fuera al grupo de control", {
  sid <- .reg_session(10L); on.exit(session_delete(sid), add = TRUE)
  collection_mail_reglas_put(sid, "profesores", control_activo = TRUE, porcentaje = 30L)
  collection_mail_reglas_sortear(sid, "profesores", semilla = 9L)
  session <- session_get(sid)
  campaign <- .mreg_campana(session, "profesores")
  store <- .reg_store(sid, "profesores")
  resolved <- list(rows = 1:10, email = sprintf("prof%02d@uni.edu.pe", 1:10), counts = list(valid = 10L))
  out <- .mreg_resolved_sin_control(sid, campaign, store, resolved)
  expect_identical(out$counts$control, 3L)
  expect_identical(out$counts$valid, 7L)
  expect_false(any(out$email[out$rows] %in% store$grupo_control))
})

# ---- Monitoreo -------------------------------------------------------------------------

test_that("Monitoreo lee el grupo de control como segmento propio sin sacarlo del universo", {
  sid <- .reg_session(10L); on.exit(session_delete(sid), add = TRUE)
  collection_mail_reglas_put(sid, "profesores", control_activo = TRUE, porcentaje = 20L)
  collection_mail_reglas_sortear(sid, "profesores", semilla = 4L)
  tokens <- collection_mail_reglas_tokens_control(session_get(sid))
  expect_length(tokens, 2L)
  todos <- unname(.reg_store(sid, "profesores")$tokens)
  # Universo: 10 profesores; respondieron 1 del control y 4 del resto.
  resto <- setdiff(todos, tokens)
  responde <- c(tokens[1], resto[1:4])
  rollup <- lapply(todos, function(t) list(case_key = paste0("codigo:", toupper(t)), actor = "Profesores", channel = "Correo",
                                           counts_in_advance = t %in% responde, date = "2026-12-02"))
  m <- monitoreo_mailchimp_modelo(list(), rollup, control_tokens = tokens)
  p <- m$publicos[[1]]
  # El denominador del avance sigue siendo el universo entero.
  expect_identical(p$universo, 10L)
  expect_identical(p$efectivas, 5L)
  expect_identical(p$control$universo, 2L)
  expect_identical(p$control$efectivas, 1L)
  expect_equal(p$control$tasa, 0.5)
  expect_identical(p$control$resto_universo, 8L)
  expect_equal(p$control$resto_tasa, 0.5)
  # Sin grupo, no hay segmento.
  expect_null(monitoreo_mailchimp_modelo(list(), rollup)$publicos[[1]]$control)
})

test_that("las reglas sólo se aplican a campañas de Mailchimp del estudio", {
  sid <- .reg_session(3L); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.reg_code(collection_mail_reglas_estado(sid, "no-existe")), "E_COLLECTION_MAIL_REGLAS_CAMPANA")
  e <- collection_mail_reglas_estado(sid, "administrativos")
  expect_false(e$control$activo)
  expect_identical(e$reciben_invitacion, 3L)
})
