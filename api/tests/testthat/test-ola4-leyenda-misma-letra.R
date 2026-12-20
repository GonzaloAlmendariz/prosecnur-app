# Ola 4, A2 (G-b con datos de Arte): en «G. 2 vertical divergente con saldo» la apilada de imagen bajaba su leyenda a 11 pt
# (`.barras_leyenda_size_ajustado`) mientras la divergente la dejaba en 12. El test de la ola 3 sólo miraba un fixture
# sintético donde la banda alcanzaba; este usa el caso de la captura (cuatro grupos con Top Two Box y exclusión,
# `.ola4_clima()`), donde la banda no alcanzaba y la letra cedía.

# 2026-12-20 (todos los gráficos en piezas nativas): la lámina G ya no va por la plantilla con imágenes. Por defecto sale
# partida, cada gráfico en su lámina nativa con la letra del estándar; con "Una sola lámina" los dos van achicados en
# piezas nativas con una sola escala (lamina_miniatura_nativa.R), así que cada rol sigue con el mismo cuerpo en los dos.
test_that("A2: en la lámina de dos gráficos en vertical, cada rol lleva el mismo cuerpo en los dos paneles", {
  skip_if_not_installed("officer")
  claves <- c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo", "SIN INF")
  r <- .ola4_lamina_g()
  expect_identical(length(officer::read_pptx(r$pptx)), 1L)
  cj <- .ola2_cajas(r$pptx, 1L)
  ley <- cj[cj$texto == "Totalmente en desacuerdo", , drop = FALSE]          # sólo va en las leyendas
  expect_identical(nrow(ley), 2L)
  expect_lt(diff(range(ley$pt)), 0.1)
  # Partida: cada lámina con la leyenda al cuerpo del estándar.
  p <- .ola4_lamina_g(meta = list())
  expect_identical(length(officer::read_pptx(p$pptx)), 2L)
  for (k in 1:2) {
    l <- .ola2_cajas(p$pptx, k); l <- l[l$texto == "Totalmente en desacuerdo", , drop = FALSE]
    expect_identical(nrow(l), 1L)
    expect_gte(l$pt, .std_pt("leyenda") - 0.05)
  }
})
