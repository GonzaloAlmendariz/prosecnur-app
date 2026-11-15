# =============================================================================
# Traducir las decisiones guardadas al vocabulario anonimizado
# =============================================================================
#
# El anonimizador reescribe los VALORES de las tablas, pero el estado del
# proyecto guarda además DECISIONES que nombran esos valores: la suite de
# criterios de Cálculo de muestra lista las categorías que dejan pasar una fila.
# Si los valores cambian y las decisiones no, el `.pulso` queda inconsistente
# consigo mismo: el criterio pide categorías que su propia base ya no tiene y no
# deja pasar a nadie.
#
# Medido en `hsvg2026` (2026-08-15): el criterio `faculty` pedía 15 facultades
# reales, la base traía nombres de persona, y reconstruir el marco daba 0
# elegibles de 136.284 filas. Se diagnosticó dos veces como bug del motor antes
# de llegar hasta aquí — el motor acierta: si el criterio exige 15 categorías y
# ninguna existe, no pasa nadie.
#
# Medido otra vez en el QA de aulas (2026-11-15, ítem 15): la suite tiene más
# sitios que `byVariable[[id]]$categories`. Las excepciones por facultad
# (`byVariable[[id]]$exceptions`, con la facultad como CLAVE y sus propias
# categorías), los rangos de nivel por facultad (`courseLevelRanges`) y los
# mínimos por facultad (`minEligible$byFaculty`) quedaban con la facultad real
# y los valores reales, y "Salud de los criterios" los acusaba como categorías
# que no existen en la base.
#
# Por qué vive aparte del recorrido de tablas: `.pulso_anon_map_dataframes` sólo
# ve data.frames, y una suite de criterios es una lista anidada. Son dos
# recorridos distintos sobre el mismo estado. Las demás listas de Cálculo de
# muestra que nombran esos valores se traducen en
# pulso_anonimizar_textos_estado.R.

# El criterio guarda la clave del motor (`ciencias_e_ingenieria`), no el valor
# crudo (`CIENCIAS E INGENIERIA`), mientras que el diccionario del anonimizador
# mapea valores crudos. La traducción se hace por clave en los dos lados y con
# la MISMA función que usa el motor: una copia propia de la normalización
# divergiría de ella en el primer carácter raro (la eñe ya lo hizo una vez).
.pulso_anon_text_key <- function(x) .cm_aulas_text_key(x)

# Un origen corto o numérico no se traduce por coincidencia exacta. El patrón
# de documento (`^codigo$`) mete en el diccionario pares como "1" -> "48213456",
# y el barrido de las listas de Cálculo de muestra cambiaría entonces cualquier
# "1", "A" o "SI" del estado (un nivel, un conteo, una respuesta) por un número
# de documento inventado. Con tres caracteres o menos, o con forma de número,
# el valor no identifica a nadie fuera de su columna, y en su columna ya lo
# trató el recorrido de tablas. Lo mismo vale para la clave derivada.
.PULSO_ANON_MIN_NCHAR_ORIGEN <- 4L

.pulso_anon_origen_traducible <- function(x) {
  x <- as.character(x)
  !is.na(x) & nchar(trimws(x)) >= .PULSO_ANON_MIN_NCHAR_ORIGEN &
    !grepl("^\\s*[-+]?[0-9][0-9.,\\s]*$", x, perl = TRUE)
}

# Une diccionario y pares observados en un único mapa crudo -> crudo. El
# diccionario va primero: es la correspondencia canónica de cada nombre. Un
# mismo original con dos destinos distintos (uno del diccionario y otro de una
# tabla, o dos tablas) queda AMBIGUO: se traduce al primero y el atributo
# `ambiguas` lo deja contar.
.pulso_anon_unir_pares <- function(diccionario, pares = character()) {
  todo <- c(diccionario, pares)
  vacio <- character(0)
  attr(vacio, "ambiguas") <- character(0)
  if (!length(todo)) return(vacio)
  o <- names(todo)
  d <- as.character(unlist(todo, use.names = FALSE))
  ok <- !is.na(o) & nzchar(o) & !is.na(d) & o != d & .pulso_anon_origen_traducible(o)
  o <- o[ok]; d <- d[ok]
  if (!length(o)) return(vacio)
  distintos <- !duplicated(paste(o, d, sep = "\r"))
  ambiguas <- unique(o[distintos][duplicated(o[distintos])])
  primero <- !duplicated(o)
  out <- d[primero]
  names(out) <- o[primero]
  attr(out, "ambiguas") <- ambiguas
  out
}

