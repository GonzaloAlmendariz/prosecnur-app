# Zonas del territorio: áreas agrupadas que el mapa pinta por color (ADR 0151).
#
# El territorio de una base puede declarar zonas (`territorio.zonas`):
#   nivel      nivel de las áreas (departamento, provincia o distrito)
#   preguntas  [{variable, ambitos[{codigo, ubigeo}]}]: las preguntas que dicen el área de
#              cada caso. Son varias cuando el cuestionario parte la pregunta con un salto
#              (los distritos de una provincia en una pregunta y los de otra en la
#              siguiente): de cada caso se lee la primera que respondió.
#   grupos     [{id, etiqueta, areas[ubigeo]}]: las zonas, en el orden en que se muestran.
#
# Por qué aquí y no en `agrupaciones`: una agrupación suma opciones de UNA pregunta por
# código, y una zona reúne áreas que pueden venir de varias preguntas. El identificador que
# comparten las preguntas, las zonas y la cartografía es el ubigeo, y por él se cruza; los
# rótulos no intervienen. Las preguntas de las zonas no tienen por qué ser la variable
# territorial de la base: un tablero puede ubicar el lugar de nacimiento en el mapa de
# siempre y pintar por zonas la residencia.
#
# Cálculo. No hay una cuenta propia: sobre una copia de la fuente se arma una columna con la
# zona de cada caso y se pide su frecuencia al resolver de siempre
# (`.tablero_resolver_consulta`), con el peso, el filtro, el mínimo de casos y la protección
# del documento. La base son los casos que respondieron alguna de las preguntas.
#
# Lo que nunca se descarta en silencio:
#   - un caso cuya área no está en ninguna zona, o cuya opción no tiene ubigeo declarado:
#     sigue en la base, va a `sin_zona` y se avisa (`casos_sin_zona`);
#   - una variable de las zonas que la base no trae: falla con E_TABLERO_TERRITORIO 400;
#   - un área de una zona sin contorno en la cartografía: aviso `zonas_sin_poligono`.
#
# Resultado (`territorio.zonas` del resultado de un mapa de cobertura):
#   nivel, base            la base de las zonas (casos con respuesta)
#   grupos                 [{id, etiqueta, valor, n, estado}] en el orden declarado; `n` solo
#                          si el documento muestra casos
#   sin_zona               {valor, n, estado} si hay casos fuera de las zonas; si no, ausente
#   avisos                 los de las zonas, aparte de los del mapa
# Contornos (`zonas` de `GET /geo` y de `recursos/geo.json`): las áreas del nivel que tocan
# la vista de las zonas, cada una con su `zona` (id) o sin ella.

# Código de los casos fuera de las zonas en la columna calculada. `.tablero_norm_zonas` lo
# rechaza como identificador de una zona.
TABLERO_ZONA_FUERA <- "__sin_zona__"
# Tope de zonas: los tonos de la paleta categórica del tablero (`--pulso-tablero-cat-1` a `-6`).
TABLERO_ZONAS_MAX <- 6L
.TABLERO_ZONAS_COLUMNA <- "..zona_del_tablero.."

