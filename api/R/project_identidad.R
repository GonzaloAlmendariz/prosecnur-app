# Identificador del estudio dentro del proyecto. Sirve para no confundir dos
# archivos que se llaman igual. No es un dato del estudio: no marca cambios sin
# guardar y no se muestra.

# Un .pulso guardado antes de existir el identificador usa el de su ruta, que
# es también el que recibe al guardarse: el recuerdo del equipo no se corta.
.proyecto_id_de_ruta <- function(path) {
  if (is.null(path) || !length(path) || is.na(path[[1]]) || !nzchar(path[[1]])) return("")
  paste0("ruta-", rlang::hash(normalizePath(path[[1]], winslash = "/", mustWork = FALSE)))
}

.proyecto_id_de_sesion <- function(s) {
  id <- s$project_id
  if (is.character(id) && length(id) == 1L && !is.na(id) && nzchar(id)) return(id)
  .proyecto_id_de_ruta(s$project_path)
}

# Guardar en el mismo archivo conserva el identificador. Un archivo nuevo
# ("Guardar como" o el primer guardado) recibe uno propio.
.proyecto_id_para_guardar <- function(s, dest_path) {
  abierto <- s$project_path
  mismo <- is.character(abierto) && length(abierto) == 1L && nzchar(abierto) &&
    .pulso_mismo_archivo(abierto, dest_path)
  if (mismo) .proyecto_id_de_sesion(s) else paste0("estudio-", uuid::UUIDgenerate())
}
