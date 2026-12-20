test_that("una pregunta con menos de 30 casos en un grupo lleva asterisco y nota, como la base insuficiente del Dashboard", {
  espec <- list(tipo = "contraste", grupos = c("Posgrado", "Pregrado"),
                casos = matrix(c(140, 2, 1393, 40), ncol = 2), textos_diferencia = c("+30", "-12"))
  out <- .dumbbell_marcar_filas_chicas(espec)
  expect_identical(out$filas_chicas, c(FALSE, TRUE))
  expect_identical(out$textos_diferencia, c("+30", "-12*"))
  expect_identical(out$nota_filas_chicas, "* Menos de 30 casos en uno de los grupos.")
})

test_that("sin filas chicas, o con la nota del grupo chico ya puesta, no se marca nada", {
  espec <- list(tipo = "contraste", grupos = c("A", "B"), casos = matrix(c(140, 90, 1393, 40), ncol = 2), textos_diferencia = c("+3", "-1"))
  expect_identical(.dumbbell_marcar_filas_chicas(espec), espec)
  espec2 <- utils::modifyList(espec, list(casos = matrix(c(20, 10, 300, 400), ncol = 2), nota_grupo_chico = "Grupo chico: 20 casos."))
  expect_identical(.dumbbell_marcar_filas_chicas(espec2)$textos_diferencia, c("+3", "-1"))
})