#' Zonas del territorio: `{nivel, preguntas[{variable, ambitos}], grupos[{id, etiqueta, areas}]}`
#'
#' Las listas pueden llegar vacías (la declaración a medio hacer se guarda); el mapa por zonas
#' pide al menos una pregunta y una zona (`.tablero_zonas_listas`).
#' @keywords internal
.tablero_norm_zonas <- function(x) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  if (!.tablero_es_objeto(x) || !length(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", "'territorio.zonas' debe ser un objeto con nivel, preguntas y grupos.",
                   campo = "territorio.zonas")
  }
  .tablero_exigir_claves(x, c("nivel", "preguntas", "grupos"), "Las zonas del territorio")
  nivel <- .tablero_opcion(x$nivel, names(TABLERO_NIVELES_TERRITORIO), "territorio.zonas.nivel", nulo = FALSE)
  digitos <- TABLERO_NIVELES_TERRITORIO[[nivel]]
  ubigeo_ok <- function(u) .tablero_es_texto1(u) && grepl(sprintf("^[0-9]{%d}$", digitos), u)
  preguntas <- lapply(.tablero_arreglo(x$preguntas, "territorio.zonas.preguntas"), function(p) {
    if (!.tablero_es_objeto(p) || !length(p)) {
      .tablero_falla("E_TABLERO_INVALIDO", "Cada pregunta de las zonas debe ser un objeto con variable y áreas.",
                     campo = "territorio.zonas.preguntas")
    }
    .tablero_exigir_claves(p, c("variable", "ambitos"), "Una pregunta de las zonas")
    var <- if (.tablero_es_texto1(p$variable)) trimws(p$variable) else ""
    if (!nzchar(var)) {
      .tablero_falla("E_TABLERO_INVALIDO", "Cada pregunta de las zonas necesita su variable.",
                     campo = "territorio.zonas.preguntas.variable")
    }
    ambitos <- lapply(.tablero_arreglo(p$ambitos, "territorio.zonas.preguntas.ambitos"), function(a) {
      if (!.tablero_es_objeto(a) || !length(a)) {
        .tablero_falla("E_TABLERO_INVALIDO", "Cada área de una pregunta de las zonas debe ser un objeto con código y ubigeo.",
                       campo = "territorio.zonas.preguntas.ambitos")
      }
      .tablero_exigir_claves(a, c("codigo", "ubigeo"), "Un área de las zonas")
      par <- .tablero_norm_par(list(variable = var, codigo = a$codigo), "territorio.zonas.preguntas.ambitos")
      if (!ubigeo_ok(a$ubigeo)) {
        .tablero_falla("E_TABLERO_INVALIDO",
          sprintf("El ubigeo del área '%s' de '%s' debe tener %d dígitos para el nivel %s.", par$codigo, var, digitos, nivel),
          variable = var, codigo = par$codigo, nivel = nivel)
      }
      list(codigo = par$codigo, ubigeo = a$ubigeo)
    })
    .tablero_exigir_unicos(vapply(ambitos, `[[`, "", "codigo"), sprintf("áreas de '%s' en las zonas", var))
    list(variable = var, ambitos = ambitos)
  })
  .tablero_exigir_unicos(vapply(preguntas, `[[`, "", "variable"), "preguntas de las zonas")
  grupos <- lapply(.tablero_arreglo(x$grupos, "territorio.zonas.grupos"), function(g) {
    if (!.tablero_es_objeto(g) || !length(g)) {
      .tablero_falla("E_TABLERO_INVALIDO", "Cada zona debe ser un objeto con identificador, nombre y áreas.",
                     campo = "territorio.zonas.grupos")
    }
    .tablero_exigir_claves(g, c("id", "etiqueta", "areas"), "Una zona")
    id <- .tablero_id(g$id, "una zona")
    if (identical(id, TABLERO_ZONA_FUERA)) {
      .tablero_falla("E_TABLERO_INVALIDO", "Ese identificador de zona está reservado.", campo = "territorio.zonas.grupos.id")
    }
    etiqueta <- if (.tablero_es_texto1(g$etiqueta)) trimws(g$etiqueta) else ""
    areas <- as.character(unlist(.tablero_arreglo(g$areas, "territorio.zonas.grupos.areas")))
    if (!all(vapply(areas, ubigeo_ok, logical(1)))) {
      .tablero_falla("E_TABLERO_INVALIDO",
        sprintf("Las áreas de la zona '%s' van por su ubigeo de %d dígitos (nivel %s).", id, digitos, nivel),
        zona = id, nivel = nivel)
    }
    list(id = id, etiqueta = etiqueta, areas = as.list(unique(areas)))
  })
  .tablero_exigir_unicos(vapply(grupos, `[[`, "", "id"), "zonas")
  if (length(grupos) > TABLERO_ZONAS_MAX) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("El territorio admite hasta %d zonas.", TABLERO_ZONAS_MAX),
                   campo = "territorio.zonas.grupos", maximo = TABLERO_ZONAS_MAX)
  }
  todas <- unlist(lapply(grupos, `[[`, "areas"))
  if (anyDuplicated(todas)) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("El área %s está en dos zonas: cada área va a una sola.", todas[duplicated(todas)][[1]]),
      campo = "territorio.zonas.grupos.areas", ubigeo = todas[duplicated(todas)][[1]])
  }
  list(nivel = nivel, preguntas = preguntas, grupos = grupos)
}

# ¿Hay con qué pintar por zonas? Al menos una pregunta y una zona con áreas.
.tablero_zonas_listas <- function(zonas) {
  !is.null(zonas) && length(zonas$preguntas) > 0L &&
    any(vapply(zonas$grupos, function(g) length(g$areas) > 0L, logical(1)))
}

