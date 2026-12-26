# =============================================================================
# Material de campo › Correo › Entrega › Envío por Mailchimp: el recorrido
# completo de una campaña de Mailchimp en un solo lugar.
#
# Un estudio nuevo trae una población que no está en Mailchimp. El analista
# conecta Mailchimp, crea o elige la audiencia, sube los contactos con sus
# campos y etiquetas (público y grupo de control), revisa la encuesta en Kobo
# (o SurveyMonkey), crea el borrador de cada envío y, antes de un
# recordatorio, actualiza quién respondió. Las piezas que hacen cada paso ya
# existían (collection_mail_mailchimp*.R, collection_mail_kobo.R,
# collection_mail_reglas.R); lo que faltaba era:
#
#   - un estado por campaña que diga qué está hecho y qué falta
#     (`collection_mail_ruta_estado`), con lo que se subió y los borradores
#     creados guardados en el proyecto (sin correos) y el estado de cada
#     borrador leído de Mailchimp (borrador, programado o enviado);
#   - crear la audiencia desde la app (`collection_mail_ruta_audiencia_crear`);
#   - el remitente y los datos de contacto del pie en el proyecto, no en el
#     equipo de quien lo armó (`collection_mail_ruta_remitente_put`);
#   - los dominios verificados de Mailchimp, para avisar antes de que un
#     correo de respuesta de otro dominio dispare el aviso de Mailchimp.
#
# Se guarda en `s$mail_seguimiento` (viaja en el .pulso, sin correos):
#   remitente = {from_name, reply_to, empresa, direccion, ciudad, pais}
#   ruta[[campaign_id]] = {carga = {...}, borradores = {send_id = {...}}}
#
# La app no envía ni programa (ADR 0110 §2): el envío se pulsa en Mailchimp.
# =============================================================================

.MRUTA_TEXTO_MAX <- 100L
.MRUTA_DIRECCION_MAX <- 200L

.mruta_txt <- function(x) {
  v <- as.character(unlist(x %||% ""))[1]
  if (is.na(v)) "" else trimws(v)
}

.mruta_bad <- function(msg) stop_api(422, "E_COLLECTION_MAIL_RUTA_INPUT", msg)

.mruta_ahora <- function() format(Sys.time(), "%Y-%m-%dT%H:%M:%S%z")

.mruta_remitente_vacio <- function() {
  list(from_name = "", reply_to = "", empresa = "", direccion = "", ciudad = "", pais = "PE")
}

.mruta_remitente <- function(cfg) {
  base <- .mruta_remitente_vacio()
  r <- cfg$remitente
  if (!is.list(r)) return(base)
  for (k in names(base)) base[[k]] <- .mruta_txt(r[[k]] %||% base[[k]])
  if (!nzchar(base$pais)) base$pais <- "PE"
  base
}

.mruta_de <- function(cfg, campaign_id) {
  x <- (cfg$ruta %||% list())[[campaign_id]]
  if (is.list(x)) x else list()
}

.mruta_guardar <- function(sid, campaign_id, cambio) {
  cfg <- .mseg_get(sid)
  r <- .mruta_de(cfg, campaign_id)
  for (k in names(cambio)) r[[k]] <- cambio[[k]]
  if (!is.list(cfg$ruta)) cfg$ruta <- list()
  cfg$ruta[[campaign_id]] <- r
  .mseg_put(sid, cfg)
  invisible(r)
}

# Huella de los contactos efectivos y sus enlaces: si cambia después de subir la
# audiencia, lo subido ya no es la lista actual. Es un digest, no lleva correos.
.mruta_huella <- function(store) {
  if (is.null(store)) return("")
  fr <- .cmail_contact_frame(store)
  claves <- sort(fr$key[fr$efectivo])
  tokens <- store$tokens %||% character(0)
  digest::digest(list(claves, unname(tokens[claves]), (store$enlace %||% list())$url), algo = "sha1")
}

