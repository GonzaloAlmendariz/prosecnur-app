# Paquete de un tablero con varias bases (contrato E3, sección 15; ADR 0151 §10).
#
# Seguridad: el nombre interno de una base puede nombrar a un cliente o a un
# programa (por ejemplo, el formulario de origen). En el paquete no viaja: cada
# base usada se reemplaza por un código `b1`, `b2`... en el orden de
# `.tablero_bases_usadas` (la predeterminada primero) y solo viaja su rótulo
# (`bases.rotulos`, decisión D6). Se reemplaza en el documento (predeterminada,
# rótulos, capas, origen de los filtros, páginas, consultas, gráficos propios de los
# recorridos y bases comparadas) y
# en los resultados (`base_datos`, la `clave` de las partes de un bloque que
# compara bases, la `base` de la ficha técnica y sus `bases`). Las capas de una
# base que el tablero no usa no viajan. Al final, `.tablero_paquete_exigir_bases_codificadas`
# recorre los JSON escritos y falla si un campo de base no es un código.
#
# Por base: las categorías de cada filtro salen de su base de origen; las listas
# de opciones del índice van por base y pregunta; las comprobaciones previas
# (preguntas de texto, cruces con filtro, agrupaciones y territorio) se hacen con
# la fuente de cada base.

.TABLERO_PAQUETE_CODIGO_BASE <- "^b[0-9]+$"

#' Código de cada base que usa el tablero: `c(<nombre> = "b1", ...)`
#' @keywords internal
.tablero_paquete_codigos_base <- function(ctx) {
  usadas <- .tablero_bases_usadas(ctx$documento, .tablero_ctx_activa(ctx))
  stats::setNames(sprintf("b%d", seq_along(usadas)), usadas)
}

# Código de una base; una base que no tiene código es un error interno (no se publica su nombre).
.tablero_paquete_codigo_de <- function(base, codigos) {
  if (is.null(base) || (length(base) == 1L && is.na(base))) return(base)
  if (!base %in% names(codigos)) stop_internal(sprintf("La base '%s' no tiene código en el paquete.", base))
  unname(codigos[[base]])
}

#' Documento público con las bases como código
#' @keywords internal
.tablero_paquete_documento_codificado <- function(documento, codigos, rotulos) {
  cod <- function(b) .tablero_paquete_codigo_de(b, codigos)
  documento$bases <- list(predeterminada = cod(names(codigos)[[1]]),
                          rotulos = stats::setNames(as.list(unname(rotulos[names(codigos)])), unname(codigos)))
  for (capa in intersect(TABLERO_CAPAS_POR_BASE, names(documento))) {
    v <- documento[[capa]] %||% list()
    v <- v[intersect(names(v), names(codigos))]
    if (length(v)) names(v) <- unname(codigos[names(v)])
    documento[capa] <- list(if (length(v)) v else .tablero_objeto_vacio())
  }
  if (length(documento$cortes$origen)) documento$cortes$origen <- lapply(documento$cortes$origen, cod)
  bloque_cod <- function(b) {
    if (is.null(b$consulta)) return(b)
    if (!is.null(b$consulta$base_datos)) b$consulta$base_datos <- cod(b$consulta$base_datos)
    if (length(b$consulta$comparar_bases)) {
      b$consulta$comparar_bases <- lapply(b$consulta$comparar_bases, function(cb) { cb$base_datos <- cod(cb$base_datos); cb })
    }
    b
  }
  documento$paginas <- lapply(documento$paginas, function(p) {
    if (!is.null(p$base_datos)) p$base_datos <- cod(p$base_datos)
    p$bloques <- lapply(p$bloques, bloque_cod)
    p
  })
  # Los gráficos propios de los recorridos también nombran su base (dashboard_tablero_escenas.R).
  if (length(documento$recorridos)) {
    documento$recorridos <- lapply(documento$recorridos, function(r) { r$graficos <- lapply(r$graficos, bloque_cod); r })
  }
  documento
}

