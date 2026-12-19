# Modelo del tablero del módulo Dashboard (ADR 0151, secciones 2, 3 y 5).
#
# El tablero es un documento que vive en la clave de sesión `dashboard_tablero`:
#
#   schema        "tablero/v1"
#   revision      entero; cada escritura manda `expected_revision` (409 si no coincide)
#   identidad     titulo, subtitulo, elaborado_por y por_encargo_de (opcionales), logos[{id, alt}]
#   tema          objeto libre; solo se validan los tipos (valores escalares), salvo
#                 animacion_comparar: vuelo, division o fundido (dashboard_tablero_animacion.R)
#   bases         {predeterminada, rotulos}: la base que heredan las páginas y el
#                 rótulo visible de cada base (dashboard_tablero_bases.R)
#   paletas       {base_datos: {lista: {codigo: "#RRGGBB"}}}
#   rotulos       {base_datos: {variable: texto}}
#   excluidas     {base_datos: [variable]}
#   cortes        variables (por nombre) que el lector puede usar como filtro,
#                 `cruzar_dos` (si permite dos cortes cruzados),
#                 formas {variable: fichas | segmentado | desplegable} y
#                 origen {variable: base_datos} (de qué base es cada filtro) y
#                 comparar [variable] (las que el lector puede elegir en "Comparar
#                 por"; sin la clave, todas las declaradas)
#   proteccion    "aviso" (por defecto) o "estricta"; mostrar_casos, booleano
#                 (dashboard_tablero_modo.R)
#   minimo_casos  suprimir (5) e insuficiente (30), umbrales del mínimo de casos
#   agrupaciones  {base_datos: {variable: [{id, etiqueta, codigos[]}]}}; `_otros` reservado
#   escalas       {base_datos: {confirmadas: [list_name], descartadas: [list_name]}}: listas
#                 de opciones que el analista confirmó (o descartó) como escala
#   territorio    {base_datos: {variable, nivel, ambitos[{codigo, ubigeo}]}}
#                 Las seis capas van por base: un mismo nombre de pregunta es otra
#                 pregunta en otra base (ADR 0061). Una capa plana se lee bajo la base
#                 predeterminada (dashboard_tablero_bases.R).
#   paginas[]     id estable, nombre, icono, base_datos (null hereda la predeterminada),
#                 filtro {variable, codigo} o null y bloques[]
#     bloque      id estable, tipo, posicion (rejilla de 12 columnas), consulta,
#                 aspecto (incluye `formato`), interaccion y animacion (objetos libres)
#       consulta  medida, variables, cruce, cortes, filtro {variable, codigo} o null,
#                 items[{id, medida, variables, codigo}], comparar_total, base_datos
#                 (null hereda la de la página) y comparar_bases[{base_datos, variable}]
#   vistas[]      id, nombre, pagina, filtro[]
#   recorridos[]  id, nombre, estilo, patron, graficos[] (propios del recorrido) y pasos[]
#                 (escenas; dashboard_tablero_escenas.R)
#
# Las capas que no son páginas ni bloques se validan en
# dashboard_tablero_modelo_capas.R.
#
# Posición en la rejilla: `col` y `fila` empiezan en 0; `ancho` y `alto` son
# enteros >= 1 y `col + ancho <= 12`. Dos bloques de una misma página no pueden
# ocupar la misma celda.
#
# Nada se descarta en silencio: un tipo de bloque, una medida o un campo del
# documento, de una página, de un bloque o de su consulta que el modelo no
# conoce FALLAN con su código E_TABLERO_*.
#
# Leer no escribe ni marca el proyecto. Escribir (`.tablero_guardar`) compara la
# revisión, la sube en uno y guarda con `session_set`, que marca el proyecto
# como modificado. Los resultados ya resueltos de los bloques NO viven aquí: son
# caché derivable (ADR 0151 §5) y viven en dashboard_tablero_cache.R. Guardar no
# los vacía: cada uno se guarda bajo lo que decide sus cifras.

TABLERO_SCHEMA <- "tablero/v1"
TABLERO_COLUMNAS <- 12L

