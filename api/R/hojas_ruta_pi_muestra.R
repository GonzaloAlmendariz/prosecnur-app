# =============================================================================
# hojas_ruta_pi_muestra.R — π de titulares y reemplazos en la muestra (ADR 0131 §5, paso 3)
# =============================================================================
#
# Hasta aquí la π de la manzana sólo vivía en `resultado$marco_elegible` (estado
# de la sesión) y los reemplazos, sorteados con `sample(prob = M)` secuencial, no
# tenían π. La muestra publica ahora, por manzana:
#
#   - `estrato`: el estrato explícito del sorteo (el ubigeo con estrato distrito;
#     la provincia o el área de Lima en el modo estrato, ADR 0131 §1);
#   - `pi`: la probabilidad de inclusión de la manzana, con la misma fórmula y la
#     misma medida del sorteo (`.hojas_ruta_sorteo_medida`):
#       · estrato distrito: n_d · MOS_i / MOS_d con certezas por iteración;
#       · cuota por zona: lo mismo dentro de la zona, con la mezcla exacta de
#         π(⌊x_z⌋) y π(⌈x_z⌉), donde x_z son las rutas que la zona recibe en
#         promedio (regla `..._zona`). Hasta el 09-12-2026 era la π condicional a
#         las rutas que la zona sacó en el redondeo aleatorio, y con x_z < 1 eso
#         daba π cuatro veces mayor (zona con x_z = 0.25: 0.05 en vez de 0.0125);
#       · estrato provincia: la mezcla exacta de π(⌊e_d⌋) y π(⌈e_d⌉)
#         (`hojas_ruta_estrato_pi`), que suma n_h en el estrato;
#   - `pi_regla`: cuál de las tres;
#   - con el §1c (base 2025), `pi_distrito` y `distrito_condicion`, y la π es
#     π_c · π_d · π_i|d (`hojas_ruta_distritos_pi`).
#
# El reemplazo pareado de la MISMA zona hereda la π y el estrato de su titular
# (`pi_fuente = "hereda_titular"`): sustituye a la titular en su segmento y el
# peso de diseño sigue siendo el de ella. El de otra zona cambia la π y no la
# tiene: queda en NA con `pi_fuente = "otra_zona_sin_pi"` y un aviso, nunca con
# la π de la titular en silencio.
# =============================================================================

.hojas_ruta_pim_regla <- function(cfg, ambito) {
  pre <- if (identical(cfg$sampling_method, "sistematico")) "igual_probabilidad_" else if (.hojas_ruta_sorteo_es_tope(cfg)) "pps_tope_" else "pps_sistematico_"
  paste0(pre, ambito)
}

#' Rutas que la zona recibe en promedio con la cuota por zona: x_z = R_d · P_z / ΣP, el mismo reparto de
#' `.hojas_ruta_cuota_zona_rutas` (R_d son las rutas del distrito y P_z la población de la zona en la cuota).
#' NA si la zona no está en las celdas.
.hojas_ruta_pim_rutas_esperadas_zona <- function(cells, ubigeo, route_size, zona) {
  cells <- as.data.frame(cells, stringsAsFactors = FALSE)
  sel <- as.character(cells$ubigeo) == ubigeo
  if (!any(sel) || route_size <= 0L) return(NA_real_)
  zonas <- sub("^[^-]+-", "", as.character(cells$territorio[sel]))
  pob <- suppressWarnings(as.numeric(cells$poblacion[sel]))
  pob[!is.finite(pob) | pob < 0] <- 0
  cuota <- suppressWarnings(as.numeric(cells$cuota[sel]))
  rutas <- sum(cuota, na.rm = TRUE) / route_size
  if (sum(pob) <= 0 || !(zona %in% zonas)) return(NA_real_)
  rutas * sum(pob[zonas == zona]) / sum(pob)
}

