# 07-F6: el Excel de Frecuencias se lee sin la app: base de cada tabla, condición, múltiple y valores fuera de la lista.

.fel_survey <- function() data.frame(
  type = c("select_one sino", "begin_group", "select_one sino", "end_group", "select_one sino", "text", "select_one sino"),
  name = c("conoce", "g", "denuncia", "g_fin", "doble", "abierta", "sola"),
  label = c("¿Conoce el plan?", "", "¿Sabe dónde denunciar?", "", "Doble", "Abierta", "Sola"),
  relevant = c("", "${conoce} = '1'", "", "", "${conoce} = '1' and ${sola} = '1'", "", "selected(${conoce}, '1')"),
  stringsAsFactors = FALSE)
.fel_orden <- function() list(conoce = list(names = c("1", "2"), labels = c("Sí", "No"), label = "¿Conoce el plan?"))

test_that("la condición se escribe solo si es una y se leyó entera", {
  txt <- function(v) .freq_condicion_texto(v, .fel_survey(), orders_list = .fel_orden())
  esperado <- "Se hizo a quienes respondieron \"Sí\" en \"¿Conoce el plan?\"."
  expect_identical(txt("denuncia"), esperado)   # la condición es de su grupo
  expect_identical(txt("sola"), esperado)
  expect_identical(txt("sola_recod"), esperado)
  expect_identical(txt("doble"), "")
  expect_identical(txt("conoce"), "")
  sin_rotulo <- .fel_survey(); sin_rotulo$relevant[7] <- "${conoce} = '3'"
  expect_identical(.freq_condicion_texto("sola", sin_rotulo, orders_list = .fel_orden()), "")
})

test_that("la línea lleva conteo y porcentaje, y dice por qué una múltiple suma más de 100 %", {
  expect_identical(.freq_linea_lectura(242, 560), "Respondieron 242 de 560 casos (43.2 %).")
  expect_match(.freq_linea_lectura(560, 560, multiple = TRUE, suma_pct = 1.74), "suman más de 100 %\\.$")
  expect_no_match(.freq_linea_lectura(560, 560, multiple = TRUE, suma_pct = 0.9), "suman")
  expect_identical(.freq_linea_lectura(0, 0), character(0))
})

test_that("un valor que no está en la lista se marca; uno especial o uno de la lista no", {
  d <- data.frame(conoce = c("1", "2", "7", "99"))
  expect_identical(.freq_marcar_fuera_de_lista(c("Sí", "No", "7", "99"), d, "conoce", .fel_orden(), "99"),
                   c("Sí", "No", "7 (fuera de la lista)", "99"))
  expect_identical(.freq_marcar_fuera_de_lista("7", d, "conoce", NULL), "7")   # sin lista no hay nada fuera de ella
})

test_that("la primera línea identifica el estudio, la fecha y si está ponderado", {
  expect_identical(.freq_identificacion("Estudio de prueba", FALSE, as.Date("2026-12-24")),
                   "Estudio de prueba. Frecuencias al 24/12/2026. Cifras sin ponderar.")
  expect_identical(.freq_identificacion(NULL, TRUE, as.Date("2026-12-24")), "Frecuencias al 24/12/2026. Cifras ponderadas.")
})
