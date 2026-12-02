# collection_mail_calendario.R — Material de campo › Correo › Entrega › Cronograma del estudio.
#
# Calendario académico que el analista declara en el cronograma: fechas de referencia (nombre, desde, hasta) que la
# grilla y el Excel pintan en gris. Grano: un evento por fila, del estudio (no por campaña ni por base).
#
# Clave de sesión `material_correo_calendario` (persistible, sin datos personales):
#   list(schema = "material_correo_calendario/v1", revision = <int>, eventos = list(list(id, nombre, desde, hasta)))
# Fechas AAAA-MM-DD, hasta >= desde, nombre de hasta 80 caracteres. La escritura reemplaza la lista entera y exige
# la revisión que el cliente leyó.

MATERIAL_CORREO_CALENDARIO_SCHEMA <- "material_correo_calendario/v1"
.CMAIL_CAL_NOMBRE_MAX <- 80L
.CMAIL_CAL_EVENTOS_MAX <- 200L

# Lectura tolerante: lo que no tiene forma de evento (fecha ilegible, hasta < desde) se ignora al leer; la
# escritura nunca lo deja pasar.
.cmail_cal_almacen <- function(s) {
  x <- s$material_correo_calendario
  eventos <- list()
  if (is.list(x) && is.list(x$eventos)) {
    for (e in unname(x$eventos)) {
      desde <- .cmail_crono_fecha(e$desde); hasta <- .cmail_crono_fecha(e$hasta)
      nombre <- .cmail_one(e$nombre)
      if (is.na(desde) || is.na(hasta) || hasta < desde || is.null(nombre)) next
      eventos[[length(eventos) + 1L]] <- list(id = .cmail_one(e$id) %||% sprintf("fecha-%d", length(eventos) + 1L),
                                              nombre = nombre, desde = format(desde), hasta = format(hasta))
    }
  }
  rev <- suppressWarnings(as.integer(unlist(x$revision)))
  list(schema = MATERIAL_CORREO_CALENDARIO_SCHEMA,
       revision = if (length(rev) && !is.na(rev[[1]]) && rev[[1]] >= 0L) rev[[1]] else 0L, eventos = eventos)
}

# Valida la lista entera. Devuelve list(eventos, problemas); problemas = list(list(path, code, message)).
.cmail_cal_validar <- function(eventos) {
  problemas <- list()
  add <- function(path, code, message) problemas[[length(problemas) + 1L]] <<- list(path = path, code = code, message = message)
  if (!is.list(eventos) || (length(eventos) && !is.null(names(eventos)))) {
    add("eventos", "not_list", "eventos es una lista de fechas con nombre, desde y hasta.")
    return(list(eventos = list(), problemas = problemas))
  }
  if (length(eventos) > .CMAIL_CAL_EVENTOS_MAX) {
    add("eventos", "too_many", sprintf("El calendario admite hasta %d fechas.", .CMAIL_CAL_EVENTOS_MAX))
  }
  out <- list(); ids <- character(0)
  for (i in seq_along(eventos)) {
    e <- eventos[[i]]; p <- sprintf("eventos[%d]", i)
    nombre <- trimws(gsub("[[:cntrl:]]+", " ", .cmail_one(e$nombre) %||% ""))
    if (!nzchar(nombre)) add(paste0(p, ".nombre"), "required", "Falta el nombre de la fecha.")
    else if (nchar(nombre) > .CMAIL_CAL_NOMBRE_MAX) {
      add(paste0(p, ".nombre"), "text_too_long", sprintf("El nombre supera %d caracteres.", .CMAIL_CAL_NOMBRE_MAX))
    }
    desde <- .cmail_crono_fecha(e$desde); hasta <- .cmail_crono_fecha(e$hasta)
    if (is.na(desde)) add(paste0(p, ".desde"), "bad_date", "La fecha de inicio debe ser AAAA-MM-DD y existir.")
    if (is.na(hasta)) add(paste0(p, ".hasta"), "bad_date", "La fecha de fin debe ser AAAA-MM-DD y existir.")
    if (!is.na(desde) && !is.na(hasta) && hasta < desde) {
      add(paste0(p, ".hasta"), "range_inverted", "La fecha de fin no puede ser anterior a la de inicio.")
    }
    id <- .cmail_one(e$id)
    if (is.null(id) || !nzchar(id)) { k <- i; repeat { id <- sprintf("fecha-%d", k); if (!(id %in% ids)) break; k <- k + 1L } }
    if (id %in% ids) add(paste0(p, ".id"), "duplicate_id", "Dos fechas comparten el mismo id.")
    ids <- c(ids, id)
    if (nzchar(nombre) && !is.na(desde) && !is.na(hasta)) {
      out[[length(out) + 1L]] <- list(id = id, nombre = nombre, desde = format(desde), hasta = format(hasta))
    }
  }
  list(eventos = out, problemas = problemas)
}

#' Reemplaza el calendario académico del estudio (PUT).
#'
#' @param expected_revision revisión que el cliente leyó (409 si es vieja).
#' @param eventos lista entera de `list(id?, nombre, desde, hasta)`.
#' @return el modelo del cronograma, con el calendario nuevo.
#' @keywords internal
collection_mail_calendario_put <- function(sid, expected_revision, eventos) {
  s <- session_get(sid)
  actual <- .cmail_cal_almacen(s)
  esperada <- suppressWarnings(as.integer(unlist(expected_revision)))
  if (length(esperada) != 1L || is.na(esperada)) {
    stop_api(422, "E_MAIL_CRONOGRAMA_CALENDARIO", "Falta expected_revision.",
             details = list(problemas = list(list(path = "expected_revision", code = "required",
                                                  message = "expected_revision es un entero."))))
  }
  if (!identical(esperada, actual$revision)) {
    stop_api(409, "E_MAIL_CRONOGRAMA_REVISION", "El calendario académico cambió desde que se abrió la pantalla.",
             details = list(expected_revision = esperada, current_revision = actual$revision))
  }
  v <- .cmail_cal_validar(eventos)
  if (length(v$problemas)) {
    stop_api(422, "E_MAIL_CRONOGRAMA_CALENDARIO", "El calendario académico tiene fechas que no se pueden guardar.",
             details = list(problemas = v$problemas))
  }
  session_set(sid, "material_correo_calendario",
              list(schema = MATERIAL_CORREO_CALENDARIO_SCHEMA, revision = actual$revision + 1L, eventos = unname(v$eventos)))
  c(list(ok = TRUE), .cmail_crono_de_sesion(sid))
}
