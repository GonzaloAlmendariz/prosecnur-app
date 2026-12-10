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
# Devuelve correos en minúsculas. Fuera de acreditación, o en la primera ronda, no devuelve nada. Si una fuente no
# se pudo leer, el vector lleva el atributo "aviso" con la causa: la sincronización lo muestra, porque sin esa
# fuente quien respondió por otro canal seguiría recibiendo el correo.
# =============================================================================

.cmail_respondieron_en_otras_rondas <- function(session, campaign_id, store = NULL) {
  # Un registro ilegible deja la campaña sin ronda conocida: se trata como primera ronda (nada que excluir).
  rel <- tryCatch(.macr_relacion_de_correo(session, .mcamp_registry(session), campaign_id), error = function(e) NULL)
  if (is.null(rel) || !isTRUE(rel$ronda > 1L)) return(character(0))
  store <- store %||% .cmail_recipients_load(session, campaign_id)
  if (is.null(store) || !is.data.frame(store$rows) || !nrow(store$rows)) return(character(0))
  fr <- .cmail_contact_frame(store)
  correos <- tolower(as.character(fr$email %||% character(0)))
  efectivo <- as.character(fr$estado %||% "") == "efectivo"
  propios <- unique(correos[efectivo & nzchar(correos)])
  if (!length(propios)) return(character(0))
  previos <- .cmail_respondieron_en_correos_previos(session, rel, propios)
  monitoreo <- .cmail_respondieron_segun_monitoreo(session, rel$publico, store$rows[efectivo, , drop = FALSE], correos[efectivo])
  out <- unique(c(previos, monitoreo))
  avisos <- c(attr(previos, "aviso"), attr(monitoreo, "aviso"))
  if (length(avisos)) attr(out, "aviso") <- paste(avisos, collapse = " ")
  out
}

# Las marcas `respondio` de las campañas de correo de rondas anteriores del mismo público.
.cmail_respondieron_en_correos_previos <- function(session, rel, propios) {
  ocupadas <- .macr_ocupadas(session, .mcamp_registry(session))
  previas <- Filter(function(o) identical(o$tipo, "correo") && identical(o$publico, rel$publico) && o$ronda < rel$ronda, ocupadas)
  out <- character(0)
  fallidas <- character(0)
  for (o in previas) {
    # Una ronda anterior ilegible no frena la sincronización de esta: se nombra en el aviso.
    st <- tryCatch(.cmail_recipients_load(session, sub("^correo\\.", "", o$id)), error = function(e) {
      fallidas <<- c(fallidas, o$id)
      NULL
    })
    marcas <- st$respondio %||% logical(0)
    if (!length(marcas)) next
    out <- c(out, tolower(names(marcas)[vapply(marcas, isTRUE, logical(1))]))
  }
  out <- intersect(unique(out), propios)
  if (length(fallidas)) {
    attr(out, "aviso") <- sprintf("No se pudo leer quién respondió en %s.", paste(sprintf("\"%s\"", fallidas), collapse = ", "))
  }
  out
}

# Los contactos cuyo caso cuenta para el avance del público en Monitoreo, por cualquier canal.
.cmail_respondieron_segun_monitoreo <- function(session, publico, filas, correos) {
  cfg <- session$monitoreo_config %||% list()
  profile <- cfg$monitoreo_profile %||% list()
  snapshot <- session$monitoreo_snapshot
  data <- if (!is.null(snapshot) && is.data.frame(snapshot$data)) snapshot$data else NULL
  if (is.null(data) || !nrow(data) || !nrow(filas)) return(character(0))
  # Un error de Monitoreo no frena la sincronización, pero se avisa: sin esta lectura, quien respondió por
  # teléfono o en aula no queda excluido del correo siguiente.
  rollup <- tryCatch({
    data <- .monitoreo_apply_source_metadata_to_data(data, monitoreo_normalize_sources(session$monitoreo_sources %||% list()))
    .monitoreo_acreditacion_case_rollup_df(data, profile)
  }, error = function(e) {
    message(sprintf("[correo] otras rondas: no se leyó Monitoreo (%s)", conditionMessage(e)))
    structure(list(), aviso = "No se pudo leer Monitoreo: quien respondió por otro canal no se excluyó.")
  })
  if (!is.null(attr(rollup, "aviso"))) return(structure(character(0), aviso = attr(rollup, "aviso")))
  if (!is.data.frame(rollup) || !nrow(rollup)) return(character(0))
  cuenta <- vapply(rollup$counts_in_advance %||% rep(FALSE, nrow(rollup)), .monitoreo_bool, logical(1), default = FALSE)
  del_publico <- vapply(as.character(rollup$actor %||% ""), .monitoreo_actor_key, character(1)) == .monitoreo_actor_key(publico)
  llaves <- unique(trimws(as.character(rollup$case_key[cuenta & del_publico])))
  llaves <- llaves[nzchar(llaves)]
  if (!length(llaves)) return(character(0))
  perfil <- monitoreo_normalize_profile(profile)
  out <- character(0)
  for (i in seq_len(nrow(filas))) {
    # Una fila sin las columnas de llave no se puede cruzar: queda como no respondida, igual que sin llave.
    k <- tryCatch(monitoreo_acreditacion_case_keys(as.list(filas[i, , drop = FALSE]), perfil, "universo"), error = function(e) character(0))
    if (length(k) && any(k %in% llaves)) out <- c(out, correos[[i]])
  }
  unique(out[nzchar(out)])
}
