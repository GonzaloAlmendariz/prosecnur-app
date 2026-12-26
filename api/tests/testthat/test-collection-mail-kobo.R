# Correos con encuesta en Kobo (ADR 0150): enlace personal que llena el campo
# oculto `t`, revisión del formulario, lectura de envíos y etiqueta en
# Mailchimp. Sin red: Kobo, Mailchimp y los tokens se reemplazan.

.mk_raiz <- "aBBfSspncXMdGR9qZL8yPb"

.mk_info <- function(campos = data.frame(nombre = c("t", "comentario"), tipo = c("hidden", "text"),
                                         en_grupo = c(FALSE, FALSE), stringsAsFactors = FALSE),
                     anonimo = TRUE, activo = TRUE, raiz = .mk_raiz) {
  list(uid = .mk_raiz, nombre = "Encuesta de egresados", raiz = raiz,
       url = "https://ee-eu.kobotoolbox.org/single/nZQiYEX8", activo = activo, campos = campos,
       anonimo = anonimo, envios = 0L)
}

.mk_csv <- function() {
  paste(
    "Apellidos y nombres,Correo",
    "\"QUISPE MAMANI, ANA\",ana@ejemplo.org",
    "\"ROJAS VEGA, CARLOS\",carlos@ejemplo.org",
    "\"TORRES, LUZ\",luz@ejemplo.org",
    sep = "\n"
  )
}

KEY_MK <- paste0(strrep("a", 32), "-us21")
.mk_tokens <- function(provider, sid = NULL, ...) if (identical(provider, "mailchimp")) KEY_MK else "kobo-token"

# Sesión con contactos y enlaces de Kobo generados contra `.mk_info()`.
.mk_session_kobo <- function(env = parent.frame()) {
  sid <- .cmail_fx_session(logos = FALSE)
  .cmail_fx_import(sid, csv = .mk_csv())
  local_mocked_bindings(
    .connections_token_require = .mk_tokens,
    .connections_profile_base_url = function(...) "https://eu.kobotoolbox.org",
    .cmail_kobo_formulario = function(uid, token, base_url) .mk_info(),
    .env = env
  )
  e <- collection_mail_enlace_put(sid, formulario = .mk_raiz, perfil = "pulsoeu")
  list(sid = sid, put = e)
}

.mk_tokens_de <- function(sid) {
  store <- .cmail_recipients_load(session_get(sid), .cmail_campaign_template_for_session(session_get(sid), NULL)$campaign_id)
  store$tokens
}

# ---- enlace ------------------------------------------------------------------

test_that("el enlace de Kobo llena el campo oculto con el token, codificado", {
  k <- .mk_session_kobo(); sid <- k$sid; on.exit(session_delete(sid), add = TRUE)
  expect_identical(k$put$plataforma, "kobo")
  expect_identical(k$put$formulario, .mk_raiz)
  expect_null(k$put$aviso)
  # Sin enlace pegado, vale el de "en línea, una vez por persona" del formulario.
  expect_identical(k$put$url, "https://ee-eu.kobotoolbox.org/single/nZQiYEX8")
  tok <- .mk_tokens_de(sid)
  store <- .cmail_recipients_load(session_get(sid), .cmail_campaign_template_for_session(session_get(sid), NULL)$campaign_id)
  i <- match("ana@ejemplo.org", tolower(store$rows[[store$mapping$email_column]]))
  expect_identical(store$rows$enlace_encuesta[[i]],
                   paste0("https://ee-eu.kobotoolbox.org/single/nZQiYEX8?d%5B%2F", .mk_raiz, "%2Ft%5D=", tok[["ana@ejemplo.org"]]))
  expect_identical(store$enlace$plataforma, "kobo")
  expect_identical(store$enlace$kobo$raiz, .mk_raiz)
  expect_identical(store$enlace$kobo$perfil, "pulsoeu")
  # El cruce de quién respondió reconoce el token dentro del enlace de Kobo.
  expect_identical(.mc_token_of(store$rows$enlace_encuesta[[i]], "t"), tok[["ana@ejemplo.org"]])
})

