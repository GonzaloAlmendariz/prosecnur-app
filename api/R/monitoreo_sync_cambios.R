# Cambios en respuestas de Kobo que la app ya había leído.
#
# "Actualizar" pide a Kobo solo las respuestas con un número mayor que el último
# leído. Lo que cambia después del envío (el estado de revisión, una corrección o
# una eliminación) no crea un número nuevo y quedaba fuera: el avance seguía
# contando respuestas rechazadas o borradas. Ahora cada actualización pide además
# un índice ligero de todas las respuestas (`_id`, `_uuid`, `_validation_status`),
# lo compara con lo que ya está en la app y vuelve a leer completas las que
# difieren. El índice de 1,000 respuestas ocupa una consulta.
#
# Una edición masiva en Kobo no cambia el `_uuid`: esas correcciones solo entran
# con "Traer todo de nuevo", que lee todo desde cero.

.MONITOREO_KOBO_CAMPOS_DEL_INDICE <- c("_id", "_uuid", "_validation_status")
.MONITOREO_KOBO_TANDA_DE_CAMBIOS <- 150L

#' Estado de revisión de cada fila, en el vocabulario de Kobo ("" sin revisar).
#' @keywords internal
.monitoreo_kobo_estado_revision <- function(data) {
  if (!is.data.frame(data) || !nrow(data)) return(character(0))
  # Aplanado de la API, exportación con barras y columna simple, en ese orden.
  cols <- intersect(c("_validation_status.uid", "_validation_status/uid", "_validation_status"), names(data))
  out <- rep("", nrow(data))
  for (col in cols) {
    x <- as.character(data[[col]])
    x[is.na(x)] <- ""
    json <- grepl("\"uid\"", x, fixed = TRUE)
    x[json] <- sub(".*\"uid\"[^\"]*\"([^\"]*)\".*", "\\1", x[json])
    x[x %in% c("{}", "[]")] <- ""
    vacio <- !nzchar(out)
    out[vacio] <- trimws(x[vacio])
  }
  out
}

#' Respuestas marcadas "No aprobada" en Kobo: no cuentan como efectivas en
#' ningún modo. Sin revisar, en espera y aprobadas siguen el criterio del estudio.
#' @keywords internal
.monitoreo_kobo_no_aprobada <- function(data) {
  estado <- gsub("[^a-z]+", " ", tolower(.monitoreo_kobo_estado_revision(data)))
  trimws(estado) %in% c("validation status not approved", "not approved", "no aprobada", "no aprobado")
}

#' `_validation_status.timestamp`, `.by_whom` y las demás describen la revisión;
#' ninguna es el estado de la respuesta.
#' @keywords internal
.monitoreo_sin_detalle_de_revision <- function(cols) {
  cols[!grepl("^_validation_status([./]|$)", cols)]
}

#' Lo que la app ya tiene de cada fuente de Kobo: número, identificador y estado.
#'
#' El trabajo corre en otro proceso y no ve la sesión; recibe este índice.
#' @keywords internal
monitoreo_kobo_indice_previo <- function(data, sources = list()) {
  if (!is.data.frame(data) || !nrow(data) || !all(c(".source_id", "_id") %in% names(data))) return(list())
  origen <- as.character(data$.source_id)
  ids <- unique(unlist(lapply(sources, function(src) {
    if (identical(.monitoreo_scalar(src$kind, ""), "kobo")) .monitoreo_scalar(src$id, "") else NULL
  })))
  ids <- ids[nzchar(ids) & ids %in% origen]
  stats::setNames(lapply(ids, function(id) {
    .monitoreo_kobo_tabla_indice(data[which(origen == id), , drop = FALSE])
  }), ids)
}

.monitoreo_kobo_tabla_indice <- function(data) {
  id <- as.character(data[["_id"]])
  uuid <- if ("_uuid" %in% names(data)) as.character(data[["_uuid"]]) else rep("", nrow(data))
  uuid[is.na(uuid)] <- ""
  out <- data.frame(id = id, uuid = uuid, estado = .monitoreo_kobo_estado_revision(data), stringsAsFactors = FALSE)
  out <- out[!is.na(out$id) & nzchar(out$id), , drop = FALSE]
  out[!duplicated(out$id, fromLast = TRUE), , drop = FALSE]
}

