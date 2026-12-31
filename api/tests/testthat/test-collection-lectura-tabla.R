# collection_lectura_tabla.R: la tabla dentro del archivo del cliente, igual para la lista de correo y la telefónica.

.clt_m <- function(...) .clt_limpiar(as.data.frame(rbind(...), stringsAsFactors = FALSE))
.clt_gente <- function() list(c("Ana Ruiz", "Norte", "ana@ejemplo.org", "987000001"), c("Luis Paz", "Sur", "luis@ejemplo.org", "987000002"),
                              c("Eva Sol", "Sur", "eva@ejemplo.org", "987000003"))

test_that("el encabezado se halla debajo de un título o de una fila de grupos, y sin nada encima no se avisa", {
  cab <- c("Nombre", "Sede", "Correo", "Celular")
  en_a1 <- .clt_tabla(do.call(.clt_m, c(list(cab), .clt_gente())))
  expect_identical(en_a1$encabezado, 1L)
  expect_length(en_a1$avisos, 0L)
  t <- .clt_tabla(do.call(.clt_m, c(list(c("Padrón 2026", "", "", ""), c("", "", "", ""), cab), .clt_gente())))
  expect_identical(t$encabezado, 3L)
  expect_identical(t$filas_excel, 4:6)
  expect_identical(t$avisos, "El encabezado está en la fila 3.")
  g <- .clt_tabla(do.call(.clt_m, c(list(c("Datos personales", "", "Contacto", ""), cab), .clt_gente())))
  expect_identical(names(g$df), cab)
})

test_that("una persona nunca se toma por encabezado, aunque casi todo lo suyo sea texto", {
  # Tres textos y un correo: sin la regla de la arroba, la primera persona nombraría las columnas.
  t <- .clt_tabla(.clt_m(c("", "", "Correo", ""), c("Ana", "Ruiz", "ana@ejemplo.org", "Norte"), c("Luis", "Paz", "luis@ejemplo.org", "Sur")))
  expect_identical(t$encabezado, 1L)
  expect_identical(names(t$df), c("Columna A", "Columna B", "Correo", "Columna D"))
  expect_identical(t$avisos, "Las columnas A, B y D no tienen encabezado.")
})

test_that("un total y una nota al pie no son personas; las filas vacías del medio se cuentan", {
  t <- .clt_tabla(do.call(.clt_m, c(list(c("Nombre", "Sede", "Correo", "Celular")), .clt_gente()[1:2], list(rep("", 4L)), .clt_gente()[3],
                                    list(c("Total", "3", "", ""), rep("", 4L), c("Fuente: registro de la entidad, 2026", "", "", "")))))
  expect_identical(nrow(t$df), 3L)
  expect_identical(t$filas_excel, c(2L, 3L, 5L))
  expect_identical(t$blancas, 1L)
  expect_identical(t$avisos, "No se leen las filas 6 y 8, que no son personas.")
})

test_that("las comas de un título no deciden el separador", {
  expect_identical(.clt_separador("Padrón de docentes, estudiantes, egresados, 2026\nNombre;Correo\nAna;a@x.org\nLuis;l@x.org\n"), ";")
})
