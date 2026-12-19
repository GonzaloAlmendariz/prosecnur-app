source("setup-load-all.R")

test_that("la fila rotulada con el nombre interno de la base sale escrita como el capítulo", {
  expect_identical(.rotulo_fila_sin_nombre_interno("Estudiantes_de_posgrado_CENTRUM", "Estudiantes_de_posgrado_CENTRUM"),
                   "Estudiantes de posgrado CENTRUM")
  expect_identical(.rotulo_fila_sin_nombre_interno("Docentes_adm_egresados", "docentes_adm_egresados"), "Docentes Adm Egresados")
  expect_identical(.rotulo_fila_sin_nombre_interno("Satisfacción general", "Docentes"), "Satisfacción general")
  expect_identical(.rotulo_fila_sin_nombre_interno("p_12_a", "Docentes"), "p_12_a")
})
