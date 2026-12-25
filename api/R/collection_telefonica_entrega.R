# collection_telefonica_entrega.R — lo último que Material entregó al equipo telefónico y en qué difiere de hoy.
#
# El equipo trabaja sobre una hoja viva. Si después llega una base corregida o cambia el equipo, bajar otra vez la base
# entera no sirve: borraría las llamadas anotadas. Por eso cada entrega (el Excel de la base o el Sheets creado con los
# casos) deja anotado qué se entregó, y desde ahí:
#   - "Cod pulso" es de cada caso para siempre. Monitoreo y los cortes de supervisión nombran los casos por ese número:
#     si se recalculara al quitar una fila, el corte de ayer señalaría hoy a otra persona. Un caso ya entregado conserva
#     el suyo, uno nuevo sigue después del último y el de un caso retirado no se reutiliza.
#   - Los cambios se entregan aparte: casos nuevos, retirados, con otro operador o con datos corregidos.
#
# Estado: `material_telefonica_entrega`, por campaña: ronda, ids, cod y responsable (alineados), columnas (la huella de
# cada dato, nunca el dato), ultimo (el mayor "Cod pulso" entregado) y entregado_at. El anonimizador la quita entera.

.MTEN_CAMBIOS <- c(retirado = "Retirado", nuevo = "Nuevo", operador = "Otro operador", datos = "Datos corregidos",
                   ambos = "Otro operador y datos corregidos")

.mten_guardada <- function(s, id) {
  x <- s$material_telefonica_entrega
  if (is.list(x) && is.list(x[[id]])) x[[id]] else NULL
}

# De dónde sale la numeración: la última entrega o, en un proyecto que no la tiene anotada, la hoja que lee Monitoreo.
.mten_numeracion <- function(s, entry, cfg) {
  g <- .mten_guardada(s, entry$id)
  if (!is.null(g)) {
    return(list(ids = as.character(unlist(g$ids)), cod = as.integer(unlist(g$cod)), ultimo = as.integer(g$ultimo),
                misma_ronda = identical(as.integer(g$ronda), .mtrv_ronda(s, entry$id))))
  }
  publico <- .mtf_txt((entry$relacion %||% list())$publico)
  h <- tryCatch(.mtca_hoja(.mtca_datos_de_monitoreo(s), publico, cfg, con_responsable = FALSE), error = function(e) NULL)
  if (is.null(h) || is.null(h$cod)) return(NULL)
  h <- h[!is.na(h$cod) & h$cod > 0L, , drop = FALSE]
  h <- h[!duplicated(h$cod), , drop = FALSE]
  if (!nrow(h)) NULL else list(ids = h$id, cod = h$cod, ultimo = max(h$cod), misma_ronda = TRUE)
}

# "Cod pulso" de cada caso. Sin entrega previa, o si la base de la misma ronda es otra (ningún caso en común), 1, 2, 3.
.mten_codigos <- function(ids, numeracion) {
  if (is.null(numeracion)) return(seq_along(ids))
  cod <- numeracion$cod[match(ids, numeracion$ids)]
  nuevos <- which(is.na(cod))
  if (length(nuevos) == length(ids) && isTRUE(numeracion$misma_ronda)) return(seq_along(ids))
  cod[nuevos] <- numeracion$ultimo + seq_along(nuevos)
  as.integer(cod)
}

# Los datos de identidad del libro por los que se sabe si un caso cambió, en texto comparable.
.mten_datos <- function(df, llave, campo) {
  telefonos <- grep("^Teléfono [0-9]+$", names(df), value = TRUE)
  fijas <- setdiff(names(df), c(.MBP_COD_PULSO, llave, "Responsable", campo))
  lapply(stats::setNames(fijas, fijas), function(k) {
    v <- if (k %in% telefonos) .mtca_telefono(df[[k]]) else trimws(as.character(df[[k]]))
    v[is.na(v)] <- ""
    v
  })
}