#' Mapa clave(original) -> clave(seudónimo) desde el diccionario y los pares.
#'
#' Cada par crudo aporta tres claves, en orden de precedencia:
#'   1. la clave vigente del valor (`.cm_aulas_text_key`);
#'   2. la clave anterior al arreglo de la eñe, porque un `.pulso` viejo la
#'      guarda así (`arte_y_dise_no`, ver calc_muestra_aulas_claves_legadas.R);
#'   3. la clave del GRUPO de un tipo de docente ("DOCENTE ORDINARIO - X" ->
#'      `docente_ordinario`), que es lo que guarda el criterio jerárquico.
#'
#' Descarta las entradas cuya clave origen y destino coinciden: no aportan
#' traducción. Una clave origen con dos destinos distintos en su nivel de
#' precedencia es AMBIGUA: se traduce al primero y se marca en el atributo
#' `ambiguas` para que el llamador lo avise.
.pulso_anon_mapa_categorias <- function(diccionario, pares = character()) {
  raw <- .pulso_anon_unir_pares(diccionario, pares)
  vacio <- character(0)
  attr(vacio, "ambiguas") <- character(0)
  if (!length(raw)) return(vacio)
  o <- names(raw); d <- unname(raw)
  clave_d <- .cm_aulas_text_key(d)
  tabla <- data.frame(
    origen = c(.cm_aulas_text_key(o), .cm_aulas_text_key_legada(o), .cm_criterios_teacher_group(o)),
    destino = c(clave_d, clave_d, .cm_criterios_teacher_group(d)),
    nivel = rep(1:3, each = length(o)),
    stringsAsFactors = FALSE
  )
  tabla <- tabla[nzchar(tabla$destino) & tabla$origen != tabla$destino &
                   .pulso_anon_origen_traducible(tabla$origen), , drop = FALSE]
  if (!nrow(tabla)) return(vacio)
  # Cada origen se decide en su nivel más alto; los niveles de abajo sólo
  # rellenan claves que los de arriba no definieron.
  nivel_min <- stats::ave(tabla$nivel, tabla$origen, FUN = min)
  tabla <- tabla[tabla$nivel == nivel_min, , drop = FALSE]
  tabla <- tabla[!duplicated(tabla[c("origen", "destino")]), , drop = FALSE]
  ambiguas <- unique(tabla$origen[duplicated(tabla$origen)])
  # Un original crudo ambiguo vuelve ambigua también su clave.
  amb_raw <- attr(raw, "ambiguas") %||% character(0)
  if (length(amb_raw)) {
    claves_amb <- c(.cm_aulas_text_key(amb_raw), .cm_aulas_text_key_legada(amb_raw))
    ambiguas <- unique(c(ambiguas, intersect(claves_amb, tabla$origen)))
  }
  tabla <- tabla[!duplicated(tabla$origen), , drop = FALSE]
  mapa <- tabla$destino
  names(mapa) <- tabla$origen
  attr(mapa, "ambiguas") <- ambiguas
  mapa
}

# Contexto de una pasada de traducción: cuenta lo traducido y junta las claves
# ambiguas o las colisiones que hay que avisar al terminar.
.pulso_anon_ctx_nuevo <- function() {
  ctx <- new.env(parent = emptyenv())
  ctx$n <- 0L
  ctx$ambiguas <- character(0)
  ctx$colisiones <- 0L
  ctx
}

# Traduce un vector de claves. Lo que el mapa no conoce se deja intacto a
# propósito: puede ser una dimensión que el anonimizador no tocó, y sustituirla
# por nada la convertiría en un criterio que no filtra —peor que dejarla,
# porque cambia el marco en silencio—.
.pulso_anon_traducir_claves <- function(x, mapa, ctx, normalizar = identity) {
  if (!length(x)) return(x)
  era_lista <- is.list(x)
  viejas <- as.character(unlist(x, use.names = FALSE))
  claves <- normalizar(viejas)
  hit <- !is.na(claves) & claves %in% names(mapa)
  if (!any(hit)) return(x)
  nuevas <- viejas
  nuevas[hit] <- unname(mapa[claves[hit]])
  ambiguas <- attr(mapa, "ambiguas") %||% character(0)
  ctx$ambiguas <- unique(c(ctx$ambiguas, claves[hit & claves %in% ambiguas]))
  ctx$n <- ctx$n + sum(nuevas != viejas)
  if (era_lista) as.list(nuevas) else nuevas
}

# Renombra una lista cuya clave es una facultad. La clave se normaliza con
# `.cm_criterios_fac_key`, que es como el motor la busca. Si dos facultades
# reales caen en el mismo seudónimo, la segunda entrada quedaría inalcanzable
# para el motor (`[[` toma la primera): se conserva y se avisa.
.pulso_anon_traducir_claves_facultad <- function(lst, mapa, ctx) {
  if (!is.list(lst) || !length(lst) || is.null(names(lst))) return(lst)
  nuevos <- .pulso_anon_traducir_claves(names(lst), mapa, ctx, normalizar = .cm_criterios_fac_key)
  if (anyDuplicated(nuevos[nzchar(nuevos)])) {
    ctx$colisiones <- ctx$colisiones + 1L
  }
  names(lst) <- nuevos
  lst
}