test_that("reimportar la lista conserva los enlaces de Kobo y su raíz", {
  k <- .mk_session_kobo(); sid <- k$sid; on.exit(session_delete(sid), add = TRUE)
  antes <- .mk_tokens_de(sid)
  .cmail_fx_import(sid, csv = paste(.mk_csv(), "\"PAREDES, MARIA\",maria@ejemplo.org", sep = "\n"))
  store <- .cmail_recipients_load(session_get(sid), .cmail_campaign_template_for_session(session_get(sid), NULL)$campaign_id)
  expect_identical(store$tokens[names(antes)], antes)
  expect_true(all(grepl(paste0("d%5B%2F", .mk_raiz, "%2Ft%5D="), store$rows$enlace_encuesta)))
})

test_that("un formulario que no sirve genera los enlaces y avisa la causa", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  .cmail_fx_import(sid, csv = .mk_csv())
  local_mocked_bindings(
    .connections_token_require = .mk_tokens,
    .connections_profile_base_url = function(...) "https://eu.kobotoolbox.org",
    .cmail_kobo_formulario = function(...) .mk_info(anonimo = FALSE)
  )
  e <- collection_mail_enlace_put(sid, formulario = .mk_raiz)
  expect_identical(e$total, 3L)
  expect_match(e$aviso, "pide usuario y contraseña")
})

test_that("la plataforma se deduce del enlace y un enlace de Enketo sin formulario conectado lo dice", {
  expect_identical(.cmail_enlace_plataforma_check(NULL, "https://es.surveymonkey.com/r/ABC"), "surveymonkey")
  expect_identical(.cmail_enlace_plataforma_check(NULL, "https://ee-eu.kobotoolbox.org/single/nZQiYEX8"), "kobo")
  expect_identical(.cmail_enlace_plataforma_check(NULL, NULL, formulario = .mk_raiz), "kobo")
  expect_identical(.cmail_enlace_plataforma_check("Kobo"), "kobo")
  expect_error(.cmail_enlace_plataforma_check("qualtrics"), class = "api_error")
  # Un store sin plataforma (enlaces de antes de Kobo) es de SurveyMonkey.
  expect_identical(.cmail_enlace_plataforma_of(list(enlace = list(url = "https://x.org", variable = "t"))), "surveymonkey")
  expect_null(.cmail_enlace_kobo_of(NULL))

  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  .cmail_fx_import(sid, csv = .mk_csv())
  local_mocked_bindings(.cmail_kobo_formularios = function(sid) list())
  err <- tryCatch(collection_mail_enlace_put(sid, url = "https://ee-eu.kobotoolbox.org/single/nZQiYEX8"),
                  api_error = function(e) e)
  expect_identical(err$code, "E_COLLECTION_MAIL_ENLACE_KOBO")
})

test_that("el enlace de Enketo se resuelve al formulario por su código", {
  local_mocked_bindings(.cmail_kobo_formularios = function(sid) list(
    list(perfil = "acnur", base_url = "https://kobo.unhcr.org", formularios = list(
      list(uid = "aOtroFormulario0000000", url = "https://enketo.unhcr.org/single/XyZ"))),
    list(perfil = "pulsoeu", base_url = "https://eu.kobotoolbox.org", formularios = list(
      list(uid = .mk_raiz, url = "https://ee-eu.kobotoolbox.org/single/nZQiYEX8")))
  ))
  hit <- .cmail_kobo_resolver("sid", "https://ee-eu.kobotoolbox.org/x/nZQiYEX8/")
  expect_identical(hit, list(formulario = .mk_raiz, perfil = "pulsoeu", base_url = "https://eu.kobotoolbox.org"))
  expect_null(.cmail_kobo_resolver("sid", "https://ee-eu.kobotoolbox.org/x/NoExiste"))
})

test_that("pegar un enlace que ya trae el campo de Kobo se rechaza", {
  url <- paste0("https://ee-eu.kobotoolbox.org/single/nZQiYEX8?d[/", .mk_raiz, "/t]=abc")
  err <- tryCatch(.cmail_enlace_url_check(url, "t", "kobo"), api_error = function(e) e)
  expect_identical(err$code, "E_COLLECTION_MAIL_ENLACE_URL")
  expect_null(.cmail_enlace_url_check("https://ee-eu.kobotoolbox.org/single/nZQiYEX8", "t", "kobo")$aviso)
})

# ---- lecturas puras ------------------------------------------------------------