#' Un resultado con las bases como código (recorre partes, total, avisos y ficha)
#' @keywords internal
.tablero_paquete_resultado_codificado <- function(r, codigos) {
  if (!is.list(r)) return(r)
  cod <- function(b) .tablero_paquete_codigo_de(b, codigos)
  compara <- length(r$comparar_bases %||% list()) > 0L
  if (compara) r$comparar_bases <- lapply(r$comparar_bases, function(cb) { cb$base_datos <- cod(cb$base_datos); cb })
  # El panorama de varios públicos nombra la base de cada uno (dashboard_tablero_comparar_bases.R).
  if (length(r$panorama$publicos)) r$panorama$publicos <- lapply(r$panorama$publicos, function(p) { p$base_datos <- cod(p$base_datos); p })
  if (!is.null(r$base_datos)) r$base_datos <- cod(r$base_datos)
  r$avisos <- lapply(r$avisos %||% list(), function(a) { if (!is.null(a$base_datos)) a$base_datos <- cod(a$base_datos); a })
  if (!is.null(r$partes)) {
    r$partes <- lapply(r$partes, function(p) {
      if (compara) p$clave <- cod(p$clave)
      if (!is.null(p$base_datos)) p$base_datos <- cod(p$base_datos)
      p$resultado <- .tablero_paquete_resultado_codificado(p$resultado, codigos)
      p
    })
  }
  if (!is.null(r$total)) r$total <- .tablero_paquete_resultado_codificado(r$total, codigos)
  if (!is.null(r$ficha)) {
    ficha_cod <- function(f) { f$base <- cod(f$base); f$base_datos <- cod(f$base_datos); f }
    r$ficha <- ficha_cod(r$ficha)
    if (!is.null(r$ficha$bases)) r$ficha$bases <- lapply(r$ficha$bases, ficha_cod)
  }
  r
}

#' Recorre un JSON del paquete y falla si un campo que nombra una base no es un código
#'
#' Campos: `base_datos`, `predeterminada`, las claves de `bases.rotulos` y de las
#' capas por base, los valores de `cortes.origen`, la `clave` de las partes de un
#' resultado que compara bases y la `base` de una ficha técnica.
#' @keywords internal
.tablero_paquete_exigir_bases_codificadas <- function(destino) {
  mal <- function(ruta, campo) {
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA",
      sprintf("El paquete nombra una base por su nombre interno en '%s' (%s): solo viaja su código.", ruta, campo),
      archivo = ruta, clave = campo)
  }
  es_codigo <- function(v) is.null(v) || (is.character(v) && length(v) == 1L && grepl(.TABLERO_PAQUETE_CODIGO_BASE, v))
  claves_codigo <- function(obj) !length(obj) || all(grepl(.TABLERO_PAQUETE_CODIGO_BASE, names(obj)))
  # Cualquier objeto: sus campos de base. No se entra en los contenedores libres del analista.
  revisar <- function(x, ruta) {
    if (!is.list(x)) return(invisible())
    nms <- names(x)
    if (is.null(nms)) { for (el in x) revisar(el, ruta); return(invisible()) }
    for (k in c("base_datos", "predeterminada")) if (k %in% nms && !es_codigo(x[[k]])) mal(ruta, k)
    if (is.list(x$ficha) && !es_codigo(x$ficha$base)) mal(ruta, "ficha.base")
    if (length(x$comparar_bases %||% list()) && !all(vapply(x$partes %||% list(), function(p) es_codigo(p$clave), logical(1)))) {
      mal(ruta, "partes.clave")
    }
    for (k in setdiff(nms, .TABLERO_PAQUETE_CONTENEDORES_LIBRES)) revisar(x[[k]], ruta)
    invisible()
  }
  for (f in list.files(destino, pattern = "\\.json$", recursive = TRUE)) {
    if (startsWith(f, "recursos/geo")) next
    x <- .tablero_paquete_leer(file.path(destino, f))
    revisar(x, f)
    if (identical(f, "tablero.json")) {
      if (!claves_codigo(x$bases$rotulos)) mal(f, "bases.rotulos")
      for (capa in TABLERO_CAPAS_POR_BASE) if (!claves_codigo(x[[capa]])) mal(f, capa)
      if (!all(vapply(x$cortes$origen %||% list(), es_codigo, logical(1)))) mal(f, "cortes.origen")
    }
  }
  invisible(TRUE)
}

