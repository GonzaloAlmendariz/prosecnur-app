# =============================================================================
# graficos_base_tabla_repetida.R — la tabla de un grupo repetido no se nombra en la base, y el enunciado sin marcadores
# =============================================================================
#
# Con varias bases, la base de un gráfico dice de qué público es la cifra con el nombre de su base ("Base: 172
# estudiantes", graficos_base_por_base.R). La tabla de un `begin_repeat` (`rep_servicios`) no es un público: su nombre es
# técnico y salía como "Base: 372 rep servicios" en el Word y como "rep_servicios" en la lámina. Su base se escribe como la
# de una base única ("Base: 372", o con la palabra que pida el formato), salvo que el usuario haya elegido una palabra
# para ella en `presets$base$sufijo_por_base`, que manda.
#
# Qué es una tabla repetida se decide al empezar la exportación (`.bases_repetidas_fijar`, desde `reporte_ppt_plan`) con
# las señales que dejan la carga y la sesión: el `repeat_grain` del instrumento o la llave `_parent_index` en la data.
#
# Aquí también vive `.titulo_sin_marcadores`: el enunciado de una pregunta puede traer un marcador de XLSForm
# ("...Espacio de Protección de ${sede_ppl}?"), que en un título del informe se quita (`.graficos_clean_dynamic_label`).

#' ¿La base es la tabla de un grupo repetido?
#' @keywords internal
.base_es_tabla_repetida <- function(inst, data) {
  if (!is.null(attr(inst, "repeat_grain", exact = TRUE))) return(TRUE)
  if (is.list(inst) && !is.null(inst$repeat_grain)) return(TRUE)
  is.data.frame(data) && "_parent_index" %in% names(data)
}

#' Fija las bases que son tablas de un grupo repetido; devuelve las opciones previas para restaurarlas
#' @keywords internal
.bases_repetidas_fijar <- function(instrument_sources, data_sources) {
  nombres <- names(data_sources) %||% character(0)
  repetidas <- nombres[vapply(nombres, function(nm) .base_es_tabla_repetida(instrument_sources[[nm]], data_sources[[nm]]), logical(1))]
  options(prosecnur.bases_repetidas = repetidas)
}

#' ¿La base se escribe sin su nombre? Sí cuando es una tabla repetida sin palabra elegida por el usuario
#' @keywords internal
.base_fuente_sin_nombre <- function(src) {
  src <- trimws(as.character(src %||% "")[1])
  if (is.na(src) || !nzchar(src) || !(src %in% getOption("prosecnur.bases_repetidas", character(0)))) return(FALSE)
  propio <- getOption("prosecnur.base_sufijos", list())[[src]]
  !(is.character(propio) && length(propio) == 1L && nzchar(propio))
}

#' El público de un gráfico tal como se escribe en la lámina: "" para "default" y para una tabla repetida
#'
#' El mismo nombre que en el pie (`.base_sufijo_de_fuente`): "93 estudiantes de pregrado que respondieron", no la clave
#' "Estudiantes_de_pregrado" (Acreditación, 2026-12-28).
#' @keywords internal
.lam_base_visible <- function(el_plot) {
  base <- sub("\\$.*$", "", as.character((el_plot %||% list())$var %||% "")[1])
  if (.base_fuente_sin_nombre(base)) return("")
  if (nzchar(.base_nombre_visible(base))) .base_sufijo_de_fuente(base) else ""
}

#' Enunciado de una pregunta para un título, sin marcadores `${...}` de XLSForm; NULL se conserva
#' @keywords internal
.titulo_sin_marcadores <- function(x) {
  if (is.null(x) || !length(x)) return(x)
  x <- as.character(x)[1]
  if (is.na(x) || !grepl("${", x, fixed = TRUE)) return(x)
  .graficos_clean_dynamic_label(x)
}
