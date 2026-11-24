# Áreas del resultado de un mapa: opciones que comparten área, orden de la lista y
# cuentas del territorio (ADR 0151, enmienda P20; contrato de E6, sección 12).
#
# Lo llama `.tablero_geo_resolver_bloque` (dashboard_tablero_geo.R). Este archivo no
# calcula ninguna cifra: las del resolver se ubican por área.
#
# Varias opciones en una misma área. El territorio puede declarar el mismo ubigeo
# para dos opciones (una capital y el resto de su departamento). El área suma los
# casos de todas sus opciones, numerador y base, y no se suman porcentajes: el mapa
# se calcula con la misma consulta de siempre sobre una copia de la fuente en la que
# la variable territorial trae esas opciones juntas bajo el código de la primera (en
# el orden de las categorías). Con peso, la cifra del área es la ponderada de la
# unión, la misma que daría la pregunta si las dos opciones fueran una. Decisión por
# revisar: el área compartida se rotula con los rótulos de sus opciones unidos ("A y
# B") y se marca o resalta por el código de la primera; `opciones` lista todas. Fuera
# del mapa, la variable no cambia (un cruce por ella sigue con sus opciones aparte).
#
# Cada área del resultado (`territorio.areas`):
#   codigo, etiqueta, ubigeo   el área (codigo de su primera opción)
#   opciones                   [{codigo, etiqueta}] de las opciones que la componen
#   valor, n, base, estado     la cifra del resolver y su base (casos válidos del área en
#                              un mapa de resultado; la base de la tabla en uno de cobertura)
#   base_pequena               modo aviso: base mayor que 0 y menor que el umbral de los
#                              demás bloques (`minimo_casos.insuficiente`); en estricto, FALSE
#   orden                      lugar en la lista (1 es el primero): primero las áreas con
#                              cifra y base suficiente, luego las de base pequeña y al final las
#                              que no tienen cifra; en cada grupo, de mayor a menor cifra y, a
#                              igual cifra, en el orden de las categorías. `areas` ya viene así.
#   centro                     punto de rótulo del área
#
# Cuentas (`territorio.cuentas`), las mismas en el mapa de cobertura, el de
# resultado y las áreas ordenadas de una misma variable:
#   opciones            categorías de la variable territorial
#   opciones_en_mapa    las que tienen área (ubigeo declarado con contorno)
#   opciones_fuera      las de `sin_area`, cada una con su causa en `motivo`:
#                       "sin_ubigeo" (el territorio no declara su código) o
#                       "sin_poligono" (el ubigeo no tiene contorno en la cartografía)
#   areas_territorio    ubigeos distintos que declara el territorio
#   areas_dibujadas     las que tienen contorno: son las de `areas`
#   areas_con_casos     dibujadas con al menos un caso en este estado
#   areas_con_cifra     dibujadas con una cifra publicada en este estado
#   areas_base_pequena  dibujadas con `base_pequena`

#' Áreas del territorio: las opciones emparejadas agrupadas por ubigeo
#'
#' @param emp Salida de `.tablero_geo_emparejar`.
#' @return Lista de `{ubigeo, codigo (el de la primera opción), codigos, etiquetas}`, en
#'   el orden de la primera opción de cada área entre las categorías.
#' @keywords internal
.tablero_geo_grupos <- function(emp) {
  ubis <- vapply(emp$emparejadas, `[[`, "", "ubigeo")
  lapply(unique(ubis), function(u) {
    del <- emp$emparejadas[ubis == u]
    list(ubigeo = u, codigo = del[[1]]$codigo, codigos = vapply(del, `[[`, "", "codigo"),
         etiquetas = vapply(del, function(e) as.character(e$etiqueta %||% NA_character_), character(1)))
  })
}

# Rótulo de un área: el de su opción o, si son varias, sus rótulos unidos ("A y B", "A, B y C").
.tablero_geo_rotulo_area <- function(g) {
  if (length(g$codigos) == 1L) return(g$etiquetas[[1]])
  r <- ifelse(is.na(g$etiquetas) | !nzchar(trimws(g$etiquetas)), g$codigos, g$etiquetas)
  paste0(paste(r[-length(r)], collapse = ", "), " y ", r[[length(r)]])
}

