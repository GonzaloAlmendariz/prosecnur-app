# =============================================================================
# lamina_premisas_publicos.R — una barra por pregunta y un panel por público
# =============================================================================
#
# Las preguntas van en las mismas filas para todos los públicos. El inicio del gráfico es el común de las láminas de
# comparación (`.cgr_inicio`). Todos los públicos llevan el mismo color; el analista puede resaltar uno
# (`publico_resaltado`) o dar un color a cada uno. Gonzalo, 2026-12-29: resaltar es una opción y va apagada.

#' Públicos y celdas de la lámina con las opciones del analista ya resueltas
#' @keywords internal
.lam_sint_premisas_resolver <- function(espec) {
  op <- espec$opciones %||% list(); pub <- espec$publicos; k <- length(pub); n <- length(espec$items)
  V <- matrix(NA_real_, n, k); N <- V; Tx <- matrix("", n, k)
  i <- match(as.character(espec$celdas$item), espec$items); j <- match(as.character(espec$celdas$publico), pub); ok <- !is.na(i) & !is.na(j)
  V[cbind(i, j)[ok, , drop = FALSE]] <- espec$celdas$valor[ok]; Tx[cbind(i, j)[ok, , drop = FALSE]] <- espec$celdas$texto[ok]
  if (!is.null(espec$celdas$n)) N[cbind(i, j)[ok, , drop = FALSE]] <- espec$celdas$n[ok]
  poco <- is.finite(N) & N < .cgr_valor(op, "casos_minimos") & !identical(.cgr_valor(op, "pocos_casos"), "igual")
  r <- if (is.null(op$publico_resaltado)) NA else which(.contraste_clave(pub) == .contraste_clave(op$publico_resaltado) |
                                                         .contraste_clave(espec$claves %||% rep("", k)) == .contraste_clave(op$publico_resaltado))[1]
  if (!is.null(op$publico_resaltado) && is.na(r)) .pulso_aviso(.aviso_en_lamina(sprintf("El público resaltado \"%s\" no está en el gráfico.", op$publico_resaltado)))
  base <- rep(if (is.na(r)) espec$color_barra %||% .std_color("azul") else .std_color("no_sustantivo"), k)
  if (!is.na(r)) base[r] <- espec$color_barra %||% .std_color("azul")
  casos <- if (k > 1L && isTRUE(.cgr_valor(op, "casos_publico"))) vapply(seq_len(k), function(j) { b <- .base_n(N[, j]); if (is.na(b)) "" else paste0("N = ", b) }, "") else rep("", k)
  s <- .cgr_secciones_de(op, n); tr <- espec$tramo; f <- tr$filas %||% seq_len(n)   # en una serie, sólo las filas de su lámina
  list(filas = f, alto = tr$alto %||% n, n_secciones = if (is.null(tr)) length(s) else max(vapply(tr$todos, function(g) length(.cgr_secciones_tramo(s, g)), 1L)),
       V = V[f, , drop = FALSE], texto = Tx[f, , drop = FALSE], poco = poco[f, , drop = FALSE], ocultar = identical(.cgr_valor(op, "pocos_casos"), "ocultar"), nombres = .cgr_nombres(op, pub, espec$claves), casos = casos,
       colores = .cgr_colores(op, base, pub, espec$claves), tenue = !is.na(r) & seq_len(k) != (if (is.na(r)) 0L else r), secciones = if (is.null(tr)) s else .cgr_secciones_tramo(s, f))
}

