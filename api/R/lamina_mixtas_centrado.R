# =============================================================================
# lamina_mixtas_centrado.R — el panel más corto de una fila se centra y el filete no llega a la leyenda
# =============================================================================
#
# Revisión de Gonzalo (2026-12-20) sobre la lámina de dos gráficos lado a lado: el gráfico de dos filas quedaba pegado
# arriba junto al de cuatro, con su mitad del panel vacía, y el filete vertical bajaba hasta casi tocar la leyenda.
#
# - En una fila de paneles, el gráfico que termina antes que su vecino baja la mitad de la diferencia: queda centrado
#   frente al más alto. El enunciado y su público no se mueven (los títulos siguen alineados).
# - La leyenda compartida de una fila sola va bajo los gráficos, no al pie de la lámina.
# - Un filete vertical que llegaría a una leyenda termina antes, con aire.

#' Corre en vertical las piezas `idx` del lienzo
#' @keywords internal
.lam_desplazar_piezas <- function(lz, idx, dy) {
  if (!length(idx) || abs(dy) < 1e-6) return(invisible(lz))
  emu <- round(dy * .EMU)
  for (i in idx) {
    xml <- lz$formas[[i]]
    m <- regmatches(xml, regexpr('<a:off x="-?[0-9]+" y="-?[0-9]+"/>', xml))
    if (length(m)) {
      y <- as.numeric(sub('.* y="(-?[0-9]+)".*', "\\1", m))
      nuevo <- sub('y="-?[0-9]+"', paste0('y="', format(y + emu, scientific = FALSE), '"'), m)
      lz$formas[[i]] <- sub(m, nuevo, xml, fixed = TRUE)
    }
    b <- lz$cajas[[i]]; lz$cajas[[i]] <- c(b[1], b[2] + dy, b[3], b[4] + dy)
  }
  invisible(lz)
}

#' Índices de las piezas agregadas al lienzo después de las primeras `n0`
#' @keywords internal
.lam_piezas_desde <- function(lz, n0) { n <- length(lz$formas); if (n > n0) seq.int(n0 + 1L, n) else integer(0) }

#' Las piezas de un panel que se mueven con su gráfico (todas menos el enunciado y su público)
#' @keywords internal
.lam_piezas_del_grafico <- function(lz, idx) {
  if (!length(idx)) return(integer(0))
  fijo <- vapply(idx, function(i) grepl('name="panel:(pregunta|base)"', lz$formas[[i]]), TRUE)
  idx[!fijo]
}

#' Centra, en cada fila de paneles, el gráfico más corto frente al más alto
#'
#' @param rangos Por panel, los índices de sus piezas en el lienzo (vacío para cifras y respaldos).
#' @param fines `y` donde terminó cada panel.
#' @param fijos Por panel, `TRUE` si no se corre.
#' @return `fines` con los paneles corridos.
#' @keywords internal
.lam_mixta_centrar <- function(lz, P, rangos, fines, fijos = logical(length(P))) {
  # `fijos`: los paneles que ya se alinean con su vecino (dos rankings en pareja, `.lam_ranking_parejas`) no se corren.
  dibujados <- which(lengths(rangos) > 0L & fines > 0 & !fijos)
  if (length(dibujados) < 2L) return(fines)
  # Una fila son los paneles con la misma celda en alto (mismo y y mismo alto): en una disposición asimétrica el panel de
  # arriba de una columna partida comparte el y con el alto de la otra columna, pero bajo él va otro panel.
  fila <- paste(round(vapply(P, `[[`, 0, "y"), 2), round(vapply(P, `[[`, 0, "h"), 2))
  for (f in unique(fila[dibujados])) {
    k <- dibujados[fila[dibujados] == f]
    if (length(k) < 2L) next
    alto <- max(fines[k])
    for (j in k) {
      dy <- min((alto - fines[j]) / 2, P[[j]]$y + P[[j]]$h - fines[j])   # nunca sale de su celda
      if (dy < 0.15) next   # una diferencia chica no se nota y correrlo desalinea las cabeceras
      .lam_desplazar_piezas(lz, .lam_piezas_del_grafico(lz, rangos[[j]]), dy)
      fines[j] <- fines[j] + dy
    }
  }
  fines
}

#' Recorta los filetes verticales que llegarían a una leyenda (las piezas `idx_leyenda` del lienzo) o que bajarían de los gráficos
#' @keywords internal
.lam_filetes_sin_leyenda <- function(filetes, lz, idx_leyenda, aire = 0.15, fin_contenido = NA) {
  # Tampoco baja más de 0.25 in bajo el último gráfico: en la mitad vacía de la lámina sólo separa aire.
  if (is.finite(fin_contenido) && fin_contenido > 0) {
    filetes <- lapply(filetes, function(f) { if (identical(f$tipo, "v")) f$y1 <- max(f$y0, min(f$y1, fin_contenido + 0.25)); f })
  }
  if (!length(idx_leyenda)) return(filetes)
  cajas <- lz$cajas[idx_leyenda]
  lapply(filetes, function(f) {
    if (!identical(f$tipo, "v")) return(f)
    for (b in cajas) {
      cruza <- b[1] - 0.05 <= f$x && f$x <= b[3] + 0.05 && b[2] < f$y1 && b[4] > f$y0
      if (cruza) f$y1 <- max(f$y0, min(f$y1, b[2] - aire))
    }
    # Sin leyenda que cruce: igual no baja más allá de la leyenda más alta que tenga al lado.
    # "Al lado" es a menos de 0.6 in del filete: la leyenda propia de un panel lejano (la Sí/No de la corona) no lo corta.
    al_lado <- vapply(cajas, function(b) b[1] - 0.6 <= f$x && f$x <= b[3] + 0.6, TRUE)
    debajo <- vapply(cajas[al_lado], function(b) b[2], 0)
    debajo <- debajo[debajo > f$y0 & debajo < f$y1 + 0.3]
    if (length(debajo)) f$y1 <- max(f$y0, min(f$y1, min(debajo) - aire))
    f
  })
}
