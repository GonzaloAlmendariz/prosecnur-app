# Un job terminado no retiene los cierres on_complete/on_cleanup (memoria al reabrir, 2026-12-09).
#
# El registro `.jobs` guarda cada job para siempre. El `on_cleanup` de la lectura
# de Analítica cerraba sobre la sesión entera: cada reapertura de un proyecto
# dejaba una copia viva (~190 MB con acnur_acg) aunque la sesión se borrara.

test_that("tras la limpieza el job ya no guarda sus cierres ni lo que capturan", {
  grande <- NULL
  crear <- function() {
    sesion <- list(datos = runif(2e6))   # ~16 MB que el cierre captura
    grande <<- sesion
    list(id = "j-prueba", sid = "s", kind = "prueba", status = "done", cleaned = FALSE,
         rx = new.env(),
         on_complete = function(j) length(sesion$datos),
         on_cleanup = function(j) invisible(length(sesion$datos)))
  }
  j <- crear()
  expect_gt(length(serialize(j, NULL)), 1e7)
  j2 <- .job_run_cleanup(j)
  expect_true(isTRUE(j2$cleaned))
  expect_null(j2$on_cleanup)
  expect_null(j2$on_complete)
  expect_null(j2$rx)
  expect_lt(length(serialize(j2, NULL)), 1e6)
  # Idempotente: una segunda llamada no falla ni vuelve a correr nada.
  expect_identical(.job_run_cleanup(j2), j2)
})

test_that("el on_cleanup corre una vez antes de soltarse", {
  corridas <- 0L
  j <- list(id = "j2", cleaned = FALSE, on_cleanup = function(j) corridas <<- corridas + 1L)
  j <- .job_run_cleanup(j)
  j <- .job_run_cleanup(j)
  expect_identical(corridas, 1L)
})