# --- Comprobaciones y piezas por base ----------------------------------------------------

#' Llama `fn(fuente, proyeccion, base)` con cada base que usa el tablero
#' @keywords internal
.tablero_paquete_por_base <- function(ctx, fn) {
  bases <- .tablero_bases_usadas(ctx$documento, .tablero_ctx_activa(ctx))
  stats::setNames(lapply(bases, function(b) fn(.tablero_ctx_fuente(ctx, b), .tablero_ctx_documento(ctx, b), b)), bases)
}

#' Categorías de cada filtro declarado, de su base de origen
#'
#' Un filtro declarado que no sirve como corte en su base es un error, no se salta.
#' @return `list(<variable> = códigos)`, con `attr(, "origen")` = base de cada filtro.
#' @keywords internal
.tablero_paquete_categorias_bases <- function(ctx) {
  documento <- ctx$documento
  activa <- .tablero_ctx_activa(ctx)
  declaradas <- as.character(unlist(documento$cortes$variables))
  origen <- vapply(declaradas, function(v) .tablero_origen_filtro(documento, v, activa), character(1))
  out <- list()
  for (b in unique(origen)) {
    proy <- .tablero_ctx_documento(ctx, b)
    proy$cortes$variables <- as.list(declaradas[origen == b])
    cats <- .tablero_paquete_categorias(.tablero_ctx_fuente(ctx, b), proy)
    for (v in names(cats)) out[[v]] <- cats[[v]]
  }
  out <- out[declaradas]
  attr(out, "origen") <- origen
  out
}

#' Cada filtro declarado para el visor, con el código de su base de origen
#' @keywords internal
.tablero_paquete_rotulos_filtros_bases <- function(ctx, categorias, codigos) {
  origen <- attr(categorias, "origen")
  lapply(names(categorias), function(v) {
    b <- origen[[v]]
    proy <- .tablero_ctx_documento(ctx, b)
    uno <- .tablero_paquete_rotulos_filtros(.tablero_ctx_fuente(ctx, b), proy, categorias[v])[[1]]
    c(uno, list(base_datos = .tablero_paquete_codigo_de(b, codigos)))
  })
}

#' Listas de opciones del índice, por base y pregunta
#' @keywords internal
.tablero_paquete_listas_bases <- function(ctx, codigos) {
  por_base <- .tablero_paquete_por_base(ctx, function(f, proy, b) {
    lapply(.tablero_paquete_listas(f, proy), function(l) c(l, list(base_datos = .tablero_paquete_codigo_de(b, codigos))))
  })
  unname(unlist(por_base, recursive = FALSE))
}

#' Comprobaciones previas del armado, base por base
#'
#' Bases que existen, preguntas de opciones o numéricas, cruces con filtro sobre
#' las mismas filas, agrupaciones que citan códigos de su pregunta y un cruce que
#' solo se calcula en la base activa.
#' @keywords internal
.tablero_paquete_exigir_bases <- function(ctx) {
  documento <- ctx$documento
  .tablero_exigir_base_fijada(documento, ctx$info, .tablero_ctx_activa(ctx))   # dashboard_tablero_bases.R
  faltan <- .tablero_bases_faltantes(documento, ctx$info)
  if (length(faltan)) {
    .tablero_base_error(409,
      sprintf("El tablero usa la base '%s', que ya no está en el estudio: elige otra base antes de publicar.", faltan[[1]]),
      base_datos = faltan[[1]], motivo = "no_existe", bases = as.list(faltan))
  }
  .tablero_paquete_por_base(ctx, function(f, proy, b) {
    .tablero_paquete_exigir_variables(f, proy)
    .tablero_paquete_exigir_cruces(f, proy)
    .tablero_agrupaciones_validar(f, proy$agrupaciones)   # dashboard_tablero_agrupaciones.R
    invisible(TRUE)
  })
  invisible(TRUE)
}

