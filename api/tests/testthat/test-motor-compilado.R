# Motor compilado del instalador (launcher/motor_compilado.R): se usa solo si corresponde al código y al R, y si no
# carga queda la instalación de siempre.

.mc_preparar <- function(envir = parent.frame()) {
  guion <- testthat::test_path("..", "..", "..", "launcher", "motor_compilado.R")
  testthat::skip_if_not(file.exists(guion), "sin la carpeta launcher")
  motor <- new.env(parent = baseenv())
  sys.source(guion, envir = motor)
  raiz <- withr::local_tempdir(.local_envir = envir)
  api <- file.path(raiz, "api")
  libreria <- file.path(raiz, "libreria")
  salida <- file.path(raiz, "motor")
  dir.create(file.path(api, "R"), recursive = TRUE)
  dir.create(file.path(libreria, "prosecnurapp", "R"), recursive = TRUE)
  dir.create(salida)
  writeLines("f <- function() 1", file.path(api, "R", "a.R"))
  writeLines("Package: prosecnurapp", file.path(api, "DESCRIPTION"))
  writeLines("export(f)", file.path(api, "NAMESPACE"))
  archivos <- motor$.motor_archivos()
  destino <- file.path(libreria, "prosecnurapp", "R", archivos)
  for (i in 1:2) {
    writeLines(paste("sin compilar", i), destino[i])
    writeLines(paste("compilado", i), file.path(salida, archivos[i]))
  }
  md5 <- unname(tools::md5sum(file.path(salida, archivos)))
  write.dcf(data.frame(R = motor$.motor_version_r(), Codigo = motor$.motor_identidad(api), MD5rdb = md5[1], MD5rdx = md5[2]),
            file.path(salida, "manifiesto.dcf"))
  list(
    motor = motor, api = api, salida = salida, archivos = archivos,
    usar = function(carga = function(l) TRUE) {
      utils::capture.output(ok <- motor$.motor_usar_compilado(salida, api, libreria, carga = carga))
      list(ok = ok, contenido = vapply(destino, readLines, character(1), USE.NAMES = FALSE),
           carpeta = list.files(dirname(destino[1])))
    }
  )
}
.mc_original <- c("sin compilar 1", "sin compilar 2")

test_that("con el código y el R del instalador, quedan las funciones compiladas y ningún respaldo", {
  m <- .mc_preparar()
  r <- m$usar()
  expect_true(r$ok)
  expect_identical(r$contenido, c("compilado 1", "compilado 2"))
  expect_setequal(r$carpeta, m$archivos)
})

test_that("si la versión compilada no carga, vuelve la instalación de siempre", {
  m <- .mc_preparar()
  r <- m$usar(carga = function(l) FALSE)
  expect_false(r$ok)
  expect_identical(r$contenido, .mc_original)
  expect_setequal(r$carpeta, m$archivos)
})

test_that("otro código, otro R, un archivo dañado o la carpeta ausente no tocan la instalación", {
  otro_codigo <- .mc_preparar()
  writeLines("f <- function() 2", file.path(otro_codigo$api, "R", "a.R"))
  danado <- .mc_preparar()
  cat("x", file = file.path(danado$salida, danado$archivos[1]), append = TRUE)
  otro_r <- .mc_preparar()
  otro_r$motor$.motor_version_r <- function() "0.0"
  ausente <- .mc_preparar()
  unlink(ausente$salida, recursive = TRUE)
  for (m in list(otro_codigo, danado, otro_r, ausente)) {
    r <- m$usar(carga = function(l) stop("no se debe probar"))
    expect_false(r$ok)
    expect_identical(r$contenido, .mc_original)
  }
})
