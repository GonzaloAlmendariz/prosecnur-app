source("setup-load-all.R")

# CCSS Perfil 2026, Word v7.34 (borrador): con el rótulo corto "Otras herramientas de IA generativa", el título de la
# tarjeta "Otras herramientas de IA generativa: todos los días" salía en UNA línea que se pasaba del borde derecho de la
# tarjeta ("días" cortado), mientras la tarjeta había reservado alto para DOS. La tarjeta cuenta sus líneas con
# `.lam_lineas_tinta(s, w × 1.05 + 0.22)`; el Word las cortaba con otra regla (0.2 in más ancha y midiendo la frase
# entera). Regla: el Word corta el texto en exactamente las líneas que la tarjeta contó.

test_that("el Word corta el título de la tarjeta en las mismas líneas que la tarjeta contó para su alto", {
  textos <- c("Otras herramientas de IA generativa: todos los días", "Claude: todos los días",
              "Otras redes sociales o plataformas digitales: todos los días", "CP, RR. II., Antropología y Sociología",
              "Algún padre o tutor con estudios universitarios: 4 o más veces por semana")
  for (s in textos) for (w in seq(1.2, 4.2, by = 0.02)) for (pt in c(9, 11)) {
    contadas <- .lam_lineas_tinta(s, w * .TARJETA_TINTA_TITULO + 0.22, pt, TRUE)
    cortadas <- length(.word_tarjetas_envolver(s, w, pt, TRUE))
    if (contadas != cortadas) fail(sprintf("\"%s\" a %.2f in y %d pt: la tarjeta contó %d líneas y el Word cortó %d", s, w, pt, contadas, cortadas))
  }
  succeed()
})
