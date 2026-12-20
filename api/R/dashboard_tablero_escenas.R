# Escenas de los recorridos del tablero (ADR 0151, enmienda del 2026-11-22;
# contrato de escenas, secciones 1 y 2.1).
#
# Un paso de recorrido es una ESCENA:
#
#   id, clase            clase de la lista cerrada (portada, separador, cierre,
#                        metodología, texto, imagen) en una escena sin bloques, o null
#   encuadre             {pagina, bloques[{bloque, lado, filtro[], forma, item, tramo,
#                        comparar_forma, comparar_grupos}], principal}
#                        `comparar_forma` y `comparar_grupos`: la forma y los grupos elegidos
#                        del gráfico comparado, o null (la automática y los de partida;
#                        dashboard_tablero_escenas_comparar.R)
#   composicion          reparto de las entradas del encuadre (`TABLERO_COMPOSICIONES`)
#   division, antetitulo, titular, subtitulo, apoyo, puntos, alinear, lectura (antetitulo y subtitulo: R6)
#   elementos[]          capa de presentación: cifra, anotación, cita, imagen y forma
#   estado               {filtro[], resaltada, comparar, diferencias}
#                        `diferencias`: null o la tarjeta de diferencias guardada,
#                        {bloque, lado, variable, codigo, por, otra}
#                        (dashboard_tablero_escenas_diferencias.R)
#   movimiento           {llegada, por_partes, segundos}
#   saltar_sin_cifra, nota (la nota del expositor no viaja al paquete)
#
# Un recorrido tiene además sus gráficos propios (`recorridos[].graficos[]`): bloques sin
# posición cuyo id vive en el mismo espacio que los bloques de las páginas.
#
# Aquí solo se valida la forma y las referencias dentro del documento; lo que necesita
# la base (que un código exista, que "comparar por" se pueda calcular) son avisos de la
# revisión (dashboard_tablero_escenas_revision.R). Una lámina guardada antes de las
# escenas se lee con dashboard_tablero_escenas_migrar.R. Todo se nombra por id: bloque,
# ítem, logo, opción. Ningún campo desconocido se copia a medias: falla con su código.

TABLERO_CLASES_ESCENA <- c("portada", "separador", "cierre", "metodologia", "texto", "imagen")

# Composiciones y su número de entradas. `pagina` admite cualquier número (NA).
TABLERO_COMPOSICIONES <- c("uno-texto" = 1L, "uno-ancho" = 1L, "dos-lado" = 2L, "dos-sobre" = 2L,
                           "dos-principal" = 2L, "tres-principal" = 3L, "tres-fila" = 3L,
                           "cuatro-rejilla" = 4L, "cuatro-principal" = 4L, "pagina" = NA_integer_,
                           "comparacion" = 2L)
TABLERO_COMPOSICIONES_CON_DIVISION <- c("uno-texto", "dos-principal", "tres-principal", "cuatro-principal")
TABLERO_ELEMENTOS_ESCENA <- c("cifra", "anotacion", "cita", "imagen", "forma")
TABLERO_LLEGADAS <- c("viaje", "fundido")
TABLERO_FORMAS_ENTRADA <- c("cifra", "cifras", "burbujas")
# Formas que se guardan de un gráfico comparado ("Ver como", `FORMAS_COMPARAR` del editor).
# `calorGirado` se guarda como "calor": la orientación sale de la geometría.
TABLERO_FORMAS_COMPARAR <- c("donas", "pegadas", "puntos", "apiladas", "calor", "tabla", "cifras", "lista",
                             "superpuestas", "paneles")
TABLERO_VISTAS_CIFRA <- c("numero", "pictograma")
TABLERO_LUGARES_ELEMENTO <- c("texto", "franja")
TABLERO_FIGURAS <- c("rectangulo", "elipse", "linea", "flecha")
TABLERO_COLORES_FORMA <- c("acento", "texto", "tenue")
TABLERO_MAX_ELEMENTOS <- 12L
TABLERO_MAX_ENTRADAS <- 4L
# Id de página reservado: carpeta de los recorridos en el paquete (`datos/_recorridos/`).
TABLERO_PAGINA_RESERVADA <- "_recorridos"
# Clases de escena que muestran la ficha técnica del estudio.
TABLERO_CLASES_CON_FICHA <- c("cierre", "metodologia")

TABLERO_CLAVES_RECORRIDO <- c("id", "nombre", "estilo", "paleta", "forma", "elaborado_por", "por_encargo_de", "patron", "publicar", "graficos", "pasos")
.TABLERO_CLAVES_ESCENA <- c("id", "clase", "encuadre", "composicion", "division", "antetitulo", "titular", "subtitulo", "apoyo", "puntos",
                            "alinear", "lectura", "elementos", "estado", "movimiento", "saltar_sin_cifra", "nota")
