# Capas del documento del tablero que no son páginas ni bloques (plan del
# Dashboard 2026-11-20, sección 2 y etapa E0): logos, paletas por lista,
# rótulos, preguntas excluidas, formas de los filtros, agrupaciones, territorio,
# filtros fijos de página y de bloque, ítems de una fila de cifras, vistas
# guardadas y recorridos.
#
# Aquí solo se valida la FORMA. Lo que necesita la base (que un código exista,
# que una variable sea de respuesta única, el ubigeo de cada área) lo resuelven
# las etapas que calculan. Lo que sí se comprueba sin la base: que cada vista y
# cada paso apunten a páginas, bloques e ítems del mismo documento y a filtros
# declarados en `cortes`.
#
# Como en dashboard_tablero_modelo.R, un campo que no se conoce FALLA con su
# código; nada se copia a medias.
#
# Cada cosa se nombra por su identificador: un filtro por variable y código, una
# agrupación por los códigos que suma, un área por el código de la categoría y
# su ubigeo, un paso por el id del bloque y del ítem. Ninguna referencia es por
# rótulo ni por posición.

TABLERO_FORMAS_FILTRO <- c("fichas", "segmentado", "desplegable")

# Dígitos del ubigeo del INEI por nivel.
TABLERO_NIVELES_TERRITORIO <- c(departamento = 2L, provincia = 4L, distrito = 6L)

# Código reservado de agrupación: el grupo "Otros". Ningún otro id de
# agrupación puede empezar con guion bajo.
TABLERO_AGRUPACION_OTROS <- "_otros"

# Estilos de lámina de un recorrido: los tres de origen y los formatos de presentación que se sumaron (informe, banda de
# color, titulares grandes, blanco mínimo y alto contraste). `ESTILOS_RECORRIDO` de TypeScript lleva la misma lista.
TABLERO_ESTILOS_RECORRIDO <- c("editorial", "sala", "acento", "informe", "banda", "titular", "minimo", "contraste")
# Paletas de las láminas de un recorrido. "tablero" es la de partida y no se escribe (`PALETAS_RECORRIDO` en TypeScript).
TABLERO_PALETAS_RECORRIDO <- c("tablero", "informe", "azul", "vino", "verde", "pizarra", "sepia", "grafito")
# Formas de la portada, los separadores y el cierre. "clasica" es la de partida y no se escribe (`FORMAS_RECORRIDO`).
TABLERO_FORMAS_RECORRIDO <- c("clasica", "institucional", "centrada", "bloque", "indice", "cifras", "revista")
TABLERO_MAQUETAS <- c("portada", "separador", "cifra", "grafico", "grafico-texto", "comparacion", "mapa",
                      "tres-cifras", "cita", "cierre", "texto", "imagen", "metodologia")
TABLERO_TRANSICIONES <- c("transformar", "fundido", "desplazar")
TABLERO_ANOTACIONES <- c("llamada", "corchete", "referencia")

# Patrón de lámina de un recorrido, con sus valores de partida.
TABLERO_PATRON_DEFECTO <- list(logo = "arriba", estudio = TRUE, fecha = FALSE, numero = TRUE, margen = "normal")

.TABLERO_COLOR_REGEX <- "^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$"

# Lista vacía que se escribe como objeto JSON (`{}`) y no como arreglo.
.tablero_objeto_vacio <- function() stats::setNames(list(), character(0))

#' Un campo opcional que llega como `{}` o `[]` es null
#'
#' El serializador de la API (`.api_serializer()`, plumber_app.R) escribe cada
#' NULL de R como `{}`. Para que lo que da el GET vuelva igual por el PUT, un
#' campo opcional (escalar u objeto) que llega como lista vacía se lee como
#' NULL. Solo se usa en campos que admiten null; un arreglo o un objeto con
#' claves del estudio conserva su vacío.
#' @keywords internal
.tablero_nulo <- function(x) if (is.list(x) && !length(x)) NULL else x

# Lee como NULL los campos opcionales `campos` del objeto `x` que llegan vacíos.
.tablero_nulos_en <- function(x, campos) {
  for (k in intersect(campos, names(x))) x[k] <- list(.tablero_nulo(x[[k]]))
  x
}

# --- Primitivas ------------------------------------------------------------------

