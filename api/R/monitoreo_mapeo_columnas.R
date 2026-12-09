# =============================================================================
# monitoreo_mapeo_columnas.R — qué columna lee el telefónico para cada dato
# =============================================================================
#
# El telefónico busca cada dato del barrido y del universo (responsable, status,
# intentos, fecha, observación, origen, teléfono) por nombre de columna, con una
# lista de alias por lector. Si la hoja lo titula distinto, el lector no lo
# encuentra y la cifra sale vacía sin aviso. Esta pieza:
#
#   1. dice, por fuente y por dato, qué columna encontró la última lectura
#      (`monitoreo_columnas_de_fuentes`), con los alias en el MISMO orden que los
#      lectores (`.monitoreo_report_col`, `.monitoreo_report_status_values`,
#      `.monitoreo_report_attempt_values`, `.monitoreo_report_date_values`,
#      `.monitoreo_cola_*`, `.monitoreo_report_phone_contact_mask`);
#   2. deja elegirla a mano: la fuente guarda `column_map` (dato -> columna) y
#      `monitoreo_aplicar_mapeo_columnas()` copia esa columna al nombre canónico
#      que el lector busca primero. Corre en cada lectura
#      (`.monitoreo_add_source_columns`) y, al guardar el mapeo, sobre las filas
#      ya leídas de esa fuente, para que la cifra cambie sin volver a leer.
#
# La encuesta en la plataforma no se mapea aquí: su llave se declara en Llave y
# filtros (`declared_person_code_var`) y el consentimiento en Filtro de efectiva.
# Para ella solo se informa qué columna se encontró.
# =============================================================================

.MONITOREO_MAPEO_DATOS <- list(
  responsable = list(canon = "Responsable", piezas = "barrido",
    alias = c("Responsable", "responsable", "collector_name", "recopilador", "Encuestador", "Enumerador", "Operador")),
  estado = list(canon = "Status", piezas = "barrido",
    alias = c("Status", "Estatus", "Estado", "Estado campo", "Estado avance")),
  intento = list(canon = "Intentos", piezas = "barrido",
    alias = c("Intentos", "Nro intentos", "Nro. intentos", "Numero de intentos", "Número de intentos",
              "# intentos", "Cantidad intentos", "Intento", "attempts", "call_attempts", "n_attempts")),
  fecha = list(canon = "Fecha", piezas = "barrido",
    alias = c("Fecha", "Fecha barrido", "Fecha de contacto", "Fecha de llamada")),
  observacion = list(canon = "Observación", piezas = "barrido",
    alias = c("Observación", "Observacion", "Observaciones", "Observación del barrido")),
  origen = list(canon = "Origen", piezas = "universo", alias = c("Origen")),
  telefono = list(canon = "Teléfono", piezas = "universo", patron = "telefono|celular|phone|fono")
)

# Datos que se informan (sin mapeo) para la encuesta en la plataforma.
.MONITOREO_MAPEO_PLATAFORMA <- list(
  fecha = c("kobo_timestamp_iso", "kobo_fecha_iso", "kobo_fecha", "_submission_time", "submission_time",
            "submitted_at", "date_submitted", "date_modified", "date_created", "end_time", "end", "date"),
  respuesta = c("response_status", "Estado", "estado", "Estatus", "status", "_status")
)

.monitoreo_mapeo_columna_detectada <- function(nombres, dato) {
  def <- .MONITOREO_MAPEO_DATOS[[dato]]
  if (is.null(def) || !length(nombres)) return("")
  limpios <- .monitoreo_text_key(nombres)
  if (!is.null(def$patron)) {
    hit <- which(grepl(def$patron, limpios, perl = TRUE))
    return(if (length(hit)) nombres[[hit[[1]]]] else "")
  }
  .monitoreo_report_col(stats::setNames(as.data.frame(matrix(nrow = 0, ncol = length(nombres))), nombres), def$alias)
}

#' Mapeo dato -> columna que declara la fuente, solo con datos conocidos.
#' @noRd
monitoreo_mapeo_de_fuente <- function(src) {
  raw <- src$column_map %||% src$columnMap %||% list()
  if (is.data.frame(raw)) raw <- as.list(raw[1, , drop = FALSE])
  if (!is.list(raw) || !length(raw)) return(list())
  out <- list()
  for (dato in intersect(names(raw), names(.MONITOREO_MAPEO_DATOS))) {
    col <- trimws(.monitoreo_scalar(raw[[dato]], ""))
    if (nzchar(col)) out[[dato]] <- col
  }
  out
}