#' Suma a la lectura incremental las respuestas que cambiaron y anota las eliminadas.
#'
#' @param payload lo que devolvió la consulta de respuestas nuevas.
#' @param previo índice de la fuente (`monitoreo_kobo_indice_previo`); NULL si la
#'   app no tiene nada con qué comparar.
#' @return `payload` con `cambios`: `comprobado`, `eliminadas_ids` y, si no se
#'   pudo comprobar, `motivo`. Ante cualquier fallo o un índice incompleto no se
#'   elimina ni se cambia nada.
#' @keywords internal
.monitoreo_kobo_incorporar_cambios <- function(payload, previo, asset_uid, token, base_url, progress = NULL) {
  sin_comprobar <- function(motivo) {
    payload$cambios <- list(comprobado = FALSE, motivo = motivo, eliminadas_ids = list())
    payload
  }
  if (!is.data.frame(previo) || !nrow(previo)) return(sin_comprobar("sin_datos_previos"))
  if (!is.null(progress)) progress(4L, 8L, "Kobo: comprobando cambios en las respuestas ya leídas")
  resultado <- tryCatch({
    indice <- kobo_api_fetch_all_asset_data(asset_uid = asset_uid, token = token, base_url = base_url,
                                            fields = .MONITOREO_KOBO_CAMPOS_DEL_INDICE)
    completo <- length(indice$results) > 0L && length(indice$results) >= (indice$total %||% 0L)
    if (!completo) stop("La plataforma devolvió un índice incompleto.", call. = FALSE)
    tabla <- kobo_api_flatten_results(indice$results)
    if (!"_id" %in% names(tabla)) stop("El índice no trae el número de respuesta.", call. = FALSE)
    remoto <- .monitoreo_kobo_tabla_indice(tabla)
    pos <- match(previo$id, remoto$id)
    sigue <- !is.na(pos)
    otro_uuid <- sigue & nzchar(previo$uuid) & nzchar(remoto$uuid[pos] %||% "") & previo$uuid != remoto$uuid[pos]
    otro_estado <- sigue & previo$estado != remoto$estado[pos]
    # Las que están en la plataforma y no en la app (por ejemplo, tras leer con una
    # cuenta de menor alcance) se piden igual que las cambiadas.
    recien_leidas <- vapply(payload$results %||% list(), function(r) as.character(r[["_id"]] %||% ""), character(1))
    faltan <- setdiff(remoto$id, c(previo$id, recien_leidas))
    cambiadas <- c(previo$id[which(otro_uuid | otro_estado)], faltan)
    filas <- list()
    for (tanda in split(cambiadas, ceiling(seq_along(cambiadas) / .MONITOREO_KOBO_TANDA_DE_CAMBIOS))) {
      leidas <- kobo_api_fetch_all_asset_data(asset_uid = asset_uid, token = token, base_url = base_url,
                                              query = list(`_id` = list(`$in` = I(as.numeric(tanda)))))
      filas <- c(filas, leidas$results)
    }
    if (length(filas) < length(cambiadas)) stop("No se recibieron todas las respuestas cambiadas.", call. = FALSE)
    list(filas = filas, eliminadas = previo$id[!sigue], total = nrow(remoto))
  }, error = function(e) {
    warning(sprintf("Kobo: no se comprobaron los cambios de las respuestas ya leídas (%s).", conditionMessage(e)), call. = FALSE)
    NULL
  })
  if (is.null(resultado)) return(sin_comprobar("lectura_fallida"))
  payload$results <- c(payload$results, resultado$filas)
  payload$count <- as.integer(length(payload$results))
  payload$total <- as.integer(resultado$total)
  payload$cambios <- list(comprobado = TRUE, eliminadas_ids = as.list(resultado$eliminadas))
  payload
}