#' Reescribe una suite de criterios con el mapa.
#'
#' Cubre los cuatro sitios de la suite que nombran valores o facultades:
#' `byVariable[[id]]$categories`, `byVariable[[id]]$exceptions` (clave de
#' facultad y categorías de cada excepción), `courseLevelRanges` y
#' `minEligible$byFaculty`. `manualExcludedClassrooms` lleva códigos de
#' curso-horario, que el anonimizador no cambia.
#'
#' Devuelve la suite y cuántas claves o categorías se tradujeron.
.pulso_anon_traducir_seleccion <- function(seleccion, mapa, ctx = NULL) {
  ctx <- ctx %||% .pulso_anon_ctx_nuevo()
  if (!is.list(seleccion) || !length(mapa)) return(list(seleccion = seleccion, n = 0L))
  n0 <- ctx$n
  by <- seleccion$byVariable
  if (is.list(by) && length(by)) {
    for (id in names(by)) {
      crit <- by[[id]]
      if (!is.list(crit)) next
      if (length(crit$categories)) {
        crit$categories <- .pulso_anon_traducir_claves(crit$categories, mapa, ctx)
      }
      ex <- crit$exceptions
      if (is.list(ex) && length(ex)) {
        for (k in seq_along(ex)) {
          if (is.list(ex[[k]]) && length(ex[[k]]$categories)) {
            ex[[k]]$categories <- .pulso_anon_traducir_claves(ex[[k]]$categories, mapa, ctx)
          }
        }
        crit$exceptions <- .pulso_anon_traducir_claves_facultad(ex, mapa, ctx)
      }
      by[[id]] <- crit
    }
    seleccion$byVariable <- by
  }
  if (is.list(seleccion$courseLevelRanges) && length(seleccion$courseLevelRanges)) {
    seleccion$courseLevelRanges <- .pulso_anon_traducir_claves_facultad(
      seleccion$courseLevelRanges, mapa, ctx
    )
  }
  me <- seleccion$minEligible
  if (is.list(me) && is.list(me$byFaculty) && length(me$byFaculty)) {
    me$byFaculty <- .pulso_anon_traducir_claves_facultad(me$byFaculty, mapa, ctx)
    seleccion$minEligible <- me
  }
  list(seleccion = seleccion, n = as.integer(ctx$n - n0))
}

# Avisa lo que la pasada no pudo decidir sola: sólo el conteo y la causa. Una
# clave ambigua deriva del valor original, y el aviso termina en una consola,
# un log o un CI cuyo texto puede copiarse al repo, que es público.
.pulso_anon_ctx_avisar <- function(ctx) {
  if (length(ctx$ambiguas)) {
    warning(sprintf(
      paste0("Anonimizar criterios: %d valor(es) con más de un seudónimo posible, porque ",
             "dos valores originales comparten clave o un mismo valor recibió seudónimos ",
             "distintos en dos tablas; se tradujeron al primero."),
      length(ctx$ambiguas)
    ), call. = FALSE)
  }
  if (ctx$colisiones > 0L) {
    warning(sprintf(
      paste0("Anonimizar criterios: en %d mapa(s) por facultad dos facultades quedaron con ",
             "la misma clave; el motor sólo leerá la primera entrada."),
      ctx$colisiones
    ), call. = FALSE)
  }
  invisible(NULL)
}

#' Recorre el estado traduciendo las decisiones guardadas.
#'
#' Primero toda suite de criterios, que se busca por FORMA (una lista con
#' `byVariable`) y no por ruta: el estado guarda la suite en más de un sitio —el
#' marco construido, su config y la config del workspace— y una lista de rutas
#' quedaría desactualizada al primer módulo que persista la suya. Después las
#' demás listas de Cálculo de muestra (pulso_anonimizar_textos_estado.R).
#'
#' @param pares valores crudos que el anonimizador cambió en las tablas
#'   (original -> anonimizado), además del diccionario de nombres. Cubren lo
#'   que el barrido de prosa cambió palabra por palabra.
#' @return lista con `estado`, `traducidas` (suite), `valores_estado` (resto de
#'   Cálculo de muestra) y `ambiguas`.
.pulso_anon_traducir_criterios <- function(estado, diccionario, pares = character(),
                                           profundidad = 0L, max_profundidad = 12L) {
  mapa <- .pulso_anon_mapa_categorias(diccionario, pares)
  vacio <- list(estado = estado, traducidas = 0L, valores_estado = 0L, ambiguas = 0L)
  if (!length(mapa)) return(vacio)
  ctx <- .pulso_anon_ctx_nuevo()
  recorrer <- function(x, prof) {
    if (prof > max_profundidad || !is.list(x) || !length(x)) return(x)
    if (is.data.frame(x)) return(x)
    if (is.list(x$byVariable) && length(x$byVariable)) {
      return(.pulso_anon_traducir_seleccion(x, mapa, ctx)$seleccion)
    }
    for (i in seq_along(x)) {
      hijo <- x[[i]]
      if (is.list(hijo)) x[[i]] <- recorrer(hijo, prof + 1L)
    }
    x
  }
  estado <- recorrer(estado, profundidad)
  traducidas <- as.integer(ctx$n)

  raw <- .pulso_anon_unir_pares(diccionario, pares)
  textos <- .pulso_anon_traducir_textos_estado(estado, raw, mapa, ctx)
  .pulso_anon_ctx_avisar(ctx)
  list(
    estado = textos$estado,
    traducidas = traducidas,
    valores_estado = as.integer(ctx$n) - traducidas,
    ambiguas = length(ctx$ambiguas)
  )
}
