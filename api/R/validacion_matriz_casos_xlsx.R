# =============================================================================
# Validación: el Excel de los hallazgos por caso
# =============================================================================
# La matriz para revisar las fichas en papel (validacion_matriz_casos_revision.R),
# en un libro de tres hojas:
#   Por encuesta  una fila por caso con hallazgos, en el orden del número de
#                 encuesta, y una columna por regla con lo que se digitó; al
#                 final, columnas para anotar la revisión (Revisada, Origen,
#                 Observación).
#   Detalle       un hallazgo por fila, con el valor digitado de cada pregunta
#                 y columnas para anotar lo que dice la ficha y el origen.
#   Reglas        cada columna con su tipo, familia, preguntas, casos y lo que
#                 es igual en todos sus casos.
#
# Formato de la casa (xlsx_theme.R): Arial, sin cuadrícula, encabezados en
# negrita con regla fina. El único color es el del tipo de regla (pedido del
# equipo, 2026-11-18): un tono suave en la franja, el encabezado y el cuerpo
# de cada columna, para leer de un vistazo qué es del formulario, qué es
# inconsistencia y qué es caso a revisar.

.VMCX_ANCHO_CASO <- 12
.VMCX_ANCHO_REGLA <- 23
.VMCX_ANCHO_LISTA <- 32
.VMCX_ORIGENES <- c("Digitación", "Campo", "Ambos", "Sin error")

# Tono por tipo de regla (validacion_matriz_casos_revision.R, `.VMCR_TIPOS`),
# de más a menos marcado: la franja del tipo, el encabezado de cada regla y la
# celda con hallazgo; el texto sobre color va en el tono oscuro del mismo tipo,
# nunca en gris. Una celda sin hallazgo queda en blanco, para que el ojo vaya
# directo a lo que hay que mirar en la ficha. `neutro` es el de las columnas de
# la encuesta y de la revisión.
.VMCX_COLOR_TIPO <- list(
  inconsistencia = c(banda = "#EBBDBD", cabecera = "#F6DCDC", marca = "#FCEDED", tinta = "#7F1D1D"),
  formulario     = c(banda = "#C2D3E8", cabecera = "#DFE8F3", marca = "#EEF3F9", tinta = "#1E3A5F"),
  revisar        = c(banda = "#EFD29A", cabecera = "#F8E8C8", marca = "#FDF4E3", tinta = "#6B4500"),
  operativo      = c(banda = "#BCDDCA", cabecera = "#DCEEE3", marca = "#EEF7F1", tinta = "#1F4D35"),
  otro           = c(banda = "#CFD3D9", cabecera = "#E6E8EB", marca = "#F3F4F6", tinta = "#1F2937"),
  neutro         = c(banda = "#E5E7EB", cabecera = "#F3F4F6", marca = "#FFFFFF", tinta = "#111827")
)
# Línea entre filas del cuerpo: una sola, muy suave, en toda la hoja.
.VMCX_LINEA_SUAVE <- "#E5E7EB"

# El nombre de un caso en el libro: el número de encuesta o, si no lo hay, el
# mismo rótulo que la pantalla ("Fila 12" para `principal::idx::12`).
.vmcx_nombre_caso <- function(id, numero) {
  if (!is.na(numero) && nzchar(numero)) return(numero)
  m <- regmatches(id, regexec("^(.+)::(?:idx|row)::([0-9]+)$", id, perl = TRUE))[[1]]
  if (length(m) == 3L) {
    return(if (identical(m[2], "principal")) sprintf("Fila %s", m[3]) else sprintf("Fila %s de %s", m[3], m[2]))
  }
  id
}

