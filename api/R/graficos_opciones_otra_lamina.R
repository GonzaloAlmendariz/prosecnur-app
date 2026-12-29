# =============================================================================
# graficos_opciones_otra_lamina.R: opciones de una pregunta que se dibujan en otra lámina
# =============================================================================
#
# El informe ACNUR parte en "k de N" una pregunta con más opciones que el tope por lámina. Las opciones de las demás
# láminas viajaban en `excluir_opciones`, que las saca también del total: en una pregunta de una sola respuesta cada
# lámina dividía entre quienes eligieron una opción de ESA lámina, y las N láminas sumaban 100 % cada una.
#
# Son dos cosas distintas y cada una tiene su clave:
# - `excluir_opciones`: la respuesta sale del gráfico y del total ("No sabe" fuera del cálculo);
# - `opciones_otra_lamina`: la respuesta sale sólo del dibujo; el total es el de la pregunta.

.OPCIONES_OTRA_LAMINA <- "opciones_otra_lamina"

#' El tabulado sin las opciones que van en otra lámina
#'
#' Se llama DESPUÉS de `.plan_base_de_tab()`: la base ya está calculada con todas las opciones de la pregunta.
#' @param resolver Función que completa códigos y rótulos (`.exclusion_for_ctx` del render).
#' @keywords internal
.plan_sin_otra_lamina <- function(tab, overrides = list(), preset_args = list(), resolver = identity) {
  fuera <- .reporte_plan_excluir_opciones(overrides[[.OPCIONES_OTRA_LAMINA]], preset_args[[.OPCIONES_OTRA_LAMINA]])
  if (!length(fuera)) return(tab)
  .reporte_plan_filter_freq_options(tab, resolver(fuera))
}

#' Página "k de N" que declara el subtítulo de un gráfico partido, o `NULL`
#' @keywords internal
.graficos_pagina_de_subtitulo <- function(subtitulo) {
  s <- trimws(.graficos_scalar_chr(subtitulo, ""))
  m <- regmatches(s, regexec("^(?:(.*) \\()?([0-9]+) de ([0-9]+)\\)?$", s, perl = TRUE))[[1]]
  if (length(m) != 4L) return(NULL)
  k <- as.integer(m[[3]]); n <- as.integer(m[[4]])
  if (is.na(k) || is.na(n) || n < 2L || k < 1L || k > n) return(NULL)
  list(resto = m[[2]], k = k, n = n)
}

#' Un plan guardado con las páginas en `excluir_opciones` pasa a `opciones_otra_lamina`
#'
#' Sólo toca los gráficos de barras con la marca "k de N" que escribe el informe ACNUR. Lo que TODAS las páginas de la
#' pregunta excluyen (opciones sin casos, o un "No sabe" que el analista sacó) sigue en `excluir_opciones`; el resto son
#' las opciones de las otras páginas. Idempotente: un gráfico que ya trae la clave nueva no cambia.
#' @keywords internal
.graficos_migrar_paginas_opciones <- function(slides) {
  if (!is.list(slides) || !length(slides)) return(slides)
  hallados <- list()
  for (i in seq_along(slides)) {
    payload <- if (is.list(slides[[i]])) slides[[i]]$payload else NULL
    if (!is.list(payload)) next
    for (slot in names(payload)) {
      g <- payload[[slot]]
      if (!is.list(g) || !.graficos_scalar_chr(g$graficador, "") %in% c("p_barras_agrupadas", "p_barras_categoricas")) next
      args <- g$args
      ov <- if (is.list(args)) args$overrides else NULL
      if (!is.list(ov) || length(ov[[.OPCIONES_OTRA_LAMINA]])) next
      pag <- .graficos_pagina_de_subtitulo(ov$subtitulo)
      excl <- .reporte_plan_excluir_opciones(ov$excluir_opciones)
      if (is.null(pag) || !length(excl)) next
      clave <- paste(.graficos_scalar_chr(args$var, ""), pag$resto, pag$n,
                     paste(unlist(args$filtros), collapse = "\r"), sep = "\n")
      hallados[[length(hallados) + 1L]] <- list(i = i, slot = slot, clave = clave, k = pag$k, excl = excl)
    }
  }
  if (!length(hallados)) return(slides)
  claves <- vapply(hallados, `[[`, character(1), "clave")
  for (cl in unique(claves)) {
    grupo <- hallados[claves == cl]
    paginas <- vapply(grupo, `[[`, integer(1), "k")
    # Si se borró una página, sus opciones también se repiten en las que quedan: no se distinguen de las que sacó el
    # analista y todas vuelven al total, que es el de la pregunta. Dejarlas fuera conservaría el porcentaje equivocado.
    completa <- setequal(paginas, seq_len(.graficos_pagina_de_subtitulo(slides[[grupo[[1]]$i]]$payload[[grupo[[1]]$slot]]$args$overrides$subtitulo)$n))
    comunes <- if (completa && length(grupo) > 1L) Reduce(intersect, lapply(grupo, `[[`, "excl")) else character(0)
    for (h in grupo) {
      otras <- setdiff(h$excl, comunes)
      if (!length(otras)) next
      ov <- slides[[h$i]]$payload[[h$slot]]$args$overrides
      ov$excluir_opciones <- if (length(comunes)) as.list(comunes) else NULL
      ov[[.OPCIONES_OTRA_LAMINA]] <- as.list(otras)
      slides[[h$i]]$payload[[h$slot]]$args$overrides <- ov
    }
  }
  slides
}

#' ¿Es la segunda o una posterior de las páginas de una pregunta?
#' @keywords internal
.graficos_es_pagina_siguiente <- function(graf) {
  pag <- .graficos_pagina_de_subtitulo(((graf$args %||% list())$overrides %||% list())$subtitulo)
  !is.null(pag) && pag$k > 1L
}

#' El gráfico con todas las opciones: sin página ni marca "k de N"
#' @keywords internal
.graficos_sin_paginas <- function(graf) {
  ov <- (graf$args %||% list())$overrides %||% list()
  pag <- .graficos_pagina_de_subtitulo(ov$subtitulo)
  if (is.null(pag)) return(graf)
  ov[[.OPCIONES_OTRA_LAMINA]] <- NULL
  ov$subtitulo <- if (nzchar(pag$resto)) pag$resto else NULL
  graf$args$overrides <- ov
  graf$args[[.OPCIONES_OTRA_LAMINA]] <- NULL   # la tarjeta lo guarda también suelto
  graf
}
