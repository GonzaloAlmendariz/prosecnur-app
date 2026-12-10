# NSE oficial GeoPeru/INEI de Hojas de ruta, leído una vez por sesión de R.
# El CSV pesa: leerlo en cada vista previa (marco elegible, cuotas) costaba unos
# 2 s por pedido. La llave incluye tamaño y fecha del archivo histórico y de los
# del registro de ciudades, así que un archivo cambiado se vuelve a leer.

.hojas_ruta_nse_inei_cache <- new.env(parent = emptyenv())

.hojas_ruta_nse_inei_leer <- function(path) {
  archivos <- c(path, .hojas_ruta_registro_archivos("nse"))
  info <- file.info(archivos)
  llave <- paste(normalizePath(archivos, mustWork = FALSE), info$size, as.numeric(info$mtime), sep = "|", collapse = ";")
  guardado <- .hojas_ruta_nse_inei_cache[[llave]]
  if (!is.null(guardado)) return(guardado)
  df <- .hojas_ruta_leer_csv_con_registro(path, "nse")
  if ("ubigeo" %in% names(df)) df$ubigeo <- .pulso_ceros_izq(6L, as.character(df$ubigeo))
  if ("id_manzana" %in% names(df)) df$id_manzana <- as.character(df$id_manzana)
  if ("id_manzana_norm" %in% names(df)) df$id_manzana_norm <- as.character(df$id_manzana_norm)
  df <- .hojas_ruta_numeric_cols(df, c(
    "nse_codigo", "nse_distance_m", "nse_records_for_manzana",
    "nse_income_per_capita", "nse_personas", "nse_hogares"
  ))
  # Una sola versión en memoria: la anterior ya no corresponde a ningún archivo.
  rm(list = ls(.hojas_ruta_nse_inei_cache, all.names = TRUE), envir = .hojas_ruta_nse_inei_cache)
  assign(llave, df, envir = .hojas_ruta_nse_inei_cache)
  df
}
