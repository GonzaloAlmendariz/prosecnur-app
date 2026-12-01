# Condición de base de un porcentaje (ADR 0153 §1, enmienda F2.2).
#
# Lo que fija este archivo:
#   1. El porcentaje se calcula solo sobre quienes cumplen la condición, con
#      peso, y publica cuántos casos quedaron fuera de la base.
#   2. Una condición sin respuesta deja el caso fuera de la base, también en
#      "ninguna" (lógica de tres valores del valor por caso).
#   3. El documento la valida: solo en un porcentaje, con condiciones bien
#      formadas y variables que existen en la base (422 con su causa).
#   4. Puede citar a otro indicador, que se resuelve a su columna.

source("setup-load-all.R")

.bc_ind <- function(bc, tipo = "porcentaje") list(id = "ind", tipo = tipo, base_condicion = bc)

test_that("el porcentaje se calcula sobre quienes cumplen la condición, con peso", {
  # 40 casos: f = 1 en los 20 primeros. Dentro, 15 con 1 (peso 2) y 5 con 0 (peso 1).
  df <- data.frame(ind = c(rep("1", 15), rep("0", 5), rep("1", 20)),
                   f = c(rep("1", 20), rep("2", 20)), peso = c(rep(2, 15), rep(1, 25)))
  sin <- indicadores_resumen(list(id = "ind", tipo = "porcentaje"), df)
  expect_identical(sin$total$n, 40L)
  r <- indicadores_resumen(.bc_ind(list(condiciones = list(list(variable = "f", codigos = list("1"))))), df)
  expect_identical(r$total$n, 20L)
  expect_identical(r$total$estado, "insuf")
  expect_identical(r$total$excluidos$fuera_de_base, 20L)
  # Con 30 o más se publica: la misma regla sobre 60 casos (los 20 de arriba tres veces).
  df3 <- rbind(df, df, df)
  r3 <- indicadores_resumen(.bc_ind(list(condiciones = list(list(variable = "f", codigos = list("1"))))), df3)
  expect_identical(r3$total$estado, "ok")
  expect_equal(r3$total$valor, 100 * (15 * 2) / (15 * 2 + 5))
  expect_identical(r3$total$numerador, 45L)
  # Por rango.
  df3$edad <- rep(c(rep(30, 20), rep(10, 20)), 3)
  r4 <- indicadores_resumen(.bc_ind(list(condiciones = list(list(variable = "edad", min = 18)))), df3)
  expect_equal(r4$total$valor, r3$total$valor)
})

test_that("una condición sin respuesta deja el caso fuera de la base, en todos los modos", {
  df <- data.frame(ind = rep("1", 10), f = c(rep("1", 4), rep("2", 3), "99", NA, "1"),
                   stringsAsFactors = FALSE)
  base_si <- function(modo) {
    r <- indicadores_resumen(.bc_ind(list(modo = modo, especiales_na = list("f"),
                                          condiciones = list(list(variable = "f", codigos = list("1"))))), df)
    r$total$excluidos$fuera_de_base
  }
  expect_identical(base_si("todas"), 5L)   # 3 con "2", 99 y vacío
  expect_identical(base_si("alguna"), 5L)
  expect_identical(base_si("ninguna"), 7L) # 5 con "1", 99 y vacío
  # Sin la lista declarada, el 99 es una respuesta que no es "1": en "ninguna" entra.
  r <- indicadores_resumen(.bc_ind(list(modo = "ninguna", condiciones = list(list(variable = "f", codigos = list("1"))))), df)
  expect_identical(r$total$excluidos$fuera_de_base, 6L)
  e <- tryCatch(indicadores_resumen(.bc_ind(list(condiciones = list(list(variable = "nada", codigos = list("1"))))), df),
                api_error = function(e) e)
  expect_identical(e$code, "E_INDICADORES_RESUMEN")
  expect_match(e$message, "condición de base")
})