# ---- registro de lo hecho -------------------------------------------------------

#' Guarda el resultado de subir la audiencia (lo llama el hook del job).
#' @keywords internal
.mruta_registrar_carga <- function(sid, campaign_id, res) {
  if (!is.list(res) || !isTRUE(res$ok)) return(invisible(NULL))
  session <- session_get(sid)
  carga <- list(
    list_id = .mruta_txt(res$list_id), tag = .mruta_txt(res$tag),
    recipients = as.integer(res$recipients %||% 0L), created = as.integer(res$created %||% 0L),
    updated = as.integer(res$updated %||% 0L), failed = as.integer(res$failed %||% 0L),
    tagged = as.integer(res$tagged %||% 0L), retirados = as.integer(res$retirados %||% 0L),
    control = as.integer((res$control %||% list())$tagged %||% 0L),
    huella = .mruta_huella(.cmail_recipients_load(session, campaign_id)),
    at = .mruta_txt(res$uploaded_at %||% .mruta_ahora())
  )
  .mruta_guardar(sid, campaign_id, list(carga = carga))
}

#' Guarda el borrador creado en Mailchimp para un envío.
#' @keywords internal
.mruta_registrar_borrador <- function(sid, campaign_id, send_id, out, list_id, etiqueta = "") {
  cfg <- .mseg_get(sid)
  r <- .mruta_de(cfg, campaign_id)
  b <- r$borradores %||% list()
  b[[send_id]] <- list(
    mailchimp_campaign_id = .mruta_txt(out$mailchimp_campaign_id), web_id = .mruta_txt(out$web_id),
    edit_url = .mruta_txt(out$edit_url), list_id = .mruta_txt(list_id), subject = .mruta_txt(out$subject),
    etiqueta = .mruta_txt(etiqueta),
    # Con qué se creó, para saber después si quedó desactualizado (collection_mail_borradores.R).
    from_name = .mruta_txt(out$from_name), reply_to = .mruta_txt(out$reply_to), huella = out$huella,
    recipient_count = if (is.na(out$recipient_count %||% NA)) NULL else as.integer(out$recipient_count),
    at = .mruta_ahora()
  )
  .mruta_guardar(sid, campaign_id, list(borradores = b))
}

# ---- remitente -------------------------------------------------------------------

#' `PUT /api/recopiladores/mail-sync/remitente`: remitente y datos del pie.
#' Solo cambia lo que llega.
#' @keywords internal
collection_mail_ruta_remitente_put <- function(sid, from_name = NULL, reply_to = NULL, empresa = NULL,
                                               direccion = NULL, ciudad = NULL, pais = NULL) {
  .cmail_contactos_assert_local()
  cfg <- .mseg_get(sid)
  r <- .mruta_remitente(cfg)
  pon <- function(k, v, max, que) {
    if (is.null(v)) return(invisible(NULL))
    v <- .mruta_txt(v)
    if (nchar(v) > max) .mruta_bad(sprintf("%s va hasta %d caracteres.", que, max))
    r[[k]] <<- v
  }
  pon("from_name", from_name, .MRUTA_TEXTO_MAX, "El nombre del remitente")
  pon("empresa", empresa, .MRUTA_TEXTO_MAX, "La organización")
  pon("direccion", direccion, .MRUTA_DIRECCION_MAX, "La dirección")
  pon("ciudad", ciudad, .MRUTA_TEXTO_MAX, "La ciudad")
  if (!is.null(pais)) {
    v <- toupper(.mruta_txt(pais))
    if (!grepl("^[A-Z]{2}$", v)) .mruta_bad("El país va como código de dos letras (PE para Perú).")
    r$pais <- v
  }
  if (!is.null(reply_to)) {
    v <- .mruta_txt(reply_to)
    if (nzchar(v) && !grepl(.MC_REPLY_TO_RE, v)) .mruta_bad("El correo de respuesta no tiene la forma de una dirección.")
    r$reply_to <- v
  }
  cfg$remitente <- r
  .mseg_put(sid, cfg)
  list(ok = TRUE, remitente = r)
}

