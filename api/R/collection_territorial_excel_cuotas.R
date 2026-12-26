# collection_territorial_excel_cuotas.R — el Excel de asignación de un territorial por cuotas
# (ADR 0125 §2; contrato contratos-material-por-tipo-2026-11-02.md §1).
#
# En cuotas no hay manzanas sorteadas: Hojas de ruta envía ZONAS (o sedes, o fichas; ADR 0147) con su N y su cuota por
# celda, leídas con el lector canónico. El Excel es encuestador ↔ zona (o ficha): una fila por unidad, con su
# cuota a la vista y el mismo desplegable de la lista de Monitoreo que el de UMP. Se lee de
# vuelta con `collection_territorial_asignacion_importar()` (columna "Código de zona") y lo
# guarda el PUT de collection_territorial_asignacion.R, como en UMP.

.MTX_CUOTAS_COLUMNAS_FIJAS_INICIO <- c("Zona", "Código de zona", "Entrevistas")
.MTX_CUOTAS_COLUMNAS_FIJAS_FIN <- c("Encuestador", "Parte de la cuota", "Fecha de salida", "Fecha de retorno", "Estado", "Observaciones")

# Las celdas de cuota en el orden en que llegan, por su rótulo canónico ("Mujer, cursa"; ADR 0147): las
# unidades vienen del lector canónico (collection_territorial_cuotas.R).
.mtx_cuotas_celdas <- function(zonas) {
  celdas <- character(0)
  for (z in zonas) for (c in z$cuotas %||% list()) {
    if (!c$rotulo %in% celdas) celdas <- c(celdas, c$rotulo)
  }
  celdas
}

# Columnas que describen la unidad: la zona (o la sede) o, con fichas, la ficha con su destino y su estrato.
# Si alguna ficha tiene área asignada, van también sus centros poblados y el tope por centro (ADR 0147 §6).
.mtx_cuotas_descripcion <- function(z, primera, nombre_sede = character(0), con_area = FALSE) {
  if (identical(z$role, "ficha")) {
    rango <- if (!is.na(z$rango_inicio) && !is.na(z$rango_fin)) sprintf("%d a %d", z$rango_inicio, z$rango_fin) else ""
    out <- data.frame(Ficha = z$label, `Código de ficha` = z$unit_id, Sede = .mtx_cuotas_sede(z$sede, nombre_sede),
                      `Zona o área` = z$zona_o_area_nombre %||% "", Estrato = z$estrato_rotulo %||% "",
                      check.names = FALSE, stringsAsFactors = FALSE)
    if (con_area) {
      cps <- z$area_asignada %||% list()
      tope <- suppressWarnings(as.integer(z$tope_por_punto %||% NA)[1])
      out[["Centros poblados asignados"]] <- paste(vapply(cps, function(c) as.character(c$nombre %||% c$codigo), ""), collapse = ", ")
      out[["Tope por centro poblado"]] <- if (length(cps)) tope else NA_integer_
    }
    out$Cuestionarios <- rango
    out$Entrevistas <- if (primera) z$n else NA_integer_
    return(out)
  }
  data.frame(Zona = z$label, `Código de zona` = z$unit_id, Entrevistas = if (primera) z$n else NA_integer_,
             check.names = FALSE, stringsAsFactors = FALSE)
}

# La sede se escribe con su nombre declarado; el identificador sólo si no lo tiene.
.mtx_cuotas_sede <- function(id, nombre_sede) {
  if (is.null(id) || is.na(id) || !nzchar(id)) return("")
  nm <- unname(nombre_sede[id])
  if (length(nm) && !is.na(nm) && nzchar(nm)) nm else id
}