#' Falla si el objeto trae una clave fuera de `admitidas`
#' @keywords internal
.tablero_exigir_claves <- function(x, admitidas, que, contexto = list(), code = "E_TABLERO_INVALIDO") {
  ajenas <- setdiff(names(x), admitidas)
  if (length(ajenas)) {
    do.call(.tablero_invalido, c(list(code,
      sprintf("%s trae un campo que no se conoce: '%s'.", que, ajenas[[1]]),
      campo = ajenas[[1]], admitidos = as.list(admitidas)), contexto))
  }
  invisible(TRUE)
}

.tablero_falla <- function(code, mensaje, contexto = list(), ...) {
  do.call(.tablero_invalido, c(list(code, mensaje), list(...), contexto))
}

.tablero_es_texto1 <- function(v) is.character(v) && length(v) == 1L && !is.na(v)

# Objeto con claves que pone el estudio (variables, listas, códigos).
.tablero_objeto_de_claves <- function(x, campo, contexto = list()) {
  if (is.null(x)) return(.tablero_objeto_vacio())
  if (!.tablero_es_objeto(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("'%s' debe ser un objeto.", campo), contexto, campo = campo)
  }
  if (!length(x)) .tablero_objeto_vacio() else x
}

# Lista JSON (arreglo). NULL es la lista vacía.
.tablero_arreglo <- function(x, campo, contexto = list()) {
  if (is.null(x)) return(list())
  if (is.character(x) || is.numeric(x)) x <- as.list(x)
  if (!is.list(x) || (!is.null(names(x)) && length(x))) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("'%s' debe ser una lista.", campo), contexto, campo = campo)
  }
  unname(x)
}

.tablero_opcion <- function(x, admitidas, campo, contexto = list(), nulo = TRUE) {
  if (is.null(x) && nulo) return(NULL)
  if (!.tablero_es_texto1(x) || !x %in% admitidas) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("'%s' tiene un valor que no se conoce: '%s'.", campo, if (.tablero_es_texto1(x)) x else ""),
      contexto, campo = campo, admitidos = as.list(admitidas))
  }
  x
}

.tablero_logico <- function(x, campo, defecto, contexto = list()) {
  if (is.null(x)) return(defecto)
  if (!(is.logical(x) && length(x) == 1L && !is.na(x))) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("'%s' debe ser verdadero o falso.", campo), contexto, campo = campo)
  }
  x
}

.tablero_entero_libre <- function(x, campo, minimo, maximo, contexto = list(), nulo = TRUE) {
  if (is.null(x) && nulo) return(NULL)
  ok <- is.numeric(x) && length(x) == 1L && is.finite(x) && x == round(x) && x >= minimo && x <= maximo
  if (!ok) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("'%s' debe ser un entero entre %s y %s.", campo, format(minimo), format(maximo)),
      contexto, campo = campo)
  }
  as.integer(x)
}

.tablero_texto_requerido <- function(x, campo, max_chars, contexto = list()) {
  out <- if (.tablero_es_texto1(x)) .tablero_texto(x, max_chars) else ""
  if (!nzchar(out)) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("'%s' no puede quedar vacío.", campo), contexto, campo = campo)
  }
  out
}

.tablero_exigir_unicos <- function(ids, que, contexto = list()) {
  if (anyDuplicated(ids)) {
    .tablero_falla("E_TABLERO_ID_DUPLICADO", sprintf("Dos %s tienen el mismo identificador.", que), contexto,
                   ids = as.list(unique(ids[duplicated(ids)])))
  }
  invisible(TRUE)
}

# --- Filtros por código ------------------------------------------------------------

#' Un filtro fijo `{variable, codigo}`. `NULL` es sin filtro. El código se
#' guarda como texto, como en los cortes del resolver.
#' @keywords internal
.tablero_norm_par <- function(x, campo, contexto = list(), vacio_es_nulo = TRUE) {
  if (vacio_es_nulo) x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  mal <- function() {
    .tablero_falla("E_TABLERO_CORTE",
      sprintf("'%s' debe ser un filtro con su variable y el código de la categoría.", campo), contexto, campo = campo)
  }
  if (!.tablero_es_objeto(x) || !length(x)) mal()
  .tablero_exigir_claves(x, c("variable", "codigo"), sprintf("El filtro '%s'", campo), contexto, code = "E_TABLERO_CORTE")
  var <- if (.tablero_es_texto1(x$variable)) trimws(x$variable) else ""
  cod_ok <- length(x$codigo) == 1L && (is.character(x$codigo) || is.numeric(x$codigo)) && !is.na(x$codigo)
  cod <- if (cod_ok) trimws(as.character(x$codigo)) else ""
  if (!nzchar(var) || !nzchar(cod)) mal()
  list(variable = var, codigo = cod)
}

