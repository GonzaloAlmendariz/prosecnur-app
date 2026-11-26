# =============================================================================
# graficos_figura_ejemplo.R: el gráfico de barras de ejemplo de "Cómo leer este informe"
# =============================================================================
#
# Las figuras que explican cómo leer el informe muestran un gráfico como los del informe: con su título, sus barras
# sobre la pista hasta el 100%, la cifra al final de cada barra y la base debajo (coordinación de CCSS, 2026-11-26: "el
# ejemplo debe tener título y base como cualquier gráfico"). Se dibuja una vez con las primitivas de la tarjeta de
# diferencias (`rect` y `txt`) contra el backend nativo del PPT o el de `grid` del Word, así que sale igual en los dos.
#
# Lo usa la figura de lectura de las diferencias (graficos_tarjetas_lectura_figura.R), que lo pone junto a sus recuadros.

.FIG_EJEMPLO <- list(pt_titulo = 11, pt_rotulo = 10, pt_cifra = 10, pt_base = 8.5, fila = 0.3, barra = 0.19,
                     aire_titulo = 0.1, aire_base = 0.12, rotulos_max = 0.5, cifra = 0.5, sep = 0.1, max_filas = 10L)

#' Gráfico de ejemplo: lista validada con el título, las filas y la base
#'
#' @param titulo Título del gráfico (la pregunta).
#' @param rotulos,valores Categorías y su porcentaje (0 a 100), en el orden del gráfico.
#' @param base Texto de la base ("Base: 400 estudiantes ..."), o `NULL` si el gráfico no la declara.
#' @param conservar Rótulos que no pueden quedar fuera cuando hay más filas que `max_filas`.
#' @param orden "declarado" (el que traen) o "descendente": de mayor a menor, con las categorías residuales ("Otros",
#'   "Ninguna", "No sabe") al final en su orden, como las barras de una pregunta en el informe.
#' @return Lista `titulo`, `rotulos`, `valores`, `cifras`, `base`; `NULL` sin filas que dibujar.
#' @keywords internal
.fig_ejemplo_grafico <- function(titulo, rotulos, valores, base = NULL, conservar = character(0), max_filas = .FIG_EJEMPLO$max_filas,
                                 orden = c("declarado", "descendente")) {
  orden <- match.arg(orden)
  rotulos <- as.character(rotulos); valores <- suppressWarnings(as.numeric(valores))
  ok <- !is.na(rotulos) & nzchar(trimws(rotulos)) & is.finite(valores)
  rotulos <- rotulos[ok]; valores <- valores[ok]
  if (!length(rotulos)) return(NULL)
  if (identical(orden, "descendente")) {
    residual <- grepl(.CATEGORIAS_RESIDUALES, rotulos, ignore.case = TRUE)
    o <- order(residual, ifelse(residual, 0, -valores), seq_along(rotulos))
    rotulos <- rotulos[o]; valores <- valores[o]
  }
  if (length(rotulos) > max_filas) {
    # Con más categorías de las que caben, quedan las de mayor porcentaje y las que la figura comenta, en su orden.
    prioridad <- order(!(rotulos %in% conservar), -valores)
    quedan <- sort(prioridad[seq_len(max_filas)])
    rotulos <- rotulos[quedan]; valores <- valores[quedan]
  }
  texto <- function(x) { x <- trimws(as.character(x %||% "")[1]); if (is.na(x) || !nzchar(x)) NULL else x }
  list(titulo = texto(titulo), rotulos = rotulos, valores = valores, cifras = .tarjetas_pct(valores), base = texto(base))
}

#' Medidas del gráfico de ejemplo en un ancho (pulgadas de diseño)
#' @return Lista con el ancho de la columna de rótulos, los textos ya partidos en líneas, el alto de cada fila y el total.
#' @keywords internal
.fig_ejemplo_medidas <- function(g, w) {
  F <- .FIG_EJEMPLO
  alto_linea <- function(pt) pt * 1.2 / 72
  lineas <- function(s) length(strsplit(s, "\n", fixed = TRUE)[[1]])
  wlab <- min(F$rotulos_max * w, max(.lam_ancho_tinta(g$rotulos, F$pt_rotulo)) + 0.04)
  rot <- vapply(g$rotulos, function(s) .lam_partir_tinta(s, wlab + 0.22, F$pt_rotulo), "", USE.NAMES = FALSE)
  filas <- pmax(F$fila, vapply(rot, lineas, 0L) * alto_linea(F$pt_rotulo) + 0.06)
  titulo <- if (!is.null(g$titulo)) .lam_partir_tinta(g$titulo, w + 0.22, F$pt_titulo, TRUE)
  base <- if (!is.null(g$base)) .lam_partir_tinta(g$base, w + 0.22, F$pt_base, TRUE)
  h_titulo <- if (is.null(titulo)) 0 else lineas(titulo) * alto_linea(F$pt_titulo) + F$aire_titulo
  h_base <- if (is.null(base)) 0 else F$aire_base + lineas(base) * alto_linea(F$pt_base)
  list(wlab = wlab, rotulos = rot, filas = filas, titulo = titulo, base = base, h_titulo = h_titulo, h_base = h_base,
       x_barra = wlab + F$sep, w_barra = w - wlab - F$sep - F$cifra, h = h_titulo + sum(filas) + h_base)
}

