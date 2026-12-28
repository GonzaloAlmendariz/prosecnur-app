# =============================================================================
# lamina_radar_tabla_franja.R — la tabla al costado del radar: una franja de color por público y la leyenda debajo
# =============================================================================
#
# Gonzalo, 2026-12-22: "me gusta mucho esta iniciativa de la tabla que tiene los colores arriba, al costado del radar y la
# leyenda abajo". El público se reconoce por su color en la franja que encabeza su columna, el mismo de su línea en el
# radar; el nombre va una sola vez, en la leyenda centrada bajo la tabla, sin salir de su ancho y en las filas que haga
# falta. La cifra mayor de cada criterio va en negrita. Reemplaza en esta lámina a la leyenda del antetítulo (G4) y a la
# tabla con los nombres en el encabezado. Dónde va y con qué letra lo decide `.lam_radar_tabla_lugar`.

#' ¿La única serie del radar es el total, sin público que nombrar?
#' @keywords internal
.lam_radar_sintetica <- function(espec) length(espec$grupos) == 1L && trimws(tolower(espec$grupos[1])) %in% c("total", "")

#' ¿La leyenda del radar va bajo su tabla? Entonces no va en el antetítulo ni bajo el radar
#' @keywords internal
.lam_radar_leyenda_en_tabla <- function(espec) isTRUE(espec$con_tabla) && !.lam_radar_sintetica(espec)

#' Columnas (públicos) con la cifra mayor de cada criterio; ninguna si todas empatan o hay una sola
#'
#' Compara las cifras como se leen en la tabla: tres "87%" son un empate aunque difieran en los decimales que no se ven.
#' @keywords internal
.lam_radar_mayores <- function(espec) {
  v <- as.matrix(espec$cifras); v[] <- gsub("[^0-9.]", "", v)
  v <- matrix(suppressWarnings(as.numeric(v)), nrow(v), ncol(v))   # el guion del público sin dato queda en NA
  lapply(seq_len(nrow(v)), function(i) {
    j <- which(is.finite(v[i, ])); m <- j[v[i, j] >= max(v[i, j], -Inf) - 1e-9]
    if (length(j) < 2L || length(m) == length(j)) integer(0) else m
  })
}

#' Dibuja la tabla, sus franjas y su leyenda entre `y0` y `yf`, centradas en ese alto
#' @param lugar Salida de `.lam_radar_tabla_lugar`.
#' @param filas `NULL`, o `list(y, alto)`: las filas van a la altura de las del gráfico vecino (lamina_tabla_publicos.R).
#' @param nombre Nombre del gráfico en las piezas de la lámina.
#' @return El documento.
#' @keywords internal
.lam_radar_tabla_dibujar <- function(doc, espec, lugar, y0, yf, filas = NULL, nombre = "radar") {
  M <- .std_comp("tabla_radar"); azul <- .std_color("azul"); ejes <- .lam_radar_ejes_tabla(espec); K <- length(ejes); k <- length(espec$grupos)
  ws <- lugar$ws; ancho <- sum(ws); x <- lugar$x; nl <- lugar$filas_leyenda
  fijo <- M$franja + M$bajo_franja + (if (nl) M$sobre_leyenda + 0.3 * nl else 0)
  fila <- max(lugar$fila_min, min(lugar$fila, (yf - y0 - fijo) / K))
  y <- y0 + max(0, yf - y0 - fijo - K * fila) / 2; yt <- y + M$franja + M$bajo_franja
  if (is.list(filas)) { fila <- filas$alto; yt <- filas$y; y <- yt - M$franja - M$bajo_franja }
  lz <- .lam_lienzo()
  # El rótulo de la primera columna solo si lo declaró el analista; "Indicador" es el de fábrica y no dice nada. El cuadro de
  # texto trae 0.1 in de margen: se descuenta para que arranque donde arrancan los criterios.
  enc <- trimws(as.character(espec$encabezado %||% "")[1])
  if (!is.na(enc) && nzchar(enc) && !identical(enc, "Indicador"))
    .lam_txt(lz, enc, x + M$relleno - 0.1, yt - 0.3, ws[1] - M$relleno + 0.1, 0.26, .std_pt("actor"), azul, bold = TRUE, nombre = paste0(nombre, ":tabla_encabezado"))
  xs <- x + cumsum(ws)[seq_len(k)]
  if (nl) {
    disc <- attr(espec$colores, "hueco", exact = TRUE) %||% rep(FALSE, k)   # el de línea discontinua en el radar lleva la franja en tres trazos
    for (j in seq_len(k)) {
      w <- ws[j + 1L] - 0.12; n <- if (isTRUE(disc[j])) 3L else 1L; wt <- (w - 0.05 * (n - 1L)) / n
      for (t in seq_len(n)) .lam_caja(lz, xs[j] + 0.06 + (t - 1) * (wt + 0.05), y, wt, M$franja, unname(espec$colores[[j]]), nombre = paste0(nombre, ":franja"), borde = NA)
    }
    .lam_leyenda_panel(lz, yt + K * fila + M$sobre_leyenda, espec$grupos, unname(espec$colores), x + ancho / 2, x, x + ancho)
  }
  doc <- .lam_agrupar(doc, lz, nombre = paste0("prosecnur:grafico:", nombre, ":leyenda"))
  d <- data.frame(ejes, as.matrix(espec$cifras), check.names = FALSE, stringsAsFactors = FALSE); names(d) <- paste0("c", seq_along(d))
  ft <- flextable::delete_part(flextable::flextable(d), part = "header")
  ft <- flextable::font(ft, fontname = .std_pt("fuente"), part = "all"); ft <- flextable::fontsize(ft, size = lugar$pt, part = "body")
  ft <- flextable::color(ft, color = azul, part = "body"); ft <- flextable::border_remove(ft)
  ft <- flextable::align(ft, j = seq_len(k) + 1L, align = "center", part = "body"); ft <- flextable::valign(ft, valign = "center", part = "body")
  ft <- flextable::bg(ft, bg = "transparent", part = "body"); ft <- flextable::bg(ft, i = seq(1, K, 2), bg = M$cebra, part = "body")
  mayores <- .lam_radar_mayores(espec)
  for (i in seq_len(K)) if (length(mayores[[i]])) ft <- flextable::bold(ft, i = i, j = mayores[[i]] + 1L, part = "body")
  ft <- flextable::padding(ft, padding = 0, part = "body"); ft <- flextable::padding(ft, j = 1L, padding.left = 72 * M$relleno, part = "body")
  ft <- flextable::width(ft, width = ws); ft <- flextable::height(ft, height = fila, part = "body"); ft <- flextable::hrule(ft, rule = "exact", part = "body")
  officer::ph_with(doc, ft, location = officer::ph_location(left = x, top = yt, width = ancho, height = K * fila))
}
