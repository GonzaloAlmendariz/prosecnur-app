test_that("una columna de códigos fuera del instrumento se acepta y una de texto no", {
  fuente <- list(data = data.frame(cod = c("1", "2", "1", NA), txt = c("hola", "1", "x", "y"), stringsAsFactors = FALSE))
  expect_true(.tablero_paquete_es_codigo(fuente, "cod"))
  expect_false(.tablero_paquete_es_codigo(fuente, "txt"))
  expect_false(.tablero_paquete_es_codigo(fuente, "no_existe"))
})
