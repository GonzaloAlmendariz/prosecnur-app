# =============================================================================
# Material de campo › Correo › Preparación › Contactos: la lista de una ronda posterior, armada con quienes no
# respondieron (ADR 0161).
#
#   GET  /api/recopiladores/mail-contacts/ronda?campaign_id   cuántas personas entrarían, quiénes quedan fuera y el corte
#   POST /api/recopiladores/mail-contacts/ronda {campaign_id}  arma la lista de la campaña con esas personas
#
# Las filas salen de la lista de la ronda de correo anterior del público; si no la hubo, del universo de Monitoreo.
# Entran quienes no tienen respuesta y también las parciales, para que completen (decisión de Gonzalo, 2026-12-24).
# Quedan fuera las efectivas, de cualquier canal, y los rechazos. Quien responda después de armarla queda excluido al
# leer quién respondió, como en cualquier otra ronda (collection_mail_otras_rondas.R).
# =============================================================================

.cmr_no <- function(motivo) list(ok = TRUE, disponible = FALSE, motivo = motivo)

# Las filas de donde sale la lista: la última ronda de correo anterior con lista, o el universo de Monitoreo.
.cmr_base <- function(session, rel, data, profile) {
  previas <- Filter(function(o) identical(o$tipo, "correo") && identical(o$publico, rel$publico) && o$ronda < rel$ronda,
                    .macr_ocupadas(session, .mcamp_registry(session)))
  for (o in previas[order(vapply(previas, function(o) -o$ronda, 0))]) {
    id <- sub("^correo\\.", "", o$id)
    store <- .cmail_recipients_load(session, id)
    if (is.null(store) || !is.data.frame(store$rows) || !nrow(store$rows)) next
    fr <- .cmail_contact_frame(store)
    rows <- store$rows[fr$efectivo, , drop = FALSE]
    if (!nrow(rows)) next
    # El enlace y sus códigos se conservan: con otro enlace, una respuesta parcial empezaría de cero.
    return(list(rows = rows, correos = fr$key[fr$efectivo], mapping = store$mapping, previo = store[c("tokens", "enlace")],
                ronda = o$ronda))
  }
  rows <- .cmail_universo_del_publico(data, rel$publico, profile)
  rows <- rows[, !startsWith(names(rows), ".") & !startsWith(names(rows), "dim_") &
                 vapply(rows, function(x) is.atomic(x) && any(nzchar(trimws(as.character(x[!is.na(x)])))), NA), drop = FALSE]
  if (!nrow(rows) || !ncol(rows)) return(NULL)
  rows[] <- lapply(rows, function(x) { x <- as.character(x); x[is.na(x)] <- ""; x })
  correo <- .cmail_guess_mapping(rows, list(fields = list()))$email_column
  if (is.null(correo)) return(NULL)
  correos <- .cmail_email_normalize(rows[[correo]])
  si <- .cmail_email_valid(correos) & !duplicated(correos)
  list(rows = rows[si, , drop = FALSE], correos = tolower(correos[si]), mapping = NULL, previo = NULL, ronda = NULL)
}

