# collection_telefonica_cierre.R — Material de campo › Telefónica › Cierre: el cierre de cada caso para la aplicación
# que armó el marco telefónico generado. Una fila por llave con su status final y la fecha de la última llamada.
#
#   - El archivo lleva solo esas tres columnas. No viajan respuestas de la encuesta ni otro dato del caso, y por eso a
#     Google se le piden solo las columnas que hacen falta: nombres y teléfonos no se leen.
#   - Los status salen como los escribió el equipo. Cada campaña tiene los suyos y quien recibe el archivo los traduce.
#   - Un caso sin status, sin intentos y sin fecha no se llamó: sale con la etiqueta de "No barrido" de la campaña. Con
#     intentos o fecha y sin status falta un dato: sale vacío y se cuenta, no se supone.
#   - Las columnas se buscan por nombre. Una llave repetida detiene la exportación: la llave es lo único que une el
#     cierre con el número. Las filas con datos y sin llave, y las fechas ilegibles, se cuentan en la respuesta.
#   - Los valores se leen en un solo pedido, porque el equipo puede ordenar la hoja mientras tanto y dos lecturas
#     mezclarían filas.

COLLECTION_TELEFONICA_CIERRE_VERSION <- "cierre_telefonico/v1"
.MTC_HOJA <- "Cierre"
.MTC_COLUMNAS <- c("Llave", "Status", "Fecha de la última llamada")

# La fila de encabezados de la pestaña: la que declara la fuente conectada a mano en Monitoreo o la primera.
.mtc_fila_cabecera <- function(s, id, pestana) {
  for (f in Filter(is.list, s$monitoreo_sources %||% list())) {
    b <- tryCatch(.monitoreo_sheet_binding(f), error = function(e) NULL)
    if (!is.null(b) && identical(b$spreadsheet_id, id) && identical(b$sheet_name, pestana)) return(b$header_row)
  }
  1L
}

# El pedido de los valores: por columna, el texto que se ve y el valor de la celda (una fecha es un número de serie).
.mtc_url <- function(id, pestana, letras, fila) {
  rangos <- sprintf("%s!%s%d:%s", .monitoreo_sheets_quote_sheet(pestana), letras, fila, letras)
  paste0(.monitoreo_sheets_api_base(id), "?includeGridData=true&",
         paste0("ranges=", vapply(rangos, utils::URLencode, "", reserved = TRUE), collapse = "&"),
         "&fields=", utils::URLencode("sheets(data(rowData(values(formattedValue,effectiveValue(numberValue)))))", reserved = TRUE))
}

# Una columna de la respuesta: `texto` y `numero` por fila, desde la de encabezados.
.mtc_columna <- function(datos) {
  celdas <- lapply(datos$rowData %||% list(), function(f) if (length(f$values)) f$values[[1]] else list())
  list(texto = trimws(vapply(celdas, function(c) as.character(c$formattedValue %||% ""), "")),
       numero = vapply(celdas, function(c) as.numeric(c$effectiveValue$numberValue %||% NA_real_), 0))
}

# La fecha en AAAA-MM-DD, o NA si no se lee. Un número es la fecha de la celda; un texto va en ISO o día/mes/año.
.mtc_fechas <- function(texto, numero) {
  out <- rep(as.Date(NA), length(texto))
  serie <- !is.na(numero) & numero >= 36526 & numero < 73051 # del año 2000 al 2099
  out[serie] <- as.Date(floor(numero[serie]), origin = "1899-12-30")
  es_texto <- is.na(numero)
  iso <- es_texto & grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}([ T].*)?$", texto)
  out[iso] <- as.Date(substr(texto[iso], 1L, 10L), format = "%Y-%m-%d")
  dia <- es_texto & grepl("^[0-9]{1,2}[/-][0-9]{1,2}[/-][0-9]{4}( .*)?$", texto)
  out[dia] <- as.Date(gsub("-", "/", sub(" .*$", "", texto[dia]), fixed = TRUE), format = "%d/%m/%Y")
  format(out, "%Y-%m-%d")
}

# La etiqueta de "No barrido" en el catálogo de la campaña; si no lo trae, la estándar.
.mtc_no_barrido <- function(cfg) {
  de <- function(catalogo) Find(function(x) identical(.mtf_txt(x$codigo), "no_barrido"), catalogo)
  .mtf_txt((de(cfg$status %||% list()) %||% de(.MBP_STATUS))$status)
}

