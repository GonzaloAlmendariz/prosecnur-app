# Textos de la hoja del día (Z19): la hoja va al equipo de campo, así que no une
# datos con punto medio ni cita decisiones internas (ADR). Se prueban los textos
# sin dibujar, con un modelo mínimo como el de `hojas_ruta_hoja_dia_modelo()`.

.hd_modelo_textos <- function(visitas_declaradas = TRUE) list(
  jornada = "J03", distrito = "SAN JUAN DE MIRAFLORES", ubigeo = "150133", entrevistas = 24L,
  visitas = 27L, km = 1.43, visitas_declaradas = visitas_declaradas,
  rutas = list(list(orden = 1L), list(orden = 2L), list(orden = 3L))
)

test_that("título, subtítulo, leyenda y celdas de la hoja del día no usan punto medio", {
  tx <- .hojas_ruta_hd_textos(.hd_modelo_textos())
  expect_identical(tx$titulo, "Hoja del día: jornada J03")
  expect_identical(tx$subtitulo, "San Juan De Miraflores (150133): 3 rutas con 24 entrevistas y 27 visitas esperadas; recorrido de 1.4 km")
  expect_identical(tx$zona_mz(list(zona = "00100", manzana = "0390")), "Z 00100 Mz 0390")
  expect_identical(tx$inicio(list(esquina = 2L, casa_inicio = 1L)), "Esq. 2, casa 1")
  todos <- c(tx$titulo, tx$subtitulo, tx$leyenda_mapa, tx$columnas, tx$nota_visitas, tx$nota_sin_visitas,
             tx$zona_mz(list(zona = "1", manzana = "2")), tx$inicio(list(esquina = 1L, casa_inicio = 1L)))
  expect_false(any(grepl("·", todos, fixed = TRUE)))
  expect_false(any(grepl("ADR", todos, fixed = TRUE)))
  expect_false(any(grepl("sorte", todos, ignore.case = TRUE)))
})

test_that("una sola ruta concuerda en número y sin visitas el subtítulo lo dice", {
  m <- .hd_modelo_textos(); m$rutas <- m$rutas[1]; m$visitas <- NA_integer_
  expect_identical(.hojas_ruta_hd_textos(m)$subtitulo, "San Juan De Miraflores (150133): 1 ruta con 24 entrevistas; recorrido de 1.4 km")
})
