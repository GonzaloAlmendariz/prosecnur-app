# Base del contraste cuando el rótulo del grupo ya nombra a su público.
#
# Un cruce dentro de "Estudiantes" con grupos "Estudiantes de posgrado" y "Estudiantes de pregrado" daba
# "Base: 2 a 140 estudiantes de estudiantes de posgrado y 40 a 1,393 de estudiantes de pregrado". Si todos los grupos
# empiezan con el nombre del público, se quita esa parte y queda "Base: 2 a 140 estudiantes de posgrado y 40 a 1,393
# de pregrado".

#' Quita el nombre del público al inicio de cada grupo, si todos lo llevan
#' @param rot Rótulos de los grupos, ya pasados por `.base_rotulo`.
#' @param pub Rótulo del público, o `NULL`.
#' @keywords internal
.base_grupo_sin_publico <- function(rot, pub) {
  if (is.null(pub) || !length(rot)) return(rot)
  patron <- paste0("^", gsub("([][{}()+*^$.|\\\\?])", "\\\\\\1", tolower(pub)), "\\s+(de\\s+|del\\s+)?")
  if (!all(grepl(patron, tolower(rot)))) return(rot)
  resto <- trimws(sub(patron, "", rot, ignore.case = TRUE))
  if (any(!nzchar(resto))) return(rot)
  resto
}
