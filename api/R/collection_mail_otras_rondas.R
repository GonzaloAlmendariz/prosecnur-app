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
  .cmail_correos_por_llave(filas, correos, llaves, profile, .cmail_universo_del_publico(data, publico, profile))
}

# Las filas del universo de un público en Monitoreo.
.cmail_universo_del_publico <- function(data, publico, profile) {
  u <- data[.monitoreo_report_role_mask(data, "universo"), , drop = FALSE]
  if (!nrow(u)) return(u)
  actores <- unique(as.character(.monitoreo_report_trace_actor_values(u, profile)))
  propios <- actores[vapply(actores, .monitoreo_actor_key, "") == .monitoreo_actor_key(publico)]
  u[as.character(.monitoreo_report_trace_actor_values(u, profile)) %in% propios, , drop = FALSE]
}

# Llaves de cada fila del universo, con las reglas de `monitoreo_acreditacion_case_keys()` calculadas por columna: una
# lista de miles de personas se cruza al abrir Envío por Mailchimp y fila por fila tardaba varios segundos.
.cmail_llaves_de_filas <- function(filas, profile) {
  reglas <- monitoreo_normalize_profile(profile)$key_rules %||% list()
  out <- vector("list", nrow(filas))
  for (nm in names(filas)) {
    if (!is.atomic(filas[[nm]]) || !.monitoreo_field_match(nm, reglas$universe_fields, isTRUE(reglas$automatic_detection))) next
    limpio <- .monitoreo_text_key(nm)
    valores <- trimws(as.character(filas[[nm]])); valores[is.na(valores)] <- ""
    unicos <- unique(valores[nzchar(valores)])
    llaves <- lapply(unicos, function(v) {
      email <- .monitoreo_email_key(v); fono <- .monitoreo_phone_key(v)
      c(if (nzchar(email) && grepl("mail|correo", limpio)) paste0("email:", email),
        if (nzchar(fono) && grepl("telefono|celular|phone|fono", limpio)) paste0("telefono:", fono),
        if (grepl("codigo|cod|pulso|^id$", limpio) || (!nzchar(email) && !nzchar(fono))) .monitoreo_code_keys(v))
    })
    for (i in which(nzchar(valores))) out[[i]] <- c(out[[i]], llaves[[match(valores[[i]], unicos)]])
  }
  lapply(out, unique)
}

# Los correos de las filas de la campaña cuyo caso está en `llaves`. La hoja de llamadas suele llevar un código y la
# lista de correo otro: la fila del universo tiene los dos y hace de puente. El teléfono no sirve de puente, porque dos
# personas pueden compartirlo. Una fila sin columnas de llave no se puede cruzar y no sale.
.cmail_correos_por_llave <- function(filas, correos, llaves, profile, universo = NULL) {
  llaves <- unique(llaves[nzchar(llaves)])
  if (!length(llaves) || !nrow(filas)) return(character(0))
  if (is.data.frame(universo) && nrow(universo)) {
    del_universo <- .cmail_llaves_de_filas(universo, profile)
    en <- vapply(del_universo, function(k) any(k %in% llaves), NA)
    puente <- unlist(del_universo[en])
    llaves <- unique(c(llaves, puente[!startsWith(puente %||% character(0), "telefono:")]))
  }
  hit <- vapply(.cmail_llaves_de_filas(filas, profile), function(k) any(k %in% llaves), NA)
  out <- unique(correos[hit])
  out[nzchar(out)]
}