#' Dibuja el gráfico de ejemplo con un backend (`rect` y `txt`, coordenadas de diseño)
#'
#' @param b Backend de la tarjeta (`.lam_tarjeta_backend_zoom` en el PPT, `.word_tarjeta_backend_grid` en el Word).
#' @param g Gráfico de `.fig_ejemplo_grafico()`.
#' @param box Esquina superior izquierda y ancho: `list(l, t, w)`.
#' @return Invisible: las medidas, con el alto dibujado en `h`.
#' @keywords internal
.fig_ejemplo_dibujar <- function(b, g, box) {
  F <- .FIG_EJEMPLO; m <- .fig_ejemplo_medidas(g, box$w)
  azul <- .std_color("azul"); alto_linea <- function(pt) pt * 1.2 / 72
  lineas <- function(s) length(strsplit(s, "\n", fixed = TRUE)[[1]])
  y <- box$t
  if (!is.null(m$titulo)) {
    b$txt(m$titulo, box$l, y, box$w, m$h_titulo - F$aire_titulo, F$pt_titulo, azul, bold = TRUE, nombre = "ejemplo:titulo", una_linea = TRUE)
    y <- y + m$h_titulo
  }
  x0 <- box$l + m$x_barra
  for (k in seq_along(g$rotulos)) {
    alto <- m$filas[k]; h_rot <- lineas(m$rotulos[k]) * alto_linea(F$pt_rotulo)
    b$txt(m$rotulos[k], box$l, y + (alto - h_rot) / 2, m$wlab, h_rot, F$pt_rotulo, azul, align = "right", nombre = "ejemplo:rotulo", una_linea = TRUE)
    yb <- y + (alto - F$barra) / 2
    b$rect(x0, yb, m$w_barra, F$barra, fill = .lam_barras_pista_color(), nombre = "ejemplo:pista")
    wb <- m$w_barra * min(100, max(0, g$valores[k])) / 100
    if (wb > 0.004) b$rect(x0, yb, wb, F$barra, fill = azul, nombre = "ejemplo:barra")
    b$txt(g$cifras[k], x0 + wb + 0.06, y + (alto - alto_linea(F$pt_cifra)) / 2, F$cifra, alto_linea(F$pt_cifra), F$pt_cifra, azul, bold = TRUE,
          nombre = "ejemplo:cifra", una_linea = TRUE)
    y <- y + alto
  }
  if (!is.null(m$base)) {
    b$txt(m$base, box$l, y + F$aire_base, box$w, m$h_base - F$aire_base, F$pt_base, azul, bold = TRUE, nombre = "ejemplo:base", una_linea = TRUE)
  }
  invisible(m)
}

#' Imagen del gráfico de ejemplo para el Word: título, barras y base, con la letra y los colores de sus figuras
#'
#' @param ancho Ancho de la imagen (in de página); `ancho_grafico`, el del gráfico, centrado en ella.
#' @return Ruta del PNG con atributos `ancho` y `alto` (in de página).
#' @keywords internal
.word_fig_ejemplo_png <- function(g, archivo = tempfile(fileext = ".png"), ancho = .std_word("pagina", "ancho_util"),
                                  ancho_grafico = min(ancho - 0.1, 4.8), z = 0.95) {
  w <- ancho_grafico / z
  alto <- .fig_ejemplo_medidas(g, w)$h * z + 0.1
  .word_tarjetas_dispositivo(archivo, ancho, alto, .std_word("figura", "dpi"))
  on.exit(grDevices::dev.off(), add = TRUE)
  grid::grid.newpage()
  .fig_ejemplo_dibujar(.word_tarjeta_backend_grid(alto, z = z, ox = (ancho - ancho_grafico) / 2, oy = 0.05), g, list(l = 0, t = 0, w = w))
  structure(archivo, ancho = ancho, alto = alto)
}
