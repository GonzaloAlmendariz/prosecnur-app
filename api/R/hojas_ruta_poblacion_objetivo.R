# Población objetivo de cada distrito: la misma en la vista previa del tamaño y en las cuotas (decisión de
# Gonzalo, 09-12-2026).
#
# La vista previa repartía el N entre distritos por la población total del marco (todas las edades) y con el piso
# de cada distrito; las cuotas repartían por la población de los rangos de edad del estudio (o del filtro de edad
# de las dimensiones de cuota) y sin piso. Con N total escrito, en cuatro distritos de Lima con N = 600 la vista
# previa daba 150, 126, 186 y 138 y las cuotas 150, 78, 270 y 102: Muestra mostraba un diseño y se sorteaba otro.
#
# La población coherente con el estudio es la que se entrevista: la de los rangos de edad declarados en
# Población (o la del filtro de edad de las dimensiones de cuota), que es la misma con que las cuotas pesan cada
# distrito. La vista previa la usa para el reparto, los mínimos y los márgenes, y las cuotas reparten luego lo que
# dice la vista previa (`hojas_ruta_reparto_calculado`), con su piso. Con la base 2025 (ADR 0131 §2) la
# población ya es la de adultos urbanos estimados y no se toca.

#' Población objetivo de los distritos de `district_frame`, en su orden.
#'
#' @param cfg Config normalizada.
#' @param frame Marco de manzanas de los distritos confirmados.
#' @param district_frame Agregado por distrito (`ubigeo`, `poblacion`).
#' @return Vector numérico alineado con `district_frame$ubigeo`; la población total del marco si no se puede
#'   calcular la objetivo (sin rangos de edad o sin celdas para algún distrito).
#' @noRd
hojas_ruta_poblacion_objetivo <- function(cfg, frame, district_frame) {
  total <- as.numeric(district_frame$poblacion)
  ubigeos <- as.character(district_frame$ubigeo)
  if (!length(ubigeos) || !nrow(frame) || hojas_ruta_reparto_base_activa(cfg$sample_size)) return(total)
  cfg_obj <- cfg
  if (length(cfg$dimensiones_cuota)) {
    dims <- tryCatch(hojas_ruta_dimensiones_cuota_normalizar(cfg$dimensiones_cuota), error = function(e) NULL)
    if (!is.null(dims)) cfg_obj <- .hrdc_cfg_censal(cfg, dims)
  }
  # Si las celdas fallan (rangos de edad inválidos) la vista previa sigue con la población total: las cuotas
  # darán su propio error con la causa, y aquí no se inventa una población.
  celdas <- tryCatch(.hojas_ruta_population_cells(frame, cfg_obj), error = function(e) NULL)
  if (!is.data.frame(celdas) || !nrow(celdas)) return(total)
  pob <- tapply(as.numeric(celdas$poblacion), as.character(celdas$ubigeo), sum, na.rm = TRUE)
  out <- as.numeric(pob[ubigeos])
  if (anyNA(out) || any(out <= 0 & total > 0)) return(total)
  out
}