# Tipos de bloque de esta etapa. Dimensiones, FODA, matriz y medidor quedan
# fuera hasta el rediseño de dimensiones (ADR 0151 §4). El histograma de una
# numérica se calcula en dashboard_tablero_histograma.R.
TABLERO_TIPOS_BLOQUE <- c("cifra", "fila_cifras", "barras", "multiple", "escala", "ranking",
                          "cruce", "mapa_calor", "radar", "texto", "hallazgo", "imagen",
                          "tabla", "ficha_tecnica", "corte", "comparar",
                          "dona", "lineas", "dispersion", "mapa_cobertura", "mapa_resultado", "areas",
                          "histograma")

# Medidas que admite el documento. `promedio` se calcula desde la etapa E3 del
# plan; hasta entonces el documento la guarda pero el resolver
# (dashboard_tablero_resolver.R) no la calcula. `mediana`: la de una pregunta
# numérica, con las reglas de la media (dashboard_tablero_mediana.R).
TABLERO_MEDIDAS <- c("frecuencia", "multiple", "media", "conteo", "cruce", "promedio", "tramos", "mediana", "orden")

TABLERO_MINIMO_DEFECTO <- list(suprimir = 5L, insuficiente = 30L)

.TABLERO_CLAVES_CONSULTA <- c("medida", "variables", "cruce", "cortes", "filtro", "items", "comparar_total",
                              "base_datos", "comparar_bases", "brecha", "salto", "panorama", "extremos",
                              "lineas_nivel", "cobertura", "tramos")
.TABLERO_CLAVES_DOCUMENTO <- c("schema", "revision", "identidad", "tema", "paletas", "rotulos", "excluidas",
                               "cortes", "minimo_casos", "agrupaciones", "territorio", "paginas", "vistas",
                               "recorridos", "escalas", "proteccion", "mostrar_casos", "bases")
.TABLERO_CLAVES_PAGINA <- c("id", "nombre", "icono", "filtro", "bloques", "base_datos")
.TABLERO_CLAVES_BLOQUE <- c("id", "tipo", "posicion", "consulta", "aspecto", "interaccion", "animacion")
.TABLERO_CLAVES_POSICION <- c("col", "fila", "ancho", "alto")
.TABLERO_ID_REGEX <- "^[A-Za-z0-9_-]{1,64}$"

# --- Primitivas ----------------------------------------------------------------

.tablero_invalido <- function(code, mensaje, ...) {
  stop_api(400, code, mensaje, details = list(...))
}

# Un objeto JSON llega como lista con nombres; un objeto vacío, como lista vacía
# (con o sin nombres). La forma canónica de un objeto vacío es la lista con
# nombres vacía (`.tablero_objeto_vacio()`), que jsonlite escribe como {}.
.tablero_es_objeto <- function(x) {
  is.list(x) && (length(x) == 0L || (!is.null(names(x)) && all(nzchar(names(x)))))
}

.tablero_objeto_libre <- function(x, campo, contexto = list()) {
  if (is.null(x)) return(.tablero_objeto_vacio())   # ausente es {}, igual que vacío: idempotente
  if (!.tablero_es_objeto(x)) {
    do.call(.tablero_invalido, c(list("E_TABLERO_INVALIDO",
      sprintf("El campo '%s' debe ser un objeto.", campo), campo = campo), contexto))
  }
  if (!length(x)) .tablero_objeto_vacio() else x   # se escribe como {} y no como []
}

.tablero_texto <- function(x, max_chars) .bit_texto(x %||% "", max_chars)

.tablero_id <- function(x, que, contexto = list()) {
  id <- if (is.character(x) && length(x) == 1L && !is.na(x)) x else ""
  if (!grepl(.TABLERO_ID_REGEX, id)) {
    do.call(.tablero_invalido, c(list("E_TABLERO_INVALIDO",
      sprintf("El identificador de %s falta o no es válido: usa letras, números, guion o guion bajo (hasta 64).", que),
      id = if (is.null(x)) NA_character_ else as.character(x)[1]), contexto))
  }
  id
}

.tablero_entero <- function(x, campo, minimo, bloque) {
  v <- if (is.numeric(x) && length(x) == 1L && is.finite(x) && x == round(x)) as.integer(x) else NA_integer_
  if (is.na(v) || v < minimo) {
    .tablero_invalido("E_TABLERO_POSICION",
      sprintf("La posición del bloque tiene '%s' inválido: debe ser un entero mayor o igual a %d.", campo, minimo),
      bloque = bloque, campo = campo)
  }
  v
}

