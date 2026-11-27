# Códigos de área sugeridos por nombre (dashboard_tablero_geo_sugerencias.R).
#
# Lo que fija este archivo:
#   1. Una opción cuyo rótulo es el nombre de un área del catálogo del INEI en el nivel
#      del mapa recibe la propuesta de su ubigeo, sin tildes ni mayúsculas.
#   2. Por departamento, "Lima Metropolitana" propone la provincia de Lima (1501) y "Lima
#      provincias" el departamento (15); lo que no es un área ("En el extranjero") queda sin propuesta.
#   3. Un nombre repetido en el catálogo solo se propone si el resto de la lista lo ubica.
#   4. `GET /geo` trae las propuestas en `territorio.sugeridas` y, cuando ninguna opción
#      tiene código todavía, en el detalle del 409.
#   La propuesta nunca se guarda sola: la confirma el analista en Datos > Territorio.

source("setup-load-all.R")

.tsug <- function(etiquetas, nivel) {
  opciones <- lapply(seq_along(etiquetas), function(i) list(codigo = as.character(i), etiqueta = etiquetas[[i]]))
  s <- .tablero_geo_sugerir_codigos(opciones, nivel)
  stats::setNames(vapply(s, `[[`, "", "ubigeo"), vapply(s, function(x) etiquetas[[as.integer(x$codigo)]], ""))
}

test_that("por departamento: el nombre de cada departamento propone su ubigeo de dos dígitos, sin tildes ni mayúsculas", {
  s <- .tsug(list("Amazonas", "Áncash", "Apurímac", "Callao", "Cusco", "Huánuco", "Junín", "Lima", "Madre de Dios",
                  "San Martín", "Ucayali", "  la libertad ", "PUNO"), "departamento")
  expect_identical(unname(s[c("Amazonas", "Áncash", "Apurímac", "Callao", "Cusco", "Huánuco", "Junín", "Lima")]),
                   c("01", "02", "03", "07", "08", "10", "12", "15"))
  expect_identical(unname(s[c("Madre de Dios", "San Martín", "Ucayali", "  la libertad ", "PUNO")]),
                   c("17", "22", "25", "13", "21"))
})

test_that("Lima Metropolitana y Lima provincias se proponen aparte; lo que no es un área queda sin propuesta", {
  s <- .tsug(list("Lima", "Lima Metropolitana", "Lima provincias", "Provincia Constitucional del Callao",
                  "En el extranjero", "Otro"), "departamento")
  # Lima Metropolitana es la provincia de Lima (1501), que el mapa por departamento recorta del 15; Lima provincias es
  # el resto del departamento (15).
  expect_identical(names(s), c("Lima", "Lima Metropolitana", "Lima provincias", "Provincia Constitucional del Callao"))
  expect_identical(unname(s), c("15", "1501", "15", "07"))
})

test_that("por provincia y por distrito: un nombre único se propone; uno repetido, solo si la lista lo ubica", {
  p <- .tsug(list("Arequipa", "Cusco", "Lima", "Callao"), "provincia")
  expect_identical(unname(p), c("0401", "0801", "1501", "0701"))
  # Miraflores existe en varios departamentos: entre distritos de Lima se propone el de Lima.
  d <- .tsug(list("Ate", "Chorrillos", "San Juan de Lurigancho", "Miraflores", "SJM"), "distrito")
  expect_identical(unname(d), c("150103", "150108", "150132", "150122", "150133"))
  # Sola, sin nada que la ubique, Miraflores queda sin propuesta.
  expect_length(.tsug(list("Miraflores"), "distrito"), 0L)
})

test_that("GET /geo trae las propuestas; sin ningún código, el 409 las lleva en su detalle (acnur_acg)", {
  ruta <- system.file("reference_projects", "acnur_acg", "acnur_acg.pulso", package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", "acnur_acg", "acnur_acg.pulso")
  testthat::skip_if_not(file.exists(ruta), "sin el proyecto acnur_acg")
  copia <- withr::local_tempdir()
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id))
  fuente <- .tablero_fuente(ld$session_id)
  sin_codigos <- .tablero_norm_territorio(list(variable = "M5_district", nivel = "distrito", ambitos = list()))
  e <- tryCatch({ .tablero_geo_mapa(fuente, sin_codigos); NULL }, api_error = function(e) e)
  expect_identical(e$status, 409); expect_identical(e$details$motivo, "sin_cartografia")
  sug <- e$details$sugeridas
  expect_true(length(sug) >= 1L)
  por_codigo <- stats::setNames(vapply(sug, `[[`, "", "ubigeo"), vapply(sug, `[[`, "", "codigo"))
  esperado <- c(ate = "150103", chorrillos = "150108", olivos = "150117", sjl = "150132", sjm = "150133", smp = "150135")
  comunes <- intersect(names(esperado), names(por_codigo))
  expect_true(length(comunes) >= 1L)
  expect_identical(por_codigo[comunes], esperado[comunes])
  # Con un código ya puesto, el mapa se arma y las propuestas de las demás vienen en el territorio.
  uno <- .tablero_norm_territorio(list(variable = "M5_district", nivel = "distrito",
                                       ambitos = list(list(codigo = "ate", ubigeo = "150103"))))
  g <- .tablero_geo_mapa(fuente, uno)
  expect_false("ate" %in% vapply(g$territorio$sugeridas, `[[`, "", "codigo"))
  expect_true(length(g$territorio$sugeridas) >= 1L)
})
