# Control › Calidad nombra a la persona, no a la cuenta de la plataforma
# (checklist-cierre-revamp-monitoreo-2026-12-06, ítem 21).

test_that("la cuenta de la plataforma se traduce con la equivalencia confirmada", {
  kobo <- data.frame(`_submitted_by` = c("t08", "t08", "t11", ""), check.names = FALSE, stringsAsFactors = FALSE)
  perfil <- list(enumerator_equivalences = list(list(kobo = "t08", hoja = "Ana Pérez")))
  persona <- .monitoreo_enumerador_persona(.monitoreo_kobo_enumerador(kobo), perfil)
  expect_identical(persona, c("Ana Pérez", "Ana Pérez", "t11", ""))
})

test_that("con cuenta compartida manda la pregunta del enumerador", {
  kobo <- data.frame(
    `_submitted_by` = c("servidor", "servidor", "t08"),
    enumerador = c("Luis Rojas", "Ana Pérez", "Ana Pérez"),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  persona <- .monitoreo_enumerador_persona(.monitoreo_kobo_enumerador(kobo), list())
  expect_identical(persona, c("Luis Rojas", "Ana Pérez", "t08"))
})

test_that("la tabla por responsable de Calidad agrupa por la persona traducida", {
  kobo <- data.frame(`_submitted_by` = c("t08", "t08", "t11"), check.names = FALSE, stringsAsFactors = FALSE)
  perfil <- list(enumerator_equivalences = list(list(kobo = "t08", hoja = "Ana Pérez"), list(kobo = "t11", hoja = "Luis Rojas")))
  persona <- .monitoreo_enumerador_persona(.monitoreo_kobo_enumerador(kobo), perfil)
  bloques <- .monitoreo_calidad_duracion_blocks(
    c(200, 600, 900), persona, caso = c("C1", "C2", "C3"), fecha = rep("2026-12-08", 3),
    response_id = c("r1", "r2", "r3"), cortes = .monitoreo_calidad_duracion_cortes(list())
  )
  tabla <- Filter(function(b) identical(b$id, "calidad_duracion_responsable"), bloques)[[1]]
  txt <- paste(unlist(tabla$rows), collapse = " ")
  expect_match(txt, "Ana Pérez", fixed = TRUE)
  expect_match(txt, "Luis Rojas", fixed = TRUE)
  expect_false(grepl("t08", txt, fixed = TRUE))
})
