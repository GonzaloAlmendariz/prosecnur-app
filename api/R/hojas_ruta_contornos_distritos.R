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
