# =============================================================================
# monitoreo_territorial_distancia_propia.R — distancia del GPS a la manzana de su UMP
# =============================================================================
#
# Decisión D2 del Recorrido por GPS (Monitoreo territorial, 2026-11-16): la
# distancia que juzga el GPS de un formulario se mide contra la manzana de SU
# UMP, es decir, la manzana en uso que el formulario reportó (titular o
# reemplazo, `advance_block_id`). La manzana de la muestra más cercana sigue
# disponible como dato aparte (`distance_m`, `nearest_block_id`,
# `nearest_block_type`), sin cambios.
#
# Grano: un formulario (fila de `response_audit` o punto de la capa
# `gps_points`). Base: la manzana propia del formulario. Unidad: metros desde
# el GPS efectivo al borde del polígono INEI de esa manzana (0 si cae dentro),
# medidos en EPSG:3857 igual que `distance_m` para que las dos cifras se puedan
# comparar entre sí.
#
# Columnas que agrega:
#   own_block_id                 manzana en uso del formulario (id de la API).
#   own_block_distance_m         metros al borde de esa manzana; NA si no hay.
#   own_block_distance_source    "own_block" | "nearest_fallback".
#   own_block_fallback_reason    "" | sin_gps | sin_ump | sin_geometria.
#   nearest_geo_estado           estado calculado contra la más cercana.
#   nearest_gps_effective_estado ídem para el GPS efectivo.
#
# `geo_estado` y `gps_effective_estado` pasan a la regla de umbrales
# (150/300 m por defecto, `tcfg$geo_thresholds_m`) aplicada a
# `own_block_distance_m`. Cuando falta la geometría propia se conserva el
# estado de la más cercana y la fila lo declara con `nearest_fallback` y su
# causa: nunca se descarta en silencio.
#
# El id de la API tiene 15 caracteres y el IDMANZANA del INEI 14 más el sufijo
# de manzana: el último carácter de la API es ese sufijo ("0" sin sufijo, una
# letra se conserva). La equivalencia la resuelve
# `.monitoreo_territorial_resolve_blocks()`, la misma que usa el cruce actual.
#
# La función es idempotente: si la fila ya trae `nearest_geo_estado` (porque
# la capa de puntos del caché ya pasó por aquí), parte de ese estado.
# =============================================================================

.mtdp_geometria_cache <- new.env(parent = emptyenv())

#' Estado GPS a partir de una distancia en metros. Única regla de umbrales.
#' @keywords internal
monitoreo_territorial_geo_estado_por_distancia <- function(d, near_thr = 150, review_thr = 300) {
  d <- suppressWarnings(as.numeric(d))
  out <- rep("", length(d))
  ok <- is.finite(d)
  out[ok & d <= 1] <- "geo_ok"
  out[ok & d > 1 & d <= near_thr] <- "geo_cerca"
  out[ok & d > near_thr & d <= review_thr] <- "geo_revision"
  out[ok & d > review_thr] <- "geo_no_defendible"
  out
}

#' Rótulo de cruce geométrico a partir de una distancia en metros.
#' @keywords internal
monitoreo_territorial_geometry_match_por_distancia <- function(d, near_thr = 150, review_thr = 300) {
  d <- suppressWarnings(as.numeric(d))
  out <- rep("", length(d))
  ok <- is.finite(d)
  out[ok & d <= 1] <- "inside_selected_block_tolerance"
  out[ok & d > 1 & d <= near_thr] <- "near_150m"
  out[ok & d > near_thr & d <= review_thr] <- "review_150_300m"
  out[ok & d > review_thr] <- "far_gt_300m"
  out
}

#' Factor que pasa una distancia medida en EPSG:3857 a metros reales.
#'
#' La proyección web estira las distancias por 1/cos(latitud): a la latitud de
#' Lima un tramo de 145 m se mide como 148 m, y en Arequipa como 151 m, ya
#' del otro lado del umbral de 150 m. Para distancias de manzana (pocos cientos
#' de metros) basta multiplicar por el coseno de la latitud del punto; el error
#' que queda es menor que el redondeo a décimas.
#' @keywords internal
monitoreo_territorial_escala_mercator <- function(lat) {
  lat <- suppressWarnings(as.numeric(lat))
  out <- cos(lat * pi / 180)
  out[!is.finite(out)] <- 1
  out
}

