# =============================================================================
# Material de campo › Correo › Origen › Reglas: "Siempre reciben" y "Grupo de
# control" (ADR 0155 §5, checklist de construcción 2026-12-01, ítem 11).
#
# Siempre reciben. Personas que reciben todos los envíos aunque hayan
# respondido. Se declaran por campaña con códigos o correos separados por coma.
# Cada entrada se busca en la lista importada por identificador: un correo
# contra el correo de la persona y un código contra el valor exacto de alguna
# columna de la lista. Una entrada que no se encuentra, o que calza con más de
# una persona, no se descarta en silencio: se devuelve con su causa. En la
# práctica, "Quién respondió" no les pone la etiqueta "Respondió" ni las
# archiva, así cada recordatorio les llega igual; en los contactos siguen
# marcadas como que respondieron.
#
# Grupo de control. Una parte sorteada del público que no recibe nada, para
# comparar su tasa de respuesta con la del resto. El sorteo es por campaña,
# con semilla y reproducible (el mismo de la prueba de horarios,
# `.mph_sortear`): entre las personas efectivas de la lista, sin las de
# "Siempre reciben". El porcentaje va de 5 a 50, en pasos de 5. Cada persona
# conserva su grupo; volver a sortear se pide explícitamente.
#   - Mailchimp: la carga de la audiencia sube a todos y etiqueta al grupo con
#     "Grupo de control, <etiqueta del público>"; cada borrador excluye esa
#     etiqueta (invitación y recordatorios).
#   - audiencia.csv (importación a mano): el grupo no entra al archivo.
#   - Monitoreo (decisión de Gonzalo, 06.12): el grupo sigue dentro del
#     denominador del avance, porque es parte del universo del estudio, y se
#     muestra como un segmento propio para comparar su tasa de respuesta.
#
# Configuración sin correos en `s$mail_seguimiento$reglas[[campaign_id]]`
# (viaja en el .pulso). Los datos por persona viven en el store de contactos
# de la campaña (datos personales, fuera de state.rds):
#   store$siempre_entradas  chr   lo escrito, tal cual (sin vacíos)
#   store$siempre_reciben   chr   claves (correo en minúscula) encontradas
#   store$grupo_control     chr   claves del grupo de control vigente
#   store$control_historico chr   claves que alguna vez estuvieron en el grupo
#                                 (para quitarles la etiqueta si salen)
# =============================================================================

.MREG_ETIQUETA_CONTROL <- "Grupo de control"
.MREG_PCT_MIN <- 5L
.MREG_PCT_MAX <- 50L
.MREG_PCT_DEFAULT <- 20L
.MREG_ENTRADAS_MAX <- 500L

.mreg_default <- function() {
  list(siempre_activo = FALSE, control_activo = FALSE, porcentaje = .MREG_PCT_DEFAULT,
       semilla = NA_integer_, sorteado_en = "", etiquetado_en = "")
}

.mreg_cfg <- function(cfg, campaign_id) {
  x <- (cfg$reglas %||% list())[[campaign_id]]
  base <- .mreg_default()
  if (!is.list(x)) return(base)
  for (k in names(base)) if (is.null(x[[k]])) x[[k]] <- base[[k]]
  x
}

.mreg_put <- function(sid, campaign_id, r) {
  cfg <- .mseg_get(sid)
  if (!is.list(cfg$reglas)) cfg$reglas <- list()
  cfg$reglas[[campaign_id]] <- r
  .mseg_put(sid, cfg)
}

.mreg_bad <- function(msg) stop_api(422, "E_COLLECTION_MAIL_REGLAS_INPUT", msg)

# Campaña de Mailchimp del proyecto por id; las reglas se aplican sólo ahí.
.mreg_campana <- function(session, campaign_id) {
  id <- .mseg_chr(campaign_id)
  hit <- Filter(function(c) identical(c$campaign_id, id), .mseg_campanas_mc(session))
  if (!length(hit)) {
    stop_api(404, "E_COLLECTION_MAIL_REGLAS_CAMPANA",
             "Las reglas de destinatarios se aplican en las campañas de Mailchimp del estudio.")
  }
  hit[[1]]
}

# Etiqueta del grupo de control de una campaña: una por público, así una
# persona que figura en dos públicos no queda de control en ambos.
.mreg_etiqueta_control <- function(session, campaign) {
  .metq_recortar(paste(.MREG_ETIQUETA_CONTROL, .metq_publico(session, campaign), sep = .METQ_SEPARADOR))
}

