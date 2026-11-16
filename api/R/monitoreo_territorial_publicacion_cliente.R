# monitoreo_territorial_publicacion_cliente.R — hojas "Avance por UMP" y "Avance por responsable" del libro del
# cliente y responsable del Faltante por UMP con la atribución única del ADR 0149 (checklist de zonas, cierre de Z24).
#
# 1. "Avance por UMP" mostraba al cliente columnas del motor (tipo_manzana, reemplazo, titular_id_manzana,
#    replacement_order) y dos columnas de UMP. Ahora es una fila por UMP con su número, la manzana en uso y "Tipo"
#    (Titular o Reemplazo). Las cifras no se recalculan: salen de `.monitoreo_publication_territorial_progress_df()`.
# 2. El responsable de una UMP es uno solo (`monitoreo_territorial_ump_responsable()`): el asignado en Material o, sin
#    asignación, quien más casos válidos llenó en la manzana en uso. El Faltante por UMP (`route_quota_progress`) tomaba
#    al último que envió un caso en cada manzana y las hojas internas agrupaban por ese nombre; "Avance por
#    responsable" contaba casos por quien los envió. Ambos leen ahora la misma atribución.
#
# Base y grano de "Avance por responsable": la UMP de la muestra enviada de la fase, atribuida una vez. Meta = suma de
# las metas de sus UMP; Efectivas = suma de las válidas que cuentan para cada UMP (las mismas de "Avance por UMP");
# Brecha = suma de lo que falta en cada UMP, sin compensar entre UMP; % avance = Efectivas / Meta. Nivel estudio.

.MTPC_COLUMNAS_INTERNAS <- c("UMP titular", "Reemplazo", "Reemplaza a", "tipo_manzana", "reemplazo",
                             "titular_id_manzana", "replacement_order")

#' Hoja "Avance por UMP" del cliente: una fila por UMP, sin columnas del motor. Pura.
#' @param items filas de `advance$block_progress` (una por UMP en uso).
#' @param empty_message texto de la hoja vacía.
#' @return data.frame con Distrito, Zona, UMP, Manzana en uso, Tipo, Responsable, Meta, Total, Efectivas, % avance,
#'   Brecha y Estado.
#' @keywords internal
monitoreo_territorial_avance_ump_cliente <- function(items, empty_message = "Sin avance por UMP para este corte.") {
  df <- .monitoreo_publication_territorial_progress_df(items, "ump", empty_message)
  if (!nrow(df) || !all(c("UMP", "UMP titular", "Manzana") %in% names(df))) return(df)
  # La UMP es la de su titular (la hoja de ruta); en la fila de un reemplazo "UMP" traía su código de reemplazo. La fila
  # por UMP (ADR 0149) trae en `ump` la hoja de la titular: se lee por su nombre, no por la búsqueda por alias, que en
  # una fila sin `titular_hoja_num` caía en `titular_id_manzana`.
  recs <- .monitoreo_df_records(.monitoreo_publication_records_df(items))
  hoja <- if (length(recs) == nrow(df)) vapply(recs, function(r) if (nzchar(.monitoreo_scalar(r$ump_id, ""))) .monitoreo_scalar(r$ump, "") else "", "") else rep("", nrow(df))
  df$UMP <- ifelse(nzchar(hoja), vapply(hoja, .monitoreo_publication_ump_display_label, ""), df$`UMP titular`)
  names(df)[names(df) == "Manzana"] <- "Manzana en uso"
  df[, setdiff(names(df), .MTPC_COLUMNAS_INTERNAS), drop = FALSE]
}

# Última actividad de un conjunto de manzanas: la fecha más reciente de sus casos en el audit.
.mtpc_ultima_actividad <- function(audit, manzanas) {
  if (!nrow(audit) || !length(manzanas) || !all(c("advance_block_id", "submission_date_iso") %in% names(audit))) return("")
  ids <- unique(unlist(lapply(manzanas, function(id) c(id, .monitoreo_territorial_block_id_variants(id)))))
  fechas <- trimws(as.character(audit$submission_date_iso[as.character(audit$advance_block_id) %in% ids]))
  fechas <- fechas[!is.na(fechas) & nzchar(fechas)]
  if (!length(fechas)) return("")
  max(fechas)
}

