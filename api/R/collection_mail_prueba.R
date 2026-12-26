# collection_mail_prueba.R — Material de campo › Correo › Revisión › Lista de prueba (ADR 0155 §5, ítem 13 del
# checklist de construcción del 2026-12-01).
#
# Decisión de Gonzalo (01.12): la lista de prueba del equipo recibe un envío REAL con sus datos personalizados, no la
# prueba de Mailchimp, que muestra "Test First Name". En DCI se hizo a mano con un segmento del equipo.
#
# 1. Lista del equipo (del estudio, la misma para todas las campañas). Son correos de personas: viven como los
#    contactos (ADR 0112), en `<session$dir>/mail_recipients/_prueba/lista.rds`, viajan en el `.pulso` en
#    `files/contactos/_prueba/lista.rds` (sensitivity personal_data) y nunca en `state.rds`. El anonimizador vacía
#    `files/contactos/` entero.
#      list(schema = "collection_mail_prueba_lista/v1", personas = list(list(id, nombre, equipo, correo)))
# 2. Por campaña (clave de sesión `material_correo_prueba`, persistible y sin correos): quiénes de la lista NO se
#    incluyen (`excluidos`, por id) y la última prueba preparada (`ultima`: fecha, envío, personas, edit_url).
# 3. "Preparar prueba real": sube a la audiencia de Mailchimp a las personas incluidas con su nombre (FNAME) y un
#    enlace personal de prueba (token `prueba-<id>`, que no es el de ningún contacto) y la etiqueta
#    "Prueba de correo"; los demás campos van vacíos, así Mailchimp aplica el respaldo del correo. Luego crea el
#    borrador del envío elegido para ese segmento con `collection_mail_mailchimp_campaign_draft`. La app no envía:
#    el analista pulsa "Send" en Mailchimp.
# 4. Quien está en la lista de prueba y también en la de una campaña del estudio conserva sus datos de esa campaña:
#    Mailchimp guarda un solo contacto por correo y un enlace de prueba reemplazaría al suyo.

COLLECTION_MAIL_PRUEBA_LISTA_SCHEMA <- "collection_mail_prueba_lista/v1"
MATERIAL_CORREO_PRUEBA_SCHEMA <- "material_correo_prueba/v1"
.CMAIL_PRUEBA_SUBDIR <- "_prueba"
.CMAIL_PRUEBA_TAG <- "Prueba de correo"
.CMAIL_PRUEBA_MAX <- 30L

.cmail_prueba_path <- function(session) file.path(.cmail_recipients_root(session), .CMAIL_PRUEBA_SUBDIR, "lista.rds")

.cmail_prueba_ok <- function(x) {
  is.list(x) && identical(as.character(x$schema %||% "")[1], COLLECTION_MAIL_PRUEBA_LISTA_SCHEMA) && is.list(x$personas)
}

.cmail_prueba_lista_load <- function(session) {
  p <- if (!is.null(session$dir)) .cmail_prueba_path(session) else ""
  x <- if (nzchar(p) && file.exists(p)) tryCatch(readRDS(p), error = function(e) NULL) else NULL
  if (!.cmail_prueba_ok(x)) return(list(schema = COLLECTION_MAIL_PRUEBA_LISTA_SCHEMA, personas = list()))
  x
}

.cmail_prueba_lista_save <- function(session, lista) {
  p <- .cmail_prueba_path(session)
  dir.create(dirname(p), recursive = TRUE, showWarnings = FALSE)
  saveRDS(lista, p)
}

#' La lista del equipo al staging del `.pulso` (lo llama .cmail_contactos_pack).
#' @keywords internal
.cmail_prueba_pack <- function(session, stage_dir, dir_contactos) {
  if (is.null(session$dir)) return(NULL)
  lista <- .cmail_prueba_lista_load(session)
  if (!length(lista$personas)) return(NULL)
  dst_dir <- file.path(stage_dir, "files", dir_contactos, .CMAIL_PRUEBA_SUBDIR)
  dir.create(dst_dir, recursive = TRUE, showWarnings = FALSE)
  dst <- file.path(dst_dir, "lista.rds")
  saveRDS(lista, dst, version = 3, compress = "xz")
  list(path = paste0("files/", dir_contactos, "/", .CMAIL_PRUEBA_SUBDIR, "/lista.rds"), campaign_id = "",
       sensitivity = "personal_data", rows = length(lista$personas),
       sha256 = paste0("sha256:", tolower(digest::digest(file = dst, algo = "sha256"))))
}