.TABLERO_CLAVES_ENCUADRE <- c("pagina", "bloques", "principal")
.TABLERO_CLAVES_ENTRADA <- c("bloque", "lado", "filtro", "forma", "item", "tramo", "comparar_forma", "comparar_grupos")
.TABLERO_CLAVES_ESTADO <- c("filtro", "resaltada", "comparar", "diferencias")
# Tarjeta de diferencias de una escena (contrato E3, 21.1). La lee también el test de
# paridad de TypeScript (`CLAVES_DIFERENCIAS` de normalizarEscena.ts).
.TABLERO_CLAVES_DIFERENCIAS <- c("bloque", "lado", "variable", "codigo", "por", "otra")
.TABLERO_CLAVES_MOVIMIENTO <- c("llegada", "por_partes", "segundos")
.TABLERO_CLAVES_CAJA <- c("x", "y", "ancho", "alto")
.TABLERO_CLAVES_GRAFICO_PROPIO <- c("id", "tipo", "consulta", "aspecto", "interaccion")
.TABLERO_CLAVES_ELEMENTO <- list(
  cifra = c("id", "tipo", "bloque", "lado", "codigo", "item", "vista", "texto", "lugar"),
  anotacion = c("id", "tipo", "bloque", "lado", "estilo", "ancla", "ancla_fin", "texto", "dx", "dy"),
  cita = c("id", "tipo", "texto", "autor", "lugar"),
  imagen = c("id", "tipo", "imagen", "alt", "caja"),
  forma = c("id", "tipo", "figura", "color", "caja"))

# Tipos de bloque que admite cada forma de una entrada. `cifra`: los que tienen una
# cifra principal o son una cifra (la regla de `encaja("cifra")` del editor).
.tablero_tipos_por_forma <- function() {
  list(cifra = c("cifra", "hallazgo", "fila_cifras", "barras", "ranking", "dona", "multiple"),
       cifras = "fila_cifras",
       burbujas = TABLERO_TIPOS_MAPA)   # dashboard_tablero_geo.R
}

# Tipos de bloque sin datos: no pueden ser gráfico propio (`SIN_DATOS` del visor).
.tablero_tipos_sin_datos <- function() .TABLERO_VISOR_SIN_DATOS   # dashboard_tablero_paquete.R

# --- Índice de bloques que una escena puede nombrar --------------------------------------

#' Índice id -> {bloque, pagina, recorrido} de los bloques de página y de los gráficos propios
#' @keywords internal
.tablero_escenas_indice <- function(paginas, graficos_por_recorrido = list()) {
  out <- list()
  for (p in paginas) for (b in p$bloques) out[[b$id]] <- list(bloque = b, pagina = p$id, recorrido = NULL)
  for (rid in names(graficos_por_recorrido)) for (g in graficos_por_recorrido[[rid]]) {
    out[[g$id]] <- list(bloque = g, pagina = NULL, recorrido = rid)
  }
  out
}

# --- Gráficos propios ------------------------------------------------------------------------

#' Un gráfico propio del recorrido: `{id, tipo, consulta, aspecto, interaccion}`
#' @keywords internal
.tablero_norm_grafico_propio <- function(x, recorrido) {
  ctx <- list(recorrido = recorrido)
  if (!.tablero_es_objeto(x) || !length(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", "Cada gráfico del recorrido debe ser un objeto con su id, tipo y consulta.", ctx)
  }
  id <- .tablero_id(x$id, "un gráfico del recorrido", ctx)
  ctx <- c(ctx, grafico = id)
  .tablero_exigir_claves(x, .TABLERO_CLAVES_GRAFICO_PROPIO, "Un gráfico del recorrido", ctx)
  tipo <- if (.tablero_es_texto1(x$tipo)) x$tipo else NA_character_
  if (is.na(tipo) || !tipo %in% TABLERO_TIPOS_BLOQUE) {
    .tablero_falla("E_TABLERO_TIPO_BLOQUE",
      sprintf("El tipo de bloque '%s' no existe en el tablero.", if (is.na(tipo)) "" else tipo), ctx,
      bloque = id, tipo = tipo, admitidos = as.list(TABLERO_TIPOS_BLOQUE))
  }
  if (tipo %in% .tablero_tipos_sin_datos()) {
    .tablero_falla("E_TABLERO_TIPO_BLOQUE",
      sprintf("Un gráfico del recorrido muestra datos: el tipo '%s' no tiene cifras.", tipo), ctx,
      bloque = id, tipo = tipo)
  }
  consulta <- .tablero_norm_consulta(x$consulta, id)
  if (is.null(consulta)) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("El gráfico '%s' del recorrido necesita su consulta.", id), ctx,
                   bloque = id, campo = "consulta")
  }
  list(id = id, tipo = tipo, consulta = consulta,
       aspecto = .tablero_objeto_libre(x$aspecto, "aspecto", ctx),
       interaccion = .tablero_objeto_libre(x$interaccion, "interaccion", ctx))
}

