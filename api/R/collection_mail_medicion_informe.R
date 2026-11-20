# =============================================================================
# Material de campo › Correo › Seguimiento: informe PDF de la medición de envíos.
#
# Estética Pulso PDF (pulso_pdf_theme.R) con las primitivas del informe de la
# prueba de horarios (collection_mail_prueba_horario_informe.R). A4 vertical:
#   1. Resumen: cifras, hora de cada brazo por recordatorio y tabla a 24 horas.
#   2. Una tarjeta por recordatorio (dos por página): por brazo el porcentaje
#      con "k de n" a 24 y a 2 horas, la diferencia, la razón de odds, el valor
#      p y el método; tabla por público y curva de las primeras 24 horas.
#   3. Prueba de canal: 80 frente a 20 y por dónde entraron las completas.
#   4. Flujo de respuesta: medidas por serie, curva desde el envío y
#      completas por hora del día.
#   5. Conclusiones (reglas fijas del motor) y cómo se midió.
# Las cifras salen sólo de `.mmed_resultados()`.
# =============================================================================

.MMED_PDF_SERIES <- c("#002457", "#b7791f", "#0f766e", "#7c3aed", "#be123c", "#5f6b7a")

.mmed_pdf_dif <- function(f) if (is.na(f$dif_pp %||% NA)) "" else sprintf("%+.2f puntos", f$dif_pp)

# El valor p en palabras: "Diferencia clara (p = 0.001)" o "Puede ser azar (p = 0.44)".
.mmed_pdf_lectura_p <- function(v, mayuscula = TRUE) {
  p <- suppressWarnings(as.numeric(v$p %||% NA))
  txt <- if (is.na(p)) "sin prueba" else if (p < 0.05) "diferencia clara" else "puede ser azar"
  if (mayuscula) txt <- paste0(toupper(substr(txt, 1, 1)), substring(txt, 2))
  if (nzchar(v$p_txt %||% "")) sprintf("%s (%s)", txt, v$p_txt) else txt
}

# Distancia entre dos porcentajes, sin signo: "0.53 puntos".
.mmed_pdf_puntos <- function(dif) if (is.na(dif %||% NA)) "" else sprintf("%s puntos", formatC(abs(dif), format = "f", digits = 2))

# Resultado de una comparación en palabras: quién respondió más y por cuánto.
.mmed_pdf_resultado <- function(v, nombreA, nombreB) {
  f <- v$total
  if (nzchar(v$ganador %||% "")) {
    otro <- if (identical(v$ganador, nombreA)) nombreB else nombreA
    return(list(titulo = sprintf("Mejor %s", v$ganador), detalle = sprintf("%s más que %s", .mmed_pdf_puntos(f$dif_pp), otro)))
  }
  list(titulo = "Sin diferencia clara", detalle = sprintf("Diferencia de %s", .mmed_pdf_puntos(f$dif_pp)))
}

# Encabezado de bloque: franja navy y título.
.mmed_pdf_cabeza <- function(titulo, sub, x, y, w, tk, ty) {
  alto_sub <- if (nzchar(sub %||% "")) .mph_pdf_alto_parrafo(sub, w - 0.04, ty$caption) else 0
  h <- max(0.040, 0.026 + alto_sub + 0.006)
  .mph_pdf_rect(x, y, w, h, fill = tk$canvas, col = NA)
  grid::grid.rect(x = .mph_u(x), y = .mph_u(y), width = .mph_u(0.005), height = .mph_u(h), just = c("left", "top"),
                  gp = grid::gpar(fill = tk$navy, col = NA))
  .mph_pdf_txt(titulo, x + 0.020, y - 0.014, ty$body + 1, tk$navy, "bold")
  if (nzchar(sub %||% "")) .mph_pdf_parrafo(sub, x + 0.020, y - 0.025, w - 0.04, ty$caption, tk$soft)
  y - h - 0.012
}

.mmed_pdf_veredicto <- function(v) {
  if (nzchar(v$ganador %||% "")) list(texto = sprintf("Mejor %s", v$ganador), fill = .MPH_PDF_COL$gana_suave, col = .MPH_PDF_COL$gana)
  else list(texto = "Sin diferencia clara", fill = .MPH_PDF_COL$empate_suave, col = .MPH_PDF_COL$empate)
}

# Cifra de un brazo: rótulo, porcentaje grande, k de n, y la de 2 horas.
.mmed_pdf_brazo <- function(nombre, f24, f2, g, x, y, w, gana, tk, ty) {
  col <- .MPH_PDF_COL[[g]]
  .mph_pdf_txt(nombre, x, y, ty$code, tk$ink, if (gana) "bold" else "plain")
  .mph_pdf_txt(.mmed_pct_txt(f24[[paste0("pct", g)]]), x, y - 0.030, 22, col, "bold")
  .mph_pdf_txt(sprintf("%s en 24 horas", .mmed_k_de_n(f24[[paste0("x", g)]], f24[[paste0("n", g)]])), x, y - 0.056,
               ty$caption, tk$soft)
  # En dos líneas: con bases de miles, "En 2 horas: 1.43 % (266 de 18 638)" invade la columna vecina.
  .mph_pdf_txt(sprintf("En 2 horas: %s", .mmed_pct_txt(f2[[paste0("pct", g)]])), x, y - 0.071, ty$caption, tk$ink)
  .mph_pdf_txt(.mmed_k_de_n(f2[[paste0("x", g)]], f2[[paste0("n", g)]]), x, y - 0.083, ty$caption, tk$soft)
}