.tablero_nombres_variable <- function(x, campo, contexto = list()) {
  if (is.null(x)) return(list())
  es_nombre <- function(v) is.character(v) && length(v) == 1L && !is.na(v) && nzchar(trimws(v))
  if (is.character(x)) x <- as.list(x)
  if (!is.list(x) || !is.null(names(x)) || !all(vapply(x, es_nombre, logical(1)))) {
    do.call(.tablero_invalido, c(list("E_TABLERO_CONSULTA",
      sprintf("'%s' debe ser una lista de nombres de variable.", campo), campo = campo), contexto))
  }
  out <- trimws(vapply(x, as.character, character(1)))
  if (anyDuplicated(out)) {
    do.call(.tablero_invalido, c(list("E_TABLERO_CONSULTA",
      sprintf("'%s' repite una variable.", campo), campo = campo,
      variables = as.list(unique(out[duplicated(out)]))), contexto))
  }
  as.list(out)
}

# --- Partes del documento --------------------------------------------------------

.tablero_norm_identidad <- function(x) {
  x <- .tablero_objeto_libre(x, "identidad")
  ajenas <- setdiff(names(x), c("titulo", "subtitulo", "elaborado_por", "por_encargo_de", "logos"))
  if (length(ajenas)) {
    .tablero_invalido("E_TABLERO_INVALIDO",
      sprintf("La identidad del tablero trae un campo que no se conoce: '%s'.", ajenas[[1]]), campo = ajenas[[1]])
  }
  out <- list(titulo = .tablero_texto(x$titulo, 200L), subtitulo = .tablero_texto(x$subtitulo, 300L))
  # "Elaborado por" y "Por encargo de", como en la portada de los informes. Ausente no es lo mismo que vacío: sin
  # `por_encargo_de` vale el cliente de la Ficha del estudio (dashboard_tablero_identidad.R); "" lo quita a propósito.
  for (k in c("elaborado_por", "por_encargo_de")) {
    if (!is.null(x[[k]])) out[[k]] <- .tablero_texto(x[[k]], 200L)
  }
  out$logos <- .tablero_norm_logos(x$logos)   # dashboard_tablero_modelo_capas.R
  out
}

# Tema: objeto libre cuyos valores son escalares (texto, número, lógico) o nulos.
.tablero_norm_tema <- function(x) {
  x <- .tablero_objeto_libre(x, "tema")
  x <- .tablero_nulos_en(x, names(x))   # un valor null llega como {} (dashboard_tablero_modelo_capas.R)
  for (k in names(x)) {
    v <- x[[k]]
    escalar <- is.null(v) || ((is.character(v) || is.numeric(v) || is.logical(v)) && length(v) == 1L)
    if (!escalar) {
      .tablero_invalido("E_TABLERO_INVALIDO",
        sprintf("El valor '%s' del tema debe ser un texto, un número o un sí/no.", k), campo = k)
    }
  }
  .tablero_norm_animacion_comparar(x)   # valores cerrados (dashboard_tablero_animacion.R)
}