# La línea bajo el título: base, fecha de la auditoría y casos con hallazgos.
.vmcx_linea <- function(m) {
  partes <- character(0)
  # La base solo se nombra si el estudio tiene más de una ("default" es la única).
  base <- as.character(m$base_nombre %||% NA_character_)[1]
  if (!is.na(base) && nzchar(base) && !identical(base, "default")) partes <- c(partes, sprintf("Base %s", base))
  fecha <- suppressWarnings(as.Date(substr(as.character(m$auditada_en %||% NA_character_)[1], 1, 10)))
  if (length(fecha) && !is.na(fecha)) partes <- c(partes, sprintf("auditoría del %s", format(fecha, "%d/%m/%Y")))
  n <- length(m$casos)
  total <- as.integer(m$n_casos_evaluados %||% NA_integer_)[1]
  casos <- if (!is.na(total)) {
    sprintf("%s de %s casos con algún hallazgo", format(n, big.mark = ","), format(total, big.mark = ","))
  } else sprintf("%s casos con algún hallazgo", format(n, big.mark = ","))
  out <- paste0(paste(c(partes, casos), collapse = ", "), ".")
  paste0(toupper(substr(out, 1, 1)), substr(out, 2, nchar(out)))
}

.vmcx_estilos <- function() {
  pal <- pulso_xlsx_palette()
  ft <- pulso_xlsx_font()
  cs <- function(...) openxlsx::createStyle(fontName = ft, fontColour = pal$ink, ...)
  regla <- function(...) openxlsx::createStyle(border = "bottom", borderStyle = "thin", ...)
  list(
    titulo = cs(fontSize = 14, textDecoration = "bold", halign = "left", valign = "center"),
    linea = openxlsx::createStyle(fontName = ft, fontSize = 9, fontColour = pal$ink_soft, halign = "left"),
    # A la izquierda: centrado sobre una familia de cien columnas quedaría fuera de la vista.
    grupo = cs(fontSize = 10, textDecoration = "bold", halign = "left", valign = "bottom",
               border = "bottom", borderStyle = "thin", borderColour = pal$rule),
    cabecera_txt = cs(fontSize = 10, textDecoration = "bold", halign = "left", valign = "bottom", wrapText = TRUE,
                      border = "bottom", borderStyle = "thin", borderColour = pal$rule_strong),
    cabecera_num = cs(fontSize = 10, textDecoration = "bold", halign = "right", valign = "bottom", wrapText = TRUE,
                      border = "bottom", borderStyle = "thin", borderColour = pal$rule_strong),
    cabecera_regla = cs(fontSize = 9, halign = "center", valign = "bottom", wrapText = TRUE,
                        border = "bottom", borderStyle = "thin", borderColour = pal$rule_strong),
    caso = cs(fontSize = 10, halign = "left", valign = "center"),
    texto = cs(fontSize = 10, halign = "left", valign = "center", wrapText = TRUE),
    cifra = cs(fontSize = 10, halign = "right", valign = "center", numFmt = "#,##0;-#,##0;;@"),
    marca = cs(fontSize = 10, halign = "center", valign = "center", numFmt = "0;-0;;@"),
    marca_x = cs(fontSize = 10, halign = "center", valign = "top"),
    texto_celda = cs(fontSize = 10, halign = "left", valign = "top", wrapText = TRUE),
    total = cs(fontSize = 10, halign = "right", valign = "center", numFmt = "#,##0", textDecoration = "bold"),
    # El número de encuesta, que es lo que se busca en la pila de fichas.
    caso_fuerte = cs(fontSize = 11, textDecoration = "bold", halign = "left", valign = "top"),
    cifra_arriba = cs(fontSize = 10, halign = "right", valign = "top", numFmt = "#,##0;-#,##0;;@"),
    cifra_centro = cs(fontSize = 10, halign = "center", valign = "top", numFmt = "#,##0;-#,##0;;@"),
    cabecera_centro = cs(fontSize = 10, textDecoration = "bold", halign = "center", valign = "bottom", wrapText = TRUE),
    conteo = openxlsx::createStyle(fontName = ft, fontSize = 9, fontColour = pal$ink_soft, halign = "left", valign = "top",
                                   border = "bottom", borderStyle = "thin", borderColour = pal$rule_strong),
    # Las columnas de la revisión: una casilla para escribir.
    casilla = cs(fontSize = 10, halign = "left", valign = "top", wrapText = TRUE,
                 border = "TopBottomLeftRight", borderStyle = "thin", borderColour = "#D1D5DB"),
    fila = regla(borderColour = .VMCX_LINEA_SUAVE),
    separador = openxlsx::createStyle(border = "left", borderStyle = "thin", borderColour = pal$rule)
  )
}

