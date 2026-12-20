# Lo que responden las rutas del tablero con varias bases (contrato E3, sección 15).
# El router (router_dashboard_tablero.R) solo valida la entrada, llama aquí y
# serializa. Todo es aditivo: arriba queda lo de siempre, calculado con la base
# predeterminada, para que los consumidores de hoy sigan leyendo igual.

#' Respuesta de GET /api/dashboard/tablero
#'
#' El documento y, al lado, lo que el editor necesita saber de sus bases:
#' `base_predeterminada` (la del documento o, sin fijar, la activa),
#' `base_sin_fijar` (el estudio tiene más de una base y el documento no fija la
#' suya: la pantalla ofrece "Fijar la base"; publicar falla, decisión D8) y
#' `bases_faltantes` (bases que el documento nombra y el estudio ya no tiene).
#' Lectura pura.
#' @keywords internal
.tablero_documento_respuesta <- function(s) {
  documento <- .tablero_leer(s)
  info <- .tablero_bases_info(NULL, s)
  list(ok = TRUE, documento = documento,
       base_predeterminada = documento$bases$predeterminada %||% (if (is.na(info$activa)) NULL else info$activa),
       base_sin_fijar = .tablero_base_sin_fijar(documento, info),
       bases_faltantes = as.list(.tablero_bases_faltantes(documento, info)))
}

#' Lo que dice de una base GET /fuente en `por_base`
#'
#' Una base que no se puede preparar no rompe la respuesta: va con
#' `preparada: false`, su `motivo` y el aviso `base_no_preparada`.
#' @keywords internal
.tablero_fuente_de_base_resumen <- function(ctx, base, minimo, filtro = NULL) {
  info <- ctx$info
  rot <- .tablero_rotulo_base(ctx$s, ctx$documento, base)
  base_info <- list(rotulo = rot$rotulo, rotulo_origen = rot$origen,
                    madre = unname(info$madre[base] %||% NA_character_),
                    grano = .tablero_grano_base(info, base))
  f <- tryCatch(.tablero_ctx_fuente(ctx, base), api_error = function(e) e)
  if (inherits(f, "api_error")) {
    if (!identical(f$code, "E_TABLERO_BASE")) stop(f)
    return(c(base_info, list(preparada = FALSE, configurada = NA, motivo = f$details$motivo %||% NA_character_,
                             mensaje = f$message, casos = NULL, ponderado = NA, variables = list(),
                             avisos = list(list(codigo = "base_no_preparada", mensaje = f$message,
                                                base_datos = base, rotulo_base = rot$rotulo)))))
  }
  # Un filtro cuya variable la base no trae no se aplica a sus categorías: la base va sin `filtro`.
  aplica <- all(vapply(filtro %||% list(), function(p) p$variable %in% names(f$data), logical(1)))
  r <- .tablero_fuente_resumen(f, minimo, filtro = if (aplica) filtro else NULL)
  c(base_info, if (!is.null(r$filtro)) list(filtro = r$filtro), list(preparada = TRUE, configurada = isTRUE(f$configurada), motivo = NA_character_,
                    casos = r$casos, ponderado = r$ponderado, variables = r$variables, avisos = r$avisos))
}

#' Respuesta de GET /api/dashboard/tablero/fuente
#'
#' Arriba, como siempre, la base predeterminada (`base`, `bases`, `casos`,
#' `ponderado`, `variables`, `avisos`). Además:
#'   base_predeterminada, base_sin_fijar
#'   bases_estudio  [{base_datos, rotulo, rotulo_origen, madre, grano}]: todas las
#'                  bases del estudio, sin prepararlas
#'   por_base       {base_datos: {rotulo, rotulo_origen, madre, grano, preparada,
#'                  configurada, motivo, casos, ponderado, variables, avisos}}: las
#'                  pedidas en `bases` o, sin pedir, las que usa el documento más
#'                  la predeterminada
#' @param bases Bases pedidas (`?bases=a,b`) o NULL.
#' @param filtro Filtro opcional, hasta dos pares `{variable, codigo}`: con él, los `n` de
#'   `variables[].categorias` cuentan solo los casos del filtro y la respuesta trae `filtro`
#'   (dashboard_tablero_categorias.R). Sin él, la respuesta de siempre.
#' @keywords internal
.tablero_fuente_respuesta <- function(sid, bases = NULL, filtro = NULL) {
  ctx <- .tablero_ctx(sid)
  documento <- ctx$documento
  predeterminada <- .tablero_ctx_predeterminada(ctx)
  arriba <- .tablero_fuente_resumen(.tablero_ctx_fuente(ctx, predeterminada), documento$minimo_casos, filtro = filtro)
  todas <- if (length(ctx$info$nombres)) ctx$info$nombres else as.character(unlist(arriba$bases))
  pedidas <- bases %||% unique(c(predeterminada, .tablero_bases_usadas(documento, .tablero_ctx_activa(ctx))))
  desconocidas <- setdiff(pedidas, todas)
  if (length(bases) && length(desconocidas)) {
    .tablero_base_error(400, sprintf("La base '%s' no está en el estudio.", desconocidas[[1]]),
                        base_datos = desconocidas[[1]], motivo = "no_existe", bases = as.list(todas))
  }
  por_base <- list()
  for (b in pedidas) {
    if (!b %in% todas) {
      # Una base que el documento nombra y el estudio ya no tiene (se quitó).
      rot <- .tablero_rotulo_base(ctx$s, documento, b)
      por_base[[b]] <- list(rotulo = rot$rotulo, rotulo_origen = rot$origen, madre = NA_character_, grano = NA_character_,
                            preparada = FALSE, configurada = NA, motivo = "no_existe",
                            mensaje = sprintf("La base '%s' ya no está en el estudio.", b), casos = NULL,
                            ponderado = NA, variables = list(), avisos = list())
      next
    }
    por_base[[b]] <- .tablero_fuente_de_base_resumen(ctx, b, documento$minimo_casos, filtro)
  }
  estudio <- lapply(todas, function(b) {
    rot <- .tablero_rotulo_base(ctx$s, documento, b)
    list(base_datos = b, rotulo = rot$rotulo, rotulo_origen = rot$origen,
         madre = unname(ctx$info$madre[b] %||% NA_character_), grano = .tablero_grano_base(ctx$info, b))
  })
  avisos <- arriba$avisos
  for (b in names(por_base)) {
    if (!isTRUE(por_base[[b]]$preparada)) {
      avisos[[length(avisos) + 1L]] <- list(codigo = "base_no_preparada", mensaje = por_base[[b]]$mensaje,
                                            base_datos = b, rotulo_base = por_base[[b]]$rotulo)
    }
  }
  arriba$avisos <- avisos
  c(arriba, list(base_predeterminada = predeterminada,
                 base_sin_fijar = .tablero_base_sin_fijar(documento, ctx$info),
                 bases_estudio = estudio, por_base = por_base))
}