# Valores de la variable que pasan a la primera opción de su área: códigos y, si la base
# trae rótulos en lugar de códigos, también los rótulos.
.tablero_geo_mapa_fusion <- function(grupos, fuente, var) {
  compartidas <- Filter(function(g) length(g$codigos) > 1L, grupos)
  if (!length(compartidas)) return(character(0))
  entrada <- .freq_orders_entry(fuente$orders_list, var)
  rotulo <- function(cod) {
    if (is.null(entrada)) return(NA_character_)
    i <- match(cod, as.character(entrada$names))
    if (is.na(i)) NA_character_ else as.character(entrada$labels[[i]])
  }
  out <- character(0)
  for (g in compartidas) {
    otros <- g$codigos[-1]
    out <- c(out, stats::setNames(rep(g$codigo, length(otros)), otros))
    destino <- rotulo(g$codigo)
    for (o in otros) {
      r <- rotulo(o)
      if (!is.na(r) && !is.na(destino) && !r %in% names(out)) out[[r]] <- destino
    }
  }
  out
}

#' Columna con unos valores cambiados por otros (`mapa`: nombres = valor de origen)
#'
#' Conserva el tipo y los atributos de la columna (numérica con rótulos, texto o factor).
#' @keywords internal
.tablero_geo_recodificar <- function(x, mapa) {
  if (!length(mapa)) return(x)
  if (is.factor(x)) {
    lv <- levels(x)
    i <- lv %in% names(mapa)
    lv[i] <- unname(mapa[lv[i]])
    levels(x) <- lv
    return(x)
  }
  xs <- as.character(x)
  i <- !is.na(xs) & xs %in% names(mapa)
  if (!any(i)) return(x)
  nuevo <- unname(mapa[xs[i]])
  if (is.numeric(x)) {
    num <- suppressWarnings(as.numeric(nuevo))
    # Una columna numérica solo trae códigos: un rótulo no tiene a qué pasar.
    idx <- which(i)
    ok <- !is.na(num)
    x[idx[ok]] <- num[ok]
  } else {
    x[i] <- nuevo
  }
  x
}

#' Fuente del mapa con las opciones de cada área compartida juntas
#'
#' Sin áreas compartidas devuelve la misma fuente. Si no, una copia con caché propia
#' (nunca la del pedido: los demás bloques siguen viendo las opciones aparte) donde la
#' variable territorial trae las opciones de cada área bajo el código de la primera,
#' en la base analítica y, para el mapa de resultado, en la base de Cruces. La copia se
#' guarda en la caché del pedido: todos los mapas de la fuente la comparten.
#' @param con_cruces TRUE si el mapa parte una pregunta por la variable territorial.
#' @keywords internal
.tablero_geo_fuente_fusionada <- function(fuente, var, grupos, con_cruces) {
  mapa <- .tablero_geo_mapa_fusion(grupos, fuente, var)
  if (!length(mapa)) return(list(fuente = fuente, mapa = mapa))
  clave <- paste0("geo_fusion::", var, "::", paste(names(mapa), mapa, sep = ">", collapse = ";"),
                  if (con_cruces) "::cruces" else "")
  hit <- if (is.environment(fuente$cache)) fuente$cache[[clave]] else NULL
  if (!is.null(hit)) return(list(fuente = hit, mapa = mapa))
  f2 <- fuente
  f2$cache <- new.env(parent = emptyenv())
  # La memoria de familias de la sesión es de la variable sin juntar.
  f2$memoria <- NULL
  f2$data[[var]] <- .tablero_geo_recodificar(f2$data[[var]], mapa)
  if (con_cruces) {
    fc <- .tablero_fuente_cruces(f2, var)   # dashboard_tablero_resolver.R
    fc$data[[var]] <- .tablero_geo_recodificar(fc$data[[var]], mapa)
    assign(paste0("cruces::", var), fc, envir = f2$cache)
  }
  if (is.environment(fuente$cache)) assign(clave, f2, envir = fuente$cache)
  list(fuente = f2, mapa = mapa)
}

