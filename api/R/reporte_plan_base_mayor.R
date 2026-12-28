# reporte_plan_base_mayor.R — qué pregunta da la base automática de un público cuando la lámina trae varias
#
# Gonzalo (2026-10-29, opción A «como Conta»): una lámina que junta preguntas de un mismo público con distinta N (una
# multilista con un Sí/No de 279 estudiantes y una subpregunta de 176) dice en el pie la base MAYOR, y el bloque con
# menos casos lleva su «N = …» (lamina_multilista.R). El pie tomaba la PRIMERA pregunta del público: según el orden de
# los bloques decía 279 o 176. Vive aparte porque reporte_plan_ppt.R está congelado a crecimiento; allí sólo se cambió
# la línea que elige la pregunta.

#' La pregunta con más casos (fila «Total» de su frecuencia) entre las de un público; la primera si no se puede medir
#' @param refs Refs del público, en el orden de la lámina.
#' @param tab_de Función que devuelve la tabla de frecuencias de una ref (la `.tab_freq` del render).
#' @keywords internal
.base_ref_de_mayor_n <- function(refs, tab_de) {
  if (length(refs) < 2L) return(refs[1])
  n <- vapply(refs, function(r) {
    tb <- tryCatch(tab_de(r), error = function(e) NULL)
    if (is.null(tb) || !all(c("Opciones") %in% names(tb))) return(NA_real_)
    it <- which(tb$Opciones == "Total")
    if (!length(it)) return(NA_real_)
    suppressWarnings(as.numeric(.plan_col_o_n(tb)[it[1]]))
  }, 0)
  if (all(is.na(n))) return(refs[1])
  refs[which.max(n)]
}

#' Las preguntas de un gráfico para la base de una lámina de varios gráficos: `var` o, si compara varias, `vars` y las de
#' sus bloques
#'
#' Solo se miraba `var`: un gráfico de públicos (`vars`, una pregunta por base) no aportaba ninguno y el pie nombraba solo a
#' los del primer gráfico (láminas de dos gráficos, 2026-12-28).
#' @keywords internal
.base_vars_de_elemento <- function(el) {
  v <- as.character(el[["var"]] %||% "")[1]   # con `$`, un elemento sin `var` devolvía el primero de sus `vars`
  if (!is.na(v) && nzchar(trimws(v))) return(v)
  v <- as.character(unlist(c(el[["vars"]], lapply(el$bloques, function(b) c(b[["var"]], b[["vars"]]))), use.names = FALSE))
  unique(v[!is.na(v) & nzchar(trimws(v))])
}
