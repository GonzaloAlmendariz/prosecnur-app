# reporte_plan_base_cruce.R — el pie «Base:» de un cruce cuenta los casos que entran en sus barras.
#
# CCSS Perfil 2026 (CCSS-16, revisión metodológica): los % de un cruce se calculan sobre los casos válidos en la variable Y en
# el cruce, cada grupo con su n, pero `.base_auto_from_element_impl` (reporte_plan_ppt.R, rama genérica) contaba sólo los
# válidos de la variable. Con NA en el cruce el pie afirmaba un denominador que no entra en ninguna barra (397 donde las
# barras suman 376). Aquí se agrega a los filtros de la base la condición «cruce con valor», la misma máscara del renderer
# (valor no NA y no vacío), y así `.base_auto_from_refs` cuenta lo mismo que dibujan las barras.

#' Filtros de la base de un elemento, con el cruce exigido cuando lo hay
#'
#' @param el Elemento del plan (`el$cruces` o `el$cruce`).
#' @param filtros Filtros del elemento.
#' @param resolver_ref `.resolve_ref` del motor (resuelve la columna y su fuente).
#' @param filtrar `.filter_data` del motor (aplica `filtros` en la fuente).
#' @param ref_var Referencia de la variable, para resolver la fuente del cruce.
#' @return `filtros` en formato de reglas (`variable`, `op`, `value`) con una regla `in` por cruce, o `filtros` intacto.
#' @keywords internal
.base_filtros_con_cruce <- function(el, filtros, resolver_ref, filtrar, ref_var = NULL) {
  cruces <- unlist(c(el$cruces %||% NULL, el$cruce %||% NULL), use.names = FALSE)
  cruces <- as.character(cruces); cruces <- cruces[!is.na(cruces) & nzchar(trimws(cruces))]
  if (!length(cruces)) return(filtros)
  fuente <- tryCatch(resolver_ref(ref_var, arg_name = "var")$source, error = function(e) NULL)
  df <- tryCatch(filtrar(filtros %||% list(), source = fuente), error = function(e) NULL)
  if (is.null(df) || !nrow(df)) return(filtros)
  reglas <- .base_filtros_como_reglas(filtros)
  if (is.null(reglas)) return(filtros)   # formato que no se sabe extender: el pie queda como antes
  for (cr in unique(cruces)) {
    col <- tryCatch(resolver_ref(cr, source = fuente, arg_name = "cruce")$var, error = function(e) NULL)
    if (is.null(col) || !(col %in% names(df))) next
    v <- as.character(df[[col]]); v <- unique(trimws(v[!is.na(v)])); v <- v[nzchar(v)]
    # En las láminas de síntesis solo entran los grupos elegidos (graficos_sintesis_plan.R).
    if (length(el$grupos) && startsWith(as.character(el$.element_type %||% "")[1], "sintesis_")) v <- intersect(v, as.character(unlist(el$grupos)))
    if (!length(v)) next
    reglas[[length(reglas) + 1L]] <- .filter_regla(col, "in", v)
  }
  reglas
}

#' Las opciones que un gráfico de barras saca de sus porcentajes, o `NULL`
#'
#' El pie cuenta a quienes eligieron las que quedan: con una opción oculta decía "Base: 100" y los porcentajes salían de 64.
#' En una pregunta de opción múltiple el pie no cambia (`.plan_base_de_tab`), porque ahí tampoco cambian los porcentajes.
#' Es la misma cascada del render de cada tipo: lo del preset, lo del gráfico y los códigos especiales.
#' @param el Elemento del plan. @param presets Presets del motor.
#' @keywords internal
.base_opciones_ocultas <- function(el, presets) {
  tipo <- as.character(el$.element_type %||% "")[1]
  ov <- el$overrides %||% list()
  switch(tipo,
    barras_multiapiladas = .reporte_plan_excluir_cascada(presets$barras_apiladas$args, ov, el, preset_args_extra = presets$multi_apiladas$args),
    barras_apiladas = , barras_agrupadas = , barras_categoricas = .reporte_plan_excluir_cascada(presets[[tipo]]$args, ov, el),
    NULL)
}

#' El pie de una comparación entre grupos cuyas preguntas tienen distinta base: el rango y no la mayor
#'
#' "Satisfacción con cada servicio" la responde quien usó ese servicio: "Base: 433" era la de una sola fila. Con las bases
#' distintas a la vista de quien compara, el pie dice "Base: 110 a 433", igual que el N de cada grupo.
#' @param texto El pie ya armado, con la base mayor (reporte_plan_base_mayor.R). @param tab_freq La `.tab_freq` del render.
#' @keywords internal
.base_con_rango_de_preguntas <- function(texto, el, tab_freq, inst = NULL) {
  tipo <- as.character(el$.element_type %||% "")[1]
  if (!(tipo %in% c("dumbbell", "sintesis_premisas", "sintesis_calor")) || !length(el$cruce) || !nzchar(trimws(as.character(el$cruce)[1]))) return(texto)
  refs <- unique(as.character(unlist(el$vars))); refs <- refs[!is.na(refs) & nzchar(refs) & !grepl("\\*$", refs)]
  if (length(refs) < 2L) return(texto)
  # La condición de los grupos comparados la pone la misma función que da la base mayor.
  col <- sub("^.*\\$", "", as.character(el$cruce)[1]); g <- as.character(unlist(el$grupos))
  filtros <- c(.base_filtros_como_reglas(el$filtros), if (length(g)) list(.filter_regla(col, "in", g)))
  n <- vapply(refs, function(r) {
    tb <- tryCatch(tab_freq(r, filtros = filtros, source = if (grepl("$", r, fixed = TRUE)) sub("\\$.*$", "", r)), error = function(e) NULL)
    it <- if (is.data.frame(tb) && "Opciones" %in% names(tb)) which(tb$Opciones == "Total")
    if (length(it)) suppressWarnings(as.numeric(.plan_col_o_n(tb)[it[1]])) else NA_real_
  }, 0)
  n <- n[is.finite(n) & n > 0]
  if (length(unique(n)) < 2L) return(texto)
  mayor <- format(max(n), big.mark = ",", scientific = FALSE, trim = TRUE)
  en <- regexpr(paste0("(?<![0-9,.])", mayor, "(?![0-9,.]*[0-9])"), texto, perl = TRUE)
  if (en < 0L) return(texto)
  paste0(substr(texto, 1L, en - 1L), format(min(n), big.mark = ",", scientific = FALSE, trim = TRUE), " a ", substring(texto, en))
}

#' Filtros en formato de lista de reglas, o `NULL` si no se puede convertir sin cambiar su sentido
#' @keywords internal
.base_filtros_como_reglas <- function(filtros) {
  if (is.null(filtros) || !length(filtros)) return(list())
  if (is.data.frame(filtros) && all(c("variable", "op", "value") %in% names(filtros))) {
    return(lapply(seq_len(nrow(filtros)), function(i) as.list(filtros[i, intersect(c("variable", "op", "value", "literal"), names(filtros)), drop = FALSE])))
  }
  if (is.list(filtros) && all(vapply(filtros, function(x) is.list(x) && any(c("variable", "op", "value") %in% names(x)), logical(1)))) {
    return(unname(filtros))
  }
  nm <- names(filtros)
  if (is.list(filtros) && !is.null(nm) && all(nzchar(trimws(nm))) && all(vapply(filtros, is.atomic, logical(1)))) {
    return(lapply(nm, function(k) .filter_regla(k, "in", filtros[[k]])))
  }
  NULL
}