#' Geometría de las premisas, o `NULL` si no caben
#' @keywords internal
.lam_sint_premisas_geom <- function(espec, titulo = NULL, sub = NULL, r = .lam_sint_premisas_resolver(espec)) {
  g_ <- .std_geom; n <- r$alto; k <- length(espec$publicos); if (n < 1L || k < 1L) return(NULL)
  ml <- g_("margen_izq"); fin <- g_("ancho") - g_("margen_der"); apretado <- k > 5L; gap <- if (apretado) 0.2 else 0.3; w_cifra <- if (.lam_cifra_va_dentro()) 0 else if (apretado) 0.55 else 0.7; barra <- if (apretado) 0.75 else 1
  y0 <- .lam_sint_y0(espec, titulo, sub)
  y1 <- g_("contenido_y1") - 0.1; libre <- y1 - y0 - 0.36 * r$n_secciones
  for (ang in c(Inf, 3.2, 2.8, 2.4, 2)) for (h in c(0.6, 0.52, 0.45, 0.38, 0.32, 0.28, 0.24)) {
    ini <- .cgr_inicio(espec$rotulos, rep(h, length(espec$rotulos)), (barra + if (apretado) 0.55 else 0.7) * k + gap * (k - 1), cuerpos = .LAM_SINT_PT, angosta = ang)
    if (is.null(ini)) next
    wp <- (fin - ini$x - gap * (k - 1)) / k
    enc <- if (k > 1L) max(.lam_lineas_tinta(r$nombres, wp + min(0.2, gap) - 0.05, 12, TRUE)) * 0.2 + (if (any(nzchar(r$casos))) 0.19 else 0) + 0.14 else 0
    if (h * n > libre - enc + 1e-6) next
    h <- min(0.95, (libre - enc) / n)
    return(list(ini = ini, wp = wp, wb = wp - w_cifra, gap = gap, w_cifra = w_cifra, enc = enc, h = h, y0 = y0, yf = y0 + enc, ml = ml, fin = fin))
  }
  NULL
}

#' @keywords internal
.lam_sint_premisas <- function(lz, espec, ge, r = .lam_sint_premisas_resolver(espec)) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); pista <- .std_color("banda_clara"); n <- length(r$filas)
  wb <- ge$wb; g <- min(0.5, ge$h * 0.6); pt <- min(14, max(12, ge$ini$size)); rep_ <- .cgr_repartir_filas(rep(ge$h, n), r$secciones, ge$yf)
  for (s in seq_along(r$secciones)) .cgr_titulo_seccion(lz, r$secciones[[s]]$texto, rep_$titulos[s], 0.36, ge$ml, ge$fin)
  for (i in seq_len(n)) .lam_txt(lz, espec$rotulos[r$filas[i]], ge$ml - 0.1, rep_$filas[i], ge$ini$w + 0.1, ge$h, ge$ini$size, azul, nombre = "sintesis:rotulo", anclaje = "ctr")
  for (j in seq_along(espec$publicos)) {
    xp <- ge$ini$x + (j - 1) * (ge$wp + ge$gap); tono <- if (r$tenue[j]) suave else azul
    if (length(espec$publicos) > 1L) {
      .lam_txt_casos(lz, r$nombres[j], r$casos[j], xp - 0.1, ge$y0, ge$wp + min(0.2, ge$gap), ge$enc - 0.08, 12, tono, bold = TRUE, nombre = "sintesis:publico", debajo = TRUE)
      z <- length(lz$formas); lz$formas[[z]] <- sub('anchor="t"', 'anchor="b"', lz$formas[[z]], fixed = TRUE)
    }
    for (i in seq_len(n)) {
      yc <- rep_$filas[i] + ge$h / 2; v <- r$V[i, j]
      if (!is.finite(v)) { .lam_txt(lz, "Sin cifra", xp - 0.1, .lam_y_centrada(yc, 10), 1.2, 0.3, 10, suave, nombre = "sintesis:sin_cifra"); next }
      .lam_caja(lz, xp, yc - g / 2, wb, g, pista, nombre = "sintesis:pista", borde = NA)
      if (r$poco[i, j] && r$ocultar) next
      lb <- max(0.01, wb * max(0, min(100, v)) / 100); tinta <- if (r$poco[i, j]) .std_color("no_sustantivo") else unname(r$colores[j])
      .lam_caja(lz, xp, yc - g / 2, lb, g, tinta, nombre = "sintesis:barra", borde = NA)
      .lam_cifra_barra(lz, r$texto[i, j], xp, lb, .lam_y_centrada(yc, pt), 0.3, pt, if (r$poco[i, j]) suave else tono, tinta, x_tope = xp + ge$wp, w_fuera = 0.68,
                       bold = TRUE, nombre = "sintesis:cifra", g = g)
    }
  }
  invisible(lz)
}

#' @keywords internal
.lam_sint_premisas_nota <- function(espec, r = .lam_sint_premisas_resolver(espec)) {
  op <- espec$opciones %||% list()
  .lam_unir_base(.cgr_nota(op, .sintesis_nota(espec$indicador, espec$vacios %||% data.frame(), NULL, quien = .cgr_quien(op))), .cgr_nota_pocos(op, any(r$poco)))
}
