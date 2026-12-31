test_that("la comparación quita la pregunta con menos de 5 casos en un grupo y lo dice al pie", {
  d <- rbind(data.frame(eje = c("A", "B", "C"), grupo = "Estudiantes", valor = c(76, 92, 83), n_casos = c(279, 3, 200)),
             data.frame(eje = c("A", "B", "C"), grupo = "Docentes", valor = c(49, 66, 62), n_casos = c(115, 100, 12)))
  d$grupo <- factor(d$grupo, levels = c("Estudiantes", "Docentes"))
  e <- attr(graficar_dumbbell(d, estilo = "resumen"), "pulso_espec")
  expect_setequal(e$rotulos, c("A", "C"))
  expect_identical(e$nota_omitidas, "Se omite 1 pregunta con menos de 5 casos en algún grupo.")
})

test_that("con tres grupos, el grupo de menos de 5 casos sale entero y el pie lo nombra", {
  d <- data.frame(eje = rep(c("A", "B"), 3), grupo = rep(c("Pregrado", "Posgrado", "Docentes"), each = 2),
                  valor = c(70, 80, 60, 50, 40, 90), n_casos = rep(c(200, 3, 80), each = 2))
  d$grupo <- factor(d$grupo, levels = c("Pregrado", "Posgrado", "Docentes"))
  e <- attr(graficar_dumbbell(d, estilo = "resumen", orden = "declarado"), "pulso_espec")
  expect_identical(e$grupos, c("Pregrado", "Docentes"))
  expect_match(e$nota_omitidas, "Se omite Posgrado (3 casos)", fixed = TRUE)
})

test_that("si todas las preguntas quedan bajo el piso, no se quita nada", {
  d <- rbind(data.frame(eje = c("A", "B"), grupo = "X", valor = c(50, 60), n_casos = c(2, 3)),
             data.frame(eje = c("A", "B"), grupo = "Y", valor = c(40, 70), n_casos = c(100, 100)))
  d$grupo <- factor(d$grupo, levels = c("X", "Y"))
  e <- suppressMessages(attr(graficar_dumbbell(d, estilo = "resumen"), "pulso_espec"))
  expect_length(e$rotulos, 2L)
  expect_null(e$nota_omitidas)
})
