# =============================================================================
# Validación: el Excel de los hallazgos por caso
# =============================================================================
# Lo mismo que la lectura "Por caso" de Hallazgos, en un libro de tres hojas:
#   Por familia  una fila por caso con hallazgos y una columna por familia de
#                reglas; cada celda cuenta las reglas de la familia que marcan
#                al caso. Total al final.
#   Por regla    una fila por caso y una columna por regla, agrupadas bajo su
#                familia; la celda vale 1 si la regla marca al caso.
#   Reglas       cada regla con su familia y los casos que marca.
#
# Formato de la casa (xlsx_theme.R): Arial, sin cuadrícula, encabezados en
# negrita con regla fina, cifras a la derecha, un cero se deja en blanco. Sin
# colores de relleno: la tabla se lee por su estructura.

.VMCX_ANCHO_CASO <- 16
.VMCX_ANCHO_FAMILIA <- 14
.VMCX_ANCHO_REGLA <- 18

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
    total = cs(fontSize = 10, halign = "right", valign = "center", numFmt = "#,##0", textDecoration = "bold"),
    fila = regla(borderColour = pal$rule),
    separador = openxlsx::createStyle(border = "left", borderStyle = "thin", borderColour = pal$rule)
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

# El cuerpo de una matriz: el caso en la primera columna, las cifras y el
# total. `valores` es una matriz casos x columnas; un cero queda en blanco por
# el formato, no por una celda vacía, para que las sumas de Excel cuadren.
.vmcx_cuerpo <- function(wb, hoja, fila0, nombres, valores, total, est, estilo_celda) {
  n <- length(nombres)
  if (!n) return(invisible(NULL))
  filas <- fila0 + seq_len(n) - 1L
  k <- ncol(valores)
  df <- data.frame(Caso = nombres, valores, Total = total, check.names = FALSE, stringsAsFactors = FALSE)
  openxlsx::writeData(wb, hoja, df, startRow = fila0, startCol = 1, colNames = FALSE)
  openxlsx::addStyle(wb, hoja, est$caso, rows = filas, cols = 1, gridExpand = TRUE)
  if (k) openxlsx::addStyle(wb, hoja, estilo_celda, rows = filas, cols = 1 + seq_len(k), gridExpand = TRUE)
  openxlsx::addStyle(wb, hoja, est$total, rows = filas, cols = k + 2L, gridExpand = TRUE)
  # Una regla fina bajo cada fila: guía la vista en una tabla ancha sin rellenos.
  openxlsx::addStyle(wb, hoja, est$fila, rows = filas, cols = seq_len(k + 2L), gridExpand = TRUE, stack = TRUE)
  invisible(filas)
}

