# =============================================================================
# Material de campo › Correo: etiquetas de Mailchimp de cada campaña.
#
# Una audiencia de Mailchimp guarda un solo contacto por correo y el envío se dirige a una etiqueta. Mientras la
# etiqueta fue solo el nombre del público, tres cosas se mezclaban en una misma audiencia: las rondas de un público,
# dos estudios con un público del mismo nombre y quienes salieron de la lista después de cargarla. Aquí se decide:
#
#   - el nombre de la etiqueta: estudio, público y ronda ("Autoevaluación 2026, Docentes, ronda 2"), y el de
#     "Respondió", que lleva la misma cola para que responder una encuesta no excluya de otra;
#   - a quiénes se carga: la lista efectiva, sin quien figura en otro público y no tiene decidido cuál recibe;
#   - la etiqueta exacta: la carga agrega a quienes faltan y retira a quienes ya no están en la lista;
#   - qué cambió desde la última carga, persona por persona y campo por campo.
#
# La etiqueta anterior no se borra. Mientras un borrador creado antes la use para excluir a quienes respondieron, la
# lectura de respuestas sigue poniendo las dos.
#
# Lo que identifica personas (última carga y decisión de público) vive en el almacén de contactos de la campaña,
# nunca en state.rds.
# =============================================================================

.METQ_MAX <- 100L          # largo máximo del nombre de una etiqueta en Mailchimp
# Sin comas: Mailchimp y la lectura de Monitoreo separan con coma varias etiquetas de un envío.
.METQ_SEPARADOR <- " / "
.METQ_MUESTRA <- 200L      # correos que se muestran de cada grupo

.metq_recortar <- function(x) {
  if (nchar(x) <= .METQ_MAX) return(x)
  # Dos nombres largos que empiezan igual no pueden quedar en la misma etiqueta.
  marca <- substr(digest::digest(x, algo = "sha1"), 1L, 6L)
  paste0(trimws(substr(x, 1L, .METQ_MAX - 7L)), " ", marca)
}

.metq_sin_comas <- function(x) trimws(gsub("[[:space:]]*,[[:space:]]*", " ", x))

# Nombre sin recortar de la etiqueta de una campaña: estudio, público y ronda.
.metq_nombre <- function(session, campaign) {
  rel <- tryCatch(.macr_relacion_de_correo(session, .mcamp_registry(session), campaign$campaign_id), error = function(e) NULL)
  estudio <- tryCatch(.limpieza_estudio_nombre(session), error = function(e) NULL)
  publico <- .mseg_publico(campaign)
  partes <- c(.mseg_chr(estudio), publico, if (!is.null(rel) && isTRUE(rel$ronda >= 1L)) sprintf("ronda %d", as.integer(rel$ronda)))
  paste(.metq_sin_comas(partes[nzchar(partes)]), collapse = .METQ_SEPARADOR)
}

#' Etiqueta del público de una campaña en Mailchimp, única dentro del proyecto.
#' @keywords internal
.metq_publico <- function(session, campaign) {
  nombre <- .metq_nombre(session, campaign)
  otras <- Filter(function(c) !identical(c$campaign_id, campaign$campaign_id), .mseg_campanas_mc(session))
  iguales <- Filter(function(c) identical(.metq_nombre(session, c), nombre), otras)
  if (length(iguales)) {
    # Dos campañas sin ronda para el mismo público: las distingue su nombre y, si también es igual, su id.
    mismo <- any(vapply(iguales, function(c) identical(.mseg_chr(c$name), .mseg_chr(campaign$name)), NA))
    nombre <- paste(nombre, if (mismo) campaign$campaign_id else .metq_sin_comas(.mseg_chr(campaign$name)), sep = .METQ_SEPARADOR)
  }
  .metq_recortar(nombre)
}

#' Etiqueta de quienes respondieron la encuesta de una campaña. `base` es la palabra que elige la persona
#' ("Respondió"). Una etiqueta que ya trae la cola de la campaña se devuelve igual.
#' @keywords internal
.metq_respondio <- function(session, campaign, base = NULL) {
  base <- .mseg_chr(base, .MC_TAG_DEFAULT)
  if (!nzchar(base)) base <- .MC_TAG_DEFAULT
  cola <- .metq_publico(session, campaign)
  if (endsWith(base, paste0(.METQ_SEPARADOR, cola)) || identical(base, .metq_recortar(paste(base, cola, sep = .METQ_SEPARADOR)))) return(base)
  completa <- paste(base, cola, sep = .METQ_SEPARADOR)
  # Una base ya recortada termina en la marca de la completa: se reconoce por la de la palabra por defecto.
  por_defecto <- .metq_recortar(paste(.MC_TAG_DEFAULT, cola, sep = .METQ_SEPARADOR))
  if (identical(base, por_defecto)) return(base)
  .metq_recortar(completa)
}