# Tabla compacta por público.
.mmed_pdf_tabla_publicos <- function(r, x, y, w, tk, ty, fila_h = 0.020) {
  v <- r$ventanas$h24
  filas <- c(v$publicos, list(c(v$total, list(publico = "Total"))))
  cw <- c(0.28, 0.24, 0.24, 0.24) * w
  xs <- x + c(0, cumsum(cw))
  .mph_pdf_rect(x, y, w, 0.020, fill = tk$tbl_header, r = 0.003)
  cabs <- c("Público, 24 horas", r$brazoA, r$brazoB, "Diferencia en puntos")
  for (i in seq_along(cabs)) .mph_pdf_txt(cabs[[i]], xs[i] + 0.006, y - 0.010, ty$eyebrow + 0.6, tk$navy, "bold")
  yy <- y - 0.020
  for (k in seq_along(filas)) {
    f <- filas[[k]]; total <- k == length(filas)
    yc <- yy - fila_h / 2
    if (total) grid::grid.rect(x = .mph_u(x), y = .mph_u(yy), width = .mph_u(w), height = .mph_u(fila_h), just = c("left", "top"),
                               gp = grid::gpar(fill = tk$tbl_zebra, col = NA))
    face <- if (total) "bold" else "plain"
    .mph_pdf_txt(f$publico, xs[1] + 0.006, yc, ty$eyebrow + 1, tk$ink, face)
    for (g in c("A", "B")) {
      i <- if (g == "A") 2 else 3
      .mph_pdf_txt(sprintf("%s (%s)", .mmed_pct_txt(f[[paste0("pct", g)]]), .mmed_k_de_n(f[[paste0("x", g)]], f[[paste0("n", g)]])),
                   xs[i] + 0.006, yc, ty$eyebrow + 1, .MPH_PDF_COL[[g]], face)
    }
    dif <- if (is.na(f$dif_pp)) "" else sprintf("%+.2f (de %+.2f a %+.2f)", f$dif_pp, f$dif_li, f$dif_ls)
    .mph_pdf_txt(dif, xs[4] + 0.006, yc, ty$eyebrow + 1, tk$ink, face)
    yy <- yy - fila_h
    grid::grid.lines(x = .mph_u(c(x, x + w)), y = .mph_u(yy), gp = grid::gpar(col = tk$rule, lwd = 0.4))
  }
  yy
}

# Curva acumulada de dos brazos (o varias series): lista de vectores en 0-100.
.mmed_pdf_curvas <- function(horas, valores, colores, x, y, w, h, tk, ty, rotulo_h = "h") {
  todos <- unlist(valores)
  ymax <- suppressWarnings(max(todos, na.rm = TRUE)); ymax <- if (!is.finite(ymax) || ymax <= 0) 1 else ymax * 1.15
  x0 <- x + 0.045; x1 <- x + w - 0.055; y0 <- y - h + 0.016; y1 <- y - 0.006
  hmax <- max(horas)
  sx <- function(v) x0 + v / hmax * (x1 - x0); sy <- function(v) y0 + v / ymax * (y1 - y0)
  for (v in pretty(c(0, ymax), n = 3)) if (v <= ymax) {
    grid::grid.lines(x = .mph_u(c(x0, x1)), y = .mph_u(rep(sy(v), 2)), gp = grid::gpar(col = tk$rule, lwd = 0.4))
    .mph_pdf_txt(sprintf("%g %%", v), x0 - 0.006, sy(v), ty$eyebrow, tk$soft, just = c("right", "center"))
  }
  for (v in Filter(function(v) v <= hmax, pretty(c(0, hmax), n = 6))) {
    .mph_pdf_txt(sprintf("%g %s", v, rotulo_h), sx(v), y0 - 0.010, ty$eyebrow, tk$soft, just = c("center", "center"))
  }
  fin <- numeric(0)
  for (i in rev(seq_along(valores))) {
    v <- valores[[i]]; ok <- !is.na(v)
    if (!any(ok)) next
    grid::grid.lines(x = .mph_u(sx(horas[ok])), y = .mph_u(sy(v[ok])), gp = grid::gpar(col = colores[[i]], lwd = 1.7))
    fin[i] <- utils::tail(v[ok], 1)
  }
  if (length(fin)) {
    ys <- sy(fin); o <- order(ys)
    for (j in seq_along(o)[-1]) if (ys[o[j]] - ys[o[j - 1]] < 0.012) ys[o[j]] <- ys[o[j - 1]] + 0.012
    for (i in seq_along(fin)) if (!is.na(fin[i])) .mph_pdf_txt(.mmed_pct_txt(fin[i]), x1 + 0.005, ys[i], ty$eyebrow + 0.6, colores[[i]], "bold")
  }
}

# Leyenda horizontal; devuelve la y siguiente.
.mmed_pdf_leyenda <- function(nombres, colores, x, y, tk, ty) {
  xx <- x
  for (i in seq_along(nombres)) {
    grid::grid.lines(x = .mph_u(c(xx, xx + 0.018)), y = .mph_u(y), gp = grid::gpar(col = colores[[i]], lwd = 2))
    .mph_pdf_txt(nombres[[i]], xx + 0.023, y, ty$eyebrow + 0.8, tk$ink)
    xx <- xx + 0.023 + .mph_pdf_ancho(nombres[[i]], ty$eyebrow + 0.8) + 0.025
  }
  y - 0.016
}

# Tarjeta de un recordatorio. Alto fijo según el número de públicos.
.mmed_pdf_alto_tarjeta <- function(r) {
  0.162 + 0.020 * (length(r$ventanas$h24$publicos) + 2) + 0.016 * (length(r$excluidos) > 0)
}

