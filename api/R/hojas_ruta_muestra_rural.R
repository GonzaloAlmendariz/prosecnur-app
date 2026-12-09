# Muestra rural por centros poblados en dos etapas (ADR 0158).
#
# Primera etapa: un sistemático PPS por estrato sobre los centros poblados del
# CPV 2017, con la población censada como medida y la lista ordenada distrito →
# código. Segunda etapa: k encuestas por centro sorteado (los ciertos llevan una
# toma proporcional a su población para no romper la autoponderación). Los
# centros con menos de `minimo_viviendas` se juntan con el más cercano de su
# distrito antes del sorteo. El reemplazo pareado es el siguiente centro de la
# lista del mismo distrito que no salió titular y hereda la π de la titular.

HOJAS_RUTA_ALGORITMO_RURAL <- "pps_centros_poblados_dos_etapas_v1"

.hrr_num <- function(x) {
  x <- suppressWarnings(as.numeric(x))
  x[!is.finite(x)] <- NA_real_
  x
}

.hrr_aviso <- function(level, code, message, ...) c(list(level = level, code = code, message = message), list(...))

# Distancia en km entre un punto y varios (haversine).
.hrr_distancia <- function(lat1, lon1, lat2, lon2) {
  rad <- pi / 180
  dlat <- (lat2 - lat1) * rad
  dlon <- (lon2 - lon1) * rad
  a <- sin(dlat / 2)^2 + cos(lat1 * rad) * cos(lat2 * rad) * sin(dlon / 2)^2
  6371 * 2 * atan2(sqrt(a), sqrt(pmax(0, 1 - a)))
}

#' Marco de centros poblados: deja fuera, con aviso, los que no tienen población.
.hrr_marco <- function(centros) {
  req <- c("codigo", "ubigeo", "poblacion")
  faltan <- setdiff(req, names(centros))
  if (length(faltan)) {
    stop_api(422, "E_HOJAS_RUTA_RURAL_MARCO", paste0("Al marco rural le faltan columnas: ", paste(faltan, collapse = ", ")))
  }
  df <- as.data.frame(centros, stringsAsFactors = FALSE)
  df$codigo <- as.character(df$codigo)
  df$ubigeo <- as.character(df$ubigeo)
  df$poblacion <- .hrr_num(df$poblacion)
  for (col in c("viviendas", "lat", "lon")) df[[col]] <- if (col %in% names(df)) .hrr_num(df[[col]]) else NA_real_
  if (!"nombre" %in% names(df)) df$nombre <- df$codigo
  df$estrato <- if ("estrato" %in% names(df)) as.character(df$estrato) else "total"
  df$estrato[is.na(df$estrato) | !nzchar(df$estrato)] <- "total"
  fuera <- is.na(df$poblacion) | df$poblacion <= 0
  avisos <- list()
  if (any(fuera)) {
    avisos[[1]] <- .hrr_aviso(
      "warning", "W_HOJAS_RUTA_RURAL_SIN_POBLACION",
      sprintf("%d centros poblados sin población en el directorio del CPV 2017 quedan fuera del marco.", sum(fuera)),
      codigos = df$codigo[fuera]
    )
  }
  df <- df[!fuera, , drop = FALSE]
  df <- df[order(df$ubigeo, df$codigo), , drop = FALSE]
  rownames(df) <- NULL
  list(marco = df, avisos = avisos)
}

#' Viviendas de cada centro; si faltan, se estiman con las personas por vivienda
#' de los centros de su distrito que tienen las dos cifras (si no hay, NA).
.hrr_viviendas <- function(df) {
  v <- df$viviendas
  falta <- is.na(v)
  if (!any(falta)) return(v)
  for (u in unique(df$ubigeo[falta])) {
    en <- df$ubigeo == u
    ok <- en & !is.na(df$viviendas) & df$viviendas > 0
    if (any(ok)) {
      ppv <- sum(df$poblacion[ok]) / sum(df$viviendas[ok])
      i <- en & falta
      v[i] <- df$poblacion[i] / ppv
    }
  }
  v
}