# ---- siempre reciben ----------------------------------------------------------------

#' Separa lo escrito en entradas: coma, punto y coma o salto de línea. Puro.
#' @keywords internal
.mreg_entradas <- function(texto) {
  v <- unlist(strsplit(paste(as.character(unlist(texto %||% "")), collapse = ","), "[,;\n\r]+"))
  v <- trimws(v)
  unique(v[nzchar(v)])
}

#' Busca cada entrada en la lista por identificador. Puro.
#'
#' Un correo se busca contra el correo de las personas efectivas; un código,
#' contra el valor exacto (sin distinguir mayúsculas) de las columnas de la
#' lista, sólo en filas efectivas.
#' @return list(claves, encontradas, no_encontradas, ambiguas): claves en
#'   minúscula; las otras tres son las entradas tal como se escribieron.
#' @keywords internal
.mreg_resolver_siempre <- function(store, entradas) {
  fr <- .cmail_contact_frame(store)
  efectivas <- fr$key[fr$efectivo]
  cols <- .cmail_control_candidates(store)
  claves <- character(0); no <- character(0); amb <- character(0); ok <- character(0)
  for (e in entradas) {
    if (grepl("@", e, fixed = TRUE)) {
      k <- tolower(e)
      if (k %in% efectivas) { claves <- c(claves, k); ok <- c(ok, e) } else no <- c(no, e)
      next
    }
    hit <- rep(FALSE, fr$n)
    for (col in cols) hit <- hit | (toupper(.cmail_value(store$rows[[col]])) == toupper(e))
    hit[is.na(hit)] <- FALSE
    k <- unique(fr$key[hit & fr$efectivo])
    if (length(k) == 1L) { claves <- c(claves, k); ok <- c(ok, e) }
    else if (length(k) > 1L) amb <- c(amb, e)
    else no <- c(no, e)
  }
  list(claves = unique(claves), encontradas = ok, no_encontradas = no, ambiguas = amb)
}

# Claves vigentes de "Siempre reciben" de un store (vacío si no hay).
.mreg_siempre_claves <- function(store) as.character(store$siempre_reciben %||% character(0))

# Correos del grupo de control vigente de un store.
.mreg_control_claves <- function(store) as.character(store$grupo_control %||% character(0))

# ---- grupo de control ---------------------------------------------------------------

# Personas que entran al sorteo: efectivas, sin las de "Siempre reciben".
# Se sortean por su correo (la clave estable de la lista; no todas tienen enlace).
.mreg_personas_sorteo <- function(store) {
  fr <- .cmail_contact_frame(store)
  setdiff(unique(fr$key[fr$efectivo]), .mreg_siempre_claves(store))
}

#' Cuántas personas quedan en el grupo de control con n y un porcentaje. Puro.
#' @keywords internal
.mreg_tamano_control <- function(n, porcentaje) as.integer(round(n * porcentaje / 100))

#' Sorteo del grupo de control de una campaña. Puro y reproducible.
#' @return chr claves del grupo de control.
#' @keywords internal
.mreg_sortear_control <- function(claves, porcentaje, semilla, campaign_id) {
  if (!length(claves)) return(character(0))
  p <- porcentaje / 100
  g <- .mph_sortear(claves, semilla, paste0("control|", campaign_id), grupos = c("control", "envio"), proporcion = c(p, 1 - p))
  claves[g == "control"]
}

# ---- estado ----------------------------------------------------------------------

