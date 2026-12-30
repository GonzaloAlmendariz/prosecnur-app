# =============================================================================
# graficos_ranking_plan.R — p_ranking en el plan de Gráficos y su render
# =============================================================================
#
# El dispatcher del motor resuelve por nombre (`.render_<tipo>`, reporte_plan_ppt.R, congelado a crecimiento): este
# archivo alcanza para que el tipo exista. La variable y los filtros se resuelven con las funciones del render
# (`.resolve_ref`, `.filter_data`) como el resto de los gráficos; el resumen sale de graficos_ranking_orden.R.

#' Ranking de una pregunta de ordenamiento
#'
#' @param var Pregunta de ordenamiento (tipo `rank` del formulario).
#' @param estilo `distribucion` (barra por lugares y posición promedio), `promedio` (puntos en un eje de lugares),
#'   `primeros` (% que la ubicó en el primer lugar o entre los primeros), `mapa` (opción por lugar, celdas teñidas) o
#'   `pares` (preferencia por pares). `NULL` = `distribucion`.
#' @param centro `mediana` (posición mediana y rango intercuartílico) o `promedio` (posición promedio). `NULL` = `promedio`.
#' @param primeros En el estilo `primeros` (y en la columna con `cifra_derecha = "primeros"`), cuántos lugares suman.
#' @param cifra_derecha Columna derecha de la barra y el mapa: `auto`, `centro` o `primeros` (ver `graficar_ranking`).
#' @param top_n Conserva sólo las primeras N opciones del ranking (recorte visual; el pie lo dice).
#' @param resaltar Opciones que van con el color de énfasis.
#' @param realce Cómo se distinguen las primeras opciones: `ninguno`, `insignias`, `coral`, `llave`, `contorno`,
#'   `banda` o `filete` (ver `graficar_ranking`).
#' @param realce_n Cuántas opciones se realzan (de partida, 3).
#' @param mostrar_sin_ubicar En un ordenamiento parcial, la barra termina con la parte que no ubicó la opción.
#' @param encabezado_primero,encabezado_total,rotulo_otro_lugar,rotulo_sin_ubicar,mostrar_total En el estilo `dos_tonos`, los textos de sus dos columnas y de su leyenda, y si va la
#'   segunda (ver `graficar_ranking`).
#' @export
p_ranking <- function(var,
                      estilo = NULL,
                      centro = NULL,
                      primeros = NULL,
                      cifra_derecha = NULL,
                      top_n = NULL,
                      resaltar = NULL,
                      realce = NULL,
                      realce_n = NULL,
                      mostrar_sin_ubicar = NULL,
                      encabezado_primero = NULL,
                      encabezado_total = NULL,
                      rotulo_otro_lugar = NULL,
                      rotulo_sin_ubicar = NULL,
                      mostrar_total = NULL,
                      titulo = NULL,
                      overrides = list(),
                      base = list(),
                      filtros = list(),
                      excluir_opciones = NULL) {
  if (!is.character(var) || length(var) != 1L || !nzchar(trimws(var))) {
    .plan_spec_abort("p_ranking(): `var` debe ser character(1) no vacío.")
  }
  if (!is.list(overrides)) .plan_spec_abort("`overrides` debe ser lista.")
  ov <- .ppt_slot_override(overrides, "estilo", estilo, "opcion", opciones = .RANKING_ESTILOS)
  ov <- .ppt_slot_override(ov, "centro", centro, "opcion", opciones = .RANKING_CENTROS)
  ov <- .ppt_slot_override(ov, "cifra_derecha", cifra_derecha, "opcion", opciones = c("auto", "centro", "primeros"))
  ov <- .ppt_slot_override(ov, "realce", realce, "opcion", opciones = .RANKING_REALCES)
  ov <- .ppt_slot_override(ov, "encabezado_primero", encabezado_primero, "texto")
  ov <- .ppt_slot_override(ov, "encabezado_total", encabezado_total, "texto")
  ov <- .ppt_slot_override(ov, "rotulo_otro_lugar", rotulo_otro_lugar, "texto")
  ov <- .ppt_slot_override(ov, "rotulo_sin_ubicar", rotulo_sin_ubicar, "texto")
  ov <- .ppt_slot_override(ov, "mostrar_total", mostrar_total, "bool")
  if (!is.null(realce_n)) {
    rn <- suppressWarnings(as.integer(realce_n)[1])
    if (!is.finite(rn) || rn < 1L) .plan_spec_abort("p_ranking(): `realce_n` debe ser un entero de 1 en adelante.")
    ov$realce_n <- rn
  }
  if (!is.null(primeros)) {
    pr <- suppressWarnings(as.integer(primeros)[1])
    if (!is.finite(pr) || pr < 1L) .plan_spec_abort("p_ranking(): `primeros` debe ser un entero de 1 en adelante.")
    ov$primeros <- pr
  }
  if (!is.null(mostrar_sin_ubicar)) ov$mostrar_sin_ubicar <- isTRUE(as.logical(mostrar_sin_ubicar)[1])
  if (!is.null(top_n)) ov$top_n <- suppressWarnings(as.integer(top_n)[1])
  if (!is.null(resaltar)) ov$resaltar <- as.character(resaltar)
  if (!is.null(excluir_opciones)) ov$excluir_opciones <- .reporte_plan_excluir_opciones(excluir_opciones)
  el <- list(.element_type = "ranking", var = var, title_slide = titulo, overrides = ov, base = base,
             filtros = .ppt_norm_filters(filtros))
  class(el) <- c("ppt_element", "list")
  el
}