#' Junta cada centro con menos de `minimo` viviendas con el más cercano de su
#' distrito y estrato (sin coordenadas, con el siguiente de la lista) hasta pasar el mínimo.
#'
#' @return data.frame de UPM: upm, centros (lista), ubigeo, estrato, mos, viviendas, lat, lon.
.hrr_agrupar <- function(df, minimo) {
  df$viv_est <- .hrr_viviendas(df)
  upms <- lapply(seq_len(nrow(df)), function(i) list(
    centros = df$codigo[i], ubigeo = df$ubigeo[i], estrato = df$estrato[i],
    mos = df$poblacion[i], viviendas = df$viv_est[i], lat = df$lat[i], lon = df$lon[i],
    primero = df$codigo[i]
  ))
  repeat {
    viv <- vapply(upms, function(u) u$viviendas, numeric(1))
    chicas <- which(!is.na(viv) & viv < minimo)
    if (!length(chicas)) break
    i <- chicas[order(viv[chicas])][1]
    hermanas <- setdiff(which(vapply(upms, function(u) identical(u$ubigeo, upms[[i]]$ubigeo) && identical(u$estrato, upms[[i]]$estrato), logical(1))), i)
    if (!length(hermanas)) {
      upms[[i]]$viviendas <- NA_real_  # sola en su distrito: no se junta, sale con aviso
      upms[[i]]$sola <- TRUE
      next
    }
    con_coord <- !is.na(upms[[i]]$lat) && !is.na(upms[[i]]$lon)
    lat <- vapply(upms[hermanas], function(u) u$lat, numeric(1))
    lon <- vapply(upms[hermanas], function(u) u$lon, numeric(1))
    if (con_coord && any(!is.na(lat) & !is.na(lon))) {
      d <- .hrr_distancia(upms[[i]]$lat, upms[[i]]$lon, lat, lon)
      j <- hermanas[which.min(ifelse(is.na(d), Inf, d))]
    } else {
      despues <- hermanas[hermanas > i]
      j <- if (length(despues)) despues[1] else max(hermanas)
    }
    a <- upms[[i]]; b <- upms[[j]]
    w <- c(a$mos, b$mos)
    junta <- list(
      centros = c(a$centros, b$centros), ubigeo = a$ubigeo, estrato = a$estrato,
      mos = sum(w), viviendas = sum(c(a$viviendas, b$viviendas)),
      lat = if (all(!is.na(c(a$lat, b$lat)))) sum(c(a$lat, b$lat) * w) / sum(w) else (if (is.na(b$lat)) a$lat else b$lat),
      lon = if (all(!is.na(c(a$lon, b$lon)))) sum(c(a$lon, b$lon) * w) / sum(w) else (if (is.na(b$lon)) a$lon else b$lon),
      primero = min(a$primero, b$primero)
    )
    upms[[min(i, j)]] <- junta
    upms <- upms[-max(i, j)]
  }
  out <- data.frame(
    upm = vapply(upms, function(u) u$primero, character(1)),
    ubigeo = vapply(upms, function(u) u$ubigeo, character(1)),
    estrato = vapply(upms, function(u) u$estrato, character(1)),
    mos = vapply(upms, function(u) u$mos, numeric(1)),
    viviendas = vapply(upms, function(u) u$viviendas, numeric(1)),
    sola_bajo_minimo = vapply(upms, function(u) isTRUE(u$sola), logical(1)),
    stringsAsFactors = FALSE
  )
  out$centros <- lapply(upms, function(u) sort(u$centros))
  out <- out[order(out$ubigeo, out$upm), , drop = FALSE]
  rownames(out) <- NULL
  out
}

#' Reparto de un total entero entre estratos en proporción a su población, mayor resto.
.hrr_upm_por_estrato <- function(mos_estrato, m_total) {
  cuota <- m_total * mos_estrato / sum(mos_estrato)
  base <- floor(cuota)
  resto <- m_total - sum(base)
  if (resto > 0) {
    orden <- order(-(cuota - base), names(mos_estrato))
    base[orden[seq_len(resto)]] <- base[orden[seq_len(resto)]] + 1
  }
  base
}