.mreg_estado_de <- function(session, campaign, r, cuenta = NULL) {
  store <- .cmail_recipients_load(session, campaign$campaign_id)
  fr <- if (is.null(store)) NULL else .cmail_contact_frame(store)
  efectivos <- if (is.null(fr)) 0L else as.integer(sum(fr$efectivo))
  siempre <- if (is.null(store)) character(0) else .mreg_siempre_claves(store)
  entradas <- if (is.null(store)) character(0) else as.character(store$siempre_entradas %||% character(0))
  res <- if (is.null(store) || !length(entradas)) list(no_encontradas = character(0), ambiguas = character(0))
         else .mreg_resolver_siempre(store, entradas)
  control <- if (is.null(store)) character(0) else .mreg_control_claves(store)
  en_sorteo <- if (is.null(store)) 0L else length(.mreg_personas_sorteo(store))
  n_control <- if (isTRUE(r$control_activo)) length(control) else 0L
  cuenta <- cuenta %||% .cmail_cuenta_de(session, campaign, store, r)
  # Un control sorteado antes de cambiar la lista o "Siempre reciben" ya no calza.
  desfasado <- isTRUE(r$control_activo) && nzchar(r$sorteado_en) &&
    (length(setdiff(control, if (is.null(fr)) character(0) else fr$key[fr$efectivo])) > 0L || any(control %in% siempre))
  list(
    campaign_id = campaign$campaign_id,
    contactos = !is.null(store),
    efectivos = efectivos,
    siempre = list(
      activo = isTRUE(r$siempre_activo),
      # Las entradas son códigos o correos: datos de la persona, pero la app es
      # local y quien las escribió las vuelve a ver para corregirlas.
      entradas = I(entradas),
      personas = if (isTRUE(r$siempre_activo)) length(siempre) else 0L,
      no_encontradas = I(res$no_encontradas),
      ambiguas = I(res$ambiguas)
    ),
    control = list(
      activo = isTRUE(r$control_activo),
      porcentaje = as.integer(r$porcentaje),
      semilla = if (is.na(r$semilla)) NULL else as.integer(r$semilla),
      sorteado_en = .mseg_chr(r$sorteado_en),
      etiquetado_en = .mseg_chr(r$etiquetado_en),
      etiqueta = .mreg_etiqueta_control(session, campaign),
      en_sorteo = as.integer(en_sorteo),
      previstas = .mreg_tamano_control(en_sorteo, r$porcentaje),
      personas = as.integer(n_control),
      desfasado = isTRUE(desfasado)
    ),
    cuenta = cuenta,
    reciben_invitacion = as.integer(cuenta$reciben %||% 0L)
  )
}

#' `GET /api/recopiladores/mail-reglas`: reglas de una campaña.
#' @keywords internal
collection_mail_reglas_estado <- function(sid, campaign_id) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  campaign <- .mreg_campana(session, campaign_id)
  c(list(ok = TRUE), .mreg_estado_de(session, campaign, .mreg_cfg(.mseg_get(sid), campaign$campaign_id)))
}

#' `PUT /api/recopiladores/mail-reglas`: switches, entradas y porcentaje.
#'
#' Apagar el grupo de control lo vacía (las personas vuelven a recibir); el
#' porcentaje no se cambia con un grupo ya sorteado: se vuelve a sortear.
#' @keywords internal
collection_mail_reglas_put <- function(sid, campaign_id, siempre_activo = NULL, siempre = NULL,
                                       control_activo = NULL, porcentaje = NULL) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  campaign <- .mreg_campana(session, campaign_id)
  id <- campaign$campaign_id
  r <- .mreg_cfg(.mseg_get(sid), id)
  store <- .cmail_recipients_load(session, id)
  necesita_lista <- function() {
    if (is.null(store)) {
      stop_api(409, "E_COLLECTION_MAIL_REGLAS_SIN_LISTA", "Importa primero la lista de contactos de la campaña.")
    }
  }
  if (!is.null(porcentaje)) {
    v <- suppressWarnings(as.integer(unlist(porcentaje)[1]))
    if (is.na(v) || v < .MREG_PCT_MIN || v > .MREG_PCT_MAX || v %% 5L != 0L) {
      .mreg_bad("El porcentaje del grupo de control va de 5 a 50, en pasos de 5.")
    }
    if (v != r$porcentaje && nzchar(r$sorteado_en)) {
      stop_api(409, "E_COLLECTION_MAIL_REGLAS_SORTEADO",
               "El grupo de control ya se eligió: para cambiar el porcentaje, elígelo de nuevo.")
    }
    r$porcentaje <- v
  }
  if (!is.null(siempre)) {
    necesita_lista()
    entradas <- .mreg_entradas(siempre)
    if (length(entradas) > .MREG_ENTRADAS_MAX) .mreg_bad("\"Siempre reciben\" admite hasta 500 códigos o correos.")
    store$siempre_entradas <- entradas
  }
  if (!is.null(siempre_activo)) {
    if (isTRUE(siempre_activo)) necesita_lista()
    r$siempre_activo <- isTRUE(siempre_activo)
  }
  if (!is.null(store)) {
    res <- .mreg_resolver_siempre(store, as.character(store$siempre_entradas %||% character(0)))
    store$siempre_reciben <- if (isTRUE(r$siempre_activo)) res$claves else NULL
  }
  if (!is.null(control_activo)) {
    if (isTRUE(control_activo)) necesita_lista()
    r$control_activo <- isTRUE(control_activo)
    if (!r$control_activo) {
      # Apagar devuelve a todos al envío; la etiqueta se quita en la próxima carga.
      if (!is.null(store)) store$grupo_control <- NULL
      r$sorteado_en <- ""; r$semilla <- NA_integer_; r$etiquetado_en <- ""
    }
  }
  if (!is.null(store)) {
    .cmail_recipients_save(session, id, store)
    .cmail_contactos_touch(sid)
  }
  .mreg_put(sid, id, r)
  collection_mail_reglas_estado(sid, id)
}

