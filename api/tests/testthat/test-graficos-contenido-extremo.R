# Robustez con contenido extremo (2026-12-09): título de unas 600 letras, 40 respuestas con rótulo largo.

test_that("un título de hasta cuatro líneas va al cuerpo del estándar; uno más largo se achica, nunca bajo 16 pt", {
  base <- .std_pt("titulo")
  expect_equal(.lam_titulo_pt("Satisfacción con el servicio"), base)
  expect_equal(.lam_titulo_pt(""), base)
  frase <- "Pregunta muy larga con tildes áéíóú y eñes ñ,"
  medio <- paste(rep(frase, 7), collapse = " ")          # 6 líneas a 24 pt
  pt <- .lam_titulo_pt(medio)
  expect_lt(pt, base)
  expect_gte(pt, LAM_TITULO_PT_MIN)
  expect_lte(.lam_lineas_tinta(medio, .lam_titulo_ancho(), pt, TRUE), LAM_TITULO_MAX_LINEAS)
  # El subtítulo y el gráfico bajan lo que mide el título al cuerpo achicado, no a 24 pt.
  expect_lte(.lam_titulo_lineas(medio), LAM_TITULO_MAX_LINEAS)
  # Uno que ni a 16 pt entra en cuatro líneas queda a 16 pt y entero (no se recorta el texto del analista).
  largo <- paste(rep(frase, 12), collapse = " ")
  expect_equal(.lam_titulo_pt(largo), LAM_TITULO_PT_MIN)
  expect_lt(.lam_titulo_lineas(largo), .lam_lineas_tinta(largo, .lam_titulo_ancho(), base, TRUE))
})

test_that("una figura del Word más alta que la página se reduce entera y en proporción", {
  alto_max <- .word_figura_alto_max(2L)
  expect_gt(alto_max, 3)
  igual <- .word_figura_encajar(6, 4, alto_max)
  expect_equal(igual$factor, 1)
  r <- .word_figura_encajar(6, alto_max * 2, alto_max)
  expect_equal(r$h, alto_max)
  expect_equal(r$w, 3)
  expect_equal(r$factor, 0.5)
})

test_that("la columna de casos de las barras agrupadas se rotula cuando no tiene título", {
  f <- deparse(body(graficar_barras_agrupadas))
  expect_true(any(grepl('prefijo_barra_extra <- "n = "', f, fixed = TRUE)))
})