.tablero_norm_cortes <- function(x) {
  x <- .tablero_objeto_libre(x, "cortes")
  ajenas <- setdiff(names(x), c("variables", "cruzar_dos", "varias_opciones", "formas", "origen", "comparar"))
  if (length(ajenas)) {
    .tablero_invalido("E_TABLERO_INVALIDO",
      sprintf("Los cortes del tablero traen un campo que no se conoce: '%s'.", ajenas[[1]]), campo = ajenas[[1]])
  }
  if (!is.null(x$cruzar_dos) && !(is.logical(x$cruzar_dos) && length(x$cruzar_dos) == 1L && !is.na(x$cruzar_dos))) {
    .tablero_invalido("E_TABLERO_INVALIDO", "'cruzar_dos' debe ser verdadero o falso.", campo = "cruzar_dos")
  }
  if (!is.null(x$varias_opciones) && !(is.logical(x$varias_opciones) && length(x$varias_opciones) == 1L && !is.na(x$varias_opciones))) {
    .tablero_invalido("E_TABLERO_INVALIDO", "'varias_opciones' debe ser verdadero o falso.", campo = "varias_opciones")
  }
  variables <- .tablero_nombres_variable(x$variables, "cortes.variables")
  out <- list(variables = variables,
              cruzar_dos = isTRUE(x$cruzar_dos),
              formas = .tablero_norm_formas(x$formas, variables))
  # Varias opciones de un filtro a la vez (dashboard_tablero_paquete.R, opciones a la vez). Apagado no se escribe.
  if (isTRUE(x$varias_opciones)) out$varias_opciones <- TRUE
  # De qué base es cada filtro (dashboard_tablero_bases.R). Sin entradas no se escribe.
  origen <- .tablero_norm_origen(x$origen, variables)
  if (length(origen)) out$origen <- origen
  # Qué filtros se ofrecen en "Comparar por" (dashboard_tablero_modelo_capas.R). Sin la clave, todos.
  if (!is.null(x$comparar)) out$comparar <- .tablero_norm_comparar(x$comparar, variables)
  out
}

.tablero_norm_minimo <- function(x) {
  x <- .tablero_objeto_libre(x, "minimo_casos")
  ajenas <- setdiff(names(x), c("suprimir", "insuficiente"))
  if (length(ajenas)) {
    .tablero_invalido("E_TABLERO_MINIMO",
      sprintf("El mínimo de casos trae un campo que no se conoce: '%s'.", ajenas[[1]]), campo = ajenas[[1]])
  }
  entero <- function(v, defecto, campo) {
    if (is.null(v)) return(defecto)
    ok <- is.numeric(v) && length(v) == 1L && is.finite(v) && v == round(v) && v >= 1
    if (!ok) {
      .tablero_invalido("E_TABLERO_MINIMO",
        sprintf("'%s' del mínimo de casos debe ser un entero mayor o igual a 1.", campo), campo = campo)
    }
    as.integer(v)
  }
  sup <- entero(x$suprimir, TABLERO_MINIMO_DEFECTO$suprimir, "suprimir")
  ins <- entero(x$insuficiente, TABLERO_MINIMO_DEFECTO$insuficiente, "insuficiente")
  if (ins < sup) {
    .tablero_invalido("E_TABLERO_MINIMO",
      "El umbral de base insuficiente no puede ser menor que el de supresión.",
      suprimir = sup, insuficiente = ins)
  }
  list(suprimir = sup, insuficiente = ins)
}

