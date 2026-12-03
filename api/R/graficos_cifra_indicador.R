# La cifra destacada de un indicador (ADR 0153 §4 y §5; F3.1 de la reforma de indicadores).
#
# Una lámina cita un indicador como "ind:<id>" (en un informe multibase, "base$ind:<id>"). Su cifra no la calcula el
# motor de Gráficos: sale de `indicadores_resumen()`, la misma función que da la cifra de la ficha, de un cruce de
# Analítica y del tablero, con el peso del estudio y sus mínimos de publicación (menos de 5 casos con valor no se
# publica; de 5 a 29 se dice la base, nunca la cifra).
#
# El render corre en un worker sin sesión, así que la definición viaja con la fuente: en el proceso principal,
# `.graficos_adjuntar_indicadores()` (la llama `.graficos_processing_sources`) deja en cada instrumento de las fuentes
# los indicadores de su base, con la condición de base ya resuelta, y la calculada de su valor por caso. Así viaja
# también la regla de significancia (`.graficos_sig_adjuntar_config`). En el render, `.cifra_desde_indicador()` la lee.

#' ¿La referencia cita un indicador? ("ind:<id>" o "base$ind:<id>")
#' @keywords internal
.graficos_es_ref_indicador <- function(ref) {
  is.character(ref) && length(ref) == 1L && !is.na(ref) && grepl("(^|\\$)ind:[A-Za-z0-9_-]+$", ref)
}

#' Deja en cada instrumento de las fuentes de Gráficos los indicadores de su base, listos para el render
#'
#' @param sid sesión.
#' @param src lista con `data_sources` e `inst_sources` (de `.graficos_processing_sources`).
#' @return `src` con `inst_sources[[base]]$indicadores_lamina = list(indicadores, calculadas)` donde la base tiene
#'   indicadores. Si el documento no se puede leer, las fuentes quedan como estaban y la lámina lo dirá al render.
#' @keywords internal
.graficos_adjuntar_indicadores <- function(sid, src) {
  if (!is.list(src$inst_sources) || !length(src$inst_sources)) return(src)
  s <- session_get(sid, required = FALSE)
  if (is.null(s)) return(src)
  doc <- tryCatch(.indicadores_leer(s), error = function(e) e)
  if (inherits(doc, "error")) {
    # La lámina que cite un indicador dirá esta causa, no "Indicador retirado".
    causa <- sprintf("No se pudieron leer los indicadores del estudio: %s", conditionMessage(doc))
    for (b in names(src$inst_sources)) if (is.list(src$inst_sources[[b]])) src$inst_sources[[b]]$indicadores_lamina_error <- causa
    return(src)
  }
  for (b in names(src$inst_sources)) {
    inds <- ((doc$bases %||% list())[[b]] %||% list())$indicadores %||% list()
    if (!length(inds) || !is.list(src$inst_sources[[b]])) next
    calcs <- s$estudio$bases[[b]]$variables_calculadas %||% list()
    listas <- tryCatch(.base_variables_con_lista(src$inst_sources[[b]], s$estudio$bases[[b]]$variables_propias, calcs),
                       error = function(e) {
                         message(sprintf("[graficos_cifra_indicador] base %s: sin las listas del instrumento (%s); los códigos 80 a 99 de una condición de base no se leen como sin respuesta.",
                                         b, conditionMessage(e)))
                         list(con_lista = character(0))
                       })
    resueltos <- lapply(inds, function(ind) {
      tryCatch(.indicadores_base_condicion_resolver(ind, inds, listas$con_lista), error = function(e) {
        message(sprintf("[graficos_cifra_indicador] \"%s\": la condición de base no se resolvió (%s).",
                        .origen_externo_chr(ind$id), conditionMessage(e)))
        ind
      })
    })
    names(resueltos) <- vapply(inds, function(i) .origen_externo_chr(i$id), character(1))
    calculadas <- lapply(names(resueltos), function(id) {
      k <- .indicadores_calculada_de(calcs, id)
      if (is.na(k)) NULL else calcs[[k]]
    })
    names(calculadas) <- names(resueltos)
    src$inst_sources[[b]]$indicadores_lamina <- list(indicadores = resueltos, calculadas = calculadas)
  }
  src
}

