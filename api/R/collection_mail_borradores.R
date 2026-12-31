# =============================================================================
# Material de campo › Correo › Envío por Mailchimp: qué tan al día está cada borrador y a quién llegaría.
#
# Un borrador es una copia: si el correo se edita después, Mailchimp conserva la versión anterior, y "Crear otro"
# deja las dos disponibles para enviarse. Además, Mailchimp resuelve los destinatarios por etiqueta en el momento del
# envío, así que quienes tienen la etiqueta pueden no ser los de la lista. Aquí se decide:
#
#   - la huella del contenido al crear el borrador y en qué se diferencia del correo de hoy;
#   - qué otros borradores del mismo envío siguen en Mailchimp, y borrar uno (nunca uno enviado; uno programado,
#     solo si la persona lo confirmó);
#   - la comparación por persona entre la lista y quienes recibirían, con sus motivos, la corrección en las etiquetas y
#     cómo deshacerla.
#
# La huella no lleva texto ni correos: son digests, en `ruta[[campaign_id]]$borradores[[send_id]]$huella`. Los
# correos de una corrección viven en el almacén de contactos (`store$correccion_mc`), nunca en state.rds.
# =============================================================================

.MBORR_MUESTRA <- 200L

# ---- huella del contenido -----------------------------------------------------------------------------------------

# Párrafos visibles del correo, en orden y sin etiquetas.
.mborr_parrafos <- function(html) {
  x <- gsub("(?is)<(style|script|head)\\b.*?</\\1>|<!--.*?-->", " ", as.character(html %||% "")[1], perl = TRUE)
  x <- gsub("(?i)</(p|td|tr|li|h[1-6]|div|table)>|<br[^>]*>", "\n", x, perl = TRUE)
  x <- gsub("<[^>]+>", "", x)
  x <- trimws(gsub("[[:space:]\u00a0]+", " ", strsplit(gsub("&nbsp;", " ", x, fixed = TRUE), "\n", fixed = TRUE)[[1]]))
  x[nzchar(x)]
}

.mborr_huella <- function(rendered) {
  corta <- function(v) substr(digest::digest(v, algo = "sha1"), 1L, 10L)
  list(html = corta(as.character(rendered$html %||% "")[1]), avance = .mruta_txt(rendered$preheader),
       parrafos = as.list(vapply(.mborr_parrafos(rendered$html), corta, "", USE.NAMES = FALSE)))
}

#' En qué se diferencia un borrador guardado del correo de hoy. Puro.
#' @param b borrador registrado (`subject`, `from_name`, `reply_to`, `huella`).
#' @param ahora list(subject, from_name, reply_to, huella) del correo de hoy.
#' @return lista de {campo, antes, ahora, cantidad}; vacía si está al día.
#' @keywords internal
.mborr_diferencias <- function(b, ahora) {
  out <- list()
  suma <- function(campo, antes = "", despues = "", cantidad = NULL) {
    out[[length(out) + 1L]] <<- .cmc_drop_nulls_deep(list(campo = campo, antes = antes, ahora = despues, cantidad = cantidad))
  }
  textual <- function(campo, antes, despues) if (!is.null(antes) && !identical(.mruta_txt(antes), .mruta_txt(despues))) suma(campo, .mruta_txt(antes), .mruta_txt(despues))
  textual("asunto", b$subject, ahora$subject)
  # Un borrador anterior a este archivo no guardó con qué se creó: solo se compara el asunto.
  if (!is.list(b$huella)) return(out)
  textual("avance", b$huella$avance, ahora$huella$avance)
  textual("remitente", b$from_name, ahora$from_name)
  textual("respuesta", b$reply_to, ahora$reply_to)
  if (!identical(.mruta_txt(b$huella$html), ahora$huella$html)) {
    antes <- table(as.character(unlist(b$huella$parrafos))); hoy <- table(as.character(unlist(ahora$huella$parrafos)))
    claves <- union(names(antes), names(hoy))
    cuenta <- function(t) { v <- as.integer(t[claves]); v[is.na(v)] <- 0L; v }
    d <- cuenta(hoy) - cuenta(antes)
    n <- max(sum(d[d > 0L]), -sum(d[d < 0L]))
    if (n > 0L) suma("texto", cantidad = as.integer(n)) else suma("formato")
  }
  out
}