#' Normaliza y valida la consulta de un bloque. `NULL` es un bloque sin consulta.
#' @keywords internal
.tablero_norm_consulta <- function(x, bloque = NA_character_) {
  x <- .tablero_nulo(x)   # una consulta null llega como {} (dashboard_tablero_modelo_capas.R)
  if (is.null(x)) return(NULL)
  if (!.tablero_es_objeto(x) || !length(x)) {
    .tablero_invalido("E_TABLERO_CONSULTA", "La consulta del bloque debe ser un objeto con su medida.",
                      bloque = bloque)
  }
  ajenas <- setdiff(names(x), .TABLERO_CLAVES_CONSULTA)
  if (length(ajenas)) {
    .tablero_invalido("E_TABLERO_CONSULTA",
      sprintf("La consulta trae un campo que el tablero todavía no calcula: '%s'.", ajenas[[1]]),
      bloque = bloque, campo = ajenas[[1]], admitidos = as.list(.TABLERO_CLAVES_CONSULTA))
  }
  medida <- if (is.character(x$medida) && length(x$medida) == 1L) x$medida else NA_character_
  if (is.na(medida) || !medida %in% TABLERO_MEDIDAS) {
    .tablero_invalido("E_TABLERO_MEDIDA",
      sprintf("La medida '%s' no existe en el tablero.", if (is.na(medida)) "" else medida),
      bloque = bloque, medida = medida, admitidas = as.list(TABLERO_MEDIDAS))
  }
  cruce <- .tablero_nulo(x$cruce)
  if (!is.null(cruce) && !(is.character(cruce) && length(cruce) == 1L && !is.na(cruce) && nzchar(trimws(cruce)))) {
    .tablero_invalido("E_TABLERO_CONSULTA", "'cruce' debe ser el nombre de una variable.", bloque = bloque)
  }
  for (k in c("cortes", "comparar_total")) {
    v <- x[[k]]
    if (!is.null(v) && !(is.logical(v) && length(v) == 1L && !is.na(v))) {
      .tablero_invalido("E_TABLERO_CONSULTA", sprintf("'%s' de la consulta debe ser verdadero o falso.", k),
                        bloque = bloque, campo = k)
    }
  }
  out <- list(medida = medida,
              variables = .tablero_nombres_variable(x$variables, "variables", list(bloque = bloque)),
              cruce = if (is.null(cruce)) NULL else trimws(cruce),
              cortes = if (is.null(x$cortes)) TRUE else isTRUE(x$cortes),
              # dashboard_tablero_modelo_capas.R
              filtro = .tablero_norm_par(x$filtro, "consulta.filtro", list(bloque = bloque)),
              items = .tablero_norm_items(x$items, bloque),
              comparar_total = isTRUE(x$comparar_total),
              # La base del bloque; null hereda la de su página (dashboard_tablero_bases.R).
              base_datos = .tablero_base_nombre(x$base_datos, "consulta.base_datos", list(bloque = bloque)))
  # La misma pregunta en varias bases (dashboard_tablero_comparar_bases.R). Sin bases comparadas no se escribe.
  comparar <- .tablero_norm_comparar_bases(x$comparar_bases, out, bloque)
  if (length(comparar)) out$comparar_bases <- comparar
  # Brecha entre grupos y pregunta filtro con su subpregunta (dashboard_tablero_brecha.R, dashboard_tablero_salto.R).
  if (isTRUE(.tablero_norm_brecha(x$brecha, out, bloque))) out$brecha <- TRUE
  salto <- .tablero_norm_salto(x$salto, out, bloque)
  if (!is.null(salto)) out$salto <- salto
  # Panorama de públicos y fortalezas y alertas (dashboard_tablero_panorama.R, dashboard_tablero_fortalezas.R).
  panorama <- .tablero_norm_panorama(x$panorama, out, bloque)
  if (!is.null(panorama)) out$panorama <- panorama
  extremos <- .tablero_norm_extremos(x$extremos, out, bloque)
  if (!is.null(extremos)) out$extremos <- extremos
  # Total y línea por nivel y cobertura y participación (dashboard_tablero_lineas_nivel.R, dashboard_tablero_cobertura.R).
  lineas <- .tablero_norm_lineas_nivel(x$lineas_nivel, out, bloque)
  if (!is.null(lineas)) out$lineas_nivel <- lineas
  if (isTRUE(.tablero_norm_cobertura(x$cobertura, out, bloque))) out$cobertura <- TRUE
  # Cortes del histograma (dashboard_tablero_histograma.R). Sturges, el de partida, no se escribe.
  tramos <- .tablero_norm_tramos(x$tramos, out, bloque)
  if (!is.null(tramos)) out$tramos <- tramos
  # Una batería por base solo con el panorama (dashboard_tablero_comparar_bases.R).
  .tablero_comparar_exigir_baterias(out, bloque)
  out
}

