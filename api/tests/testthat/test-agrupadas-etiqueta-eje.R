# P42: la etiqueta de eje de dos lineas se monta sobre la fila vecina. En la
# lamina 13 del mazo de Conta —«Sueldo mensual bruto», cuatro paneles— «Entre
# 1500 y 3000 soles» parte en dos y su «soles» aterriza encima de «Entre 3001 y
# 4500», que se lee «Entre 3001 y 45soles».
#
# `barras_apiladas` lo resuelve con `needs_tall_label_slot`, que sube el alto de
# fila; `barras_agrupadas` no tiene NADA equivalente —cero apariciones contra
# diez—: envuelve la etiqueta y nunca mira el alto.

test_that("el numero de lineas sale del envoltorio real, no de dividir caracteres", {
  # `str_wrap` corta por PALABRAS, y por eso el conteo por caracteres se
  # equivoca en los dos sentidos. Medido sobre «Entre 1500 y 3000 soles», de 23
  # caracteres: con envoltorio 18 y con envoltorio 12 salen DOS lineas en los
  # dos casos —«Entre 1500 y» / «3000 soles»—, aunque la aritmetica dijera dos
  # y tres. Con 8 salen CUATRO, no tres: «Entre» / «1500 y» / «3000» / «soles».
  # Las dos expectativas de la primera version estaban mal, y las corrigio la
  # medicion —no al reves—.
  skip_if_not_installed("stringr")
  expect_equal(.agrupadas_lineas_eje("Entre 1500 y 3000 soles", 18), 2L)
  expect_equal(.agrupadas_lineas_eje("Entre 1500 y 3000 soles", 12), 2L)
  expect_equal(.agrupadas_lineas_eje("Entre 1500 y 3000 soles", 8), 4L)
  expect_equal(.agrupadas_lineas_eje("Entre 1500 y 3000 soles", 40), 1L)
})


test_that("se toma la etiqueta que MAS lineas produce, no la primera", {
  skip_if_not_installed("stringr")
  et <- c("Corta", "Entre 1500 y 3000 soles", "Otra")
  expect_equal(.agrupadas_lineas_eje(et, 18), 2L)
})


test_that("sin envoltorio no hay lineas que contar", {
  expect_equal(.agrupadas_lineas_eje("Lo que sea", NULL), 1L)
  expect_equal(.agrupadas_lineas_eje("Lo que sea", 0), 1L)
  expect_equal(.agrupadas_lineas_eje(character(0), 18), 1L)
})


test_that("una etiqueta de una sola linea no toca el cuerpo", {
  # El caso normal: no se encoge nada por si acaso.
  expect_equal(.agrupadas_size_que_cabe(13, 1, 6, alto_in = 6), 13)
})


test_that("varias lineas en una fila corta bajan el cuerpo hasta que caben", {
  # Tres lineas de 13 pt son 0.65 in; en un cajon de 3 in con 6 categorias la
  # fila da 0.31, asi que el texto tiene que ceder.
  s <- .agrupadas_size_que_cabe(13, 3, 6, alto_in = 3.0)
  expect_lt(s, 13)
  expect_gte(s, 8)
})


test_that("hay PISO: una etiqueta ilegible no es mejor que una solapada", {
  # Si ni al minimo cabe, se devuelve el minimo y el solape se ve —que es
  # informacion, no un fallo silencioso—.
  expect_equal(.agrupadas_size_que_cabe(13, 12, 10, alto_in = 2.0), 8)
})


test_that("sin datos utilizables se devuelve el cuerpo intacto", {
  expect_equal(.agrupadas_size_que_cabe(13, 3, 0, alto_in = 6), 13)
  expect_equal(.agrupadas_size_que_cabe(13, 3, 6, alto_in = NA), 13)
  expect_equal(.agrupadas_size_que_cabe(NA, 3, 6, alto_in = 6), NA)
})

test_that("cada rótulo queda a la altura de su barra, con las marcas del eje y sin ellas", {
  skip_if_not_installed("ggplot2")
  for (marcas in c(TRUE, FALSE)) for (n in c(1L, 2L, 4L, 9L)) {
    d <- data.frame(x = factor(letters[seq_len(n)]), y = seq_len(n) / 10)
    p <- ggplot2::ggplot(d, ggplot2::aes(x, y)) + ggplot2::geom_col(width = 0.6) + ggplot2::coord_flip() + ggplot2::theme_void() +
      ggplot2::theme(plot.margin = ggplot2::margin(0, 0, 0, 0))
    if (marcas) p <- p + ggplot2::theme(axis.text.x = ggplot2::element_text(size = 12))
    alto <- 4.8
    # Se dibuja la caja y se lee dónde cayó cada barra.
    grDevices::pdf(NULL, width = 5, height = alto)
    g <- ggplot2::ggplotGrob(p)
    fila <- g$layout$b[grepl("^panel", g$layout$name)]
    abajo <- if (fila < nrow(g)) sum(grid::convertHeight(g$heights[(fila + 1L):nrow(g)], "in", valueOnly = TRUE)) else 0
    barras <- g$grobs[[which(grepl("^panel", g$layout$name))]]$children
    rect <- barras[[grep("rect", names(barras))[1]]]
    alto_rect <- as.numeric(rect$height); y0 <- as.numeric(rect$y)
    centros <- sort(y0 - alto_rect * (rect$vjust %||% 1) + alto_rect / 2)
    grDevices::dev.off()
    esperado <- (abajo + centros * (alto - abajo)) / alto
    expect_equal(.agrupadas_centros_fila(p, n, alto), esperado, tolerance = 1e-3, info = paste(marcas, n))
  }
})

test_that("medir las filas no cambia el dispositivo en el que se está dibujando", {
  skip_if_not_installed("ggplot2")
  # Con dos dispositivos abiertos, `dev.off()` pasa al siguiente y no al anterior: el gráfico se iba al otro.
  grDevices::pdf(NULL); uno <- grDevices::dev.cur(); grDevices::pdf(NULL); dos <- grDevices::dev.cur()
  on.exit({ grDevices::dev.off(uno); grDevices::dev.off(dos) }, add = TRUE)
  p <- ggplot2::ggplot(data.frame(x = c("a", "b"), y = 1:2), ggplot2::aes(x, y)) + ggplot2::geom_col() + ggplot2::coord_flip()
  for (actual in c(uno, dos)) {
    grDevices::dev.set(actual)
    .agrupadas_centros_fila(p, 2L, 4)
    expect_equal(unname(grDevices::dev.cur()), unname(actual))
  }
})