#' Gráficos propios de un recorrido, con el tope de dos variables de cada uno
#' @keywords internal
.tablero_norm_graficos_propios <- function(x, recorrido) {
  graficos <- lapply(.tablero_arreglo(x, "graficos", list(recorrido = recorrido)), .tablero_norm_grafico_propio,
                     recorrido = recorrido)
  .tablero_exigir_tope_variables(graficos, NULL, recorrido)   # dashboard_tablero_modelo_capas.R
  graficos
}

# --- Partes de una escena ----------------------------------------------------------------

.tablero_escena_objeto <- function(x, claves, que, contexto) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(list())
  if (!.tablero_es_objeto(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("%s debe ser un objeto.", que), contexto)
  }
  .tablero_exigir_claves(x, claves, que, contexto)
  x
}

# ¿Es el código de una opción? Texto o número, no vacío.
.tablero_es_codigo_opcion <- function(v) {
  length(v) == 1L && (is.character(v) || is.numeric(v)) && !is.na(v) && nzchar(trimws(as.character(v)))
}

# ¿Es el nombre de una variable? Texto sin espacios de 128 caracteres o menos.
.tablero_es_nombre_variable <- function(v) {
  .tablero_es_texto1(v) && nzchar(trimws(v)) && nchar(trimws(v)) <= 128L && !grepl("\\s", trimws(v))
}

.tablero_escena_codigo <- function(v, campo, contexto) {
  v <- .tablero_nulo(v)
  if (is.null(v)) return(NULL)
  ok <- .tablero_es_codigo_opcion(v)
  if (!ok) .tablero_falla("E_TABLERO_INVALIDO", sprintf("'%s' debe ser el código de una opción.", campo), contexto,
                          campo = campo)
  trimws(as.character(v))
}

.tablero_escena_caja <- function(x, campo, contexto, nulo) {
  x <- .tablero_nulo(x)
  if (is.null(x)) {
    if (nulo) return(NULL)
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("'%s' necesita su lugar en la escena (x, y, ancho y alto).", campo),
                   contexto, campo = campo)
  }
  if (!.tablero_es_objeto(x)) .tablero_falla("E_TABLERO_INVALIDO", sprintf("'%s' debe ser un objeto.", campo), contexto,
                                             campo = campo)
  .tablero_exigir_claves(x, .TABLERO_CLAVES_CAJA, sprintf("'%s'", campo), contexto)
  for (k in .TABLERO_CLAVES_CAJA) {
    v <- x[[k]]
    if (!(is.numeric(v) && length(v) == 1L && is.finite(v) && v >= 0 && v <= 1)) {
      .tablero_falla("E_TABLERO_INVALIDO", sprintf("'%s.%s' debe ser una fracción entre 0 y 1.", campo, k), contexto,
                     campo = paste0(campo, ".", k))
    }
  }
  x[.TABLERO_CLAVES_CAJA]
}

# Filtros de una entrada: los de la escena más los propios; uno propio sobre la misma
# pregunta reemplaza al de la escena (`filtrosDelLado` del editor).
.tablero_filtros_del_lado <- function(comunes, propios) {
  vars <- vapply(propios, `[[`, "", "variable")
  c(Filter(function(f) !f$variable %in% vars, comunes), propios)
}

.tablero_norm_tramo <- function(tramo, contexto) {
  tramo <- .tablero_nulo(tramo)
  if (is.null(tramo)) return(NULL)
  tramo <- .tablero_arreglo(tramo, "tramo", contexto)
  d <- if (length(tramo) == 2L) .tablero_entero_libre(tramo[[1]], "tramo", 0, 10000, contexto) else NULL
  h <- if (length(tramo) == 2L) .tablero_entero_libre(tramo[[2]], "tramo", 1, 10000, contexto) else NULL
  if (is.null(d) || is.null(h) || h <= d) {
    .tablero_falla("E_TABLERO_INVALIDO", "'tramo' debe ser [desde, hasta], con hasta mayor que desde.", contexto,
                   campo = "tramo")
  }
  list(d, h)
}