#' Etiquetas de "Respondió" que excluyen los borradores ya creados de la campaña y no son la vigente. Un borrador sin
#' ese dato es anterior a este archivo y excluye la palabra sola.
#' @keywords internal
.metq_respondio_previas <- function(cfg, campaign_id, base, vigente) {
  base <- .mseg_chr(base, .MC_TAG_DEFAULT)
  out <- character(0)
  propios <- Filter(function(r) identical(.mseg_chr(r$campaign_id), campaign_id) && identical(.mseg_chr(r$kind), "recordatorio"),
                    cfg$envios_mc %||% list())
  for (r in propios) out <- c(out, if (nzchar(.mseg_chr(r$excluye))) .mseg_chr(r$excluye) else base)
  # Borradores guardados antes de que existiera el registro de envíos.
  if (!length(propios) && length((.mruta_de(cfg, campaign_id))$borradores %||% list())) out <- c(out, base)
  setdiff(unique(out), vigente)
}

# ---- un correo en dos públicos ------------------------------------------------------------------------------------

.metq_claves <- function(store) {
  if (is.null(store)) return(character(0))
  fr <- .cmail_contact_frame(store)
  fr$key[fr$efectivo]
}

# Dos campañas son de públicos distintos cuando su actor es otro. Sin actor en las dos, cuando llevan a encuestas
# distintas: dos envíos de la misma encuesta a las mismas personas no son dos públicos.
.metq_otro_publico <- function(a, b, store_a, store_b) {
  ka <- .mseg_chr(a$actor); kb <- .mseg_chr(b$actor)
  if (nzchar(ka) && nzchar(kb)) return(!identical(.monitoreo_actor_key(ka), .monitoreo_actor_key(kb)))
  ua <- .mseg_chr((store_a$enlace %||% list())$url); ub <- .mseg_chr((store_b$enlace %||% list())$url)
  nzchar(ua) && nzchar(ub) && !identical(ua, ub)
}

#' Correos de la campaña que también están en la lista de otro público del proyecto, con el público elegido.
#' @return data.frame(correo, publico, elegido, otros) con una fila por correo; `otros` es una lista con los demás
#'   públicos y `elegido` está vacío si falta decidir.
#' @keywords internal
.metq_compartidos <- function(session, campaign, store = NULL) {
  vacio <- data.frame(correo = character(0), publico = character(0), elegido = character(0), stringsAsFactors = FALSE)
  vacio$otros <- list()
  store <- store %||% .cmail_recipients_load(session, campaign$campaign_id)
  propias <- .metq_claves(store)
  if (!length(propias)) return(vacio)
  otros <- list()
  elegido <- .metq_elegidos(store)
  for (c in .mseg_campanas_mc(session)) {
    if (identical(c$campaign_id, campaign$campaign_id)) next
    st <- .cmail_recipients_load(session, c$campaign_id)
    if (is.null(st) || !.metq_otro_publico(campaign, c, store, st)) next
    comunes <- intersect(propias, .metq_claves(st))
    for (k in comunes) otros[[k]] <- unique(c(otros[[k]], .mseg_publico(c)))
    # La decisión se guarda en las dos listas: vale la de cualquiera.
    de_ahi <- .metq_elegidos(st)
    faltan <- setdiff(intersect(names(de_ahi), comunes), names(elegido))
    elegido <- c(elegido, de_ahi[faltan])
  }
  if (!length(otros)) return(vacio)
  correos <- propias[propias %in% names(otros)]
  publico <- .mseg_publico(campaign)
  el <- unname(elegido[correos]); el[is.na(el)] <- ""
  # Una decisión por un público que ya no tiene a la persona deja de valer.
  posibles <- lapply(correos, function(k) c(publico, otros[[k]]))
  vale <- vapply(seq_along(correos), function(i) el[[i]] %in% posibles[[i]], NA)
  el[!vale] <- ""
  out <- data.frame(correo = correos, publico = publico, elegido = el, stringsAsFactors = FALSE)
  out$otros <- unname(otros[correos])
  out
}