#' Lee lo nuevo de Kobo y lo que cambió. Es la consulta de "Actualizar".
#' @keywords internal
.monitoreo_kobo_leer_avance <- function(source, token, base_url, cursor_id, previo = NULL, progress = NULL) {
  payload <- kobo_api_fetch_all_asset_data(asset_uid = source$asset_uid, token = token, base_url = base_url,
                                           min_id = cursor_id, progress = progress)
  .monitoreo_kobo_incorporar_cambios(payload, previo, source$asset_uid, token, base_url, progress)
}

.monitoreo_sync_cambios_de <- function(item) if (is.list(item) && is.list(item$cambios)) item$cambios else NULL

.monitoreo_sync_eliminadas <- function(item) {
  .monitoreo_chr_vec(.monitoreo_sync_cambios_de(item)$eliminadas_ids %||% list())
}

#' Fuentes de Kobo cuya lectura incremental no comprobó las respuestas anteriores.
#' @keywords internal
.monitoreo_sync_sin_comprobar <- function(sync_summary = list()) {
  Filter(function(item) {
    is.list(item) && identical(.monitoreo_scalar(item$kind, ""), "kobo") &&
      identical(.monitoreo_scalar(item$mode, "full"), "incremental") &&
      !isTRUE(.monitoreo_sync_cambios_de(item)$comprobado) &&
      identical(.monitoreo_sync_cambios_de(item)$motivo, "lectura_fallida")
  }, sync_summary %||% list())
}

#' Aviso cuando la lectura de lo ya leído falló: las cifras pueden incluir
#' respuestas rechazadas, corregidas o eliminadas después de leerlas.
#' @keywords internal
.monitoreo_sync_aviso_sin_comprobar <- function(sync_summary = list(), conservadas = 0L) {
  fallidas <- .monitoreo_sync_sin_comprobar(sync_summary)
  if (!length(fallidas)) return(NULL)
  nombres <- vapply(fallidas, function(x) {
    .monitoreo_scalar(x$source_label, .monitoreo_scalar(x$source_id, "La fuente"))
  }, character(1), USE.NAMES = FALSE)
  nuevas <- sum(vapply(fallidas, function(x) as.integer(x$rows %||% 0L), integer(1)))
  list(
    fuentes = as.list(nombres), conservadas = as.integer(conservadas), tono = "atencion", modo = "incremental",
    mensaje = paste0(
      "No se comprobó si las respuestas anteriores de ", paste(nombres, collapse = ", "),
      " fueron rechazadas, corregidas o eliminadas, porque la lectura falló. ",
      if (nuevas > 0L) "Las respuestas nuevas sí entraron. " else "",
      "Actualizar vuelve a intentarlo."
    )
  )
}

#' Retira de la base unida las respuestas que ya no existen en la plataforma.
#' @keywords internal
.monitoreo_quitar_eliminadas <- function(data, sync_summary = list()) {
  if (!is.data.frame(data) || !nrow(data) || !all(c(".source_id", "_id") %in% names(data))) return(data)
  fuera <- rep(FALSE, nrow(data))
  for (id in names(sync_summary %||% list())) {
    eliminadas <- .monitoreo_sync_eliminadas(sync_summary[[id]])
    if (length(eliminadas)) {
      fuera <- fuera | (as.character(data$.source_id) %in% id & as.character(data[["_id"]]) %in% eliminadas)
    }
  }
  if (any(fuera)) data[!fuera, , drop = FALSE] else data
}