# ---- crear la audiencia ----------------------------------------------------------

# Mensaje de Mailchimp al crear una audiencia, dicho con su arreglo. Mailchimp
# limita las audiencias por plan (1 en el gratuito, 3 en Essentials, 5 en
# Standard): ese es el rechazo más probable con una cuenta pagada.
.mruta_error_crear <- function(res) {
  detalle <- .mruta_txt(res$body$detail %||% res$body$title %||% "")
  detalle <- gsub("[^[:space:]]+@[^[:space:]]+", "[correo]", detalle)
  limite <- grepl("(maximum|limit|exceed|upgrade|plan)", detalle, ignore.case = TRUE) &&
    grepl("(list|audience)", detalle, ignore.case = TRUE)
  if (limite || identical(as.integer(res$status), 403L) && !grepl("api key", detalle, ignore.case = TRUE)) {
    stop_api(409, "E_COLLECTION_MAIL_RUTA_LIMITE",
             paste("Tu plan de Mailchimp no permite otra audiencia. Puedes elegir una que ya exista: los envíos van solo",
                   "a la etiqueta de este estudio. Un correo que también esté en otro estudio de esa audiencia comparte",
                   "su nombre y su enlace con él."),
             details = list(mailchimp = detalle))
  }
  if (identical(as.integer(res$status), 401L) || grepl("api key", detalle, ignore.case = TRUE)) {
    stop_api(400, "E_MAILCHIMP_TOKEN", "Mailchimp rechazó la clave: revisa que esté vigente y completa.")
  }
  errores <- res$body$errors %||% list()
  campos <- vapply(errores, function(e) .mruta_txt(e$field), "")
  if (length(campos) && any(nzchar(campos))) {
    stop_api(422, "E_COLLECTION_MAIL_RUTA_INPUT",
             sprintf("Mailchimp pide completar: %s.", paste(unique(campos[nzchar(campos)]), collapse = ", ")),
             details = list(mailchimp = detalle))
  }
  stop_api(502, "E_MAILCHIMP_API", sprintf("Mailchimp no creó la audiencia (HTTP %d). %s", as.integer(res$status), detalle))
}

#' `POST /api/recopiladores/mail-sync/audiences`: crea una audiencia nueva con
#' el remitente y el pie del proyecto, y la deja como la del estudio.
#' @keywords internal
collection_mail_ruta_audiencia_crear <- function(sid, nombre = NULL, from_name = NULL, reply_to = NULL,
                                                 empresa = NULL, direccion = NULL, ciudad = NULL, pais = NULL) {
  .cmail_contactos_assert_local()
  nombre <- .mruta_txt(nombre)
  if (!nzchar(nombre)) .mruta_bad("Escribe el nombre de la audiencia.")
  if (nchar(nombre) > .MRUTA_TEXTO_MAX) .mruta_bad("El nombre de la audiencia va hasta 100 caracteres.")
  # El remitente y el pie se guardan primero: sirven también para los borradores.
  r <- collection_mail_ruta_remitente_put(sid, from_name = from_name, reply_to = reply_to, empresa = empresa,
                                          direccion = direccion, ciudad = ciudad, pais = pais)$remitente
  falta <- c(
    if (!nzchar(r$from_name)) "el nombre del remitente",
    if (!nzchar(r$reply_to)) "el correo de respuesta",
    if (!nzchar(r$empresa)) "la organización",
    if (!nzchar(r$direccion)) "la dirección",
    if (!nzchar(r$ciudad)) "la ciudad"
  )
  if (length(falta)) .mruta_bad(sprintf("Para crear la audiencia falta %s.", paste(falta, collapse = ", ")))
  key <- .connections_token_require("mailchimp", sid)
  body <- list(
    name = nombre,
    contact = list(company = r$empresa, address1 = r$direccion, city = r$ciudad, state = "", zip = "", country = r$pais),
    permission_reminder = sprintf("Recibe este correo porque forma parte de la población de un estudio de %s.", r$empresa),
    campaign_defaults = list(from_name = r$from_name, from_email = r$reply_to, subject = "", language = "es"),
    email_type_option = FALSE
  )
  res <- tryCatch(.mc_call("POST", "/lists", key, body = body, raw_errors = TRUE, crear = TRUE), api_error = function(e) {
    if (!identical(e$code, "E_MAILCHIMP_SIN_RESPUESTA")) stop(e)
    stop_api(502, "E_MAILCHIMP_SIN_RESPUESTA",
             "Se cortó la conexión y no se sabe si la audiencia se creó. Vuelve a abrir el paso: si aparece en la lista, elígela.")
  })
  if (res$status >= 400L) .mruta_error_crear(res)
  creada <- res$body
  id <- .mruta_txt(creada$id)
  if (!nzchar(id)) stop_api(502, "E_MAILCHIMP_API", "Mailchimp no devolvió el id de la audiencia creada.")
  collection_mail_seguimiento_config(sid, list_id = id)
  list(ok = TRUE, audiencia = list(id = id, name = .mruta_txt(creada$name %||% nombre), member_count = 0L))
}