# Hasta dos filtros de variables distintas, todos entre los cortes declarados
# del documento (la misma regla que aplica el resolver al lector).
.tablero_norm_pares_declarados <- function(x, campo, cortes, contexto = list()) {
  pares <- .tablero_arreglo(x, campo, contexto)
  pares <- lapply(pares, .tablero_norm_par, campo = campo, contexto = contexto, vacio_es_nulo = FALSE)
  if (length(pares)) .tablero_corte_declarado(cortes, pares)   # dashboard_tablero_resolver.R
  pares
}

# --- Identidad, paletas, rótulos, excluidas --------------------------------------------

#' Logos del tablero: `[{id, alt}]`
#'
#' `id` es el identificador de un archivo del proyecto (el `file_id` de
#' `files/` en el .pulso). La imagen no vive en el documento.
#' @keywords internal
.tablero_norm_logos <- function(x) {
  logos <- .tablero_arreglo(x, "identidad.logos")
  out <- lapply(logos, function(l) {
    if (!.tablero_es_objeto(l) || !length(l)) {
      .tablero_falla("E_TABLERO_INVALIDO", "Cada logo debe ser un objeto con su id.", campo = "identidad.logos")
    }
    .tablero_exigir_claves(l, c("id", "alt"), "Un logo")
    list(id = .tablero_id(l$id, "un logo"), alt = .tablero_texto(l$alt, 200L))
  })
  .tablero_exigir_unicos(vapply(out, `[[`, "", "id"), "logos")
  out
}

#' Colores por lista de opciones: `{lista: {codigo: "#RRGGBB"}}`
#' @keywords internal
.tablero_norm_paletas <- function(x) {
  x <- .tablero_objeto_de_claves(x, "paletas")
  for (lista in names(x)) {
    colores <- .tablero_objeto_de_claves(x[[lista]], "paletas", list(lista = lista))
    for (cod in names(colores)) {
      v <- colores[[cod]]
      if (!.tablero_es_texto1(v) || !grepl(.TABLERO_COLOR_REGEX, v)) {
        .tablero_falla("E_TABLERO_INVALIDO",
          sprintf("El color del código '%s' en la lista '%s' debe escribirse como #RRGGBB o #RRGGBBAA.", cod, lista),
          lista = lista, codigo = cod)
      }
    }
    x[[lista]] <- colores
  }
  x
}

.tablero_norm_rotulos <- function(x) {
  x <- .tablero_objeto_de_claves(x, "rotulos")
  for (v in names(x)) x[[v]] <- .tablero_texto_requerido(x[[v]], "rotulos", 200L, list(variable = v))
  x
}

.tablero_norm_excluidas <- function(x) .tablero_nombres_variable(x, "excluidas")

#' Preguntas excluidas de un documento
#'
#' Del documento proyectado sobre una base (`.tablero_documento_de_base`) sale su
#' lista plana. Un documento sin proyectar guarda la capa por base: sin saber de
#' qué base se lee, vale la unión de todas (más vale no publicar una pregunta que
#' publicar una excluida).
#' @keywords internal
.tablero_excluidas_de <- function(documento) {
  x <- documento$excluidas
  if (is.null(x) || !length(x)) return(character(0))
  unique(as.character(unlist(x, use.names = FALSE)))
}

#' Forma de cada filtro declarado: fichas, segmentado o desplegable
#' @keywords internal
.tablero_norm_formas <- function(x, variables) {
  x <- .tablero_objeto_de_claves(x, "cortes.formas")
  declaradas <- as.character(unlist(variables))
  for (v in names(x)) {
    if (!v %in% declaradas) {
      .tablero_falla("E_TABLERO_INVALIDO",
        sprintf("'cortes.formas' da forma a '%s', que no es un filtro declarado.", v),
        variable = v, declarados = as.list(declaradas))
    }
    .tablero_opcion(x[[v]], TABLERO_FORMAS_FILTRO, "cortes.formas", list(variable = v), nulo = FALSE)
  }
  x
}

