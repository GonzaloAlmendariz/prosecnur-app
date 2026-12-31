# Etiquetas de Mailchimp por estudio, público y ronda, carga exacta de la lista y correos en dos públicos
# (collection_mail_etiquetas.R), intento único al crear un borrador (collection_mail_mailchimp_intento.R) y lista de
# prueba con personas de la población. Mailchimp en memoria (helper-mailchimp-memoria.R), datos sintéticos, sin red.

.cmail_fx_usar_plantilla_de_lista()

.et_csv <- function(correos, nombres = sprintf("PERSONA, N%02d", seq_along(correos))) {
  paste(c("Código,Apellidos y nombres,Correo institucional,Carrera,Enlace",
          sprintf("C%03d,\"%s\",%s,Derecho,https://ejemplo.org/r/X?t=tok-%s", seq_along(correos), nombres, correos, sub("@.*", "", correos))),
        collapse = "\n")
}

.et_importar <- function(sid, cid, correos, ...) {
  collection_mail_recipients_import(sid, file_name = "contactos.csv", campaign_id = cid,
                                    content_base64 = jsonlite::base64_enc(charToRaw(enc2utf8(.et_csv(correos, ...)))))
}

.et_correos <- function(prefijo, n) sprintf("%s%02d@ejemplo.org", prefijo, seq_len(n))

# Un estudio con una campaña por público, todas en la misma audiencia "L1" de `mc`.
.et_estudio <- function(mc, publicos, estudio = "", env = parent.frame()) {
  local_mocked_bindings(.mc_http = mc$http, .mc_sleep = function(...) NULL,
                        .connections_token_require = function(provider, sid = NULL, ...) paste0(strrep("c", 32), "-us21"),
                        .env = env)
  sid <- .cmail_fx_session()
  if (nzchar(estudio)) session_set(sid, "estudio", list(nombre = estudio))
  ids <- list()
  for (p in names(publicos)) {
    rev <- collection_campaigns_get(sid)$state_revision
    r <- collection_mail_campaign_create(sid, rev, name = paste("Correo", p), actor = p, platform = "mailchimp")
    ids[[p]] <- r$campaign$campaign_id
    invisible(utils::capture.output(.cmail_fx_completar(sid, ids[[p]])))
    .et_importar(sid, ids[[p]], publicos[[p]])
  }
  cfg <- .mseg_get(sid); cfg$list_id <- "L1"; .mseg_put(sid, cfg)
  list(sid = sid, ids = ids)
}

.et_cargar <- function(sid, cid) {
  input <- .mc_audience_prepare(sid, cid, "L1")
  res <- .mc_audience_run(input)
  .metq_registrar_cargado(sid, cid, input$tag, input$emails, input$merge)
  .mruta_registrar_carga(sid, cid, res)
  res
}

.et_borrador <- function(sid, cid, send_id = NULL, ...) {
  collection_mail_mailchimp_campaign_draft(sid, cid, send_id, "L1", "PULSO", "pulso@ejemplo.org", registrar = TRUE, ...)
}

test_that("quien sale de la lista deja de recibir: la carga iguala la etiqueta a la lista", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = .et_correos("doc", 5)))
  on.exit(session_delete(e$sid), add = TRUE)
  .et_cargar(e$sid, e$ids$Docentes)
  b <- .et_borrador(e$sid, e$ids$Docentes)
  expect_length(mc$destinatarios(b$mailchimp_campaign_id), 5L)
  .et_importar(e$sid, e$ids$Docentes, c("doc02@ejemplo.org", "doc03@ejemplo.org", "doc09@ejemplo.org"))
  x <- collection_mail_audiencia_cambios(e$sid, e$ids$Docentes)
  expect_identical(c(x$entran$personas, x$salen$personas), c(1L, 3L))
  res <- .et_cargar(e$sid, e$ids$Docentes)
  expect_identical(res$retirados, 3L)
  expect_setequal(mc$destinatarios(b$mailchimp_campaign_id), c("doc02@ejemplo.org", "doc03@ejemplo.org", "doc09@ejemplo.org"))
})