# El correo de hoy, armado como al crear el borrador. Si no se puede armar (falta corregirlo), no se compara.
.mborr_diferencias_de_hoy <- function(session, campaign, tpl, send, b, remitente) {
  tryCatch({
    t <- .cmail_template_for_send(tpl, send)
    r <- .cmail_review_checks(session, t, campaign, "plantilla", send)
    .mborr_diferencias(b, list(subject = as.character(r$rendered$subject %||% t$subject %||% "")[1], from_name = remitente$from_name,
                               reply_to = remitente$reply_to, huella = .mborr_huella(r$rendered)))
  }, error = function(e) list())
}

# ---- borradores de un envío en Mailchimp --------------------------------------------------------------------------

# Otros borradores del mismo envío que la app creó y no son el vigente.
.mborr_anteriores_ids <- function(cfg, campaign_id, send_id, vigente) {
  reg <- if (is.list(cfg$envios_mc)) cfg$envios_mc else list()
  propios <- Filter(function(r) identical(.mseg_chr(r$campaign_id), campaign_id) && identical(.mseg_chr(r$send_id), send_id) &&
                      identical(.mseg_chr(r$uso), "envio") && !isTRUE(r$eliminado) && !isTRUE(r$ingresos), reg)
  propios[setdiff(names(propios), vigente)]
}

#' Los anteriores que todavía se pueden enviar, leídos de Mailchimp.
#' @keywords internal
.mborr_anteriores <- function(key, cfg, campaign_id, send_id, vigente) {
  propios <- .mborr_anteriores_ids(cfg, campaign_id, send_id, vigente)
  out <- lapply(names(propios), function(id) {
    x <- tryCatch(.mc_call("GET", sprintf("/campaigns/%s", id), key, query = list(fields = "status,send_time,web_id")), error = function(e) NULL)
    if (is.null(x) || !(.mruta_txt(x$status) %in% c("save", "paused", "schedule"))) return(NULL)
    list(mailchimp_campaign_id = id, estado = .mruta_txt(x$status), send_time = .mruta_txt(x$send_time), at = .mruta_txt(propios[[id]]$at),
         edit_url = sprintf("https://%s.admin.mailchimp.com/campaigns/edit?id=%s", .mc_dc(key), .mruta_txt(x$web_id)))
  })
  Filter(Negate(is.null), out)
}

#' `POST /api/recopiladores/mail-sync/borrador/eliminar`: borra en Mailchimp un borrador que creó la app.
#' @param programado TRUE si la persona confirmó que se borra aunque esté programado.
#' @keywords internal
collection_mail_borrador_eliminar <- function(sid, campaign_id, send_id, mailchimp_campaign_id, programado = FALSE) {
  .cmail_contactos_assert_local()
  campaign_id <- .mruta_txt(campaign_id); send_id <- .mruta_txt(send_id); id <- .mruta_txt(mailchimp_campaign_id)
  cfg <- .mseg_get(sid)
  vigente <- .mruta_txt((.mruta_de(cfg, campaign_id)$borradores[[send_id]])$mailchimp_campaign_id)
  if (!nzchar(id) || !(identical(id, vigente) || id %in% names(.mborr_anteriores_ids(cfg, campaign_id, send_id, vigente)))) {
    stop_api(404, "E_COLLECTION_MAIL_BORRADOR_AJENO", "Ese borrador no es de este envío.")
  }
  key <- .connections_token_require("mailchimp", sid)
  x <- tryCatch(.mc_call("GET", sprintf("/campaigns/%s", id), key, query = list(fields = "status")), api_error = function(e) {
    if (grepl("HTTP 404", conditionMessage(e), fixed = TRUE)) list(status = "borrado") else stop(e)
  })
  estado <- .mruta_txt(x$status)
  if (estado %in% c("sent", "sending")) stop_api(409, "E_COLLECTION_MAIL_BORRADOR_ENVIADO", "Ese envío ya salió y no se puede borrar.")
  if (identical(estado, "schedule")) {
    if (!isTRUE(programado)) stop_api(409, "E_COLLECTION_MAIL_BORRADOR_PROGRAMADO", "Ese borrador está programado en Mailchimp. Confirma que se borra.")
    .mc_call("POST", sprintf("/campaigns/%s/actions/unschedule", id), key)
  }
  if (!identical(estado, "borrado")) .mc_call("DELETE", sprintf("/campaigns/%s", id), key)
  cfg <- .mseg_get(sid)
  if (is.list(cfg$envios_mc[[id]])) cfg$envios_mc[[id]]$eliminado <- TRUE
  .mseg_put(sid, cfg)
  list(ok = TRUE, eliminado = id)
}