.mten_huella <- function(v) {
  unicos <- unique(v)
  h <- vapply(unicos, digest::digest, "", algo = "xxhash32", serialize = FALSE, USE.NAMES = FALSE)
  h[match(v, unicos)]
}

# Anota lo entregado: `casos` es lo que arma .mbb_casos_de_campana.
.mten_registrar <- function(sid, id, casos, llave) {
  s <- session_get(sid)
  df <- casos$df
  todos <- if (is.list(s$material_telefonica_entrega)) s$material_telefonica_entrega else list()
  cod <- as.integer(df[[.MBP_COD_PULSO]])
  previo <- .mten_guardada(s, id)
  sigue <- !is.null(previo) && (!identical(as.integer(previo$ronda), .mtrv_ronda(s, id)) || any(df[[llave]] %in% unlist(previo$ids)))
  todos[[id]] <- list(ronda = .mtrv_ronda(s, id), ids = as.character(df[[llave]]), cod = cod,
                      responsable = as.character(df$Responsable),
                      columnas = lapply(.mten_datos(df, llave, casos$columnas$campo), .mten_huella),
                      ultimo = max(cod, if (sigue) as.integer(previo$ultimo)), entregado_at = .collection_now_iso())
  session_set(sid, "material_telefonica_entrega", todos)
  invisible()
}

#' En qué difieren los casos de hoy de los entregados (función pura).
#'
#' @param entrega lo guardado en `material_telefonica_entrega` para la campaña.
#' @param casos list(df, columnas) del libro de hoy; `llave` y `llamadas` (data.frame id, intentos, status) de la campaña.
#' @return data.frame con un caso por fila: cambio, caso, cod, nombre, de, a, datos, intentos, status, llamado.
#' @keywords internal
.mten_cambios <- function(entrega, casos, llave, llamadas = NULL) {
  df <- casos$df
  hoy <- as.character(df[[llave]]); antes <- as.character(unlist(entrega$ids))
  txt <- function(v) { v <- as.character(v); v[is.na(v)] <- ""; v }
  op_antes <- txt(unlist(entrega$responsable)); op_hoy <- txt(df$Responsable)
  fila <- match(hoy, antes)
  valores <- .mten_datos(df, llave, casos$columnas$campo)
  # Solo se compara un dato que las dos entregas llevan: una columna que entra o sale del libro no es una corrección.
  datos <- rep("", length(hoy))
  for (k in intersect(names(valores), names(entrega$columnas))) {
    otra <- !is.na(fila) & .mten_huella(valores[[k]]) != as.character(unlist(entrega$columnas[[k]]))[fila]
    texto <- txt(df[[k]])
    datos[otra] <- paste0(datos[otra], ifelse(nzchar(datos[otra]), "\n", ""), k, ": ", ifelse(nzchar(texto[otra]), texto[otra], "vacío"))
  }
  otro_operador <- !is.na(fila) & op_hoy != op_antes[fila]
  cambio <- ifelse(is.na(fila), .MTEN_CAMBIOS[["nuevo"]],
                   ifelse(otro_operador & nzchar(datos), .MTEN_CAMBIOS[["ambos"]],
                          ifelse(otro_operador, .MTEN_CAMBIOS[["operador"]], ifelse(nzchar(datos), .MTEN_CAMBIOS[["datos"]], ""))))
  va <- which(nzchar(cambio))
  fuera <- which(!antes %in% hoy)
  nombre <- if ("Nombre" %in% names(df)) txt(df$Nombre) else rep("", length(hoy))
  out <- data.frame(
    cambio = c(rep(.MTEN_CAMBIOS[["retirado"]], length(fuera)), cambio[va]),
    caso = c(antes[fuera], hoy[va]),
    cod = c(as.integer(unlist(entrega$cod))[fuera], as.integer(df[[.MBP_COD_PULSO]])[va]),
    nombre = c(rep("", length(fuera)), nombre[va]),
    de = c(op_antes[fuera], ifelse(is.na(fila[va]), "", op_antes[fila[va]])),
    a = c(rep("", length(fuera)), op_hoy[va]),
    datos = c(rep("", length(fuera)), datos[va]), stringsAsFactors = FALSE)
  k <- match(out$caso, llamadas$id)
  out$intentos <- if (is.null(llamadas$intentos)) rep(NA_integer_, nrow(out)) else as.integer(llamadas$intentos)[k]
  out$status <- if (is.null(llamadas$status)) rep("", nrow(out)) else txt(llamadas$status[k])
  out$llamado <- !is.na(k)
  out[order(match(out$cambio, .MTEN_CAMBIOS), out$cod, method = "radix"), , drop = FALSE]
}

