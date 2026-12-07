# Variables marcadas "Con resumen numérico" que no están en ninguna sección de Frecuencias.
#
# Las secciones guardadas en la configuración listan sus variables con nombre. Un indicador o una variable calculada
# creada después (p. ej. `ind_puntaje_1`, "Gestión de la Unidad") no está en ninguna, y el archivo la dejaba fuera aunque
# el analista la hubiera marcado en "Con resumen numérico": esa marca es un pedido explícito de su tabla. Van al final
# de la última sección, que es donde la calculada vive en el instrumento.

#' Agrega a las secciones las numéricas declaradas que no figuran en ninguna
#' @param secs lista nombrada sección -> variables (o NULL).
#' @param data_names columnas de la base.
#' @keywords internal
.analitica_append_numericas_sin_seccion <- function(secs, rp_inst, numericas = character(0),
                                                    excluidas = character(0), data_names = character(0)) {
  numericas <- .as_chr_vec(numericas)
  if (!length(numericas) || is.null(secs) || !length(secs)) return(secs)
  permitidas <- setdiff(.analitica_allowed_vars(rp_inst, numericas), .as_chr_vec(excluidas))
  candidatas <- numericas[numericas %in% permitidas & numericas %in% data_names]
  presentes <- unique(as.character(unlist(secs, use.names = FALSE)))
  faltan <- setdiff(candidatas, presentes)
  if (!length(faltan)) return(secs)
  ultima <- names(secs)[length(secs)]
  secs[[ultima]] <- unique(c(as.character(secs[[ultima]]), faltan))
  secs
}