#' `cortes.comparar`: los filtros declarados que el lector puede elegir en "Comparar por"
#'
#' Sin la clave se ofrecen todos (los tableros armados antes de la enmienda del ADR 0151 del
#' 2026-11-27, cuarta); una lista vacía no ofrece ninguno. No decide cifras: queda fuera de la
#' clave de caché (`.tablero_cache_parte_documento`) y del documento publicado.
#' @keywords internal
.tablero_norm_comparar <- function(x, variables) {
  comparar <- .tablero_nombres_variable(x, "cortes.comparar")
  declaradas <- as.character(unlist(variables))
  for (v in as.character(unlist(comparar))) {
    if (!v %in% declaradas) {
      .tablero_falla("E_TABLERO_INVALIDO",
        sprintf("'cortes.comparar' ofrece '%s', que no es un filtro declarado.", v),
        variable = v, declarados = as.list(declaradas))
    }
  }
  comparar
}

#' Filtros que el lector puede elegir en "Comparar por", en el orden de `cortes.variables`
#' @keywords internal
.tablero_cortes_para_comparar <- function(cortes) {
  declaradas <- as.character(unlist(cortes$variables))
  if (is.null(cortes$comparar)) return(declaradas)
  intersect(declaradas, as.character(unlist(cortes$comparar)))
}

# --- Agrupaciones ------------------------------------------------------------------

#' Agrupaciones por variable: `{variable: [{id, etiqueta, codigos[]}]}`
#'
#' Cada grupo suma las opciones que nombra por código. Los ids son únicos dentro
#' de la variable, `_otros` es el único id reservado y un código no puede estar
#' en dos grupos de la misma variable (se contaría dos veces). Que cada código
#' exista en la variable se comprueba al calcular, con la base.
#'
#' Tampoco se rechaza aquí un id igual al código de una opción de la pregunta: este
#' normalizador no tiene la base que lo demuestre y valida igual al leer que al guardar
#' (`.tablero_leer` y `.tablero_guardar`), así que rechazarlo dejaría sin abrir ni guardar un
#' documento que ya lo trae. La tarjeta de diferencias, que sí tiene la base, se abstiene con
#' su motivo (`agrupacion_ambigua`, dashboard_tablero_diferencias_grupos.R).
#' @keywords internal
.tablero_norm_agrupaciones <- function(x) {
  x <- .tablero_objeto_de_claves(x, "agrupaciones")
  for (var in names(x)) {
    ctx <- list(variable = var)
    grupos <- .tablero_arreglo(x[[var]], "agrupaciones", ctx)
    grupos <- lapply(grupos, function(g) {
      if (!.tablero_es_objeto(g) || !length(g)) {
        .tablero_falla("E_TABLERO_INVALIDO", "Cada agrupación debe ser un objeto con id, etiqueta y códigos.", ctx)
      }
      .tablero_exigir_claves(g, c("id", "etiqueta", "codigos"), "Una agrupación", ctx)
      id <- .tablero_id(g$id, "una agrupación", ctx)
      if (startsWith(id, "_") && !identical(id, TABLERO_AGRUPACION_OTROS)) {
        .tablero_falla("E_TABLERO_INVALIDO",
          sprintf("El id '%s' empieza con guion bajo, que está reservado para '%s'.", id, TABLERO_AGRUPACION_OTROS),
          ctx, agrupacion = id)
      }
      codigos <- .tablero_arreglo(g$codigos, "codigos", c(ctx, agrupacion = id))
      ok <- vapply(codigos, function(c) length(c) == 1L && (is.character(c) || is.numeric(c)) && !is.na(c) &&
                     nzchar(trimws(as.character(c))), logical(1))
      if (!length(codigos) || !all(ok)) {
        .tablero_falla("E_TABLERO_INVALIDO", sprintf("La agrupación '%s' necesita la lista de códigos que suma.", id),
                       ctx, agrupacion = id)
      }
      codigos <- trimws(vapply(codigos, as.character, character(1)))
      if (anyDuplicated(codigos)) {
        .tablero_falla("E_TABLERO_INVALIDO", sprintf("La agrupación '%s' repite un código.", id), ctx, agrupacion = id)
      }
      list(id = id, etiqueta = .tablero_texto_requerido(g$etiqueta, "etiqueta", 120L, c(ctx, agrupacion = id)),
           codigos = as.list(codigos))
    })
    .tablero_exigir_unicos(vapply(grupos, `[[`, "", "id"), "agrupaciones de la variable", ctx)
    todos <- unlist(lapply(grupos, `[[`, "codigos"))
    if (anyDuplicated(todos)) {
      .tablero_falla("E_TABLERO_INVALIDO",
        sprintf("El código '%s' de '%s' está en dos agrupaciones.", todos[duplicated(todos)][[1]], var), ctx,
        codigo = todos[duplicated(todos)][[1]])
    }
    x[[var]] <- grupos
  }
  x
}

