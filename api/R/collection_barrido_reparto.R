# collection_barrido_reparto.R — el reparto de los casos de muestra entre operadores, por cuota (ADR 0155 §4,
# etapa 5; prototipo aprobado v42, telefonica.entrega, función reparto()).
#
# Qué es una cuota: los valores de UNA variable de cuota, que es uno de los estratos de la campaña. Sin variable
# hay una sola cuota ("Todos los casos"). Los casos son los de MUESTRA de la base del cliente de la ronda en curso
# o, sin ella, de la selección de Cálculo (la base de barrido los arma en collection_barrido_base.R); el respaldo sale sin Responsable, como antes: se asigna cuando
# la muestra de su estrato se agota.
#
#   - Cuántos casos recibe cada operador de una cuota: n_cuota * carga / suma de cargas de la cuota, por mayor
#     resto (el del prototipo). Las cargas van de 0.1 a 2.0 en pasos de 0.1 y se cuentan en décimos enteros, así
#     los restos se comparan exactos; a igual resto gana quien lleva menos casos en las cuotas ya repartidas
#     (en el orden de las cuotas) y, si siguen empatados, el que va antes en la lista de la cuota.
#   - Cuáles: dentro de cada cuota los casos se ordenan por id y se barajan con una semilla derivada de la
#     semilla del reparto y del valor de la cuota; después se entregan en bloques, en el orden de los operadores
#     de la cuota. Misma semilla y misma configuración, misma asignación; otra semilla cambia los casos de cada
#     operador, no las cantidades.
#   - Una cuota sin operadores deja sus casos sin Responsable y se nombra en `sin_operadores`; nada se descarta
#     en silencio. Un valor vacío de la variable de cuota es su propia cuota, "Sin dato".
#
# La configuración (`asignacion` de material_telefonica_config) no guarda datos personales: nombres de
# operador (los responsables de la campaña), valores de un estrato, cargas y la semilla. Este reparto se calcula
# al leer; el que está en uso se guarda en collection_telefonica_reparto_vigente.R.

.MBR_UNA_CUOTA <- "Todos los casos"
.MBR_SIN_DATO <- "Sin dato"
.MBR_CARGA_DECIMOS <- c(min = 1L, max = 20L, defecto = 10L)
.MBR_CLAVES <- c("variable_cuota", "semilla", "operadores_por_cuota", "carga")
.MBR_SEMILLA_MAX <- .Machine$integer.max

# ---- Motor puro -----------------------------------------------------------------------------------------

# Cuántos casos de una cuota recibe cada operador. `decimos` son las cargas en décimos (enteros, en el orden de
# los operadores de la cuota). Mayor resto con aritmética entera: n * k_i = K * base_i + resto_i. Entre restos
# iguales el caso extra va a quien lleva menos casos en las cuotas ya repartidas (`acumulado`) y, si siguen
# empatados, al que va antes en la lista: con los mismos operadores en varias cuotas, los primeros no se llevan
# un caso extra por cuota. Las cantidades siguen saliendo de la carga; esto sólo decide a quién va el extra.
.mbr_cantidades <- function(n, decimos, acumulado = integer(length(decimos))) {
  if (!length(decimos)) return(integer(0))
  total <- sum(decimos)
  producto <- as.numeric(n) * decimos
  base <- producto %/% total
  resto <- producto %% total
  faltan <- as.integer(n - sum(base))
  extra <- order(-resto, acumulado, seq_along(resto))[seq_len(faltan)]
  base[extra] <- base[extra] + 1
  as.integer(base)
}

# Carga en décimos: NA si no es un número de 0.1 a 2.0 en pasos de 0.1.
.mbr_decimos <- function(x) {
  v <- suppressWarnings(as.numeric(unlist(x)))
  if (length(v) != 1L || !is.finite(v)) return(NA_integer_)
  d <- v * 10
  if (abs(d - round(d)) > 1e-6) return(NA_integer_)
  d <- as.integer(round(d))
  if (d < .MBR_CARGA_DECIMOS[["min"]] || d > .MBR_CARGA_DECIMOS[["max"]]) NA_integer_ else d
}