.tablero_norm_bloque <- function(x, pagina) {
  if (!.tablero_es_objeto(x) || !length(x)) {
    .tablero_invalido("E_TABLERO_INVALIDO", "Cada bloque debe ser un objeto.", pagina = pagina)
  }
  id <- .tablero_id(x$id, "un bloque", list(pagina = pagina))
  .tablero_exigir_claves(x, .TABLERO_CLAVES_BLOQUE, "El bloque", list(pagina = pagina, bloque = id))
  tipo <- if (is.character(x$tipo) && length(x$tipo) == 1L) x$tipo else NA_character_
  if (is.na(tipo) || !tipo %in% TABLERO_TIPOS_BLOQUE) {
    .tablero_invalido("E_TABLERO_TIPO_BLOQUE",
      sprintf("El tipo de bloque '%s' no existe en el tablero.", if (is.na(tipo)) "" else tipo),
      bloque = id, tipo = tipo, admitidos = as.list(TABLERO_TIPOS_BLOQUE))
  }
  pos <- x$posicion
  if (!.tablero_es_objeto(pos) || !length(pos)) {
    .tablero_invalido("E_TABLERO_POSICION", "El bloque no tiene posición en la rejilla.", bloque = id)
  }
  .tablero_exigir_claves(pos, .TABLERO_CLAVES_POSICION, "La posición del bloque", list(bloque = id),
                         code = "E_TABLERO_POSICION")
  posicion <- list(col = .tablero_entero(pos$col, "col", 0L, id),
                   fila = .tablero_entero(pos$fila, "fila", 0L, id),
                   ancho = .tablero_entero(pos$ancho, "ancho", 1L, id),
                   alto = .tablero_entero(pos$alto, "alto", 1L, id))
  if (posicion$col + posicion$ancho > TABLERO_COLUMNAS) {
    .tablero_invalido("E_TABLERO_POSICION",
      sprintf("El bloque se sale de la rejilla: columna %d más ancho %d pasa de %d columnas.",
              posicion$col, posicion$ancho, TABLERO_COLUMNAS),
      bloque = id, col = posicion$col, ancho = posicion$ancho)
  }
  ctx <- list(bloque = id)
  list(id = id, tipo = tipo, posicion = posicion,
       consulta = .tablero_norm_consulta(x$consulta, id),
       aspecto = .tablero_objeto_libre(x$aspecto, "aspecto", ctx),
       interaccion = .tablero_objeto_libre(x$interaccion, "interaccion", ctx),
       animacion = .tablero_objeto_libre(x$animacion, "animacion", ctx))
}

# Dos rectángulos de la rejilla se montan si comparten al menos una celda.
.tablero_se_montan <- function(a, b) {
  a$col < b$col + b$ancho && b$col < a$col + a$ancho &&
    a$fila < b$fila + b$alto && b$fila < a$fila + a$alto
}

.tablero_validar_solapes <- function(bloques, pagina) {
  n <- length(bloques)
  if (n < 2L) return(invisible(TRUE))
  for (i in seq_len(n - 1L)) {
    for (j in seq.int(i + 1L, n)) {
      if (.tablero_se_montan(bloques[[i]]$posicion, bloques[[j]]$posicion)) {
        .tablero_invalido("E_TABLERO_SOLAPE",
          sprintf("Los bloques '%s' y '%s' ocupan la misma parte de la página.", bloques[[i]]$id, bloques[[j]]$id),
          pagina = pagina, bloques = list(bloques[[i]]$id, bloques[[j]]$id))
      }
    }
  }
  invisible(TRUE)
}

.tablero_norm_pagina <- function(x) {
  if (!.tablero_es_objeto(x) || !length(x)) {
    .tablero_invalido("E_TABLERO_INVALIDO", "Cada página debe ser un objeto.")
  }
  id <- .tablero_id(x$id, "una página")
  .tablero_exigir_claves(x, .TABLERO_CLAVES_PAGINA, "La página", list(pagina = id))
  crudos <- x$bloques %||% list()
  if (!is.list(crudos) || !is.null(names(crudos))) {
    .tablero_invalido("E_TABLERO_INVALIDO", "Los bloques de una página deben ser una lista.", pagina = id)
  }
  bloques <- lapply(crudos, .tablero_norm_bloque, pagina = id)
  .tablero_validar_solapes(bloques, id)
  filtro <- .tablero_norm_par(x$filtro, "filtro", list(pagina = id))   # dashboard_tablero_modelo_capas.R
  .tablero_exigir_tope_variables(bloques, filtro, id)
  list(id = id, nombre = .tablero_texto(x$nombre, 120L), icono = .tablero_texto(x$icono, 60L),
       base_datos = .tablero_base_nombre(x$base_datos, "base_datos", list(pagina = id)),
       filtro = filtro, bloques = bloques)
}

