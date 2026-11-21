# =============================================================================
# Material de campo › Correo › Seguimiento: informe PDF de la medición de envíos.
#
# Estética Pulso PDF (pulso_pdf_theme.R) con las primitivas del informe de la
# prueba de horarios (collection_mail_prueba_horario_informe.R). A4 vertical:
#   1. Portada: cifras, efecto de la hora en cada recordatorio (diferencia con
#      su intervalo, cambio relativo, p y p ajustado por Holm) y conclusiones.
#   2. Franjas combinadas, públicos y rendimiento por recordatorio.
#   3. Hora de cada recordatorio y una tarjeta por recordatorio.
#   4. Prueba de canal y completas por dirección del último clic.
#   5. Flujo de respuesta y completas por hora del día.
#   6. Método.
# La evidencia se dice con cifras (intervalo, p, p ajustado), sin rótulos
# verbales. # Las cifras salen sólo de `.mmed_resultados()`.
# =============================================================================

.MMED_PDF_SERIES <- c("#002457", "#c2553b", "#0f766e", "#7c3aed", "#be123c", "#5f6b7a")

.mmed_pdf_dif <- function(f) if (is.na(f$dif_pp %||% NA)) "" else sprintf("%+.2f puntos", f$dif_pp)

# Distancia entre dos porcentajes, sin signo: "0.53 puntos".
.mmed_pdf_puntos <- function(dif) if (is.na(dif %||% NA)) "" else sprintf("%s puntos", formatC(abs(dif), format = "f", digits = 2))

# "p = 0.001; p ajustado = 0.007"
.mmed_pdf_p <- function(p, p_holm = NA) {
  f <- function(x) if (is.na(x %||% NA)) "" else if (x < 0.001) "< 0.001" else sprintf("= %s", .mmed_p_corto(x))
  paste(c(if (!is.na(p %||% NA)) sprintf("p %s", f(p)), if (!is.na(p_holm %||% NA)) sprintf("p ajustado %s", f(p_holm))), collapse = "; ")
}

# Título de sección editorial: el nombre y un filete debajo, sin fondos ni franjas.
.mmed_pdf_titulo <- function(titulo, x, y, w, tk, ty) {
  .mph_pdf_txt(titulo, x, y - 0.010, ty$body + 3, tk$navy, "bold")
  grid::grid.lines(x = .mph_u(c(x, x + w)), y = .mph_u(c(y - 0.022, y - 0.022)), gp = grid::gpar(col = tk$navy, lwd = 0.6))
  y - 0.038
}

# Con una línea de contexto debajo (por ejemplo, desde cuándo se mide).
.mmed_pdf_cabeza <- function(titulo, sub, x, y, w, tk, ty) {
  y <- .mmed_pdf_titulo(titulo, x, y, w, tk, ty)
  if (nzchar(sub %||% "")) y <- .mph_pdf_parrafo(sub, x, y, w, ty$caption, tk$soft) - 0.012
  y
}

.mmed_pdf_titulo_s <- function(titulo, x, y, tk, ty) .mmed_pdf_titulo(titulo, x, y, 1 - 2 * x, tk, ty)

#' Pruebas del informe: una fila por prueba, en el orden de las secciones, con qué compara y su
#' alcance. Se arma con lo que haya en la medición, así que sirve para cualquier campaña.
#' @keywords internal
.mmed_pdf_pruebas <- function(res, x, y, w, tk, ty) {
  an <- res$analisis %||% list(); ef <- an$efectos %||% list()
  rondas <- function(et) {
    r <- unique(sub(" .*$", "", et)); if (!length(r)) return("")
    if (length(r) == 1L) r else sprintf("%s y %s", r[1], r[length(r)])
  }
  filas <- list()
  if (length(ef)) {
    n <- sum(vapply(ef, function(e) as.numeric(e$n_temprana + e$n_tarde), 0))
    filas[[length(filas) + 1L]] <- c("Hora de envío", "Dos horas de envío en un mismo recordatorio. Cada persona, asignada al azar, recibe una de las dos.",
      sprintf("%d %s entre %s, con %s destinatarios.", length(ef), if (length(ef) == 1L) "comparación" else "comparaciones",
              rondas(vapply(ef, function(e) e$etiqueta, "")), .mmed_n_txt(n)))
  }
  fr <- an$franjas %||% list()
  if (length(fr)) filas[[length(filas) + 1L]] <- c("Franjas horarias", "Mañana, mediodía, tarde y noche, sumando los recordatorios que las enfrentan. También por público.",
    sprintf("%d %s de franjas.", length(fr), if (length(fr) == 1L) "par" else "pares"))
  ren <- an$rendimiento %||% list()
  if (length(ren)) filas[[length(filas) + 1L]] <- c("Rendimiento por envío", "Tasa de completas de cada envío, de la invitación al último recordatorio, y su cambio frente al anterior.",
    sprintf("%d envíos, entre %s.", length(ren), rondas(vapply(ren, function(r) r$etiqueta, ""))))
  pd <- an$por_dia %||% list()
  if (length(pd) >= 2L) filas[[length(filas) + 1L]] <- c("Completas por día", "Completas de cada día, con los días en que salió un correo marcados.",
    sprintf("%d días, desde el %s.", length(pd), { d <- as.Date(pd[[1]]$dia); sprintf("%d/%d", as.integer(format(d, "%d")), as.integer(format(d, "%m"))) }))
  cn <- res$canal
  if (isTRUE(cn$hay)) filas[[length(filas) + 1L]] <- c("Correo personal", "Correo personal además del institucional, frente a un control que solo recibe en el institucional.",
    sprintf("Desde el %s, con %s y %s personas.", sub(",.*$", "", cn$desde_txt), .mmed_n_txt(cn$total$nA), .mmed_n_txt(cn$total$nB)))
  se <- Filter(function(z) z$n > 0, res$series %||% list())
  if (length(se)) filas[[length(filas) + 1L]] <- c("Flujo de respuesta", sprintf("Cómo responden las series %s desde su envío.", .mmed_lista(vapply(se, function(z) z$nombre, ""))),
    sprintf("%s destinatarios.", .mmed_n_txt(sum(vapply(se, function(z) as.numeric(z$n), 0)))))
  hd <- res$hora_del_dia
  if (isTRUE(hd$total > 0)) filas[[length(filas) + 1L]] <- c("Hora del día", "Hora a la que se completó la encuesta.",
    sprintf("%s completas.", .mmed_n_txt(hd$total)))
  cw <- c(0.20, 0.47, 0.33) * w; xs <- x + c(0, cumsum(cw))
  .mmed_pdf_banda(x, y, w, 0.022, tk)
  for (i in 1:3) .mph_pdf_txt(c("Sección", "Medida", "Alcance")[i], xs[i] + 0.006, y - 0.011, ty$caption, tk$navy, "bold")
  yy <- y - 0.022 - 0.008
  for (f in filas) {
    h <- max(vapply(2:3, function(i) .mph_pdf_alto_parrafo(f[i], cw[i] - 0.014, ty$code), 0), 0.014)
    .mph_pdf_txt(f[1], xs[1] + 0.006, yy - 0.006, ty$code, tk$ink, "bold")
    .mph_pdf_parrafo(f[2], xs[2] + 0.006, yy, cw[2] - 0.014, ty$code, tk$ink)
    .mph_pdf_parrafo(f[3], xs[3] + 0.006, yy, cw[3] - 0.014, ty$code, tk$ink)
    yy <- yy - h - 0.008
    grid::grid.lines(x = .mph_u(c(x, x + w)), y = .mph_u(c(yy + 0.003, yy + 0.003)), gp = grid::gpar(col = tk$rule, lwd = 0.4))
    yy <- yy - 0.006
  }
  yy
}

