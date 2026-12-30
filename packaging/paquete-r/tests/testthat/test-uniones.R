e <- leer_ejemplo()

test_that("unir_estudios suma los casos y conserva las cifras de cada uno", {
  a <- filtrar_casos(e, distrito == 1, motivo = "Norte")
  b <- filtrar_casos(e, distrito != 1, motivo = "Resto")
  u <- unir_estudios(list(norte = a, resto = b), nombre = "zona")
  expect_equal(nrow(u$datos), 200)
  t <- tabla_cruces(u, "frecuencia", cruces = "zona")
  expect_equal(t$casos[t$grupo == "norte"], as.integer(table(factor(crudo$frecuencia[crudo$distrito == 1], 1:3))))
})

test_that("un código con dos significados no se une", {
  otro <- etiquetar_opciones(e, "distrito", c("1" = "Oeste"))
  expect_error(unir_estudios(list(uno = e, dos = otro)), "Oeste")
})

test_that("la unión conserva las etiquetas cambiadas en los estudios", {
  x <- etiquetar_variables(etiquetar_opciones(e, "distrito", c("1" = "Oeste")), c(distrito = "Zona de residencia"))
  t <- tabla_frecuencias(unir_estudios(list(uno = x, dos = x)), "distrito")
  expect_equal(unique(t$pregunta), "Zona de residencia")
  expect_equal(t$opcion[1], "Oeste")
  m <- unir_mediciones(list(antes = x, despues = x), llave = "id")
  v <- grep("^distrito", names(m$datos), value = TRUE)[1]
  t <- tabla_frecuencias(m, v)
  expect_true("Oeste" %in% t$opcion)
  expect_equal(t$pregunta[1], "Zona de residencia (antes)")
})

test_that("unir_columnas no empareja los casos sin llave", {
  x <- e
  x$datos$id <- as.character(x$datos$id)
  llaves <- x$datos$id
  x$datos$id[1:3] <- c(NA, "", " ")
  otra <- data.frame(id = c(NA, "", llaves[4:200]), extra = 1:199)
  expect_warning(u <- unir_columnas(x, otra, llave = "id"), "3 casos no están")
  expect_equal(u$datos$extra, c(NA, NA, NA, 3:199))
})

test_that("unir_mediciones empareja por la llave", {
  despues <- e
  despues$datos <- despues$datos[200:1, ]
  row.names(despues$datos) <- NULL
  u <- unir_mediciones(list(antes = e, despues = despues), llave = "id")
  expect_equal(nrow(u$datos), 200)
  v <- grep("^edad", names(u$datos), value = TRUE)
  expect_length(v, 2)
  expect_equal(as.numeric(u$datos[[v[1]]]), as.numeric(u$datos[[v[2]]]))
})

test_that("una sección repetible se lee, se valida y recibe datos de su encuesta", {
  f <- archivo_temporal("formulario.xlsx"); d <- archivo_temporal("datos.xlsx")
  openxlsx::write.xlsx(list(
    survey = data.frame(type = c("text", "select_one zona", "begin_repeat", "select_one sexo", "integer", "end_repeat"), name = c("id", "zona", "persona", "sexo", "edad", ""),
      label = c("Código", "Zona", "Personas", "Sexo", "Edad", ""), constraint = c("", "", "", "", ".<=110", "")),
    choices = data.frame(list_name = c("zona", "zona", "sexo", "sexo"), name = c(1, 2, 1, 2), label = c("Norte", "Sur", "Mujer", "Hombre")),
    settings = data.frame(form_title = "Hogares", form_id = "hogares")), f)
  hogar <- data.frame(id = paste0("H", 1:4), zona = c(1, 1, 2, 2), indice = 1:4)
  persona <- data.frame(sexo = c(1, 2, 1, 2, 1, 1), edad = c(30, 200, 5, 40, 41, 42), indice = 1:6, padre = c(1, 1, 2, 3, 4, 4))
  names(hogar)[3] <- names(persona)[3] <- "_index"; names(persona)[4] <- "_parent_index"
  openxlsx::write.xlsx(list(hogares = hogar, persona = persona), d)
  h <- leer_estudio(d, f)
  expect_output(print(h), "Sección repetible: persona, 6 registros")
  p <- leer_estudio(d, f, seccion = "persona")
  expect_equal(nrow(p$datos), 6)
  expect_equal(tabla_casos(revisar_reglas(p), "edad_restriccion")$caso, 2)
  p <- unir_columnas(p, h, llave = c("_parent_index" = "_index"), variables = "zona")
  t <- tabla_cruces(p, "sexo", cruces = "zona")
  expect_equal(t$casos[t$grupo == "Norte"], c(2, 1))
  expect_error(leer_estudio(d, f, seccion = "visita"), "Tiene persona")
})