test_that("dos estudios con el mismo público en una audiencia no se mezclan ni se excluyen entre sí", {
  mc <- .mcm_nuevo()
  a <- .et_estudio(mc, list(Docentes = .et_correos("a", 4)), estudio = "Estudio A")
  b <- .et_estudio(mc, list(Docentes = .et_correos("b", 3)), estudio = "Estudio B")
  on.exit({ session_delete(a$sid); session_delete(b$sid) }, add = TRUE)
  .et_cargar(a$sid, a$ids$Docentes); .et_cargar(b$sid, b$ids$Docentes)
  ba <- .et_borrador(a$sid, a$ids$Docentes); bb <- .et_borrador(b$sid, b$ids$Docentes)
  expect_setequal(mc$destinatarios(ba$mailchimp_campaign_id), .et_correos("a", 4))
  expect_setequal(mc$destinatarios(bb$mailchimp_campaign_id), .et_correos("b", 3))
  camp <- .mc_mailchimp_campaign(session_get(a$sid), a$ids$Docentes)
  expect_identical(.metq_publico(session_get(a$sid), camp), "Estudio A / Docentes")
  expect_identical(.metq_respondio(session_get(a$sid), camp), "Respondió / Estudio A / Docentes")
  # La etiqueta completa que manda la pantalla no se vuelve a completar.
  expect_identical(.metq_respondio(session_get(a$sid), camp, "Respondió / Estudio A / Docentes"), "Respondió / Estudio A / Docentes")
})

test_that("una etiqueta larga se recorta sin confundir dos campañas", {
  largo <- strrep("Evaluación ", 12)
  x <- .metq_recortar(paste0(largo, "Docentes")); y <- .metq_recortar(paste0(largo, "Egresados"))
  expect_lte(nchar(x), .METQ_MAX)
  expect_false(identical(x, y))
  expect_identical(.metq_recortar("Docentes"), "Docentes")
})

test_that("la invitación de una ronda nueva deja fuera a quienes ya respondieron", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = .et_correos("doc", 6)))
  on.exit(session_delete(e$sid), add = TRUE)
  local_mocked_bindings(
    .macr_relacion_de_correo = function(s, reg, campaign_id) list(publico = "Docentes", ronda = 2L, viene_de = NULL),
    .cmail_respondieron_en_otras_rondas = function(session, campaign_id, store = NULL) c("doc01@ejemplo.org", "doc02@ejemplo.org"))
  res <- .et_cargar(e$sid, e$ids$Docentes)
  expect_identical(res$tag, "Docentes / ronda 2")
  expect_identical(res$ya_respondieron, 2L)
  b <- .et_borrador(e$sid, e$ids$Docentes)
  expect_setequal(mc$destinatarios(b$mailchimp_campaign_id), .et_correos("doc", 6)[3:6])
})

test_that("un nombre corregido después de la carga la deja desactualizada y dice en cuántas personas", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = .et_correos("doc", 4)))
  on.exit(session_delete(e$sid), add = TRUE)
  cid <- e$ids$Docentes
  .et_cargar(e$sid, cid)
  desfasada <- function() {
    s <- session_get(e$sid)
    .metq_carga_desfasada(s, .mc_mailchimp_campaign(s, cid), .cmail_recipients_load(s, cid), .mruta_de(.mseg_get(e$sid), cid)$carga)
  }
  expect_false(desfasada())
  .et_importar(e$sid, cid, .et_correos("doc", 4), nombres = c("RAMOS, EVA", "PERSONA, N02", "PERSONA, N03", "SOTO, LUIS"))
  expect_true(desfasada())
  x <- collection_mail_audiencia_cambios(e$sid, cid)
  expect_identical(x$campos[[1]]$tag, "FNAME")
  expect_identical(x$campos[[1]]$personas, 2L)
  expect_identical(c(x$entran$personas, x$salen$personas), c(0L, 0L))
})