#' `POST /api/recopiladores/mail-reglas/sortear`: grupo de control con semilla.
#' @keywords internal
collection_mail_reglas_sortear <- function(sid, campaign_id, semilla = NULL, rehacer = FALSE) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  campaign <- .mreg_campana(session, campaign_id)
  id <- campaign$campaign_id
  r <- .mreg_cfg(.mseg_get(sid), id)
  if (!isTRUE(r$control_activo)) {
    stop_api(409, "E_COLLECTION_MAIL_REGLAS_INACTIVO", "Activa primero el grupo de control.")
  }
  if (nzchar(r$sorteado_en) && !isTRUE(rehacer)) {
    stop_api(409, "E_COLLECTION_MAIL_REGLAS_SORTEADO",
             "El grupo de control ya se eligió y cada persona conserva su grupo.")
  }
  store <- .cmail_recipients_load(session, id)
  if (is.null(store)) stop_api(409, "E_COLLECTION_MAIL_REGLAS_SIN_LISTA", "Importa primero la lista de contactos de la campaña.")
  semilla <- suppressWarnings(as.integer(unlist(semilla %||% format(Sys.Date(), "%Y%m%d"))[1]))
  if (is.na(semilla) || semilla < 1L) .mreg_bad("La semilla es un número entero positivo.")
  personas <- .mreg_personas_sorteo(store)
  if (length(personas) < 2L) {
    stop_api(409, "E_COLLECTION_MAIL_REGLAS_SIN_PERSONAS",
             "La lista no tiene personas suficientes para elegir un grupo de control.")
  }
  control <- .mreg_sortear_control(personas, r$porcentaje, semilla, id)
  store$grupo_control <- control
  store$control_historico <- unique(c(as.character(store$control_historico %||% character(0)), control))
  .cmail_recipients_save(session, id, store)
  .cmail_contactos_touch(sid)
  r$semilla <- semilla
  r$sorteado_en <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  r$etiquetado_en <- ""
  .mreg_put(sid, id, r)
  collection_mail_reglas_estado(sid, id)
}

# ---- lo que leen los demás flujos -----------------------------------------------------

#' Etiqueta del grupo de control que un borrador debe excluir, o NULL si la
#' campaña no tiene grupo. Falla si el grupo se sorteó y aún no se marcó en
#' Mailchimp: el borrador le llegaría al grupo.
#' @keywords internal
.mreg_exclusion_borrador <- function(sid, campaign) {
  r <- .mreg_cfg(.mseg_get(sid), campaign$campaign_id)
  if (!isTRUE(r$control_activo)) return(NULL)
  if (!nzchar(r$sorteado_en)) {
    stop_api(409, "E_COLLECTION_MAIL_REGLAS_SIN_SORTEO",
             "La campaña tiene el grupo de control activo pero sin seleccionar: selecciónalo en Preparación › Reglas o apágalo.")
  }
  # Un grupo que ya no calza (alguien pasó a "Siempre reciben" o salió de la
  # lista) excluiría a quien debe recibir: se vuelve a sortear antes del borrador.
  if (isTRUE(.mreg_estado_de(session_get(sid), campaign, r)$control$desfasado)) {
    stop_api(409, "E_COLLECTION_MAIL_REGLAS_DESFASADO",
             "El grupo de control se seleccionó al azar antes del último cambio de la lista o de \"Siempre reciben\": vuelve a seleccionarlo en Preparación › Reglas y carga otra vez la audiencia.")
  }
  if (!nzchar(r$etiquetado_en) || r$etiquetado_en < r$sorteado_en) {
    stop_api(409, "E_COLLECTION_MAIL_REGLAS_SIN_ETIQUETA",
             "El grupo de control se seleccionó al azar después de la última carga de la audiencia: vuelve a cargarla para marcarlo en Mailchimp.")
  }
  .mreg_etiqueta_control(session_get(sid), campaign)
}

