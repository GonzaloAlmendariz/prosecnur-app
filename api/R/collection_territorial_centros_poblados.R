# collection_territorial_centros_poblados.R — los centros poblados de una campaña territorial por cuotas
# (ADR 0147 §5 y §6; checklist-distritos-rurales-fase1-2026-12-03, ítem 7).
#
# Una sede puede llevar un área no distrital: una lista cerrada de centros poblados con un tope de encuestas por
# centro. Material la muestra como lista propia, un centro poblado por fila, con lo que campo necesita para llegar
# y para no pasarse del tope: la sede y el área, las fichas que lo llevan y su ubicación en el Censo 2017 (distrito,
# urbano o rural, coordenadas) cuando el código es el del censo (IDCCPP, 10 dígitos). Un código propio del estudio
# se lista igual, sin ubicación, y lo dice.
#
# La lista sale de la foto del envío (lector canónico) y de la capa CPV 2017 empaquetada
# (hojas_ruta_centros_poblados.R). No hay muestra de centros poblados: la fase 2 queda fuera.

.MTCP_HOJA <- "Centros poblados"

# Ubicación en el Censo 2017 de cada código de 10 dígitos, leyendo una vez cada distrito.
.mtcp_censo <- function(codigos) {
  codigos <- unique(codigos[grepl("^[0-9]{10}$", codigos)])
  out <- list()
  for (ub in unique(substr(codigos, 1L, 6L))) {
    r <- hojas_ruta_centros_poblados(ub)
    if (!isTRUE(r$ok)) next
    for (k in codigos[startsWith(codigos, ub)]) {
      i <- match(k, r$centros$idccpp)
      if (is.na(i)) next
      out[[k]] <- list(
        ubigeo = ub, departamento = r$departamento, provincia = r$provincia, distrito = r$distrito,
        nombre = r$centros$nombre[[i]], area = r$centros$area[[i]], lon = r$centros$lon[[i]], lat = r$centros$lat[[i]]
      )
    }
  }
  out
}

#' Centros poblados de un envío por cuotas: uno por fila, en el orden de las sedes y sus áreas.
#'
#' @param lectura `collection_territorial_cuotas_lectura(envio)`.
#' @return lista de `{codigo, nombre, sede, sede_nombre, area_id, area_nombre, estrato_rotulo, tope_por_punto,
#'   fichas, encuestas_fichas, censo}`; `censo` es `NULL` si el código no es del Censo 2017 o no figura en la capa,
#'   y entonces `sin_censo` dice por qué. Lista vacía si ninguna sede tiene área de centros poblados.
#' @keywords internal
collection_territorial_centros_poblados <- function(lectura) {
  if (is.null(lectura)) return(list())
  canon <- lectura$canon
  fichas <- lectura$fichas %||% list()
  areas <- list()
  for (s in canon$sedes %||% list()) for (a in s$ambitos %||% list()) {
    if (identical(a$tipo, "area") && length(a$centros_poblados)) areas[[length(areas) + 1L]] <- list(sede = s, area = a)
  }
  if (!length(areas)) return(list())
  todos <- unlist(lapply(areas, function(x) vapply(x$area$centros_poblados, function(cp) as.character(cp$codigo %||% ""), "")))
  censo <- .mtcp_censo(todos)
  # El serializador de la API redondea los números a 4 cifras decimales (unos 10 m); la pantalla los recibe como
  # texto con 6 (10 cm), lo que pide un GPS de campo.
  txt6 <- function(x) if (is.null(x) || is.na(x)) NULL else sprintf("%.6f", x)
  unlist(lapply(areas, function(x) {
    s <- x$sede
    a <- x$area
    estrato <- collection_territorial_cuotas_rotulo(a$estrato %||% list(), canon$dimensiones)
    lapply(a$centros_poblados, function(cp) {
      codigo <- as.character(cp$codigo %||% "")
      suyas <- Filter(function(f) {
        identical(as.character(f$zona_o_area %||% ""), as.character(a$id)) &&
          codigo %in% vapply(f$area_asignada %||% list(), function(c) as.character(c$codigo), "")
      }, fichas)
      ubic <- censo[[codigo]]
      list(
        codigo = codigo,
        nombre = if (nzchar(cp$nombre %||% "")) as.character(cp$nombre) else codigo,
        sede = as.character(s$id),
        sede_nombre = if (nzchar(s$nombre %||% "")) as.character(s$nombre) else as.character(s$id),
        area_id = as.character(a$id),
        area_nombre = if (nzchar(a$nombre %||% "")) as.character(a$nombre) else as.character(a$id),
        estrato_rotulo = estrato,
        tope_por_punto = if (is.null(a$tope_por_punto) || is.na(a$tope_por_punto)) NA_integer_ else as.integer(a$tope_por_punto),
        fichas = as.list(vapply(suyas, function(f) as.character(f$unit_id), "")),
        encuestas_fichas = as.integer(sum(vapply(suyas, function(f) as.integer(f$n %||% 0L), 0L))),
        censo = if (is.null(ubic)) NULL else utils::modifyList(ubic, list(lat_txt = txt6(ubic$lat), lon_txt = txt6(ubic$lon))),
        sin_censo = if (!is.null(ubic)) NA_character_ else if (grepl("^[0-9]{10}$", codigo)) "no_figura" else "codigo_propio"
      )
    })
  }), recursive = FALSE)
}

# "SAN JERONIMO" -> "San Jeronimo"; las partículas en minúscula ("Santa Rosa de Lima").
.mtcp_nombre_propio <- function(x) {
  if (is.null(x) || !nzchar(x %||% "")) return("")
  .nombre_de_lugar_con_tildes(gsub("(?<=\\s)(De|Del|La|Las|Los|El|Y)\\b", "\\L\\1", tools::toTitleCase(tolower(x)), perl = TRUE))
}