.mtdp_umbrales <- function(tcfg) {
  list(
    cerca = .monitoreo_num(tcfg$geo_thresholds_m$cerca, 150),
    revision = .monitoreo_num(tcfg$geo_thresholds_m$revision, 300)
  )
}

.mtdp_chr <- function(df, col, n) {
  if (!is.data.frame(df) || !col %in% names(df)) return(rep("", n))
  v <- trimws(as.character(df[[col]]))
  v[is.na(v)] <- ""
  v
}

# Polígonos de las manzanas pedidas, en EPSG:3857, con la columna `own_id`
# (id operativo de la API). Un distrito sin cartografía o un id que no resuelve
# simplemente no aparece: la fila que lo necesite cae a `sin_geometria`.
.mtdp_geometria <- function(ids, ubigeos, operational_blocks, leer_distrito = NULL) {
  if (!requireNamespace("sf", quietly = TRUE) || !length(ids)) return(NULL)
  # Solo la cartografía empaquetada se memoriza: es fija dentro de la versión.
  memorizar <- is.null(leer_distrito)
  if (memorizar) leer_distrito <- .monitoreo_territorial_read_block_sf
  ob <- .monitoreo_territorial_rows_df(operational_blocks)
  piezas <- list()
  for (ub in unique(ubigeos[nzchar(ubigeos)])) {
    ids_ub <- unique(ids[ubigeos == ub])
    local <- if (nrow(ob) && "id_manzana" %in% names(ob)) {
      ob[trimws(as.character(ob$id_manzana)) %in% ids_ub, , drop = FALSE]
    } else {
      data.frame()
    }
    faltan <- setdiff(ids_ub, if (nrow(local)) trimws(as.character(local$id_manzana)) else character(0))
    if (length(faltan)) {
      local <- .monitoreo_territorial_rows_df(c(
        .monitoreo_territorial_df_rows(local),
        lapply(faltan, function(id) list(id_manzana = id, ubigeo = ub))
      ))
    }
    local <- local[!duplicated(trimws(as.character(local$id_manzana))), , drop = FALSE]
    clave <- paste(ub, paste(sort(trimws(as.character(local$id_manzana))), collapse = ","), sep = "|")
    hit <- .mtdp_geometria_cache[[clave]]
    if (memorizar && !is.null(hit)) {
      piezas[[length(piezas) + 1L]] <- hit
      next
    }
    # Una cartografía ilegible no debe tumbar el reporte entero: las filas de
    # ese distrito caen a la regla de la más cercana con motivo
    # "sin_geometria". Queda rastro en stderr con el ubigeo y la causa.
    sf_obj <- tryCatch(leer_distrito(ub), error = function(e) {
      message(sprintf("[distancia_propia] no se pudo leer la cartografía del ubigeo %s: %s", ub, conditionMessage(e)))
      NULL
    })
    if (is.null(sf_obj) || !nrow(sf_obj)) next
    resueltas <- .monitoreo_territorial_resolve_blocks(local, sf::st_drop_geometry(sf_obj))
    # El respaldo por ubigeo+zona+manzana con zona o manzana vacías casaría
    # cualquier polígono sin esos campos: no es una resolución.
    vacia <- resueltas$match_method == "ubigeo_zona_manzana" &
      (!nzchar(trimws(as.character(resueltas$zona))) | !nzchar(trimws(as.character(resueltas$manzana))))
    resueltas <- resueltas[!resueltas$geometry_unresolved & !vacia, , drop = FALSE]
    if (!nrow(resueltas)) next
    idx <- match(resueltas$resolved_id_manzana, sf_obj$.__id_manzana)
    ok <- !is.na(idx)
    if (!any(ok)) next
    pieza <- sf_obj[idx[ok], , drop = FALSE]
    pieza$own_id <- trimws(as.character(resueltas$id_manzana[ok]))
    pieza <- pieza[, "own_id"]
    # Misma razón: si la proyección falla, esas manzanas quedan "sin_geometria".
    pieza <- tryCatch(sf::st_transform(pieza, 3857), error = function(e) {
      message(sprintf("[distancia_propia] no se pudo proyectar las manzanas %s (ubigeo %s): %s",
                      paste(pieza$own_id, collapse = ","), ub, conditionMessage(e)))
      NULL
    })
    if (is.null(pieza)) next
    if (memorizar) {
      assign(clave, pieza, envir = .mtdp_geometria_cache)
    }
    piezas[[length(piezas) + 1L]] <- pieza
  }
  if (!length(piezas)) return(NULL)
  do.call(rbind, piezas)
}

