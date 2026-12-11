# Número de encuesta en la base de una sola tabla.
#
# La entrega al cliente lleva el número de encuesta y las variables del estudio.
# La salida relacional (encuesta con tablas repetibles) ya lo publicaba como
# `id_encuesta`, tomado de `_index` (`.arx_key_contract`). La base de una sola
# tabla no tenía equivalente: `_index` se quita como llave técnica
# (`.analitica_base_internal_cols`, 2026-12-10), y la base de InfoACNUR 2026 salía
# sin ningún identificador. Este helper da a la base simple la misma llave, con el
# mismo nombre y rótulo que la relacional.

#' Agrega `id_encuesta` (desde `_index`) al inicio de una base de una sola tabla.
#'
#' `origen` es la base antes de quitar las columnas técnicas (trae `_index`);
#' `data` es la base que se entrega. Si `_index` no está, tiene vacíos o se
#' repite, devuelve `data` sin cambios: un número de encuesta que no identifica
#' una fila no se publica.
#' @keywords internal
.analitica_llave_encuesta_simple <- function(data, origen = data) {
  if (!is.data.frame(data) || !is.data.frame(origen)) return(data)
  if ("id_encuesta" %in% names(data) || !"_index" %in% names(origen)) return(data)
  if (nrow(origen) != nrow(data)) return(data)
  ids <- .arx_values(origen[["_index"]])
  if (!length(ids) || any(!nzchar(ids)) || anyDuplicated(ids)) return(data)
  out <- .arx_add_public_keys(data, list(id_encuesta = ids, id_respuesta = NULL))
  for (a in setdiff(names(attributes(data)), c("names", "row.names", "class"))) attr(out, a) <- attr(data, a)
  out
}
