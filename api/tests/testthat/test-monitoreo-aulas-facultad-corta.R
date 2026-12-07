test_that("las facultades largas del marco salen en su forma corta", {
  expect_equal(
    monitoreo_aulas_facultad_corta("PSICOLOGÍA, RELACIONES INDUSTRIALES Y CIENCIAS DE LA COMUNICACIÓN"),
    "PSICOLOGÍA Y COMUNICACIÓN"
  )
  expect_equal(monitoreo_aulas_facultad_corta("INGENIERÍA DE PRODUCCIÓN Y SERVICIOS"),
               "ING. PRODUCCIÓN Y SERVICIOS")
  expect_equal(monitoreo_aulas_facultad_corta("CIENCIAS CONTABLES Y FINANCIERAS"),
               "CC. CONTABLES Y FINANCIERAS")
})

test_that("la tabla no depende de las tildes ni de mayúsculas del marco", {
  expect_equal(monitoreo_aulas_facultad_corta("Ingenieria de Produccion y Servicios"),
               "ING. PRODUCCIÓN Y SERVICIOS")
  expect_equal(monitoreo_aulas_facultad_corta("ESTUDIOS GENERALES CIENCIAS"), "EE.GG. CIENCIAS")
  expect_equal(monitoreo_aulas_facultad_corta("ESTUDIOS GENERALES LETRAS"), "EE.GG. LETRAS")
})

test_that("un nombre que cabe se deja como viene", {
  nombres <- c("ADMINISTRACIÓN", "ARQUITECTURA Y URBANISMO", "CIENCIAS HISTÓRICO SOCIALES",
               "GEOLOGÍA, GEOFÍSICA Y MINAS")
  expect_equal(monitoreo_aulas_facultad_corta(nombres), nombres)
})

test_that("un nombre largo que la tabla no conoce se abrevia por regla, no se corta ni se pierde", {
  expect_equal(monitoreo_aulas_facultad_corta("CIENCIAS APLICADAS DE LA TIERRA Y EL MAR"),
               "CC. APLICADAS DE LA TIERRA Y EL MAR")
  expect_equal(monitoreo_aulas_facultad_corta("INGENIERÍA DE MATERIALES Y NANOTECNOLOGÍA"),
               "ING. DE MATERIALES Y NANOTECNOLOGÍA")
  # Largo y sin palabra abreviable: sale entero, legible.
  largo <- "FACULTAD NUEVA CON UN NOMBRE MUY LARGO DE ALGO"
  expect_equal(monitoreo_aulas_facultad_corta(largo), largo)
})

test_that("conserva el largo del vector, los NA y los vacíos, y es idempotente", {
  x <- c("DERECHO", NA, "", "CIENCIAS CONTABLES Y FINANCIERAS")
  out <- monitoreo_aulas_facultad_corta(x)
  expect_length(out, 4L)
  expect_true(is.na(out[[2L]]))
  expect_equal(out[[3L]], "")
  expect_equal(monitoreo_aulas_facultad_corta(out), out)
})

test_that("las 18 facultades de UNSA caben en los paneles y quedan distintas entre sí", {
  unsa <- c("ADMINISTRACIÓN", "AGRONOMÍA", "ARQUITECTURA Y URBANISMO", "CIENCIAS BIOLÓGICAS",
            "CIENCIAS CONTABLES Y FINANCIERAS", "CIENCIAS DE LA EDUCACIÓN",
            "CIENCIAS HISTÓRICO SOCIALES", "CIENCIAS NATURALES Y FORMALES", "DERECHO",
            "ECONOMÍA", "ENFERMERÍA", "FILOSOFÍA Y HUMANIDADES", "GEOLOGÍA, GEOFÍSICA Y MINAS",
            "INGENIERÍA CIVIL", "INGENIERÍA DE PROCESOS", "INGENIERÍA DE PRODUCCIÓN Y SERVICIOS",
            "MEDICINA",
            "PSICOLOGÍA, RELACIONES INDUSTRIALES Y CIENCIAS DE LA COMUNICACIÓN")
  out <- monitoreo_aulas_facultad_corta(unsa)
  # 27 es lo que cabe en la columna de facultad de la tabla de avance: más
  # largo sale con "..." en el PDF.
  expect_lte(max(nchar(out)), 27L)
  expect_false(anyDuplicated(out) > 0L)
})