# ---- la lista frente a quienes recibirían -------------------------------------------------------------------------

#' Compara la lista con quienes recibirían el envío según las etiquetas de Mailchimp. Puro.
#' @param lista correos de la lista de la campaña, con quienes no van a la carga ya fuera.
#' @param excluidos_app,control_app de esa lista, quienes no deben recibir: ya respondieron, grupo de control.
#' @param con_publico,con_excluye,con_control correos con cada etiqueta en Mailchimp.
#' @param equivale vector con nombre: correo personal cargado -> correo de la lista de la misma persona.
#' @param motivos lista con nombre de correos fuera de la lista con causa conocida (`otro_publico`, `rechazo`, `no_contactar`).
#' @keywords internal
.mborr_comparar <- function(lista, excluidos_app, control_app, con_publico, con_excluye, con_control,
                            equivale = character(0), motivos = list()) {
  persona <- function(v) { v <- tolower(v); m <- unname(equivale[v]); unique(ifelse(is.na(m), v, m)) }
  lista <- unique(tolower(lista))
  esperados <- setdiff(lista, c(excluidos_app, control_app))
  reciben_correos <- setdiff(con_publico, c(con_excluye, con_control))
  reciben <- persona(reciben_correos)
  sobran <- setdiff(reciben, esperados)
  faltan <- setdiff(esperados, reciben)
  respondio <- intersect(sobran, excluidos_app)
  control <- setdiff(intersect(sobran, control_app), respondio)
  resto <- setdiff(sobran, c(respondio, control))
  otro <- intersect(resto, motivos$otro_publico); resto <- setdiff(resto, otro)
  rechazo <- intersect(resto, motivos$rechazo); resto <- setdiff(resto, rechazo)
  no_contactar <- intersect(resto, motivos$no_contactar); resto <- setdiff(resto, no_contactar)
  sin_etiqueta <- setdiff(faltan, persona(con_publico))
  marcados <- setdiff(faltan, sin_etiqueta)
  list(lista = esperados, reciben = reciben, coinciden = intersect(esperados, reciben), correos = reciben_correos,
       de_mas = Filter(length, list(respondio = respondio, control = control, otro_publico = otro, rechazo = rechazo,
                                no_contactar = no_contactar, fuera_de_lista = resto)),
       de_menos = Filter(length, list(sin_etiqueta = sin_etiqueta, excluidos = marcados)))
}

