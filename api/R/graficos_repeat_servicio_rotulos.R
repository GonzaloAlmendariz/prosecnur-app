# =============================================================================
# graficos_repeat_servicio_rotulos.R — el servicio en los rótulos de un gráfico del repeat por servicio (ADR 0030/0157)
# =============================================================================
#
# El plan abre la tabla de un `begin_repeat` por servicio (graficos_plan_repeat_servicios.R): cada gráfico lee una
# `srv_*` filtrada por `current_code`. Dos rótulos salían mal al dibujar, porque el motor los toma del instrumento y de
# la base, no del servicio:
#   - el enunciado de la pregunta trae el marcador del formulario ("...la atención de ${current_label} durante esa
#     visita?") y salía literal en la fila de la barra y sobre ella;
#   - la fila única de un gráfico de una base con nombre se rotula con el nombre de la base ("Rep_servicios",
#     lamina_compositor.R), que en una tabla repetida es un nombre técnico.
# El plan, que es el único que sabe qué servicio dibuja cada gráfico, los declara en el gráfico:
#   - `overrides$etiquetas_vars`: el enunciado con el nombre del servicio en lugar del marcador (el canal del rótulo de
#     una pregunta en ese gráfico, reporte_plan_etiquetas_cortas.R);
#   - `overrides$rotulo_publico`: el servicio como público de la barra; lo lee `.lam_publico_de_elemento`.

#' Enunciado de una pregunta del repeat para un servicio
#'
#' `${current_label}` se reemplaza por el nombre del servicio; cualquier otro marcador, o el mismo sin servicio, se
#' quita con `.graficos_clean_dynamic_label`. Sin enunciado devuelve "".
#' @keywords internal
.graficos_repeat_servicio_enunciado <- function(label_original, servicio = "") {
  txt <- .graficos_scalar_chr(label_original, "")
  if (!nzchar(txt)) return("")
  servicio <- .graficos_scalar_chr(servicio, "")
  if (nzchar(servicio)) txt <- gsub("${current_label}", servicio, txt, fixed = TRUE)
  .graficos_clean_dynamic_label(txt)
}

#' Declara en el gráfico de un servicio su enunciado y su público
#'
#' @param graf Gráfico del plan (`list(graficador, args)`).
#' @param ref Referencia de la variable tal como va en `args$var` (calificada con la base si la hay).
#' @param enunciado Resultado de `.graficos_repeat_servicio_enunciado`; vacío no declara nada.
#' @param servicio Nombre del servicio; vacío no declara público.
#' @keywords internal
.graficos_repeat_servicio_rotular <- function(graf, ref, enunciado, servicio) {
  if (!is.list(graf) || !is.list(graf$args)) return(graf)
  ov <- graf$args$overrides %||% list()
  enunciado <- .graficos_scalar_chr(enunciado, "")
  servicio <- .graficos_scalar_chr(servicio, "")
  ref <- .graficos_scalar_chr(ref, "")
  if (nzchar(enunciado) && nzchar(ref)) {
    ev <- ov$etiquetas_vars %||% list()
    ev[[ref]] <- enunciado
    ov$etiquetas_vars <- ev
  }
  if (nzchar(servicio)) ov$rotulo_publico <- servicio
  if (length(ov)) graf$args$overrides <- ov
  graf
}

#' Público de la barra de un gráfico: el declarado por el plan o, si no hay, el nombre visible de la base de la variable
#'
#' "default" no se nombra (`.base_nombre_visible`). Lo usa el compositor de la lámina nativa para la fila única y para
#' el público de la base.
#' @keywords internal
.lam_publico_de_elemento <- function(el_plot) {
  propio <- .graficos_scalar_chr(((el_plot %||% list())$overrides %||% list())$rotulo_publico, "")
  if (nzchar(propio)) return(propio)
  .base_nombre_visible(sub("\\$.*$", "", as.character((el_plot %||% list())$var %||% "")[1]))
}
