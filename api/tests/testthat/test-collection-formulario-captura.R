fuente_cfcap <- function(...) utils::modifyList(list(
  id = "f1", kind = "kobo", label = "Aplicación en aulas", asset_uid = "aAulas26",
  last_sync_at = "2026-12-03T23:00:00Z"
), list(...))

test_that("el formulario toma nombre y última lectura de la fuente con el mismo identificador", {
  dep <- list(target = list(provider = "kobo", remote_ref = list(asset_uid = "aAulas26")))
  r <- collection_formulario_de_captura(dep, list(
    fuente_cfcap(id = "f0", asset_uid = "aOtro", label = "Aplicación en aulas"), fuente_cfcap(label = "Encuesta de aulas")
  ))
  expect_identical(r$nombre, "Encuesta de aulas")
  expect_identical(r$ultima_lectura, "2026-12-03T23:00:00Z")
  expect_identical(r$id, "aAulas26")
})

test_that("un recopilador de SurveyMonkey se reconoce por su encuesta en Monitoreo", {
  dep <- list(target = list(provider = "surveymonkey", collector_id = "771"))
  r <- collection_formulario_de_captura(dep, list(
    fuente_cfcap(kind = "surveymonkey", asset_uid = NULL, survey_id = "55", label = "Encuesta web", collectors = list(list(id = "771")))
  ))
  expect_identical(r$nombre, "Encuesta web")
})

test_that("sin una fuente que lo lea, nombre y lectura van vacíos", {
  dep <- list(target = list(provider = "kobo", asset_uid = "aNadie"))
  r <- collection_formulario_de_captura(dep, list(fuente_cfcap()))
  expect_identical(r$nombre, "")
  expect_identical(r$ultima_lectura, "")
  expect_null(collection_formulario_de_captura(NULL, list(fuente_cfcap())))
})
