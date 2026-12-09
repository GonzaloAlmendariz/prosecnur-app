# Bases exportadas a archivo desde Kobo y SurveyMonkey con formas poco comunes
# (casos limite, 2026-12-09).

.fp_instrumento <- function() {
  list(
    survey = data.frame(
      type = c("begin_group", "integer", "select_one sx", "select_multiple col", "end_group",
               "begin_repeat", "text", "end_repeat"),
      name = c("datos", "edad", "sexo", "colores", "", "hijos", "hijo_nombre", ""),
      label = c("Datos", "Edad", "Sexo", "Colores", "", "Hijos", "Nombre", ""),
      stringsAsFactors = FALSE),
    choices = data.frame(list_name = c("sx", "sx", "col", "col", "col"),
                         name = c("1", "2", "rojo", "azul", "verde"),
                         label = c("Mujer", "Hombre", "Rojo", "Azul", "Verde"), stringsAsFactors = FALSE)
  )
}

test_that("los encabezados con la ruta del grupo de Kobo calzan con el formulario", {
  inst <- .fp_instrumento()
  d <- data.frame(`datos/edad` = c(30, 41), `datos/sexo` = c("1", "2"),
                  `datos/colores` = c("rojo azul", "verde"),
                  `datos/colores/rojo` = c(1, 0), `datos/colores/azul` = c(1, 0), `datos/colores/verde` = c(0, 1),
                  `_uuid` = c("a", "b"), check.names = FALSE, stringsAsFactors = FALSE)
  n <- normalize_data_for_xlsform(d, inst)
  expect_true(all(c("edad", "sexo", "colores") %in% names(n)))
  expect_false(any(grepl("^datos/", names(n))))
  expect_true(isTRUE(validate_data_xlsform_compatibility(n, inst)$ok))
})

test_that("con punto como separador (o tras read.csv) también se quita la ruta", {
  inst <- .fp_instrumento()
  d <- data.frame(datos.edad = c(30, 41), datos.sexo = c("1", "2"), datos.colores = c("rojo", "verde"),
                  stringsAsFactors = FALSE)
  n <- normalize_data_for_xlsform(d, inst)
  expect_true(all(c("edad", "sexo", "colores") %in% names(n)))
})

test_that("la ruta no se quita si el tramo no es un grupo, si choca con una columna o si hay dos candidatas", {
  inst <- .fp_instrumento()
  s <- inst$survey
  # `otro` no es un grupo del formulario: `otro/edad` se queda como está.
  expect_identical(.dn_quitar_ruta_de_grupos(data.frame(`otro/edad` = 1, check.names = FALSE), s)$data |> names(),
                   "otro/edad")
  # Ya existe `edad`: no se pisa.
  r <- .dn_quitar_ruta_de_grupos(data.frame(edad = 1, `datos/edad` = 2, check.names = FALSE), s)
  expect_identical(names(r$data), c("edad", "datos/edad"))
  # Dos columnas que quedarían como `edad`: no se toca ninguna.
  r <- .dn_quitar_ruta_de_grupos(data.frame(`datos/edad` = 1, `hijos/edad` = 2, check.names = FALSE), s)
  expect_identical(names(r$data), c("datos/edad", "hijos/edad"))
  # Una columna que ya es una pregunta del formulario (nombre con punto) no se toca.
  s2 <- rbind(s, data.frame(type = "integer", name = "datos.edad3", label = "x"),
              data.frame(type = "integer", name = "edad3", label = "y"))
  r <- .dn_quitar_ruta_de_grupos(data.frame(datos.edad3 = 1), s2)
  expect_identical(names(r$data), "datos.edad3")
  # La hoja no es una pregunta del formulario: no se toca.
  r <- .dn_quitar_ruta_de_grupos(data.frame(`datos/nada` = 1, check.names = FALSE), s)
  expect_identical(names(r$data), "datos/nada")
})

test_that("la segunda fila de encabezado de SurveyMonkey se rechaza con su causa", {
  d <- data.frame(`Respondent ID` = c(NA, 1, 2), Edad = c("Response", "30", "41"),
                  Colores = c("Rojo", "Rojo", NA), `...4` = c("Azul", NA, "Azul"),
                  check.names = FALSE, stringsAsFactors = FALSE)
  expect_true(.carga_tiene_doble_encabezado(d))
  err <- tryCatch(.carga_sin_doble_encabezado(d), api_error = function(e) e)
  expect_s3_class(err, "api_error")
  expect_identical(err$code, "E_DATA_ILEGIBLE")
  expect_match(conditionMessage(err), "dos filas de encabezado")
  # Una base normal, aunque alguien responda "Respuesta" en un texto, pasa.
  normal <- data.frame(id = 1:2, comentario = c("Respuesta", "otra"), stringsAsFactors = FALSE)
  expect_false(.carga_tiene_doble_encabezado(normal))
  expect_identical(.carga_sin_doble_encabezado(normal), normal)
  # Base exportada con rótulos: el primer encuestado eligió "Otro (especifique)" en
  # dos preguntas y escribió "Respuesta" en dos abiertas. Es una base comun.
  etiquetas <- data.frame(id = 1:3, p5 = c("Otro (especifique)", "Sí", "No"),
                          p7 = c("Otro (especifique)", "A", "B"),
                          a1 = c("Respuesta", "x", "y"), a2 = c("respuesta abierta", "z", "w"),
                          stringsAsFactors = FALSE)
  expect_false(.carga_tiene_doble_encabezado(etiquetas))
  # Al releer una base ya guardada no se mira: solo al subirla.
  f <- tempfile(fileext = ".csv"); on.exit(unlink(f), add = TRUE)
  utils::write.csv(d, f, row.names = FALSE, na = "")
  expect_s3_class(.read_data_any_path(f, "csv"), "data.frame")
})
