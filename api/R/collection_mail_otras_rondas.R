# =============================================================================
# Material de campo › Correo: quién ya respondió en otra ronda del mismo público (ADR 0161).
#
# Gonzalo (10-12): "se envía por correo, luego se empieza con la llamada, y al cerrar las llamadas se envía por
# correo otra vez". Cada ronda de correo es su campaña (collection_campaigns_acreditacion.R). "Quién respondió" de
# una campaña lee la encuesta de su enlace personal; sin esto, quien respondió en la ronda telefónica, o en un
# correo anterior, recibía el correo siguiente.
#
# Dos fuentes, las dos por persona:
#   - las rondas de correo anteriores del público: su marca `respondio`, por correo;
#   - Monitoreo: los casos que cuentan para el avance de ese público, de cualquier canal, cruzados con la fila del
#     contacto por las llaves del universo (`key_rules$universe_fields`: código, correo, teléfono).
# Devuelve correos en minúsculas. Fuera de acreditación, o en la primera ronda, no devuelve nada.
# =============================================================================

.cmail_respondieron_en_otras_rondas <- function(session, campaign_id, store = NULL) {
  rel <- tryCatch(.macr_relacion_de_correo(session, .mcamp_registry(session), campaign_id), error = function(e) NULL)
  if (is.null(rel) || !isTRUE(rel$ronda > 1L)) return(character(0))
  store <- store %||% .cmail_recipients_load(session, campaign_id)
  if (is.null(store) || !is.data.frame(store$rows) || !nrow(store$rows)) return(character(0))
  fr <- .cmail_contact_frame(store)
  correos <- tolower(as.character(fr$email %||% character(0)))
  efectivo <- as.character(fr$estado %||% "") == "efectivo"
  propios <- unique(correos[efectivo & nzchar(correos)])
  if (!length(propios)) return(character(0))
  unique(c(.cmail_respondieron_en_correos_previos(session, rel, propios),
           .cmail_respondieron_segun_monitoreo(session, rel$publico, store$rows[efectivo, , drop = FALSE], correos[efectivo])))
}

# Las marcas `respondio` de las campañas de correo de rondas anteriores del mismo público.
.cmail_respondieron_en_correos_previos <- function(session, rel, propios) {
  ocupadas <- .macr_ocupadas(session, .mcamp_registry(session))
  previas <- Filter(function(o) identical(o$tipo, "correo") && identical(o$publico, rel$publico) && o$ronda < rel$ronda, ocupadas)
  out <- character(0)
  for (o in previas) {
    st <- tryCatch(.cmail_recipients_load(session, sub("^correo\\.", "", o$id)), error = function(e) NULL)
    marcas <- st$respondio %||% logical(0)
    if (!length(marcas)) next
    out <- c(out, tolower(names(marcas)[vapply(marcas, isTRUE, logical(1))]))
  }
  intersect(unique(out), propios)
}

# Los contactos cuyo caso cuenta para el avance del público en Monitoreo, por cualquier canal.
.cmail_respondieron_segun_monitoreo <- function(session, publico, filas, correos) {
  cfg <- session$monitoreo_config %||% list()
  profile <- cfg$monitoreo_profile %||% list()
  snapshot <- session$monitoreo_snapshot
  data <- if (!is.null(snapshot) && is.data.frame(snapshot$data)) snapshot$data else NULL
  if (is.null(data) || !nrow(data) || !nrow(filas)) return(character(0))
  rollup <- tryCatch({
    data <- .monitoreo_apply_source_metadata_to_data(data, monitoreo_normalize_sources(session$monitoreo_sources %||% list()))
    .monitoreo_acreditacion_case_rollup_df(data, profile)
  }, error = function(e) NULL)
  if (!is.data.frame(rollup) || !nrow(rollup)) return(character(0))
  cuenta <- vapply(rollup$counts_in_advance %||% rep(FALSE, nrow(rollup)), .monitoreo_bool, logical(1), default = FALSE)
  del_publico <- vapply(as.character(rollup$actor %||% ""), .monitoreo_actor_key, character(1)) == .monitoreo_actor_key(publico)
  llaves <- unique(trimws(as.character(rollup$case_key[cuenta & del_publico])))
  llaves <- llaves[nzchar(llaves)]
  if (!length(llaves)) return(character(0))
  perfil <- monitoreo_normalize_profile(profile)
  out <- character(0)
  for (i in seq_len(nrow(filas))) {
    k <- tryCatch(monitoreo_acreditacion_case_keys(as.list(filas[i, , drop = FALSE]), perfil, "universo"), error = function(e) character(0))
    if (length(k) && any(k %in% llaves)) out <- c(out, correos[[i]])
  }
  unique(out[nzchar(out)])
}