# Quién es quién en esas filas, según el corte de Monitoreo y las marcas de las rondas de correo anteriores.
.cmr_leer <- function(session, campaign_id) {
  rel <- tryCatch(.macr_relacion_de_correo(session, .mcamp_registry(session), campaign_id), error = function(e) NULL)
  if (is.null(rel) || !isTRUE(rel$ronda > 1L)) return(.cmr_no("Es la primera ronda de este público."))
  snapshot <- session$monitoreo_snapshot
  data <- if (!is.null(snapshot) && is.data.frame(snapshot$data)) snapshot$data else NULL
  if (is.null(data) || !nrow(data)) return(.cmr_no("Monitoreo todavía no tiene un corte con las respuestas."))
  profile <- (session$monitoreo_config %||% list())$monitoreo_profile %||% list()
  leido <- tryCatch({
    data <- .monitoreo_apply_source_metadata_to_data(data, monitoreo_normalize_sources(session$monitoreo_sources %||% list()))
    list(rollup = .monitoreo_acreditacion_case_rollup_df(data, profile))
  }, error = function(e) {
    message(sprintf("[correo] lista de la ronda: no se leyó Monitoreo (%s)", conditionMessage(e)))
    NULL
  })
  if (is.null(leido)) return(.cmr_no("No se pudo leer el corte de Monitoreo."))
  base <- .cmr_base(session, rel, data, profile)
  if (is.null(base)) return(.cmr_no("Ninguna ronda anterior ni el universo de Monitoreo tienen los correos de este público."))
  rollup <- leido$rollup
  propias <- if (is.data.frame(rollup) && nrow(rollup)) {
    rollup[vapply(as.character(rollup$actor), .monitoreo_actor_key, "") == .monitoreo_actor_key(rel$publico), , drop = FALSE]
  } else data.frame()
  cuenta <- vapply(propias$counts_in_advance %||% logical(0), .monitoreo_bool, NA, default = FALSE)
  estado <- as.character(propias$advancement %||% character(0))
  universo <- .cmail_universo_del_publico(data, rel$publico, profile)
  de <- function(cuales) unique(tolower(.cmail_correos_por_llave(base$rows, base$correos, as.character(propias$case_key[cuales]), profile, universo)))
  efectivas <- unique(c(if (nrow(propias)) de(cuenta), .cmail_respondieron_en_correos_previos(session, rel, base$correos)))
  store <- list(rows = base$rows, mapping = base$mapping %||% .cmail_guess_mapping(base$rows, list(fields = list())))
  # La campaña de la ronda, con las filas de la base: los rechazos incluyen los de la hoja de llamadas.
  rechazos <- setdiff(.cmail_rechazaron_segun_monitoreo(session, list(campaign_id = paste0(campaign_id, "/ronda"), actor = rel$publico), store), efectivas)
  parciales <- setdiff(if (nrow(propias)) de(!cuenta & estado == "partial") else character(0), c(efectivas, rechazos))
  dentro <- !tolower(base$correos) %in% c(efectivas, rechazos)
  origen <- if (is.null(base$ronda)) "Universo de Monitoreo" else sprintf("Lista de la ronda %d", as.integer(base$ronda))
  list(
    ok = TRUE, disponible = TRUE, publico = rel$publico, ronda = rel$ronda, origen = origen,
    corte = .cmail_one(snapshot$synced_at %||% snapshot$generated_at) %||% "",
    total = nrow(base$rows), entran = sum(dentro), parciales = sum(tolower(base$correos) %in% parciales),
    sin_respuesta = sum(dentro) - sum(tolower(base$correos) %in% parciales),
    efectivas = sum(tolower(base$correos) %in% efectivas), rechazos = sum(tolower(base$correos) %in% rechazos),
    base = base, dentro = dentro
  )
}

.cmr_publico <- function(r) r[setdiff(names(r), c("base", "dentro"))]

collection_mail_ronda_oferta <- function(sid, campaign_id = NULL) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  .cmr_publico(.cmr_leer(session, .cmail_campaign_template_for_session(session, campaign_id)$campaign_id))
}

collection_mail_ronda_usar <- function(sid, campaign_id = NULL) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  ct <- .cmail_campaign_template_for_session(session, campaign_id)
  r <- .cmr_leer(session, ct$campaign_id)
  if (!isTRUE(r$disponible)) stop_api(409, "E_COLLECTION_MAIL_RONDA", r$motivo)
  if (!r$entran) stop_api(409, "E_COLLECTION_MAIL_RONDA", "Todas las personas de la ronda anterior ya respondieron o rechazaron.")
  rows <- r$base$rows[r$dentro, , drop = FALSE]
  rownames(rows) <- NULL
  rows[[.CMAIL_ENLACE_COLUMN]] <- NULL
  mapping <- .cmail_guess_mapping(rows, ct$template)
  if (!is.null(r$base$mapping)) {
    # Las columnas elegidas en la ronda anterior; los campos, solo los que usa esta plantilla.
    m <- r$base$mapping
    m$fields <- utils::modifyList(as.list(mapping$fields), Filter(function(x) isTRUE(x %in% names(rows)), as.list(m$fields)))
    mapping <- tryCatch(.cmail_mapping_validate(m, rows, ct$template), error = function(e) mapping)
  }
  store <- list(
    schema = "collection_mail_recipients/v1",
    file_name = sprintf("Sin respuesta y parciales de %s", r$publico),
    ronda = list(origen = r$origen, corte = r$corte),
    imported_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
    source_sha256 = paste0("sha256:", digest::digest(rows, algo = "sha256")),
    encoding = NULL, rows = rows, source_row = seq_len(nrow(rows)) + 1L, rows_blank_dropped = 0L, mapping = mapping
  )
  previous <- .cmail_recipients_load(session, ct$campaign_id)
  store <- .cmail_enlace_carry(store, previous %||% r$base$previo, ct$template)
  store <- .mnoc_heredar(session, ct$campaign_id, .cmail_reglas_carry(store, previous), previous)
  .cmail_recipients_save(session, ct$campaign_id, store)
  .cmail_contactos_touch(sid)
  .cmail_recipients_public(store, ct$template, ct$campaign_id)
}
