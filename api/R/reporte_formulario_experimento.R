# Experimento de tratamiento y control en el Impreso (editor de formularios, 2026-12-02; diseño aprobado por Gonzalo).
#
# El editor escribe el grupo sorteado como un `calculate` `<prefijo>_grupo` (etiqueta "Grupo asignado") y los
# nombres de los grupos como la lista `<prefijo>_grupos` en choices. En papel no hay sorteo: el grupo se anota a mano
# en una línea "Grupo asignado: ____" y cada pieza del experimento sale con su condición nombrando el grupo
# ("Solo si le tocó el grupo "Tratamiento A""), para que el encuestador lea la que corresponde.

.FORM_EXPERIMENTO_ROTULO_GRUPO <- "Grupo asignado"

#' Lista de grupos de una variable de tratamiento y control, o "" si la variable no es una.
#' @keywords internal
.form_experimento_grupo_lista <- function(nombre, tipo, choices_by_list) {
  nombre <- as.character(nombre %||% "")
  if (!identical(as.character(tipo), "calculate") || !grepl("_grupo$", nombre)) return("")
  lista <- paste0(nombre, "s")
  if (length(choices_by_list[[lista]] %||% list()) >= 2L) lista else ""
}
