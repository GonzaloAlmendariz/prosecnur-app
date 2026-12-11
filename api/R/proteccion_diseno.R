# proteccion_diseno.R — Protección del diseño del estudio con clave (ADR 0162).
#
# Quien diseña el estudio (Cálculo de muestra, Hojas de ruta y el tipo de la
# Ficha) puede entregar el .pulso al equipo para que haga Material de campo,
# Monitoreo y Procesamiento sin cambiar el diseño por accidente. Es una
# protección contra cambios accidentales, no seguridad: en el .pulso viaja el
# hash con sal de la clave, nunca la clave.
#
# Tres piezas:
# - Estado persistido `proteccion_diseno` (schema proteccion_diseno/v1): activa,
#   sal, hash y fecha. Viaja en state.rds como cualquier clave persistible.
# - Desbloqueo por sesión: vive en un entorno aparte, fuera de la sesión, así
#   que nunca entra al .pulso. Se guarda la huella de la clave con que se
#   desbloqueó: si se abre otro proyecto en la misma sesión, la huella ya no
#   coincide y el diseño vuelve a estar bloqueado.
# - Guardia del motor (plumber_app.R): un filtro rechaza las rutas que existen
#   para cambiar el diseño y un par de hooks compara la huella del diseño antes
#   y después de cualquier otra escritura de esos módulos; si cambió, la
#   deshace y responde 423.

PROTECCION_DISENO_SCHEMA <- "proteccion_diseno/v1"
PROTECCION_DISENO_MODULOS <- c("calc-muestra", "hojas-ruta")
PROTECCION_DISENO_CLAVE_MIN <- 4L
PROTECCION_DISENO_CLAVE_MAX <- 64L

.proteccion_desbloqueos <- new.env(parent = emptyenv())

# Rutas que existen para cambiar el diseño: se rechazan antes de llegar al
# handler, así que tampoco lanzan jobs. `metodo` "*" = cualquier escritura.
# El frontend recibe esta misma lista y bloquea los botones antes de pedir.
.proteccion_diseno_rutas <- function() {
  filas <- list(
    c("POST", "^/api/calc-muestra/estudio$"),
    c("*", "^/api/calc-muestra/componente$"),
    c("POST", "^/api/calc-muestra/calcular$"),
    c("POST", "^/api/calc-muestra/iniciar-estudio$"),
    c("POST", "^/api/calc-muestra/modo-trabajo$"),
    c("POST", "^/api/calc-muestra/marco/(config|construir)$"),
    c("POST", "^/api/calc-muestra/asistencia/referencia$"),
    c("POST", "^/api/calc-muestra/aulas/(certeza|seleccionar|simular-reemplazos|comparar-metodos)$"),
    c("POST", "^/api/calc-muestra/general/(marco|seleccionar)$"),
    c("POST", "^/api/calc-muestra/marco-publico/(declarar|declarar-conteos)$"),
    c("POST", "^/api/calc-muestra/representatividad/declarar$"),
    c("*", "^/api/calc-muestra/historico/"),
    c("POST", "^/api/hojas-ruta/config$"),
    c("POST", "^/api/hojas-ruta/field/from-pilot$"),
    c("POST", "^/api/hojas-ruta/sample-preview$"),
    c("POST", "^/api/hojas-ruta/cuotas-por-ficha$"),
    c("POST", "^/api/hojas-ruta/cuotas/dimensiones$"),
    c("POST", "^/api/hojas-ruta/envio$"),
    c("POST", "^/api/hojas-ruta/icc/aplicar$"),
    c("*", "^/api/hojas-ruta/muestra-rural$"),
    # El tipo de estudio de la Ficha fija el modo de los módulos de diseño.
    c("PUT", "^/api/planner/perfiles$")
  )
  data.frame(
    metodo = vapply(filas, `[[`, character(1), 1L),
    patron = vapply(filas, `[[`, character(1), 2L),
    stringsAsFactors = FALSE
  )
}

# Prefijos cuyas escrituras se miran con la huella del diseño.
.proteccion_diseno_prefijos <- c("/api/calc-muestra/", "/api/hojas-ruta/")