.tablero_validar_ids <- function(paginas) {
  ids_p <- vapply(paginas, `[[`, "", "id")
  # `_recorridos` es la carpeta de los recorridos en el paquete (dashboard_tablero_escenas.R).
  if (TABLERO_PAGINA_RESERVADA %in% ids_p) {
    .tablero_invalido("E_TABLERO_INVALIDO",
      sprintf("El id de página '%s' está reservado para los recorridos.", TABLERO_PAGINA_RESERVADA),
      pagina = TABLERO_PAGINA_RESERVADA)
  }
  if (anyDuplicated(ids_p)) {
    .tablero_invalido("E_TABLERO_ID_DUPLICADO", "Dos páginas del tablero tienen el mismo identificador.",
                      ids = as.list(unique(ids_p[duplicated(ids_p)])))
  }
  ids_b <- unlist(lapply(paginas, function(p) vapply(p$bloques, `[[`, "", "id")), use.names = FALSE)
  if (anyDuplicated(ids_b)) {
    .tablero_invalido("E_TABLERO_ID_DUPLICADO", "Dos bloques del tablero tienen el mismo identificador.",
                      ids = as.list(unique(ids_b[duplicated(ids_b)])))
  }
  invisible(TRUE)
}

# --- Documento -------------------------------------------------------------------

.tablero_vacio <- function() {
  list(schema = TABLERO_SCHEMA, revision = 0L,
       identidad = list(titulo = "", subtitulo = "", logos = list()),
       bases = list(predeterminada = NULL, rotulos = .tablero_objeto_vacio()),
       tema = .tablero_objeto_vacio(),
       paletas = .tablero_objeto_vacio(),
       rotulos = .tablero_objeto_vacio(),
       excluidas = .tablero_objeto_vacio(),
       cortes = list(variables = list(), cruzar_dos = FALSE, formas = .tablero_objeto_vacio()),
       minimo_casos = TABLERO_MINIMO_DEFECTO,
       proteccion = TABLERO_PROTECCION_DEFECTO,
       mostrar_casos = FALSE,
       agrupaciones = .tablero_objeto_vacio(),
       escalas = .tablero_objeto_vacio(),
       territorio = .tablero_objeto_vacio(),
       paginas = list(),
       vistas = list(),
       recorridos = list())
}

#' Forma canónica del tablero, validada. `NULL` es el tablero vacío en la revisión 0.
#'
#' Acepta el documento tal como vive en la sesión o como llega por JSON
#' (`jsonlite::fromJSON(simplifyVector = FALSE)`). Un documento sin `schema` se
#' lee como `tablero/v1`; uno con otro schema falla. Idempotente.
#'
#' Las capas por base (dashboard_tablero_bases.R): una capa plana se coloca bajo
#' `bases.predeterminada` o, si el documento no la fija, bajo `base_activa`; sin
#' ninguna de las dos, bajo `TABLERO_BASE_SIN_ESTUDIO` (la base única sin nombre).
#' @param base_activa Base activa del estudio (`.estudio_active_base_name`).
#' @keywords internal
.tablero_normalizar <- function(x, base_activa = NULL) {
  if (is.null(x)) return(.tablero_vacio())
  if (!.tablero_es_objeto(x)) {
    .tablero_invalido("E_TABLERO_INVALIDO", "El tablero debe ser un objeto.")
  }
  schema <- x$schema %||% TABLERO_SCHEMA
  if (!identical(schema, TABLERO_SCHEMA)) {
    .tablero_invalido("E_TABLERO_INVALIDO",
      sprintf("Esta versión de la app lee tableros '%s' y el documento es '%s'.", TABLERO_SCHEMA, as.character(schema)[1]),
      schema = as.character(schema)[1])
  }
  ajenas <- setdiff(names(x), .TABLERO_CLAVES_DOCUMENTO)
  if (length(ajenas)) {
    .tablero_invalido("E_TABLERO_INVALIDO",
      sprintf("El tablero trae un campo que no se conoce: '%s'.", ajenas[[1]]), campo = ajenas[[1]])
  }
  crudas <- x$paginas %||% list()
  if (!is.list(crudas) || !is.null(names(crudas))) {
    .tablero_invalido("E_TABLERO_INVALIDO", "Las páginas del tablero deben ser una lista.")
  }
  paginas <- lapply(crudas, .tablero_norm_pagina)
  .tablero_validar_ids(paginas)
  cortes <- .tablero_norm_cortes(x$cortes)
  identidad <- .tablero_norm_identidad(x$identidad)
  .tablero_exigir_imagen_de_bloques(paginas, identidad$logos)   # dashboard_tablero_modelo_capas.R
  # Bases del tablero y capas por base (dashboard_tablero_bases.R).
  bases <- .tablero_norm_bases(x$bases)
  migrar <- bases$predeterminada %||% base_activa %||% TABLERO_BASE_SIN_ESTUDIO
  capa <- function(k) .tablero_norm_capa(k, x[[k]], migrar)
  # Las capas que no son páginas ni bloques: dashboard_tablero_modelo_capas.R.
  list(schema = TABLERO_SCHEMA,
       revision = calc_int(x$revision, 0L, min = 0L),
       identidad = identidad,
       bases = bases,
       tema = .tablero_norm_tema(x$tema),
       paletas = capa("paletas"),
       rotulos = capa("rotulos"),
       excluidas = capa("excluidas"),
       cortes = cortes,
       minimo_casos = .tablero_norm_minimo(x$minimo_casos),
       # Modo de las cifras (dashboard_tablero_modo.R).
       proteccion = .tablero_norm_proteccion(x$proteccion),
       mostrar_casos = .tablero_norm_mostrar_casos(x$mostrar_casos),
       agrupaciones = capa("agrupaciones"),
       escalas = capa("escalas"),
       territorio = capa("territorio"),
       paginas = paginas,
       vistas = .tablero_norm_vistas(x$vistas, paginas, cortes),
       recorridos = .tablero_norm_recorridos(x$recorridos, paginas, cortes, identidad$logos))
}