#' La zona de cada caso, por el ubigeo de la opción que respondió
#'
#' De cada caso se lee la primera pregunta con respuesta. Una base puede traer códigos o
#' rótulos: los rótulos se pasan a su código con la lista de la pregunta.
#' @param data Base analítica. @param zonas `.tablero_norm_zonas`. @param orders_list Listas de respuestas.
#' @return `list(zona, fuera)`: `zona` es el id de la zona, `TABLERO_ZONA_FUERA` o NA (sin
#'   respuesta); `fuera`, las opciones respondidas que no caen en ninguna zona, como
#'   `{variable, codigo, etiqueta, ubigeo, motivo}` con motivo "sin_zona" o "sin_ubigeo".
#' @keywords internal
.tablero_zonas_columna <- function(data, zonas, orders_list = NULL) {
  n <- nrow(data)
  zona <- rep(NA_character_, n)
  falta <- rep(TRUE, n)
  zona_de <- stats::setNames(rep(vapply(zonas$grupos, `[[`, "", "id"), lengths(lapply(zonas$grupos, `[[`, "areas"))),
                             as.character(unlist(lapply(zonas$grupos, `[[`, "areas"))))
  fuera <- list()
  for (p in zonas$preguntas) {
    v <- as.character(data[[p$variable]])
    v[is.na(v) | !nzchar(trimws(v)) | v == "NA"] <- NA_character_
    entrada <- .freq_orders_entry(orders_list, p$variable)
    if (!is.null(entrada)) {
      # Un rótulo pasa a su código; lo que ya es un código queda igual.
      por_rotulo <- match(v, as.character(entrada$labels))
      es_rotulo <- !is.na(v) & !v %in% as.character(entrada$names) & !is.na(por_rotulo)
      v[es_rotulo] <- as.character(entrada$names)[por_rotulo[es_rotulo]]
    }
    toca <- falta & !is.na(v)
    if (!any(toca)) next
    cod <- vapply(p$ambitos, `[[`, "", "codigo")
    ubi <- vapply(p$ambitos, `[[`, "", "ubigeo")
    u <- ubi[match(v[toca], cod)]
    z <- unname(zona_de[u])
    zona[toca] <- ifelse(is.na(z), TABLERO_ZONA_FUERA, z)
    falta[toca] <- FALSE
    for (k in unique(v[toca][is.na(z)])) {
      i <- match(k, cod)
      j <- if (is.null(entrada)) NA_integer_ else match(k, as.character(entrada$names))
      fuera[[length(fuera) + 1L]] <- list(variable = p$variable, codigo = k,
        etiqueta = if (is.na(j)) NA_character_ else as.character(entrada$labels[[j]]),
        ubigeo = if (is.na(i)) NA_character_ else ubi[[i]],
        motivo = if (is.na(i)) "sin_ubigeo" else "sin_zona")
    }
  }
  list(zona = zona, fuera = fuera)
}

#' Fuente con la columna de la zona, para pedir su frecuencia al resolver
#'
#' Una copia con caché propia; se guarda en la caché del pedido para los demás bloques.
#' @return `list(fuente, variable, fuera)`.
#' @keywords internal
.tablero_zonas_fuente <- function(fuente, zonas) {
  vars <- vapply(zonas$preguntas, `[[`, "", "variable")
  faltan <- setdiff(vars, names(fuente$data))
  if (length(faltan)) {
    .tablero_geo_error(400, sprintf("Las zonas leen '%s', que no está en la base analítica.", faltan[[1]]),
                       motivo = "variable", variable = faltan[[1]], base = fuente$base)
  }
  clave <- paste0("zonas::", digest::digest(zonas))
  hit <- if (is.environment(fuente$cache)) fuente$cache[[clave]] else NULL
  if (!is.null(hit)) return(hit)
  col <- .tablero_zonas_columna(fuente$data, zonas, fuente$orders_list)
  ids <- vapply(zonas$grupos, `[[`, "", "id")
  eti <- vapply(zonas$grupos, function(g) if (nzchar(g$etiqueta)) g$etiqueta else g$id, "")
  f2 <- fuente
  f2$cache <- new.env(parent = emptyenv())
  # La memoria de familias de la sesión es de las preguntas del estudio, no de esta columna.
  f2$memoria <- NULL
  var <- .TABLERO_ZONAS_COLUMNA
  f2$data[[var]] <- col$zona
  f2$orders_list[[var]] <- list(names = c(ids, TABLERO_ZONA_FUERA), labels = c(eti, "Sin zona"), label = "Zona")
  out <- list(fuente = f2, variable = var, fuera = col$fuera)
  if (is.environment(fuente$cache)) assign(clave, out, envir = fuente$cache)
  out
}

