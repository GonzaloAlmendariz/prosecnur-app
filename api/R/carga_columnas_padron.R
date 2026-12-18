# Carga › Variables de la base: anexar columnas del padrón de Monitoreo.
#
# En un estudio por correo las respuestas no traen el público ni los segmentos
# de la persona (unidad académica, dedicación docente, año de egreso): esos
# datos viven en el padrón que Monitoreo cruzó con cada respuesta. El formulario
# sólo lleva el enlace personal. Sin ellos, Procesamiento no puede separar a los
# docentes de los administrativos que respondieron el mismo formulario ni
# comparar segmentos de un mismo público.
#
# Monitoreo ya decidió qué fila del padrón corresponde a cada respuesta: es el
# `case_rollup` del avance (público, llave de la persona y fila del padrón). Aquí
# se arma con ese cruce una tabla `identificador de la respuesta → columnas del
# padrón` y se entrega como un archivo más a la vía de anexar columnas
# (carga_columnas_anexadas.R): la persona elige el identificador común y las
# columnas igual que con un archivo propio, y lo anexado se guarda en la meta de
# la base.
#
# Qué columnas salen: las que sirven de corte en Monitoreo (`.mcu_variables`):
# sin identificadores (columnas con casi un valor por persona, como el correo o
# el nombre) ni columnas técnicas. Más el público de la respuesta, que sale del
# cruce y no de una columna. Nada se infiere: una respuesta que Monitoreo no
# cruzó con nadie, o que cruzó con dos filas, queda sin dato.

# Un formulario puede traer su propio campo `publico` (oculto, desde el enlace) y
# vacío: el del padrón lleva otro nombre para no chocar con él.
.PADRON_COLUMNA_PUBLICO <- "publico_padron"

# Identificadores con los que una base de Procesamiento puede traer el id de la
# respuesta en la plataforma, en orden de preferencia.
.PADRON_CLAVES_BASE <- c("response_id", "_id", "respondent_id", "_uuid")

#' Nombre de variable para una columna del padrón: minúsculas, sin tildes ni espacios.
#' @keywords internal
.padron_nombre_variable <- function(x) {
  x <- stringi::stri_trans_general(enc2utf8(as.character(x)), "Latin-ASCII")
  out <- .estudio_suggestion_slug(x, "columna")
  out <- gsub("-", "_", out, fixed = TRUE)
  if (grepl("^[0-9]", out)) out <- paste0("v_", out)
  out
}

#' El corte de Monitoreo tal como lo lee el cruce: fuentes, público heredado del padrón y perfil.
#' @keywords internal
.padron_corte <- function(s) {
  snapshot <- s$monitoreo_snapshot %||% NULL
  if (!is.list(snapshot) || !is.data.frame(snapshot$data) || !nrow(snapshot$data)) {
    stop_api(409, "E_PADRON_SIN_MONITOREO",
             "Este proyecto no tiene un corte de Monitoreo con padrón: el padrón se lee de ahí.")
  }
  sources <- monitoreo_normalize_sources(s$monitoreo_sources %||% list())
  data <- .monitoreo_apply_source_metadata_to_data(snapshot$data, sources)
  cfg <- monitoreo_normalize_config(s$monitoreo_config %||% list(), data)
  profile <- cfg$monitoreo_profile %||% list()
  if (!any(.monitoreo_report_role_mask(data, "universo"))) {
    stop_api(409, "E_PADRON_SIN_MONITOREO",
             "El corte de Monitoreo no tiene padrón (fuente con rol universo).")
  }
  data <- monitoreo_heredar_actor_del_padron(data, profile)
  # El cruce ya calculado en el avance si corresponde a este corte; si no, se rehace.
  cache <- s$monitoreo_dashboard_cache_queries_summary %||% NULL
  saved_token <- as.character(s$monitoreo_dashboard_cache_token_queries_summary %||% "")[1]
  internal <- NULL
  if (is.list(cache) && length(saved_token) && !is.na(saved_token) && nzchar(saved_token)) {
    expected <- .monitoreo_dashboard_cache_token(snapshot, .monitoreo_apply_source_metadata_to_data(snapshot$data, sources),
                                                 cfg, report_scope = "queries_summary")
    if (identical(saved_token, expected)) {
      internal <- (cache$acreditacion_reports %||% list())$internal_queries %||% NULL
    }
  }
  rollup <- .monitoreo_acreditacion_case_rollup_df(data, profile, internal_queries = internal)
  list(data = data, profile = profile, rollup = rollup)
}