# Una entrada del encuadre: el bloque existe en la página del encuadre o entre los
# gráficos propios de este recorrido; forma, ítem y tramo corresponden a su tipo.
.tablero_norm_entrada <- function(x, pagina, indice, cortes, recorrido, contexto) {
  if (!.tablero_es_objeto(x) || !length(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", "Cada bloque del encuadre debe ser un objeto con su id.", contexto)
  }
  .tablero_exigir_claves(x, .TABLERO_CLAVES_ENTRADA, "Un bloque del encuadre", contexto)
  x <- .tablero_nulos_en(x, c("lado", "forma", "item", "tramo", "comparar_forma", "comparar_grupos"))
  bloque <- .tablero_id(x$bloque, "el bloque del encuadre", contexto)
  info <- indice[[bloque]]
  propio <- !is.null(info) && identical(info$recorrido, recorrido)
  en_pagina <- !is.null(info) && is.null(info$recorrido) && !is.null(pagina) && identical(info$pagina, pagina)
  if (!propio && !en_pagina) {
    donde <- if (is.null(info)) "no existe en el tablero"
             else if (!is.null(info$recorrido)) sprintf("es un gráfico del recorrido '%s'", info$recorrido)
             else if (is.null(pagina)) sprintf("está en la página '%s' y la escena no tiene página", info$pagina)
             else sprintf("está en la página '%s', no en '%s'", info$pagina, pagina)
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("El bloque '%s' %s.", bloque, donde), contexto,
                   bloque = bloque, pagina = pagina %||% NA_character_)
  }
  b <- info$bloque
  ctx <- c(contexto, bloque = bloque)
  forma <- .tablero_opcion(x$forma, TABLERO_FORMAS_ENTRADA, "forma", ctx)
  if (!is.null(forma) && !b$tipo %in% .tablero_tipos_por_forma()[[forma]]) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("El bloque '%s' es de tipo '%s' y no se puede mostrar como '%s'.", bloque, b$tipo, forma), ctx,
      campo = "forma", forma = forma, tipo = b$tipo)
  }
  item <- if (is.null(x$item)) NULL else .tablero_id(x$item, "el ítem del encuadre", ctx)
  items <- vapply(b$consulta$items %||% list(), `[[`, "", "id")
  if (!is.null(item) && !(identical(forma, "cifra") && identical(b$tipo, "fila_cifras") && item %in% items)) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("El ítem '%s' no es una cifra del bloque '%s' mostrado como cifra.", item, bloque), ctx,
      campo = "item", item = item)
  }
  tramo <- .tablero_norm_tramo(x$tramo, ctx)
  if (!is.null(tramo) && !identical(b$tipo, "escala")) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("'tramo' solo se usa en una escala y '%s' es de tipo '%s'.", bloque, b$tipo),
                   ctx, campo = "tramo")
  }
  list(bloque = bloque, lado = .tablero_opcion(x$lado, c("a", "b"), "lado", ctx),
       filtro = .tablero_norm_pares_declarados(x$filtro, "filtro", cortes, ctx),
       forma = forma, item = item, tramo = tramo,
       comparar_forma = .tablero_opcion(x$comparar_forma, TABLERO_FORMAS_COMPARAR, "encuadre.bloques.comparar_forma", ctx),
       comparar_grupos = .tablero_norm_comparar_grupos(x$comparar_grupos, ctx))
}

# Grupos guardados de un gráfico comparado: de 2 a 12 códigos distintos, o NULL. Si existen
# en la pregunta de comparar lo dice la revisión (`comparar_grupos_no_aplica`).
.tablero_norm_comparar_grupos <- function(x, contexto) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  campo <- "encuadre.bloques.comparar_grupos"
  falla <- function(m) .tablero_falla("E_TABLERO_INVALIDO", m, contexto, campo = campo)
  if (!is.list(x) && !is.character(x) && !is.numeric(x)) falla("'comparar_grupos' debe ser una lista de códigos.")
  if (is.list(x) && !is.null(names(x))) falla("'comparar_grupos' debe ser una lista de códigos.")
  x <- as.list(x)
  if (!all(vapply(x, .tablero_es_codigo_opcion, logical(1)))) {
    falla("Cada grupo de 'comparar_grupos' debe ser el código de una opción.")
  }
  codigos <- vapply(x, function(v) trimws(as.character(v)), "")
  if (anyDuplicated(codigos)) falla(sprintf("El grupo '%s' está dos veces en 'comparar_grupos'.", codigos[duplicated(codigos)][[1]]))
  if (length(codigos) < 2L || length(codigos) > TABLERO_MAX_GRUPOS_COMPARAR) {
    falla(sprintf("'comparar_grupos' lleva de 2 a %d grupos y trae %d.", TABLERO_MAX_GRUPOS_COMPARAR, length(codigos)))
  }
  as.list(codigos)
}

