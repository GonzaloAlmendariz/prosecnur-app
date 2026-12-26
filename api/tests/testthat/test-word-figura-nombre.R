source("setup-load-all.R")

test_that("una cobertura de un solo público sin padrón va como texto y no como figura", {
  uno <- graficar_cobertura(data.frame(publico = "docentes", casos = 1420))
  expect_match(.word_cobertura_en_texto(uno), "^Docentes: 1,420 casos\\.$")
  expect_identical(.word_cobertura_en_texto(graficar_cobertura(data.frame(publico = "Casos", casos = 420))), "El estudio tiene 420 casos.")
  expect_null(.word_cobertura_en_texto(graficar_cobertura(data.frame(publico = c("docentes", "estudiantes"), casos = c(420, 80)))))
  expect_null(.word_cobertura_en_texto(graficar_cobertura(data.frame(publico = "docentes", casos = 420), universos = "Docentes: 900")))
  expect_null(.word_cobertura_en_texto(ggplot2::ggplot()))
})

test_that("el aviso nombra las figuras que salieron sin título", {
  expect_null(.word_aviso_sin_titulo(integer(0)))
  expect_match(.word_aviso_sin_titulo(2L), "^El gráfico 2 sale sin título")
  expect_match(.word_aviso_sin_titulo(1:3), "^Los gráficos 1, 2 y 3 salen sin título")
})

test_that("el documento no lleva impresa la indicación de actualizar los índices", {
  skip_if_not_installed("officer")
  doc <- .word_indices(officer::read_docx())
  expect_no_match(paste(officer::docx_summary(doc)$text, collapse = " "), "F9")
})