# Claves de Cálculo de muestra que son diseño. Fuera quedan reportes,
# exportaciones, resultados de jobs de análisis y cachés.
.PROTECCION_DISENO_CLAVES_CALC <- c(
  "calc_muestra_estudio",
  "calc_muestra_aulas_config",
  "calc_muestra_general",
  "calc_muestra_representatividad",
  "calc_muestra_aulas_frame",
  "calc_muestra_aulas_selection",
  "calc_muestra_estudios_anteriores",
  "calc_muestra_referencia_asistencia",
  "calc_muestra_referencia_criterios"
)

# Claves que se restauran si una escritura cambió el diseño. Incluye los
# espejos de la corrida activa de Hojas de ruta para no dejarlos desfasados.
.PROTECCION_DISENO_CLAVES_RESTAURAR <- c(
  .PROTECCION_DISENO_CLAVES_CALC,
  "hojas_ruta_runs", "hojas_ruta_config", "hojas_ruta_workspace_outputs",
  "hojas_ruta_active_phase", "hojas_ruta_ui_state", "hojas_ruta_muestra_rural"
)

.proteccion_diseno_sin_estado <- function() {
  list(schema = PROTECCION_DISENO_SCHEMA, activa = FALSE)
}

.proteccion_diseno_leer <- function(s) {
  p <- s[["proteccion_diseno"]]
  if (!is.list(p) || !isTRUE(p$activa) || !nzchar(as.character(p$hash %||% "")[1])) {
    return(.proteccion_diseno_sin_estado())
  }
  p
}

.proteccion_diseno_hash <- function(sal, clave) {
  as.character(openssl::sha256(paste0(sal, ":", clave)))
}

.proteccion_diseno_validar_clave <- function(clave) {
  clave <- if (is.null(clave)) "" else as.character(unlist(clave))[1]
  if (is.na(clave)) clave <- ""
  n <- nchar(clave)
  if (n < PROTECCION_DISENO_CLAVE_MIN || n > PROTECCION_DISENO_CLAVE_MAX) {
    stop_api(422, "E_DISENO_CLAVE_INVALIDA", sprintf(
      "La clave debe tener entre %d y %d caracteres.",
      PROTECCION_DISENO_CLAVE_MIN, PROTECCION_DISENO_CLAVE_MAX
    ))
  }
  clave
}

.proteccion_diseno_exigir_clave <- function(p, clave) {
  clave <- if (is.null(clave)) "" else as.character(unlist(clave))[1]
  if (is.na(clave)) clave <- ""
  if (!identical(.proteccion_diseno_hash(p$sal, clave), as.character(p$hash))) {
    stop_api(403, "E_DISENO_CLAVE_INCORRECTA", "La clave no es la del diseño de este proyecto.")
  }
  invisible(TRUE)
}

#' ¿El diseño de esta sesión está protegido y sin desbloquear?
#' @noRd
proteccion_diseno_bloqueada <- function(sid) {
  if (is.null(sid) || !nzchar(sid)) return(FALSE)
  s <- session_get(sid, required = FALSE)
  if (is.null(s)) return(FALSE)
  p <- .proteccion_diseno_leer(s)
  if (!isTRUE(p$activa)) return(FALSE)
  !identical(.proteccion_desbloqueos[[sid]], as.character(p$hash))
}

#' Estado para el cliente: si está activa, si esta sesión la desbloqueó y qué
#' rutas rechaza el motor mientras esté bloqueada.
#' @noRd
proteccion_diseno_estado <- function(sid) {
  s <- session_get(sid)
  p <- .proteccion_diseno_leer(s)
  activa <- isTRUE(p$activa)
  rutas <- .proteccion_diseno_rutas()
  list(
    activa = activa,
    bloqueada = activa && proteccion_diseno_bloqueada(sid),
    desde = if (activa) as.character(p$desde %||% "") else "",
    modulos = as.list(PROTECCION_DISENO_MODULOS),
    rutas_bloqueadas = lapply(seq_len(nrow(rutas)), function(i) {
      list(metodo = rutas$metodo[i], patron = rutas$patron[i])
    })
  )
}

