# Integridad de los recorridos del tablero contra la base (plan del Dashboard,
# etapa E7; ADR 0151, enmienda del documento ampliado).
#
# Qué es error al guardar y qué es aviso:
#
#   Error al guardar (E_TABLERO_INVALIDO o E_TABLERO_CORTE, en
#   dashboard_tablero_escenas.R, `.tablero_norm_escena`): todo lo que se comprueba con
#   el documento solo. Una escena que nombra una página, un bloque, un ítem o un logo que
#   no existen; un bloque que no está en la página del encuadre ni entre los gráficos
#   propios del recorrido; un elemento anclado en un bloque que no está en el encuadre;
#   un filtro sobre una variable no declarada en `cortes`, o dos sin `cruzar_dos`.
#
#   Aviso por escena (dashboard_tablero_escenas_revision.R): lo que solo se sabe con la
#   base, o lo que quedó huérfano por un cambio posterior que el modelo no puede ver.
#     filtro_sin_estado        el filtro usa una categoría que la base no tiene: el
#                              paquete no trae cifras para ese filtro.
#     filtro_fuera_del_tope    el bloque ya suma dos preguntas entre sus filtros fijos y
#                              su segmento: el filtro de la escena no se le aplica.
#     filtro_fijo_prevalece    el bloque tiene un filtro fijo en esa pregunta con otra
#                              categoría: el filtro de la escena no se le aplica.
#     ancla_huerfana           el código de una cifra o el ancla de una anotación no es
#                              opción, agrupación, categoría del segmento, pregunta ni
#                              ítem del bloque.
#     enfasis_huerfano         la opción resaltada no es código de ningún bloque del encuadre.
#     imagen_no_existe         la imagen de un elemento ya no está en el proyecto.
#     comparar_no_aplica       "comparar por" usa una pregunta excluida en la base del
#                              bloque, que no está en esa base, que no es de respuesta única
#                              o el bloque es de otra base que la activa (`motivo`:
#                              excluida, no_esta, no_es_unica, cruce_fuera_de_la_activa).
#                              Y, con la regla de comparar (dashboard_tablero_escenas_comparar.R):
#                              misma (el gráfico ya está partido por la pregunta de comparar),
#                              estricta (la protección estricta no pide grupo por grupo) y
#                              mapa_sin_declarar (el mapa necesita la pregunta como filtro declarado).
#     comparar_fuera_del_tope  filtros fijos, filtro de la escena y segmento suman más de dos en
#                              alguna de las consultas que pide el gráfico comparado.
#     comparar_sin_bloque      "comparar por" en una escena sin ningún bloque comparable.
#     comparar_grupos_no_aplica  un grupo guardado en la entrada (`comparar_grupos`) no es una
#                              categoría de la pregunta de comparar en la base del bloque
#                              (`motivo`: codigo_no_esta).
#     comparar_no_calcula      solo en el armado: una consulta del gráfico comparado falló con un
#                              error del motor (`motivo`: su código; dashboard_tablero_paquete_comparar.R).
#     grafico_sin_variable     un gráfico propio del encuadre usa una pregunta que su base
#                              no tiene.
#     diferencias_no_aplica    la tarjeta de diferencias ya no se calcula en su bloque
#                              (`motivo`: bloque_sin_pregunta, compara_bases, no_esta,
#                              codigo_no_esta, grupo_no_esta, grupo_no_es_unica, excluida,
#                              cruce_fuera_de_la_activa, sin_filtros).
#     diferencias_fuera_del_tope  filtros fijos, filtros de la escena y grupo suman más de dos.
#     diferencias_no_calcula   solo en el armado: la consulta de la tarjeta falló con un error
#                              del motor (`motivo`: su código; dashboard_tablero_paquete_diferencias.R).
#   Los avisos se listan por recorrido y escena (`GET /api/dashboard/tablero/recorridos/revision`
#   y el resumen previo del paquete). Al armar el paquete, cualquier aviso lo
#   detiene con E_TABLERO_RECORRIDO (409) y la misma lista: un recorrido no se
#   publica con una escena rota, y la escena no se descarta en silencio.
#
# Todo se compara por código: la categoría de un filtro, la opción o agrupación
# de una anotación, el id de un ítem. Ningún rótulo interviene.

TABLERO_RECORRIDO_AVISOS <- c("filtro_sin_estado", "filtro_fuera_del_tope", "filtro_fijo_prevalece",
                              "ancla_huerfana", "enfasis_huerfano", "imagen_no_existe", "comparar_no_aplica",
                              "comparar_fuera_del_tope", "comparar_sin_bloque", "grafico_sin_variable",
                              "diferencias_no_aplica", "diferencias_fuera_del_tope", "diferencias_no_calcula",
                              "comparar_grupos_no_aplica", "comparar_no_calcula")

