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
  list(V = V, texto = Tx, poco = poco, ocultar = identical(.cgr_valor(op, "pocos_casos"), "ocultar"), nombres = .cgr_nombres(op, pub, espec$claves), casos = casos,
       colores = .cgr_colores(op, base, pub, espec$claves), tenue = !is.na(r) & seq_len(k) != (if (is.na(r)) 0L else r), secciones = .cgr_secciones_de(op, n))
}

#' Geometría de las premisas, o `NULL` si no caben
#' @keywords internal
.lam_sint_premisas_geom <- function(espec, titulo = NULL, sub = NULL, r = .lam_sint_premisas_resolver(espec)) {
  g_ <- .std_geom; n <- length(espec$items); k <- length(espec$publicos); if (n < 1L || k < 1L) return(NULL)
  ml <- g_("margen_izq"); fin <- g_("ancho") - g_("margen_der"); apretado <- k > 5L; gap <- if (apretado) 0.2 else 0.3; w_cifra <- if (apretado) 0.55 else 0.7; barra <- if (apretado) 0.75 else 1
  y0 <- if (is.null(titulo)) g_("zona_datos_y0") else .lam_titulo_fin(titulo, sub) + .LAM_AIRE_BAJO_TITULO_IN
  y1 <- g_("contenido_y1") - 0.1; libre <- y1 - y0 - 0.36 * length(r$secciones)
  for (ang in c(Inf, 3.2, 2.8, 2.4, 2)) for (h in c(0.6, 0.52, 0.45, 0.38, 0.32, 0.28, 0.24)) {
    ini <- .cgr_inicio(espec$rotulos, rep(h, n), (barra + w_cifra) * k + gap * (k - 1), cuerpos = .LAM_SINT_PT, angosta = ang)
    if (is.null(ini)) next
    wp <- (fin - ini$x - gap * (k - 1)) / k
    enc <- if (k > 1L) max(.lam_lineas_tinta(r$nombres, wp + min(0.2, gap) - 0.05, 12, TRUE)) * 0.2 + (if (any(nzchar(r$casos))) 0.19 else 0) + 0.14 else 0
    if (h * n > libre - enc + 1e-6) next
    h <- min(0.6, (libre - enc) / n)
    return(list(ini = ini, wp = wp, gap = gap, w_cifra = w_cifra, enc = enc, h = h, y0 = y0, yf = y0 + enc, ml = ml, fin = fin))
  }
  NULL
}

#' @keywords internal
.lam_sint_premisas <- function(lz, espec, ge, r = .lam_sint_premisas_resolver(espec)) {
  azul <- .std_color("azul"); suave <- .std_color("texto_suave"); pista <- .std_color("banda_clara"); n <- length(espec$items)
  wb <- ge$wp - ge$w_cifra; g <- min(0.32, ge$h * 0.6); rep_ <- .cgr_repartir_filas(rep(ge$h, n), r$secciones, ge$yf)
  for (s in seq_along(r$secciones)) .cgr_titulo_seccion(lz, r$secciones[[s]]$texto, rep_$titulos[s], 0.36, ge$ml, ge$fin)
  for (i in seq_len(n)) .lam_txt(lz, espec$rotulos[i], ge$ml - 0.1, rep_$filas[i], ge$ini$w + 0.1, ge$h, ge$ini$size, azul, nombre = "sintesis:rotulo", anclaje = "ctr")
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
      .lam_caja(lz, xp, yc - g / 2, max(0.01, wb * max(0, min(100, v)) / 100), g, if (r$poco[i, j]) .std_color("no_sustantivo") else r$colores[j], nombre = "sintesis:barra", borde = NA)
      .lam_txt(lz, r$texto[i, j], xp + wb + 0.02, .lam_y_centrada(yc, 12), ge$w_cifra + 0.02, 0.3, 12, if (r$poco[i, j]) suave else tono, bold = TRUE, nombre = "sintesis:cifra")
    }
  }
  invisible(lz)
}

#' @keywords internal
.lam_sint_premisas_nota <- function(espec, r = .lam_sint_premisas_resolver(espec)) {
  op <- espec$opciones %||% list()
  .lam_unir_base(.cgr_nota(op, .sintesis_nota(espec$indicador, espec$vacios %||% data.frame(), NULL, quien = .cgr_quien(op))), .cgr_nota_pocos(op, any(r$poco)))
}
