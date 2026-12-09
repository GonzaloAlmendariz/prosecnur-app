test_that("con varias bases, los registros recibidos son los de la base activa y no los de rp_data", {
  rp <- data.frame(x = seq_len(52))
  bases <- list(
    docentes = list(nombre = "docentes", n_filas = 52L),
    estudiantes = list(nombre = "estudiantes", n_filas = 172L)
  )
  expect_identical(.sesion_filas_base_activa(rp, bases, "estudiantes"), 172L)
  expect_identical(.sesion_filas_base_activa(rp, bases, "docentes"), 52L)
})

test_that("sin n_filas de la base activa cuenta rp_data, y sin datos devuelve NA", {
  rp <- data.frame(x = seq_len(10))
  expect_identical(.sesion_filas_base_activa(rp, list(default = list(nombre = "default")), "default"), 10L)
  expect_identical(.sesion_filas_base_activa(rp, list(), ""), 10L)
  expect_identical(.sesion_filas_base_activa(NULL, list(), ""), NA_integer_)
  expect_identical(.sesion_filas_base_activa(NULL, list(a = list(n_filas = NULL)), "a"), NA_integer_)
})

test_that("la base leída en memoria manda sobre un n_filas viejo", {
  rp <- data.frame(x = seq_len(52))
  bases <- list(estudiantes = list(nombre = "estudiantes", n_filas = 172L))
  fuentes <- list(docentes = rp, estudiantes = data.frame(x = seq_len(180)))
  expect_identical(.sesion_filas_base_activa(rp, bases, "estudiantes", fuentes), 180L)
  expect_identical(.sesion_filas_base_activa(rp, bases, "estudiantes", list(docentes = rp)), 172L)
})
