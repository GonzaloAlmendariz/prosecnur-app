# collection_mail_logo_emblema.R — el emblema de PULSO y de la PUCP en blanco.
#
# La estrella del emblema va siempre clara (Gonzalo, 2026-12-22). Sobre fondo
# claro la da el emblema relleno, donde la estrella es un hueco; la silueta
# blanca de ese archivo sobre una franja oscura la deja oscura. Si el logo
# empieza con ese emblema, su silueta blanca lleva el emblema de contorno
# (`estandar/logos/emblema_blanco.png`), con la estrella y el barco en blanco.
# Cualquier otro logo queda como estaba. El tablero hace lo mismo en
# `lector/publicado/logos/emblemaEnNegativo.ts`.

# Tinta (0 a 9) del emblema relleno en una rejilla de 24 x 24, por filas.
.LOGO_EMBLEMA_RELLENO <- paste0(
  "000000014688886410000000",
  "000001599999999996100000",
  "000038999999999999930000",
  "000399999999999999994000",
  "003999899999999999999300",
  "018999699999995599999910",
  "059997247999999689999960",
  "199997248999620001489991",
  "499999589998001000089994",
  "699999599950000320299997",
  "899999899900000410499998",
  "999999999700000600599999",
  "999999999812100610599999",
  "899999999985762530499999",
  "699999999852026796399997",
  "486567999814000389887994",
  "012144236933000003424970",
  "069835972120000000006400",
  "019996399635420000013610",
  "003999639995489888899300",
  "000499972899843799994000",
  "000039997269998532200000",
  "000001699833799996100000",
  "000000014787213310000000"
)

#' El emblema relleno al inicio de un logo: `list(filas, columnas)` o NULL
#' @param a Matriz de tinta del logo (0 a 1), como el alfa de la silueta blanca.
#' @keywords internal
.logo_emblema_buscar <- function(a, minimo = 0.9) {
  lado <- 24L
  # La primera corrida de TRUE desde el primero.
  corrida <- function(v) {
    i <- which(v)
    if (!length(i)) return(integer())
    fin <- which(!v & seq_along(v) > i[[1]])
    seq.int(i[[1]], if (length(fin)) fin[[1]] - 1L else length(v))
  }
  cols <- corrida(apply(a, 2, max) > 0.3)
  if (length(cols) < lado) return(NULL)
  filas <- corrida(apply(a[, cols, drop = FALSE], 1, max) > 0.3)
  if (length(filas) < lado || abs(length(cols) / length(filas) - 1) > 0.08) return(NULL)
  m <- a[filas, cols]
  gf <- floor((seq_along(filas) - 1) * lado / length(filas))
  gc <- floor((seq_along(cols) - 1) * lado / length(cols))
  visto <- rowsum(t(rowsum(m, gf) / as.vector(table(gf))), gc) / as.vector(table(gc))
  # `visto` queda columna x fila: sus valores en orden recorren la rejilla por filas, como el patrón.
  patron <- as.numeric(strsplit(.LOGO_EMBLEMA_RELLENO, "")[[1]]) / 9
  if (stats::sd(visto) == 0 || stats::cor(as.vector(visto), patron) < minimo) return(NULL)
  list(filas = filas, columnas = cols)
}

#' La silueta blanca con el emblema de contorno, si el logo empieza con el emblema
#' @param px Silueta blanca (alto x ancho x 4) de `.cmail_white_silhouette()`.
#' @keywords internal
.logo_emblema_negativo <- function(px) {
  donde <- .logo_emblema_buscar(px[, , 4])
  ruta <- file.path(dirname(.std_ruta()), "logos", "emblema_blanco.png")
  if (is.null(donde) || !file.exists(ruta)) return(px)
  e <- .pulso_pdf_reducir_raster(png::readPNG(ruta), length(donde$columnas))[, , 4]
  # Interpolación bilineal al tamaño exacto del emblema que reemplaza.
  pesos <- function(n, de) {
    p <- pmin(de, pmax(1, (seq_len(n) - 0.5) * de / n + 0.5))
    i <- pmin(de - 1L, floor(p))
    w <- matrix(0, n, de)
    w[cbind(seq_len(n), i)] <- 1 - (p - i)
    w[cbind(seq_len(n), i + 1L)] <- p - i
    w
  }
  nuevo <- pesos(length(donde$filas), nrow(e)) %*% e %*% t(pesos(length(donde$columnas), ncol(e)))
  # Un píxel de margen: el borde suavizado del emblema que sale.
  borde <- function(i, n) intersect(seq.int(min(i) - 1L, max(i) + 1L), seq_len(n))
  px[borde(donde$filas, dim(px)[1]), borde(donde$columnas, dim(px)[2]), 4] <- 0
  px[donde$filas, donde$columnas, 4] <- pmin(1, pmax(0, nuevo))
  px
}