# Las columnas del barrido que usa el cierre, leídas del Sheets de la campaña.
.mtc_leer <- function(s, campaign_id, cfg) {
  id <- .mtf_txt((s$material_telefonica_sheets %||% list())$spreadsheet_id)
  pestana <- .mtf_txt(((s$material_telefonica_sheets %||% list())$pestanas %||% list())[[campaign_id]])
  if (!nzchar(id) || !nzchar(pestana)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_CIERRE_SIN_BARRIDO",
             "La campaña no tiene su libro de barrido en Google Sheets: el cierre se lee de ahí.")
  }
  fila <- .mtc_fila_cabecera(s, id, pestana)
  cab <- .mss_google(.monitoreo_google_api(paste0(
    .monitoreo_sheets_api_base(id), "/values/",
    utils::URLencode(sprintf("%s!%d:%d", .monitoreo_sheets_quote_sheet(pestana), fila, fila), reserved = TRUE))))
  cabecera <- if (length(cab$values)) trimws(vapply(cab$values[[1]], .mtf_txt, "")) else character(0)
  pedidas <- c(llave = cfg$llave, status = "Status", fecha = "Fecha", intentos = "Intentos")
  halladas <- vapply(pedidas, function(x) .mbb_columna_marco(cabecera, x), "")
  faltan <- pedidas[c("llave", "status", "fecha")][is.na(halladas[c("llave", "status", "fecha")])]
  if (length(faltan)) {
    stop_api(422, "E_COLLECTION_TELEFONICA_CIERRE_COLUMNA",
             sprintf("Falta la columna \"%s\" en la pestaña \"%s\" del libro de barrido.", faltan[[1]], pestana),
             details = list(faltantes = as.list(unname(faltan)), pestana = pestana))
  }
  halladas <- halladas[!is.na(halladas)]
  repetidas <- halladas[vapply(halladas, function(x) sum(cabecera == x) > 1L, TRUE)]
  if (length(repetidas)) {
    stop_api(422, "E_COLLECTION_TELEFONICA_CIERRE_COLUMNA",
             sprintf("La columna \"%s\" está repetida en la pestaña \"%s\" del libro de barrido.", repetidas[[1]], pestana),
             details = list(repetidas = as.list(unname(repetidas)), pestana = pestana))
  }
  letras <- openxlsx::int2col(match(halladas, cabecera))
  r <- .mss_google(.monitoreo_google_api(.mtc_url(id, pestana, letras, fila)))
  datos <- if (length(r$sheets)) r$sheets[[1]]$data else list()
  col <- stats::setNames(lapply(datos, .mtc_columna), names(halladas)[seq_along(datos)])
  # Los encabezados vuelven con los valores: si alguien movió una columna entre los dos pedidos, no se sigue.
  leidos <- vapply(col, function(k) if (length(k$texto)) k$texto[[1]] else "", "")
  if (!identical(unname(leidos), unname(halladas))) {
    stop_api(409, "E_COLLECTION_TELEFONICA_CIERRE_CAMBIO",
             "Las columnas del libro de barrido cambiaron durante la lectura. Vuelve a exportar el cierre.")
  }
  n <- max(vapply(col, function(k) length(k$texto), 1L)) - 1L
  completar <- function(v, relleno) c(v[-1L], rep(relleno, n - length(v) + 1L))
  col <- lapply(col, function(k) list(texto = completar(k$texto, ""), numero = completar(k$numero, NA_real_)))
  if (is.null(col$intentos)) col$intentos <- list(texto = rep("", n), numero = rep(NA_real_, n))
  col
}

# Las filas del cierre y lo que hay que avisar.
.mtc_armar <- function(col, no_barrido) {
  llave <- col$llave$texto
  status <- col$status$texto
  con_fecha <- nzchar(col$fecha$texto)
  con_intentos <- nzchar(col$intentos$texto) & !(col$intentos$numero %in% 0) & col$intentos$texto != "0"
  sin_llave <- sum(!nzchar(llave) & (nzchar(status) | con_fecha | con_intentos))
  va <- nzchar(llave)
  repetidas <- unique(llave[va][duplicated(llave[va])])
  if (length(repetidas)) {
    stop_api(422, "E_COLLECTION_TELEFONICA_CIERRE_LLAVE_REPETIDA",
             if (length(repetidas) == 1L) sprintf("El código \"%s\" está en más de una fila del libro de barrido.", repetidas)
             else sprintf("%d códigos están en más de una fila del libro de barrido. El primero es \"%s\".", length(repetidas), repetidas[[1]]),
             details = list(n = length(repetidas), llaves = as.list(utils::head(repetidas, 20L))))
  }
  if (!any(va)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_CIERRE_SIN_CASOS", "El libro de barrido no tiene casos con llave.")
  }
  sin_llamar <- va & !nzchar(status) & !con_fecha & !con_intentos
  status[sin_llamar] <- no_barrido
  fecha <- .mtc_fechas(col$fecha$texto, col$fecha$numero)
  ilegible <- va & con_fecha & is.na(fecha)
  fecha[is.na(fecha)] <- ""
  list(
    tabla = data.frame(llave[va], status[va], fecha[va], stringsAsFactors = FALSE) |> stats::setNames(.MTC_COLUMNAS),
    conteo = list(casos = sum(va), sin_llamar = sum(sin_llamar), sin_status = sum(va & !nzchar(status)),
                  sin_llave = sin_llave, fechas_ilegibles = sum(ilegible)))
}

.mtc_libro <- function(tabla) {
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, .MTC_HOJA)
  openxlsx::writeData(wb, .MTC_HOJA, tabla, headerStyle = openxlsx::createStyle(textDecoration = "bold"))
  openxlsx::addStyle(wb, .MTC_HOJA, openxlsx::createStyle(numFmt = "@"), rows = seq_len(nrow(tabla)) + 1L,
                     cols = seq_along(tabla), gridExpand = TRUE)
  openxlsx::setColWidths(wb, .MTC_HOJA, cols = seq_along(tabla), widths = c(20, 28, 28))
  openxlsx::freezePane(wb, .MTC_HOJA, firstRow = TRUE)
  path <- tempfile(fileext = ".xlsx")
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  path
}

#' El cierre de la campaña telefónica: llave, status final y fecha de la última llamada de cada caso, leídos del libro
#' de barrido. No cambia el estado del proyecto ni escribe en Google; registra el archivo como entregable.
#' @keywords internal
collection_telefonica_cierre <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mtel_config(s, hit$entry$id)
  cierre <- .mtc_armar(.mtc_leer(s, hit$entry$id, cfg), .mtc_no_barrido(cfg))
  meta <- entregable_registrar(sid, .mtc_libro(cierre$tabla), "cierre_telefonico")
  entregable_respuesta(c(list(ok = TRUE, campaign_id = hit$entry$id, file_id = meta$file_id, filename = meta$original_name,
                              size = meta$size, version = COLLECTION_TELEFONICA_CIERRE_VERSION), cierre$conteo), meta)
}
