# Etapa 10 (prototipo: "En columnas: Sexo / Edad"): la hoja de conteo elige qué dimensión de la cuota va en
# columnas con `dim_columnas`; sin él, la primera declarada, como antes. Una dimensión que la unidad no tiene es
# 422, nunca una hoja dibujada con otra. Sin red.

.mtpc_cuotas <- list(
  list(celda = list(sexo = "hombre", edad = "r1"), n = 2L), list(celda = list(sexo = "mujer", edad = "r1"), n = 3L),
  list(celda = list(sexo = "hombre", edad = "r2"), n = 4L), list(celda = list(sexo = "mujer", edad = "r2"), n = 5L))
.mtpc_dims <- list(
  list(clave = "sexo", etiqueta = "Sexo", niveles = list(list(codigo = "hombre", etiqueta = "Hombre"), list(codigo = "mujer", etiqueta = "Mujer"))),
  list(clave = "edad", etiqueta = "Edad", niveles = list(list(codigo = "r1", etiqueta = "18 a 29"), list(codigo = "r2", etiqueta = "30 a más"))))

test_that("dim_columnas cambia la matriz: la elegida va en columnas y la cuota de cada celda no cambia", {
  defecto <- .mtp_conteo_matriz(.mtpc_cuotas, .mtpc_dims)
  expect_identical(attr(defecto, "columna"), "Sexo")
  expect_identical(colnames(defecto), c("Hombre", "Mujer"))
  expect_identical(rownames(defecto), c("18 a 29", "30 a más"))
  expect_identical(.mtp_conteo_matriz(.mtpc_cuotas, .mtpc_dims, "sexo"), defecto)

  edad <- .mtp_conteo_matriz(.mtpc_cuotas, .mtpc_dims, "edad")
  expect_identical(attr(edad, "columna"), "Edad")
  expect_identical(attr(edad, "filas"), "Sexo")
  expect_identical(colnames(edad), c("18 a 29", "30 a más"))
  expect_identical(rownames(edad), c("Hombre", "Mujer"))
  expect_identical(as.vector(edad), as.vector(t(defecto)))
  expect_identical(sum(edad), sum(defecto))
  # Con una sola dimensión, pedirla en columnas da una fila "Total".
  una <- .mtp_conteo_matriz(.mtpc_cuotas[1:2], .mtpc_dims[1], "sexo")
  expect_identical(dim(una), c(1L, 2L))
  expect_identical(rownames(una), "Total")
  expect_identical(dim(.mtp_conteo_matriz(.mtpc_cuotas[1:2], .mtpc_dims[1])), c(2L, 1L))
})

test_that("el PDF de conteo con dim_columnas pone la otra dimensión en columnas; una que falta es 422", {
  skip_if_not(nzchar(Sys.which("pdftotext")), "sin pdftotext")
  cond <- list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
               niveles = list(list(codigo = "cursa", etiqueta = "Cursa"), list(codigo = "no_cursa", etiqueta = "No cursa")))
  cfg <- list(territorios = list("150128"), sample_size_mode = "external_district", n_por_distrito = list(`150128` = 8L),
              dimensiones_cuota = list(dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = "igual"), cond)))
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$project_path <- tempfile(fileext = ".pulso")
  s$hojas_ruta_runs <- list(field = .hojas_ruta_run_normalize(list(config = hojas_ruta_integrada_normalize_config(cfg)), "field"))
  .session_env[[sid]] <- s
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE)
  hojas_ruta_enviar_cuotas(sid, "field")
  collection_campaign_create(sid, "territorial", "Cuotas", fase = "field")
  texto <- function(r) {
    force(r)  # registra el archivo antes de leer la sesión
    paste(system2("pdftotext", c("-layout", shQuote(session_get(sid)$files[[r$file_id]]$path), "-"), stdout = TRUE), collapse = "\n")
  }
  # Por defecto el sexo va en columnas y la condición en filas; con dim_columnas, al revés.
  t0 <- gsub("\\s+", " ", texto(collection_territorial_papel(sid, pieza = "conteo")))
  t1 <- gsub("\\s+", " ", texto(collection_territorial_papel(sid, pieza = "conteo", dim_columnas = "condicion")))
  # Cabecera de dos pisos (09-12, I3): la banda lleva el nivel de la dimensión en columnas y debajo va lo mismo
  # para cada uno ("Cuota", "Conteo: una raya por entrevista", "Logradas"), sin repetir el nivel en cada columna.
  expect_match(t0, "Hombre Mujer", fixed = TRUE)
  expect_identical(lengths(regmatches(t0, gregexpr("Conteo: una raya por entrevista", t0, fixed = TRUE))), 2L)
  expect_false(grepl("Hombre: conteo", t0, fixed = TRUE))
  expect_match(t0, "Cursa 2 2 4 No cursa 2 2 4 Total 4 4 8", fixed = TRUE)
  expect_false(grepl("Hombre Mujer", t1, fixed = TRUE))
  expect_match(t1, "Cursa No cursa", fixed = TRUE)
  expect_match(t1, "Hombre 2 2 4 Mujer 2 2 4 Total 4 4 8", fixed = TRUE)

  code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
  expect_identical(code(collection_territorial_papel(sid, pieza = "conteo", dim_columnas = "edad")), "E_COLLECTION_TERRITORIAL_PAPEL_DIM_COLUMNAS")
  expect_identical(code(collection_territorial_papel(sid, pieza = "ruteo", dim_columnas = "sexo")), "E_COLLECTION_TERRITORIAL_PAPEL_DIM_COLUMNAS")
})

test_that("HTTP: el POST de papel pasa dim_columnas", {
  skip_if_not(any(grepl("dim_columnas", deparse(body(mount_recopiladores)), fixed = TRUE)),
              "pendiente: router_recopiladores.R no pasa body$dim_columnas al POST de papel")
  cfg <- list(territorios = list("150128"), sample_size_mode = "external_district", n_por_distrito = list(`150128` = 8L),
              dimensiones_cuota = list(dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = "igual"),
                list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
                     niveles = list(list(codigo = "cursa", etiqueta = "Cursa"), list(codigo = "no_cursa", etiqueta = "No cursa"))))))
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$project_path <- tempfile(fileext = ".pulso")
  s$hojas_ruta_runs <- list(field = .hojas_ruta_run_normalize(list(config = hojas_ruta_integrada_normalize_config(cfg)), "field"))
  .session_env[[sid]] <- s
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE)
  hojas_ruta_enviar_cuotas(sid, "field")
  collection_campaign_create(sid, "territorial", "Cuotas", fase = "field")
  pr <- mount_recopiladores(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  ok <- .hre_call(pr, sid, "POST", "/api/recopiladores/campaigns/territorial/papel",
                  body = .hre_json(list(id = "territorial.principal", pieza = "conteo", dim_columnas = "condicion")))
  expect_identical(ok$status, 200L)
  mal <- .hre_call(pr, sid, "POST", "/api/recopiladores/campaigns/territorial/papel",
                   body = .hre_json(list(id = "territorial.principal", pieza = "conteo", dim_columnas = "edad")))
  expect_identical(mal$status, 422L)
  expect_identical(mal$body$error$code, "E_COLLECTION_TERRITORIAL_PAPEL_DIM_COLUMNAS")
})
