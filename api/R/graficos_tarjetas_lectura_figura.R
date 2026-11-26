# =============================================================================
# graficos_tarjetas_lectura_figura.R: la figura que explica los recuadros de diferencias, igual en el PPT y en el Word
# =============================================================================
#
# Coordinación de CCSS Perfil 2026-II (26-11-2026): la figura no describe la forma del recuadro ("flecha llena", "borde
# punteado") y su ejemplo no es un resultado del estudio. Es un caso ficticio, corto y fácil de leer
# (`.tarjetas_lectura_ejemplo`), y lo dice su base. Los recuadros son la pieza principal:
#
#   - arriba, pequeño, el gráfico general del ejemplo (tres barras), con su título;
#   - debajo, grandes y lado a lado, los dos recuadros, cada uno rotulado con su nivel de confianza ("Diferencia con 99%
#     de confianza", "Diferencia con 95% de confianza");
#   - bajo los recuadros, lo que indican las flechas (mayor o menor que el resto);
#   - al pie, la base.
#
# Todo va sobre el mismo eje central: título, gráfico, recuadros, leyenda y base. Se dibuja una sola vez con las
# primitivas de la tarjeta (`rect`, `txt`, `tri`) contra el backend nativo del PPT o el de `grid` del Word, así que la
# lámina y el Word muestran la misma figura.

.LECTURA_FIG <- list(cw = 3.6, entre = 0.3, gw = 4.4, bajo_grafico = 0.26, cab = 0.3, leyenda_aire = 0.14, leyenda = 0.2,
                     leyenda_sep = 0.3, base_aire = 0.14, pt_titulo = 11, pt_cabecera = 10.5, pt_leyenda = 9, pt_base = 8.5)

#' Rótulo de cada recuadro de la figura: su nivel de confianza
#' @keywords internal
.tarjetas_lectura_cabeceras <- function(lectura) {
  conf <- .tarjetas_confianza(lectura$regla %||% list())
  list(firme = "Diferencia con 99% de confianza", fragil = paste("Diferencia con", conf, "de confianza"))
}

#' El ejemplo ficticio de la lectura: un gráfico de tres barras y dos recuadros, sin nada del estudio
#'
#' Cifras redondas y coherentes entre sí: con dos grupos del mismo tamaño, el total es el promedio de los dos (62 y 38
#' dan 50; 28 y 12 dan 20), y las diferencias pasan cualquier umbral habitual (24 y 16 puntos).
#' @param regla Regla del estudio: si oculta las diferencias de 95%, el ejemplo no las muestra.
#' @return `list(grafico, tarjeta, tarjeta_95, rotulo_cruce, rotulo_cruce_95, tipo)`.
#' @keywords internal
.tarjetas_lectura_ejemplo <- function(regla = list()) {
  tarjeta <- function(cruce, fila, total, etiquetas, p, fragil) {
    list(cruce = cruce, fila = fila, total = total, cifra_total = .tarjetas_pct(total), fragil = fragil, brecha = abs(diff(p)),
         grupos = data.frame(codigo = c("1", "2"), etiqueta = etiquetas, p = p, dir = c("up", "down"), fragil = fragil, stringsAsFactors = FALSE))
  }
  list(grafico = .fig_ejemplo_ficticio(), tipo = "multiple",
       tarjeta = tarjeta("sexo", "Todas las semanas", 50, c("Mujeres", "Hombres"), c(62, 38), FALSE), rotulo_cruce = "Sexo",
       tarjeta_95 = if (!identical(regla$fragiles, "ocultar")) tarjeta("edad", "Casi nunca", 20, c("De 18 a 29 años", "De 30 años a más"), c(28, 12), TRUE),
       rotulo_cruce_95 = "Edad")
}