#' Cómo se lee el informe, con un recordatorio real: de dónde sale el porcentaje (recibieron,
#' completaron, porcentaje) y una fila de ejemplo del gráfico con su diferencia marcada.
#' @keywords internal
.mmed_pdf_explicacion <- function(e, x, y, w, tk, ty, envio = NULL) {
  y <- .mmed_pdf_titulo("Cómo se lee el informe", x, y, w, tk, ty)
  flecha <- function(x0, x1, yy) grid::grid.lines(x = .mph_u(c(x0, x1)), y = .mph_u(c(yy, yy)),
    arrow = grid::arrow(length = grid::unit(5, "pt"), type = "closed"), gp = grid::gpar(col = tk$soft, fill = tk$soft, lwd = 0.8))
  if (is.null(e)) {
    # Sin prueba de horario: el porcentaje de un envío, del rendimiento.
    yy <- y - 0.016; bw <- w / 3
    bloques <- list(
      list(.mmed_n_txt(envio$destinatarios), sprintf("recibieron el correo %s", if (identical(envio$etiqueta, "Invitación")) "de invitación" else sprintf("del %s", envio$etiqueta)), tk$ink),
      list(.mmed_n_txt(envio$completas_24), "completaron la encuesta en 24 horas", tk$ink),
      list(.mmed_pct_txt(envio$tasa_24), "es el porcentaje de ese envío", .MPH_PDF_COL$A))
    for (i in seq_along(bloques)) {
      bx <- x + (i - 1) * bw
      .mph_pdf_txt(bloques[[i]][[1]], bx, yy, ty$body + 9, bloques[[i]][[3]], "bold")
      .mph_pdf_txt(bloques[[i]][[2]], bx, yy - 0.024, ty$caption, tk$soft)
      if (i < 3) flecha(bx + bw * 0.62, bx + bw * 0.90, yy)
    }
    return(yy - 0.050)
  }
  # 1. De dónde sale el porcentaje.
  yy <- y - 0.016
  bloques <- list(
    list(.mmed_n_txt(e$n_temprana), sprintf("recibieron el correo de las %s", e$temprana), tk$ink),
    list(.mmed_n_txt(e$x_temprana), "completaron la encuesta en 24 horas", tk$ink),
    list(.mmed_pct_txt(e$pct_temprana), "es el porcentaje que muestra el gráfico", .MPH_PDF_COL$A))
  bw <- w / 3
  for (i in seq_along(bloques)) {
    bx <- x + (i - 1) * bw
    .mph_pdf_txt(bloques[[i]][[1]], bx, yy, ty$body + 9, bloques[[i]][[3]], "bold")
    .mph_pdf_txt(bloques[[i]][[2]], bx, yy - 0.024, ty$caption, tk$soft)
    if (i < 3) flecha(bx + bw * 0.62, bx + bw * 0.90, yy)
  }
  # 2. Una fila del gráfico: las dos horas del recordatorio y su diferencia.
  yr <- yy - 0.075
  x0 <- x + 0.02; x1 <- x + w * 0.62
  tope <- max(e$pct_temprana, e$pct_tarde) * 1.6
  sx <- function(v) x0 + v / tope * (x1 - x0)
  grid::grid.lines(x = .mph_u(c(x0, x1)), y = .mph_u(c(yr, yr)), gp = grid::gpar(col = tk$rule, lwd = 0.6))
  grid::grid.lines(x = .mph_u(c(sx(e$pct_temprana), sx(e$pct_tarde))), y = .mph_u(c(yr, yr)), gp = grid::gpar(col = tk$tbl_frame, lwd = 2))
  grid::grid.points(x = .mph_u(sx(e$pct_temprana)), y = .mph_u(yr), pch = 19, size = grid::unit(7, "pt"), gp = grid::gpar(col = .MPH_PDF_COL$A))
  grid::grid.points(x = .mph_u(sx(e$pct_tarde)), y = .mph_u(yr), pch = 19, size = grid::unit(7, "pt"), gp = grid::gpar(col = .MPH_PDF_COL$B))
  izq <- e$pct_temprana <= e$pct_tarde
  .mph_pdf_txt(sprintf("%s: %s", e$temprana, .mmed_pct_txt(e$pct_temprana)), sx(e$pct_temprana), yr + 0.016, ty$caption,
               .MPH_PDF_COL$A, "bold", c(if (izq) "right" else "left", "center"))
  .mph_pdf_txt(sprintf("%s: %s", e$tarde, .mmed_pct_txt(e$pct_tarde)), sx(e$pct_tarde), yr + 0.016, ty$caption,
               .MPH_PDF_COL$B, "bold", c(if (izq) "left" else "right", "center"))
  # La diferencia, marcada bajo los dos puntos.
  a <- min(sx(e$pct_temprana), sx(e$pct_tarde)); b <- max(sx(e$pct_temprana), sx(e$pct_tarde)); yb <- yr - 0.014
  grid::grid.lines(x = .mph_u(c(a, a, b, b)), y = .mph_u(c(yb + 0.004, yb, yb, yb + 0.004)), gp = grid::gpar(col = tk$ink, lwd = 0.7))
  .mph_pdf_txt(sprintf("%s puntos de diferencia", .mmed_num(abs(e$dif))), (a + b) / 2, yb - 0.011, ty$caption, tk$ink, just = c("center", "center"))
  .mph_pdf_txt(sprintf("%s: cada fila del gráfico compara", e$etiqueta), x1 + 0.04, yr + 0.018, ty$caption, tk$soft)
  .mph_pdf_txt("las dos horas de un recordatorio.", x1 + 0.04, yr + 0.005, ty$caption, tk$soft)
  .mph_pdf_txt("La última columna da la diferencia, su rango", x1 + 0.04, yr - 0.012, ty$caption, tk$soft)
  .mph_pdf_txt("probable y el p ajustado, en verde si es menor que 0.05.", x1 + 0.04, yr - 0.025, ty$caption, tk$soft)
  yr - 0.045
}

