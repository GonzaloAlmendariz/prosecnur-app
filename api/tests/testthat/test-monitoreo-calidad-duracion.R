# Control › Calidad: duración de las entrevistas (checklist-calidad-duracion-2026-11-19).

bloque <- function(bloques, id) {
  hit <- Filter(function(b) identical(b$id, id), bloques)
  expect_length(hit, 1L)
  hit[[1]]
}

test_that("los cortes salen del estudio: 5 min por defecto, muy corta fija en 2 min, apartada desde el máximo", {
  cortes <- .monitoreo_calidad_duracion_cortes(list())
  expect_equal(cortes, list(umbral = 300, muy_corta = 120, apartar = 7200))
  cortes <- .monitoreo_calidad_duracion_cortes(list(min_duration_seconds = 600, max_duration_seconds = 3600))
  expect_equal(cortes, list(umbral = 600, muy_corta = 120, apartar = 3600))
  # Un umbral menor que 2 min es también el corte de muy corta.
  expect_equal(.monitoreo_calidad_duracion_cortes(list(min_duration_seconds = 90))$muy_corta, 90)
  # Un máximo que no supera al umbral no puede apartar: rige el de 2 h.
  expect_equal(.monitoreo_calidad_duracion_cortes(list(min_duration_seconds = 600, max_duration_seconds = 300))$apartar, 7200)
})

test_that("la clase de cada duración respeta los cortes y el sin dato", {
  cortes <- .monitoreo_calidad_duracion_cortes(list())
  expect_equal(
    .monitoreo_calidad_duracion_clase(c(60, 119.9, 120, 299, 300, 7200, 7201, NA, -5), cortes),
    c("muy_corta", "muy_corta", "corta", "corta", "normal", "normal", "apartada", "sin_dato", "sin_dato")
  )
})

test_that("las apartadas no deforman la mediana ni la escala, y las cortas salen por responsable y caso por caso", {
  segundos <- c(60, 200, 250, 600, 900, 1200, 20 * 3600, NA)
  bloques <- .monitoreo_calidad_duracion_blocks(
    segundos,
    responsable = c("Ana", "Ana", "Luis", "Luis", "Ana", "Luis", "Ana", ""),
    caso = paste0("C", 1:8), fecha = rep("2026-11-19", 8), response_id = paste0("r", 1:8),
    cortes = .monitoreo_calidad_duracion_cortes(list(min_duration_seconds = 300, max_duration_seconds = 7200))
  )
  expect_identical(vapply(bloques, `[[`, "", "id"), c(
    "calidad_duracion_resumen", "calidad_duracion_distribucion", "calidad_duracion_responsable",
    "calidad_duracion_cortas", "calidad_duracion_parte_baja", "calidad_duracion_apartadas"
  ))
  resumen <- bloque(bloques, "calidad_duracion_resumen")$rows[[1]]
  expect_equal(resumen$Efectivas, 8)
  expect_equal(resumen$`Con duración`, 7)
  expect_equal(resumen$`Sin duración`, 1)
  expect_equal(resumen$`Muy cortas`, 1)
  expect_equal(resumen$Cortas, 2)
  expect_equal(resumen$Normales, 3)
  expect_equal(resumen$Apartadas, 1)
  # Mediana de 60, 200, 250, 600, 900, 1200 s: (250 + 600) / 2 = 425 s; la de 20 h no entra.
  expect_equal(resumen$`Mediana minutos`, round(425 / 60, 2))

  distribucion <- bloque(bloques, "calidad_duracion_distribucion")$rows
  expect_equal(sum(vapply(distribucion, function(r) r$Casos, numeric(1))), 6)
  expect_lte(max(vapply(distribucion, function(r) r$`Hasta minutos`, numeric(1))), 30)
  # Barras de 1 min: la de 1 a 2 min es muy corta, la de 4 a 5 min corta y la de 5 a 6 min normal.
  clase_de <- function(desde) Filter(function(r) r$`Desde minutos` == desde, distribucion)[[1]]$Clase
  expect_equal(c(clase_de(1), clase_de(4), clase_de(5)), c("muy_corta", "corta", "normal"))

  responsables <- bloque(bloques, "calidad_duracion_responsable")$rows
  expect_equal(responsables[[1]]$Responsable, "Ana")
  expect_equal(responsables[[1]]$`Menos del umbral`, 2)
  expect_equal(responsables[[1]]$`Con duración`, 4)
  expect_equal(responsables[[1]]$Apartadas, 1)
  expect_equal(responsables[[1]]$`% menos del umbral`, 50)

  cortas <- bloque(bloques, "calidad_duracion_cortas")$rows
  expect_identical(vapply(cortas, function(r) r$Caso, ""), c("C1", "C2", "C3"))
  expect_identical(vapply(cortas, function(r) r$Clase, ""), c("muy_corta", "corta", "corta"))
  apartadas <- bloque(bloques, "calidad_duracion_apartadas")$rows
  expect_identical(vapply(apartadas, function(r) r$`Response ID`, ""), "r7")
})

test_that("una barra más ancha que el umbral no toma su color", {
  bloques <- .monitoreo_calidad_duracion_blocks(c(30, 200, 600, 4800), rep("Ana", 4), paste0("C", 1:4), rep("", 4), paste0("r", 1:4),
    .monitoreo_calidad_duracion_cortes(list(min_duration_seconds = 60)))
  primera <- bloque(bloques, "calidad_duracion_distribucion")$rows[[1]]
  expect_gt(primera$`Hasta minutos`, 1)
  expect_equal(primera$Clase, "normal")
})

test_that("sin efectivas los bloques existen y vienen vacíos", {
  bloques <- .monitoreo_calidad_duracion_blocks(numeric(0), character(0), character(0), character(0), character(0),
    .monitoreo_calidad_duracion_cortes(list()))
  expect_length(bloques, 6L)
  expect_length(bloque(bloques, "calidad_duracion_parte_baja")$rows, 0L)
  expect_equal(bloque(bloques, "calidad_duracion_resumen")$rows[[1]]$Efectivas, 0)
  expect_length(bloque(bloques, "calidad_duracion_cortas")$rows, 0L)
  expect_length(bloque(bloques, "calidad_duracion_distribucion")$rows, 0L)
})

test_that("el estado de duración del motor sigue el umbral del estudio", {
  expect_equal(.monitoreo_territorial_duration_status(c(100, 400, 500), list(min_duration_seconds = 450)), c("muy_corta", "corta", "esperada"))
  expect_equal(.monitoreo_territorial_duration_status(c(100, 250, 400), list()), c("muy_corta", "corta", "esperada"))
})

test_that("el mínimo territorial guardado sin declarar no rige; el declarado sí", {
  legado <- monitoreo_territorial_normalize_config(list(min_duration_seconds = 60))
  expect_equal(legado$min_duration_seconds, 300)
  expect_false(legado$duracion_umbral_declarado)
  declarado <- monitoreo_territorial_normalize_config(list(min_duration_seconds = 420, duracion_umbral_declarado = TRUE))
  expect_equal(declarado$min_duration_seconds, 420)
  expect_true(declarado$duracion_umbral_declarado)
})