#' Medidas de la figura en pulgadas de diseño (a escala 1)
#'
#' @return `list(w, h, cx, titulo, grafico, tarjetas, leyenda, base)`: `cx` es el eje central; `tarjetas` trae, por
#'   recuadro, su caja y su rótulo; `leyenda`, los ítems con su posición; `titulo`, `grafico` y `base` son `NULL` si la
#'   lectura no trae gráfico.
#' @keywords internal
.tarjetas_lectura_figura_medidas <- function(lectura) {
  F <- .LECTURA_FIG; alto_linea <- function(pt) pt * 1.2 / 72
  ts <- Filter(Negate(is.null), list(lectura$tarjeta, lectura$tarjeta_95))
  # Cada tarjeta con el rótulo de su cruce: la de 95% puede comparar otro cruce que la de 99%.
  rotulos <- c(lectura$rotulo_cruce, if (!is.null(lectura$tarjeta_95)) lectura$rotulo_cruce_95 %||% lectura$rotulo_cruce)
  cab <- .tarjetas_lectura_cabeceras(lectura); tx <- .tarjetas_textos_lectura(lectura)
  hs <- vapply(ts, .lam_tarjeta_alto, numeric(1), w = F$cw, cortos = character(0), tipo = lectura$tipo)
  w <- 2 * F$cw + F$entre; cx <- w / 2                       # con un solo recuadro la figura conserva su ancho y lo centra
  w_tarjetas <- length(ts) * F$cw + (length(ts) - 1L) * F$entre
  g <- lectura$grafico; y <- 0; titulo <- NULL; grafico <- NULL; base <- NULL
  if (!is.null(g)) {
    if (!is.null(g$titulo)) {
      texto <- .lam_partir_tinta(g$titulo, w + 0.22, F$pt_titulo, TRUE)
      titulo <- list(texto = texto, t = 0, h = length(strsplit(texto, "\n", fixed = TRUE)[[1]]) * alto_linea(F$pt_titulo))
      y <- titulo$h + .FIG_EJEMPLO$aire_titulo
    }
    gw <- min(F$gw, w)
    grafico <- list(l = cx - gw / 2, t = y, w = gw, h = .fig_ejemplo_medidas(g, gw, titulo = FALSE, base = FALSE)$h)
    y <- y + grafico$h + F$bajo_grafico
  }
  x_t <- cx - w_tarjetas / 2
  cajas <- lapply(seq_along(ts), function(k) list(l = x_t + (k - 1L) * (F$cw + F$entre), t = y + F$cab, w = F$cw, h = hs[k]))
  y <- y + F$cab + max(hs) + F$leyenda_aire
  # La fila de las flechas: solo las que la figura muestra, centrada como bloque.
  dirs <- intersect(c("up", "down"), unlist(lapply(ts, function(t) as.character(t$grupos$dir))))
  items <- lapply(dirs, function(d) { texto <- if (identical(d, "up")) tx$mayor else tx$menor
    list(dir = d, texto = texto, w_texto = .lam_ancho_tinta(texto, F$pt_leyenda), w = 0.17 + .lam_ancho_tinta(texto, F$pt_leyenda)) })
  ancho_ley <- sum(vapply(items, `[[`, 0, "w")) + F$leyenda_sep * max(0L, length(items) - 1L)
  x <- cx - ancho_ley / 2
  for (k in seq_along(items)) { items[[k]]$l <- x; x <- x + items[[k]]$w + F$leyenda_sep }
  leyenda <- list(t = y, items = items, l = cx - ancho_ley / 2, w = ancho_ley)
  y <- y + if (length(items)) F$leyenda else -F$leyenda_aire
  if (!is.null(g) && !is.null(g$base)) {
    texto <- .lam_partir_tinta(g$base, w + 0.22, F$pt_base, TRUE)
    base <- list(texto = texto, t = y + F$base_aire, h = length(strsplit(texto, "\n", fixed = TRUE)[[1]]) * alto_linea(F$pt_base))
    y <- base$t + base$h
  }
  list(w = w, h = y, cx = cx, titulo = titulo, grafico = grafico, leyenda = leyenda, base = base,
       tarjetas = lapply(seq_along(ts), function(k) list(t = ts[[k]], caja = cajas[[k]], rotulo_cruce = rotulos[k],
                                                         cabecera = if (isTRUE(ts[[k]]$fragil)) cab$fragil else cab$firme)))
}