# Los estilos que llevan el tono de su tipo de regla. En el encabezado, el
# texto va en la tinta del tipo y las columnas se separan con una línea blanca;
# en el cuerpo, el texto va en negro con la misma línea suave entre filas.
.vmcx_estilo_con_relleno <- function(clase, relleno, tinta) {
  pal <- pulso_xlsx_palette()
  ft <- pulso_xlsx_font()
  enc <- function(...) openxlsx::createStyle(fontName = ft, fontColour = tinta, fgFill = relleno,
                                             border = "left", borderStyle = "thin", borderColour = "#FFFFFF", ...)
  cue <- function(...) openxlsx::createStyle(fontName = ft, fontColour = pal$ink, fgFill = relleno,
                                             border = "bottom", borderStyle = "thin", borderColour = .VMCX_LINEA_SUAVE, ...)
  switch(clase,
    grupo = enc(fontSize = 11, textDecoration = "bold", halign = "left", valign = "center"),
    cabecera_regla = enc(fontSize = 10, textDecoration = "bold", halign = "left", valign = "bottom", wrapText = TRUE),
    cabecera_centro = enc(fontSize = 10, textDecoration = "bold", halign = "center", valign = "bottom", wrapText = TRUE),
    conteo = openxlsx::createStyle(fontName = ft, fontSize = 9, fontColour = tinta, fgFill = relleno,
                                   halign = "left", valign = "center",
                                   border = c("left", "bottom"), borderStyle = "thin", borderColour = c("#FFFFFF", tinta)),
    marca_x = cue(fontSize = 10, textDecoration = "bold", halign = "center", valign = "top"),
    texto_celda = cue(fontSize = 10, halign = "left", valign = "top", wrapText = TRUE),
    etiqueta = openxlsx::createStyle(fontName = ft, fontSize = 10, fontColour = tinta, fgFill = relleno, textDecoration = "bold",
                                     halign = "left", valign = "top", wrapText = TRUE,
                                     border = "bottom", borderStyle = "thin", borderColour = .VMCX_LINEA_SUAVE),
    stop_internal(sprintf("Estilo sin relleno definido: %s", clase))
  )
}

# Título y línea de contexto de una hoja.
.vmcx_titulo <- function(wb, hoja, titulo, linea, est) {
  openxlsx::writeData(wb, hoja, titulo, startRow = 1, startCol = 1)
  openxlsx::addStyle(wb, hoja, est$titulo, rows = 1, cols = 1)
  openxlsx::writeData(wb, hoja, linea, startRow = 2, startCol = 1)
  openxlsx::addStyle(wb, hoja, est$linea, rows = 2, cols = 1)
  openxlsx::setRowHeights(wb, hoja, rows = 1, heights = 22)
}