.tablero_norm_encuadre <- function(x, ids_paginas, indice, cortes, recorrido, contexto) {
  x <- .tablero_escena_objeto(x, .TABLERO_CLAVES_ENCUADRE, "El encuadre de la escena", contexto)
  x <- .tablero_nulos_en(x, c("pagina", "principal"))
  pagina <- if (is.null(x$pagina)) NULL else .tablero_id(x$pagina, "la página del encuadre", contexto)
  .tablero_exigir_pagina(pagina, ids_paginas, contexto)
  bloques <- lapply(.tablero_arreglo(x$bloques, "encuadre.bloques", contexto), .tablero_norm_entrada,
                    pagina = pagina, indice = indice, cortes = cortes, recorrido = recorrido, contexto = contexto)
  principal <- if (is.null(x$principal)) NULL else .tablero_id(x$principal, "el bloque principal", contexto)
  if (!is.null(principal) && !principal %in% vapply(bloques, `[[`, "", "bloque")) {
    .tablero_falla("E_TABLERO_INVALIDO", sprintf("El bloque principal '%s' no está en el encuadre.", principal),
                   contexto, campo = "principal", bloque = principal)
  }
  list(pagina = pagina, bloques = bloques, principal = principal)
}

# Reglas entre clase, composición y entradas (contrato de escenas, 1.3 y 1.4).
.tablero_exigir_composicion <- function(clase, composicion, encuadre, division, contexto) {
  n <- length(encuadre$bloques)
  if (!is.null(clase) && (n > 0L || !is.null(composicion))) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("Una escena de clase '%s' no lleva bloques ni composición.", clase), contexto,
      clase = clase, composicion = composicion %||% NA_character_, entradas = n)
  }
  if (is.null(clase) && is.null(composicion)) {
    .tablero_falla("E_TABLERO_INVALIDO", "La escena necesita su clase o la composición de sus bloques.", contexto,
                   campo = "composicion", entradas = n)
  }
  if (!is.null(division) && !isTRUE(composicion %in% TABLERO_COMPOSICIONES_CON_DIVISION)) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("'division' solo se usa en las composiciones %s.", paste(TABLERO_COMPOSICIONES_CON_DIVISION, collapse = ", ")),
      contexto, campo = "division", composicion = composicion %||% NA_character_)
  }
  if (is.null(composicion)) return(invisible(TRUE))
  esperadas <- TABLERO_COMPOSICIONES[[composicion]]
  if (identical(composicion, "pagina")) {
    if (is.null(encuadre$pagina)) {
      .tablero_falla("E_TABLERO_INVALIDO", "La vista general de una página necesita la página del encuadre.", contexto,
                     composicion = composicion, entradas = n)
    }
  } else if (n != esperadas) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("La composición '%s' lleva %d %s y el encuadre tiene %d.", composicion, esperadas,
              if (esperadas == 1L) "bloque" else "bloques", n), contexto,
      composicion = composicion, entradas = n)
  }
  ids <- vapply(encuadre$bloques, `[[`, "", "bloque")
  lados <- vapply(encuadre$bloques, function(e) e$lado %||% NA_character_, "")
  if (identical(composicion, "comparacion")) {
    if (anyNA(lados) || !setequal(lados, c("a", "b"))) {
      .tablero_falla("E_TABLERO_INVALIDO", "Una comparación lleva un bloque en el lado 'a' y otro en el lado 'b'.",
                     contexto, composicion = composicion, campo = "lado")
    }
  } else {
    if (anyDuplicated(ids)) {
      .tablero_falla("E_TABLERO_INVALIDO",
        sprintf("El bloque '%s' está dos veces en el encuadre: solo una comparación repite un bloque.", ids[duplicated(ids)][[1]]),
        contexto, composicion = composicion, bloque = ids[duplicated(ids)][[1]])
    }
    if (any(!is.na(lados))) {
      .tablero_falla("E_TABLERO_INVALIDO", "Solo una comparación tiene lados.", contexto, composicion = composicion,
                     campo = "lado")
    }
    if (any(vapply(encuadre$bloques, function(e) length(e$filtro) > 0L, logical(1)))) {
      .tablero_falla("E_TABLERO_INVALIDO", "Solo una comparación lleva un filtro por bloque; usa el filtro de la escena.",
                     contexto, composicion = composicion, campo = "filtro")
    }
  }
  invisible(TRUE)
}

.tablero_norm_estado <- function(x, cortes, contexto) {
  x <- .tablero_escena_objeto(x, .TABLERO_CLAVES_ESTADO, "El estado de la escena", contexto)
  comparar <- .tablero_nulo(x$comparar)
  if (!is.null(comparar)) {
    ok <- .tablero_es_nombre_variable(comparar)
    if (!ok) .tablero_falla("E_TABLERO_INVALIDO", "'comparar' debe ser el nombre de una variable.", contexto,
                            campo = "estado.comparar")
    comparar <- trimws(comparar)
  }
  list(filtro = .tablero_norm_pares_declarados(x$filtro, "estado.filtro", cortes, contexto),
       resaltada = .tablero_escena_codigo(x$resaltada, "estado.resaltada", contexto),
       comparar = comparar,
       # Sin la clave se lee null: un documento anterior no migra (dashboard_tablero_escenas_diferencias.R).
       diferencias = .tablero_norm_diferencias(x$diferencias, contexto))
}

