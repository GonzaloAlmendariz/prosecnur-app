# Canales de un público en acreditación (ADR 0125 §5): una lista que CRECE
# —ronda 1, 2, 3…— con lo que se va abriendo, no un plan cerrado (Gonzalo,
# 2026-11-02: «hacemos llamada y no llegamos a la meta y se decide después
# iniciar una campaña de correo»). `canal` es correo, telefonico o presencial;
# la ronda empieza en 1 y no se repite dentro del público.
#
# Migración: un público sin `canales` que ya tenía el switch telefónico
# encendido (`phone$enabled`) queda con [correo, telefonico]; sin el switch no
# se inventa nada y el Planner sigue abriendo sólo correo.
.MONITOREO_CANALES <- c("correo", "telefonico", "presencial")

.monitoreo_canal_clave <- function(x) {
  k <- .monitoreo_text_key(.monitoreo_scalar(x, ""))
  if (k %in% c("correo", "email", "mail", "e_mail", "correo_electronico")) return("correo")
  if (k %in% c("telefonico", "telefono", "telefonica", "phone", "llamada", "llamadas")) return("telefonico")
  if (k %in% c("presencial", "aula", "aulas", "presencial_en_aula", "qr", "fichas_qr")) return("presencial")
  ""
}

.monitoreo_normalize_canales <- function(raw = NULL, phone_enabled = FALSE) {
  items <- if (is.list(raw)) raw else if (length(raw)) as.list(raw) else list()
  out <- list()
  usadas <- integer(0)
  siguiente <- 1L
  for (it in items) {
    canal <- .monitoreo_canal_clave(if (is.list(it)) it$canal %||% it$channel %||% it$tipo else it)
    if (!nzchar(canal)) next
    ronda <- suppressWarnings(as.integer(.monitoreo_scalar(if (is.list(it)) it$ronda %||% it$round else NA, NA)))
    if (is.na(ronda) || ronda < 1L) ronda <- max(c(usadas, 0L)) + 1L
    if (ronda %in% usadas) next
    usadas <- c(usadas, ronda)
    out[[length(out) + 1L]] <- list(ronda = ronda, canal = canal)
  }
  if (!length(out) && isTRUE(phone_enabled)) {
    out <- list(list(ronda = 1L, canal = "correo"), list(ronda = 2L, canal = "telefonico"))
  }
  if (length(out)) out <- out[order(vapply(out, function(r) r$ronda, integer(1)))]
  out
}

.monitoreo_normalize_model_units <- function(units = list()) {
  items <- .monitoreo_normalize_profile_list(units)
  normalized <- list()
  used_ids <- character(0)

  for (i in seq_along(items)) {
    item <- items[[i]]
    if (!is.list(item)) next

    id <- trimws(.monitoreo_scalar(item$id %||% item$unidad, ""))
    label <- trimws(.monitoreo_scalar(item$label %||% item$etiqueta %||% item$unidad, ""))
    actor <- trimws(.monitoreo_scalar(item$actor, ""))
    if (!nzchar(actor)) actor <- if (nzchar(label)) label else id
    if (!nzchar(label)) label <- actor
    if (!nzchar(id)) id <- .monitoreo_safe_name(if (nzchar(actor)) actor else label)
    if (!nzchar(id)) id <- paste0("actor_", i)

    # La lectura legacy debe ser determinista incluso si el perfil antiguo
    # repitio una llave.
    base_id <- id
    suffix <- 2L
    while (id %in% used_ids) {
      id <- paste0(base_id, "_", suffix)
      suffix <- suffix + 1L
    }
    used_ids <- c(used_ids, id)

    phone <- item$phone %||% item$telefono %||% list()
    if (!is.list(phone)) phone <- list()
    phone_enabled <- .monitoreo_bool(phone$enabled %||% phone$activo, FALSE)
    canales <- .monitoreo_normalize_canales(item$canales %||% item$channels, phone_enabled)
    # Declarados los canales, el switch telefónico se lee de ellos.
    if (length(canales)) phone_enabled <- any(vapply(canales, function(r) identical(r$canal, "telefonico"), logical(1)))
    unit_type <- trimws(.monitoreo_scalar(item$type %||% item$tipo, "actor"))
    if (!nzchar(unit_type)) unit_type <- "actor"

    # De donde viene el actor. Un perfil antiguo no lo trae y por definicion
    # sus unidades eran derivadas de las fuentes, asi que "fuentes" es el
    # unico default que preserva el comportamiento anterior: se recalculan.
    # Solo el elenco declarado por el usuario sobrevive a la normalizacion.
    origin <- .monitoreo_text_key(.monitoreo_scalar(item$origin %||% item$origen, ""))
    if (!identical(origin, "declarado")) origin <- "fuentes"

    normalized[[length(normalized) + 1L]] <- list(
      id = id,
      type = unit_type,
      actor = actor,
      label = label,
      segment = trimws(.monitoreo_scalar(item$segment %||% item$segmento, "")),
      group = trimws(.monitoreo_scalar(item$group %||% item$grupo, "")),
      origin = origin,
      phone = list(
        enabled = phone_enabled,
        role = if (isTRUE(phone_enabled)) "target" else "none"
      ),
      canales = canales
    )
  }

  normalized
}