#' Muestra rural en dos etapas.
#'
#' @param centros data.frame con codigo, ubigeo, poblacion y, si hay, nombre,
#'   viviendas, lat, lon y estrato.
#' @param n Encuestas totales.
#' @param k Encuestas por centro sorteado.
#' @param semilla Semilla del sorteo.
#' @param minimo_viviendas Viviendas mínimas de una UPM (por defecto 2k).
#' @return list(upm, avisos, parametros). `upm` trae una fila por UPM del marco
#'   con su π, si es titular, sus encuestas, su reemplazo pareado y la
#'   probabilidad final por persona (`f_persona`).
hojas_ruta_muestra_rural <- function(centros, n, k = 8L, semilla = 2017L, minimo_viviendas = NULL) {
  k <- as.integer(k)
  n <- as.integer(n)
  if (is.na(k) || k <= 0L) stop_api(422, "E_HOJAS_RUTA_RURAL_PARAMETROS", "Las encuestas por centro deben ser un entero positivo.")
  if (is.na(n) || n < k) stop_api(422, "E_HOJAS_RUTA_RURAL_PARAMETROS", "Las encuestas totales deben alcanzar al menos un centro poblado.")
  minimo <- if (is.null(minimo_viviendas)) 2 * k else as.numeric(minimo_viviendas)

  m <- .hrr_marco(centros)
  avisos <- m$avisos
  if (!nrow(m$marco)) stop_api(422, "E_HOJAS_RUTA_RURAL_MARCO", "El marco rural no tiene centros poblados con población.")
  upm <- .hrr_agrupar(m$marco, minimo)
  grupos <- vapply(upm$centros, length, integer(1))
  if (any(grupos > 1L)) {
    avisos[[length(avisos) + 1L]] <- .hrr_aviso(
      "info", "I_HOJAS_RUTA_RURAL_CENTROS_AGRUPADOS",
      sprintf("%d centros poblados con menos de %s viviendas se juntaron con el más cercano de su distrito en %d grupos.",
              sum(grupos[grupos > 1L]), format(minimo), sum(grupos > 1L))
    )
  }
  if (any(upm$sola_bajo_minimo)) {
    avisos[[length(avisos) + 1L]] <- .hrr_aviso(
      "warning", "W_HOJAS_RUTA_RURAL_CENTRO_SOLO_CHICO",
      "Hay distritos con un solo centro poblado bajo el mínimo de viviendas: entra igual a la selección.",
      upm = upm$upm[upm$sola_bajo_minimo]
    )
  }

  old_seed <- if (exists(".Random.seed", envir = .GlobalEnv, inherits = FALSE)) get(".Random.seed", envir = .GlobalEnv, inherits = FALSE) else NULL
  on.exit(if (!is.null(old_seed)) assign(".Random.seed", old_seed, envir = .GlobalEnv), add = TRUE)
  set.seed(as.integer(semilla))

  # Encuestas por estrato en proporción a su población (mayor resto). Con la
  # fracción f_h = n_h / ΣMOS_h, un centro con f_h·MOS ≥ k entra con certeza y
  # toma f_h·MOS encuestas; el resto se sortea con m'_h = (n_h - tomas ciertas)/k
  # centros de k encuestas. Así la probabilidad final por persona es f_h en los dos.
  mos_estrato <- tapply(upm$mos, upm$estrato, sum)
  n_h <- .hrr_upm_por_estrato(mos_estrato, n)

  upm$pi <- 0
  upm$titular <- FALSE
  upm$encuestas <- 0L
  upm$reemplazo <- NA_character_
  upm$reemplaza_a <- NA_character_
  m_h <- list()
  for (h in names(n_h)) {
    filas <- which(upm$estrato == h)
    f <- n_h[[h]] / sum(upm$mos[filas])
    ciertas <- filas[f * upm$mos[filas] >= k]
    tomas <- as.integer(round(f * upm$mos[ciertas]))
    upm$pi[ciertas] <- 1
    upm$titular[ciertas] <- TRUE
    upm$encuestas[ciertas] <- tomas
    resto <- setdiff(filas, ciertas)
    m_pedido <- max(0L, as.integer(round((n_h[[h]] - sum(tomas)) / k)))
    mh <- min(m_pedido, length(resto))
    if (mh < m_pedido) {
      avisos[[length(avisos) + 1L]] <- .hrr_aviso(
        "warning", "W_HOJAS_RUTA_RURAL_FALTAN_CENTROS",
        sprintf("El estrato %s pide %d centros y solo tiene %d: todos entran.", h, m_pedido, length(resto))
      )
    }
    m_h[[h]] <- length(ciertas) + mh
    if (!length(resto) || mh == 0L) next
    pik <- .hojas_ruta_sorteo_pi(upm$mos[resto], mh)
    sel <- .cm_aulas_recorrido_sistematico(pik, ids = upm$upm[resto])$indices
    upm$pi[resto] <- pik
    upm$titular[resto[sel]] <- TRUE
    upm$encuestas[resto[sel]] <- k
  }

  # Reemplazo pareado: siguiente centro de la lista del mismo distrito que no
  # salió titular ni es reemplazo de otra (vuelve al inicio del distrito).
  usados <- upm$titular
  for (i in which(upm$titular & upm$pi < 1 - 1e-9)) {
    mismos <- which(upm$ubigeo == upm$ubigeo[i])
    orden <- c(mismos[mismos > i], mismos[mismos < i])
    libres <- orden[!usados[orden]]
    if (length(libres)) {
      j <- libres[1]
      usados[j] <- TRUE
      upm$reemplazo[i] <- upm$upm[j]
      upm$reemplaza_a[j] <- upm$upm[i]
    }
  }
  sin_reemplazo <- sum(upm$titular & upm$pi < 1 - 1e-9 & is.na(upm$reemplazo))
  if (sin_reemplazo > 0) {
    avisos[[length(avisos) + 1L]] <- .hrr_aviso(
      "warning", "W_HOJAS_RUTA_RURAL_SIN_REEMPLAZO",
      sprintf("%d centros titulares no tienen reemplazo en su distrito.", sin_reemplazo)
    )
  }

  upm$f_persona <- ifelse(upm$titular, upm$pi * upm$encuestas / upm$mos, 0)
  upm$sola_bajo_minimo <- NULL
  list(
    upm = upm,
    avisos = avisos,
    parametros = list(
      algoritmo = HOJAS_RUTA_ALGORITMO_RURAL, n = n, k = k, semilla = as.integer(semilla),
      minimo_viviendas = minimo, upm_por_estrato = m_h,
      encuestas_por_estrato = as.list(n_h),
      encuestas = sum(upm$encuestas)
    )
  )
}