#' Recursos de territorio: uno por base con mapas o áreas
#'
#' La predeterminada (o la primera base con mapas) va en `recursos/geo.json` con
#' id `geo`, como antes; cada otra base, en `recursos/geo_<código>.json` con id
#' `geo_<código>`. Cada entrada del índice lleva su `base_datos` (código).
#' @return Lista de `{id, archivo, base_datos, geo}`.
#' @keywords internal
.tablero_paquete_geo_bases <- function(ctx, codigos) {
  por_base <- .tablero_paquete_por_base(ctx, function(f, proy, b) .tablero_geo_recurso(f, proy))
  con_geo <- Filter(Negate(is.null), por_base)
  out <- list()
  for (b in names(con_geo)) {
    cod <- .tablero_paquete_codigo_de(b, codigos)
    id <- if (!length(out)) "geo" else paste0("geo_", cod)
    out[[length(out) + 1L]] <- list(id = id, archivo = file.path("recursos", paste0(id, ".json")), base_datos = cod,
                                    geo = con_geo[[b]])
  }
  out
}

#' Territorio de un bloque: el de su base (o el plano de un documento sin bases)
#' @keywords internal
.tablero_territorio_del_bloque <- function(documento, pagina, bloque, activa = NULL) {
  if (!"bases" %in% names(documento)) return(documento$territorio)
  base <- .tablero_base_de_bloque(documento, pagina, bloque, activa)
  if (!is.null(base) && is.na(base)) return(NULL)   # un bloque que compara bases no tiene territorio
  capa <- documento$territorio %||% list()
  v <- if (is.null(base)) NULL else capa[[base]]
  # Sin base fija, lo leído sin saber su base es de la activa (`.tablero_documento_de_base`).
  if (is.null(v) && is.null(documento$bases$predeterminada) && (is.null(base) || identical(base, activa))) {
    v <- capa[[TABLERO_BASE_SIN_ESTUDIO]]
  }
  v
}

#' Resultados de los bloques de un archivo del paquete, cada uno con su base
#' @keywords internal
.tablero_paquete_resolver_archivo <- function(ctx, pagina, bloques, lector) {
  documento <- ctx$documento
  activa <- .tablero_ctx_activa(ctx)
  minimo <- documento$minimo_casos
  out <- list()
  base_de <- vapply(bloques, function(b) .tablero_base_de_bloque(documento, pagina, b, activa), character(1))
  for (i in which(is.na(base_de))) {
    b <- bloques[[i]]
    out[[b$id]] <- .tablero_resolver_comparar_bases(ctx, b$consulta, if (isFALSE(b$consulta$cortes)) list() else lector,
                                                    minimo, pagina = pagina, bloque = b$id)
  }
  for (base in unique(base_de[!is.na(base_de)])) {
    del_grupo <- bloques[!is.na(base_de) & base_de == base]
    res <- .tablero_resolver_bloques(.tablero_ctx_fuente(ctx, base), del_grupo, documento$cortes, lector, minimo,
                                     pagina = pagina, documento = documento)
    for (b in del_grupo) {
      if (.tablero_es_ficha(b) && isTRUE(b$aspecto$todas_las_bases) && !is.null(res[[b$id]])) {
        res[[b$id]]$ficha$bases <- .tablero_ficha_bases(ctx, minimo)
      }
    }
    out <- c(out, res)
  }
  out
}