# Igual que `esCanalTelefonico` del frente (canales.ts): "Telefónico", "Teléfono" o
# "Telefónica" son el mismo canal. Antes solo valía "telefonico" y una fuente
# declarada "Teléfono" dejaba vacío el telefónico del multiactor que el frente sí mostraba.
.monitoreo_source_channel_is_phone <- function(channel = "") {
  grepl("telefon", .monitoreo_text_key(.monitoreo_scalar(channel, "")), fixed = TRUE)
}

.monitoreo_source_rows_enabled <- function(data = NULL, sources = list()) {
  if (is.null(data) || !is.data.frame(data)) return(logical(0))
  enabled <- rep(TRUE, nrow(data))
  if (!nrow(data) || !".source_id" %in% names(data)) return(enabled)

  enabled_by_id <- list()
  for (source in sources) {
    if (!is.list(source)) next
    source_id <- trimws(.monitoreo_scalar(source$id, ""))
    if (!nzchar(source_id)) next
    enabled_by_id[[source_id]] <- .monitoreo_bool(source$enabled %||% source$activo, TRUE)
  }
  if (!length(enabled_by_id)) return(enabled)
  # Vectorizado: el bucle por fila costaba segundos por llamada en un snapshot
  # de 54 mil filas, y `monitoreo_normalize_config` lo paga en cada capa del
  # armado del tablero (medido al abrir Acreditación Institucional, 2026-11-26).
  source_ids <- trimws(as.character(data$.source_id %||% ""))
  source_ids[is.na(source_ids)] <- ""
  flags <- vapply(enabled_by_id, isTRUE, logical(1))
  idx <- match(source_ids, names(enabled_by_id))
  hit <- nzchar(source_ids) & !is.na(idx)
  enabled[hit] <- flags[idx[hit]]
  enabled
}