.mborr_contexto <- function(sid, campaign_id, send_id, list_id = NULL) {
  session <- session_get(sid)
  campaign <- .mc_mailchimp_campaign(session, campaign_id)
  store <- .cmail_recipients_load(session, campaign$campaign_id)
  if (is.null(store)) stop_api(409, "E_COLLECTION_MAIL_SYNC_NO_RECIPIENTS", "Importa primero los destinatarios de la campaña.")
  cfg <- .mseg_get(sid)
  list_id <- .mc_text_arg(list_id %||% cfg$list_id)
  if (!nzchar(list_id)) stop_api(422, "E_COLLECTION_MAIL_SYNC_CAMPAIGN_INPUT", "Elige la audiencia de Mailchimp.")
  send <- .cmail_send_pick(campaign, .cmail_campaign_template_checked(campaign),
                           if (nzchar(.mruta_txt(send_id))) .mruta_txt(send_id))$send
  key <- .connections_token_require("mailchimp", sid)
  reglas <- .mreg_cfg(cfg, campaign$campaign_id)
  publico <- .mc_audience_tag(session, campaign)
  excluye <- .mruta_txt(.mc_exclude_tag(session, campaign, send, base = cfg$tag))
  control <- if (isTRUE(reglas$control_activo)) .mreg_etiqueta_control(session, campaign) else ""
  leer <- function(tag) {
    id <- if (nzchar(tag)) .mc_tag_id(key, list_id, tag, create = FALSE)
    list(tag = tag, id = id %||% "", correos = if (is.null(id)) character(0) else .metq_miembros(key, list_id, id))
  }
  aud <- .metq_filtrar(session, campaign, .mc_audience_build(session, campaign))
  personales <- .metq_personales(store, aud$emails)
  sc <- store$segundo_correo
  equivale <- if (length(personales)) stats::setNames(tolower(sc$clave[match(personales, tolower(sc$correo))]), personales) else character(0)
  e <- list(sid = sid, session = session, campaign = campaign, store = store, key = key, list_id = list_id, send = send,
            publico = leer(publico), excluye = leer(excluye), control = leer(control))
  e$cmp <- .mborr_comparar(
    aud$emails,
    if (nzchar(excluye)) .metq_ya_respondieron(session, campaign, store, aud$emails) else character(0),
    if (nzchar(control)) tolower(.mreg_control_claves(store)) else character(0),
    e$publico$correos, e$excluye$correos, e$control$correos, equivale,
    list(otro_publico = unlist(aud$fuera[c("otro_publico", "sin_decidir")], use.names = FALSE), rechazo = aud$fuera$rechazo,
         no_contactar = aud$fuera$no_contactar))
  e$equivale <- equivale
  e
}

.mborr_respuesta <- function(e, corregido = NULL) {
  grupo <- function(clave, v) list(motivo = clave, personas = length(v), correos = I(utils::head(v, .MBORR_MUESTRA)))
  grupos <- function(x) lapply(names(x), function(k) grupo(k, x[[k]]))
  cor <- e$store$correccion_mc
  deshacer <- if (is.list(cor) && identical(cor$list_id, e$list_id)) list(personas = as.integer(cor$personas), at = cor$at) else NULL
  .cmc_drop_nulls_deep(list(
    ok = TRUE, send_id = .mruta_txt(e$send$send_id), etiqueta = e$publico$tag, excluye = e$excluye$tag,
    existe_etiqueta = nzchar(e$publico$id),
    lista = length(e$cmp$lista), reciben = length(e$cmp$reciben), coinciden = length(e$cmp$coinciden),
    de_mas = grupos(e$cmp$de_mas), de_menos = grupos(e$cmp$de_menos), corregido = corregido, deshacer = deshacer
  ))
}

#' `GET /api/recopiladores/mail-sync/destinatarios`: la lista, quienes recibirían y los motivos de la diferencia. Lleva
#' correos: solo en la app local.
#' @keywords internal
collection_mail_destinatarios <- function(sid, campaign_id = NULL, send_id = NULL, list_id = NULL) {
  .cmail_contactos_assert_local()
  .mborr_respuesta(.mborr_contexto(sid, campaign_id, send_id, list_id))
}