#' Copia cada columna mapeada al nombre canónico que su lector busca primero.
#' Una columna mapeada que la lectura no trajo se deja como está (el aviso lo
#' da `monitoreo_columnas_de_fuentes`). `filas` acota la copia a las filas de
#' la fuente cuando `data` junta varias.
#' @noRd
monitoreo_aplicar_mapeo_columnas <- function(data, source, filas = NULL) {
  mapeo <- monitoreo_mapeo_de_fuente(source)
  if (!length(mapeo) || !is.data.frame(data) || !ncol(data)) return(data)
  if (is.null(filas)) filas <- seq_len(nrow(data))
  for (dato in names(mapeo)) {
    col <- mapeo[[dato]]
    canon <- .MONITOREO_MAPEO_DATOS[[dato]]$canon
    if (!col %in% names(data) || identical(col, canon)) next
    if (!canon %in% names(data)) data[[canon]] <- if (nrow(data)) NA_character_ else character(0)
    # Lo que decía la columna canónica antes del mapeo, para devolverlo si se
    # quita (`monitoreo_quitar_mapeo_columna`). Con punto: no es columna de la hoja.
    previo <- .monitoreo_mapeo_previo(canon)
    if (!previo %in% names(data)) data[[previo]] <- as.character(data[[canon]])
    if (length(filas)) data[[canon]][filas] <- as.character(data[[col]][filas])
  }
  data
}

.monitoreo_mapeo_previo <- function(canon) paste0(".mapeo_previo_", .monitoreo_safe_name(canon))

#' Devuelve a la columna canónica de un dato lo que decía antes del mapeo, en
#' las filas de la fuente. Sin respaldo (un corte de antes de este cambio) no
#' toca nada: el dato vuelve a buscarse por nombre desde la próxima lectura.
#' @noRd
monitoreo_quitar_mapeo_columna <- function(data, dato, filas) {
  canon <- .MONITOREO_MAPEO_DATOS[[dato]]$canon
  previo <- .monitoreo_mapeo_previo(canon %||% "")
  if (is.null(canon) || !is.data.frame(data) || !previo %in% names(data) || !length(filas)) return(data)
  data[[canon]][filas] <- data[[previo]][filas]
  data
}

.monitoreo_mapeo_pieza <- function(src, hay_universo) {
  rol <- .monitoreo_scalar(src$role, "")
  switch(rol,
    barrido = if (isTRUE(hay_universo)) "barrido" else c("barrido", "universo"),
    universo = "universo",
    respuestas = "plataforma",
    character(0)
  )
}

#' Columnas que trajo la última lectura de cada fuente del telefónico y, por
#' dato, cuál se lee: la elegida a mano o la que encontró el alias.
#' @noRd
monitoreo_columnas_de_fuentes <- function(sources, data) {
  sources <- Filter(function(s) isTRUE(s$enabled), monitoreo_normalize_sources(sources))
  hay_universo <- any(vapply(sources, function(s) identical(.monitoreo_scalar(s$role, ""), "universo"), logical(1)))
  tiene_datos <- is.data.frame(data) && nrow(data) && ".source_id" %in% names(data)
  out <- list()
  for (src in sources) {
    piezas <- .monitoreo_mapeo_pieza(src, hay_universo)
    if (!length(piezas)) next
    filas <- if (tiene_datos) which(as.character(data$.source_id) == src$id) else integer(0)
    columnas <- character(0)
    if (length(filas)) {
      candidatas <- setdiff(names(data), names(data)[grepl("^\\.|^dim_", names(data))])
      con_valor <- vapply(candidatas, function(nm) {
        v <- data[[nm]][filas]
        any(!is.na(v) & nzchar(trimws(as.character(v))))
      }, logical(1))
      columnas <- candidatas[con_valor]
      canon <- vapply(.MONITOREO_MAPEO_DATOS, `[[`, character(1), "canon")
      mapeo <- monitoreo_mapeo_de_fuente(src)
      # El nombre canónico que creó el mapeo no es una columna de la hoja.
      creadas <- canon[names(mapeo)][!canon[names(mapeo)] %in% unlist(mapeo)]
      columnas <- setdiff(columnas, creadas)
    }
    mapeo <- monitoreo_mapeo_de_fuente(src)
    datos <- list()
    if ("plataforma" %in% piezas) {
      for (dato in names(.MONITOREO_MAPEO_PLATAFORMA)) {
        hit <- .monitoreo_report_col(stats::setNames(as.data.frame(matrix(nrow = 0, ncol = length(columnas))), columnas), .MONITOREO_MAPEO_PLATAFORMA[[dato]])
        datos[[length(datos) + 1L]] <- list(dato = dato, columna = hit, elegida = FALSE, encontrada = nzchar(hit), mapeable = FALSE)
      }
    } else {
      for (dato in names(.MONITOREO_MAPEO_DATOS)) {
        if (!.MONITOREO_MAPEO_DATOS[[dato]]$piezas %in% piezas) next
        elegida <- mapeo[[dato]] %||% ""
        hit <- if (nzchar(elegida)) elegida else .monitoreo_mapeo_columna_detectada(columnas, dato)
        datos[[length(datos) + 1L]] <- list(
          dato = dato, columna = hit, elegida = nzchar(elegida),
          encontrada = nzchar(hit) && hit %in% columnas, mapeable = TRUE
        )
      }
    }
    out[[length(out) + 1L]] <- list(
      source_id = src$id, label = .monitoreo_scalar(src$label, ""), role = .monitoreo_scalar(src$role, ""),
      leida = length(filas) > 0L, columnas = as.list(columnas), datos = datos
    )
  }
  out
}

