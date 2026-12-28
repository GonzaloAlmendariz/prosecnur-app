# "Frecuencia de uso de cada medio" la responde solo quien usa ese medio: cada fila tiene su base y el pie decía una sola, la
# mayor (DCI, lámina 15, 2026-12-28). `.n_barra_marcar_filas()`, graficador_n_por_barra.R.

.nf_espec <- function(n, ref = sprintf("doc$f%d", seq_along(n)), grupo = NULL, rotulo = paste("Medio", seq_along(n))) {
  d <- data.frame(item = paste0("p", seq_along(n)), N = n, t1 = .1, t2 = .2, t3 = .3, t4 = .4, rotulo = rotulo)
  et <- c(t1 = "Nunca", t2 = "Casi nunca", t3 = "Una vez al mes", t4 = "Todos los días")
  a <- list(d, "item", "N", paste0("t", 1:4), et, var_etiqueta_categoria = "rotulo", colores_grupos = as.list(setNames(.std_paleta("likert")[1:4], et)))
  if (!is.null(grupo)) { a[[1]]$g <- grupo; a$var_grupo_id <- "g" }
  e <- do.call(preparar_escala, a); f <- e$filas; f$ref <- ref; f$n_nota <- NULL; e$filas <- .n_barra_marcar_filas(f); e
}

test_that("lleva su N la fila que contestó bastante menos gente que la base de su público", {
  expect_identical(.nf_espec(c(279, 140, 270, 90))$filas$n_nota, c(FALSE, TRUE, FALSE, TRUE))   # 270 de 279 es falta de respuesta
  expect_null(.nf_espec(c(279, 278, 270))$filas$n_nota)
})

test_that("cada público se compara con su propia base y no con la del más grande", {
  expect_null(.nf_espec(c(279, 115), ref = c("est$f1", "doc$f1"))$filas$n_nota)
  f <- .nf_espec(c(279, 115, 130, 114), ref = NA_character_, grupo = c("A", "A", "B", "B"), rotulo = c("Estudiantes", "Docentes", "Estudiantes", "Docentes"))$filas
  expect_identical(f$n_nota, c(FALSE, FALSE, TRUE, FALSE))
})

test_that("las filas de un cruce no llevan N: es el tamaño de cada grupo", {
  expect_null(.nf_espec(c(279, 40), ref = c("doc$p1", "doc$p1"))$filas$n_nota)
  expect_null(.nf_espec(c(279, 40), ref = c(NA, NA))$filas$n_nota)
})

test_that("el N se escribe junto al final de su barra, a la misma altura que en las demás", {
  o <- .lam_laminas_escala(.nor_doc(), .nf_espec(c(279, 140, 150, 90)), "Frecuencia de uso", base = "Base: 279", folio = 1)
  f <- .nor_laminas(o)[[length(o$doc)]]; n <- f[grepl("^N = ", f$texto), ]; b <- f[f$nombre == "segmento", ]
  expect_identical(sort(n$texto), c("N = 140", "N = 150", "N = 90"))
  y <- sort(unique(round(b$y, 3)))[2:4]; expect_lt(diff(range(y - sort(n$y))), 0.02)
})