# Suma o retira una etiqueta y anota el movimiento para poder deshacerlo.
.mborr_mover <- function(key, list_id, mov) {
  if (!length(mov$correos)) return(invisible(NULL))
  if (identical(mov$accion, "poner")) .mc_tag_emails(key, list_id, mov$tag_id, mov$correos) else .mreg_untag_emails(key, list_id, mov$tag_id, mov$correos)
  invisible(TRUE)
}

#' `POST /api/recopiladores/mail-sync/destinatarios/corregir`: deja fuera del envío a quienes no están en la lista. A
#' quien ya respondió y al grupo de control se les pone su etiqueta; a los demás se les retira la del público. Siguen
#' como contactos de la audiencia. Lo que falta por cargar no se corrige aquí: se vuelve a cargar la lista.
#' @keywords internal
collection_mail_destinatarios_corregir <- function(sid, campaign_id, send_id = NULL, list_id = NULL) {
  .cmail_contactos_assert_local()
  e <- .mborr_contexto(sid, campaign_id, send_id, list_id)
  # Cada persona con todos los correos suyos que hoy recibirían.
  correos_de <- function(personas) {
    v <- e$cmp$correos; m <- unname(e$equivale[v]); m[is.na(m)] <- v[is.na(m)]
    v[m %in% personas]
  }
  m <- e$cmp$de_mas
  movs <- list()
  if (length(m$respondio)) {
    movs <- c(movs, list(list(accion = "poner", tag_id = if (nzchar(e$excluye$id)) e$excluye$id else .mc_tag_id(e$key, e$list_id, e$excluye$tag),
                              correos = correos_de(m$respondio))))
  }
  if (length(m$control)) {
    movs <- c(movs, list(list(accion = "poner", tag_id = if (nzchar(e$control$id)) e$control$id else .mc_tag_id(e$key, e$list_id, e$control$tag),
                              correos = correos_de(m$control))))
  }
  resto <- unlist(m[c("otro_publico", "rechazo", "no_contactar", "fuera_de_lista")], use.names = FALSE)
  if (length(resto)) movs <- c(movs, list(list(accion = "quitar", tag_id = e$publico$id, correos = correos_de(resto))))
  if (!length(movs)) return(.mborr_respuesta(e, corregido = 0L))
  personas <- length(unlist(m, use.names = FALSE))
  store <- e$store
  # Se anota antes de tocar Mailchimp: si la conexión se corta a la mitad, deshacer sigue siendo posible.
  store$correccion_mc <- list(list_id = e$list_id, personas = personas, at = .mruta_ahora(), movimientos = movs)
  .cmail_recipients_save(e$session, e$campaign$campaign_id, store)
  .cmail_contactos_touch(sid)
  for (mov in movs) .mborr_mover(e$key, e$list_id, mov)
  .mborr_respuesta(.mborr_contexto(sid, campaign_id, send_id, list_id), corregido = personas)
}

#' `POST /api/recopiladores/mail-sync/destinatarios/deshacer`: devuelve las etiquetas a las mismas personas.
#' @keywords internal
collection_mail_destinatarios_deshacer <- function(sid, campaign_id, send_id = NULL, list_id = NULL) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  campaign <- .mc_mailchimp_campaign(session, campaign_id)
  store <- .cmail_recipients_load(session, campaign$campaign_id)
  cor <- store$correccion_mc
  if (!is.list(cor)) stop_api(409, "E_COLLECTION_MAIL_SIN_CORRECCION", "No hay una corrección que deshacer.")
  key <- .connections_token_require("mailchimp", sid)
  for (mov in rev(cor$movimientos)) {
    mov$accion <- if (identical(mov$accion, "poner")) "quitar" else "poner"
    .mborr_mover(key, cor$list_id, mov)
  }
  store$correccion_mc <- NULL
  .cmail_recipients_save(session, campaign$campaign_id, store)
  .cmail_contactos_touch(sid)
  .mborr_respuesta(.mborr_contexto(sid, campaign_id, send_id, list_id))
}
