# =============================================================================
# graficos_espec_radar.R — lo que afirma un radar (ADR 0093, N6)
# =============================================================================
#
# El radar de la lámina 90 del recetario (recetario_m3c.R:75-93): los ejes en el
# sentido del reloj desde arriba, el eje desde el piso de los datos (la decena bajo
# el mínimo menos 3 puntos: `lo = 80` con los datos de la 90, de 91 a 98), anillos
# cada 5 puntos y, al
# lado, la tabla con las mismas cifras redondeadas que se leen en el radar.
#
# La espec la arma `graficar_radar()` con lo que ya resolvió (ejes, series, piso y
# paleta); la lámina la lee y no recalcula.

#' Especificación de un radar
#'
#' @param df_plot Datos largos con `.eje`, `.grupo` (factores) y `.valor` (0 a 1).
#' @param r_lim Límites radiales (0 a 1) que resolvió el graficador.
#' @param pal Colores por grupo (nombrados).
#' @param digits Decimales de las cifras de la tabla.
#' @param encabezado Rótulo de la primera columna de la tabla.
#' @param con_tabla ¿La lámina lleva la tabla al lado?
#' @param nota Nota al pie del gráfico (su caption), que pasa a la base.
#' @return Lista con `version`, `tipo`, `ejes`, `grupos`, `valores` (matriz eje × grupo, 0 a 1), `cifras`,
#'   `colores`, `lo` (piso en %), `anillos` (en %), `encabezado`, `con_tabla`, `nota`.
#' @keywords internal
.espec_radar <- function(df_plot, r_lim, pal = NULL, digits = 0L, encabezado = NULL, con_tabla = TRUE, nota = NULL) {
  ejes <- levels(df_plot$.eje); grupos <- levels(df_plot$.grupo)
  V <- matrix(NA_real_, length(ejes), length(grupos), dimnames = list(ejes, grupos))
  V[cbind(match(as.character(df_plot$.eje), ejes), match(as.character(df_plot$.grupo), grupos))] <- as.numeric(df_plot$.valor)
  # Un público sin casos (0/0, NA) no es un 0 %: se omite entero y, si sólo le falta un eje, la cifra dice «—»
  # (G11, Arte 2026-10-13: «Otro (especifique)» salía con 0 % en toda la tabla).
  con_casos <- colSums(is.finite(V)) > 0
  if (any(con_casos) && !all(con_casos)) { V <- V[, con_casos, drop = FALSE]; grupos <- grupos[con_casos] }
  sin_dato <- !is.finite(V); V[sin_dato] <- 0
  digits <- suppressWarnings(as.integer(digits)); if (!is.finite(digits) || digits < 0L) digits <- 0L
  cifras <- V; cifras[] <- .pulso_fmt_pct_half_up(as.numeric(V), digits); cifras[sin_dato] <- "—"
  lo <- round(100 * (r_lim[1] %||% 0)); hi <- round(100 * (r_lim[2] %||% 1)); if (!is.finite(hi) || hi <= lo) hi <- 100
  rango <- hi - lo   # graficos_radar_rango.R: el techo también sigue a los datos
  paso <- if (rango <= 30) 5 else if (rango <= 60) 10 else 20
  base_pal <- .std_paleta("actores")
  colores <- vapply(seq_along(grupos), function(j) {
    c0 <- if (!is.null(pal)) unname(pal[grupos[j]]) else NA_character_
    if (length(c0) && !is.na(c0) && nzchar(c0)) c0 else base_pal[(j - 1L) %% length(base_pal) + 1L]
  }, "")
  out <- list(version = "radar/1", tipo = "radar", ejes = ejes, grupos = grupos, valores = V, cifras = cifras,
       colores = stats::setNames(colores, grupos), lo = lo, hi = hi, anillos = seq(lo + paso, hi, by = paso),
       encabezado = encabezado %||% "Indicador", con_tabla = isTRUE(con_tabla), nota = nota)
  if (any(sin_dato)) out$sin_dato <- sin_dato   # el trazo no pasa por esos vértices (.radar_tramos)
  out
}

#' Los tramos de una serie del radar: los vértices seguidos que tienen dato
#'
#' Una pregunta que un público no respondió no vale 0: la línea se corta ahí en vez de ir al centro.
#' @param ok Un lógico por vértice, en el orden de los ejes.
#' @return Lista de índices; con todos los vértices, uno solo que vuelve al primero.
#' @keywords internal
.radar_tramos <- function(ok) {
  k <- length(ok)
  if (all(ok)) return(list(c(seq_len(k), 1L)))
  if (!any(ok)) return(list())
  giro <- (which(!ok)[1] + seq_len(k) - 1L) %% k + 1L   # se empieza después de un hueco: el primer tramo no queda partido
  r <- rle(ok[giro]); fin <- cumsum(r$lengths)
  lapply(which(r$values), function(i) giro[(fin[i] - r$lengths[i] + 1L):fin[i]])
}

#' Los valores de la especificación con NA donde el público no tiene dato (la matriz `valores` los guarda en 0)
#' @keywords internal
.radar_valores <- function(espec) { V <- espec$valores; if (!is.null(espec$sin_dato)) V[espec$sin_dato] <- NA_real_; V }

#' Qué vértices de un público tienen dato en la especificación
#' @keywords internal
.radar_con_dato <- function(espec, grupo) if (is.null(espec$sin_dato)) rep(TRUE, length(espec$ejes)) else !unname(espec$sin_dato[, grupo])
