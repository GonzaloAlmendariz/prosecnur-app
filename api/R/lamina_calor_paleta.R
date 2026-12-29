# =============================================================================
# lamina_calor_paleta.R — paleta y color de los mapas de calor (Gonzalo, 2026-12-20)
# =============================================================================
#
# El mapa de calor nativo (`heatmap/1`, lamina_heatmap_cruce.R) pinta cada celda con una de dos paletas: azul (la de
# siempre) o Likert (de naranja a verde, sin gris en el centro: el gris hacía ver la lámina apagada). Y el color puede ir
# por tramos (cinco cortes iguales del rango) o continuo (el tono exacto de cada cifra, interpolado en Lab entre los
# mismos cinco colores). La especificación lleva `paleta` y `color`; sin ellos rige lo de fábrica.

.CALOR_PALETAS <- c(azul = "calor", likert = "calor_likert")
.CALOR_COLORES <- c("continuo", "tramos")
.CALOR_FABRICA <- list(paleta = "azul", color = "continuo")
# 2026-12-29: dos opciones más para toda tabla de calor, por ahora ofrecidas en el mapa de públicos (`p_sintesis_calor`):
# `paleta = "propia"` con `colores` (el de la cifra más baja y el de la más alta) y `cortes`, los límites de los tramos que
# escribe el analista. Quien dibuje otra tabla de calor llama a `.lam_calor_modo()` y `.lam_calor_color()`, no a otra paleta.

#' Paleta y color del mapa de calor de una especificación, validados contra lo de fábrica
#' @keywords internal
.lam_calor_modo <- function(espec = NULL) {
  uno <- function(x, validos, defecto) {
    x <- if (is.null(x)) "" else tolower(trimws(as.character(unlist(x))[1]))
    if (length(x) && !is.na(x) && x %in% validos) x else defecto
  }
  modo <- list(paleta = uno(espec$paleta, names(.CALOR_PALETAS), .CALOR_FABRICA$paleta),
               color = uno(espec$color, .CALOR_COLORES, .CALOR_FABRICA$color))
  if (identical(tolower(as.character(espec$paleta %||% "")[1]), "propia") && length(espec$colores) %in% 2:3) {
    modo$paleta <- "propia"; modo$colores <- as.character(espec$colores)
  }
  if (length(espec$cortes)) modo$cortes <- sort(as.numeric(espec$cortes))
  modo
}

#' Los cinco colores de la paleta del mapa de calor
#' @param colores Con la paleta "propia", el color de la cifra más baja y el de la más alta (con tres, también el del medio).
#' @keywords internal
.lam_calor_tramos <- function(paleta = "azul", colores = NULL) {
  if (identical(paleta, "propia") && length(colores) %in% 2:3) return(.lam_calor_interpolar(colores, 5L))
  unlist(.std_paleta(.CALOR_PALETAS[[paleta %||% "azul"]] %||% "calor")$tramos)
}

#' `m` colores repartidos por igual entre los de una rampa, con los extremos exactos
#' @keywords internal
.lam_calor_interpolar <- function(colores, m) {
  if (m == 1L) return(colores[ceiling(length(colores) / 2)])
  if (m == length(colores)) return(colores)
  out <- grDevices::colorRampPalette(colores, space = "Lab")(m)
  out[c(1L, m)] <- colores[c(1L, length(colores))]
  out
}

#' Un color por cada tramo que separan los límites del analista
#' @keywords internal
.lam_calor_colores_cortes <- function(modo) .lam_calor_interpolar(.lam_calor_tramos(modo$paleta, modo$colores), length(modo$cortes) + 1L)

#' Color de cada valor: por tramos o continuo entre los cinco colores de la paleta
#' @keywords internal
.lam_calor_color <- function(v, lo, hi, modo = .lam_calor_modo()) {
  if (identical(modo$color, "tramos") && length(modo$cortes)) return(.lam_calor_colores_cortes(modo)[findInterval(v, modo$cortes) + 1L])
  tramos <- .lam_calor_tramos(modo$paleta, modo$colores)
  t <- (v - lo) / max(hi - lo, 1e-9)
  if (identical(modo$color, "tramos")) return(tramos[pmin(5L, pmax(1L, floor(t * 5) + 1L))])
  t <- pmin(1, pmax(0, t))
  # `colorRamp` en Lab no admite un solo valor: se le da uno más y se descarta.
  m <- grDevices::colorRamp(tramos, space = "Lab")(c(t, 0))[seq_along(t), , drop = FALSE]
  out <- grDevices::rgb(round(m[, 1]), round(m[, 2]), round(m[, 3]), maxColorValue = 255)
  # Lab va y vuelve con un redondeo: los cinco colores de la paleta salen exactos en sus puntos.
  k <- t * 4; exacto <- abs(k - round(k)) < 1e-9
  out[exacto] <- tramos[round(k[exacto]) + 1L]
  out
}

#' Escribe en la especificación del gráfico la paleta y el color pedidos en sus overrides
#'
#' Lo usan el mapa de calor por cruce y el radar que pasa a mapa de calor: `overrides$paleta_calor` y
#' `overrides$color_calor`, que la tarjeta escribe desde Forma.
#' @keywords internal
.calor_aplicar_mandos <- function(g, overrides = list()) {
  e <- attr(g, "pulso_espec")
  if (!is.list(e) || !identical(e$tipo, "heatmap_dim")) return(g)
  ov <- if (is.list(overrides)) overrides else list()
  e$paleta <- ov[["paleta_calor", exact = TRUE]]; e$color <- ov[["color_calor", exact = TRUE]]
  modo <- .lam_calor_modo(e); e$paleta <- modo$paleta; e$color <- modo$color
  # La imagen de respaldo (ruta anterior, mapas que no caben en la lámina nativa) también toma la paleta y el color;
  # ggplot reemplaza la escala de relleno anterior.
  if (inherits(g, "ggplot") && length(e$rango) == 2L && all(is.finite(e$rango))) {
    tramos <- .lam_calor_tramos(modo$paleta)
    escala <- if (identical(modo$color, "tramos")) {
      ggplot2::scale_fill_stepsn(colours = tramos, values = c(0.1, 0.3, 0.5, 0.7, 0.9), breaks = seq(e$rango[1], e$rango[2], length.out = 6)[2:5], limits = e$rango,
                                 oob = scales::squish, guide = "none", na.value = "transparent")
    } else {
      ggplot2::scale_fill_gradientn(colours = tramos, limits = e$rango, oob = scales::squish, guide = "none", na.value = "transparent")
    }
    g <- suppressMessages(g + escala)
  }
  attr(g, "pulso_espec") <- e
  g
}
