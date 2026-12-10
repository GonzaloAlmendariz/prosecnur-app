# monitoreo_territorial_cartografia.R — cartografía de manzanas por distrito, leída una vez por proceso.
#
# El calentamiento de un proyecto territorial leía el mismo .geojson.gz del distrito en cada reporte (lectura, cambio a
# EPSG:4326 y st_make_valid): ~25 s de los ~90 s del calentamiento de proyectos-de-prueba/01 en la nube (2026-12-09). El
# archivo es fijo, así que el resultado se guarda por ruta, tamaño y fecha de modificación: si el archivo cambia, se
# vuelve a leer. Un distrito sin cartografía (NULL) no se guarda.

.monitoreo_territorial_block_sf_memo <- new.env(parent = emptyenv())
.monitoreo_territorial_block_sf_memo_max <- 64L

.monitoreo_territorial_read_block_sf <- function(ubigeo) {
  if (!requireNamespace("sf", quietly = TRUE)) return(NULL)
  path <- .monitoreo_territorial_packaged_block_path(ubigeo)
  if (!nzchar(path) || !file.exists(path)) return(NULL)
  info <- file.info(path, extra_cols = FALSE)
  clave <- paste(normalizePath(path, mustWork = FALSE), ubigeo, info$size, format(as.numeric(info$mtime), digits = 15), sep = "|")
  hit <- .monitoreo_territorial_block_sf_memo[[clave]]
  if (!is.null(hit)) return(hit)
  sf_obj <- .monitoreo_territorial_leer_block_sf(path, ubigeo)
  if (is.null(sf_obj)) return(NULL)
  if (length(ls(.monitoreo_territorial_block_sf_memo, all.names = TRUE)) >= .monitoreo_territorial_block_sf_memo_max) {
    rm(list = ls(.monitoreo_territorial_block_sf_memo, all.names = TRUE), envir = .monitoreo_territorial_block_sf_memo)
  }
  assign(clave, sf_obj, envir = .monitoreo_territorial_block_sf_memo)
  sf_obj
}

.monitoreo_territorial_leer_block_sf <- function(path, ubigeo) {
  read_path <- if (grepl("[.]gz$", path)) paste0("/vsigzip/", normalizePath(path, mustWork = TRUE)) else path
  sf_obj <- tryCatch(sf::st_read(read_path, quiet = TRUE, stringsAsFactors = FALSE), error = function(e) NULL)
  if (is.null(sf_obj) || !nrow(sf_obj)) return(NULL)
  id_col <- .monitoreo_territorial_feature_id_col(sf_obj)
  if (is.na(id_col) || !nzchar(id_col)) return(NULL)
  sf_obj$.__id_manzana <- trimws(as.character(sf_obj[[id_col]]))
  sf_obj$.__id_norm <- sub("0$", "", sf_obj$.__id_manzana, perl = TRUE)
  sf_obj$.__ubigeo <- trimws(as.character(sf_obj$UBIGEO %||% sf_obj$ubigeo %||% ubigeo))
  sf_obj$.__zona <- trimws(as.character(sf_obj$CODZONA %||% sf_obj$zona %||% ""))
  sf_obj$.__manzana <- trimws(as.character(sf_obj$CODMZNA %||% sf_obj$manzana %||% ""))
  tryCatch(sf::st_make_valid(sf::st_transform(sf_obj, 4326)), error = function(e) sf_obj)
}