.mmed_pdf_tarjeta <- function(r, x, y, w, tk, ty) {
  h <- .mmed_pdf_alto_tarjeta(r)
  .mph_pdf_rect(x, y, w, h, fill = tk$surface, col = tk$tbl_frame)
  pad <- 0.018; iw <- w - 2 * pad
  v24 <- r$ventanas$h24; v2 <- r$ventanas$h2
  titulo <- sprintf("%s, %s: %s contra %s", r$etiqueta, r$fecha, r$brazoA, r$brazoB)
  .mph_pdf_txt(titulo, x + pad, y - 0.020, ty$body + 0.6, tk$navy, "bold")
  sub <- c(if (isTRUE(r$cruce)) "grupos cruzados respecto del recordatorio anterior",
           if (!isTRUE(v24$completa)) sprintf("todavía no pasan 24 horas (van %s)", formatC(r$horas_alcanzadas, format = "fg")))
  if (length(sub)) {
    txt <- paste(sub, collapse = "; ")
    .mph_pdf_txt(paste0(toupper(substr(txt, 1, 1)), substring(txt, 2), "."), x + pad, y - 0.035, ty$caption, tk$soft)
  }
  ver <- .mmed_pdf_veredicto(v24)
  .mph_pdf_pildora(ver$texto, x + w - pad, y - 0.020, ver$fill, ver$col, just = "right")
  # Fila de arriba: dos brazos, la comparación y la curva.
  yb <- y - 0.058
  cw <- c(0.21, 0.21, 0.27, 0.31) * iw
  xs <- x + pad + c(0, cumsum(cw))
  .mmed_pdf_brazo(r$brazoA, v24$total, v2$total, "A", xs[1], yb, cw[1], identical(v24$ganador, r$brazoA), tk, ty)
  .mmed_pdf_brazo(r$brazoB, v24$total, v2$total, "B", xs[2], yb, cw[2], identical(v24$ganador, r$brazoB), tk, ty)
  xc <- xs[3]
  res24 <- .mmed_pdf_resultado(v24, r$brazoA, r$brazoB)
  .mph_pdf_txt("Resultado a 24 horas", xc, yb, ty$caption, tk$soft)
  .mph_pdf_txt(res24$titulo, xc, yb - 0.018, ty$body + 1, if (nzchar(v24$ganador %||% "")) .MPH_PDF_COL$gana else tk$ink, "bold")
  .mph_pdf_txt(res24$detalle, xc, yb - 0.036, ty$caption, tk$ink)
  .mph_pdf_txt(.mmed_pdf_lectura_p(v24), xc, yb - 0.051, ty$caption, tk$ink)
  # En dos renglones: en una sola línea invade el eje de la curva vecina.
  .mph_pdf_txt(sprintf("A 2 horas: %s,", .mmed_pdf_puntos(v2$total$dif_pp)), xc, yb - 0.068, ty$eyebrow + 0.6, tk$soft)
  .mph_pdf_txt(.mmed_pdf_lectura_p(v2, FALSE), xc, yb - 0.080, ty$eyebrow + 0.6, tk$soft)
  .mph_pdf_txt("Completas acumuladas, primeras 24 horas", xs[4], yb, ty$eyebrow + 0.6, tk$navy, "bold")
  hs <- vapply(r$curva, function(c) as.numeric(c$horas), 0)
  .mmed_pdf_curvas(hs, list(vapply(r$curva, function(c) as.numeric(c$pctA %||% NA), 0), vapply(r$curva, function(c) as.numeric(c$pctB %||% NA), 0)),
                   list(.MPH_PDF_COL$A, .MPH_PDF_COL$B), xs[4] - 0.012, yb - 0.010, cw[4] + 0.012, 0.074, tk, ty)
  # Tabla por público a todo el ancho.
  .mmed_pdf_tabla_publicos(r, x + pad, yb - 0.094, iw, tk, ty)
  if (length(r$excluidos)) {
    ex <- paste(vapply(r$excluidos, function(e) sprintf("%s, que %s", e$publico, e$motivo), ""), collapse = "; ")
    .mph_pdf_txt(sprintf("Fuera de la comparación: %s.", sub("\\.$", "", ex)), x + pad, y - h + 0.012, ty$eyebrow + 0.6, tk$soft)
  }
  y - h
}