.mten_conteo <- function(cambios) {
  n <- function(...) as.integer(sum(cambios$cambio %in% .MTEN_CAMBIOS[c(...)]))
  list(total = nrow(cambios), nuevos = n("nuevo"), retirados = n("retirado"),
       retirados_con_llamadas = as.integer(sum(cambios$cambio == .MTEN_CAMBIOS[["retirado"]] & cambios$llamado)),
       otro_operador = n("operador", "ambos"), corregidos = n("datos", "ambos"))
}

# Lo pendiente de entregar para la revisión de la campaña: NULL si en esta ronda todavía no se entregó nada.
.mten_pendiente <- function(s, id, casos, cfg) {
  g <- .mten_guardada(s, id)
  if (is.null(g) || !identical(as.integer(g$ronda), .mtrv_ronda(s, id))) return(NULL)
  c(list(desde = .mtf_txt(g$entregado_at)), .mten_conteo(.mten_cambios(g, casos, cfg$llave, cfg$llamadas)))
}

# Las columnas de las filas nuevas, en el orden de la hoja donde se pegan: la del Sheets creado aquí o la del libro.
.mten_columnas_de_la_hoja <- function(s, id, df) {
  b <- s$material_telefonica_sheets %||% list()
  forma <- (b$forma %||% list())[[id]]
  if (!is.list(forma) || !identical(.mtf_txt(forma$spreadsheet_id), .mtf_txt(b$spreadsheet_id))) return(names(df))
  as.character(unlist(forma$columnas))
}

# El Sheets creado con los casos queda al día con los cambios entregados: deja de avisar que sus casos son de otro Excel.
.mten_sheets_al_dia <- function(sid, id, casos) {
  s <- session_get(sid)
  b <- s$material_telefonica_sheets
  if (!is.list(b) || !nzchar(.mtf_txt((b$forma %||% list())[[id]]$base))) return(invisible())
  b$forma[[id]]$base <- .mtel_huella_de_la_base(s, id)
  b$forma[[id]]$filas <- max(as.integer(casos), suppressWarnings(as.integer(.mtf_txt(b$forma[[id]]$filas))), na.rm = TRUE)
  session_set(sid, "material_telefonica_sheets", b)
  invisible()
}

