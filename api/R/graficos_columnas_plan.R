# =============================================================================
# graficos_columnas_plan.R: una pregunta de escala en columnas, un panel por público
# =============================================================================
#
# La cifra sale de la misma cuenta que la barra apilada: el render arma esa barra con las mismas preguntas y dibuja su
# especificación en columnas (lamina_columnas_publicos.R). Así un porcentaje, el Top Two Box o SIN INF no cambian al pasar de
# una vista a la otra.

#' Columnas por público: la distribución de una pregunta de escala
#'
#' @param vars Una referencia `base$variable` por público, de uno a cinco.
#' @param corte Códigos que suman el Top Two Box; vacío, los paneles van sin esa cifra.
#' @param neutras_etiquetas "codigo" (el número de la respuesta bajo su columna) o "texto" (la respuesta).
#' @param mostrar_corte,mostrar_extremos,casos_publico `TRUE` o `FALSE`.
#' @param nombres_publicos Nombre de cada público, con la clave de su base como nombre.
#' @param nota_grafico,texto_nota Nota del pie: "auto", "propia" o "ninguna", y su texto.
#' @inheritParams p_sintesis_premisas
#' @export
p_sintesis_columnas <- function(vars, corte = NULL, titulo = NULL, overrides = list(), base = list(), filtros = list(),
                                neutras_etiquetas = NULL, mostrar_corte = NULL, mostrar_extremos = NULL, casos_publico = NULL,
                                nombres_publicos = NULL, nota_grafico = NULL, texto_nota = NULL) {
  fn <- "p_sintesis_columnas()"
  refs <- trimws(as.character(unlist(vars))); refs <- refs[!is.na(refs) & nzchar(refs)]
  if (!length(refs)) .plan_spec_abort(fn, ": declara en `vars` la pregunta de cada público.")
  if (length(refs) > .COLUMNAS_MAX_PUBLICOS) .plan_spec_abort(fn, ": admite hasta cinco públicos; llegaron ", length(refs), ".")
  if (any(grepl("\\$\\*$", refs))) .plan_spec_abort(fn, ": lleva una pregunta por público, no todas las de una base.")
  bases <- .sintesis_bases_de_refs(refs)
  if (length(refs) > 1L && length(bases) < length(refs)) .plan_spec_abort(fn, ": cada público lleva una sola pregunta.")
  if (!is.list(overrides)) .plan_spec_abort("`overrides` debe ser lista.")
  el <- list(.element_type = "sintesis_columnas", var = NULL, vars = refs, corte = .graf_corte_unido(corte), title_slide = titulo, overrides = overrides, base = base,
             filtros = .ppt_norm_filters(filtros), opciones = .cgr_opciones(.CGR_OPCIONES_COLUMNAS, environment(), fn))
  class(el) <- c("ppt_element", "list")
  el
}

#' @keywords internal
.render_sintesis_columnas <- function(el, preset_args = list()) {
  rend <- dynGet(".render_element", ifnotfound = NULL)
  if (!is.function(rend)) stop("Columnas por público: el render no expone el motor de láminas.", call. = FALSE)
  sources <- .sintesis_fuentes("columnas"); refs <- .refs_con_su_base(el$vars, sources)
  ctx <- lapply(refs, .graficos_consolidado_ref_context, sources)
  cod <- .radar_mb_codigos(el$corte); ov <- el$overrides %||% list()
  if (length(cod)) {
    o <- .fsub_niveles(list(data = ctx[[1]]$data, var = ctx[[1]]$resolved_variable, choices = (ctx[[1]]$inst %||% list())$choices), .graficos_consolidado_scale_spec(ctx[[1]])$list_name); lab <- o$label[match(cod, o$code)]
    if (anyNA(lab)) stop(sprintf("Columnas por público: la pregunta no tiene las respuestas %s.", paste(cod[is.na(lab)], collapse = ", ")), call. = FALSE)
    ov$top2box_labels <- lab
  }
  apilada <- if (length(refs) == 1L) p_barras_apiladas(var = refs, filtros = el$filtros, overrides = utils::modifyList(list(mostrar_barra_extra = length(cod) > 0L, barra_extra_preset = "top2box"), ov)) else
    p_barras_multiapiladas(modo = "var_cruce", vars = list(Pregunta = refs), filtros = el$filtros, top2box = length(cod) > 0L, top2box_labels = ov$top2box_labels, overrides = ov)
  e <- attr(rend(apilada), "pulso_espec")
  if (!identical(e$tipo, "escala")) stop("Columnas por público: la pregunta tiene que ser de escala.", call. = FALSE)
  claves <- .sintesis_bases_de_refs(refs)
  .columnas_gg(.espec_columnas(e, .panorama_rotulo_publico(claves, names(sources$data_sources)), claves, el$opciones %||% list()), titulo = el$title_slide %||% NULL)
}