# Nombres de las áreas fuera de las zonas, como los dice el aviso (rótulo de la opción o su código).
.tablero_zonas_nombres <- function(fuera) {
  unique(vapply(fuera, function(f) if (is.na(f$etiqueta) || !nzchar(f$etiqueta)) f$codigo else f$etiqueta, ""))
}

#' Cifras de las zonas de un mapa: la frecuencia de la zona de cada caso
#'
#' @param fuente Fuente de la base, con los casos (`mostrar_casos` TRUE): se quitan aquí si el
#'   documento no los muestra, como en las áreas del mapa.
#' @param corte Corte del lector que le toca al bloque. @param modo `.tablero_modo` de la fuente.
#' @return La forma de la cabecera del archivo, o NULL si la declaración no alcanza para pintar.
#' @keywords internal
.tablero_zonas_resultado <- function(fuente, zonas, corte, minimo, documento, filtro_pagina, modo, bloque = NA_character_) {
  if (!.tablero_zonas_listas(zonas)) return(NULL)
  zf <- .tablero_zonas_fuente(fuente, zonas)
  # Un filtro a la vez, como el mapa; ninguna variable se marca en lugar de filtrar.
  gc <- .tablero_geo_corte(corte, zf$variable)
  res <- .tablero_resolver_consulta(zf$fuente, list(medida = "frecuencia", variables = list(zf$variable)), gc$corte, minimo,
                                    filtros = documento$cortes, filtro_pagina = filtro_pagina, bloque = bloque)
  celda_de <- function(cod) {
    c0 <- Filter(function(c) identical(as.character(c$codigo %||% NA_character_), cod), res$celdas)
    if (length(c0)) c0[[1]] else NULL
  }
  cifra <- function(c0) {
    estado <- if (is.null(c0)) "publicable" else (c0$estado %||% "suprimida")
    list(valor = if (is.null(c0)) 0 else if (identical(estado, "publicable")) as.numeric(c0$valor %||% NA_real_) else NA_real_,
         n = if (!modo$mostrar_casos) NA_integer_ else if (is.null(c0)) 0L else as.integer(c0$n %||% NA_integer_),
         estado = estado)
  }
  grupos <- lapply(zonas$grupos, function(g) {
    c(list(id = g$id, etiqueta = if (nzchar(g$etiqueta)) g$etiqueta else g$id), cifra(celda_de(g$id)))
  })
  avisos <- gc$avisos
  c_fuera <- celda_de(TABLERO_ZONA_FUERA)
  # Con casos fuera: la celda existe y no es un cero publicado.
  hay_fuera <- !is.null(c_fuera) && !(identical(c_fuera$estado, "publicable") && isTRUE(as.numeric(c_fuera$valor %||% 0) == 0))
  if (hay_fuera) {
    n_fuera <- as.integer(c_fuera$n %||% NA_integer_)
    # Con protección estricta no se nombran las áreas: decir cuáles tienen casos ya es una cifra.
    nombres <- if (isTRUE(modo$estricta)) character(0) else .tablero_zonas_nombres(zf$fuera)
    cuantos <- if (is.na(n_fuera) || !identical(c_fuera$estado, "publicable")) "Hay casos" else if (n_fuera == 1L) "1 caso" else sprintf("%d casos", n_fuera)
    mensaje <- if (length(nombres) == 1L) {
      sprintf("%s en un área que no está en ninguna zona: %s. Siguen en la base.", cuantos, nombres)
    } else if (length(nombres)) {
      sprintf("%s en áreas que no están en ninguna zona: %s. Siguen en la base.", cuantos, paste(nombres, collapse = ", "))
    } else {
      sprintf("%s en áreas que no están en ninguna zona. Siguen en la base.", cuantos)
    }
    avisos[[length(avisos) + 1L]] <- list(codigo = "casos_sin_zona", mensaje = mensaje,
                                           variables = as.list(vapply(zonas$preguntas, `[[`, "", "variable")))
  }
  # Un área de una zona que la cartografía no trae no se pinta: se dice.
  sin_contorno <- setdiff(as.character(unlist(lapply(zonas$grupos, `[[`, "areas"))), names(.tablero_geo_catalogo(zonas$nivel)))
  if (length(sin_contorno)) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "zonas_sin_poligono",
      mensaje = sprintf("La cartografía no tiene el contorno de %s de las zonas: %s.",
                        if (length(sin_contorno) == 1L) "1 área" else sprintf("%d áreas", length(sin_contorno)),
                        paste(sin_contorno, collapse = ", ")),
      ubigeos = as.list(sin_contorno))
  }
  c(list(nivel = zonas$nivel, base = as.integer(res$base %||% NA_integer_), grupos = grupos),
    if (hay_fuera) list(sin_zona = cifra(c_fuera)),
    list(avisos = avisos))
}