test_that("el token se lee del parámetro de Kobo con y sin codificar, y de nada más", {
  enc <- paste0("https://ee-eu.kobotoolbox.org/x/nZQiYEX8?d%5B%2F", .mk_raiz, "%2Ft%5D=Ab3dE5gH7j")
  raw <- paste0("https://ee-eu.kobotoolbox.org/x/nZQiYEX8?d[/", .mk_raiz, "/t]=Zx9yW8vU7t")
  expect_identical(.cmail_kobo_token_of(enc, "t"), "Ab3dE5gH7j")
  expect_identical(.cmail_kobo_token_of(tolower(enc), "t"), tolower("Ab3dE5gH7j"))
  expect_identical(.cmail_kobo_token_of(raw, "t"), "Zx9yW8vU7t")
  expect_true(is.na(.cmail_kobo_token_of(raw, "id")))
  expect_true(is.na(.cmail_kobo_token_of("https://ee-eu.kobotoolbox.org/x/nZQiYEX8", "t")))
  expect_identical(.cmail_kobo_param(.mk_raiz, "t"), paste0("d%5B%2F", .mk_raiz, "%2Ft%5D"))
})

test_that("la raíz sale del XForm y los campos dicen si están en un grupo", {
  xml <- paste0("<h:html><h:head><model><instance>\n  <", .mk_raiz, " id=\"prueba_enlace_t\">\n  <t/>",
                "<comentario/></", .mk_raiz, "></instance></model></h:head></h:html>")
  expect_identical(.cmail_kobo_xml_raiz(xml), .mk_raiz)
  expect_identical(.cmail_kobo_xml_raiz("<html>sin instancia</html>"), "")
  campos <- .cmail_kobo_campos(list(survey = list(
    list(type = "start", name = "start"),
    list(type = "hidden", name = "t"),
    list(type = "begin_group", name = "g"),
    list(type = "text", name = "dentro"),
    list(type = "end_group"),
    list(type = "text", `$autoname` = "fuera")
  )))
  expect_identical(campos$nombre, c("start", "t", "dentro", "fuera"))
  expect_identical(campos$en_grupo, c(FALSE, FALSE, TRUE, FALSE))
})

test_that("envíos sin iniciar sesión se reconocen por el permiso de AnonymousUser", {
  base <- "https://eu.kobotoolbox.org/api/v2"
  anon <- list(user = paste0(base, "/users/AnonymousUser/"), permission = paste0(base, "/permissions/add_submissions/"))
  ver <- list(user = paste0(base, "/users/AnonymousUser/"), permission = paste0(base, "/permissions/view_asset/"))
  dueno <- list(user = paste0(base, "/users/pulso/"), permission = paste0(base, "/permissions/add_submissions/"))
  expect_true(.cmail_kobo_anonimo(list(dueno, anon)))
  expect_false(.cmail_kobo_anonimo(list(dueno, ver)))
  expect_false(.cmail_kobo_anonimo(NULL))
})

test_that("el veredicto del formulario dice el primer problema con su arreglo", {
  campos <- function(tipo = "hidden", en_grupo = FALSE, nombre = "t") {
    data.frame(nombre = nombre, tipo = tipo, en_grupo = en_grupo, stringsAsFactors = FALSE)
  }
  expect_true(.cmail_kobo_veredicto("t", .mk_info())$ok)
  expect_match(.cmail_kobo_veredicto("t", .mk_info(activo = FALSE))$mensaje, "no está publicado")
  expect_match(.cmail_kobo_veredicto("t", .mk_info(campos = campos(nombre = "id")))$mensaje, "no tiene el campo \"t\"")
  expect_match(.cmail_kobo_veredicto("t", .mk_info(campos = campos(tipo = "integer")))$mensaje, "tipo \"integer\"")
  expect_match(.cmail_kobo_veredicto("t", .mk_info(campos = campos(en_grupo = TRUE)))$mensaje, "dentro de un grupo")
  expect_match(.cmail_kobo_veredicto("t", .mk_info(), raiz_campana = "aOtro")$mensaje, "otro formulario")
  expect_match(.cmail_kobo_veredicto("t", .mk_info(anonimo = FALSE))$mensaje, "usuario y contraseña")
  expect_true(.cmail_kobo_veredicto("t", .mk_info(campos = campos(tipo = "text")), raiz_campana = .mk_raiz)$ok)
})