.tablero_norm_movimiento <- function(x, contexto) {
  x <- .tablero_escena_objeto(x, .TABLERO_CLAVES_MOVIMIENTO, "El movimiento de la escena", contexto)
  x <- .tablero_nulos_en(x, .TABLERO_CLAVES_MOVIMIENTO)
  list(llegada = .tablero_opcion(x$llegada, TABLERO_LLEGADAS, "movimiento.llegada", contexto),
       por_partes = if (is.null(x$por_partes)) NULL else .tablero_logico(x$por_partes, "movimiento.por_partes", NULL, contexto),
       segundos = .tablero_entero_libre(x$segundos, "movimiento.segundos", 2, 120, contexto))
}

# La entrada del encuadre que nombra un elemento cifra o anotación (bloque y, en una
# comparación, lado).
.tablero_elemento_entrada <- function(el, encuadre, comparacion, contexto) {
  bloque <- .tablero_id(el$bloque, "el bloque del elemento", contexto)
  lado <- .tablero_opcion(el$lado, c("a", "b"), "lado", contexto)
  hay <- Filter(function(e) identical(e$bloque, bloque) && (!comparacion || identical(e$lado, lado)), encuadre$bloques)
  if (!length(hay) || (!comparacion && !is.null(lado)) || (comparacion && is.null(lado))) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("El elemento se ancla en el bloque '%s'%s, que no está en el encuadre de la escena.", bloque,
              if (is.null(lado)) "" else sprintf(" del lado '%s'", lado)),
      contexto, bloque = bloque, lado = lado %||% NA_character_)
  }
  list(bloque = bloque, lado = lado, entrada = hay[[1]])
}