# Hora de cada brazo por recordatorio, de 7 a. m. a 11 p. m.
.mmed_pdf_linea_horas <- function(recs, x, y, w, tk, ty) {
  # La columna de rótulos mide lo que el más largo ("R4 Administrativos, miércoles").
  rot <- vapply(recs, function(r) sprintf("%s, %s", r$etiqueta, r$dia), "")
  x0 <- x + max(0.10, max(vapply(rot, .mph_pdf_ancho, 0, size = ty$eyebrow + 1)) + 0.030); x1 <- x + w - 0.01
  hmin <- 7; hmax <- 23
  sx <- function(h) x0 + (h - hmin) / (hmax - hmin) * (x1 - x0)
  fila <- 0.026
  for (h in seq(hmin, hmax, by = 2)) {
    grid::grid.lines(x = .mph_u(rep(sx(h), 2)), y = .mph_u(c(y + 0.004, y - fila * length(recs))), gp = grid::gpar(col = tk$rule, lwd = 0.4))
    lab <- if (h < 12) sprintf("%d a. m.", h) else if (h == 12) "12 m." else sprintf("%d p. m.", h - 12)
    .mph_pdf_txt(lab, sx(h), y + 0.012, ty$eyebrow, tk$soft, just = c("center", "center"))
  }
  hnum <- function(txt) {
    m <- regmatches(txt, regexec("^([0-9]+):([0-9]+) ([ap])", txt))[[1]]
    if (length(m) < 4) return(NA_real_)
    hh <- as.numeric(m[2]) %% 12 + as.numeric(m[3]) / 60
    if (m[4] == "p") hh + 12 else hh
  }
  for (k in seq_along(recs)) {
    r <- recs[[k]]; yc <- y - (k - 0.5) * fila
    if (k %% 2L == 0L) grid::grid.rect(x = .mph_u(x), y = .mph_u(yc), width = .mph_u(w), height = .mph_u(fila),
                                       just = c("left", "center"), gp = grid::gpar(fill = tk$tbl_zebra, col = NA))
    .mph_pdf_txt(sprintf("%s, %s", r$etiqueta, r$dia), x + 0.004, yc, ty$eyebrow + 1, tk$ink)
    hA <- hnum(r$horaA); hB <- hnum(r$horaB)
    if (!is.na(hA) && !is.na(hB)) grid::grid.lines(x = .mph_u(c(sx(hA), sx(hB))), y = .mph_u(yc), gp = grid::gpar(col = tk$tbl_frame, lwd = 1))
    gan <- r$ventanas$h24$ganador %||% ""
    for (g in c("A", "B")) {
      hh <- if (g == "A") hA else hB
      if (is.na(hh)) next
      nombre <- if (g == "A") r$brazoA else r$brazoB
      grid::grid.circle(x = .mph_u(sx(hh)), y = .mph_u(yc), r = grid::unit(4.6, "pt"),
                        gp = grid::gpar(fill = .MPH_PDF_COL[[g]], col = if (identical(gan, nombre)) .MPH_PDF_COL$gana else "white", lwd = 1.8))
    }
  }
  y - fila * length(recs)
}

# Tabla resumen a 24 horas.
.mmed_pdf_tabla_resumen <- function(recs, x, y, w, tk, ty, fila_h = 0.024) {
  cw <- c(0.17, 0.20, 0.20, 0.31, 0.12) * w
  xs <- x + c(0, cumsum(cw))
  .mph_pdf_rect(x, y, w, 0.022, fill = tk$tbl_header, r = 0.003)
  cabs <- c("Recordatorio", "Hora 1", "Hora 2", "Resultado", "Valor p")
  for (i in seq_along(cabs)) .mph_pdf_txt(cabs[[i]], xs[i] + 0.006, y - 0.011, ty$caption, tk$navy, "bold")
  yy <- y - 0.022
  for (r in recs) {
    v <- r$ventanas$h24; f <- v$total; yc <- yy - fila_h / 2
    .mph_pdf_txt(r$etiqueta, xs[1] + 0.006, yc + 0.005, ty$code, tk$ink, "bold")
    .mph_pdf_txt(r$dia, xs[1] + 0.006, yc - 0.006, ty$eyebrow + 0.4, tk$soft)
    for (g in c("A", "B")) {
      i <- if (g == "A") 2 else 3
      nombre <- if (g == "A") r$brazoA else r$brazoB
      .mph_pdf_txt(sprintf("%s: %s", nombre, .mmed_pct_txt(f[[paste0("pct", g)]])), xs[i] + 0.006, yc + 0.005, ty$code,
                   .MPH_PDF_COL[[g]], if (identical(v$ganador, nombre)) "bold" else "plain")
      .mph_pdf_txt(.mmed_k_de_n(f[[paste0("x", g)]], f[[paste0("n", g)]]), xs[i] + 0.006, yc - 0.006, ty$eyebrow + 0.4, tk$soft)
    }
    res <- .mmed_pdf_resultado(v, r$brazoA, r$brazoB)
    .mph_pdf_txt(res$titulo, xs[4] + 0.006, yc + 0.005, ty$code, if (nzchar(v$ganador)) .MPH_PDF_COL$gana else tk$ink,
                 if (nzchar(v$ganador)) "bold" else "plain")
    .mph_pdf_txt(res$detalle, xs[4] + 0.006, yc - 0.006, ty$eyebrow + 0.4, tk$soft)
    .mph_pdf_txt(sub("^p ", "", sub("^p = ", "", v$p_txt)), xs[5] + 0.006, yc + 0.005, ty$code, tk$ink)
    .mph_pdf_txt(if (is.na(v$p %||% NA)) "" else if (v$p < 0.05) "clara" else "puede ser azar", xs[5] + 0.006, yc - 0.006, ty$eyebrow + 0.4, tk$soft)
    yy <- yy - fila_h
    grid::grid.lines(x = .mph_u(c(x, x + w)), y = .mph_u(yy), gp = grid::gpar(col = tk$rule, lwd = 0.4))
  }
  yy
}

# Barras apiladas de 0 a 100 %: partes list(list(valor, n, rotulo, color)).
.mmed_pdf_barra_partes <- function(etiqueta, partes, x, y, w, tk, ty, h = 0.018, leyenda = TRUE) {
  .mph_pdf_txt(etiqueta, x, y + 0.012, ty$caption, tk$ink, "bold")
  tot <- sum(vapply(partes, function(p) p$n, 0))
  xx <- x
  for (p in partes) {
    if (!p$n) next
    ww <- w * p$n / tot
    grid::grid.rect(x = .mph_u(xx), y = .mph_u(y), width = .mph_u(ww), height = .mph_u(h), just = c("left", "top"),
                    gp = grid::gpar(fill = p$color, col = "white", lwd = 0.8))
    lab <- sprintf("%s (%s)", .mmed_pct_txt(100 * p$n / tot, 0), .mmed_n_txt(p$n))
    if (.mph_pdf_ancho(lab, ty$eyebrow + 0.6) < ww - 0.006) .mph_pdf_txt(lab, xx + ww / 2, y - h / 2, ty$eyebrow + 0.6, "white", "bold", c("center", "center"))
    xx <- xx + ww
  }
  if (!leyenda) return(y - h - 0.014)
  xx <- x
  for (p in partes) {
    grid::grid.rect(x = .mph_u(xx), y = .mph_u(y - h - 0.008), width = .mph_u(0.008), height = .mph_u(0.008), just = c("left", "top"),
                    gp = grid::gpar(fill = p$color, col = NA))
    .mph_pdf_txt(p$rotulo, xx + 0.012, y - h - 0.012, ty$eyebrow + 0.6, tk$soft)
    xx <- xx + 0.012 + .mph_pdf_ancho(p$rotulo, ty$eyebrow + 0.6) + 0.025
  }
  y - h - 0.026
}

