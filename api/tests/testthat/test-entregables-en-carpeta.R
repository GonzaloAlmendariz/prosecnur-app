# Analítica › Entrega reconoce los entregables que ya están junto al proyecto (decisión de Gonzalo del 2026-12-10).

test_that("encuentra cada entregable por su nombre del ADR 0133 y toma el más reciente", {
  dir <- withr::local_tempdir()
  carpeta <- file.path(dir, "Entregables", "Procesamiento")
  dir.create(carpeta, recursive = TRUE)
  tocar <- function(nombre, hace) {
    p <- file.path(carpeta, nombre)
    writeLines("x", p)
    Sys.setFileTime(p, Sys.time() - hace)
  }
  tocar("DEMO_Datos_09_12_26.sav", 100)
  tocar("DEMO_Script_de_replicacion_09_12_26.R", 100)
  tocar("DEMO_XLSForm_final_09_12_26.xlsx", 300)
  tocar("DEMO_XLSForm_final_09_12_26_2.xlsx", 100)
  tocar("DEMO_Libro_de_codigos_Encuesta_B_09_12_26.xlsx", 100)
  tocar("DEMO_Base_codificada_09_12_26.xlsx", 100)
  tocar("OTRO_Frecuencias_09_12_26.xlsx", 100)
  s <- list(project_path = file.path(dir, "Estudio.pulso"), estudio = list(identidad = list(codigo = "DEMO")))
  local_mocked_bindings(.entregable_estudio = function(s) "DEMO")
  out <- .entregables_en_carpeta(s)
  expect_setequal(names(out), c("base-final", "base-final.sav", "script", "formulario", "libro"))
  expect_identical(out$formulario$archivo, "DEMO_XLSForm_final_09_12_26_2.xlsx")
  expect_match(out$script$fecha, "^\\d{4}-\\d{2}-\\d{2}T")
  # De otro estudio, no cuenta.
  expect_null(out$frecuencias)
})

test_that("la base final dice qué formatos están: uno en SAV no da por generados el CSV ni el Excel", {
  dir <- withr::local_tempdir()
  carpeta <- file.path(dir, "Entregables", "Procesamiento")
  dir.create(carpeta, recursive = TRUE)
  poner <- function(...) for (n in c(...)) writeLines("x", file.path(carpeta, n))
  s <- list(project_path = file.path(dir, "Estudio.pulso"))
  local_mocked_bindings(.entregable_estudio = function(s) "DEMO")
  formatos <- function() sort(grep("^base-final[.]", names(.entregables_en_carpeta(s)), value = TRUE))
  poner("DEMO_Datos_09_12_26.sav")
  expect_identical(formatos(), "base-final.sav")
  poner("DEMO_Datos_CSV_por_base_09_12_26.zip", "DEMO_Data_09_12_26.xlsx")
  expect_identical(formatos(), c("base-final.csv", "base-final.respuestas", "base-final.sav"))
  poner("DEMO_Base_relacional_09_12_26.xlsx")
  expect_identical(formatos(), c("base-final.csv", "base-final.respuestas", "base-final.sav", "base-final.xlsx"))
})

test_that("sin proyecto guardado o sin carpeta, nada", {
  expect_length(.entregables_en_carpeta(list(project_path = NULL)), 0L)
  expect_length(.entregables_en_carpeta(list(project_path = file.path(tempdir(), "no-existe", "x.pulso"))), 0L)
})