#' Insumo de la carga de audiencia: a quién poner y a quién quitar la etiqueta
#' del grupo de control. @keywords internal
.mreg_insumo_audiencia <- function(sid, session, campaign) {
  r <- .mreg_cfg(.mseg_get(sid), campaign$campaign_id)
  store <- .cmail_recipients_load(session, campaign$campaign_id)
  control <- if (isTRUE(r$control_activo) && nzchar(r$sorteado_en)) .mreg_control_claves(store) else character(0)
  historico <- as.character(store$control_historico %||% character(0))
  if (!length(control) && !length(historico)) return(NULL)
  list(etiqueta = .mreg_etiqueta_control(session, campaign), poner = control, quitar = setdiff(historico, control),
       sorteado_en = .mseg_chr(r$sorteado_en))
}

#' Al cosechar la carga: deja constancia de que el grupo quedó marcado.
#' @keywords internal
.mreg_marcar_etiquetado <- function(sid, campaign_id, sorteado_en) {
  r <- .mreg_cfg(.mseg_get(sid), campaign_id)
  if (!identical(.mseg_chr(r$sorteado_en), .mseg_chr(sorteado_en))) return(invisible(FALSE))
  r$etiquetado_en <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  .mreg_put(sid, campaign_id, r)
  invisible(TRUE)
}

#' Quita personas de una etiqueta en lotes (worker). @keywords internal
.mreg_untag_emails <- function(key, list_id, tag_id, emails) {
  if (!length(emails)) return(0L)
  quitados <- 0L
  for (chunk in split(emails, ceiling(seq_along(emails) / .MC_BATCH))) {
    body <- .mc_call("POST", sprintf("/lists/%s/segments/%s", list_id, tag_id), key,
                     body = list(members_to_remove = as.list(unname(chunk))))
    quitados <- quitados + as.integer(body$total_removed %||% 0L)
  }
  quitados
}

#' Paso del worker de la carga: marca y desmarca el grupo de control.
#' @keywords internal
.mreg_etiquetar_run <- function(key, list_id, control, report = function(...) invisible(NULL)) {
  if (is.null(control)) return(NULL)
  report("tag", percent = 99, message = sprintf("Mailchimp: etiquetando \"%s\"...", control$etiqueta))
  tag_id <- .mc_tag_id(key, list_id, control$etiqueta)
  puestos <- .mc_tag_emails(key, list_id, tag_id, unique(control$poner))
  quitados <- .mreg_untag_emails(key, list_id, tag_id, unique(control$quitar))
  list(etiqueta = control$etiqueta, etiquetados = puestos$added, quitados = quitados)
}

#' Filas de audiencia.csv sin el grupo de control (importación a mano): no hay
#' etiqueta que excluir, así que el grupo no entra al archivo.
#' @return `resolved` con `rows` y `counts$valid` ajustados y `counts$control`.
#' @keywords internal
.mreg_resolved_sin_control <- function(sid, campaign, store, resolved) {
  r <- .mreg_cfg(.mseg_get(sid), campaign$campaign_id)
  control <- if (isTRUE(r$control_activo) && nzchar(r$sorteado_en)) .mreg_control_claves(store) else character(0)
  if (!length(control)) return(resolved)
  rows <- resolved$rows
  fuera <- tolower(resolved$email[rows]) %in% control
  resolved$rows <- rows[!fuera]
  resolved$counts$valid <- length(resolved$rows)
  resolved$counts$control <- sum(fuera)
  resolved
}

#' Tokens del grupo de control y del resto en todas las campañas de Mailchimp,
#' para que Monitoreo lea el grupo como segmento propio. Sin correos.
#' @return chr tokens (los de la campaña con grupo sorteado), o vacío.
#' @keywords internal
collection_mail_reglas_tokens_control <- function(session) {
  cfg <- session$mail_seguimiento
  if (!is.list(cfg) || !is.list(cfg$reglas)) return(character(0))
  out <- character(0)
  for (c in .mseg_campanas_mc(session)) {
    r <- .mreg_cfg(cfg, c$campaign_id)
    if (!isTRUE(r$control_activo) || !nzchar(.mseg_chr(r$sorteado_en))) next
    store <- .cmail_recipients_load(session, c$campaign_id)
    if (is.null(store)) next
    tk <- store$tokens %||% character(0)
    k <- intersect(.mreg_control_claves(store), names(tk))
    out <- c(out, unname(tk[k]))
  }
  unique(out)
}
