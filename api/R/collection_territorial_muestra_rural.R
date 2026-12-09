# La muestra rural de Hojas de ruta en Material de campo (ADR 0158 §8).
#
# Material lee la muestra guardada en el proyecto (clave `hojas_ruta_muestra_rural`)
# y la publica por distrito con cada centro elegido, sus encuestas, su reemplazo y
# su ubicación del Censo 2017. Va en la campaña territorial y en una hoja propia
# del Excel de asignación.

.MTMR_HOJA <- "Muestra rural"

.mtmr_ubicacion <- function(codigo) {
  cp <- hojas_ruta_centro_poblado(codigo)
  if (is.null(cp)) return(list(lat_txt = NULL, lon_txt = NULL))
  list(lat_txt = sprintf("%.6f", as.numeric(cp$lat)), lon_txt = sprintf("%.6f", as.numeric(cp$lon)))
}

#' Distritos con muestra rural, para la campaña territorial (lista vacía sin muestra).
#' @keywords internal
collection_territorial_muestra_rural <- function(s) {
  todo <- .hrr_todo(s)
  if (!length(todo$distritos)) return(list())
  lapply(names(todo$distritos), function(ubigeo) {
    m <- todo$distritos[[ubigeo]]
    capa <- hojas_ruta_centros_poblados(ubigeo)
    por_upm <- stats::setNames(m$centros, vapply(m$centros, function(c) c$upm, ""))
    nombres_de <- function(upm) if (is.null(upm) || is.null(por_upm[[upm]])) list() else por_upm[[upm]]$nombres
    titulares <- Filter(function(c) isTRUE(c$titular), m$centros)
    list(
      ubigeo = ubigeo,
      distrito = .mtcp_nombre_propio(capa$distrito %||% ""),
      provincia = .mtcp_nombre_propio(capa$provincia %||% ""),
      departamento = .mtcp_nombre_propio(capa$departamento %||% ""),
      encuestas = m$encuestas, k = m$parametros$k, semilla = m$parametros$semilla,
      centros = lapply(titulares, function(c) c(
        list(upm = c$upm, centros = c$centros, nombres = lapply(c$nombres, .mtcp_nombre_propio),
             encuestas = c$encuestas, cierto = isTRUE(c$cierto), poblacion = c$poblacion,
             reemplazo = c$reemplazo %||% "",
             reemplazo_nombres = lapply(nombres_de(c$reemplazo), .mtcp_nombre_propio)),
        .mtmr_ubicacion(c$upm)
      ))
    )
  })
}

#' Hoja "Muestra rural" del Excel de asignación; no agrega nada sin muestra.
#' @keywords internal
collection_territorial_muestra_rural_hoja <- function(wb, distritos) {
  if (!length(distritos)) return(invisible(0L))
  filas <- unlist(lapply(distritos, function(d) lapply(d$centros, function(c) list(
    Distrito = d$distrito, `Código` = c$upm,
    `Centro poblado` = paste(unlist(c$nombres), collapse = ", "),
    Encuestas = as.integer(c$encuestas),
    `Entra con certeza` = if (isTRUE(c$cierto)) "Sí" else "No",
    Reemplazo = paste(unlist(c$reemplazo_nombres), collapse = ", "),
    `Código del reemplazo` = c$reemplazo %||% "",
    Latitud = suppressWarnings(as.numeric(c$lat_txt %||% NA)),
    Longitud = suppressWarnings(as.numeric(c$lon_txt %||% NA))
  ))), recursive = FALSE)
  tabla <- do.call(rbind, lapply(filas, function(f) as.data.frame(f, check.names = FALSE, stringsAsFactors = FALSE)))
  openxlsx::addWorksheet(wb, .MTMR_HOJA, gridLines = FALSE)
  openxlsx::writeData(wb, .MTMR_HOJA, "Muestra rural por centros poblados", startRow = 1)
  openxlsx::writeData(wb, .MTMR_HOJA, paste(
    "Centros poblados elegidos con probabilidad proporcional a su población (Censo 2017). Si un centro no se puede",
    "trabajar, se va a su reemplazo, que lleva las mismas encuestas."
  ), startRow = 2)
  openxlsx::addStyle(wb, .MTMR_HOJA, openxlsx::createStyle(fontSize = 14, textDecoration = "bold"), rows = 1, cols = 1)
  openxlsx::addStyle(wb, .MTMR_HOJA, openxlsx::createStyle(fontSize = 10, fontColour = "#5B6573", wrapText = TRUE), rows = 2, cols = 1)
  openxlsx::mergeCells(wb, .MTMR_HOJA, cols = seq_len(ncol(tabla)), rows = 2)
  openxlsx::setRowHeights(wb, .MTMR_HOJA, rows = 2, heights = 30)
  openxlsx::writeData(wb, .MTMR_HOJA, tabla, startRow = 4,
                      headerStyle = openxlsx::createStyle(textDecoration = "bold", fgFill = "#1F3A5F", fontColour = "#FFFFFF",
                                                          border = "Bottom", wrapText = TRUE, valign = "center"))
  rango <- 5L:(4L + nrow(tabla))
  openxlsx::addStyle(wb, .MTMR_HOJA, openxlsx::createStyle(numFmt = "@"), rows = rango, cols = c(2L, 7L), gridExpand = TRUE, stack = TRUE)
  openxlsx::addStyle(wb, .MTMR_HOJA, openxlsx::createStyle(numFmt = "0.000000"), rows = rango, cols = 8:9, gridExpand = TRUE, stack = TRUE)
  openxlsx::setColWidths(wb, .MTMR_HOJA, cols = seq_len(ncol(tabla)), widths = c(18, 13, 32, 10, 11, 32, 13, 12, 12))
  openxlsx::freezePane(wb, .MTMR_HOJA, firstActiveRow = 5L, firstActiveCol = 4L)
  invisible(nrow(tabla))
}