#' Mide el GPS efectivo de cada formulario contra la manzana de su UMP.
#'
#' @param geo data.frame con `lat`, `lon`, `gps_parseable`, `geo_estado` y, si
#'   ya pasó por el GPS efectivo, `gps_effective_estado`. `lat`/`lon` son las
#'   coordenadas efectivas (las alternas ya reemplazaron a la primaria).
#' @param own_block_id id de la manzana en uso de cada fila (`advance_block_id`).
#' @param own_block_ubigeo ubigeo de esa manzana (`advance_block_ubigeo`); si
#'   viene vacío se toma de `operational_blocks`.
#' @param operational_blocks titulares y reemplazos de la ruta.
#' @param tcfg config territorial (umbrales).
#' @param leer_distrito lector de la cartografía de un distrito; NULL usa la
#'   empaquetada (`.monitoreo_territorial_read_block_sf`). Los tests lo
#'   reemplazan por polígonos sintéticos.
#' @return `geo` con las columnas `own_block_*` y los estados recalculados.
#' @keywords internal
monitoreo_territorial_distancia_propia <- function(geo,
                                                   own_block_id,
                                                   own_block_ubigeo = NULL,
                                                   operational_blocks = NULL,
                                                   tcfg = list(),
                                                   leer_distrito = NULL) {
  n <- if (is.data.frame(geo)) nrow(geo) else 0L
  if (!n) return(geo)
  own <- trimws(as.character(own_block_id %||% rep("", n)))
  own[is.na(own)] <- ""
  if (length(own) != n) own <- rep("", n)
  ub <- trimws(as.character(own_block_ubigeo %||% rep("", n)))
  ub[is.na(ub)] <- ""
  if (length(ub) != n) ub <- rep("", n)
  ob <- .monitoreo_territorial_rows_df(operational_blocks)
  if (nrow(ob) && all(c("id_manzana", "ubigeo") %in% names(ob))) {
    ub_de <- stats::setNames(trimws(as.character(ob$ubigeo)), trimws(as.character(ob$id_manzana)))
    faltan_ub <- !nzchar(ub) & nzchar(own)
    ub[faltan_ub] <- unname(ub_de[own[faltan_ub]])
    ub[is.na(ub)] <- ""
  }
  ub <- ifelse(nzchar(ub), .pulso_ceros_izq(6L, ub), "")

  # Estados de partida: los de la más cercana, recuperados si ya se aplicó.
  estado_cercana <- if ("nearest_geo_estado" %in% names(geo)) .mtdp_chr(geo, "nearest_geo_estado", n) else .mtdp_chr(geo, "geo_estado", n)
  efectivo_cercana <- if ("nearest_gps_effective_estado" %in% names(geo)) {
    .mtdp_chr(geo, "nearest_gps_effective_estado", n)
  } else if ("gps_effective_estado" %in% names(geo)) {
    .mtdp_chr(geo, "gps_effective_estado", n)
  } else {
    estado_cercana
  }
  geo$nearest_geo_estado <- estado_cercana
  geo$nearest_gps_effective_estado <- efectivo_cercana
  geo$geo_estado <- estado_cercana
  if ("gps_effective_estado" %in% names(geo)) geo$gps_effective_estado <- efectivo_cercana

  lat <- suppressWarnings(as.numeric(geo$lat %||% rep(NA_real_, n)))
  lon <- suppressWarnings(as.numeric(geo$lon %||% rep(NA_real_, n)))
  con_gps <- is.finite(lat) & is.finite(lon)
  dist <- rep(NA_real_, n)
  motivo <- rep("", n)
  motivo[!con_gps] <- "sin_gps"
  motivo[con_gps & !nzchar(own)] <- "sin_ump"
  medir <- which(con_gps & nzchar(own))
  if (length(medir)) {
    poligonos <- .mtdp_geometria(own[medir], ub[medir], ob, leer_distrito = leer_distrito)
    pos <- if (is.null(poligonos)) rep(NA_integer_, length(medir)) else match(own[medir], poligonos$own_id)
    motivo[medir[is.na(pos)]] <- "sin_geometria"
    con_poligono <- !is.na(pos)
    if (any(con_poligono)) {
      filas <- medir[con_poligono]
      pts <- sf::st_transform(
        sf::st_sfc(lapply(filas, function(i) sf::st_point(c(lon[[i]], lat[[i]]))), crs = 4326),
        3857
      )
      # Si la medición falla, las filas quedan con NA y motivo "sin_geometria"
      # (caen a la regla de la más cercana) en vez de tumbar el reporte.
      d <- tryCatch(
        as.numeric(sf::st_distance(pts, poligonos[pos[con_poligono], ], by_element = TRUE)),
        error = function(e) {
          message(sprintf("[distancia_propia] no se pudo medir contra las manzanas %s: %s",
                          paste(unique(own[filas]), collapse = ","), conditionMessage(e)))
          rep(NA_real_, length(filas))
        }
      )
      d <- d * monitoreo_territorial_escala_mercator(lat[filas])
      motivo[filas[!is.finite(d)]] <- "sin_geometria"
      dist[filas] <- round(d, 1)
    }
  }
  propia <- is.finite(dist)
  umbrales <- .mtdp_umbrales(tcfg)
  nuevo <- monitoreo_territorial_geo_estado_por_distancia(dist[propia], umbrales$cerca, umbrales$revision)
  # GPS impreciso (Gonzalo, 2026-12-11): fuera de la zona por distancia, pero el teléfono declara una precisión
  # peor que esa distancia. El punto puede estar en su manzana: no se juzga como fuera de zona, se dice.
  acc <- monitoreo_territorial_precision_gps(geo, n)
  impreciso <- propia & is.finite(acc) & acc > dist & monitoreo_territorial_geo_estado_por_distancia(dist, umbrales$cerca, umbrales$revision) %in%
    c("geo_revision", "geo_no_defendible")
  nuevo[impreciso[propia]] <- "geo_impreciso"
  geo$gps_impreciso <- impreciso
  geo$geo_estado[propia] <- nuevo
  if ("gps_effective_estado" %in% names(geo)) geo$gps_effective_estado[propia] <- nuevo
  geo$own_block_id <- own
  geo$own_block_distance_m <- dist
  geo$own_block_distance_source <- ifelse(propia, "own_block", "nearest_fallback")
  geo$own_block_fallback_reason <- ifelse(propia, "", motivo)
  geo
}