# Códigos que una anotación o un énfasis pueden citar en un bloque: las opciones
# (del instrumento y las observadas) de sus preguntas y de las de sus ítems, sus
# agrupaciones, las categorías del segmento (o de la variable territorial en un
# mapa o unas áreas de resultado), las preguntas mismas (filas de una escala),
# los ids de sus ítems y "promedio" si muestra un promedio.
.tablero_recorridos_codigos_bloque <- function(bloque, por_var, documento, por_var_de = NULL) {
  q <- bloque$consulta
  if (is.null(q)) return(character(0))
  # Un bloque que compara bases: las opciones de la pregunta de cada parte en su base y
  # las bases mismas, que son las claves de sus partes (dashboard_tablero_comparar_bases.R).
  if (length(q$comparar_bases %||% list()) && is.function(por_var_de)) {
    return(unique(c(unlist(lapply(q$comparar_bases, function(cb) {
      # Con una batería por base (panorama de varios públicos), las de todas sus preguntas.
      unlist(lapply(unique(c(cb$variable, as.character(unlist(cb$variables)))), function(v) {
        info <- por_var_de(cb$base_datos)[[v]]
        vapply(info$opciones %||% list(), function(o) as.character(o$codigo), "")
      }))
    })), vapply(q$comparar_bases, `[[`, "", "base_datos"), if (identical(q$medida, "promedio")) "promedio")))
  }
  vars <- unique(c(as.character(unlist(q$variables)), q$salto$subpregunta,
                   as.character(unlist(lapply(q$items %||% list(), `[[`, "variables")))))
  segmento <- q$cruce
  territorio <- documento$territorio
  if (.tablero_geo_es_mapa(bloque) && !is.null(territorio)) segmento <- territorio$variable
  codigos_de <- function(v) {
    info <- por_var[[v]]
    if (is.null(info)) return(character(0))
    c(vapply(info$opciones %||% list(), function(o) as.character(o$codigo), ""),
      vapply(info$categorias %||% list(), function(o) as.character(o$codigo), ""))
  }
  agrup <- unlist(lapply(vars, function(v) vapply(documento$agrupaciones[[v]] %||% list(), `[[`, "", "id")))
  medidas <- c(q$medida, vapply(q$items %||% list(), `[[`, "", "medida"))
  unique(c(unlist(lapply(vars, codigos_de)), as.character(agrup), codigos_de(segmento %||% ""),
           if (length(vars) > 1L) vars, vapply(q$items %||% list(), `[[`, "", "id"),
           if ("promedio" %in% medidas) "promedio"))
}

.tablero_recorridos_aviso <- function(codigo, mensaje, ...) c(list(codigo = codigo, mensaje = mensaje), list(...))

# Avisos de los filtros de un lado del paso sobre el bloque que muestra ese lado.
.tablero_recorridos_avisos_filtro <- function(pares, campo, bloque, pagina, categorias, territorio) {
  avisos <- list()
  for (p in pares) {
    if (!p$codigo %in% (categorias[[p$variable]] %||% character(0))) {
      avisos[[length(avisos) + 1L]] <- .tablero_recorridos_aviso("filtro_sin_estado",
        sprintf("La categoría '%s' de '%s' no está en la base: el paquete no tiene cifras con ese filtro.",
                p$codigo, p$variable),
        campo = campo, variable = p$variable, valor = p$codigo)
    }
  }
  if (is.null(bloque) || !length(pares)) return(avisos)
  cb <- .tablero_visor_corte_del_bloque(bloque, pagina, pares, territorio)   # dashboard_tablero_paquete.R
  for (ig in cb$ignorados) {
    if (identical(ig$causa, "tope")) {
      avisos[[length(avisos) + 1L]] <- .tablero_recorridos_aviso("filtro_fuera_del_tope",
        sprintf("El bloque '%s' ya suma dos preguntas entre sus filtros fijos y su segmento: el filtro de '%s' del paso no se le aplica.",
                bloque$id, ig$variable),
        campo = campo, bloque = bloque$id, variable = ig$variable, valor = ig$codigo)
    }
  }
  fijos <- .tablero_visor_fijos(bloque, pagina, territorio)
  for (p in pares) for (f in fijos) {
    if (identical(f$variable, p$variable) && !identical(f$codigo, p$codigo)) {
      avisos[[length(avisos) + 1L]] <- .tablero_recorridos_aviso("filtro_fijo_prevalece",
        sprintf("El bloque '%s' tiene un filtro fijo en '%s': el filtro del paso en esa pregunta no se le aplica.",
                bloque$id, p$variable),
        campo = campo, bloque = bloque$id, variable = p$variable, valor = p$codigo)
    }
  }
  avisos
}