proteccion_diseno_activar <- function(sid, clave) {
  s <- session_get(sid)
  if (isTRUE(.proteccion_diseno_leer(s)$activa)) {
    stop_api(409, "E_DISENO_PROTECCION_ESTADO", "El diseño ya está protegido. Quita la protección para cambiar la clave.")
  }
  clave <- .proteccion_diseno_validar_clave(clave)
  sal <- paste(as.character(openssl::rand_bytes(16)), collapse = "")
  hash <- .proteccion_diseno_hash(sal, clave)
  session_set(sid, "proteccion_diseno", list(
    schema = PROTECCION_DISENO_SCHEMA,
    activa = TRUE,
    sal = sal,
    hash = hash,
    desde = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  ))
  # Quien la pone sigue trabajando: queda desbloqueada en esta sesión y el
  # .pulso guardado se abre bloqueado.
  assign(sid, hash, envir = .proteccion_desbloqueos)
  proteccion_diseno_estado(sid)
}

proteccion_diseno_desbloquear <- function(sid, clave) {
  p <- .proteccion_diseno_leer(session_get(sid))
  if (!isTRUE(p$activa)) {
    stop_api(409, "E_DISENO_PROTECCION_ESTADO", "El diseño de este proyecto no está protegido.")
  }
  .proteccion_diseno_exigir_clave(p, clave)
  assign(sid, as.character(p$hash), envir = .proteccion_desbloqueos)
  proteccion_diseno_estado(sid)
}

proteccion_diseno_bloquear <- function(sid) {
  session_get(sid)
  if (exists(sid, envir = .proteccion_desbloqueos, inherits = FALSE)) {
    rm(list = sid, envir = .proteccion_desbloqueos)
  }
  proteccion_diseno_estado(sid)
}

proteccion_diseno_quitar <- function(sid, clave) {
  p <- .proteccion_diseno_leer(session_get(sid))
  if (!isTRUE(p$activa)) {
    stop_api(409, "E_DISENO_PROTECCION_ESTADO", "El diseño de este proyecto no está protegido.")
  }
  .proteccion_diseno_exigir_clave(p, clave)
  session_set(sid, "proteccion_diseno", .proteccion_diseno_sin_estado())
  proteccion_diseno_bloquear(sid)
}

# --- Guardia del motor -------------------------------------------------------

.proteccion_diseno_es_escritura <- function(req) {
  !toupper(as.character(req$REQUEST_METHOD %||% "GET")) %in% c("GET", "HEAD", "OPTIONS")
}

.proteccion_diseno_sid <- function(req) {
  sid <- as.character(req$HTTP_X_PULSO_SESSION %||% "")[1]
  if (is.na(sid)) "" else sid
}

#' ¿La ruta existe para cambiar el diseño?
#' @noRd
proteccion_diseno_ruta_bloqueada <- function(metodo, ruta) {
  rutas <- .proteccion_diseno_rutas()
  metodo <- toupper(as.character(metodo)[1])
  ruta <- as.character(ruta)[1]
  any(vapply(seq_len(nrow(rutas)), function(i) {
    (identical(rutas$metodo[i], "*") || identical(rutas$metodo[i], metodo)) && grepl(rutas$patron[i], ruta)
  }, logical(1)))
}

.proteccion_diseno_error <- function() {
  list(
    code = "E_DISENO_PROTEGIDO",
    message = "El diseño del estudio está protegido. Desbloquéalo con la clave en Ajustes, Proyecto, para cambiarlo."
  )
}