#' Contornos de las zonas para `GET /geo` y `recursos/geo.json`
#'
#' Las áreas del nivel de las zonas que tocan su vista (la caja de las áreas con zona, con el
#' margen del mapa). Cada una lleva su `zona` o NA; las que no tienen zona son contexto.
#' @return `list(nivel, vista, areas, grupos)` o NULL si no hay nada que pintar.
#' @keywords internal
.tablero_zonas_geo <- function(zonas) {
  if (!.tablero_zonas_listas(zonas)) return(NULL)
  catalogo <- .tablero_geo_catalogo(zonas$nivel)
  ids <- vapply(zonas$grupos, `[[`, "", "id")
  zona_de <- stats::setNames(rep(ids, lengths(lapply(zonas$grupos, `[[`, "areas"))),
                             as.character(unlist(lapply(zonas$grupos, `[[`, "areas"))))
  con_contorno <- intersect(names(zona_de), names(catalogo))
  if (!length(con_contorno)) return(NULL)
  cajas <- do.call(rbind, lapply(catalogo[con_contorno], `[[`, "caja"))
  x0 <- min(cajas[, 1]); y0 <- min(cajas[, 2]); x1 <- max(cajas[, 3]); y1 <- max(cajas[, 4])
  px <- max((x1 - x0) * .TABLERO_GEO_MARGEN, 0.02); py <- max((y1 - y0) * .TABLERO_GEO_MARGEN, 0.02)
  vista <- c(x0 - px, y0 - py, x1 + px, y1 + py)
  tol <- max(vista[3] - vista[1], vista[4] - vista[2]) / .TABLERO_GEO_FINURA
  decimales <- if (identical(zonas$nivel, "distrito")) 5L else 4L
  toca <- function(a) !(a$caja[3] < vista[1] || a$caja[1] > vista[3] || a$caja[4] < vista[2] || a$caja[2] > vista[4])
  areas <- lapply(Filter(toca, unname(catalogo)), function(a) {
    list(ubigeo = a$ubigeo, nombre = a$nombre, estudio = a$ubigeo %in% con_contorno,
         zona = if (a$ubigeo %in% con_contorno) unname(zona_de[[a$ubigeo]]) else NA_character_,
         contorno = a$contorno, centro = round(a$centro, decimales),
         anillos = .tablero_geo_simplificar(a$anillos, tol, decimales))
  })
  orden <- order(!vapply(areas, `[[`, logical(1), "estudio"), vapply(areas, `[[`, "", "ubigeo"))
  list(nivel = zonas$nivel, vista = round(vista, decimales), areas = areas[orden],
       grupos = lapply(zonas$grupos, function(g) list(id = g$id, etiqueta = if (nzchar(g$etiqueta)) g$etiqueta else g$id)))
}

#' Códigos de área propuestos por nombre para las opciones de las preguntas de las zonas
#'
#' Solo las opciones que todavía no tienen ubigeo (dashboard_tablero_geo_sugerencias.R). Una pregunta
#' que la base no trae no propone nada.
#' @return Lista de `{variable, codigo, ubigeo, nombre}`.
#' @keywords internal
.tablero_zonas_sugeridas <- function(fuente, zonas) {
  unlist(lapply(zonas$preguntas, function(p) {
    if (!p$variable %in% names(fuente$data)) return(list())
    lapply(.tablero_geo_sugeridas(fuente, p$variable, zonas$nivel, vapply(p$ambitos, `[[`, "", "codigo")),
           function(s) c(list(variable = p$variable), s))
  }), recursive = FALSE) %||% list()
}