#' Precisión declarada del GPS con que se midió (el efectivo; si no viene, el
#' principal), en metros. NA cuando el teléfono no la reporta.
#' @keywords internal
monitoreo_territorial_precision_gps <- function(geo, n = nrow(geo)) {
  leer <- function(col) if (col %in% names(geo)) suppressWarnings(as.numeric(geo[[col]])) else rep(NA_real_, n)
  acc <- leer("gps_effective_accuracy_m")
  falta <- !is.finite(acc)
  acc[falta] <- leer("gps_accuracy_m")[falta]
  acc
}

# Columnas que viajan a `response_audit` y a la capa de puntos.
.monitoreo_territorial_distancia_propia_cols <- c(
  "own_block_id", "own_block_distance_m", "own_block_distance_source",
  "own_block_fallback_reason", "nearest_geo_estado", "gps_impreciso"
)

#' Copia las columnas de distancia propia de `geo` a la auditoría (mismas filas).
#' @keywords internal
monitoreo_territorial_distancia_propia_adjuntar <- function(audit, geo) {
  if (!is.data.frame(audit) || !is.data.frame(geo) || nrow(audit) != nrow(geo)) return(audit)
  if (!nrow(audit)) {
    for (col in setdiff(.monitoreo_territorial_distancia_propia_cols, names(audit))) {
      audit[[col]] <- if (identical(col, "own_block_distance_m")) numeric(0) else if (identical(col, "gps_impreciso")) logical(0) else character(0)
    }
    return(audit)
  }
  for (col in intersect(.monitoreo_territorial_distancia_propia_cols, names(geo))) audit[[col]] <- geo[[col]]
  audit
}