# Huella del diseño. Se compara por JSON (como .hojas_ruta_runs_huella) porque
# el ida y vuelta por el cliente cambia tipos sin cambiar valores. De Hojas de
# ruta cuentan la configuración de cada corrida, la muestra seleccionada y la
# cuota; la posición de la UI y las vistas previas, no.
.proteccion_diseno_huella <- function(s) {
  runs <- s$hojas_ruta_runs
  hojas <- if (is.list(runs)) {
    lapply(runs, function(run) {
      if (!is.list(run)) return(run)
      cfg <- if (is.list(run$config)) hojas_ruta_integrada_normalize_config(run$config) else run$config
      salidas <- .hojas_ruta_workspace_outputs_normalize(run$workspace_outputs %||% list())
      list(config = cfg, sample = salidas$sample, quota = salidas$quota,
           pilot_exclusion_mode = .hojas_ruta_pilot_exclusion_mode_normalize(
             run$pilot_exclusion_mode %||% run$pilotExclusionMode, "exclude_titulars"))
    })
  } else {
    NULL
  }
  piezas <- list(
    hojas = hojas,
    rural = s$hojas_ruta_muestra_rural,
    calc = s[intersect(names(s), .PROTECCION_DISENO_CLAVES_CALC)]
  )
  texto <- tryCatch(
    as.character(jsonlite::toJSON(piezas, auto_unbox = TRUE, digits = NA, null = "null", na = "null", force = TRUE)),
    error = function(e) paste(deparse(piezas), collapse = "")
  )
  digest::digest(texto, algo = "xxhash64", serialize = FALSE)
}

.proteccion_diseno_mira <- function(req) {
  if (!.proteccion_diseno_es_escritura(req)) return(FALSE)
  ruta <- as.character(req$PATH_INFO %||% "")[1]
  any(startsWith(ruta, .proteccion_diseno_prefijos))
}

#' Filtro de plumber: rechaza con 423 las rutas de diseño mientras esté
#' bloqueado. Interno: lo monta build_plumber_app().
#' @noRd
.proteccion_diseno_filtro <- function(req, res) {
  if (.proteccion_diseno_es_escritura(req)) {
    sid <- .proteccion_diseno_sid(req)
    if (nzchar(sid) &&
        proteccion_diseno_ruta_bloqueada(req$REQUEST_METHOD, req$PATH_INFO %||% "") &&
        proteccion_diseno_bloqueada(sid)) {
      err <- .proteccion_diseno_error()
      stop_api(423, err$code, err$message)
    }
  }
  plumber::forward()
}

#' Hooks de plumber: huella antes y después de cada escritura de Cálculo de
#' muestra y Hojas de ruta. Si el diseño cambió con el candado puesto, se
#' restaura y la respuesta pasa a ser el 423.
#' @noRd
.api_proteccion_diseno_hooks <- function(pr) {
  plumber::pr_hooks(pr, list(
    preroute = function(data, req, res) {
      data$proteccion_diseno <- NULL
      if (!.proteccion_diseno_mira(req)) return(invisible(NULL))
      sid <- .proteccion_diseno_sid(req)
      if (!nzchar(sid) || !proteccion_diseno_bloqueada(sid)) return(invisible(NULL))
      s <- session_get(sid, required = FALSE)
      if (is.null(s)) return(invisible(NULL))
      claves <- intersect(.PROTECCION_DISENO_CLAVES_RESTAURAR, names(s))
      data$proteccion_diseno <- list(sid = sid, huella = .proteccion_diseno_huella(s), copia = s[claves], claves = claves)
      invisible(NULL)
    },
    postroute = function(data, req, res, value) {
      antes <- data$proteccion_diseno
      if (is.null(antes)) return(value)
      data$proteccion_diseno <- NULL
      s <- session_get(antes$sid, required = FALSE)
      if (is.null(s) || identical(.proteccion_diseno_huella(s), antes$huella)) return(value)
      ausentes <- setdiff(intersect(.PROTECCION_DISENO_CLAVES_RESTAURAR, names(s)), antes$claves)
      s <- .session_state_clear(s, ausentes)
      if (length(antes$claves)) s[antes$claves] <- unname(antes$copia)
      .session_env[[antes$sid]] <- s
      message(sprintf("[prosecnur-app] proteccion_diseno: %s %s deshecho", req$REQUEST_METHOD, req$PATH_INFO))
      res$status <- 423L
      list(error = .proteccion_diseno_error())
    }
  ))
}