#' Correos de la campaña que están en la lista de otro público y ahí todavía no respondieron.
#' @keywords internal
.metq_pendientes_en_otro_publico <- function(session, campaign, store = NULL) {
  store <- store %||% .cmail_recipients_load(session, campaign$campaign_id)
  propias <- .metq_claves(store)
  out <- character(0)
  for (c in .mseg_campanas_mc(session)) {
    if (identical(c$campaign_id, campaign$campaign_id)) next
    st <- .cmail_recipients_load(session, c$campaign_id)
    if (is.null(st) || !.metq_otro_publico(campaign, c, store, st)) next
    marcas <- st$respondio %||% logical(0)
    out <- c(out, setdiff(intersect(propias, .metq_claves(st)), tolower(names(marcas)[vapply(marcas, isTRUE, NA)])))
  }
  unique(out)
}

.metq_elegidos <- function(store) {
  x <- store$publico_elegido
  if (is.character(x) && length(x) && !is.null(names(x))) x else stats::setNames(character(0), character(0))
}

#' Guarda qué público recibe cada correo repetido (`PUT .../audience/publico`). `decisiones`: lista de
#' {correo, publico}; un público vacío deja la decisión pendiente.
#' @keywords internal
collection_mail_publico_elegido_put <- function(sid, campaign_id, decisiones) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  campaign <- .mc_mailchimp_campaign(session, campaign_id)
  comp <- .metq_compartidos(session, campaign)
  cambios <- stats::setNames(character(0), character(0))
  for (d in decisiones %||% list()) {
    correo <- tolower(.mseg_chr(d$correo)); publico <- .mseg_chr(d$publico)
    i <- match(correo, comp$correo)
    if (is.na(i)) stop_api(422, "E_COLLECTION_MAIL_PUBLICO_ELEGIDO", "Uno de los correos ya no está en dos públicos. Vuelve a abrir la carga.")
    if (nzchar(publico) && !(publico %in% c(comp$publico[[i]], comp$otros[[i]]))) {
      stop_api(422, "E_COLLECTION_MAIL_PUBLICO_ELEGIDO", sprintf("\"%s\" no es uno de los públicos de esa persona.", publico))
    }
    cambios[[correo]] <- publico
  }
  if (length(cambios)) {
    for (c in .mseg_campanas_mc(session)) {
      st <- .cmail_recipients_load(session, c$campaign_id)
      suyos <- intersect(names(cambios), .metq_claves(st))
      if (is.null(st) || !length(suyos)) next
      x <- .metq_elegidos(st)
      x[suyos] <- cambios[suyos]
      st$publico_elegido <- x[nzchar(x)]
      .cmail_recipients_save(session, c$campaign_id, st)
    }
    .cmail_contactos_touch(sid)
  }
  collection_mail_audiencia_cambios(sid, campaign_id, red = FALSE)
}

# ---- a quiénes se carga -------------------------------------------------------------------------------------------

#' De estos correos de la campaña, los que no se cargan y por qué.
#' @return list(no_contactar, sin_decidir, otro_publico, rechazo), sin repetir a nadie.
#' @keywords internal
.metq_fuera <- function(session, campaign, claves, store = NULL) {
  store <- store %||% .cmail_recipients_load(session, campaign$campaign_id)
  sin_contacto <- intersect(claves, .mnoc_claves(store))
  claves <- setdiff(claves, sin_contacto)
  comp <- .metq_compartidos(session, campaign, store)
  sin <- comp$correo[!nzchar(comp$elegido)]
  otro <- comp$correo[nzchar(comp$elegido) & comp$elegido != comp$publico]
  fuera <- list(no_contactar = sin_contacto, sin_decidir = intersect(claves, sin), otro_publico = intersect(claves, otro))
  fuera$rechazo <- intersect(claves, setdiff(.metq_rechazos(session, campaign), unlist(fuera)))
  fuera
}

