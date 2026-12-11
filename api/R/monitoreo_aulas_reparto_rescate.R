# monitoreo_aulas_reparto_rescate.R — la última pasada del reparto de
# aplicadores: ninguna cita queda sin aplicador si el equipo podía cubrirla.
#
# El reparto asigna cita a cita, de la más temprana a la más tardía, y elige a
# quien menos carga lleva. Esa elección no mira hacia adelante. Ejemplo,
# validado con agendas sintéticas (10-12):
#
#   CH 13 a las 16:00 (ocupa 15:30 a 16:30): la pueden Ana (06:30 a 16:30) y
#   Beto (15:30 a 18:00). Beto lleva menos carga y se la lleva.
#   CH 14 a las 16:30 (ocupa 16:00 a 17:00): solo la puede Beto, que ya está
#   ocupado. Queda "sin aplicador".
#
# Con CH 13 en Ana y CH 14 en Beto el día quedaba cubierto entero. Además, la
# pasada que junta viajes mueve asignaciones entre personas y puede dejar libre
# a alguien a la hora de una cita que ya se había declarado sin cubrir.
#
# Esta pasada recorre las citas sin cubrir (en orden de fecha, hora y código) y
# prueba dos cosas, en este orden:
#
#   1. alguien que la cubre y está libre: se le asigna (menor carga primero,
#      luego el orden de desempate vigente);
#   2. alguien que la cubre pero tiene UNA asignación encima: si esa asignación
#      la puede tomar otra persona libre, se le pasa y la cita queda cubierta.
#
# Cubrir una cita pesa más que la equidad o la concentración: una cita sin
# aplicador es una aplicación que no se hace. Las fijadas no se mueven nunca, y
# una cita de hora ilegible sigue sin cubrir porque no tiene hora contra la que
# buscar a nadie.

