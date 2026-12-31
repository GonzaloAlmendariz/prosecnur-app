# Los mapas de los distritos se preparan fuera del proceso que atiende la app.

test_that("el JSON por columnas dice lo mismo que jsonlite, con cada geometría y cada rareza", {
  punto <- function(...) as.list(c(...))
  anillo <- list(punto(-77.01234567891, -12.5), punto(-77, -12.25), punto(-76.5, -12))
  pol <- list(type = "Polygon", coordinates = list(anillo))
  rasgo <- function(g, props) list(type = "Feature", properties = props, geometry = g)
  payload <- list(ok = TRUE, territory = list(distrito = "Breña", x = NA_character_), geojson = list(
    type = "FeatureCollection", properties = list(count = 4L), features = list(
      rasgo(pol, list(id = "a/1", n = 1.5, edades = list(h = 0, m = 2.25), nada = NULL, falta = NA_real_)),
      rasgo(list(type = "MultiPolygon", coordinates = list(list(anillo), list(anillo, anillo))),
            list(id = "b \"dos\"", n = 3L, edades = list(), nada = "x", falta = 7)),
      rasgo(list(type = "LineString", coordinates = anillo), list(id = "c", ok = TRUE)),
      rasgo(list(type = "MultiLineString", coordinates = list(anillo, anillo)), list(id = "ñ")),
      rasgo(list(type = "Point", coordinates = punto(-77, -12)), list(id = "p")))))
  esperado <- as.character(jsonlite::toJSON(payload, auto_unbox = TRUE, null = "null", digits = 8))
  expect_identical(jsonlite::fromJSON(.hojas_ruta_mapa_json(payload), simplifyVector = FALSE),
                   jsonlite::fromJSON(esperado, simplifyVector = FALSE))
  payload$geojson$features <- list()
  expect_identical(.hojas_ruta_mapa_json(payload),
                   as.character(jsonlite::toJSON(payload, auto_unbox = TRUE, null = "null", digits = 8)))
})

test_that("los límites de una geometría son los mismos por vectores que punto por punto", {
  linea <- list(type = "MultiLineString", coordinates = list(
    list(list(-77, -12), list(-76, -13)), list(list(-78, -11), list(-77.5, -11.5))))
  expect_equal(.hrmj_caja(linea), .hojas_ruta_bbox_from_rings(.hojas_ruta_geometry_line_parts(linea)))
  # Con altitud no se adivina: la lectura punto por punto sigue a cargo.
  expect_null(.hrmj_caja(list(type = "LineString", coordinates = list(list(-77, -12, 5), list(-76, -13, 5)))))
})

.con_mapas_de_prueba <- function(codigo) {
  dir <- withr::local_tempdir()
  listo <- function(u, nivel) file.path(dir, paste(u, nivel, sep = "_"))
  orden <- character(0)
  testthat::local_mocked_bindings(
    .hrmp_archivos = function(ubigeo, nivel = c("base", "detalle")) listo(ubigeo, match.arg(nivel)),
    .hrmp_preparar_distrito = function(ubigeo, nivel) {
      orden <<- c(orden, paste(ubigeo, nivel))
      if (ubigeo == "999999") stop("sin cartografía")
      file.create(listo(ubigeo, nivel))
    })
  codigo(dir, listo, function() orden)
}

test_that("el distrito que se mira va primero, lo preparado no se repite y uno que falla no detiene al resto", {
  .con_mapas_de_prueba(function(dir, listo, orden) {
    file.create(listo("150101", "base"))
    cola <- file.path(dir, "cola.json")
    .hrmp_escribir(cola, list(ubigeos = list("150101", "999999", "150102"), detalle = list("150102")))
    r <- hojas_ruta_mapas_job(cola, file.path(dir, "estado.json"))
    expect_identical(orden(), c("150102 base", "150102 detalle", "999999 base", "150101 detalle", "999999 detalle"))
    expect_identical(unlist(r$fallidos), c("999999 base", "999999 detalle"))
  })
})

test_that("con la cola pausada no se prepara nada", {
  .con_mapas_de_prueba(function(dir, listo, orden) {
    cola <- file.path(dir, "cola.json")
    .hrmp_escribir(cola, list(ubigeos = list("150101"), detalle = list(), pausada = TRUE))
    hojas_ruta_mapas_job(cola, file.path(dir, "estado.json"))
    expect_length(orden(), 0L)
  })
})

test_that("pedir mapas lanza un solo trabajo, y un pedido nuevo pasa al frente de la misma cola", {
  .con_mapas_de_prueba(function(dir, listo, orden) {
    sid <- session_create()
    on.exit(session_delete(sid), add = TRUE)
    lanzados <- 0L
    corriendo <- NULL
    testthat::local_mocked_bindings(
      job_submit = function(...) { lanzados <<- lanzados + 1L; corriendo <<- "j1"; "j1" },
      .jobs_dedupe_en_curso = function(...) corriendo)
    e <- hojas_ruta_mapas_preparar(sid, c("150101", "150102"))
    expect_identical(e$total, 2L)
    expect_length(e$listos, 0L)
    expect_true(e$trabajando)
    hojas_ruta_mapas_preparar(sid, "150103", detalle = "150103")
    expect_identical(lanzados, 1L)
    cola <- .hrmp_leer(.hrmp_ruta(sid, "cola"))
    expect_identical(unlist(cola$ubigeos), c("150103", "150101", "150102"))
    file.create(listo("150101", "base"))
    expect_identical(unlist(hojas_ruta_mapas_estado(sid, c("150101", "150102"))$listos), "150101")
    expect_error(hojas_ruta_mapas_preparar(sid, sprintf("15%04d", 1:61)), "60 distritos")
  })
})