test_that("un proyecto anterior pide volver a cargar y su recordatorio ya creado sigue excluyendo a quien responde", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = .et_correos("doc", 4)), estudio = "Estudio A")
  on.exit(session_delete(e$sid), add = TRUE)
  cid <- e$ids$Docentes
  # Lo que dejaba la versión anterior: etiqueta con el público solo y un recordatorio que excluye "Respondió".
  carga <- list(list_id = "L1", tag = "Docentes", huella = .mruta_huella(.cmail_recipients_load(session_get(e$sid), cid)))
  .mruta_guardar(e$sid, cid, list(carga = carga))
  cfg <- .mseg_get(e$sid)
  cfg$envios_mc <- list(viejo = list(campaign_id = cid, send_id = "recordatorio-1", kind = "recordatorio", uso = "envio"))
  .mseg_put(e$sid, cfg)
  s <- session_get(e$sid)
  expect_true(.metq_carga_desfasada(s, .mc_mailchimp_campaign(s, cid), .cmail_recipients_load(s, cid), carga))
  expect_identical(.metq_respondio_previas(.mseg_get(e$sid), cid, "Respondió", "Respondió / Estudio A / Docentes"), "Respondió")
  .et_cargar(e$sid, cid)
  input <- list(mc_key = paste0(strrep("c", 32), "-us21"), list_id = "L1", tag = "Respondió / Estudio A / Docentes", tags_previas = "Respondió")
  .mc_tag_and_archive(input, "doc01@ejemplo.org", character(0), function(...) NULL)
  expect_setequal(mc$etiqueta("Respondió"), "doc01@ejemplo.org")
  expect_setequal(mc$etiqueta("Respondió / Estudio A / Docentes"), "doc01@ejemplo.org")
})

test_that("un correo en dos públicos no se carga hasta decidir cuál recibe", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = c(.et_correos("doc", 3), "ambos@ejemplo.org"), Egresados = c(.et_correos("egr", 2), "ambos@ejemplo.org")))
  on.exit(session_delete(e$sid), add = TRUE)
  .et_cargar(e$sid, e$ids$Docentes)
  res <- .et_cargar(e$sid, e$ids$Egresados)
  expect_identical(res$fuera$sin_decidir, 1L)
  expect_false("ambos@ejemplo.org" %in% names(mc$miembros()))
  x <- collection_mail_publico_elegido_put(e$sid, e$ids$Egresados, list(list(correo = "ambos@ejemplo.org", publico = "Docentes")))
  expect_identical(x$compartidos[[1]]$elegido, "Docentes")
  # La decisión vale en las dos campañas.
  .et_cargar(e$sid, e$ids$Docentes); .et_cargar(e$sid, e$ids$Egresados)
  expect_setequal(mc$etiqueta("Docentes"), c(.et_correos("doc", 3), "ambos@ejemplo.org"))
  expect_setequal(mc$etiqueta("Egresados"), .et_correos("egr", 2))
  err <- tryCatch(collection_mail_publico_elegido_put(e$sid, e$ids$Egresados, list(list(correo = "ambos@ejemplo.org", publico = "Otro"))),
                  api_error = function(e) e)
  expect_identical(err$code, "E_COLLECTION_MAIL_PUBLICO_ELEGIDO")
})

test_that("archivar a quien respondió un público no lo saca del otro que todavía espera su respuesta", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = c("doc01@ejemplo.org", "ambos@ejemplo.org"), Egresados = "ambos@ejemplo.org"))
  on.exit(session_delete(e$sid), add = TRUE)
  s <- session_get(e$sid)
  expect_identical(.metq_pendientes_en_otro_publico(s, .mc_mailchimp_campaign(s, e$ids$Docentes)), "ambos@ejemplo.org")
})

