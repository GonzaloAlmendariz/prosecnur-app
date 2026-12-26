# Comparativos y sus tablas multibase son de una base que integró varias: la columna de origen la declara la integración.

test_that("un estudio de una sola base no toma su primera columna como origen", {
  datos <- data.frame(sexo = c("1", "2", "1"), pais = c("Perú", "Chile", "Perú"), stringsAsFactors = FALSE)
  expect_identical(.amb_detect_origin_key(datos, list(nombre = "default")), "")
  expect_identical(.amb_detect_origin_key(datos, NULL), "")
  integrada <- list(multi_integrated = list(origin_key_name = "pais"))
  expect_identical(.amb_detect_origin_key(datos, integrada), "pais")
})

test_that("la base integrada se reconoce al reabrir el proyecto, sin volver a preparar Analítica", {
  estudio <- function(...) list(estudio = list(bases = list(...)))
  integrada <- list(nombre = "integrada", multi_integrated = list(origins = list(list(id = "mx"), list(id = "pe"))))
  expect_true(.analitica_multibase_declarada(estudio(integrada = integrada)))
  expect_false(.analitica_multibase_declarada(estudio(default = list(nombre = "default"))))
  expect_false(.analitica_multibase_declarada(estudio(a = integrada, b = list(nombre = "b"))))
  expect_false(.analitica_multibase_declarada(NULL))
})