#' Hoja "Avance por responsable" del cliente con la atribución única por UMP (ADR 0149 §5). Pura.
#' Sin lectura de manzana en uso (envío por cuotas o sin manzanas) queda la hoja anterior, por casos enviados.
#' @param reports el reporte territorial (`advance$manzana_en_uso`, `response_audit`).
#' @return data.frame con Responsable, UMP, Meta, Efectivas, Brecha, % avance, Última actividad y Estado.
#' @keywords internal
monitoreo_territorial_avance_responsable_cliente <- function(reports = list()) {
  uso <- ((reports %||% list())$advance %||% list())$manzana_en_uso
  if (!is.list(uso) || !length(uso$ump)) return(.monitoreo_publication_territorial_responsible_df(reports))
  resp <- vapply(uso$ump, monitoreo_territorial_ump_responsable, "")
  resp[!nzchar(resp)] <- "Sin responsable"
  meta <- vapply(uso$ump, function(u) .monitoreo_int(u$meta, NA_integer_), 0L)
  cuentan <- vapply(uso$ump, function(u) .monitoreo_int(u$cuentan, 0L), 0L)
  falta <- ifelse(is.na(meta), NA_integer_, pmax(0L, meta - cuentan))
  audit <- .monitoreo_workbook_df(reports$response_audit %||% list())
  rows <- lapply(unique(resp), function(r) {
    k <- which(resp == r)
    manzanas <- unique(unlist(lapply(uso$ump[k], function(u) c(u$titular_id_manzana, unlist(u$reemplazos)))))
    manzanas <- manzanas[nzchar(manzanas)]
    m <- if (anyNA(meta[k])) NA_integer_ else as.integer(sum(meta[k]))
    e <- as.integer(sum(cuentan[k]))
    data.frame(
      Responsable = r,
      UMP = length(k),
      Meta = m,
      Efectivas = e,
      Brecha = if (anyNA(falta[k])) NA_integer_ else as.integer(sum(falta[k])),
      `% avance` = .monitoreo_publication_pct(e, m),
      `Última actividad` = .monitoreo_publication_date_label_scalar(.mtpc_ultima_actividad(audit, manzanas), default = "Sin registro"),
      Estado = .monitoreo_publication_client_status_label(e, m),
      check.names = FALSE,
      stringsAsFactors = FALSE
    )
  })
  out <- do.call(rbind, rows)
  out <- out[order(out$Responsable == "Sin responsable", out$Responsable), , drop = FALSE]
  rownames(out) <- NULL
  out
}

#' Responsable del Faltante por UMP (`route_quota_progress`) con la atribución única (ADR 0149 §5). Pura.
#' Cada bloque (titular o reemplazo) y cada `ump_groups[]` toma el responsable de su UMP por `ump_id`. Un bloque cuya
#' UMP no aparece en la lectura de manzana en uso conserva el suyo y se cuenta en `responsable_sin_ump` (no se pisa en
#' silencio). Una UMP sin a quién atribuirse queda "Sin responsable".
#' @param payload `route_quota_progress`.
#' @param uso `advance$manzana_en_uso`.
#' @keywords internal
monitoreo_territorial_quota_responsables <- function(payload, uso) {
  if (!is.list(payload) || !is.list(uso) || !length(uso$ump) || !length(payload$blocks)) return(payload)
  de <- stats::setNames(vapply(uso$ump, monitoreo_territorial_ump_responsable, ""), vapply(uso$ump, function(u) .monitoreo_scalar(u$ump_id, ""), ""))
  de[!nzchar(de)] <- "Sin responsable"
  sin_ump <- 0L
  payload$blocks <- lapply(payload$blocks, function(b) {
    if (!is.list(b)) return(b)
    key <- .monitoreo_scalar(b$ump_id %||% monitoreo_territorial_ump_clave(b), "")
    if (!nzchar(key) || !key %in% names(de)) { sin_ump <<- sin_ump + 1L; return(b) }
    b$responsable <- b$responsible <- unname(de[[key]])
    b
  })
  if (length(payload$ump_groups)) payload$ump_groups <- lapply(payload$ump_groups, function(g) {
    if (!is.list(g)) return(g)
    key <- .monitoreo_scalar(g$ump_id, "")
    if (key %in% names(de)) g$responsable <- unname(de[[key]])
    g
  })
  payload$responsable_sin_ump <- as.integer(sin_ump)
  payload
}