# ---- lecturas de Mailchimp -------------------------------------------------------

# Dominios de la cuenta y si están verificados. NULL si no se pudo leer.
.mruta_dominios <- function(key) {
  tryCatch({
    b <- .mc_call("GET", "/verified-domains", key)
    lapply(b$domains %||% list(), function(d) list(dominio = tolower(.mruta_txt(d$domain)), verificado = isTRUE(d$verified)))
  }, error = function(e) NULL)
}

# ¿El correo de respuesta es de un dominio verificado? NA si no se sabe.
.mruta_reply_verificado <- function(reply_to, dominios) {
  if (is.null(dominios) || !nzchar(reply_to) || !grepl("@", reply_to, fixed = TRUE)) return(NA)
  dom <- tolower(sub("^.*@", "", reply_to))
  any(vapply(dominios, function(d) isTRUE(d$verificado) && identical(d$dominio, dom), NA))
}

# Estado de un borrador en Mailchimp: save (borrador), schedule, sending, sent.
.mruta_estado_borrador <- function(key, b) {
  id <- .mruta_txt(b$mailchimp_campaign_id)
  if (!nzchar(id)) return(NULL)
  tryCatch({
    x <- .mc_call("GET", sprintf("/campaigns/%s", id), key,
                  query = list(fields = "status,send_time,emails_sent,recipients.recipient_count"))
    estado <- .mruta_txt(x$status)
    list(estado = estado, send_time = .mruta_txt(x$send_time),
         emails_sent = as.integer(x$emails_sent %||% NA_integer_),
         recipient_count = as.integer(x$recipients$recipient_count %||% NA_integer_),
         revision = if (estado %in% c("save", "paused")) .mc_send_checklist(key, id) else NULL)
  }, api_error = function(e) {
    # 404: lo borraron en Mailchimp. El resto: no se pudo leer ahora.
    if (grepl("HTTP 404", conditionMessage(e), fixed = TRUE)) list(estado = "borrado") else list(estado = "desconocido")
  }, error = function(e) list(estado = "desconocido"))
}

# Lo que Mailchimp dijo que ya salió, por id de campaña de Mailchimp: la portada y el plan del estudio lo cuentan como
# enviado sin esperar a la lectura de Monitoreo (`.mcamp_conj_leidos`). Se guarda solo lo nuevo.
.mruta_registrar_salidas <- function(sid, campaign_id, envios) {
  salidas <- .mruta_de(.mseg_get(sid), campaign_id)$salidas %||% list()
  nuevas <- salidas
  for (e in envios) {
    b <- e$borrador
    id <- .mruta_txt(b$mailchimp_campaign_id)
    mc <- b[["mailchimp"]]
    if (!nzchar(id) || !identical(.mruta_txt(mc$estado), "sent") || !nzchar(.mruta_txt(mc$send_time))) next
    nuevas[[id]] <- list(enviado_at = .mruta_txt(mc$send_time), enviados = as.integer(mc$emails_sent %||% NA_integer_))
  }
  if (!identical(nuevas, salidas)) .mruta_guardar(sid, campaign_id, list(salidas = nuevas))
  invisible(nuevas)
}

