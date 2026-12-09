# Contornos de todos los distritos del Peru por departamento (IGN via OCHA),
# empaquetados por `inst/hojas_ruta/build_contornos_distritos_peru.R`. Sirven
# para abrir un distrito que no esta en las ciudades del atlas; los de las
# ciudades siguen en `contornos/` (hojas_ruta_contornos.R).

.hojas_ruta_contornos_distritos_archivo <- function(departamento) {
  departamento <- as.character(departamento %||% "")
  if (!grepl("^[0-9]{2}$", departamento)) return("")
  f <- file.path(.hojas_ruta_inst_path("hojas_ruta", "contornos_distritos"), paste0(departamento, ".json.gz"))
  if (file.exists(f)) f else ""
}

#' JSON de los contornos distritales de un departamento; "" si no existe.
#' @keywords internal
hojas_ruta_contornos_distritos_json <- function(departamento) {
  f <- .hojas_ruta_contornos_distritos_archivo(departamento)
  if (!nzchar(f)) return("")
  con <- gzfile(f, "rt", encoding = "UTF-8")
  on.exit(close(con), add = TRUE)
  paste(readLines(con, warn = FALSE), collapse = "\n")
}

.hojas_ruta_indice_distritos_cache <- new.env(parent = emptyenv())

#' Indice de todos los distritos del pais: ubigeo, distrito, provincia y
#' departamento, leido de los contornos por departamento (una vez por sesion de R).
#' @keywords internal
hojas_ruta_indice_distritos_peru <- function() {
  if (!is.null(.hojas_ruta_indice_distritos_cache$filas)) return(.hojas_ruta_indice_distritos_cache$filas)
  dir <- .hojas_ruta_inst_path("hojas_ruta", "contornos_distritos")
  deps <- sub("[.]json[.]gz$", "", list.files(dir, pattern = "^[0-9]{2}[.]json[.]gz$"))
  filas <- unlist(lapply(deps, function(dep) {
    j <- jsonlite::fromJSON(hojas_ruta_contornos_distritos_json(dep), simplifyVector = FALSE)
    lapply(j$features, function(f) {
      p <- f$properties
      list(ubigeo = p$ubigeo, distrito = p$distrito, provincia = p$provincia, departamento = p$departamento)
    })
  }), recursive = FALSE)
  filas <- .hojas_ruta_indice_con_contorno_comun(filas)
  .hojas_ruta_indice_distritos_cache$filas <- filas
  filas
}

# Distritos que el IGN publica con un solo contorno: el CPV 2017 los trae por separado y la capa de limites los
# junta en un codigo terminado en 99 (limite sin definir entre ellos). Mazamari (120604) y Pangoa (120606), en
# Satipo, van juntos en 120699 "MAZAMARI - PANGOA". Cada uno entra al indice con su ubigeo y el contorno comun.
.HOJAS_RUTA_CONTORNO_COMUN <- list(`120699` = c("120604", "120606"))

.hojas_ruta_indice_con_contorno_comun <- function(filas) {
  ubigeos <- vapply(filas, function(f) as.character(f$ubigeo %||% ""), "")
  extra <- list()
  for (comun in names(.HOJAS_RUTA_CONTORNO_COMUN)) {
    i <- match(comun, ubigeos)
    if (is.na(i)) next
    base <- filas[[i]]
    filas[[i]]$contorno_comun <- as.list(.HOJAS_RUTA_CONTORNO_COMUN[[comun]])
    for (ub in .HOJAS_RUTA_CONTORNO_COMUN[[comun]]) {
      if (ub %in% ubigeos) next
      cp <- hojas_ruta_centros_poblados(ub)
      extra[[length(extra) + 1L]] <- list(
        ubigeo = ub,
        distrito = if (nzchar(cp$distrito)) cp$distrito else ub,
        provincia = base$provincia, departamento = base$departamento,
        contorno = comun, contorno_nombre = base$distrito
      )
    }
  }
  c(filas, extra)
}