#' Separa de la audiencia armada (`.mc_audience_build()`) a quienes no se cargan.
#' @return `aud` con las filas que se cargan y `fuera`, lo de `.metq_fuera()`.
#' @keywords internal
.metq_filtrar <- function(session, campaign, aud) {
  claves <- tolower(aud$emails)
  fuera <- .metq_fuera(session, campaign, claves)
  ok <- !(claves %in% unlist(fuera, use.names = FALSE))
  aud$emails <- aud$emails[ok]
  aud$merge <- lapply(aud$merge, function(v) v[ok])
  aud$n <- sum(ok)
  aud$fuera <- fuera
  aud
}

# Correos con los que la persona está en la etiqueta: el de la lista y su correo personal ya cargado.
.metq_personales <- function(store, emails) {
  sc <- store$segundo_correo
  if (!is.data.frame(sc) || !nrow(sc)) return(character(0))
  tolower(sc$correo[sc$brazo == "personal" & sc$estado == "cargado" & sc$clave %in% tolower(emails)])
}

# Quienes ya respondieron según lo leído en la app: esta campaña y las demás rondas de su público.
.metq_ya_respondieron <- function(session, campaign, store, emails) {
  marcas <- store$respondio %||% logical(0)
  propias <- tolower(names(marcas)[vapply(marcas, isTRUE, NA)])
  otras <- as.character(.cmail_respondieron_en_otras_rondas(session, campaign$campaign_id, store))
  setdiff(intersect(tolower(emails), unique(c(propias, otras))), .mreg_siempre_claves(store))
}

# ---- etiqueta exacta en Mailchimp ---------------------------------------------------------------------------------

#' Correos suscritos que tienen una etiqueta, en minúsculas.
#' @keywords internal
.metq_miembros <- function(key, list_id, tag_id) {
  out <- character(0); offset <- 0L
  repeat {
    body <- .mc_call("GET", sprintf("/lists/%s/segments/%s/members", list_id, tag_id), key,
                     query = list(count = .MC_MEMBERS_PAGE, offset = offset, fields = "members.email_address,total_items"))
    members <- body$members %||% list()
    out <- c(out, tolower(vapply(members, function(m) as.character(m$email_address %||% "")[1], "")))
    offset <- offset + .MC_MEMBERS_PAGE
    if (!length(members) || offset >= as.integer(body$total_items %||% length(out))) break
  }
  unique(out[nzchar(out)])
}

#' Deja en la etiqueta exactamente a `emails`: agrega a todos y retira a quienes sobran.
#' @param conservar correos que no se retiran aunque no estén en `emails`.
#' @return lo de `.mc_tag_emails` más `retirados`.
#' @keywords internal
.metq_igualar <- function(key, list_id, tag_id, emails, conservar = character(0), report = NULL) {
  antes <- .metq_miembros(key, list_id, tag_id)
  res <- .mc_tag_emails(key, list_id, tag_id, emails, report = report)
  sobran <- setdiff(antes, tolower(c(emails, conservar)))
  if (length(sobran)) .mreg_untag_emails(key, list_id, tag_id, sobran)
  res$retirados <- length(sobran)
  res
}

# ---- qué cambió desde la última carga -----------------------------------------------------------------------------

#' Diferencias entre lo que se cargaría ahora y la última carga. Puro.
#' @param cargado list(etiqueta, emails, merge) guardado al terminar la carga, o NULL.
#' @return list(desfasada, entran, salen, campos = list(list(tag, nombre, personas)), etiqueta_anterior).
#' @keywords internal
.metq_diferencias <- function(cargado, aud, etiqueta) {
  if (!is.list(cargado)) return(NULL)
  ahora <- tolower(aud$emails); antes <- tolower(cargado$emails)
  comunes <- intersect(ahora, antes)
  i <- match(comunes, ahora); j <- match(comunes, antes)
  campos <- list()
  for (k in seq_along(aud$merge)) {
    tag <- names(aud$merge)[[k]]
    previo <- cargado$merge[[tag]]
    n <- if (is.null(previo)) sum(nzchar(aud$merge[[k]][i])) else sum(aud$merge[[k]][i] != previo[j])
    if (n > 0L) campos[[length(campos) + 1L]] <- list(tag = tag, nombre = aud$merge_names[[k]], personas = as.integer(n))
  }
  entran <- setdiff(ahora, antes); salen <- setdiff(antes, ahora)
  cambio_etiqueta <- !identical(.mseg_chr(cargado$etiqueta), etiqueta)
  list(desfasada = length(entran) > 0L || length(salen) > 0L || length(campos) > 0L || cambio_etiqueta,
       entran = entran, salen = salen, campos = campos,
       etiqueta_anterior = if (cambio_etiqueta) .mseg_chr(cargado$etiqueta) else "")
}

