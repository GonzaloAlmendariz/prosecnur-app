source("setup-load-all.R")

# P38: la fila del panorama decía "Default" con el identificador de la base interna.
test_that("la base default es Total con una sola base y Base principal con varias", {
  expect_identical(.panorama_rotulo_publico("default", "default"), "Total")
  expect_identical(.panorama_rotulo_publico(c("default", "docentes"), c("default", "docentes")), c("Base principal", "Docentes"))
  expect_identical(.panorama_rotulo_publico("estudiantes", "estudiantes"), "Estudiantes")
})