# --- Escalas confirmadas -------------------------------------------------------------

#' Escalas que el analista confirmó o descartó: `{confirmadas: [list_name], descartadas: [list_name]}`
#'
#' La detección de Analítica solo propone; lo que el tablero trata como escala
#' (promedio, extremos favorable y desfavorable) es lo confirmado aquí, por el
#' `list_name` de la lista de opciones. Ausente o null es las dos listas vacías.
#' Que cada lista exista en el instrumento se comprueba al calcular.
#' @keywords internal
.tablero_norm_escalas <- function(x) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(list(confirmadas = list(), descartadas = list()))
  if (!.tablero_es_objeto(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", "'escalas' debe ser un objeto con las listas confirmadas y descartadas.",
                   campo = "escalas")
  }
  .tablero_exigir_claves(x, c("confirmadas", "descartadas"), "Las escalas")
  nombres <- function(v, campo) {
    v <- .tablero_arreglo(v, campo)
    ok <- vapply(v, function(e) .tablero_es_texto1(e) && nzchar(trimws(e)) && nchar(trimws(e)) <= 64L, logical(1))
    if (!all(ok)) {
      .tablero_falla("E_TABLERO_INVALIDO", sprintf("'%s' debe ser una lista de nombres de listas de opciones.", campo),
                     campo = campo)
    }
    out <- trimws(vapply(v, as.character, character(1)))
    if (anyDuplicated(out)) {
      .tablero_falla("E_TABLERO_INVALIDO", sprintf("'%s' repite la lista '%s'.", campo, out[duplicated(out)][[1]]),
                     campo = campo, lista = out[duplicated(out)][[1]])
    }
    out
  }
  conf <- nombres(x$confirmadas, "escalas.confirmadas")
  desc <- nombres(x$descartadas, "escalas.descartadas")
  ambas <- intersect(conf, desc)
  if (length(ambas)) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("La lista '%s' está a la vez confirmada y descartada como escala.", ambas[[1]]),
      campo = "escalas", lista = ambas[[1]])
  }
  list(confirmadas = as.list(conf), descartadas = as.list(desc))
}

# --- Territorio --------------------------------------------------------------------

#' Variable territorial del estudio: `{variable, nivel, ambitos[{codigo, ubigeo}], zonas?}`
#'
#' Cada área es una categoría de la variable (por su código) con su ubigeo del
#' INEI, que tiene 2, 4 o 6 dígitos según el nivel. `NULL` es un estudio sin
#' variable territorial.
#' @keywords internal
.tablero_norm_territorio <- function(x) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  if (!.tablero_es_objeto(x) || !length(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", "'territorio' debe ser un objeto con variable, nivel y áreas.",
                   campo = "territorio")
  }
  .tablero_exigir_claves(x, c("variable", "nivel", "ambitos", "zonas"), "El territorio")
  var <- if (.tablero_es_texto1(x$variable)) trimws(x$variable) else ""
  if (!nzchar(var)) {
    .tablero_falla("E_TABLERO_INVALIDO", "El territorio necesita su variable.", campo = "territorio.variable")
  }
  nivel <- .tablero_opcion(x$nivel, names(TABLERO_NIVELES_TERRITORIO), "territorio.nivel", nulo = FALSE)
  digitos <- TABLERO_NIVELES_TERRITORIO[[nivel]]
  ambitos <- lapply(.tablero_arreglo(x$ambitos, "territorio.ambitos"), function(a) {
    if (!.tablero_es_objeto(a) || !length(a)) {
      .tablero_falla("E_TABLERO_INVALIDO", "Cada área del territorio debe ser un objeto con código y ubigeo.",
                     campo = "territorio.ambitos")
    }
    .tablero_exigir_claves(a, c("codigo", "ubigeo"), "Un área del territorio")
    par <- .tablero_norm_par(list(variable = var, codigo = a$codigo), "territorio.ambitos")
    ubigeo <- if (.tablero_es_texto1(a$ubigeo)) a$ubigeo else ""
    # Por departamento, una opción también puede ir a una provincia (4 dígitos): el mapa la recorta de su
    # departamento (dashboard_tablero_geo_recorte.R).
    patron <- if (identical(nivel, "departamento")) "^[0-9]{2}([0-9]{2})?$" else sprintf("^[0-9]{%d}$", digitos)
    if (!grepl(patron, ubigeo)) {
      .tablero_falla("E_TABLERO_INVALIDO",
        sprintf("El ubigeo del área '%s' debe tener %d dígitos para el nivel %s.", par$codigo, digitos, nivel),
        codigo = par$codigo, ubigeo = ubigeo, nivel = nivel)
    }
    list(codigo = par$codigo, ubigeo = ubigeo)
  })
  # Un código es una opción: va a un área sola. Un ubigeo sí puede repetirse: varias
  # opciones en una misma área (una capital y el resto de su departamento) se suman en
  # el mapa (dashboard_tablero_geo_areas.R).
  .tablero_exigir_unicos(vapply(ambitos, `[[`, "", "codigo"), "áreas del territorio")
  # Zonas del territorio (dashboard_tablero_zonas.R). Sin declarar, el territorio no lleva la clave.
  zonas <- .tablero_norm_zonas(x$zonas)
  c(list(variable = var, nivel = nivel, ambitos = ambitos), if (!is.null(zonas)) list(zonas = zonas))
}

