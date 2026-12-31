# =============================================================================
# lamina_ttb_escala.R: el ejemplo de "Cómo leer el Top Two Box" con los colores de la escala del informe
# =============================================================================
#
# El ejemplo tomaba siempre la rampa del estándar. En un informe cuya escala de satisfacción tiene paleta propia (la
# respuesta intermedia en amarillo y la siguiente en naranja), la lámina que enseña a leer los gráficos los mostraba con
# otros colores (revisión de aspecto de dos informes, 2026-12-28). Ahora busca entre las paletas del informe la de una
# escala con las mismas respuestas. Los colores que declara la lámina (`colores`) siguen mandando.

#' Colores de la escala del informe que corresponde al ejemplo, o `NULL` si no hay una sola respuesta posible
#'
#' Sirve la paleta de una escala ordinal con `k` respuestas, sin contar "No sabe" ni la falta de información. Entre varias
#' va primero la que empieza y termina con las mismas respuestas que el ejemplo. Si ninguna coincide, las que haya se usan
#' solo si todas pintan igual.
#' @param k Respuestas del ejemplo. @param extremos Textos de la primera y la última respuesta del ejemplo.
#' @param env Entorno con los objetos `paleta_<lista>` del informe (graficos_paleta_resolver.R).
#' @return Vector de `k` colores en el sentido del ejemplo.
#' @keywords internal
.ttb_colores_informe <- function(k, extremos, env) {
  if (!is.environment(env)) return(NULL)
  claves <- sort(sub("^paleta_", "", ls(env, pattern = "^paleta_")))
  claves <- claves[order(!vapply(claves, .paleta_clave_es_de_usuario, TRUE, env = env))]
  ext <- .paleta_norm_etiqueta(gsub("\\s+", " ", extremos))
  parecidas <- list()
  for (clave in claves) {
    pal <- .paleta_obtener(clave, env); if (is.null(pal)) next
    n <- .paleta_norm_etiqueta(names(pal))
    pal <- pal[!grepl(.DIVERGENTES_ESPECIAL, names(pal), ignore.case = TRUE) & !grepl(.PALETA_ESCALA_ESPECIAL_EXTRA, n)]
    if (length(pal) != k || is.null(.graficos_paleta_likert(names(pal)))) next
    n <- .paleta_norm_etiqueta(names(pal)); cols <- unname(as.character(pal))
    if (identical(n[c(1L, k)], ext)) return(cols)
    if (identical(n[c(k, 1L)], ext)) return(rev(cols))
    parecidas[[length(parecidas) + 1L]] <- toupper(if (.ttb_al_reves(n[c(1L, k)]) != .ttb_al_reves(ext)) rev(cols) else cols)
  }
  if (length(parecidas) && length(unique(parecidas)) == 1L) parecidas[[1L]] else NULL
}

#' ¿El ejemplo va de lo positivo a lo negativo? (su Top Two Box queda a la izquierda)
#' @keywords internal
.ttb_al_reves <- function(extremos) {
  neg <- grepl(.PALETA_ESCALA_NEGATIVO, .paleta_norm_etiqueta(extremos))
  neg[2] && !neg[1]
}

#' Textos de la leyenda del ejemplo: cada respuesta una vez
#'
#' Con las respuestas numeradas, los extremos llevan su nombre junto al número ("1  Muy insatisfecho"). Cuando las
#' respuestas ya van con su nombre, no se agrega el del extremo.
#' @keywords internal
.ttb_leyenda <- function(etiquetas, extremo_izquierda, extremo_derecha, k = length(etiquetas)) {
  et <- trimws(gsub("\\s+", " ", as.character(etiquetas)))
  if (!all(grepl("^[0-9]*$", et))) return(et)
  uno <- function(x) trimws(gsub("\\s+", " ", as.character(x %||% "")[1]))
  ext <- .paleta_norm_etiqueta(c(uno(extremo_izquierda), uno(extremo_derecha)))
  if (k == 4L && (!any(nzchar(ext)) || identical(ext, c("totalmente en desacuerdo", "totalmente de acuerdo")))) {
    return(trimws(paste0(et, "  ", unlist(.std_valor("ppt", "paletas", "likert", "rotulos"))[1:4])))
  }
  trimws(paste0(et, "  ", c(uno(extremo_izquierda), rep("", k - 2L), uno(extremo_derecha))))
}