#' La lista del equipo de vuelta a la sesión al abrir un `.pulso` (lo llama .cmail_contactos_unpack).
#' @keywords internal
.cmail_prueba_unpack <- function(stage_dir, session, dir_contactos) {
  f <- file.path(stage_dir, "files", dir_contactos, .CMAIL_PRUEBA_SUBDIR, "lista.rds")
  if (!file.exists(f) || is.null(session$dir) || isTRUE(is_public_mode())) return(FALSE)
  x <- tryCatch(readRDS(f), error = function(e) NULL)
  if (!.cmail_prueba_ok(x)) {
    message("[collection_mail] la lista de prueba del .pulso no se pudo leer: se omite")
    return(FALSE)
  }
  .cmail_prueba_lista_save(session, x)
  TRUE
}

.cmail_prueba_almacen <- function(s) {
  x <- s$material_correo_prueba
  list(schema = MATERIAL_CORREO_PRUEBA_SCHEMA, campanas = if (is.list(x) && is.list(x$campanas)) x$campanas else list())
}

# Etiqueta de la prueba: una por campaña, para que preparar una no cambie a quién llega la de otra.
.cmail_prueba_etiqueta <- function(s, campaign) .metq_recortar(paste(.CMAIL_PRUEBA_TAG, .metq_publico(s, campaign), sep = .METQ_SEPARADOR))

# Campañas de Mailchimp del estudio que tienen cada correo en su lista: list(correo = campaign_id), con la campaña de
# la prueba primero. Quien tiene decidido qué público recibe (collection_mail_etiquetas.R) va con ese.
.cmail_prueba_en_listas <- function(s, campaign, correos) {
  out <- list()
  if (!length(correos)) return(out)
  camps <- .mseg_campanas_mc(s)
  camps <- camps[order(!vapply(camps, function(c) identical(c$campaign_id, campaign$campaign_id), NA))]
  for (c in camps) {
    for (k in intersect(tolower(correos), .metq_claves(.cmail_recipients_load(s, c$campaign_id)))) {
      elegido <- .metq_elegidos(.cmail_recipients_load(s, c$campaign_id))[k]
      if (is.null(out[[k]]) || identical(unname(elegido), .mseg_publico(c))) out[[k]] <- c
    }
  }
  out
}

.cmail_prueba_modelo <- function(s, campaign) {
  lista <- .cmail_prueba_lista_load(s)
  cfg <- .cmail_prueba_almacen(s)$campanas[[campaign$campaign_id]] %||% list()
  excluidos <- as.character(unlist(cfg$excluidos %||% list()))
  en_listas <- .cmail_prueba_en_listas(s, campaign, vapply(lista$personas, function(p) p$correo, ""))
  personas <- lapply(lista$personas, function(p) c(p, list(
    incluida = !(p$id %in% excluidos),
    en_lista = if (is.null(en_listas[[p$correo]])) "" else .mseg_publico(en_listas[[p$correo]]))))
  ultima <- cfg$ultima
  list(
    campaign_id = campaign$campaign_id,
    etiqueta = .cmail_prueba_etiqueta(s, campaign),
    personas = personas,
    incluidas = sum(vapply(personas, function(p) isTRUE(p$incluida), NA)),
    ultima = ultima,
    envios = lapply(.cmail_sends_of(campaign), function(e) list(send_id = .cmail_one(e$send_id) %||% "",
                                                               label = .cmail_one(e$label) %||% ""))
  )
}

.cmail_prueba_bad <- function(path, message) {
  stop_api(422, "E_MAIL_PRUEBA_LISTA", message, details = list(problemas = list(list(path = path, message = message))))
}

#' La lista de prueba y lo de esta campaña (GET). Devuelve correos: solo en la app local.
#' @keywords internal
collection_mail_prueba_get <- function(sid, campaign_id) {
  .cmail_contactos_assert_local()
  s <- session_get(sid)
  .cmail_prueba_modelo(s, .cmail_apr_campana(s, campaign_id))
}

