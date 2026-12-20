# =============================================================================
# lamina_omitir.R — exportar sin bloquear: la lámina que no se dibuja se omite con aviso
# =============================================================================
#
# Decisión de Gonzalo (2026-12-19): "exportar sin bloquear". Antes, una sola lámina que fallaba (opciones largas que no
# cabían en lamina_compositor.R, una brecha con pares de públicos distintos) tumbaba el PPT entero y el analista se
# quedaba sin entregable (prueba de DCI, 2026-12-20). Ahora el bucle de `reporte_ppt_plan()` envuelve cada lámina: si
# falla, se quitan las láminas que alcanzó a agregar, se avisa con su número, su título y la causa, y el mazo sigue.
#
# Sólo rige donde se fija la opción `prosecnur.exportar_sin_bloquear` (el worker del export PPT). La vista previa de una
# lámina y las pruebas siguen viendo el error tal cual: ahí el error es la respuesta útil.

#' ¿Está activo exportar sin bloquear?
#' @keywords internal
.lam_omitir_activo <- function() isTRUE(getOption("prosecnur.exportar_sin_bloquear", FALSE))

#' Quita lo que la lámina fallida alcanzó a agregar y avisa
#' @param doc Documento `officer` tal como quedó al fallar.
#' @param n_antes Número de láminas antes de empezar la lámina fallida.
#' @param i Posición de la lámina en el plan.
#' @param slide La lámina del plan.
#' @param e La condición de error.
#' @return El documento sin las láminas a medio armar.
#' @keywords internal
.lam_omitir_lamina <- function(doc, n_antes, i, slide, e) {
  while (length(doc) > n_antes) doc <- officer::remove_slide(doc, index = length(doc))
  titulo <- tryCatch({
    s <- slide$slots %||% list()
    t <- s$title %||% s$titulo %||% slide$title %||% slide$titulo %||% ""
    trimws(as.character(unlist(t))[1])
  }, error = function(e2) "")
  if (is.na(titulo)) titulo <- ""
  causa <- trimws(gsub("\\s+", " ", conditionMessage(e)))
  .pulso_aviso(sprintf("Lámina %d%s: no se pudo dibujar y se omitió del PPT (%s). Revísala en Láminas.",
                       as.integer(i), if (nzchar(titulo)) sprintf(" (\"%s\")", titulo) else "", causa))
  doc
}