#' Tablero de la sesión. No escribe ni marca el proyecto.
#'
#' Las capas planas de un documento anterior a las varias bases se leen bajo su
#' base predeterminada o, si no la fija, bajo la base activa (sin escribir).
#' @keywords internal
.tablero_leer <- function(s) {
  doc <- .tablero_normalizar(s[["dashboard_tablero"]] %||% NULL, base_activa = .tablero_base_activa_de_sesion(s))
  # Un tablero que nunca se guardó toma de partida el nombre del estudio de la Ficha, como las plantillas
  # (`.tablero_plantilla_aplicar`): decía "Tablero sin título" con el estudio ya nombrado.
  if (is.null(s[["dashboard_tablero"]]) && !nzchar(doc$identidad$titulo %||% "")) {
    doc$identidad$titulo <- .tablero_texto(.limpieza_estudio_nombre(s) %||% "", 200L)
  }
  doc
}

#' ¿La sesión trae un tablero guardado (revisión 1 o más)? Lo usa el candado de
#' versión (`.pulso_requiere_de`, ADR 0151 §3). No basta con mirar las páginas:
#' Datos (rótulos, excluidas, agrupaciones, filtros, territorio) se configura
#' antes de crear la primera, y una versión que no conoce el tablero lo
#' perdería al guardar. Lectura ligera, sin validar: guardar un proyecto no debe
#' fallar porque el documento guardado sea de otra forma.
#' @keywords internal
.tablero_exige_capacidad <- function(s) {
  t <- s[["dashboard_tablero"]]
  if (!is.list(t)) return(FALSE)
  rev <- suppressWarnings(as.integer(t$revision %||% NA)[1])
  isTRUE(!is.na(rev) && rev >= 1L)
}

#' Guarda el tablero. Exige la revisión vigente, la sube en uno y marca el
#' proyecto como modificado (`session_set`). Devuelve el documento guardado.
#' @keywords internal
.tablero_guardar <- function(sid, documento, expected_revision) {
  s <- session_get(sid)
  actual <- .tablero_leer(s)
  esperado <- suppressWarnings(as.integer(expected_revision %||% NA))
  if (length(esperado) != 1L || is.na(esperado) || !identical(esperado, actual$revision)) {
    stop_api(409, "E_TABLERO_REVISION",
             "El tablero cambió desde que lo abriste. Vuelve a cargarlo antes de guardar.",
             details = list(expected_revision = if (length(esperado) == 1L) esperado else NA_integer_,
                            current_revision = actual$revision))
  }
  limpio <- .tablero_normalizar(documento, base_activa = .tablero_base_activa_de_sesion(s))
  limpio$revision <- actual$revision + 1L
  session_set(sid, "dashboard_tablero", limpio)
  .tablero_cache_al_guardar(sid, actual, limpio)   # dashboard_tablero_cache.R
  limpio
}