# --- Ítems de una consulta -----------------------------------------------------------

#' Ítems de una fila de cifras: `[{id, medida, variables, codigo}]`
#' @keywords internal
.tablero_norm_items <- function(x, bloque) {
  ctx <- list(bloque = bloque)
  items <- .tablero_arreglo(x, "items", ctx)
  out <- lapply(items, function(it) {
    if (!.tablero_es_objeto(it) || !length(it)) {
      .tablero_falla("E_TABLERO_CONSULTA", "Cada ítem de la consulta debe ser un objeto con su id y su medida.", ctx)
    }
    .tablero_exigir_claves(it, c("id", "medida", "variables", "codigo"), "Un ítem de la consulta", ctx,
                           code = "E_TABLERO_CONSULTA")
    id <- .tablero_id(it$id, "un ítem", ctx)
    it <- .tablero_nulos_en(it, "codigo")
    medida <- if (.tablero_es_texto1(it$medida)) it$medida else NA_character_
    if (is.na(medida) || !medida %in% TABLERO_MEDIDAS) {
      .tablero_falla("E_TABLERO_MEDIDA",
        sprintf("La medida '%s' del ítem '%s' no existe en el tablero.", if (is.na(medida)) "" else medida, id),
        ctx, item = id, medida = medida, admitidas = as.list(TABLERO_MEDIDAS))
    }
    cod <- it$codigo
    cod_ok <- is.null(cod) || (length(cod) == 1L && (is.character(cod) || is.numeric(cod)) && !is.na(cod) &&
                                 nzchar(trimws(as.character(cod))))
    if (!cod_ok) {
      .tablero_falla("E_TABLERO_CONSULTA", sprintf("El código del ítem '%s' debe ser un texto.", id), ctx, item = id)
    }
    list(id = id, medida = medida,
         variables = .tablero_nombres_variable(it$variables, "variables", c(ctx, item = id)),
         codigo = if (is.null(cod)) NULL else trimws(as.character(cod)))
  })
  .tablero_exigir_unicos(vapply(out, `[[`, "", "id"), "ítems del bloque", ctx)
  out
}

# --- Vistas y recorridos ---------------------------------------------------------------

.tablero_exigir_pagina <- function(pagina, ids_paginas, contexto) {
  if (!is.null(pagina) && !pagina %in% ids_paginas) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("La página '%s' no existe en el tablero.", pagina), contexto,
                   pagina = pagina)
  }
  invisible(TRUE)
}

#' Vistas guardadas: `[{id, nombre, pagina, filtro[]}]`
#' @keywords internal
.tablero_norm_vistas <- function(x, paginas, cortes) {
  ids_paginas <- vapply(paginas, `[[`, "", "id")
  vistas <- lapply(.tablero_arreglo(x, "vistas"), function(v) {
    if (!.tablero_es_objeto(v) || !length(v)) {
      .tablero_falla("E_TABLERO_INVALIDO", "Cada vista debe ser un objeto con id, nombre, página y filtros.",
                     campo = "vistas")
    }
    .tablero_exigir_claves(v, c("id", "nombre", "pagina", "filtro"), "Una vista")
    id <- .tablero_id(v$id, "una vista")
    ctx <- list(vista = id)
    pagina <- .tablero_id(v$pagina, "la página de la vista", ctx)
    .tablero_exigir_pagina(pagina, ids_paginas, ctx)
    list(id = id, nombre = .tablero_texto(v$nombre, 120L), pagina = pagina,
         filtro = .tablero_norm_pares_declarados(v$filtro, "filtro", cortes, ctx))
  })
  .tablero_exigir_unicos(vapply(vistas, `[[`, "", "id"), "vistas")
  vistas
}