#' El valor de la cifra de un indicador con su unidad, como lo escribe la ficha
#' @keywords internal
.cifra_indicador_valor <- function(v, unidad, resumen, decimales) {
  txt <- .pulso_fmt_half_up(v, decimales)
  if (identical(resumen, "neto") && v > 0) txt <- paste0("+", txt)
  if (identical(unidad, "%")) return(paste0(txt, "%"))
  trimws(paste(txt, unidad %||% ""))
}

#' Cifra destacada de un indicador, desde la fuente del render
#'
#' @param data base de la lámina, ya con los filtros de la cifra aplicados.
#' @param inst instrumento de esa base (lleva `indicadores_lamina`).
#' @param ref la referencia de la lámina ("ind:<id>", con o sin base).
#' @param el el elemento `p_cifra` (rótulo, detalle, unidad, decimales, ícono).
#' @return ítem de `pulso_cifras()`, como `.cifra_desde_datos`.
#' @keywords internal
.cifra_desde_indicador <- function(data, inst, ref, el = list()) {
  id <- sub("^.*ind:", "", ref)
  def <- (inst %||% list())[["indicadores_lamina"]]
  if (is.null(def) && !is.null((inst %||% list())[["indicadores_lamina_error"]])) .plan_spec_abort(inst[["indicadores_lamina_error"]])
  ind <- (def$indicadores %||% list())[[id]]
  if (is.null(ind)) .plan_spec_abort(sprintf("Indicador retirado: la base ya no tiene el indicador \"%s\".", id))
  if (identical(.origen_externo_chr(ind$tipo), "clasificacion")) {
    .plan_spec_abort(sprintf("\"%s\" es una clasificación: no tiene una cifra única; va en barras.", ind$nombre %||% id))
  }
  r <- indicadores_resumen(ind, data, caso = (def$calculadas %||% list())[[id]])
  t <- r$total
  rotulo <- el$rotulo %||% .origen_externo_chr(ind$nombre %||% id)
  n <- t$n
  if (!identical(t$estado, "ok") || is.null(t$valor)) {
    detalle <- if (identical(t$estado, "insuf")) sprintf("Base insuficiente: %s casos con valor", format(n, big.mark = ","))
               else "Menos de 5 casos con valor"
    return(list(valor = "-", valor_word = "-", rotulo = rotulo, detalle = el$detalle %||% detalle,
                icono = el$icono %||% "", base = n %||% 0L))
  }
  unidad <- el$unidad %||% r$unidad
  # Los decimales son los de la ficha (decimales del indicador o 1): la misma cifra en la ficha y en la lámina. El "%" va
  # pegado al número como en las demás cifras destacadas; es tipografía de la lámina, no otra cifra.
  decimales <- as.integer(el$decimales %||% ind$decimales %||% r$decimales %||% 1L)
  valor <- .cifra_indicador_valor(t$valor, unidad, r$resumen, decimales)
  list(valor = valor, valor_word = valor, rotulo = rotulo, detalle = el$detalle %||% .cifra_base_respuestas(n),
       icono = el$icono %||% "", base = n)
}

#' Rótulo de base de un elemento que cita un indicador: los casos con valor de su cifra (`indicadores_resumen()`)
#'
#' Lo pide `.plan_base_caption_segura` (reporte_plan_condiciones.R): el cálculo general de la base busca una columna
#' "ind:<id>" que no existe. Devuelve NULL si la fuente del render no está o el indicador ya no existe (la lámina sale
#' sin rótulo de base, como cualquier otra base que no se puede calcular).
#' @keywords internal
.cifra_indicador_base_caption <- function(el, formato = "Base: %s") {
  data_sources <- dynGet("data_sources", ifnotfound = NULL)
  inst_sources <- dynGet("instrument_sources", ifnotfound = NULL)
  if (!length(data_sources)) return(NULL)
  f <- .cifra_fuente(el$var, data_sources, inst_sources)
  d <- .apply_named_filters(f$data, filters = el$filtros %||% list(), arg_name = "filtros", mode = "strict")
  id <- sub("^.*ind:", "", el$var)
  def <- (f$inst %||% list())[["indicadores_lamina"]]
  ind <- (def$indicadores %||% list())[[id]]
  if (is.null(ind)) return(NULL)
  n <- indicadores_resumen(ind, d, caso = (def$calculadas %||% list())[[id]])$total$n
  if (is.null(n)) return(NULL)
  sprintf(formato, format(n, big.mark = ","))
}