# ---- estado del recorrido --------------------------------------------------------

# El aviso "Etiquetas sin columna en la audiencia: X" dicho con lo que hay que hacer: cada campo del correo sin
# columna se asigna en Personas, en el editor. Si el que falta es el enlace y los contactos ya traen el enlace
# generado, se dice qué columna elegir.
.mruta_detalle_bloqueo <- function(c, store) {
  if (!identical(c$code, "tags_have_columns")) return(.mruta_txt(c$detail))
  filas <- Filter(function(r) is.null(r$column) || !nzchar(.mruta_txt(r$column)), c$extra %||% list())
  tags <- vapply(filas, function(r) .mruta_txt(r$tag), character(1))
  tags <- tags[nzchar(tags)]
  if (!length(tags)) return(.mruta_txt(c$detail))
  campos <- paste(sprintf("*|%s|*", tags), collapse = ", ")
  enlace <- vapply(filas, function(r) identical(.mruta_txt(r$key), "enlace"), logical(1))
  hay_enlace <- .CMAIL_ENLACE_COLUMN %in% tryCatch(.cmail_contact_columns(store), error = function(e) character(0))
  sufijo <- if (any(enlace) && hay_enlace) sprintf(" Para *|%s|* elige la columna \"%s\".", tags[enlace][[1]], .CMAIL_ENLACE_LABEL) else ""
  sprintf("El correo usa %s y no %s una columna de la lista asignada: asígnala en Personas, en el editor.%s",
          campos, if (length(tags) == 1L) "tiene" else "tienen", sufijo)
}

.mruta_resumen_revision <- function(session, campaign, tpl, send, store = NULL) {
  tryCatch({
    t <- .cmail_template_for_send(tpl, send)
    r <- .cmail_review_checks(session, t, campaign, "completo", send)
    s <- .cmail_review_summary(r$checks)
    bloqueo <- Filter(function(c) identical(c$status, "error") && c$code %in% .MC_AUDIENCE_CHECKS, r$checks)
    puntos <- Filter(function(c) c$status %in% c("error", "warning"), r$checks)
    list(listo = isTRUE(s$ready), errores = as.integer(s$errors), avisos = as.integer(s$warnings),
         puntos = lapply(.cmail_mask_pii(puntos), function(c) list(code = .mruta_txt(c$code), status = .mruta_txt(c$status),
                                                                   detail = .mruta_txt(c$detail))),
         bloquea_audiencia = lapply(.cmail_mask_pii(bloqueo), function(c) list(code = .mruta_txt(c$code),
                                                                                detalle = .mruta_detalle_bloqueo(c, store))))
  }, error = function(e) list(listo = FALSE, errores = NA_integer_, avisos = NA_integer_, puntos = list(), bloquea_audiencia = list()))
}