# Efectivas del corte con la regla de cada modo. En territorial la efectiva sale
# de la auditoría completa (UMP, distrito, edad), que se arma con el tablero:
# aquí se devuelve NULL y la tabla no publica el efecto.
.monitoreo_mascara_efectivas <- function(data, cfg) {
  familia <- .monitoreo_scalar(cfg$monitoreo_profile$family, "")
  tryCatch({
    if (identical(familia, "aulas_universitarias")) {
      acfg <- cfg$aulas_universitarias %||% cfg$aulas %||% list()
      es_respuesta <- !".source_role" %in% names(data) | as.character(data$.source_role %||% "") %in% c("respuestas", "")
      return(.monitoreo_aulas_valid_response(data, acfg) %in% TRUE & es_respuesta)
    }
    if (familia %in% c("telefonico", "acreditacion")) {
      return(.monitoreo_report_states(data, cfg$monitoreo_profile) %in% "Completa" &
               as.character(data$.source_role %||% rep("", nrow(data))) %in% "respuestas")
    }
    NULL
  }, error = function(e) NULL)
}

#' Resumen de lo que cambió en respuestas de Kobo ya leídas, para el corte.
#'
#' Compara la base anterior con la nueva y no depende del modo de lectura: vale
#' igual para "Actualizar" y para "Traer todo de nuevo".
#'
#' @return NULL si ninguna respuesta anterior cambió. Si no, `filas` (clave,
#'   respuestas y efecto en las efectivas) y las efectivas antes y después; el
#'   efecto y los totales van en NULL cuando el modo no los calcula aquí.
monitoreo_cambios_del_corte <- function(prev_data, data, cfg = list(), source_ids = character(0)) {
  claves <- c(".source_id", "_id")
  if (!is.data.frame(prev_data) || !nrow(prev_data) || !is.data.frame(data) ||
      !all(claves %in% names(prev_data)) || !all(claves %in% names(data))) return(NULL)
  llave <- function(d) {
    id <- as.character(d[["_id"]])
    ifelse(is.na(id) | !nzchar(id) | !as.character(d$.source_id) %in% source_ids, NA_character_,
           paste(d$.source_id, id, sep = "\r"))
  }
  kp <- llave(prev_data)
  kn <- llave(data)
  antes <- which(!is.na(kp))
  if (!length(antes) || !any(!is.na(kn))) return(NULL)
  pos <- match(kp[antes], kn)
  est_p <- .monitoreo_kobo_estado_revision(prev_data)[antes]
  est_n <- .monitoreo_kobo_estado_revision(data)[pos]
  uuid <- function(d) if ("_uuid" %in% names(d)) as.character(d[["_uuid"]]) else rep(NA_character_, nrow(d))
  up <- uuid(prev_data)[antes]
  un <- uuid(data)[pos]
  rech_n <- .monitoreo_kobo_no_aprobada(data)[pos]
  tipo <- rep("", length(antes))
  tipo[!is.na(pos) & !is.na(up) & !is.na(un) & up != un] <- "corregidas"
  tipo[!is.na(pos) & est_p != est_n] <- "estado"
  tipo[!is.na(pos) & est_p != est_n & rech_n %in% TRUE] <- "no_aprobadas"
  tipo[is.na(pos)] <- "eliminadas"
  if (!any(nzchar(tipo))) return(NULL)
  ef_p <- .monitoreo_mascara_efectivas(prev_data, cfg)
  ef_n <- .monitoreo_mascara_efectivas(data, cfg)
  con_efecto <- !is.null(ef_p) && !is.null(ef_n)
  orden <- c("no_aprobadas", "estado", "corregidas", "eliminadas")
  filas <- lapply(orden[orden %in% tipo], function(clave) {
    i <- which(tipo == clave)
    efecto <- if (con_efecto) as.integer(sum(ef_n[pos[i]], na.rm = TRUE) - sum(ef_p[antes[i]], na.rm = TRUE)) else NULL
    c(list(clave = clave, respuestas = length(i)), if (con_efecto) list(efecto = efecto))
  })
  nuevas <- which(!is.na(kn) & !kn %in% kp)
  if (length(nuevas)) {
    filas <- c(filas, list(c(list(clave = "nuevas", respuestas = length(nuevas)),
                             if (con_efecto) list(efecto = as.integer(sum(ef_n[nuevas], na.rm = TRUE))))))
  }
  c(list(filas = filas),
    if (con_efecto) list(efectivas_antes = as.integer(sum(ef_p)), efectivas_despues = as.integer(sum(ef_n))))
}