#' Tabla `response_id → columnas del padrón` de las respuestas que Monitoreo cruzó.
#'
#' Una fila por respuesta con id. `publico` es el público de la respuesta según
#' el cruce; las demás columnas salen de su fila en el padrón. Devuelve también
#' qué columna del padrón dio cada variable.
#' @keywords internal
monitoreo_respuestas_con_padron <- function(data, profile, rollup) {
  rollup <- .monitoreo_workbook_df(rollup)
  vacia <- list(tabla = data.frame(response_id = character(0), stringsAsFactors = FALSE), origen = list())
  if (!nrow(rollup) || !is.data.frame(data) || !nrow(data)) return(vacia)

  units <- .monitoreo_report_units(profile, data)
  indice <- new.env(hash = TRUE, parent = emptyenv())
  agregar <- function(llave, fila) {
    previo <- get0(llave, envir = indice, inherits = FALSE)
    assign(llave, unique(c(previo, fila)), envir = indice)
  }
  columnas <- character(0)
  for (unit in units) {
    mask <- .monitoreo_report_unit_mask(data, unit, roles = "universo")
    if (!any(mask, na.rm = TRUE)) next
    idx <- which(mask)
    base <- data[idx, , drop = FALSE]
    detalles <- .monitoreo_report_key_details(base, profile, "universo")
    ids <- .monitoreo_report_first_values(base, c(
      "CodPulso", "Cod Pulso", "Cód Pulso", "Codigo Pulso", "Código Pulso", "Código PUCP", "Codigo PUCP",
      "Código", "Codigo", "ID", "id", "correo", "email", "E-mail", "CORREO PUCP",
      "Nombre", "Nombres", "Apellidos"
    ))
    sin_id <- !nzchar(trimws(ids)) | is.na(ids)
    ids[sin_id] <- paste0("Fila base ", idx[sin_id])
    actor_key <- .monitoreo_report_unit_key(unit$label)
    for (i in seq_along(idx)) {
      case_key <- .monitoreo_publication_accreditation_actor_advance_case_key(detalles[[i]], idx[[i]], ids[[i]])
      if (nzchar(case_key)) agregar(paste(actor_key, "case", case_key, sep = "\r"), idx[[i]])
      agregar(paste(actor_key, "record", trimws(ids[[i]]), sep = "\r"), idx[[i]])
    }
    columnas <- union(columnas, vapply(.mcu_variables(base), function(v) v$variable, character(1)))
  }

  response_id <- trimws(as.character(rollup$response_id %||% rep("", nrow(rollup))))
  actor <- as.character(rollup$actor %||% rep("", nrow(rollup)))
  case_key <- trimws(as.character(rollup$case_key %||% rep("", nrow(rollup))))
  record <- trimws(as.character(rollup$base_record %||% rep("", nrow(rollup))))
  fila <- vapply(seq_len(nrow(rollup)), function(i) {
    if (!nzchar(response_id[[i]])) return(NA_integer_)
    ak <- .monitoreo_report_unit_key(actor[[i]])
    hits <- get0(paste(ak, "case", case_key[[i]], sep = "\r"), envir = indice, inherits = FALSE)
    if (!length(hits) && nzchar(record[[i]])) {
      hits <- get0(paste(ak, "record", record[[i]], sep = "\r"), envir = indice, inherits = FALSE)
    }
    if (length(hits) == 1L) as.integer(hits) else NA_integer_
  }, integer(1))

  # Una respuesta repetida en el rollup (dos filas con el mismo id) no decide: queda sin dato.
  validas <- nzchar(response_id)
  repetidas <- response_id %in% response_id[validas][duplicated(response_id[validas])]
  fila[repetidas] <- NA_integer_
  conservar <- validas & !duplicated(response_id)

  tabla <- data.frame(response_id = response_id[conservar], stringsAsFactors = FALSE)
  origen <- list()
  publico <- ifelse(is.na(fila), NA_character_, actor)
  tabla[[.PADRON_COLUMNA_PUBLICO]] <- publico[conservar]
  origen[[.PADRON_COLUMNA_PUBLICO]] <- "Público (cruce de Monitoreo)"
  for (col in columnas) {
    nombre <- .padron_nombre_variable(col)
    while (nombre %in% names(tabla)) nombre <- paste0(nombre, "_2")
    valores <- as.character(data[[col]])[fila]
    valores[!is.na(valores) & !nzchar(trimws(valores))] <- NA_character_
    tabla[[nombre]] <- valores[conservar]
    origen[[nombre]] <- col
  }
  list(tabla = tabla, origen = origen)
}