test_that("la hora del envío lleva zona: la de `end` o UTC para `_submission_time`", {
  expect_identical(.cmail_kobo_fecha(list(`_submission_time` = "2026-11-18T15:30:25")), "2026-11-18T15:30:25Z")
  expect_identical(.cmail_kobo_fecha(list(end = "2026-11-18T10:30:25.123-05:00", `_submission_time` = "2026-11-18T15:31:00")),
                   "2026-11-18T10:30:25-05:00")
  expect_equal(as.numeric(.mc_parse_time(.cmail_kobo_fecha(list(end = "2026-11-18T10:30:25.123-05:00")))),
               as.numeric(.mc_parse_time("2026-11-18T15:30:25Z")))
  expect_identical(.cmail_kobo_fecha(list()), "")
})

# ---- quién respondió -------------------------------------------------------------

test_that("quién respondió en Kobo: cruza el campo t, etiqueta en Mailchimp y no inventa parciales", {
  k <- .mk_session_kobo(); sid <- k$sid; on.exit(session_delete(sid), add = TRUE)
  tok <- .mk_tokens_de(sid)
  envio <- function(t, hora) list(`_id` = 1L, t = t, comentario = "x", `_submission_time` = hora)
  filas <- list(
    envio(tok[["ana@ejemplo.org"]], "2026-11-18T15:30:25"),
    envio(tok[["ana@ejemplo.org"]], "2026-11-18T16:00:00"),   # Ana envió dos veces
    envio(tok[["carlos@ejemplo.org"]], "2026-11-18T15:31:00"),
    envio("OtroToken9", "2026-11-18T15:32:00"),                 # de otra campaña o una prueba
    list(`_id` = 9L, comentario = "vista previa", `_submission_time` = "2026-11-18T15:33:00")
  )
  calls <- list()
  local_mocked_bindings(
    .connections_token_require = .mk_tokens,
    .connections_profile_base_url = function(...) "https://eu.kobotoolbox.org",
    .cmail_kobo_formulario = function(uid, token, base_url) { expect_identical(uid, .mk_raiz); .mk_info() },
    # La forma real del cliente (medida el 2026-11-18): los envíos van en `results`.
    kobo_api_fetch_all_asset_data = function(asset_uid, token, base_url, ...) list(ok = TRUE, count = length(filas), total = length(filas), results = filas),
    sm_api_fetch_all_responses_bulk = function(...) stop("no debe leer SurveyMonkey"),
    .mc_http = function(method, url, key, body = NULL) {
      if (.mc_fx_es_activos(url)) return(.mc_fx_activos(c("ana@ejemplo.org", "carlos@ejemplo.org", "luz@ejemplo.org")))
      calls[[length(calls) + 1L]] <<- list(method = method, url = url, body = body)
      if (grepl("/segments\\?", url)) return(list(status = 200L, body = list(segments = list(list(id = 77L, name = "Respondió / Recordatorio")))))
      if (grepl("/segments/77$", url)) return(list(status = 200L, body = list(total_added = length(body$members_to_add), errors = list())))
      stop("llamada inesperada: ", url)
    }
  )
  # Sin survey_id: vale el formulario con que se generaron los enlaces.
  out <- collection_mail_mailchimp_sync(sid, list_id = "abc123")
  expect_identical(out$plataforma, "kobo")
  expect_false(out$registra_parciales)
  expect_equal(out$responses, 5L)
  expect_equal(out$completed, 5L)
  expect_equal(out$partial, 0L)
  expect_equal(out$without_token, 1L)
  expect_equal(out$from_other_campaign, 1L)
  expect_equal(out$repetidas, 1L)
  expect_equal(out$respondents, 2L)
  expect_equal(out$pending, 1L)
  expect_equal(out$tagged, 2L)
  post <- Filter(function(x) identical(x$method, "POST"), calls)
  expect_setequal(unlist(post[[1]]$body$members_to_add), c("ana@ejemplo.org", "carlos@ejemplo.org"))
  expect_false(any(grepl("@", unlist(out))))
  # La hora guardada es la del primer envío de Ana, en UTC.
  store <- .cmail_recipients_load(session_get(sid), .cmail_campaign_template_for_session(session_get(sid), NULL)$campaign_id)
  expect_equal(as.numeric(.mc_parse_time(store$completo_en[["ana@ejemplo.org"]])),
               as.numeric(.mc_parse_time("2026-11-18T15:30:25Z")))
})

