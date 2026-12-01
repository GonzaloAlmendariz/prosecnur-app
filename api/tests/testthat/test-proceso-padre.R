# ADR 0153: el backend se apaga solo cuando desaparece el proceso de Electron que lo lanzó.

limpiar_estado_padre <- function() rm(list = ls(.proceso_padre_estado), envir = .proceso_padre_estado)

test_that("sin PULSO_PARENT_PID el padre siempre se considera vivo", {
  limpiar_estado_padre()
  expect_true(.proceso_padre_vivo(pid_texto = "", existe = function(pid) FALSE))
  expect_true(.proceso_padre_vivo(pid_texto = "abc", existe = function(pid) FALSE))
  expect_true(.proceso_padre_vivo(pid_texto = "1", existe = function(pid) FALSE))
})

test_that("un padre que ya no existe se detecta, con el sistema real", {
  # En Windows pskill termina el proceso: consultar el propio pid mataría la corrida de tests.
  skip_on_os("windows")
  limpiar_estado_padre()
  expect_true(.proceso_padre_vivo(pid_texto = as.character(Sys.getpid())))
  limpiar_estado_padre()
  expect_false(.proceso_padre_vivo(pid_texto = "999999"))
})

test_that("en Windows no hay vigilante y nunca se consulta el pid", {
  limpiar_estado_padre()
  llamadas <- 0L
  existe <- function(pid) { llamadas <<- llamadas + 1L; FALSE }
  expect_true(.proceso_padre_vivo("4321", existe = existe, windows = TRUE))
  expect_equal(llamadas, 0L)
})

test_that("la consulta se repite cada 5 s y no en cada tick", {
  limpiar_estado_padre()
  llamadas <- 0L
  existe <- function(pid) { llamadas <<- llamadas + 1L; TRUE }
  t0 <- as.POSIXct("2026-12-01 10:00:00", tz = "UTC")
  .proceso_padre_vivo("4321", ahora = t0, existe = existe, windows = FALSE)
  .proceso_padre_vivo("4321", ahora = t0 + 2, existe = existe, windows = FALSE)
  expect_equal(llamadas, 1L)
  expect_false(.proceso_padre_vivo("4321", ahora = t0 + 6, existe = function(pid) FALSE, windows = FALSE))
})