#' Columna de la base que trae el id de la respuesta y cuántos casos cruzan por ella.
#' @keywords internal
.padron_clave_de_base <- function(datos, ids) {
  mejor <- list(clave = "", n = 0L)
  for (clave in intersect(.PADRON_CLAVES_BASE, names(datos))) {
    n <- sum(.anexar_valores_clave(datos[[clave]]) %in% ids)
    if (n > mejor$n) mejor <- list(clave = clave, n = as.integer(n))
  }
  mejor
}

#' Arma el archivo del padrón para una base y lo registra como un archivo subido.
#'
#' Devuelve el `file_id` que la vía de anexar lee como cualquier archivo propio,
#' la columna de la base por la que cruza y cuántas respuestas de la base tienen
#' fila en el padrón.
#' @keywords internal
base_columnas_padron_archivo <- function(sid, base) {
  datos <- .anexar_datos_base(sid, base)
  s <- session_get(sid)
  corte <- .padron_corte(s)
  armado <- monitoreo_respuestas_con_padron(corte$data, corte$profile, corte$rollup)
  tabla <- armado$tabla
  if (!nrow(tabla)) {
    stop_api(409, "E_PADRON_SIN_CRUCE", "Monitoreo todavía no cruzó respuestas con el padrón.")
  }
  clave <- .padron_clave_de_base(datos, tabla$response_id)
  if (!nzchar(clave$clave) || clave$n == 0L) {
    stop_api(422, "E_PADRON_SIN_CLAVE", paste(
      "Ninguna respuesta de esta base tiene el mismo identificador que las respuestas de Monitoreo.",
      "La base debe traer el id de la respuesta de la plataforma (response_id o _id)."
    ), list(claves_buscadas = as.list(.PADRON_CLAVES_BASE)))
  }
  names(tabla)[names(tabla) == "response_id"] <- clave$clave
  # Sólo las respuestas de esta base: el archivo no lleva el padrón de otros públicos.
  tabla <- tabla[tabla[[clave$clave]] %in% .anexar_valores_clave(datos[[clave$clave]]), , drop = FALSE]
  con_dato <- vapply(names(tabla), function(v) v == clave$clave || any(!is.na(tabla[[v]])), logical(1))
  tabla <- tabla[, con_dato, drop = FALSE]
  # En libro y no en CSV: el lector de CSV reescribe `_id` como `X_id` y la
  # clave dejaría de ser la de la base.
  ruta <- tempfile("padron_monitoreo_", fileext = ".xlsx")
  on.exit(unlink(ruta), add = TRUE)
  openxlsx::write.xlsx(tabla, ruta, keepNA = FALSE)
  nombre <- sprintf("Padrón de Monitoreo (%s).xlsx", base)
  meta <- save_upload(sid, "data", nombre, readBin(ruta, "raw", file.info(ruta)$size))
  list(
    file_id = meta$file_id,
    clave = clave$clave,
    n_base = nrow(datos),
    n_con_padron = sum(!is.na(tabla[[.PADRON_COLUMNA_PUBLICO]] %||% NA)),
    origen = armado$origen[intersect(names(armado$origen), names(tabla))]
  )
}

# POST /api/estudio/base/anexar/padron {nombre} → {ok, file_id, clave, n_base, n_con_padron, origen}
mount_carga_columnas_padron <- function(pr) {
  pr |>
    plumber::pr_post("/api/estudio/base/anexar/padron", wrap_endpoint(function(req, res, ...) {
      b <- .anexar_body(req)
      c(list(ok = TRUE), base_columnas_padron_archivo(session_header(req), as.character(b$nombre %||% "")))
    }))
}
