# Muestra rural guardada en el proyecto, por distrito (ADR 0158 §8).
#
#   hojas_ruta_muestra_rural = list(
#     schema = "hojas_ruta_muestra_rural_v1",
#     distritos = list(<ubigeo> = list(parametros, centros, avisos, margen, marco, creada_en))
#   )
#
# Cada distrito es su propio estrato: se selecciona con su n, su k y su semilla.
# Solo se guardan los centros titulares y sus reemplazos, no el marco entero.

HOJAS_RUTA_MUESTRA_RURAL_SCHEMA <- "hojas_ruta_muestra_rural_v1"
.HOJAS_RUTA_MUESTRA_RURAL_CLAVE <- "hojas_ruta_muestra_rural"

.hrr_parametro <- function(msg) stop_api(422, "E_HOJAS_RUTA_RURAL_PARAMETROS", msg)

#' Margen de error de la muestra rural para una proporción de 0.5 al 95 %.
#' Sin ICC solo se publica el margen bajo muestreo simple, rotulado así; con ICC,
#' DEFF = 1 + (k̄ − 1)·ICC con k̄ = Σk²/Σk (conglomerados de tamaño desigual).
#' @keywords internal
hojas_ruta_muestra_rural_margen <- function(encuestas, icc = NULL) {
  encuestas <- as.numeric(encuestas[encuestas > 0])
  n <- sum(encuestas)
  if (!n) return(list(n = 0L, k_medio = NA_real_, icc = NA_real_, deff = NA_real_, n_efectivo = NA_real_, margen_mas = NA_real_, margen = NA_real_))
  k_medio <- sum(encuestas^2) / n
  icc <- suppressWarnings(as.numeric(icc %||% NA_real_))[1]
  if (!is.na(icc) && (icc <= 0 || icc > 1)) .hrr_parametro("El ICC debe estar entre 0 y 1.")
  mas <- stats::qnorm(0.975) * sqrt(0.25 / n)
  deff <- if (is.na(icc)) NA_real_ else 1 + (k_medio - 1) * icc
  list(
    n = as.integer(n), k_medio = round(k_medio, 2), icc = icc,
    deff = round(deff, 3),
    n_efectivo = if (is.na(deff)) NA_real_ else round(n / deff, 1),
    margen_mas = round(mas, 4),
    margen = if (is.na(deff)) NA_real_ else round(mas * sqrt(deff), 4)
  )
}

.hrr_todo <- function(s) {
  x <- if (is.list(s)) s[[.HOJAS_RUTA_MUESTRA_RURAL_CLAVE]] else NULL
  if (!is.list(x) || !identical(x$schema, HOJAS_RUTA_MUESTRA_RURAL_SCHEMA)) {
    return(list(schema = HOJAS_RUTA_MUESTRA_RURAL_SCHEMA, distritos = list()))
  }
  x$distritos <- x$distritos %||% list()
  x
}

#' Muestra rural guardada (todos los distritos o uno).
#' @keywords internal
hojas_ruta_muestra_rural_get <- function(sid, ubigeo = NULL) {
  todo <- .hrr_todo(session_get(sid))
  if (!is.null(ubigeo) && nzchar(ubigeo)) {
    return(list(ok = TRUE, schema = todo$schema, ubigeo = ubigeo, muestra = todo$distritos[[ubigeo]] %||% NULL))
  }
  list(ok = TRUE, schema = todo$schema, distritos = todo$distritos)
}

# Filas de los centros elegidos y sus reemplazos, con los nombres del censo.
.hrr_filas_guardadas <- function(r, marco) {
  u <- r$upm
  nombre_de <- stats::setNames(as.character(marco$nombre), marco$codigo)
  guardar <- u$titular | !is.na(u$reemplaza_a)
  u <- u[guardar, , drop = FALSE]
  lapply(seq_len(nrow(u)), function(i) {
    cods <- u$centros[[i]]
    list(
      upm = u$upm[i], centros = as.list(cods), nombres = as.list(unname(nombre_de[cods])),
      poblacion = u$mos[i], viviendas = if (is.na(u$viviendas[i])) NULL else round(u$viviendas[i]),
      pi = round(u$pi[i], 6), titular = isTRUE(u$titular[i]), cierto = u$pi[i] >= 1 - 1e-9,
      encuestas = as.integer(u$encuestas[i]),
      reemplazo = if (is.na(u$reemplazo[i])) NULL else u$reemplazo[i],
      reemplaza_a = if (is.na(u$reemplaza_a[i])) NULL else u$reemplaza_a[i]
    )
  })
}

