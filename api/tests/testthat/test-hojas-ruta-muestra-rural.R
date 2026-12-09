# ADR 0158: muestra rural por centros poblados en dos etapas.

.mr_centros <- function() {
  # Dos distritos: uno con un centro grande (cierto) y varios medianos; el otro
  # con dos centros chicos que deben juntarse.
  data.frame(
    codigo = c("0101010001", "0101010002", "0101010003", "0101010004", "0101010005", "0101010006",
               "0101020001", "0101020002", "0101020003", "0101020004"),
    nombre = paste("Centro", 1:10),
    ubigeo = c(rep("010101", 6), rep("010102", 4)),
    poblacion = c(6000, 400, 350, 300, 250, 200, 500, 30, 25, 450),
    viviendas = c(1500, 100, 90, 80, 60, 50, 120, 8, 6, 110),
    lat = c(-6.20, -6.21, -6.22, -6.23, -6.24, -6.25, -6.30, -6.301, -6.40, -6.35),
    lon = c(-77.8, -77.81, -77.82, -77.83, -77.84, -77.85, -77.9, -77.901, -77.95, -77.92),
    stringsAsFactors = FALSE
  )
}

test_that("Σπ = m y el centro grande entra con certeza y toma proporcional", {
  r <- hojas_ruta_muestra_rural(.mr_centros(), n = 48L, k = 8L, semilla = 11L)
  u <- r$upm
  m <- r$parametros$upm_por_estrato$total
  expect_equal(sum(u$pi), m, tolerance = 1e-9)
  expect_equal(sum(u$titular), m)
  grande <- u[u$upm == "0101010001", ]
  expect_equal(grande$pi, 1)
  expect_true(grande$titular)
  expect_equal(grande$encuestas, round(48 * 6000 / sum(u$mos)))
  # Las encuestas suman n salvo el redondeo de una toma de k.
  expect_lte(abs(sum(u$encuestas) - 48), 4)
})

test_that("el diseño es autoponderado: misma probabilidad final en ciertos y no ciertos", {
  r <- hojas_ruta_muestra_rural(.mr_centros(), n = 48L, k = 8L, semilla = 3L)
  u <- r$upm
  f <- 48 / sum(u$mos)
  # π · toma / población = n / ΣMOS en los no ciertos (salvo el redondeo de m')
  # y en los ciertos (salvo el redondeo de su toma).
  no_ciertos <- u[u$pi < 1 & u$pi > 0, ]
  expect_equal(unique(round(no_ciertos$pi * 8 / no_ciertos$mos, 12)), round(no_ciertos$pi[1] * 8 / no_ciertos$mos[1], 12))
  expect_equal(no_ciertos$pi[1] * 8 / no_ciertos$mos[1], f, tolerance = 0.15)
  cierto <- u[u$pi >= 1, ]
  expect_true(all(abs(cierto$encuestas - f * cierto$mos) <= 0.5))
})

test_that("los centros chicos se juntan con el más cercano de su distrito", {
  r <- hojas_ruta_muestra_rural(.mr_centros(), n = 48L, k = 8L, semilla = 1L)
  u <- r$upm
  grupo <- u$centros[vapply(u$centros, function(x) "0101020002" %in% x, logical(1))][[1]]
  # 0002 (8 viviendas) está a ~150 m de 0001; 0003 (6 viviendas) se junta primero con su más cercano.
  expect_true("0101020001" %in% grupo || "0101020003" %in% grupo)
  expect_true(all(vapply(u$centros, function(x) all(substr(x, 1, 6) == substr(x[1], 1, 6)), logical(1))))
  expect_true(all(u$viviendas >= 16 | is.na(u$viviendas)))
  expect_true(any(vapply(r$avisos, `[[`, "", "code") == "I_HOJAS_RUTA_RURAL_CENTROS_AGRUPADOS"))
})

test_that("un centro sin población queda fuera del marco con aviso, sin medida inventada", {
  cp <- .mr_centros()
  cp$poblacion[5] <- NA
  cp$poblacion[6] <- 0
  r <- hojas_ruta_muestra_rural(cp, n = 40L, k = 8L, semilla = 2L)
  todos <- unlist(r$upm$centros)
  expect_false(any(c("0101010005", "0101010006") %in% todos))
  av <- Filter(function(a) a$code == "W_HOJAS_RUTA_RURAL_SIN_POBLACION", r$avisos)
  expect_length(av, 1L)
  expect_setequal(av[[1]]$codigos, c("0101010005", "0101010006"))
})

test_that("la misma semilla da la misma muestra y el reemplazo nunca es titular", {
  a <- hojas_ruta_muestra_rural(.mr_centros(), n = 32L, k = 8L, semilla = 99L)
  b <- hojas_ruta_muestra_rural(.mr_centros(), n = 32L, k = 8L, semilla = 99L)
  expect_identical(a$upm$titular, b$upm$titular)
  u <- a$upm
  reemplazos <- stats::na.omit(u$reemplazo)
  expect_false(any(reemplazos %in% u$upm[u$titular]))
  expect_false(anyDuplicated(reemplazos) > 0)
  # El reemplazo es del mismo distrito que su titular.
  tit <- u[!is.na(u$reemplazo), ]
  expect_identical(u$ubigeo[match(tit$reemplazo, u$upm)], tit$ubigeo)
})

test_that("la semilla no altera el generador del llamador", {
  set.seed(5); x <- stats::runif(1)
  set.seed(5); invisible(hojas_ruta_muestra_rural(.mr_centros(), n = 16L, k = 8L, semilla = 1L)); y <- stats::runif(1)
  expect_identical(x, y)
})

test_that("parámetros inválidos dan 422 con código", {
  expect_error(hojas_ruta_muestra_rural(.mr_centros(), n = 4L, k = 8L), class = "api_error")
  expect_error(hojas_ruta_muestra_rural(.mr_centros()[, c("codigo", "ubigeo")], n = 16L), class = "api_error")
})

test_that("la capa trae la población del directorio del INEI por IDCCPP", {
  skip_if(is.null(hojas_ruta_directorio_cpv2017()), "sin tabla del directorio")
  dir <- hojas_ruta_directorio_cpv2017()
  expect_equal(nrow(dir), 94922L)
  expect_equal(sum(dir$poblacion_total), 29381884)
  expect_false(anyDuplicated(dir$idccpp) > 0)
  r <- hojas_ruta_centros_poblados("010101")
  expect_true(all(c("poblacion", "viviendas", "region_natural", "altitud") %in% names(r$centros)))
  chacha <- r$centros[r$centros$idccpp == "0101010001", ]
  expect_equal(chacha$poblacion, 32026)
  expect_equal(chacha$viviendas, 9304)
  # Cada centro de la capa casa con el directorio.
  expect_false(anyNA(r$centros$poblacion))
})

test_that("el marco rural de un distrito real sortea con la población del censo", {
  skip_if(is.null(hojas_ruta_directorio_cpv2017()), "sin tabla del directorio")
  marco <- hojas_ruta_marco_rural("140308")  # Olmos, sin ciudad del atlas
  expect_gt(nrow(marco), 50L)
  r <- hojas_ruta_muestra_rural(marco, n = 80L, k = 8L, semilla = 2017L)
  u <- r$upm
  expect_equal(sum(u$pi), sum(u$titular), tolerance = 1e-9)
  expect_lte(abs(sum(u$encuestas) - 80), 4)
  # Olmos (el centro capital) entra con certeza con su parte proporcional.
  expect_equal(u$pi[u$upm == "1403080001"], 1)
  expect_equal(r$parametros$algoritmo, "pps_centros_poblados_dos_etapas_v1")
})