#' `GET /api/recopiladores/mail-sync/ruta?campaign_id=`: lo que el recorrido de
#' Mailchimp necesita para decir qué está hecho y qué falta. Sin correos.
#' @param red FALSE no consulta Mailchimp (tests y lecturas rápidas).
#' @keywords internal
collection_mail_ruta_estado <- function(sid, campaign_id = NULL, red = TRUE) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  pick <- .cmail_campaign_for(session, .collection_current(session), campaign_id)
  campaign <- pick$campaign
  cid <- campaign$campaign_id
  plataforma <- .cmail_platform_of(campaign)
  cfg <- .mseg_get(sid)
  ruta <- .mruta_de(cfg, cid)
  remitente <- .mruta_remitente(cfg)

  mc_state <- .connections_token_state("mailchimp", sid)
  key <- as.character(mc_state$token %||% "")[1]
  conectado <- !is.na(key) && nzchar(key)
  audiencias <- NULL; dominios <- NULL
  if (conectado && isTRUE(red)) {
    audiencias <- tryCatch(mailchimp_api_lists(key), error = function(e) NULL)
    dominios <- .mruta_dominios(key)
  }
  list_id <- .mseg_chr(cfg$list_id)
  elegida <- if (is.null(audiencias)) NULL else Filter(function(a) identical(a$id, list_id), audiencias)
  elegida <- if (length(elegida)) elegida[[1]] else NULL

  kobo_state <- .connections_token_state("kobo", sid)
  store <- .cmail_recipients_load(session, cid)
  res_contactos <- if (is.null(store)) .cmail_no_store_resumen() else .cmail_contact_resumen(store, .cmail_contact_frame(store))
  reglas_cfg <- .mreg_cfg(cfg, cid)
  tpl <- tryCatch(.cmail_campaign_template_checked(campaign), error = function(e) NULL)
  sends <- .cmail_sends_of(campaign)
  carga <- ruta$carga
  borradores <- ruta$borradores %||% list()
  es_mc <- identical(plataforma, "mailchimp") && !is.null(store)
  fuera <- .cmail_fuera(session, campaign, store)
  previas <- if (es_mc) as.character(.cmail_respondieron_en_otras_rondas(session, cid, store)) else character(0)
  cuenta <- .cmail_cuenta_de(session, campaign, store, reglas_cfg, fuera, previas)
  reglas <- .mreg_estado_de(session, campaign, reglas_cfg, cuenta)
  etiqueta <- tryCatch(.mc_audience_tag(session, campaign), error = function(e) "")
  # Lo que Mailchimp ya envió según la última lectura de Monitoreo: un envío salió aunque aquí no quede su borrador.
  enviados <- tryCatch(.mcamp_correo_enviados(session, cid), error = function(e) list())
  envios <- lapply(sends, function(s) {
    sid_envio <- .mruta_txt(s$send_id)
    b <- borradores[[sid_envio]]
    # Un borrador creado con otra etiqueta (versión anterior, estudio con otro nombre) no se dirige a la lista de hoy.
    if (is.list(b)) b$otra_etiqueta <- !identical(.mruta_txt(b$etiqueta), etiqueta)
    if (is.list(b) && conectado && isTRUE(red)) b$mailchimp <- .mruta_estado_borrador(key, b)
    if (is.list(b)) {
      # Con `[[`: sin conexión no hay `mailchimp` y `$` completaría el nombre con `mailchimp_campaign_id`.
      if (!(.mruta_txt(b[["mailchimp"]]$estado) %in% c("sent", "sending", "borrado")) && !is.null(tpl)) {
        b$diferencias <- .mborr_diferencias_de_hoy(session, campaign, tpl, s, b, remitente)
      }
      b$anteriores <- if (conectado && isTRUE(red)) .mborr_anteriores(key, cfg, cid, sid_envio, .mruta_txt(b$mailchimp_campaign_id)) else list()
      b$huella <- NULL
    }
    list(
      send_id = sid_envio, kind = .mruta_txt(s$kind), label = .mruta_txt(s$label), date = .mruta_txt(s$date),
      audience = .mruta_txt(s$audience),
      excluye = if (es_mc) .mruta_txt(.mc_exclude_tag(session, campaign, s, base = cfg$tag)) else "",
      revision = if (is.null(tpl)) NULL else .mruta_resumen_revision(session, campaign, tpl, s, store),
      borrador = if (is.list(b)) b else NULL,
      enviado_at = .mruta_txt(enviados[[sid_envio]]),
      llega_a = .cmail_llega_a(store, reglas_cfg, s, plataforma, unlist(fuera), previas)
    )
  })
  .mruta_registrar_salidas(sid, cid, envios)
  apr <- tryCatch(.cmail_apr_modelo(campaign, .cmail_apr_eventos(.cmail_apr_almacen(session), cid)),
                  error = function(e) NULL)
  prueba <- tryCatch(.cmail_prueba_modelo(session, campaign)$ultima, error = function(e) NULL)

  list(
    ok = TRUE,
    campaign_id = cid,
    nombre = .mruta_txt(campaign$name),
    plataforma = plataforma,
    etiqueta_publico = etiqueta,
    conexiones = list(
      mailchimp = list(conectado = conectado, masked = .mruta_txt(mc_state$status$masked_token),
                       error = conectado && isTRUE(red) && is.null(audiencias)),
      kobo = list(conectado = nzchar(as.character(kobo_state$token %||% "")[1]))
    ),
    audiencia = list(
      list_id = list_id,
      nombre = if (is.null(elegida)) NULL else elegida$name,
      contactos = if (is.null(elegida)) NULL else elegida$member_count,
      existe = if (is.null(audiencias) || !nzchar(list_id)) NULL else !is.null(elegida),
      opciones = audiencias %||% list()
    ),
    remitente = remitente,
    dominios = dominios,
    remitente_verificado = .mruta_reply_verificado(remitente$reply_to, dominios),
    contactos = list(importados = res_contactos$importados, efectivos = res_contactos$efectivos,
                     con_enlace = res_contactos$con_enlace, respondieron = res_contactos$respondieron,
                     leido_en = res_contactos$leido_en,
                     se_cargan = res_contactos$efectivos - length(unlist(fuera)),
                     sin_decidir = length(fuera$sin_decidir), otro_publico = length(fuera$otro_publico),
                     rechazaron = length(fuera$rechazo),
                     no_contactar = length(fuera$no_contactar)),
    cuenta = cuenta,
    encuesta = list(plataforma = res_contactos$enlace_plataforma, formulario = res_contactos$enlace_formulario,
                    perfil = .mruta_txt((.cmail_enlace_kobo_of(store) %||% list())$perfil),
                    nombre = res_contactos$enlace_formulario_nombre, variable = res_contactos$enlace_variable,
                    url = res_contactos$enlace_url,
                    # La encuesta con que se lee quién respondió, resuelta como en Seguimiento (elegida en "Quién
                    # respondió", el formulario de Kobo o la última lectura).
                    survey_id = .mseg_encuesta_de(cfg, cid, store)),
    reglas = list(control_activo = isTRUE(reglas$control$activo), control_personas = reglas$control$personas,
                  control_etiqueta = reglas$control$etiqueta, control_desfasado = isTRUE(reglas$control$desfasado),
                  siempre_personas = reglas$siempre$personas, reciben_invitacion = reglas$reciben_invitacion),
    carga = carga,
    carga_desfasada = .metq_carga_desfasada(session, campaign, store, carga),
    envios = envios,
    # Fin previsto del campo de este público: un envío posterior llega con la encuesta cerrada.
    cierre = format(.cmfc_cierre(session, .cmail_one(campaign$actor)) %||% ""),
    # Quienes entraron a la lista cuando la invitación ya había salido (collection_mail_ingresos.R).
    ingresos = if (es_mc) .ming_publico(.ming_estado(session, campaign, store, reglas_cfg, fuera, previas, .ming_salio_en(envios[[1L]]),
                                                     if (conectado && isTRUE(red)) key)),
    aprobacion = if (is.null(apr)) NULL else list(estado = apr$estado, aprobado_en = apr$aprobado_en),
    prueba = prueba,
    seguimiento = list(tag = .metq_respondio(session, campaign, cfg$tag), ultima_at = .mseg_chr(cfg$ultima_at),
                       archivar = isTRUE(cfg$archivar))
  )
}