#' Reemplaza la lista del equipo entera (PUT). `personas`: list(list(id?, nombre, equipo?, correo)).
#' @keywords internal
collection_mail_prueba_lista_put <- function(sid, campaign_id, personas) {
  .cmail_contactos_assert_local()
  s <- session_get(sid)
  campaign <- .cmail_apr_campana(s, campaign_id)
  if (!is.list(personas) || (length(personas) && !is.null(names(personas)))) .cmail_prueba_bad("personas", "personas es una lista.")
  if (length(personas) > .CMAIL_PRUEBA_MAX) .cmail_prueba_bad("personas", sprintf("La lista de prueba admite hasta %d personas.", .CMAIL_PRUEBA_MAX))
  out <- list(); correos <- character(0); ids <- character(0)
  for (i in seq_along(personas)) {
    p <- personas[[i]]
    nombre <- trimws(gsub("[[:cntrl:]]+", " ", .cmail_one(p$nombre) %||% ""))
    equipo <- trimws(gsub("[[:cntrl:]]+", " ", .cmail_one(p$equipo) %||% ""))
    correo <- tolower(trimws(.cmail_one(p$correo) %||% ""))
    if (!nzchar(nombre) || nchar(nombre) > 80L) .cmail_prueba_bad(sprintf("personas[%d].nombre", i), "Cada persona lleva un nombre de hasta 80 caracteres.")
    if (nchar(equipo) > 40L) .cmail_prueba_bad(sprintf("personas[%d].equipo", i), "El equipo tiene hasta 40 caracteres.")
    if (!grepl(.CMAIL_EMAIL_RE, correo, perl = TRUE)) .cmail_prueba_bad(sprintf("personas[%d].correo", i), sprintf("El correo de %s no tiene forma de dirección.", nombre))
    if (correo %in% correos) .cmail_prueba_bad(sprintf("personas[%d].correo", i), sprintf("El correo de %s ya está en la lista.", nombre))
    id <- .cmail_one(p$id) %||% ""
    if (!grepl("^p[0-9]+$", id) || id %in% ids) { k <- length(ids) + 1L; repeat { id <- sprintf("p%d", k); if (!(id %in% ids)) break; k <- k + 1L } }
    correos <- c(correos, correo); ids <- c(ids, id)
    out[[length(out) + 1L]] <- list(id = id, nombre = nombre, equipo = equipo, correo = correo)
  }
  .cmail_prueba_lista_save(s, list(schema = COLLECTION_MAIL_PRUEBA_LISTA_SCHEMA, personas = out))
  # La lista es un insumo del proyecto: cambia lo que se guarda.
  .cmail_contactos_touch(sid)
  .cmail_prueba_modelo(session_get(sid), campaign)
}

#' Quiénes de la lista reciben la prueba de esta campaña (PUT): `excluidos`, ids de persona.
#' @keywords internal
collection_mail_prueba_incluir <- function(sid, campaign_id, excluidos) {
  .cmail_contactos_assert_local()
  s <- session_get(sid)
  campaign <- .cmail_apr_campana(s, campaign_id)
  ids <- vapply(.cmail_prueba_lista_load(s)$personas, function(p) p$id, "")
  excluidos <- intersect(as.character(unlist(excluidos %||% list())), ids)
  alm <- .cmail_prueba_almacen(s)
  cfg <- alm$campanas[[campaign$campaign_id]] %||% list()
  cfg$excluidos <- as.list(excluidos)
  alm$campanas[[campaign$campaign_id]] <- cfg
  session_set(sid, "material_correo_prueba", alm)
  .cmail_prueba_modelo(session_get(sid), campaign)
}

#' Campos de combinación de las personas de prueba: nombre en FNAME, enlace con token de prueba en la columna del
#' enlace personal y vacío en los demás. `aud` es `.mc_audience_build()` de la campaña.
#' @keywords internal
.cmail_prueba_merge <- function(aud, personas, enlace_url, variable) {
  n <- length(personas)
  tokens <- vapply(personas, function(p) sprintf("prueba-%s", p$id), "")
  out <- list()
  for (tag in names(aud$merge)) {
    v <- aud$merge[[tag]]
    if (identical(tag, "FNAME")) {
      out[[tag]] <- vapply(personas, function(p) p$nombre, "")
    } else if (length(enlace_url) == 1L && !is.na(enlace_url) && nzchar(enlace_url) && length(v) &&
               isTRUE(any(startsWith(v, enlace_url), na.rm = TRUE))) {
      out[[tag]] <- unname(vapply(tokens, function(t) .cmail_enlace_join(enlace_url, t, variable), ""))
    } else {
      out[[tag]] <- rep("", n)
    }
  }
  out
}