#' Opciones (nombre y rótulo) de la lista de una pregunta de ordenamiento, en el orden del formulario
#' @keywords internal
.ranking_opciones_de_ctx <- function(ctx) {
  surv <- ctx$survey; ch <- ctx$choices
  tipo <- if (is.data.frame(surv) && all(c("name", "type") %in% names(surv))) surv$type[!is.na(surv$name) & surv$name == ctx$var][1] else NA
  lista <- .ranking_lista_de_tipo(tipo)
  # Una opción múltiple con tabla de lugares (`xlsform_orden_tabla.R`) también es una pregunta de orden.
  if (is.na(lista)) {
    t <- trimws(as.character(tipo %||% "")[1])
    m <- regmatches(t, regexec("^select_multiple\\s+(\\S+)", t))[[1]]
    if (length(m) == 2L) lista <- m[2]
  }
  if (is.na(lista) && is.data.frame(surv) && "list_name" %in% names(surv)) {
    ln <- surv$list_name[!is.na(surv$name) & surv$name == ctx$var]; ln <- ln[!is.na(ln) & nzchar(ln)]
    if (length(ln)) lista <- ln[1]
  }
  if (is.na(lista) || !is.data.frame(ch) || !all(c("list_name", "name") %in% names(ch))) {
    stop(sprintf("La pregunta de ordenamiento %s no tiene su lista de opciones en el formulario.", ctx$var), call. = FALSE)
  }
  sub <- ch[!is.na(ch$list_name) & ch$list_name == lista, , drop = FALSE]
  if (!nrow(sub)) stop(sprintf("La lista %s de la pregunta %s no tiene opciones.", lista, ctx$var), call. = FALSE)
  lab_col <- .reporte_plan_choice_label_col(sub)
  lab <- if (!is.na(lab_col) && lab_col %in% names(sub)) as.character(sub[[lab_col]]) else as.character(sub$name)
  lab[is.na(lab) | !nzchar(trimws(lab))] <- as.character(sub$name)[is.na(lab) | !nzchar(trimws(lab))]
  list(codigos = as.character(sub$name), etiquetas = lab)
}

#' Resumen de la pregunta de ordenamiento de un elemento con las funciones del render
#' @keywords internal
.ranking_resumen_de_el <- function(el, resolver = dynGet(".resolve_ref", ifnotfound = NULL),
                                  filtrar = dynGet(".filter_data", ifnotfound = NULL)) {
  if (!is.function(resolver) || !is.function(filtrar)) stop("ranking: el render no expone `.resolve_ref()` ni `.filter_data()`.", call. = FALSE)
  ctx <- resolver(el$var, source = el$source %||% NULL, arg_name = "var")
  d <- filtrar(el$filtros %||% list(), source = ctx$source)
  op <- .ranking_opciones_de_ctx(ctx)
  pos <- .ranking_posiciones(d, ctx$var, op$codigos, op$etiquetas, .ranking_tipo_en_survey(ctx$survey, ctx$var))
  if (is.null(pos)) stop(sprintf("La base no trae la pregunta %s.", ctx$var), call. = FALSE)
  desconocidas <- attr(pos, "desconocidas")
  if (length(desconocidas)) {
    .pulso_aviso(sprintf("%s: %d %s no %s de la lista y no entraron al ranking (%s).", ctx$var, length(desconocidas),
                         if (length(desconocidas) == 1L) "respuesta" else "respuestas",
                         if (length(desconocidas) == 1L) "es opción" else "son opciones",
                         paste(utils::head(desconocidas, 5L), collapse = ", ")))
  }
  peso <- if (nrow(d)) .peso_vec(d) else NULL
  res <- .ranking_resumen(pos, op$etiquetas, peso)
  .ranking_sin_opciones(res, el$overrides$excluir_opciones)
}

# Base del pie: las mismas personas que entran al gráfico (quienes ordenaron al menos una opción). La base automática
# genérica cuenta dummies con un 1 y no reconoce las columnas `var_cod`, así que con una columna por opción no
# coincidiría con las barras. La llama `.plan_tt_caption()` (reporte_plan_temas_texto.R).
.ranking_caption <- function(el, formato, resolver, filtrar) {
  if (!inherits(el, "ppt_element") || !identical(el$.element_type %||% "", "ranking")) return(NULL)
  res <- tryCatch(.ranking_resumen_de_el(el, resolver, filtrar), error = function(e) NULL)
  if (is.null(res) || !is.finite(res$base_casos) || res$base_casos <= 0) return(NULL)
  sprintf(formato %||% "Base: %s", format(res$base_casos, big.mark = ",", scientific = FALSE))
}

#' @keywords internal
.render_ranking <- function(el, preset_args = list()) {
  res <- .ranking_resumen_de_el(el)
  args <- utils::modifyList(as.list(preset_args %||% list()), as.list(el$overrides %||% list()))
  args$excluir_opciones <- NULL
  args$resumen <- res
  args$titulo <- el$title_slide %||% NULL
  args <- .keep_formals(graficar_ranking, args, contexto = "graficar_ranking")
  do.call(graficar_ranking, args)
}