# Ancho de una cabecera de cuota medido con la fuente (Z20): "Hombre, 18-24" no debe partirse en "18-" y "24".
# El libro usa Calibri 11; si no está instalada se mide con Arial, que es más ancha y deja holgura. La unidad
# de ancho de Excel es el dígito de Calibri 11 (7 px a 96 ppp) más 5 px de margen de celda.
.mtx_ancho_cabecera <- function(rotulos, minimo = 11, maximo = 18) {
  fam <- tryCatch(if ("Calibri" %in% systemfonts::system_fonts()$family) "Calibri" else "Arial", error = function(e) "Arial")
  medir <- function(x) tryCatch(systemfonts::string_width(x, family = fam, size = 11, res = 96, bold = TRUE),
                                error = function(e) nchar(x) * 8)
  vapply(rotulos, function(r) {
    px <- medir(r)
    if ((px + 5) / 7 <= maximo) return(max(minimo, ceiling((px + 5) / 7 + 1)))
    # Más largo que el tope: dos líneas sin partir una palabra.
    palabras <- strsplit(r, " ", fixed = TRUE)[[1]]
    max(minimo, min(maximo, ceiling((max(medir(palabras), px / 2) + 5) / 7 + 1)))
  }, numeric(1), USE.NAMES = FALSE)
}

