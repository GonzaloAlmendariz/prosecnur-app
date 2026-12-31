# =============================================================================
# lamina_perfil_filas_iguales.R — dos categóricas una sobre otra que no caben con su barra salen con la misma fila
# =============================================================================
#
# Revisión de láminas difíciles (Gonzalo, 2026-12-23): con seis opciones arriba y nueve abajo, cada gráfico llenaba su media
# lámina por su cuenta. Las barras de arriba medían el doble que las de abajo, los rótulos iban a 12 y a 9 pt y las dos
# columnas de rótulos no coincidían. Cuando alguno de los dos no cabe con la barra y la letra de los paneles, el alto se
# reparte por número de opciones: la misma fila, la misma letra y la misma columna de rótulos en los dos.

#' Dos categóricas en barras, una sobre otra, con una sola fila, una letra y una columna de rótulos
#'
#' @param plan Lo que arma `.lam_perfil_plan_regla` (`geo`, `estilo`, `caben`, `geos`).
#' @return El plan con las alturas repartidas y `estilo$filas_iguales` (`size`, `wlab`), o el mismo plan si no aplica.
#' @keywords internal
.lam_perfil_igualar_filas <- function(plan, especs, preguntas, publicos) {
  P <- plan$geo$paneles
  if (length(P) != 2L || all(plan$caben) || !all(vapply(P, function(p) is.null(p$receta), TRUE))) return(plan)
  if (abs(P[[1]]$x - P[[2]]$x) > 0.01 || abs(P[[1]]$w - P[[2]]$w) > 0.01 || P[[2]]$y <= P[[1]]$y) return(plan)
  if (!all(vapply(especs, function(e) is.list(e) && identical(e$tipo, "categorica") && length(e$largos) >= 3L, TRUE))) return(plan)
  est <- plan$estilo
  sobre <- vapply(1:2, function(k) .lam_panel_ajustado_y0(P[[k]]$y, P[[k]]$w, preguntas[[k]], publicos[[k]], est) - P[[k]]$y, 0) +
    .std_comp("perfil", "margen_inf")
  n <- lengths(lapply(especs, `[[`, "largos")); fila <- (P[[1]]$h + P[[2]]$h - sum(sobre)) / sum(n)
  if (!is.finite(fila) || fila < .LAM_AJUSTADO_FILA_MIN) return(plan)
  d <- sobre[1] + n[1] * fila - P[[1]]$h; fin <- P[[1]]$y + P[[1]]$h
  P[[1]]$h <- P[[1]]$h + d; P[[2]]$y <- P[[2]]$y + d; P[[2]]$h <- P[[2]]$h - d
  est$filas_iguales <- list(size = NULL, wlab = NULL)
  geos <- function(e) lapply(1:2, function(k) .lam_panel_barras_ajustadas(especs[[k]], P[[k]]$x, P[[k]]$y, P[[k]]$w, P[[k]]$h, preguntas[[k]], publicos[[k]], estilo = e))
  g <- geos(est); if (any(vapply(g, is.null, TRUE))) return(plan)
  est$filas_iguales <- list(size = min(vapply(g, `[[`, 0, "size")))
  g <- geos(est); if (any(vapply(g, is.null, TRUE))) return(plan)
  est$filas_iguales$wlab <- max(vapply(g, `[[`, 0, "wlab"))
  plan$geo$paneles <- P; plan$estilo <- est
  plan$geo$filetes <- lapply(plan$geo$filetes, function(f) { if (identical(f$tipo, "h") && f$y >= fin - 0.05) f$y <- f$y + d; f })
  plan
}
