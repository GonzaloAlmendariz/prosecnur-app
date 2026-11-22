# Integridad de los recorridos del tablero contra la base (plan del Dashboard,
# etapa E7; ADR 0151, enmienda del documento ampliado).
#
# Qué es error al guardar y qué es aviso:
#
#   Error al guardar (E_TABLERO_INVALIDO o E_TABLERO_CORTE, en
#   dashboard_tablero_modelo_capas.R, `.tablero_norm_recorridos`): todo lo que se
#   comprueba con el documento solo. Un paso que nombra una página, un bloque, un
#   ítem o un logo que no existen; un bloque que no está en la página del paso;
#   un filtro sobre una variable no declarada en `cortes`, o dos filtros sin
#   `cruzar_dos`. Borrar un bloque o una página que un paso muestra es un cambio
#   del mismo documento: el editor quita esas láminas al borrar
#   (`modelo/operaciones.ts`) y, si no lo hiciera, el guardado falla.
#
#   Aviso por paso (este archivo): lo que solo se sabe con la base, o lo que
#   quedó huérfano por un cambio posterior que el modelo no puede ver al guardar.
#     filtro_sin_estado      el filtro del paso usa una categoría que la base no
#                            tiene: el paquete no trae cifras para ese filtro.
#     filtro_fuera_del_tope  el bloque del paso ya suma dos preguntas entre sus
#                            filtros fijos y su segmento: el filtro del paso no se
#                            le aplica.
#     filtro_fijo_prevalece  el bloque tiene un filtro fijo en esa pregunta con otra
#                            categoría: el filtro del paso no se le aplica.
#     ancla_huerfana         una anotación (`ancla`, `ancla_fin`) cita un código que
#                            no es opción, agrupación, categoría del segmento,
#                            pregunta ni ítem del bloque donde se ancla.
#     enfasis_huerfano       lo mismo para el énfasis del paso.
#     anotacion_sin_bloque   una anotación o un énfasis en un paso que no muestra
#                            ningún bloque.
#     imagen_no_existe       la imagen del paso ya no está entre los archivos del
#                            proyecto.
#   Los avisos se listan por recorrido y paso (`GET /api/dashboard/tablero/recorridos/revision`
#   y el resumen previo del paquete). Al armar el paquete, cualquier aviso lo
#   detiene con E_TABLERO_RECORRIDO (409) y la misma lista: un recorrido no se
#   publica con una lámina rota, y el paso no se descarta en silencio.
#
# Todo se compara por código: la categoría de un filtro, la opción o agrupación
# de una anotación, el id de un ítem. Ningún rótulo interviene.
#
# Bloque de cada lado: el lado "a" (o sin lado) es `foco`; el lado "b" es
# `foco_b` si existe y, si no, `foco` (comparación de filtros sobre el mismo
# bloque). Filtros por lado: `filtro` y `filtro_a` en el lado a; `filtro` y
# `filtro_b` en el lado b.