#' Estado GPS medido contra la manzana más cercana, para quien juzga la
#' cercanía a una manzana candidata (sugerencias de reconciliación espacial).
#' Con la regla D2 `geo_estado` mide la manzana propia; el de la más cercana
#' queda en `nearest_geo_estado`. Una auditoría anterior a D2 no la trae y su
#' `geo_estado` ya es el de la más cercana.
#' @keywords internal
monitoreo_territorial_geo_estado_cercana <- function(audit) {
  n <- if (is.data.frame(audit)) nrow(audit) else 0L
  estado <- .mtdp_chr(audit, "geo_estado", n)
  cercana <- .mtdp_chr(audit, "nearest_geo_estado", n)
  ifelse(nzchar(cercana), cercana, estado)
}

#' Distancia que decide el estado GPS de cada fila: la de la manzana propia
#' cuando existe; si la fila cayó a la regla anterior, la de la más cercana.
#' @param audit filas de la auditoría (o de la hoja de publicación).
#' @param cercana distancia a la más cercana ya leída por el llamador.
#' @keywords internal
monitoreo_territorial_distancia_juzgada <- function(audit, cercana) {
  n <- if (is.data.frame(audit)) nrow(audit) else 0L
  cercana <- suppressWarnings(as.numeric(cercana))
  if (length(cercana) != n) cercana <- rep(NA_real_, n)
  if (!n || !"own_block_distance_m" %in% names(audit)) return(cercana)
  propia <- suppressWarnings(as.numeric(audit$own_block_distance_m))
  ifelse(is.finite(propia), propia, cercana)
}

# Ubigeo de una manzana: el de la ruta si está; si no, los seis primeros
# dígitos del id (el IDMANZANA del INEI empieza por el ubigeo).
.mtdp_ubigeo_manzana <- function(block_id, route_blocks) {
  block_id <- trimws(.monitoreo_scalar(block_id, ""))
  if (!nzchar(block_id)) return("")
  block <- .monitoreo_publication_gps_route_block(route_blocks, block_id)
  ub <- if (is.list(block)) .monitoreo_publication_row_chr(block, c("ubigeo"), "") else ""
  if (!nzchar(ub) && grepl("^[0-9]{12}", block_id)) ub <- substr(block_id, 1L, 6L)
  ub
}

