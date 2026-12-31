# =============================================================================
# lamina_mediciones.R: "Resultado por medición" con piezas nativas (ADR 0171)
# =============================================================================
#
# Un panel por público con su nombre, sus casos y una columna por medición: las anteriores en un tono claro y la actual
# en azul, todas sobre el mismo eje de 0 a 100. La cifra va sobre su columna. Donde no hay cifra queda el lugar, con
# "Sin dato" o "No se compara". El dibujo empieza en el margen izquierdo de la lámina, como los demás gráficos.

#' Geometría de los paneles, o `NULL` si no caben
#' @keywords internal
.lam_anios_geom <- function(espec) {
  z <- .lam_sint_zona(); k <- length(espec$publicos); m <- length(espec$items); W <- z$x1 - z$x0
  if (!k || !m) return(NULL)
  con_n <- !isTRUE(espec$casos_medicion) && any(nzchar(espec$casos)); nombres <- espec$nombres %||% espec$publicos
  sin_cabecera <- !any(nzchar(nombres)); con_n <- con_n && !sin_cabecera   # sin nombre, los casos van solo en el pie
  # Primero se busca un reparto en que ninguna palabra del nombre de una medición se parta, aunque baje la letra o suba una fila.
  palabras <- unlist(strsplit(as.character(espec$items), "\\s+"))
  for (enteras in c(TRUE, FALSE)) for (filas in seq(.med_filas(k, m), min(k, 4L))) {
    cols <- ceiling(k / filas); gap <- if (cols > 4L) 0.28 else 0.42
    wp <- (W - gap * (cols - 1)) / cols
    # Las columnas se reparten en todo el panel, con un ancho máximo para que no se vuelvan bloques.
    paso <- wp / m; wc <- min(if (cols == 1L) 4 else 2.4, paso * 0.84)
    if (paso < 0.4) next
    entra <- vapply(c(11, 10, 9), function(q) max(.lam_ancho_tinta(palabras, q, TRUE)) <= paso - 0.06, TRUE)
    if (enteras && !any(entra)) next
    pt_med <- if (any(entra)) c(11, 10, 9)[which(entra)[1]] else 9
    fila <- (seq_len(k) - 1L) %/% cols + 1L
    for (pt in c(14, 13, 12, 11, 10)) {
      # Los nombres de una fila comparten su alto: los paneles quedan alineados aunque uno ocupe dos líneas.
      nl <- as.numeric(tapply(vapply(nombres, function(p) if (nzchar(p)) .lam_lineas_tinta(p, wp + 0.2, pt, TRUE) else 0, 1), fila, max)); h_nom <- nl * pt * 1.2 / 72
      cab <- if (sin_cabecera) 0 * h_nom else h_nom + (if (con_n) 0.24 else 0) + 0.12
      nl_med <- max(.lam_lineas_tinta(espec$items, paso + 0.16, pt_med, TRUE))
      pie <- 0.06 + nl_med * pt_med * 1.2 / 72 + (if (isTRUE(espec$casos_medicion)) 0.2 else 0)
      hb <- (z$y1 - z$y0 - 0.2 * (filas - 1) - sum(cab)) / filas - 0.34 - pie   # 0.34: la cifra sobre una columna de 100 %
      if (max(nl) <= 3L && nl_med <= 2L && hb >= 0.75) {
        return(list(z = z, cols = cols, filas = filas, wp = wp, gap = gap, paso = paso, wc = wc, pt = pt, pt_med = pt_med,
                    y = z$y0 + c(0, cumsum(cab + 0.34 + hb + pie + 0.2))[seq_len(filas)], h_nom = h_nom, cab = cab, hb = hb,
                    pie = pie, con_n = con_n))
      }
    }
  }
  NULL
}

