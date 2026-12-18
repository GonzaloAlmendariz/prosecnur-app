# "Elaborado por" y "Por encargo de" en la identidad del tablero (pedido de Gonzalo del 2026-12-18: la cabecera dice el
# título, quién lo elaboró, por encargo de quién y el logo, como la portada de los informes).

test_that("la identidad acepta elaborado_por y por_encargo_de, y ausente no es lo mismo que vacío", {
  sin <- .tablero_norm_identidad(list(titulo = "Encuesta", subtitulo = "", logos = list()))
  expect_null(sin$elaborado_por)
  expect_null(sin$por_encargo_de)

  con <- .tablero_norm_identidad(list(titulo = "Encuesta", elaborado_por = "  Pulso PUCP ", por_encargo_de = "", logos = list()))
  expect_identical(con$elaborado_por, "Pulso PUCP")
  expect_identical(con$por_encargo_de, "")

  expect_error(.tablero_norm_identidad(list(titulo = "Encuesta", autor = "x")), class = "api_error")
})

test_that("al publicar, sin encargo vale el cliente de la Ficha; un encargo vacío se respeta", {
  s <- list(planner = list(schema = PLANNER_SCHEMA, estudio = list(nombre = "Estudio", cliente = "Facultad de Ciencias Contables")))
  expect_identical(.tablero_identidad_con_encargo(list(titulo = "T"), s)$por_encargo_de, "Facultad de Ciencias Contables")
  expect_identical(.tablero_identidad_con_encargo(list(titulo = "T", por_encargo_de = ""), s)$por_encargo_de, "")
  expect_identical(.tablero_identidad_con_encargo(list(titulo = "T", por_encargo_de = "Otro"), s)$por_encargo_de, "Otro")
  expect_null(.tablero_identidad_con_encargo(list(titulo = "T"), list())$por_encargo_de)
  # "Elaborado por": sin la clave, PULSO PUCP; un "" guardado se respeta.
  expect_identical(.tablero_identidad_con_encargo(list(titulo = "T"), s)$elaborado_por, "PULSO PUCP")
  expect_identical(.tablero_identidad_con_encargo(list(titulo = "T", elaborado_por = ""), s)$elaborado_por, "")
})

test_that("las dos claves están en la lista cerrada del paquete", {
  expect_true(all(c("elaborado_por", "por_encargo_de") %in% TABLERO_PAQUETE_CLAVES))
})
