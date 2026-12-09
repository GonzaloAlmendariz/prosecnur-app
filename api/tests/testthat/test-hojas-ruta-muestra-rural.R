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

test_that("margen: sin ICC solo bajo muestreo simple; con ICC con el efecto de diseño", {
  m <- hojas_ruta_muestra_rural_margen(c(8, 8, 8, 8, 8))
  expect_equal(m$n, 40L)
  expect_equal(m$margen_mas, round(stats::qnorm(0.975) * sqrt(0.25 / 40), 4))
  expect_true(is.na(m$margen))
  c <- hojas_ruta_muestra_rural_margen(c(8, 8, 8, 8, 8), icc = 0.1)
  expect_equal(c$deff, 1.7)
  expect_gt(c$margen, c$margen_mas)
  # Conglomerados desiguales: k̄ = Σk²/Σk.
  d <- hojas_ruta_muestra_rural_margen(c(24, 8), icc = 0.1)
  expect_equal(d$k_medio, 20)
  expect_error(hojas_ruta_muestra_rural_margen(c(8, 8), icc = 2), class = "api_error")
})

test_that("la muestra de un distrito se guarda por ubigeo, pide la capacidad y se quita", {
  skip_if(is.null(hojas_ruta_directorio_cpv2017()), "sin tabla del directorio")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  r <- hojas_ruta_muestra_rural_calcular(sid, list(ubigeo = "140308", n = 80, k = 8, semilla = 2017, icc = 0.05))
  expect_true(r$ok)
  titulares <- Filter(function(x) isTRUE(x$titular), r$muestra$centros)
  expect_equal(sum(vapply(titulares, function(x) x$encuestas, integer(1))), r$muestra$encuestas)
  expect_true(any(vapply(titulares, function(x) "1403080001" %in% unlist(x$centros), logical(1))))
  expect_true(all(nzchar(unlist(titulares[[1]]$nombres))))
  expect_false(is.na(r$muestra$margen$margen))
  s <- session_get(sid)
  expect_true(.hojas_ruta_muestra_rural_exige_capacidad(s))
  expect_identical(.pulso_requiere_de(s)$hojas_ruta_muestra_rural, "hojas_ruta_muestra_rural/v1")
  g <- hojas_ruta_muestra_rural_get(sid, "140308")
  expect_identical(g$muestra$encuestas, r$muestra$encuestas)
  hojas_ruta_muestra_rural_quitar(sid, "140308")
  expect_false(.hojas_ruta_muestra_rural_exige_capacidad(session_get(sid)))
  expect_error(hojas_ruta_muestra_rural_calcular(sid, list(ubigeo = "14030", n = 80)), class = "api_error")
})

test_that("Material lee la muestra rural con nombres, reemplazo y ubicación, y la pone en su hoja del Excel", {
  skip_if(is.null(hojas_ruta_directorio_cpv2017()), "sin tabla del directorio")
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  expect_length(collection_territorial_muestra_rural(session_get(sid)), 0L)
  hojas_ruta_muestra_rural_calcular(sid, list(ubigeo = "140308", n = 80, k = 8, semilla = 2017))
  d <- collection_territorial_muestra_rural(session_get(sid))
  expect_length(d, 1L)
  expect_identical(d[[1]]$distrito, "Olmos")
  olmos <- Filter(function(c) identical(c$upm, "1403080001"), d[[1]]$centros)[[1]]
  expect_true(olmos$cierto)
  expect_match(olmos$lat_txt, "^-5\\.[0-9]{6}$")
  otro <- Filter(function(c) !isTRUE(c$cierto), d[[1]]$centros)[[1]]
  expect_gt(length(otro$reemplazo_nombres), 0L)
  wb <- openxlsx::createWorkbook()
  n <- collection_territorial_muestra_rural_hoja(wb, d)
  expect_equal(n, length(d[[1]]$centros))
  expect_true("Muestra rural" %in% names(wb))
  expect_equal(collection_territorial_muestra_rural_hoja(openxlsx::createWorkbook(), list()), 0L)
})

test_that("un centro chico no se junta con uno de otro estrato del mismo distrito", {
  cp <- .mr_centros()[7:10, ]
  cp$estrato <- c("B", "A", "B", "B")
  r <- hojas_ruta_muestra_rural(cp, n = 16L, k = 8L, semilla = 1L)
  grupo <- r$upm[vapply(r$upm$centros, function(x) "0101020002" %in% x, logical(1)), ]
  expect_identical(grupo$estrato, "A")
  expect_identical(unlist(grupo$centros), "0101020002")
  expect_true(all(c("A", "B") %in% r$upm$estrato))
})