#' Reparte los casos de muestra entre operadores, por cuota (función pura).
#'
#' @param casos data.frame con `id` (texto, único) y `cuota` (texto) de cada caso de muestra.
#' @param operadores_por_cuota lista con nombre: cuota -> operadores que la atienden, en su orden.
#' @param carga lista o vector con nombre: operador -> carga (0.1 a 2.0); sin entrada, 1.0.
#' @param semilla entero.
#' @return list(cuotas = data.frame(valor, casos), cantidades = cuota -> cantidades por operador,
#'   ids, responsable (alineado con `ids`, NA sin operador), sin_operadores, sin_asignar).
#' @keywords internal
.mbr_repartir <- function(casos, operadores_por_cuota, carga, semilla) {
  ids <- as.character(casos$id)
  cuota <- as.character(casos$cuota)
  valores <- sort(unique(cuota), method = "radix")
  # "Sin dato" al final: es la cuota de los casos sin valor en la variable, no un valor más.
  valores <- c(setdiff(valores, .MBR_SIN_DATO), intersect(valores, .MBR_SIN_DATO))
  responsable <- rep(NA_character_, length(ids))
  cantidades <- list(); sin_operadores <- character(0)
  # Casos acumulados por operador en las cuotas ya repartidas, en el orden estable de `valores`.
  acumulado <- integer(0)
  for (q in valores) {
    filas <- which(cuota == q)
    ops <- .mbp_textos(operadores_por_cuota[[q]])
    if (!length(ops)) { sin_operadores <- c(sin_operadores, q); next }
    decimos <- vapply(ops, function(o) {
      d <- if (is.null(carga[[o]])) NA_integer_ else .mbr_decimos(carga[[o]])
      if (is.na(d)) .MBR_CARGA_DECIMOS[["defecto"]] else d
    }, integer(1))
    previos <- vapply(ops, function(o) if (o %in% names(acumulado)) acumulado[[o]] else 0L, integer(1))
    n_op <- stats::setNames(.mbr_cantidades(length(filas), decimos, previos), ops)
    acumulado[ops] <- previos + n_op
    cantidades[[q]] <- n_op
    # Orden por id (no depende del orden de entrada) y barajado con la semilla propia de la cuota.
    filas <- filas[order(ids[filas], method = "radix")]
    perm <- .cm_general_con_semilla(.cm_general_semilla_estrato(semilla, q), sample.int(length(filas)))
    responsable[filas[perm]] <- rep(ops, n_op)
  }
  list(cuotas = data.frame(valor = valores, casos = vapply(valores, function(q) sum(cuota == q), integer(1)),
                           stringsAsFactors = FALSE, row.names = NULL),
       cantidades = cantidades, ids = ids, responsable = responsable,
       sin_operadores = sin_operadores, sin_asignar = sum(is.na(responsable)))
}

# Lo que ve la pantalla: una fila por responsable (en su orden, también los que no reciben casos), con su carga,
# sus casos por cuota y el total. `cuotas_sin_casos` nombra las cuotas con operadores que la selección no tiene.
.mbr_publico <- function(r, asignacion, responsables) {
  por_operador <- lapply(.mbp_textos(responsables), function(o) {
    casos <- list()
    for (q in names(r$cantidades)) if (o %in% names(r$cantidades[[q]])) casos[[q]] <- r$cantidades[[q]][[o]]
    if (!length(casos)) casos <- stats::setNames(list(), character(0))
    list(operador = o, carga = asignacion$carga[[o]] %||% 1, casos = casos,
         total = as.integer(sum(unlist(casos), 0L)))
  })
  list(disponible = TRUE, causa = "",
       cuotas = lapply(seq_len(nrow(r$cuotas)), function(i) list(valor = r$cuotas$valor[[i]], casos = r$cuotas$casos[[i]])),
       por_operador = por_operador, sin_operadores = as.list(r$sin_operadores),
       cuotas_sin_casos = as.list(setdiff(names(asignacion$operadores_por_cuota), r$cuotas$valor)),
       sin_asignar = as.integer(r$sin_asignar))
}

.mbr_no_disponible <- function(causa) {
  list(disponible = FALSE, causa = causa, cuotas = list(), por_operador = list(), sin_operadores = list(),
       cuotas_sin_casos = list(), sin_asignar = 0L)
}

# ---- Configuración --------------------------------------------------------------------------------------

# La semilla por defecto: con base del cliente en la ronda en curso, la que sale de su huella; si no, la de la
# selección de Cálculo si hay una; si no, la fecha de hoy (AAAAMMDD).
.mbr_semilla_defecto <- function(s, campaign_id = NULL) {
  de_la_base <- .mtbc_semilla_de_la_base(s, campaign_id)
  if (!is.na(de_la_base)) return(de_la_base)
  sel <- tryCatch(.mbb_corrida(s), api_error = function(e) NULL)
  semilla <- suppressWarnings(as.integer(sel$corrida$corrida$semilla %||% NA))
  if (length(semilla) == 1L && !is.na(semilla)) semilla else as.integer(format(Sys.Date(), "%Y%m%d"))
}

.mbr_semilla <- function(x) {
  v <- suppressWarnings(as.numeric(unlist(x)))
  if (length(v) != 1L || !is.finite(v) || v != floor(v) || abs(v) > .MBR_SEMILLA_MAX) NA_integer_ else as.integer(v)
}