# Completas por día, con un triángulo y el nombre del envío sobre cada día en que salió un correo.
.mmed_pdf_por_dia <- function(pd, x, y, w, tk, ty, h = 0.130) {
  n <- vapply(pd, function(d) as.numeric(d$completas), 0)
  ymax <- max(1, max(n)) * 1.15
  x0 <- x + 0.05; x1 <- x + w; y0 <- y - h; y1 <- y - 0.024
  bw <- (x1 - x0) / length(pd)
  sy <- function(v) y0 + v / ymax * (y1 - y0)
  for (v in pretty(c(0, ymax), n = 3)) if (v <= ymax) {
    grid::grid.lines(x = .mph_u(c(x0, x1)), y = .mph_u(rep(sy(v), 2)), gp = grid::gpar(col = tk$rule, lwd = 0.4))
    .mph_pdf_txt(.mmed_n_txt(v), x0 - 0.006, sy(v), ty$eyebrow, tk$soft, just = c("right", "center"))
  }
  paso <- max(1L, ceiling(length(pd) / 12))
  for (i in seq_along(pd)) {
    xi <- x0 + (i - 1) * bw
    grid::grid.rect(x = .mph_u(xi + bw * 0.12), y = .mph_u(y0), width = .mph_u(bw * 0.76), height = .mph_u(sy(n[i]) - y0),
                    just = c("left", "bottom"), gp = grid::gpar(fill = .MPH_PDF_COL$A, col = NA))
    env <- unlist(pd[[i]]$envios)
    if (length(env)) {
      xc <- xi + bw / 2
      grid::grid.polygon(x = .mph_u(c(xc - 0.005, xc + 0.005, xc)), y = .mph_u(c(y1 + 0.010, y1 + 0.010, y1 + 0.001)),
                         gp = grid::gpar(fill = .MPH_PDF_COL$B, col = NA))
      .mph_pdf_txt(paste(sub("Invitación", "Inv.", env), collapse = " "), xc, y1 + 0.018, ty$eyebrow, .MPH_PDF_COL$B, "bold", c("center", "center"))
    }
    if ((i - 1) %% paso == 0) {
      d <- as.Date(pd[[i]]$dia)
      .mph_pdf_txt(sprintf("%d/%d", as.integer(format(d, "%d")), as.integer(format(d, "%m"))), xi + bw / 2, y0 - 0.010, ty$eyebrow, tk$soft, just = c("center", "center"))
    }
  }
  y0 - 0.020
}

# Encabezado de tabla: filete arriba y abajo, sin banda de color.
.mmed_pdf_banda <- function(x, y, w, h, tk) {
  grid::grid.lines(x = .mph_u(c(x, x + w)), y = .mph_u(c(y, y)), gp = grid::gpar(col = tk$ink, lwd = 0.8))
  grid::grid.lines(x = .mph_u(c(x, x + w)), y = .mph_u(c(y - h, y - h)), gp = grid::gpar(col = tk$rule, lwd = 0.5))
}