#' Libro de los hallazgos por caso para revisar las fichas
#'
#' @param m salida de `validacion_matriz_casos()` (o de su núcleo, con
#'   `base_nombre` y `auditada_en` si se quieren en la línea de contexto).
#' @param path ruta del .xlsx.
#' @param revision salida de `validacion_matriz_revision()`; sin ella, las
#'   filas van sin columnas de regla.
#' @return `path`, invisible.
#' @keywords internal
validacion_matriz_casos_xlsx <- function(m, path, revision = NULL) {
  revision <- revision %||% validacion_matriz_revision(m, list())
  est <- .vmcx_estilos()
  pal <- pulso_xlsx_palette()
  ft <- pulso_xlsx_font()
  wb <- openxlsx::createWorkbook()
  openxlsx::modifyBaseFont(wb, fontName = ft, fontSize = 10)
  linea <- .vmcx_linea(m)
  filas <- revision$filas
  columnas <- revision$columnas %||% list()
  con_numero <- is.list(m$numero_encuesta)
  rotulo_caso <- if (con_numero) "N.º de encuesta" else "Caso"
  tipos <- vapply(columnas, function(c) as.character(c$tipo), character(1))
  color <- function(tipo, parte) (.VMCX_COLOR_TIPO[[tipo]] %||% .VMCX_COLOR_TIPO$otro)[[parte]]
  # Un estilo nuevo por tono: los Style de openxlsx son objetos por referencia
  # y modificar uno cambiaría todas las celdas que lo usan.
  rellenos <- new.env(parent = emptyenv())
  con_relleno <- function(clase, tipo, parte) {
    clave <- paste(clase, tipo, parte)
    if (is.null(rellenos[[clave]])) rellenos[[clave]] <- .vmcx_estilo_con_relleno(clase, color(tipo, parte), color(tipo, "tinta"))
    rellenos[[clave]]
  }

  # --- Por encuesta -------------------------------------------------------------
  hoja <- "Por encuesta"
  pulso_xlsx_new_sheet(wb, hoja)
  .vmcx_titulo(wb, hoja, "Hallazgos por encuesta y regla", linea, est)
  # Franja del tipo, nombre de la regla, cuántas encuestas marca y los casos.
  grupo <- 4L; cab <- 5L; cuenta <- 6L; fila0 <- 7L
  nreg <- length(columnas)
  col_rev <- nreg + 3L
  cols_rev <- col_rev:(col_rev + 2L)
  unidad <- function(k) if (con_numero) (if (k == 1L) "encuesta" else "encuestas") else (if (k == 1L) "caso" else "casos")
  encabezados <- c(rotulo_caso, "Total de hallazgos", vapply(columnas, function(c) as.character(c$encabezado), character(1)),
                   "Revisada", "Origen", "Observación")
  openxlsx::writeData(wb, hoja, as.data.frame(t(encabezados)), startRow = cab, startCol = 1, colNames = FALSE)
  openxlsx::addStyle(wb, hoja, con_relleno("cabecera_regla", "neutro", "cabecera"), rows = cab, cols = c(1L, cols_rev), gridExpand = TRUE)
  openxlsx::addStyle(wb, hoja, con_relleno("cabecera_centro", "neutro", "cabecera"), rows = cab, cols = 2)
  # La franja de las dos primeras columnas: de quién es la fila.
  openxlsx::writeData(wb, hoja, if (con_numero) "Encuesta" else "Caso", startRow = grupo, startCol = 1)
  openxlsx::mergeCells(wb, hoja, cols = 1:2, rows = grupo)
  openxlsx::addStyle(wb, hoja, con_relleno("grupo", "neutro", "banda"), rows = grupo, cols = 1:2, gridExpand = TRUE)
  conteos <- vapply(columnas, function(c) { k <- as.integer(c$n_casos); sprintf("%s %s", format(k, big.mark = ","), unidad(k)) }, character(1))
  if (nreg) openxlsx::writeData(wb, hoja, as.data.frame(t(conteos)), startRow = cuenta, startCol = 3, colNames = FALSE)
  openxlsx::addStyle(wb, hoja, con_relleno("conteo", "neutro", "cabecera"), rows = cuenta, cols = c(1:2, cols_rev), gridExpand = TRUE)
  n <- nrow(filas)
  ultima <- fila0 + max(n, 1L) - 1L
  filas_x <- fila0 + seq_len(n) - 1L
  # El número de encuesta como número si todos lo son: así el filtro de Excel
  # ordena 2 antes que 10.
  caso_celda <- function(x) { v <- suppressWarnings(as.numeric(x)); if (length(x) && !anyNA(v)) v else x }
  cuerpo <- data.frame(caso = caso_celda(filas$nombre), total = filas$total, check.names = FALSE, stringsAsFactors = FALSE)
  marcadas <- list()
  for (k in seq_along(columnas)) {
    celdas <- columnas[[k]]$celdas
    tiene <- filas$id_caso %in% names(celdas)
    marcadas[[k]] <- which(tiene)
    cuerpo[[paste0("r", k)]] <- if (n) unname(ifelse(tiene, celdas[filas$id_caso], "")) else character(0)
  }
  cuerpo$revisada <- rep("", n); cuerpo$origen <- rep("", n); cuerpo$obs <- rep("", n)
  if (n) {
    openxlsx::writeData(wb, hoja, cuerpo, startRow = fila0, startCol = 1, colNames = FALSE)
    openxlsx::addStyle(wb, hoja, est$caso_fuerte, rows = filas_x, cols = 1, gridExpand = TRUE)
    openxlsx::addStyle(wb, hoja, est$cifra_centro, rows = filas_x, cols = 2, gridExpand = TRUE)
    if (nreg) openxlsx::addStyle(wb, hoja, est$texto_celda, rows = filas_x, cols = 2L + seq_len(nreg), gridExpand = TRUE)
    openxlsx::addStyle(wb, hoja, est$fila, rows = filas_x, cols = 1:(col_rev - 1L), gridExpand = TRUE, stack = TRUE)
    openxlsx::addStyle(wb, hoja, est$casilla, rows = filas_x, cols = cols_rev, gridExpand = TRUE)
  }
  # Cada tipo con su tono: franja, encabezado y conteo; en el cuerpo, solo la
  # celda con hallazgo.
  for (tp in unique(tipos)) {
    cols <- 2L + which(tipos == tp)
    for (tramo in split(cols, cumsum(c(1L, diff(cols) != 1L)))) {
      openxlsx::writeData(wb, hoja, .VMCR_TIPOS[[tp]] %||% tp, startRow = grupo, startCol = min(tramo))
      if (length(tramo) > 1L) openxlsx::mergeCells(wb, hoja, cols = min(tramo):max(tramo), rows = grupo)
      openxlsx::addStyle(wb, hoja, con_relleno("grupo", tp, "banda"), rows = grupo, cols = tramo, gridExpand = TRUE)
    }
    openxlsx::addStyle(wb, hoja, con_relleno("cabecera_regla", tp, "cabecera"), rows = cab, cols = cols, gridExpand = TRUE)
    openxlsx::addStyle(wb, hoja, con_relleno("conteo", tp, "cabecera"), rows = cuenta, cols = cols, gridExpand = TRUE)
    for (c in cols) {
      k <- c - 2L
      x <- length(columnas[[k]]$preguntas) > 0L && all(columnas[[k]]$celdas == .VMCR_X)
      if (length(marcadas[[k]])) {
        openxlsx::addStyle(wb, hoja, con_relleno(if (x) "marca_x" else "texto_celda", tp, "marca"),
                           rows = filas_x[marcadas[[k]]], cols = c, gridExpand = TRUE)
      }
    }
  }
  openxlsx::writeData(wb, hoja, "Revisión", startRow = grupo, startCol = col_rev)
  openxlsx::mergeCells(wb, hoja, cols = cols_rev, rows = grupo)
  openxlsx::addStyle(wb, hoja, con_relleno("grupo", "neutro", "banda"), rows = grupo, cols = cols_rev, gridExpand = TRUE)
  anchos <- vapply(columnas, function(c) if (!length(c$preguntas)) .VMCX_ANCHO_LISTA else .VMCX_ANCHO_REGLA, numeric(1))
  openxlsx::setColWidths(wb, hoja, cols = 1:2, widths = c(.VMCX_ANCHO_CASO, 11))
  if (nreg) openxlsx::setColWidths(wb, hoja, cols = 2L + seq_len(nreg), widths = anchos)
  openxlsx::setColWidths(wb, hoja, cols = cols_rev, widths = c(10, 14, 34))
  openxlsx::setRowHeights(wb, hoja, rows = c(grupo, cab, cuenta), heights = c(24, 116, 20))
  openxlsx::freezePane(wb, hoja, firstActiveRow = fila0, firstActiveCol = 3L)
  # El filtro va en la fila del conteo: su flecha no tapa el nombre de la regla.
  if (n) openxlsx::addFilter(wb, hoja, rows = cuenta, cols = seq_len(col_rev + 2L))
  openxlsx::pageSetup(wb, hoja, orientation = "landscape", printTitleRows = grupo:cuenta, printTitleCols = 1:2)

  # --- Detalle --------------------------------------------------------------------
  hoja <- "Detalle"
  pulso_xlsx_new_sheet(wb, hoja)
  .vmcx_titulo(wb, hoja, "Hallazgos uno por uno", linea, est)
  cab <- 4L
  det <- revision$detalle
  nombre_de <- stats::setNames(filas$nombre, filas$id_caso)
  dd <- data.frame(caso = caso_celda(unname(nombre_de[det$id_caso])), tipo = det$tipo, regla = det$regla, digitado = det$digitado,
                   ficha = rep("", nrow(det)), origen = rep("", nrow(det)), obs = rep("", nrow(det)),
                   stringsAsFactors = FALSE)
  openxlsx::writeData(wb, hoja, as.data.frame(t(c(rotulo_caso, "Tipo", "Regla", "Valor digitado", "Valor en la ficha", "Origen", "Observación"))),
                      startRow = cab, startCol = 1, colNames = FALSE)
  openxlsx::addStyle(wb, hoja, con_relleno("cabecera_regla", "neutro", "cabecera"), rows = cab, cols = 1:7, gridExpand = TRUE)
  openxlsx::setRowHeights(wb, hoja, rows = cab, heights = 28)
  if (nrow(dd)) {
    openxlsx::writeData(wb, hoja, dd, startRow = cab + 1L, startCol = 1, colNames = FALSE)
    filas_d <- cab + seq_len(nrow(dd))
    openxlsx::addStyle(wb, hoja, est$caso, rows = filas_d, cols = 1, gridExpand = TRUE)
    openxlsx::addStyle(wb, hoja, est$texto_celda, rows = filas_d, cols = 2:7, gridExpand = TRUE)
    clave_tipo <- names(.VMCR_TIPOS)[match(det$tipo, .VMCR_TIPOS)]
    for (tp in unique(clave_tipo[!is.na(clave_tipo)])) {
      openxlsx::addStyle(wb, hoja, con_relleno("etiqueta", tp, "marca"), rows = filas_d[clave_tipo %in% tp], cols = 2, gridExpand = TRUE)
    }
    openxlsx::addStyle(wb, hoja, est$caso_fuerte, rows = filas_d, cols = 1, gridExpand = TRUE)
    openxlsx::addStyle(wb, hoja, est$fila, rows = filas_d, cols = 1:4, gridExpand = TRUE, stack = TRUE)
    openxlsx::addStyle(wb, hoja, est$casilla, rows = filas_d, cols = 5:7, gridExpand = TRUE)
    openxlsx::addFilter(wb, hoja, rows = cab, cols = 1:7)
  }
  openxlsx::setColWidths(wb, hoja, cols = 1:7, widths = c(15, 20, 46, 46, 24, 14, 32))
  openxlsx::freezePane(wb, hoja, firstActiveRow = cab + 1L, firstActiveCol = 2L)
  openxlsx::pageSetup(wb, hoja, orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE, printTitleRows = cab)

  # --- Reglas -----------------------------------------------------------------------
  hoja <- "Reglas"
  pulso_xlsx_new_sheet(wb, hoja)
  .vmcx_titulo(wb, hoja, "Reglas que marcan casos", linea, est)
  cab <- 4L
  dic <- data.frame(
    tipo = vapply(tipos, function(tp) .VMCR_TIPOS[[tp]] %||% tp, character(1)),
    familia = vapply(columnas, function(c) as.character(c$familia_nombre), character(1)),
    regla = vapply(columnas, function(c) as.character(c$encabezado), character(1)),
    preguntas = vapply(columnas, function(c) paste(c$preguntas, collapse = ", "), character(1)),
    casos = vapply(columnas, function(c) as.integer(c$n_casos), integer(1)),
    comun = vapply(columnas, function(c) { x <- as.character(c$comun %||% NA_character_)[1]; if (is.na(x)) "" else x }, character(1)),
    stringsAsFactors = FALSE
  )
  openxlsx::writeData(wb, hoja, as.data.frame(t(c("Tipo", "Familia", "Regla", "Preguntas", "Casos", "Común a todos sus casos"))),
                      startRow = cab, startCol = 1, colNames = FALSE)
  openxlsx::addStyle(wb, hoja, con_relleno("cabecera_regla", "neutro", "cabecera"), rows = cab, cols = 1:6, gridExpand = TRUE)
  openxlsx::setRowHeights(wb, hoja, rows = cab, heights = 28)
  if (nrow(dic)) {
    openxlsx::writeData(wb, hoja, dic, startRow = cab + 1L, startCol = 1, colNames = FALSE)
    filas_r <- cab + seq_len(nrow(dic))
    openxlsx::addStyle(wb, hoja, est$texto_celda, rows = filas_r, cols = c(2:4, 6), gridExpand = TRUE)
    openxlsx::addStyle(wb, hoja, est$cifra_arriba, rows = filas_r, cols = 5, gridExpand = TRUE)
    for (i in seq_len(nrow(dic))) openxlsx::addStyle(wb, hoja, con_relleno("etiqueta", tipos[i], "marca"), rows = filas_r[i], cols = 1)
    openxlsx::addStyle(wb, hoja, est$fila, rows = filas_r, cols = 1:6, gridExpand = TRUE, stack = TRUE)
  }
  openxlsx::setColWidths(wb, hoja, cols = 1:6, widths = c(22, 22, 60, 30, 9, 44))
  openxlsx::freezePane(wb, hoja, firstActiveRow = cab + 1L)
  openxlsx::pageSetup(wb, hoja, orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE, printTitleRows = cab)

  # Lista de "Origen" para las dos hojas de revisión, en una columna oculta.
  openxlsx::writeData(wb, "Reglas", data.frame(Origen = .VMCX_ORIGENES), startCol = 30, startRow = 1)
  openxlsx::setColWidths(wb, "Reglas", cols = 30, widths = 12, hidden = TRUE)
  lista <- sprintf("'Reglas'!$AD$2:$AD$%d", length(.VMCX_ORIGENES) + 1L)
  if (n) openxlsx::dataValidation(wb, "Por encuesta", cols = col_rev + 1L, rows = filas_x, type = "list", value = lista)
  if (nrow(dd)) openxlsx::dataValidation(wb, "Detalle", cols = 6, rows = 4L + seq_len(nrow(dd)), type = "list", value = lista)

  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  pulso_xlsx_ignore_number_warnings(path)
  invisible(path)
}