#' Rescata las citas sin cubrir que el equipo sí podía cubrir.
#'
#' @param citas lista de citas pactadas del reparto (`codigo`, `fecha`, `ini`,
#'   `ini_ocupado`, `fin`, `inicio`, `fin_hhmm`).
#' @param asignaciones lista fecha -> items del payload.
#' @param no_cubiertos lista fecha -> códigos sin cubrir.
#' @param puede función `(nombre, fecha, cita, ocupadas)` -> lógico: la oferta
#'   del día cubre la ocupación y no se solapa con lo ya asignado.
#' @param nombres aplicadores de la oferta.
#' @param prioridad orden de desempate vigente (semilla).
#' @param nueva función `(cita, nombre)` -> item del payload para una
#'   asignación automática.
#' @return lista con `asignaciones`, `no_cubiertos` y `rescatadas` (códigos que
#'   pasaron a tener aplicador).
#' @keywords internal
monitoreo_aulas_reparto_rescatar <- function(citas, asignaciones, no_cubiertos,
                                             puede, nombres, prioridad, nueva) {
  rescatadas <- character(0)
  if (!length(citas) || !length(no_cubiertos) || !length(nombres)) {
    return(list(asignaciones = asignaciones, no_cubiertos = no_cubiertos,
                rescatadas = rescatadas))
  }
  cita_de <- list()
  for (c0 in citas) cita_de[[c0$codigo]] <- c0

  estado <- function() {
    ocup <- list()
    carga <- stats::setNames(rep(0L, length(nombres)), nombres)
    for (fecha in names(asignaciones)) {
      for (item in asignaciones[[fecha]]) {
        c0 <- cita_de[[item$codigo]]
        if (is.null(c0)) next
        clave <- paste(item$aplicador, fecha, sep = "\r")
        ocup[[clave]] <- c(ocup[[clave]], list(c(c0$ini_ocupado, c0$fin, item$codigo, c0$sede_id %||% 0)))
        if (item$aplicador %in% names(carga)) {
          carga[[item$aplicador]] <- carga[[item$aplicador]] + 1L
        }
      }
    }
    list(ocupadas = ocup, carga = carga)
  }
  # `puede` espera bloques numéricos c(ini, fin, sede); el estado guarda
  # también el código para saber qué asignación estorba.
  ventanas <- function(ocup) {
    lapply(ocup, function(bs) lapply(bs, function(b) as.numeric(b[c(1L, 2L, 4L)])))
  }
  elegir <- function(quienes, carga) {
    quienes[order(vapply(quienes, function(n) carga[[n]], numeric(1)),
                  match(quienes, prioridad), method = "radix")][[1L]]
  }

  pendientes <- list()
  for (fecha in names(no_cubiertos)) {
    for (cod in no_cubiertos[[fecha]]) {
      c0 <- cita_de[[cod]]
      if (!is.null(c0) && identical(c0$fecha, fecha)) pendientes[[length(pendientes) + 1L]] <- c0
    }
  }
  if (!length(pendientes)) {
    return(list(asignaciones = asignaciones, no_cubiertos = no_cubiertos,
                rescatadas = rescatadas))
  }
  pendientes <- pendientes[order(
    vapply(pendientes, function(x) x$fecha, character(1)),
    vapply(pendientes, function(x) x$ini, numeric(1)),
    vapply(pendientes, function(x) x$codigo, character(1)),
    method = "radix"
  )]

  for (c0 in pendientes) {
    st <- estado()
    ocup <- ventanas(st$ocupadas)
    fecha <- c0$fecha
    libres <- nombres[vapply(nombres, function(n) puede(n, fecha, c0, ocup), logical(1))]
    elegido <- ""
    if (length(libres)) {
      elegido <- elegir(libres, st$carga)
    } else {
      # Un cambio: P cubre la cita salvo por UNA asignación automática que otra
      # persona libre puede tomar.
      for (p in prioridad) {
        sin_p <- ocup
        sin_p[[paste(p, fecha, sep = "\r")]] <- list()
        if (!puede(p, fecha, c0, sin_p)) next
        # Estorba lo que se pisa en horas y, con sedes declaradas, lo que es
        # de otra sede ese día (`.marep_solapa`).
        bloques_p <- st$ocupadas[[paste(p, fecha, sep = "\r")]] %||% list()
        estorban <- Filter(function(b) {
          .marep_solapa(list(as.numeric(b[c(1L, 2L, 4L)])), c0$ini_ocupado, c0$fin,
                        c0$sede_id %||% 0)
        }, bloques_p)
        if (length(estorban) != 1L) next
        cod_b <- as.character(estorban[[1L]][[3L]])
        # Sin esa asignación, lo que le queda a P tiene que dejarle tomar la cita.
        resto <- ocup
        resto[[paste(p, fecha, sep = "\r")]] <- lapply(
          Filter(function(b) !identical(as.character(b[[3L]]), cod_b), bloques_p),
          function(b) as.numeric(b[c(1L, 2L, 4L)])
        )
        if (!puede(p, fecha, c0, resto)) next
        item_b <- NULL
        for (it in asignaciones[[fecha]]) {
          if (identical(it$codigo, cod_b)) item_b <- it
        }
        if (is.null(item_b) || isTRUE(item_b$fijada)) next
        b0 <- cita_de[[cod_b]]
        relevos <- setdiff(nombres, p)
        relevos <- relevos[vapply(relevos, function(q) puede(q, fecha, b0, ocup), logical(1))]
        if (!length(relevos)) next
        q <- elegir(relevos, st$carga)
        items <- asignaciones[[fecha]]
        for (k in seq_along(items)) {
          if (identical(items[[k]]$codigo, cod_b)) items[[k]]$aplicador <- q
        }
        asignaciones[[fecha]] <- items
        elegido <- p
        break
      }
    }
    if (!nzchar(elegido)) next
    asignaciones[[fecha]] <- c(asignaciones[[fecha]], list(nueva(c0, elegido)))
    no_cubiertos[[fecha]] <- setdiff(no_cubiertos[[fecha]], c0$codigo)
    if (!length(no_cubiertos[[fecha]])) no_cubiertos[[fecha]] <- NULL
    rescatadas <- c(rescatadas, c0$codigo)
  }
  list(asignaciones = asignaciones, no_cubiertos = no_cubiertos, rescatadas = rescatadas)
}