# Píldora de la tarjeta: la hora con mayor tasa; en verde solo con p ajustado menor que 0.05.
.mmed_pdf_veredicto <- function(e) {
  if (is.null(e)) return(list(texto = "", fill = .MPH_PDF_COL$empate_suave, col = .MPH_PDF_COL$empate))
  alta <- if ((e$dif %||% 0) >= 0) e$tarde else e$temprana
  if (!is.na(e$p_holm %||% NA) && e$p_holm < 0.05) list(texto = sprintf("Mayor tasa: %s", alta), fill = .MPH_PDF_COL$gana_suave, col = .MPH_PDF_COL$gana)
  else list(texto = sprintf("Mayor tasa: %s", alta), fill = .MPH_PDF_COL$empate_suave, col = .MPH_PDF_COL$empate)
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
  .mmed_pdf_banda(x, y, w, 0.020, tk)
  cabs <- c("Tasa a 24 horas por público", r$brazoA, r$brazoB, "Hora 1 menos hora 2, en puntos")
  for (i in seq_along(cabs)) .mph_pdf_txt(cabs[[i]], xs[i] + 0.006, y - 0.010, ty$eyebrow + 0.6, tk$navy, "bold")
  yy <- y - 0.020
  for (k in seq_along(filas)) {
    f <- filas[[k]]; total <- k == length(filas)
    yc <- yy - fila_h / 2
    if (total) grid::grid.rect(x = .mph_u(x), y = .mph_u(yy), width = .mph_u(w), height = .mph_u(fila_h), just = c("left", "top"),
                               gp = grid::gpar(fill = NA, col = NA))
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
  grid::grid.lines(x = .mph_u(c(x, x + w)), y = .mph_u(c(y, y)), gp = grid::gpar(col = tk$ink, lwd = 0.8))
  pad <- 0; iw <- w
  v24 <- r$ventanas$h24; v2 <- r$ventanas$h2
  titulo <- sprintf("%s, %s: %s contra %s", r$etiqueta, r$fecha, r$brazoA, r$brazoB)
  .mph_pdf_txt(titulo, x + pad, y - 0.020, ty$body + 0.6, tk$navy, "bold")
  sub <- c(if (isTRUE(r$cruce)) "grupos cruzados respecto del recordatorio anterior",
           if (!isTRUE(v24$completa)) sprintf("todavía no pasan 24 horas (van %s)", formatC(r$horas_alcanzadas, format = "fg")))
  if (length(sub)) {
    txt <- paste(sub, collapse = "; ")
    .mph_pdf_txt(paste0(toupper(substr(txt, 1, 1)), substring(txt, 2), "."), x + pad, y - 0.035, ty$caption, tk$soft)
  }
  ver <- .mmed_pdf_veredicto(r$efecto)
  .mph_pdf_txt(ver$texto, x + w, y - 0.020, ty$caption, ver$col, "bold", c("right", "center"))
  # Fila de arriba: dos brazos, la comparación y la curva.
  yb <- y - 0.058
  cw <- c(0.21, 0.21, 0.27, 0.31) * iw
  xs <- x + pad + c(0, cumsum(cw))
  alta <- .mmed_pdf_alta_ajustada(r$efecto)
  .mmed_pdf_brazo(r$brazoA, v24$total, v2$total, "A", xs[1], yb, cw[1], identical(alta, r$brazoA), tk, ty)
  .mmed_pdf_brazo(r$brazoB, v24$total, v2$total, "B", xs[2], yb, cw[2], identical(alta, r$brazoB), tk, ty)
  xc <- xs[3]
  e <- r$efecto
  .mph_pdf_txt("Diferencia a 24 horas", xc, yb, ty$caption, tk$soft)
  if (!is.null(e)) {
    alta <- if (e$dif >= 0) e$tarde else e$temprana
    li <- if (e$dif >= 0) e$li else -e$ls; ls <- if (e$dif >= 0) e$ls else -e$li
    rel <- if (is.na(e$relativo %||% NA)) NA_real_ else if (e$dif >= 0) e$relativo else 100 * (1 / (1 + e$relativo / 100) - 1)
    .mph_pdf_txt(.mmed_pdf_puntos(e$dif), xc, yb - 0.018, ty$body + 1, tk$ink, "bold")
    .mph_pdf_txt(sprintf("a favor de %s%s", alta, if (is.na(rel)) "" else sprintf(" (tasa %s %% mayor)", .mmed_num(rel, 0))), xc, yb - 0.033, ty$caption, tk$ink)
    .mph_pdf_txt(.mmed_ic_txt(li, ls), xc, yb - 0.046, ty$caption, tk$ink)
    .mph_pdf_txt(.mmed_pdf_p(e$p, e$p_holm), xc, yb - 0.059, ty$caption, tk$ink)
  }
  e2 <- r$efecto_2h
  if (!is.null(e2)) {
    .mph_pdf_txt(sprintf("A 2 horas: %s,", .mmed_pdf_puntos(e2$dif)), xc, yb - 0.072, ty$eyebrow + 0.6, tk$soft)
    .mph_pdf_txt(sprintf("a favor de %s; %s", if (e2$dif >= 0) e2$tarde else e2$temprana, .mmed_pdf_p(e2$p)), xc, yb - 0.083, ty$eyebrow + 0.6, tk$soft)
  }
  .mph_pdf_txt("Tasa acumulada, primeras 24 horas", xs[4], yb, ty$eyebrow + 0.6, tk$navy, "bold")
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
                                       just = c("left", "center"), gp = grid::gpar(fill = NA, col = NA))
    .mph_pdf_txt(sprintf("%s, %s", r$etiqueta, r$dia), x + 0.004, yc, ty$eyebrow + 1, tk$ink)
    hA <- hnum(r$horaA); hB <- hnum(r$horaB)
    if (!is.na(hA) && !is.na(hB)) grid::grid.lines(x = .mph_u(c(sx(hA), sx(hB))), y = .mph_u(yc), gp = grid::gpar(col = tk$tbl_frame, lwd = 1))
    gan <- .mmed_pdf_alta_ajustada(r$efecto)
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

.mmed_mayuscula <- function(x) paste0(toupper(substr(x, 1, 1)), substring(x, 2))

# La hora con mayor tasa cuando su p ajustado por Holm es menor que 0.05; si no, "".
.mmed_pdf_alta_ajustada <- function(e) {
  if (is.null(e) || is.na(e$p_holm %||% NA) || e$p_holm >= 0.05) return("")
  if (e$dif >= 0) e$tarde else e$temprana
}

#' Mancuernas: una fila por comparación con las dos tasas sobre una escala de porcentaje, cada
#' punto del color de su hora y la hora con su tasa escrita al lado en ese color. La última
#' columna da la diferencia con su intervalo del 95 % y el p ajustado (verde si es menor que 0.05).
#' @param filas list(list(etiqueta, sub, nombre_t, nombre_d, pct_t, pct_d, dif, li, ls, p_holm)).
#' @keywords internal
.mmed_pdf_forest <- function(filas, x, y, w, tk, ty, cabeza = "Recordatorio", fila_h = 0.030, unidad = "Hora", ...) {
  cw <- c(0.21, 0.22, 0.19, 0.19, 0.19) * w
  xs <- x + c(0, cumsum(cw))
  .mmed_pdf_banda(x, y, w, 0.022, tk)
  cabs <- c(cabeza, "Completaron en 24 horas", sprintf("%s más temprana", unidad), sprintf("%s más tarde", unidad), "Diferencia (IC 95 %)")
  for (i in seq_along(cabs)) .mph_pdf_txt(cabs[[i]], xs[i] + 0.006, y - 0.011, ty$caption, tk$navy, "bold")
  yy <- y - 0.022
  tasas <- unlist(lapply(filas, function(f) c(f$pct_t, f$pct_d)))
  tope <- max(tasas, na.rm = TRUE); if (!is.finite(tope) || tope <= 0) tope <- 1
  ticks <- pretty(c(0, tope), n = 3); tope <- max(ticks)
  p0 <- xs[2] + 0.010; p1 <- xs[3] - 0.014
  sx <- function(v) p0 + v / tope * (p1 - p0)
  y_top <- yy
  for (t in ticks) grid::grid.lines(x = .mph_u(rep(sx(t), 2)), y = .mph_u(c(y_top, y_top - fila_h * length(filas))),
                                    gp = grid::gpar(col = tk$rule, lwd = 0.4))
  for (k in seq_along(filas)) {
    f <- filas[[k]]; yc <- yy - fila_h / 2
    .mph_pdf_txt(f$etiqueta, xs[1] + 0.006, yc + (if (nzchar(f$sub %||% "")) 0.006 else 0), ty$code, tk$ink, "bold")
    if (nzchar(f$sub %||% "")) .mph_pdf_txt(f$sub, xs[1] + 0.006, yc - 0.006, ty$eyebrow + 0.4, tk$soft)
    if (!is.na(f$pct_t %||% NA) && !is.na(f$pct_d %||% NA)) {
      grid::grid.lines(x = .mph_u(c(sx(f$pct_t), sx(f$pct_d))), y = .mph_u(c(yc, yc)), gp = grid::gpar(col = tk$tbl_frame, lwd = 2))
      grid::grid.points(x = .mph_u(sx(f$pct_t)), y = .mph_u(yc), pch = 19, size = grid::unit(5.5, "pt"), gp = grid::gpar(col = .MPH_PDF_COL$A))
      grid::grid.points(x = .mph_u(sx(f$pct_d)), y = .mph_u(yc), pch = 19, size = grid::unit(5.5, "pt"), gp = grid::gpar(col = .MPH_PDF_COL$B))
    }
    # Cada porcentaje con su hora: "10:00 a. m.: 4.20 %". De dónde sale lo explica el gráfico de la portada.
    for (g in 1:2) {
      nom <- if (g == 1) f$nombre_t else f$nombre_d
      pct <- if (g == 1) f$pct_t else f$pct_d
      k <- if (g == 1) f$x_t else f$x_d; n <- if (g == 1) f$n_t else f$n_d
      col <- if (g == 1) .MPH_PDF_COL$A else .MPH_PDF_COL$B
      .mph_pdf_txt(sprintf("%s: %s", nom, .mmed_pct_txt(pct)), xs[2 + g] + 0.006, yc, ty$code, col, "bold")
    }
    lleno <- !is.na(f$p_holm %||% NA) && f$p_holm < 0.05
    .mph_pdf_txt(sprintf("%s (%s a %s)", .mmed_signo(f$dif), .mmed_signo(f$li), .mmed_signo(f$ls)), xs[5] + 0.006, yc + 0.006, ty$eyebrow + 1, tk$ink)
    .mph_pdf_txt(if (is.na(f$p_holm %||% NA)) "" else sprintf("p ajustado %s", .mmed_p_corto(f$p_holm)), xs[5] + 0.006, yc - 0.006,
                 ty$eyebrow + 0.4, if (lleno) .MPH_PDF_COL$gana else tk$soft, if (lleno) "bold" else "plain")
    yy <- yy - fila_h
  }
  grid::grid.lines(x = .mph_u(c(x, x + w)), y = .mph_u(c(yy, yy)), gp = grid::gpar(col = tk$rule, lwd = 0.4))
  for (t in ticks) .mph_pdf_txt(sprintf("%s %%", formatC(t, format = "fg")), sx(t), yy - 0.008, ty$eyebrow, tk$soft, just = c("center", "center"))
  yy - 0.022
}

# Filas del gráfico para los recordatorios.
.mmed_pdf_filas_efectos <- function(ef) {
  lapply(ef, function(e) list(
    etiqueta = sprintf("%s, %s", e$etiqueta, e$dia), sub = "", nombre_t = e$temprana, nombre_d = e$tarde,
    pct_t = e$pct_temprana, pct_d = e$pct_tarde, x_t = e$x_temprana, n_t = e$n_temprana, x_d = e$x_tarde, n_d = e$n_tarde,
    dif = e$dif, li = e$li, ls = e$ls, p_holm = e$p_holm))
}

# Filas del gráfico para pares de franjas (combinados o por público).
.mmed_pdf_filas_franjas <- function(fr, por_publico = FALSE) {
  lapply(fr, function(f) list(
    etiqueta = if (por_publico) f$publico else .mmed_mayuscula(.mmed_franja_par_txt(f)),
    sub = if (por_publico) sprintf("%s (%s)", .mmed_franja_par_txt(f), .mmed_lista(f$recordatorios)) else .mmed_lista(f$recordatorios),
    nombre_t = f$franja_temprana, nombre_d = f$franja_tarde,
    pct_t = f$pct_temprana, pct_d = f$pct_tarde, x_t = f$x_temprana, n_t = f$n_temprana, x_d = f$x_tarde, n_d = f$n_tarde,
    dif = f$dif, li = f$li, ls = f$ls, p_holm = f$p_holm))
}

# Rendimiento: barras de la tasa a 24 horas por recordatorio y su tabla.
.mmed_pdf_rendimiento <- function(ren, x, y, w, tk, ty, h = 0.110) {
  n <- length(ren)
  tasas <- vapply(ren, function(r) r$tasa_24 %||% NA_real_, 0)
  ymax <- max(tasas, na.rm = TRUE) * 1.25; if (!is.finite(ymax) || ymax <= 0) ymax <- 1
  bw <- w / n
  y0 <- y - h
  grid::grid.lines(x = .mph_u(c(x, x + w)), y = .mph_u(c(y0, y0)), gp = grid::gpar(col = tk$rule, lwd = 0.6))
  for (i in seq_len(n)) {
    r <- ren[[i]]; cx <- x + (i - 0.5) * bw
    if (!is.na(tasas[i])) {
      hh <- tasas[i] / ymax * h
      grid::grid.rect(x = .mph_u(cx), y = .mph_u(y0), width = .mph_u(bw * 0.46), height = .mph_u(hh), just = c("center", "bottom"),
                      gp = grid::gpar(fill = if (isTRUE(r$completa_24)) tk$navy else .MPH_PDF_COL$A_suave, col = NA))
      .mph_pdf_txt(.mmed_pct_txt(tasas[i]), cx, y0 + hh + 0.008, ty$eyebrow + 1, tk$ink, "bold", c("center", "center"))
    }
    .mph_pdf_txt(r$etiqueta, cx, y0 - 0.010, ty$eyebrow + 1, tk$ink, "bold", c("center", "center"))
    t0 <- as.POSIXlt(as.POSIXct(r$envio %||% "", format = "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"), tz = .MMED_TZ)
    .mph_pdf_txt(if (is.na(t0)) "" else sprintf("%d/%d", t0$mday, t0$mon + 1L), cx, y0 - 0.021, ty$eyebrow, tk$soft, just = c("center", "center"))
  }
  yy <- y0 - 0.036
  cw <- c(0.16, 0.18, 0.16, 0.20, 0.14, 0.16) * w
  xs <- x + c(0, cumsum(cw))
  .mmed_pdf_banda(x, yy, w, 0.022, tk)
  cabs <- c("Envío", "Destinatarios", "Completaron en 24 h", "Porcentaje", "Cambio", "Atribuidas")
  for (i in seq_along(cabs)) .mph_pdf_txt(cabs[[i]], xs[i] + 0.006, yy - 0.011, ty$caption, tk$navy, "bold")
  yy <- yy - 0.022
  for (r in ren) {
    yc <- yy - 0.010
    .mph_pdf_txt(r$etiqueta, xs[1] + 0.006, yc, ty$code, tk$ink, "bold")
    .mph_pdf_txt(.mmed_n_txt(r$destinatarios), xs[2] + 0.006, yc, ty$code, tk$ink)
    .mph_pdf_txt(.mmed_n_txt(r$completas_24), xs[3] + 0.006, yc, ty$code, tk$ink)
    .mph_pdf_txt(sprintf("%s%s", .mmed_pct_txt(r$tasa_24), if (isTRUE(r$completa_24)) "" else " (en curso)"), xs[4] + 0.006, yc, ty$code, tk$ink)
    .mph_pdf_txt(if (is.na(r$cambio_relativo %||% NA) || !isTRUE(r$completa_24)) "" else sprintf("%s %%", .mmed_signo(r$cambio_relativo, 0)), xs[5] + 0.006, yc, ty$code, tk$ink)
    .mph_pdf_txt(sprintf("%s (%s)", .mmed_n_txt(r$atribuidas), .mmed_pct_txt(r$parte_atribuidas, 0)), xs[6] + 0.006, yc, ty$code, tk$ink)
    yy <- yy - 0.020
    grid::grid.lines(x = .mph_u(c(x, x + w)), y = .mph_u(c(yy, yy)), gp = grid::gpar(col = tk$rule, lwd = 0.4))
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
    lab <- .mmed_pct_txt(100 * p$n / tot, 0)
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
                    just = c("left", "bottom"), gp = grid::gpar(fill = .MPH_PDF_COL$A, col = NA))
    if ((i - 1) %% 3 == 0) {
      hh <- i - 1
      txt <- if (hh == 0) "12 a. m." else if (hh < 12) sprintf("%d a. m.", hh) else if (hh == 12) "12 m." else sprintf("%d p. m.", hh - 12)
      .mph_pdf_txt(txt, xi + bw / 2, y0 - 0.010, ty$eyebrow, tk$soft, just = c("center", "center"))
    }
  }
  # Rótulo de los triángulos, en el gráfico mismo.
  grid::grid.polygon(x = .mph_u(c(x1 - 0.105, x1 - 0.095, x1 - 0.100)), y = .mph_u(c(y + 0.016, y + 0.016, y + 0.007)),
                     gp = grid::gpar(fill = .MPH_PDF_COL$B, col = NA))
  .mph_pdf_txt("hora de envío", x1 - 0.090, y + 0.012, ty$eyebrow + 0.6, tk$soft)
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
  # Con prueba de horario o de canal es un informe de pruebas; sin ellas, del rendimiento de los envíos.
  con_pruebas <- length(res$analisis$efectos %||% list()) > 0 || isTRUE(res$canal$hay)
  titulo_informe <- if (con_pruebas) "Pruebas de envío de los recordatorios" else "Rendimiento de los envíos por correo"
  nueva <- function() {
    grid::grid.newpage()
    pagina <<- pagina + 1L
    pulso_pdf_header(titulo_informe, sub, tokens = tk, ty = ty, geo = geo,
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

  an <- res$analisis %||% list()
  ef <- an$efectos %||% list(); ef2 <- an$efectos_2h %||% list()
  por_etiqueta <- function(l) setNames(l, vapply(l, function(e) e$etiqueta, ""))
  ef_e <- por_etiqueta(ef); ef2_e <- por_etiqueta(ef2)
  recs <- lapply(recs, function(r) { r$efecto <- ef_e[[r$etiqueta]]; r$efecto_2h <- ef2_e[[r$etiqueta]]; r })
  seccion <- function(titulo, alto) { cabe(alto); y <<- .mmed_pdf_titulo_s(titulo, m, y, tk, ty) }

  # 1. Portada: cifras, efecto de la hora en cada recordatorio y conclusiones.
  # Portada: qué pruebas trae el informe, en el orden de sus secciones.
  y <- .mmed_pdf_titulo("Contenido del informe", m, y, W, tk, ty)
  y <- .mmed_pdf_pruebas(res, m, y, W, tk, ty) - 0.026
  ren_ok <- Filter(function(r) isTRUE(r$completa_24), an$rendimiento %||% list())
  if (!length(ef) && length(ren_ok)) {
    cabe(0.10)
    # Sin prueba de horario: cómo sale el porcentaje de un envío, con el primero que cumplió 24 horas.
    y <- .mmed_pdf_explicacion(NULL, m, y, W, tk, ty, envio = ren_ok[[1]]) - 0.010
  }
  if (length(ef)) {
    # El gráfico de lectura y el de efectos van juntos: si no caben, pasan a la página siguiente.
    cabe(0.17 + 0.09 + 0.030 * length(ef))
    # Ejemplo: el recordatorio con p ajustado más bajo, que es el que el lector buscará primero.
    ejemplo <- ef[[which.min(vapply(ef, function(e) e$p_holm %||% 1, 0))]]
    y <- .mmed_pdf_explicacion(ejemplo, m, y, W, tk, ty) - 0.010
    y <- .mmed_pdf_titulo_s("Efecto de la hora en cada recordatorio, a las 24 horas", m, y, tk, ty)
    y <- .mmed_pdf_forest(.mmed_pdf_filas_efectos(ef), m, y, W, tk, ty)
    y <- y - 0.018
  }
  # Franjas combinadas: cortas, van en la portada si caben.
  franjas <- an$franjas %||% list()
  if (length(franjas)) {
    seccion("Franjas horarias, combinando recordatorios", 0.12 + 0.030 * length(franjas))
    filas <- .mmed_pdf_filas_franjas(franjas)
    y <- .mmed_pdf_forest(filas, m, y, W, tk, ty, cabeza = "Franjas", unidad = "Franja") - 0.018
  }

  # 2. Públicos y rendimiento.
  fp <- an$franjas_publico %||% list()
  if (length(fp)) {
    seccion("Franjas horarias por público", 0.10 + 0.030 * min(length(fp), 6L))
    filas <- .mmed_pdf_filas_franjas(fp, por_publico = TRUE)
    # Si no cabe entera, se parte en páginas: cada tramo lleva su cabecera y su eje.
    while (length(filas)) {
      caben <- max(1L, floor((y - piso - 0.08) / 0.030))
      tramo <- filas[seq_len(min(caben, length(filas)))]
      y <- .mmed_pdf_forest(tramo, m, y, W, tk, ty, cabeza = "Público", unidad = "Franja") - 0.018
      filas <- filas[-seq_len(length(tramo))]
      if (length(filas)) y <- nueva()
    }
  }
  ren <- an$rendimiento %||% list()
  if (length(ren)) {
    seccion("Rendimiento por envío", 0.20 + 0.020 * length(ren))
    y <- .mmed_pdf_rendimiento(ren, m, y - 0.006, W, tk, ty)
    y <- y - 0.024
  }
  pd <- an$por_dia %||% list()
  if (length(pd) >= 2L) {
    seccion("Completas por día", 0.20)
    y <- .mmed_pdf_por_dia(pd, m, y, W, tk, ty) - 0.024
  }


  # 3. Prueba de canal.
  if (isTRUE(canal$hay)) {
    cabe(0.42)
    y <- .mmed_pdf_cabeza("Prueba de canal: correo personal",
                          sprintf("Desde el primer envío al correo personal: %s.",
                                  sub("\\.$", "", canal$desde_txt)), m, y, W, tk, ty)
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
    .mph_pdf_txt("Diferencia en la tasa", xc, y, ty$caption, tk$soft)
    .mph_pdf_txt(sprintf("%s puntos con correo personal", .mmed_signo(f$dif_pp)), xc, y - 0.017, ty$body, tk$ink, "bold")
    .mph_pdf_txt(.mmed_ic_txt(f$dif_li, f$dif_ls), xc, y - 0.033, ty$caption, tk$ink)
    .mph_pdf_txt(.mmed_pdf_p(canal$p), xc, y - 0.046, ty$caption, tk$ink)
    y <- y - 0.082
    # Por público.
    cw <- c(0.30, 0.26, 0.26, 0.18) * W; xs <- m + c(0, cumsum(cw))
    .mmed_pdf_banda(m, y, W, 0.020, tk)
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
      y <- .mmed_pdf_titulo_s("Completas por dirección del último clic", m, y, tk, ty)
      y <- y - 0.014
      partes <- function(v) list(list(n = v$institucional, rotulo = "Correo institucional", color = .MPH_PDF_COL$A),
                                 list(n = v$personal, rotulo = "Correo personal", color = .MPH_PDF_COL$B),
                                 list(n = v$sin_clic, rotulo = "Sin clic registrado", color = tk$soft))
      vc <- canal$via_control
      y <- .mmed_pdf_barra_partes(sprintf("Grupo con correo personal (%s completas)", .mmed_n_txt(vp$total)), partes(vp), m, y, W, tk, ty,
                                  leyenda = !(vc$total > 0)) - 0.016
      if (vc$total > 0) y <- .mmed_pdf_barra_partes(sprintf("Control (%s completas)", .mmed_n_txt(vc$total)), partes(vc), m, y, W, tk, ty) - 0.006
      y <- y - 0.020
    }
  }

  # 4. Flujo de respuesta.
  if (length(series)) {
    cabe(0.27 + 0.024 * length(series) + 0.20)
    y <- .mmed_pdf_cabeza("Flujo de respuesta", "", m, y, W, tk, ty)
    cols <- rep(.MMED_PDF_SERIES, length.out = length(series))
    cw <- c(0.26, 0.11, 0.15, 0.15, 0.11, 0.11, 0.11) * W; xs <- m + c(0, cumsum(cw))
    .mmed_pdf_banda(m, y, W, 0.022, tk)
    cabs <- c("Serie", "Destinatarios", "En 24 horas", "En 2 horas", "Con clic", "Mediana", "Completas")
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
    y <- y - 0.032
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
    y <- .mmed_pdf_titulo_s("Completas por hora del día", m, y, tk, ty)
    .mph_pdf_txt(sprintf("%s completas hasta el corte", .mmed_n_txt(hdd$total)), m, y, ty$caption, tk$soft)
    .mmed_pdf_hora_del_dia(hdd, m, y - 0.014, W, 0.150, tk, ty)
    y <- y - 0.190
  }

  # Conclusiones, al cierre.
  if (length(concl)) {
    alto <- 0.05 + sum(vapply(concl, function(t) .mph_pdf_alto_parrafo(t, W - 0.016, ty$body + 0.5) + 0.008, 0))
    cabe(alto)
    y <- .mmed_pdf_titulo("Conclusiones", m, y, W, tk, ty)
    for (t in concl) {
      grid::grid.circle(x = .mph_u(m + 0.004), y = .mph_u(y - 0.005), r = grid::unit(1.8, "pt"), gp = grid::gpar(fill = tk$navy, col = NA))
      y <- .mph_pdf_parrafo(t, m + 0.016, y, W - 0.016, ty$body + 0.5, tk$ink) - 0.008
    }
    y <- y - 0.024
  }

  # 6. Método.
  notas <- list(
    c("Tasa", "Es el porcentaje de destinatarios que completó la encuesta en las 24 horas siguientes al envío de su correo."),
    c("Destinatarios", "Son las personas que figuran en el reporte de envío de Mailchimp. No se cuentan quienes ya habían completado antes de ese envío."),
    c("Diferencia", "Se mide en puntos porcentuales. El intervalo de confianza del 95 % muestra el rango en el que probablemente está la diferencia real."),
    c("p ajustado", "Cuando se hacen muchas comparaciones, alguna puede salir significativa por casualidad. El ajuste de Holm corrige eso, así que una diferencia con p ajustado menor que 0.05 es más confiable."),
    c("Franjas", "Mañana es antes de las 12, mediodía de 12 a 3 p. m., tarde de 3 a 7 p. m. y noche desde las 7. Al sumar recordatorios, cada uno se compara dentro de sí mismo y por público."),
    c("Atribuidas", "Son las completas cuyo último clic en el enlace de la encuesta fue en un correo de ese envío."))
  # Sin pruebas, solo lo que el informe muestra: tasa, destinatarios y atribuidas.
  if (!con_pruebas) notas <- notas[c(1, 2, 6)]
  colw <- (W - 0.05) / 2
  alto_nota <- function(n) .mph_pdf_alto_parrafo(n[[2]], colw - 0.01, ty$caption) + 0.026
  izq <- notas[seq(1, length(notas), by = 2)]; der <- notas[seq(2, length(notas), by = 2)]
  caja_h <- max(sum(vapply(izq, alto_nota, 0)), sum(vapply(der, alto_nota, 0))) + 0.05
  cabe(caja_h)
  y <- .mmed_pdf_titulo("Método", m, y, W, tk, ty)
  for (lado in 1:2) {
    yy <- y - 0.004
    for (n in list(izq, der)[[lado]]) {
      xx <- m + (lado - 1) * (colw + 0.05)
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
    any(vapply(res$series, function(s) s$n > 0, NA)) || length(res$analisis$rendimiento %||% list()) > 0
  if (!hay) {
    stop_api(409, "E_MAIL_MEDICION_SIN_DATOS",
             "Todavía no hay qué informar: lee los envíos y sus completas.")
  }
  s <- session_get(sid)
  path <- file.path(s$dir, "downloads", paste0(uuid::UUIDgenerate(), "_pruebas_de_envio.pdf"))
  dir.create(dirname(path), recursive = TRUE, showWarnings = FALSE)
  .mmed_pdf_render(res, path, list(estudio = .mph_pdf_estudio(s), corte = .mmed_tiempos(res$corte)))
  meta <- entregable_registrar(sid, path, "collection_mail_medicion_pdf", original_name = "pruebas_de_envio.pdf")
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name %||% basename(path),
                            size = meta$size), meta)
}