TABLERO_RECORRIDO_AVISOS <- c("filtro_sin_estado", "filtro_fuera_del_tope", "filtro_fijo_prevalece",
                              "ancla_huerfana", "enfasis_huerfano", "anotacion_sin_bloque", "imagen_no_existe")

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
      info <- por_var_de(cb$base_datos)[[cb$variable]]
      vapply(info$opciones %||% list(), function(o) as.character(o$codigo), "")
    })), vapply(q$comparar_bases, `[[`, "", "base_datos"), if (identical(q$medida, "promedio")) "promedio")))
  }
  vars <- unique(c(as.character(unlist(q$variables)),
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

# Avisos de un paso. `bloques` es el índice id -> list(bloque, pagina, por_var,
# documento): con varias bases, `por_var` y `documento` son los de la base del bloque.
.tablero_recorridos_avisos_paso <- function(paso, bloques, por_var, documento, categorias, s, por_var_de = NULL) {
  lado_a <- if (!is.null(paso$foco)) bloques[[paso$foco]] else NULL
  id_b <- paso$foco_b %||% paso$foco
  lado_b <- if (!is.null(id_b)) bloques[[id_b]] else NULL
  territorio_de <- function(lado) (lado$documento %||% documento)$territorio
  pagina_de <- function(lado) {
    if (!is.null(lado)) return(lado$pagina)
    pg <- Filter(function(p) identical(p$id, paso$pagina), documento$paginas)
    if (length(pg)) pg[[1]] else NULL
  }
  avisos <- c(
    .tablero_recorridos_avisos_filtro(c(paso$filtro, paso$filtro_a), "filtro_a", lado_a$bloque, pagina_de(lado_a),
                                      categorias, territorio_de(lado_a)),
    .tablero_recorridos_avisos_filtro(paso$filtro_b, "filtro_b", lado_b$bloque, pagina_de(lado_b),
                                      categorias, territorio_de(lado_b)))
  # `filtro` se aplica a los dos lados: el lado b solo suma sus avisos de bloque, sin
  # repetir el de la categoría.
  if (length(paso$filtro) && !is.null(lado_b) && !identical(id_b, paso$foco)) {
    extra <- .tablero_recorridos_avisos_filtro(paso$filtro, "filtro", lado_b$bloque, pagina_de(lado_b),
                                               list(), territorio_de(lado_b))
    avisos <- c(avisos, Filter(function(a) !identical(a$codigo, "filtro_sin_estado"), extra))
  }
  codigos_lado <- function(lado) {
    if (is.null(lado)) return(NULL)
    .tablero_recorridos_codigos_bloque(lado$bloque, lado$por_var %||% por_var, lado$documento %||% documento, por_var_de)
  }
  for (a in paso$anotaciones %||% list()) {
    lado <- if (identical(a$lado, "b")) lado_b else lado_a
    if (is.null(lado)) {
      avisos[[length(avisos) + 1L]] <- .tablero_recorridos_aviso("anotacion_sin_bloque",
        sprintf("La anotación '%s' no tiene dónde anclarse: el paso no muestra ningún bloque.", a$id),
        anotacion = a$id)
      next
    }
    validos <- codigos_lado(lado)
    for (campo in c("ancla", "ancla_fin")) {
      v <- a[[campo]]
      if (is.null(v) || v %in% validos) next
      avisos[[length(avisos) + 1L]] <- .tablero_recorridos_aviso("ancla_huerfana",
        sprintf("La anotación '%s' se ancla en '%s', que no es una opción, una agrupación ni una categoría del bloque '%s'.",
                a$id, v, lado$bloque$id),
        anotacion = a$id, campo = campo, bloque = lado$bloque$id, valor = v)
    }
  }
  if (!is.null(paso$enfasis)) {
    if (is.null(lado_a)) {
      avisos[[length(avisos) + 1L]] <- .tablero_recorridos_aviso("anotacion_sin_bloque",
        "El paso destaca una opción, pero no muestra ningún bloque.", campo = "enfasis", valor = paso$enfasis)
    } else if (!paso$enfasis %in% codigos_lado(lado_a)) {
      avisos[[length(avisos) + 1L]] <- .tablero_recorridos_aviso("enfasis_huerfano",
        sprintf("El paso destaca '%s', que no es una opción, una agrupación ni una categoría del bloque '%s'.",
                paso$enfasis, lado_a$bloque$id),
        campo = "enfasis", bloque = lado_a$bloque$id, valor = paso$enfasis)
    }
  }
  if (!is.null(paso$imagen) && !is.null(s)) {
    # Un E_TABLERO_IMAGEN_NO_EXISTE se vuelve aviso del paso; cualquier otro error sigue su camino.
    falta <- tryCatch({ .tablero_imagen_meta(s, paso$imagen, status = 409); FALSE },
                      api_error = function(e) if (identical(e$code, "E_TABLERO_IMAGEN_NO_EXISTE")) TRUE else stop(e))
    if (falta) {
      avisos[[length(avisos) + 1L]] <- .tablero_recorridos_aviso("imagen_no_existe",
        sprintf("La imagen '%s' del paso ya no está entre los archivos del proyecto: vuelve a subirla.", paso$imagen),
        campo = "imagen", valor = paso$imagen)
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
#' @return `list(total, recorridos = [{recorrido, pasos = [{paso, avisos}]}])`, solo
#'   con los pasos que tienen algún aviso, en el orden del documento.
#' @keywords internal
.tablero_recorridos_revisar <- function(fuente, documento, s = NULL, categorias = NULL, ctx = NULL) {
  if (!length(documento$recorridos)) return(list(total = 0L, recorridos = list()))
  varias <- !is.null(ctx) && "bases" %in% names(documento)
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
  bloques <- list()
  for (p in documento$paginas) for (b in p$bloques) {
    entrada <- list(bloque = b, pagina = p)
    if (varias) {
      base <- .tablero_base_de_bloque(documento, p, b, activa)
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
      avisos <- .tablero_recorridos_avisos_paso(paso, bloques, por_var, documento, categorias, s,
                                                if (varias) por_var_de else NULL)
      if (length(avisos)) {
        pasos[[length(pasos) + 1L]] <- list(paso = paso$id, avisos = avisos)
        total <- total + length(avisos)
      }
    }
    if (length(pasos)) out[[length(out) + 1L]] <- list(recorrido = r$id, pasos = pasos)
  }
  list(total = as.integer(total), recorridos = out)
}

#' Falla con E_TABLERO_RECORRIDO si algún paso tiene avisos (antes de armar el paquete)
#' @keywords internal
.tablero_recorridos_exigir <- function(fuente, documento, s = NULL, categorias = NULL, ctx = NULL) {
  rev <- .tablero_recorridos_revisar(fuente, documento, s, categorias, ctx)
  if (rev$total > 0L) {
    primero <- rev$recorridos[[1]]$pasos[[1]]
    stop_api(409, "E_TABLERO_RECORRIDO",
             sprintf("El paso '%s' del recorrido '%s' tiene una referencia que ya no existe: %s Corrígelo antes de publicar.",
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
  if (!length(documento$recorridos)) return(list(total = 0L, recorridos = list()))
  ctx <- .tablero_ctx(sid, documento)
  .tablero_recorridos_revisar(.tablero_ctx_fuente(ctx), documento, s, ctx = ctx)
}
