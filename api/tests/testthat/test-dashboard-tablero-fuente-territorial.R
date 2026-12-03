# Preguntas territoriales reconocidas por sus opciones (dashboard_tablero_fuente_territorial.R).

opciones_de <- function(etiquetas, no_sustantivas = character()) {
  lapply(seq_along(etiquetas), function(i) {
    list(codigo = as.character(i), etiqueta = etiquetas[[i]], no_sustantiva = etiquetas[[i]] %in% no_sustantivas)
  })
}

test_that("una lista de regiones se reconoce por departamento aunque sus nombres también sean provincias", {
  t <- .tablero_fuente_territorial(opciones_de(c(
    "Amazonas", "Áncash", "Arequipa", "Cusco", "Loreto", "Lima Metropolitana", "Lima provincias", "En el extranjero")))
  expect_equal(t$nivel, "departamento")
  # "Lima Metropolitana" y "Lima provincias" son áreas del mapa por departamento desde 985951402
  # (`.TABLERO_GEO_SINONIMOS_DEPARTAMENTO`): coinciden todas menos "En el extranjero".
  expect_equal(t$coinciden, 7L)
  expect_equal(t$opciones, 8L)
})

test_that("los distritos de una ciudad se reconocen por distrito, sin tildes ni mayúsculas", {
  t <- .tablero_fuente_territorial(opciones_de(c(
    "san isidro", "MIRAFLORES", "Jesús María", "Pueblo Libre", "San Martín de Porres", "Otro"), no_sustantivas = "Otro"))
  expect_equal(t$nivel, "distrito")
  expect_equal(t$coinciden, 5L)
  expect_equal(t$opciones, 5L)
})

test_that("las provincias de un departamento ganan al distrito cuando reconocen más opciones", {
  t <- .tablero_fuente_territorial(opciones_de(c(
    "Barranca", "Cajatambo", "Canta", "Cañete", "Huaral", "Huarochirí", "Huaura", "Oyón", "Yauyos")))
  expect_equal(t$nivel, "provincia")
  expect_equal(t$coinciden, 9L)
})

test_that("una pregunta que no nombra áreas no es territorial", {
  expect_null(.tablero_fuente_territorial(opciones_de(c("Sí", "No"))))
  expect_null(.tablero_fuente_territorial(opciones_de(c("Muy de acuerdo", "De acuerdo", "En desacuerdo", "Muy en desacuerdo"))))
  expect_null(.tablero_fuente_territorial(list()))
})

test_that("pocas opciones con nombre de área no bastan", {
  # Dos áreas entre tres opciones: menos del mínimo.
  expect_null(.tablero_fuente_territorial(opciones_de(c("Lima", "Callao", "Otra provincia de Lima"))))
  # Tres áreas entre siete opciones: menos de la mitad.
  expect_null(.tablero_fuente_territorial(opciones_de(c(
    "Lima", "Arequipa", "Cusco", "Zona norte", "Zona sur", "Zona este", "Zona oeste"))))
})

test_that("la fuente del tablero publica el nivel de cada pregunta territorial (acnur_acg)", {
  ruta <- system.file("reference_projects", "acnur_acg", "acnur_acg.pulso", package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", "acnur_acg", "acnur_acg.pulso")
  testthat::skip_if_not(file.exists(ruta), "sin el proyecto acnur_acg")
  copia <- withr::local_tempdir()
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id))
  variables <- .tablero_fuente_resumen(.tablero_fuente(ld$session_id))$variables
  por_variable <- stats::setNames(variables, vapply(variables, function(v) v$variable, ""))
  expect_identical(por_variable$M5_district$territorial$nivel, "distrito")
  expect_gte(por_variable$M5_district$territorial$coinciden, 3L)
  # Toda pregunta lleva el campo; las que no nombran áreas, vacío.
  expect_true(all(vapply(variables, function(v) "territorial" %in% names(v), logical(1))))
  territoriales <- names(Filter(function(v) !is.null(v$territorial), por_variable))
  expect_true("M5_district" %in% territoriales)
  expect_lt(length(territoriales), length(variables) / 4)
})
