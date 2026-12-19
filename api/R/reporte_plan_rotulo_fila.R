#' Rótulo de una fila de barras apiladas que llega con el nombre interno de la base.
#'
#' En un informe con una base por actor, la fila de una pregunta suelta se rotula con el actor y llegaba tal cual se
#' llama la base ("Estudiantes_de_posgrado_CENTRUM"). Si el rótulo es ese nombre, se escribe como el capítulo
#' ("Estudiantes de posgrado CENTRUM", `.tablero_rotulo_desde_nombre`); cualquier otro rótulo se deja igual.
#' @keywords internal
.rotulo_fila_sin_nombre_interno <- function(rotulo, source) {
  r <- as.character(rotulo %||% "")[1]
  src <- as.character(source %||% "")[1]
  if (is.na(r) || is.na(src) || !nzchar(src) || !grepl("_", r, fixed = TRUE)) return(rotulo)
  norm <- function(x) tolower(gsub("_+", " ", trimws(x)))
  if (!identical(norm(r), norm(src))) return(rotulo)
  .tablero_rotulo_desde_nombre(src)
}