#' Revisa los recorridos del documento contra la base
#'
#' @param fuente Fuente del tablero con el documento (`.tablero_fuente_con_documento`).
#' @param documento Documento normalizado.
#' @param s Sesión (para comprobar las imágenes); NULL no las mira.
#' @param categorias Categorías de cada filtro declarado (`.tablero_paquete_categorias`);
#'   NULL las calcula.
#' @param ctx Contexto de varias bases (`.tablero_ctx`): cada bloque se revisa con
#'   la fuente y la proyección del documento de su base. NULL: una sola base.
#' @return `list(avisos, total, recorridos = [{recorrido, pasos = [{paso, avisos}]}])`, solo
#'   con las escenas que tienen algún aviso, en el orden del documento. `avisos` cuenta los
#'   avisos de todas las escenas; `total` es la misma cuenta con su nombre de antes, que el
#'   frontend todavía lee (S13 de la segunda prueba: no es el número de recorridos, que el
#'   resumen del paquete dice en `viaja.recorridos`).
#' @keywords internal
.tablero_recorridos_revisar <- function(fuente, documento, s = NULL, categorias = NULL, ctx = NULL) {
  if (!length(documento$recorridos)) return(.tablero_recorridos_sin_avisos())
  varias <- !is.null(ctx) && "bases" %in% names(documento)
  # Los gráficos propios de cada recorrido, como bloques de una página más (dashboard_tablero_escenas.R).
  documento <- .tablero_documento_con_graficos(documento)
  # Sin contexto, un documento con bases se lee proyectado sobre la base de la fuente.
  if (!varias) documento <- .tablero_documento_para_fuente(fuente, documento)
  if (is.null(categorias)) {
    categorias <- if (varias) .tablero_paquete_categorias_bases(ctx) else .tablero_paquete_categorias(fuente, documento)
  }
  memo <- new.env(parent = emptyenv())
  por_var_de <- function(base) {
    if (is.null(memo[[base]])) {
      r <- .tablero_fuente_resumen(.tablero_ctx_fuente(ctx, base), documento$minimo_casos)
      assign(base, stats::setNames(r$variables, vapply(r$variables, `[[`, "", "variable")), envir = memo)
    }
    memo[[base]]
  }
  por_var <- if (varias) list() else {
    resumen <- .tablero_fuente_resumen(fuente, documento$minimo_casos)
    stats::setNames(resumen$variables, vapply(resumen$variables, `[[`, "", "variable"))
  }
  activa <- if (varias) .tablero_ctx_activa(ctx) else NULL
  # Bases donde se calcula un cruce: la activa y, con la configuración por base, las demás que no son hijas de
  # repeats (dashboard_tablero_cruces_otra_base.R).
  con_cruce <- if (varias) .tablero_bases_con_cruce(fuente$sid, activa) else NULL
  bloques <- list()
  for (p in documento$paginas) for (b in p$bloques) {
    entrada <- list(bloque = b, pagina = p, propio = startsWith(p$id, paste0(TABLERO_PAGINA_RESERVADA, "/")))
    if (varias) {
      base <- .tablero_base_de_bloque(documento, p, b, activa)
      entrada$base <- base
      if (!is.na(base)) {
        entrada$por_var <- por_var_de(base)
        entrada$documento <- .tablero_ctx_documento(ctx, base)
      }
    }
    bloques[[b$id]] <- entrada
  }
  total <- 0L
  out <- list()
  for (r in documento$recorridos) {
    pasos <- list()
    for (paso in r$pasos) {
      avisos <- .tablero_escena_avisos(paso, bloques, por_var, documento, categorias, s,   # dashboard_tablero_escenas_revision.R
                                       if (varias) por_var_de else NULL, varias = varias, activa = con_cruce)
      if (length(avisos)) {
        pasos[[length(pasos) + 1L]] <- list(paso = paso$id, avisos = avisos)
        total <- total + length(avisos)
      }
    }
    if (length(pasos)) out[[length(out) + 1L]] <- list(recorrido = r$id, pasos = pasos)
  }
  list(avisos = as.integer(total), total = as.integer(total), recorridos = out)
}

# Revisión sin ningún aviso, con la forma de `.tablero_recorridos_revisar`.
.tablero_recorridos_sin_avisos <- function() list(avisos = 0L, total = 0L, recorridos = list())

#' Falla con E_TABLERO_RECORRIDO si algún paso tiene avisos (antes de armar el paquete)
#' @keywords internal
.tablero_recorridos_exigir <- function(fuente, documento, s = NULL, categorias = NULL, ctx = NULL) {
  rev <- .tablero_recorridos_revisar(fuente, documento, s, categorias, ctx)
  if (rev$total > 0L) {
    primero <- rev$recorridos[[1]]$pasos[[1]]
    stop_api(409, "E_TABLERO_RECORRIDO",
             sprintf("La escena '%s' del recorrido '%s' tiene una referencia que ya no existe: %s Corrígela antes de publicar.",
                     primero$paso, rev$recorridos[[1]]$recorrido, primero$avisos[[1]]$mensaje),
             details = rev)
  }
  invisible(rev)
}

#' Revisión de los recorridos de la sesión para el editor (lectura pura)
#'
#' Sin recorridos no prepara la base.
#' @keywords internal
.tablero_recorridos_revision <- function(sid) {
  s <- session_get(sid)
  documento <- .tablero_leer(s)
  if (!length(documento$recorridos)) return(.tablero_recorridos_sin_avisos())
  ctx <- .tablero_ctx(sid, documento)
  .tablero_recorridos_revisar(.tablero_ctx_fuente(ctx), documento, s, ctx = ctx)
}
