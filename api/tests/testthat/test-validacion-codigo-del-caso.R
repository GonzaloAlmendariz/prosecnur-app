# Cómo se nombra un caso cuando nadie declaró el número de encuesta (validacion_contexto_casos.R), y el nombre
# automático de una regla propia (validacion_reglas_frase.R).

.vcd_inst <- function(etiquetas) list(survey = data.frame(type = "text", name = names(etiquetas), label = unname(etiquetas)))
.vcd_numero <- function(df, etiquetas, scope = list()) validacion_columnas_contexto(scope, .vcd_inst(etiquetas), df)$numero_encuesta

test_that("el caso se nombra por la pregunta rotulada como código de la encuesta", {
  df <- data.frame(id = sprintf("TEL-%04d", 1:40), edad = 1:40)
  expect_identical(.vcd_numero(df, c(id = "Código de la encuesta", edad = "Edad"))$variable, "id")
  expect_identical(.vcd_numero(df, c(id = "N.º de ficha", edad = "Edad"))$variable, "id")
  # Un código postal o de distrito no identifica al caso.
  expect_true(is.na(.vcd_numero(df, c(id = "Código del distrito", edad = "Edad"))))
})

test_that("una columna que se repite, o dos candidatas, no nombran al caso", {
  repetida <- data.frame(id = rep(c("A", "B"), 20))
  expect_true(is.na(.vcd_numero(repetida, c(id = "Código de la encuesta"))))
  dos <- data.frame(id = 1:40, ficha = 101:140)
  expect_true(is.na(.vcd_numero(dos, c(id = "Código de la encuesta", ficha = "Número de ficha"))))
})

test_that("lo declarado manda sobre el rótulo", {
  df <- data.frame(id = 1:40, ficha = 101:140)
  scope <- list(operational_config = list(identity = list(survey_number_variable = "ficha")))
  expect_identical(.vcd_numero(df, c(id = "Código de la encuesta", ficha = "Otra"), scope)$variable, "ficha")
})

test_that("el nombre automático de una regla propia lleva el enunciado y no el código", {
  ctx <- list(etiquetas = list(minutos_espera = "Minutos de espera", P3 = "Servicio usado"), tipos = list(),
              opciones = list(), condiciones = list(), roles = list(), aviso = NULL)
  nombre <- function(n, v) .vrf_nombre_con_etiqueta(n, list(v), ctx)
  expect_identical(nombre("Valor fuera de rango: minutos_espera", "minutos_espera"), "Valor fuera de rango: \"Minutos de espera\"")
  expect_identical(nombre("Valor fuera de rango: P3", "P3"), "Valor fuera de rango: P3")
  expect_identical(nombre("Esperas imposibles", "minutos_espera"), "Esperas imposibles")
})