# Completas por hora del día, con las horas de envío marcadas.
.mmed_pdf_hora_del_dia <- function(hdd, x, y, w, h, tk, ty) {
  ph <- hdd$por_hora; lab <- hdd$laborables
  ymax <- max(1, max(ph)) * 1.12
  x0 <- x + 0.05; x1 <- x + w; y0 <- y - h + 0.018; y1 <- y - 0.004
  bw <- (x1 - x0) / 24
  sy <- function(v) y0 + v / ymax * (y1 - y0)
  for (v in pretty(c(0, ymax), n = 3)) if (v <= ymax) {
    grid::grid.lines(x = .mph_u(c(x0, x1)), y = .mph_u(rep(sy(v), 2)), gp = grid::gpar(col = tk$rule, lwd = 0.4))
    .mph_pdf_txt(.mmed_n_txt(v), x0 - 0.006, sy(v), ty$eyebrow, tk$soft, just = c("right", "center"))
  }
  for (i in 1:24) {
    xi <- x0 + (i - 1) * bw
    grid::grid.rect(x = .mph_u(xi + bw * 0.12), y = .mph_u(y0), width = .mph_u(bw * 0.76), height = .mph_u(sy(ph[i]) - y0),
                    just = c("left", "bottom"), gp = grid::gpar(fill = .MPH_PDF_COL$A_suave, col = NA))
    grid::grid.rect(x = .mph_u(xi + bw * 0.12), y = .mph_u(y0), width = .mph_u(bw * 0.76), height = .mph_u(sy(lab[i]) - y0),
                    just = c("left", "bottom"), gp = grid::gpar(fill = .MPH_PDF_COL$A, col = NA))
    if ((i - 1) %% 3 == 0) {
      hh <- i - 1
      txt <- if (hh == 0) "12 a. m." else if (hh < 12) sprintf("%d a. m.", hh) else if (hh == 12) "12 m." else sprintf("%d p. m.", hh - 12)
      .mph_pdf_txt(txt, xi + bw / 2, y0 - 0.010, ty$eyebrow, tk$soft, just = c("center", "center"))
    }
  }
  for (he in unlist(hdd$horas_de_envio)) {
    xe <- x0 + he * bw
    grid::grid.polygon(x = .mph_u(c(xe - 0.005, xe + 0.005, xe)), y = .mph_u(c(y1 + 0.010, y1 + 0.010, y1 + 0.001)),
                       gp = grid::gpar(fill = .MPH_PDF_COL$B, col = NA))
  }
}