test_that("con un formulario que no sirve, quién respondió se detiene y dice por qué", {
  k <- .mk_session_kobo(); sid <- k$sid; on.exit(session_delete(sid), add = TRUE)
  local_mocked_bindings(
    .connections_token_require = .mk_tokens,
    .connections_profile_base_url = function(...) "https://eu.kobotoolbox.org",
    .cmail_kobo_formulario = function(...) .mk_info(raiz = "aOtroFormulario"),
    kobo_api_fetch_all_asset_data = function(...) stop("no debe leer envíos")
  )
  err <- tryCatch(collection_mail_mailchimp_sync(sid, list_id = "abc123", dry_run = TRUE), api_error = function(e) e)
  expect_identical(err$code, "E_COLLECTION_MAIL_SYNC_VARIABLE")
  expect_match(conditionMessage(err), "otro formulario")
  # El chequeo previo da el mismo veredicto sin lanzar error.
  chk <- collection_mail_mailchimp_check(sid)
  expect_identical(chk$plataforma, "kobo")
  expect_false(chk$coincide)
})

test_that("un error de red de Kobo sale tipado y los errores ya tipados pasan tal cual", {
  k <- .mk_session_kobo(); sid <- k$sid; on.exit(session_delete(sid), add = TRUE)
  local_mocked_bindings(
    .connections_token_require = .mk_tokens,
    .connections_profile_base_url = function(...) "https://eu.kobotoolbox.org",
    .cmail_kobo_formulario = function(...) .mk_info(),
    kobo_api_fetch_all_asset_data = function(...) stop("timeout")
  )
  err <- tryCatch(collection_mail_mailchimp_sync(sid, list_id = "abc123", dry_run = TRUE), api_error = function(e) e)
  expect_identical(err$code, "E_MAILCHIMP_SYNC_KOBO")
  local_mocked_bindings(.cmail_kobo_formulario = function(...) stop_api(401, "E_KOBO_TOKEN_REJECTED", "Token rechazado"))
  err <- tryCatch(collection_mail_mailchimp_sync(sid, list_id = "abc123", dry_run = TRUE), api_error = function(e) e)
  expect_identical(err$code, "E_KOBO_TOKEN_REJECTED")
})

# ---- seguimiento y monitoreo -------------------------------------------------------

test_that("Seguimiento toma el formulario de Kobo de la campaña y no un id viejo de SurveyMonkey", {
  kobo_store <- list(enlace = list(plataforma = "kobo", kobo = list(formulario = .mk_raiz)),
                     lectura = list(survey_id = "528810615"))
  sm_store <- list(enlace = list(url = "https://es.surveymonkey.com/r/ABC"), lectura = list(survey_id = "528810615"))
  expect_identical(.mseg_encuesta_de(list(encuestas = list(c1 = "528810615")), "c1", kobo_store), .mk_raiz)
  expect_identical(.mseg_encuesta_de(list(encuestas = list()), "c1", kobo_store), .mk_raiz)
  expect_identical(.mseg_encuesta_de(list(encuestas = list(c1 = "aOtroFormulario0000000")), "c1", kobo_store),
                   "aOtroFormulario0000000")
  expect_identical(.mseg_encuesta_de(list(encuestas = list()), "c1", sm_store), "528810615")
  expect_identical(.mseg_encuesta_de(list(encuestas = list(c1 = "999000111")), "c1", sm_store), "999000111")
  expect_identical(.mseg_encuesta_de(list(encuestas = list()), "c1", NULL), "")
})

test_that("Monitoreo reconoce el clic y el token en un enlace de Kobo", {
  enc <- paste0("https://ee-eu.kobotoolbox.org/single/nZQiYEX8?d%5B%2F", .mk_raiz, "%2Ft%5D=Ab3dE5gH7j")
  raw <- paste0("https://ee-eu.kobotoolbox.org/single/nZQiYEX8?d[/", .mk_raiz, "/t]=Zx9yW8vU7t")
  expect_identical(.mcm_token(enc), "Ab3dE5gH7j")
  expect_identical(.mcm_token(raw), "Zx9yW8vU7t")
  expect_identical(.mcm_token("https://es.surveymonkey.com/r/ABC?t=tokana01"), "tokana01")
  expect_identical(.mcm_token("https://pucp.edu.pe/aviso"), "")
  expect_true(.mcm_clic_en_encuesta(enc))
  expect_true(.mcm_clic_en_encuesta("https://kobo.miservidor.org/x/abc?d%5b%2fa1%2ft%5d=Ab3dE5gH7j"))
  expect_false(.mcm_clic_en_encuesta("https://pucp.edu.pe/aviso"))
})