.monitoreo_mapeo_estado <- function(sid) {
  s <- session_get(sid)
  snapshot <- s$monitoreo_snapshot %||% NULL
  data <- if (is.list(snapshot) && is.data.frame(snapshot$data)) snapshot$data else data.frame()
  list(ok = TRUE, fuentes = monitoreo_columnas_de_fuentes(s$monitoreo_sources %||% list(), data))
}

mount_monitoreo_mapeo_columnas <- function(pr) {
  ruta <- "/api/monitoreo/fuentes/columnas"
  pr |>
    plumber::pr_get(ruta, wrap_endpoint(function(req, res, ...) {
      .monitoreo_mapeo_estado(.monitoreo_session(req, res))
    })) |>
    plumber::pr_post(ruta, wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      parsed <- .monitoreo_parse_body(req)
      source_id <- trimws(.monitoreo_scalar(parsed$source_id, ""))
      dato <- trimws(.monitoreo_scalar(parsed$dato, ""))
      columna <- trimws(.monitoreo_scalar(parsed$columna, ""))
      if (!dato %in% names(.MONITOREO_MAPEO_DATOS)) {
        stop_api(400, "E_MONITOREO_MAPEO_DATO", sprintf("El dato \"%s\" no se elige a mano.", dato))
      }
      s <- session_get(sid)
      sources <- monitoreo_normalize_sources(s$monitoreo_sources %||% list())
      ids <- vapply(sources, `[[`, character(1), "id")
      idx <- match(source_id, ids)
      if (is.na(idx)) {
        stop_api(404, "E_MONITOREO_MAPEO_FUENTE", "Esa fuente no está entre las de Monitoreo.")
      }
      src <- sources[[idx]]
      mapeo <- monitoreo_mapeo_de_fuente(src)
      mapeo[[dato]] <- if (nzchar(columna)) columna else NULL
      src$column_map <- mapeo
      sources[[idx]] <- src
      session_set(sid, "monitoreo_sources", sources)
      snapshot <- s$monitoreo_snapshot %||% NULL
      if (is.list(snapshot) && is.data.frame(snapshot$data) && ".source_id" %in% names(snapshot$data)) {
        filas <- which(as.character(snapshot$data$.source_id) == source_id)
        snapshot$data <- if (nzchar(columna)) {
          monitoreo_aplicar_mapeo_columnas(snapshot$data, list(column_map = stats::setNames(list(columna), dato)), filas)
        } else {
          monitoreo_quitar_mapeo_columna(snapshot$data, dato, filas)
        }
        session_set(sid, "monitoreo_snapshot", snapshot)
      }
      .monitoreo_invalidate_dashboard_caches(sid)
      .monitoreo_mark_project_dirty_if_open(sid)
      .monitoreo_mapeo_estado(sid)
    }))
}