test_that("el documento la valida: solo en un porcentaje y bien formada", {
  norm <- function(ind) tryCatch(.indicadores_normalizar(list(bases = list(b = list(indicadores = list(ind))))),
                                 api_error = function(e) e)
  ok <- norm(.bc_ind(list(condiciones = list(list(variable = "f", codigos = list(1))))))
  bc <- ok$bases$b$indicadores[[1]]$base_condicion
  expect_identical(bc$modo, "todas")
  expect_identical(bc$condiciones[[1]], list(variable = "f", codigos = list("1")))
  casos <- list(
    promedio = .bc_ind(list(condiciones = list(list(variable = "f", codigos = list("1")))), tipo = "promedio"),
    vacia = .bc_ind(list(condiciones = list())),
    modo = .bc_ind(list(modo = "cualquiera", condiciones = list(list(variable = "f", codigos = list("1"))))),
    sin_que = .bc_ind(list(condiciones = list(list(variable = "f")))),
    ambos = .bc_ind(list(condiciones = list(list(variable = "f", indicador = "x", codigos = list("1"))))),
    ajeno = .bc_ind(list(condicion = list()))
  )
  for (k in names(casos)) {
    e <- norm(casos[[k]])
    expect_true(inherits(e, "api_error"), info = k)
    expect_identical(e$code, "E_INDICADORES_INVALIDO", info = k)
    expect_identical(e$details$campo, "base_condicion", info = k)
  }
  expect_match(norm(casos$promedio)$message, "solo un porcentaje")
  # Una cita a un indicador que no existe la rechaza el normalizador.
  cita <- norm(.bc_ind(list(condiciones = list(list(indicador = "nada", codigos = list("1"))))))
  expect_identical(cita$code, "E_INDICADORES_INVALIDO")
  expect_match(cita$message, "cita 'nada'")
})

test_that("por el servicio: cita a otro indicador y valida que la variable exista", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  estudio_active_base_set(sid, "2026")
  # q3 = 18 + (fila %% 10): q3 <= 22 en 20 de 40 ("jovenes"); q3 >= 21 en 28 de 40.
  jovenes <- list(id = "jovenes", nombre = "Hasta 22", tipo = "porcentaje",
                  caso = list(regla = "condiciones", condiciones = list(list(variable = "q3", max = 22))))
  mayores <- list(id = "mayores", nombre = "Desde 21 entre los de hasta 22", tipo = "porcentaje",
                  caso = list(regla = "condiciones", condiciones = list(list(variable = "q3", min = 21))),
                  base_condicion = list(condiciones = list(list(indicador = "jovenes", codigos = list("1")))))
  r <- indicadores_guardar_base(sid, "2026", list(indicadores = list(jovenes, mayores)), 0L)
  expect_identical(r$documento$indicadores[[2]]$base_condicion$condiciones[[1]]$indicador, "jovenes")
  s <- indicadores_resumen_servicio(sid, "2026", "mayores")
  # Entre los 20 de 18 a 22, los de 21 y 22 son 8.
  expect_identical(s$total$n, 20L)
  expect_identical(s$total$numerador, 8L)
  expect_identical(s$total$excluidos$fuera_de_base, 20L)
  # La vista previa da lo mismo.
  expect_equal(indicadores_resumen_borrador(sid, "2026", mayores)$total, s$total)
  # Una variable que la base no trae: 422 al guardar y en la vista previa.
  malo <- mayores; malo$base_condicion <- list(condiciones = list(list(variable = "no_existe", codigos = list("1"))))
  e <- tryCatch(indicadores_guardar_base(sid, "2026", list(indicadores = list(jovenes, malo)), 1L),
                api_error = function(e) e)
  expect_identical(e$code, "E_INDICADORES_INVALIDO")
  expect_match(e$message, "no_existe")
  e2 <- tryCatch(indicadores_resumen_borrador(sid, "2026", malo), api_error = function(e) e)
  expect_identical(e2$code, "E_INDICADORES_INVALIDO")
})