#' Dibuja el informe. Puro respecto de la sesión.
#' @param res salida de `.mmed_resultados()`.
#' @param meta list(estudio, corte POSIXct).
#' @keywords internal
.mmed_pdf_render <- function(res, path, meta) {
  tk <- pulso_pdf_tokens(); ty <- pulso_pdf_type("cliente"); geo <- pulso_pdf_geo("portrait")
  m <- geo$margin; W <- 1 - 2 * m
  periodo <- .mph_pdf_periodo(meta$corte)
  pulso_pdf_abrir(path, geo)
  on.exit(grDevices::dev.off(), add = TRUE)
  pagina <- 0L
  sub <- paste(c(if (nzchar(meta$estudio %||% "")) meta$estudio, sprintf("Datos al %s", res$corte_txt)), collapse = ". ")
  nueva <- function() {
    grid::grid.newpage()
    pagina <<- pagina + 1L
    pulso_pdf_header("Pruebas de envío de los recordatorios", sub, tokens = tk, ty = ty, geo = geo,
                     y_titulo = 0.970, y_subtitulo = 0.943, y_regla = 0.920)
    pulso_pdf_footer(pagina, periodo, tokens = tk, ty = ty, geo = geo)
    geo$y_top - 0.004
  }
  piso <- geo$y_bottom + 0.012
  y <- nueva()
  cabe <- function(alto) { if (y - alto < piso) y <<- nueva(); invisible(TRUE) }
  recs <- Filter(function(r) isTRUE(r$comparable), res$recordatorios)
  canal <- res$canal
  series <- Filter(function(s) s$n > 0, res$series)
  concl <- unlist(res$conclusiones)

  # 1. Portada: las respuestas primero (cuántos recordatorios tuvieron una hora mejor, el canal y la base),
  # la tabla de resultados en palabras y las conclusiones. El gráfico de horas va donde quepa.
  n_mejor <- sum(vapply(recs, function(r) nzchar(r$ventanas$h24$ganador %||% ""), NA))
  kpis <- list(
    list(sprintf("%d de %d", n_mejor, length(recs)),
         if (length(recs) == 1L) "recordatorio con una hora claramente mejor" else "recordatorios con una hora claramente mejor"),
    if (isTRUE(canal$hay)) {
      list(sprintf("%s%s", if ((canal$total$dif_pp %||% 0) >= 0) "+" else "\u2212", .mmed_pdf_puntos(canal$total$dif_pp)),
           sprintf("con correo personal; %s", .mmed_pdf_lectura_p(canal, FALSE)))
    } else list("Sin prueba", "de canal"),
    list(.mmed_n_txt(res$atribucion$completas), "completas medidas hasta el corte"))
  kw <- (W - 2 * 0.014) / 3; kh <- 0.062
  for (i in seq_along(kpis)) .mph_pdf_kpi(m + (i - 1) * (kw + 0.014), y, kw, kh, kpis[[i]][[1]], kpis[[i]][[2]], tk, ty)
  y <- y - kh - 0.030
  if (length(recs)) {
    y <- .mph_pdf_seccion("Resultado de cada recordatorio a las 24 horas", m, y, tk, ty)
    y <- .mmed_pdf_tabla_resumen(recs, m, y, W, tk, ty) - 0.026
  }
  concl_en_portada <- FALSE
  if (length(concl)) {
    alto <- 0.04 + sum(vapply(concl, function(t) .mph_pdf_alto_parrafo(t, W - 0.03, ty$code) + 0.008, 0))
    if (y - alto >= piso) {
      y <- .mph_pdf_seccion("Conclusiones", m, y, tk, ty)
      for (t in concl) {
        grid::grid.circle(x = .mph_u(m + 0.006), y = .mph_u(y - 0.004), r = grid::unit(1.6, "pt"), gp = grid::gpar(fill = tk$navy, col = NA))
        y <- .mph_pdf_parrafo(t, m + 0.018, y, W - 0.02, ty$code, tk$ink) - 0.008
      }
      concl_en_portada <- TRUE
      y <- y - 0.018
    }
  }
  alto_horas <- 0.090 + 0.026 * length(recs)
  linea_horas <- function() {
    y <<- .mph_pdf_seccion("Hora de cada recordatorio", m, y, tk, ty)
    y <<- .mmed_pdf_linea_horas(recs, m, y - 0.016, W, tk, ty) - 0.010
    .mph_pdf_txt("Azul, hora 1; ocre, hora 2. El borde verde marca la hora que respondió claramente más a las 24 horas.",
                 m, y, ty$eyebrow + 0.6, tk$soft)
    y <<- y - 0.034
  }
  horas_hechas <- FALSE
  if (length(recs) && y - alto_horas >= piso) { linea_horas(); horas_hechas <- TRUE }

  # 2. Tarjetas por recordatorio.
  if (length(recs)) {
    y <- nueva()
    if (!horas_hechas) linea_horas()
    y <- .mmed_pdf_cabeza("Cada recordatorio", "Por hora de envío, el porcentaje que completó en las primeras 24 y 2 horas, contadas desde que salió su campaña.", m, y, W, tk, ty)
    for (r in recs) {
      cabe(.mmed_pdf_alto_tarjeta(r) + 0.014)
      y <- .mmed_pdf_tarjeta(r, m, y, W, tk, ty) - 0.016
    }
  }

  # 3. Prueba de canal.
  if (isTRUE(canal$hay)) {
    cabe(0.42)
    y <- .mmed_pdf_cabeza("Prueba de canal: correo personal",
                          sprintf("Desde el primer envío al correo personal (%s). El grupo con correo personal recibe además en el institucional; el control, solo en el institucional.",
                                  canal$desde_txt), m, y, W, tk, ty)
    f <- canal$total
    colw <- (W - 0.04) / 3
    for (k in 1:2) {
      g <- c("A", "B")[k]
      x <- m + 0.012 + (k - 1) * colw
      .mph_pdf_txt(c("Correo personal e institucional", "Control, solo institucional")[k], x, y, ty$code, tk$ink, "bold")
      .mph_pdf_txt(.mmed_pct_txt(f[[paste0("pct", g)]]), x, y - 0.030, 22, .MPH_PDF_COL[[g]], "bold")
      .mph_pdf_txt(sprintf("%s completaron", .mmed_k_de_n(f[[paste0("x", g)]], f[[paste0("n", g)]])), x, y - 0.056, ty$caption, tk$soft)
    }
    xc <- m + 0.012 + 2 * colw
    .mph_pdf_txt("Resultado", xc, y, ty$caption, tk$soft)
    .mph_pdf_txt(sprintf("Con correo personal, %s %s", .mmed_pdf_puntos(f$dif_pp), if ((f$dif_pp %||% 0) >= 0) "más" else "menos"),
                 xc, y - 0.017, ty$body, tk$ink, "bold")
    .mph_pdf_txt(.mmed_pdf_lectura_p(canal), xc, y - 0.034, ty$caption, tk$ink)
    y <- y - 0.082
    # Por público.
    cw <- c(0.30, 0.26, 0.26, 0.18) * W; xs <- m + c(0, cumsum(cw))
    .mph_pdf_rect(m, y, W, 0.020, fill = tk$tbl_header, r = 0.003)
    cabs <- c("Público", "Correo personal", "Control", "Diferencia")
    for (i in seq_along(cabs)) .mph_pdf_txt(cabs[[i]], xs[i] + 0.006, y - 0.010, ty$caption, tk$navy, "bold")
    y <- y - 0.020
    for (p in c(canal$publicos, list(c(f, list(publico = "Total"))))) {
      yc <- y - 0.010
      face <- if (identical(p$publico, "Total")) "bold" else "plain"
      .mph_pdf_txt(p$publico, xs[1] + 0.006, yc, ty$code, tk$ink, face)
      .mph_pdf_txt(sprintf("%s (%s)", .mmed_pct_txt(p$pctA), .mmed_k_de_n(p$xA, p$nA)), xs[2] + 0.006, yc, ty$code, .MPH_PDF_COL$A, face)
      .mph_pdf_txt(sprintf("%s (%s)", .mmed_pct_txt(p$pctB), .mmed_k_de_n(p$xB, p$nB)), xs[3] + 0.006, yc, ty$code, .MPH_PDF_COL$B, face)
      .mph_pdf_txt(.mmed_pdf_dif(p), xs[4] + 0.006, yc, ty$code, tk$ink, face)
      y <- y - 0.020
      grid::grid.lines(x = .mph_u(c(m, m + W)), y = .mph_u(y), gp = grid::gpar(col = tk$rule, lwd = 0.4))
    }
    y <- y - 0.030
    vp <- canal$via_personal
    if (vp$total > 0) {
      y <- .mph_pdf_seccion("Por dónde entraron las completas", m, y, tk, ty)
      partes <- function(v) list(list(n = v$institucional, rotulo = "Correo institucional", color = .MPH_PDF_COL$A),
                                 list(n = v$personal, rotulo = "Correo personal", color = .MPH_PDF_COL$B),
                                 list(n = v$sin_clic, rotulo = "Sin clic registrado", color = tk$soft))
      vc <- canal$via_control
      y <- .mmed_pdf_barra_partes(sprintf("Grupo con correo personal (%s completas)", .mmed_n_txt(vp$total)), partes(vp), m, y, W, tk, ty,
                                  leyenda = !(vc$total > 0)) - 0.016
      if (vc$total > 0) y <- .mmed_pdf_barra_partes(sprintf("Control (%s completas)", .mmed_n_txt(vc$total)), partes(vc), m, y, W, tk, ty) - 0.006
      y <- .mph_pdf_parrafo("Cada completa se asigna a la dirección del último clic en el enlace de la encuesta antes de completar.",
                            m, y, W, ty$caption, tk$soft) - 0.020
    }
  }

  # 4. Flujo de respuesta.
  if (length(series)) {
    cabe(0.27 + 0.024 * length(series) + 0.20)
    y <- .mmed_pdf_cabeza("Flujo de respuesta", "Cuántos completaron después de cada grupo de campañas y qué tan rápido lo hicieron.", m, y, W, tk, ty)
    cols <- rep(.MMED_PDF_SERIES, length.out = length(series))
    cw <- c(0.26, 0.11, 0.15, 0.15, 0.11, 0.11, 0.11) * W; xs <- m + c(0, cumsum(cw))
    .mph_pdf_rect(m, y, W, 0.022, fill = tk$tbl_header, r = 0.003)
    cabs <- c("Serie", "Recibieron", "En 24 horas", "En 2 horas", "Hicieron clic", "Tiempo típico", "Completas")
    for (i in seq_along(cabs)) .mph_pdf_txt(cabs[[i]], xs[i] + 0.006, y - 0.011, ty$caption, tk$navy, "bold")
    y <- y - 0.022
    for (i in seq_along(series)) {
      s <- series[[i]]; yc <- y - 0.012
      grid::grid.circle(x = .mph_u(xs[1] + 0.010), y = .mph_u(yc), r = grid::unit(2.6, "pt"), gp = grid::gpar(fill = cols[i], col = NA))
      .mph_pdf_txt(s$nombre, xs[1] + 0.020, yc, ty$code, tk$ink, "bold")
      .mph_pdf_txt(.mmed_n_txt(s$n), xs[2] + 0.006, yc, ty$code, tk$ink)
      .mph_pdf_txt(sprintf("%s (%s)", .mmed_pct_txt(s$pct24), .mmed_n_txt(s$k24)), xs[3] + 0.006, yc, ty$code, tk$ink)
      .mph_pdf_txt(sprintf("%s (%s)", .mmed_pct_txt(s$pct2), .mmed_n_txt(s$k2)), xs[4] + 0.006, yc, ty$code, tk$ink)
      .mph_pdf_txt(.mmed_pct_txt(s$pct_clic, 1), xs[5] + 0.006, yc, ty$code, tk$ink)
      .mph_pdf_txt(if (is.na(s$mediana_h)) "sin completas" else sprintf("%s h", formatC(s$mediana_h, format = "fg")), xs[6] + 0.006, yc, ty$code, tk$ink)
      .mph_pdf_txt(.mmed_n_txt(s$k), xs[7] + 0.006, yc, ty$code, tk$ink)
      y <- y - 0.024
      grid::grid.lines(x = .mph_u(c(m, m + W)), y = .mph_u(y), gp = grid::gpar(col = tk$rule, lwd = 0.4))
    }
    y <- .mph_pdf_parrafo("Recibieron: personas que recibieron alguna campaña de la serie y aún no habían completado. Hicieron clic: de ellas, cuántas abrieron el enlace de la encuesta desde ese correo. Tiempo típico: la mitad de quienes completaron lo hizo antes de ese tiempo, contado desde el envío. Cada completa cuenta para el correo del último clic antes de completar.",
                          m, y - 0.010, W, ty$eyebrow + 0.6, tk$soft) - 0.022
    .mph_pdf_txt("Completas acumuladas desde el envío", m, y, ty$caption, tk$navy, "bold")
    y <- .mmed_pdf_leyenda(vapply(series, function(s) s$nombre, ""), cols, m, y - 0.016, tk, ty)
    hs <- vapply(series[[1]]$curva, function(c) as.numeric(c$horas), 0)
    .mmed_pdf_curvas(hs, lapply(series, function(s) vapply(s$curva, function(c) as.numeric(c$pct %||% NA), 0)), as.list(cols),
                     m, y, W, 0.150, tk, ty)
    y <- y - 0.175
  }

  # Completas por hora del día (todas las completas del estudio).
  hdd <- res$hora_del_dia
  if (isTRUE(hdd$total > 0)) {
    cabe(0.22)
    y <- .mph_pdf_seccion("Completas por hora del día", m, y, tk, ty)
    .mph_pdf_txt(sprintf("%s completas con enlace personal hasta el corte. Azul oscuro, de lunes a viernes; claro, sábado y domingo. Los triángulos marcan las horas de envío.",
                         .mmed_n_txt(hdd$total)), m, y, ty$eyebrow + 0.6, tk$soft)
    .mmed_pdf_hora_del_dia(hdd, m, y - 0.014, W, 0.150, tk, ty)
    y <- y - 0.190
  }

  # 5. Conclusiones (si no cupieron en la portada) y cómo se midió.
  if (length(concl) && !concl_en_portada) {
    alto <- 0.05 + sum(vapply(concl, function(t) .mph_pdf_alto_parrafo(t, W - 0.03, ty$code) + 0.008, 0))
    cabe(alto)
    y <- .mmed_pdf_cabeza("Conclusiones", "", m, y, W, tk, ty)
    for (t in concl) {
      grid::grid.circle(x = .mph_u(m + 0.008), y = .mph_u(y - 0.004), r = grid::unit(1.8, "pt"), gp = grid::gpar(fill = tk$navy, col = NA))
      y <- .mph_pdf_parrafo(t, m + 0.022, y, W - 0.025, ty$code, tk$ink) - 0.008
    }
    y <- y - 0.016
  }
  notas <- list(
    c("Porcentaje que completó", "De cada 100 personas que recibieron el correo de esa hora, cuántas completaron la encuesta en las primeras 24 horas (o 2 horas), contadas desde que salió su campaña."),
    c("Quiénes cuentan", "Quienes figuran en el reporte de envío de Mailchimp. No cuentan quienes ya habían completado antes del envío ni quien recibió las dos horas de un mismo recordatorio."),
    c("Puntos", "La distancia entre dos porcentajes: 2.57 % contra 2.04 % es una diferencia de 0.53 puntos. En las tablas por público, el rango entre paréntesis es donde probablemente está la diferencia real (intervalo del 95 %)."),
    c("Diferencia clara o puede ser azar", "Clara si el valor p es menor que 0.05: una diferencia así rara vez aparece por casualidad. Se calcula con la prueba de Cochran-Mantel-Haenszel, que compara dentro de cada público; con un solo público, con la prueba exacta de Fisher."),
    c("Completa", "Respuesta completa en SurveyMonkey con el enlace personal (el id de las bases), contada una vez, a la hora en que se completó."),
    c("Por dónde entró", "Cada completa se asigna al último clic de la persona en el enlace de la encuesta, en cualquiera de sus correos. Sin clic registrado, a la última campaña que recibió. Las aperturas no se usan."),
    c("Prueba de canal", "Compara a todo el grupo asignado al correo personal contra el control, haya recibido o no el correo personal, desde el primer envío a esa dirección."),
    c("Por qué 24 horas", "Los recordatorios salieron día por medio: una ventana más larga del envío de la noche alcanzaría el recordatorio siguiente."))
  colw <- (W - 0.05) / 2
  alto_nota <- function(n) .mph_pdf_alto_parrafo(n[[2]], colw - 0.01, ty$caption) + 0.026
  izq <- notas[c(1, 3, 5, 7)]; der <- notas[c(2, 4, 6, 8)]
  caja_h <- max(sum(vapply(izq, alto_nota, 0)), sum(vapply(der, alto_nota, 0))) + 0.05
  cabe(caja_h)
  .mph_pdf_rect(m, y, W, caja_h, fill = tk$canvas, col = tk$tbl_frame)
  .mph_pdf_txt("Cómo se midió", m + 0.02, y - 0.022, ty$body, tk$navy, "bold")
  for (lado in 1:2) {
    yy <- y - 0.046
    for (n in list(izq, der)[[lado]]) {
      xx <- m + 0.02 + (lado - 1) * (colw + 0.01)
      .mph_pdf_txt(n[[1]], xx, yy, ty$caption, tk$ink, "bold")
      yy <- .mph_pdf_parrafo(n[[2]], xx, yy - 0.014, colw - 0.01, ty$caption, tk$soft) - 0.012
    }
  }
  invisible(path)
}