#' Hoja "Centros poblados" del Excel de asignación: un centro poblado por fila con su ubicación del censo, su tope y
#' quién lo lleva (las fichas que lo tienen en su área y sus encuestadores). No agrega nada si no hay centros.
#'
#' @param wb el libro de openxlsx.
#' @param centros `collection_territorial_centros_poblados(lectura)`.
#' @param encuestador_de lista nombrada ficha -> texto con el o los encuestadores ("" si no tiene).
#' @return el número de filas escritas (invisible).
#' @keywords internal
collection_territorial_centros_poblados_hoja <- function(wb, centros, encuestador_de = list()) {
  if (!length(centros)) return(invisible(0L))
  txt <- function(x) if (is.null(x) || !length(x) || is.na(x[[1]])) "" else as.character(x[[1]])
  num <- function(x) if (is.null(x)) NA_real_ else as.numeric(x)
  tabla <- data.frame(
    Sede = vapply(centros, function(c) c$sede_nombre, ""),
    `Área` = vapply(centros, function(c) c$area_nombre, ""),
    `Código` = vapply(centros, function(c) c$codigo, ""),
    `Centro poblado` = vapply(centros, function(c) c$nombre, ""),
    Distrito = vapply(centros, function(c) .mtcp_nombre_propio(c$censo$distrito), ""),
    `Urbano o rural` = vapply(centros, function(c) switch(txt(c$censo$area), urbana = "Urbano", rural = "Rural", ""), ""),
    Latitud = vapply(centros, function(c) num(c$censo$lat), 0),
    Longitud = vapply(centros, function(c) num(c$censo$lon), 0),
    `Tope de encuestas` = vapply(centros, function(c) as.integer(c$tope_por_punto), 0L),
    Fichas = vapply(centros, function(c) paste(unlist(c$fichas), collapse = ", "), ""),
    Encuestador = vapply(centros, function(c) {
      nombres <- unique(unlist(lapply(unlist(c$fichas), function(f) encuestador_de[[f]])))
      paste(nombres[nzchar(nombres)], collapse = ", ")
    }, ""),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  openxlsx::addWorksheet(wb, .MTCP_HOJA, gridLines = FALSE)
  openxlsx::writeData(wb, .MTCP_HOJA, "Centros poblados del estudio", startRow = 1)
  openxlsx::writeData(wb, .MTCP_HOJA, paste(
    "Ubicación del Censo 2017 (INEI) cuando el código es el del censo. El tope es el máximo de encuestas efectivas",
    "en cada centro poblado, sumando todas las fichas que lo llevan."
  ), startRow = 2)
  openxlsx::addStyle(wb, .MTCP_HOJA, openxlsx::createStyle(fontSize = 14, textDecoration = "bold"), rows = 1, cols = 1)
  openxlsx::addStyle(wb, .MTCP_HOJA, openxlsx::createStyle(fontSize = 10, fontColour = "#5B6573", wrapText = TRUE), rows = 2, cols = 1)
  openxlsx::mergeCells(wb, .MTCP_HOJA, cols = seq_len(ncol(tabla)), rows = 2)
  openxlsx::setRowHeights(wb, .MTCP_HOJA, rows = 2, heights = 30)
  openxlsx::writeData(wb, .MTCP_HOJA, tabla, startRow = 4,
                      headerStyle = openxlsx::createStyle(textDecoration = "bold", fgFill = "#1F3A5F", fontColour = "#FFFFFF",
                                                          border = "Bottom", wrapText = TRUE, valign = "center"))
  filas <- 5L:(4L + nrow(tabla))
  openxlsx::addStyle(wb, .MTCP_HOJA, openxlsx::createStyle(numFmt = "@"), rows = filas, cols = 3L, stack = TRUE)
  openxlsx::addStyle(wb, .MTCP_HOJA, openxlsx::createStyle(numFmt = "0.000000"), rows = filas, cols = 7:8, gridExpand = TRUE, stack = TRUE)
  openxlsx::addStyle(wb, .MTCP_HOJA, openxlsx::createStyle(halign = "center"), rows = filas, cols = 9L, stack = TRUE)
  openxlsx::addStyle(wb, .MTCP_HOJA, openxlsx::createStyle(wrapText = TRUE), rows = filas, cols = 10:11, gridExpand = TRUE, stack = TRUE)
  openxlsx::setColWidths(wb, .MTCP_HOJA, cols = seq_len(ncol(tabla)), widths = c(16, 20, 13, 28, 20, 12, 12, 12, 11, 22, 34))
  openxlsx::freezePane(wb, .MTCP_HOJA, firstActiveRow = 5L, firstActiveCol = 5L)
  openxlsx::addFilter(wb, .MTCP_HOJA, rows = 4L, cols = seq_len(ncol(tabla)))
  openxlsx::pageSetup(wb, .MTCP_HOJA, orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE, printTitleRows = 4L)
  invisible(nrow(tabla))
}

# Ficha -> encuestadores ("Nombre (P844)"), desde la asignación guardada y las etiquetas del Excel.
.mtcp_encuestador_de <- function(asignacion, etiqueta_de) {
  out <- list()
  for (a in asignacion %||% list()) {
    cod <- as.character(a$codigo %||% NA_character_)
    if (is.na(cod) || !nzchar(cod)) next
    et <- unname(etiqueta_de[cod])
    if (!length(et) || is.na(et)) et <- cod
    id <- as.character(a$id_zona %||% "")
    out[[id]] <- unique(c(out[[id]], et))
  }
  out
}