#' Libro de los hallazgos por caso
#'
#' @param m salida de `validacion_matriz_casos()` (o de su núcleo, con
#'   `base_nombre` y `auditada_en` si se quieren en la línea de contexto).
#' @param path ruta del .xlsx.
#' @return `path`, invisible.
#' @keywords internal
validacion_matriz_casos_xlsx <- function(m, path) {
  est <- .vmcx_estilos()
  wb <- openxlsx::createWorkbook()
  openxlsx::modifyBaseFont(wb, fontName = pulso_xlsx_font(), fontSize = 10)
  linea <- .vmcx_linea(m)
  casos <- m$casos %||% list()
  familias <- m$familias %||% list()
  reglas <- m$reglas %||% list()
  ids <- vapply(casos, function(c) as.character(c$id_caso), character(1))
  nombres <- vapply(casos, function(c) .vmcx_nombre_caso(as.character(c$id_caso), as.character(c$numero %||% NA_character_)[1]), character(1))
  totales <- vapply(casos, function(c) as.integer(c$total), integer(1))
  claves_fam <- vapply(familias, function(f) as.character(f$familia), character(1))
  nombres_fam <- vapply(familias, function(f) as.character(f$nombre), character(1))
  marcadas <- lapply(casos, function(c) lapply(c$celdas %||% list(), function(x) as.character(unlist(x))))

  # --- Por familia ------------------------------------------------------------
  hoja <- "Por familia"
  pulso_xlsx_new_sheet(wb, hoja)
  .vmcx_titulo(wb, hoja, "Hallazgos por caso", linea, est)
  cab <- 4L
  encabezado <- c("Caso", nombres_fam, "Total")
  openxlsx::writeData(wb, hoja, as.data.frame(t(encabezado)), startRow = cab, startCol = 1, colNames = FALSE)
  openxlsx::addStyle(wb, hoja, est$cabecera_txt, rows = cab, cols = 1)
  openxlsx::addStyle(wb, hoja, est$cabecera_num, rows = cab, cols = 1 + seq_len(length(claves_fam) + 1L), gridExpand = TRUE)
  # Tres renglones de encabezado ("Dos respuestas que deben cuadrar") a 10 pt.
  openxlsx::setRowHeights(wb, hoja, rows = cab, heights = 44)
  conteos <- matrix(0L, nrow = length(casos), ncol = length(claves_fam))
  for (i in seq_along(casos)) for (j in seq_along(claves_fam)) conteos[i, j] <- length(marcadas[[i]][[claves_fam[j]]])
  colnames(conteos) <- nombres_fam
  .vmcx_cuerpo(wb, hoja, cab + 1L, nombres, conteos, totales, est, est$cifra)
  openxlsx::setColWidths(wb, hoja, cols = 1, widths = .VMCX_ANCHO_CASO)
  if (length(claves_fam)) openxlsx::setColWidths(wb, hoja, cols = 1 + seq_along(claves_fam), widths = .VMCX_ANCHO_FAMILIA)
  openxlsx::setColWidths(wb, hoja, cols = length(claves_fam) + 2L, widths = 9)
  openxlsx::freezePane(wb, hoja, firstActiveRow = cab + 1L, firstActiveCol = 2L)
  if (length(casos)) openxlsx::addFilter(wb, hoja, rows = cab, cols = seq_len(length(claves_fam) + 2L))
  openxlsx::pageSetup(wb, hoja, orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE, printTitleRows = cab)

  # --- Por regla --------------------------------------------------------------
  hoja <- "Por regla"
  pulso_xlsx_new_sheet(wb, hoja)
  .vmcx_titulo(wb, hoja, "Hallazgos por caso y regla", linea, est)
  fam_de <- vapply(reglas, function(r) as.character(r$familia), character(1))
  orden <- order(match(fam_de, claves_fam), seq_along(reglas))
  reglas <- reglas[orden]
  fam_de <- fam_de[orden]
  ids_regla <- vapply(reglas, function(r) as.character(r$id_regla), character(1))
  nombres_regla <- vapply(reglas, function(r) as.character(r$nombre), character(1))
  grupo <- 4L; cab <- 5L
  openxlsx::writeData(wb, hoja, "Caso", startRow = cab, startCol = 1)
  openxlsx::addStyle(wb, hoja, est$cabecera_txt, rows = cab, cols = 1)
  separadores <- integer(0)
  for (f in unique(fam_de)) {
    cols <- 1L + which(fam_de == f)
    nombre <- nombres_fam[match(f, claves_fam)]
    openxlsx::writeData(wb, hoja, if (is.na(nombre)) "Otro tipo de regla" else nombre, startRow = grupo, startCol = min(cols))
    if (length(cols) > 1L) openxlsx::mergeCells(wb, hoja, cols = min(cols):max(cols), rows = grupo)
    openxlsx::addStyle(wb, hoja, est$grupo, rows = grupo, cols = min(cols):max(cols), gridExpand = TRUE)
    separadores <- c(separadores, min(cols))
  }
  if (length(ids_regla)) {
    openxlsx::writeData(wb, hoja, as.data.frame(t(nombres_regla)), startRow = cab, startCol = 2, colNames = FALSE)
    openxlsx::addStyle(wb, hoja, est$cabecera_regla, rows = cab, cols = 1 + seq_along(ids_regla), gridExpand = TRUE)
  }
  openxlsx::writeData(wb, hoja, "Total", startRow = cab, startCol = length(ids_regla) + 2L)
  openxlsx::addStyle(wb, hoja, est$cabecera_num, rows = cab, cols = length(ids_regla) + 2L)
  openxlsx::setRowHeights(wb, hoja, rows = cab, heights = 72)
  marcas <- matrix(0L, nrow = length(casos), ncol = length(ids_regla))
  for (i in seq_along(casos)) {
    tiene <- unlist(marcadas[[i]], use.names = FALSE)
    marcas[i, ] <- as.integer(ids_regla %in% tiene)
  }
  colnames(marcas) <- make.unique(nombres_regla)
  filas <- .vmcx_cuerpo(wb, hoja, cab + 1L, nombres, marcas, totales, est, est$marca)
  # Una regla vertical fina donde empieza cada familia.
  ultima <- if (length(casos)) max(filas) else cab
  for (sc in separadores[separadores > 2L]) {
    openxlsx::addStyle(wb, hoja, est$separador, rows = grupo:ultima, cols = sc, gridExpand = TRUE, stack = TRUE)
  }
  openxlsx::setColWidths(wb, hoja, cols = 1, widths = .VMCX_ANCHO_CASO)
  if (length(ids_regla)) openxlsx::setColWidths(wb, hoja, cols = 1 + seq_along(ids_regla), widths = .VMCX_ANCHO_REGLA)
  openxlsx::setColWidths(wb, hoja, cols = length(ids_regla) + 2L, widths = 9)
  openxlsx::freezePane(wb, hoja, firstActiveRow = cab + 1L, firstActiveCol = 2L)

  # --- Reglas -----------------------------------------------------------------
  hoja <- "Reglas"
  pulso_xlsx_new_sheet(wb, hoja)
  .vmcx_titulo(wb, hoja, "Reglas que marcan casos", linea, est)
  cab <- 4L
  dic <- data.frame(
    Familia = vapply(fam_de, function(f) { n <- nombres_fam[match(f, claves_fam)]; if (is.na(n)) "Otro tipo de regla" else n }, character(1)),
    Regla = nombres_regla,
    `Casos que marca` = vapply(reglas, function(r) as.integer(r$n_casos), integer(1)),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  if (nrow(dic)) dic <- dic[order(match(fam_de, claves_fam), -dic$`Casos que marca`), , drop = FALSE]
  openxlsx::writeData(wb, hoja, dic, startRow = cab, startCol = 1, colNames = TRUE)
  openxlsx::addStyle(wb, hoja, est$cabecera_txt, rows = cab, cols = 1:2, gridExpand = TRUE)
  openxlsx::addStyle(wb, hoja, est$cabecera_num, rows = cab, cols = 3)
  if (nrow(dic)) {
    filas <- cab + seq_len(nrow(dic))
    openxlsx::addStyle(wb, hoja, est$texto, rows = filas, cols = 1:2, gridExpand = TRUE)
    openxlsx::addStyle(wb, hoja, est$cifra, rows = filas, cols = 3, gridExpand = TRUE)
    openxlsx::addStyle(wb, hoja, est$fila, rows = filas, cols = 1:3, gridExpand = TRUE, stack = TRUE)
  }
  openxlsx::setColWidths(wb, hoja, cols = 1:3, widths = c(30, 70, 16))
  openxlsx::freezePane(wb, hoja, firstActiveRow = cab + 1L)
  openxlsx::pageSetup(wb, hoja, orientation = "portrait", fitToWidth = TRUE, fitToHeight = FALSE, printTitleRows = cab)

  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  pulso_xlsx_ignore_number_warnings(path)
  invisible(path)
}

# El endpoint: arma el libro de la última auditoría y lo registra como
# entregable (Procesamiento, por base).
.validacion_matriz_casos_exportar <- function(sid, base_nombre) {
  m <- validacion_matriz_casos(sid, base_nombre)
  s <- session_get(sid)
  out_name <- .export_filename(sid, "validacion_hallazgos_por_caso", "xlsx", base = m$base_nombre)
  out_path <- file.path(s$dir, "downloads", sprintf("%s_%s", uuid::UUIDgenerate(), out_name))
  dir.create(dirname(out_path), showWarnings = FALSE, recursive = TRUE)
  validacion_matriz_casos_xlsx(m, out_path)
  meta <- .register_output_file(sid, "validacion_hallazgos_por_caso", out_path, original_name = out_name)
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, size = meta$size, filename = meta$original_name,
                            original_name = meta$original_name), meta)
}