#' Prepara la prueba real en Mailchimp (POST): sube a las personas incluidas con la etiqueta de prueba y crea el
#' borrador del envío para ese segmento. Síncrono: pocas personas y pocas llamadas.
#' @keywords internal
collection_mail_prueba_preparar <- function(sid, campaign_id, send_id = NULL, list_id, from_name, reply_to) {
  .cmail_contactos_assert_local()
  s <- session_get(sid)
  campaign <- .mc_mailchimp_campaign(s, campaign_id)
  modelo <- .cmail_prueba_modelo(s, campaign)
  personas <- Filter(function(p) isTRUE(p$incluida), modelo$personas)
  if (!length(personas)) {
    stop_api(409, "E_MAIL_PRUEBA_SIN_PERSONAS", "Nadie de la lista de prueba está incluido en esta campaña.")
  }
  list_id <- .mc_text_arg(list_id)
  if (!nzchar(list_id)) stop_api(422, "E_COLLECTION_MAIL_SYNC_CAMPAIGN_INPUT", "Elige la audiencia de Mailchimp.")
  store <- .cmail_recipients_load(s, campaign$campaign_id)
  if (is.null(store)) stop_api(409, "E_COLLECTION_MAIL_SYNC_NO_RECIPIENTS", "Importa primero los contactos de la campaña: la prueba usa sus columnas.")
  aud <- .mc_audience_build(s, campaign)
  emails <- vapply(personas, function(p) p$correo, "")
  en_listas <- .cmail_prueba_en_listas(s, campaign, emails)
  de_prueba <- !(emails %in% names(en_listas))

  key <- .connections_token_require("mailchimp", sid)
  .mc_merge_fields_ensure(key, list_id, names(aud$merge), aud$merge_names)
  subida <- list(created = 0L, updated = 0L, failed = 0L)
  subir <- function(correos, merge) {
    if (!length(correos)) return(invisible(NULL))
    r <- .mc_members_upload(key, list_id, correos, merge)
    for (k in names(subida)) subida[[k]] <<- subida[[k]] + r[[k]]
  }
  if (any(de_prueba)) {
    subir(emails[de_prueba], .cmail_prueba_merge(aud, personas[de_prueba], .cmail_enlace_url_of(store), .cmail_enlace_variable_of(store)))
  }
  # Quien también es de la población va con su nombre y su enlace de siempre.
  for (cid in unique(vapply(en_listas, function(c) c$campaign_id, ""))) {
    suyos <- names(en_listas)[vapply(en_listas, function(c) identical(c$campaign_id, cid), NA)]
    otra <- if (identical(cid, campaign$campaign_id)) aud else {
      x <- .mc_audience_build(s, en_listas[[suyos[[1]]]])
      .mc_merge_fields_ensure(key, list_id, names(x$merge), x$merge_names)
      x
    }
    fila <- match(suyos, tolower(otra$emails))
    subir(suyos[!is.na(fila)], lapply(otra$merge, function(v) v[fila[!is.na(fila)]]))
  }
  etiqueta <- .cmail_prueba_etiqueta(s, campaign)
  .metq_igualar(key, list_id, .mc_tag_id(key, list_id, etiqueta, create = TRUE), emails)
  borrador <- collection_mail_mailchimp_campaign_draft(sid, campaign$campaign_id, send_id, list_id, from_name, reply_to,
                                                       tag = etiqueta, title_suffix = " (prueba)", uso = "prueba")
  pedido <- .mc_text_arg(send_id)
  envio <- .cmail_send_pick(campaign, .cmail_campaign_template_checked(campaign), if (nzchar(pedido)) pedido)$send
  alm <- .cmail_prueba_almacen(session_get(sid))
  cfg <- alm$campanas[[campaign$campaign_id]] %||% list()
  cfg$ultima <- list(fecha = format(Sys.time(), "%Y-%m-%dT%H:%M"), envio = .cmail_one(envio$label) %||% "",
                     personas = length(personas), edit_url = borrador$edit_url)
  alm$campanas[[campaign$campaign_id]] <- cfg
  session_set(sid, "material_correo_prueba", alm)
  c(.cmail_prueba_modelo(session_get(sid), campaign),
    list(borrador = list(edit_url = borrador$edit_url, recipient_count = borrador$recipient_count),
         subida = list(created = subida$created, updated = subida$updated, failed = subida$failed)))
}