#' Áreas del resultado de un mapa, una por área del territorio, en el orden de la lista
#'
#' @param res Resultado del resolver (calculado con la fuente fusionada y con casos).
#' @param grupos `.tablero_geo_grupos(emp)`.
#' @param cifra `.tablero_geo_cifra`, o NULL si el mapa no eligió cifra.
#' @param modo `.tablero_modo` de la fuente.
#' @return `list(areas, con_casos)`: `con_casos` dice, por área, si tiene algún caso.
#' @keywords internal
.tablero_geo_areas_de_grupos <- function(res, grupos, emp, cifra, modo, catalogo) {
  celdas <- c(res$celdas, res$grupos %||% list())
  etiqueta_de <- stats::setNames(vapply(emp$emparejadas, function(e) as.character(e$etiqueta %||% NA_character_), character(1)),
                                 vapply(emp$emparejadas, `[[`, "", "codigo"))
  con_casos <- logical(0)
  areas <- lapply(grupos, function(g) {
    if (identical(cifra$tipo, "cobertura")) {
      c0 <- Filter(function(c) identical(c$codigo, g$codigo), res$celdas)
      base <- res$base
    } else {
      col <- Filter(function(c) identical(c$segmento_codigo, g$codigo), res$celdas)
      base <- if (length(col)) col[[1]]$denominador else NA_integer_
      c0 <- if (is.null(cifra)) list() else Filter(function(c) identical(c$codigo, cifra$codigo) && identical(c$segmento_codigo, g$codigo), celdas)
    }
    c0 <- if (length(c0)) c0[[1]] else NULL
    base <- as.integer(base %||% NA_integer_)
    sin_casos <- !is.na(base) && base == 0L
    estado <- if (sin_casos) "sin_casos" else if (is.null(cifra)) NA_character_ else (c0$estado %||% "suprimida")
    casos <- if (identical(cifra$tipo, "cobertura")) as.integer(c0$n %||% NA_integer_) else base
    con_casos[[length(con_casos) + 1L]] <<- !is.na(casos) && casos > 0L
    list(codigo = g$codigo, etiqueta = .tablero_geo_rotulo_area(g), ubigeo = g$ubigeo,
         opciones = lapply(g$codigos, function(cod) list(codigo = cod, etiqueta = unname(etiqueta_de[[cod]]))),
         valor = if (!sin_casos && identical(estado, "publicable")) as.numeric(c0$valor %||% NA_real_) else NA_real_,
         n = if (modo$mostrar_casos && !is.null(c0)) as.integer(c0$n %||% NA_integer_) else NA_integer_,
         base = base, estado = estado,
         base_pequena = !modo$estricta && !is.na(base) && base > 0L && base < modo$umbral,
         centro = catalogo[[g$ubigeo]]$centro)
  })
  orden <- .tablero_geo_orden(areas)
  areas <- lapply(seq_along(orden), function(k) c(areas[[orden[[k]]]], list(orden = k)))
  list(areas = areas, con_casos = con_casos[orden])
}

#' Orden de la lista de un mapa: índices de `areas`
#'
#' Grupo 1, cifra publicada y base suficiente; grupo 2, cifra con base pequeña; grupo
#' 3, sin cifra. En cada grupo, de mayor a menor cifra; a igual cifra, el orden de las
#' categorías.
#' @keywords internal
.tablero_geo_orden <- function(areas) {
  if (!length(areas)) return(integer(0))
  v <- vapply(areas, function(a) as.numeric(a$valor %||% NA_real_), numeric(1))
  chica <- vapply(areas, function(a) isTRUE(a$base_pequena), logical(1))
  grupo <- ifelse(is.na(v), 3L, ifelse(chica, 2L, 1L))
  order(grupo, -ifelse(is.na(v), 0, v), seq_along(areas))
}

#' Cuentas del territorio de un mapa (forma en la cabecera del archivo)
#' @keywords internal
.tablero_geo_cuentas <- function(fuente, territorio, emp, areas, con_casos) {
  opciones <- length(.tablero_ee_categorias(fuente, emp$variable))
  amb_ubi <- unique(vapply(territorio$ambitos, `[[`, "", "ubigeo"))
  list(opciones = as.integer(opciones),
       opciones_en_mapa = length(emp$emparejadas),
       opciones_fuera = length(emp$sin_area),
       areas_territorio = length(amb_ubi),
       areas_dibujadas = length(areas),
       areas_con_casos = as.integer(sum(con_casos)),
       areas_con_cifra = as.integer(sum(vapply(areas, function(a) !is.na(a$valor), logical(1)))),
       areas_base_pequena = as.integer(sum(vapply(areas, function(a) isTRUE(a$base_pequena), logical(1)))))
}

# Un filtro fijo sobre la variable territorial con una opción de un área compartida
# pasa a la primera opción del área, como la base fusionada.
.tablero_geo_filtro_fusionado <- function(filtro, var, mapa) {
  if (is.null(filtro) || !identical(filtro$variable, var) || !filtro$codigo %in% names(mapa)) return(filtro)
  filtro$codigo <- unname(mapa[[filtro$codigo]])
  filtro
}