.monitoreo_source_declared_actor_units <- function(data = NULL, strategy_units = list()) {
  if (is.null(data) || !is.data.frame(data)) data <- data.frame()
  declared <- list()

  add_declaration <- function(actor, channel = "") {
    actor <- trimws(.monitoreo_scalar(actor, ""))
    if (!nzchar(actor)) return(invisible(NULL))
    key <- .monitoreo_safe_name(actor)
    if (!nzchar(key)) return(invisible(NULL))
    current <- declared[[key]] %||% list(actor = actor, phone = FALSE)
    current$phone <- isTRUE(current$phone) || .monitoreo_source_channel_is_phone(channel)
    declared[[key]] <<- current
    invisible(NULL)
  }

  # La declaración original de Fuentes es la autoridad incluso cuando una
  # fuente todavía no aportó filas al snapshot. El atributo se adjunta al
  # aplicar metadata y evita convertir ausencia de datos en ausencia de actor.
  sources <- attr(data, "monitoreo_sources", exact = TRUE) %||% list()
  source_contract_present <- length(sources) > 0L || any(c(
    "dim_actor", ".dim_actor", ".source_actor", "source_actor"
  ) %in% names(data))
  for (source in sources) {
    if (!is.list(source)) next
    if (!.monitoreo_bool(source$enabled %||% source$activo, TRUE)) next
    dimensions <- source$dimensions %||% source$dimensiones %||% list()
    if (!is.list(dimensions)) dimensions <- list()
    add_declaration(
      dimensions$actor %||% dimensions$unidad,
      dimensions$canal %||% dimensions$channel
    )
  }

  # Snapshots anteriores no guardaban el atributo, pero sí las dimensiones
  # materializadas por fuente. Solo esos campos técnicos son válidos aquí:
  # columnas libres llamadas Actor/Canal no constituyen una declaración.
  first_values <- function(candidates) {
    matches <- intersect(candidates, names(data))
    if (!length(matches)) return(rep("", nrow(data)))
    out <- rep("", nrow(data))
    for (column in matches) {
      values <- trimws(as.character(data[[column]] %||% ""))
      values[is.na(values)] <- ""
      take <- !nzchar(out) & nzchar(values)
      out[take] <- values[take]
    }
    out
  }
  actors <- first_values(c("dim_actor", ".dim_actor", ".source_actor", "source_actor"))
  channels <- first_values(c("dim_canal", ".dim_canal", ".source_channel", "source_channel"))
  enabled_rows <- .monitoreo_source_rows_enabled(data, sources)
  if (length(actors)) {
    # Una declaración por par (actor, canal) distinto, en orden de aparición:
    # `add_declaration` es idempotente para un mismo par, así que el resultado
    # es el mismo que recorrer las filas, sin pagar una llamada por fila.
    rows <- which(enabled_rows & nzchar(actors))
    pares <- paste(actors[rows], channels[rows], sep = "\r")
    rows <- rows[!duplicated(pares)]
    for (i in rows) add_declaration(actors[[i]], channels[[i]])
  }

  strategies <- .monitoreo_normalize_model_units(strategy_units)
  strategy_by_actor <- list()
  for (unit in strategies) {
    actor_key <- .monitoreo_safe_name(.monitoreo_scalar(unit$actor, ""))
    if (nzchar(actor_key) && is.null(strategy_by_actor[[actor_key]])) {
      strategy_by_actor[[actor_key]] <- unit
    }
  }

  used_ids <- character(0)
  out <- lapply(names(declared), function(key) {
    item <- declared[[key]]
    strategy <- strategy_by_actor[[key]] %||% list()
    id <- .monitoreo_safe_name(item$actor)
    if (!nzchar(id)) id <- "actor"
    base_id <- id
    suffix <- 2L
    while (id %in% used_ids) {
      id <- paste0(base_id, "_", suffix)
      suffix <- suffix + 1L
    }
    used_ids <<- c(used_ids, id)
    phone_enabled <- isTRUE(item$phone)
    list(
      id = id,
      type = .monitoreo_scalar(strategy$type, "actor"),
      actor = item$actor,
      label = item$actor,
      segment = .monitoreo_scalar(strategy$segment, ""),
      group = .monitoreo_scalar(strategy$group, ""),
      # Estas unidades las dedujo Fuentes; no son el elenco que el usuario
      # declaro. La distincion la consume `monitoreo_actor_roster_merge`.
      origin = "fuentes",
      phone = list(
        enabled = phone_enabled,
        role = if (phone_enabled) "target" else "none"
      )
    )
  })
  attr(out, "source_contract_present") <- source_contract_present
  out
}

.monitoreo_source_declared_actor_values <- function(data = NULL) {
  if (is.null(data) || !is.data.frame(data) || !nrow(data)) return(character(0))
  sources <- attr(data, "monitoreo_sources", exact = TRUE) %||% list()
  enabled_rows <- .monitoreo_source_rows_enabled(data, sources)
  out <- rep("", nrow(data))
  for (column in intersect(c("dim_actor", ".dim_actor", ".source_actor", "source_actor"), names(data))) {
    values <- trimws(as.character(data[[column]] %||% ""))
    values[is.na(values)] <- ""
    take <- !nzchar(out) & nzchar(values)
    out[take] <- values[take]
  }
  out[!enabled_rows] <- ""

  source_actor <- list()
  for (source in sources) {
    if (!is.list(source)) next
    if (!.monitoreo_bool(source$enabled %||% source$activo, TRUE)) next
    source_id <- trimws(.monitoreo_scalar(source$id, ""))
    dimensions <- source$dimensions %||% source$dimensiones %||% list()
    actor <- if (is.list(dimensions)) trimws(.monitoreo_scalar(dimensions$actor %||% dimensions$unidad, "")) else ""
    if (nzchar(source_id) && nzchar(actor)) source_actor[[source_id]] <- actor
  }
  if (length(source_actor) && ".source_id" %in% names(data)) {
    source_ids <- trimws(as.character(data$.source_id %||% ""))
    for (i in which(!nzchar(out))) out[[i]] <- source_actor[[source_ids[[i]]]] %||% ""
  }
  out
}