.tablero_norm_elemento <- function(x, encuadre, comparacion, indice, ids_logos, contexto) {
  if (!.tablero_es_objeto(x) || !length(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", "Cada elemento de la escena debe ser un objeto con su id y su tipo.", contexto)
  }
  id <- .tablero_id(x$id, "un elemento de la escena", contexto)
  ctx <- c(contexto, elemento = id)
  tipo <- .tablero_opcion(x$tipo, TABLERO_ELEMENTOS_ESCENA, "elementos.tipo", ctx, nulo = FALSE)
  .tablero_exigir_claves(x, .TABLERO_CLAVES_ELEMENTO[[tipo]], sprintf("Un elemento '%s'", tipo), ctx)
  x <- .tablero_nulos_en(x, c("lado", "codigo", "item", "lugar", "ancla_fin", "caja"))
  lugar <- function() .tablero_opcion(x$lugar, TABLERO_LUGARES_ELEMENTO, "lugar", ctx)
  switch(tipo,
    cifra = {
      en <- .tablero_elemento_entrada(x, encuadre, comparacion, ctx)
      item <- if (is.null(x$item)) NULL else .tablero_id(x$item, "el ítem de la cifra", ctx)
      items <- vapply(indice[[en$bloque]]$bloque$consulta$items %||% list(), `[[`, "", "id")
      if (!is.null(item) && !item %in% items) {
        .tablero_falla("E_TABLERO_INVALIDO", sprintf("El ítem '%s' no es una cifra del bloque '%s'.", item, en$bloque),
                       ctx, campo = "item", item = item)
      }
      list(id = id, tipo = tipo, bloque = en$bloque, lado = en$lado,
           codigo = .tablero_escena_codigo(x$codigo, "codigo", ctx), item = item,
           vista = .tablero_opcion(x$vista, TABLERO_VISTAS_CIFRA, "vista", ctx, nulo = FALSE),
           texto = .tablero_texto(x$texto, 300L), lugar = lugar())
    },
    anotacion = {
      en <- .tablero_elemento_entrada(x, encuadre, comparacion, ctx)
      ancla <- .tablero_escena_codigo(x$ancla, "ancla", ctx)
      if (is.null(ancla)) {
        .tablero_falla("E_TABLERO_INVALIDO", "La anotación necesita el código de la opción donde se ancla.", ctx,
                       campo = "ancla")
      }
      list(id = id, tipo = tipo, bloque = en$bloque, lado = en$lado,
           estilo = .tablero_opcion(x$estilo, TABLERO_ANOTACIONES, "estilo", ctx, nulo = FALSE),
           ancla = ancla, ancla_fin = .tablero_escena_codigo(x$ancla_fin, "ancla_fin", ctx),
           texto = .tablero_texto(x$texto, 300L),
           dx = .tablero_entero_libre(x$dx %||% 0L, "dx", -5000, 5000, ctx),
           dy = .tablero_entero_libre(x$dy %||% 0L, "dy", -5000, 5000, ctx))
    },
    cita = list(id = id, tipo = tipo, texto = .tablero_texto(x$texto, 500L), autor = .tablero_texto(x$autor, 120L),
                lugar = lugar()),
    imagen = {
      imagen <- .tablero_id(x$imagen, "la imagen del elemento", ctx)
      if (!imagen %in% ids_logos) {
        .tablero_falla("E_TABLERO_INVALIDO", sprintf("La imagen '%s' de la escena no es uno de los logos del tablero.", imagen),
                       ctx, imagen = imagen, logos = as.list(ids_logos))
      }
      list(id = id, tipo = tipo, imagen = imagen, alt = .tablero_texto(x$alt, 300L),
           caja = .tablero_escena_caja(x$caja, "caja", ctx, nulo = TRUE))
    },
    forma = list(id = id, tipo = tipo,
                 figura = .tablero_opcion(x$figura, TABLERO_FIGURAS, "figura", ctx, nulo = FALSE),
                 color = .tablero_opcion(x$color, TABLERO_COLORES_FORMA, "color", ctx, nulo = FALSE),
                 caja = .tablero_escena_caja(x$caja, "caja", ctx, nulo = FALSE)))
}

#' Normaliza y valida una escena (ya migrada si era una lámina)
#'
#' @param ref Referencias del documento: `list(indice, ids_paginas, cortes, ids_logos)`.
#' @keywords internal
.tablero_norm_escena <- function(x, ref, recorrido) {
  if (!.tablero_es_objeto(x) || !length(x)) {
    .tablero_falla("E_TABLERO_INVALIDO", "Cada escena del recorrido debe ser un objeto con su id.",
                   list(recorrido = recorrido))
  }
  id <- .tablero_id(x$id, "una escena", list(recorrido = recorrido))
  ctx <- list(recorrido = recorrido, paso = id)
  .tablero_exigir_claves(x, .TABLERO_CLAVES_ESCENA, "Una escena del recorrido", ctx)
  x <- .tablero_nulos_en(x, c("clase", "composicion", "division", "alinear"))
  clase <- .tablero_opcion(x$clase, TABLERO_CLASES_ESCENA, "clase", ctx)
  composicion <- .tablero_opcion(x$composicion, names(TABLERO_COMPOSICIONES), "composicion", ctx)
  encuadre <- .tablero_norm_encuadre(x$encuadre, ref$ids_paginas, ref$indice, ref$cortes, recorrido, ctx)
  division <- x$division
  if (!is.null(division) && !(is.numeric(division) && length(division) == 1L && is.finite(division) &&
                               division >= 0.3 && division <= 0.75)) {
    .tablero_falla("E_TABLERO_INVALIDO", "'division' debe ser una proporción entre 0.3 y 0.75.", ctx, campo = "division")
  }
  .tablero_exigir_composicion(clase, composicion, encuadre, division, ctx)
  estado <- .tablero_norm_estado(x$estado, ref$cortes, ctx)
  # La forma y los grupos de comparar solo van en una escena que compara.
  if (is.null(estado$comparar)) {
    for (e in encuadre$bloques) for (k in c("comparar_forma", "comparar_grupos")) {
      if (!is.null(e[[k]])) {
        .tablero_falla("E_TABLERO_INVALIDO",
          "La forma y los grupos de comparar solo van en una escena que compara por una pregunta.", ctx,
          campo = paste0("encuadre.bloques.", k), bloque = e$bloque)
      }
    }
  }
  # La tarjeta de diferencias sale de una entrada del encuadre y no convive con "comparar por".
  .tablero_exigir_diferencias(estado, encuadre, composicion, ctx)   # dashboard_tablero_escenas_diferencias.R
  # El filtro de cada entrada se suma al de la escena: juntos, cortes declarados y a lo más dos.
  for (e in encuadre$bloques) {
    if (length(e$filtro)) .tablero_corte_declarado(ref$cortes, .tablero_filtros_del_lado(estado$filtro, e$filtro))
  }
  puntos <- .tablero_arreglo(x$puntos, "puntos", ctx)
  if (!all(vapply(puntos, .tablero_es_texto1, logical(1)))) {
    .tablero_falla("E_TABLERO_INVALIDO", "'puntos' debe ser una lista de textos.", ctx, campo = "puntos")
  }
  crudos <- .tablero_arreglo(x$elementos, "elementos", ctx)
  if (length(crudos) > TABLERO_MAX_ELEMENTOS) {
    .tablero_falla("E_TABLERO_INVALIDO",
      sprintf("La escena tiene %d elementos y el tope es %d.", length(crudos), TABLERO_MAX_ELEMENTOS), ctx,
      campo = "elementos", elementos = length(crudos))
  }
  elementos <- lapply(crudos, .tablero_norm_elemento, encuadre = encuadre,
                      comparacion = identical(composicion, "comparacion"), indice = ref$indice,
                      ids_logos = ref$ids_logos, contexto = ctx)
  .tablero_exigir_unicos(vapply(elementos, `[[`, "", "id"), "elementos de la escena", ctx)
  list(id = id, clase = clase, encuadre = encuadre, composicion = composicion, division = division,
       antetitulo = .tablero_texto(x$antetitulo, 200L),
       titular = .tablero_texto(x$titular, 300L), subtitulo = .tablero_texto(x$subtitulo, 300L),
       apoyo = .tablero_texto(x$apoyo, 1000L),
       puntos = lapply(puntos, .tablero_texto, max_chars = 300L),
       alinear = .tablero_opcion(x$alinear, c("izquierda", "centro"), "alinear", ctx),
       lectura = .tablero_texto(x$lectura, 2000L),
       elementos = elementos, estado = estado,
       movimiento = .tablero_norm_movimiento(x$movimiento, ctx),
       saltar_sin_cifra = .tablero_logico(x$saltar_sin_cifra, "saltar_sin_cifra", FALSE, ctx),
       nota = .tablero_texto(x$nota, 4000L))
}

# --- Lectores del documento ------------------------------------------------------------------

#' El documento con cada recorrido que tiene gráficos propios como una página más
#'
#' Para CALCULAR (comprobaciones del armado, bases usadas, variables, revisión): cada
#' gráfico propio se trata como un bloque de una página sin filtro fijo, de la base de su
#' consulta o de la predeterminada. La página lleva el id `_recorridos/<recorrido>`, que no
#' puede chocar con el de una página (la barra no entra en un id). Nunca se escribe ni viaja.
#' @keywords internal
.tablero_documento_con_graficos <- function(documento) {
  extra <- list()
  for (r in documento$recorridos %||% list()) {
    if (!length(r$graficos)) next
    extra[[length(extra) + 1L]] <- .tablero_pagina_de_recorrido(r)
  }
  if (length(extra)) documento$paginas <- c(documento$paginas, extra)
  documento
}

.tablero_pagina_de_recorrido <- function(r) {
  list(id = paste0(TABLERO_PAGINA_RESERVADA, "/", r$id), nombre = r$nombre, icono = "", base_datos = NULL,
       filtro = NULL, bloques = r$graficos %||% list())
}

#' ¿Algún recorrido tiene una escena que muestra la ficha técnica (cierre o metodología)?
#' @keywords internal
.tablero_escenas_piden_ficha <- function(documento) {
  for (r in documento$recorridos %||% list()) for (p in r$pasos %||% list()) {
    if (isTRUE(p$clase %in% TABLERO_CLASES_CON_FICHA)) return(TRUE)
  }
  FALSE
}

#' Ids de logo que citan los elementos imagen de las escenas
#' @keywords internal
.tablero_escenas_imagenes <- function(documento) {
  ids <- character(0)
  for (r in documento$recorridos %||% list()) for (p in r$pasos %||% list()) for (el in p$elementos %||% list()) {
    if (identical(el$tipo, "imagen") && .tablero_es_texto1(el$imagen)) ids <- c(ids, el$imagen)
  }
  unique(ids)
}

# --- Comparar por (contrato de escenas, 1.10) ---------------------------------------------

# Medidas que "comparar por" convierte en su cruce.
.TABLERO_MEDIDAS_COMPARABLES <- c("frecuencia", "multiple", "promedio")

#' ¿"Comparar por" se aplica a este bloque? La regla única de comparar
#' (`.tablero_motivo_sin_comparar`, dashboard_tablero_escenas_comparar.R): sin motivo.
#' @keywords internal
.tablero_bloque_comparable <- function(b) is.null(.tablero_motivo_sin_comparar(b))

#' Consulta comparada: frecuencia o múltiple pasan a cruce por `comparar`; promedio sigue
#' siendo promedio con `cruce = comparar`. El resto de la consulta se conserva.
#' @keywords internal
.tablero_consulta_comparada <- function(consulta, comparar) {
  q <- consulta
  q$medida <- if (identical(consulta$medida, "promedio")) "promedio" else "cruce"
  q["cruce"] <- list(comparar)
  q
}