#' Banda GPS de la hoja interna `gps_territorio`.
#'
#' "Fuera de distrito" se decide por ubigeo, no por metros (decisión del lead,
#' 2026-11-16):
#' 1. Si la fila trae el ubigeo del punto (`spatial_ubigeo` y alias), se
#'    compara con el de la manzana de la UMP.
#' 2. Si no lo trae (el motor hoy no ubica el punto en un distrito), se usa un
#'    supuesto declarado: el GPS está en otro distrito cuando la manzana de la
#'    muestra más cercana es de otro ubigeo que la propia Y está más cerca que
#'    la propia. Exigir lo segundo evita marcar a quien declaró mal el
#'    distrito pero hizo la encuesta en su manzana: la "más cercana" se busca
#'    solo entre las manzanas del distrito declarado.
#' 3. Si no, la banda sale del estado medido contra la manzana propia:
#'    geo_ok y geo_cerca son "En zona"; geo_revision y geo_no_defendible,
#'    "Fuera de zona". La zona del punto, cuando viene, manda sobre esto.
#' Las etiquetas son la lista cerrada de la hoja (colores en el motor).
#' @keywords internal
monitoreo_territorial_gps_banda_publicacion <- function(row = NULL, status_key = "", distance = NA_real_, route_blocks = data.frame()) {
  row <- row %||% list()
  if (!is.list(row)) row <- as.list(row)
  banda_otro_distrito <- list(label = "Fuera de distrito", detail = "fuera del distrito de la UMP")
  if (status_key == "geo_sin_gps") return(list(label = "Sin GPS", detail = "sin coordenada"))
  if (status_key == "geo_sin_cruce") return(list(label = "Sin cruce territorial", detail = "sin ruta/crosswalk para evaluar GPS"))
  norm <- .monitoreo_publication_gps_norm_code
  chr <- function(cols) .monitoreo_publication_row_chr(row, cols, "")

  own_id <- chr(c("own_block_id", "advance_block_id", "id_manzana", "block_id"))
  nearest_id <- chr(c("nearest_block_id", "closest_block_id", "nearest_manzana"))
  own_block <- .monitoreo_publication_gps_route_block(route_blocks, own_id)
  own_ubigeo <- chr(c("advance_block_ubigeo", "ubigeo", "district_code"))
  own_zone <- chr(c("advance_block_zona", "zona"))
  if (is.list(own_block)) {
    block_ubigeo <- .monitoreo_publication_row_chr(own_block, c("ubigeo"), "")
    block_zone <- .monitoreo_publication_row_chr(own_block, c("zona"), "")
    if (nzchar(block_ubigeo)) own_ubigeo <- block_ubigeo
    if (nzchar(block_zone)) own_zone <- block_zone
  }

  spatial_ubigeo <- chr(c("spatial_ubigeo", "spatial_district_ubigeo", "gps_ubigeo", "point_ubigeo"))
  spatial_zone <- chr(c("spatial_zona", "spatial_zone", "gps_zona", "point_zona"))
  if (nzchar(spatial_ubigeo) && nzchar(own_ubigeo)) {
    if (!identical(norm(spatial_ubigeo), norm(own_ubigeo))) return(banda_otro_distrito)
    if (nzchar(spatial_zone) && nzchar(own_zone)) {
      if (identical(norm(spatial_zone), norm(own_zone))) return(list(label = "En zona", detail = "dentro de la zona de la UMP"))
      return(list(label = "Fuera de zona", detail = "fuera de la zona de la UMP"))
    }
  } else {
    nearest_ubigeo <- .mtdp_ubigeo_manzana(nearest_id, route_blocks)
    otro_distrito <- nzchar(nearest_ubigeo) && nzchar(own_ubigeo) && !identical(norm(nearest_ubigeo), norm(own_ubigeo))
    d_cercana <- suppressWarnings(as.numeric(.monitoreo_scalar(row$distance_m, NA_real_)))
    d_propia <- suppressWarnings(as.numeric(.monitoreo_scalar(row$own_block_distance_m, NA_real_)))
    mas_cerca_de_la_otra <- !is.finite(d_propia) || (is.finite(d_cercana) && d_cercana < d_propia)
    if (otro_distrito && mas_cerca_de_la_otra) return(banda_otro_distrito)
  }

  if (status_key %in% c("geo_ok", "geo_cerca")) return(list(label = "En zona", detail = "dentro de la zona de la UMP"))
  if (status_key == "geo_impreciso") return(list(label = "GPS impreciso", detail = "la precisión declarada es mayor que su distancia a la manzana"))
  if (status_key == "geo_revision") return(list(label = "Fuera de zona", detail = "fuera de la zona de la UMP, de 150 a 300 m de su manzana"))
  list(label = "Fuera de zona", detail = "fuera de la zona de la UMP, a más de 300 m de su manzana")
}