test_that("respuesta perdida al crear el borrador: queda uno solo y se recupera", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = .et_correos("doc", 2)))
  on.exit(session_delete(e$sid), add = TRUE)
  .et_cargar(e$sid, e$ids$Docentes)
  mc$perder_respuesta("POST", "/campaigns$")
  b <- .et_borrador(e$sid, e$ids$Docentes)
  expect_length(mc$campanas(), 1L)
  expect_true(b$recuperado)
  expect_identical(b$mailchimp_campaign_id, names(mc$campanas()))
  expect_true(nzchar(mc$campanas()[[1]]$html))
  # Crear otro a propósito sí crea otro.
  .et_borrador(e$sid, e$ids$Docentes)
  expect_length(mc$campanas(), 2L)
})

test_that("si tampoco se puede buscar, no se crea otro y el siguiente intento usa el que quedó", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = .et_correos("doc", 2)))
  on.exit(session_delete(e$sid), add = TRUE)
  .et_cargar(e$sid, e$ids$Docentes)
  mc$perder_respuesta("POST", "/campaigns$")
  mc$fallar("GET", "/campaigns\\?", veces = 4L)
  err <- tryCatch(.et_borrador(e$sid, e$ids$Docentes), api_error = function(e) e)
  expect_identical(err$code, "E_MAILCHIMP_SIN_RESPUESTA")
  expect_length(mc$campanas(), 1L)
  b <- .et_borrador(e$sid, e$ids$Docentes)
  expect_length(mc$campanas(), 1L)
  expect_true(b$recuperado)
})

test_that("contenido rechazado: no queda un borrador vacío", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = .et_correos("doc", 2)))
  on.exit(session_delete(e$sid), add = TRUE)
  .et_cargar(e$sid, e$ids$Docentes)
  mc$fallar("PUT", "/content$", veces = 1L, status = 400L)
  expect_error(.et_borrador(e$sid, e$ids$Docentes), class = "api_error")
  expect_length(mc$campanas(), 0L)
})

test_that("la prueba no cambia los datos de quien también está en la lista y llega solo a las personas marcadas", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = .et_correos("doc", 3)))
  on.exit(session_delete(e$sid), add = TRUE)
  cid <- e$ids$Docentes
  .et_cargar(e$sid, cid)
  antes <- mc$miembros()[["doc01@ejemplo.org"]]
  m <- collection_mail_prueba_lista_put(e$sid, cid, list(list(nombre = "Equipo A", correo = "equipo@ejemplo.org"),
                                                         list(nombre = "Persona B", correo = "doc01@ejemplo.org")))
  expect_identical(vapply(m$personas, function(p) p$en_lista, ""), c("", "Docentes"))
  p <- collection_mail_prueba_preparar(e$sid, cid, NULL, "L1", "PULSO", "pulso@ejemplo.org")
  expect_identical(mc$miembros()[["doc01@ejemplo.org"]], antes)
  expect_identical(p$borrador$recipient_count, 2L)
  expect_match(mc$miembros()[["equipo@ejemplo.org"]]$merge_fields$FNAME, "Equipo A")
  collection_mail_prueba_incluir(e$sid, cid, list(m$personas[[1]]$id))
  p2 <- collection_mail_prueba_preparar(e$sid, cid, NULL, "L1", "PULSO", "pulso@ejemplo.org")
  expect_identical(p2$borrador$recipient_count, 1L)
})

test_that("la etiqueta no lleva comas: Monitoreo separa con coma las etiquetas de un envío", {
  mc <- .mcm_nuevo()
  e <- .et_estudio(mc, list(Docentes = .et_correos("doc", 2)), estudio = "Clima, cultura y servicios")
  tag <- .mc_audience_tag(session_get(e$sid), .mreg_campana(session_get(e$sid), e$ids$Docentes))
  expect_identical(tag, "Clima cultura y servicios / Docentes")
  expect_identical(.metq_respondio(session_get(e$sid), .mreg_campana(session_get(e$sid), e$ids$Docentes), "Respondió"),
                   "Respondió / Clima cultura y servicios / Docentes")
})