#' `POST /api/recopiladores/mail-seguimiento/medicion/informe`: PDF.
#' @keywords internal
collection_mail_medicion_informe <- function(sid, ahora = Sys.time()) {
  res <- collection_mail_medicion_resultados(sid, ahora = ahora)
  hay <- any(vapply(res$recordatorios, function(r) isTRUE(r$comparable), NA)) || isTRUE(res$canal$hay) ||
    any(vapply(res$series, function(s) s$n > 0, NA))
  if (!hay) {
    stop_api(409, "E_MAIL_MEDICION_SIN_DATOS",
             "Todavía no hay qué informar: lee los envíos y arma una serie, un recordatorio con sus dos brazos o la prueba de canal.")
  }
  s <- session_get(sid)
  path <- file.path(s$dir, "downloads", paste0(uuid::UUIDgenerate(), "_pruebas_de_envio.pdf"))
  dir.create(dirname(path), recursive = TRUE, showWarnings = FALSE)
  .mmed_pdf_render(res, path, list(estudio = .mph_pdf_estudio(s), corte = .mmed_tiempos(res$corte)))
  meta <- entregable_registrar(sid, path, "collection_mail_medicion_pdf", original_name = "pruebas_de_envio.pdf")
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name %||% basename(path),
                            size = meta$size), meta)
}