.tablero_norm_patron <- function(x, contexto) {
  if (is.null(x)) return(TABLERO_PATRON_DEFECTO)
  if (!.tablero_es_objeto(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", "El patrón de lámina debe ser un objeto.", contexto, campo = "patron")
  }
  .tablero_exigir_claves(x, names(TABLERO_PATRON_DEFECTO), "El patrón de lámina", contexto)
  d <- TABLERO_PATRON_DEFECTO
  list(logo = .tablero_opcion(x$logo %||% d$logo, c("arriba", "abajo", "ninguno"), "patron.logo", contexto),
       estudio = .tablero_logico(x$estudio, "patron.estudio", d$estudio, contexto),
       fecha = .tablero_logico(x$fecha, "patron.fecha", d$fecha, contexto),
       numero = .tablero_logico(x$numero, "patron.numero", d$numero, contexto),
       margen = .tablero_opcion(x$margen %||% d$margen, c("normal", "amplio"), "patron.margen", contexto))
}

#' Recorridos: `[{id, nombre, estilo, paleta?, forma?, elaborado_por?, por_encargo_de?, patron, publicar, graficos[], pasos[]}]`
#'
#' `publicar` (verdadero por defecto) dice si el recorrido viaja con el tablero publicado; uno que no
#' viaja sigue en la app para presentarlo (`.tablero_documento_a_publicar`, dashboard_tablero_paquete.R).
#' Cada paso es una escena (dashboard_tablero_escenas.R); una lámina guardada antes se
#' lee como escena (dashboard_tablero_escenas_migrar.R). Los gráficos propios de un
#' recorrido tienen ids únicos en todo el documento, junto con los bloques de las páginas.
#' @keywords internal
.tablero_norm_recorridos <- function(x, paginas, cortes, logos = list()) {
  crudos <- .tablero_arreglo(x, "recorridos")
  for (r in crudos) {
    if (!.tablero_es_objeto(r) || !length(r)) {
      .tablero_falla("E_TABLERO_INVALIDO", "Cada recorrido debe ser un objeto con su id y sus pasos.",
                     campo = "recorridos")
    }
  }
  ids <- vapply(crudos, function(r) .tablero_id(r$id, "un recorrido"), "")
  .tablero_exigir_unicos(ids, "recorridos")
  graficos <- stats::setNames(lapply(seq_along(crudos), function(i) {
    .tablero_exigir_claves(crudos[[i]], TABLERO_CLAVES_RECORRIDO, "Un recorrido", list(recorrido = ids[[i]]))
    .tablero_norm_graficos_propios(crudos[[i]]$graficos, ids[[i]])   # dashboard_tablero_escenas.R
  }), ids)
  # Un id de gráfico propio no repite el de un bloque de página ni el de otro gráfico.
  todos <- c(unlist(lapply(paginas, function(p) vapply(p$bloques, `[[`, "", "id")), use.names = FALSE),
             unlist(lapply(graficos, function(g) vapply(g, `[[`, "", "id")), use.names = FALSE))
  .tablero_exigir_unicos(todos, "bloques o gráficos de recorrido")
  ref <- list(indice = .tablero_escenas_indice(paginas, graficos), ids_paginas = vapply(paginas, `[[`, "", "id"),
              cortes = cortes, ids_logos = vapply(logos, `[[`, "", "id"))
  lapply(seq_along(crudos), function(i) {
    r <- crudos[[i]]
    id <- ids[[i]]
    ctx <- list(recorrido = id)
    pasos <- lapply(.tablero_arreglo(r$pasos, "pasos", ctx), function(p) {
      ctx_p <- c(ctx, paso = if (.tablero_es_objeto(p) && .tablero_es_texto1(p$id)) p$id else NA_character_)
      if (.tablero_paso_es_lamina(p, ctx_p)) p <- .tablero_lamina_a_escena(p, ref$indice, id)   # dashboard_tablero_escenas_migrar.R
      .tablero_norm_escena(p, ref, id)
    })
    .tablero_exigir_unicos(vapply(pasos, `[[`, "", "id"), "escenas del recorrido", ctx)
    paleta <- .tablero_opcion(r$paleta %||% "tablero", TABLERO_PALETAS_RECORRIDO, "paleta", ctx)
    forma <- .tablero_opcion(r$forma %||% "clasica", TABLERO_FORMAS_RECORRIDO, "forma", ctx)
    c(list(id = id, nombre = .tablero_texto(r$nombre, 120L),
           estilo = .tablero_opcion(r$estilo %||% "editorial", TABLERO_ESTILOS_RECORRIDO, "estilo", ctx)),
      # La de partida no se escribe: un documento sin paleta y uno con "tablero" quedan iguales.
      if (!identical(paleta, "tablero")) list(paleta = paleta),
      if (!identical(forma, "clasica")) list(forma = forma),
      # Créditos de la portada ("Elaborado por", "Por encargo de"): ausentes heredan del tablero; un "" guardado
      # oculta el crédito y se conserva (frontend modelo/creditosDeRecorrido.ts).
      Filter(Negate(is.null), list(
        elaborado_por = if (!is.null(r$elaborado_por)) trimws(.tablero_texto(r$elaborado_por, 160L)),
        por_encargo_de = if (!is.null(r$por_encargo_de)) trimws(.tablero_texto(r$por_encargo_de, 160L)))),
      list(patron = .tablero_norm_patron(r$patron, ctx),
           publicar = .tablero_logico(r$publicar, "publicar", TRUE, ctx),
           graficos = graficos[[i]],
           pasos = pasos))
  })
}

# --- Tope de variables de un bloque ----------------------------------------------------

#' Un bloque no suma más de dos variables entre el filtro fijo de su página, su
#' filtro fijo y el segmento del cruce (ADR 0151 §7). Es estático, así que se
#' comprueba al guardar; el filtro del lector lo controla el resolver.
#' @keywords internal
.tablero_exigir_tope_variables <- function(bloques, filtro_pagina, pagina) {
  for (b in bloques) {
    q <- b$consulta
    if (is.null(q)) next
    # Los dos filtros fijos sobre la misma pregunta: o repiten la categoría o se contradicen.
    if (!is.null(filtro_pagina) && !is.null(q$filtro) && identical(filtro_pagina$variable, q$filtro$variable) &&
        !identical(filtro_pagina$codigo, q$filtro$codigo)) {
      .tablero_falla("E_TABLERO_CORTE",
        sprintf("El filtro del bloque '%s' y el de su página usan '%s' con categorías distintas.",
                b$id, q$filtro$variable),
        list(pagina = pagina, bloque = b$id), variable = q$filtro$variable,
        codigos = list(filtro_pagina$codigo, q$filtro$codigo))
    }
    # El segmento cuenta aparte del filtro, como en el resolver (`.tablero_corte_efectivo`).
    vars <- c(unique(c(filtro_pagina$variable, q$filtro$variable)), q$cruce)
    if (length(vars) > 2L) {
      .tablero_falla("E_TABLERO_CORTE",
        sprintf("El bloque '%s' suma %d variables entre el filtro de la página, su filtro y el segmento del cruce; el tope es 2.",
                b$id, length(vars)),
        list(pagina = pagina, bloque = b$id), variables = as.list(vars))
    }
  }
  invisible(TRUE)
}

#' La imagen de un bloque Imagen es uno de los logos del tablero
#'
#' `aspecto.imagen` de un bloque `imagen` es el id de un logo de
#' `identidad.logos` (el `file_id` de la imagen registrada, dashboard_tablero_imagenes.R),
#' o falta o es null si el bloque todavía no tiene imagen. Así el paquete, que
#' copia los logos a `recursos/`, lleva toda imagen que el documento muestra. El
#' texto alternativo es el del logo.
#' @keywords internal
.tablero_exigir_imagen_de_bloques <- function(paginas, logos = list()) {
  ids_logos <- vapply(logos, `[[`, "", "id")
  for (p in paginas) for (b in p$bloques) {
    if (!identical(b$tipo, "imagen")) next
    imagen <- b$aspecto$imagen
    if (is.null(imagen)) next
    if (!.tablero_es_texto1(imagen) || !imagen %in% ids_logos) {
      .tablero_falla("E_TABLERO_INVALIDO",
        sprintf("La imagen del bloque '%s' no es uno de los logos del tablero.", b$id),
        list(pagina = p$id, bloque = b$id), campo = "aspecto.imagen",
        imagen = if (.tablero_es_texto1(imagen)) imagen else NA_character_, logos = as.list(ids_logos))
    }
  }
  invisible(TRUE)
}
