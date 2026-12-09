# La cifra destacada de un indicador (ADR 0153 §4 y §5; F3.1 de la reforma de indicadores).
#
# Una lámina cita un indicador como "ind:<id>" (en un informe multibase, "base$ind:<id>"). Su cifra no la calcula el
# motor de Gráficos: sale de `indicadores_resumen()`, la misma función que da la cifra de la ficha, de un cruce de
# Analítica y del tablero, con el peso del estudio y sus mínimos de publicación (menos de 5 casos con valor no se
# publica; de 5 a 29 se dice la base, nunca la cifra).
#
# El render corre en un worker sin sesión, así que la definición viaja con la fuente: en el proceso principal,
# `.graficos_adjuntar_indicadores()` (la llaman `.graficos_processing_sources` y `.graficos_consolidado_sources`) deja en cada instrumento de las fuentes
# los indicadores de su base, con la condición de base ya resuelta, y la calculada de su valor por caso. Así viaja
# también la regla de significancia (`.graficos_sig_adjuntar_config`). En el render, `.cifra_desde_indicador()` la lee.

#' ¿La referencia cita un indicador? ("ind:<id>" o "base$ind:<id>")
#' @keywords internal
.graficos_es_ref_indicador <- function(ref) {
  is.character(ref) && length(ref) == 1L && !is.na(ref) && grepl("(^|\\$)ind:[A-Za-z0-9_-]+$", ref)
}

#' Migra a indicadores un proyecto que aún no lo hizo, antes de armar las fuentes del informe
#'
#' Un proyecto con Dimensiones de antes del ADR 0153 migra la primera vez que se abre su ficha de indicadores
#' (`indicadores_consultar`). Si el informe se exporta sin pasar por ahí, cada lámina que cite "ind:<id>" salía con
#' "Indicador retirado" aunque el indicador existiera en Dimensiones. Solo corre cuando el informe cita un indicador, y
#' va antes de leer la data: la migración declara las columnas calculadas (`ind_<id>`) que la fuente tiene que traer.
#' @keywords internal
.graficos_migrar_indicadores_pendientes <- function(sid) {
  s <- session_get(sid, required = FALSE)
  if (is.null(s)) return(invisible(FALSE))
  if (!identical(tryCatch(.indicadores_leer(s)$revision, error = function(e) NA_integer_), 0L)) return(invisible(FALSE))
  # Solo si el informe cita un indicador: abrir Gráficos no migra por su cuenta un proyecto que no los usa.
  cita <- any(grepl("(^|\\$)ind:[A-Za-z0-9_-]+", unlist((s$graficos_config %||% list())$plan$slides %||% list(), use.names = FALSE)))
  if (!cita) return(invisible(FALSE))
  r <- tryCatch(indicadores_migrar(sid), error = function(e) e)
  if (inherits(r, "error")) {
    message(sprintf("[graficos_cifra_indicador] la migración de Dimensiones a indicadores no se hizo: %s", conditionMessage(r)))
    return(invisible(FALSE))
  }
  invisible(isTRUE(r$migrado))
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
    # La regla de significancia de Cruces de esa base, la misma que lee la ficha (indicadores_vista_previa.R): las letras
    # de un indicador con cruce salen iguales en la lámina y en la ficha.
    significancia <- (.analitica_cfg_para_base(sid, b, s) %||% list())$cruces$significancia
    src$inst_sources[[b]]$indicadores_lamina <- list(indicadores = resueltos, calculadas = calculadas, significancia = significancia)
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