#' Guarda en los contactos lo que se acaba de cargar, para decir después qué cambió.
#' @keywords internal
.metq_registrar_cargado <- function(sid, campaign_id, etiqueta, emails, merge) {
  session <- session_get(sid)
  store <- .cmail_recipients_load(session, campaign_id)
  if (is.null(store)) return(invisible(NULL))
  store$primera_carga <- .ming_primera_carga(store, emails)
  store$cargado <- list(etiqueta = etiqueta, emails = emails, merge = merge)
  .cmail_recipients_save(session, campaign_id, store)
  .cmail_contactos_touch(sid)
  invisible(TRUE)
}

# La carga registrada ya no es la lista de hoy. Sin el detalle guardado (cargas anteriores a este archivo) decide la
# huella y la etiqueta.
.metq_carga_desfasada <- function(session, campaign, store, carga) {
  if (!is.list(carga)) return(FALSE)
  if (!identical(.mruta_txt(carga$tag), .metq_publico(session, campaign))) return(TRUE)
  if (!is.list(store$cargado)) return(!identical(.mruta_txt(carga$huella), .mruta_huella(store)))
  aud <- tryCatch(.metq_filtrar(session, campaign, .mc_audience_build(session, campaign)), error = function(e) NULL)
  if (is.null(aud)) return(TRUE)
  isTRUE(.metq_diferencias(store$cargado, aud, .metq_publico(session, campaign))$desfasada)
}

#' `GET /api/recopiladores/mail-sync/audience/cambios`: qué haría la carga antes de hacerla. Lleva correos: solo en la
#' app local.
#' @param red FALSE no consulta Mailchimp y compara solo con la última carga.
#' @keywords internal
collection_mail_audiencia_cambios <- function(sid, campaign_id = NULL, list_id = NULL, red = TRUE) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  campaign <- .mc_mailchimp_campaign(session, campaign_id)
  store <- .cmail_recipients_load(session, campaign$campaign_id)
  if (is.null(store)) stop_api(409, "E_COLLECTION_MAIL_SYNC_NO_RECIPIENTS", "Importa primero los destinatarios de la campaña.")
  aud <- .metq_filtrar(session, campaign, .mc_audience_build(session, campaign))
  etiqueta <- .metq_publico(session, campaign)
  d <- .metq_diferencias(store$cargado, aud, etiqueta)
  entran <- d$entran %||% tolower(aud$emails); salen <- d$salen %||% character(0)
  list_id <- .mc_text_arg(list_id %||% .mseg_get(sid)$list_id)
  leido <- FALSE
  if (isTRUE(red) && nzchar(list_id)) {
    key <- .connections_token_require("mailchimp", sid)
    tag_id <- .mc_tag_id(key, list_id, etiqueta, create = FALSE)
    en_mc <- if (is.null(tag_id)) character(0) else .metq_miembros(key, list_id, tag_id)
    entran <- setdiff(tolower(aud$emails), en_mc)
    salen <- setdiff(en_mc, c(tolower(aud$emails), .metq_personales(store, aud$emails)))
    leido <- TRUE
  }
  grupo <- function(v) list(personas = length(v), correos = I(utils::head(v, .METQ_MUESTRA)))
  comp <- .metq_compartidos(session, campaign, store)
  list(
    ok = TRUE, campaign_id = campaign$campaign_id, etiqueta = etiqueta, etiqueta_anterior = d$etiqueta_anterior %||% "",
    leido_en_mailchimp = leido, personas = as.integer(aud$n),
    entran = grupo(entran), salen = grupo(salen), campos = d$campos %||% list(),
    ya_respondieron = length(.metq_ya_respondieron(session, campaign, store, aud$emails)),
    otro_publico = length(aud$fuera$otro_publico), no_contactar = length(aud$fuera$no_contactar),
    rechazos = c(grupo(aud$fuera$rechazo), list(incluidos = .metq_incluye_rechazos(sid, campaign$campaign_id))),
    compartidos = lapply(seq_len(nrow(comp)), function(i) list(correo = comp$correo[[i]], publico = comp$publico[[i]],
                                                               otros = I(comp$otros[[i]]), elegido = comp$elegido[[i]]))
  )
}