.mten_libro <- function(cambios, filas_nuevas, llave) {
  wb <- openxlsx::createWorkbook()
  cab <- openxlsx::createStyle(textDecoration = "bold", border = "Bottom", wrapText = TRUE, valign = "center")
  hoja <- function(nombre, df, anchos) {
    openxlsx::addWorksheet(wb, nombre)
    openxlsx::writeData(wb, nombre, df, headerStyle = cab, keepNA = FALSE)
    texto <- which(!vapply(df, is.numeric, NA))
    openxlsx::addStyle(wb, nombre, openxlsx::createStyle(numFmt = "@", wrapText = TRUE, valign = "top"),
                       rows = seq_len(nrow(df)) + 1L, cols = texto, gridExpand = TRUE)
    numero <- setdiff(seq_along(df), texto)
    if (length(numero)) openxlsx::addStyle(wb, nombre, openxlsx::createStyle(halign = "center", valign = "top"),
                                           rows = seq_len(nrow(df)) + 1L, cols = numero, gridExpand = TRUE)
    openxlsx::setColWidths(wb, nombre, cols = seq_along(df), widths = anchos)
    openxlsx::freezePane(wb, nombre, firstRow = TRUE)
    openxlsx::pageSetup(wb, nombre, orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE, printTitleRows = 1)
  }
  ancho <- function(df) vapply(names(df), function(k) {
    v <- nchar(as.character(df[[k]]), "width"); min(42, max(12, nchar(k) + 4, v + 2, na.rm = TRUE))
  }, 0)
  tabla <- stats::setNames(cambios[c("cambio", "cod", "caso", "nombre", "de", "a", "datos", "intentos", "status")],
                           c("Cambio", .MBP_COD_PULSO, llave, "Nombre", "Operador anterior", "Operador", "Datos nuevos", "Intentos", "Status"))
  # Sin llamadas leídas de la hoja, esas dos columnas no dicen nada.
  if (!any(cambios$llamado)) tabla <- tabla[setdiff(names(tabla), c("Intentos", "Status"))]
  if (!any(nzchar(cambios$datos))) tabla$`Datos nuevos` <- NULL
  hoja("Cambios", tabla, ancho(tabla))
  if (nrow(filas_nuevas)) hoja("Filas nuevas", filas_nuevas, ancho(filas_nuevas))
  path <- tempfile(fileext = ".xlsx")
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  path
}

#' El Excel con lo que cambió desde la última entrega: un caso por fila y, aparte, las filas nuevas con las columnas de
#' la hoja, para pegarlas al final. Registra el archivo y deja lo entregado al día. No escribe en la hoja del equipo.
#' @keywords internal
collection_telefonica_entrega_cambios <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  id <- hit$entry$id
  g <- .mten_guardada(s, id)
  if (is.null(g) || !identical(as.integer(g$ronda), .mtrv_ronda(s, id))) {
    stop_api(409, "E_COLLECTION_TELEFONICA_SIN_ENTREGA", "La base de barrido de esta ronda todavía no se entregó.")
  }
  cfg <- .mtrv_config(sid, s, hit$entry)
  casos <- .mbb_casos_de_campana(sid, s, hit, cfg)$casos
  cambios <- .mten_cambios(g, casos, cfg$llave, cfg$llamadas)
  if (!nrow(cambios)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_SIN_CAMBIOS", "Nada cambió desde la última entrega.")
  }
  nuevas <- casos$df[as.character(casos$df[[cfg$llave]]) %in% cambios$caso[cambios$cambio == .MTEN_CAMBIOS[["nuevo"]]], , drop = FALSE]
  orden <- .mten_columnas_de_la_hoja(s, id, casos$df)
  for (k in setdiff(orden, names(nuevas))) nuevas[[k]] <- rep(NA_character_, nrow(nuevas))
  meta <- entregable_registrar(sid, .mten_libro(cambios, nuevas[orden], cfg$llave), "barrido_cambios")
  .mten_registrar(sid, id, casos, cfg$llave)
  .mtrv_descargado(sid, id, casos$reparto)
  .mten_sheets_al_dia(sid, id, nrow(casos$df))
  entregable_respuesta(c(list(ok = TRUE, campaign_id = id, file_id = meta$file_id, filename = meta$original_name, size = meta$size),
                         .mten_conteo(cambios)), meta)
}

mount_collection_telefonica_entrega <- function(pr) {
  plumber::pr_post(pr, "/api/recopiladores/campaigns/telefonica/entrega/cambios", wrap_endpoint(function(req, res, ...) {
    body <- .collection_parse_body(req)
    collection_telefonica_entrega_cambios(session_header(req), body[["id"]])
  }))
}
