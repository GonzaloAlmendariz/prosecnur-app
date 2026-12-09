# Gate de PII sobre lo que no es tabla ni Excel, y saneamiento de un .pulso ya
# publicado (pulso_anonimizar_sueltos.R, pulso_anonimizar_restos.R). El caso
# reproduce lo hallado en `acrconta` el 9 dic 2026: con el gate en verde, el
# fixture traía correos reales en catálogos de Monitoreo y una base .sav cruda.

.par_pulso <- function() {
  dir <- tempfile("par-"); dir.create(file.path(dir, "files"), recursive = TRUE)
  data <- data.frame(
    email = c("carla.rojasf4f@pucp.edu.pe", "jose.vargas0a1@pucp.edu.pe", ""),
    q0036 = c("Brenda Torres", "Sí", "No"),
    # Base apilada: en la fila de otra base la misma columna trae el sexo.
    q0004 = c("20211105", "20180553", "Masculino"),
    Nombre = c("Ana Rojas Vargas", "Luis Quispe Huaman", "Pedro Salas Ruiz"),
    stringsAsFactors = FALSE
  )
  attr(data, "variable_labels") <- list(q0036 = "Enumerador", q0004 = "Indique su código PUCP")
  estado <- list(choices = data.frame(list_name = "sexo", name = "1", label = "Masculino"),
    monitoreo_snapshot = list(
    data = data,
    variables = list(
      list(name = "email", values = list("mperez@pucp.edu.pe", "carla.rojasf4f@pucp.edu.pe")),
      list(name = "Nombre", values = list("QUISPE MAMANI, ROSA ELENA")),
      list(name = "q0036", values = list("Brenda Torres"))
    )
  ))
  saveRDS(estado, file.path(dir, "state.rds"))
  writeLines("{}", file.path(dir, "manifest.json"))
  sav <- data.frame(
    first_name = c("Torres Rojas, Maria Elena", ""),
    q0002 = c("a20161105@pucp.edu.pe", ""),
    q0004 = c("20161105", "20172193"),
    ip_address = c("190.239.64.205", "45.231.80.112"),
    stringsAsFactors = FALSE
  )
  attr(sav$q0004, "label") <- "¿Cuál es su código PUCP?"
  haven::write_sav(sav, file.path(dir, "files", "f1__Base_Institucion_X.sav"))
  destino <- tempfile(fileext = ".pulso")
  zip::zip(destino, files = c("state.rds", "manifest.json", "files/f1__Base_Institucion_X.sav"), root = dir)
  destino
}

test_that("los detectores nuevos ven correos en catálogos, catálogos ajenos a la tabla y bases .sav", {
  p <- .par_pulso()
  dir <- tempfile("par-in-"); zip::unzip(p, exdir = dir)
  datos <- readRDS(file.path(dir, "state.rds"))
  sueltos <- .pulso_anon_hallazgos_correos_sueltos(datos, function(v) grepl("example\\.test$", v))
  expect_true(any(grepl("variables", sueltos$ruta)))
  catalogos <- .pulso_anon_hallazgos_catalogos(datos)
  expect_true(any(grepl("^Nombre", catalogos$columna)))
  vistos <- list()
  .pulso_anon_hallazgos_bases(file.path(dir, "files"), function(df, ruta) vistos[[ruta]] <<- df)
  expect_true("f1__Base_Institucion_X.sav" %in% names(vistos))
  expect_true(any(grepl("@pucp", vistos[[1]]$q0002)))
})

test_that("pulso_sanear_restos deja el gate en cero sin tocar lo que no es personal", {
  p <- .par_pulso()
  destino <- tempfile(fileext = ".pulso")
  pulso_sanear_restos(p, destino, renombrar = c("Base_Institucion_X" = "base_estudiantes"))
  expect_equal(nrow(pulso_detectar_pii(destino)), 0L)

  dir <- tempfile("par-out-"); zip::unzip(destino, exdir = dir)
  expect_true(file.exists(file.path(dir, "files", "f1__base_estudiantes.sav")))
  s <- readRDS(file.path(dir, "state.rds"))
  d <- s$monitoreo_snapshot$data

  # El seudónimo de la primera época conserva su parte local y pierde el dominio.
  expect_match(d$email[[1]], "^carla\\.rojasf4f@dominio-[0-9a-f]{4}\\.example\\.test$")
  # Encuestador por etiqueta: el nombre cambia, "Sí" no; y la copia del
  # catálogo sigue al dato.
  expect_false(d$q0036[[1]] == "Brenda Torres")
  expect_identical(d$q0036[[2]], "Sí")
  expect_identical(s$monitoreo_snapshot$variables[[3]]$values[[1]], d$q0036[[1]])
  # Código por etiqueta: sigue siendo un número de 9 dígitos y distinto por
  # persona; lo que no tiene forma de código ("Masculino") no se toca, ni en la
  # columna ni en las etiquetas de las listas.
  expect_match(d$q0004[1:2], "^1[0-9]{8}$")
  expect_false(d$q0004[[1]] == d$q0004[[2]])
  expect_identical(d$q0004[[3]], "Masculino")
  expect_identical(s$choices$label, "Masculino")
  # Catálogo personal rehecho desde la tabla.
  expect_true(all(unlist(s$monitoreo_snapshot$variables[[2]]$values) %in% d$Nombre))

  b <- haven::read_sav(file.path(dir, "files", "f1__base_estudiantes.sav"))
  expect_false(any(grepl("Torres Rojas|pucp", c(b$first_name, b$q0002), ignore.case = TRUE)))
  expect_match(b$q0004, "^1[0-9]{8}$")
  expect_true(all(grepl("^198\\.51\\.100\\.", b$ip_address)))
  expect_identical(attr(b$q0004, "label"), "¿Cuál es su código PUCP?")
})

test_that("el gate ve correos en catálogos, catálogos ajenos a la tabla y bases .sav", {
  # Mutante: sin el gancho en pulso_detectar_pii, este .pulso daba cero hallazgos.
  h <- pulso_detectar_pii(.par_pulso())
  expect_true(any(h$tipo == "correo" & h$columna == "(texto suelto)"))
  expect_true(any(h$tipo == "catalogo_personal" & grepl("^Nombre", h$columna)))
  en_sav <- h[grepl("\\.sav$", h$ruta), ]
  expect_true(all(c("correo", "dni_pe") %in% en_sav$tipo))
})
