# =============================================================================
# lamina_seccion_formato.R — el separador de sección como propiedad del formato (fase 2c)
# =============================================================================
#
# Dos claves opcionales de `presets$base` (checklist-graficos-acnur-lamina-a-lamina-2026-12-02.md, ítem 18):
#
#   seccion_estilo  "ilustracion"  capítulo sobre la ilustración del layout, subcapítulo sobrio (lo de hoy)
#                   "barra"        capítulo con el número grande y un filete vertical, subcapítulo con barra lateral
#                   "banda"        capítulo y subcapítulo en una banda clara a lo ancho, sin ilustración
#   seccion_color   color del número, el rótulo, los filetes y la barra, en hexadecimal; sin él, el coral del estándar
#
# El estilo es el de todo el informe: una sección que ya trae su variante en el plan (`meta$variante`) la conserva.
# Sin clave el mazo sale como hoy. Aplica a la lámina nativa (plantilla Pulso). Con la plantilla de cliente la banda
# y su color son del layout de la plantilla y el color del título ya lo declara el perfil (`color_titulo_seccion`).

.LAM_SECCION_ESTILOS <- list(
  ilustracion = c(capitulo = "rotulo", subcapitulo = "sobria"),
  barra = c(capitulo = "numero", subcapitulo = "barra"),
  banda = c(capitulo = "banda", subcapitulo = "banda")
)

#' Estilo y color del separador que pide el formato
#' @return `list(estilo, color)`; `estilo` es NULL sin clave o con un valor desconocido, `color` el hex con "#" o NULL.
#' @keywords internal
.graficos_formato_seccion <- function(presets = list()) {
  estilo <- tolower(.graficos_formato_base_clave(presets, "seccion_estilo"))
  estilo <- chartr("áéíóú", "aeiou", estilo)
  color <- toupper(sub("^#", "", .graficos_formato_base_clave(presets, "seccion_color")))
  list(estilo = if (estilo %in% names(.LAM_SECCION_ESTILOS)) estilo else NULL,
       color = if (grepl("^[0-9A-F]{6}$", color)) paste0("#", color) else NULL)
}

#' Aplica el formato a los separadores numerados del plan
#'
#' @param secciones Resultado de `.lam_secciones_numeradas(plan)`.
#' @param plan El plan, para saber qué sección ya trae su variante.
#' @param presets Presets del informe.
#' @keywords internal
.lam_seccion_formato <- function(secciones, plan, presets) {
  fs <- .graficos_formato_seccion(presets)
  if (is.null(fs$estilo) && is.null(fs$color)) return(secciones)
  for (i in seq_along(secciones)) {
    info <- secciones[[i]]
    if (is.null(info)) next
    lam <- plan[[i]]
    propia <- !is.null((lam$meta %||% list())$variante)
    if (!is.null(fs$estilo) && !propia) info$variante <- .LAM_SECCION_ESTILOS[[fs$estilo]][[info$nivel]]
    if (!is.null(fs$color)) info$acento <- fs$color
    secciones[[i]] <- info
  }
  secciones
}