test_that("la vista recibe la plataforma y el formulario de la campaña, sin tokens", {
  k <- .mk_session_kobo(); sid <- k$sid; on.exit(session_delete(sid), add = TRUE)
  local_mocked_bindings(
    .connections_token_state = function(...) list(token = "", status = list(masked_token = "")),
    .cmail_kobo_formularios = function(sid) stop("las opciones no deben listar Kobo")
  )
  cid <- .cmail_campaign_template_for_session(session_get(sid), NULL)$campaign_id
  o <- collection_mail_mailchimp_options(sid, campaign_id = cid)
  expect_identical(o$campana[c("enlace_plataforma", "enlace_formulario", "enlace_formulario_nombre")],
                   list(enlace_plataforma = "kobo", enlace_formulario = .mk_raiz, enlace_formulario_nombre = "Encuesta de egresados"))
  expect_null(collection_mail_mailchimp_options(sid)$campana)
  store <- .cmail_recipients_load(session_get(sid), cid)
  pub <- .cmail_enlace_publico(store)
  expect_identical(pub$enlace_plataforma, "kobo")
  expect_identical(.cmail_enlace_publico(NULL),
                   list(enlace_plataforma = "surveymonkey", enlace_formulario = NA_character_, enlace_formulario_nombre = NA_character_))
})

test_that("con el formulario y sin perfil, se usa la conexión que lo lista", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  .cmail_fx_import(sid, csv = .mk_csv())
  pedido <- NULL
  local_mocked_bindings(
    .cmail_kobo_formularios = function(sid) list(
      list(perfil = "acnur", base_url = "https://kobo.unhcr.org", formularios = list()),
      list(perfil = "pulsoeu", base_url = "https://eu.kobotoolbox.org", formularios = list(list(uid = .mk_raiz, url = "u")))),
    .connections_profile_base_url = function(provider, profile_id = NULL, base_url = NULL) base_url %||% "https://kobo.unhcr.org",
    .connections_token_require = function(provider, sid = NULL, profile_id = NULL, base_url = NULL) {
      pedido <<- list(perfil = profile_id, base_url = base_url); "kobo-token"
    },
    .cmail_kobo_formulario = function(uid, token, base_url) .mk_info()
  )
  e <- collection_mail_enlace_put(sid, formulario = .mk_raiz)
  expect_identical(pedido, list(perfil = "pulsoeu", base_url = "https://eu.kobotoolbox.org"))
  expect_identical(e$plataforma, "kobo")
})

# ---- revisión en Contactos ---------------------------------------------------

test_that("revisar el formulario elegido dice si sirve, sin tocar la campaña", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  .cmail_fx_import(sid, csv = .mk_csv())
  info <- .mk_info()
  local_mocked_bindings(
    .connections_token_require = .mk_tokens,
    .connections_profile_base_url = function(...) "https://eu.kobotoolbox.org",
    .cmail_kobo_formulario = function(...) info
  )
  antes <- .mk_tokens_de(sid)
  r <- collection_mail_kobo_form_check(sid, formulario = .mk_raiz, perfil = "pulsoeu")
  expect_true(r$listo)
  expect_identical(r$nombre, "Encuesta de egresados")
  expect_match(r$mensaje, "se sabrá quién respondió")
  expect_identical(.mk_tokens_de(sid), antes)

  info <- .mk_info(anonimo = FALSE)
  r <- collection_mail_kobo_form_check(sid, formulario = .mk_raiz, perfil = "pulsoeu")
  expect_false(r$listo)
  expect_match(r$mensaje, "pide usuario y contraseña")

  # El campo se revisa con el nombre que declara la campaña, no siempre "t".
  info <- .mk_info()
  r <- collection_mail_kobo_form_check(sid, formulario = .mk_raiz, perfil = "pulsoeu", variable = "id")
  expect_false(r$listo)
  expect_match(r$mensaje, "no tiene el campo \"id\"")
})

test_that("revisar sin formulario o con un id que no es de Kobo responde 422", {
  sid <- .cmail_fx_session(logos = FALSE); on.exit(session_delete(sid), add = TRUE)
  err <- tryCatch(collection_mail_kobo_form_check(sid, formulario = ""), api_error = function(e) e)
  expect_equal(err$status, 422)
  err <- tryCatch(collection_mail_kobo_form_check(sid, formulario = "123456"), api_error = function(e) e)
  expect_equal(err$status, 422)
  expect_match(conditionMessage(err), "uid")
})