#' Dibuja la figura con un fabricante de backends
#'
#' @param mk `function(z, ox, oy)` que devuelve un backend con `rect`, `txt` y `tri` (con `alto` opcional), en el que las
#'   coordenadas de diseño se multiplican por `z` y se desplazan a (`ox`, `oy`).
#' @param Z Escala de la figura; (`X0`, `Y0`) su esquina superior izquierda en las unidades del backend.
#' @return Invisible: las medidas a escala 1.
#' @keywords internal
.tarjetas_lectura_figura <- function(mk, lectura, Z = 1, X0 = 0, Y0 = 0) {
  M <- .tarjetas_lectura_figura_medidas(lectura); F <- .LECTURA_FIG
  b <- mk(Z, X0, Y0)
  azul <- .std_color("azul"); suave <- .std_color("texto_suave")
  if (!is.null(M$titulo)) b$txt(M$titulo$texto, 0, M$titulo$t, M$w, M$titulo$h, F$pt_titulo, azul, bold = TRUE, align = "center",
                                nombre = "ejemplo:titulo", una_linea = TRUE)
  if (!is.null(M$grafico)) .fig_ejemplo_dibujar(b, lectura$grafico, M$grafico, titulo = FALSE, base = FALSE)
  for (k in seq_along(M$tarjetas)) {
    it <- M$tarjetas[[k]]; cj <- it$caja; t <- it$t
    # El rótulo dice el nivel de confianza, centrado sobre su recuadro; la forma del recuadro no se describe.
    b$txt(it$cabecera, cj$l, cj$t - F$cab, cj$w, 0.22, F$pt_cabecera, azul, bold = TRUE, align = "center", nombre = "lectura:cabecera", una_linea = TRUE)
    .lam_tarjeta_dibujar(mk(Z, X0 + cj$l * Z, Y0 + cj$t * Z), t, list(l = 0, t = 0, w = cj$w, h = cj$h), it$rotulo_cruce,
                         cortos = character(0), tipo = lectura$tipo)
  }
  # Bajo los recuadros, lo que indica cada flecha. La flecha va centrada en el alto de la letra de su texto; el cuadro de
  # texto del PPT compone la letra un poco más abajo que `grid`, y su backend lo dice en `baja_letra`.
  alto_texto <- F$pt_leyenda * 1.2 / 72; y_texto <- M$leyenda$t + (F$leyenda - alto_texto) / 2
  for (it in M$leyenda$items) {
    b$tri(it$l, y_texto + alto_texto * 0.46 + (b$baja_letra %||% 0), it$dir, FALSE, alto = 0.085)
    b$txt(it$texto, it$l + 0.17, y_texto, it$w_texto, alto_texto, F$pt_leyenda, suave, nombre = "lectura:leyenda", una_linea = TRUE)
  }
  if (!is.null(M$base)) b$txt(M$base$texto, 0, M$base$t, M$w, M$base$h, F$pt_base, azul, bold = TRUE, align = "center",
                              nombre = "ejemplo:base", una_linea = TRUE)
  invisible(M)
}

#' Backend nativo del PPT para la figura: el de la tarjeta con zoom y el alto de la flecha
#' @keywords internal
.tarjetas_lectura_mk_ppt <- function(lz) {
  function(z, ox, oy) {
    b <- .lam_tarjeta_backend_zoom(lz, z, ox, oy)
    b$tri <- function(x, yc, dir, fragil, alto = 0.075) .lam_tarjeta_triangulo(lz, ox + x * z, oy + yc * z, dir, fragil, alto = alto * z)
    b$baja_letra <- 0.02   # in de diseño: lo que el cuadro de texto baja la letra respecto de su caja
    b
  }
}

#' Backend `grid` del Word para la figura: el de la tarjeta y el alto de la flecha
#' @keywords internal
.tarjetas_lectura_mk_grid <- function(alto_pag) {
  function(z, ox, oy) {
    b <- .word_tarjeta_backend_grid(alto_pag, z = z, ox = ox, oy = oy)
    X <- function(x) grid::unit(ox + x * z, "in"); Y <- function(y) grid::unit(alto_pag - (oy + y * z), "in")
    b$tri <- function(x, yc, dir, fragil, alto = 0.075) {
      a <- alto; w <- a * 1.15
      col <- if (isTRUE(fragil)) .std_color("tarjeta_borde_95") else .std_color("azul")
      ys <- if (identical(dir, "down")) c(yc - a / 2, yc - a / 2, yc + a / 2) else c(yc + a / 2, yc + a / 2, yc - a / 2)
      grid::grid.polygon(X(c(x, x + w, x + w / 2)), Y(ys), gp = grid::gpar(fill = if (isTRUE(fragil)) NA else col, col = col,
                                                                          lwd = z * 96 / 72, linejoin = "round"))
    }
    b
  }
}

#' Imagen de la figura para el Word, centrada en el ancho del texto
#' @param dpi Resolución; por defecto, la de las figuras del Word.
#' @return Ruta del PNG con atributos `ancho` y `alto` (in de página).
#' @keywords internal
.word_tarjetas_lectura_png <- function(lectura, archivo = tempfile(fileext = ".png"), ancho = .std_word("pagina", "ancho_util"),
                                       dpi = .std_word("figura", "dpi")) {
  M <- .tarjetas_lectura_figura_medidas(lectura)
  Z <- min(0.9, (ancho - 0.1) / M$w)
  alto <- M$h * Z + 0.1
  .word_tarjetas_dispositivo(archivo, ancho, alto, dpi)
  on.exit(grDevices::dev.off(), add = TRUE)
  grid::grid.newpage()
  .tarjetas_lectura_figura(.tarjetas_lectura_mk_grid(alto), lectura, Z = Z, X0 = (ancho - M$w * Z) / 2, Y0 = 0.05)
  structure(archivo, ancho = ancho, alto = alto)
}