# Lo guardado, normalizado al leer. Lo que ya no existe se descarta sin error: la variable que dejó de ser
# estrato (y con ella sus cuotas), el operador que ya no es responsable y la carga sin forma (vuelve a 1.0).
# `carga` sale con todos los responsables, cada uno con la suya o 1.0.
.mbr_asignacion_leer <- function(x, estratos, responsables, semilla_defecto) {
  x <- if (is.list(x)) x else list()
  responsables <- .mbp_textos(responsables)
  variable <- .mtf_txt(x$variable_cuota)
  vigente <- !nzchar(variable) || variable %in% .mbp_textos(estratos)
  if (!vigente) variable <- ""
  semilla <- .mbr_semilla(x$semilla); if (is.na(semilla)) semilla <- semilla_defecto
  ops <- if (vigente && is.list(x$operadores_por_cuota)) x$operadores_por_cuota else list()
  ops <- ops[nzchar(trimws(names(ops) %||% character(0)))]
  operadores <- stats::setNames(lapply(ops, function(v) as.list(intersect(.mbp_textos(v), responsables))), trimws(names(ops)))
  if (!length(operadores)) operadores <- stats::setNames(list(), character(0))
  guardada <- if (is.list(x$carga)) x$carga else list()
  carga <- stats::setNames(lapply(responsables, function(o) {
    d <- if (is.null(guardada[[o]])) NA_integer_ else .mbr_decimos(guardada[[o]])
    (if (is.na(d)) .MBR_CARGA_DECIMOS[["defecto"]] else d) / 10
  }), responsables)
  if (!length(carga)) carga <- stats::setNames(list(), character(0))
  list(variable_cuota = variable, semilla = semilla, operadores_por_cuota = operadores, carga = carga)
}

# Los operadores de cada cuota que usa el motor. Sin variable y sin nada marcado, todos los responsables atienden
# la única cuota (la configuración anterior a la etapa 5 se lee así).
.mbr_operadores_efectivos <- function(asignacion, responsables) {
  if (!nzchar(asignacion$variable_cuota) && !length(asignacion$operadores_por_cuota)) {
    return(stats::setNames(list(as.list(.mbp_textos(responsables))), .MBR_UNA_CUOTA))
  }
  asignacion$operadores_por_cuota
}

# El `asignacion` del PUT, validado entero contra los estratos y los responsables que deja el mismo PUT. Se
# reemplaza entera; sin `semilla`, conserva la vigente. Devuelve list(asignacion, problemas).
.mbr_asignacion_pedida <- function(pedido, estratos, responsables, semilla_actual) {
  if (!is.list(pedido) || (length(pedido) && is.null(names(pedido)))) {
    return(list(problemas = "La asignación va con variable de cuota, semilla, operadores por cuota y carga"))
  }
  problemas <- character(0)
  responsables <- .mbp_textos(responsables)
  ajenas <- setdiff(names(pedido), .MBR_CLAVES)
  if (length(ajenas)) problemas <- c(problemas, sprintf("\"%s\" no es parte de la asignación", ajenas[[1]]))
  variable <- .mtf_txt(pedido$variable_cuota)
  if (nzchar(variable) && !variable %in% .mbp_textos(estratos)) {
    problemas <- c(problemas, sprintf("\"%s\" no es un estrato de la campaña: la cuota sale de un estrato", variable))
  }
  semilla <- if (is.null(pedido$semilla)) semilla_actual else .mbr_semilla(pedido$semilla)
  if (is.na(semilla)) problemas <- c(problemas, "La semilla es un número entero")
  forma_nombrada <- function(v) is.null(v) || (is.list(v) && (!length(v) || !is.null(names(v))))
  operadores <- stats::setNames(list(), character(0))
  if (!forma_nombrada(pedido$operadores_por_cuota)) {
    problemas <- c(problemas, "Los operadores por cuota van agrupados por el valor de la cuota")
  } else {
    for (q in names(pedido$operadores_por_cuota)) {
      clave <- trimws(q)
      if (!nzchar(clave)) { problemas <- c(problemas, "Cada cuota va con su valor"); next }
      ops <- .mbp_textos(pedido$operadores_por_cuota[[q]])
      fuera <- setdiff(ops, responsables)
      if (length(fuera)) problemas <- c(problemas, sprintf("\"%s\" no está entre los responsables de la campaña", fuera[[1]]))
      operadores[[clave]] <- as.list(ops)
    }
  }
  carga <- stats::setNames(list(), character(0))
  if (!forma_nombrada(pedido$carga)) {
    problemas <- c(problemas, "La carga va por operador")
  } else {
    for (o in names(pedido$carga)) {
      nombre <- trimws(o)
      if (!nombre %in% responsables) {
        problemas <- c(problemas, sprintf("\"%s\" no está entre los responsables de la campaña", nombre)); next
      }
      d <- .mbr_decimos(pedido$carga[[o]])
      if (is.na(d)) { problemas <- c(problemas, sprintf("La carga de \"%s\" va de 0.1 a 2.0, en pasos de 0.1", nombre)); next }
      carga[[nombre]] <- d / 10
    }
  }
  list(asignacion = list(variable_cuota = variable, semilla = semilla, operadores_por_cuota = operadores, carga = carga),
       problemas = unique(problemas))
}