#' Consultas sueltas del editor (POST /resolver, `consultas`), cada una con su base
#'
#' La base es `consulta.base_datos` o la predeterminada; una consulta con
#' `comparar_bases` usa las suyas. Del corte quedan los filtros que se aplican
#' a esa base (`filtro_no_aplica` avisa los demás).
#' @keywords internal
.tablero_resolver_consultas <- function(sid, consultas, corte = NULL) {
  ctx <- .tablero_ctx(sid)
  documento <- ctx$documento
  activa <- .tablero_ctx_activa(ctx)
  out <- list()
  for (id in names(consultas)) {
    q <- .tablero_norm_consulta(consultas[[id]], id)
    if (is.null(q)) .tablero_consulta_error("La consulta está vacía.")
    if (length(q$comparar_bases)) {
      out[[id]] <- .tablero_resolver_comparar_bases(ctx, q, .tablero_corte_forma(corte), documento$minimo_casos,
                                                    bloque = id)
      next
    }
    base <- q$base_datos %||% .tablero_ctx_predeterminada(ctx)
    .tablero_exigir_base(ctx, base, bloque = id)
    fuente <- .tablero_ctx_fuente(ctx, base)
    proy <- .tablero_ctx_documento(ctx, base)
    reparto <- .tablero_corte_de_base(.tablero_corte_forma(corte), documento, base, ctx$info, fuente, ctx$s, activa)
    r <- .tablero_resolver_consulta(fuente, q, reparto$aplica, documento$minimo_casos,
                                    filtros = proy$cortes, agrupaciones = proy$agrupaciones)
    r$avisos <- c(r$avisos, reparto$avisos)
    out[[id]] <- r
  }
  out
}

#' Ficha técnica sin guardar (POST /resolver `{ficha: true}`) de una base
#'
#' Sin `base`, es la ficha del estudio (cierre y metodología de un recorrido): si el tablero usa más de una base,
#' lleva además una ficha por base (`bases`), como la del paquete publicado (`.tablero_paquete_ficha_estudio`). Sin
#' eso, un estudio multiactor cerraba su recorrido con los casos de la base predeterminada sola (836 de Docentes en
#' un estudio de nueve públicos).
#' @keywords internal
.tablero_ficha_de_base <- function(sid, base = NULL) {
  ctx <- .tablero_ctx(sid)
  del_estudio <- is.null(base)
  base <- base %||% .tablero_ctx_predeterminada(ctx)
  .tablero_exigir_base(ctx, base)
  minimo <- ctx$documento$minimo_casos
  ficha <- .tablero_ficha_datos(.tablero_ctx_fuente(ctx, base), minimo)
  if (del_estudio && length(.tablero_bases_usadas(ctx$documento, .tablero_ctx_activa(ctx))) > 1L) {
    ficha$bases <- .tablero_ficha_bases(ctx, minimo)   # dashboard_tablero_ficha.R
  }
  ficha
}

#' GET /geo de una base: su territorio y su fuente (decisión D5)
#' @keywords internal
.tablero_geo_de_base <- function(sid, base = NULL, nivel = NULL) {
  ctx <- .tablero_ctx(sid)
  base <- base %||% .tablero_ctx_predeterminada(ctx)
  .tablero_exigir_base(ctx, base)
  proy <- .tablero_ctx_documento(ctx, base)
  c(list(base_datos = base), .tablero_geo_mapa(.tablero_ctx_fuente(ctx, base), proy$territorio, nivel))
}

#' GET /equivalencias: lo que la matriz propone comparar con una pregunta de una base
#' @keywords internal
.tablero_equivalencias_respuesta <- function(sid, base = NULL, variable = NULL) {
  ctx <- .tablero_ctx(sid)
  base <- base %||% .tablero_ctx_predeterminada(ctx)
  if (!.tablero_es_texto1(variable) || !nzchar(trimws(variable))) {
    stop_api(400, "E_BAD_REQUEST", "Falta la pregunta: pide '?variable=' con su nombre.",
             details = list(campo = "variable"))
  }
  .tablero_equivalencias_sugeridas(ctx, base, trimws(variable))   # dashboard_tablero_comparar_bases.R
}