#' @keywords internal
.lam_sint_anios <- function(lz, espec, ge) {
  azul <- .std_color("azul"); sec <- .lam_secundario(); suave <- sec$color; cel <- espec$celdas
  pt_cifra <- if (ge$paso >= 0.62) 13 else if (ge$paso >= 0.5) 11 else 10
  for (j in seq_along(espec$publicos)) {
    x0 <- ge$z$x0 + ((j - 1L) %% ge$cols) * (ge$wp + ge$gap)
    r <- (j - 1L) %/% ge$cols + 1L; y0 <- ge$y[r]
    nombre <- (espec$nombres %||% espec$publicos)[j]
    if (nzchar(nombre)) .lam_txt(lz, nombre, x0 - 0.1, y0 - 0.05, ge$wp + 0.2, ge$h_nom[r] + 0.1, ge$pt, azul, bold = TRUE, nombre = "sintesis:publico")
    if (ge$con_n && nzchar(espec$casos[j])) {
      .lam_txt_cursiva(lz, espec$casos[j], x0 - 0.1, y0 + ge$h_nom[r] - 0.03, ge$wp + 0.2, 0.26, sec$pt, suave, nombre = "sintesis:casos")
    }
    y_lin <- y0 + ge$cab[r]
    if (ge$cab[r] > 0) .lam_linea(lz, x0, y_lin, x0 + ge$wp, y_lin, azul, pt = 1.5, nombre = "sintesis:cabecera")
    yb <- y_lin + 0.34 + ge$hb
    for (i in seq_along(espec$items)) {
      xc <- x0 + ge$wc * 0.05 + ge$wc / 2 + (i - 1) * ge$paso
      f <- which(cel$publico == espec$publicos[j] & cel$item == espec$items[i])
      if (length(f)) {
        f <- f[1]; es_actual <- isTRUE(cel$actual[f]); poco <- isTRUE(cel$poco[f])
        if (identical(cel$estado[f], "cifra")) {
          h <- max(0.01, ge$hb * max(0, min(100, cel$valor[f])) / 100)
          .lam_caja(lz, xc - ge$wc / 2, yb - h, ge$wc, h, espec$colores[[paste0(if (poco) "poco_", if (es_actual) "actual" else "anterior")]],
                    nombre = if (es_actual) "sintesis:columna_actual" else "sintesis:columna", borde = NA)
          .lam_txt(lz, cel$texto[f], xc - ge$paso / 2 - 0.1, yb - h - 0.29, ge$paso + 0.2, 0.3, pt_cifra, if (poco) suave else azul, bold = es_actual,
                   align = "center", nombre = "sintesis:cifra")
        } else if (nzchar(cel$texto[f])) {   # sin texto: columna sin cifra por sus pocos casos
          t_ <- cel$texto[f]; w <- ge$paso + 0.16; pt <- if (ge$paso < 0.55) 8 else 9
          h <- .lam_lineas_tinta(t_, w, pt, FALSE) * pt * 1.2 / 72 + 0.1
          .lam_txt_cursiva(lz, t_, xc - w / 2, yb - h, w, h, pt, suave, align = "center", nombre = "sintesis:sin_cifra")
        }
        if (isTRUE(espec$casos_medicion) && nzchar(cel$casos[f])) {
          .lam_txt_cursiva(lz, cel$casos[f], xc - ge$paso / 2 - 0.1, yb + ge$pie - 0.22, ge$paso + 0.2, 0.24, if (ge$paso < 0.75) 8 else 9, suave,
                           align = "center", nombre = "sintesis:casos")
        }
      }
      .lam_txt(lz, espec$items[i], xc - ge$paso / 2 - 0.08, yb, ge$paso + 0.16, ge$pie, ge$pt_med, azul, align = "center",
               bold = length(f) > 0L && isTRUE(cel$actual[f]), nombre = "sintesis:medicion")
    }
    .lam_linea(lz, x0, yb, x0 + ge$wp, yb, .std_color("filete"), pt = 0.75, nombre = "sintesis:eje")
  }
  invisible(lz)
}