.mtx_asignacion_excel_cuotas <- function(sid, ctx) {
  equipo <- ctx$eq$equipo
  etiquetas <- vapply(equipo, .mtx_etiqueta, "")
  etiqueta_de <- stats::setNames(etiquetas, vapply(equipo, `[[`, "", "codigo"))
  actual <- collection_territorial_asignacion_get(sid, ctx$hit$entry$id)
  zonas <- ctx$unidades
  celdas <- .mtx_cuotas_celdas(zonas)
  sedes <- collection_territorial_cuotas_lectura(ctx$envio)$canon$sedes %||% list()
  nombre_sede <- stats::setNames(vapply(sedes, function(x) as.character(x$nombre %||% ""), ""),
                                 vapply(sedes, function(x) as.character(x$id %||% ""), ""))

  # Una fila por zona; si dos o más personas la trabajan (la excepción), una fila más por cada una, con
  # su parte. La cuota de la zona va sólo en la primera fila, así el total no la cuenta dos veces.
  con_area <- any(vapply(zonas, function(z) length(z$area_asignada %||% list()) > 0L, TRUE))
  # C7: lo que campo ya declaró por zona (Estado y fechas) vuelve escrito, como en el Excel por UMP; antes salía
  # "Pendiente" y sin fechas, y subirlo de nuevo lo borraba (verificador, 17/11/2026).
  declarado <- collection_territorial_estado_get(sid, ctx$hit$entry$id)$unidades
  declarado_de <- stats::setNames(declarado, vapply(declarado, function(d) as.character(d$id_manzana %||% ""), ""))
  dtxt <- function(x) if (is.null(x) || !length(x) || is.na(x[[1]])) "" else as.character(x[[1]])
  fecha_txt <- function(x) { d <- suppressWarnings(as.Date(dtxt(x))); if (is.na(d)) "" else format(d, "%d/%m/%Y") }
  filas <- unlist(lapply(zonas, function(z) {
    dz <- declarado_de[[z$unit_id]]
    suyas <- Filter(function(a) identical(a$id_zona, z$unit_id), actual$asignacion)
    if (!length(suyas)) suyas <- list(list(codigo = NA_character_, parte = NA_integer_))
    cuota <- stats::setNames(rep(NA_integer_, length(celdas)), celdas)
    for (c in z$cuotas) cuota[[c$rotulo]] <- c$n
    lapply(seq_along(suyas), function(i) {
      cod <- suyas[[i]]$codigo
      enc <- if (is.na(cod)) "" else unname(etiqueta_de[cod])
      if (!is.na(cod) && is.na(enc)) enc <- cod  # código que ya no está en la lista: se escribe tal cual
      primera <- i == 1L
      cbind(
        .mtx_cuotas_descripcion(z, primera, nombre_sede, con_area),
        as.data.frame(as.list(if (primera) cuota else cuota * NA_integer_), check.names = FALSE),
        data.frame(Encuestador = if (is.na(enc)) "" else enc,
                   `Parte de la cuota` = if (length(suyas) > 1L) suyas[[i]]$parte %||% NA_integer_ else if (primera) z$n else NA_integer_,
                   `Fecha de salida` = fecha_txt(dz$fecha_salida), `Fecha de retorno` = fecha_txt(dz$fecha_entrega),
                   Estado = if (nzchar(dtxt(dz$estado_declarado))) dtxt(dz$estado_declarado) else "Pendiente",
                   Observaciones = if (primera) dtxt(dz$observaciones) else "", check.names = FALSE, stringsAsFactors = FALSE)
      )
    })
  }), recursive = FALSE)
  tabla <- do.call(rbind, filas)
  columnas <- names(tabla)
  n <- nrow(tabla)
  primera <- .MTX_FILA_CABECERA + 1L
  ultima <- .MTX_FILA_CABECERA + n
  col_enc <- match("Encuestador", columnas)
  cols_cuota <- match(celdas, columnas)

  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, .MTX_HOJA, gridLines = FALSE)
  por_fichas <- all(vapply(zonas, function(z) identical(z$role, "ficha"), TRUE))
  col_codigo <- if (por_fichas) "Código de ficha" else "Código de zona"
  openxlsx::writeData(wb, .MTX_HOJA, sprintf("Asignación de %s a encuestadores: %s", if (por_fichas) "fichas" else "zonas", ctx$hit$entry$name), startRow = 1)
  openxlsx::writeData(wb, .MTX_HOJA, if (por_fichas) paste(
    "Elige en \"Encuestador\" quién lleva cada ficha; las columnas de cuota son las metas de la ficha.",
    "Para reasignar, cambia el encuestador y vuelve a subir el archivo en Material de campo.",
    "No cambies \"Código de ficha\": con él la app lee este archivo."
  ) else paste(
    "Elige en \"Encuestador\" quién trabaja cada zona; las columnas de cuota son lo que hay que cubrir en ella.",
    "Si una zona la trabajan dos personas, copia su fila debajo, elige al segundo encuestador y reparte la cuota en \"Parte de la cuota\": las partes deben sumar las entrevistas de la zona.",
    "Para reasignar, cambia el encuestador y vuelve a subir el archivo en Material de campo.",
    "No cambies \"Código de zona\": con él la app lee este archivo."
  ), startRow = 2)
  openxlsx::addStyle(wb, .MTX_HOJA, openxlsx::createStyle(fontSize = 14, textDecoration = "bold"), rows = 1, cols = 1)
  openxlsx::addStyle(wb, .MTX_HOJA, openxlsx::createStyle(fontSize = 10, fontColour = "#5B6573", wrapText = TRUE), rows = 2, cols = 1)
  openxlsx::mergeCells(wb, .MTX_HOJA, cols = seq_along(columnas), rows = 2)
  openxlsx::setRowHeights(wb, .MTX_HOJA, rows = 2, heights = 32)
  openxlsx::writeData(wb, .MTX_HOJA, tabla, startRow = .MTX_FILA_CABECERA,
                      headerStyle = openxlsx::createStyle(textDecoration = "bold", fgFill = "#1F3A5F", fontColour = "#FFFFFF",
                                                          border = "Bottom", wrapText = TRUE, valign = "center"))
  if (length(cols_cuota)) {
    openxlsx::addStyle(wb, .MTX_HOJA, openxlsx::createStyle(fgFill = "#E8F0FB", halign = "center"),
                       rows = primera:ultima, cols = cols_cuota, gridExpand = TRUE, stack = TRUE)
  }
  # El total de la fila es la suma de sus cuotas, para que campo lo vea cuadrar.
  openxlsx::writeData(wb, .MTX_HOJA, "Total", startCol = 1, startRow = ultima + 1L)
  for (k in c(match("Entrevistas", columnas), cols_cuota)) {
    letra <- openxlsx::int2col(k)
    openxlsx::writeFormula(wb, .MTX_HOJA, sprintf("SUM(%s%d:%s%d)", letra, primera, letra, ultima), startCol = k, startRow = ultima + 1L)
  }
  openxlsx::addStyle(wb, .MTX_HOJA, openxlsx::createStyle(textDecoration = "bold", border = "Top"),
                     rows = ultima + 1L, cols = seq_along(columnas), stack = TRUE)
  openxlsx::addStyle(wb, .MTX_HOJA, openxlsx::createStyle(numFmt = "@"), rows = primera:ultima, cols = match(col_codigo, columnas), stack = TRUE)
  openxlsx::addStyle(wb, .MTX_HOJA, openxlsx::createStyle(numFmt = "dd/mm/yyyy"), rows = primera:ultima,
                     cols = match(c("Fecha de salida", "Fecha de retorno"), columnas), gridExpand = TRUE, stack = TRUE)
  anchos_inicio <- if (!por_fichas) c(24, 14, 12) else if (con_area) c(12, 14, 14, 22, 20, 40, 14, 14, 12) else c(12, 14, 14, 22, 20, 14, 12)
  openxlsx::setColWidths(wb, .MTX_HOJA, cols = seq_along(columnas),
                         widths = c(anchos_inicio, .mtx_ancho_cabecera(celdas), 34, 12, 13, 13, 12, 36))
  if (con_area) {
    openxlsx::addStyle(wb, .MTX_HOJA, openxlsx::createStyle(wrapText = TRUE), rows = primera:ultima,
                       cols = match("Centros poblados asignados", columnas), stack = TRUE)
    # El tope centrado: a la derecha se leía pegado al rango de cuestionarios ("10 153 a 160").
    openxlsx::addStyle(wb, .MTX_HOJA, openxlsx::createStyle(halign = "center"), rows = primera:ultima,
                       cols = match(c("Tope por centro poblado", "Cuestionarios"), columnas), gridExpand = TRUE, stack = TRUE)
  }
  openxlsx::freezePane(wb, .MTX_HOJA, firstActiveRow = primera, firstActiveCol = 3L)
  # Etapa 9: supervisor de mesa sobre la cabecera y de campo por fila, al final (collection_territorial_supervisores.R).
  ids_fila <- unlist(lapply(zonas, function(z) rep(z$unit_id, max(1L, sum(vapply(actual$asignacion, function(a) identical(a$id_zona, z$unit_id), TRUE))))))
  col_sup <- .mts_excel_agregar(wb, .MTX_HOJA, ids_fila, zonas, actual$supervisores, .MTX_FILA_CABECERA, length(columnas) + 1L)
  openxlsx::addFilter(wb, .MTX_HOJA, rows = .MTX_FILA_CABECERA, cols = seq_len(col_sup))
  openxlsx::pageSetup(wb, .MTX_HOJA, orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE,
                      printTitleRows = .MTX_FILA_CABECERA)

  # La lista de Monitoreo: el desplegable, cuántas zonas (o fichas) y cuántas entrevistas lleva cada uno.
  openxlsx::addWorksheet(wb, .MTX_HOJA_EQUIPO, gridLines = FALSE)
  openxlsx::writeData(wb, .MTX_HOJA_EQUIPO, data.frame(Código = names(etiqueta_de), Nombre = vapply(equipo, `[[`, "", "nombre"),
                                                       `Como aparece en la lista` = unname(etiquetas), check.names = FALSE),
                      headerStyle = openxlsx::createStyle(textDecoration = "bold", border = "Bottom"))
  enc_l <- openxlsx::int2col(col_enc)
  ent_l <- openxlsx::int2col(match("Parte de la cuota", columnas))  # lo que le toca a cada uno, no la zona entera
  openxlsx::writeData(wb, .MTX_HOJA_EQUIPO, data.frame(a = if (por_fichas) "Fichas asignadas" else "Zonas asignadas", b = "Entrevistas"),
                      startCol = 4, startRow = 1, colNames = FALSE)
  openxlsx::addStyle(wb, .MTX_HOJA_EQUIPO, openxlsx::createStyle(textDecoration = "bold", border = "Bottom"), rows = 1, cols = 4:5, gridExpand = TRUE)
  for (i in seq_along(etiquetas)) {
    rango_enc <- sprintf("'%s'!$%s$%d:$%s$%d", .MTX_HOJA, enc_l, primera, enc_l, ultima)
    openxlsx::writeFormula(wb, .MTX_HOJA_EQUIPO, sprintf("COUNTIF(%s,C%d)", rango_enc, i + 1L), startCol = 4, startRow = i + 1L)
    openxlsx::writeFormula(wb, .MTX_HOJA_EQUIPO, sprintf("SUMIF(%s,C%d,'%s'!$%s$%d:$%s$%d)", rango_enc, i + 1L, .MTX_HOJA, ent_l, primera, ent_l, ultima),
                           startCol = 5, startRow = i + 1L)
  }
  openxlsx::setColWidths(wb, .MTX_HOJA_EQUIPO, cols = 1:5, widths = c(10, 34, 40, 16, 13))
  openxlsx::dataValidation(wb, .MTX_HOJA, cols = col_enc, rows = primera:ultima, type = "list",
                           value = sprintf("'%s'!$C$2:$C$%d", .MTX_HOJA_EQUIPO, length(etiquetas) + 1L))
  openxlsx::writeData(wb, .MTX_HOJA, data.frame(e = .MTX_ESTADOS), startCol = 30, startRow = 1, colNames = FALSE)
  openxlsx::setColWidths(wb, .MTX_HOJA, cols = 30, widths = 0, hidden = TRUE)
  openxlsx::dataValidation(wb, .MTX_HOJA, cols = match("Estado", columnas), rows = primera:ultima, type = "list",
                           value = sprintf("$AD$1:$AD$%d", length(.MTX_ESTADOS)))

  # Ítem 7 de distritos rurales: los centros poblados de las áreas, con su ubicación del censo y quién los lleva.
  collection_territorial_centros_poblados_hoja(wb, collection_territorial_centros_poblados(collection_territorial_cuotas_lectura(ctx$envio)),
                                               .mtcp_encuestador_de(actual$asignacion, etiqueta_de))
  collection_territorial_muestra_rural_hoja(wb, collection_territorial_muestra_rural(session_get(sid)))  # ADR 0158 §8
  openxlsx::addWorksheet(wb, .MTX_HOJA_CONTROL, visible = FALSE)
  openxlsx::writeData(wb, .MTX_HOJA_CONTROL, data.frame(
    clave = c("campaign_id", "fase", "sample_fingerprint", "generado", "kind"),
    valor = c(ctx$hit$entry$id, ctx$fase, ctx$envio$sample_fingerprint, format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"), "cuotas")
  ), colNames = FALSE)

  path <- tempfile(fileext = ".xlsx")
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  # openxlsx deja relaciones a dibujos que no escribe: openpyxl (y quien abra el archivo con él) falla al leerlo.
  xlsx_quitar_relaciones_huerfanas(path)
  # ADR 0133 §3: el nombre sale del catálogo; por UMP y por cuotas son dos entregables.
  meta <- .register_output_file(sid, "asignacion_encuestadores_cuotas", path)
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size, kind = "cuotas",
                            zonas = length(zonas), filas = n, umps = 0L,
                            entrevistas = as.integer(sum(tabla$Entrevistas, na.rm = TRUE)),
                            encuestadores = length(equipo), asignadas = length(actual$asignacion),
                            hojas_registro = list(), variante = NA_character_), meta)
}