#' Agrega `estrato`, `pi` y `pi_regla` a las titulares y `estrato`, `pi`,
#' `pi_fuente` a los reemplazos.
#'
#' @param blocks_df,replacement_blocks_df Titulares y reemplazos sorteados.
#' @param frame Marco sobre el que se sorteó (ya filtrado al marco elegible).
#' @param cells Celdas de la cuota (para las rutas esperadas de cada zona con cuota por zona).
#' @return list(blocks, replacements, alerts).
hojas_ruta_pi_muestra <- function(blocks_df, replacement_blocks_df, frame, cfg, cells = NULL) {
  alerts <- list()
  if (!is.data.frame(blocks_df) || !nrow(blocks_df)) {
    return(list(blocks = blocks_df, replacements = replacement_blocks_df, alerts = alerts))
  }
  modo_estrato <- hojas_ruta_estrato_vigente(cfg)
  route_size <- .hojas_ruta_route_size(cfg)
  asignacion <- if (modo_estrato) {
    hojas_ruta_estrato_asignacion(unlist(cfg$territorios, use.names = FALSE), as.integer(cfg$n_objetivo) %/% route_size, cfg)$distritos
  } else NULL
  por_zona <- identical(cfg$row_var, "zona") && !modo_estrato

  ub <- as.character(blocks_df$ubigeo)
  ids <- as.character(blocks_df$id_manzana)
  blocks_df$estrato <- if (modo_estrato) asignacion$estrato[match(ub, asignacion$ubigeo)] else ub
  blocks_df$pi <- NA_real_
  if (modo_estrato) {
    # ADR 0131 §1b: π de la ciudad, su condición (forzosa o sorteada) y su macrorregión.
    ia <- match(ub, asignacion$ubigeo)
    blocks_df$pi_ciudad <- asignacion$pi_ciudad[ia]
    blocks_df$ciudad_condicion <- asignacion$condicion[ia]
    blocks_df$grupo_ciudades <- asignacion$grupo[ia]
    # ADR 0131 §1c: π del distrito y su condición (forzoso o sorteado).
    if ("pi_distrito" %in% names(asignacion)) {
      blocks_df$pi_distrito <- asignacion$pi_distrito[ia]
      blocks_df$distrito_condicion <- asignacion$condicion_distrito[ia]
    }
  }
  blocks_df$pi_regla <- .hojas_ruta_pim_regla(cfg, if (modo_estrato) "estrato" else if (por_zona && !is.null(cells)) "zona" else if (por_zona) "zona_condicional" else "distrito")

  for (u in unique(ub)) {
    district_frame <- frame[as.character(frame$ubigeo) == u, , drop = FALSE]
    if (!nrow(district_frame)) next
    cfg_d <- .hojas_ruta_sorteo_cfg_distrito(cfg, district_frame)
    ambitos <- if (por_zona) split(seq_len(nrow(district_frame)), as.character(district_frame$zona)) else list(seq_len(nrow(district_frame)))
    for (filas in ambitos) {
      df <- district_frame[filas, , drop = FALSE]
      en_muestra <- which(ub == u & ids %in% as.character(df$id_manzana))
      if (!length(en_muestra)) next
      m <- .hojas_ruta_sorteo_medida(df, cfg_d)
      pi <- if (modo_estrato) {
        a <- asignacion[match(u, asignacion$ubigeo), , drop = FALSE]
        if ("pi_d_lo" %in% names(a)) hojas_ruta_distritos_pi(m, a) else hojas_ruta_ciudades_pi(m, a$pi_ciudad, a$n_lo, a$n_hi, a$f_n, a$share)
      } else if (por_zona && !is.null(cells)) {
        x_z <- .hojas_ruta_pim_rutas_esperadas_zona(cells, u, route_size, as.character(df$zona[[1]]))
        if (is.na(x_z)) .hojas_ruta_sorteo_pi(m, length(en_muestra)) else hojas_ruta_estrato_pi(m, x_z)
      } else {
        .hojas_ruta_sorteo_pi(m, length(en_muestra))
      }
      blocks_df$pi[en_muestra] <- pi[match(ids[en_muestra], as.character(df$id_manzana))]
    }
  }

  if (is.data.frame(replacement_blocks_df) && nrow(replacement_blocks_df)) {
    tit <- match(as.character(replacement_blocks_df$titular_id_manzana), ids)
    misma_zona <- !is.na(tit) & as.character(replacement_blocks_df$zona) == as.character(blocks_df$zona[tit]) &
      as.character(replacement_blocks_df$ubigeo) == ub[tit]
    misma_zona[is.na(misma_zona)] <- FALSE  # sin zona no se puede afirmar que es la misma: no hereda
    replacement_blocks_df$estrato <- blocks_df$estrato[tit]
    if (modo_estrato) for (k in intersect(c("pi_ciudad", "ciudad_condicion", "grupo_ciudades", "pi_distrito", "distrito_condicion"), names(blocks_df))) replacement_blocks_df[[k]] <- blocks_df[[k]][tit]
    replacement_blocks_df$pi <- ifelse(misma_zona, blocks_df$pi[tit], NA_real_)
    replacement_blocks_df$pi_fuente <- ifelse(misma_zona, "hereda_titular", "otra_zona_sin_pi")
    fuera <- sum(!misma_zona)
    if (fuera > 0L) {
      alerts[[length(alerts) + 1L]] <- list(
        level = "warn", code = "W_REPLACEMENT_PI_OTRA_ZONA",
        message = sprintf("%d reemplazo(s) están en otra zona que su titular: no heredan su probabilidad de inclusión y quedan sin π publicada. Con reemplazos de la misma zona (política pareada) la heredan.", fuera),
        reemplazos = as.integer(fuera)
      )
    }
    alerts <- c(alerts, hojas_ruta_distritos_avisos_reemplazo(blocks_df, replacement_blocks_df))  # ADR 0131 §1c
  }
  list(blocks = blocks_df, replacements = replacement_blocks_df, alerts = alerts)
}