# El endpoint: arma el libro de la última auditoría y lo registra como
# entregable (Procesamiento, por base).
.validacion_matriz_casos_exportar <- function(sid, base_nombre) {
  m <- validacion_matriz_casos(sid, base_nombre)
  scope <- validacion_scope_get(sid, base_nombre)
  inst <- .validacion_caso_instrumento(sid, base_nombre)
  # Los archivos de la base solo hacen falta para releer las fechas que la
  # lectura dejó vacías: si no se resuelven, la matriz sale igual (esas fechas
  # como "Vacía") y la causa queda en stderr.
  files <- tryCatch(.resolve_base_files(sid, base_nombre), error = function(e) {
    message(sprintf("[prosecnur-app] matriz para revisión: archivos de la base no resueltos, fechas sin releer: %s",
                    conditionMessage(e)))
    NULL
  })
  crudos <- if (!is.null(files)) .vmcr_crudos_de_fecha(files, scope$evaluacion, inst) else NULL
  # El catálogo nombra las reglas del formulario por lo que encuentran; sin él,
  # van con su nombre (la causa queda en stderr).
  narrativa <- tryCatch(validacion_narrativa_reglas(sid, base_nombre), error = function(e) {
    message(sprintf("[prosecnur-app] matriz para revisión: catálogo de reglas no leído: %s", conditionMessage(e)))
    NULL
  })
  revision <- validacion_matriz_revision(m, scope$evaluacion, inst, crudos,
                                         identidad = .limpieza_identidad_caso(scope)$variables,
                                         reglas_custom = scope$reglas_custom %||% list(),
                                         narrativa = narrativa)
  s <- session_get(sid)
  out_name <- .export_filename(sid, "validacion_hallazgos_por_caso", "xlsx", base = m$base_nombre)
  out_path <- file.path(s$dir, "downloads", sprintf("%s_%s", uuid::UUIDgenerate(), out_name))
  dir.create(dirname(out_path), showWarnings = FALSE, recursive = TRUE)
  validacion_matriz_casos_xlsx(m, out_path, revision)
  meta <- .register_output_file(sid, "validacion_hallazgos_por_caso", out_path, original_name = out_name)
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, size = meta$size, filename = meta$original_name,
                            original_name = meta$original_name), meta)
}