#' Selecciona la muestra rural de un distrito y la guarda en el proyecto.
#'
#' @param body list(ubigeo, n, k, semilla, icc, solo_rurales). `solo_rurales`
#'   es TRUE en un distrito con ciudad del atlas (ADR 0158 §1).
#' @keywords internal
hojas_ruta_muestra_rural_calcular <- function(sid, body = list()) {
  body <- if (is.list(body)) body else list()
  ubigeo <- trimws(as.character(body$ubigeo %||% ""))[1]
  if (!grepl("^[0-9]{6}$", ubigeo)) .hrr_parametro("Falta el ubigeo del distrito.")
  num <- function(x, def) { v <- suppressWarnings(as.numeric(unlist(x %||% def))[1]); if (is.na(v)) def else v }
  n <- as.integer(num(body$n, NA_real_))
  k <- as.integer(num(body$k, 8))
  semilla <- as.integer(num(body$semilla, 2017))
  if (is.na(n)) .hrr_parametro("Indica cuántas encuestas lleva el distrito.")
  icc <- if (is.null(body$icc) || identical(body$icc, "")) NULL else num(body$icc, NA_real_)
  solo_rurales <- isTRUE(as.logical(unlist(body$solo_rurales %||% FALSE))[1])

  marco <- hojas_ruta_marco_rural(ubigeo, area = if (solo_rurales) "rural" else NULL)
  if (!nrow(marco)) stop_api(422, "E_HOJAS_RUTA_RURAL_MARCO", "El distrito no tiene centros poblados en la capa del Censo 2017.")
  r <- hojas_ruta_muestra_rural(marco, n = n, k = k, semilla = semilla)
  centros <- .hrr_filas_guardadas(r, marco)
  margen <- hojas_ruta_muestra_rural_margen(r$upm$encuestas, icc)
  muestra <- list(
    ubigeo = ubigeo,
    parametros = list(n = n, k = k, semilla = semilla, icc = icc, solo_rurales = solo_rurales,
                      minimo_viviendas = r$parametros$minimo_viviendas, algoritmo = r$parametros$algoritmo),
    marco = list(centros = nrow(marco), con_poblacion = sum(!is.na(marco$poblacion) & marco$poblacion > 0),
                 unidades = nrow(r$upm), poblacion = sum(marco$poblacion, na.rm = TRUE)),
    centros = centros,
    encuestas = as.integer(sum(r$upm$encuestas)),
    margen = margen,
    avisos = r$avisos,
    creada_en = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  )
  todo <- .hrr_todo(session_get(sid))
  todo$distritos[[ubigeo]] <- muestra
  session_set(sid, "hojas_ruta_muestra_rural", todo)
  list(ok = TRUE, schema = todo$schema, ubigeo = ubigeo, muestra = muestra)
}

#' Quita la muestra rural de un distrito.
#' @keywords internal
hojas_ruta_muestra_rural_quitar <- function(sid, ubigeo) {
  todo <- .hrr_todo(session_get(sid))
  todo$distritos[[ubigeo]] <- NULL
  session_set(sid, "hojas_ruta_muestra_rural", if (length(todo$distritos)) todo else NULL)
  list(ok = TRUE, schema = todo$schema, ubigeo = ubigeo, muestra = NULL)
}

#' ¿El proyecto guarda una muestra rural? (capacidad del `.pulso`, ADR 0158 §8)
#' @keywords internal
.hojas_ruta_muestra_rural_exige_capacidad <- function(s) length(.hrr_todo(s)$distritos) > 0L
